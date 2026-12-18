// ============================================================================
//  BÁT TỰ APP — BESPOKE EASTERN VECTOR GRAPHICS & DATA VISUALIZATIONS
//  - Procedural Imperial La Kinh (罗盘) SVG Hero Mandala (0 raster blur, 0 KB img)
//  - Unified 5-Element Metalwork Vector Icons (木·火·土·金·水 — 0 black boxes)
//  - High-Craft Dark-Lacquer SVG Charts: WuXing Radar, Five-Dim Radar,
//    Decade Spline Curve, Month Fortune Calendar, 12-Shichen Sensitivity,
//    Verdict Crest Banner, Four-Pillar Monument, Fortune Axis Bars.
// ============================================================================

const _esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
));

// Canonical high-contrast dark-lacquer element palette (WCAG AA+ on #111b2a / #16140c)
export const WX_PAL = {
  '木': { hex: '#5cc489', light: '#9be4ba', soft: 'rgba(92,196,137,0.18)', glow: 'rgba(92,196,137,0.42)', vi: 'Mộc' },
  '火': { hex: '#eb7459', light: '#f8b19e', soft: 'rgba(235,116,89,0.18)', glow: 'rgba(235,116,89,0.42)', vi: 'Hỏa' },
  '土': { hex: '#dfb860', light: '#f4dc9c', soft: 'rgba(223,184,96,0.18)', glow: 'rgba(223,184,96,0.42)', vi: 'Thổ' },
  '金': { hex: '#d8dce6', light: '#f2f4fa', soft: 'rgba(216,220,230,0.16)', glow: 'rgba(216,220,230,0.40)', vi: 'Kim' },
  '水': { hex: '#6db5eb', light: '#aad9fa', soft: 'rgba(109,181,235,0.18)', glow: 'rgba(109,181,235,0.42)', vi: 'Thủy' },
};

// ----------------------------------------------------------------------------
// 1. UNIFIED 5-ELEMENT METALWORK VECTOR ICONS (replaces inconsistent .webp)
// ----------------------------------------------------------------------------
const WX_PATHS = {
  // 木: Stylized bamboo/plum trunk with 3 balanced leaves + inner bud
  '木': `<path d="M18 30V10" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
         <path d="M18 17C14 14.5 10.5 14 8.5 15.5C9.5 18.5 13 20 18 19.5" fill="currentColor" fill-opacity=".22" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>
         <path d="M18 14.5C22 12 25.5 11.5 27.5 13C26.5 16 23 17.5 18 17" fill="currentColor" fill-opacity=".22" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>
         <path d="M18 10.5C15.8 7.6 16.4 5.6 18 4.4C19.6 5.6 20.2 7.6 18 10.5Z" fill="currentColor" fill-opacity=".32" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>
         <path d="M12.5 28.5C14.8 27.4 16.5 27.2 18 27.2C19.5 27.2 21.2 27.4 23.5 28.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" opacity=".75"/>`,
  // 火: Classical triple-tongue phoenix flame with inner ember core
  '火': `<path d="M18 4.8C22.4 10.2 27.2 14.6 27.2 21.2C27.2 26.6 23.1 30.6 18 30.6C12.9 30.6 8.8 26.6 8.8 21.2C8.8 17 11.2 13.7 13.3 11.5C13.1 14 14.2 15.5 15.2 16C14.4 12.1 15.6 8.2 18 4.8Z" fill="currentColor" fill-opacity=".18" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>
         <path d="M18 15.8C20.5 18.6 22.3 20.8 22.3 23.6C22.3 26.2 20.4 28.2 18 28.2C15.6 28.2 13.7 26.2 13.7 23.6C13.7 21.2 15.5 18.8 18 15.8Z" fill="currentColor" fill-opacity=".35" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/>`,
  // 土: Sacred Three-Peak Mountain (山) over earth horizon & central jewel
  '土': `<path d="M5.5 27.5L13.2 13.6L16.4 18.4L20.5 9.2L30.5 27.5Z" fill="currentColor" fill-opacity=".16" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>
         <path d="M12.2 27.5L17.6 18.6L21.5 23L24 19.6L28.5 27.5" stroke="currentColor" stroke-width="1.35" stroke-linejoin="round" opacity=".78"/>
         <line x1="4.5" y1="29.8" x2="31.5" y2="29.8" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" opacity=".7"/>
         <circle cx="20.5" cy="14.5" r="1.4" fill="currentColor"/>`,
  // 金: Imperial octagonal forged coin / faceted diamond crest
  '金': `<polygon points="18,4.6 29.4,18 18,31.4 6.6,18" fill="currentColor" fill-opacity=".16" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>
         <polygon points="18,10.2 24.8,18 18,25.8 11.2,18" fill="currentColor" fill-opacity=".22" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/>
         <rect x="15.3" y="15.3" width="5.4" height="5.4" rx=".6" fill="none" stroke="currentColor" stroke-width="1.4"/>
         <line x1="18" y1="4.6" x2="18" y2="10.2" stroke="currentColor" stroke-width="1.2" opacity=".7"/>
         <line x1="18" y1="25.8" x2="18" y2="31.4" stroke="currentColor" stroke-width="1.2" opacity=".7"/>`,
  // 水: Flowing water droplet with classical double wave swirl (水紋)
  '水': `<path d="M18 4.8C22.8 11.4 27 16.4 27 21.8C27 26.9 23 30.8 18 30.8C13 30.8 9 26.9 9 21.8C9 16.4 13.2 11.4 18 4.8Z" fill="currentColor" fill-opacity=".16" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>
         <path d="M12.2 22.8C14.2 20.6 16.3 20.6 18 22.4C19.7 24.2 21.8 24.2 23.8 22" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>
         <path d="M13.6 26.2C15.2 24.8 16.8 24.8 18.2 26C19.6 27.1 21.2 27.1 22.6 25.8" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" opacity=".78"/>
         <circle cx="15.2" cy="16.5" r="1.4" fill="currentColor" opacity=".8"/>`,
};

export function wxIconSvg(wx, size = 24, extraCls = '') {
  const pal = WX_PAL[wx] || WX_PAL['土'];
  const body = WX_PATHS[wx] || WX_PATHS['土'];
  return `<svg class="wx-svg-icon${extraCls ? ' ' + extraCls : ''}" width="${size}" height="${size}" viewBox="0 0 36 36" fill="none" style="color:${pal.hex}" aria-hidden="true">${body}</svg>`;
}

// ----------------------------------------------------------------------------
// 2. PROCEDURAL IMPERIAL LA KINH (罗盘) HERO MANDALA — 0 raster blur
// ----------------------------------------------------------------------------
export function mountHeroLaKinh() {
  if (typeof document === 'undefined') return;
  const host = document.querySelector('.hero-bg-mandala');
  if (!host || host.dataset.lakinh === '1') return;
  host.dataset.lakinh = '1';

  const SHAN24 = ['壬','子','癸','丑','艮','寅','甲','卯','乙','辰','巽','巳','丙','午','丁','未','坤','申','庚','酉','辛','戌','乾','亥'];
  const ZHI12  = ['子','丑','寅','卯','辰','巳','午','未','申','酉','戌','亥'];
  const TRIGS  = ['☰','☱','☲','☳','☴','☵','☶','☷'];
  const cx = 300, cy = 300;

  // 28 Lunar Mansions (二十八宿) outer constellation star nodes + golden star-map filaments
  const starPts = Array.from({ length: 28 }, (_, i) => {
    const a = (i * (360 / 28) - 90) * Math.PI / 180;
    const r = 290 - (i % 3 === 0 ? 4 : i % 2 === 0 ? 0 : 2.5);
    return [cx + r * Math.cos(a), cy + r * Math.sin(a), i % 4 === 0];
  });
  let constLines = '';
  let constDots = '';
  for (let i = 0; i < starPts.length; i++) {
    const [x1, y1, bright] = starPts[i];
    const [x2, y2] = starPts[(i + 1) % starPts.length];
    if (i % 7 !== 6) {
      constLines += `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="url(#lk-gold)" stroke-width="0.7" opacity="0.34"/>`;
    }
    constDots += `<circle cx="${x1.toFixed(1)}" cy="${y1.toFixed(1)}" r="${bright ? 2.3 : 1.35}" fill="${bright ? '#fff3cc' : '#f2d98e'}" opacity="${bright ? 0.92 : 0.62}"/>`;
  }

  // Outer 72 degree ticks + 24 mountain divisions
  let ticks = '';
  for (let i = 0; i < 72; i++) {
    const a = (i * 5 - 90) * Math.PI / 180;
    const major = i % 3 === 0;
    const r1 = major ? 264 : 272;
    const r2 = 281;
    ticks += `<line x1="${(cx + r1 * Math.cos(a)).toFixed(1)}" y1="${(cy + r1 * Math.sin(a)).toFixed(1)}" x2="${(cx + r2 * Math.cos(a)).toFixed(1)}" y2="${(cy + r2 * Math.sin(a)).toFixed(1)}" stroke="url(#lk-gold)" stroke-width="${major ? 1.15 : 0.65}" opacity="${major ? 0.68 : 0.3}"/>`;
  }

  // 24 Mountains (二十四山)
  const shanSvg = SHAN24.map((ch, i) => {
    const deg = i * 15;
    const a = (deg - 90) * Math.PI / 180;
    const r = 244;
    const x = (cx + r * Math.cos(a)).toFixed(1);
    const y = (cy + r * Math.sin(a)).toFixed(1);
    return `<text x="${x}" y="${y}" text-anchor="middle" dominant-baseline="central" font-size="13" fill="url(#lk-gold)" opacity="0.72" transform="rotate(${deg} ${x} ${y})">${ch}</text>`;
  }).join('');

  // 12 Earthly Branches (十二地支) + spoke dividers
  let zhiSvg = '';
  for (let i = 0; i < 12; i++) {
    const deg = i * 30;
    const a = (deg - 90) * Math.PI / 180;
    const x = (cx + 205 * Math.cos(a)).toFixed(1);
    const y = (cy + 205 * Math.sin(a)).toFixed(1);
    zhiSvg += `<text x="${x}" y="${y}" text-anchor="middle" dominant-baseline="central" font-size="15" font-weight="700" fill="#faecc6" opacity="0.58" transform="rotate(${deg} ${x} ${y})">${ZHI12[i]}</text>`;
    const da = (deg + 15 - 90) * Math.PI / 180;
    zhiSvg += `<line x1="${(cx + 184 * Math.cos(da)).toFixed(1)}" y1="${(cy + 184 * Math.sin(da)).toFixed(1)}" x2="${(cx + 226 * Math.cos(da)).toFixed(1)}" y2="${(cy + 226 * Math.sin(da)).toFixed(1)}" stroke="url(#lk-gold)" stroke-width="0.75" opacity="0.32"/>`;
  }

  // Inner sacred octagram + 8 Trigrams
  const oct = (r, rotDeg) => Array.from({ length: 8 }, (_, i) => {
    const a = (i * 45 + rotDeg - 90) * Math.PI / 180;
    return `${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`;
  }).join(' ');

  const trigSvg = TRIGS.map((tr, i) => {
    const deg = i * 45;
    const a = (deg - 90) * Math.PI / 180;
    const x = (cx + 156 * Math.cos(a)).toFixed(1);
    const y = (cy + 156 * Math.sin(a)).toFixed(1);
    return `<text x="${x}" y="${y}" text-anchor="middle" dominant-baseline="central" font-size="14.5" fill="url(#lk-gold)" opacity="0.68" transform="rotate(${deg} ${x} ${y})">${tr}</text>`;
  }).join('');

  host.innerHTML = `<svg class="lakinh-svg" viewBox="0 0 600 600" width="600" height="600" aria-hidden="true">
    <defs>
      <radialGradient id="lk-aura" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="#f6de98" stop-opacity="0.24"/>
        <stop offset="46%" stop-color="#c84b3a" stop-opacity="0.09"/>
        <stop offset="76%" stop-color="#4e8cc2" stop-opacity="0.06"/>
        <stop offset="100%" stop-color="currentColor" stop-opacity="0"/>
      </radialGradient>
      <linearGradient id="lk-gold" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#fff4cf"/>
        <stop offset="48%" stop-color="#e4be64"/>
        <stop offset="100%" stop-color="#9e7624"/>
      </linearGradient>
    </defs>
    <circle cx="300" cy="300" r="296" fill="url(#lk-aura)"/>
    <!-- Tilted Armillary Ecliptic Orbits -->
    <g opacity="0.46">
      <ellipse cx="300" cy="300" rx="284" ry="118" fill="none" stroke="url(#lk-gold)" stroke-width="0.9" stroke-dasharray="5 6" transform="rotate(-21 300 300)"/>
      <ellipse cx="300" cy="300" rx="276" ry="104" fill="none" stroke="#8fd0ff" stroke-width="0.75" stroke-dasharray="3 7" transform="rotate(26 300 300)"/>
    </g>
    <g class="lakinh-wheel-outer">
      ${constLines}
      ${constDots}
      <circle cx="300" cy="300" r="281" fill="none" stroke="url(#lk-gold)" stroke-width="1.35" opacity="0.62"/>
      <circle cx="300" cy="300" r="262" fill="none" stroke="url(#lk-gold)" stroke-width="0.8" opacity="0.42"/>
      <circle cx="300" cy="300" r="226" fill="none" stroke="url(#lk-gold)" stroke-width="1.05" opacity="0.48"/>
      <circle cx="300" cy="300" r="184" fill="none" stroke="url(#lk-gold)" stroke-width="0.9" opacity="0.4"/>
      ${ticks}
      ${shanSvg}
      ${zhiSvg}
    </g>
    <g class="lakinh-wheel-inner">
      <circle cx="300" cy="300" r="174" fill="none" stroke="url(#lk-gold)" stroke-width="0.85" stroke-dasharray="3 5" opacity="0.45"/>
      <polygon points="${oct(140, 0)}" fill="none" stroke="url(#lk-gold)" stroke-width="0.95" opacity="0.44"/>
      <polygon points="${oct(140, 22.5)}" fill="none" stroke="#9be4ba" stroke-width="0.75" opacity="0.3"/>
      <circle cx="300" cy="300" r="118" fill="none" stroke="url(#lk-gold)" stroke-width="0.95" opacity="0.42"/>
      ${trigSvg}
    </g>
  </svg>`;
}

// ----------------------------------------------------------------------------
// 2B. HERO CELESTIAL OBSERVATORY CANVAS (60 FPS GPU Sprites · 0 Offscreen Idle)
// ----------------------------------------------------------------------------
export function mountHeroCosmos() {
  if (typeof document === 'undefined' || typeof window === 'undefined') return;
  const hero = document.querySelector('.hero');
  if (!hero || hero.querySelector('.hero-cosmos-canvas')) return;
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const cvs = document.createElement('canvas');
  cvs.className = 'hero-cosmos-canvas';
  cvs.setAttribute('aria-hidden', 'true');
  hero.insertBefore(cvs, hero.firstChild);

  const ctx = cvs.getContext('2d');
  if (!ctx) return;

  // Pre-bake 2 offscreen glow sprites (gold starlight + jade-azure stardust)
  const makeSp = (c0, c1) => {
    const s = document.createElement('canvas');
    s.width = 32; s.height = 32;
    const g = s.getContext('2d');
    const rg = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    rg.addColorStop(0, c0);
    rg.addColorStop(0.38, c1);
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = rg;
    g.fillRect(0, 0, 32, 32);
    return s;
  };
  const spGold = makeSp('#fff8de', 'rgba(242,208,120,0.52)');
  const spCyan = makeSp('#e8f7ff', 'rgba(116,192,248,0.42)');

  let w = 0, h = 0, dpr = 1;
  const resize = () => {
    const r = hero.getBoundingClientRect();
    w = Math.max(320, Math.round(r.width || window.innerWidth));
    h = Math.max(220, Math.round(r.height || 300));
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    cvs.width = Math.round(w * dpr);
    cvs.height = Math.round(h * dpr);
  };
  resize();

  const stars = Array.from({ length: 34 }, (_, i) => ({
    nx: (Math.sin(i * 12.9898) * 43758.5453) % 1,
    ny: (Math.sin(i * 78.233 + 1.7) * 29432.123) % 1,
    sz: 5 + (i % 5) * 2.6,
    ph: i * 0.85,
    sp: i % 4 === 0 ? spCyan : spGold,
  })).map((s) => ({ ...s, nx: Math.abs(s.nx), ny: Math.abs(s.ny) }));

  let raf = 0, inView = true, t0 = performance.now(), lastDraw = 0;
  const draw = (now) => {
    raf = 0;
    if (now - lastDraw < 32) {
      if (inView && !document.hidden) raf = requestAnimationFrame(draw);
      return;
    }
    lastDraw = now;
    const t = (now - t0) * 0.001;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'lighter';

    // Twinkling constellation stars
    for (let i = 0; i < stars.length; i++) {
      const s = stars[i];
      const x = s.nx * w;
      const y = s.ny * h;
      const tw = 0.32 + 0.55 * (0.5 + 0.5 * Math.sin(t * 1.6 + s.ph));
      ctx.globalAlpha = tw;
      ctx.drawImage(s.sp, x - s.sz / 2, y - s.sz / 2, s.sz, s.sz);
    }

    // Two slow gliding astral comets orbiting the central seal
    const cx = w * 0.5, cy = h * 0.44;
    const rx = Math.min(w * 0.38, 260), ry = Math.min(h * 0.32, 92);
    for (let k = 0; k < 2; k++) {
      const ang = t * (k === 0 ? 0.42 : -0.31) + k * Math.PI;
      const tilt = k === 0 ? -0.32 : 0.38;
      const ox = Math.cos(ang) * rx;
      const oy = Math.sin(ang) * ry;
      const px = cx + ox * Math.cos(tilt) - oy * Math.sin(tilt);
      const py = cy + ox * Math.sin(tilt) + oy * Math.cos(tilt);
      ctx.globalAlpha = 0.85;
      const sp = k === 0 ? spGold : spCyan;
      ctx.drawImage(sp, px - 12, py - 12, 24, 24);
    }

    if (inView && !document.hidden) raf = requestAnimationFrame(draw);
  };

  const start = () => { if (!raf && inView && !document.hidden) raf = requestAnimationFrame(draw); };
  const stop = () => { if (raf) { cancelAnimationFrame(raf); raf = 0; } };

  if (typeof IntersectionObserver !== 'undefined') {
    const io = new IntersectionObserver((ents) => {
      for (const e of ents) {
        inView = e.isIntersecting;
        if (inView) start(); else stop();
      }
    }, { threshold: 0.01 });
    io.observe(hero);
  }
  window.addEventListener('resize', resize, { passive: true });
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); else start(); });
  start();
}

// ----------------------------------------------------------------------------
// 3. IMPERIAL VERDICT CREST BANNER (full-width top of #verdict)
// ----------------------------------------------------------------------------
export function renderVerdictCrestHtml(R, WX_VI) {
  if (!R || !R.yong || !R.yong.primary) return '';
  const y = R.yong;
  const p = WX_PAL[y.primary] || WX_PAL['土'];
  const pill = (role, w, tone) => {
    if (!w) return '';
    const pal = WX_PAL[w] || WX_PAL['土'];
    return `<span class="vd-chip vd-chip-${tone}" style="--vc:${pal.hex}"><em>${role}</em> <b>${_esc(w)} ${_esc(WX_VI[w] || '')}</b></span>`;
  };
  return `<div class="vd3d-wrap" style="--vc:${p.hex};--vsoft:${p.soft};--vglow:${p.glow}">
    <div class="vd3d-emblem">
      <div class="vd3d-ring" aria-hidden="true"></div>
      <div class="vd3d-seal">
        <span class="vd3d-char">${_esc(y.primary)}</span>
      </div>
    </div>
    <div class="vd3d-meta">
      <div class="vd3d-kicker">用神 · DỤNG THẦN CHỦ ĐẠO</div>
      <div class="vd3d-title">${wxIconSvg(y.primary, 20)} <span>Hành ${_esc(WX_VI[y.primary] || y.primary)}</span></div>
      <div class="vd3d-ribbon">
        ${pill('Hỷ 喜', y.xi, 'good')}
        ${pill('Kỵ 忌', y.ji, 'warn')}
        ${pill('Thù 仇', y.chou, 'bad')}
      </div>
    </div>
  </div>`;
}

// ----------------------------------------------------------------------------
// 4. TỨ TRỤ KIM BẢNG (Monumental Four-Pillar Showcase — rock solid, zero sway)
// ----------------------------------------------------------------------------
export function renderTuzuMonumentHtml(chart, GAN, ZHI) {
  if (!chart || !chart.pillars) return '';
  const labelsZh = { year: '年柱', month: '月柱', day: '日柱', time: '时柱' };
  const labelsVi = { year: 'Trụ Năm', month: 'Trụ Tháng', day: 'Trụ Ngày', time: 'Trụ Giờ' };
  const order = ['year', 'month', 'day', 'time'];
  const cols = order.map((key) => {
    const p = chart.pillars[key];
    const gWx = GAN[p.gan]?.wx || '土';
    const zWx = ZHI[p.zhi]?.wx || '土';
    const gP = WX_PAL[gWx] || WX_PAL['土'];
    const zP = WX_PAL[zWx] || WX_PAL['土'];
    const badge = key === 'day' ? '<span class="tuzu-badge tuzu-badge-dm">日主</span>'
                : key === 'month' ? '<span class="tuzu-badge tuzu-badge-yl">月令</span>' : '';
    return `<div class="tuzu-col tuzu-tap${key === 'day' ? ' tuzu-dm' : ''}${key === 'month' ? ' tuzu-yl' : ''}" data-key="${key}" tabindex="0" role="button" aria-label="Trụ ${labelsVi[key]}: ${GAN[p.gan]?.vi || ''} ${ZHI[p.zhi]?.vi || ''}" style="--gc:${gP.hex};--zc:${zP.hex}">
      <div class="tuzu-head">
        <div class="tuzu-label">${labelsZh[key]}<span>${labelsVi[key]}</span></div>
        ${badge}
      </div>
      <div class="tuzu-chars">
        <div class="tuzu-gan" style="color:${gP.hex}">${_esc(p.gan)}</div>
        <div class="tuzu-sep"></div>
        <div class="tuzu-zhi" style="color:${zP.hex}">${_esc(p.zhi)}</div>
      </div>
      <div class="tuzu-name">${_esc(GAN[p.gan]?.vi || '')} ${_esc(ZHI[p.zhi]?.vi || '')}</div>
      <div class="tuzu-wx-row">
        <span style="color:${gP.light}">${_esc(gP.vi)}</span>
        <span class="tuzu-dot">·</span>
        <span style="color:${zP.light}">${_esc(zP.vi)}</span>
      </div>
    </div>`;
  }).join('');
  return `<div class="tuzu-3d"><div class="tuzu-stage">${cols}</div></div>`;
}

// ----------------------------------------------------------------------------
// 5. NGŨ HÀNH SACRED PENTAGON RADAR (flat razor-sharp, interactive sinh/khắc)
// ----------------------------------------------------------------------------
export function renderWxRadarSvg(wx, yong, selected, WX_CYCLE, WX_VI_X) {
  const ELEMS = ['木', '火', '土', '金', '水'];
  const max = Math.max(...Object.values(wx.pct), 1);
  const cx = 140, cy = 136, R = 74, LR = R + 34;
  const ang = (i) => (-90 + i * 72) * Math.PI / 180;

  const pts = ELEMS.map((w, i) => {
    const val = (wx.pct[w] || 0) / max;
    const r = R * Math.max(0.10, val);
    const a = ang(i);
    return {
      x: cx + r * Math.cos(a),
      y: cy + r * Math.sin(a),
      ox: cx + R * Math.cos(a),
      oy: cy + R * Math.sin(a),
      lx: cx + LR * Math.cos(a),
      ly: cy + LR * Math.sin(a),
      w,
      pct: wx.pct[w] || 0,
      pal: WX_PAL[w],
    };
  });
  const ptOf = (w) => pts[ELEMS.indexOf(w)];
  const polyPts = pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');

  const grid = [0.25, 0.5, 0.75, 1.0].map((lvl) => {
    const gp = ELEMS.map((_, i) => `${(cx + R * lvl * Math.cos(ang(i))).toFixed(1)},${(cy + R * lvl * Math.sin(ang(i))).toFixed(1)}`).join(' ');
    return `<polygon points="${gp}" fill="none" stroke="rgba(223,184,96,${lvl === 1 ? 0.28 : 0.12})" stroke-width="${lvl === 1 ? 1.1 : 0.7}"${lvl < 1 ? ' stroke-dasharray="2.5 3"' : ''}/>`;
  }).join('');

  const axes = pts.map((p) => `<line x1="${cx}" y1="${cy}" x2="${p.ox.toFixed(1)}" y2="${p.oy.toFixed(1)}" stroke="rgba(223,184,96,0.16)" stroke-width="0.75"/>`).join('');

  const TAG = {
    [yong && yong.primary]: { txt: '★ Dụng', col: '#5cc489' },
    [yong && yong.xi]:      { txt: '♥ Hỷ',   col: '#7fd6a6' },
    [yong && yong.ji]:      { txt: '⚠ Kỵ',   col: '#f08270' },
    [yong && yong.chou]:    { txt: '⚔ Thù',  col: '#e86a58' },
  };

  const labels = pts.map((p, i) => {
    const tag = TAG[p.w];
    const dim = selected && selected !== p.w ? ' opacity="0.34"' : '';
    // Fine vertical tuning for top vs bottom pentagon nodes
    const dyBase = i === 0 ? -12 : (i === 2 || i === 3) ? 4 : -4;
    const x = p.lx.toFixed(1);
    const y0 = p.ly + dyBase;
    return `<g class="wx-label-g" data-wx="${p.w}"${dim}>
      <text x="${x}" y="${y0.toFixed(1)}" text-anchor="middle" dominant-baseline="central" font-size="13.5" font-weight="700" font-family="'Noto Serif SC',serif" fill="${p.pal.light}">${p.w}</text>
      <text x="${x}" y="${(y0 + 14).toFixed(1)}" text-anchor="middle" dominant-baseline="central" font-size="11" font-weight="600" fill="#f2e8d2">${p.pct}%</text>
      ${tag ? `<text x="${x}" y="${(y0 + 26).toFixed(1)}" text-anchor="middle" dominant-baseline="central" font-size="9.5" font-weight="700" fill="${tag.col}">${tag.txt}</text>` : ''}
    </g>`;
  }).join('');

  let rels = '';
  if (selected && WX_CYCLE[selected]) {
    const c = WX_CYCLE[selected];
    const ln = (from, to, color, dash, mk, flowCls) => {
      const f = ptOf(from), t = ptOf(to);
      if (!f || !t) return '';
      return `<line class="wx-rel-line ${flowCls || ''}" x1="${f.x.toFixed(1)}" y1="${f.y.toFixed(1)}" x2="${t.x.toFixed(1)}" y2="${t.y.toFixed(1)}" stroke="${color}" stroke-width="1.8" opacity="0.94"${dash ? ' stroke-dasharray="5 4"' : ' stroke-dasharray="6 3"'}${mk ? ` marker-end="url(#wxarr-${mk})"` : ''}/>`;
    };
    rels = ln(selected, c.sinh, '#5cc489', false, 'g', 'wx-flow-out')
         + ln(c.bySinh, selected, '#5cc489', true, '', 'wx-flow-in')
         + ln(selected, c.khac, '#eb7459', false, 'r', 'wx-flow-out')
         + ln(c.byKhac, selected, '#eb7459', true, '', 'wx-flow-in');
  }

  const markers = `<marker id="wxarr-g" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="5.5" markerHeight="5.5" orient="auto"><path d="M0,1 L9,5 L0,9 z" fill="#5cc489"/></marker>
    <marker id="wxarr-r" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="5.5" markerHeight="5.5" orient="auto"><path d="M0,1 L9,5 L0,9 z" fill="#eb7459"/></marker>`;
  const defs = `<defs>
    <radialGradient id="wxradar" cx="50%" cy="45%" r="58%">
      <stop offset="0%" stop-color="#f4dc9c" stop-opacity="0.46"/>
      <stop offset="62%" stop-color="#c9a84c" stop-opacity="0.22"/>
      <stop offset="100%" stop-color="#8a6c22" stop-opacity="0.06"/>
    </radialGradient>
    ${markers}
  </defs>`;

  const verts = pts.map((p) => {
    const sel = selected === p.w;
    const dim = selected && selected !== p.w;
    const cls = 'wx-vertex' + (sel ? ' wx-vsel' : '') + (dim ? ' wx-vdim' : '');
    return `<circle class="${cls}" data-wx="${p.w}" data-pct="${p.pct}" tabindex="0" role="button" aria-label="Hành ${_esc(WX_VI_X[p.w] || p.w)} ${p.pct}%" cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${sel ? 7 : 5}" fill="${p.pal.hex}" stroke="${sel ? '#fff6db' : '#121016'}" stroke-width="${sel ? 2 : 1.5}"/>`;
  }).join('');

  return `<svg class="wx-radar" width="280" height="272" viewBox="0 0 280 272" style="max-width:100%;height:auto;overflow:visible">${defs}${grid}${axes}<polygon class="wx-radar-poly" points="${polyPts}" fill="url(#wxradar)" stroke="#f0d78e" stroke-width="1.8" stroke-linejoin="round"/>${rels}${verts}${labels}</svg>`;
}

// ----------------------------------------------------------------------------
// 6. ĐẠI VẬN KHÚC TUYẾN — Full-Width Smooth Cubic-Bezier Spline Chart
// ----------------------------------------------------------------------------
export function renderDecadeCurveHtml(v, currentAge) {
  const traj = (v && v.trajectory) || [];
  if (!traj.length) return '<p class="hint">Không có dữ liệu đại vận.</p>';

  const W = 760, H = 228;
  const padL = 42, padR = 26, padT = 34, padB = 46;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const n = traj.length;
  const xOf = (i) => n === 1 ? padL + plotW / 2 : padL + (i * plotW) / (n - 1);
  const yOf = (s) => padT + plotH - (Math.max(0, Math.min(100, s)) / 100) * plotH;

  const coords = traj.map((t, i) => ({ x: xOf(i), y: yOf(t.score), t, i }));

  // Monotone-friendly cubic Bezier path for silky curve without wild overshoots
  let lineD = `M${coords[0].x.toFixed(1)},${coords[0].y.toFixed(1)}`;
  for (let i = 0; i < coords.length - 1; i++) {
    const p0 = coords[Math.max(0, i - 1)];
    const p1 = coords[i];
    const p2 = coords[i + 1];
    const p3 = coords[Math.min(coords.length - 1, i + 2)];
    const dx = (p2.x - p1.x) * 0.34;
    const s1 = (p2.y - p0.y) / Math.max(1, p2.x - p0.x);
    const s2 = (p3.y - p1.y) / Math.max(1, p3.x - p1.x);
    const cp1y = Math.max(padT, Math.min(padT + plotH, p1.y + s1 * dx));
    const cp2y = Math.max(padT, Math.min(padT + plotH, p2.y - s2 * dx));
    lineD += ` C${(p1.x + dx).toFixed(1)},${cp1y.toFixed(1)} ${(p2.x - dx).toFixed(1)},${cp2y.toFixed(1)} ${p2.x.toFixed(1)},${p2.y.toFixed(1)}`;
  }
  const baseY = (padT + plotH).toFixed(1);
  const areaD = `${lineD} L${coords[n - 1].x.toFixed(1)},${baseY} L${coords[0].x.toFixed(1)},${baseY} Z`;

  const peakIdx = traj.findIndex((t) => t.age === v.peakAge);
  const lowIdx = traj.findIndex((t) => t.age === v.lowAge);
  const curIdx = currentAge != null ? traj.findIndex((t) => {
    const m = String(t.age || '').match(/(\d+)\D+(\d+)/);
    return m && currentAge >= +m[1] && currentAge <= +m[2];
  }) : -1;

  // Horizontal gridlines (25 / 50 / 75 / 100)
  const gridSvg = [25, 50, 75, 100].map((val) => {
    const y = yOf(val).toFixed(1);
    const isMid = val === 50;
    return `<line x1="${padL}" y1="${y}" x2="${W - padR}" y2="${y}" stroke="${isMid ? 'rgba(223,184,96,0.28)' : 'rgba(242,232,210,0.08)'}" stroke-width="${isMid ? 1 : 0.75}" stroke-dasharray="${isMid ? '5 4' : '2 4'}"/>
      <text x="${padL - 8}" y="${y}" text-anchor="end" dominant-baseline="central" font-size="10" fill="#9a8d74">${val}</text>`;
  }).join('');

  // Current-age highlight band
  let curBand = '';
  if (curIdx >= 0) {
    const c = coords[curIdx];
    curBand = `<line x1="${c.x.toFixed(1)}" y1="${padT}" x2="${c.x.toFixed(1)}" y2="${baseY}" stroke="#f0d78e" stroke-width="1.2" stroke-dasharray="3 3" opacity="0.65"/>`;
  }

  // Nodes + clean non-overlapping labels
  const nodesSvg = coords.map(({ x, y, t, i }) => {
    const isPeak = i === peakIdx;
    const isLow = i === lowIdx;
    const isCur = i === curIdx;
    const color = t.score >= 60 ? '#5cc489' : t.score >= 42 ? '#e3be68' : '#eb7459';
    const r = isPeak || isLow || isCur ? 6 : 4.2;
    const ageShort = String(t.age || '').replace(/\s+/g, '');
    // Alternate baseline slightly if > 10 decades to guarantee zero collisions
    const ageY = (n > 10 && i % 2 === 1) ? H - 10 : H - 22;
    const badge = isPeak
      ? `<g><rect x="${(x - 24).toFixed(1)}" y="${(y + 11).toFixed(1)}" width="48" height="16" rx="8" fill="rgba(92,196,137,0.2)" stroke="rgba(92,196,137,0.55)" stroke-width="0.8"/><text x="${x.toFixed(1)}" y="${(y + 19.5).toFixed(1)}" text-anchor="middle" dominant-baseline="central" font-size="9.5" font-weight="700" fill="#8ce3b1">★ Đỉnh</text></g>`
      : isLow
      ? `<g><rect x="${(x - 24).toFixed(1)}" y="${(y + 11).toFixed(1)}" width="48" height="16" rx="8" fill="rgba(235,116,89,0.2)" stroke="rgba(235,116,89,0.55)" stroke-width="0.8"/><text x="${x.toFixed(1)}" y="${(y + 19.5).toFixed(1)}" text-anchor="middle" dominant-baseline="central" font-size="9.5" font-weight="700" fill="#f7a899">⚠ Đáy</text></g>`
      : isCur
      ? `<text x="${x.toFixed(1)}" y="${(y + 18).toFixed(1)}" text-anchor="middle" font-size="9.5" font-weight="700" fill="#f0d78e">▼ Nay</text>`
      : '';
    return `<g>
      ${isPeak || isLow || isCur ? `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r + 4}" fill="${color}" opacity="0.18"/>` : ''}
      <circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r}" fill="${color}" stroke="#121016" stroke-width="1.8"/>
      <text x="${x.toFixed(1)}" y="${(y - 12).toFixed(1)}" text-anchor="middle" font-size="11.5" font-weight="700" fill="${color}">${t.score}</text>
      <text x="${x.toFixed(1)}" y="${ageY}" text-anchor="middle" font-size="10" fill="${isCur ? '#f0d78e' : '#a89b82'}" font-weight="${isCur ? '700' : '500'}">${_esc(ageShort)}</text>
      ${badge}
    </g>`;
  }).join('');

  return `<div class="dc-chart-wrap">
    <svg class="dc-svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Biểu đồ khúc tuyến Đại Vận qua các thập kỷ">
      <defs>
        <linearGradient id="dc-area-g" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#dfb860" stop-opacity="0.34"/>
          <stop offset="70%" stop-color="#dfb860" stop-opacity="0.08"/>
          <stop offset="100%" stop-color="#dfb860" stop-opacity="0.01"/>
        </linearGradient>
        <linearGradient id="dc-line-g" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stop-color="#c9a84c"/>
          <stop offset="50%" stop-color="#f2d98e"/>
          <stop offset="100%" stop-color="#c9a84c"/>
        </linearGradient>
      </defs>
      ${gridSvg}
      ${curBand}
      <path d="${areaD}" fill="url(#dc-area-g)"/>
      <path d="${lineD}" fill="none" stroke="url(#dc-line-g)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
      ${nodesSvg}
    </svg>
    <div class="dc-meta">
      <span class="dc-pill dc-pill-peak">★ Đỉnh vận: <b>${_esc(v.peakAge || '?')}</b></span>
      <span class="dc-pill dc-pill-low">⚠ Đáy vận: <b>${_esc(v.lowAge || '?')}</b></span>
      <span class="dc-pill dc-pill-now">Hiện tại: <b>${_esc(v.currentVitality ?? '?')}</b></span>
    </div>
    ${v.advice ? `<p class="hint dc-advice">${_esc(v.advice)}</p>` : ''}
  </div>`;
}

// ----------------------------------------------------------------------------
// 7. MỆNH BÀN NGŨ DUY RADAR (Dark-luxury high-contrast, zero label collision)
// ----------------------------------------------------------------------------
export function renderFiveDimRadarHtml(r) {
  const cx = 170, cy = 162, R = 80;
  const n = r.dims.length;
  const angle = (i) => (-Math.PI / 2) + (i * 2 * Math.PI / n);
  const pt = (i, rad) => [cx + Math.cos(angle(i)) * rad, cy + Math.sin(angle(i)) * rad];
  const rings = [25, 50, 75, 100];

  const grid = rings.map((val) => {
    const rad = (R * val) / 100;
    const poly = Array.from({ length: n }, (_, i) => pt(i, rad).map((x) => x.toFixed(1)).join(',')).join(' ');
    return `<polygon points="${poly}" fill="none" stroke="rgba(223,184,96,${val === 100 ? 0.34 : 0.14})" stroke-width="${val === 100 ? 1.2 : 0.75}"${val < 100 ? ' stroke-dasharray="2.5 3"' : ''}/>`;
  }).join('');

  const colors = { cai: '#eb7459', guan: '#a58be8', yin: '#5cc489', shi: '#e3b558', ti: '#6db5eb' };
  const fill = colors[r.dominant.key] || '#dfb860';

  const axes = r.dims.map((d, i) => {
    const [x, y] = pt(i, R);
    const [lx, ly] = pt(i, R + 38);
    const label = d.vi.split(' ')[0];
    const isDom = d.key === r.dominant.key;
    // Generous 20px vertical pitch so label and score text bboxes NEVER touch
    const yTitle = i === 0 ? ly - 14 : (i === 2 || i === 3) ? ly - 6 : ly - 10;
    const yScore = yTitle + 20;
    return `<line x1="${cx}" y1="${cy}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="rgba(223,184,96,0.18)" stroke-width="0.8"/>
      <text x="${lx.toFixed(1)}" y="${yTitle.toFixed(1)}" text-anchor="middle" dominant-baseline="central" font-size="12" font-weight="700" fill="${isDom ? '#f6df96' : '#d6c294'}">${_esc(label)}</text>
      <text x="${lx.toFixed(1)}" y="${yScore.toFixed(1)}" text-anchor="middle" dominant-baseline="central" font-size="11.5" font-weight="700" fill="#f5ecd8">${d.score}</text>`;
  }).join('');

  const dataPts = r.dims.map((d, i) => pt(i, (R * Math.max(8, d.score)) / 100).map((x) => x.toFixed(1)).join(',')).join(' ');
  const dots = r.dims.map((d, i) => {
    const [x, y] = pt(i, (R * Math.max(8, d.score)) / 100);
    return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4.5" fill="${fill}" stroke="#121016" stroke-width="1.6"/>`;
  }).join('');

  const rows = r.dims.map((d) => {
    const barCol = colors[d.key] || '#dfb860';
    return `<tr>
      <td><b>${_esc(d.vi.split(' ')[0])}</b></td>
      <td class="zh">${_esc(d.gods.map((g) => g.god).join(' / '))}</td>
      <td class="fdr-score-cell">
        <span class="fdr-num">${d.score}</span>
        <span class="fdr-bar"><i style="width:${Math.min(100, d.score)}%;background:${barCol}"></i></span>
      </td>
      <td class="fdr-trait">${_esc(d.trait)}</td>
    </tr>`;
  }).join('');

  return `<div class="fdr-layout">
    <svg class="fdr-svg" viewBox="0 0 340 324" width="290" height="276" role="img" aria-label="Biểu đồ Radar Mệnh Bàn Ngũ Duy">
      <defs>
        <radialGradient id="fdr-poly-g" cx="50%" cy="50%" r="55%">
          <stop offset="0%" stop-color="${fill}" stop-opacity="0.42"/>
          <stop offset="100%" stop-color="${fill}" stop-opacity="0.14"/>
        </radialGradient>
      </defs>
      ${grid}${axes}
      <polygon points="${dataPts}" fill="url(#fdr-poly-g)" stroke="${fill}" stroke-width="2" stroke-linejoin="round"/>
      ${dots}
    </svg>
    <div class="fdr-panel">
      <div class="fdr-lead"><b style="color:${fill}">★ Trục trội: ${_esc(r.dominant.vi.split(' ')[0])}</b> — thiên ${_esc(r.dominant.trait)}.</div>
      <div class="fdr-sub">${_esc(r.weakest.vi.split(' ')[0])} yếu nhất (${r.weakest.score}đ) — cần bồi (đợi vận mang nhóm <span class="zh">${_esc(r.weakest.zh)}</span>).</div>
      <table class="fdr-table">
        <thead><tr><th>Trục</th><th class="zh">Thập thần</th><th>Điểm</th><th>Khuynh hướng</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
    </div>
  </div>`;
}

// ----------------------------------------------------------------------------
// 8. LỊCH THÁNG VẬN (Dark-Luxury Obsidian Calendar — zero blinding pastel!)
// ----------------------------------------------------------------------------
export function renderMonthCalendarHtml(cal, year, month, calNoble) {
  const headers = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7']
    .map((d) => `<div class="mc-dow">${d}</div>`)
    .join('');

  const now = new Date();
  const cells = cal.days.map((d) => {
    if (!d.inMonth) return '<div class="mc-cell mc-pad" aria-hidden="true"></div>';
    const toneCls = d.tone === 'cat' ? 'mc-cat' : d.tone === 'hung' ? 'mc-hung' : 'mc-mid';
    const isBest = cal.best && d.day === cal.best.day;
    const isWorst = cal.worst && d.day === cal.worst.day;
    const isNoble = d.ganZhi && calNoble.has(d.ganZhi[1]);
    const isToday = year === now.getFullYear() && month === (now.getMonth() + 1) && d.day === now.getDate();
    const scorePct = Math.max(8, Math.min(100, Number(d.score) || 50));
    const badge = isBest ? '<span class="mc-mark mc-mark-best" title="Ngày tốt nhất tháng">★</span>'
                : isWorst ? '<span class="mc-mark mc-mark-worst" title="Ngày kỵ nhất tháng">⚠</span>'
                : isNoble ? '<span class="mc-mark mc-mark-noble" title="Ngày có Quý Nhân">✦</span>' : '';
    return `<div class="mc-cell ${toneCls}${isToday ? ' mc-today' : ''}${isBest ? ' mc-best' : ''}" title="${_esc(d.ganZhi || '')} · ${_esc(d.rating || '')} (${d.score}đ)${isBest ? ' ★ TỐT NHẤT' : isWorst ? ' ⚠ XẤU NHẤT' : ''}">
      <div class="mc-top"><span class="mc-day">${d.day}${isToday ? '<i class="mc-today-dot" aria-label="Hôm nay"></i>' : ''}</span>${badge}</div>
      <div class="mc-score">${d.score}</div>
      <div class="mc-meter"><i style="width:${scorePct}%"></i></div>
    </div>`;
  }).join('');

  return `<div class="mc-head">
      <p class="mc-summary"><b>${_esc(cal.monthVi)}</b>: ${_esc(cal.summary)}</p>
      <div class="mc-legend">
        <span class="mc-leg mc-leg-cat"><i></i>Cát</span>
        <span class="mc-leg mc-leg-mid"><i></i>Bình</span>
        <span class="mc-leg mc-leg-hung"><i></i>Kỵ</span>
        <span class="mc-leg mc-leg-noble">✦ Quý nhân</span>
      </div>
    </div>
    <div class="mc-grid">${headers}${cells}</div>`;
}

// ----------------------------------------------------------------------------
// 9. MỆNH NHẠY CẢM (12 Shichen Bar Chart — clean lacquer bars)
// ----------------------------------------------------------------------------
export function renderSensitivityHtml(s) {
  const max = s.max || 1, min = s.min || 0;
  const bars = s.hourScores.map((h) => {
    const pct = max > min ? Math.round(((h.score - min) / (max - min)) * 100) : 50;
    const toneCls = h.score >= 62 ? 'cat' : h.score >= 46 ? 'mid' : 'hung';
    const barH = Math.max(10, Math.round(pct * 0.64));
    return `<div class="sens-col ${toneCls}${h.isUser ? ' is-user' : ''}" title="${_esc(h.shichenVi)} (${_esc(h.shichen)}时) = ${h.score}đ">
      <span class="sens-val">${h.score}</span>
      <div class="sens-track"><div class="sens-bar" style="height:${barH}px"></div></div>
      <span class="sens-lbl">${_esc(h.shichenVi)}</span>
      ${h.isUser ? '<span class="sens-you">★ Bạn</span>' : '<span class="sens-zh">' + _esc(h.shichen) + '</span>'}
    </div>`;
  }).join('');

  const dayVaryStr = s.dayVary && s.dayVary.length
    ? s.dayVary.map((d) => `<span class="sens-chip">${d.offset > 0 ? '+' : ''}${d.offset} ngày: <b>${d.score}đ</b></span>`).join('')
    : '';

  return `<p class="hint">Điểm mệnh hiện tại: <b>${_esc(String(s.baseScore))}đ</b> @ ${_esc(s.baseShichenVi)} (${_esc(s.baseShichen)}时) · biên độ khi đổi giờ sinh: <b>${_esc(String(s.spread))}đ</b> (${s.min} → ${s.max}).</p>
    <div class="sens-grid">${bars}</div>
    <p class="sens-insight">📊 ${_esc(s.insight)}</p>
    ${dayVaryStr ? `<div class="sens-days"><span class="hint">Đổi ngày sinh (±2):</span> ${dayVaryStr}</div>` : ''}`;
}
