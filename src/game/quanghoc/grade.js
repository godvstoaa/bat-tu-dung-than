// QUANG HỌC › bảng tra màu 3D: đường cong hiển thị GT7 (Polyphony, SIGGRAPH 2025) + sắc độ theo giờ. Thuần số, chạy được trong Node.
//
// Vì sao không dùng ACES của three: ACES tone-map từng kênh nên vàng nắng ngả chanh, đỏ son ngả cam khi sáng, và cháy trắng sớm (tường
// trắng trong ảnh gốc). GT7 trộn 40 % «theo kênh» với 60 % «giữ sắc độ» trong không gian ICtCp: màu sáng vẫn đúng màu.
// Nướng sẵn vào bảng 32³ nên công thức phức tạp đến đâu cũng chỉ tốn hai lần đọc texture.

export const LUT_N = 32;
export const EV_MIN = -9, EV_MAX = 5; // dải mã hoá log2 của đầu vào (1,0 = 100 nit)
const PEAK = 2.5, ALPHA = 0.25, GRAY = 0.538, LIN = 0.444, TOE = 1.28, BLEND = 0.6, F0 = 0.98, F1 = 1.16;

const K = (LIN - 1) / (ALPHA - 1), KA = PEAK * LIN + PEAK * K, KB = -PEAK * K * Math.exp(LIN / K), KC = -1 / (K * PEAK);
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Đường cong một kênh: chân mềm, giữa tuyến tính, vai hàm mũ tiến tới 250 nit. */
export function curve(x) {
  if (x <= 0) return 0;
  if (x < LIN * PEAK) { const w = ss(0, GRAY, x); return (1 - w) * GRAY * Math.pow(x / GRAY, TOE) + w * x; }
  return KA + KB * Math.exp(x * KC);
}

// ICtCp (BT.2100, PQ) — đầu vào Rec.2020, 1,0 = 100 nit
const m1 = 0.1593017578125, m2 = 78.84375, c1 = 0.8359375, c2 = 18.8515625, c3 = 18.6875;
const pq = (v) => { const y = Math.pow(Math.max(0, v) / 100, m1); return Math.pow((c1 + c2 * y) / (1 + c3 * y), m2); };
const ipq = (v) => { const p = Math.pow(Math.max(0, v), 1 / m2); return 100 * Math.pow(Math.max(0, p - c1) / (c2 - c3 * p), 1 / m1); };
function toUcs(r, g, b, o) {
  const L = pq((1688 * r + 2146 * g + 262 * b) / 4096), M = pq((683 * r + 2951 * g + 462 * b) / 4096), S = pq((99 * r + 309 * g + 3688 * b) / 4096);
  o[0] = 0.5 * (L + M); o[1] = (6610 * L - 13613 * M + 7003 * S) / 4096; o[2] = (17933 * L - 17390 * M - 543 * S) / 4096; return o;
}
function fromUcs(i, t, p, o) {
  const L = ipq(i + 0.00860904 * t + 0.11102963 * p), M = ipq(i - 0.00860904 * t - 0.11102963 * p), S = ipq(i + 0.56003134 * t - 0.32062717 * p);
  o[0] = Math.max(0, 3.43661 * L - 2.50645 * M + 0.06984 * S); o[1] = Math.max(0, -0.79133 * L + 1.9836 * M - 0.19227 * S); o[2] = Math.max(0, -0.02595 * L - 0.09891 * M + 1.12486 * S); return o;
}
const PEAK_I = toUcs(PEAK, PEAK, PEAK, [0, 0, 0])[0];
const TO2020 = [0.6274, 0.3293, 0.0433, 0.0691, 0.9195, 0.0114, 0.0164, 0.0880, 0.8956];
const TO709 = [1.6605, -0.5876, -0.0728, -0.1246, 1.1329, -0.0083, -0.0182, -0.1006, 1.1187];
const mul = (m, r, g, b, o) => { o[0] = m[0] * r + m[1] * g + m[2] * b; o[1] = m[3] * r + m[4] * g + m[5] * b; o[2] = m[6] * r + m[7] * g + m[8] * b; return o; };

const _a = [0, 0, 0], _u = [0, 0, 0], _s = [0, 0, 0], _k = [0, 0, 0], _o = [0, 0, 0];
/** Tone-map GT7: Rec.709 tuyến tính (đã phơi sáng, 1,0 = 100 nit) → Rec.709 tuyến tính 0–1. */
export function gt7(r, g, b, out = [0, 0, 0]) {
  mul(TO2020, r, g, b, _a); for (let i = 0; i < 3; i++) _a[i] = Math.max(0, _a[i]);
  toUcs(_a[0], _a[1], _a[2], _u);
  _k[0] = curve(_a[0]); _k[1] = curve(_a[1]); _k[2] = curve(_a[2]);
  toUcs(_k[0], _k[1], _k[2], _s);
  const ch = 1 - ss(F0, F1, _u[0] / PEAK_I);
  fromUcs(_s[0], _u[1] * ch, _u[2] * ch, _o);
  for (let i = 0; i < 3; i++) _o[i] = Math.min(PEAK, (1 - BLEND) * _k[i] + BLEND * _o[i]) / PEAK;
  mul(TO709, _o[0], _o[1], _o[2], out); for (let i = 0; i < 3; i++) out[i] = Math.min(1, Math.max(0, out[i]));
  return out;
}

/**
 * Sắc độ theo giờ, áp trước tone-map trong không gian log: vùng tối lạnh, vùng sáng ấm (luật tương phản lạnh–ấm của dự án).
 *  sh / hi: hệ số nhân RGB cho vùng tối / vùng sáng · con: tương phản quanh xám giữa · sat: độ bão hoà · night: mắt đêm (Purkinje)
 */
export const LOOKS = {
  day:    { sh: [0.965, 0.995, 1.055], hi: [1.022, 1.003, 0.968], con: 1.075, sat: 1.10, night: 0 },
  golden: { sh: [0.955, 0.985, 1.085], hi: [1.055, 1.000, 0.920], con: 1.090, sat: 1.12, night: 0 },
  night:  { sh: [0.880, 0.985, 1.130], hi: [1.045, 1.000, 0.930], con: 1.060, sat: 1.06, night: 0.42 },
};
const PIV = Math.log2(0.45);
export function grade(r, g, b, L, out) {
  const y = Math.max(1e-6, 0.2126 * r + 0.7152 * g + 0.0722 * b), e = Math.log2(y), t = ss(-5.5, 1.2, e);
  // tương phản trên độ sáng (không trên kênh): bóng không bị ám màu
  const k = Math.pow(2, PIV + (e - PIV) * L.con - e);
  // đêm: vùng rất tối mất dần màu và ngả lam như mắt người
  const pk = L.night * (1 - ss(-6.5, -2.2, e)), sat = L.sat * (1 - pk * 0.7);
  const v = [r, g, b];
  for (let i = 0; i < 3; i++) out[i] = Math.max(0, (y + (v[i] - y) * sat) * k * (L.sh[i] * (1 - t) + L.hi[i] * t));
  if (pk > 0) { out[0] *= 1 - pk * 0.22; out[2] *= 1 + pk * 0.20; }
  return out;
}

const enc = (x) => x <= 0.0031308 ? 12.92 * x : 1.055 * Math.pow(x, 1 / 2.4) - 0.055;
/** Nướng một bảng N³ × RGBA 8 bit, đã mã hoá sRGB. `onSlice(i)` trả true để nhả luồng giữa chừng. */
export function* bakeLut(name, N = LUT_N) {
  const L = LOOKS[name], d = new Uint8Array(N * N * N * 4), t = [0, 0, 0], o = [0, 0, 0];
  const lin = Float64Array.from({ length: N }, (_, i) => Math.pow(2, EV_MIN + (i / (N - 1)) * (EV_MAX - EV_MIN)) - Math.pow(2, EV_MIN));
  let n = 0;
  for (let b = 0; b < N; b++) {
    for (let g = 0; g < N; g++) for (let r = 0; r < N; r++) {
      grade(lin[r], lin[g], lin[b], L, t); gt7(t[0], t[1], t[2], o);
      d[n++] = Math.round(enc(o[0]) * 255); d[n++] = Math.round(enc(o[1]) * 255); d[n++] = Math.round(enc(o[2]) * 255); d[n++] = 255;
    }
    if (b % 4 === 3) yield null;
  }
  return d;
}
export function bakeLutNow(name, N = LUT_N) { const it = bakeLut(name, N); let r = it.next(); while (!r.done) r = it.next(); return r.value; }
