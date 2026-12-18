// ============================================================================
//  DI CHUYỂN TỰ DO (thuần JS — main.js gọi mỗi khung, test Node dùng được):
//   · chạy nhanh (Shift, tốn thể lực) · nhảy (Space) + khinh công nhảy hai lần trên không · giữ Space khi rơi = lượn
//     (rơi chậm, lướt xa)
//   · NƯỚC (water.js, 2026-11-10): sâu 0,5–1,3 m → LỘI (chậm 0,6, không chạy); sâu hơn → BƠI: nổi nhấp nhô theo
//     mặt sóng (lò xo + cản, đầu nhô 1 m), vận tốc có quán tính so với nước, DÒNG CHẢY cuốn theo (bơi thường ngược
//     dòng giữa sông gần như đứng yên, gắng sức mới tiến), tốn thể lực; kiệt sức thì chỉ nổi trôi theo dòng, không
//     chìm. Lên bờ: bậc ≤ 1,4 m bước lên; kè 1,4–2,4 m phải đu người trèo (tốn 12 thể lực). Gầm cầu bơi qua được.
//   · LEO BÁM (thành viên VIP): đi vào tường / nhà / tháp / cây là tự đu bám leo lên, tới đỉnh thì bước lên mái;
//     đứng / đi trên mái, mặt thành; bước ra mép là rơi (lượn được). Vách núi dốc cũng leo được.
//   · ngự kiếm phi hành (F) do main.js giữ như cũ — ở đây chỉ xử lý khi không ngự kiếm.
//  Cao độ tuyệt đối người chơi: p.y3 (m). p.alt = y3 − mặt đất dưới chân (render3d / mạng dùng).
// ============================================================================
import * as T from './terrain.js';
import { platformTop, blocked2D, blocked3D, tallTopAt, inOpenZone, estateCeilingAt, estateTreadAt } from './obstacles.js';
import { inCourt, pondAt } from './court.js';
import { waterAt, waveHeight, waterTime } from './water.js';
import { clearanceAt } from './bridges.js';

export const G = 20, JUMP_V = 7.2, JUMP2_V = 8.4, GLIDE_FALL = 2.2, CLIMB_V = 3.2, STEP_UP = 0.65;
export const SPRINT = 1.9, GLIDE_SPEED = 2.1, STAMINA_MAX = 100;
export const WADE = { min: 0.5, max: 1.3, speed: 0.6 };   // lội: độ sâu (m), hệ số tốc độ
export const SWIM_V = 1.4, SWIM_SPRINT_V = 2.4;          // bơi so với nước (m/s): thường / gắng sức
export const FLOAT = 1.0, SHORE_STEP = 1.4, SHORE_HAUL = 2.4; // đầu nhô khỏi mặt nước; bậc bước lên bờ; kè đu trèo
export const SWIM = SWIM_V / 5.6;                          // (tương thích: tỉ lệ so với tốc độ đi bộ chuẩn)
// Ô va chạm mỏng nhất 0,2 m (nhỏ hơn bậc thang 0,247 m): không bỏ sót bậc khi chạy nhanh,
// đồng thời hỗ trợ tới 2,8 m/khung (ngựa/lượn/buff) mà không bị kẹp tốc độ âm thầm.
const MOVE_STEP = 0.2, MOVE_STEPS = 14;
const DIAG = [[Math.SQRT1_2, Math.SQRT1_2], [Math.SQRT1_2, -Math.SQRT1_2], [-Math.SQRT1_2, Math.SQRT1_2], [-Math.SQRT1_2, -Math.SQRT1_2]];

/** mặt đất (địa hình / nền / sân) tại (x, z) — y: cao độ người (bỏ qua mặt cầu cao hơn đầu khi ở dưới gầm) */
export function groundHeight(x, z, y = null) {
  const p = platformTop(x, z, y);
  if (inCourt(x, z)) { const pd = pondAt(x, z); if (pd && (p == null || p < pd.floor)) return pd.floor; return p ?? 0; } // lòng hồ sen dốc xuống
  return Math.max(T.heightAt(x, z), p ?? -1e9);
}
/** nước tại (x, z) với người ở cao độ y: null nếu khô hoặc đang đứng trên nền (cầu, bậc) cao hơn mặt nước;
 *  { level (mặt sóng lúc này), still (mực tĩnh), floor, depth, flow, kind } */
export function waterHere(x, z, y = null, t = waterTime()) {
  const w = waterAt(x, z); if (!w) return null;
  const floor = groundHeight(x, z, y);
  const amp = w.kind === 'river' || w.kind === 'lake' ? w.amp : w.amp * Math.min(1, w.depth / 1.5);
  const level = w.level + waveHeight(x, z, t, amp);
  if (floor >= level) return null;
  return { level, still: w.level, floor, depth: level - floor, flow: w.flow, kind: w.kind };
}
/** mực nước tại (x, z) hoặc null (tương thích cũ) */
export function waterLevelAt(x, z, y = null) { return waterHere(x, z, y)?.level ?? null; }
/** cao độ mặt đất gốc (bỏ qua nền trời sky = true và sàn treo / tầng trên) — mốc cho vật cản 2D chưa khai addTall */
function baseGroundHeight(x, z) {
  const h = T.heightAt(x, z);
  const p0 = platformTop(x, z, h);
  if (inCourt(x, z)) { const pd = pondAt(x, z); if (pd && (p0 == null || p0 < pd.floor)) return pd.floor; return p0 ?? 0; }
  const b0 = p0 != null ? Math.max(h, p0) : h;
  const p1 = platformTop(x, z, b0);
  return p1 != null ? Math.max(b0, p1) : b0;
}
/** đáy đứng được tại (x, z) ứng với cao độ hiện tại y: { floor, solid, top, water } */
export function surfaceAt(x, z, y) {
  const g = groundHeight(x, z, y);
  const s3 = blocked3D(x, z, y);
  const s2 = blocked2D(x, z, y);
  const tall = (s2 || s3) ? tallTopAt(x, z) : null;
  // vật cản 2D chưa khai độ cao (addSolidRect / addBlock không kèm addTall): tính trên mặt đất gốc baseGroundHeight
  // (không lấy g của đảo bay y = 460 hay sàn treo trên cao), cao hơn tầm nhảy đôi (~3,5 m).
  const top2 = s2 ? (tall ?? baseGroundHeight(x, z) + 3.5) : null;
  // vật cản 3D (addSolid3 / exact3 / s3 / estateBuckets / actor) đã giao thân [y+0,3, y+1,75]:
  // không để tallTopAt của nhà mặt đất bên dưới biến s3 thành onTop rồi đi xuyên công trình trên trời / tầng trên.
  const solid = s3 || s2;
  const top = s3 ? ((tall != null && tall > y + STEP_UP) ? tall : g + 3.5) : top2;
  const wh = waterHere(x, z, y);
  // đứng trên công trình 2D khi đã ở cao hơn đỉnh của nó (mái, mặt thành) và không vướng vật cản 3D ở cao độ y
  const onTop = !s3 && s2 && top2 <= y + STEP_UP;
  return { ground: g, floor: onTop ? Math.max(g, top2) : g, solid, top, onTop, water: wh?.level ?? null, wh };
}

/**
 * Một bước di chuyển. p: { x, z (m), y3, vy, air, jumps, climb, swim, stamina } (đổi tại chỗ)
 * input: { dx, dz (hướng thế giới đã chuẩn hoá, 0 nếu đứng), mag, sprint, jump (vừa bấm), hold (đang giữ Space), canClimb }
 * Trả { moved, blockedMsg }
 */
export function moveFree(p, input, dt, baseSpeed) {
  if (p.y3 == null) { p.y3 = groundHeight(p.x, p.z); p.vy = 0; }
  // main.js đặt y3 sẵn cho mọi điểm dịch chuyển (§5.6) → nhánh trên không chạy lần đầu vào game; thể lực phải khởi tạo
  // RIÊNG. Trước đây p.stamina giữ undefined → «undefined + dt·18» = NaN vĩnh viễn: mọi phép so «stamina > mức» sai
  // → chạy nhanh, nhảy đôi, lượn, leo bám, trèo bờ kè đều tắt với người chơi thật (đo 25/11: 2,74 ô/s với và không Shift).
  if (!Number.isFinite(p.stamina)) p.stamina = p.staminaCap ?? STAMINA_MAX;
  if (p.jumps == null) p.jumps = 0;
  const here = surfaceAt(p.x, p.z, p.y3);
  const wh = here.wh;
  const wasSwim = p.swim;
  // ĐẠP NƯỚC (P14): input.ww = phép (movement.js) — mặt sóng thành mặt đi được; hết thể lực (thân pháp) thì mất phép tới khi lên bờ
  if (!wh) p.wwLost = false;
  const ww = input.ww && !p.wwLost && !p.climb ? input.ww : null;
  p.waterWalk = !!(ww && wh && wh.depth > 0.15);
  if (p.waterWalk && wasSwim) p.splash = (p.splash || 0) + 1;
  p.swim = !p.waterWalk && !!wh && wh.depth > WADE.max && p.y3 <= wh.level + 0.3 && !p.climb;
  p.wade = !!wh && !p.swim && !p.air && wh.depth > WADE.min;
  if (p.swim && !wasSwim) { p.svx = (p.svx || 0) * 0.3; p.svz = (p.svz || 0) * 0.3; p.splash = (p.splash || 0) + 1; } // rơi / bước xuống nước sâu
  const moving = input.dx || input.dz;
  // thể lực: chạy nhanh / bơi nhanh / leo tốn, đứng nghỉ hồi
  const sprinting = input.sprint && moving && p.stamina > 1 && !p.wade;
  if (sprinting || p.climb) p.stamina = Math.max(0, p.stamina - dt * (p.climb ? 9 : 14));
  else if (p.swim) p.stamina = moving ? Math.max(0, p.stamina - dt * 2.2) : Math.min(p.staminaCap ?? STAMINA_MAX, p.stamina + dt * 3); // bơi tốn sức; nổi yên hồi chậm
  else if (p.waterWalk && ww.stamina) { p.stamina = Math.max(0, p.stamina - ww.stamina * dt); if (p.stamina <= 0) { p.wwLost = true; p.waterWalk = false; p.splash = (p.splash || 0) + 1; } } // thân pháp tốn 2–2,5 / giây
  else p.stamina = Math.min(p.staminaCap ?? STAMINA_MAX, p.stamina + dt * (p.air ? 4 : 18)); // trần thể lực theo Tỉnh (life.mods)
  if (p.staminaCap != null && p.stamina > p.staminaCap) p.stamina = p.staminaCap;
  // nhảy / khinh công
  if (input.jump) {
    if (p.climb) { p.climb = null; p.vy = JUMP_V; p.air = true; p.jumps = 1; } // bật khỏi tường
    else if (!p.air || p.swim) { p.vy = p.swim ? JUMP_V * 0.75 : JUMP_V; p.air = true; p.jumps = 1; p.swim = false; }
    else if (p.jumps < 2 && p.stamina > 8) { p.vy = JUMP2_V; p.jumps = 2; p.stamina -= 8; } // nhảy hai lần (khinh công)
  }
  const gliding = p.air && input.hold && p.vy < 0 && p.stamina > 0.5;
  if (gliding) p.stamina = Math.max(0, p.stamina - dt * 3);
  let speed = baseSpeed * (sprinting ? SPRINT : 1) * (p.wade && !p.waterWalk ? WADE.speed : 1) * (gliding ? GLIDE_SPEED : 1) * (p.waterWalk ? ww.speed : 1) * (input.mag || 1);
  let moved = false, blockedMsg = null, movementSteps = 0;
  const insideEdge = (x, z) => Math.hypot(x, z) <= T.EDGE + 20 || inOpenZone(x, z);
  const sweep = (dx, dz, tryMove, slide = true, onStuck = null) => {
    const distance = Math.hypot(dx, dz), budget = MOVE_STEPS - movementSteps;
    if (distance < 1e-8 || !budget) return;
    const travel = Math.min(distance, MOVE_STEP * budget), count = Math.ceil(travel / MOVE_STEP);
    const scale = travel / distance / count, stepX = dx * scale, stepZ = dz * scale;
    const stepLen = Math.hypot(stepX, stepZ);
    const diagSlides = [];
    if (slide) {
      for (const [tx, tz] of DIAG) {
        const dot = stepX * tx + stepZ * tz;
        if (dot > stepLen * 0.15) diagSlides.push([tx, tz, dot]);
      }
      diagSlides.sort((a, b) => b[2] - a[2]);
    }
    for (let i = 0; i < count && !p.climb; i++) {
      movementSteps++;
      const nx = p.x + stepX, nz = p.z + stepZ;
      if (tryMove(nx, nz, true)) { moved = true; continue; }
      let slid = false;
      if (slide) {
        if (Math.abs(stepX) > 1e-8 && Math.abs(stepZ) > 1e-8) {
          if (tryMove(nx, p.z, false)) slid = true;
          else if (tryMove(p.x, nz, false)) slid = true;
        }
        if (!slid && diagSlides.length) {
          // Trượt dọc tường xoay 45° (Bát Quái Thành, biệt phủ xoay chéo): dò tầm 0,72 m (vượt 1 răng lưới 0,5 m)
          // để nhận diện đúng 1 tiếp tuyến 45° thông (không trôi ngang giả khi đâm thẳng tường trục X/Z).
          const ox = p.x, oz = p.z;
          const canStand = (px, pz) => {
            if (!insideEdge(px, pz)) return false;
            const s = surfaceAt(px, pz, p.y3);
            return !(s.solid && !s.onTop)
              && (p.swim ? clearanceAt(px, pz) >= 1.1 && (s.floor - p.y3 <= 0 || !!s.wh) : (p.air ? s.floor <= p.y3 + 0.3 : s.floor - p.y3 <= STEP_UP));
          };
          const passable = [];
          for (const [tx, tz, dot] of diagSlides) {
            const p1 = Math.max(dot, 0.22), p2 = 0.5 * Math.SQRT2;
            if (canStand(ox + tx * p1, oz + tz * p1) || canStand(ox + tx * p2, oz + tz * p2)) passable.push([tx, tz, dot]);
          }
          if (passable.length === 1) {
            const [tx, tz, dot] = passable[0];
            if (tryMove(ox + tx * dot, oz + tz * dot, false)) slid = true;
            else if (tryMove(ox, oz + tz * dot, false)) slid = true;
            else if (tryMove(ox + tx * dot, oz, false)) slid = true;
          }
        }
      }
      if (slid) { moved = true; continue; }
      onStuck?.();
      break;
    }
  };
  // bơi: vận tốc so với nước tiến dần về vận tốc muốn (quán tính, cản nước), cộng dòng chảy → bước dịch chuyển
  let swimStep = null;
  if (p.swim) {
    const tired = p.stamina <= 0.5, v = tired ? 0 : (sprinting ? SWIM_SPRINT_V : SWIM_V) * (input.mag || 1);
    const tx = moving ? input.dx * v : 0, tz = moving ? input.dz * v : 0, k = Math.min(1, dt * (moving ? 2.6 : 1.4));
    p.svx = (p.svx || 0) + (tx - (p.svx || 0)) * k; p.svz = (p.svz || 0) + (tz - (p.svz || 0)) * k;
    const fx = wh.flow.x, fz = wh.flow.z;
    swimStep = { x: (p.svx + fx) * dt, z: (p.svz + fz) * dt };
  } else { p.svx = 0; p.svz = 0; }
  const want = swimStep ? Math.hypot(swimStep.x, swimStep.z) > 1e-5 : moving;
  if (want && !p.climb) {
    const dx = swimStep ? swimStep.x : input.dx * speed * dt, dz = swimStep ? swimStep.z : input.dz * speed * dt;
    let climbCand = null;
    const tryMove = (tx, tz, direct = false) => {
      if (direct) climbCand = null;
      if (Math.hypot(tx - p.x, tz - p.z) < 1e-8) return false;
      if (!insideEdge(tx, tz)) return false; // mép thế giới (biển mây) — trừ dải trời Cửu Trọng Thiên
      const s = surfaceAt(tx, tz, p.y3);
      const rise = s.floor - p.y3;
      if (p.swim) {
        if (clearanceAt(tx, tz) < 1.1) return false; // tường cầu / trụ: chỉ bơi qua lòng vòm
        if (s.solid && !s.onTop) return false;
        if (rise <= 0 || s.wh) { p.x = tx; p.z = tz; return true; } // vẫn trong nước (đáy dốc lên dần → tự đứng dậy lội)
        if (!moving) return false; // trôi theo dòng không tự leo bờ
        if (rise <= SHORE_STEP) { p.x = tx; p.z = tz; p.y3 = s.floor; p.swim = false; p.vy = 0; return true; } // bước lên bậc / bãi
        if (rise <= SHORE_HAUL && p.stamina > 12) { p.x = tx; p.z = tz; p.y3 = s.floor; p.swim = false; p.vy = 0; p.stamina -= 12; return true; } // đu người trèo kè
        if (direct) blockedMsg = 'bank';
        return false;
      }
      if (s.solid && !s.onTop) { // vướng công trình cao hơn: để sweep thử trượt trước rồi mới xét leo bám
        if (direct) climbCand = { top: s.top, terrain: false };
        return false;
      }
      if (rise > STEP_UP && !p.air) { // bậc / vách địa hình quá cao
        if (direct) climbCand = { top: s.floor, terrain: true };
        return false;
      }
      if (p.air && s.floor > p.y3 + 0.3) return false; // đang ở trên không: không lao vào chỗ cao hơn mình
      const prevGround = p.y3, prevX = p.x, prevZ = p.z;
      p.x = tx; p.z = tz;
      if (!p.air && ((rise > 0 && rise <= 0.4) || (Math.abs(rise) <= 0.4 && (estateTreadAt(tx, tz, s.floor) || (rise < 0 && estateTreadAt(prevX, prevZ, prevGround)))))) p.y3 = s.floor;
      return true;
    };
    const onStuck = () => {
      if (!climbCand) return;
      // Chỉ leo bám khi đâm thẳng (trượt X/Z/chéo đều không qua), vách đủ cao (> 1,4 m — tránh lan can/đồ đạc)
      // và trên đầu KHÔNG có trần nhà/gầm cầu (tránh leo bám trong phòng nhiều tầng).
      const climbable = climbCand.top > p.y3 + 1.4 && estateCeilingAt(p.x, p.z, p.y3 + 1.75, p.y3 + 4.8) === Infinity;
      if (!climbable) return;
      if (input.canClimb && p.stamina > 2) {
        p.climb = climbCand.terrain ? { top: climbCand.top, dx: input.dx, dz: input.dz, terrain: true } : { top: climbCand.top, dx: input.dx, dz: input.dz };
        p.air = false; p.vy = 0;
      } else if (!input.canClimb) {
        blockedMsg = 'climb';
      }
    };
    sweep(dx, dz, tryMove, true, onStuck);
  }
  // leo bám: lên dần theo vách; tới đỉnh thì bước lên; đụng trần nhà hoặc nhả hướng / hết sức thì buông xuống
  if (p.climb) {
    const pushing = moving && (input.dx * p.climb.dx + input.dz * p.climb.dz) > 0.3;
    if (!pushing || p.stamina <= 0) { p.climb = null; p.air = true; p.vy = 0; }
    else {
      const nextY = p.y3 + CLIMB_V * (sprinting ? 1.5 : 1) * dt;
      const ceiling = estateCeilingAt(p.x, p.z, p.y3 + 1.75, nextY + 1.75);
      if (ceiling < Infinity) {
        p.y3 = Math.min(p.y3, ceiling - 1.76);
        p.climb = null; p.air = true; p.vy = 0;
      } else {
        p.y3 = nextY;
        if (p.y3 >= p.climb.top + 0.05) { // tới đỉnh: bước lên mép
          const { dx, dz, top } = p.climb;
          p.y3 = top + 0.05; p.climb = null; p.air = false; p.vy = 0;
          sweep(dx * 0.9, dz * 0.9, (tx, tz) => {
            if (!insideEdge(tx, tz)) return false;
            const s = surfaceAt(tx, tz, p.y3);
            if ((s.solid && !s.onTop) || s.floor > p.y3 + STEP_UP) return false;
            p.x = tx; p.z = tz; return true;
          }, false);
        }
        moved = true;
      }
    }
  }
  // trọng lực / chạm đất / bơi
  if (!p.climb) {
    const s = surfaceAt(p.x, p.z, p.y3 + 0.05), w2 = s.wh;
    if (p.waterWalk && w2 && p.vy <= 0 && p.y3 <= w2.level + 0.06) {
      // đứng / đi trên đúng mặt sóng (+2 cm); dòng chảy đẩy nhẹ 30% vận tốc dòng
      p.y3 = w2.level + 0.02; p.vy = 0; p.air = false; p.jumps = 0; p.swim = false; p.wade = false;
      sweep(w2.flow.x * 0.3 * dt, w2.flow.z * 0.3 * dt, (tx, tz) => {
        if (!insideEdge(tx, tz)) return false;
        const next = surfaceAt(tx, tz, p.y3);
        if (next.solid || next.floor > p.y3 + STEP_UP || !next.wh) return false;
        p.x = tx; p.z = tz; return true;
      }, false);
    } else if (w2 && w2.depth > WADE.max && p.y3 <= w2.level + 0.3 && (p.vy <= 0 || p.swim)) {
      // nổi: lò xo + cản về «mặt sóng − 1 m» (nhấp nhô theo sóng); rơi từ cao xuống thì chìm sâu rồi trồi lên
      if (!p.swim) p.splash = (p.splash || 0) + 1;
      p.swim = true; p.wade = false; p.air = false; p.jumps = 0;
      const target = w2.level - FLOAT;
      p.vy = (p.vy || 0) + ((target - p.y3) * 16 - (p.vy || 0) * 5.5) * dt;
      p.y3 += p.vy * dt;
      if (p.y3 < w2.floor + 0.1) { p.y3 = w2.floor + 0.1; p.vy = Math.max(0, p.vy); }
    } else if (p.y3 > s.floor + 0.02 || p.vy > 0) {
      const fl = p.waterWalk && w2 ? Math.max(s.floor, w2.level + 0.02) : s.floor; // đạp nước: rơi xuống thì đáp trên mặt sóng
      p.air = true;
      if (p.vy > 0) {
        const head = p.y3 + 1.75, nextHead = head + Math.max(0, p.vy - G * dt) * dt;
        const ceiling = estateCeilingAt(p.x, p.z, head, nextHead);
        if (ceiling < Infinity) { p.y3 = Math.min(ceiling - 1.76, nextHead - 1.75); p.vy = 0; }
      }
      p.vy -= G * dt;
      if (gliding) p.vy = Math.max(p.vy, -GLIDE_FALL);
      p.y3 += p.vy * dt;
      if (p.y3 <= fl) { p.y3 = fl; p.vy = 0; p.air = false; p.jumps = 0; }
    } else { p.y3 = s.floor; p.vy = 0; p.air = false; p.jumps = 0; }
  }
  p.gliding = gliding;
  { const w3 = waterHere(p.x, p.z, p.y3 - 0.05); p.wade = !p.swim && !p.waterWalk && !p.air && !!w3 && w3.depth > WADE.min; p.waterY = w3 ? w3.level : null; }
  p.alt = p.y3 - groundHeight(p.x, p.z, p.y3);
  return { moved, blockedMsg };
}
