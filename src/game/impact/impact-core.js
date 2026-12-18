// ============================================================================
//  ĐẠO DIỄN VA CHẠM — impact-core.js · lõi THUẦN JS (không THREE, không DOM — test Node được).
//  · hằng số vật lý + phân cấp cú đáp T0–T3 (theo tốc độ đáp) và cú đâm B0–B1 (theo tốc chạy)
//  · ngẫu nhiên TẤT ĐỊNH (mulberry32 + hash theo vị trí) — không Math.random trong impact-*
//  · bảng xung camera / rung máy / nén người (§6 thiết kế)
//  · QUAN SÁT VIÊN: mỗi bước vật lý (motion.moveFree) đọc chuyển trạng thái của người chơi và phát ra
//    TỐI ĐA MỘT sự kiện: đáp đất · trượt dốc · vào nước · đụng trần · bật nhảy · rơi · đâm.
//    Bản ghi sự kiện dùng lại — không cấp phát trong nhịp ổn định.
//  Thiết kế: output/flora-char-2026-11-25/design/impact/impact-design.md §4, §6, §8.
// ============================================================================
export const G = 20;                         // = motion.G (trọng lực, m/s²)
export const V_MIN = 4;                      // dưới 4 m/s: không hiệu ứng (bước xuống bậc, lượn)
export const V_CAP = 30;                     // hình ảnh trần ở 30 m/s
export const TIER_V = [4, 9, 14, 22];        // T0 · T1 · T2 · T3
export const T_NONE = -1, T0 = 0, T1 = 1, T2 = 2, T3 = 3;
export const TIER_NAME = ['T0', 'T1', 'T2', 'T3'];

/** Cấp cú đáp theo tốc độ đáp v (m/s). −1 = không hiệu ứng. */
export function tierOf(v) { return v < 4 ? T_NONE : v < 9 ? T0 : v < 14 ? T1 : v < 22 ? T2 : T3; }
/** Cấp cú đâm theo tốc chạy ngang s: −1 · B0 (đi bộ 5,6) · B1 (chạy nhanh 10,64). */
export function bumpTier(s) { return s < 3 ? T_NONE : s < 9 ? T0 : T1; }
export const fallHeightOf = (v) => (v * v) / (2 * G);       // độ cao rơi tương đương (m)
export const speedOfHeight = (h) => Math.sqrt(2 * G * Math.max(0, h));
/** Khối lượng chỉ đổi độ rộng vệt: người 1,0 · ngựa 1,4 · xe ngựa 2,0. */
export const WIDTH = { player: 1, horse: 1.4, cart: 2 };
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, k) => a + (b - a) * k;
export const sst = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// ---------------------------------------------------------------- ngẫu nhiên tất định
/** hash 32-bit của (x, z, s) nguyên — cùng chỗ luôn cùng vết (ảnh kiểm lặp lại được). */
export function hash2i(x, z, s = 0) {
  let h = (Math.imul(x | 0, 0x27d4eb2d) ^ Math.imul(z | 0, 0x165667b1) ^ Math.imul(s | 0, 0x9e3779b1)) | 0;
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}
/** Trạng thái sinh mulberry32 nằm trong một đối tượng dùng chung (không tạo closure mỗi sự kiện). */
export const RNG = { s: 0x1a2b3c4d };
export function seedRng(seed) { RNG.s = (seed | 0) || 0x1a2b3c4d; }
export function rnd() {
  let a = (RNG.s + 0x6D2B79F5) | 0; RNG.s = a;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export const rr = (a, b) => a + (b - a) * rnd();
export const pick = (n) => (rnd() * n) | 0;

// ---------------------------------------------------------------- xung theo sự kiện (§6)
// camera: [độ dời chính (m), lệch ngang (m), FOV (độ), thời gian (ms), hướng: −1 xuống · +1 lên]
export const CAM_T = [
  { drop: 0.03, lat: 0.00, fov: -0.8, ms: 120 },  // T0 đáp nhẹ
  { drop: 0.07, lat: 0.00, fov: -1.5, ms: 180 },  // T1 đáp chắc
  { drop: 0.12, lat: 0.03, fov: -2.5, ms: 260 },  // T2 đáp nặng
  { drop: 0.18, lat: 0.05, fov: -4.0, ms: 350 },  // T3 sập
];
export const CAM_B = [{ drop: 0.02, lat: 0, fov: 0, ms: 80 }, { drop: 0.06, lat: 0, fov: 0.8, ms: 140 }];
export const CAM_HEAD = { drop: 0.04, lat: 0, fov: 0.6, ms: 110 };
export const CAM_WATER = { drop: 0.04, lat: 0, fov: -1.0, ms: 120 };
// rung máy: '' · 'light' · 'medium' · 'heavy' — T0 KHÔNG rung (hôm nay mọi cú nhảy đều rung medium)
export const BUZZ_T = ['', 'light', 'medium', 'heavy'];
export const BUZZ_B = ['', 'light'];
export const BUZZ_LIGHT = ['', 'light', 'light', 'medium'];   // máy hạ bậc: rung nhẹ hơn một mức
// nén trục Y: [biên độ (tỉ lệ), thời gian (ms)]
export const SQUASH_T = [[0.04, 140], [0.06, 250], [0.09, 450], [0.11, 900]];
// thời gian giữ thế người (ms): T1 gập gối · T2 gập gối sâu · T3 chống tay / vấp · B1 chống tay lên tường · trần = ô đầu
export const POSE_MS_T = [0, 250, 450, 900];
export const POSE_MS_B = [0, 300];
export const POSE_MS_HEAD = 400;
/** Hệ số biên độ theo tốc độ trong khoảng cấp (0..1) — cú 9,1 m/s nhẹ hơn cú 13,9 m/s cùng T1. */
export const tierK = (v) => { const t = tierOf(v); if (t < 0) return 0; const a = TIER_V[t], b = t < 3 ? TIER_V[t + 1] : V_CAP; return clamp((Math.min(v, V_CAP) - a) / (b - a), 0, 1); };

// ---------------------------------------------------------------- quan sát viên
export const EV_NONE = 0, EV_LAND = 1, EV_SLIDE = 2, EV_WATER = 3, EV_HEAD = 4, EV_TAKEOFF = 5, EV_FALL = 6, EV_BUMP = 7;
export const EV_NAMES = ['none', 'land', 'slide', 'waterIn', 'head', 'takeoff', 'fallStart', 'bump'];
const POP = new Uint8Array(65536);
for (let i = 1; i < 65536; i++) POP[i] = POP[i >> 1] + (i & 1);

/**
 * Quan sát viên. Mỗi bước vật lý gọi:
 *   obs.step(p, inp, dt, pre) → obs.ev (ev.kind = EV_NONE nếu không có gì)
 * p    = player.phys { x, z, y3, vy, air, swim, climb, gliding }
 * inp  = { dx, dz (hướng thế giới đã chuẩn hoá, 0 nếu đứng), mag }
 * pre  = { air, vy } của TRƯỚC bước motion (motion.js xoá vy ngay khi chạm đất)
 * Luật đã thử trên moveFree thật (impact-design §4). Dịch > 8 m trong một bước = dịch chuyển → đặt lại, không sự kiện.
 */
export function createObserver() {
  const o = {
    ev: { kind: 0, x: 0, y: 0, z: 0, v: 0, h: 0, s: 0, dx: 0, dy: 0, dz: 0, n: 0 },
    has: 0, px: 0, py: 0, pz: 0, pswim: 0, t: 0,
    air: 0, airT: 0, apex: 0, fallV: 0, bits: 0,
    hs: 0, speedRef: 5.6, odx: 0, odz: 0,
    bumpT: 0, bumpArmed: 1, bumpAt: -9, bdx: 0, bdz: 0,
    count: [0, 0, 0, 0, 0, 0, 0, 0],       // số sự kiện từng loại (thống kê / test)
    reset() {
      this.has = 0; this.t = 0; this.air = 0; this.airT = 0; this.apex = 0; this.fallV = 0; this.bits = 0;
      this.hs = 0; this.speedRef = 5.6; this.bumpT = 0; this.bumpArmed = 1; this.bumpAt = -9;
    },
    /** tỉ lệ thời gian trên không trong ~31 bước gần nhất (≈ 0,5 s ở 60 khung/giây). */
    airRatio() { return (POP[this.bits & 65535] + POP[(this.bits >>> 16) & 32767]) / 31; },
    step(p, inp, dt, pre) {
      const ev = this.ev; ev.kind = EV_NONE;
      const x = p.x, z = p.z, y = p.y3 == null ? 0 : p.y3;
      const ddx = x - this.px, ddz = z - this.pz, ddy = y - this.py;
      if (!this.has || Math.abs(ddy) > 8 || ddx * ddx + ddz * ddz > 64) {
        // bước đầu / dịch chuyển: chỉ ghi mốc, không suy ra sự kiện nào từ khoảng cách đó
        this.reset(); this.has = 1; this.px = x; this.py = y; this.pz = z;
        this.pswim = p.swim ? 1 : 0; this.air = p.air ? 1 : 0; this.apex = y; this.bits = p.air ? 0x7fffffff : 0;
        return ev;
      }
      const hs = dt > 1e-6 ? Math.hypot(ddx, ddz) / dt : 0;
      const spl = Math.hypot(ddx, ddz);                                           // hướng di chuyển của bước này (0 nếu đứng)
      if (spl > 1e-4) { this.odx = ddx / spl; this.odz = ddz / spl; } else { this.odx = 0; this.odz = 0; }
      this.t += dt;
      const climb = !!p.climb, swim = !!p.swim;
      if (!climb && !swim && pre.vy >= 2.2 && p.vy <= 0 && (pre.vy - p.vy) >= 2.5 * G * dt) {
        // TRẦN: đang bay lên ≥ 2,2 m/s mà vy về ≤ 0 và tụt ≥ 2,5·G·dt trong một khung (motion.js ép vy = 0 rồi trừ trọng lực)
        ev.kind = EV_HEAD; ev.x = x; ev.y = y; ev.z = z; ev.v = pre.vy; ev.dx = 0; ev.dy = 1; ev.dz = 0; ev.n = 0;
      } else if (swim && !this.pswim && !climb) {
        // VÀO NƯỚC: trên không rơi xuống nước sâu, hoặc bước từ lội sang bơi
        ev.kind = EV_WATER; ev.x = x; ev.y = y; ev.z = z; ev.v = pre.air ? Math.max(0, -pre.vy + G * dt * 0.5) : 0;
        ev.s = hs; ev.n = pre.air ? 1 : 0;
      } else if (pre.air && !p.air && !climb && !swim) {
        // ĐÁP ĐẤT: v = tốc độ đúng trước khi chạm (+ nửa bước trọng lực của khung chạm)
        const v = -pre.vy + G * dt * 0.5;
        if (v >= V_MIN) {
          ev.kind = EV_LAND; ev.x = x; ev.y = y; ev.z = z; ev.v = v; ev.h = Math.max(0, this.apex - y);
          ev.s = hs; ev.n = p.gliding ? 1 : 0;
          const sp = Math.hypot(ddx, ddz); if (sp > 1e-4) { ev.dx = ddx / sp; ev.dz = ddz / sp; } else { ev.dx = 0; ev.dz = 0; }
        }
      } else if (!pre.air && p.air && !climb) {
        if (p.vy > 3) { ev.kind = EV_TAKEOFF; ev.v = p.vy; }
        else if (p.vy <= 0.5) { ev.kind = EV_FALL; ev.v = p.vy; }
        if (ev.kind) { ev.x = x; ev.y = y; ev.z = z; ev.h = 0; ev.s = hs; ev.n = this.pswim ? 1 : 0; ev.dx = inp.dx; ev.dz = inp.dz; }
      }
      // ĐÂM: có input (> 0,3) mà xê dịch < 12 % tốc chạy của chính người chơi, kéo dài ≥ 0,10 s; nhắc lại ≤ 1 lần / 0,9 s
      if (!climb && !swim && inp.mag > 0.3 && (inp.dx !== 0 || inp.dz !== 0)) {
        if (hs > this.speedRef) this.speedRef = Math.min(14, hs);
        else if (this.speedRef > 5.6 && hs > 0.5) this.speedRef = Math.max(5.6, this.speedRef - dt * 8);
        if (!this.bumpArmed && (inp.dx * this.bdx + inp.dz * this.bdz) < 0.5) this.bumpArmed = 1; // đổi hướng đẩy > 60° = cú đâm mới
        if (hs < 0.12 * this.speedRef) {
          if (this.bumpArmed) {
            this.bumpT += dt;
            if (this.bumpT >= 0.10 && this.t - this.bumpAt >= 0.9) {
              if (!ev.kind) {
                ev.kind = EV_BUMP; ev.x = x + inp.dx * 0.35; ev.y = y; ev.z = z + inp.dz * 0.35;
                ev.v = 0; ev.h = 0; ev.s = this.speedRef; ev.dx = -inp.dx; ev.dy = 0; ev.dz = -inp.dz; ev.n = p.air ? 1 : 0;
                this.bumpAt = this.t; this.bumpArmed = 0; this.bumpT = 0; this.bdx = inp.dx; this.bdz = inp.dz;
              }
            }
          }
        } else { this.bumpT = 0; this.bumpArmed = 1; }
      } else { this.bumpT = 0; this.bumpArmed = 1; }
      if (ev.kind) this.count[ev.kind]++;
      // theo dõi trên không (cho thế rơi, gió rít, phân biệt trượt dốc với nhảy thật)
      if (p.air) { if (!this.air) { this.airT = 0; this.apex = y; this.fallV = 0; } this.airT += dt; if (y > this.apex) this.apex = y; if (-p.vy > this.fallV) this.fallV = -p.vy; }
      else { this.airT = 0; }
      this.air = p.air ? 1 : 0;
      this.bits = ((this.bits << 1) | this.air) | 0;
      this.px = x; this.py = y; this.pz = z; this.pswim = swim ? 1 : 0; this.hs = hs;
      return ev;
    },
  };
  return o;
}
