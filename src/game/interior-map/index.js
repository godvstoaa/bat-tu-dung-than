// ============================================================================
//  BẢN ĐỒ THEO VỊ TRÍ — API công khai. Điểm nối duy nhất cho map-ui.js / main.js (qua
//  scripts/interior-map-hooks.mjs): `import { interiorMap } from './interior-map/index.js'`.
//  File này nạp được trong node thuần (test chạy `node scripts/…` thường): mọi phần DOM nặng + bản đồ
//  lớn + `interior-map.css` nằm ở controller.js và được nạp ĐỘNG từ đây.
//    interiorMap().covers(player)                    true → người chơi trong khuôn viên / phòng mà bản đồ này vẽ được
//    interiorMap().drawMini(g, player, w, h)         → boolean; bản đồ nhỏ 132 px: lớp tĩnh + mũi tên
//    interiorMap().open(root, { player, openCity })  → Promise<boolean>; bản đồ lớn (.hq-mapfull.hq-imap)
//    interiorMap().close() · isOpen() · stats() · levelOf(player) · whereOf(player)
//  Bản đồ nhỏ KHÔNG có vòng lặp riêng: main.js gọi drawMap mỗi 300 ms (minimap.update) → móc uỷ quyền sang
//  drawMini. drawMini chỉ chạm canvas khi khoá đổi (cảnh · ngôn ngữ · DPR · ô vị trí 1 px · hướng 30°);
//  đứng yên + không xoay = 0 lần vẽ. Tối đa 2 canvas ngoài màn hình (bản đồ nhỏ, bản đồ lớn), DPR ≤ 2,
//  bitmap bị nhả khi tab ẩn và khi bản đồ lớn đóng.
//  Thiết kế: docs/designs/BAN-DO-BIET-PHU-VA-TANG-2026-11-25.md
// ============================================================================
import { getLang, onLangChange } from '../i18n.js';
import { detectWhere, covers as modelCovers, nextState, sceneFor, fitView, posCell, headBucket, whereLabel, stats as modelStats } from './model.js';
import { drawScene, drawYou } from './renderer.js';

const FRESH_MS = 700;        // lâu hơn 2 nhịp (300 ms) không được gọi = người chơi đã đứng ngoài → bắt đầu lại
const stats = { miniDraws: 0, miniStatic: 0 };
const mini = { st: null, lastAt: -1e9, scene: null, view: null, w: 0, h: 0, dpr: 0, lang: null, cx: 1e9, cy: 1e9, hb: -1, layer: null, badge: null, badgeText: '' };
const cell = { x: 0, y: 0 };
const hasDom = typeof document !== 'undefined' && typeof document.createElement === 'function';

const now = () => (typeof performance !== 'undefined' && typeof performance.now === 'function' ? performance.now() : Date.now());
const dprOf = () => Math.min(2, typeof devicePixelRatio === 'number' && devicePixelRatio > 0 ? devicePixelRatio : 1);
const obj = (p) => (typeof p === 'function' ? p() : p);
const num = (v) => (Number.isFinite(v) ? v : 0);

// ---------------------------------------------------------------- bản đồ nhỏ: canvas ngoài màn hình + huy hiệu
function miniLayer(w, h, dpr) {
  let L = mini.layer;
  if (!L) { const cv = document.createElement('canvas'); L = mini.layer = { cv, g: cv.getContext('2d'), w: 0, h: 0, scene: null, lang: null }; }
  const pw = Math.round(w * dpr), ph = Math.round(h * dpr);
  if (L.w !== pw || L.h !== ph) { L.w = L.cv.width = pw; L.h = L.cv.height = ph; L.scene = null; }
  return L;
}
/** nhả bitmap (width = 0) — tab ẩn */
function releaseMini() { const L = mini.layer; if (L) { L.cv.width = 0; L.cv.height = 0; L.w = 0; L.h = 0; L.scene = null; L.lang = null; } }
function resetMini() { mini.st = null; mini.scene = null; mini.view = null; mini.cx = 1e9; setBadge(''); }
function blank(g, w, h) { g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#2b2118'; g.fillRect(0, 0, w, h); }   // cùng màu «trong phòng» của main.js

/** huy hiệu nhỏ dưới vòng tròn bản đồ nhỏ: «Chu Tước Phủ» · «Chính Đường · Tầng 2» · tên phòng (style nội tuyến — không phụ thuộc file CSS) */
function setBadge(text) {
  if (!hasDom) return;
  if (!text) { if (mini.badge) mini.badge.remove(); mini.badge = null; mini.badgeText = ''; return; }
  let b = mini.badge;
  if (!b || !b.isConnected) {
    const wrap = document.querySelector('.hq-minimap-wrap');
    if (!wrap) return;
    b = document.createElement('div');
    b.className = 'hq-imap-badge';
    b.style.cssText = 'box-sizing:border-box;max-width:150px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font:12px/1.3 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#f3e7cf;background:rgba(24,18,12,0.9);border:1px solid rgba(217,164,65,0.6);border-radius:8px;padding:3px 7px;text-align:center;pointer-events:none;';
    wrap.insertBefore(b, wrap.querySelector('.hq-pin-txt'));
    mini.badge = b; mini.badgeText = null;
  }
  if (mini.badgeText !== text) { mini.badgeText = text; b.textContent = text; b.title = text; }
}

/**
 * Bản đồ nhỏ (canvas 132 px của main.js). Trả true = đã xử lý (caller không vẽ bản đồ thành phố), false = không phải
 * khuôn viên / phòng nào. `player`: { x, z, h, y3? }. Chỉ vẽ lại khi khoá đổi — đứng yên, không xoay: 0 lần vẽ.
 */
function drawMini(g, player, w, h) {
  if (!g || !(w > 0) || !(h > 0)) return false;
  if (!modelCovers(player)) { resetMini(); return false; }
  const t = now(), raw = detectWhere(player);
  const st = !mini.st || t - mini.lastAt > FRESH_MS ? { where: raw, changed: true, redraw: true, pending: null } : nextState(mini.st, raw);
  mini.st = st; mini.lastAt = t;
  const where = st.where, scene = where.level > 0 ? sceneFor(where) : null, lang = getLang();
  if (!scene) { blank(g, w, h); setBadge(''); return true; }
  if (!mini.view || mini.scene !== scene || mini.w !== w || mini.h !== h) {
    mini.view = fitView(scene, w, h, Math.max(6, Math.round(w * 0.15)));    // chừa lề: cảnh nằm trong hình tròn 50%
    mini.scene = scene; mini.w = w; mini.h = h; mini.cx = 1e9;
  }
  const dpr = dprOf();
  posCell(mini.view, where.fx, where.fz, cell);
  const hb = headBucket(scene.rot, player.h);
  if (mini.lang === lang && mini.dpr === dpr && mini.cx === cell.x && mini.cy === cell.y && mini.hb === hb) return true;
  mini.lang = lang; mini.dpr = dpr; mini.cx = cell.x; mini.cy = cell.y; mini.hb = hb;

  const L = miniLayer(w, h, dpr);
  if (L.scene !== scene || L.lang !== lang) {
    const lg = L.g;
    lg.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawScene(lg, scene, mini.view, { mini: true, lang });
    L.scene = scene; L.lang = lang;
    stats.miniStatic++;
  }
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.drawImage(L.cv, 0, 0, w, h);
  drawYou(g, cell.x, cell.y, num(player.h) - scene.rot, 1);
  stats.miniDraws++;
  setBadge(whereLabel(where, lang));
  return true;
}

// ---------------------------------------------------------------- bản đồ lớn (nạp động)
let ctl = null, ctlP = null;
function loadCtl() {
  if (!ctlP) {
    ctlP = import('./controller.js').then((m) => { ctl = m; return m; }, (e) => { ctlP = null; if (typeof console !== 'undefined') console.error('[interior-map] không nạp được bản đồ lớn:', e); return null; });
  }
  return ctlP;
}
const isOpen = () => !!ctl && ctl.isOpen();

const API = Object.freeze({
  /** true khi `player` ({x, z}) đang trong một khuôn viên (265 phủ / biệt thự / tiên phủ) hoặc phòng lưới có bản đồ */
  covers: (player) => modelCovers(obj(player)),
  drawMini,
  /** mở bản đồ lớn. opt.player: hàm () => ({x, z, h, y3?}) hoặc object; opt.openCity: hàm mở bản đồ thành phố. */
  open(root, opt = {}) {
    if (isOpen()) return Promise.resolve(true);
    const player = typeof opt.player === 'function' ? opt.player : () => opt.player || null;
    return loadCtl().then((m) => (m ? m.openBig(root, { player, openCity: typeof opt.openCity === 'function' ? opt.openCity : null }) : false));
  },
  close: () => { if (ctl) ctl.closeBig(); },
  isOpen,
  /** số liệu nghiệm thu: lần vẽ lớp tĩnh / lớp động, lần dựng cảnh, canvas ngoài màn hình còn sống */
  stats: () => ({
    miniDraws: stats.miniDraws, miniStatic: stats.miniStatic, sceneBuilds: modelStats.sceneBuilds, detectCalls: modelStats.detectCalls,
    big: ctl ? { opens: ctl.stats.opens, draws: ctl.stats.bigDraws, static: ctl.stats.bigStatic } : null,
    open: isOpen(),
    offscreen: { mini: mini.layer && mini.layer.w > 0 ? 1 : 0, big: ctl ? ctl.bigLayerInfo().live : 0, max: 2 },
  }),
  resetStats: () => { stats.miniDraws = 0; stats.miniStatic = 0; },
  /** cấp bản đồ 0…3 của người chơi (0 thành phố · 1 khuôn viên · 2 mặt bằng tầng · 3 phòng) — cho test */
  levelOf: (player) => detectWhere(obj(player)).level,
  /** Where đầy đủ (level, kind, id, floorI, floorKnown…) — cho test / script chụp ảnh */
  whereOf: (player) => detectWhere(obj(player)),
  sceneOf: (where) => sceneFor(where),
  preload: loadCtl,
});

export const interiorMap = () => API;
export default API;

if (hasDom) {
  document.addEventListener('visibilitychange', () => { if (document.hidden) releaseMini(); }, true);
  loadCtl();                                                                 // nạp sẵn chunk bản đồ lớn + CSS ngay khi map-ui nạp
}
if (typeof onLangChange === 'function') onLangChange(() => { mini.cx = 1e9; });   // đổi ngôn ngữ → nhịp sau vẽ lại, huy hiệu đổi theo
