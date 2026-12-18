// ============================================================================
//  ĐẠO DIỄN VA CHẠM — impact-poses.js · THẾ NGƯỜI THEO VA CHẠM (dữ liệu thuần, cùng khuôn flight-poses.js).
//  Mỗi thế = 10 xương (đùi / cẳng / bàn chân mỗi bên; cánh tay / cẳng tay mỗi bên) × hướng [x, y, z] trong khung
//  nhân vật (+z tiến, +y lên, x dương = phía ngoài xương đó — characters.pose đổi dấu theo bên) + lean (nghiêng thân).
//  Xuất ra đúng dạng hero.pose() đọc: { lean, bones: [[xương cha, xương con, [x, y, z]], …] } — đối tượng dùng lại,
//  nội suy giữa khoá hình không cấp phát. Cần móc H5 ở render3d.js; chưa có móc → chỉ nén trục Y (sitDip).
//  [tỉ lệ tay 27/11] contact = { Right, Left } trọng số 0..1 của tay TIẾP XÚC (bàn tay ở điểm cố định theo thân / thế giới: chống
//  xuống, đẩy tường, ô đầu) — characters.pose kéo tay đó về điểm của rig gốc khi rig có xương tay kéo dài; 0 = tay tự do (chỉ cần
//  hướng: vung ra sau, hất lên khi rơi, xoè giữ thăng bằng). Bảng phân loại: output/…/charfix/arms/engine-poses.md.
// ============================================================================
import { POSE_MS_T, POSE_MS_B, POSE_MS_HEAD, clamp, sst } from './impact-core.js';

export const POSE_BONES = [
  ['RightUpLeg', 'RightLeg'], ['RightLeg', 'RightFoot'], ['RightFoot', 'RightToeBase'],
  ['LeftUpLeg', 'LeftLeg'], ['LeftLeg', 'LeftFoot'], ['LeftFoot', 'LeftToeBase'],
  ['RightArm', 'RightForeArm'], ['RightForeArm', 'RightHand'], ['LeftArm', 'LeftForeArm'], ['LeftForeArm', 'LeftHand'],
];
const TH = [0.06, -0.99, 0.02], SH = [0.02, -0.99, 0.12], FT = [0, -0.2, 0.97];
/** Thế: 31 số = lean + 10 xương × (x, y, z). */
function P(lean, thR, shR, ftR, thL = thR, shL = shR, ftL = ftR, uaR, faR, uaL = uaR, faL = faR) {
  const a = new Float32Array(31); a[0] = lean; const rows = [thR, shR, ftR, thL, shL, ftL, uaR, faR, uaL, faL];
  for (let i = 0; i < 10; i++) { a[1 + i * 3] = rows[i][0]; a[2 + i * 3] = rows[i][1]; a[3 + i * 3] = rows[i][2]; }
  return a;
}
const L = (x, y, z) => [x, y, z];
const REST = P(0, TH, SH, FT, TH, SH, FT, L(0.16, -0.97, 0.1), L(0.06, -0.95, 0.28));
const KNEE = P(0.12, L(0.1, -0.9, 0.36), L(0.02, -0.9, -0.42), L(0, -0.25, 0.97), L(0.1, -0.9, 0.36), L(0.02, -0.9, -0.42), L(0, -0.25, 0.97), L(0.26, -0.86, -0.05), L(0.12, -0.9, 0.3));          // T1: gập gối
const KNEE_DEEP = P(0.3, L(0.16, -0.66, 0.72), L(0.02, -0.74, -0.67), L(0, -0.3, 0.95), L(0.16, -0.66, 0.72), L(0.02, -0.74, -0.67), L(0, -0.3, 0.95), L(0.52, -0.62, 0.2), L(0.3, -0.72, 0.4));   // T2: gập gối sâu, tay xoè giữ thăng bằng
const BRACE = P(0.46, L(0.2, -0.55, 0.8), L(0.02, -0.7, -0.7), L(0, -0.3, 0.95), L(0.2, -0.55, 0.8), L(0.02, -0.7, -0.7), L(0, -0.3, 0.95), L(0.24, -0.45, 0.86), L(0, -0.8, 0.6), L(0.4, -0.6, -0.3), L(0.1, -0.9, 0.1));   // T3: kiễu sâu, tay phải chống xuống, tay trái vung ra sau
const FALL = P(-0.08, L(0.12, -0.86, -0.22), L(0.02, -0.6, -0.78), L(0, -0.5, 0.6), L(0.12, -0.86, -0.22), L(0.02, -0.6, -0.78), L(0, -0.5, 0.6), L(0.72, 0.32, 0.12), L(0.5, 0.72, 0.22));      // đang rơi: tay hất lên, chân co ra sau
const JUMP = P(0.05, L(0.1, -0.8, 0.42), L(0.02, -0.56, -0.82), L(0, -0.5, 0.6), L(0.1, -0.8, 0.42), L(0.02, -0.56, -0.82), L(0, -0.5, 0.6), L(0.2, -0.76, -0.34), L(0.1, -0.82, -0.28));     // bật nhảy: tay vung xuống sau, chân co
const BRACE_WALL = P(0.1, TH, SH, FT, TH, SH, FT, L(0.3, -0.42, 0.86), L(0.04, 0.28, 0.96));                   // đâm tường khi chạy: hai tay đẩy lên tường
const HEAD_HOLD = P(-0.12, TH, SH, FT, TH, SH, FT, L(0.5, -0.15, 0.6), L(-0.72, 0.74, 0.12), L(0.3, -0.6, 0.5), L(0.1, -0.85, 0.4));   // đụng trần: tay phải ôm đầu, người ngả ra sau
export const POSES = { rest: REST, knee: KNEE, kneeDeep: KNEE_DEEP, brace: BRACE, fall: FALL, jump: JUMP, braceWall: BRACE_WALL, headHold: HEAD_HOLD };
// tay tiếp xúc [phải, trái] của từng khoá hình: brace = tay phải chống xuống (tay trái vung ra sau — tự do) · braceWall = hai tay đẩy
// tường · headHold = hai tay ô đầu; các thế còn lại tay tự do
const TOUCH = new Map([[REST, [0, 0]], [KNEE, [0, 0]], [KNEE_DEEP, [0, 0]], [BRACE, [1, 0]], [FALL, [0, 0]], [JUMP, [0, 0]], [BRACE_WALL, [1, 1]], [HEAD_HOLD, [1, 1]]]);
// chuỗi khoá hình [thế, thời điểm 0..1]
const SEQ = {
  knee: [[KNEE, 0], [REST, 1]],
  kneeDeep: [[KNEE_DEEP, 0], [KNEE, 0.5], [REST, 1]],
  brace: [[BRACE, 0], [BRACE, 0.4], [KNEE_DEEP, 0.7], [REST, 1]],
  jump: [[JUMP, 0], [REST, 1]],
  braceWall: [[BRACE_WALL, 0], [BRACE_WALL, 0.5], [REST, 1]],
  headHold: [[HEAD_HOLD, 0], [HEAD_HOLD, 0.6], [REST, 1]],
};
export const POSE_MS = { knee: POSE_MS_T[1], kneeDeep: POSE_MS_T[2], brace: POSE_MS_T[3], jump: 220, braceWall: POSE_MS_B[1], headHold: POSE_MS_HEAD };

/** Bộ nội suy: play(name) chạy chuỗi một lần; setFall(true) giữ thế rơi (đảo tay theo t) cho tới khi tắt. */
export function createPoseBlender() {
  const bones = POSE_BONES.map(([b, c]) => [b, c, [0, 0, 0]]);
  const out = { lean: 0, bones, contact: { Right: 0, Left: 0 } };
  const B = {
    out, cur: '', t: 0, dur: 0, fall: false, fallT: 0,
    play(name, ms) {
      if (!SEQ[name]) return;
      if (name === B.cur && B.t < 0.06) return;                 // sự kiện trùng trong cùng khung
      B.cur = name; B.t = 0; B.dur = (ms || POSE_MS[name] || 300) / 1000;
    },
    setFall(on) { if (on === B.fall) return; B.fall = on; if (on) B.fallT = 0; else if (B.cur === 'fall') B.cur = ''; },
    update(dt) { B.t += dt; if (B.fall) B.fallT += dt; },
    /** Thế hiện tại hoặc null (để animation nền chạy). */
    pose(t) {
      if (B.cur) {
        const seq = SEQ[B.cur], u = clamp(B.t / B.dur, 0, 1);
        if (u >= 1) { B.cur = ''; } else {
          let i = 0; while (i < seq.length - 2 && seq[i + 1][1] <= u) i++;
          const k = sst(seq[i][1], seq[i + 1][1], u), A = seq[i][0], C = seq[i + 1][0];
          mix(out, A, C, k, 0);
          return out;
        }
      }
      if (B.fall) {
        const inK = sst(0, 0.15, B.fallT), fl = Math.sin(t * 9.3) * 0.07;   // vào thế trong 0,15 s; tay đập nhẹ
        mix(out, REST, FALL, inK, fl);
        return out;
      }
      return null;
    },
  };
  return B;
}
const NO_TOUCH = [0, 0];
function mix(out, A, C, k, flutter) {
  out.lean = A[0] + (C[0] - A[0]) * k;
  const ta = TOUCH.get(A) || NO_TOUCH, tc = TOUCH.get(C) || NO_TOUCH;   // trọng số tiếp xúc nội suy cùng nhịp với hướng
  out.contact.Right = ta[0] + (tc[0] - ta[0]) * k; out.contact.Left = ta[1] + (tc[1] - ta[1]) * k;
  for (let i = 0; i < 10; i++) {
    const v = out.bones[i][2], o = 1 + i * 3, fx = i >= 6 ? flutter : 0;
    v[0] = (A[o] + (C[o] - A[o]) * k) * (1 + fx); v[1] = A[o + 1] + (C[o + 1] - A[o + 1]) * k + fx * 0.5; v[2] = A[o + 2] + (C[o + 2] - A[o + 2]) * k;
  }
}
