// Điểm gắn game dùng chung; mỗi origin chỉ một thẻ chơi để không ghi đè bản lưu.
import './fast-geometry.js'; // lắp biến đổi đỉnh theo khối cho THREE TRƯỚC khi module nào dựng hình (tốc độ vào game)
import './game.css';
import './career/career.css';
import './saga.css';
import './titles.css';
import { gameMarkup } from './markup.js';
import { startGame } from './main.js';
import { installLoadingExperience } from './loading/index.js';
import { initLang, installDomAutoLocalizer, tx } from './i18n.js';
import { IOS } from './features.js';

let instance = null, mounting = false;
let release = null;
let mobileFrameLockInstalled = false;
let savedViewportContent = null;
const LOCKED_VIEWPORT = 'width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover';
const INTERACTIVE_TAP_SEL = 'button, a, input, textarea, select, label, summary, canvas, [role="button"], [role="tab"], [contenteditable="true"]';
const IN_GAME_TOUCH_SEL = '#hq-canvas, .hq-stick, .hq-mapfull canvas, .hq-compass canvas, .hq-he-cv, .hq-mg canvas, .hq-altpad button';

function setViewportLocked(locked) {
  if (typeof document === 'undefined') return;
  if (document.body?.classList.contains('hq')) return;
  const meta = document.querySelector('meta[name="viewport"]');
  if (!meta) return;
  if (locked) {
    if (savedViewportContent == null) savedViewportContent = meta.getAttribute('content') || '';
    meta.setAttribute('content', LOCKED_VIEWPORT);
  } else if (savedViewportContent != null) {
    meta.setAttribute('content', savedViewportContent);
  }
}

// Khóa zoom khung trình duyệt trên điện thoại (nhấn đúp / chụm trên HUD, dock, bảng, cổng);
// tuyệt đối không cản zoom 3D trong #hq-canvas hoặc chụm bản đồ trong .hq-mapfull canvas.
export function installMobileFrameZoomLock() {
  if (mobileFrameLockInstalled || typeof document === 'undefined') return;
  mobileFrameLockInstalled = true;
  const active = () => Boolean(document.body?.classList.contains('hq') || document.body?.classList.contains('hq-overlay-open'));
  const blockGesture = (e) => { if (active() && e.cancelable) e.preventDefault(); };
  for (const ev of ['gesturestart', 'gesturechange', 'gestureend']) {
    document.addEventListener(ev, blockGesture, { passive: false });
  }
  document.addEventListener('touchmove', (e) => {
    if (!active() || e.touches.length <= 1) return;
    const touchesInGameControl = Array.from(e.touches).some((t) => t.target?.closest?.(IN_GAME_TOUCH_SEL));
    if (!touchesInGameControl && e.cancelable) e.preventDefault();
  }, { passive: false });

  let startPt = null;
  let lastTap = { t: 0, x: 0, y: 0 };
  document.addEventListener('touchstart', (e) => {
    if (!active() || e.touches.length !== 1) { startPt = null; return; }
    const t = e.touches[0];
    startPt = { x: t.clientX, y: t.clientY };
  }, { passive: true });
  document.addEventListener('touchend', (e) => {
    if (!active() || e.touches.length > 0 || e.changedTouches.length !== 1) return;
    const t = e.changedTouches[0];
    const moved = startPt ? Math.hypot(t.clientX - startPt.x, t.clientY - startPt.y) : 999;
    startPt = null;
    if (moved > 18) { lastTap = { t: 0, x: 0, y: 0 }; return; }
    const now = performance.now();
    const isInteractiveOrCanvas = Boolean(e.target?.closest?.(INTERACTIVE_TAP_SEL));
    const isDoubleTap = (now - lastTap.t) < 350 && Math.hypot(t.clientX - lastTap.x, t.clientY - lastTap.y) < 36;
    if (isDoubleTap && !isInteractiveOrCanvas && e.cancelable) {
      e.preventDefault();
      lastTap = { t: 0, x: 0, y: 0 };
      return;
    }
    lastTap = { t: now, x: t.clientX, y: t.clientY };
  }, { passive: false });

  document.addEventListener('dblclick', (e) => {
    if (!active()) return;
    if (e.target?.closest?.('input, textarea, select, [contenteditable="true"]')) return;
    if (e.cancelable) e.preventDefault();
  }, { passive: false });
}

const facade = { pause: () => instance?.pause(), resume: () => { setViewportLocked(true); instance?.resume(); }, exit: () => instance?.exit(), dispose: () => { setViewportLocked(false); instance?.dispose?.(); } };

export function mountGame(host, opts = {}) {
  installMobileFrameZoomLock();
  setViewportLocked(true);
  if (instance) { instance.resume(); return instance; }
  if (mounting) return facade;
  mounting = true;
  const wrappedOpts = opts.onExit
    ? { ...opts, onExit: (...a) => { setViewportLocked(false); return opts.onExit(...a); } }
    : opts;
  const begin = async () => {
    await initLang(null, IOS);
    installDomAutoLocalizer(document.body);
    host.innerHTML = gameMarkup();
    installLoadingExperience(host.querySelector('.hq-root')); // màn chờ la bàn Bát Quái (src/game/loading/)
    instance = startGame(wrappedOpts);
    // TẢI TRƯỚC nhóm mô-đun 3D (~1,5 MB) lúc người chơi còn đọc cổng — máy đang rảnh; trước đây bấm
    // «Bước qua cổng» mới bắt đầu tải + phân tích rồi mới dựng cảnh (đo 25/11: tài sản chỉ chạy sau bước này)
    const warm3d = () => { import('./render3d.js').catch(() => {}); };
    if ('requestIdleCallback' in globalThis) requestIdleCallback(warm3d, { timeout: 3000 }); else setTimeout(warm3d, 600);
  };
  if (!globalThis.navigator?.locks?.request) { begin(); return facade; }
  host.textContent = tx('Đang mở Huyền Quán…');
  navigator.locks.request('huyenquan:game-session', { ifAvailable: true }, async (lock) => {
    if (!lock) {
      await initLang(null, IOS);
      installDomAutoLocalizer(document.body);
      const box = document.createElement('section'); box.className = 'hq-gate';
      const card = document.createElement('div'); card.className = 'hq-gate-card';
      const title = document.createElement('h1'); title.textContent = 'Trò chơi đang mở ở thẻ khác';
      const info = document.createElement('p'); info.textContent = 'Đóng thẻ trò chơi cũ rồi bấm thử lại để tiếp tục với bản lưu mới nhất.';
      const button = document.createElement('button'); button.type = 'button'; button.className = 'hq-btn'; button.textContent = 'Thử mở lại'; button.onclick = () => location.reload();
      card.append(title, info, button); box.append(card); host.replaceChildren(box);
      return;
    }
    const held = new Promise((resolve) => { release = resolve; });
    addEventListener('pagehide', () => release?.(), { once: true });
    addEventListener('pageshow', (event) => { if (event.persisted) location.reload(); });
    await begin();
    await held;
  }).catch((error) => { host.textContent = tx('Chưa mở được bản lưu. Tải lại trang để thử lại.'); console.error(error); });
  return facade;
}
