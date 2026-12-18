// ============================================================================
//  src/ui/studio-shell.js — Imperial Meridian Studio Shell
//  Toàn bộ khung điều hành cho trang Bát Tự:
//    1. Sticky Studio Topbar (.studio-topbar) — trạng thái lá số, toggle 3-tầng trích dẫn, Chuyên Gia CTA
//    2. Executive Interactive Bento Destiny Overview (#bento-destiny) — 4 ô tương tác sống động:
//       - Click Vòng Điểm -> mở/đóng Phân Rã 5 Trục Điểm + chạy lại hiệu ứng vẽ vòng
//       - Click 4 Mini Trụ -> nhảy & soi sâu ngay trong Tứ Trụ Live Pillar Inspector
//       - Click Dụng / Hỷ / Kỵ -> đổi tức thì La Bàn Chỉ Dẫn Hành Động (hướng, màu, nghề, số, vật liệu)
//    3. Desktop Sticky Left Chapter Rail (#studio-rail) — Chương I..X + Scroll-spy + Chế độ Tập Trung
//  Tất cả dùng DOM/escape an toàn, zero backdrop-filter, không phá bất kỳ ID hay hành vi cũ nào.
// ============================================================================
import { WX_REMEDY } from '../engine/remedy.js';

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
const WX_LABEL = { 木: 'Mộc', 火: 'Hỏa', 土: 'Thổ', 金: 'Kim', 水: 'Thủy' };
const WX_CLS = { 木: 'wx-木', 火: 'wx-火', 土: 'wx-土', 金: 'wx-金', 水: 'wx-水' };
const CITE_COMPACT_KEY = 'bazi-cite-compact';

function _esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}

let _focusMode = false;
let _focusGrpIndex = 0;
let _railIO = null;
let _railBound = false;

export function getStudioFocusState() {
  return { focusMode: _focusMode, focusGrpIndex: _focusGrpIndex };
}

/**
 * Khởi tạo thanh Topbar dính (.studio-topbar) & nút chuyển chế độ Trích dẫn 3 tầng.
 */
export function initStudioTopbar({ onOpenAi } = {}) {
  if (typeof document === 'undefined') return;
  const citeBtn = document.getElementById('cite-mode-btn');
  const aiBtn = document.getElementById('topbar-ai-btn');
  const formToggle = document.getElementById('topbar-edit-btn');

  // Khôi phục chế độ hiển thị trích dẫn (mặc định: Đủ 3 tầng)
  let compact = false;
  try { compact = localStorage.getItem(CITE_COMPACT_KEY) === '1'; } catch (_) {}
  const applyCiteMode = (isCompact) => {
    document.body.classList.toggle('cite-compact', !!isCompact);
    if (citeBtn) {
      citeBtn.setAttribute('aria-pressed', isCompact ? 'true' : 'false');
      citeBtn.innerHTML = isCompact
        ? '📖 <span class="tb-cite-prefix">Trích dẫn: </span>Gọn'
        : '📖 <span class="tb-cite-prefix">Trích dẫn: </span>3 tầng';
    }
    try { localStorage.setItem(CITE_COMPACT_KEY, isCompact ? '1' : '0'); } catch (_) {}
  };
  applyCiteMode(compact);

  if (citeBtn && citeBtn.dataset.bound !== '1') {
    citeBtn.dataset.bound = '1';
    citeBtn.addEventListener('click', () => {
      compact = !compact;
      applyCiteMode(compact);
    });
  }

  if (aiBtn && aiBtn.dataset.bound !== '1') {
    aiBtn.dataset.bound = '1';
    aiBtn.addEventListener('click', () => {
      if (typeof onOpenAi === 'function') onOpenAi();
      else document.getElementById('ai-fab')?.click();
    });
  }

  if (formToggle && formToggle.dataset.bound !== '1') {
    formToggle.dataset.bound = '1';
    formToggle.addEventListener('click', () => {
      const deck = document.getElementById('entry-deck');
      if (deck) {
        deck.classList.remove('entry-deck-collapsed');
        deck.scrollIntoView({ behavior: 'smooth', block: 'start' });
        document.getElementById('date')?.focus({ preventScroll: true });
      }
    });
  }
}

/**
 * Cập nhật Topbar với thông tin lá số đang xem.
 */
export function syncStudioTopbar(R) {
  if (typeof document === 'undefined' || !R) return;
  const pill = document.getElementById('topbar-chart-pill');
  const editBtn = document.getElementById('topbar-edit-btn');
  const dm = R.chart?.dayMaster;
  const yong = R.yong?.primary;
  const syn = R.synthesis || {};
  if (pill && dm) {
    pill.innerHTML = `<span class="tb-pill-dm"><span class="zh">${_esc(dm.gan)}</span> ${_esc(dm.vi)}</span>` +
      (yong ? `<span class="tb-pill-sep">·</span><span class="tb-pill-yong ${WX_CLS[yong] || ''}">Dụng ${_esc(WX_LABEL[yong] || yong)}</span>` : '') +
      (syn.score != null ? `<span class="tb-pill-sep">·</span><span class="tb-pill-score">${_esc(syn.score)}đ</span>` : '');
    pill.classList.remove('hidden');
  }
  if (editBtn) editBtn.classList.remove('hidden');
}

function _buildCompassHtml(mode, yong) {
  const map = {
    dung: { wx: yong?.primary, tag: 'Dụng Thần · Ưu tiên kích hoạt mạnh nhất', tone: 'good' },
    hy: { wx: yong?.xi, tag: 'Hỷ Thần · Trợ lực bổ sung song hành', tone: 'good' },
    ky: { wx: yong?.ji, tag: 'Kỵ Thần · Nên tiết chế & tránh kích động', tone: 'warn' },
  };
  const info = map[mode] || map.dung;
  const wx = info.wx;
  const rem = WX_REMEDY[wx] || {};
  const wxVi = WX_LABEL[wx] || wx || '—';
  const dungVi = WX_LABEL[yong?.primary] || 'Dụng Thần';
  if (mode === 'ky') {
    return `
      <div class="bd-compass-tag is-warn">⚠ ${_esc(info.tag)} (${_esc(wxVi)})</div>
      <div class="bd-env-row">
        <span>🚫 Tránh hướng: <b>${_esc((rem.direction || '—').split(',')[0])}</b></span>
        <span>🎨 Tiết chế màu: <b>${_esc((rem.color || '—').split(',').slice(0, 2).join(', '))}</b></span>
      </div>
      <div class="bd-compass-extra">🛡 Hóa giải: ưu tiên hành <b>${_esc(dungVi)}</b> để tiết chế khí ${_esc(wxVi)}; thận trọng ngành ${_esc((rem.career || '—').split(',').slice(0, 2).join(', '))}.</div>`;
  }
  return `
    <div class="bd-compass-tag is-good">✦ ${_esc(info.tag)} (${_esc(wxVi)})</div>
    <div class="bd-env-row">
      <span>🧭 Hướng: <b>${_esc((rem.direction || '—').split(',')[0])}</b></span>
      <span>🎨 Màu: <b>${_esc((rem.color || '—').split(',').slice(0, 2).join(', '))}</b></span>
      <span>🔢 Số: <b>${_esc(rem.number || '—')}</b></span>
    </div>
    <div class="bd-compass-extra">💼 Hợp ngành: ${_esc((rem.career || '—').split(',').slice(0, 3).join(', '))} · 🌿 Chất liệu: ${_esc((rem.material || '—').split(',').slice(0, 3).join(', '))}.</div>`;
}

function _buildScoreBreakdownHtml(R) {
  const syn = R?.synthesis || {};
  const wxPct = R?.wx?.pct || {};
  const yong = R?.yong || {};
  const pq = R?.patternQuality || {};
  const stPct = Math.round((R?.strength?.ratio || 0.5) * 100);

  // 1. Cách cục (30%)
  const qMap = { thượng: 88, trung: 68, hạ: 42 };
  const patScore = pq.quality && qMap[pq.quality] ? qMap[pq.quality]
    : (/thành|hữu cứu|có cứu/i.test(pq.status || '') ? 74 : /phá|bại/i.test(pq.status || '') ? 38 : 62);
  // 2. Dụng Thần & Hỷ Thần (25%)
  const dungPct = Number(wxPct[yong.primary] || 0);
  const hyPct = Number(wxPct[yong.xi] || 0);
  const kyPct = Number(wxPct[yong.ji] || 0);
  const yongScore = Math.max(24, Math.min(96, Math.round(45 + dungPct * 0.9 + hyPct * 0.45 - kyPct * 0.35)));
  // 3. Tổ hợp Cát / Hung (20%)
  const combos = Array.isArray(syn.combos) ? syn.combos : [];
  const goodC = combos.filter((x) => x.tone !== 'xiong').length;
  const badC = combos.filter((x) => x.tone === 'xiong').length;
  const comboScore = Math.max(22, Math.min(95, 62 + goodC * 12 - badC * 13));
  // 4. Nền vận & Đại Vận (15%)
  const dyScore = Math.max(25, Math.min(96, Math.round(Number(syn.score) || 55)));
  // 5. Cân bằng Thân khí (10%)
  const balScore = Math.max(24, Math.min(96, Math.round(100 - Math.abs(50 - stPct) * 1.45)));

  const items = [
    ['Cách cục (30%)', patScore],
    [`Dụng · Hỷ ${WX_LABEL[yong.primary] || ''} (25%)`.trim(), yongScore],
    ['Tổ hợp Cát/Hung (20%)', comboScore],
    ['Nhịp Vận Hạn (15%)', dyScore],
    ['Cân bằng Thân khí (10%)', balScore],
  ];
  return items.map(([lbl, v]) => {
    const val = Math.round(v);
    const tone = val >= 70 ? 'is-good' : val < 46 ? 'is-warn' : '';
    return `<div class="bd-bf-row">
      <span class="bd-bf-lbl">${_esc(lbl)}</span>
      <span class="bd-bf-track"><i class="${tone}" style="width:${val}%"></i></span>
      <b class="bd-bf-num ${tone}">${val}</b>
    </div>`;
  }).join('');
}

/**
 * Dựng Executive Bento Destiny Overview (#bento-destiny — 4 ô tương tác cao cấp ngay đầu #result).
 */
export function renderDestinyBento(R, { onOpenAi, onShare, onPrint, onSelectPillar } = {}) {
  const host = document.getElementById('bento-destiny');
  if (!host || !R) return;
  const c = R.chart || {};
  const p = c.pillars || {};
  const dm = c.dayMaster || {};
  const yong = R.yong || {};
  const st = R.strength || {};
  const pat = R.pattern || {};
  const syn = R.synthesis || {};
  const score = Math.max(0, Math.min(100, Math.round(Number(syn.score) || 0)));
  const circ = 2 * Math.PI * 26;
  const offset = circ * (1 - score / 100);

  // Tìm Đại Vận hiện tại + Lưu Niên năm nay
  const nowYear = new Date().getFullYear();
  const birthYear = c.input?.year || nowYear;
  const age = Math.max(0, nowYear - birthYear);
  const curDy = (R.dayun || []).find((d) => age >= d.startAge && age < d.startAge + 10) || (R.dayun || [])[0] || null;
  const curLn = (R.liunian || []).find((l) => l.year === nowYear) || (R.liunian || [])[0] || null;

  const pillarMini = [
    ['year', 'Năm', p.year, false],
    ['month', 'Tháng', p.month, false],
    ['day', 'Ngày', p.day, true],
    ['time', 'Giờ', p.time, false],
  ].map(([key, lbl, pil, isDay]) => `
    <button type="button" class="bd-pil${isDay ? ' is-day is-selected' : ''}" data-pillar-key="${key}" title="Bấm để soi chi tiết Trụ ${lbl}">
      <span class="bd-pil-lbl">${lbl}</span>
      <span class="bd-pil-gz zh">${_esc((pil?.gan || '?') + (pil?.zhi || '?'))}</span>
    </button>`).join('');

  const rateCls = (r) => /Đại cát/i.test(r || '') ? 'rate-supercat' : /Cát/i.test(r || '') ? 'rate-cat' : /Hung/i.test(r || '') ? 'rate-hung' : 'rate-mid';

  host.innerHTML = `
    <div class="bd-grid">
      <article class="bd-tile bd-tile-hero">
        <div class="bd-kicker">Tứ Trụ Bản Mệnh <span class="zh">四柱總覽</span></div>
        <div class="bd-hero-row">
          <button type="button" class="bd-ring-wrap" id="bd-ring-btn" aria-expanded="false" aria-controls="bd-score-drawer" aria-label="Điểm mệnh cục ${score} trên 100 — bấm xem chi tiết 5 trục" title="Bấm xem phân rã 5 trục điểm">
            <svg viewBox="0 0 64 64" width="64" height="64" class="bd-ring-svg" aria-hidden="true">
              <circle cx="32" cy="32" r="26" class="bd-ring-bg"/>
              <circle cx="32" cy="32" r="26" class="bd-ring-fg" stroke-dasharray="${circ.toFixed(1)}" stroke-dashoffset="${offset.toFixed(1)}" data-target-offset="${offset.toFixed(1)}" data-circ="${circ.toFixed(1)}"/>
            </svg>
            <div class="bd-ring-val">${score}<span>đ</span></div>
          </button>
          <div class="bd-hero-meta">
            <div class="bd-grade">${_esc(syn.gradeVi || 'Bình Hòa')}</div>
            <div class="bd-dm-line">Nhật Chủ <b class="${WX_CLS[dm.wx] || ''}">${_esc(dm.gan || '')} ${_esc(dm.vi || '')}</b> · ${_esc(st.level || '')} (${Math.round((st.ratio || 0) * 100)}%)</div>
            <div class="bd-pat-line">${_esc(pat.vi || '')}${syn.percentile != null ? ` · Top ${Math.max(1, 100 - Math.round(syn.percentile))}%` : ''} · <span class="bd-tap-cue">Chạm vòng điểm ▾</span></div>
          </div>
        </div>
        <div class="bd-breakdown hidden" id="bd-score-drawer" aria-live="polite">
          ${_buildScoreBreakdownHtml(R)}
        </div>
        <div class="bd-pils">${pillarMini}</div>
      </article>

      <article class="bd-tile bd-tile-yong">
        <div class="bd-kicker">La Bàn Dụng Thần <span class="zh">用喜忌</span></div>
        <div class="bd-yong-chips" role="tablist" aria-label="Chọn Dụng Thần, Hỷ Thần hoặc Kỵ Thần để xem chỉ dẫn">
          <button type="button" class="bd-yc bd-yc-dung is-active" data-yc="dung" role="tab" aria-selected="true"><span>★ Dụng</span><b class="${WX_CLS[yong.primary] || ''}">${_esc(WX_LABEL[yong.primary] || yong.primary || '?')}</b></button>
          <button type="button" class="bd-yc bd-yc-hy" data-yc="hy" role="tab" aria-selected="false"><span>♥ Hỷ</span><b class="${WX_CLS[yong.xi] || ''}">${_esc(WX_LABEL[yong.xi] || yong.xi || '?')}</b></button>
          <button type="button" class="bd-yc bd-yc-ky" data-yc="ky" role="tab" aria-selected="false"><span>⚠ Kỵ</span><b class="${WX_CLS[yong.ji] || ''}">${_esc(WX_LABEL[yong.ji] || yong.ji || '?')}</b></button>
        </div>
        <div class="bd-compass-body" id="bd-compass-body" aria-live="polite">
          ${_buildCompassHtml('dung', yong)}
        </div>
        <div class="bd-method-line">Pháp lấy Dụng: ${_esc((yong.method || []).join(' · ') || 'Cổ pháp Tử Bình')}</div>
      </article>

      <article class="bd-tile bd-tile-pulse">
        <div class="bd-kicker">Xung Nhịp Vận Hạn <span class="zh">大運 · 流年</span></div>
        <div class="bd-pulse-list">
          <button type="button" class="bd-pulse-item" data-jump="#dayun" title="Xem chi tiết chuỗi Đại Vận">
            <span class="bd-pulse-tag">Đại Vận (${curDy ? `${curDy.startAge}–${curDy.startAge + 9}t` : '—'})</span>
            <div class="bd-pulse-val">
              <b class="zh">${_esc(curDy?.ganZhi || '—')}</b>
              ${curDy?.rating ? `<span class="ln-rate ${rateCls(curDy.rating)}">${_esc(curDy.rating)}</span>` : ''}
            </div>
          </button>
          <button type="button" class="bd-pulse-item" data-jump="#lyear" title="Xem chi tiết Lưu Niên năm nay">
            <span class="bd-pulse-tag">Lưu Niên ${nowYear}</span>
            <div class="bd-pulse-val">
              <b class="zh">${_esc(curLn?.ganZhi || '—')}</b>
              ${curLn?.rating ? `<span class="ln-rate ${rateCls(curLn.rating)}">${_esc(curLn.rating)}</span>` : ''}
            </div>
          </button>
        </div>
        <button type="button" class="bd-link-btn" data-jump="#decade-curve">📈 Xem đường cong Đại Vận →</button>
      </article>

      <article class="bd-tile bd-tile-actions">
        <div class="bd-kicker">Điều Hành Xưởng Luận <span class="zh">快捷操作</span></div>
        <div class="bd-act-grid">
          <button type="button" class="bd-act bd-act-ai" id="bento-ai-btn">✨ Giải Mệnh với Chuyên Gia</button>
          <button type="button" class="bd-act" data-jump="#reasoning-hero">🏛 Chuỗi Lập Luận</button>
          <button type="button" class="bd-act" data-jump="#classic">📜 Thơ Tích Thiên Tủy</button>
          <button type="button" class="bd-act" id="bento-share-btn">🔗 Chia sẻ lá số</button>
        </div>
        <div class="bd-act-foot">
          <button type="button" class="bd-mini-btn" id="bento-print-btn">🖨 In PDF</button>
          <button type="button" class="bd-mini-btn" id="bento-form-btn">✎ Thu gọn bảng nhập</button>
        </div>
      </article>
    </div>`;

  host.classList.remove('hidden');

  // 1. Score Ring interactive click → replay SVG arc + toggle 5-factor breakdown
  const ringBtn = host.querySelector('#bd-ring-btn');
  const drawer = host.querySelector('#bd-score-drawer');
  if (ringBtn && drawer) {
    ringBtn.addEventListener('click', () => {
      const open = drawer.classList.toggle('hidden') === false;
      ringBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
      ringBtn.classList.toggle('is-open', open);
      const fg = ringBtn.querySelector('.bd-ring-fg');
      if (fg && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        const cLen = fg.dataset.circ || circ.toFixed(1);
        const tOff = fg.dataset.targetOffset || offset.toFixed(1);
        fg.style.transition = 'none';
        fg.setAttribute('stroke-dashoffset', cLen);
        void fg.getBoundingClientRect();
        fg.style.transition = 'stroke-dashoffset 0.65s cubic-bezier(0.22, 1, 0.36, 1)';
        fg.setAttribute('stroke-dashoffset', tOff);
      }
    });
  }

  // 2. Interactive Dụng / Hỷ / Kỵ Compass Tabs
  const compassBody = host.querySelector('#bd-compass-body');
  host.querySelectorAll('.bd-yc[data-yc]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const mode = btn.dataset.yc;
      host.querySelectorAll('.bd-yc[data-yc]').forEach((b) => {
        const act = b === btn;
        b.classList.toggle('is-active', act);
        b.setAttribute('aria-selected', act ? 'true' : 'false');
      });
      if (compassBody) {
        compassBody.innerHTML = _buildCompassHtml(mode, yong);
        compassBody.classList.remove('is-swapped');
        void compassBody.offsetWidth;
        compassBody.classList.add('is-swapped');
      }
    });
  });

  // 3. Interactive Mini Pillars → jump & inspect in Live Pillar Inspector
  host.querySelectorAll('.bd-pil[data-pillar-key]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const k = btn.dataset.pillarKey;
      if (typeof onSelectPillar === 'function') onSelectPillar(k, { scroll: true });
    });
  });

  // 4. Jump buttons
  host.querySelectorAll('[data-jump]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = document.querySelector(btn.getAttribute('data-jump'));
      if (target) {
        const card = target.closest('.card') || target;
        ensureCardVisible(card);
        card.scrollIntoView({ behavior: 'smooth', block: 'start' });
        card.classList.remove('fx-flash');
        void card.offsetWidth;
        card.classList.add('fx-flash');
        window.setTimeout(() => card.classList.remove('fx-flash'), 900);
      }
    });
  });

  host.querySelector('#bento-ai-btn')?.addEventListener('click', () => {
    if (typeof onOpenAi === 'function') onOpenAi();
    else document.getElementById('ai-fab')?.click();
  });
  host.querySelector('#bento-share-btn')?.addEventListener('click', () => {
    if (typeof onShare === 'function') onShare();
    else document.getElementById('share-btn')?.click();
  });
  host.querySelector('#bento-print-btn')?.addEventListener('click', () => {
    if (typeof onPrint === 'function') onPrint();
    else document.getElementById('print-btn')?.click();
  });
  const formBtn = host.querySelector('#bento-form-btn');
  if (formBtn) {
    const syncLabel = () => {
      const collapsed = document.getElementById('entry-deck')?.classList.contains('entry-deck-collapsed');
      formBtn.textContent = collapsed ? '✎ Mở bảng nhập' : '✎ Thu gọn bảng nhập';
    };
    syncLabel();
    formBtn.addEventListener('click', () => {
      document.getElementById('entry-deck')?.classList.toggle('entry-deck-collapsed');
      syncLabel();
    });
  }
}

/**
 * Gắn số thứ tự Chương I..X cho các h2.grp và dựng Left Sticky Chapter Rail (#studio-rail).
 */
export function mountStudioRail(R, { onVisibilityChange, onOpenAi } = {}) {
  const rail = document.getElementById('studio-rail');
  const result = document.getElementById('result');
  if (!rail || !result) return;

  const grps = Array.from(result.querySelectorAll(':scope > h2.grp')).filter((g) => !g.hidden && !g.hasAttribute('data-ios-hidden'));
  if (!grps.length) return;

  // Đánh số Chương I..X và gán id ổn định cho mỗi h2.grp
  const chapters = grps.map((g, idx) => {
    if (!g.id) g.id = 'studio-ch-' + (idx + 1);
    g.dataset.chapterIdx = String(idx);
    let count = 0;
    let sib = g.nextElementSibling;
    while (sib && !sib.classList.contains('grp')) {
      if (sib.classList.contains('card')) count++;
      sib = sib.nextElementSibling;
    }
    const roman = ROMAN[idx] || String(idx + 1);
    if (!g.querySelector('.grp-roman')) {
      const badge = document.createElement('span');
      badge.className = 'grp-roman';
      badge.textContent = `Chương ${roman}`;
      g.insertBefore(badge, g.firstChild);
    }
    const rawTitle = Array.from(g.childNodes)
      .filter((n) => n.nodeType === 3 || (n.nodeType === 1 && !n.classList.contains('grp-roman') && !n.classList.contains('zh')))
      .map((n) => n.textContent)
      .join(' ')
      .replace(/^[^\p{L}\p{N}]+/u, '')
      .trim();
    return { el: g, idx, roman, title: rawTitle || `Chương ${roman}`, count };
  });

  const dm = R?.chart?.dayMaster || {};
  const yong = R?.yong?.primary || '';
  const syn = R?.synthesis || {};
  const dob = R?.chart?.solarInput || R?.chart?.solar || '';

  rail.innerHTML = `
    <div class="sr-card sr-head">
      <div class="sr-brand-row">
        <span class="sr-dm-seal zh">${_esc(dm.gan || '命')}</span>
        <div class="sr-dm-info">
          <div class="sr-dm-title">${_esc(dm.vi || 'Bản Mệnh')} · <span class="${WX_CLS[yong] || ''}">Dụng ${_esc(WX_LABEL[yong] || yong || '?')}</span></div>
          <div class="sr-dm-sub">${_esc(dob)}${syn.score != null ? ` · <b>${_esc(syn.score)}đ</b>` : ''}</div>
        </div>
      </div>
      <div class="sr-mode-seg" role="group" aria-label="Chế độ xem chương">
        <button type="button" class="sr-mode-btn${!_focusMode ? ' active' : ''}" data-mode="all">📜 Toàn trang</button>
        <button type="button" class="sr-mode-btn${_focusMode ? ' active' : ''}" data-mode="focus">👁 Chỉ chương này</button>
      </div>
    </div>
    <nav class="sr-nav" aria-label="Mục lục 10 chương luận mệnh">
      ${chapters.map((ch) => `
        <button type="button" class="sr-item${ch.idx === _focusGrpIndex ? ' active' : ''}" data-ch="${ch.idx}">
          <span class="sr-rom">${ch.roman}</span>
          <span class="sr-lbl">${_esc(ch.title)}</span>
          <span class="sr-cnt">${ch.count}</span>
        </button>`).join('')}
    </nav>
    <div class="sr-foot">
      <button type="button" class="sr-ai-cta" id="rail-ai-btn">✨ Giải Mệnh với Chuyên Gia</button>
      <button type="button" class="sr-top-btn" id="rail-top-btn">↑ Lên Tổng quan Bento</button>
    </div>`;

  rail.classList.remove('hidden');
  document.getElementById('studio-workspace')?.classList.add('has-rail');

  const syncRailActive = (activeIdx) => {
    rail.querySelectorAll('.sr-item').forEach((btn) => {
      btn.classList.toggle('active', Number(btn.dataset.ch) === activeIdx);
    });
  };

  rail.querySelectorAll('.sr-mode-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      _focusMode = btn.dataset.mode === 'focus';
      rail.querySelectorAll('.sr-mode-btn').forEach((b) => b.classList.toggle('active', b === btn));
      if (_focusMode) {
        const g = chapters[_focusGrpIndex]?.el;
        if (g && g.classList.contains('collapsed')) {
          g.classList.remove('collapsed');
          g.setAttribute('aria-expanded', 'true');
        }
      }
      if (typeof onVisibilityChange === 'function') onVisibilityChange();
    });
  });

  rail.querySelectorAll('.sr-item').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.ch);
      _focusGrpIndex = idx;
      syncRailActive(idx);
      const targetGrp = chapters[idx]?.el;
      if (targetGrp) {
        if (targetGrp.classList.contains('collapsed')) {
          targetGrp.classList.remove('collapsed');
          targetGrp.setAttribute('aria-expanded', 'true');
        }
        if (typeof onVisibilityChange === 'function') onVisibilityChange();
        targetGrp.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });
  });

  rail.querySelector('#rail-ai-btn')?.addEventListener('click', () => {
    if (typeof onOpenAi === 'function') onOpenAi();
    else document.getElementById('ai-fab')?.click();
  });
  rail.querySelector('#rail-top-btn')?.addEventListener('click', () => {
    document.getElementById('bento-destiny')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  if (_railIO) _railIO.disconnect();
  if ('IntersectionObserver' in window) {
    _railIO = new IntersectionObserver((entries) => {
      if (_focusMode) return;
      for (const ent of entries) {
        if (ent.isIntersecting) {
          const idx = Number(ent.target.dataset.chapterIdx);
          if (Number.isFinite(idx)) {
            _focusGrpIndex = idx;
            syncRailActive(idx);
          }
        }
      }
    }, { rootMargin: '-18% 0px -70% 0px', threshold: 0 });
    chapters.forEach((ch) => _railIO.observe(ch.el));
  }

  if (!_railBound) {
    _railBound = true;
    window.__studioEnsureChapter = (el) => {
      ensureCardVisible(el, onVisibilityChange);
    };
  }
}

/**
 * Bảo đảm 1 thẻ .card đang nằm trong chương tương ứng được hiển thị.
 */
export function ensureCardVisible(cardEl, onVisibilityChange) {
  if (!cardEl) return;
  let prev = cardEl.previousElementSibling;
  while (prev && !prev.classList.contains('grp')) prev = prev.previousElementSibling;
  if (prev && prev.classList.contains('grp')) {
    const idx = Number(prev.dataset.chapterIdx);
    if (Number.isFinite(idx)) _focusGrpIndex = idx;
    if (prev.classList.contains('collapsed')) {
      prev.classList.remove('collapsed');
      prev.setAttribute('aria-expanded', 'true');
    }
    if (typeof onVisibilityChange === 'function') onVisibilityChange();
  }
}
