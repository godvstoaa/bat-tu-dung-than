// ============================================================================
//  Chân Nghề — giao diện nhiệm vụ nghề (Q01–Q13).
//  Chỉ DOM thuần (createElement + textContent, không innerHTML cho dữ liệu),
//  không rAF, không tiền, không lưu trữ, không logic chấm điểm — core quyết định.
//  Hợp đồng: docs/designs/CAREER-IMPLEMENTATION-CONTRACT.md (mục «UI contract»).
//  Nút tối thiểu 44px, Escape gọi onClose do main cung cấp, focus semantic.
// ============================================================================
import './career.css';
import { routeAccess } from './content.js';
import { layoutPreview, LAYOUT_CONFIRM } from './layout.js';
import { evidencePreview, EVIDENCE_CONFIRM, isUnorderedStep } from './interactions.js';

// Nhãn tiếng Việt cho dữ liệu content (fallback: giữ nguyên giá trị gốc).
const FAMILY = { kitchen: 'Bếp', joinery: 'Mộc', delivery: 'Giao hàng', scribe: 'Chép sách', stage: 'Sân khấu', ledger: 'Sổ sách' };
const KIND = { select: 'Chọn', sequence: 'Trình tự', place: 'Sắp đặt', inspect: 'Kiểm tra', deliver: 'Bàn giao', layout: 'Phối phương án', evidence: 'Ghi nhận dấu hiệu' };
const OBJECT = { supplies: 'Vật tư', pot: 'Nồi', tray: 'Khay', vent: 'Ống khói', chair: 'Ghế', cargo: 'Kiện hàng', document: 'Tài liệu', light: 'Đèn sân khấu', receipt: 'Phiếu', customer: 'Khách', bench: 'Bàn ghế', box: 'Hộp cơm' };
const METHOD = { 'dinh-muc': 'Định mức', 'thu-mau': 'Thử mẫu', 'dong-nghe': 'Đồng nghề', 'hieu-nguoi-dung': 'Hiểu người dùng', 'so-tay': 'Sổ tay', 'day-chuyen': 'Dây chuyền', 'du-phong': 'Dự phòng', 'doi-chieu': 'Đối chiếu' };
const groupOutcomes = (outcomes, questId) => (outcomes || []).filter((item) => item.questId === questId);
const questEchoes = (world, questId, routeId) => (world?.echoes || []).filter((edge) => (
  edge.toQuestId === questId && (!routeId || edge.toRouteId === routeId)
));
const SAVE_REASON = {
  corrupt: 'Dữ liệu lưu chưa hợp lệ. Hãy xuất bản dự phòng trước khi thử nạp lại.',
  future_version: 'Dữ liệu được lưu bởi phiên bản mới hơn. Hãy mở bản trò chơi mới nhất.',
  content_version: 'Phiên bản nội dung chưa khớp với bản lưu. Hãy cập nhật trò chơi rồi thử lại.',
  profile_id: 'Chưa xác định được hồ sơ để nạp nhiệm vụ nghề.',
  storage_unavailable: 'Chưa truy cập được bộ lưu trên máy. Kiểm tra quyền lưu của trình duyệt rồi thử lại.',
  stale_revision: 'Bản lưu đã thay đổi ở phiên khác. Hãy giữ bản dự phòng và nạp lại để tránh ghi đè.',
  save_failed: 'Chưa ghi được mốc nghề vào máy. Hãy thử lưu lại hoặc xuất bản dự phòng.',
  disposed: 'Phiên nhiệm vụ đã đóng. Hãy mở lại bảng nghề để tiếp tục.',
};
const HOUR = {
  known: 'Giờ sinh đã rõ — gợi ý chỉ để tham khảo.',
  unknown: 'Thiếu giờ sinh — gợi ý không chắc chắn, cứ chọn đường mình muốn.',
  unprovided: 'Chưa có bát tự — chọn đường đi theo ý mình.',
};

const label = (map, v) => (map[v] || v);
const optLabel = (step, id) => (step?.options || []).find((o) => o.id === id)?.label || id;
const evidenceSummary = (step, preview, picked) => {
  if (!preview) return 'Chưa đọc được các dấu hiệu. Hãy chọn lại thẻ hoặc xin thầy hỗ trợ.';
  const parts = [`Đã ghi ${picked.length} dấu hiệu.`, preview.ok ? 'Đủ dấu hiệu, không có kết luận vượt chứng cứ.' : 'Chưa đủ điều kiện chốt.'];
  if (preview.missing.length) parts.push(`Còn thiếu: ${preview.missing.map((id) => optLabel(step, id)).join(' · ')}.`);
  if (preview.rejected.length) parts.push(`Cần bỏ: ${preview.rejected.map((id) => optLabel(step, id)).join(' · ')}.`);
  return parts.join(' ');
};

// --- dựng DOM gọn -------------------------------------------------------------
const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
const div = (cls, text) => el('div', cls, text);
const p = (cls, text) => el('p', cls, text);
const h4 = (text) => el('h4', 'hq-career-h', text);
function outcomeCard(item) {
  const card = el('li', 'hq-career-world-entry');
  card.dataset.careerOutcome = item.key;
  card.append(el('b', null, item.title), el('span', null, item.objectives.join(' · ')));
  return card;
}
function echoCard(edge) {
  const card = p('hq-career-echo', edge.text);
  card.dataset.careerEcho = edge.key;
  return card;
}
const chip = (mod, text) => { const s = el('span', mod ? `hq-career-chip ${mod}` : 'hq-career-chip', text); return s; };
const button = (cls, text) => { const b = el('button', cls, text); b.type = 'button'; return b; };

/**
 * Giao diện Chân Nghề. root là phần tử game (ví dụ .hq-game); bảng + HUD gắn vào đó.
 * Mọi callback do main/controller cung cấp, UI không tự quyết định state.
 */
export function createCareerUI(opts = {}) {
  const root = opts.root;
  if (!root || typeof root.appendChild !== 'function') throw new TypeError('createCareerUI: cần root là phần tử game.');
  const cb = {
    onChooseQuest: opts.onChooseQuest || (() => {}),
    onChooseRoute: opts.onChooseRoute || (() => {}),
    onOption: opts.onOption || (() => {}),
    onGo: opts.onGo || (() => {}),
    onSelectObject: opts.onSelectObject || (() => {}),
    onBoard: typeof opts.onBoard === 'function' ? opts.onBoard : null,
    onClose: opts.onClose || (() => {}),
    onAssist: opts.onAssist || (() => {}),
    onCancel: opts.onCancel || (() => {}),
    onRetry: opts.onRetry || (() => {}),
    onExport: opts.onExport || (() => {}),
    onReplay: opts.onReplay || (() => {}),
    onPractice: typeof opts.onPractice === 'function' ? opts.onPractice : () => {},
  };

  // --- khung DOM (tạo một lần) ------------------------------------------------
  const hud = el('aside', 'hq-career-hud');
  hud.hidden = true;
  const hudMain = button('hq-career-hud-main');
  hudMain.dataset.careerAct = 'hud-open';
  const hudTitle = el('b');
  const hudLine = el('span');
  hudMain.append(hudTitle, hudLine);
  const hudGo = button('hq-career-hud-go', 'Đi ▸');
  hudGo.dataset.careerAct = 'go';
  hud.append(hudMain, hudGo);

  const overlay = el('div', 'hq-career-overlay');
  overlay.hidden = true;
  const card = el('section', 'hq-career-card');
  card.tabIndex = -1;
  card.setAttribute('role', 'dialog');
  card.setAttribute('aria-modal', 'true');
  card.setAttribute('aria-labelledby', 'hq-career-title');
  card.dataset.careerView = '';
  const head = div('hq-career-head');
  const title = el('h2', 'hq-career-title');
  title.id = 'hq-career-title';
  const closeBtn = button('hq-career-x', 'Đóng');
  closeBtn.dataset.careerAct = 'close';
  closeBtn.setAttribute('aria-label', 'Đóng bảng Chân Nghề');
  head.append(title, closeBtn);
  const body = div('hq-career-body');
  const navigation = div('hq-career-run-nav');
  navigation.hidden = true;
  const jump = button('hq-career-btn', 'Tới lựa chọn ↓');
  jump.onclick = () => {
    const selected = view.run?.selectedObject;
    const group = selected == null ? null : body.querySelector(`[data-career-evidence-object="${cssEscape(selected)}"]`);
    const target = group?.querySelector('button:not([disabled])')
      || body.querySelector('.hq-career-evidence-option:not([disabled])')
      || (view.run?.step?.kind === 'evidence' ? body.querySelector('.hq-career-tgt:not([disabled])') : null)
      || body.querySelector('.hq-career-opt:not([disabled])')
      || body.querySelector('.hq-career-tgt:not([disabled])')
      || body.querySelector('[data-career-act="go"]');
    if (!target) return;
    target.focus({ preventScroll: true });
    target.scrollIntoView({ block: 'center', behavior: 'auto' });
  };
  navigation.append(jump, p('hq-career-scroll-hint', 'Cuộn trong bảng để xem đủ dấu hiệu và thao tác.'));
  const announcement = div('hq-career-announcement');
  announcement.setAttribute('role', 'status');
  announcement.setAttribute('aria-live', 'polite');
  announcement.setAttribute('aria-atomic', 'true');
  card.append(head, body, navigation, announcement);
  overlay.append(card);
  root.append(hud, overlay);

  // --- trạng thái nội bộ của UI (chỉ chọn hiển thị, không phải state game) -----
  const view = { board: null, run: null, result: null, recovery: null };
  let mode = null; // 'board' | 'run' | 'result' | 'recovery'
  let selectedQuestId = null; // nhiệm vụ đang mở đường đi trên bảng
  let confirmAsk = null; // 'assist' | 'cancel' | null
  let lastFocus = null;
  let keyHandler = null;
  let catalogOpen = false;
  const disclosureOpen = new Map(); // Chỉ giữ cách mở bảng, không lưu tiến trình.

  closeBtn.onclick = () => closeFromUser();
  // Vòng Tab dừng trong bảng (focus trap nhẹ, semantic).
  card.addEventListener('keydown', (e) => {
    if (e.key !== 'Tab') return;
    const focusables = Array.from(card.querySelectorAll('button:not([disabled]), summary, a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')).filter((node) => {
      for (let parent = node.parentNode, child = node; parent && parent !== card; child = parent, parent = parent.parentNode) {
        if (parent.hidden || (parent.tagName === 'DETAILS' && !parent.open && child.tagName !== 'SUMMARY')) return false;
      }
      return !node.hidden;
    });
    if (!focusables.length) return;
    const first = focusables[0], last = focusables[focusables.length - 1];
    if (e.shiftKey && (document.activeElement === first || document.activeElement === card)) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  });

  // Ẩn lớp phủ + trả focus (dùng chung cho API close() và các đóng do người dùng).
  function hideOverlay() {
    if (overlay.hidden) return;
    overlay.hidden = true;
    confirmAsk = null;
    if (keyHandler) { document.removeEventListener('keydown', keyHandler); keyHandler = null; }
    if (lastFocus && document.contains(lastFocus) && typeof lastFocus.focus === 'function') lastFocus.focus({ preventScroll: true });
    lastFocus = null;
  }

  // Đóng do người dùng chủ ý (Esc, nút Đóng/Tạm ẩn, «Về danh mục»): UI tự ẩn
  // và vẫn báo main qua onClose để mở khoá input/điều phối.
  function closeFromUser() {
    hideOverlay();
    cb.onClose();
  }

  function openOverlay(nextMode) {
    const wasOpen = !overlay.hidden;
    overlay.hidden = false;
    overlay.classList.toggle('compact', nextMode === 'run');
    if (!wasOpen) {
      lastFocus = document.activeElement;
      keyHandler = (e) => {
        if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeFromUser(); }
        else if (e.key === 'Tab' && !card.contains(document.activeElement)) { e.preventDefault(); (card.querySelector('button:not([disabled])') || card).focus(); }
      };
      document.addEventListener('keydown', keyHandler);
    }
    rerender(nextMode);
  }

  function rerender(nextMode) {
    const sameMode = mode === nextMode;
    const prevFocus = document.activeElement;
    const focusAttr = ['data-career-option', 'data-career-target', 'data-career-practice', 'data-career-next-quest', 'data-career-route', 'data-career-disclosure', 'data-career-quest', 'data-career-act'].find((attr) => prevFocus?.hasAttribute?.(attr));
    const prevOption = focusAttr ? prevFocus.getAttribute(focusAttr) : null;
    const scrollTop = body.scrollTop;
    for (const details of body.querySelectorAll('details[data-career-disclosure-key]')) disclosureOpen.set(details.dataset.careerDisclosureKey, details.open);
    mode = nextMode;
    if (mode !== 'run') confirmAsk = null;
    card.dataset.careerView = mode;
    navigation.hidden = mode !== 'run';
    jump.textContent = view.run?.step?.kind === 'evidence' ? 'Chọn dấu hiệu ↓' : 'Tới lựa chọn ↓';
    render(mode);
    body.scrollTop = sameMode ? scrollTop : 0;
    // giữ focus trên lựa chọn đang cầm khi main bắn lại payload sau mỗi hành động
    if (sameMode && prevOption) {
      const tag = focusAttr === 'data-career-quest' ? 'button' : '';
      const again = body.querySelector(`${tag}[${focusAttr}="${cssEscape(prevOption)}"]`);
      if (again && !again.disabled) { again.focus({ preventScroll: true }); return; }
    }
    if (!sameMode || !card.contains(document.activeElement)) card.focus({ preventScroll: true });
  }

  const cssEscape = (s) => (globalThis.CSS?.escape ? CSS.escape(s) : s.replace(/["\\]/g, '\\$&'));

  function render(m) {
    if (m === 'board') renderBoard();
    else if (m === 'run') renderRun();
    else if (m === 'result') renderResult();
    else if (m === 'recovery') renderRecovery();
  }

  function disclosure(key, text, cls, initiallyOpen = false) {
    const details = el('details', cls);
    details.dataset.careerDisclosureKey = key;
    details.open = disclosureOpen.has(key) ? disclosureOpen.get(key) : initiallyOpen;
    const summary = el('summary', null, text);
    summary.dataset.careerDisclosure = key;
    details.append(summary);
    details.addEventListener('toggle', () => {
      disclosureOpen.set(key, details.open);
      if (key === 'catalog') catalogOpen = details.open;
    });
    return details;
  }

  function chooseQuest(id) {
    selectedQuestId = id;
    catalogOpen = true;
    disclosureOpen.set('catalog', true);
    const catalog = body.querySelector('details[data-career-disclosure-key="catalog"]');
    if (catalog) catalog.open = true;
    if (mode === 'board') rerender('board');
    cb.onChooseQuest(id);
  }

  function journalNpc(journal, compact = false) {
    const npc = journal?.npc;
    if (!npc || (!npc.lines?.length && !npc.lessons?.length)) return null;
    const aside = el('aside', `hq-career-npc${compact ? ' compact' : ''}`);
    aside.dataset.careerNpc = npc.name || 'An';
    aside.setAttribute('aria-label', `Lời nhắn của ${npc.name || 'An'}`);
    aside.append(el('b', 'hq-career-npc-name', npc.name || 'An'));
    for (const line of (npc.lines || []).slice(0, compact ? 2 : undefined)) aside.append(p('hq-career-npc-line', line));
    if (npc.lessons?.length) {
      const learned = disclosure(compact ? 'run-lessons' : 'npc-lessons', `Bài học bạn đã tự làm · ${npc.lessons.length}`, 'hq-career-lessons');
      const list = el('ul', 'hq-career-memory-list');
      for (const lesson of npc.lessons) {
        const item = el('li', null, lesson.label);
        item.dataset.careerLesson = lesson.id;
        list.append(item);
      }
      learned.append(p('hq-career-note', 'Chỉ ghi bài học đã tự hoàn thành; khâu có hỗ trợ chưa được tính.'), list);
      aside.append(learned);
    }
    return aside;
  }

  function journalNext(journal) {
    const next = journal?.next;
    if (!next?.questId) return null;
    const section = el('section', 'hq-career-next');
    section.dataset.careerNext = next.questId;
    section.append(h4('Việc tiếp theo'), p('hq-career-next-title', next.title));
    if (next.reason) section.append(p('hq-career-note', next.reason));
    const follow = button('hq-career-btn gold', `Tiếp tục · ${next.title || String(next.questId).toUpperCase()}`);
    follow.dataset.careerAct = 'follow';
    follow.dataset.careerNextQuest = next.questId;
    follow.onclick = () => chooseQuest(next.questId);
    section.append(follow);
    return section;
  }

  function journalPractice(journal) {
    if (!journal?.practice?.length) return null;
    const section = el('section', 'hq-career-practice');
    section.append(h4('Luyện lại để tự làm'));
    const list = el('ul', 'hq-career-practice-list');
    for (const item of journal.practice) {
      const li = el('li');
      const b = button('hq-career-btn hq-career-practice-btn', `Luyện lại · ${item.title}`);
      b.dataset.careerPractice = `${item.questId}:${item.routeId}:${item.stepId}`;
      b.append(el('span', 'hq-career-practice-context', `${String(item.questId).toUpperCase()} · ${String(item.routeId).toUpperCase()}`));
      b.onclick = () => cb.onPractice(item.questId, item.routeId, item.stepId);
      li.append(b);
      if (item.reason) li.append(p('hq-career-note', item.reason));
      list.append(li);
    }
    section.append(list);
    return section;
  }

  function journalBoard(journal, quests) {
    const section = el('section', 'hq-career-journal');
    section.dataset.careerJournal = 'board';
    const heading = div('hq-career-journal-head');
    heading.append(h4('Hành trình học nghề'));
    if (Number.isFinite(journal.earned)) heading.append(chip('done', `Dấu ấn tự làm: ${journal.earned}`));
    section.append(heading);
    const next = journalNext(journal);
    if (next) section.append(next);
    if (journal.chapters?.length) {
      const list = el('ol', 'hq-career-chapters');
      const current = journal.chapters.find((chapter) => !chapter.complete);
      for (const chapter of journal.chapters) {
        const li = el('li');
        const details = disclosure(`chapter:${chapter.id}`, '', 'hq-career-chapter', chapter === current);
        details.dataset.careerChapter = chapter.id;
        const summary = details.querySelector('summary');
        summary.append(el('b', null, chapter.title), chip(chapter.complete ? 'done' : null, `${chapter.done}/${chapter.total}${chapter.complete ? ' · Hoàn thành' : ''}`));
        if (chapter.summary) details.append(p('hq-career-chapter-summary', chapter.summary));
        const missions = div('hq-career-chapter-quests');
        for (const id of chapter.quests || []) {
          const quest = quests.find((q) => q.id === id);
          const b = button('hq-career-btn', quest ? quest.title : String(id).toUpperCase());
          b.dataset.careerAct = `chapter:${chapter.id}:${id}`;
          b.onclick = () => chooseQuest(id);
          missions.append(b);
        }
        details.append(missions);
        li.append(details);
        list.append(li);
      }
      section.append(list);
    }
    const npc = journalNpc(journal);
    if (npc) section.append(npc);
    if (journal.memories?.length) {
      const memories = disclosure('memories', `Kỷ niệm đã ghi · ${journal.memories.length}`, 'hq-career-memories');
      const list = el('ul', 'hq-career-memory-list');
      for (const memory of journal.memories) {
        const item = el('li', null, memory.text);
        item.dataset.careerMemory = memory.id;
        list.append(item);
      }
      memories.append(list);
      section.append(memories);
    }
    const practice = journalPractice(journal);
    if (practice) section.append(practice);
    return section;
  }

  // ============================ BẢNG NHIỆM VỤ ================================
  function renderBoard() {
    const d = view.board || {};
    title.textContent = 'Chân Nghề';
    closeBtn.textContent = 'Đóng';
    body.replaceChildren();
    const wrap = div('hq-career-board');
    wrap.dataset.careerView = 'board';
    wrap.append(p('hq-career-intro', 'Học nghề theo nhiệm vụ: mỗi nhiệm vụ có vài đường đi, mỗi đường một cách giải và một chứng chỉ phương pháp. Thuần chuyện kể — không có hạn chót.'));

    const quests = Array.isArray(d.quests) ? d.quests : [];
    if (d.journal) wrap.append(journalBoard(d.journal, quests));

    const prof = d.profile;
    if (prof && ((prof.suggestedMethods || []).length || prof.reason)) {
      const box = div('hq-career-profile');
      const sug = (prof.suggestedMethods || []).map((m) => label(METHOD, m));
      box.append(el('p', null, sug.length ? `Thầy mệnh gợi ý: ${sug.join(' · ')}` : 'Thầy mệnh chưa gợi ý đường nào.'));
      if (prof.reason) box.append(el('p', 'hq-career-note', prof.reason));
      box.append(el('p', 'hq-career-note', HOUR[prof.hourStatus] || ''));
      wrap.append(box);
    }

    const outcomes = d.world?.outcomes || [];
    if (outcomes.length) {
      const archive = disclosure('outcomes', `Dấu ấn đã để lại · ${outcomes.length}`, 'hq-career-world');
      const list = el('ul', 'hq-career-world-list');
      for (const item of outcomes) list.append(outcomeCard(item));
      archive.append(list);
      wrap.append(archive);
    }
    if (!quests.length) {
      wrap.append(p('hq-career-empty', 'Danh sách nhiệm vụ chưa nạp được — quay lại sau nhé.'));
    } else {
      const list = el('ul', 'hq-career-quests');
      list.setAttribute('aria-label', 'Danh sách nhiệm vụ nghề');
      for (const q of quests) list.append(questItem(q, d));
      const catalog = disclosure('catalog', `Tất cả nhiệm vụ · ${quests.length}`, 'hq-career-catalog', !d.journal || catalogOpen);
      catalog.append(list);
      wrap.append(catalog);
    }
    body.append(wrap);
  }

  function questItem(q, d) {
    const done = !!(d.state && d.state.completed && d.state.completed[q.id]);
    const li = el('li', `hq-career-q${selectedQuestId === q.id ? ' on' : ''}`);
    li.dataset.careerQuest = q.id;
    const btn = button('hq-career-qbtn');
    btn.dataset.careerQuest = q.id;
    btn.setAttribute('aria-expanded', String(selectedQuestId === q.id));
    const top = div('hq-career-qtop');
    top.append(el('b', null, `${String(q.id).toUpperCase()} · ${q.title}`));
    if (done) top.append(chip('done', '✓ Đã hoàn thành'));
    const routeCount = Array.isArray(q.routes) ? q.routes.length : 0;
    const npcBits = [q.npc, q.place, FAMILY[q.family] || q.family].filter(Boolean).join(' · ');
    btn.append(
      top,
      el('span', 'hq-career-qmeta', [npcBits, routeCount ? `${routeCount} đường đi` : '', Number.isFinite(q.budget) ? `ngân sách ${q.budget} nhịp` : ''].filter(Boolean).join(' · ')),
    );
    btn.onclick = () => {
      selectedQuestId = q.id;
      rerender('board');
      cb.onChooseQuest(q.id);
    };
    li.append(btn);
    if (selectedQuestId === q.id) {
      const det = div('hq-career-qdet');
      if (q.summary) det.append(p(null, q.summary));
      const progress = groupOutcomes(d.world?.outcomes, q.id);
      for (const edge of questEchoes(d.world, q.id)) det.append(echoCard(edge));
      const routes = div('hq-career-routes');
      routes.setAttribute('role', 'group');
      routes.setAttribute('aria-label', `Đường đi của ${q.title}`);
      const sug = new Set(d.profile?.suggestedMethods || []);
      const earned = new Set(progress.map((item) => item.key));
      for (const r of q.routes || []) routes.append(routeBtn(r, sug, earned, d.world));
      det.append(routes);
      const visit = button('hq-career-btn', progress.length ? 'Tới xưởng · xem dấu ấn đã làm' : 'Tới xưởng · xem bàn nghề');
      visit.onclick = () => cb.onGo(); det.append(visit);
      li.append(det);
    }
    return li;
  }

  function routeBtn(r, sug, earned, world) {
    const b = button('hq-career-route');
    b.dataset.careerRoute = r.id;
    const access = routeAccess(r, world);
    b.disabled = !access.ok;
    const isSug = sug.has(r.method);
    if (isSug) b.classList.add('sug');
    const t = div('hq-career-route-t');
    t.append(el('b', null, `${String(r.id).toUpperCase()} · ${r.title}`));
    if (isSug) t.append(chip('assist', 'Thầy mệnh gợi ý'));
    if (earned.has(r.outcome?.key)) t.append(chip('done', 'Đã có dấu ấn'));
    b.append(t);
    if (r.description) b.append(el('span', 'hq-career-route-d', r.description));
    if (r.outcome) b.append(el('span', 'hq-career-route-preview', `Dấu ấn: ${r.outcome.title}`));
    if (!access.ok) b.append(el('span', 'hq-career-route-why', access.reason));
    b.onclick = () => cb.onChooseRoute(r.id);
    return b;
  }

  function renderLayout(step, run, enabled, why) {
    const layout = div('hq-career-layout');
    layout.dataset.careerLayout = step.id;
    const picked = Array.isArray(run.selection) ? run.selection : [];
    const preview = layoutPreview(step, picked);
    const slots = step.layout?.slots || [];
    const options = step.options || [];
    const help = p('hq-career-layout-help', 'Mỗi ô chọn một bộ phận. Bấm lại để bỏ chọn; chọn bộ phận khác trong cùng ô để thay. Chưa chốt thì có thể đổi phương án.');
    help.id = 'hq-career-layout-help';
    layout.append(help);

    const status = div('hq-career-layout-status');
    status.setAttribute('role', 'status');
    status.setAttribute('aria-live', 'polite');
    status.setAttribute('aria-atomic', 'true');
    if (preview) {
      const count = slots.filter((slot) => options.some((o) => o.slot === slot.id && picked.includes(o.id))).length;
      const summary = !preview.complete ? `Đã chọn ${count}/${slots.length} bộ phận.`
        : preview.ok ? 'Đã đủ bộ phận, tất cả điều kiện đều đạt.'
          : 'Đã đủ bộ phận, còn điều kiện chưa đạt. Có thể đổi hoặc chốt để nhận phản hồi.';
      status.append(p('hq-career-layout-summary', summary));
      const metrics = el('ul', 'hq-career-layout-metrics');
      for (const check of preview.checks) {
        const metric = el('li', 'hq-career-layout-metric');
        metric.dataset.careerMetric = check.id;
        metric.dataset.met = String(check.met);
        const limits = [check.min != null ? `≥ ${check.min}` : '', check.max != null ? `≤ ${check.max}` : ''].filter(Boolean).join(' · ');
        metric.append(el('span', null, check.label), el('b', null, `${preview.totals[check.id]}${limits ? ` · cần ${limits}` : ''}`), el('span', 'hq-career-layout-check', check.met ? 'Đạt' : 'Chưa đạt'));
        metrics.append(metric);
      }
      status.append(metrics);
    } else {
      status.append(p('hq-career-layout-summary', 'Chưa đọc được phương án. Hãy chọn lại các bộ phận hoặc xin thầy hỗ trợ.'));
    }
    layout.append(status);

    for (const slot of slots) {
      const field = el('fieldset', 'hq-career-layout-slot');
      field.append(el('legend', null, slot.label));
      const choices = div('hq-career-layout-choices');
      for (const o of options.filter((item) => item.slot === slot.id && item.id !== LAYOUT_CONFIRM)) {
        const b = button('hq-career-opt');
        b.dataset.careerOption = o.id;
        b.setAttribute('aria-pressed', String(picked.includes(o.id)));
        b.setAttribute('aria-describedby', help.id);
        b.disabled = !enabled;
        b.append(el('b', null, o.label));
        if (o.detail) b.append(el('span', 'hq-career-opt-d', o.detail));
        b.onclick = () => cb.onOption(o.id);
        choices.append(b);
      }
      field.append(choices);
      layout.append(field);
    }
    const confirm = options.find((o) => o.id === LAYOUT_CONFIRM);
    if (confirm) {
      const b = button('hq-career-opt hq-career-layout-confirm');
      b.dataset.careerOption = confirm.id;
      // Chỉ khoá vì thiếu bộ phận/đạo cụ; phương án đủ nhưng sai do core phản hồi.
      b.disabled = !enabled || !preview?.complete;
      b.append(el('b', null, confirm.label));
      if (confirm.detail) b.append(el('span', 'hq-career-opt-d', confirm.detail));
      const reason = why || (!preview?.complete ? 'Chọn đủ một bộ phận ở mỗi ô trước khi chốt.' : '');
      b.onclick = () => cb.onOption(confirm.id);
      layout.append(b);
      if (reason) layout.append(el('p', 'hq-career-layout-why', reason));
    }
    return layout;
  }

  function renderEvidence(step, run, near, selectedObject) {
    const evidence = div('hq-career-evidence');
    evidence.dataset.careerEvidence = step.id;
    const picked = Array.isArray(run.selection) ? run.selection : [];
    const options = (step.options || []).filter((option) => option.id !== EVIDENCE_CONFIRM);
    const preview = evidencePreview(step, picked);
    const help = p('hq-career-evidence-help', 'Quan sát theo thứ tự bạn muốn. Bấm vật thể thật trong cảnh 3D hoặc nút tên đạo cụ ở trên, rồi chọn thẻ dấu hiệu tương ứng. Bấm lại thẻ để bỏ chọn; đổi đạo cụ để đọc tiếp.');
    help.id = 'hq-career-evidence-help';
    evidence.append(help);
    const status = div('hq-career-evidence-status');
    status.dataset.careerEvidencePreview = step.id;
    status.append(p('hq-career-evidence-summary', evidenceSummary(step, preview, picked)));
    evidence.append(status);

    const groups = new Map();
    for (const option of options) {
      if (!groups.has(option.object)) groups.set(option.object, []);
      groups.get(option.object).push(option);
    }
    for (const [object, cards] of groups) {
      const field = el('fieldset', 'hq-career-evidence-group');
      field.dataset.careerEvidenceObject = object;
      field.append(el('legend', null, cards[0].objectLabel || label(OBJECT, object)));
      const choices = div('hq-career-evidence-choices');
      for (const option of cards) {
        const b = button('hq-career-opt hq-career-evidence-option');
        b.dataset.careerOption = option.id;
        b.dataset.careerEvidenceOption = option.id;
        b.setAttribute('aria-pressed', String(picked.includes(option.id)));
        b.setAttribute('aria-describedby', help.id);
        b.disabled = !near || selectedObject == null || selectedObject !== option.object;
        b.append(el('b', null, option.label));
        if (option.detail) b.append(el('span', 'hq-career-opt-d', option.detail));
        b.append(el('span', 'hq-career-evidence-picked', picked.includes(option.id) ? 'Đã ghi · bấm lại để bỏ' : 'Chưa ghi'));
        b.onclick = () => cb.onOption(option.id);
        choices.append(b);
      }
      field.append(choices);
      const why = !near ? 'Chưa tới bàn làm — bấm Dẫn đường để đi tới.'
        : selectedObject !== object ? `Chọn ${cards[0].objectLabel || label(OBJECT, object)} trong cảnh 3D hoặc nút tên đạo cụ ở trên để ghi hoặc bỏ dấu hiệu.` : '';
      if (why) field.append(p('hq-career-evidence-why', why));
      evidence.append(field);
    }
    const confirm = step.options?.find((option) => option.id === EVIDENCE_CONFIRM);
    if (confirm) {
      const b = button('hq-career-opt hq-career-evidence-confirm');
      b.dataset.careerOption = confirm.id;
      b.dataset.careerEvidenceConfirm = step.id;
      b.disabled = !near; // Core kiểm chứng cứ; chốt không cần giữ một đạo cụ cụ thể.
      b.append(el('b', null, confirm.label));
      if (confirm.detail) b.append(el('span', 'hq-career-opt-d', confirm.detail));
      b.onclick = () => cb.onOption(confirm.id);
      evidence.append(b);
      if (!near) evidence.append(p('hq-career-evidence-why', 'Tới gần bàn làm để chốt các dấu hiệu.'));
    }
    return evidence;
  }

  // ============================ KHÂU ĐANG LÀM =================================
  // Bảng gọn dưới đáy, nền 3D vẫn nhìn và xoay được (overlay.compact).
  function renderRun() {
    const d = view.run || {};
    const q = d.quest, st = d.state, run = st && st.active, step = d.step;
    title.textContent = q ? q.title : 'Khâu đang làm';
    closeBtn.textContent = 'Tạm ẩn';
    closeBtn.setAttribute('aria-label', 'Tạm ẩn bảng — nhiệm vụ vẫn giữ nguyên');
    body.replaceChildren();
    const wrap = div('hq-career-run');
    wrap.dataset.careerView = 'run';
    if (!q || !run) {
      wrap.append(p('hq-career-empty', 'Chưa có nhiệm vụ đang làm.'));
      body.append(wrap);
      return;
    }

    const route = (q.routes || []).find((r) => r.id === run.routeId);
    const total = route && Array.isArray(route.steps) ? route.steps.length : 0;
    const meta = div('hq-career-meta');
    meta.append(chip(null, total ? `Khâu ${Math.min(run.stepIndex + 1, total)}/${total}` : `Khâu ${run.stepIndex + 1}`));
    if (route) meta.append(chip(null, `${String(route.id).toUpperCase()} · ${route.title}`));
    if (step && step.kind) meta.append(chip(null, label(KIND, step.kind)));
    if (Number.isFinite(q.budget) && q.budget > 0) {
      const meter = div('hq-career-meter');
      meter.append(el('span', null, `Nhịp đã dùng ${run.beats}/${q.budget}`));
      const bar = el('i');
      const v = Math.max(0, Math.min(100, Math.round((run.beats / q.budget) * 100)));
      bar.style.setProperty('--v', `${v}%`);
      meter.append(bar);
      meta.append(meter);
    } else {
      meta.append(chip(null, `Nhịp đã dùng ${run.beats}`));
    }
    if (run.mistakes) meta.append(chip('warn', `Đã chỉnh ${run.mistakes} lần`));
    if (run.assisted) meta.append(chip('assist', 'Đã có thầy hỗ trợ'));
    wrap.append(meta);
    const npc = journalNpc(d.journal, true);
    const echoes = questEchoes(d.world, q.id, run.routeId);

    if (step) {
      wrap.append(h4(step.title));
      if (step.evidence) {
        const cite = el('blockquote', 'hq-career-cite', step.evidence);
        wrap.append(cite);
      }
      if (step.hint) wrap.append(p('hq-career-hint', step.hint));

      const near = !!d.near;
      const sel = d.selectedObject;
      const targets = Array.isArray(d.targets) ? d.targets : [];
      const evidenceStep = step.kind === 'evidence';
      const objects = evidenceStep ? [...new Set((step.options || []).filter((option) => option.id !== EVIDENCE_CONFIRM).map((option) => option.object))] : [step.object];
      const objectName = (object) => targets.find((target) => target.id === object)?.label || (step.options || []).find((option) => option.object === object)?.objectLabel || label(OBJECT, object);
      const matched = sel != null && objects.includes(sel);

      // Khâu chứng cứ đọc nhiều vật thể, từng thẻ tự đối chiếu đạo cụ đang chọn.
      const objRow = div('hq-career-obj');
      objRow.append(el('span', 'need', `${evidenceStep ? 'Vật thể quan sát' : 'Vật thể cần'}: ${objects.map(objectName).join(' · ')}`));
      objRow.append(chip(sel == null ? 'miss' : matched ? 'ok' : 'miss', sel == null ? 'Chưa chọn vật trong cảnh' : `Đang chọn: ${objectName(sel)}${matched ? ' ✓' : ' ✗'}`));
      wrap.append(objRow);

      // Đạo cụ trong tầm: nút chọn vật thể tương đương (main khóa khoảng cách).
      // Không cần click canvas — bàn phím/cảm ứng dùng được, nút thật ≥44px.
      if (targets.length) {
        const tg = div('hq-career-targets');
        tg.setAttribute('role', 'group');
        tg.setAttribute('aria-label', 'Đạo cụ trong tầm — chọn vật thể để làm khâu này');
        tg.append(el('span', 'hq-career-targets-h', 'Đạo cụ trong tầm'));
        const row = div('hq-career-tgts');
        for (const t of targets) {
          const b = button('hq-career-tgt');
          b.dataset.careerTarget = t.id;
          b.disabled = !near;
          b.setAttribute('aria-pressed', String(sel != null && sel === t.id));
          b.setAttribute('aria-label', `Chọn ${t.label || label(OBJECT, t.object)}`);
          b.append(el('b', null, t.label || label(OBJECT, t.object)), el('small', 'hq-career-tgt-o', label(OBJECT, t.object)));
          b.onclick = () => cb.onSelectObject(t.id);
          row.append(b);
        }
        tg.append(row);
        if (!near) tg.append(el('span', 'hq-career-targets-why', 'Chưa tới bàn làm — bấm Dẫn đường để đi tới rồi chọn đạo cụ.'));
        wrap.append(tg);
      }

      // Khâu thường cần đạo cụ của khâu; thẻ chứng cứ cần đạo cụ riêng từng thẻ.
      const enabled = near && matched;
      const why = !near
        ? 'Chưa tới bàn làm — bấm Dẫn đường để đi tới.'
        : (!matched ? `Hãy chọn ${label(OBJECT, step.object)} trong cảnh 3D trước.` : '');
      if (evidenceStep) {
        wrap.append(renderEvidence(step, run, near, sel));
      } else if (step.kind === 'layout') {
        wrap.append(renderLayout(step, run, enabled, why));
      } else {
        // Chỉ khâu có thứ tự mới hiện số thứ tự; quan sát đối xứng giữ thẻ tự do.
        const picked = Array.isArray(run.selection) ? run.selection : [];
        const unordered = isUnorderedStep(step);
        if (unordered) wrap.append(p('hq-career-hint', 'Quan sát theo thứ tự bạn muốn'));
        if (picked.length && step.kind === 'sequence') {
          const seq = div('hq-career-seq');
          seq.setAttribute('aria-live', 'polite');
          const need = Array.isArray(step.solution) ? step.solution.length : 0;
          seq.append(el('span', null, `Đã chọn ${picked.length}${need ? ` / cần ${need}` : ''}${unordered ? ' dấu hiệu:' : ' theo thứ tự:'}`));
          const chipsBox = div('hq-career-seqchips');
          picked.forEach((id, i) => chipsBox.append(chip(null, unordered ? optLabel(step, id) : `${i + 1}. ${optLabel(step, id)}`)));
          seq.append(chipsBox);
          wrap.append(seq);
        } else if (picked.length) {
          const seq = div('hq-career-seq');
          seq.setAttribute('aria-live', 'polite');
          seq.append(el('span', null, `Đang chọn: ${picked.map((id) => optLabel(step, id)).join(', ')} — chờ chốt khâu.`));
          wrap.append(seq);
        }

        const opts = div('hq-career-opts');
        opts.setAttribute('role', 'group');
        opts.setAttribute('aria-label', 'Lựa chọn của khâu này');
        for (const o of step.options || []) {
          const b = button('hq-career-opt');
          b.dataset.careerOption = o.id;
          b.setAttribute('aria-pressed', String(picked.includes(o.id)));
          b.disabled = !enabled;
          b.append(el('b', null, o.label));
          if (o.detail) b.append(el('span', 'hq-career-opt-d', o.detail));
          if (why) b.append(el('small', 'hq-career-opt-why', why));
          b.onclick = () => cb.onOption(o.id);
          opts.append(b);
        }
        wrap.append(opts);
      }
    } else {
      wrap.append(p('hq-career-empty', 'Đang chuyển khâu…'));
    }

    // Thông báo/hint từ core (sai có gợi ý, không softlock)
    const msg = div('hq-career-msg');
    msg.setAttribute('role', 'status');
    msg.setAttribute('aria-live', 'polite');
    if (d.message) msg.append(p(null, d.message));
    wrap.append(msg);

    if (npc || echoes.length) {
      const context = disclosure('run-context', 'Lời nhắn và dấu ấn liên quan', 'hq-career-run-context');
      if (npc) context.append(npc);
      for (const edge of echoes) context.append(echoCard(edge));
      wrap.append(context);
    }
    wrap.append(runActions(q));
    body.append(wrap);
  }

  function runActions(q) {
    const acts = div('hq-career-acts');
    acts.dataset.careerView = 'run-actions';
    if (confirmAsk === 'assist') {
      acts.append(p('hq-career-confirm', 'Xin thầy nghề hỗ trợ khâu này? Khâu sẽ được ghi chú «có hỗ trợ» trong kết quả nhiệm vụ.'));
      const yes = button('hq-career-btn gold', 'Đồng ý xin hỗ trợ');
      yes.dataset.careerAct = 'assist-confirm';
      yes.onclick = () => { confirmAsk = null; rerender('run'); cb.onAssist(); };
      const no = button('hq-career-btn', 'Quay lại khâu');
      no.dataset.careerAct = 'assist-back';
      no.onclick = () => { confirmAsk = null; rerender('run'); };
      acts.append(yes, no);
      return acts;
    }
    if (confirmAsk === 'cancel') {
      acts.append(p('hq-career-confirm', 'Bỏ nhiệm vụ này? Các mốc đã chốt của lượt đang làm sẽ mất; nhiệm vụ đã hoàn thành trước đó vẫn giữ nguyên.'));
      const yes = button('hq-career-btn danger', 'Bỏ nhiệm vụ');
      yes.dataset.careerAct = 'cancel-confirm';
      yes.onclick = () => { confirmAsk = null; rerender('run'); cb.onCancel(); };
      const no = button('hq-career-btn', 'Tiếp tục làm');
      no.dataset.careerAct = 'cancel-back';
      no.onclick = () => { confirmAsk = null; rerender('run'); };
      acts.append(yes, no);
      return acts;
    }
    const near = !!(view.run && view.run.near);
    if (!near) {
      const go = button('hq-career-btn gold', '🧭 Dẫn đường tới bàn làm');
      go.dataset.careerAct = 'go';
      go.onclick = () => cb.onGo();
      acts.append(go);
    }
    const assist = button('hq-career-btn', 'Xin thầy hỗ trợ');
    assist.dataset.careerAct = 'assist';
    assist.onclick = () => { confirmAsk = 'assist'; rerender('run'); };
    const cancel = button('hq-career-btn danger', 'Bỏ nhiệm vụ');
    cancel.dataset.careerAct = 'cancel';
    cancel.onclick = () => { confirmAsk = 'cancel'; rerender('run'); };
    acts.append(assist, cancel);
    if (cb.onBoard) {
      const boardBtn = button('hq-career-btn', '📜 Danh mục nghề');
      boardBtn.dataset.careerAct = 'board';
      boardBtn.setAttribute('aria-label', 'Mở danh mục nhiệm vụ nghề');
      boardBtn.onclick = () => cb.onBoard();
      acts.append(boardBtn);
    }
    acts.append(p('hq-career-note', 'Tạm ẩn bảng không mất mốc đã chốt — phím Thoát hoặc nút Tạm ẩn.'));
    return acts;
  }

  // ============================ KẾT QUẢ =======================================
  function renderResult() {
    const d = view.result || {};
    const q = d.quest, st = d.state, last = st && st.last, practiceResult = d.practice;
    title.textContent = practiceResult ? 'Kết quả bài luyện' : 'Kết quả nhiệm vụ';
    closeBtn.textContent = 'Đóng';
    body.replaceChildren();
    const wrap = div('hq-career-result');
    wrap.dataset.careerView = 'result';
    if (!q) { wrap.append(p('hq-career-empty', 'Chưa có nhiệm vụ để xem kết quả.')); body.append(wrap); return; }

    if (practiceResult) {
      const feedback = el('p', 'hq-career-result-head', practiceResult.title);
      feedback.dataset.careerPracticeResult = practiceResult.recorded ? 'recorded' : 'observed';
      wrap.append(feedback, p('hq-career-note', d.message));
    } else {
      wrap.append(el('p', 'hq-career-result-head', `✓ ${q.title} — hoàn thành`));
    }
    if (!practiceResult && last && last.questId === q.id) {
      const route = (q.routes || []).find((r) => r.id === last.routeId);
      const meta = div('hq-career-meta');
      meta.append(chip(null, route ? `${String(route.id).toUpperCase()} · ${route.title}` : `Đường ${last.routeId}`));
      meta.append(chip(null, `Nhịp đã dùng ${last.beats}`));
      meta.append(chip(last.assisted ? 'assist' : 'ok', last.assisted ? 'Có thầy nghề hỗ trợ' : 'Tự làm trọn'));
      wrap.append(meta);
    }

    const routeDone = (q.routes || []).find((r) => r.id === (practiceResult?.routeId ?? (last?.questId === q.id ? last.routeId : st?.completed?.[q.id]?.routeId)));
    const outcomes = groupOutcomes(d.world?.outcomes, q.id);
    const earned = outcomes.find((item) => item.routeId === routeDone?.id);
    const sec = div('hq-career-result-sec');
    sec.append(h4('Dấu ấn ở xưởng'));
    if (outcomes.length) {
      const list = el('ul', 'hq-career-world-list');
      for (const item of outcomes) list.append(outcomeCard(item));
      sec.append(list);
    }
    if (earned && routeDone?.method) sec.append(p('hq-career-note', `Phương pháp đã ghi trong sổ: ${label(METHOD, routeDone.method)}.`));
    if (!earned) sec.append(p('hq-career-note', 'Đơn đã bàn giao. Tự làm các khâu còn thiếu khi luyện lại để ghi dấu ấn cho cách này.'));
    wrap.append(sec);

    if (d.journal) {
      const npc = journalNpc(d.journal);
      if (npc) wrap.append(npc);
      const next = journalNext(d.journal);
      if (next) wrap.append(next);
      const practice = journalPractice(d.journal);
      if (practice) wrap.append(practice);
    }
    const acts = div('hq-career-acts');
    const next = !d.journal && (d.world?.echoes || []).find((edge) => edge.from === earned?.key && !st?.completed?.[edge.toQuestId]);
    if (next) {
      acts.append(echoCard(next));
      const follow = button('hq-career-btn gold', 'Xem việc nối tiếp');
      follow.dataset.careerAct = 'follow';
      follow.onclick = () => cb.onChooseQuest(next.toQuestId);
      acts.append(follow);
    }
    const replay = button(next || d.journal?.next ? 'hq-career-btn' : 'hq-career-btn gold', 'Chơi lại nhiệm vụ');
    replay.dataset.careerAct = 'replay';
    replay.onclick = () => cb.onReplay();
    const back = button('hq-career-btn', 'Về danh mục nhiệm vụ');
    back.dataset.careerAct = 'board';
    back.onclick = () => cb.onBoard ? cb.onBoard() : closeFromUser();
    acts.append(replay, back);
    wrap.append(acts);
    body.append(wrap);
  }

  // ============================ PHỤC HỒI LƯU ==================================
  function renderRecovery() {
    const s = (view.recovery && view.recovery.status) || {};
    title.textContent = 'Lưu nhiệm vụ nghề';
    closeBtn.textContent = 'Đóng';
    body.replaceChildren();
    const wrap = div('hq-career-recovery');
    wrap.dataset.careerView = 'recovery';
    if (s.blocked) {
      wrap.append(p('hq-career-empty', 'Bảng nhiệm vụ chưa nạp được từ bộ lưu trên máy.'));
      wrap.append(el('p', 'hq-career-error', SAVE_REASON[s.reason] || 'Chưa đọc được dữ liệu lưu. Hãy xuất bản dự phòng rồi thử nạp lại.'));
      wrap.append(p('hq-career-note', 'Dữ liệu gốc chưa bị ghi đè — có thể thử nạp lại hoặc xuất thô để soi.'));
    } else if (s.failed) {
      wrap.append(el('p', 'hq-career-error', SAVE_REASON[s.reason] || 'Chưa lưu được mốc nghề. Tiến trình trước đó được giữ nguyên.'));
      wrap.append(p('hq-career-note', 'Thử lưu lại để chốt đúng một lần; hoặc xuất bản dự phòng trước khi rời trang.'));
    } else {
      wrap.append(p('hq-career-empty', 'Bảng nhiệm vụ lưu tốt trên máy của bạn.'));
    }
    const acts = div('hq-career-acts');
    if (s.blocked || s.failed) {
      const retry = button('hq-career-btn gold', 'Thử nạp lại');
      retry.dataset.careerAct = 'retry';
      retry.onclick = () => cb.onRetry();
      acts.append(retry);
    }
    const exp = button('hq-career-btn', 'Xuất dữ liệu thô');
    exp.dataset.careerAct = 'export';
    exp.onclick = () => cb.onExport();
    acts.append(exp);
    wrap.append(acts);
    body.append(wrap);
  }

  // ============================ API HỢP ĐỒNG ==================================
  return {
    showBoard(payload = {}) {
      view.board = payload;
      if (payload.selectedQuest != null) selectedQuestId = payload.selectedQuest;
      openOverlay('board');
    },
    showRun(payload = {}) {
      view.run = payload;
      confirmAsk = null;
      const preview = payload.step?.kind === 'layout' ? layoutPreview(payload.step, payload.state?.active?.selection || []) : null;
      const metrics = preview?.checks.map((check) => `${check.label} ${preview.totals[check.id]}: ${check.met ? 'đạt' : 'chưa đạt'}`).join('. ');
      const evidence = payload.step?.kind === 'evidence' ? evidenceSummary(payload.step, evidencePreview(payload.step, payload.state?.active?.selection || []), payload.state?.active?.selection || []) : '';
      const message = [payload.message, metrics, evidence].filter(Boolean).join(' ');
      if (announcement.textContent !== message) announcement.textContent = message;
      openOverlay('run');
    },
    showResult(payload = {}) {
      view.result = payload;
      openOverlay('result');
    },
    showRecovery(payload = {}) {
      view.recovery = payload || {};
      openOverlay('recovery');
    },
    updateHud(d = {}) {
      const q = d.quest, st = d.state, run = st && st.active;
      if (!d.visible || !q || !run) { hud.hidden = true; return; }
      hud.hidden = false;
      hudTitle.textContent = `${String(q.id).toUpperCase()} · ${q.title}`;
      const route = (q.routes || []).find((r) => r.id === run.routeId);
      const total = route && Array.isArray(route.steps) ? route.steps.length : 0;
      const bits = [total ? `Khâu ${Math.min(run.stepIndex + 1, total)}/${total}` : `Khâu ${run.stepIndex + 1}`];
      if (route) bits.push(`${String(route.id).toUpperCase()} · ${route.title}`);
      const chapter = d.journal?.chapters?.find((item) => item.quests?.includes(q.id));
      if (chapter) bits.push(`${chapter.title} ${chapter.done}/${chapter.total}`);
      hudLine.textContent = bits.join(' · ');
      hudMain.setAttribute('aria-label', `Mở bảng nhiệm vụ ${q.title}`);
      hudMain.onclick = () => cb.onChooseQuest(q.id);
      hudGo.setAttribute('aria-label', `Dẫn đường tới ${q.title}`);
      hudGo.onclick = () => cb.onGo();
    },
    close() {
      hideOverlay();
    },
    destroy() {
      this.close();
      hudMain.onclick = null;
      hudGo.onclick = null;
      closeBtn.onclick = null;
      hud.remove();
      overlay.remove();
    },
    get isOpen() { return !overlay.hidden; },
  };
}
