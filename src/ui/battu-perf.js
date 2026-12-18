// ============================================================================
//  BÁT TỰ APP — PERFORMANCE RUNTIME (GPU-safe animation gating + lazy helpers)
//  - Pauses off-screen ambient CSS animations (hero La Kinh, landing marquee)
//    via IntersectionObserver so scrolled pages incur ZERO idle GPU/style work.
//  - Provides instant on-demand hydration helpers for lazy-rendered cards.
// ============================================================================

let _visObserver = null;

/**
 * Pause continuous ambient animations whenever their host element leaves the
 * viewport (adds `.is-offscreen` class → `animation-play-state: paused`).
 */
export function initViewportAnimationGating() {
  if (typeof IntersectionObserver === 'undefined' || typeof document === 'undefined') return;
  if (_visObserver) _visObserver.disconnect();

  _visObserver = new IntersectionObserver(
    (entries) => {
      for (const ent of entries) {
        ent.target.classList.toggle('is-offscreen', !ent.isIntersecting);
      }
    },
    { rootMargin: '120px 0px', threshold: 0.01 },
  );

  const watch = () => {
    document.querySelectorAll('.hero, .ld-marquee').forEach((el) => {
      if (!el.dataset.visWatched) {
        el.dataset.visWatched = '1';
        _visObserver.observe(el);
      }
    });
  };
  watch();
  // Catch landing marquee injected shortly after initial module evaluation
  setTimeout(watch, 250);
  return { refresh: watch };
}

/**
 * Hydrate a specific card (if it carries a deferred `__lazyRender` callback).
 */
export function hydrateCard(card, renderedSet) {
  if (!card || !card.__lazyRender) return false;
  if (renderedSet && renderedSet.has(card)) return false;
  if (renderedSet) renderedSet.add(card);
  const fn = card.__lazyRender;
  card.__lazyRender = null;
  try {
    fn();
    return true;
  } catch (e) {
    console.warn('hydrateCard:', e && e.message);
    return false;
  }
}

/**
 * Hydrate all deferred cards inside a collapsible group or the whole result
 * container (e.g. before printing PDF or when running full-text card search).
 * Chunks work cleanly when `asyncBatch` is true to avoid long main-thread tasks.
 */
export function hydrateCards(cards, renderedSet, { sync = false } = {}) {
  const pending = [];
  for (const c of cards) {
    if (c && c.__lazyRender && (!renderedSet || !renderedSet.has(c))) pending.push(c);
  }
  if (!pending.length) return;
  if (sync || typeof requestAnimationFrame === 'undefined') {
    for (const c of pending) hydrateCard(c, renderedSet);
    return;
  }
  let idx = 0;
  const BATCH = 6;
  const step = () => {
    const end = Math.min(idx + BATCH, pending.length);
    for (; idx < end; idx++) hydrateCard(pending[idx], renderedSet);
    if (idx < pending.length) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
