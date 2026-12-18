// ============================================================================
//  ĐẠO DIỄN VA CHẠM — impact-surface.js · MẶT ĐẤT & CHẤT NỀN (thuần JS — không THREE, không DOM).
//  · impactSurfaceAt(x, z, y): nhận nền dưới một điểm — nước → gỗ (sàn phòng Đông) → đá lát (sân Sơn Môn, nền /
//    cầu / bậc, trong thành) → cát (bờ) → tuyết / đá / đất / cỏ (terrain-mesh.groundAt) + pháp tuyến, độ dốc.
//    Mở rộng groundKindAt của fx-juice.js (chỉ trả 5 nền, không biết cát / đá lát / nước).
//  · wallKindAt(x, z, y): chất của thứ bị đâm (tường / đồ / NPC / bậc đất) — obstacles.js không giữ vật liệu nên
//    suy theo vùng: đứng trên sàn gỗ → đồ gỗ; công trình khác → đá; chỉ địa hình chặn → theo nền.
//  · meshHeightAt(x, z, seg): CAO ĐỘ LƯỚI ĐỊA HÌNH THẬT đang vẽ (world3d.js › chunkData: nội suy 2 tam giác của ô
//    lưới near) — decal và mảnh vỡ bám mặt đất ĐANG THẤY, không bám hàm heightAt (lệch tới 10–20 cm nơi cong).
//    Node test so từng giá trị với chunkData thật.
// ============================================================================
import * as T from '../terrain.js';
import { CHUNK, groundAt, ROAD_RES } from '../terrain-mesh.js';
import { roadField, makeRoadSampler } from '../roads.js';
import { platformTop, actorAt, blockedByBuilding } from '../obstacles.js';
import { inCourt } from '../court.js';
import { waterHere } from '../motion.js';

/** số ô của chunk near theo mức đồ hoạ — phải bằng world3d.js QUALITY[q].segNear (test quét nguồn kiểm) */
export const SEG_NEAR = { low: 48, mid: 72, high: 96 };

// ---------------------------------------------------------------- đường / vỉa hè đá lát
// Đất trong thành KHÔNG phải lúc nào cũng đá lát: shader nền (world3d.js terrainMat) chỉ lót đá trên LÒNG ĐƯỜNG
// (rawS < ~0,1 m) và VỈA HÈ trong thành (rawS < 2,05 m); chỗ khác để cỏ / đất theo splat. Dùng ĐÚNG trường đường
// roadField (world3d dựng một lần, cache trong roads.js → ở đây chỉ tra bảng). Trả true nếu (x, z) đang lát đá.
let roadAt = null;
export function pavedAt(x, z) {
  if (!roadAt) roadAt = makeRoadSampler(roadField(ROAD_RES));                          // cùng độ phân giải với texture uField của shader
  const raw = roadAt(x, z);                                                           // khoảng cách có dấu tới mép lòng đường (m)
  if (raw < 0.2) return true;                                                         // lòng đường (lát đá trong lẫn ngoài thành)
  return raw < 1.9 && T.cityOctDist(x, z) < -2;                                       // vỉa hè: chỉ trong thành (inCity > 0,5 của shader)
}

const GA = new Float32Array(7);
export const SURFACES_SOFT = { grass: 1, dirt: 1, sand: 1, snow: 1 };

/** Bản ghi nền dùng lại. */
export function makeSurface() {
  return { kind: 'grass', x: 0, y: 0, z: 0, nx: 0, ny: 1, nz: 0, slope: 0, flat: false, platform: false, water: null, ground: 0 };
}

// ---------------------------------------------------------------- lưới địa hình thật
// chunkData: nút (i, j) tại x = −HALF + i·s, z = −HALF + j·s (s = CHUNK / seg), sân Sơn Môn hạ 8 cm;
// ô (i, j) có a = (i, j) · b = (i+1, j) · c = (i, j+1) · d = (i+1, j+1) → tam giác (a, c, b) và (b, c, d):
// đường chéo chạy b–c, tức fx + fz = 1.
const nodeY = (x, z) => { const h = T.heightAt(x, z); return inCourt(x, z) ? h - 0.08 : h; };
let cS = 0, cI = 0x7fffffff, cJ = 0x7fffffff, c0 = 0, c1 = 0, c2 = 0, c3 = 0;   // bộ đệm 4 nút của ô vừa tra
function cellNodes(i, j, s) {
  const x0 = -T.HALF + i * s, z0 = -T.HALF + j * s;
  c0 = nodeY(x0, z0); c1 = nodeY(x0 + s, z0); c2 = nodeY(x0, z0 + s); c3 = nodeY(x0 + s, z0 + s);
  cI = i; cJ = j; cS = s;
}
/** Cao độ lưới địa hình tại (x, z) khi chunk gần người chơi có seg ô — chính xác theo tam giác đang vẽ. */
export function meshHeightAt(x, z, seg) {
  const s = CHUNK / seg, gx = (x + T.HALF) / s, gz = (z + T.HALF) / s;
  const i = Math.floor(gx), j = Math.floor(gz);
  if (i !== cI || j !== cJ || s !== cS) cellNodes(i, j, s);
  const fx = gx - i, fz = gz - j;
  if (fx + fz <= 1) return c0 + (c1 - c0) * fx + (c2 - c0) * fz;
  const A = c3 - c1 - c2;
  return A + (2 * c1 + c2 - c3) * fx + (2 * c2 + c1 - c3) * fz;
}
/**
 * 9 nút lưới phủ decal (bán kính half, mét) để shader bám lưới: out[0..8] = cao độ 3×3 nút TRỪ cao độ tâm cy,
 * out[9..10] = toạ độ nút (0,0) so với tâm, out[11] = cỡ ô. Decal phải gọn trong 2 ô theo mỗi trục.
 */
export function decalNodes(cx, cz, half, seg, cy, out) {
  const s = CHUNK / seg;
  const i0 = Math.floor((cx - half + T.HALF) / s), j0 = Math.floor((cz - half + T.HALF) / s);
  for (let b = 0; b < 3; b++) for (let a = 0; a < 3; a++) out[b * 3 + a] = nodeY(-T.HALF + (i0 + a) * s, -T.HALF + (j0 + b) * s) - cy;
  out[9] = -T.HALF + i0 * s - cx; out[10] = -T.HALF + j0 * s - cz; out[11] = s;
  return out;
}

/** Nền người đang đứng: [loại, phẳng?]. Dùng chung cho nhận nền và cho vật rơi biết đáp vào đâu. */
function baseKind(x, z, y) {
  const th = T.heightAt(x, z);
  if (inCourt(x, z) && Math.abs(y) < 0.35) return ['stone', true];
  const pt = platformTop(x, z, y);
  if (pt != null && pt > th + 0.3 && Math.abs(pt - y) < 0.8) return [x > T.ROOM_X0 - 40 ? 'wood' : 'stone', true];
  return ['terrain', false];
}

/** Nhận nền tại điểm (x, z) với cao độ chân y. Trả out (dùng lại — không cấp phát). */
export function impactSurfaceAt(x, z, y, out, wh = undefined) {
  out.x = x; out.z = z; out.y = y; out.nx = 0; out.ny = 1; out.nz = 0; out.slope = 0; out.flat = false; out.platform = false; out.water = null;
  const w = wh === undefined ? waterHere(x, z, y) : wh;
  if (w && y <= w.level + 0.35) { out.kind = 'water'; out.y = w.level; out.flat = true; out.water = w; return out; }
  const th = T.heightAt(x, z);
  const bk = baseKind(x, z, y);
  if (bk[1]) { out.kind = bk[0]; out.y = y; out.flat = true; out.platform = true; out.ground = y; return out; }
  const e = 0.6, hx = (T.heightAt(x + e, z) - T.heightAt(x - e, z)) / (2 * e), hz = (T.heightAt(x, z + e) - T.heightAt(x, z - e)) / (2 * e);
  const n = Math.hypot(hx, 1, hz);
  out.nx = -hx / n; out.ny = 1 / n; out.nz = -hz / n; out.slope = Math.hypot(hx, hz); out.ground = th;
  if (th < T.WATER + 1.4) { out.kind = 'sand'; return out; }                      // bờ sông / bãi
  if (out.slope < 0.35 && pavedAt(x, z)) { out.kind = 'stone'; return out; }       // lòng đường / vỉa hè: lát đá (còn trong thành vẫn có bãi cỏ)
  groundAt(x, z, th, out.slope, GA);                                               // → [cỏ, đất, đá, tuyết, tông…]
  out.kind = GA[3] > 0.5 ? 'snow' : GA[2] > 0.4 ? 'rock' : GA[1] > GA[0] ? 'dirt' : 'grass';
  return out;
}

/**
 * Chất của thứ bị đâm tại điểm chạm (x, z; cao độ chân y). standKind = nền dưới chân người.
 * NPC → 'actor' · chỉ do địa hình dốc đứng chặn → nền tại chỗ chạm · đứng trên sàn gỗ → 'wood' · còn lại → 'stone'.
 */
export function wallKindAt(x, z, y, standKind) {
  if (actorAt(x, z, 0.05, y + 1.0)) return 'actor';
  if (standKind === 'wood') return 'wood';
  if (!blockedByBuilding(x, z, y)) {                       // bậc / vách địa hình quá cao (rise > STEP_UP)
    const th = T.heightAt(x, z);
    if (th < T.WATER + 1.4) return 'sand';
    groundAt(x, z, th, 0.6, GA);
    return GA[3] > 0.5 ? 'snow' : GA[2] > 0.4 ? 'rock' : GA[1] > GA[0] ? 'dirt' : 'grass';
  }
  return 'stone';
}

/** Cao độ để mảnh vỡ / hạt đáp vào tại (x, z), rơi từ quanh cao độ y: nền phẳng → mặt nền; địa hình → lưới thật. */
export function restHeightAt(x, z, y, seg) {
  if (inCourt(x, z) && y > -0.3 && y < 0.6) return 0;                       // sân Sơn Môn lát đá ở y = 0
  const pt = platformTop(x, z, y);
  if (pt != null && pt > T.heightAt(x, z) + 0.3 && pt <= y + 0.05) return pt;
  return meshHeightAt(x, z, seg);
}
