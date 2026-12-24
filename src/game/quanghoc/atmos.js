// QUANG HỌC › khí quyển (bản CPU, thuần số — chạy được trong Node để kiểm). Docs: docs/QUANG-HOC-MANIFEST.md §4.
// Cùng mô hình với LUT trên GPU (sky.js): Rayleigh + Mie + ozone, tán xạ nhiều lần gộp chuỗi 1/(1−r) (Hillaire 2020).
// Dùng để suy ra MÀU NẮNG (độ truyền qua tới mặt đất), ĐỘ RỌI TRỜI và màu chân trời theo hướng mặt trời — không còn bảng màu tay.
// Đơn vị: km; bức xạ tính theo độ rọi mặt trời ngoài khí quyển = 1.

export const ATM = {
  Rg: 6360, Rt: 6460,
  bR: [5.802e-3, 13.558e-3, 33.1e-3], HR: 8,
  bMs: 3.996e-3, bMe: 4.44e-3, HM: 1.2, g: 0.8,
  bO: [0.650e-3, 1.881e-3, 0.085e-3],
  mie: 1.9, // độ đục: không khí ẩm nhiệt đới (1 = trời khô rất trong)
  ground: 0.3,
};
const PI = Math.PI;

// Mô hình trên tính ở BA bước sóng 680 / 550 / 440 nm; mắt và màn hình thì nhìn cả dải phổ. Dùng thẳng ba vạch làm đỏ–lục–lam khiến chân
// trời ngả xanh lục. Hai ma trận dưới đổi ba vạch → sRGB tuyến tính, khớp từ lời giải 48 bước sóng × hàm màu CIE 1931
// (scripts/quanghoc-quangpho.mjs · 288 hướng trời: lệch màu Δu'v' trung vị 0,0085 → 0,0014, lớn nhất 0,0186 → 0,0070).
export const MT_NANG = [[0.4528, 0.8098, -0.1706], [-0.0302, 1.0081, 0.0221], [-0.0336, 0.0940, 0.9207]];
export const MT_TROI = [[0.4923, 0.6168, -0.1177], [-0.0463, 1.0625, -0.0086], [-0.0369, 0.1320, 0.9077]];
/** Đổi ba vạch phổ → sRGB tuyến tính; màu ngoài gam (nắng sát chân trời) chặn dưới ở 2 % độ sáng. */
export function doiMau(M, v, o = [0, 0, 0]) {
  const a = v[0], b = v[1], c = v[2], san = 0.02 * b;
  for (let i = 0; i < 3; i++) o[i] = Math.max(san, M[i][0] * a + M[i][1] * b + M[i][2] * c);
  return o;
}

function ext(h, out) { // hệ số tắt [r,g,b] + tán xạ ở độ cao h (km)
  const dR = Math.exp(-h / ATM.HR), dM = Math.exp(-h / ATM.HM) * ATM.mie, dO = Math.max(0, 1 - Math.abs(h - 25) / 15);
  for (let c = 0; c < 3; c++) out[c] = ATM.bR[c] * dR + ATM.bMe * dM + ATM.bO[c] * dO;
  out[3] = dR; out[4] = ATM.bMs * dM;
  return out;
}
const topDist = (r, mu) => { const d = r * r * (mu * mu - 1) + ATM.Rt * ATM.Rt; return d < 0 ? -1 : Math.max(0, -r * mu + Math.sqrt(d)); };
const hitsGround = (r, mu) => mu < 0 && r * r * (mu * mu - 1) + ATM.Rg * ATM.Rg >= 0;
const groundDist = (r, mu) => -r * mu - Math.sqrt(Math.max(0, r * r * (mu * mu - 1) + ATM.Rg * ATM.Rg));

const _e = new Float64Array(5);
/** Độ truyền qua từ độ cao h (km) theo góc có cosin mu tới hết khí quyển. */
export function transmittance(h, mu, out = [0, 0, 0], steps = 40) {
  const r = ATM.Rg + Math.max(0, h);
  if (hitsGround(r, mu)) { out[0] = out[1] = out[2] = 0; return out; }
  const L = topDist(r, mu), dt = L / steps; let a = 0, b = 0, c = 0;
  for (let i = 0; i < steps; i++) {
    const t = (i + 0.5) * dt, ri = Math.sqrt(r * r + t * t + 2 * r * mu * t);
    ext(ri - ATM.Rg, _e); a += _e[0]; b += _e[1]; c += _e[2];
  }
  out[0] = Math.exp(-a * dt); out[1] = Math.exp(-b * dt); out[2] = Math.exp(-c * dt);
  return out;
}

// bảng độ truyền qua thu nhỏ (cao độ × cosin) cho phép dò tia trời ở CPU
const TW = 64, TH = 20; let TT = null;
function tTable() {
  if (TT) return TT;
  TT = new Float32Array(TW * TH * 3); const o = [0, 0, 0];
  for (let j = 0; j < TH; j++) for (let i = 0; i < TW; i++) {
    const h = Math.pow(j / (TH - 1), 2) * 60, x = i / (TW - 1), mu = x * x * 1.2 - 0.2; // dày mẫu sát chân trời
    transmittance(h, mu, o, 24); TT.set(o, (j * TW + i) * 3);
  }
  return TT;
}
function tLook(h, mu, out) {
  const T = tTable(), y = Math.sqrt(Math.min(1, Math.max(0, h) / 60)) * (TH - 1), x = Math.sqrt(Math.min(1, Math.max(0, (mu + 0.2) / 1.2))) * (TW - 1);
  if (mu < -0.2) { out[0] = out[1] = out[2] = 0; return out; }
  const x0 = Math.min(TW - 2, x | 0), y0 = Math.min(TH - 2, y | 0), fx = x - x0, fy = y - y0;
  for (let c = 0; c < 3; c++) {
    const a = T[(y0 * TW + x0) * 3 + c], b = T[(y0 * TW + x0 + 1) * 3 + c], d = T[((y0 + 1) * TW + x0) * 3 + c], e = T[((y0 + 1) * TW + x0 + 1) * 3 + c];
    out[c] = (a * (1 - fx) + b * fx) * (1 - fy) + (d * (1 - fx) + e * fx) * fy;
  }
  return out;
}

// tán xạ nhiều lần Ψ(h, μs) — bảng 8 × 16, 16 hướng × 10 bước
const MW = 16, MH = 8; let MT = null;
const DIRS = Array.from({ length: 16 }, (_, i) => { const y = 1 - (2 * i + 1) / 16, a = i * 2.399963, r = Math.sqrt(1 - y * y); return [Math.cos(a) * r, y, Math.sin(a) * r]; });
function msTable() {
  if (MT) return MT;
  MT = new Float32Array(MW * MH * 3); const e = new Float64Array(5), t = [0, 0, 0];
  for (let j = 0; j < MH; j++) for (let i = 0; i < MW; i++) {
    const h = Math.pow(j / (MH - 1), 2) * 50 + 0.02, ms = (i / (MW - 1)) * 1.3 - 0.3, sx = Math.sqrt(Math.max(0, 1 - ms * ms));
    const L = [0, 0, 0], F = [0, 0, 0];
    for (const d of DIRS) {
      const r = ATM.Rg + h, mu = d[1], g = hitsGround(r, mu), D = Math.min(400, g ? groundDist(r, mu) : topDist(r, mu)), N = 10, dt = D / N, T = [1, 1, 1];
      for (let k = 0; k < N; k++) {
        const s = (k + 0.5) * dt, ri = Math.sqrt(r * r + s * s + 2 * r * mu * s), hi = ri - ATM.Rg;
        ext(hi, e);
        const mus = (r * ms + s * (d[0] * sx + d[1] * ms)) / ri; tLook(hi, mus, t);
        for (let c = 0; c < 3; c++) {
          const sc = ATM.bR[c] * e[3] + e[4], st = Math.exp(-e[c] * dt), I = (1 - st) / Math.max(1e-9, e[c]);
          L[c] += T[c] * sc * t[c] * I / (4 * PI); F[c] += T[c] * sc * I; T[c] *= st;
        }
      }
      if (g) { tLook(0, ms, t); for (let c = 0; c < 3; c++) L[c] += T[c] * t[c] * Math.max(0, ms) * ATM.ground / PI; }
    }
    for (let c = 0; c < 3; c++) { const l = L[c] / DIRS.length, f = F[c] / DIRS.length; MT[(j * MW + i) * 3 + c] = l / Math.max(0.05, 1 - f); }
  }
  return MT;
}
function msLook(h, ms, out) {
  const M = msTable(), y = Math.sqrt(Math.min(1, Math.max(0, h) / 50)) * (MH - 1), x = Math.min(1, Math.max(0, (ms + 0.3) / 1.3)) * (MW - 1);
  const x0 = Math.min(MW - 2, x | 0), y0 = Math.min(MH - 2, y | 0), fx = x - x0, fy = y - y0;
  for (let c = 0; c < 3; c++) out[c] = (M[(y0 * MW + x0) * 3 + c] * (1 - fx) + M[(y0 * MW + x0 + 1) * 3 + c] * fx) * (1 - fy) + (M[((y0 + 1) * MW + x0) * 3 + c] * (1 - fx) + M[((y0 + 1) * MW + x0 + 1) * 3 + c] * fx) * fy;
  return out;
}

const _x = new Float64Array(5), _t = [0, 0, 0], _m = [0, 0, 0];
/** Bức xạ trời theo hướng `d` (đơn vị, y lên) với mặt trời ở hướng `s`; h0 km — ba vạch phổ thô. */
export function skyRadianceTho(d, s, out = [0, 0, 0], N = 18, h0 = 0.2) {
  const r = ATM.Rg + h0, mu = Math.max(d[1], -0.02), D = hitsGround(r, mu) ? groundDist(r, mu) : topDist(r, mu);
  const c0 = d[0] * s[0] + d[1] * s[1] + d[2] * s[2], g = ATM.g;
  const pR = 3 / (16 * PI) * (1 + c0 * c0), k = 3 / (8 * PI) * (1 - g * g) / (2 + g * g), pM = k * (1 + c0 * c0) / Math.pow(1 + g * g - 2 * g * c0, 1.5);
  const T = [1, 1, 1]; let L0 = 0, L1 = 0, L2 = 0, pt = 0;
  for (let i = 0; i < N; i++) {
    const t1 = D * Math.pow((i + 1) / N, 2), dt = t1 - pt, s0 = pt + dt * 0.5; pt = t1;
    const ri = Math.sqrt(r * r + s0 * s0 + 2 * r * mu * s0), h = ri - ATM.Rg; ext(h, _x);
    const mus = (r * s[1] + s0 * c0) / ri; tLook(h, mus, _t); msLook(h, mus, _m);
    for (let c = 0; c < 3; c++) {
      const sR = ATM.bR[c] * _x[3], sM = _x[4], st = Math.exp(-_x[c] * dt);
      const S = _t[c] * (sR * pR + sM * pM) + _m[c] * (sR + sM), I = T[c] * S * (1 - st) / Math.max(1e-9, _x[c]);
      if (c === 0) L0 += I; else if (c === 1) L1 += I; else L2 += I;
      T[c] *= st;
    }
  }
  out[0] = L0; out[1] = L1; out[2] = L2; return out;
}

/** Như trên, đã đổi sang sRGB tuyến tính (đúng như LUT trên GPU ghi ra). */
export const skyRadiance = (d, s, out = [0, 0, 0], N = 18, h0 = 0.2) => doiMau(MT_TROI, skyRadianceTho(d, s, out, N, h0), out);

export const luma = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];

/**
 * Mọi con số ánh sáng ban ngày suy từ một hướng mặt trời:
 *  sun   độ rọi trực tiếp (mặt vuông góc tia nắng) — đã mất phần xanh khi xuống thấp
 *  sky   độ rọi của trời lên mặt ngang
 *  avg   bức xạ trung bình nửa cầu trên · horizon màu chân trời trung bình (cho sương) · zenith
 */
export function solar(sunDir) {
  const s = [sunDir.x ?? sunDir[0], sunDir.y ?? sunDir[1], sunDir.z ?? sunDir[2]];
  const el = Math.asin(Math.max(-1, Math.min(1, s[1])));
  // đĩa mặt trời rộng ~0,5°: khi chạm chân trời nắng tắt dần chứ không cắt phụt
  const vis = Math.min(1, Math.max(0, (el + 0.012) / 0.024));
  const sun = doiMau(MT_NANG, transmittance(0.05, Math.max(0.004, s[1]), [0, 0, 0])).map((v) => v * vis);
  const sky = [0, 0, 0], avg = [0, 0, 0], horizon = [0, 0, 0], zenith = [0, 0, 0], o = [0, 0, 0];
  const NE = 6, NA = 12;
  for (let i = 0; i < NE; i++) {
    const y = (i + 0.5) / NE, r = Math.sqrt(1 - y * y); // chia đều theo góc khối
    for (let j = 0; j < NA; j++) {
      const a = (j + 0.5) / NA * 2 * PI; skyRadiance([Math.cos(a) * r, y, Math.sin(a) * r], s, o, 14);
      for (let c = 0; c < 3; c++) { avg[c] += o[c] / (NE * NA); sky[c] += o[c] * y * 2 * PI / (NE * NA); if (i === 0) horizon[c] += o[c] / NA; }
    }
  }
  skyRadiance([0, 1, 0], s, zenith, 14);
  return { el, sun, sky, avg, horizon, zenith };
}

/** Nhiệt độ màu tương quan (K) của một màu RGB tuyến tính — McCamy; dùng trong bài kiểm và biển đo. */
export function cct(c) {
  const X = 0.4124 * c[0] + 0.3576 * c[1] + 0.1805 * c[2], Y = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2], Z = 0.0193 * c[0] + 0.1192 * c[1] + 0.9505 * c[2];
  const x = X / (X + Y + Z), y = Y / (X + Y + Z), n = (x - 0.3320) / (0.1858 - y);
  return 449 * n ** 3 + 3525 * n ** 2 + 6823.3 * n + 5520.33;
}
