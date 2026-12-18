// ============================================================================
//  BẢN ĐỒ THEO VỊ TRÍ — vẽ Canvas 2D. Không đụng DOM ngoài ngữ cảnh canvas (chạy được với ngữ cảnh
//  giả trong node). Lớp TĨNH = drawScene (vẽ một lần vào canvas ngoài màn hình, vẽ lại khi khoá đổi);
//  lớp ĐỘNG = drawYou / drawHighlight (mũi tên người chơi, viền món đang chọn).
//    drawScene(g, scene, view, opt)   opt: { mini, lang }        view: { cx, cz (tâm, mét), s (px/m), w, h (px) }
//    drawDecor(g, scene, view, opt)   la bàn + thước tỉ lệ (chỉ bản đồ lớn)
//    drawYou(g, px, py, heading, k)   heading = góc trong khung cảnh (h − scene.rot)
//    drawHighlight(g, view, hit)      hit: { x, z, hw, hd, ry }
//  X = w/2 + (x − cx)·s · Y = h/2 + (z − cz)·s (z hướng XUỐNG màn hình).
//  Thiết kế: output/flora-char-2026-11-25/design/maps-design.md §3.3–§3.4.
// ============================================================================
import { K, T, fill, TPL, northText } from './strings.js';

const TAU = Math.PI * 2;

// --- bảng màu: nền tối · vàng kim (cùng họ map-ui.js / game.css) ----------------------------------------------
export const C = Object.freeze({
  bg: '#15110d', outline: '#1a1310', gold: '#ffd36a', paper: '#fff3cf', dim: '#c9b48e', ink: '#2b2118',
  // cấp 1 — khuôn viên
  lot: '#2e3a28', yard: '#3d4634', court: '#4b4738', water: '#3f74a8', waterEdge: '#6fa6d6', hedge: '#4b7a45', gravel: '#8d8468',
  fountain: '#6fa6d6', rock: '#7a746a', bridge: '#b39a6c', tree: '#5c8f4f', urn: '#c9b48e', lamp: '#e8c56a', fence: '#c9b48e', iwall: '#8a7c62',
  gate: '#ffd36a', main: '#d6a84a', wing: '#b98f52', tower: '#ecd08a', towerIn: '#8a6a2a', plinth: '#8a7a5c', pav: '#a9b98a',
  island: '#46603f', bed: '#7a9a5a', statue: '#d9cfae', stupa: '#cbb98a', stone: '#9a9488', pole: '#e0c070', bench: '#a08a68',
  pathStone: '#a39477', pathBrick: '#a06c55', pathGravel: '#8f8770', pathWood: '#8a6a44', moundRock: '#6f6a62', moundHedge: '#4f6a45', moundTrees: '#4a6e43',
  // cấp 2 — mặt bằng: sàn giấy dó sáng, vạch mực đậm (tương phản cao, đọc được ở bản đồ nhỏ 112 px)
  slab: '#d9c9a6', slabEdge: '#8a7452', deck: '#cdbc98', gallery: '#bfae8c', landing: '#cdbb94', upper: '#c4b48e', hole: '#b9a780',
  guard: '#5a4a34', stair: '#6b4a2e', furn: '#7a5636', furnLine: '#e9dcc0', spawn: '#312a20',
  up: '#2f9e62', down: '#e09a3c', portal: '#5fc0ff', magic: '#c89bff',
  // cấp 3 — phòng
  room: '#4a3a2c',
  spot: { owner: '#ffd36a', ware: '#e09a3c', svc: '#7ad0ff', job: '#c89bff', use: '#d9c9a6', pray: '#ff6a5a', home: '#7fd08a' },
});
/** màu chữ nhãn theo `label.col` — trên nền tối / trên sàn sáng */
const TEXT = { paper: C.paper, gold: C.gold, dim: C.dim, name: C.paper, ink: C.ink, up: '#9be8bd', down: '#ffd59a', portal: '#bfe6ff' };
const TEXT_LIGHT = { paper: '#3a2c1c', gold: '#8a5a14', dim: '#5a4a34', name: C.ink, ink: C.ink, up: '#1f7a48', down: '#a8601a', portal: '#1f6f9e' };
const HALO = 'rgba(20,14,8,0.85)', HALO_LIGHT = 'rgba(233,220,192,0.92)';
const PATH_TONE = { stone: C.pathStone, brick: C.pathBrick, gravel: C.pathGravel, wood: C.pathWood };
const MOUND_TONE = { rock: C.moundRock, hedge: C.moundHedge, trees: C.moundTrees };
const FILL = {
  lot: C.lot, yard: C.yard, court: C.court, water: C.water, hedge: C.hedge, gravel: C.gravel, fountain: C.fountain, rock: C.rock, bridge: C.bridge,
  urn: C.urn, lamp: C.lamp, fence: C.fence, iwall: C.iwall, main: C.main, wing: C.wing, plinth: C.plinth, pav: C.pav, island: C.island, bed: C.bed,
  statue: C.statue, stupa: C.stupa, stone: C.stone, pole: C.pole, bench: C.bench, tree: C.tree, wall: C.ink, column: C.guard,
  floor: C.slab, deck: C.deck, gallery: C.gallery, landing: C.landing, upper: C.upper, hole: C.hole, step: C.slabEdge, room: C.room, spawn: C.spawn,
};
const DASH_HOLE = [5, 4], DASH_FOOT = [6, 4];
const FONT = (size, weight = 'bold') => `${weight} ${size}px serif`;

/** chú giải: vai trò → { label, css } (bảng màu đúng như trên canvas) */
export function legendEntry(role, lang) {
  const sw = (css) => ({ css });
  const box = (bg, extra = '') => sw(`background:${bg};${extra}`);
  const dot = (bg) => sw(`background:${bg};border-radius:50%`);
  const map = {
    main: { ...box(C.main), label: K.house }, wing: { ...box(C.wing), label: K.house },
    tower: { ...box(C.tower, `border:2px solid ${C.towerIn}`), label: K.lou },
    pav: { ...dot(C.pav), label: K.pavilion },
    fence: { ...box(C.fence, 'width:18px;height:4px'), label: K.fence },
    gate: { ...box(C.gate, 'width:5px;height:14px'), label: K.gate },
    path: { ...box(C.pathStone, 'width:18px;height:5px'), label: K.path },
    water: { ...box(C.water), label: K.water },
    tree: { ...dot(C.tree), label: K.tree },
    mound: { ...box(C.moundRock), label: K.mound },
    rockery: { ...box(C.moundRock), label: K.rockery },
    wallPlan: { ...box(C.ink, 'width:18px;height:4px'), label: K.wall },
    door: { ...box(C.gold, 'width:5px;height:14px'), label: K.door },
    stairUp: { ...dot(C.up), label: K.stairUp },
    stairDown: { ...dot(C.down), label: K.stairDown },
    stairMagic: { ...dot(C.magic), label: K.stairMagic },
    portal: { ...dot(C.portal), label: K.portal },
    keep: { ...sw('background:repeating-linear-gradient(135deg,#8a7452 0 2px,#d9c9a6 2px 6px)'), label: K.keepClear },
    slot: { ...box(C.furn), label: K.furniture },
    gallery: { ...box(C.gallery), label: K.gallery },
    foot: { ...sw(`border:2px dashed ${C.gold}`), label: K.schematic },
    plinth: { ...box(C.plinth), label: K.podium },
    room: { ...box(C.room, `border:2px solid ${C.gold}`), label: K.mapRoom },
    exit: { ...box(C.up, 'width:18px;height:5px'), label: K.exit },
    spot: { ...dot(C.spot.owner), label: K.spots },
  };
  const e = map[role];
  return e ? { css: e.css, label: e.label ? T(e.label, lang) : '' } : null;
}

// --- vẽ một hình khối ---------------------------------------------------------------------------------------------
function arrowHead(g, x, y, dx, dz, size) {
  const bx = x - dx * size, bz = y - dz * size, px = -dz * size * 0.55, pz = dx * size * 0.55;
  g.beginPath(); g.moveTo(x, y); g.lineTo(bx + px, bz + pz); g.lineTo(bx - px, bz - pz); g.closePath(); g.fill();
}

function drawIcon(g, px, py, p, s, mini) {
  const hw = Math.max(2, p.w * s / 2), hd = Math.max(2, p.d * s / 2);
  g.save(); g.translate(px, py); g.rotate(-(p.ry || 0));
  g.fillStyle = C.furn; g.strokeStyle = C.furnLine; g.lineWidth = 1;
  const box = (x, z, w, d) => g.fillRect(x, z, w, d);
  const seg = (x0, z0, x1, z1) => { g.beginPath(); g.moveTo(x0, z0); g.lineTo(x1, z1); g.stroke(); };
  const small = Math.min(2 * hw, 2 * hd) < 9;
  switch (p.kind) {
    case 'bed': box(-hw, -hd, 2 * hw, 2 * hd); if (!small) { g.fillStyle = C.furnLine; box(-hw * 0.66, -hd + 1.5, hw * 1.32, Math.min(3.5, hd)); seg(-hw, -hd * 0.25, hw, -hd * 0.25); } break;
    case 'lantern': case 'vase': { const r = Math.min(hw, hd); g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill(); if (!small) { g.fillStyle = C.furnLine; g.beginPath(); g.arc(0, 0, r * 0.38, 0, TAU); g.fill(); } break; }
    case 'planter': { const r = Math.min(hw, hd); g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill(); if (!small) { seg(-r * 0.6, 0, r * 0.6, 0); seg(0, -r * 0.6, 0, r * 0.6); } break; }
    case 'seat': box(-hw, -hd, 2 * hw, 2 * hd); if (!small) { g.fillStyle = C.furnLine; box(-hw, -hd, 2 * hw, Math.max(1.5, hd * 0.34)); } break;
    case 'cabinet': box(-hw, -hd, 2 * hw, 2 * hd); if (!small) seg(0, -hd, 0, hd); break;
    case 'desk': box(-hw, -hd, 2 * hw, 2 * hd); if (!small) seg(-hw, hd * 0.45, hw, hd * 0.45); break;
    case 'altar': box(-hw, -hd, 2 * hw, 2 * hd); if (!small) { g.fillStyle = C.furnLine; g.beginPath(); g.arc(0, 0, 1.6, 0, TAU); g.fill(); } break;
    case 'screen': case 'bookshelf': {
      const alongX = p.w >= p.d;
      box(-hw, -hd, 2 * hw, 2 * hd);
      if (!small) for (const t of [-0.33, 0.33]) { if (alongX) seg(t * hw, -hd, t * hw, hd); else seg(-hw, t * hd, hw, t * hd); }
      break;
    }
    case 'chime': { g.beginPath(); g.arc(0, 0, Math.min(hw, hd), 0, TAU); g.fill(); if (!small) seg(-hw, -hd, hw, hd); break; }
    case 'teatable': box(-hw, -hd, 2 * hw, 2 * hd); if (!small) { g.strokeStyle = C.furnLine; g.strokeRect(-hw * 0.55, -hd * 0.5, hw * 1.1, hd); } break;
    default: box(-hw, -hd, 2 * hw, 2 * hd);
  }
  g.restore();
}

function drawSpot(g, px, py, p, mini) {
  const col = C.spot[p.kind] || C.spot.svc, r = mini ? 4 : 6.5;
  g.fillStyle = col; g.strokeStyle = C.outline; g.lineWidth = 1.5;
  g.beginPath();
  if (p.kind === 'ware') g.rect(px - r * 0.8, py - r * 0.8, r * 1.6, r * 1.6);
  else if (p.kind === 'job') { g.moveTo(px, py - r); g.lineTo(px + r, py); g.lineTo(px, py + r); g.lineTo(px - r, py); g.closePath(); }
  else if (p.kind === 'pray') { g.moveTo(px, py - r); g.lineTo(px + r, py + r * 0.8); g.lineTo(px - r, py + r * 0.8); g.closePath(); }
  else if (p.kind === 'home') { g.moveTo(px, py - r); g.lineTo(px + r * 0.95, py - r * 0.1); g.lineTo(px + r * 0.95, py + r); g.lineTo(px - r * 0.95, py + r); g.lineTo(px - r * 0.95, py - r * 0.1); g.closePath(); }
  else g.arc(px, py, r, 0, TAU);
  g.fill(); g.stroke();
  g.fillStyle = C.outline; g.beginPath();
  if (p.kind === 'owner') g.arc(px, py - r * 0.2, r * 0.32, 0, TAU); else g.arc(px, py, r * 0.22, 0, TAU);
  g.fill();
}

function drawPrim(g, p, V) {
  const { X, Y, s, w, h, mini, light } = V;
  switch (p.k) {
    case 'rect': {
      const ry = p.ry || 0, c = Math.abs(Math.cos(ry)), sn = Math.abs(Math.sin(ry)), wpx = p.w * s, dpx = p.d * s, px = X(p.x), py = Y(p.z);
      if (!V.vis(px, py, (c * wpx + sn * dpx) / 2, (sn * wpx + c * dpx) / 2)) return;
      const role = p.role;
      if (role === 'foot') {
        g.save(); g.translate(px, py); g.rotate(-ry); g.setLineDash(DASH_FOOT); g.strokeStyle = C.gold; g.lineWidth = 2; g.strokeRect(-wpx / 2, -dpx / 2, wpx, dpx); g.restore(); return;
      }
      g.fillStyle = role === 'path' ? (PATH_TONE[p.tone] || C.pathStone) : role === 'mound' ? (MOUND_TONE[p.tone] || C.moundRock) : FILL[role] || C.dim;
      if (ry === 0) g.fillRect(px - wpx / 2, py - dpx / 2, wpx, dpx);
      else { g.save(); g.translate(px, py); g.rotate(-ry); g.fillRect(-wpx / 2, -dpx / 2, wpx, dpx); g.restore(); }
      if (role === 'water') { g.strokeStyle = C.waterEdge; g.lineWidth = 1; if (ry === 0) g.strokeRect(px - wpx / 2, py - dpx / 2, wpx, dpx); else { g.save(); g.translate(px, py); g.rotate(-ry); g.strokeRect(-wpx / 2, -dpx / 2, wpx, dpx); g.restore(); } }
      else if (role === 'hole' && !mini) { g.save(); g.translate(px, py); g.rotate(-ry); g.setLineDash(DASH_HOLE); g.strokeStyle = C.slabEdge; g.lineWidth = 1.2; g.strokeRect(-wpx / 2, -dpx / 2, wpx, dpx); g.restore(); }
      else if ((role === 'main' || role === 'wing') && s >= 1.2) { g.strokeStyle = C.outline; g.lineWidth = 1; g.save(); g.translate(px, py); g.rotate(-ry); g.strokeRect(-wpx / 2, -dpx / 2, wpx, dpx); g.restore(); }
      else if (role === 'room') { g.strokeStyle = C.gold; g.lineWidth = 2.5; g.strokeRect(px - wpx / 2, py - dpx / 2, wpx, dpx); }
      return;
    }
    case 'poly': {
      const px = X(p.x), py = Y(p.z), r = V.ext;
      let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
      for (const q of p.pts) { if (q.x < x0) x0 = q.x; if (q.x > x1) x1 = q.x; if (q.z < z0) z0 = q.z; if (q.z > z1) z1 = q.z; }
      if (!V.vis(px, py, (x1 - x0) * s / 2, (z1 - z0) * s / 2)) return;
      g.beginPath();
      for (let i = 0; i < p.pts.length; i++) { const qx = X(p.pts[i].x), qy = Y(p.pts[i].z); if (i) g.lineTo(qx, qy); else g.moveTo(qx, qy); }
      g.closePath();
      g.fillStyle = FILL[p.role] || C.dim; g.fill();
      if (p.role === 'water') { g.strokeStyle = C.waterEdge; g.lineWidth = 1; g.stroke(); }
      return;
    }
    case 'ellipse': {
      const px = X(p.x), py = Y(p.z), rx = Math.max(0.6, p.rx * s), rz = Math.max(0.6, p.rz * s);
      if (!V.vis(px, py, rx, rz)) return;
      g.beginPath(); g.ellipse(px, py, rx, rz, 0, 0, TAU);
      g.fillStyle = FILL[p.role] || C.dim; g.fill();
      if (p.role === 'water' || p.role === 'fountain') { g.strokeStyle = C.waterEdge; g.lineWidth = 1; g.stroke(); }
      return;
    }
    case 'dot': {
      const px = X(p.x), py = Y(p.z);
      let r = p.r * s;
      if (p.role === 'tree') r = Math.min(mini ? 1.6 : 9, Math.max(mini ? 1.1 : 2, r)); else if (p.role === 'lamp') r = Math.max(2, r); else r = Math.max(1.6, Math.min(r, 7));
      if (!V.vis(px, py, r, r)) return;
      g.fillStyle = FILL[p.role] || C.dim;
      if (r <= 2.2) g.fillRect(px - r, py - r, 2 * r, 2 * r);
      else { g.beginPath(); g.arc(px, py, r, 0, TAU); g.fill(); }
      return;
    }
    case 'line': {
      const ax = X(p.x0), ay = Y(p.z0), bx = X(p.x1), by = Y(p.z1);
      if (!V.vis((ax + bx) / 2, (ay + by) / 2, Math.abs(ax - bx) / 2 + 4, Math.abs(ay - by) / 2 + 4)) return;
      if (p.role === 'step' && s < (mini ? 6 : 2.2)) return;                     // quá nhỏ: bậc dồn thành mực đặc
      const wall = p.role === 'wall';
      g.lineWidth = p.lwPx ? p.lwPx : Math.max(wall ? (mini ? 2 : 3) : 1.1, (p.lw || 0.12) * s);
      g.strokeStyle = wall ? C.ink : FILL[p.role] || C.guard;
      g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.stroke();
      return;
    }
    case 'hatch': {
      const ry = p.ry || 0, wpx = p.w * s, dpx = p.d * s, px = X(p.x), py = Y(p.z);
      if (!V.vis(px, py, wpx / 2, dpx / 2)) return;
      if (mini || wpx < 10 || dpx < 10) return;
      g.save(); g.translate(px, py); g.rotate(-ry);
      g.beginPath(); g.rect(-wpx / 2, -dpx / 2, wpx, dpx); g.clip();
      g.strokeStyle = 'rgba(90,74,52,0.22)'; g.lineWidth = 1; g.beginPath();
      for (let d = -wpx / 2 - dpx; d < wpx / 2; d += 7) { g.moveTo(d, dpx / 2); g.lineTo(d + dpx, -dpx / 2); }
      g.stroke(); g.restore();
      return;
    }
    case 'path': {
      const pts = p.pts;
      if (!pts || pts.length < 2) return;
      let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
      for (const q of pts) { if (q[0] < x0) x0 = q[0]; if (q[0] > x1) x1 = q[0]; if (q[1] < z0) z0 = q[1]; if (q[1] > z1) z1 = q[1]; }
      if (!V.vis(X((x0 + x1) / 2), Y((z0 + z1) / 2), (x1 - x0) * s / 2 + 8, (z1 - z0) * s / 2 + 8)) return;
      const col = p.up ? C.up : C.down, last = pts[pts.length - 1], prev = pts[pts.length - 2];
      let dx = last[0] - prev[0], dz = last[1] - prev[1]; const len = Math.hypot(dx, dz) || 1; dx /= len; dz /= len;
      g.strokeStyle = col; g.lineWidth = mini ? 1.4 : 2; g.lineCap = 'round';
      g.beginPath(); g.moveTo(X(pts[0][0]), Y(pts[0][1])); for (let i = 1; i < pts.length - 1; i++) g.lineTo(X(pts[i][0]), Y(pts[i][1]));
      const ex = X(last[0]) - dx * (mini ? 5 : 7), ey = Y(last[1]) - dz * (mini ? 5 : 7);
      g.lineTo(ex, ey); g.stroke(); g.lineCap = 'butt';
      g.fillStyle = col; arrowHead(g, ex, ey, dx, dz, mini ? 4.5 : 6.5);
      g.beginPath(); g.arc(X(pts[0][0]), Y(pts[0][1]), mini ? 1.6 : 2.4, 0, TAU); g.fill();
      return;
    }
    case 'door': {
      const px = X(p.x), py = Y(p.z), hw = Math.max(1.6, p.w * s / 2);
      if (!V.vis(px, py, hw + 4, hw + 4)) return;
      g.save(); g.translate(px, py); g.rotate(-(p.ry || 0));
      if (p.role === 'doorMark') {                                                  // cấp 1: vạch cửa trên khối nhà
        g.fillStyle = C.bg; g.fillRect(-hw, -Math.max(1, 0.45 * s), 2 * hw, Math.max(2, 0.9 * s));
        g.fillStyle = C.gold; g.fillRect(-hw, p.out > 0 ? Math.max(1, 0.45 * s) : -Math.max(1, 0.45 * s) - Math.max(2, 0.6 * s), 2 * hw, Math.max(2, 0.6 * s));
        g.restore(); return;
      }
      const inn = -p.out;                                                           // mặt bằng: ngưỡng + cánh mở vào trong + cung quét
      g.strokeStyle = light ? C.slab : C.room; g.lineWidth = Math.max(3, 0.3 * s); g.beginPath(); g.moveTo(-hw, 0); g.lineTo(hw, 0); g.stroke();
      g.strokeStyle = light ? C.gold : C.up; g.lineWidth = Math.max(1.2, Math.min(2.4, hw * 0.16));
      g.beginPath(); g.moveTo(-hw, 0); g.lineTo(-hw, inn * hw); g.stroke();
      g.beginPath(); g.arc(-hw, 0, hw, 0, inn * Math.PI / 2, inn < 0); g.stroke();
      g.restore(); return;
    }
    case 'gate': {
      const px = X(p.x), py = Y(p.z), hw = Math.max(3, p.w * s / 2), t = Math.max(2.5, Math.min(5, 0.9 * s));
      if (!V.vis(px, py, hw + 4, 14)) return;
      g.save(); g.translate(px, py); g.rotate(-(p.ry || 0));
      g.fillStyle = C.outline; g.fillRect(-hw - 1.5, -t / 2 - 1.5, 3, t + 3); g.fillRect(hw - 1.5, -t / 2 - 1.5, 3, t + 3);
      g.fillStyle = C.gate; g.fillRect(-hw + 1.5, -t / 2, 2 * hw - 3, t);
      g.strokeStyle = C.gate; g.lineWidth = 2; g.lineJoin = 'miter'; g.beginPath(); g.moveTo(-3.5, -t / 2 - 5.5); g.lineTo(0, -t / 2 - 9.5); g.lineTo(3.5, -t / 2 - 5.5); g.stroke();
      g.restore(); return;
    }
    case 'ring': {
      const px = X(p.x), py = Y(p.z), r = Math.max(mini ? 4.5 : 6, p.r * s), col = p.tone === 'magic' ? C.magic : C.portal;
      if (!V.vis(px, py, r, r)) return;
      g.beginPath(); g.arc(px, py, r, 0, TAU); g.fillStyle = '#12303f'; g.fill(); g.strokeStyle = col; g.lineWidth = mini ? 1.6 : 2.6; g.stroke();
      if (!mini) { g.beginPath(); g.arc(px, py, r * 0.5, 0, TAU); g.lineWidth = 1.4; g.stroke(); }
      return;
    }
    case 'badge': {
      const px = X(p.x), py = Y(p.z), r = mini ? 5.5 : 8.5;
      if (!V.vis(px, py, r, r)) return;
      g.beginPath(); g.arc(px, py, r, 0, TAU); g.fillStyle = p.up ? C.up : C.down; g.fill(); g.strokeStyle = C.outline; g.lineWidth = 1.5; g.stroke();
      const dx = p.dx || 0, dz = p.dz || -1, a = r * 0.5;
      g.strokeStyle = '#fff'; g.lineWidth = mini ? 1.6 : 2.2; g.lineCap = 'round'; g.beginPath(); g.moveTo(px - dx * a, py - dz * a); g.lineTo(px + dx * a * 0.35, py + dz * a * 0.35); g.stroke(); g.lineCap = 'butt';
      g.fillStyle = '#fff'; arrowHead(g, px + dx * a, py + dz * a, dx, dz, r * 0.62);
      return;
    }
    case 'icon': {
      const px = X(p.x), py = Y(p.z);
      if (!V.vis(px, py, 4 + p.w * s / 2, 4 + p.d * s / 2)) return;
      drawIcon(g, px, py, p, s, mini); return;
    }
    case 'item': {
      const px = X(p.x), py = Y(p.z), r = mini ? 3 : 5;
      if (!V.vis(px, py, r, r)) return;
      g.fillStyle = C.gold; g.strokeStyle = C.outline; g.lineWidth = 1.2; g.beginPath(); g.moveTo(px, py - r); g.lineTo(px + r, py); g.lineTo(px, py + r); g.lineTo(px - r, py); g.closePath(); g.fill(); g.stroke();
      return;
    }
    case 'spot': {
      const px = X(p.x), py = Y(p.z);
      if (!V.vis(px, py, 8, 8)) return;
      drawSpot(g, px, py, p, mini); return;
    }
    default: return;
  }
}

// --- nhãn (chống chồng: ô đã chiếm theo thứ tự ưu tiên — như map-ui.js:222-238) ------------------------------------
const TAKEN = [];
function drawLabels(g, scene, V) {
  const { X, Y, s, w, h, lang } = V, light = V.light;
  const col = light ? TEXT_LIGHT : TEXT;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  TAKEN.length = 0;
  for (const l of scene.labels) {
    if (l.minS && s < l.minS) continue;
    // nhãn của biểu tượng: độ dời là px TỐI THIỂU nhưng phồng theo tỉ lệ để không đè lên mũi tên thang / vòng cổng
    const off = Math.max(14, 0.72 * s + 10);
    let px = X(l.x) + (l.dx ? Math.sign(l.dx) * Math.max(Math.abs(l.dx), off) : 0), py = Y(l.z) + (l.dy ? Math.sign(l.dy) * Math.max(Math.abs(l.dy), off) : 0);
    if (px < -90 || px > w + 90 || py < -24 || py > h + 24) continue;
    const text = l.get ? l.get(lang) : T(l.text, lang);
    if (!text) continue;
    g.font = FONT(l.size || 12);
    const tw = g.measureText(text).width, hh = (l.size || 12) / 2 + 3;
    const padX = Math.min(w / 2 - 4, tw / 2 + 10);
    px = Math.max(padX, Math.min(w - padX, px)); py = Math.max(hh + 6, Math.min(h - hh - 6, py)); // chừa lề an toàn tránh cắt chữ sát biên canvas / thanh trên
    if (l.maxW && tw + 8 > l.maxW * s) continue;                                   // không vừa chỗ để → bỏ (tên còn ở danh sách bên)
    const x0 = px - tw / 2 - 3, x1 = px + tw / 2 + 3, y0 = py - (l.size || 12) / 2 - 2, y1 = py + (l.size || 12) / 2 + 2;
    let hit = false;
    for (let i = 0; i < TAKEN.length; i += 4) { if (x0 < TAKEN[i + 1] && x1 > TAKEN[i] && y0 < TAKEN[i + 3] && y1 > TAKEN[i + 2]) { hit = true; break; } }
    if (hit) continue;
    TAKEN.push(x0, x1, y0, y1);
    g.lineWidth = 3; g.lineJoin = 'round'; g.strokeStyle = light ? HALO_LIGHT : HALO; g.strokeText(text, px, py);
    g.fillStyle = col[l.col] || col.paper; g.fillText(text, px, py);
  }
}

// --- API ----------------------------------------------------------------------------------------------------------
/**
 * Lớp tĩnh: nền + mọi hình khối của cảnh (LOD theo tỉ lệ: prim.lod > s thì bỏ) + nhãn.
 * opt: { mini (bản đồ nhỏ: không nhãn, bậc thang gộp, chéo vùng giữ tắt), lang }
 */
export function drawScene(g, scene, view, opt = {}) {
  const { cx, cz, s, w, h } = view, mini = !!opt.mini, lang = opt.lang || 'vi';
  const X = (x) => w / 2 + (x - cx) * s, Y = (z) => h / 2 + (z - cz) * s;
  const vis = (px, py, ex, ey) => px + ex > -10 && px - ex < w + 10 && py + ey > -10 && py - ey < h + 10;
  const prims = scene.prims;
  g.save();
  g.fillStyle = C.bg; g.fillRect(0, 0, w, h);
  g.lineCap = 'butt'; g.lineJoin = 'round';
  const V = { X, Y, s, w, h, mini, lang, light: scene.level === 2, vis };
  for (let i = 0; i < prims.length; i++) { const p = prims[i]; if (p.lod > s) continue; drawPrim(g, p, V); }
  if (!mini) drawLabels(g, scene, V);
  g.restore();
}

/** Lớp động: mũi tên «bạn đang ở đây» — cùng hình với map-ui.js:296-301 (mũi (sin h, cos h), h = 0 nhìn +z) */
export function drawYou(g, px, py, heading, k = 1) {
  const hh = Number.isFinite(heading) ? heading : 0;
  g.fillStyle = C.gold; g.strokeStyle = C.outline; g.lineWidth = 1.5; g.lineJoin = 'round';
  g.beginPath();
  g.moveTo(px + Math.sin(hh) * 8 * k, py + Math.cos(hh) * 8 * k);
  g.lineTo(px + Math.sin(hh + 2.5) * 5 * k, py + Math.cos(hh + 2.5) * 5 * k);
  g.lineTo(px + Math.sin(hh - 2.5) * 5 * k, py + Math.cos(hh - 2.5) * 5 * k);
  g.closePath(); g.fill(); g.stroke();
}

/** Lớp động: viền vàng quanh vùng đang chọn */
export function drawHighlight(g, view, hit) {
  if (!hit) return;
  const { cx, cz, s, w, h } = view, px = w / 2 + (hit.x - cx) * s, py = h / 2 + (hit.z - cz) * s, hw = Math.max(7, hit.hw * s), hd = Math.max(7, hit.hd * s);
  g.save(); g.translate(px, py); g.rotate(-(hit.ry || 0));
  g.strokeStyle = C.gold; g.lineWidth = 2.5; g.setLineDash([6, 4]); g.strokeRect(-hw - 3, -hd - 3, 2 * hw + 6, 2 * hd + 6);
  g.restore();
}

/** La bàn (xoay theo khung cảnh) + thước tỉ lệ — chỉ bản đồ lớn. */
export function drawDecor(g, scene, view, opt = {}) {
  const { w, h, s } = view, lang = opt.lang || 'vi';
  if (w < 150 || h < 120) return;
  const cx = 34, cy = h - 34, r = 22;
  const rot = scene.rot || 0, nx = Math.sin(rot), nz = -Math.cos(rot);
  g.save();
  g.beginPath(); g.arc(cx, cy, r, 0, TAU); g.fillStyle = 'rgba(21,17,13,0.84)'; g.fill(); g.strokeStyle = 'rgba(217,164,65,0.65)'; g.lineWidth = 1.5; g.stroke();
  g.strokeStyle = 'rgba(201,180,142,0.4)'; g.lineWidth = 1; g.beginPath(); g.moveTo(cx - r + 5, cy); g.lineTo(cx + r - 5, cy); g.moveTo(cx, cy - r + 5); g.lineTo(cx, cy + r - 5); g.stroke();
  g.strokeStyle = C.gold; g.lineWidth = 2; g.lineCap = 'round'; g.beginPath(); g.moveTo(cx - nx * 10, cy - nz * 10); g.lineTo(cx + nx * 9, cy + nz * 9); g.stroke(); g.lineCap = 'butt';
  g.fillStyle = C.gold; arrowHead(g, cx + nx * 12.5, cy + nz * 12.5, nx, nz, 5.5);
  g.font = FONT(12); g.textAlign = 'center'; g.textBaseline = 'middle';
  const tx = cx + nx * 14.5, ty = cy + nz * 14.5, north = northText(lang), tw = g.measureText(north).width;
  g.fillStyle = 'rgba(21,17,13,0.9)'; g.fillRect(tx - tw / 2 - 1.5, ty - 7, tw + 3, 14);
  g.fillStyle = C.paper; g.fillText(north, tx, ty + 0.5);
  // thước tỉ lệ: bội của 1·2·5, dài 64–180 px
  let L = 1;                                                                   // bội nhỏ nhất của 1·2·5 dài ≥ 64 px
  for (let n = 0; n <= 5; n++) for (const m of [1, 2, 5]) { const q = m * Math.pow(10, n); if (q * s >= 64) { L = q; n = 6; break; } }
  const bx = cx + r + 16, by = h - 30, bw = L * s;
  g.strokeStyle = C.paper; g.lineWidth = 2; g.beginPath(); g.moveTo(bx, by - 5); g.lineTo(bx, by); g.lineTo(bx + bw, by); g.lineTo(bx + bw, by - 5); g.stroke();
  g.font = FONT(12); g.textAlign = 'left'; g.textBaseline = 'bottom'; g.fillStyle = C.paper; g.strokeStyle = HALO; g.lineWidth = 3;
  const label = fill(TPL.metres, { n: L }, lang);
  g.strokeText(label, bx, by - 6); g.fillText(label, bx, by - 6);
  g.restore();
}
