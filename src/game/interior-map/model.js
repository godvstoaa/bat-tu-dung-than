// ============================================================================
//  BẢN ĐỒ THEO VỊ TRÍ — mô hình THUẦN (không DOM, không three; chạy được trong node).
//    detectWhere(player)  → Where: cấp 0 thành phố · 1 khuôn viên · 2 mặt bằng tầng · 3 phòng lưới
//    sceneFor(where)      → Scene: hình khối + nhãn + vùng chạm (cache theo khoá)
//    fitView(scene,w,h)   → { cx, cz, s } vừa khung · nextState(prev, where) → chống rung
//  Thiết kế: output/flora-char-2026-11-25/design/maps-design.md (dữ liệu đã kiểm bằng probe).
//
//  KHUNG TỌA ĐỘ của Scene (mét) — renderer chỉ làm X = ox + x·s, Y = oy + z·s (z hướng XUỐNG màn hình):
//   · cấp 1: trục THẾ GIỚI, gốc = tâm lô, Bắc (−z) lên trên → viền lô trùng bản đồ thành phố.
//   · cấp 2: khung cục bộ công trình, cửa chính phía +z (xuống dưới) — như hồ sơ kiến trúc.
//   · cấp 3: khung phòng (không xoay), lối ra phía +z.
//  scene.rot: góc phải trừ khỏi hướng thế giới `h` của người chơi (mũi tên góc h − rot).
// ============================================================================
import { DOOR_W, mansionAt, toLocal, hallAtLocal, waterParts } from '../mansions.js';
import { estateLevelAt, SLOT_TYPES } from '../estate-levels.js';
import { ESTATE_REMOVED, estateSlotChoice, resolveSlotKind } from '../estate-decor.js';
import { roomSpots, exitOf, insideOf, homeInfoOf } from '../rooms.js';
import { roomAt } from '../world.js';
import { FLOOR_THEMES } from '../tienphu/styles.js';
import { footCenter } from '../tienphu/plan.js';
import { polyVerts, polySides, columnRing, floorZone, FH, LEVELS, RISERS, TREAD, WALL_T as TP_WALL, DOOR_W as TP_DOOR, RUN as TP_RUN, stairRect } from '../tienphu/tower.js';
import { ITEM } from '../items.js';
import { getLang } from '../i18n.js';
import { K, T, fill, TPL, floorLabel, towerFloorLabel, floorsText, sizeText, SPOT_LABEL, ROOM_LABEL, towerBaseName } from './strings.js';

const TAU = Math.PI * 2;
const ROOF_CLEAR = 6.5;        // tiên phủ: cao hơn nền sảnh quá 6,5 m là đứng trên mái
const WALL_HEADER = 2.2;       // vách có đáy cao hơn sàn 2,2 m = lanh tô trên cửa (không vẽ)
const MAX_SCENES = 24;

export const stats = { sceneBuilds: 0, detectCalls: 0 };

// ---------------------------------------------------------------- hình khối
const rect = (o) => ({ k: 'rect', ry: 0, lod: 0, ...o });
const poly = (o) => ({ k: 'poly', lod: 0, ...o });
const ell = (o) => ({ k: 'ellipse', lod: 0, ...o });
const dot = (o) => ({ k: 'dot', lod: 0, ...o });
const line = (o) => ({ k: 'line', lod: 0, lw: 0.2, ...o });
/** chữ nhật mỏng → một nét dọc theo trục dài (vách, lan can, bậc) */
const thinLine = (r, role, lw = 0.12, extra = null) => (r.w >= r.d
  ? line({ x0: r.x - r.w / 2, z0: r.z, x1: r.x + r.w / 2, z1: r.z, lw, role, ...extra })
  : line({ x0: r.x, z0: r.z - r.d / 2, x1: r.x, z1: r.z + r.d / 2, lw, role, ...extra }));
/** mép bậc thang (cạnh giữa bậc) */
const stepLine = (st, role = 'step') => (st.w >= st.d
  ? line({ x0: st.x - st.w / 2, z0: st.z, x1: st.x + st.w / 2, z1: st.z, lw: 0.06, lwPx: 1, role })
  : line({ x0: st.x, z0: st.z - st.d / 2, x1: st.x, z1: st.z + st.d / 2, lw: 0.06, lwPx: 1, role }));
const sgn = (v) => (v > 0 ? 1 : v < 0 ? -1 : 0);
/** đa giác đều n cạnh (apothem a) tại (x, z) — tienphu/tower.js › polyVerts trả [x, y] */
const ngon = (n, a, x, z, role) => poly({ x, z, pts: polyVerts(n, a).map((q) => ({ x: q[0], z: q[1] })), role });

/** cù-lui hình chữ nhật về trong lô (chỉ trục thẳng) để không tràn ra ngoài tường rào */
function clipToLot(r, hw, hd) {
  if (Math.abs(Math.sin(r.ry || 0)) > 1e-6) return r;
  const x0 = Math.max(-hw, r.x - r.w / 2), x1 = Math.min(hw, r.x + r.w / 2), z0 = Math.max(-hd, r.z - r.d / 2), z1 = Math.min(hd, r.z + r.d / 2);
  return x1 - x0 > 0.05 && z1 - z0 > 0.05 ? { ...r, x: (x0 + x1) / 2, z: (z0 + z1) / 2, w: x1 - x0, d: z1 - z0 } : null;
}

function waterPrim(P, w) {
  if (w.shape === 'ellipse') P.push(ell({ x: w.x, z: w.z, rx: w.rx, rz: w.rz, role: 'water', tone: w.kind }));
  else if (w.shape === 'rect') P.push(rect({ x: w.x, z: w.z, w: w.w, d: w.d, role: 'water' }));
  else if (w.shape === 'hedge') P.push(rect({ x: w.x, z: w.z, w: w.w, d: w.d, role: 'hedge' }));
  else if (w.shape === 'gravel') P.push(rect({ x: w.x, z: w.z, w: w.w, d: w.d, role: 'gravel' }));
  else if (w.shape === 'fountain') P.push(ell({ x: w.x, z: w.z, rx: w.r, rz: w.r, role: 'fountain' }));
  else if (w.shape === 'rock') P.push(dot({ x: w.x, z: w.z, r: w.r, role: 'rock' }));
  if (w.bridge) { const b = w.bridge; P.push(rect({ x: b.x, z: (b.z0 + b.z1) / 2, w: b.w, d: Math.abs(b.z0 - b.z1), role: 'bridge' })); }
}

/** cổng: thanh vàng bịt khe rào + hai trụ + nhọn chỉ vào trong. `ryOut`: góc để trục +z cục bộ chỉ RA NGOÀI lô. */
function gatePrim(P, Lb, x, z, w, ryOut, main) {
  P.push({ k: 'gate', x, z, w, ry: ryOut, role: 'gate', main: !!main });
  Lb.push({ x, z, text: main ? K.mainGate : K.sideGate, size: 12, minS: main ? 1.3 : 2.4, prio: 2, col: 'gold', dy: 13 });
}

// ---------------------------------------------------------------- cấp 0 / 3 — tra vị trí
/**
 * Quyết định cấp bản đồ từ vị trí + cao độ thật của người chơi. `player`: {x, z, y3?, h?} (mét thế giới).
 * Không có `y3` (chưa biết cao độ) → trong nhà chỉ trả cấp 1 (khuôn viên), kèm floorKnown: false — không bao giờ đoán tầng.
 */
export function detectWhere(player) {
  stats.detectCalls++;
  if (!player || !Number.isFinite(player.x) || !Number.isFinite(player.z)) return { level: 0 };
  const x = player.x, z = player.z, y = Number.isFinite(player.y3) ? player.y3 : null;
  const room = roomAt(x, z);
  if (room) return { level: 3, room, fx: x - room.origin.x, fz: z - room.origin.z, floorKnown: true };
  const lot = mansionAt(x, z, 0);
  if (!lot) return { level: 0 };
  const l = toLocal(lot, x, z), c = Math.cos(lot.ry), s = Math.sin(lot.ry);
  const grounds = { level: 1, h: lot.h, lot, fx: c * l.x + s * l.z, fz: -s * l.x + c * l.z, floorKnown: y != null };
  if (lot.heaven) {
    const tw = lot.tp.tower, sp = tw.spec, lx = l.x - tw.x, lz = l.z - tw.z;
    const a0 = sp.floors[0].slabA + 0.5;
    if (y != null && Math.abs(lx) <= a0 && Math.abs(lz) <= a0 && y >= sp.podium.y - 0.6) {
      // CÙNG công thức với mansion3d.js › towerFloorAt (chép lại 8 dòng — file kia kéo three.js)
      const k = Math.max(0, Math.min(LEVELS, Math.floor((y - sp.podium.y + 0.6) / FH)));
      const f = k < LEVELS ? sp.floors[k] : { y: sp.deck.y, a: sp.deck.a };
      if (Math.abs(lx) <= f.a + 0.2 && Math.abs(lz) <= f.a + 0.2) return { level: 2, h: lot.h, lot, kind: 'tien-tower', id: 'tower', name: towerBaseName(tw.name), floorI: k, floorName: k < LEVELS ? FLOOR_THEMES[k].name : K.deck, floorY: f.y, fx: lx, fz: lz, floorKnown: true };
    }
    const hall = hallAtLocal(lot, l.x, l.z);
    if (hall && !(y != null && y > (hall.plinth || 0) + ROOF_CLEAR)) {
      const hc = Math.cos(hall.ry || 0), hs = Math.sin(hall.ry || 0), dx = l.x - hall.x, dz = l.z - hall.z;
      return { level: 2, h: lot.h, lot, kind: 'tien-hall', id: hall.id, name: hall.name, floorI: 0, floorName: hall.name, floorY: hall.plinth || 0, fx: hc * dx - hs * dz, fz: hs * dx + hc * dz, floorKnown: true };
    }
    return grounds;
  }
  if (!lot.layout.levels || y == null) return grounds;
  const hit = estateLevelAt(lot.layout, l.x, l.z, y);
  if (!hit) return grounds;
  const b = hit.building.b;
  return { level: 2, h: lot.h, lot, kind: 'building', id: hit.building.id, name: b.name, floorI: hit.floor.i, floorName: hit.floor.name, floorY: hit.floor.y, fx: hit.x, fz: hit.z, floorKnown: true };
}

/** true khi người chơi đang trong khuôn viên hoặc trong phòng lưới (bản đồ nhỏ / phím M phải chuyển sang module này) */
export function covers(player) {
  return !!player && Number.isFinite(player.x) && Number.isFinite(player.z) && !!(mansionAt(player.x, player.z, 0) || roomAt(player.x, player.z));
}

/** khoá nhận dạng một «nơi» — chỉ gồm các trường đổi hình ảnh (toạ độ / floorKnown không làm đổi cảnh) */
export function whereKey(w) {
  if (!w || w.level === 0) return '0';
  if (w.level === 1) return '1:' + w.h;
  if (w.level === 3) return '3:' + w.room.key;
  return '2:' + w.h + ':' + w.kind + ':' + w.id + ':' + w.floorI;
}

const isFloorChange = (a, b) => a.level === 2 && b.level === 2 && a.kind === b.kind && a.h === b.h && a.id === b.id && a.floorI !== b.floorI;
/** hai nơi «kề» nhau về mặt vật lý: cùng một lô, trong khoảng khuôn viên ↔ trong nhà — đứng sát mép vách có thể nhấp nháy */
const isAdjacent = (a, b) => a.level >= 1 && b.level >= 1 && a.level <= 2 && b.level <= 2 && a.h === b.h;

/**
 * Chống rung. Trả { where, changed, redraw, pending }.
 *  · cùng khoá            → không đổi cảnh, redraw: false (đứng yên không vẽ lại); `where` là MẪU MỚI NHẤT
 *                           (toạ độ, floorKnown cập nhật) để mũi tên đi tiếp trong cảnh đang mở.
 *  · ĐỔI TẦNG trong cùng công trình → nhận NGAY (đi thang / cổng dịch chuyển: lên lầu là bản đồ đổi ngay).
 *  · hai nơi không kề nhau (ra khỏi lô, sang lô khác, vào / ra phòng) → nhận NGAY (không thể là nhiễu mép).
 *  · hai nơi kề nhau (khuôn viên ↔ trong nhà cùng lô) → cần 2 lần lấy mẫu liên tiếp giống nhau.
 */
export function nextState(prev, raw) {
  const base = prev || { where: { level: 0 }, pending: null };
  const where = base.where || { level: 0 }, key = whereKey(raw);
  if (key === whereKey(where)) return { where: raw, changed: false, redraw: false, pending: null };
  if (isFloorChange(where, raw) || !isAdjacent(where, raw)) return { where: raw, changed: true, redraw: true, pending: null };
  if (base.pending && whereKey(base.pending) === key) return { where: raw, changed: true, redraw: true, pending: null };
  return { where, changed: false, redraw: false, pending: raw };
}

// ---------------------------------------------------------------- khoá vẽ bản đồ nhỏ (thuần, để test)
const BUCKET = Math.PI / 6;
/** ô vị trí 1 px của người chơi theo khung nhìn (ghi vào `out` để không cấp phát mỗi nhịp) */
export function posCell(view, fx, fz, out = { x: 0, y: 0 }) {
  out.x = Math.round(view.w / 2 + (fx - view.cx) * view.s);
  out.y = Math.round(view.h / 2 + (fz - view.cz) * view.s);
  return out;
}
/** hướng người chơi lượng tử 30° trong khung cảnh (0…11) */
export function headBucket(rot, h) {
  const a = (((Number.isFinite(h) ? h : 0) - rot) % TAU + TAU) % TAU;
  return Math.round(a / BUCKET) % 12;
}

// ---------------------------------------------------------------- dựng cảnh
const CACHE = new Map();

function boundsOf(prims) {
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
  const add = (ax, az, bx, bz) => { if (ax < x0) x0 = ax; if (bx > x1) x1 = bx; if (az < z0) z0 = az; if (bz > z1) z1 = bz; };
  for (const p of prims) {
    if (p.k === 'rect' || p.k === 'hatch') {
      const c = Math.abs(Math.cos(p.ry || 0)), s = Math.abs(Math.sin(p.ry || 0));
      add(p.x - (c * p.w + s * p.d) / 2, p.z - (s * p.w + c * p.d) / 2, p.x + (c * p.w + s * p.d) / 2, p.z + (s * p.w + c * p.d) / 2);
    } else if (p.k === 'poly') for (const q of p.pts) add(q.x, q.z, q.x, q.z);
    else if (p.k === 'ellipse') add(p.x - p.rx, p.z - p.rz, p.x + p.rx, p.z + p.rz);
    else if (p.k === 'line') add(Math.min(p.x0, p.x1), Math.min(p.z0, p.z1), Math.max(p.x0, p.x1), Math.max(p.z0, p.z1));
    else if (p.k === 'path') for (const q of p.pts) add(q[0], q[1], q[0], q[1]);
    else if (p.k === 'badge' || p.k === 'spot' || p.k === 'item') add(p.x - 0.5, p.z - 0.5, p.x + 0.5, p.z + 0.5);
    else if (p.k === 'dot' || p.k === 'ring') add(p.x - p.r, p.z - p.r, p.x + p.r, p.z + p.r);
    else if (p.k === 'icon') add(p.x - p.w / 2, p.z - p.d / 2, p.x + p.w / 2, p.z + p.d / 2);
    else if (p.k === 'gate' || p.k === 'door') add(p.x - p.w / 2, p.z - 1, p.x + p.w / 2, p.z + 1);
  }
  if (!(x1 > x0)) { x0 = -1; x1 = 1; }
  if (!(z1 > z0)) { z0 = -1; z1 = 1; }
  return { x0, z0, x1, z1 };
}

/** đổi cục bộ lô (gốc tâm lô, +z = cổng) sang khung thế giới của cấp 1: fx = c·lx + s·lz · fz = −s·lx + c·lz (nghịch đảo mansions.js › toLocal) */
function toFrame(m, P, Lb, H) {
  const ry = m.ry || 0, c = Math.cos(ry), s = Math.sin(ry);
  const F = (x, z) => ({ x: c * x + s * z, z: -s * x + c * z });
  for (const p of P) {
    if (p.k === 'poly') { p.pts = p.pts.map((q) => F(q.x, q.z)); continue; }
    if (p.k === 'line') { const a = F(p.x0, p.z0), b = F(p.x1, p.z1); p.x0 = a.x; p.z0 = a.z; p.x1 = b.x; p.z1 = b.z; continue; }
    if (p.k === 'path') { p.pts = p.pts.map((q) => F(q[0], q[1])); continue; }
    const q = F(p.x, p.z); p.x = q.x; p.z = q.z;
    if (p.ry != null) p.ry += ry;
    if (p.k === 'badge') { const bx = p.dx, bz = p.dz; p.dx = sgn(c * bx + s * bz); p.dz = sgn(-s * bx + c * bz); }
  }
  for (const l of Lb) { const q = F(l.x, l.z); l.x = q.x; l.z = q.z; }
  for (const h of H) { const q = F(h.x, h.z); h.x = q.x; h.z = q.z; h.ry = (h.ry || 0) + ry; }
  const hx = Math.abs(c) * m.W / 2 + Math.abs(s) * m.D / 2 + 1, hz = Math.abs(s) * m.W / 2 + Math.abs(c) * m.D / 2 + 1;
  return { x0: -hx, z0: -hz, x1: hx, z1: hz };
}

function buildingPrims(b, id, tower, nFloors, P, Lb, H, list) {
  const ry = b.ry || 0, c = Math.cos(ry), s = Math.sin(ry);
  P.push(rect({ x: b.x, z: b.z, w: b.w, d: b.d, ry, role: tower ? 'tower' : b.main ? 'main' : 'wing' }));
  const door = (u, v, out) => { P.push({ k: 'door', x: b.x + c * u + s * v, z: b.z - s * u + c * v, w: DOOR_W, ry, out, role: 'doorMark', lod: 1.2 }); };
  door(0, b.d / 2, 1);
  if (b.back) door(0, -b.d / 2, -1);
  Lb.push({ x: b.x, z: b.z, text: b.name, size: 12, maxW: (tower ? 3.6 : 1.15) * Math.max(b.w, b.d), minS: 1.4, prio: 1, col: 'name' });   // tháp nhỏ (≈ 10 m): nhãn được rộng hơn dấu chân
  if (nFloors > 1) Lb.push({ x: b.x, z: b.z, dy: 9, get: (lang) => floorsText(nFloors, lang), size: 12, minS: 3.2, prio: 4, col: 'dim' });
  H.push({ x: b.x, z: b.z, hw: b.w / 2, hd: b.d / 2, ry, kind: 'building', id, name: b.name });
  list.push({ kind: 'building', id, name: b.name, floors: nFloors, tower: !!tower, main: !!b.main });
}

/** cấp 1 — biệt phủ / biệt thự trong thành (16 + 240 khuôn viên) */
function cityLotScene(m) {
  const Ly = m.layout, hd = m.D / 2, P = [], Lb = [], H = [], list = [];
  P.push(rect({ x: 0, z: 0, w: m.W, d: m.D, role: 'lot' }));
  if (Ly.mound) P.push(rect({ x: Ly.mound.x, z: Ly.mound.z, w: Ly.mound.w, d: Ly.mound.d, role: 'mound', tone: Ly.mound.kind }));
  for (const z of Ly.zones || []) if (z.kind === 'yard') {
    P.push(rect({ x: z.x, z: z.z, w: z.w, d: z.d, role: 'yard' }));
    Lb.push({ x: z.x, z: z.z, text: z.name, size: 12, maxW: Math.min(z.w, 2.4 * z.d), minS: 1.1, prio: 3, col: 'dim' });
  }
  for (const p of Ly.paths || []) P.push(rect({ x: p.x, z: p.z, w: p.w, d: p.d, ry: p.ry || 0, role: 'path', tone: p.surface }));
  for (const w of waterParts(m)) waterPrim(P, w);
  for (const t of Ly.trees || []) P.push(dot({ x: t.x, z: t.z, r: 1.5 * (t.scale || 1), role: 'tree', tone: t.kind, lod: 0.35 }));
  const ac = Ly.accents;
  for (const u of ac?.urns || []) if (Number.isFinite(u?.x) && Number.isFinite(u?.z)) P.push(dot({ x: u.x, z: u.z, r: 0.42, role: 'urn', lod: 1.2 }));
  for (const u of ac?.lanterns || []) if (Number.isFinite(u?.x) && Number.isFinite(u?.z)) P.push(dot({ x: u.x, z: u.z, r: 0.3, role: 'lamp', lod: 1.2 }));
  for (const w of m.walls || []) P.push(rect({ x: w.x, z: w.z, w: w.len, d: w.t, ry: w.ry || 0, role: 'fence' }));
  gatePrim(P, Lb, Ly.gate?.x || 0, hd, Ly.gate?.w || 3.2, 0, true);           // cổng chính: giữa mặt tiền
  if (m.kind === 'phu') gatePrim(P, Lb, 0, -hd, 3.2, Math.PI, false);         // phủ có cửa hậu 3,2 m (mansions.js › fenceList)
  const levels = Ly.levels || [];
  for (const v of levels) buildingPrims(v.b, v.id, v.tower, v.floors.length, P, Lb, H, list);
  for (const b of Ly.buildings || []) if (!levels.some((v) => v.id === b.id)) buildingPrims(b, b.id, false, 1, P, Lb, H, list);
  for (const t of Ly.towers || []) if (!levels.some((v) => v.tower)) {
    P.push(rect({ x: t.x, z: t.z, w: t.w, d: t.d, role: 'tower' }));
    Lb.push({ x: t.x, z: t.z, text: t.name, size: 12, maxW: 1.6 * t.w, minS: 1.4, prio: 1, col: 'name' });
  }
  for (const pv of Ly.pavs || []) {
    P.push(pv.octa
      ? ngon(8, pv.w * 0.6, pv.x, pv.z, 'pav')
      : rect({ x: pv.x, z: pv.z, w: pv.w, d: pv.d, ry: pv.ry || 0, role: 'pav' }));
    Lb.push({ x: pv.x, z: pv.z, text: pv.name, size: 12, maxW: 3.6 * Math.max(pv.w, pv.d), minS: 1.6, prio: 2, col: 'name' });   // đình nhỏ: nhãn được rộng hơn dấu chân
    H.push({ x: pv.x, z: pv.z, hw: Math.max(pv.w, pv.d) / 2, hd: Math.max(pv.w, pv.d) / 2, kind: 'pav', name: pv.name });
  }
  return {
    level: 1, kind: m.heaven ? 'tien' : m.kind, rot: m.ry || 0, prims: P, labels: Lb, hit: H, list,
    bounds: toFrame(m, P, Lb, H), legend: ['main', 'wing', 'tower', 'pav', 'fence', 'gate', 'path', 'water', 'tree', 'mound'],
    title: m.name, h: m.h, lot: m, w: m.W, d: m.D,
  };
}

/** cấp 1 — tiên phủ Cửu Trọng Thiên (9 phủ 520 × 520 m; tiên phủ lớn nhất ≈ 1.150 hình khối → LOD theo tỉ lệ) */
function tienLotScene(m) {
  const Tp = m.tp, hw = Tp.W / 2, hd = Tp.D / 2, P = [], Lb = [], H = [], list = [];
  const inLot = (r) => clipToLot(r, hw, hd);
  const put = (r) => { const q = inLot(r); if (q) P.push(q); };
  P.push(rect({ x: 0, z: 0, w: Tp.W, d: Tp.D, role: 'lot' }));
  for (const y of Tp.site?.yards || []) {
    put(rect({ x: y.x, z: y.z, w: y.w, d: y.d, role: 'yard' }));
    Lb.push({ x: y.x, z: y.z, text: y.name, size: 12, maxW: Math.min(y.w, 2.4 * y.d), minS: 1.1, prio: 3, col: 'dim' });
  }
  if (Tp.forecourt) put(rect({ x: Tp.forecourt.x, z: Tp.forecourt.z, w: Tp.forecourt.w, d: Tp.forecourt.d, role: 'yard', tone: 'court' }));
  if (Tp.zen) put(rect({ x: Tp.zen.x, z: Tp.zen.z, w: Tp.zen.w, d: Tp.zen.d, role: 'gravel' }));
  if (Tp.moatIsle) put(rect({ x: Tp.moatIsle.x, z: Tp.moatIsle.z, w: Tp.moatIsle.hw * 2, d: Tp.moatIsle.hd * 2, role: 'island' }));
  for (const p of Tp.paths || []) put(rect({ x: p.x, z: p.z, w: p.w, d: p.d, ry: p.ry || 0, role: 'path', tone: 'stone' }));
  for (const w of Tp.water || []) P.push(w.shape === 'ellipse'
    ? ell({ x: w.x, z: w.z, rx: w.rx, rz: w.rz, role: 'water' })
    : rect({ x: w.x, z: w.z, w: w.hw * 2, d: w.hd * 2, role: 'water' }));
  for (const il of Tp.islands || []) P.push(ngon(16, il.r, il.x, il.z, 'island'));
  for (const b of Tp.bridges || []) put(rect({ x: b.x, z: b.z, w: b.w, d: b.len, ry: b.ry || 0, role: 'bridge' }));
  for (const b of Tp.beds || []) put(rect({ x: b.x, z: b.z, w: b.w, d: b.d, role: 'bed' }));
  if (Tp.fountain) P.push(ell({ x: Tp.fountain.x, z: Tp.fountain.z, rx: Tp.fountain.r, rz: Tp.fountain.r, role: 'fountain' }));
  const rk = Tp.rockery;
  if (rk) {
    put(rect({ x: rk.x, z: rk.z, w: rk.w, d: rk.d, role: 'mound', tone: rk.kind || 'rock' }));
    if (rk.name) Lb.push({ x: rk.x, z: rk.z, text: rk.name, size: 12, maxW: 1.3 * rk.w, minS: 1.8, prio: 2, col: 'dim' });
  }
  for (const w of Tp.walls || []) P.push(rect({ x: w.x, z: w.z, w: w.len, d: w.t, ry: w.ry || 0, role: (w.t || 0) >= 1.5 ? 'fence' : 'iwall' }));
  for (const g of Tp.gates || []) {
    const ox = Math.abs(g.x) > Math.abs(g.z) ? sgn(g.x) : 0, oz = ox ? 0 : sgn(g.z);   // hướng ra ngoài lô
    gatePrim(P, Lb, g.x, g.z, g.w || 7, Math.atan2(ox, oz), g.main);
  }
  for (const b of Tp.buildings || []) {
    const fc = footCenter(b), ry = b.ry || 0;
    P.push(rect({ x: fc.x, z: fc.z, w: b.w, d: b.d, ry, role: b.main ? 'main' : 'wing' }));
    P.push({ k: 'door', x: fc.x + Math.sin(ry) * b.d / 2, z: fc.z + Math.cos(ry) * b.d / 2, w: TP_DOOR, ry, out: 1, role: 'doorMark', lod: 1.2 });
    Lb.push({ x: fc.x, z: fc.z, text: b.name, size: 12, maxW: 1.2 * Math.max(b.w, b.d), minS: 1.2, prio: 1, col: 'name' });
    H.push({ x: fc.x, z: fc.z, hw: b.w / 2, hd: b.d / 2, ry, kind: 'tien-hall', id: b.id, name: b.name });
    list.push({ kind: 'tien-hall', id: b.id, name: b.name, floors: 1, main: !!b.main });
  }
  for (const pv of Tp.pavs || []) {
    const fc = footCenter(pv), w = pv.w || 9, d = pv.d || w;
    P.push(pv.octa
      ? ngon(8, w * 0.6, fc.x, fc.z, 'pav')
      : rect({ x: fc.x, z: fc.z, w, d, ry: pv.ry || 0, role: 'pav' }));
    Lb.push({ x: fc.x, z: fc.z, text: pv.name, size: 12, maxW: 3.2 * Math.max(w, d), minS: 1.6, prio: 2, col: 'name' });
    H.push({ x: fc.x, z: fc.z, hw: w / 2, hd: d / 2, ry: pv.ry || 0, kind: 'pav', name: pv.name });
  }
  const tw = Tp.tower, sp = tw.spec, f0 = sp.floors[0], tn = towerBaseName(tw.name);
  P.push(rect({ x: tw.x, z: tw.z, w: 2 * sp.podium.a, d: 2 * sp.podium.a, role: 'plinth' }));
  P.push(ngon(sp.n, f0.slabA, tw.x, tw.z, 'tower'));
  Lb.push({ x: tw.x, z: tw.z, text: tn, size: 12, maxW: 2.6 * f0.a, minS: 1.4, prio: 1, col: 'name' });
  Lb.push({ x: tw.x, z: tw.z, dy: 9, get: (lang) => `${floorsText(LEVELS, lang)} · ${T(K.deck, lang)}`, size: 12, minS: 3.2, prio: 4, col: 'dim' });
  H.push({ x: tw.x, z: tw.z, hw: f0.slabA, hd: f0.slabA, kind: 'tien-tower', id: 'tower', name: tn });
  list.push({ kind: 'tien-tower', id: 'tower', name: tn, floors: LEVELS + 1, tower: true, deck: true });
  for (const s of Tp.statues || []) P.push(dot({ x: s.x, z: s.z, r: 0.9 * (s.s || 1), role: 'statue', lod: 1.2 }));
  for (const s of Tp.stupas || []) P.push(ell({ x: s.x, z: s.z, rx: s.r, rz: s.r, role: 'stupa', lod: 1.2 }));
  for (const s of Tp.stones || []) P.push(dot({ x: s.x, z: s.z, r: s.r, role: 'stone', lod: 1.2 }));
  for (const b of Tp.flagPoles || []) P.push(dot({ x: b[0], z: b[1], r: 0.4, role: 'pole', lod: 1.2 }));
  for (const r of Tp.rocks || []) P.push(dot({ x: r.x, z: r.z, r: r.r, role: 'rock', lod: 1.2 }));
  for (const b of Tp.benches || []) P.push(dot({ x: b.x, z: b.z, r: 0.6, role: 'bench', lod: 1.2 }));
  for (const t of Tp.trees || []) P.push(dot({ x: t.x, z: t.z, r: t.R || 2.2 * (t.s || 1), role: 'tree', tone: t.kind, lod: 0.35 }));
  for (const l of Tp.lamps || []) P.push(dot({ x: l.x, z: l.z, r: 0.35, role: 'lamp', lod: 1.2 }));
  return {
    level: 1, kind: 'tien', rot: m.ry || 0, prims: P, labels: Lb, hit: H, list,
    bounds: toFrame(m, P, Lb, H), legend: ['main', 'wing', 'tower', 'pav', 'fence', 'gate', 'path', 'water', 'tree', 'rockery'],
    title: m.name, h: m.h, lot: m, w: Tp.W, d: Tp.D,
  };
}

// ---------------------------------------------------------------- cấp 2 — mặt bằng tầng
/** khe cửa ở mặt trước / sau: đọc từ khoảng hở giữa các đoạn vạch (chỉ tầng trệt có khe; lanh tô trên cửa bỏ qua) */
function edgeDoors(walls, floorY, halfD) {
  const out = [];
  for (const sz of [1, -1]) {
    const edge = sz * halfD, segs = [];
    for (const w of walls || []) {
      if (w.y > floorY + WALL_HEADER || Math.abs(w.z - edge) > 0.02 || !(w.w > w.d)) continue;
      segs.push([w.x - w.w / 2, w.x + w.w / 2]);
    }
    segs.sort((p, q) => p[0] - q[0]);
    for (let i = 1; i < segs.length; i++) {
      const gap = segs[i][0] - segs[i - 1][1];
      if (gap >= 1.4 && gap <= 3.2) out.push({ k: 'door', x: (segs[i][0] + segs[i - 1][1]) / 2, z: edge, w: gap, ry: 0, out: sz, role: 'door' });
    }
  }
  return out;
}

function stairPrims(s, f, P, Lb) {
  const route = s.route || [];
  const tag = (x, z, up, dx, dz) => {
    P.push({ k: 'badge', x, z, dx, dz, up, role: 'badge' });
    Lb.push({ x, z, text: up ? K.up : K.down, size: 12, minS: 6, prio: 1, col: up ? 'up' : 'down', dx: 13 });
  };
  if (s.from === f.i) {
    // thang ĐI LÊN từ tầng này: vẽ đủ bậc + lối + nhãn LÊN ở chân thang
    for (const st of s.steps || []) P.push(stepLine(st));
    for (const ld of s.landings || []) P.push(rect({ x: ld.x, z: ld.z, w: ld.w, d: ld.d, role: 'landing' }));
    if (s.landings && s.steps?.length) {                       // chữ chi (estate-tower-levels.js › switchback)
      const a = s.steps[0], z = s.steps[s.steps.length - 1], front = a.z + 0.5 * s.tread + 0.6, ld = s.landings[0];
      P.push({ k: 'path', pts: [[a.x, front], [a.x, ld.z], [z.x, ld.z], [z.x, front]], role: 'stair', up: true });
      tag(a.x, front, true, 0, -1);
    } else if (route.length > 1) {                             // thang thẳng (estate-levels.js › flight)
      const a = route[0], z = route[route.length - 1];
      P.push({ k: 'path', pts: [[a.x, a.z], [z.x, z.z]], role: 'stair', up: true });
      tag(a.x, a.z, true, sgn(z.x - a.x), sgn(z.z - a.z));
    }
  } else if (s.to === f.i) {
    // thang ĐẾN TỪ DƯỚI: lỗ thang nét đứt (đã vẽ ở f.hole) + mũi tên chiều đi xuống + nhãn XUỐNG ở điểm bước xuống
    if (s.landings && s.steps?.length) {
      const a = s.steps[0], z = s.steps[s.steps.length - 1], front = z.z + 0.5 * s.tread + 0.6, ld = s.landings[0];
      P.push({ k: 'path', pts: [[z.x, front], [z.x, ld.z], [a.x, ld.z], [a.x, front - 0.5]], role: 'stair', up: false });
      tag(z.x, front, false, 0, -1);
    } else if (route.length > 1) {
      const a = route[0], z = route[route.length - 1];
      P.push({ k: 'path', pts: [[z.x, z.z], [a.x, a.z]], role: 'stair', up: false });
      tag(z.x, z.z, false, sgn(a.x - z.x), sgn(a.z - z.z));
    }
  }
}

function decorOf(h) {
  const info = homeInfoOf(`est:${h}`) || {};
  return { opts: info.opts || '', slotKinds: info.slotKinds || null, items: Array.isArray(info.items) ? info.items : [] };
}
function decorSig(d) {
  let s = d.opts;
  if (d.slotKinds) for (const k of Object.keys(d.slotKinds)) s += `|${k}=${d.slotKinds[k]}`;
  for (const it of d.items) s += `|${it.k || 0}:${it.x},${it.z},${it.i}`;
  return s;
}

/** cấp 2 — nhà / tháp trong thành: vách, cửa, thang (LÊN / XUỐNG), cổng dịch chuyển, vùng giữ, đồ (theo trạng thái thật của chủ nhà) */
function cityFloorScene(m, v, f, decor) {
  const b = v.b, P = [], Lb = [], H = [];
  if (f.i === 0) {
    const pad = m.kind === 'phu' ? 2.4 : 1.2;                   // nền nhà (mansions.js:607)
    P.push(rect({ x: 0, z: 0, w: b.w + pad, d: b.d + pad, role: 'plinth' }));
    for (const ex of v.exterior || []) for (const st of ex.steps || []) if (st.w > 0 && st.d > 0) P.push(stepLine(st));
  }
  for (const s of f.slabs || []) P.push(rect({ x: s.x, z: s.z, w: s.w, d: s.d, role: 'floor' }));
  for (const k of f.keep || []) P.push({ k: 'hatch', x: k.x, z: k.z, w: k.w, d: k.d, ry: 0, role: 'keep' });
  if (f.hole) P.push(rect({ x: f.hole.x, z: f.hole.z, w: f.hole.w, d: f.hole.d, role: 'hole' }));
  for (const g of f.guards || []) P.push(thinLine(g, 'guard'));
  for (const s of v.stairs || []) stairPrims(s, f, P, Lb);
  if (v.floors.length > 1 && f.portal) {
    P.push({ k: 'ring', x: f.portal.x, z: f.portal.z, r: 1.3, role: 'portal' });
    P.push(dot({ x: f.portal.spawnX, z: f.portal.spawnZ, r: 0.3, role: 'spawn' }));
    Lb.push({ x: f.portal.x, z: f.portal.z, text: K.portal, size: 12, minS: 3, prio: 1, col: 'portal', dy: 16 });
  }
  const placed = decor.items.filter((it) => (it.k || 0) === f.k);
  for (const it of placed) {
    const name = ITEM[it.i]?.name || K.placed;
    P.push({ k: 'item', x: it.x, z: it.z, role: 'item' });
    Lb.push({ x: it.x, z: it.z, text: name, size: 12, minS: 4.5, prio: 3, col: 'ink', dy: 9 });
    H.push({ x: it.x, z: it.z, hw: 0.6, hd: 0.6, kind: 'item', name, group: K.placed });
  }
  for (const sl of f.slots || []) {
    if (placed.some((it) => Math.hypot(it.x - sl.x, it.z - sl.z) < 0.95)) continue;   // mansion3d.js › computeSuppressedSlots
    if (estateSlotChoice(decor.opts, sl.index) === ESTATE_REMOVED) continue;            // chủ nhà đã cất món này
    const kind = resolveSlotKind(sl, decor.slotKinds), meta = SLOT_TYPES[kind] || sl, bb = sl.bounds || sl, name = meta.name || sl.name;
    P.push({ k: 'icon', x: sl.x, z: sl.z, w: bb.w, d: bb.d, ry: sl.ry || 0, kind, role: 'slot' });
    H.push({ x: bb.x, z: bb.z, hw: Math.max(0.55, bb.w / 2), hd: Math.max(0.55, bb.d / 2), kind: 'slot', name, group: K.furniture });
  }
  for (const w of f.walls || []) { if (w.y > f.y + WALL_HEADER) continue; P.push(thinLine(w, 'wall', 0.2)); }
  for (const d of edgeDoors(f.walls, f.y, b.d / 2)) {
    P.push(d);
    Lb.push({ x: d.x, z: d.z, text: d.out > 0 ? K.door : K.backDoor, size: 12, minS: 4.5, prio: 1, col: 'gold', dy: d.out > 0 ? 15 : -15 });
  }
  return {
    level: 2, kind: 'building', rot: (m.ry || 0) + (b.ry || 0), prims: P, labels: Lb, hit: H,
    bounds: boundsOf(P), legend: ['wallPlan', 'door', 'stairUp', 'stairDown', 'portal', 'keep', 'slot'],
    title: b.name, h: m.h, lot: m, id: v.id, floorI: f.i, floorName: f.name, floorY: f.y, tower: !!v.tower,
    w: b.w, d: b.d, multi: v.floors.length > 1, isMain: !!b.main,
    floors: v.floors.map((q) => ({ i: q.i, name: q.name, y: q.y })),
    list: (m.layout.levels || []).map((u) => ({ kind: 'building', id: u.id, name: u.b.name, floors: u.floors.length, tower: !!u.tower })),
  };
}

/** cấp 2 — lầu chính tiên phủ: 10 tầng đa giác + Vọng Đài (tienphu/tower.js: cùng một đặc tả với hình và va chạm) */
function tienTowerScene(m, k) {
  const sp = m.tp.tower.spec, n = sp.n, P = [], Lb = [], H = [];
  const deck = k >= LEVELS, f = deck ? null : sp.floors[k];
  const a = deck ? sp.deck.a : f.a, slabA = deck ? sp.deck.a + 0.25 : f.slabA, y = deck ? sp.deck.y : f.y;
  const sideLine = (sd, u0, u1, role, lw) => {
    if (u1 - u0 < 0.05) return;
    const ux = (sd.x1 - sd.x0) / sd.len, uz = (sd.z1 - sd.z0) / sd.len, um = (u0 + u1) / 2;
    P.push(line({ x0: sd.mx + ux * u0, z0: sd.mz + uz * u0, x1: sd.mx + ux * u1, z1: sd.mz + uz * u1, lw, role }));
  };
  if (k === 0) {
    // thềm lầu (podium) + bậc mặt trước + mép thềm (chừa miệng bậc) — towerCollision
    const po = sp.podium;
    P.push(rect({ x: 0, z: 0, w: 2 * po.a, d: 2 * po.a, role: 'plinth' }));
    for (let i = 1; i <= po.steps; i++) P.push(line({ x0: -po.stairW / 2, z0: po.a + po.run - (i - 0.5) * po.tread, x1: po.stairW / 2, z1: po.a + po.run - (i - 0.5) * po.tread, lw: 0.06, lwPx: 1, role: 'step' }));
    const pe = po.a, sw = po.stairW / 2;
    P.push(line({ x0: -pe, z0: -pe, x1: pe, z1: -pe, lw: 0.12, role: 'guard' }));
    P.push(line({ x0: -pe, z0: -pe, x1: -pe, z1: pe, lw: 0.12, role: 'guard' }), line({ x0: pe, z0: -pe, x1: pe, z1: pe, lw: 0.12, role: 'guard' }));
    P.push(line({ x0: -pe, z0: pe, x1: -sw, z1: pe, lw: 0.12, role: 'guard' }), line({ x0: sw, z0: pe, x1: pe, z1: pe, lw: 0.12, role: 'guard' }));
  }
  if (f && f.gal) {
    // tầng có hành lang ngoài: vành sàn + lan can mép sàn (tầng 1 chừa lối giữa trước / sau)
    P.push(ngon(n, slabA - 0.15, 0, 0, 'gallery'));
    P.push(ngon(n, a, 0, 0, 'floor'));
    for (const sd of polySides(n, slabA - 0.15)) {
      if (k === 0 && (sd.front || sd.back)) { sideLine(sd, -sd.len / 2, -2.2, 'guard', 0.12); sideLine(sd, 2.2, sd.len / 2, 'guard', 0.12); }
      else sideLine(sd, -sd.len / 2, sd.len / 2, 'guard', 0.12);
    }
    if (sp.columns) for (const c of columnRing(n, slabA - 0.7, sp.colStep)) P.push(dot({ x: c[0], z: c[1], r: 0.46, role: 'column' }));
  } else {
    P.push(ngon(n, slabA, 0, 0, deck ? 'deck' : 'floor'));
  }
  if (deck) for (const sd of polySides(n, sp.deck.a + 0.05)) sideLine(sd, -sd.len / 2, sd.len / 2, 'guard', 0.12);   // Vọng Đài: lan can vòng
  for (const kp of floorZone(sp, k).keep) P.push({ k: 'hatch', x: kp.x, z: kp.z, w: kp.w, d: kp.d, ry: 0, role: 'keep' });
  if (k > 0) {
    // lỗ thang của tầng dưới + lan can quanh lỗ + XUỐNG ở đầu trên của thang dưới (góc sau)
    const sb = sp.stairs[k - 1], r = stairRect(sb);
    P.push(rect({ x: r.x, z: r.z, w: 2 * r.hw, d: 2 * r.hd, role: 'hole' }));
    P.push(line({ x0: sb.xi - sb.side * 0.12, z0: -TP_RUN / 2, x1: sb.xi - sb.side * 0.12, z1: TP_RUN / 2, lw: 0.12, role: 'guard' }));
    P.push(line({ x0: sb.x - sb.w / 2 - 0.1, z0: TP_RUN / 2 + 0.08, x1: sb.x + sb.w / 2 + 0.1, z1: TP_RUN / 2 + 0.08, lw: 0.12, role: 'guard' }));
    P.push({ k: 'path', pts: [[sb.x, sb.z1], [sb.x, sb.z0]], role: 'stair', up: false });
    P.push({ k: 'badge', x: sb.x, z: sb.z1, dx: 0, dz: 1, up: false, role: 'badge' });
    Lb.push({ x: sb.x, z: sb.z1, text: K.down, size: 12, minS: 6, prio: 1, col: 'down', dy: 16 });
  }
  if (k < LEVELS) {
    // thang đi lên: bậc dọc vách bên, chân ở phía trước (+RUN/2), đỉnh ở phía sau (−RUN/2)
    const su = sp.stairs[k];
    for (let i = 1; i < RISERS; i += 2) { const z = su.z0 - (i - 0.5) * TREAD; P.push(line({ x0: su.x - su.w / 2, z0: z, x1: su.x + su.w / 2, z1: z, lw: 0.06, lwPx: 1, role: 'step' })); }
    P.push(line({ x0: su.xi - su.side * 0.12, z0: su.z1, x1: su.xi - su.side * 0.12, z1: su.z0, lw: 0.12, role: 'guard' }));
    P.push({ k: 'path', pts: [[su.x, su.z0], [su.x, su.z1]], role: 'stair', up: true });
    P.push({ k: 'badge', x: su.x, z: su.z1, dx: 0, dz: -1, up: true, role: 'badge' });
    Lb.push({ x: su.x, z: su.z1, text: K.up, size: 12, minS: 6, prio: 1, col: 'up', dy: -16 });
  }
  P.push({ k: 'ring', x: sp.pad.x, z: sp.pad.z, r: sp.pad.r, role: 'portal', tone: 'magic' });
  Lb.push({ x: sp.pad.x, z: sp.pad.z, text: K.stairMagic, size: 12, minS: 3, prio: 1, col: 'portal', dy: 16 });
  if (!deck) for (const sd of polySides(n, a)) {
    // vách đa giác: khe cửa giữa mặt trước (tầng 1) / cả trước lẫn sau (tầng có hành lang)
    const door = (sd.front && (k === 0 || f.gal)) || (sd.back && f.gal);
    if (door) { sideLine(sd, -sd.len / 2, -TP_DOOR / 2, 'wall', TP_WALL); sideLine(sd, TP_DOOR / 2, sd.len / 2, 'wall', TP_WALL); }
    else sideLine(sd, -sd.len / 2, sd.len / 2, 'wall', TP_WALL);
    if (door) {
      P.push({ k: 'door', x: sd.mx, z: sd.mz, w: TP_DOOR, ry: 0, out: sd.front ? 1 : -1, role: 'door' });
      Lb.push({ x: sd.mx, z: sd.mz, text: sd.front ? K.door : K.backDoor, size: 12, minS: 4.5, prio: 1, col: 'gold', dy: sd.front ? 15 : -15 });
    }
  }
  for (const q of polyVerts(n, a)) P.push(dot({ x: q[0], z: q[1], r: TP_WALL / 2, role: 'wall' }));
  const floors = sp.floors.map((q) => ({ i: q.k, name: FLOOR_THEMES[q.k].name, y: q.y }));
  floors.push({ i: LEVELS, name: K.deck, y: sp.deck.y });
  return {
    level: 2, kind: 'tien-tower', rot: m.ry || 0, prims: P, labels: Lb, hit: H, bounds: boundsOf(P),
    legend: deck ? ['wallPlan', 'stairDown', 'stairMagic', 'keep'] : ['wallPlan', 'door', 'stairUp', 'stairDown', 'stairMagic', 'keep', 'gallery'],
    title: towerBaseName(m.tp.tower.name), h: m.h, lot: m, id: 'tower', floorI: k, floorName: k < LEVELS ? FLOOR_THEMES[k].name : K.deck, floorY: y,
    tower: true, deck, w: 2 * slabA, d: 2 * slabA, multi: true, isMain: true, floors,
    list: [{ kind: 'tien-tower', id: 'tower', name: towerBaseName(m.tp.tower.name), floors: LEVELS + 1, tower: true, deck: true }],
  };
}

/** cấp 2 — sảnh tiên phủ: chỉ có dấu chân + nền / bậc (ARCH_FOOT) → vẽ SƠ ĐỒ, không có vách / đồ theo tầng */
function tienHallScene(m, zone) {
  const P = [], Lb = [];
  const b = (m.tp.buildings || []).find((q) => q.id === zone.id) || null, ft = b?.foot || null;
  if (ft && Array.isArray(ft.plats)) for (const q of ft.plats) {
    const top = Number(q.top) || 0, thin = Math.min(q.w, q.d) < 0.6;
    if (thin) P.push(stepLine(q));
    else P.push(rect({ x: q.x, z: q.z, w: q.w, d: q.d, ry: q.ry || 0, role: top >= ft.ph - 0.01 ? (top <= ft.ph + 0.3 ? 'plinth' : 'upper') : 'step' }));
  }
  P.push(rect({ x: 0, z: 0, w: zone.w, d: zone.d, role: 'floor' }));
  if (ft?.bb) {
    const [x0, z0, x1, z1] = ft.bb;
    P.push(rect({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, w: x1 - x0, d: z1 - z0, role: 'foot' }));
    P.push({ k: 'door', x: 0, z: z1, w: TP_DOOR, ry: 0, out: 1, role: 'door' });
    Lb.push({ x: 0, z: z1, text: K.door, size: 12, minS: 3.5, prio: 1, col: 'gold', dy: 15 });
    if (b.back) { P.push({ k: 'door', x: 0, z: z0, w: TP_DOOR, ry: 0, out: -1, role: 'door' }); Lb.push({ x: 0, z: z0, text: K.backDoor, size: 12, minS: 3.5, prio: 1, col: 'gold', dy: -15 }); }
  }
  Lb.push({ x: 0, z: 0, text: zone.name, size: 13, maxW: zone.w, prio: 1, col: 'ink' });
  Lb.push({ x: 0, z: -zone.d / 2, dy: -11, text: K.schematic, size: 12, prio: 2, col: 'gold' });
  return {
    level: 2, kind: 'tien-hall', rot: (m.ry || 0) + (zone.ry || 0), prims: P, labels: Lb, hit: [], bounds: boundsOf(P),
    legend: ['foot', 'door', 'plinth'], title: zone.name, h: m.h, lot: m, id: zone.id, floorI: 0, floorName: zone.name, floorY: zone.plinth || 0,
    w: zone.w, d: zone.d, multi: false, isMain: !!zone.main, floors: [{ i: 0, name: zone.name, y: zone.plinth || 0 }],
    list: m.halls.map((h) => ({ kind: 'tien-hall', id: h.id, name: h.name, floors: 1 })),
  };
}

// ---------------------------------------------------------------- cấp 3 — phòng lưới
function spotsSig(list) {
  let h = list.length * 31;
  for (const s of list) { h = (h * 31 + (s.x * 10 + s.z * 7 + String(s.id || '').length * 13)) | 0; }
  return h;
}

/** cấp 3 — tiệm / nhà / miếu: viền phòng + lối ra + icon điểm tương tác (rooms.js › roomSpots; không có dữ liệu tường) */
function roomScene(room, spots) {
  const P = [], Lb = [], H = [], hw = room.w / 2, hd = room.d / 2, gap = 1.2;
  P.push(rect({ x: 0, z: 0, w: room.w, d: room.d, role: 'room' }));
  P.push(line({ x0: -hw, z0: -hd, x1: hw, z1: -hd, lw: 0.3, role: 'wallPlan' }));
  P.push(line({ x0: -hw, z0: -hd, x1: -hw, z1: hd, lw: 0.3, role: 'wallPlan' }), line({ x0: hw, z0: -hd, x1: hw, z1: hd, lw: 0.3, role: 'wallPlan' }));
  P.push(line({ x0: -hw, z0: hd, x1: -gap, z1: hd, lw: 0.3, role: 'wallPlan' }), line({ x0: gap, z0: hd, x1: hw, z1: hd, lw: 0.3, role: 'wallPlan' }));
  const ex = exitOf(room), ins = insideOf(room);
  P.push({ k: 'door', x: ex.x - room.origin.x, z: hd, w: gap * 2, ry: 0, out: 1, role: 'door' });
  P.push(dot({ x: ins.x - room.origin.x, z: ins.z - room.origin.z, r: 0.3, role: 'spawn' }));
  Lb.push({ x: 0, z: hd, text: K.exit, size: 12, prio: 1, col: 'gold', dy: 15 });
  for (const s of spots) {
    const x = s.x - room.origin.x, z = s.z - room.origin.z;
    if (!Number.isFinite(x) || !Number.isFinite(z) || Math.abs(x) > hw + 2 || Math.abs(z) > hd + 2) continue;
    const kind = SPOT_LABEL[s.kind] ? s.kind : 'svc';
    P.push({ k: 'spot', x, z, kind, role: 'spot' });
    Lb.push({ x, z: z + 0.9, text: s.name || SPOT_LABEL[kind], size: 12, minS: 5, prio: 2, col: 'paper' });
    H.push({ x, z, hw: 0.9, hd: 0.9, kind: 'spot', spot: kind, name: s.name || '', verb: s.verb || '', group: SPOT_LABEL[kind] });
  }
  return {
    level: 3, kind: room.kind, rot: 0, prims: P, labels: Lb, hit: H, bounds: boundsOf(P),
    legend: ['room', 'exit', 'spot'], title: room.title, room, w: room.w, d: room.d, floors: [], list: [],
  };
}

// ---------------------------------------------------------------- lấy cảnh (cache)
function build(where) {
  if (where.level === 1) return where.lot.heaven ? tienLotScene(where.lot) : cityLotScene(where.lot);
  if (where.level === 3) return roomScene(where.room, roomSpots(where.room.key));
  const lot = where.lot;
  if (where.kind === 'tien-tower') return tienTowerScene(lot, where.floorI);
  if (where.kind === 'tien-hall') {
    const zone = (lot.halls || []).find((h) => h.id === where.id) || null;
    return zone ? tienHallScene(lot, zone) : tienLotScene(lot);
  }
  const v = (lot.layout?.levels || []).find((u) => u.id === where.id), f = v?.floors?.find((q) => q.i === where.floorI) || v?.floors?.[0];
  return v && f ? cityFloorScene(lot, v, f, decorOf(where.h)) : cityLotScene(lot);
}

/** Scene cho một «nơi» — cache theo khoá (cấp 2 nhà trong thành: + trạng thái đồ của chủ nhà; cấp 3: + điểm tương tác). */
export function sceneFor(where) {
  if (!where || where.level === 0) return null;
  let key = whereKey(where);
  if (where.level === 2 && where.kind === 'building') key += '|' + decorSig(decorOf(where.h));
  if (where.level === 3) key += '|' + spotsSig(roomSpots(where.room.key));
  let sc = CACHE.get(key);
  if (!sc) {
    if (CACHE.size >= MAX_SCENES) CACHE.delete(CACHE.keys().next().value);
    sc = build(where); sc.key = key; sc.labels.sort((a, b) => (a.prio || 0) - (b.prio || 0)); stats.sceneBuilds++;
    CACHE.set(key, sc);
  }
  return sc;
}

/** Where «giả» để XEM TRƯỚC công trình / tầng khác (không dịch chuyển người chơi) */
export function previewWhere(lot, kind, id, floorI = 0) {
  if (kind === 'tien-hall') {
    const zone = (lot.halls || []).find((h) => h.id === id) || lot.halls[0];
    return zone ? { level: 2, h: lot.h, lot, kind, id: zone.id, name: zone.name, floorI: 0, floorName: zone.name } : null;
  }
  if (kind === 'tien-tower') return { level: 2, h: lot.h, lot, kind, id: 'tower', name: towerBaseName(lot.tp.tower.name), floorI: Math.max(0, Math.min(LEVELS, floorI | 0)) };
  const v = (lot.layout?.levels || []).find((u) => u.id === id);
  if (!v) return null;
  const f = v.floors.find((q) => q.i === floorI) || v.floors[0];
  return { level: 2, h: lot.h, lot, kind: 'building', id: v.id, name: v.b.name, floorI: f.i, floorName: f.name };
}

/** { cx, cz, s (px/m) } vừa cả cảnh vào khung w × h (px), chừa lề pad */
export function fitView(scene, w, h, pad = 12) {
  const b = scene.bounds, bw = Math.max(0.5, b.x1 - b.x0), bd = Math.max(0.5, b.z1 - b.z0);
  const s = Math.max(1e-3, Math.min((w - 2 * pad) / bw, (h - 2 * pad) / bd));
  return { cx: (b.x0 + b.x1) / 2, cz: (b.z0 + b.z1) / 2, s, w, h };
}

// ---------------------------------------------------------------- nhãn nơi đang đứng
function nameOf(s, lang) { return T(s, lang); }
/** nhãn ngắn dưới bản đồ nhỏ: «Chu Tước Phủ» · «Chính Đường · Tầng 2» · tên phòng */
export function whereLabel(where, lang = getLang()) {
  if (!where || where.level === 0) return '';
  if (where.level === 1) return nameOf(where.lot.name, lang);
  if (where.level === 3) return nameOf(where.room.title, lang);
  if (where.kind === 'tien-tower') return `${nameOf(where.name, lang)} · ${towerFloorLabel(where.floorI, lang)}`;
  if (where.kind === 'tien-hall') return nameOf(where.name, lang);
  return `${nameOf(where.name, lang)} · ${floorLabel(where.floorI, lang)}`;
}
/** tiêu đề một cảnh (tiếng theo lang) */
export function sceneTitle(sc, lang = getLang()) {
  if (!sc) return '';
  if (sc.level === 1 || sc.level === 3) return nameOf(sc.title, lang);
  const fl = sc.kind === 'tien-tower' ? towerFloorLabel(sc.floorI, lang) : sc.kind === 'tien-hall' ? T(K.schematic, lang) : floorLabel(sc.floorI, lang);
  return `${nameOf(sc.title, lang)} · ${fl}`;
}
/** dòng phụ dưới tiêu đề: dạng · kích thước · cốt sàn */
export function sceneSub(sc, lang = getLang()) {
  if (!sc) return '';
  if (sc.level === 1) return `${T(sc.kind === 'tien' ? K.tien : sc.kind === 'villa' ? K.villa : K.mansion, lang)} · ${sizeText(sc.w, sc.d, lang)}`;
  if (sc.level === 3) return `${T(ROOM_LABEL[sc.kind] || K.mapRoom, lang)} · ${sizeText(sc.w, sc.d, lang)}`;
  return `${sizeText(sc.w, sc.d, lang)} · ${fill(TPL.upMeters, { y: Math.round(sc.floorY * 10) / 10 }, lang)}`;
}
