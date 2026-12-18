// ============================================================================
//  HUYỀN QUÁN — vị trí các gian, vật cản, tìm đường.
//  Toạ độ người chơi theo ô 1,6 m (float): ô (x, y) ↔ mét (X, Z) = ((x − 10)·1,6, (y − 7)·1,6).
//  Bố cục sân quán: court.js (Sơn Môn). Va chạm: obstacles.js (lưới 0,5 m — cắt lát model + khối tay).
//  Tìm đường: đi thẳng nếu không vướng; không thì A* trên lưới nửa ô (0,8 m), rút gọn theo tầm nhìn thẳng.
// ============================================================================

import { MASTERS } from './fortune-npc.js';
import * as LAYOUT from './citylayout.js';
import { hasStation, TEXT } from './features.js';
import { walkable, SCALE, ROOM_X0, heightAt, SKY_Y } from './terrain.js';
import { blocked2D, blocked3D, platformTop, reserveClear, tallTopAt } from './obstacles.js';
import { COURT_STATIONS, START_M, toTile } from './court.js';
import { enterables, doorNear, houseAt, doorOfRoom } from './homes.js';
import { roomByKey, roomAtDyn, insideOf, exitOf, spotNear, roomSpots, openSpotNear, setOpenSpots } from './rooms.js';

// Bản 2D dự phòng (render.js) vẫn vẽ sân cũ 20×14 ô
export const COLS = 20;
export const ROWS = 14;
export const TILE = 32;
export const PROPS = [];

const NAMES = {
  thay: ['Bàn Thầy Tử Bình', 'Ngồi trước bàn thầy'],
  tra: ['Trà Thất', 'Ngồi bồ đoàn uống trà'],
  compass: ['La Bàn Đài', 'Xem la bàn hướng nhà'],
  xam: ['Ống Xăm', 'Xin một quẻ xăm'],
  huong: ['Lư Hương', 'Thắp một tuần nhang'],
  lich: ['Bảng Lịch Ngày', 'Xem lịch hôm nay'],
  sen: ['Hồ Sen', 'Thả đèn hoa đăng'],
  tangy: ['Tàng Y Các', 'Xem trang phục, phụ kiện'],
  an0: ['Khách hỏi việc', 'Giải án cho khách'],
  an1: ['Khách hỏi việc', 'Giải án cho khách'],
  an2: ['Khách hỏi việc', 'Giải án cho khách'],
};
// block: chữ nhật theo ô {c, r, w, h} (bấm vào công trình → gian). spot: chỗ khách đứng. court: dữ liệu dựng 3D (mét)
const ALL_STATIONS = Object.keys(NAMES).map((id) => {
  const c = COURT_STATIONS.find((s) => s.id === id);
  const a = toTile(c.block[0], c.block[1]), b = toTile(c.block[2], c.block[3]);
  const st = { id, name: NAMES[id][0], verb: NAMES[id][1], block: [{ c: a.x, r: a.y, w: b.x - a.x, h: b.y - a.y }], spot: toTile(...c.spot), label: toTile(...c.label), court: c };
  if (id.startsWith('an')) Object.assign(st, { kind: 'case', slot: Number(id[2]) });
  return st;
});

// Sảnh nghề ngoài thế giới (docs/GAME-NOI-DUNG-THEO-APP.md) — world: toạ độ mét (khớp terrain.js › CLEARINGS)
const TS = SCALE; // thế giới v3 phóng ×1,6 (terrain.js) — toạ độ cũ × TS, khớp terrain.CLEARINGS
export const HALLS = [
  { id: 'trach', region: 'lichduong', name: 'Sảnh Trạch Nhật', verb: 'Chọn ngày cho khách', world: { x: 735 * TS, z: -36 * TS } },
  { id: 'duongtrach', region: 'phongthuy', name: 'Sảnh Dương Trạch', verb: 'Xem nhà cho khách', world: { x: -806 * TS, z: 62 * TS } },
  { id: 'dieuhau', region: 'cungthong', name: 'Sảnh Điều Hậu', verb: 'Xem khí hậu lá số', world: { x: 480 * TS, z: 420 * TS } },
  { id: 'thuvien', region: 'thulau', name: 'Thư Lâu', verb: 'Đọc tầng thư hôm nay', world: { x: 0 * TS, z: -630 * TS } },
  { id: 'hophon', region: 'thanh', name: 'Bàn Hợp Hôn', verb: 'Xem hợp hôn (án chung)', world: { x: -48, z: 8 } },
  { id: 'tuvi', region: 'trichthien', name: 'Sảnh Tử Vi', verb: 'An sao Tử Vi', world: { x: -567 * TS, z: 503 * TS } },
  { id: 'tuongphap', region: 'manh', name: 'Sảnh Tượng Pháp', verb: 'Đọc tượng Manh phái', world: { x: 654 * TS, z: -441 * TS } },
  { id: 'cachcuc', region: 'tubinh', name: 'Sảnh Cách Cục', verb: 'Định cách cục', world: { x: -521 * TS, z: -538 * TS } },
];
// v4 (thành ×10): sảnh nghề dời VÀO THÀNH — tâm 8 khu Ngoại Thành (citylayout.landmarks kind 'hall'); bàn đặt trước cửa sảnh
{ const LM = new Map(LAYOUT.landmarks().map((l) => [l.id, l])); for (const h of HALLS) { const l = LM.get(h.id); if (l?.door) { const fx = l.door.x - l.x, fz = l.door.z - l.z, n = Math.hypot(fx, fz) || 1; h.world = { x: l.door.x + (fx / n) * 4, z: l.door.z + (fz / n) * 4 }; h.region = 'thanh'; h.hall = l; } } }
for (const h of HALLS) {
  const t = toTile(h.world.x, h.world.z);
  ALL_STATIONS.push({ ...h, kind: 'desk', block: [], spot: { x: t.x, y: t.y + 1.6 }, label: t });
}

// ---------------------------------------------------------------------------
// Nhãn địa danh thế giới mở — cùng khuôn với HALLS: name + world (toạ độ mét).
// landmarks.js đặt mô hình + biển tên đúng theo toạ độ này (một nguồn duy nhất,
// không lệch nhau). Thuần nhãn, KHÔNG đẩy vào ALL_STATIONS: trạm bấm-được phải
// liệt kê trong features.js › ALL (hasStation) — đẩy trạm lạ vào chỉ tạo trạm
// ảo mở bảng lỗi. Người chơi biết chỗ qua biển tên 3D tại điểm này.
// ---------------------------------------------------------------------------
export const PLACES = [
  { id: 'amvancoc', name: 'Am Vân Cốc', world: { x: -56, z: -163 } }, // sườn Hậu Sơn, cạnh quần thể điện (0,-116)
  { id: 'laotung', name: 'Lão Tùng', world: { x: 10.5, z: 72.2 } }, // gác cổng Sơn Môn (trước trụ phải ngoài, tránh hẳn hành lang vòm phải x ∈ [5,0..8,2]; cách GATE_SM 11,6 m < 16 m)
];

// ---------------------------------------------------------------------------
// QUẬN ĐẢO BAY «THIÊN BÀN» — phần TRUY CẬP (docs/GAME-TROI-THIET-KE.md §3). Toạ độ 9 đảo +
// nền bát giác + cầu vân nằm ở terrain.js › SKY_DISTRICT / registerSkyDistrict (nguồn duy
// nhất §5.1, thợ terrain); ở đây chỉ giữ điểm đáp Vân Thang và spot lên/xuống.
// ---------------------------------------------------------------------------
/** Điểm đáp «Thăng thiên» trên đảo chủ: trước Nam Môn, cách cổng ≥ 20 m (bài học camera heaven.js:53-55). */
export const SKY_ARRIVE = { x: 0, z: 205, y: SKY_Y };

// ---------------------------------------------------------------------------
// ĐIỆN VÀO ĐƯỢC (docs/GAME-V2-THIET-KE.md §S4–S5): không gian trong điện đặt ở rìa Đông ngoài bản đồ
// (trên biển mây — ra khỏi sàn là chạm nước). Cửa ngoài thế giới «door», lối ra trong điện «exit».
// Toạ độ mét; tâm điện = origin, lối vào ở phía +z, bàn thờ phía −z.
// ---------------------------------------------------------------------------
const RX = ROOM_X0; // dải phòng (terrain.js) — điện thờ ở hàng z = 0, phòng lưới rooms.js ở z ≤ −230
export const ROOMS = [
  { id: 'chinhdien', name: 'Chính Điện Tam Thanh', region: 'thanh', door: { x: 0, z: -84 }, origin: { x: RX + 245, z: 0 }, w: 34, d: 28, h: 14,
    deities: [['deity_lingbao', -6.5], ['deity_yuanshi', 0], ['deity_daode', 6.5]], npc: 'que' },
  { id: 'vanxuong', name: 'Văn Xương Các', region: 'thulau', door: { x: 0 * TS, z: -652 * TS }, origin: { x: RX + 345, z: 0 }, w: 24, d: 20, h: 12, deities: [['deity_wenchang', 0]], master: 'vanxuong' },
  { id: 'daumau', name: 'Đẩu Mẫu Điện', region: 'trichthien', door: { x: -566 * TS, z: 566 * TS }, origin: { x: RX + 445, z: 0 }, w: 24, d: 20, h: 12, deities: [['deity_doumu', 0]], master: 'tuvi' },
  { id: 'laoquan', name: 'Lão Quân Điện', region: 'tubinh', door: { x: -564 * TS, z: -510 * TS }, origin: { x: RX + 545, z: 0 }, w: 24, d: 20, h: 12, deities: [['deity_daode', 0]], master: 'duocvuong' },
  // Sơn Môn: cửa trước mặt hai điện phụ (sect.js) — Tây: hành lang đại vận; Đông: Thái Tuế (web, iOS tắt)
  { id: 'vanmenh', name: 'Vận Mệnh Các', region: 'thanh', door: { x: -38.6, z: -40 }, origin: { x: RX + 645, z: 0 }, w: 20, d: 72, h: 11, deities: [], kind: 'vanmenh' },
  // phải nằm trong biên server (protocol.WORLD_TILES theo ROOM_X1); cách Lão Quân Điện và Vận Mệnh Các
  // để các điện không chồng hình lên nhau.
  { id: 'thaitue', name: 'Thái Tuế Điện', region: 'thanh', door: { x: 38.6, z: -40 }, origin: { x: RX + 595, z: 0 }, w: 28, d: 24, h: 13, deities: [], kind: 'thaitue' },
];
// Vận Mệnh Các: bia tổng quan ở lối vào + 9 cổng đại vận dọc lối giữa (vanmenh.js › VAN_GATES)
export const VAN_GATE_Z = (i) => 25 - i * 6; // toạ độ z cổng i so với tâm điện (cổng 9 ở −23, trước bàn lễ)
export const VAN_STELE = { x: -5.5, z: 29.5 };
// v4: cửa ba điện Văn Xương / Đẩu Mẫu / Lão Quân = cửa đền tương ứng ở Phố Thầy Bói Nội Thành (citylayout.landmarks)
{ const LM = new Map(LAYOUT.landmarks().map((l) => [l.id, l])); for (const r of ROOMS) { const l = LM.get(r.id); if (l?.door) { r.door = { x: l.door.x, z: l.door.z }; r.region = 'thanh'; } } }
export const roomAt = (x, z) => ROOMS.find((r) => Math.abs(x - r.origin.x) <= r.w / 2 + 1 && Math.abs(z - r.origin.z) <= r.d / 2 + 1) || roomAtDyn(x, z);
for (const r of ROOMS) {
  const inside = toTile(r.origin.x, r.origin.z + r.d / 2 - 3.2);
  const exitW = { x: r.origin.x, z: r.origin.z + r.d / 2 - 1.2 };
  const doorT = toTile(r.door.x, r.door.z);
  ALL_STATIONS.push({ id: `door_${r.id}`, kind: 'door', room: r.id, name: r.name, verb: `Vào ${r.name}`, block: [], world: r.door, spot: { x: doorT.x, y: doorT.y + 1.2 }, label: doorT, to: inside });
  ALL_STATIONS.push({ id: `exit_${r.id}`, kind: 'exit', room: r.id, name: 'Cửa điện', verb: 'Ra khỏi điện', block: [], world: exitW, spot: toTile(exitW.x, exitW.z), label: toTile(exitW.x, exitW.z), to: { x: doorT.x, y: doorT.y + 2.2 } });
  if (r.npc === 'que') { const q = { x: r.origin.x - r.w / 2 + 8.5, z: r.origin.z + 1 }; ALL_STATIONS.push({ id: 'que', kind: 'desk', room: r.id, name: 'Thầy Giải Quẻ', verb: 'Xin thầy gieo quẻ', block: [], world: q, spot: toTile(q.x + 1.4, q.z), label: toTile(q.x, q.z) }); }
  // v4 (G4): ba điện trước chỉ có tượng → thêm thầy ngồi bàn, chat AI theo lá số (fortune-npc.js MASTERS[r.master])
  if (r.master) { const q = { x: r.origin.x - r.w / 2 + 6.5, z: r.origin.z + 1 }; ALL_STATIONS.push({ id: `m_${r.id}`, kind: 'desk', room: r.id, name: MASTERS[r.master].name, verb: `Hỏi ${MASTERS[r.master].name}`, block: [], world: q, spot: toTile(q.x + 1.4, q.z), label: toTile(q.x, q.z) }); }
  if (r.kind === 'vanmenh') {
    const b = { x: r.origin.x + VAN_STELE.x, z: r.origin.z + VAN_STELE.z };
    ALL_STATIONS.push({ id: 'vanbia', kind: 'van', room: r.id, name: 'Bia Vận Mệnh', verb: 'Đọc bia quỹ tích đời', block: [], world: b, spot: toTile(b.x + 1.6, b.z + 0.4), label: toTile(b.x, b.z) });
    for (let i = 0; i < 9; i++) {
      const gz = { x: r.origin.x, z: r.origin.z + VAN_GATE_Z(i) };
      ALL_STATIONS.push({ id: `van${i}`, kind: 'van', slot: i, room: r.id, name: `Cổng Đại Vận ${i + 1}`, verb: 'Bước vào thập kỷ này', block: [], world: gz, spot: toTile(gz.x, gz.z + 1.5), label: toTile(gz.x, gz.z) });
    }
  }
  if (r.kind === 'thaitue') {
    const q = { x: r.origin.x, z: r.origin.z - 2.2 };
    ALL_STATIONS.push({ id: 'thaitue', kind: 'van', room: r.id, name: 'Bàn Lễ Thái Tuế', verb: 'Xem Thái Tuế năm nay', block: [], world: q, spot: toTile(q.x, q.z), label: toTile(q.x, q.z - 4) });
  }
}

// ---------------------------------------------------------------------------
// CỬA TRONG THÀNH (homes.js) + PHÒNG LƯỚI (rooms.js): trạm ẢO (không nằm trong STATIONS — hơn 2.000
// cửa): nearestStation / stationAt / stationById tra theo homes.js / rooms.js.
//   door:<i>   cửa vào phòng (cửa hàng, nhà rao bán / nhà riêng, điện)    → kind 'door'
//   knock:<i>  nhà dân đóng cửa — gõ cửa                                   → kind 'knock'
//   exit:<key> lối ra phòng, về đúng cửa ngoài phố                         → kind 'exit'
//   spot:<key>|<id>  điểm tương tác trong phòng (hàng, chủ tiệm, đồ nhà)  → kind 'spot'
// ---------------------------------------------------------------------------
const VIRT = new Map();
let doorVerbHook = null;
/** main.js đặt: nhãn cửa nhà riêng theo trạng thái máy chủ (rao bán / của bạn / nhà người khác) */
export function setDoorVerbHook(fn) { doorVerbHook = fn; }
function doorStation(e) {
  const id = e.kind === 'knock' ? `knock:${e.i}` : `door:${e.i}`;
  if (!VIRT.has(id)) {
    const t = toTile(e.door.x, e.door.z), base = { id, name: e.name, block: [], world: e.door, spot: t, label: t, enter: e };
    if (e.kind === 'knock') VIRT.set(id, { ...base, kind: 'knock', verb: `Gõ cửa ${e.name}` });
    else if (e.kind === 'fortune') VIRT.set(id, { ...base, kind: 'fortune', master: e.master, verb: `Xem bói · ${MASTERS[e.master]?.name || e.name}` }); // v4: quầy Phố Thầy Bói — mở thẳng khung chat
    else {
      const r = roomByKey(e.key), inn = insideOf(r);
      VIRT.set(id, { ...base, kind: 'door', room: e.key, home: e.kind !== 'temple', to: toTile(inn.x, inn.z),
        get verb() { return (e.kind === 'est' && doorVerbHook?.(e)) || (e.kind === 'est' ? `Xem nhà rao bán · ${e.name}` : `Vào ${e.name}`); } });
    }
  }
  return VIRT.get(id);
}
function exitStation(key) {
  const id = `exit:${key}`;
  if (!VIRT.has(id)) {
    const r = roomByKey(key); if (!r) return null;
    const e = doorOfRoom(key), w = exitOf(r), t = toTile(w.x, w.z);
    const out = e ? toTile(e.back.x, e.back.z) : START;
    VIRT.set(id, { id, kind: 'exit', room: key, name: r.title, verb: r.kind === 'temple' ? `Ra khỏi ${r.title}` : 'Ra phố', block: [], world: w, spot: t, label: t, to: out, home: r.kind !== 'temple' });
  }
  return VIRT.get(id);
}
const SPOT_ST = new WeakMap();
function spotStation(key, s) {
  if (!SPOT_ST.has(s)) { const t = toTile(s.x, s.z); SPOT_ST.set(s, { id: `spot:${key}|${s.id}`, kind: 'spot', room: key, data: s, name: s.name, verb: s.verb, block: [], world: { x: s.x, z: s.z }, spot: t, label: t }); }
  return SPOT_ST.get(s);
}
/** Trạm ảo trong phòng lưới tại (x, z) mét: điểm tương tác gần nhất hoặc lối ra */
function roomStationNear(x, z, exitR = 1.4) {
  const r = roomAtDyn(x, z); if (!r) return undefined;
  const s = spotNear(x, z);
  const ex = exitOf(r), de = Math.hypot(ex.x - x, ex.z - z);
  if (s && Math.hypot(s.x - x, s.z - z) <= de) return spotStation(r.key, s);
  if (de <= exitR) return exitStation(r.key);
  return s ? spotStation(r.key, s) : null;
}
const U_TILE = 1.6;
const tileW = (p) => ({ x: (p.x - 10) * U_TILE, z: (p.y - 7) * U_TILE });

// Gian bật theo bản build (iOS tắt gian bói). Vật cản vẫn tính đủ mọi công trình.
export const STATIONS = ALL_STATIONS
  .filter((s) => hasStation(s.id))
  .map((s) => (s.id === 'huong' ? { ...s, name: TEXT.huong, verb: TEXT.huongVerb } : s));

export const START = toTile(START_M.x, START_M.z);
// chỗ đứng của mọi trạm / cửa: phần lấp đặc công trình lớn chừa trống bán kính 3,5 m (vẫn tới được — cửa điện phụ nằm trong hốc hiên sâu ~3 m)
for (const s of ALL_STATIONS) if (s.spot) reserveClear((s.spot.x - 10) * 1.6, (s.spot.y - 7) * 1.6, 3.5);

export function stationById(id) {
  if (id.startsWith('door:') || id.startsWith('knock:')) { const e = enterables()[Number(id.slice(id.indexOf(':') + 1))]; return e ? doorStation(e) : null; }
  if (id.startsWith('exit:')) return exitStation(id.slice(5));
  if (id.startsWith('spot:')) { const [key, sid] = id.slice(5).split('|'); const s = roomSpots(key).find((q) => q.id === sid); return s ? spotStation(key, s) : null; }
  return STATIONS.find((s) => s.id === id) || null;
}

// ---------------------------------------------------------------------------
// NPC-AI G2 · BARK TRẠM — KHÔNG còn map trạm→pool ở đây (audit F1 dọn helper
// chết: barkPoolOfStation/STATION_BARK_POOL từng trỏ 8/9 id pool không tồn tại
// và không có consumer nào gọi). Một đường duy nhất: pool bark nằm trong
// bark-pool.js, consumer (stations.js, render3d.js) gọi pickBark(poolId,
// dayKey) trực tiếp theo id pool — trạm câm khi pool thiếu (§05.3).
// ---------------------------------------------------------------------------

// Toạ độ ô ↔ mét thế giới
const U = 1.6;
export const tileToWorld = (x, y) => ({ x: (x - 10) * U, z: (y - 7) * U });
export const worldToTile = (X, Z) => ({ x: X / U + 10, y: Z / U + 7 });

const elevOf = (from) => (from && Number.isFinite(from.phys?.y3) ? from.phys.y3 : (from && Number.isFinite(from.y3) ? from.y3 : null));

function baseGroundAt(x, z) {
  const h = heightAt(x, z);
  const p0 = platformTop(x, z, h);
  const b0 = p0 != null ? Math.max(h, p0) : h;
  const p1 = platformTop(x, z, b0);
  return p1 != null ? Math.max(b0, p1) : b0;
}

// from (tuỳ chọn, toạ độ ô) để xét độ dốc khi đi trên địa hình và cao độ 3D.
export function blockedAt(x, y, from = null) {
  const w = tileToWorld(x, y);
  const elev = elevOf(from);
  if (blocked3D(w.x, w.z, elev)) return true; // luôn xét vật cản 3D đúng cao độ (tầng nhà, đảo bay, cầu, NPC) trước mọi nền
  if (blocked2D(w.x, w.z, elev)) {
    if (elev == null) return true;
    const top2 = tallTopAt(w.x, w.z) ?? (baseGroundAt(w.x, w.z) + 3.5);
    if (top2 > elev + 0.65) return true; // vật cản 2D mặt đất chỉ chặn khi đỉnh thật vượt cao độ đứng + tầm bước 0,65 m
  }
  const pt = platformTop(w.x, w.z, elev);
  if (pt != null) {
    if (elev != null && pt > elev + 0.65) return true; // thềm / vách bậc cao quá tầm bước 0,65 m
    return false;
  }
  if (elev != null && elev > heightAt(w.x, w.z) + 3.0) return true; // khoảng không trên đảo bay / mép vực cao > 3 m
  const f = from ? tileToWorld(from.x, from.y) : null;
  return !walkable(w.x, w.z, f?.x, f?.z);
}

// đi thẳng được từ a tới b? (lấy mẫu mỗi 0,2 ô, giữ cao độ người qua từng bước)
function clearLine(a, b, elev = null) {
  const d = Math.hypot(b.x - a.x, b.y - a.y), n = Math.max(1, Math.ceil(d / 0.2));
  let curY = elev != null ? elev : elevOf(a);
  let prev = curY != null ? { x: a.x, y: a.y, y3: curY } : a;
  for (let k = 1; k <= n; k++) {
    const px = a.x + (b.x - a.x) * (k / n), py = a.y + (b.y - a.y) * (k / n);
    if (blockedAt(px, py, prev)) return false;
    if (curY != null) {
      const w = tileToWorld(px, py);
      const pt = platformTop(w.x, w.z, curY);
      if (pt != null) curY = pt;
      else { const h = heightAt(w.x, w.z); if (Math.abs(h - curY) <= 3.0) curY = h; }
    }
    prev = curY != null ? { x: px, y: py, y3: curY } : { x: px, y: py };
  }
  return true;
}

// điểm trống gần nhất quanh (x, y) — bấm vào công trình thì đi tới chân nó
function nearestFreePoint(x, y, elev = null) {
  const ref = elev != null ? { x, y, y3: elev } : null;
  if (!blockedAt(x, y, ref)) return { x, y };
  for (let r = 0.5; r <= 10; r += 0.5) for (let k = 0; k < 24; k++) {
    const a = (k / 24) * Math.PI * 2, p = { x: x + Math.cos(a) * r, y: y + Math.sin(a) * r };
    if (!blockedAt(p.x, p.y, elev != null ? { x: p.x, y: p.y, y3: elev } : null)) return p;
  }
  return null;
}

const STEP = 0.5;      // ô A* = nửa ô (0,8 m)
const MAX_NODES = 60000;

/**
 * Đường đi từ from tới to (toạ độ ô) → danh sách điểm. Rỗng = không tới được.
 * A* 8 hướng (không cắt góc) trong khung bao hai điểm + lề 40 ô.
 */
export function findPath(from, to) {
  const elev = elevOf(from);
  const goal = nearestFreePoint(to.x, to.y, elev);
  if (!goal) return [];
  if (clearLine(from, goal, elev)) return [{ x: goal.x, y: goal.y }];
  // đích rất xa (sảnh nghề ngoài thế giới): đi thẳng, gặp núi / nước thì dừng — đi xa dùng trạm đi nhanh
  if (Math.hypot(goal.x - from.x, goal.y - from.y) > 150) return [{ x: goal.x, y: goal.y }];
  const pad = 40;
  const x0 = Math.min(from.x, goal.x) - pad, y0 = Math.min(from.y, goal.y) - pad;
  const W = Math.ceil((Math.abs(goal.x - from.x) + 2 * pad) / STEP) + 1, H = Math.ceil((Math.abs(goal.y - from.y) + 2 * pad) / STEP) + 1;
  const px = (i) => x0 + i * STEP, py = (j) => y0 + j * STEP;
  const si = Math.round((from.x - x0) / STEP), sj = Math.round((from.y - y0) / STEP);
  const gi = Math.round((goal.x - x0) / STEP), gj = Math.round((goal.y - y0) / STEP);
  const N = W * H, g = new Float32Array(N).fill(Infinity), f = new Float32Array(N), came = new Int32Array(N).fill(-1);
  const state = new Uint8Array(N); // 0 chưa xét · 1 trống · 2 chặn · 3 đã đóng
  const free = (i, j) => {
    if (i < 0 || j < 0 || i >= W || j >= H) return false;
    const k = j * W + i;
    if (!state[k]) {
      const tx = px(i), ty = py(j);
      state[k] = blockedAt(tx, ty, elev != null ? { x: tx, y: ty, y3: elev } : null) ? 2 : 1;
    }
    return state[k] !== 2;
  };
  const heap = [];
  const push = (k) => { heap.push(k); let i = heap.length - 1; while (i) { const p = (i - 1) >> 1; if (f[heap[p]] <= f[heap[i]]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const pop = () => {
    const top = heap[0], last = heap.pop();
    if (heap.length) {
      heap[0] = last; let i = 0;
      for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < heap.length && f[heap[l]] < f[heap[m]]) m = l; if (r < heap.length && f[heap[r]] < f[heap[m]]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; }
    }
    return top;
  };
  const hOf = (i, j) => { const dx = Math.abs(i - gi), dy = Math.abs(j - gj); return Math.max(dx, dy) + 0.414 * Math.min(dx, dy); };
  const s0 = sj * W + si; g[s0] = 0; f[s0] = hOf(si, sj); push(s0);
  const dirs = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]];
  let found = -1, seen = 0;
  while (heap.length && seen < MAX_NODES) {
    const k = pop(); if (state[k] === 3) continue;
    state[k] = 3; seen++;
    const i = k % W, j = (k - i) / W;
    if (Math.abs(i - gi) <= 1 && Math.abs(j - gj) <= 1) { found = k; break; }
    for (const [di, dj, c] of dirs) {
      const ni = i + di, nj = j + dj;
      if (!free(ni, nj)) continue;
      if (di && dj && (!free(i + di, j) || !free(i, j + dj))) continue;
      const nk = nj * W + ni; if (state[nk] === 3) continue;
      const ng = g[k] + c;
      if (ng < g[nk]) { g[nk] = ng; came[nk] = k; f[nk] = ng + hOf(ni, nj); push(nk); }
    }
  }
  if (found < 0) return [];
  const pts = [];
  for (let k = found; k >= 0 && k !== s0; k = came[k]) { const i = k % W; pts.unshift({ x: px(i), y: py((k - i) / W) }); }
  pts.push({ x: goal.x, y: goal.y });
  // rút gọn: từ mỗi điểm nhảy tới điểm xa nhất còn nhìn thẳng thấy
  const out = []; let cur = from, idx = 0;
  while (idx < pts.length) {
    let best = idx;
    for (let k = pts.length - 1; k > idx; k--) if (clearLine(cur, pts[k], elev)) { best = k; break; }
    out.push(pts[best]); cur = pts[best]; idx = best + 1;
  }
  return out;
}

// Gian nằm tại điểm click (theo vùng chặn hoặc chỗ đứng).
export function stationAt(x, y, worldY = null) {
  for (const st of STATIONS) {
    for (const b of st.block) if (x >= b.c && x < b.c + b.w && y >= b.r - 0.6 && y < b.r + b.h) return st;
    if (Math.hypot(x - st.spot.x, y - st.spot.y) < 0.6) return st;
  }
  const w = tileW({ x, y });
  // trong phòng lưới: bấm sát một món / quầy → đi tới điểm tương tác đó
  if (roomAtDyn(w.x, w.z)) { const s = spotNear(w.x, w.z, 1.0); const r = roomAtDyn(w.x, w.z); return s ? spotStation(r.key, s) : null; }
  { const os = openSpotNear(w.x, w.z, 1.0, (s) => floorMatch(s, s.x, s.z, worldY)); if (os) return spotStation(os.key, os.s); }
  // bấm vào một ngôi nhà (hoặc ngay cửa) → đi tới cửa nhà đó
  const e = houseAt(w.x, w.z) || doorNear(w.x, w.z, 1.2);
  return e ? doorStation(e) : null;
}

// ---------------------------------------------------------------------------
// TRẠM THEO TẦNG (GAME-TROI-THIET-KE §5.7): station/spot khai floorY (mét, mặc định
// = mặt nền trạm đứng, probe sát terrain nên nền đảo bay bị bỏ qua). nearestStation
// chỉ match khi |cao độ người − floorY| < 30 → người trên đảo (y 460) không mở nhầm
// trạm quán / bảng hiệu / cửa nhà dưới đảo chủ; người dưới sân không dính spot đảo.
// ---------------------------------------------------------------------------
const ST_FLOORS = new Map();
function stationFloorOf(ref, x, z) {
  if (ref.floorY != null) return ref.floorY;
  // Chỉ cache cao độ địa hình tĩnh; luôn tra platformTop động để không giữ nhầm heightAt khi nền đăng ký sau.
  const key = `${Math.round(x)},${Math.round(z)}`;
  let h = ST_FLOORS.get(key);
  if (h == null) { h = heightAt(x, z); ST_FLOORS.set(key, h); }
  return platformTop(x, z, h + 1) ?? h;
}
/** worldY: cao độ người (mét, null = không lọc — hành vi cũ 2D). floorTol cho phép lọc từng tầng biệt phủ/tháp (~1,55 m). */
const floorMatch = (ref, x, z, worldY) => worldY == null || Math.abs(worldY - stationFloorOf(ref, x, z)) < (ref.floorTol ?? 30);

export function nearestStation(pos, maxDist = 1.5, worldY = null) {
  let best = null, bd = maxDist;
  for (const st of STATIONS) {
    const d = Math.hypot(pos.x - st.spot.x, pos.y - st.spot.y);
    if (d <= bd && floorMatch(st, (st.spot.x - 10) * 1.6, (st.spot.y - 7) * 1.6, worldY)) { bd = d; best = st; }
  }
  if (best) return best;
  const w = tileW(pos);
  const inRoom = roomStationNear(w.x, w.z);
  if (inRoom !== undefined) return inRoom;
  // biệt phủ / biệt thự / tháp nhiều tầng: lọc theo cao độ trước khi chọn điểm gần nhất
  { const os = openSpotNear(w.x, w.z, 1.6, (s) => floorMatch(s, s.x, s.z, worldY)); if (os) return spotStation(os.key, os.s); }
  // cửa nhà gần nhất (≤ 2,1 m)
  const e = doorNear(w.x, w.z, 2.1);
  return e ? doorStation(e) : null;
}

// LỐI LÊN / XUỐNG QUẬN ĐẢO BAY (§3 · §5.8, khuôn setOpenSpots heaven.js:69-72): «Vân Thang»
// trong sân quán (dò ô trống bằng lưới va chạm — bài học Thiên Thê heaven.js:19-21) và
// «Hạ giới» trước Nam Môn đảo chủ. Cuối file: worldToTile/tileToWorld/blockedAt đã khai báo hết.
export const SKY_UP = (() => {
  let up = { x: -72, z: -18 };
  const t = worldToTile(up.x, up.z);
  if (blockedAt(t.x, t.y)) { const free = nearestFreePoint(t.x, t.y); if (free) up = tileToWorld(free.x, free.y); }
  return up;
})();
setOpenSpots('sky', [
  { id: 'down', kind: 'sky', name: 'Nam Môn Thiên Bàn', verb: 'Hạ giới · về Sơn Môn', x: 0, z: 245, r: 2.6, floorY: SKY_Y },
  { id: 'up', kind: 'sky', name: 'Vân Thang', verb: 'Bước lên vân thang · Thiên Bàn Đảo', x: SKY_UP.x, z: SKY_UP.z + 1, r: 3 }, // floorY mặc định = terrain probe (đảo bay bị bỏ qua)
]);
