// ============================================================================
//  HUYỀN QUÁN SƠN MÔN — bố cục khu quán khởi đầu (mét thế giới, tâm quán = gốc toạ độ).
//  Một nguồn duy nhất cho: vị trí các gian (world.js), nền bậc + vật cản (obstacles.js),
//  dựng 3D (render3d.js), mặt đất phẳng (world3d.js). Thuần JS — test Node đọc được.
//
//  Trục Nam → Bắc (+z → −z):
//    Sơn Môn (z 66) · hồ sen đôi hai bên lối giữa · sân lớn: Đại Đỉnh + Lư Hương, khách hỏi việc,
//    cánh Tây (Trà Thất, Ống Xăm), cánh Đông (La Bàn Đài, Bảng Lịch) ·
//    nền đá tầng 1 (cao 2 m) với lầu chuông / lầu trống, điện phụ hai bên ·
//    nền đá tầng 2 (cao 4 m): Bàn Thầy Tử Bình trước Chính Đường · Hậu Môn (z −66) lên Hậu Sơn.
// ============================================================================
import { addPlatform, addSolidRect, addSolidCircle, clearSolidRect, addTall } from './obstacles.js';

export const U = 1.6; // 1 ô lưới = 1,6 m (toạ độ ô của người chơi, MMO)
export const toTile = (x, z) => ({ x: x / U + 10, y: z / U + 7 });

// Tường bao (mép trong) và cổng (khớp hồi Sơn Môn 22 m → |x| ≥ 11, Hậu Môn 15 m → |x| ≥ 7,5 — mở đủ 3 vòm)
export const COURT = { x0: -60, x1: 60, z0: -66, z1: 66, wall: 1.4, wallH: 5.0, gateS: 11, gateN: 7.5 };
export const inCourt = (x, z) => x > COURT.x0 - 1 && x < COURT.x1 + 1 && z > COURT.z0 - 1 && z < COURT.z1 + 1;

// Nền đá (mặt trên ở top). Bậc: dải [x0, x1] dọc trục, từ z «from» lên z «to».
export const TERRACES = [
  { id: 'L1', x0: -36, x1: 36, z0: -56, z1: 8, top: 2 },
  { id: 'L2', x0: -28, x1: 28, z0: -50, z1: -6, top: 4 },
];
export const STAIRS = [
  { x0: -8, x1: 8, zLow: 13, zHigh: 8, y0: 0, y1: 2 },    // sân → tầng 1 (mặt Nam)
  { x0: -7, x1: 7, zLow: -1, zHigh: -6, y0: 2, y1: 4 },   // tầng 1 → tầng 2
  { x0: -6, x1: 6, zLow: -61, zHigh: -56, y0: 0, y1: 2 }, // tầng 1 → sân sau (mặt Bắc)
];
const STEP = 0.4;

// Hồ sen đôi hai bên lối giữa — NƯỚC THẬT (2026-11-12, người chơi: «hồ sen cũng là nước mà»): trước đây là khối chặn
// đặc «không lội được» (va chạm coi cao 1,2 m → nhảy lên là đứng trên mặt hồ). Giờ lòng hồ dốc dần từ mép xuống sâu
// ~1,2 m ở giữa (lội — motion.WADE), lan can chặn quanh hồ, mỗi hồ một lối xuống ở mép Nam (gap).
export const PONDS = [
  { id: 'sen', cx: 21, cz: 50, W: 24, D: 8, gap: [-9, -3] },
  { id: 'sen-w', cx: -21, cz: 50, W: 24, D: 8, gap: [3, 9] },
];
export const POND_LEVEL = 0.12, POND_DEPTH = 1.1, POND_RAMP = 2.4;
/** nước hồ sen tại (x, z): { pond, level, floor } trong lòng hồ, null ngoài hồ */
export function pondAt(x, z) {
  for (const p of PONDS) {
    const ex = p.W / 2 - Math.abs(x - p.cx), ez = p.D / 2 - Math.abs(z - p.cz);
    if (ex > 0 && ez > 0) { const t = Math.min(1, Math.min(ex, ez) / POND_RAMP); return { pond: p, level: POND_LEVEL, floor: -POND_DEPTH * t * t * (3 - 2 * t) }; }
  }
  return null;
}

// Gian trong sân: mỗi gian là mô hình thủ công cũ (models.js, toạ độ dựng sẵn quanh `base`) dời tới `at`.
// block / spot / label: theo khung cũ (mét), cộng độ dời. y: độ cao nền dưới gian.
const OLD = {
  tra: { base: [-10, -6.85], block: [-14.4, -9.6, -6.4, -6.4], spot: [-10.4, -5.44] },
  compass: { base: [10.4, -8], block: [8, -9.6, 12.8, -6.4], spot: [10.4, -5.44] },
  xam: { base: [-11.2, 0], block: [-12.8, -1.6, -9.6, 1.6], spot: [-8.64, 0] },
  huong: { base: [0, 0.8], block: [-1.6, 0, 1.6, 1.6], spot: [0, 2.72] },
  lich: { base: [11.2, 0], block: [9.6, -1.6, 12.8, 1.6], spot: [8.64, 0] },
  an0: { base: [-7.2, 2.4], block: [-8, 1.6, -6.4, 3.2], spot: [-7.2, 3.84] },
  an1: { base: [7.2, 2.4], block: [6.4, 1.6, 8, 3.2], spot: [7.2, 3.84] },
  an2: { base: [7.2, -4], block: [6.4, -4.8, 8, -3.2], spot: [7.2, -2.56] },
};
export const PLACE = {
  tra: [-40, 24], compass: [40, 22], xam: [-40, 40], huong: [0, 34],
  lich: [40, 40], an0: [-16, 22], an1: [16, 22], an2: [26, 30],
};

// Bàn Thầy Tử Bình: trên tầng 2, ngay trên đầu bậc, trước Chính Đường
export const DAIS = { x: 0, z: -11, y: 4 };
// Quầy Tàng Y Các (cánh Tây, giữa Ống Xăm và hồ sen Tây)
export const TANGY = { x: -22, z: 37 };
// Chính Đường (palace_grand) — tâm, bề ngang
export const MAIN_HALL = { x: 0, z: -31, w: 44 };

/** Gian trong sân dạng { id, block(m), spot(m), label(m), center(m), offset, y } */
export const COURT_STATIONS = (() => {
  const out = [];
  for (const [id, o] of Object.entries(OLD)) {
    const [px, pz] = PLACE[id]; const dx = px - o.base[0], dz = pz - o.base[1];
    out.push({
      id, y: 0, offset: [dx, dz], center: [px, pz],
      block: [o.block[0] + dx, o.block[1] + dz, o.block[2] + dx, o.block[3] + dz],
      spot: [o.spot[0] + dx, o.spot[1] + dz],
      label: [px, pz],
    });
  }
  // Bàn thầy: án thư + chỗ thầy ngồi; khách đứng phía trước (gần đầu bậc)
  out.push({ id: 'thay', y: DAIS.y, offset: [0, 0], center: [DAIS.x, DAIS.z], block: [-1.6, -13.8, 1.6, -9.2], spot: [0, -8.1], label: [0, -11.5] });
  // Tàng Y Các: quầy Thợ May Tiên Y (sect.js dựng quầy + giá áo; render3d đặt người bán)
  out.push({ id: 'tangy', y: 0, offset: [0, 0], center: [TANGY.x, TANGY.z], block: [TANGY.x - 2.8, TANGY.z - 1.6, TANGY.x + 2.8, TANGY.z + 0.9], spot: [TANGY.x, TANGY.z + 2.3], label: [TANGY.x, TANGY.z] });
  // Hồ sen (gian thả đèn): khách đứng mép Nam
  const p = PONDS[0];
  out.push({ id: 'sen', y: 0, offset: [0, 0], center: [p.cx, p.cz], block: [p.cx - p.W / 2 - 0.4, p.cz - p.D / 2 - 0.4, p.cx + p.W / 2 + 0.4, p.cz + p.D / 2 + 0.4], spot: [p.cx - 6, p.cz + p.D / 2 + 1.4], label: [p.cx, p.cz] });
  return out;
})();

// Bồ đoàn Trà Thất (models.js › teaPavilion: x −12,4 / −10 / −7,6, z −5,7) dời theo gian «tra» → toạ độ ô
export const TEA_SEATS = [-12.4, -10, -7.6].map((x) => {
  const dx = PLACE.tra[0] - OLD.tra.base[0], dz = PLACE.tra[1] - OLD.tra.base[1];
  return toTile(x + dx, -5.7 + dz);
});

// Lư Hương chung (protocol.js › BURNER_CAP): lư lớn = gian «huong» trước Đại Đỉnh (0, 27.5); 8 lư nhỏ vòng quanh đỉnh
// (bán kính 7,2 m, tránh đèn đá ±5,6 và chỗ khách đứng thắp ở lư lớn)
export const DINH = { x: 0, z: 27.5 };
export const BURNERS = [{ x: 0, z: 34, main: true }, ...[25, 70, 110, 155, 222, 258, 282, 318].map((d) => {
  const a = (d * Math.PI) / 180;
  return { x: Math.round((DINH.x + Math.cos(a) * 7.2) * 100) / 100, z: Math.round((DINH.z + Math.sin(a) * 7.2) * 100) / 100, ry: -a - Math.PI / 2 };
})];
export const START_M = { x: 3, z: 43 }; // giữa sân trước, nhìn thẳng lên Chính Đường

// ---------------------------------------------------------------------------
// Đăng ký va chạm (chạy một lần khi nạp module)
// ---------------------------------------------------------------------------
const T = COURT.wall;
// tường bao (chừa Sơn Môn phía Nam, Hậu Môn phía Bắc)
addSolidRect(COURT.x0 - T, COURT.z0 - T, COURT.x0, COURT.z1 + T);
addSolidRect(COURT.x1, COURT.z0 - T, COURT.x1 + T, COURT.z1 + T);
addSolidRect(COURT.x0 - T, COURT.z1, -COURT.gateS, COURT.z1 + T);
addSolidRect(COURT.gateS, COURT.z1, COURT.x1 + T, COURT.z1 + T);
addSolidRect(COURT.x0 - T, COURT.z0 - T, -COURT.gateN, COURT.z0);
addSolidRect(COURT.gateN, COURT.z0 - T, COURT.x1 + T, COURT.z0);
// độ cao tường (5 m): không khai thì va chạm coi tường là vật thấp → nhảy lên là đi xuyên (ảnh người chơi 2026-11-12)
const rectTall = (x0, z0, x1, z1, top) => addTall((x0 + x1) / 2, (z0 + z1) / 2, Math.abs(x1 - x0) / 2, Math.abs(z1 - z0) / 2, 0, top);
const solidBox = (x0, z0, x1, z1, top) => { addSolidRect(x0, z0, x1, z1); rectTall(x0, z0, x1, z1, top); };
const solidCyl = (x, z, r, top) => { addSolidCircle(x, z, r); addTall(x, z, r, r, 0, top); };
{
  rectTall(COURT.x0 - T, COURT.z0 - T, COURT.x0, COURT.z1 + T, COURT.wallH);
  rectTall(COURT.x1, COURT.z0 - T, COURT.x1 + T, COURT.z1 + T, COURT.wallH);
  rectTall(COURT.x0 - T, COURT.z1, -COURT.gateS, COURT.z1 + T, COURT.wallH);
  rectTall(COURT.gateS, COURT.z1, COURT.x1 + T, COURT.z1 + T, COURT.wallH);
  rectTall(COURT.x0 - T, COURT.z0 - T, -COURT.gateN, COURT.z0, COURT.wallH);
  rectTall(COURT.gateN, COURT.z0 - T, COURT.x1 + T, COURT.z0, COURT.wallH);
}
// Sơn Môn Nam (3 vòm: giữa 4,6 m, hai bên 3,2 m) + Hậu Môn Bắc (giữa 3,6 m, hai bên 2,4 m): 4 trụ đặc, nền đá đi qua cả 3 vòm
for (const g of [
  { z: COURT.z1 + T / 2, W: 22, D: 7, H: 13.5, piers: [[-11, -8.2], [-5.0, -2.3], [2.3, 5.0], [8.2, 11]] },
  { z: COURT.z0 - T / 2, W: 15, D: 6, H: 11.8, piers: [[-7.5, -5.7], [-3.3, -1.8], [1.8, 3.3], [5.7, 7.5]] },
]) {
  addPlatform(0, g.z, g.W + 1.6, g.D + 1.6, 0, 0.45);
  for (const [x0, x1] of g.piers) solidBox(x0, g.z - g.D / 2, x1, g.z + g.D / 2, g.H);
}

// 8 lư hương nhỏ (đặc 1 × 1 m, cao 1,6 m)
for (const b of BURNERS) if (!b.main) solidBox(b.x - 0.5, b.z - 0.5, b.x + 0.5, b.z + 0.5, 1.6);

// nền đá: mặt trên đi được, mép là lan can đá cao 1,1 m (dải 0,5 m) — chừa chỗ bậc
for (const t of TERRACES) addPlatform((t.x0 + t.x1) / 2, (t.z0 + t.z1) / 2, t.x1 - t.x0, t.z1 - t.z0, 0, t.top);
const EDGE = 0.5;
for (const t of TERRACES) {
  const railTop = t.top + 1.1;
  solidBox(t.x0, t.z0, t.x0 + EDGE, t.z1, railTop);
  solidBox(t.x1 - EDGE, t.z0, t.x1, t.z1, railTop);
  addSolidRect(t.x0, t.z0, t.x1, t.z0 + EDGE);
  addSolidRect(t.x0, t.z1 - EDGE, t.x1, t.z1);
  // tách addTall dọc mép Bắc / Nam quanh miệng bậc để không đóng trần cao lên đầu bậc
  const addSplitX = (z0, z1, edgeZ) => {
    const gaps = STAIRS.filter((s) => Math.abs(s.zHigh - edgeZ) < 0.2).sort((a, b) => a.x0 - b.x0);
    let x = t.x0;
    for (const s of gaps) { if (s.x0 > x) rectTall(x, z0, s.x0, z1, railTop); x = Math.max(x, s.x1); }
    if (x < t.x1) rectTall(x, z0, t.x1, z1, railTop);
  };
  addSplitX(t.z0, t.z0 + EDGE, t.z0);
  addSplitX(t.z1 - EDGE, t.z1, t.z1);
}
// bậc: từng bậc là một nền nhỏ; hai bên có má bậc đá đặc (cao theo từng bậc + 0,9 m); lối giữa ngự đạo đi lên thông (khớp test-game-state)
for (const s of STAIRS) {
  const n = Math.round((s.y1 - s.y0) / STEP), dir = Math.sign(s.zHigh - s.zLow), depth = Math.abs(s.zHigh - s.zLow) / n;
  for (let k = 0; k < n; k++) {
    const za = s.zLow + dir * k * depth, zb = za + dir * depth, top = s.y0 + (k + 1) * STEP;
    const zMin = Math.min(za, zb), zMax = Math.max(za, zb);
    addPlatform((s.x0 + s.x1) / 2, (za + zb) / 2, s.x1 - s.x0, depth + 0.1, 0, top); // chồng 5 cm: ranh giới bậc không hụt
    rectTall(s.x0 - 0.6, zMin, s.x0, zMax, top + 0.9);
    rectTall(s.x1, zMin, s.x1 + 0.6, zMax, top + 0.9);
  }
  const lo = Math.min(s.zLow, s.zHigh), hi = Math.max(s.zLow, s.zHigh);
  addSolidRect(s.x0 - 0.6, lo, s.x0, hi); addSolidRect(s.x1, lo, s.x1 + 0.6, hi);
  // mở mép nền ở đầu bậc
  const tz = s.zHigh, wz = dir < 0 ? [tz - EDGE - 0.1, tz + 0.1] : [tz - 0.1, tz + EDGE + 0.1];
  clearSolidRect(s.x0, wz[0], s.x1, wz[1]);
}
// hồ sen: lan can đá chặn bốn mép (dày 0,4 m, cao 0,32 + 1,1 = 1,42 m), chừa lối xuống ở mép Nam — lòng hồ là nước lội được (pondAt)
for (const p of PONDS) {
  const x0 = p.cx - p.W / 2 - 0.4, x1 = p.cx + p.W / 2 + 0.4, z0 = p.cz - p.D / 2 - 0.4, z1 = p.cz + p.D / 2 + 0.4, g0 = p.cx + p.gap[0], g1 = p.cx + p.gap[1];
  solidBox(x0, z0, x1, z0 + 0.4, 1.42); solidBox(x0, z0, x0 + 0.4, z1, 1.42); solidBox(x1 - 0.4, z0, x1, z1, 1.42);
  solidBox(x0, z1 - 0.4, g0, z1, 1.42); solidBox(g1, z1 - 0.4, x1, z1, 1.42);
}
// gian sân: khớp hình khối thật trong models.js (an0/an1/an2 chỉ là vị trí NPC đứng — không đặt hộp đặc ma)
// · Trà Thất (models.js › teaPavilion, dời [−30, +30,85]): sàn gỗ đi lên được, lan can sau + 4 cột + kệ trà + bonsai + bàn trà thấp (bồ đoàn z 25,15 thoáng)
addPlatform(-40.4, 22.45, 8.0, 2.4, 0, 0.32);
solidBox(-44.1, 21.25, -36.7, 21.6, 1.0);
for (const cx of [-44.1, -36.7]) for (const cz of [21.45, 23.45]) solidCyl(cx, cz, 0.36, 3.8);
solidBox(-43.7, 21.4, -41.5, 21.9, 1.4);
solidCyl(-38.0, 21.95, 0.35, 1.3);
solidBox(-40.75, 23.6, -39.25, 24.4, 0.65);
// · La Bàn Đài (r 1,85 m), Ống Xăm (2,15 × 3,0 m), Bảng Lịch (0,56 × 2,5 m), Lư Hương lớn, quầy Tàng Y
solidCyl(PLACE.compass[0], PLACE.compass[1], 1.85, 1.05);
solidBox(-41.45, 38.5, -39.3, 41.5, 2.65);
solidBox(39.72, 38.75, 40.28, 41.25, 3.0);
solidBox(-0.85, 33.35, 0.85, 34.65, 2.2);
solidBox(TANGY.x - 2.8, TANGY.z - 1.6, TANGY.x + 2.8, TANGY.z + 0.9, 3.5);
// · Bàn Thầy Tử Bình (models.js › masterDais tại DAIS (0, −11, y 4)): bệ gỗ đi được + 6 cột + bình phong 6,2 m + 2 giá sách cuộn + án thư + chỗ thầy
addPlatform(DAIS.x, DAIS.z, 10.4, 6.8, 0, DAIS.y + 0.25);
for (const [cx, cz] of [[-4.6, -8.1], [4.6, -8.1], [-4.6, -13.9], [-1.7, -13.9], [1.7, -13.9], [4.6, -13.9]]) solidCyl(cx, cz, 0.35, DAIS.y + 4.45);
solidBox(-3.1, -13.35, 3.1, -13.05, DAIS.y + 3.4);
for (const sx of [-1, 1]) solidBox(sx * 3.6 - 0.8, -12.85, sx * 3.6 + 0.8, -12.35, DAIS.y + 2.25);
solidBox(-1.1, -10.1, 1.1, -9.1, DAIS.y + 0.8);
solidCyl(DAIS.x, DAIS.z, 0.5, DAIS.y + 1.6);
// · Chính Đường (templeGroup('main') tại (0, −31, y 4): nền 46,1 × 19,1 m → x ±23,05, z −40,55…−21,45; lùi mép đặc về −21,55 trong ô −44 để không tràn lên 3 dải bậc trước z −21,45…−18,73)
solidBox(MAIN_HALL.x - 23.05, MAIN_HALL.z - 9.55, MAIN_HALL.x + 23.05, MAIN_HALL.z + 9.45, 21.0);
for (const [cx, w] of [[-5.7, 4.32], [0, 6.0], [5.7, 4.32]]) {
  const n = 8, run = 0.34, rise = 1.2 / n, zE = MAIN_HALL.z + 9.55;
  for (let i = 0; i < n; i++) addPlatform(MAIN_HALL.x + cx, zE + run * (n - i - 0.5), w, run + 0.08, 0, 4 + rise * (i + 1));
  for (const sx of [-1, 1]) solidBox(MAIN_HALL.x + cx + sx * (w / 2 + 0.25) - 0.25, zE, MAIN_HALL.x + cx + sx * (w / 2 + 0.25) + 0.25, zE + n * run, 4.8);
}
