// ============================================================================
//  AI CHAT UI MODULE — Giải Mệnh Bát Tự (App Gốc)
//  Pure presentation & safe formatting helpers (zero side effects, XSS-safe).
//  Đồng bộ 5 theme Dụng Thần (木火土金水) + chế độ Nghịch Thiên Cải Mệnh.
// ============================================================================

export function escHtml(str) {
  return String(str == null ? '' : str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Huy hiệu ấn triện vector SVG cho Thầy Giải Mệnh / Nghịch Thiên Cải Mệnh.
 * Gọn nhẹ (< 700 B), không dùng filter blur nặng, tự ăn màu theo CSS token.
 */
export function getMasterCrestSvg(isLow = false) {
  const ch = isLow ? '改' : '解';
  return `<svg class="ai-crest-svg" viewBox="0 0 36 36" width="32" height="32" aria-hidden="true">
    <circle cx="18" cy="18" r="16.5" fill="none" stroke="currentColor" stroke-opacity="0.45" stroke-width="1"/>
    <circle cx="18" cy="18" r="13.2" fill="currentColor" fill-opacity="0.10" stroke="currentColor" stroke-opacity="0.82" stroke-width="1.2"/>
    <path d="M18 1.5v3M18 31.5v3M1.5 18h3M31.5 18h3" stroke="currentColor" stroke-opacity="0.5" stroke-width="1" stroke-linecap="round"/>
    <text x="18" y="23.2" text-anchor="middle" font-family="'Noto Serif SC','Ma Shan Zheng',serif" font-size="14.5" font-weight="700" fill="currentColor">${ch}</text>
  </svg>`;
}

/**
 * Tóm tắt lá số đang mở cho thanh ngữ cảnh AI (an toàn khi thiếu field).
 */
export function extractChartSnapshot(result, helpers = {}) {
  if (!result || !result.chart) return null;
  const { GAN = {}, WX_VI = {} } = helpers;
  const inp = result.chart.input || {};
  const pad2 = (n) => String(n == null ? '' : n).padStart(2, '0');
  const dateLabel = (inp.day && inp.month && inp.year)
    ? `${pad2(inp.day)}/${pad2(inp.month)}/${inp.year}`
    : '';
  const genderLabel = inp.gender === 'Nữ' || inp.gender === 'female' || inp.gender === 'F' ? 'Nữ' : (inp.gender ? 'Nam' : '');

  const dmObj = (result.chart.dayMaster && typeof result.chart.dayMaster === 'object') ? result.chart.dayMaster : null;
  const dmGan = result.chart.dayGan || dmObj?.gan || result.chart.pillars?.day?.gan || result.chart.day?.gan || '';
  const dmInfo = dmObj || (dmGan ? GAN[dmGan] : null);
  const dmWx = dmInfo?.wx || result.chart.day?.wx || '';
  const dmName = dmInfo?.vi || (typeof dmGan === 'string' ? dmGan : '');
  const dmWxVi = dmWx ? (WX_VI[dmWx] || dmWx) : '';
  const dmLabel = dmName ? `${dmName}${dmWxVi ? ' ' + dmWxVi : ''}` : '';

  const yongWx = result.yong?.primary || '';
  const yongLabel = yongWx ? (WX_VI[yongWx] || yongWx) : '';
  const score = typeof result.synthesis?.score === 'number' ? Math.round(result.synthesis.score) : null;
  const strong = result.strength ? (result.strength.strong ? 'Thân vượng' : 'Thân nhược') : '';

  return {
    dateLabel,
    genderLabel,
    dmLabel,
    yongWx,
    yongLabel,
    score,
    strong,
    lowScore: score != null && score < 46,
  };
}

/**
 * Thanh ngữ cảnh lá số nằm ngay dưới tiêu đề popup chat.
 * - Đã có lá số: hiển thị rõ lá số AI đang phân tích (tránh nhầm lẫn).
 * - Chưa có lá số: nút 1-chạm «Xem lá số mẫu» / «Nhập ngày sinh» thân thiện.
 */
export function renderChartContextHtml(result, helpers = {}) {
  const snap = extractChartSnapshot(result, helpers);
  if (!snap) {
    return `<div class="ai-ctx-empty">
      <div class="ai-ctx-empty-text">
        <span class="ai-ctx-dot is-warn" aria-hidden="true"></span>
        <span>Chưa lập lá số — chọn nhanh để bắt đầu luận giải:</span>
      </div>
      <div class="ai-ctx-empty-actions">
        <button type="button" class="ai-ctx-btn ai-ctx-btn-primary" data-ai-action="sample">✨ Thử lá số mẫu</button>
        <button type="button" class="ai-ctx-btn" data-ai-action="focus-birth">📝 Nhập ngày sinh</button>
      </div>
    </div>`;
  }
  const pills = [];
  if (snap.dateLabel) {
    pills.push(`<span class="ai-ctx-pill ai-ctx-date">📅 ${escHtml(snap.dateLabel)}${snap.genderLabel ? ' · ' + escHtml(snap.genderLabel) : ''}</span>`);
  }
  if (snap.dmLabel) {
    pills.push(`<span class="ai-ctx-pill">☯ Nhật Chủ: <b>${escHtml(snap.dmLabel)}</b></span>`);
  }
  if (snap.yongLabel) {
    pills.push(`<span class="ai-ctx-pill ai-ctx-yong">🧭 Dụng <b>${escHtml(snap.yongLabel)}</b></span>`);
  }
  if (snap.score != null) {
    const tone = snap.lowScore ? 'is-low' : (snap.score >= 52 ? 'is-good' : 'is-mid');
    pills.push(`<span class="ai-ctx-pill ai-ctx-score ${tone}">★ ${snap.score}/100</span>`);
  }
  return `<div class="ai-ctx-active">
    <span class="ai-ctx-tag" title="Lá số đang được dùng làm ngữ cảnh trả lời">Đang luận</span>
    <div class="ai-ctx-pills">${pills.join('')}</div>
  </div>`;
}

const STARTER_CARDS_DEFAULT = [
  {
    icon: '📊',
    title: 'Vận năm & Tài lộc',
    desc: 'Lưu niên năm nay cát hung, có nên đầu tư hay chuyển việc?',
    q: 'Năm nay vận tôi ra sao? Tài lộc có khởi sắc không và nên cẩn trọng điều gì?',
  },
  {
    icon: '💕',
    title: 'Tình duyên & Gia đạo',
    desc: 'Cung phu thê, thời điểm gặp duyên tốt và cách giữ hòa khí',
    q: 'Tình duyên và gia đạo của tôi ra sao? Năm nào dễ gặp duyên lành hoặc có hỷ sự?',
  },
  {
    icon: '🎯',
    title: 'Sự nghiệp & Cải vận',
    desc: 'Ngành nghề hợp Dụng Thần và bước hành động đổi vận thiết thực',
    q: 'Tôi hợp nghề nghiệp hướng nào nhất và nên làm gì cụ thể để cải vận tốt hơn?',
  },
  {
    icon: '📅',
    title: 'Hôm nay & Phong thủy',
    desc: 'Giờ tốt, hướng cát hung hôm nay và bố trí không gian hợp mệnh',
    q: 'Hôm nay tốt hay xấu? Giờ nào tốt, hướng nào hợp mệnh và nên lưu ý gì?',
  },
];

const STARTER_CARDS_LOW = [
  {
    icon: '🔥',
    title: 'Lộ trình Cải Mệnh gốc',
    desc: 'Bắt bệnh tận gốc và 3 bước hành động ngay tuần này',
    q: 'Luận giúp con NGHỊCH THIÊN CẢI MỆNH cho lá số này: điểm nghẽn gốc ở đâu, hóa giải 3 tầng Hình/Tâm/Nghiệp thế nào và bắt đầu từ bước nào ngay tuần này?',
  },
  {
    icon: '⏰',
    title: 'Thời điểm vàng khởi sắc',
    desc: 'Đại vận và lưu niên nào mở cửa tài lộc, quý nhân trợ lực',
    q: 'Trong các năm tới, năm nào và đại vận nào là thời điểm vàng để tôi bứt phá?',
  },
  {
    icon: '🎯',
    title: 'Nghề hợp Dụng Thần',
    desc: 'Chọn môi trường, hướng đi và đối tác giúp bù khuyết lá số',
    q: 'Với lá số này, tôi nên chọn ngành nghề, phương hướng và cách hợp tác ra sao để đỡ vất vả hơn?',
  },
  {
    icon: '🧭',
    title: 'Phong thủy & Thói quen',
    desc: 'Điều chỉnh nhà ở, sức khỏe Đông y và nhịp sinh hoạt bổ Dụng',
    q: 'Nên bố trí hướng nhà, màu sắc và chăm sóc sức khỏe Đông y ra sao để bổ Dụng Thần?',
  },
];

const STARTER_CARDS_EDU = [
  {
    icon: '📖',
    title: 'Cấu trúc Cách Cục',
    desc: 'Phân tích Nguyệt lệnh, Dụng Thần và thành bại theo Tử Bình',
    q: 'Giải thích cấu trúc cách cục, Nguyệt lệnh và lý do chọn Dụng Thần của lá số này kèm dẫn chứng cổ pháp.',
  },
  {
    icon: '⚖️',
    title: 'Tương tác Tứ Trụ',
    desc: 'Hợp, Xung, Hình, Hại, Phá và ảnh hưởng đến lực ngũ hành',
    q: 'Phân tích các tổ hợp Hợp/Xung/Hình/Hại trong Tứ Trụ và mức độ ảnh hưởng đến bản khí.',
  },
  {
    icon: '🧭',
    title: 'Chuỗi Đại Vận',
    desc: 'So sánh các đại vận thuận/nghịch Dụng Thần và lưu niên trọng điểm',
    q: 'Đánh giá tiến trình các Đại Vận chính và giai đoạn chuyển vận đáng chú ý.',
  },
  {
    icon: '🔍',
    title: 'Tra cứu Thư viện',
    desc: 'Đối chiếu nhận định với nguyên văn kinh điển cổ pháp',
    q: 'Trích dẫn các nguyên lý kinh điển tiêu biểu nhất ứng với lá số hiện tại.',
  },
];

/**
 * Thẻ chào mừng thân thiện hiển thị khi mới mở khung chat hoặc sau khi bấm Chat mới.
 */
export function renderWelcomeCardHtml({ brand, hasChart, returningTopic = '', eduOrIos = false }) {
  const isLow = brand?.zh === '逆天改命';
  const cards = eduOrIos ? STARTER_CARDS_EDU : (isLow ? STARTER_CARDS_LOW : STARTER_CARDS_DEFAULT);
  const title = brand?.vi || 'Giải Mệnh với Chuyên Gia';
  const zh = brand?.zh || '專家解命';

  let greetText = String(brand?.greet || '').replace(/^(?:📜|🙏|📖|👋)\s*/u, '');
  if (returningTopic && !eduOrIos) {
    greetText = `Chào bạn quay lại! Lần trước bạn có hỏi về «${returningTopic}…». Lá số đã sẵn sàng — bạn muốn đào sâu tiếp hay hỏi chủ đề mới?`;
  }

  const startersHtml = cards.map((c) => `
    <button type="button" class="ai-starter-btn" data-q="${escHtml(c.q)}">
      <span class="ai-starter-icon" aria-hidden="true">${c.icon}</span>
      <span class="ai-starter-body">
        <span class="ai-starter-title">${escHtml(c.title)}</span>
        <span class="ai-starter-desc">${escHtml(c.desc)}</span>
      </span>
    </button>`).join('');

  return `<div class="ai-welcome${isLow ? ' is-low' : ''}">
    <div class="ai-welcome-hero">
      <div class="ai-welcome-crest">${getMasterCrestSvg(isLow)}</div>
      <div class="ai-welcome-head">
        <div class="ai-welcome-title">${escHtml(title)} <span class="zh">${escHtml(zh)}</span></div>
        <div class="ai-welcome-sub">${isLow ? 'Mệnh do ta tạo · Chuyên gia đồng hành chuyển tâm hóa giải tận gốc' : (eduOrIos ? 'Chuyên gia đối chiếu cổ pháp · Dẫn chứng minh bạch' : 'Chuyên gia Tử Bình luận giải cá nhân hóa dựa trên Tứ Trụ chuẩn')}</div>
      </div>
    </div>
    <p class="ai-welcome-greet">${escHtml(greetText)}</p>
    <div class="ai-starter-label">${hasChart ? 'Gợi ý bắt đầu nhanh (bấm để hỏi ngay):' : 'Các chủ đề bạn có thể hỏi (chọn lá số ở trên rồi bấm):'}</div>
    <div class="ai-starter-grid">${startersHtml}</div>
  </div>`;
}

/**
 * Định dạng Markdown an toàn XSS cho câu trả lời AI:
 * - Escape HTML trước toàn bộ chuỗi nguồn
 * - Hỗ trợ ## / ###, bullet list (- • *), numbered list (1. / 1)), blockquote (>), divider (---)
 * - Không phụ thuộc white-space: pre-wrap nên không bị phình khoảng trắng quanh danh sách/tiêu đề.
 */
export function formatAiMarkdown(rawText) {
  const inline = (t) => escHtml(t)
    .replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[^*`])\*([^*\n`]+)\*/g, '$1<em>$2</em>')
    .replace(/`([^`\n]+)`/g, '<code>$1</code>');

  const lines = String(rawText == null ? '' : rawText).replace(/\r\n?/g, '\n').split('\n');
  const blocks = [];
  let para = [];
  let listType = null; // 'ul' | 'ol'
  let listItems = [];
  let quoteLines = [];

  const flushPara = () => {
    if (!para.length) return;
    blocks.push(`<p class="md-p">${para.map(inline).join('<br>')}</p>`);
    para = [];
  };
  const flushList = () => {
    if (!listType || !listItems.length) return;
    const cls = listType === 'ul' ? 'md-list' : 'md-olist';
    blocks.push(`<${listType} class="${cls}">${listItems.map((it) => `<li>${inline(it)}</li>`).join('')}</${listType}>`);
    listType = null;
    listItems = [];
  };
  const flushQuote = () => {
    if (!quoteLines.length) return;
    blocks.push(`<blockquote class="md-quote">${quoteLines.map(inline).join('<br>')}</blockquote>`);
    quoteLines = [];
  };
  const flushAll = () => { flushPara(); flushList(); flushQuote(); };

  for (const raw of lines) {
    const trimmed = raw.trim();
    if (!trimmed) {
      flushAll();
      continue;
    }
    if (/^([-─—_=*])\1{2,}$/.test(trimmed)) {
      flushAll();
      blocks.push('<hr class="md-hr">');
      continue;
    }
    const h2 = raw.match(/^\s*#{1,2}\s+(.+)$/);
    if (h2) {
      flushAll();
      blocks.push(`<h4 class="md-h md-h2">${inline(h2[1].trim())}</h4>`);
      continue;
    }
    const h3 = raw.match(/^\s*#{3,4}\s+(.+)$/);
    if (h3) {
      flushAll();
      blocks.push(`<h5 class="md-h md-h3">${inline(h3[1].trim())}</h5>`);
      continue;
    }
    const qm = raw.match(/^\s*>\s?(.*)$/);
    if (qm) {
      flushPara();
      flushList();
      quoteLines.push(qm[1]);
      continue;
    }
    const ul = raw.match(/^\s*[-•*]\s+(.+)$/);
    if (ul) {
      flushPara();
      flushQuote();
      if (listType !== 'ul') { flushList(); listType = 'ul'; }
      listItems.push(ul[1]);
      continue;
    }
    const ol = raw.match(/^\s*(\d+)[.)]\s+(.+)$/);
    if (ol) {
      flushPara();
      flushQuote();
      if (listType !== 'ol') { flushList(); listType = 'ol'; }
      listItems.push(ol[2]);
      continue;
    }
    flushList();
    flushQuote();
    para.push(raw);
  }
  flushAll();
  return blocks.join('');
}

/**
 * Trạng thái đang suy luận 3 hạt khí GPU-only (chỉ mount khi đang chờ token).
 */
export function renderThinkingHtml(phaseText = 'Chuyên gia đang tra lá số & luận giải…') {
  return `<div class="ai-thinking" role="status" aria-live="polite">
    <span class="ai-dots" aria-hidden="true"><span></span><span></span><span></span></span>
    <span class="ai-thinking-label">${escHtml(phaseText)}</span>
  </div>`;
}

/**
 * Pill kiểm chứng Neo thân thiện người dùng (không inline style, không rò chuỗi admin).
 */
export function buildNeoBadgeNodes(neo) {
  if (!neo || neo.score == null) return null;
  // [CHIP_SOFT 31/12] hasRedFlag + đếm «điểm lệch» chỉ tính conflict HARD (main.js tách qua
  //   splitNeoConflicts theo phủ TỪNG TRƯỜNG của két); conflict soft chỉ liệt kê CUỐI list với
  //   dấu ✓ trung tính (không CSS mới). Chip cũ lưu trước Phase 2 (không có conflictsHard) →
  //   fallback đếm cả conflicts như trước — hành vi cũ giữ nguyên ở chỗ két không phủ.
  const hasWarn = !!neo.hasRedFlag;
  const hardC = Array.isArray(neo.conflictsHard) ? neo.conflictsHard : (Array.isArray(neo.conflicts) ? neo.conflicts : []);
  const softC = Array.isArray(neo.conflictsSoft) ? neo.conflictsSoft : [];
  const hardCount = Array.isArray(neo.conflictsHard) ? neo.conflictsHard.length : hardC.length;
  const conflicts = hardC.concat(softC.map((c) => Object.assign({}, c, { soft: true })));

  const chip = document.createElement('button');
  chip.type = 'button';
  chip.className = `ai-neo-chip ${hasWarn ? 'is-warn' : 'is-ok'}`;
  chip.setAttribute('aria-expanded', 'false');
  // [CHIP_SOFT_TEXT 31/12] chỉ-soft (chip MỚI có conflictsHard, hard=0) → KHÔNG in % neoScore
  //   («✓» cạnh «0%» tự mâu thuẫn): in «Khớp lá số · N ghi chú đối chiếu». Không in «mốc»:
  //   totalChecked = matches + conflicts (neo-checker.js:532) — khi hard=0 số còn lại chính là
  //   conflict đã bỏ đếm → vô nghĩa. hard>0 giữ nguyên định dạng + thêm « · M ghi chú đối chiếu»
  //   nếu có soft. Chip CŨ (không có conflictsHard — dữ liệu localStorage/legacy) và chip không
  //   conflict nào → NGUYÊN VĂN như trước (fallback/fixture, không hồi quy).
  const softOnly = Array.isArray(neo.conflictsHard) && !hardCount && conflicts.length > 0;
  const softNote = hardCount && softC.length ? ` · ${escHtml(softC.length)} ghi chú đối chiếu` : '';
  chip.innerHTML = `<span class="ai-neo-ico" aria-hidden="true">${hasWarn ? '⚠' : '✓'}</span>`
    + (softOnly
      ? `<span>Khớp lá số · ${escHtml(conflicts.length)} ghi chú đối chiếu</span>`
      : `<span>Đối chiếu lá số <b>${escHtml(neo.score)}%</b> · ${escHtml(neo.totalChecked)} mốc`
        + `${hardCount ? ` · ${escHtml(hardCount)} điểm lệch` : (conflicts.length ? ` · ${escHtml(conflicts.length)} ghi chú đối chiếu` : ' · khớp dữ liệu')}${softNote}</span>`)
    + `<span class="ai-neo-chev" aria-hidden="true">▾</span>`;

  const det = document.createElement('div');
  det.className = 'ai-neo-detail hidden';
  const conflictHtml = conflicts.length
    ? `<div class="ai-neo-conflicts"><b>Điểm cần lưu ý đối chiếu:</b><ul>${conflicts.map((c) => c.soft
      ? `<li>✓ <b>[${escHtml(c.type || '?')}]</b> diễn giải «${escHtml(c.said || '?')}» — lá số ghi «${escHtml(c.brief || '?')}» (thông tin — khớp két đã ghi, không tính điểm lệch)</li>`
      : `<li><b>[${escHtml(c.type || '?')}]</b> diễn giải «${escHtml(c.said || '?')}» — lá số ghi «${escHtml(c.brief || '?')}»</li>`).join('')}</ul></div>`
    : `<div class="ai-neo-pass">✅ Toàn bộ mốc ngũ hành, can chi và vận hạn nêu trong bài đều khớp với lá số đã tính.</div>`;
  det.innerHTML = `<p class="ai-neo-lead"><b>Kiểm chứng tự động:</b> đối chiếu từng mốc dữ liệu trong câu trả lời với Tứ Trụ tính bằng thuật toán.</p>${conflictHtml}`;

  chip.addEventListener('click', () => {
    const open = det.classList.toggle('hidden') === false;
    chip.setAttribute('aria-expanded', open ? 'true' : 'false');
    chip.classList.toggle('is-open', open);
  });

  return { chip, det };
}

/**
 * Thẻ thông báo nhẹ nhàng khi huỷ hoặc lỗi kết nối kèm nút Thử lại 1 chạm.
 */
export function renderErrorCardHtml({ message = '', isAborted = false, lastQuestion = '' }) {
  const safeQ = escHtml(lastQuestion);
  if (isAborted) {
    return `<div class="ai-err-card is-abort">
      <div class="ai-err-title">⏹ Đã tạm dừng câu trả lời</div>
      <p class="ai-err-desc">Bạn có thể tiếp tục đặt câu hỏi khác hoặc gửi lại câu vừa rồi.</p>
      ${safeQ ? `<div class="ai-err-actions"><button type="button" class="ai-err-btn" data-ai-retry="${safeQ}">↻ Hỏi lại câu này</button></div>` : ''}
    </div>`;
  }
  return `<div class="ai-err-card is-error">
    <div class="ai-err-title">⚠ Chưa thể kết nối luận giải lúc này</div>
    <p class="ai-err-desc">${escHtml(message || 'Kết nối tạm gián đoạn. Bạn vui lòng thử lại hoặc kiểm tra cài đặt.')}</p>
    <div class="ai-err-actions">
      ${safeQ ? `<button type="button" class="ai-err-btn ai-err-btn-primary" data-ai-retry="${safeQ}">↻ Thử lại</button>` : ''}
      <button type="button" class="ai-err-btn" data-ai-action="open-settings">⚙ Kiểm tra cài đặt</button>
    </div>
  </div>`;
}
