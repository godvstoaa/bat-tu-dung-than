// ============================================================================
//  CANVAS PARTICLE BACKGROUND — animated element scenery (火水木金土)
//  GPU-light offscreen sprite atlas: ZERO per-frame radialGradient/hsla allocs.
//  Reads body.theme-X class → renders element-specific scenery via rAF.
//  Perf: DPR capped at 1.25, ambient 30fps cadence, auto-pause on tab-hidden
//        and prefers-reduced-motion.
// ============================================================================
let canvas, ctx, raf = null, particles = [], currentTheme = null, W = 0, H = 0, dpr = 1;
let lastT = 0, reduced = false, observer = null, scrollY = 0, viewOY = 0;
let activeSprites = [];
let ptrX = -9999, ptrY = -9999, ptrActive = 0, ptrLastMove = 0;

const RAND = (a, b) => a + Math.random() * (b - a);
const FRAME_MS = 32; // ~31 fps ambient drift — silky smooth, 50% less idle work

// ---- offscreen sprite cache (built once per theme, blitted via drawImage) ----
const SPRITE_CACHE = {};

function makeGlowSprite(size, stops) {
  const c = document.createElement('canvas');
  c.width = size; c.height = size;
  const gctx = c.getContext('2d');
  const half = size / 2;
  const g = gctx.createRadialGradient(half, half, 0, half, half, half);
  for (const [offset, color] of stops) g.addColorStop(offset, color);
  gctx.fillStyle = g;
  gctx.fillRect(0, 0, size, size);
  return c;
}

function makeDropSprite(size, fill, hi) {
  const c = document.createElement('canvas');
  c.width = size; c.height = size;
  const gctx = c.getContext('2d');
  const half = size / 2;
  const r = half * 0.72;
  gctx.fillStyle = fill;
  gctx.beginPath();
  gctx.arc(half, half, r, 0, Math.PI * 2);
  gctx.fill();
  gctx.fillStyle = hi;
  gctx.beginPath();
  gctx.arc(half - r * 0.3, half - r * 0.3, r * 0.34, 0, Math.PI * 2);
  gctx.fill();
  return c;
}

function makeLeafSprite(w, h, fill, vein) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const gctx = c.getContext('2d');
  gctx.translate(w / 2, h / 2);
  gctx.fillStyle = fill;
  gctx.beginPath();
  gctx.moveTo(-w * 0.42, 0);
  gctx.quadraticCurveTo(0, -h * 0.44, w * 0.42, 0);
  gctx.quadraticCurveTo(0, h * 0.44, -w * 0.42, 0);
  gctx.fill();
  gctx.strokeStyle = vein;
  gctx.lineWidth = 1;
  gctx.beginPath();
  gctx.moveTo(-w * 0.34, 0);
  gctx.lineTo(w * 0.34, 0);
  gctx.stroke();
  return c;
}

function getSprites(theme) {
  if (SPRITE_CACHE[theme]) return SPRITE_CACHE[theme];
  let list;
  if (theme === '火') {
    list = [
      makeGlowSprite(32, [[0, 'rgba(255,212,150,0.92)'], [0.35, 'rgba(235,116,89,0.52)'], [1, 'rgba(215,72,48,0)']]),
      makeGlowSprite(32, [[0, 'rgba(248,166,118,0.88)'], [0.4, 'rgba(205,82,58,0.45)'], [1, 'rgba(180,55,40,0)']]),
    ];
  } else if (theme === '水') {
    list = [
      makeDropSprite(24, 'rgba(126,182,220,0.78)', 'rgba(225,242,255,0.85)'),
      makeDropSprite(24, 'rgba(92,154,198,0.72)', 'rgba(204,232,250,0.8)'),
    ];
  } else if (theme === '木') {
    list = [
      makeLeafSprite(24, 14, 'rgba(116,184,142,0.82)', 'rgba(188,236,204,0.45)'),
      makeLeafSprite(24, 14, 'rgba(92,158,118,0.78)', 'rgba(170,224,188,0.4)'),
    ];
  } else if (theme === '金') {
    list = [
      makeGlowSprite(28, [[0, 'rgba(248,244,234,0.95)'], [0.35, 'rgba(212,202,182,0.4)'], [1, 'rgba(212,202,182,0)']]),
      makeGlowSprite(28, [[0, 'rgba(232,226,214,0.85)'], [0.38, 'rgba(190,184,172,0.32)'], [1, 'rgba(190,184,172,0)']]),
    ];
  } else if (theme === '土') {
    list = [
      makeGlowSprite(24, [[0, 'rgba(238,204,126,0.78)'], [0.45, 'rgba(194,148,74,0.32)'], [1, 'rgba(160,115,52,0)']]),
      makeGlowSprite(24, [[0, 'rgba(218,176,102,0.72)'], [0.45, 'rgba(168,122,60,0.28)'], [1, 'rgba(140,98,46,0)']]),
    ];
  } else {
    list = [
      makeGlowSprite(28, [[0, 'rgba(246,226,164,0.88)'], [0.38, 'rgba(214,178,94,0.38)'], [1, 'rgba(214,178,94,0)']]),
      makeGlowSprite(28, [[0, 'rgba(232,196,112,0.82)'], [0.4, 'rgba(184,66,50,0.28)'], [1, 'rgba(184,66,50,0)']]),
    ];
  }
  SPRITE_CACHE[theme] = list;
  return list;
}

const COMP_OP = {
  '火': 'lighter',
  '水': 'source-over',
  '木': 'source-over',
  '金': 'lighter',
  '土': 'source-over',
  default: 'lighter',
};

// ---- per-element particle factories ----
const FACTORIES = {
  // 火 朱砂 — soft cinnabar embers
  '火': () => ({
    x: RAND(0, W), y: H + RAND(0, 40),
    vx: RAND(-0.22, 0.22), vy: -RAND(0.45, 1.35),
    size: RAND(7, 16), life: 0, max: RAND(110, 190),
    drift: RAND(0.5, 1.4), sp: (Math.random() * 2) | 0,
  }),
  // 水 花青 — indigo wash droplets
  '水': () => {
    const y0 = RAND(H * 0.42, H);
    return {
      x: RAND(-20, W), y: y0, baseY: y0,
      vx: RAND(0.28, 0.8), vy: 0, amp: RAND(6, 15), freq: RAND(0.012, 0.028), phase: RAND(0, 6.28),
      size: RAND(5, 11), life: 0, max: RAND(220, 380), alpha: RAND(0.26, 0.52), sp: (Math.random() * 2) | 0,
    };
  },
  // 木 黛绿 — muted jade leaves
  '木': () => ({
    x: RAND(0, W), y: -RAND(0, 40),
    vx: RAND(-0.18, 0.18), vy: RAND(0.24, 0.65),
    size: RAND(10, 17), rot: RAND(0, 6.28), spin: RAND(-0.025, 0.025),
    sway: RAND(0.5, 1.3), swayPhase: RAND(0, 6.28),
    life: 0, max: RAND(320, 480), sp: (Math.random() * 2) | 0,
  }),
  // 金 银白泥金 — soft metallic motes
  '金': () => ({
    x: RAND(0, W), y: RAND(0, H),
    vx: RAND(0.08, 0.34), vy: RAND(-0.14, 0.14),
    size: RAND(6, 15), life: 0, max: RAND(180, 300),
    pulse: RAND(0, 6.28), pulseSpeed: RAND(0.035, 0.08), sp: (Math.random() * 2) | 0,
  }),
  // 土 赭石 — warm sand dust
  '土': () => ({
    x: RAND(0, W), y: -RAND(0, 40),
    vx: RAND(-0.1, 0.1), vy: RAND(0.14, 0.42),
    size: RAND(5, 11), life: 0, max: RAND(320, 520), alpha: RAND(0.24, 0.48), sp: (Math.random() * 2) | 0,
  }),
  // default — 泥金 + 朱砂 (pre-analyze)
  default: () => ({
    x: RAND(0, W), y: RAND(0, H),
    vx: RAND(-0.16, 0.16), vy: -RAND(0.08, 0.36),
    size: RAND(5, 14), life: 0, max: RAND(300, 560),
    a: RAND(0, 6.28), tw: RAND(0.008, 0.028), sp: (Math.random() * 2) | 0,
  }),
};

const COUNT = { '火': 38, '水': 32, '木': 22, '金': 42, '土': 28, default: 32 };

function readTheme() {
  const m = (document.body.className.match(/theme-(木|火|土|金|水)/) || [])[1];
  return m || 'default';
}

function spawnAll(theme) {
  const f = FACTORIES[theme];
  if (!f) { particles = []; return; }
  activeSprites = getSprites(theme);
  particles = Array.from({ length: COUNT[theme] }, () => {
    const p = f();
    p.life = RAND(0, p.max);
    return p;
  });
}

function resize() {
  if (!canvas || !ctx) return;
  dpr = Math.min(window.devicePixelRatio || 1, 1.25);
  W = window.innerWidth; H = window.innerHeight;
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  canvas.style.width = W + 'px';
  canvas.style.height = H + 'px';
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

const DRAW = {
  '火': (p, dt) => {
    p.x += p.vx * dt + Math.sin(p.life * 0.05) * 0.28 * p.drift;
    p.y += p.vy * dt;
    const k = p.life / p.max;
    const a = (k < 0.15 ? k / 0.15 : 1 - (k - 0.15) / 0.85) * 0.72;
    if (a <= 0.01) return;
    const flick = 0.75 + Math.sin(p.life * 0.38) * 0.25;
    const sz = p.size * (1 + k * 0.3);
    ctx.globalAlpha = a * flick;
    ctx.drawImage(activeSprites[p.sp], p.x - sz * 0.5, p.y - sz * 0.5, sz, sz);
  },
  '水': (p, dt) => {
    p.x += p.vx * dt;
    const wy = p.baseY + Math.sin(p.life * p.freq + p.phase) * p.amp;
    const k = p.life / p.max;
    const a = (k < 0.1 ? k / 0.1 : k > 0.9 ? (1 - k) / 0.1 : 1) * p.alpha;
    if (a <= 0.01) return;
    ctx.globalAlpha = a;
    ctx.drawImage(activeSprites[p.sp], p.x - p.size * 0.5, wy - p.size * 0.5, p.size, p.size);
  },
  '木': (p, dt) => {
    p.x += p.vx * dt + Math.sin(p.life * 0.03 + p.swayPhase) * p.sway * 0.38;
    p.y += p.vy * dt;
    p.rot += p.spin * dt;
    const k = p.life / p.max;
    const a = (k < 0.08 ? k / 0.08 : k > 0.85 ? (1 - k) / 0.15 : 1) * 0.72;
    if (a <= 0.01) return;
    const sp = activeSprites[p.sp];
    ctx.globalAlpha = a;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    ctx.drawImage(sp, -p.size * 0.5, -p.size * 0.3, p.size, p.size * 0.6);
    ctx.restore();
  },
  '金': (p, dt) => {
    p.x += p.vx * dt; p.y += p.vy * dt;
    p.pulse += p.pulseSpeed * dt;
    const k = p.life / p.max;
    const fade = k < 0.1 ? k / 0.1 : k > 0.8 ? (1 - k) / 0.2 : 1;
    const shine = Math.sin(p.pulse) * 0.45 + 0.55;
    const a = fade * shine * 0.65;
    if (a <= 0.01) return;
    ctx.globalAlpha = a;
    ctx.drawImage(activeSprites[p.sp], p.x - p.size * 0.5, p.y - p.size * 0.5, p.size, p.size);
  },
  '土': (p, dt) => {
    p.x += p.vx * dt; p.y += p.vy * dt;
    const k = p.life / p.max;
    const a = (k < 0.1 ? k / 0.1 : k > 0.7 ? (1 - k) / 0.3 : 1) * p.alpha;
    if (a <= 0.01) return;
    ctx.globalAlpha = a;
    ctx.drawImage(activeSprites[p.sp], p.x - p.size * 0.5, p.y - p.size * 0.5, p.size, p.size);
  },
  default: (p, dt) => {
    p.x += p.vx * dt; p.y += p.vy * dt; p.a += p.tw * dt;
    if (p.y < -12) p.y = H + 12;
    if (p.x < -12) p.x = W + 12; else if (p.x > W + 12) p.x = -12;
    const k = p.life / p.max;
    const fade = k < 0.1 ? k / 0.1 : k > 0.85 ? (1 - k) / 0.15 : 1;
    const a = (Math.sin(p.a) * 0.38 + 0.52) * 0.62 * fade;
    if (a <= 0.01) return;
    ctx.globalAlpha = a;
    ctx.drawImage(activeSprites[p.sp], p.x - p.size * 0.5, p.y - p.size * 0.5, p.size, p.size);
  },
};

function drawFrame(dt) {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, W, H);
  if (!currentTheme || !activeSprites.length) return;
  const targetOY = Math.max(-18, Math.min(18, -scrollY * 0.012));
  viewOY += (targetOY - viewOY) * 0.12;
  if (Math.abs(viewOY) > 0.1) ctx.translate(0, viewOY);
  ctx.globalCompositeOperation = COMP_OP[currentTheme] || 'source-over';
  const f = FACTORIES[currentTheme];
  const drawer = DRAW[currentTheme];
  // Smooth pointer activity decay (0 idle work after 2.4s without pointer movement)
  const ptrFresh = ptrLastMove && (performance.now() - ptrLastMove < 2400);
  ptrActive += ((ptrFresh ? 1 : 0) - ptrActive) * 0.1;
  const usePtr = ptrActive > 0.04 && ptrX > -500;
  const nearPts = usePtr ? [] : null;
  const pyAdj = ptrY - viewOY;

  for (let i = 0; i < particles.length; i++) {
    const p = particles[i];
    p.life += dt;
    if (p.life >= p.max) Object.assign(p, f(), { life: 0 });
    if (usePtr) {
      const py = currentTheme === '水' ? (p.baseY || p.y) : p.y;
      const dx = ptrX - p.x;
      const dy = pyAdj - py;
      const d2 = dx * dx + dy * dy;
      if (d2 < 21025 && d2 > 4) { // radius 145px
        const d = Math.sqrt(d2);
        const fPull = (1 - d / 145) * 0.14 * ptrActive;
        // Subtle tangential celestial swirl around pointer
        p.x += (-dy / d) * fPull * 1.4 + (dx / d) * fPull * 0.45;
        if (currentTheme !== '水') p.y += (dx / d) * fPull * 1.4 + (dy / d) * fPull * 0.45;
        if (nearPts.length < 5) nearPts.push([p.x, py, 1 - d / 145]);
      }
    }
    drawer(p, dt);
  }
  if (nearPts && nearPts.length) {
    ctx.globalCompositeOperation = 'source-over';
    ctx.strokeStyle = 'rgba(232, 200, 122, 0.45)';
    ctx.lineWidth = 0.85;
    for (let i = 0; i < nearPts.length; i++) {
      const [nx, ny, strength] = nearPts[i];
      ctx.globalAlpha = strength * 0.34 * ptrActive;
      ctx.beginPath();
      ctx.moveTo(ptrX, pyAdj);
      ctx.lineTo(nx, ny);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
}

function tick(t) {
  if (reduced || document.hidden) { raf = null; return; }
  raf = requestAnimationFrame(tick);
  if (lastT && (t - lastT) < FRAME_MS) return;
  const dt = lastT ? Math.min((t - lastT) / 16.67, 2.5) : 1;
  lastT = t;
  drawFrame(dt);
}

function renderStatic() {
  drawFrame(0);
}

function setTheme(theme) {
  if (theme === currentTheme) return;
  currentTheme = theme;
  if (!theme) {
    if (raf) { cancelAnimationFrame(raf); raf = null; }
    ctx.clearRect(0, 0, W, H);
    return;
  }
  spawnAll(theme);
  if (reduced) { renderStatic(); return; }
  if (!raf && !document.hidden) { lastT = 0; raf = requestAnimationFrame(tick); }
}

export function initBgParticles() {
  canvas = document.getElementById('mote-field');
  if (!canvas) return;
  ctx = canvas.getContext('2d', { alpha: true });
  if (!ctx) return;
  const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
  reduced = mq.matches;
  resize();
  window.addEventListener('resize', resize, { passive: true });
  window.addEventListener('scroll', () => { scrollY = window.scrollY || 0; }, { passive: true });
  if (window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
    window.addEventListener('pointermove', (e) => {
      if (e.pointerType && e.pointerType !== 'mouse') return;
      ptrX = e.clientX;
      ptrY = e.clientY;
      ptrLastMove = performance.now();
    }, { passive: true });
    window.addEventListener('pointerleave', () => { ptrLastMove = 0; }, { passive: true });
  }
  scrollY = window.scrollY || 0;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { if (raf) { cancelAnimationFrame(raf); raf = null; } }
    else if (currentTheme && !reduced && !raf) { lastT = 0; raf = requestAnimationFrame(tick); }
  });
  if (mq.addEventListener) {
    mq.addEventListener('change', (e) => {
      reduced = e.matches;
      if (reduced) { if (raf) { cancelAnimationFrame(raf); raf = null; } renderStatic(); }
      else if (currentTheme && !document.hidden && !raf) { lastT = 0; raf = requestAnimationFrame(tick); }
    });
  }
  observer = new MutationObserver(() => setTheme(readTheme()));
  observer.observe(document.body, { attributes: true, attributeFilter: ['class'] });
  setTheme(readTheme());
}
