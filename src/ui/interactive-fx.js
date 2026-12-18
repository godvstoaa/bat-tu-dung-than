// ============================================================================
//  src/ui/interactive-fx.js — Hệ thống Đồ Họa Tương Tác Thẻ 60 FPS (GPU-Only)
//  - Celestial Gold-Foil Cursor Spotlight (--mx/--my) + Magnetic 3D Micro-Tilt
//    (1 delegated rAF pointermove listener · 0 extra DOM nodes · 0 idle recalc)
//  - Golden Ink-Wave Click Ripple (.fx-ripple, tự hủy sau 520ms)
//  - Hero La Kinh 3D Parallax (reset chính xác về 0 khi rời chuột -> .seal luôn cân giữa)
//    + Bagua Resonance Ring khi chạm vào ấn triện 命
//  - Tứ Trụ Live Pillar Inspector (#pillar-inspector) đồng bộ Tứ Trụ + Kim Bảng + Bento
//  - Citation Action Ribbon (Chép 3 tầng + Đọc tiếng Việt TTS)
// ============================================================================

const PILLAR_ORDER = ['year', 'month', 'day', 'time'];

const PILLAR_META = {
  year: {
    zh: '年柱', vi: 'Trụ Năm', palace: 'Cung Tổ Tiên · Gia Thế',
    age: '0 – 15 tuổi (Thiếu niên)',
    role: 'Gốc rễ dòng tộc, nền tảng gia đình, khí chất bẩm sinh và môi trường lớn lên.',
  },
  month: {
    zh: '月柱', vi: 'Trụ Tháng', palace: 'Cung Cha Mẹ · Đề Cương (Nguyệt Lệnh)',
    age: '16 – 30 tuổi (Thanh niên)',
    role: 'Trụ quyền lực nhất lá số — định mùa sinh, Cách Cục, nền tảng sự nghiệp và huynh đệ.',
  },
  day: {
    zh: '日柱', vi: 'Trụ Ngày', palace: 'Cung Bản Mệnh · Phu Thê',
    age: '31 – 45 tuổi (Trung niên)',
    role: 'Thiên Can là Nhật Chủ (chính bản thân), Địa Chi là Cung Phu Thê — cốt lõi hôn nhân & nội tâm.',
  },
  time: {
    zh: '時柱', vi: 'Trụ Giờ', palace: 'Cung Tử Tức · Quy Túc (Hậu vận)',
    age: '46 tuổi trở đi (Hậu vận)',
    role: 'Đích đến sự nghiệp, phúc khí con cái, đệ tử/hậu bối và chất lượng tuổi về sau.',
  },
};

const WX_GEN = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };
const WX_CTL = { 木: '土', 土: '水', 水: '火', 火: '金', 金: '木' };

function _esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}

function _isReducedMotion() {
  return typeof window !== 'undefined'
    && window.matchMedia
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function _hasFinePointer() {
  return typeof window !== 'undefined'
    && window.matchMedia
    && window.matchMedia('(hover: hover) and (pointer: fine)').matches;
}

// Selectors for tactile cards (spotlight + optional subtle 3D tilt)
const TILT_SEL = '.bd-tile, .pillar, .tuzu-col, .wx-foil-card, .ld-tile, .v-box, .qs-tile';
const SPOTLIGHT_SEL = `${TILT_SEL}, .cite-tri, .rc-card, .lib-item, .ld-h, .mc-cell:not(.mc-pad), .sens-col, .ln, .dy, .card`;
const RIPPLE_SEL = '.bd-tile, .bd-pil, .bd-yc, .bd-ring-wrap, .bd-act, .pillar, .tuzu-col, .wx-foil-card, .wx-row-tap, .ld-tile, .ld-h, .sr-item, .btn-primary, .cite-act-btn, .mc-cell:not(.mc-pad), .sens-col, .pi-tab';

let _fxInited = false;
let _speakingBtn = null;

/**
 * Tạo vòng sóng khí vàng lan tỏa tại điểm chạm (tự gỡ khỏi DOM sau 520ms).
 */
export function triggerInkRipple(el, clientX, clientY) {
  if (!el || _isReducedMotion()) return;
  const rect = el.getBoundingClientRect();
  if (!rect.width || !rect.height) return;
  const maxDim = Math.max(rect.width, rect.height);
  const size = Math.max(48, Math.min(260, maxDim * 1.15));
  const x = (Number.isFinite(clientX) ? clientX - rect.left : rect.width / 2) - size / 2;
  const y = (Number.isFinite(clientY) ? clientY - rect.top : rect.height / 2) - size / 2;

  const span = document.createElement('span');
  span.className = 'fx-ripple';
  span.setAttribute('aria-hidden', 'true');
  span.style.width = `${size}px`;
  span.style.height = `${size}px`;
  span.style.left = `${x.toFixed(1)}px`;
  span.style.top = `${y.toFixed(1)}px`;
  el.appendChild(span);
  window.setTimeout(() => { span.remove(); }, 540);
}

function _fallbackCopy(text) {
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    document.body.removeChild(ta);
    return true;
  } catch (_) {
    return false;
  }
}

function _extractCitationText(fig) {
  if (!fig) return '';
  const han = fig.querySelector('.cite-han')?.textContent?.trim() || '';
  const hv = fig.querySelector('.cite-hv')?.textContent?.trim() || '';
  const vi = fig.querySelector('.cite-vi')?.textContent?.trim() || '';
  const src = fig.querySelector('.cite-src')?.textContent?.trim() || '';
  const lines = [];
  if (han) lines.push(`【Nguyên văn】 ${han}`);
  if (hv) lines.push(`【Phiên âm】 ${hv}`);
  if (vi) lines.push(`【Dịch nghĩa】 ${vi}`);
  if (src) lines.push(src);
  return lines.join('\n');
}

function _resetSpeakBtn() {
  if (!_speakingBtn) return;
  _speakingBtn.classList.remove('is-active');
  _speakingBtn.setAttribute('aria-pressed', 'false');
  _speakingBtn.innerHTML = '🔊 <span>Nghe</span>';
  _speakingBtn = null;
}

/**
 * Khởi tạo toàn bộ lớp tương tác đồ họa toàn cục (gọi 1 lần khi app boot).
 * Bảo toàn 0 backdrop-filter, 0 .tilt-glare, 0 idle style recalc.
 */
export function initInteractiveFx() {
  if (_fxInited || typeof document === 'undefined') return;
  _fxInited = true;

  let activeCard = null;
  let pendingEvt = null;
  let moveRaf = 0;

  const clearCard = (card) => {
    if (!card) return;
    card.classList.remove('fx-hover');
    card.style.removeProperty('--mx');
    card.style.removeProperty('--my');
    card.style.removeProperty('--rx');
    card.style.removeProperty('--ry');
  };

  const applyPointerSpotlight = () => {
    moveRaf = 0;
    const e = pendingEvt;
    pendingEvt = null;
    if (!e || _isReducedMotion()) return;

    const target = e.target && e.target.closest ? e.target.closest(SPOTLIGHT_SEL) : null;
    if (activeCard && activeCard !== target) {
      clearCard(activeCard);
      activeCard = null;
    }
    if (!target) return;

    const rect = target.getBoundingClientRect();
    if (rect.width < 20 || rect.height < 20) return;

    const px = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const py = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    target.style.setProperty('--mx', `${(px * 100).toFixed(1)}%`);
    target.style.setProperty('--my', `${(py * 100).toFixed(1)}%`);

    if (target.matches(TILT_SEL)) {
      const maxDeg = target.classList.contains('bd-tile') ? 2.1 : 3.6;
      const rx = ((0.5 - py) * 2 * maxDeg).toFixed(2);
      const ry = ((px - 0.5) * 2 * maxDeg).toFixed(2);
      target.style.setProperty('--rx', `${rx}deg`);
      target.style.setProperty('--ry', `${ry}deg`);
    }
    target.classList.add('fx-hover');
    activeCard = target;
  };

  if (_hasFinePointer()) {
    document.addEventListener('pointermove', (e) => {
      if (e.pointerType && e.pointerType !== 'mouse') return;
      pendingEvt = e;
      if (!moveRaf) moveRaf = requestAnimationFrame(applyPointerSpotlight);
    }, { passive: true });

    document.addEventListener('pointerleave', () => {
      if (moveRaf) { cancelAnimationFrame(moveRaf); moveRaf = 0; }
      pendingEvt = null;
      clearCard(activeCard);
      activeCard = null;
    }, { passive: true });

    window.addEventListener('blur', () => {
      clearCard(activeCard);
      activeCard = null;
    }, { passive: true });
  }

  // ---- Hero La Kinh 3D Mouse Parallax (reset về 0 khi rời .hero → .seal luôn cân tâm) ----
  const hero = document.querySelector('.hero');
  if (hero && _hasFinePointer()) {
    let heroRaf = 0;
    let heroEvt = null;
    const applyHeroParallax = () => {
      heroRaf = 0;
      const e = heroEvt;
      heroEvt = null;
      if (!e || _isReducedMotion()) return;
      const r = hero.getBoundingClientRect();
      if (!r.width || !r.height) return;
      const nx = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width) * 2 - 1));
      const ny = Math.max(-1, Math.min(1, ((e.clientY - r.top) / r.height) * 2 - 1));
      hero.classList.add('hero-interactive');
      hero.style.setProperty('--hx', `${(nx * 6).toFixed(2)}px`);
      hero.style.setProperty('--hy', `${(ny * 5).toFixed(2)}px`);
      hero.style.setProperty('--hrot-x', `${(-ny * 5.5).toFixed(2)}deg`);
      hero.style.setProperty('--hrot-y', `${(nx * 6.5).toFixed(2)}deg`);
    };
    hero.addEventListener('pointermove', (e) => {
      if (e.pointerType && e.pointerType !== 'mouse') return;
      heroEvt = e;
      if (!heroRaf) heroRaf = requestAnimationFrame(applyHeroParallax);
    }, { passive: true });
    hero.addEventListener('pointerleave', () => {
      if (heroRaf) { cancelAnimationFrame(heroRaf); heroRaf = 0; }
      heroEvt = null;
      hero.classList.remove('hero-interactive');
      hero.style.removeProperty('--hx');
      hero.style.removeProperty('--hy');
      hero.style.removeProperty('--hrot-x');
      hero.style.removeProperty('--hrot-y');
    }, { passive: true });
  }

  // ---- Ấn Triện 命 Resonance Pulse khi click ----
  const seal = document.querySelector('.hero .seal');
  const mandala = document.querySelector('.hero-mandala');
  if (seal && mandala) {
    seal.setAttribute('title', 'Chạm ấn triện để phát sóng cộng hưởng Bát Quái');
    seal.addEventListener('click', () => {
      if (_isReducedMotion()) return;
      const wave = document.createElement('span');
      wave.className = 'seal-wave';
      wave.setAttribute('aria-hidden', 'true');
      mandala.appendChild(wave);
      seal.classList.remove('is-pulsing');
      void seal.offsetWidth;
      seal.classList.add('is-pulsing');
      window.setTimeout(() => {
        wave.remove();
        seal.classList.remove('is-pulsing');
      }, 760);
    });
  }

  // ---- Delegated Golden Ink-Wave Ripple on pointerdown ----
  document.addEventListener('pointerdown', (e) => {
    if (e.button && e.button !== 0) return;
    const host = e.target && e.target.closest ? e.target.closest(RIPPLE_SEL) : null;
    if (host) triggerInkRipple(host, e.clientX, e.clientY);
  }, { passive: true });

  // ---- Delegated Citation Action Bar (Chép 3 tầng + Đọc tiếng Việt) ----
  document.addEventListener('click', (e) => {
    const copyBtn = e.target && e.target.closest ? e.target.closest('[data-cite-copy]') : null;
    if (copyBtn) {
      e.preventDefault();
      const fig = copyBtn.closest('.cite-tri');
      const text = _extractCitationText(fig);
      if (!text) return;
      const done = () => {
        copyBtn.classList.add('is-copied');
        copyBtn.innerHTML = '✓ <span>Đã chép</span>';
        window.setTimeout(() => {
          copyBtn.classList.remove('is-copied');
          copyBtn.innerHTML = '📋 <span>Chép 3 tầng</span>';
        }, 1800);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(done).catch(() => { _fallbackCopy(text); done(); });
      } else {
        _fallbackCopy(text);
        done();
      }
      return;
    }

    const speakBtn = e.target && e.target.closest ? e.target.closest('[data-cite-speak]') : null;
    if (speakBtn) {
      e.preventDefault();
      if (!('speechSynthesis' in window)) return;
      const synth = window.speechSynthesis;
      if (_speakingBtn === speakBtn) {
        try { synth.cancel(); } catch (_) {}
        _resetSpeakBtn();
        return;
      }
      try { synth.cancel(); } catch (_) {}
      _resetSpeakBtn();

      const fig = speakBtn.closest('.cite-tri');
      const hv = fig?.querySelector('.cite-hv')?.textContent?.trim() || '';
      const vi = fig?.querySelector('.cite-vi')?.textContent?.trim() || '';
      const payload = [hv ? `Phiên âm: ${hv}.` : '', vi ? `Dịch nghĩa: ${vi}` : ''].filter(Boolean).join(' ');
      if (!payload) return;

      try {
        const u = new SpeechSynthesisUtterance(payload);
        u.lang = 'vi-VN';
        u.rate = 0.96;
        _speakingBtn = speakBtn;
        speakBtn.classList.add('is-active');
        speakBtn.setAttribute('aria-pressed', 'true');
        speakBtn.innerHTML = '⏹ <span>Dừng</span>';
        u.onend = _resetSpeakBtn;
        u.onerror = _resetSpeakBtn;
        synth.speak(u);
      } catch (_) {
        _resetSpeakBtn();
      }
    }
  });
}

// ============================================================================
//  TỨ TRỤ LIVE PILLAR INSPECTOR (#pillar-inspector)
//  Đồng bộ tương tác 3 chiều: #pillars ↔ .tuzu-3d-wrap ↔ #bento-destiny (.bd-pil)
// ============================================================================
let _inspectorCtx = null;

function _wxRelationToTarget(srcWx, targetWx, WX_VI) {
  if (!srcWx || !targetWx) return '';
  if (srcWx === targetWx) return `Đồng hành ${WX_VI[targetWx] || targetWx} (tỷ hòa trợ lực)`;
  if (WX_GEN[srcWx] === targetWx) return `Sinh ${WX_VI[targetWx] || targetWx} (trực tiếp tiếp khí)`;
  if (WX_GEN[targetWx] === srcWx) return `Được ${WX_VI[targetWx] || targetWx} sinh (tiết khí)`;
  if (WX_CTL[srcWx] === targetWx) return `Khắc ${WX_VI[targetWx] || targetWx} (chế ước)`;
  if (WX_CTL[targetWx] === srcWx) return `Bị ${WX_VI[targetWx] || targetWx} khắc (áp lực)`;
  return '';
}

function _yongAffinity(wx, yong, WX_VI) {
  if (!wx || !yong) return { tone: 'mid', label: 'Trung hòa' };
  if (wx === yong.primary) return { tone: 'good', label: `★ Trùng Dụng Thần (${WX_VI[wx] || wx})` };
  if (wx === yong.xi) return { tone: 'good', label: `♥ Trùng Hỷ Thần (${WX_VI[wx] || wx})` };
  if (wx === yong.ji) return { tone: 'warn', label: `⚠ Thuộc Kỵ Thần (${WX_VI[wx] || wx})` };
  if (wx === yong.chou) return { tone: 'warn', label: `⚔ Thuộc Thù Thần (${WX_VI[wx] || wx})` };
  return { tone: 'mid', label: `Hành ${WX_VI[wx] || wx} (bình hòa)` };
}

function _renderInspectorBody(key) {
  if (!_inspectorCtx) return;
  const { R, GAN, ZHI, WX_VI, TEN_GOD_VI, CHANGSHENG_VI, nayinInfo, onAskExpert } = _inspectorCtx;
  const chart = R?.chart;
  const p = chart?.pillars?.[key];
  const host = document.getElementById('pillar-inspector');
  if (!p || !host) return;

  const meta = PILLAR_META[key] || PILLAR_META.day;
  const gInfo = GAN[p.gan] || {};
  const zInfo = ZHI[p.zhi] || {};
  const gWx = gInfo.wx || '';
  const zWx = zInfo.wx || '';
  const ganGod = key === 'day' ? 'Nhật Chủ (Bản thân)' : (TEN_GOD_VI[p.ganGod] || p.ganGod || '—');
  const dmWx = chart?.dayMaster?.wx || '';
  const louGan = new Set(PILLAR_ORDER.map((k) => chart.pillars[k]?.gan).filter(Boolean));
  const tongGen = PILLAR_ORDER
    .filter((k) => (chart.pillars[k]?.hidden || []).some((h) => h.gan === p.gan))
    .map((k) => `${chart.pillars[k].zhi} (${PILLAR_META[k].vi.replace('Trụ ', '')})`);

  const hiddenChips = (p.hidden || []).map((h) => {
    const qi = (h.weight || 0) >= 0.5 ? 'Bản khí' : (h.weight || 0) >= 0.15 ? 'Trung khí' : 'Dư khí';
    const tou = louGan.has(h.gan);
    const hw = GAN[h.gan]?.wx || '';
    return `<span class="pi-chip wx-${_esc(hw)}">
      <b class="zh">${_esc(h.gan)}</b> ${_esc(GAN[h.gan]?.vi || '')} · ${_esc(TEN_GOD_VI[h.god] || h.god || '')}
      <em>${qi}${tou ? ' · Thấu can' : ''}</em>
    </span>`;
  }).join('');

  const ni = typeof nayinInfo === 'function' ? nayinInfo(p.nayin) : null;
  const csVi = CHANGSHENG_VI?.[p.changSheng] || p.changSheng || '—';
  const affGan = _yongAffinity(gWx, R?.yong, WX_VI);
  const affZhi = _yongAffinity(zWx, R?.yong, WX_VI);
  const relDm = key === 'day'
    ? 'Là trục tọa độ trung tâm của toàn lá số; Địa Chi ngày là Cung Phu Thê.'
    : `Can ${_wxRelationToTarget(gWx, dmWx, WX_VI)} · Chi ${_wxRelationToTarget(zWx, dmWx, WX_VI)} so với Nhật Chủ.`;

  const tabsHtml = PILLAR_ORDER.map((k) => {
    const pp = chart.pillars[k];
    const active = k === key;
    return `<button type="button" class="pi-tab${active ? ' is-active' : ''}" data-pi-key="${k}" role="tab" aria-selected="${active ? 'true' : 'false'}">
      <span>${PILLAR_META[k].vi}</span>
      <b class="zh">${_esc((pp?.gan || '') + (pp?.zhi || ''))}</b>
    </button>`;
  }).join('');

  host.dataset.selectedKey = key;
  host.innerHTML = `
    <div class="pi-head">
      <div class="pi-title-wrap">
        <span class="pi-badge">${_esc(meta.vi)} · <span class="zh">${_esc(meta.zh)}</span></span>
        <strong class="pi-gz"><span class="zh wx-${_esc(gWx)}">${_esc(p.gan)}</span><span class="zh wx-${_esc(zWx)}">${_esc(p.zhi)}</span> ${_esc(gInfo.vi || '')} ${_esc(zInfo.vi || '')}</strong>
        <span class="pi-palace">${_esc(meta.palace)} · ${_esc(meta.age)}</span>
      </div>
      <div class="pi-tabs" role="tablist" aria-label="Chọn nhanh trụ để soi chi tiết">${tabsHtml}</div>
    </div>
    <p class="pi-role">${_esc(meta.role)}</p>
    <div class="pi-grid">
      <div class="pi-box">
        <div class="pi-box-lbl">Thiên Can & Thông Căn</div>
        <div class="pi-box-val"><b class="wx-${_esc(gWx)}">${_esc(p.gan)} ${_esc(gInfo.vi || '')} (${_esc(WX_VI[gWx] || '')})</b> · ${_esc(ganGod)}</div>
        <div class="pi-box-sub">${tongGen.length ? `✅ Thông căn tại chi: <b>${_esc(tongGen.join(', '))}</b> (có lực thực)` : '⚠ Vô căn địa chi (khí thiên can hư, lực nhẹ)'}</div>
        <div class="pi-aff pi-aff-${affGan.tone}">${_esc(affGan.label)}</div>
      </div>
      <div class="pi-box">
        <div class="pi-box-lbl">Địa Chi & Tàng Can ẩn</div>
        <div class="pi-box-val"><b class="wx-${_esc(zWx)}">${_esc(p.zhi)} ${_esc(zInfo.vi || '')} (${_esc(zInfo.con || '')} · ${_esc(WX_VI[zWx] || '')})</b></div>
        <div class="pi-chips">${hiddenChips || '<span class="hint">—</span>'}</div>
        <div class="pi-aff pi-aff-${affZhi.tone}">${_esc(affZhi.label)}</div>
      </div>
      <div class="pi-box">
        <div class="pi-box-lbl">Nạp Âm · Trường Sinh · Tương Tác</div>
        <div class="pi-box-val"><b>${_esc(p.nayin || '—')}</b>${ni?.vi ? ` (${_esc(ni.vi)})` : ''} · Trường sinh: <b>${_esc(csVi)}</b></div>
        ${ni?.meaning ? `<div class="pi-box-sub">${_esc(ni.meaning)}</div>` : ''}
        <div class="pi-box-sub">${_esc(relDm)}</div>
      </div>
    </div>
    <div class="pi-foot">
      <span class="pi-hint">💡 Bấm trực tiếp vào bất kỳ cột Tứ Trụ nào ở trên để chuyển nhanh</span>
      <button type="button" class="pi-ask-btn" data-pi-ask="${key}">✨ Hỏi Chuyên Gia về ${_esc(meta.vi)} (${_esc(p.gan + p.zhi)}) →</button>
    </div>`;

  // Sync visual selection across all 3 surfaces (#pillars, .tuzu-3d-wrap, #bento-destiny)
  const pillarsEl = document.getElementById('pillars');
  if (pillarsEl) {
    const idx = PILLAR_ORDER.indexOf(key);
    pillarsEl.querySelectorAll('.pillar').forEach((card, i) => {
      const sel = i === idx;
      card.classList.toggle('is-selected', sel);
      card.setAttribute('aria-pressed', sel ? 'true' : 'false');
    });
  }
  document.querySelectorAll('.tuzu-col').forEach((col) => {
    col.classList.toggle('tuzu-sel', col.dataset.key === key);
  });
  document.querySelectorAll('#bento-destiny .bd-pil').forEach((chip) => {
    chip.classList.toggle('is-selected', chip.dataset.pillarKey === key);
  });

  // Wire buttons inside inspector
  host.querySelectorAll('[data-pi-key]').forEach((btn) => {
    btn.addEventListener('click', () => _renderInspectorBody(btn.dataset.piKey));
  });
  host.querySelector('[data-pi-ask]')?.addEventListener('click', () => {
    const q = `Chuyên gia hãy luận sâu ${meta.vi} (${p.gan}${p.zhi} — ${gInfo.vi || ''} ${zInfo.vi || ''}, ${meta.palace}, nạp âm ${p.nayin || ''}, trường sinh ${csVi}) trong lá số của tôi và ảnh hưởng tới vận hạn?`;
    if (typeof onAskExpert === 'function') onAskExpert(q);
  });
}

export function selectPillarInspector(key, { scroll = false } = {}) {
  if (!PILLAR_ORDER.includes(key)) return;
  _renderInspectorBody(key);
  if (scroll) {
    const pillarsEl = document.getElementById('pillars');
    const card = pillarsEl?.closest('.card') || pillarsEl;
    if (card) {
      if (typeof window.__studioEnsureChapter === 'function') window.__studioEnsureChapter(card);
      card.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }
}

/**
 * Gắn bảng Soi Chi Tiết Trụ Tương Tác ngay dưới #pillars và liên kết với 4 cột .pillar + .tuzu-col.
 */
export function mountPillarInspector(R, helpers = {}) {
  const pillarsEl = document.getElementById('pillars');
  if (!pillarsEl || !R?.chart?.pillars) return;
  _inspectorCtx = { R, ...helpers };

  // Make each .pillar interactive & keyboard-accessible
  const cards = pillarsEl.querySelectorAll('.pillar');
  cards.forEach((card, i) => {
    const key = PILLAR_ORDER[i];
    if (!key) return;
    card.dataset.pillarKey = key;
    card.setAttribute('role', 'button');
    card.setAttribute('tabindex', '0');
    card.setAttribute('aria-label', `Soi chi tiết ${PILLAR_META[key].vi}`);
  });

  if (pillarsEl.dataset.piBound !== '1') {
    pillarsEl.dataset.piBound = '1';
    pillarsEl.addEventListener('click', (e) => {
      const card = e.target.closest && e.target.closest('.pillar[data-pillar-key]');
      if (card) selectPillarInspector(card.dataset.pillarKey);
    });
    pillarsEl.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const card = e.target.closest && e.target.closest('.pillar[data-pillar-key]');
      if (card) {
        e.preventDefault();
        selectPillarInspector(card.dataset.pillarKey);
      }
    });
  }

  // Ensure #pillar-inspector container sits immediately after #pillars
  let host = document.getElementById('pillar-inspector');
  if (!host) {
    host = document.createElement('div');
    host.id = 'pillar-inspector';
    host.className = 'pillar-inspector';
    host.setAttribute('aria-live', 'polite');
    pillarsEl.insertAdjacentElement('afterend', host);
  }

  // Default focus on Trụ Ngày (Nhật Chủ) for immediate insight
  _renderInspectorBody('day');
}
