// ============================================================================
//  QUANG HỌC › ĐẦU NGƯỜI hoàn chỉnh (thuần JS, chạy trong Node): ghép nửa khuôn soi gương + tai + nhãn cầu + tuyến lệ + dải mi,
//  tính pháp tuyến, độ khuất (AO), độ cong, độ dày, mặt nạ da và trọng số xương mặt (mí, mắt, hàm, khoé miệng, mày).
//  Bộ phận (aPt): 0 da · 1 nhãn cầu · 2 niêm mạc ướt (tuyến lệ, lòng môi) · 3 mi · 4 răng · 5 lưỡi, túi miệng. Đơn vị ra: mét, gốc giữa hai tâm mắt.
// ============================================================================
import { dungNua, NC, THAM, clamp, mix, ss, nanMat } from './nguoi-khuon.js';
const { abs, min, max, sqrt, hypot, sin, cos, exp, PI, atan2 } = Math;

/** Xương của một đầu: 0–2 lấy từ bộ xương nhân vật, còn lại là xương mặt gắn dưới Head; bốn cái cuối không phải xương mà là chỗ chở số riêng của mỗi đầu */
export const XUONG = ['Head', 'neck', 'nguc', 'miTT', 'miTP', 'miDT', 'miDP', 'matT', 'matP', 'ham', 'mayT', 'mayP', 'khoeT', 'khoeP', 'so', 'so2', 'net', 'net2'];
const B = Object.fromEntries(XUONG.map((n, i) => [n, i]));
/** Bậc chi tiết: bước hàng / cột lấy từ khuôn đầy đủ + số múi của tai và mắt */
export const BAC = [{ r: 1, c: 1, tai: [84, 1], mat: [28, 1] }, { r: 2, c: 2, tai: [26, 2], mat: [16, 2] }, { r: 4, c: 4, tai: [10, 4], mat: [10, 3] }, { r: 8, c: 7, tai: [0, 1], mat: [8, 5] }];
const GIU_C = [0, 12, 18, 36, 38, NC - 1], GIU_G = new Set(['tran', 'may', 'mi', 'mi2', 'bo2', 'bong', 'mui', 'day', 'nhan', 'moiT', 'mo2', 'mo3', 'moiD', 'cam', 'duoi', 'ham', 'co']);
export function chonHangCot(hang, L) { // giữ mọi đường mốc (mí, môi, viền hàm), bỏ bớt hàng xen giữa
  const rs = [], n = hang.length; let dem = 0; for (let r = 0; r < n; r++) { const moc = r === 0 || r === n - 1 || (hang[r].g !== hang[r - 1].g && GIU_G.has(hang[r].g)) || hang[r + 1]?.g !== hang[r].g || hang[r].g === 'mi2' || hang[r].g === 'mo2' || hang[r].g === 'bo2' || hang[r].g === 'mo3'; if (L.r > 4 && (/^(mi2|bo2|mo2|mo3)$/.test(hang[r].g) || (moc && /^(day|nhan|may|duoi)$/.test(hang[r].g) && hang[r].t > 0))) continue; if (moc || dem % L.r === 0) { rs.push(r); dem = 1; } else dem++; }
  const cs = []; for (let c = 0; c < NC; c++) if (GIU_C.includes(c) || (c % L.c === 0 && !GIU_C.some((g) => abs(g - c) < L.c * 0.5))) cs.push(c);
  return [rs, cs];
}

// ---------------------------------------------------------------------------------------------------------------- tai
const VIEN = [[0, 17.5], [30, 20], [60, 25], [80, 29], [100, 29.6], [120, 26.4], [140, 20.6], [160, 15.4], [180, 12], [200, 11.5], [220, 13.4], [240, 18.6], [260, 25.4], [275, 28.6], [290, 27.6], [310, 23], [330, 19.4], [345, 18], [360, 17.5]];
const vien = (d) => { d = ((d % 360) + 360) % 360; let i = 0; while (VIEN[i + 1][0] < d) i++; const [a, x] = VIEN[i], [b, y] = VIEN[i + 1], t = (d - a) / (b - a); return mix(x, y, t * t * (3 - 2 * t)); };
const gd = (d, d0, s) => { let e = ((d - d0 + 540) % 360) - 180; return exp(-((e / s) ** 2)); }, g1 = (x, m, s) => exp(-(((x - m) / s) ** 2));
function caoTai(p, d) { // độ nổi của vành tai theo bán kính tỉ đối p và góc d
  const gt = ss(-38, -8, ((d + 180) % 360) - 180) * (1 - ss(150, 182, ((d + 180) % 360) - 180)); // vành ngoài chạy từ sau lên trước
  const ra = mix(0.55, 0.66, ss(-70, 20, ((d + 180) % 360) - 180)) - 0.05 * gd(d, 95, 26), doi = gd(d, 20, 62) + gd(d, 70, 30) * 0.5;
  let h = 4.4 * g1(p, 0.925, 0.075) * gt - 1.0 * g1(p, 0.79, 0.07) * gt + 3.4 * g1(p, ra, 0.10) * clamp(doi) - 9 * (1 - ss(ra - 0.22, ra + 0.02, p)) * (1 - 0.35 * gd(d, 100, 30)); // vành, rãnh thuyền, gờ đối, lòng xoăn
  h += 2.6 * g1(p, 0.72, 0.09) * gd(d, 122, 16) - 1.4 * g1(p, 0.74, 0.09) * gd(d, 104, 10); // hai chạc gờ đối, hố tam giác
  h += 4.6 * g1(p, 0.66, 0.24) * gd(d, 190, 20) + 3.6 * g1(p, 0.50, 0.12) * gd(d, 298, 17) - 2.6 * g1(p, 0.44, 0.12) * gd(d, 258, 14); // bình tai, đối bình, khuyết
  return h + 3.2 * g1(p, 0.34, 0.12) * gd(d, 172, 14) + 1.2 * ss(0.5, 0.9, p) * gd(d, 278, 26);
}
function tai(q, [mui, buoc]) {
  const vong = [0, 0.12, 0.25, 0.35, 0.44, 0.52, 0.60, 0.68, 0.76, 0.84, 0.90, 0.95, 0.985, 1].filter((_, i, a) => i % buoc === 0 || i === a.length - 1 || (buoc > 1 && i === 10)), P = [], V = [], sc = (1 - q.nu * 0.055 - q.be * 0.03) * (1 + q.tuoi * 0.09), U = [0.47, 0, -0.883], W = [0.883, 0, 0.47], n12 = 12 * PI / 180, C = [68.6 - q.nu * 2.6, -15.5, -80.5];
  const put = (u, v, w, p, d, sau) => { u *= sc; v *= sc; const a = u * cos(n12) + v * sin(n12), b = v * cos(n12) - u * sin(n12); P.push(C[0] + U[0] * a + W[0] * w, C[1] + b, C[2] + U[2] * a + W[2] * w); V.push([p, d, sau]); };
  const nr = vong.length; for (let i = 0; i < nr; i++) for (let j = 0; j < mui; j++) { const d = j / mui * 360, r = vong[i] * vien(d), a = d * PI / 180; put(4 + r * cos(a), 1 + r * sin(a), caoTai(vong[i], d) + 3, vong[i], d, 0); }
  const sau = buoc > 2 ? [0.6] : [0.97, 0.8, 0.5]; for (const p of sau) for (let j = 0; j < mui; j++) { const d = j / mui * 360, r = p * vien(d), a = d * PI / 180; put(4 + r * cos(a), 1 + r * sin(a), mix(caoTai(0.93, d) - 1.4, -9, ss(1, 0.5, p)) + 1.4, p, d, 1); }
  const ix = [], tong = nr + sau.length; for (let i = 0; i < tong - 1; i++) for (let j = 0; j < mui; j++) { const a = i * mui + j, b = i * mui + (j + 1) % mui, c = a + mui, d = b + mui; ix.push(a, c, b, b, c, d); }
  return { P, V, ix };
}

// ---------------------------------------------------------------------------------------------------------------- nhãn cầu (giác mạc lồi 1,1 mm)
function nhan([mui, buoc], M) {
  const kl = max(0, (M.xo - M.eye[0] + 1.4) / 12 - 1), km = max(0, (M.eye[0] - M.xi + 1.2) / 12 - 1), goc = [0, 6, 12, 17, 21, 24.5, 27.5, 30.5, 34, 40, 48, 56, 65, 75, 86].filter((_, i, a) => i % buoc === 0 || i === a.length - 1), P = [], V = [], ix = [];
  for (const g of goc) for (let j = 0; j < mui; j++) { const a = g * PI / 180, t = j / mui * 2 * PI, c = 5.29, s = 7.8 * 7.8 - c * c * sin(a) ** 2, r0 = s > 0 ? c * cos(a) + sqrt(s) : 12, r = mix(r0, 12, ss(27, 31, g)), ng = cos(t) > 0, c2 = cos(t) ** 2, k = ss(44, 90, g), keo = 1 + (ng ? kl : km) * 1.02 * k * c2; P.push(r * sin(a) * cos(t) * keo, r * sin(a) * sin(t), r * cos(a) + (ng ? -3.4 : 2.6) * k * c2); V.push(1 - ss(46, 80, g)); } // ngoài 46°: kết mạc căng tới hai khoé, đứng yên theo hốc mắt
  for (let i = 0; i < goc.length - 1; i++) for (let j = 0; j < mui; j++) { const a = i * mui + j, b = i * mui + (j + 1) % mui, c = a + mui, d = b + mui; ix.push(a, c, b, b, c, d); }
  return { P, V, ix };
}

// ---------------------------------------------------------------------------------------------------------------- mặt nạ da theo vị trí khuôn
/** Đường mày trong hệ mm: s 0 (đầu trong) … 1 (đuôi) → [x, y, nửa bề dày] */
export const may = (q, s) => { const n = q.nu, x = mix(12.5 - n * 0.6, 52.5 - n * 1.5, s), cong = 3.0 + n * 0.8, y = 17.4 + n * 0.6 + cong * sin(clamp(s * 1.02) ** 1.25 * PI * 0.98) - 1.6 * s + 0.8 * q.may + q.mayY + q.mayN * s; return [x, y, (3.5 - n * 1.15) * (0.72 + 0.5 * s * (1 - s) * 4 * 0.6) * (1 - 0.74 * ss(0.55, 1, s))]; };
function toaMay(q, x, y) { let b = 1e9, bs = 0; for (let i = 0; i <= 24; i++) { const s = -0.12 + i / 24 * 1.24, [mx, my] = may(q, s), d = (x - mx) ** 2 + ((y - my) * 0.8) ** 2; if (d < b) { b = d; bs = s; } } for (let st = 0.026, i = 0; i < 7; i++, st *= 0.5) for (const s of [bs - st, bs + st]) { const [mx, my] = may(q, s), d = (x - mx) ** 2 + ((y - my) * 0.8) ** 2; if (d < b) { b = d; bs = s; } } const [, my, h] = may(q, clamp(bs)); return [bs, (y - my) / max(h, 0.6), sqrt(b)]; }

// ---------------------------------------------------------------------------------------------------------------- khoang miệng
/** Hai cung răng, lưỡi, túi tối sau môi: chỉ thấy khi hàm hạ (nguoi.js › songMieng). Cung răng là nửa bầu dục 27 × 40 mm, mặt răng cửa trên lùi sau khe môi 7,6 mm, bờ cắn thấp hơn mép môi trên 1–3 mm
 *  (nữ, trẻ lộ nhiều hơn; già lộ ít). Miệng túi trùng khít hàng đỉnh trong cùng của môi (vien: chỉ số đỉnh da) nên không có khe nhìn xuyên đầu.
 *  Ra: { P mm, U [cung răng 0…1, cao thân răng 0…1], B bộ phận, L [cao so với mép môi, theo hàm], O độ khuất, W phần theo hàm, S đỉnh da chép trọng số, T mặt trong của răng, I } */
function khoangMieng({ P: H, hang, M, q, D }, bac, vien) {
  const P = [], U = [], B4 = [], L = [], O = [], W = [], S = [], T = [], I = [], xa = bac > 1 /* đầu 27–62 điểm ảnh: chỉ hàm trên và túi tối, 124 tam giác, để cười và nói ở xa không nhìn xuyên đầu */, k = M.ml / 25, r0 = hang.reduce((a, h, i) => (h.g === 'moiT' ? i : a), 0), st = M.st(0), Z = H[r0 * NC * 3 + 2];
  const dinh = (x, y, z, o) => { P.push(x, y, z); U.push(o.u ?? 0, o.v ?? 0); B4.push(o.b, o.c ?? 0); L.push(clamp(0.5 + (y - st) / 40), o.w); O.push(o.o); W.push(o.w); S.push(o.s ?? -1); T.push(o.t ?? 0); return P.length / 3 - 1; };
  const luoi = (o, a, b, lat) => { for (let i = 0; i < a - 1; i++) for (let j = 0; j < b - 1; j++) { const p = o + i * b + j, r = p + b; if (lat) I.push(p, p + 1, r, r, p + 1, r + 1); else I.push(p, r, p + 1, p + 1, r, r + 1); } };
  // răng: cột theo cung, hàng từ bờ cắn tới lợi
  for (const tren of xa ? [1] : [1, 0]) {
    const nc = xa ? 11 : bac ? 17 : 37, nh = xa ? 2 : bac ? 3 : 5, R = (tren ? 27 : 25) * k, SA = (tren ? 40 : 37.5) * k, zt = Z - (tren ? 7.6 : 9.7), lo = tren ? -(2.0 + 0.9 * q.nu + 0.5 * q.be - 1.2 * q.tuoi) - (q.rang || 0) : -1.3, cao = tren ? 11.5 : 9.6, G = 64 * PI / 180, o = P.length / 3, cung = [0]; for (let i = 1; i <= 200; i++) { const f = i / 200 * G; cung.push(cung[i - 1] + hypot(R * cos(f), SA * sin(f)) * G / 200); }
    for (let i = 0; i < nc; i++) { const f = (i / (nc - 1) * 2 - 1) * G, s = cung[Math.round(abs(f) / G * 200)] / k, x = R * sin(f), z = zt - SA * (1 - cos(f)); for (let j = -2; j < nh; j++) { /* hai hàng âm: mặt trong của răng, vòng qua bờ cắn */ const v = j < 0 ? -1 - j : j / (nh - 1), y = st + lo + (tren ? 1 : -1) * (cao * v + (j < 0 ? 0.5 : 0)) + (tren ? 1.6 : 1.2) * (1 - cos(f)) * 2, ra = j < 0 ? -2.2 - 3.6 * v - 2.5 * ss(18, 34, s) : 0.9 * (1 - v) - 0.8 * v * v + 0.5 * sin(v * PI), nx = sin(f) * SA, nz = cos(f) * R, l = hypot(nx, nz); dinh(x + nx / l * ra, y, z + nz / l * ra, { u: clamp(0.5 + Math.sign(f) * s / 116), v, b: 4, c: tren, t: j < 0 ? 1 : 0, w: tren ? 0 : 1, o: mix(0.62, 0.07, ss(8, 40, s)) }); } }
    luoi(o, nc, nh + 2, !tren);
  }
  // lưỡi: mặt trên phồng, rãnh giữa, đầu lưỡi chúc xuống sau răng cửa dưới
  if (!xa) { const a = bac ? 7 : 11, b = bac ? 5 : 8, o = P.length / 3; for (let i = 0; i < a; i++) for (let j = 0; j < b; j++) { const u = i / (a - 1) * 2 - 1, v = j / (b - 1), x = u * mix(11.5, 18, ss(0, 0.5, v)) * k, y = st - 7.6 + 3.4 * sqrt(max(0, 1 - u * u)) + 3.0 * sin(min(v * 1.2, 1) * PI * 0.62) - 3.2 * (1 - v) ** 4 - 0.8 * exp(-((u / 0.16) ** 2)) * ss(0.1, 0.4, v); dinh(x, y, Z - 12.2 - 25 * v - 3.2 * u * u, { b: 5, c: 1, w: 1, o: mix(0.62, 0.12, ss(0.05, 0.9, v)) }); } luoi(o, a, b, false); }
  // túi miệng: vành trùng hàng đỉnh trong của môi → loe ra trong má → khép về phía họng
  { const n = vien.length, o = P.length / 3, vong = [[1, 0, 0, 0.30], [30.5, 13.5, 11, 0.16], [31, 12, 27, 0.07], [15, 6, 43, 0.03]], cd = xa ? [0, 2] : bac ? [0, 1, 3] : [0, 1, 2, 3], nv = cd.length;
    for (let t = 0; t < nv; t++) for (let i = 0; i < n; i++) { const e = vien[i], [R, h, sau, ao] = vong[cd[t]]; if (!t) { dinh(e.x, e.y, e.z, { b: 5, w: e.tren ? 0 : 1, o: ao, s: e.i }); continue; } const u = clamp(e.x / M.ml, -1, 1), c = sqrt(max(0, 1 - u * u)), x = u * R * k, y = st - 1.5 + (e.tren ? 1 : -1) * h * c; let z = Z - sau - 5 * u * u * (t < 2 ? 1 : 0); for (let g = 0; g < 26 && D(abs(x), y, z) > -4.5; g++) z -= 1; dinh(x, y, z, { b: 5, w: e.tren ? 0.5 - 0.5 * c : 0.5 + 0.5 * c, o: ao }); }
    for (let t = 0; t < nv - 1; t++) for (let i = 0; i < n; i++) { const a = o + t * n + i, b = o + t * n + (i + 1) % n, c = a + n, d = b + n; I.push(a, c, b, b, c, d); } const g = o + (nv - 1) * n; for (let i = 1; i < n - 1; i++) I.push(g, g + i + 1, g + i); }
  return { P, U, B4, L, O, W, S, T, I, sau: O.map((_, i) => max(0, Z - P[i * 3 + 2])), n: P.length / 3 };
}

/** Dựng một đầu ở một bậc chi tiết. half: kết quả dungNua(q) (toạ độ đã pha trộn cũng được, miễn cùng hàng / cột). */
export function ghepDau(half, bac = 0, opt = {}) {
  const { P: H, hang, M, q, D } = half, L = BAC[bac], [rs, cs] = chonHangCot(hang, L), nr = rs.length, nh = cs.length, F = 2 * nh - 1, coTai = L.tai[0] > 0 && !opt.khongTai;
  const T = coTai ? tai(q, L.tai) : { P: [], V: [], ix: [] }, N = nhan(L.mat, M), nT = T.P.length / 3, nN = N.P.length / 3, nS = nr * F, nMi = bac < 2 ? 2 * 2 * (nh > 30 ? 25 : 13) * 3 : 0, nLe = bac < 2 ? 2 * 24 : 0;
  const KM = bac < 3 && !opt.khongMieng ? (() => { // vành túi miệng: hàng đỉnh trong cùng của môi trên rồi môi dưới, đi một vòng
    const rT = rs.reduce((p, r, a) => (hang[r].g === 'mo2' ? a : p), -1), rD = rs.findIndex((r) => hang[r].g === 'mo3'), v = []; if (rT < 0 || rD < 0) return null;
    const cm = cs.findIndex((c) => H[(rs[rT] * NC + c) * 3] >= M.ml - 0.05); if (cm < 2) return null; /* tới tận đỉnh khoé, nơi hai môi hàn vào nhau */
    for (const [a, sg] of [[rT, 1], [rD, -1]]) for (let e = -cm; e <= cm; e++) { const b = e * sg, i = (rs[a] * NC + cs[abs(b)]) * 3; v.push({ x: H[i] * (b < 0 ? -1 : 1), y: H[i + 1], z: H[i + 2], tren: sg > 0, i: a * F + b + nh - 1 }); }
    return khoangMieng(half, bac, v); })() : null, tot = nS + 2 * nT + 2 * nN + nLe + nMi + (KM ? KM.n : 0);
  const pos = new Float32Array(tot * 3), nor = new Float32Array(tot * 3), uv = new Float32Array(tot * 2), A = new Uint8Array(tot * 4), C = new Uint8Array(tot * 4), pt = new Uint8Array(tot * 4), SI = new Uint8Array(tot * 4), SW = new Uint8Array(tot * 4), vc = new Float32Array(tot), ix = [];
  const u8 = (x) => max(0, min(255, Math.round(x * 255))), ex = M.eye[0], ta = q.tuoi;
  // ----- trọng số xương
  const zMi = 13.4, goc = 0.62; // khép hết: mí trên xoay 0,62 rad quanh tâm mắt
  const datW = (i, w) => { const l = Object.entries(w).filter((e) => e[1] > 0.004).sort((a, b) => b[1] - a[1]).slice(0, 4), s = l.reduce((a, e) => a + e[1], 0) || 1; let con = 255; l.forEach(([b, v], k) => { const x = k === l.length - 1 ? con : min(con, Math.round(v / s * 255)); SI[i * 4 + k] = B[b]; SW[i * 4 + k] = x; con -= x; }); };
  const coW = (y, z) => { const t = ss(-96, -150, y - (z + 60) * 0.12), b = ss(-150, -190, y); return { Head: 1 - t, neck: t * (1 - b), nguc: t * b }; };
  // ----- da
  for (let a = 0; a < nr; a++) for (let b = -nh + 1; b < nh; b++) {
    const r = rs[a], c = cs[abs(b)], k = (r * NC + c) * 3, i = a * F + b + nh - 1, sg = b < 0 ? -1 : 1, x = H[k], y = H[k + 1], z = H[k + 2], { g, t } = hang[r], S = sg > 0 ? 'T' : 'P';
    pos[i * 3] = x * sg; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z; vc[i] = g === 'ham' ? t : g === 'co' ? 1 : 0;
    const w = coW(y, z), hd = w.Head; let m = 0;
    if ((g === 'may' || g === 'mi' || g === 'mi2') && x > M.xi && x < M.xo && z > -40) { /* z: các hàng này vòng cả ra sau gáy; thiếu điều kiện này thì mí cụp là sọ thủng hình con mắt */ const up = M.up(x), lo = M.lo(x), can = (up - lo) * 0.86 / (goc * max(5, 0.5 * (zMi + z)) ), f = g === 'may' ? 0.34 * (1 - ss(0, 11, y - M.crease(x))) : g === 'mi2' ? 1 : mix(0.34, 1, ss(0, 0.8, t)); m = clamp(can) * f; w['miT' + S] = m; w.Head = hd * (1 - m); }
    else if ((g === 'bong' || g === 'bo2') && x > M.xi && x < M.xo && z > -40) { const up = M.up(x), lo = M.lo(x); m = clamp((up - lo) / 9.5) * (g === 'bo2' ? 1 : 1 - ss(0, 0.6, t)); w['miD' + S] = m; w.Head = hd * (1 - m); }
    else if ((g === 'may' || (g === 'tran' && t > 0.55)) && z > -40) { const f = ss(8, 20, y) * (1 - ss(34, 58, y)) * (1 - ss(46, 62, x)) * ss(3, 14, x); w['may' + S] = f; w.Head = hd * (1 - f); }
    else if (y < -40 && y > -112 && z > -66) { // hàm dưới và khoé miệng
      const trong = ss(M.ml - 13, M.ml - 0.4, x) ** 1.5, /* trải trên nửa môi ngoài: miệng mở thành bầu dục; dồn trong 5 mm cuối thì ra hình thang có góc gãy */ lien = (1 - ss(-52, -74, y)) , duoi = g === 'moiD' || g === 'mo3' || g === 'cam' || g === 'duoi' || g === 'ham', gam = g === 'ham' ? 1 - t : 1, /* gầm cằm: phần theo hàm giảm đều tới góc cổ (~45 mm); dồn trong 14 mm thì há rộng là da gập đè lên nhau */ j = duoi ? (1 - ss(-34, -62, z)) * (1 - ss(M.ml * 0.92, M.ml + 24, x) * 0.62) * gam : 0, kh = exp(-(((x - M.ml - 1) / 11) ** 2) - ((y + 61) / 12) ** 2) * (g === 'nhan' || duoi || g === 'moiT' || g === 'mo2' ? 1 : 0.8);
      const lx = (1 - ss(-34, -62, z)) * (1 - ss(M.ml * 0.92, M.ml + 24, x) * 0.62) * (1 - lien) * gam, khe = g === 'mo2' || g === 'mo3' ? 1 : g === 'moiT' ? t * t : g === 'moiD' ? (1 - t) ** 2 : 0, je = mix(j, lx, trong * max(khe, exp(-(((y + 62) / 17) ** 2)))); /* khe: hai hàng đỉnh trùng nhau từ khoé miệng ra sau gáy phải theo hàm như nhau, không thì há miệng là má nứt một đường */ w.ham = je * hd; w['khoe' + S] = kh * 0.8 * hd * (1 - je * 0.35); w.Head = max(0, hd - w.ham - w['khoe' + S]); }
    datW(i, w);
    // mặt nạ
    const mo = g === 'moiT' ? t : g === 'moiD' ? 1 - t : 0, trongMoi = x < M.ml && z > -20, moi = (g === 'moiT' || g === 'moiD' || g === 'mo2' || g === 'mo3') && trongMoi ? (g === 'mo2' || g === 'mo3' ? 1 : ss(-0.04, 0.34 - 0.08 * q.nu, mo)) * (1 - ss(M.ml - 1.6, M.ml, x)) : 0;
    const [bs, bt, bd] = bac < 3 || g === 'may' || g === 'tran' ? toaMay(q, x, y) : [0, 9, 99]; uv[i * 2] = clamp(0.1 + bs * 0.8); uv[i * 2 + 1] = clamp(0.5 + bt * 0.22);
    const mayM = z > -20 && y > 8 && y < 40 ? 1 - ss(4.6, 9.6, bd) : 0;
    const hong = clamp(0.62 * exp(-(((x - 36) / 15) ** 2) - ((y + 26) / 14) ** 2) + 0.42 * exp(-((x / 15) ** 2) - ((y + 32) / 10) ** 2) * ss(10, 24, z) + 0.35 * exp(-(((x - 33) / 17) ** 2) - ((y - 6) / 8) ** 2) + 0.30 * exp(-((x / 16) ** 2) - ((y + 90) / 10) ** 2));
    const rau = z > -58 ? clamp((exp(-((x / 30) ** 2) - ((y + 49) / 5.5) ** 2) * ss(-43, -46, y) + ss(-66, -76, y + max(0, x - 26) * -0.35) * (1 - ss(-112, -128, y)) * (0.35 + 0.65 * ss(70, 52, x)) + 0.5 * exp(-(((x - 58) / 9) ** 2)) * ss(-20, -40, y) * ss(-110, -90, y)) * (1 - moi)) : 0;
    const quang = exp(-(((x - 31) / 14) ** 2) - ((y + 11.5) / 4.6) ** 2) + 0.55 * exp(-(((x - 17) / 6) ** 2) - ((y + 1) / 7) ** 2); // quầng mắt
    // độ khuất từ hàm khoảng cách + khe mí, khe môi
    pt[i * 4] = 0; pt[i * 4 + 1] = u8(moi); pt[i * 4 + 2] = u8(mayM); pt[i * 4 + 3] = u8(clamp(quang * (0.55 + ta * 0.5)));
    A[i * 4 + 1] = u8(hong); A[i * 4 + 2] = u8(rau); A[i * 4 + 3] = u8(0.10 + 0.5 * exp(-(((x - 15) / 5) ** 2) - ((y + 36) / 7) ** 2)); // hồng · râu · mỏng (cánh mũi)
    { const m = z > -40 ? clamp(min(x - M.xi + 0.4, M.xo + 0.4 - x) / 1.6) : 0; C[i * 4 + 3] = u8(g === 'mi2' || g === 'bo2' ? 0.8 * m : g === 'mi' ? 0.35 * t ** 3 * m : (g === 'mo2' || g === 'mo3') && x < M.ml - 0.4 && z > -20 ? 1 : 0); } // mí: đỏ ẩm dần tới bờ
  }
  const khe = (r) => { const g = hang[r].g, h = hang[rs[rs.indexOf(r) + 1]]?.g; return (g === 'mi2' && h === 'bo2') || (g === 'mo2' && h === 'mo3') || (L.r > 4 && ((g === 'mi' && h === 'bong') || (g === 'moiT' && h === 'moiD'))); };
  for (let a = 0; a < nr - 1; a++) { const ho = khe(rs[a]), kin = L.r > 4 && hang[rs[a]].g === 'moiT'; for (let b = 0; b < F - 1; b++) { if (ho && !kin) continue; const p = a * F + b, o = p + 1, s = p + F, t = s + 1, zero = (i, j) => pos[i * 3] === pos[j * 3] && pos[i * 3 + 1] === pos[j * 3 + 1] && pos[i * 3 + 2] === pos[j * 3 + 2]; if (!(zero(p, s) && zero(o, t)) && !zero(p, o)) ix.push(p, s, o); if (!(zero(p, s) && zero(o, t)) && !zero(s, t)) ix.push(o, s, t); } }
  // ----- tai
  let o = nS; for (const sg of [1, -1]) { for (let i = 0; i < nT; i++) { const v = o + i, [p, d, sau] = T.V[i]; pos[v * 3] = T.P[i * 3] * sg; pos[v * 3 + 1] = T.P[i * 3 + 1]; pos[v * 3 + 2] = T.P[i * 3 + 2]; datW(v, { Head: 1 }); A[v * 4 + 1] = u8(0.10 + 0.16 * ss(0.6, 1, p)); A[v * 4 + 3] = u8(0.78 - 0.34 * (1 - ss(0.3, 0.8, p))); const day = sau ? 0.75 : clamp(0.36 + 0.64 * ss(-6, 3.5, caoTai(p, d))) * mix(1, 0.55, gd(d, 200, 40) * (1 - ss(0.2, 0.55, p))); C[v * 4] = u8(day); uv[v * 2 + 1] = 1; }
    for (let i = 0; i < T.ix.length; i += 3) { const [a, b, c] = [T.ix[i] + o, T.ix[i + 1] + o, T.ix[i + 2] + o]; if (sg > 0) ix.push(a, b, c); else ix.push(a, c, b); } o += nT; }
  // ----- nhãn cầu
  const o1 = o; for (const sg of [1, -1]) { for (let i = 0; i < nN; i++) { const v = o + i; pos[v * 3] = (N.P[i * 3] + ex) * sg; pos[v * 3 + 1] = N.P[i * 3 + 1]; pos[v * 3 + 2] = N.P[i * 3 + 2]; datW(v, { [sg > 0 ? 'matT' : 'matP']: N.V[i], Head: 1 - N.V[i] }); pt[v * 4] = 1; uv[v * 2] = N.P[i * 3] / 26 + 0.5; uv[v * 2 + 1] = N.P[i * 3 + 1] / 26 + 0.5; C[v * 4] = 255; }
    for (let i = 0; i < N.ix.length; i += 3) { const a = N.ix[i] + o, b = N.ix[i + 1] + o, c = N.ix[i + 2] + o; if (sg > 0) ix.push(a, b, c); else ix.push(a, c, b); } o += nN; }
  const o2 = o;
  // ----- cục lệ: bầu nhỏ hồng ướt ở khoé trong
  if (nLe) for (const sg of [1, -1]) { for (let i = 0; i < 4; i++) for (let j = 0; j < 6; j++) { const v = o + i * 6 + j, a = i / 3 * PI * 0.52, b = j / 6 * 2 * PI; pos[v * 3] = (M.xi + 1.5 + 4.4 * sin(a) * cos(b)) * sg; pos[v * 3 + 1] = M.yi + 0.3 + 3.0 * sin(a) * sin(b); pos[v * 3 + 2] = 3.6 + 3.5 * cos(a); datW(v, { Head: 1 }); pt[v * 4] = 2; pt[v * 4 + 1] = 150; C[v * 4] = 190; }
    for (let i = 0; i < 3; i++) for (let j = 0; j < 6; j++) { const a = o + i * 6 + j, b = o + i * 6 + (j + 1) % 6, c = a + 6, d = b + 6; if (sg > 0) ix.push(a, c, b, b, c, d); else ix.push(a, b, c, b, d, c); } o += 24; }
  // ----- dải mi: ba hàng điểm cong ra ngoài
  if (nMi) { const n = nh > 30 ? 25 : 13; for (const sg of [1, -1]) for (const tr of [1, 0]) { for (let i = 0; i < n; i++) { const u = i / (n - 1), x = mix(M.xi + 1.2, M.xo + (tr ? 0.7 : -0.6), u), xc = min(x, M.xo - 0.1), y0 = tr ? M.up(xc) : M.lo(xc), dx = x - ex, R = 14.0, z0 = max(sqrt(max(0, R * R - dx * dx - y0 * y0)), mix(7.4, 1.8, u) + 0.4), dai = (tr ? 7.6 + q.nu * 2.6 : 3.8 + q.nu) * (0.62 + 0.38 * sin(clamp(u * 0.9 + 0.12) * PI)) * (1 - ta * 0.35), xoe = (u - 0.42) * (tr ? 0.75 : 0.5), S = sg > 0 ? 'T' : 'P', can = clamp((M.up(xc) - M.lo(xc)) * 0.86 / (goc * max(5, 0.5 * (zMi + z0))));
        for (let j = 0; j < 3; j++) { const v = o + i * 3 + j, t = j / 2, up = tr ? mix(-0.1, 1.25, t) : mix(0.0, -0.85, t), l = dai * t; pos[v * 3] = (x + xoe * l) * sg; pos[v * 3 + 1] = y0 + (tr ? -0.1 : 0.15) + up * l * 0.62 + (tr ? -0.5 * sin(t * PI) : 0); pos[v * 3 + 2] = z0 + 0.35 + l * (0.72 - 0.2 * t); uv[v * 2] = u; uv[v * 2 + 1] = t; pt[v * 4] = 3; pt[v * 4 + 1] = tr ? 255 : 0; C[v * 4] = 255; datW(v, tr ? { ['miT' + S]: can, Head: 1 - can } : { ['miD' + S]: clamp((M.up(xc) - M.lo(xc)) / 9.5), Head: 1 - clamp((M.up(xc) - M.lo(xc)) / 9.5) }); nor[v * 3 + 2] = 1; } }
      for (let i = 0; i < n - 1; i++) for (let j = 0; j < 2; j++) { const a = o + i * 3 + j, b = a + 3; ix.push(a, b, a + 1, a + 1, b, b + 1, a, a + 1, b, a + 1, b + 1, b); } o += n * 3; } }
  // ----- khoang miệng
  const oK = o; if (KM) { const f = nanMat(q), p = [0, 0, 0]; for (let i = 0; i < KM.n; i++) { const v = o + i, s = KM.S[i], w = KM.W[i]; for (let e = 0; e < 3; e++) p[e] = KM.P[i * 3 + e]; if (KM.B4[i * 2] === 4 || KM.B4[i * 2 + 1]) { const y = p[1], y0 = M.st(0); p[1] = y0; f(p); p[1] += y - y0; } else f(p); /* răng, lưỡi dời cả khối theo khe môi: nắn từng điểm thì ai cằm ngắn cũng bị ép răng dẹt 30 % */ pos[v * 3] = p[0]; pos[v * 3 + 1] = p[1]; pos[v * 3 + 2] = p[2]; uv[v * 2] = KM.U[i * 2]; uv[v * 2 + 1] = KM.U[i * 2 + 1]; pt[v * 4] = KM.B4[i * 2]; pt[v * 4 + 1] = KM.B4[i * 2 + 1] * 255; pt[v * 4 + 2] = KM.T[i] * 255; A[v * 4] = u8(KM.L[i * 2]); A[v * 4 + 1] = u8(KM.L[i * 2 + 1]); A[v * 4 + 3] = u8(KM.sau[i] / 64); C[v * 4] = u8(KM.O[i]); if (s >= 0) for (let e = 0; e < 4; e++) { SI[v * 4 + e] = SI[s * 4 + e]; SW[v * 4 + e] = SW[s * 4 + e]; } else datW(v, { Head: 1 - w, ham: w }); }
    for (const i of KM.I) ix.push(i + o); o += KM.n;
    for (let i = ix.length - KM.I.length; i < ix.length; i += 3) { const [a, b, c] = [ix[i] * 3, ix[i + 1] * 3, ix[i + 2] * 3], ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2], nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; for (const v of [a, b, c]) { nor[v] += nx; nor[v + 1] += ny; nor[v + 2] += nz; } }
    for (let i = oK; i < o; i++) { const l = hypot(nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]) || 1; for (let e = 0; e < 3; e++) nor[i * 3 + e] /= l; } }
  // ----- pháp tuyến da + tai (hàn theo vị trí), độ cong
  const key = new Map(), rep = new Int32Array(o1); for (let i = 0; i < o1; i++) { const s = `${Math.round(pos[i * 3] * 50)},${Math.round(pos[i * 3 + 1] * 50)},${Math.round(pos[i * 3 + 2] * 50)}`; let v = key.get(s); if (v === undefined) key.set(s, v = i); rep[i] = v; }
  const cong = new Float32Array(o1), dai = new Float32Array(o1), tinh = (i0, i1) => { for (let i = 0; i < ix.length; i += 3) { const a = ix[i], b = ix[i + 1], c = ix[i + 2]; if (a < i0 || a >= i1) continue; const ux = pos[b * 3] - pos[a * 3], uy = pos[b * 3 + 1] - pos[a * 3 + 1], uz = pos[b * 3 + 2] - pos[a * 3 + 2], vx = pos[c * 3] - pos[a * 3], vy = pos[c * 3 + 1] - pos[a * 3 + 1], vz = pos[c * 3 + 2] - pos[a * 3 + 2], nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; for (const e of [a, b, c]) { const v = (e < o1 ? rep[e] : e) * 3; nor[v] += nx; nor[v + 1] += ny; nor[v + 2] += nz; } } };
  tinh(0, o2 + nLe);
  for (let i = 0; i < o2 + nLe; i++) { const v = i < o1 ? rep[i] : i; if (v === i) { const l = hypot(nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]) || 1; nor[i * 3] /= l; nor[i * 3 + 1] /= l; nor[i * 3 + 2] /= l; } else for (let e = 0; e < 3; e++) nor[i * 3 + e] = nor[v * 3 + e]; }
  for (let i = 0; i < ix.length; i += 3) for (let e = 0; e < 3; e++) { const a = ix[i + e], b = ix[i + (e + 1) % 3]; if (a >= o1 || b >= o1) continue; const dx = pos[b * 3] - pos[a * 3], dy = pos[b * 3 + 1] - pos[a * 3 + 1], dz = pos[b * 3 + 2] - pos[a * 3 + 2], l2 = dx * dx + dy * dy + dz * dz; if (l2 < 0.01) continue; const s = ((nor[b * 3] - nor[a * 3]) * dx + (nor[b * 3 + 1] - nor[a * 3 + 1]) * dy + (nor[b * 3 + 2] - nor[a * 3 + 2]) * dz) / l2; for (const v of [rep[a], rep[b]]) { cong[v] += abs(s); dai[v]++; } }
  // độ khuất: đo khoảng cách tới da dọc pháp tuyến (Quilez) — hốc mắt, cạnh mũi, dưới cằm, sau hàm; khe mí / môi cộng riêng
  for (let a = 0; a < nr; a++) for (let b = 0; b < nh; b++) { const i = a * F + b + nh - 1, x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2], nx = nor[i * 3], ny = nor[i * 3 + 1], nz = nor[i * 3 + 2], g = hang[rs[a]].g, t = hang[rs[a]].t; let s = 0, w = 1; if (D && a > 2) { const d0 = min(0, D(x, y, z)); for (const h of [2.5, 6, 12, 22]) { s += max(0, h - D(x + nx * h, y + ny * h, z + nz * h) + d0 * exp(-h / 15)) / h * w; w *= 0.72; } }
    let ao = clamp(1 - s * 0.42); if (g === 'mi') ao = max(0.70, mix(1, ao, 0.5)); if (g === 'bong' && t < 0.4) ao = max(0.6, ao); const ko = (g === 'moiT' ? t : g === 'moiD' ? 1 - t : 0); ao *= 1 - 0.55 * ss(0.86, 1, ko) * (z < -20 ? 0 : x < M.ml ? 1 : exp(-(((x - M.ml) / 2) ** 2))); if (x < M.ml - 0.3 && z > -20 && (g === 'mo2' || g === 'mo3')) ao = 0.22; if ((g === 'mi2' || g === 'bo2') && x > M.xi && x < M.xo && z > -40) ao = 0.58; if (g === 'may') ao = mix(1, ao, 0.38);
    { const X = x - 7.9, Z = z - 26.6 + q.nu * 1.6 + q.be * 4, u = X * 0.86 + Z * 0.51, v = Z * 0.86 - X * 0.51, l = hypot(u / 3.1, v / 5.0, (y + 41.5 - q.be * 1.4) / 4.4) * (1 + q.be * 0.22); if (z > 8 && y < -33) ao *= mix(1, mix(0.03 + q.be * 0.07, 1, ss(0.80 - q.be * 0.3, 1.16, l)), q.be > 0.4 ? ss(-0.25, -0.7, ny) : 1); } // lỗ mũi
    const j = a * F - b + nh - 1; C[i * 4] = C[j * 4] = u8(ao); }
  for (let i = 0; i < o1; i++) C[i * 4 + 1] = u8(clamp((cong[rep[i]] / max(1, dai[rep[i]])) / 0.16));
  { // nắn khuôn mặt rồi tính lại pháp tuyến (mắt, tuyến lệ, mi nằm ở vùng đứng yên)
    const f = nanMat(q), p = [0, 0, 0]; for (let i = 0; i < o1; i++) { p[0] = pos[i * 3]; p[1] = pos[i * 3 + 1]; p[2] = pos[i * 3 + 2]; f(p); pos[i * 3] = p[0]; pos[i * 3 + 1] = p[1]; pos[i * 3 + 2] = p[2]; } nor.fill(0, 0, o1 * 3); tinh(0, o1); for (let i = 0; i < o1; i++) { const v = rep[i]; if (v === i) { const l = hypot(nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]) || 1; for (let e = 0; e < 3; e++) nor[i * 3 + e] /= l; } else for (let e = 0; e < 3; e++) nor[i * 3 + e] = nor[v * 3 + e]; } }
  for (let i = 0; i < tot; i++) if (!pt[i * 4] && pos[i * 3 + 1] < -42) uv[i * 2 + 1] = 1; /* cổ đặc; chỉ epCoAo mới cho phai dần vào cổ cũ */
  for (let i = 0; i < tot * 3; i++) pos[i] *= 0.001;
  return { pos, nor, uv, pt, A, C, SI, SW, vc, ix: tot > 65535 ? new Uint32Array(ix) : new Uint16Array(ix), tot, tris: ix.length / 3, M, q };
}

/** Một đầu trọn vẹn từ tham số (dùng cho thử nghiệm; trong game đi qua kho dáng ở nguoi.js) */
export const dungDau = (q, bac = 0, opt) => ghepDau(dungNua(q), bac, opt);
export { THAM };

/** Trục cổ (z theo độ cao) và đường viền cổ áo: x, z tính từ trục; co: 32 độ cao (mm) quanh cổ, B-spline bậc ba. Cùng công thức với surface.js */
export const trucCo = (y) => -76 - max(0, -34 - y) * 0.2;
export const vienCo = (co, x, z) => { const u = atan2(x, z) * 16 / PI + 32, k = Math.floor(u), q = u - k, q2 = q * q, q3 = q2 * q; return (co[(k + 31) % 32] * (1 - 3 * q + 3 * q2 - q3) + co[k % 32] * (4 - 6 * q2 + 3 * q3) + co[(k + 1) % 32] * (1 + 3 * q + 3 * q2 - 3 * q3) + co[(k + 2) % 32] * q3) / 6; };
const GC = 48, MUC = [26, 14, 6, 2, -2, -6], MUN = [26, 14, 6, 0, -8, -17];
/** Bảng bán kính mặt cổ cũ quanh đường viền → hàm đọc (hướng, mức tính từ đường viền) → mm; 0 = không biết */
export function bangCo(K) {
  const s = atob(K.rc), t = atob(K.wc), R = Float32Array.from(s, (c) => (c.charCodeAt(0) ? 19.5 + c.charCodeAt(0) * 0.5 : 0)), W = Float32Array.from(t, (c) => (c.charCodeAt(0) >> 4) / 15), W2 = Float32Array.from(t, (c) => (c.charCodeAt(0) & 15) / 15), kd = K.nguc || K.giu;
  const M = kd ? MUN : MUC, doc = (o, x, z, k, h) => { const u = (atan2(x, z) / (2 * PI) + 1) % 1 * GC, a = Math.floor(u), f = u - a, f2 = f * f, f3 = f2 * f, G = [(1 - f) ** 3, 4 - 6 * f2 + 3 * f3, 1 + 3 * f + 3 * f2 - 3 * f3, f3]; let v = 0, w = 0; for (let e = -1; e < 3; e++) { const g = G[e + 1] / 6, i = ((a + e + GC) % GC) * 6 + k, y = o[i] * (1 - h) + o[min(i + 1, i - k + 5)] * h; if (o === R && (!o[i] || (h > 0 && !o[min(i + 1, i - k + 5)]))) continue; v += y * g; w += g; } return w > 0.4 ? v / w : 0; };
  const muc = (s, lo, hi) => { let k = lo; while (k < hi - 1 && M[k + 1] > s) k++; return [k, clamp((M[k] - s) / (M[k] - M[k + 1]))]; }; // không nội suy qua bậc da → vải
  // gáy: bảng hay thiếu số (tóc cũ che) → lấy mức hẹp nhất đo được quanh mép áo mỗi hướng, lấp chỗ trống theo hướng bên cạnh, làm trơn vòng quanh
  const G1 = new Float32Array(GC); if (kd) { for (let i = 0; i < GC; i++) { let v = 0; for (let k = 2; k < 6; k++) { const q = R[i * 6 + k]; if (q && (!v || q < v)) v = q; } G1[i] = v; } for (let it = 0; it < GC && G1.includes(0); it++) { const p = G1.slice(); for (let i = 0; i < GC; i++) if (!p[i]) { const a = p[(i + 1) % GC], b = p[(i + GC - 1) % GC]; G1[i] = a && b ? (a + b) / 2 : a || b; } } for (let it = 0; it < 7; it++) { const p = G1.slice(); for (let i = 0; i < GC; i++) G1[i] = (p[(i + GC - 1) % GC] + 2 * p[i] + p[(i + 1) % GC]) / 4; } }
  const gay = (x, z) => { const u = (atan2(x, z) / (2 * PI) + 1) % 1 * GC, a = Math.floor(u), f = u - a; return G1[a % GC] * (1 - f) + G1[(a + 1) % GC] * f; };
  return { gay, da: (x, z, s) => doc(R, x, z, ...(kd ? muc(s, 0, 5) : muc(s, 0, 3))), vai: (x, z, s) => (kd ? doc(R, x, z, ...muc(s, 0, 5)) : doc(R, x, z, ...muc(s, 4, 5))), nang: (x, z, s) => doc(W, x, z, ...muc(s, 0, 5)), dau: (x, z, s) => doc(W2, x, z, ...muc(s, 0, 5)) };
}
/** Chẻ tam giác theo các đường đồng mức của S (một số thực mỗi đỉnh); đỉnh mới nội suy mọi thuộc tính. Trả lưới mới. */
function cheMuc(g, S, muc) {
  const T = { pos: 3, nor: 3, uv: 2, pt: 4, A: 4, C: 4, vc: 1 }, o = {}; for (const k in T) o[k] = Array.from(g[k]); const SI = Array.from(g.SI), SW = Array.from(g.SW); let ix = Array.from(g.ix);
  for (const v of muc) { const canh = new Map(), ra = [], d = (i) => { const x = S[i] - v; return abs(x) < 0.35 ? 0 : x; };
    const giua = (i, j) => { if (i > j) { const t = i; i = j; j = t; } const k = i * 1048576 + j; let n = canh.get(k); if (n !== undefined) return n; n = S.length; canh.set(k, n); const f = (v - S[i]) / (S[j] - S[i]); S.push(v); for (const q in T) for (let e = 0; e < T[q]; e++) { const x = o[q][i * T[q] + e] * (1 - f) + o[q][j * T[q] + e] * f; o[q].push(T[q] === 4 ? Math.round(x) : x); } const m = new Map(); for (const [b, h] of [[i, 1 - f], [j, f]]) for (let e = 0; e < 4; e++) { const w = SW[b * 4 + e]; if (w) m.set(SI[b * 4 + e], (m.get(SI[b * 4 + e]) || 0) + w * h); } const l = [...m].sort((a, b) => b[1] - a[1]).slice(0, 4), tg = l.reduce((a, e) => a + e[1], 0) || 1; let con = 255; for (let e = 0; e < 4; e++) { const w = e >= l.length ? 0 : e === l.length - 1 ? con : min(con, Math.round(l[e][1] / tg * 255)); SI.push(l[e]?.[0] ?? 0); SW.push(w); con -= w; } return n; };
    for (let t = 0; t < ix.length; t += 3) { const q = [ix[t], ix[t + 1], ix[t + 2]], D = q.map(d); if (!(D.some((x) => x > 0) && D.some((x) => x < 0))) { ra.push(...q); continue; } const tren = [], duoi = []; for (let e = 0; e < 3; e++) { const f = (e + 1) % 3; if (D[e] >= 0) tren.push(q[e]); if (D[e] <= 0) duoi.push(q[e]); if (D[e] * D[f] < 0) { const n = giua(q[e], q[f]); tren.push(n); duoi.push(n); } } for (const l of [tren, duoi]) for (let e = 2; e < l.length; e++) ra.push(l[0], l[e - 1], l[e]); }
    ix = ra; }
  const tot = S.length; return { ...g, pos: Float32Array.from(o.pos), nor: Float32Array.from(o.nor), uv: Float32Array.from(o.uv), vc: Float32Array.from(o.vc), pt: Uint8Array.from(o.pt), A: Uint8Array.from(o.A), C: Uint8Array.from(o.C), SI: Uint8Array.from(SI), SW: Uint8Array.from(SW), ix: tot > 65535 ? new Uint32Array(ix) : new Uint16Array(ix), tot, tris: ix.length / 3 };
}

/** Dải nối mờ dần cần một lớp da đục phía sau: khi đầu cúi, xoay, da cổ cũ và mới tách nhau vài milimét thì không hở vào trong áo. */
function themLot(g, S, T9, gay) {
  const T = { pos: 3, nor: 3, uv: 2, pt: 4, A: 4, C: 4, SI: 4, SW: 4, vc: 1 }, m = new Map(), I = [], ra = {}; for (let t = 0; t < g.ix.length; t += 3) { const a = [g.ix[t], g.ix[t + 1], g.ix[t + 2]], s = a.map((i) => S[i]); if (min(...s) > 13 || max(...s) < -44 || max(...s) > 60 || a.every((i) => gay[i] > 0.5)) continue; for (const i of a) { let k = m.get(i); if (k === undefined) m.set(i, k = g.tot + m.size); I.push(k); } }
  const n = m.size; if (!n) return g; for (const k in T) { const w = T[k], o = new g[k].constructor((g.tot + n) * w); o.set(g[k]); for (const [i, j] of m) for (let e = 0; e < w; e++) o[j * w + e] = g[k][i * w + e]; ra[k] = o; }
  for (const [i, j] of m) { const y = g.pos[i * 3 + 1] * 1000, ax = trucCo(y), x = g.pos[i * 3] * 1000, z = g.pos[i * 3 + 2] * 1000 - ax, r = hypot(x, z), k = max(0.3, (min(r, T9.da(x, z, 6) || r) - 3.2 - max(0, -S[i] - 9) * 0.12) / max(r, 1)); /* không xoè theo vai: chỉ là ống cổ thẳng xuống */ ra.pos[j * 3] = x * k / 1000; ra.pos[j * 3 + 2] = (ax + z * k) / 1000; ra.uv[j * 2 + 1] = 1; ra.C[j * 4] = Math.round(ra.C[j * 4] * 0.6); S[j] = S[i]; }
  const tot = g.tot + n, ix = tot > 65535 ? new Uint32Array(g.ix.length + I.length) : new Uint16Array(g.ix.length + I.length); ix.set(g.ix); ix.set(I, g.ix.length); return { ...g, ...ra, ix, tot, tris: ix.length / 3 };
}

/** Lắp cổ mới vào cổ áo của mô hình gốc. ep: { tam, dz } dời trục cổ; K: { co, rc, wc, nguc } (nguoi-nhan.js).
 *  Hai kiểu. Giữ da (K.giu, K.nguc): cổ gốc còn nguyên từ dưới hàm; cổ mới khớp mặt cổ gốc, nằm ngoài 0,9 mm và mờ dần ở mép dưới (uv.y mang độ cao so với đường ghép, nguoi-da.js đọc).
 *  Râu phủ cổ áo: trên đường viền da mới theo mặt cổ cũ, 32 mm trên nữa trả về dáng riêng. Dưới: xoè ra sát mặt trong của vải để lấp kín khe rồi chui dần vào trong. chi: chẻ lưới đúng theo đường viền (hai bậc gần). */
export const YC = [-105, -122, -138, -154, -170, -186];
export function epCoAo(g, ep, K, chi = false) {
  if (!ep) return g; const doi = (i, y, z) => { const w = ss(-42, -108, y) * mix(ss(-78, -112, z), 1, ss(-100, -126, y)) * (1 - ss(-52, -28, z) * ss(-127, -112, y)); if (!(w > 0)) return 0; let j = 0; while (j < 4 && YC[j + 1] > y) j++; return mix(ep.dz[j], ep.dz[j + 1], clamp((YC[j] - y) / (YC[j] - YC[j + 1]))) * w; }; /* gáy dời theo dáng cổ của mô hình gốc: bắt đầu từ chân tóc gáy, không đụng góc hàm và cằm */
  const kd = K?.rc && (K.nguc || K.giu), gay = [], doGay = (i) => { const y = g.pos[i * 3 + 1] * 1000; return ss(102, 116, abs(atan2(g.pos[i * 3], g.pos[i * 3 + 2] - trucCo(y) / 1000)) * 57.29578); }; /* sau gáy: bỏ da cũ, cổ mới chạy thẳng xuống trong cổ áo (cúi đầu không lòi mảnh da gáy cũ) */ if (!kd) for (let i = 0; i < g.tot; i++) { const y = g.pos[i * 3 + 1] * 1000; if (y > -42 || g.pt[i * 4]) continue; g.pos[i * 3 + 2] += doi(i, y, g.pos[i * 3 + 2] * 1000) / 1000; }
  const S = K?.rc ? new Array(g.tot).fill(99) : null, tinhS = (i) => { const x = g.pos[i * 3] * 1000, y = g.pos[i * 3 + 1] * 1000, z = g.pos[i * 3 + 2] * 1000 - trucCo(y); return y - vienCo(K.co, x, z); };
  if (S) { for (let i = 0; i < g.tot; i++) if (g.pos[i * 3 + 1] < -0.042 && !g.pt[i * 4]) S[i] = tinhS(i); if (chi) g = cheMuc(g, S, kd ? [14, 6, 0, -9] : [6, 1.5, -1.5, -7, -13]); }
  let ixRa = null; const { pos, nor, ix, tot, SI, SW, C } = g, chon = new Uint8Array(tot), T = S && bangCo(K), { uv, vc } = g, bn = B.neck, bs = B.nguc; if (kd && !K.nguc) for (let i = 0; i < tot; i++) gay[i] = S[i] < 60 ? doGay(i) : 0;
  // chia lại trọng số một đỉnh cổ: phần t rời đầu, sang cổ (1 − n) và ngực (n)
  const datCo = (i, t, n) => { const l = []; let h = 0; for (let e = 0; e < 4; e++) { const w = SW[i * 4 + e], q = SI[i * 4 + e]; if (w && q !== bn && q !== bs) { l.push([q, w]); h += w; } } if (!h) l.push([B.Head, h = 1]);
      const f = [...l.map(([q, w]) => [q, w / h * (1 - t)]), [bn, t * (1 - n)], [bs, t * n]].filter((e) => e[1] > 0.004).sort((p, q) => q[1] - p[1]).slice(0, 4), tg = f.reduce((p, e) => p + e[1], 0); let con = 255; for (let e = 0; e < 4; e++) { const w = e >= f.length ? 0 : e === f.length - 1 ? con : min(con, Math.round(f[e][1] / tg * 255)); SI[i * 4 + e] = f[e]?.[0] ?? 0; SW[i * 4 + e] = w; con -= w; } };
  for (let i = 0; i < tot; i++) {
    let x = pos[i * 3] * 1000, z = pos[i * 3 + 2] * 1000; const y = pos[i * 3 + 1] * 1000; if (y > -42 || g.pt[i * 4]) continue; chon[i] = 1; if (!S) { if (K?.thang) { const tr = mix(-62, -108, ss(-100, -52, z)), t = ss(tr, tr - 44, y); if (t > 0) datCo(i, t, ss(-112, -156, y)); } continue; } // cổ thẳng chui vào ngực dệt mới: gáy rời đầu sớm, quay 60° không chìa ra vai
    const s = S[i], ax = trucCo(y), Z = z - ax, r = hypot(x, Z), cam = 1 - ss(-52, -28, z) * ss(-127, -112, y); let to = r, c = 0;
    if (kd) { uv[i * 2 + 1] = clamp(0.5 + s / 100, 0, 0.97); const q = T.da(x, Z, min(s, 1)); if (q) { to = min(r + 36, max(r - 36, q + 0.9 * (1 - ss(8, 20, s)))); c = max(ss(0, 0.8, vc[i]) * (1 - ss(5, 38, s)), (1 - ss(0, 9, s)) * ss(0.02, 0.25, vc[i])); }
      const h = gay[i]; if (h > 0) { const cs = 1 - ss(4, 34, s), R1 = mix(r, to, c), R2 = mix(r, min(r, T.gay(x, Z) - 1.2 - 2.2 * (1 - ss(-6, 5, s)) - max(0, -s - 6) * 0.10), cs); to = mix(R1, R2, h); c = 1; uv[i * 2 + 1] = mix(uv[i * 2 + 1], 1, h); } }
    else if (s > 0.2) { const q = T.da(x, Z, s); if (q) { to = min(r + 24, max(r - 24, q)); c = (1 - ss(4, 32, s)) * cam; } }
    else { const q = T.vai(x, Z, s); c = 1; if (!q) to = r - 3; else { const d0 = min(r + 24, max(r - 24, T.da(x, Z, 2) || r)), d = clamp((q - d0 - 4) * 0.7, 0, 10); to = mix(min(d0, q - 0.8), q - 0.8, ss(-0.3 - d, -3 - d, s) * (1 - ss(K.xoe ? 24 : 14, K.xoe ? 34 : 22, q - d0))) - max(0, -s - 3 - d) * 0.6; } /* áo choàng đứng xa cổ hơn 2 cm (K.xoe: 3 cm): không xoè */ /* khe rộng: vành da nằm chìm dưới mép áo tới 10 mm, nhìn vào thấy khe tối như thật */ to = min(r + 36, max(r - 32, to)); }
    if (!kd) uv[i * 2 + 1] = 1; if (r > 8 && c > 0) { const k = mix(r, to, c) / r; x *= k; z = ax + Z * k; } if (!kd) C[i * 4] = Math.round(C[i * 4] * mix(0.34, 1, ss(-2, 15, s)));
    // trọng số: da ở mép cổ áo đi theo cổ và thân như vải, không xoay theo đầu
    const tr = mix(-62, -108, ss(-100, -52, z)), t0 = kd ? (1 - ss(4, 34, s)) * max(ss(0.15, 0.95, vc[i]), (1 - ss(0, 9, s)) * ss(0.02, 0.3, vc[i])) : ss(tr, min(y - s - 3, tr - 14), y); if (t0 > 0) { const hd = T.dau(x, Z, s), t = t0 * (1 - hd), n = min(1, T.nang(x, Z, s) / max(0.05, 1 - hd)); datCo(i, t, n); }
    pos[i * 3] = x / 1000; pos[i * 3 + 2] = z / 1000;
  }
  if (S) { // làm mượt chỗ hàm chuyển xuống cổ: bảng đo chỉ có ba mức phía trên cổ áo nên để lại nếp gãy ngang dưới góc hàm. Trung bình láng giềng có trọng số, mép dưới giữ yên cho khớp da cũ
    const rep2 = new Int32Array(tot), k2 = new Map(), lg = new Map(), w = new Float32Array(tot); for (let i = 0; i < tot; i++) { rep2[i] = i; if (!chon[i]) continue; const k = `${Math.round(pos[i * 3] * 2e4)},${Math.round(pos[i * 3 + 1] * 2e4)},${Math.round(pos[i * 3 + 2] * 2e4)}`, r = k2.get(k); if (r === undefined) k2.set(k, i); else rep2[i] = r; const y = pos[i * 3 + 1] * 1000, z = pos[i * 3 + 2] * 1000; w[i] = mix(ss(1, 10, S[i]), ss(-30, -8, S[i]), gay[i] || 0) * max(ss(46, 30, S[i]) * ss(-58, -74, y), 0.9 * ss(-42, -56, y) * ss(-54, -70, z)) * (1 - ss(-34, -14, z)); if (!kd) w[i] = max(ss(46, 26, S[i]) * ss(-34, -22, S[i]) * ss(-50, -66, y), 0.9 * ss(10, 22, S[i]) * ss(-42, -56, y) * ss(-54, -70, z) * (1 - ss(-34, -14, z))); } /* nhóm râu: vành da loe ra sát áo để lại gờ răng cưa dọc mép cổ áo */ // cả hõm sau góc hàm, dưới dái tai: cơ cổ, hàm và khối mặt đo gặp nhau thành nếp như sẹo
    for (let t = 0; t < ix.length; t += 3) for (let e = 0; e < 3; e++) { const a = rep2[ix[t + e]], b = rep2[ix[t + (e + 1) % 3]]; if (a === b || !((w[a] || w[b]) || (pos[a * 3 + 2] < -0.034 && pos[a * 3 + 1] < -0.042 && pos[a * 3 + 1] > -0.125))) continue; for (const [p, q] of [[a, b], [b, a]]) { let l = lg.get(p); if (!l) lg.set(p, l = new Set()); l.add(q); } }
    const L = [...lg].filter(([i]) => w[i] > 0.01).map(([i, l]) => [i, [...l]]), moi = new Float32Array(L.length * 3); for (let it = 0; it < (chi ? 26 : 5); it++) { L.forEach(([i, l], n) => { for (let e = 0; e < 3; e++) { let v = 0; for (const j of l) v += pos[j * 3 + e]; moi[n * 3 + e] = pos[i * 3 + e] + (v / l.length - pos[i * 3 + e]) * 0.62 * w[i]; } if (!kd && S[i] < 1) { const ax = trucCo(pos[i * 3 + 1] * 1000) / 1000, r0 = hypot(pos[i * 3], pos[i * 3 + 2] - ax), r1 = hypot(moi[n * 3], moi[n * 3 + 2] - ax); if (r1 > r0 && r1 > 1e-4) { const k = r0 / r1; moi[n * 3] *= k; moi[n * 3 + 2] = ax + (moi[n * 3 + 2] - ax) * k; } } /* dưới mép áo chỉ được lùi vào, không lòi qua vải */ }); L.forEach(([i], n) => { for (let e = 0; e < 3; e++) pos[i * 3 + e] = moi[n * 3 + e]; }); }
    const L2 = [...lg].map(([i, l]) => { const y = pos[i * 3 + 1] * 1000, z = pos[i * 3 + 2] * 1000; return [i, [...l], mix(ss(0.5, 6, S[i]), ss(-30, -8, S[i]), gay[i] || 0) * ss(-42, -50, y) * ss(-36, -46, z)]; }); // lấp hõm hẹp: chỉ đẩy ra ngoài tới mặt phẳng láng giềng (cổ trẻ em ngắn, nếp ở góc hàm lọt khỏi vùng làm mượt trên)
    for (let it = 0; it < (chi ? 40 : 6); it++) for (const [i, l, k] of L2) { if (k < 0.02) continue; let dx = 0, dy = 0, dz = 0; for (const j of l) { dx += pos[j * 3]; dy += pos[j * 3 + 1]; dz += pos[j * 3 + 2]; } const n = l.length; dx = dx / n - pos[i * 3]; dy = dy / n - pos[i * 3 + 1]; dz = dz / n - pos[i * 3 + 2]; const d = (dx * nor[i * 3] + dy * nor[i * 3 + 1] + dz * nor[i * 3 + 2]) * 0.85 * k; if (d > 0) { pos[i * 3] += nor[i * 3] * d; pos[i * 3 + 1] += nor[i * 3 + 1] * d; pos[i * 3 + 2] += nor[i * 3 + 2] * d; } }
    // độ khuất và độ cong tính trước khi làm mượt nên còn in nguyên vết hõm cũ (đo 0–77/255 dưới dái tai): nâng nền rồi dàn đều
    const K2 = L2.map(([i, l]) => [i, l, ss(-42, -50, pos[i * 3 + 1] * 1000) * ss(-34, -46, pos[i * 3 + 2] * 1000) * (kd ? 1 : ss(12, 24, S[i]))]).filter((e) => e[2] > 0.01), c2 = new Float32Array(K2.length * 2); for (const [i, , k] of K2) { C[i * 4] = max(C[i * 4], mix(C[i * 4], 190, k)); C[i * 4 + 1] = min(C[i * 4 + 1], mix(C[i * 4 + 1], 42, k)); }
    for (let it = 0; it < (chi ? 8 : 2); it++) { K2.forEach(([i, l, k], n) => { let a = 0, b = 0; for (const j of l) { a += C[j * 4]; b += C[j * 4 + 1]; } c2[n * 2] = mix(C[i * 4], a / l.length, k * 0.7); c2[n * 2 + 1] = mix(C[i * 4 + 1], b / l.length, k * 0.7); }); K2.forEach(([i], n) => { C[i * 4] = Math.round(c2[n * 2]); C[i * 4 + 1] = Math.round(c2[n * 2 + 1]); }); }
    for (let i = 0; i < tot; i++) if (rep2[i] !== i) { C[i * 4] = C[rep2[i] * 4]; C[i * 4 + 1] = C[rep2[i] * 4 + 1]; }
    for (let i = 0; i < tot; i++) if (rep2[i] !== i) for (let e = 0; e < 3; e++) pos[i * 3 + e] = pos[rep2[i] * 3 + e]; }
  if (S) { const l = []; for (let t = 0; t < ix.length; t += 3) if (max(S[ix[t]], S[ix[t + 1]], S[ix[t + 2]]) > (kd && !(gay[ix[t]] > 0.5 && gay[ix[t + 1]] > 0.5 && gay[ix[t + 2]] > 0.5) ? -8.5 : -36)) l.push(ix[t], ix[t + 1], ix[t + 2]); if (l.length < ix.length) { ixRa = tot > 65535 ? new Uint32Array(l) : new Uint16Array(l); } }
  const m = new Map(), key = (i) => `${Math.round(pos[i * 3] * 2e4)},${Math.round(pos[i * 3 + 1] * 2e4)},${Math.round(pos[i * 3 + 2] * 2e4)}`; // pháp tuyến tính lại, hàn theo vị trí (đường giáp sau gáy)
  for (let i = 0; i < tot; i++) if (chon[i]) { const k = key(i); let e = m.get(k); if (!e) m.set(k, e = [0, 0, 0, []]); e[3].push(i); }
  for (let t = 0; t < ix.length; t += 3) { const a = ix[t], b = ix[t + 1], c = ix[t + 2]; if (!chon[a] && !chon[b] && !chon[c]) continue; const p = (i, k) => pos[i * 3 + k], u = [0, 1, 2].map((k) => p(b, k) - p(a, k)), v = [0, 1, 2].map((k) => p(c, k) - p(a, k)), q = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; for (const i of [a, b, c]) if (chon[i]) { const e = m.get(key(i)); e[0] += q[0]; e[1] += q[1]; e[2] += q[2]; } }
  for (const [x, y, z, l] of m.values()) { const d = hypot(x, y, z); if (d < 1e-12) continue; for (const i of l) { const yy = pos[i * 3 + 1] * 1000, w = ss(-44, -70, yy); let a = mix(nor[i * 3], x / d, w), b = mix(nor[i * 3 + 1], y / d, w), c = mix(nor[i * 3 + 2], z / d, w); const s = hypot(a, b, c) || 1; nor[i * 3] = a / s; nor[i * 3 + 1] = b / s; nor[i * 3 + 2] = c / s; } }
  const lot = kd ? themLot(g, S, T, gay) : null; /* lấy từ lưới còn đủ phần dưới; bậc xa cũng cần: từng hở thành ô đen trong lúc chờ dựng bậc gần */ if (ixRa) g = { ...g, ix: ixRa, tris: ixRa.length / 3 }; if (!lot || lot === g) return g;
  const phu = lot.ix.subarray(ix.length), I = new lot.ix.constructor(g.ix.length + phu.length); I.set(g.ix); I.set(phu, g.ix.length); return { ...lot, ix: I, tris: I.length / 3 };
}
