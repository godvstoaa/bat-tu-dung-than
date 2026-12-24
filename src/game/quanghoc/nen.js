// ============================================================================
//  QUANG HỌC › NÉN ẢNH KHỐI BC3 (DXT5) — JS thuần, chạy trong Worker (moc-tho.js), không thư viện.
//  Ảnh lá và ảnh cây xa dựng lúc chạy nên không có bản nén sẵn; để nguyên RGBA thì 22 loài chiếm 304 MB card. BC3: mỗi ô 4 × 4 điểm còn 16 byte (1/4).
//  Màu trong ảnh nén là màu THẬT của lá (không nhân độ phủ): chỗ trống được lấp bằng màu lá quanh nó, nên khối ở mép lá không phải kéo từ đen lên xanh.
// ============================================================================
const { max, min, sqrt, abs } = Math;
const TT = new Float32Array(256), NG = new Uint8Array(4097); // sRGB 8 bit → tuyến tính và ngược lại
for (let i = 0; i < 256; i++) { const c = i / 255; TT[i] = c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }
for (let i = 0; i <= 4096; i++) { const c = i / 4096; NG[i] = Math.round(255 * (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055)); }

/** Kho mảng nháp: 72 ảnh nén liền nhau mà cấp phát mới từng ảnh thì trang vọt thêm 250 MB ngay sau khi mở màn (đo 24/12). */
export class KhoNhap {
  kho = new Map(); dung = [];
  lay(T, n) { const k = T.name + n, L = this.kho.get(k); const a = L?.length ? L.pop() : new T(n); this.dung.push([k, a]); return a; }
  tra() { for (const [k, a] of this.dung) { const L = this.kho.get(k); if (L) L.push(a); else this.kho.set(k, [a]); } this.dung.length = 0; }
}
const MOI = { lay: (T, n) => new T(n) };

/**
 * Chuỗi mức thu nhỏ của ảnh RGBA 8 bit: màu trung bình có trọng số là độ phủ (srgb: tính trong không gian tuyến tính), chỗ trống lấy màu ở mức thô hơn. → [{ w, h, D }]
 * Mức gốc không giữ bản số thực (28 MB ở ảnh 1024²): đọc thẳng từ ảnh vào, từng hàng, hai lượt. Nháp còn 15 MB thay cho 44, kết quả không đổi một byte.
 */
export function chuoiMip(D, w, h, srgb, kho = MOI) {
  const hang = (y, R) => { // một hàng của mức gốc, màu × độ phủ
    for (let i = y * w * 4, o = 0, n = w * 4; o < n; i += 4, o += 4) { const a = D[i + 3] / 255; if (!a) { R[o] = R[o + 1] = R[o + 2] = R[o + 3] = 0; continue; } if (srgb) { R[o] = TT[D[i]] * a; R[o + 1] = TT[D[i + 1]] * a; R[o + 2] = TT[D[i + 2]] * a; } else { const k = a / 255; R[o] = D[i] * k; R[o + 1] = D[i + 1] * k; R[o + 2] = D[i + 2] * k; } R[o + 3] = a; }
    return R;
  };
  const Ra = kho.lay(Float32Array, w * 4), Rb = kho.lay(Float32Array, w * 4), M = [{ w, h, P: null }]; for (let P = null, W = w, H = h; W > 1 || H > 1;) {
    const nw = max(1, W >> 1), nh = max(1, H >> 1), Q = kho.lay(Float32Array, nw * nh * 4), sx = W > 1 ? 4 : 0;
    for (let y = 0, o = 0; y < nh; y++) { const y0 = H > 1 ? y * 2 : y, y1 = H > 1 ? y0 + 1 : y0, A = P || hang(y0, Ra), B = P || (y1 > y0 ? hang(y1, Rb) : A); for (let x = 0, i = P ? y0 * W * 4 : 0, j = P ? y1 * W * 4 : 0, d = W > 1 ? 8 : 4; x < nw; x++, o += 4, i += d, j += d) for (let e = 0; e < 4; e++) Q[o + e] = (A[i + e] + A[i + sx + e] + B[j + e] + B[j + sx + e]) * 0.25; }
    M.push({ w: nw, h: nh, P: Q }); P = Q; W = nw; H = nh;
  }
  let C1 = null, w1 = 1; for (let k = M.length - 1; k >= 0; k--) {
    const { w: a, h: b, P } = M[k], C = kho.lay(Float32Array, k ? a * b * 3 : a * 3), O = kho.lay(Uint8Array, a * b * 4), chia = (M[k + 1]?.w ?? 1) < a ? 1 : 0, chiaY = (M[k + 1]?.h ?? 1) < b ? 1 : 0;
    for (let y = 0, i = 0; y < b; y++) { const S = P || hang(y, Ra); for (let x = 0, s = P ? i : 0, c = P ? y * a * 3 : 0; x < a; x++, i += 4, s += 4, c += 3) {
      const f = S[s + 3]; if (f > (k ? 0.004 : 0.06)) { /* mức gốc: điểm phủ dưới 6 % mang màu đã làm tròn về đen, không tin được */ C[c] = S[s] / f; C[c + 1] = S[s + 1] / f; C[c + 2] = S[s + 2] / f; } else if (C1) { const j = ((y >> chiaY) * w1 + (x >> chia)) * 3; C[c] = C1[j]; C[c + 1] = C1[j + 1]; C[c + 2] = C1[j + 2]; } else C[c] = C[c + 1] = C[c + 2] = 0;
      if (srgb) for (let e = 0; e < 3; e++) O[i + e] = NG[min(4096, C[c + e] * 4096 + 0.5) | 0]; else for (let e = 0; e < 3; e++) O[i + e] = min(255, C[c + e] * 255 + 0.5); O[i + 3] = f * 255 + 0.5;
    } }
    M[k] = { w: a, h: b, D: O }; C1 = C; w1 = a;
  }
  return M;
}

const _r = new Float32Array(16), _g = new Float32Array(16), _b = new Float32Array(16), _k = new Float32Array(16), _i = new Uint8Array(16), DOI = [0, 2, 3, 1];
const e565 = (r, g, b) => (min(31, max(0, r * 31 / 255 + 0.5)) << 11) | (min(63, max(0, g * 63 / 255 + 0.5)) << 5) | min(31, max(0, b * 31 / 255 + 0.5));
/** Nén một mức. Điểm trống (độ phủ 0) không tham gia chọn màu của khối. */
export function nenBC3(S, w, h) {
  const bw = max(1, (w + 3) >> 2), bh = max(1, (h + 3) >> 2), ra = new Uint8Array(bw * bh * 16); let o = 0;
  for (let by = 0; by < bh; by++) for (let bx = 0; bx < bw; bx++, o += 16) {
    let a0 = 0, a1 = 255, sk = 0, mr = 0, mg = 0, mb = 0;
    for (let y = 0, n = 0; y < 4; y++) for (let x = 0; x < 4; x++, n++) { const i = (min(h - 1, by * 4 + y) * w + min(w - 1, bx * 4 + x)) * 4, a = S[i + 3], k = a > 6 ? 1 : 0.02; _r[n] = S[i]; _g[n] = S[i + 1]; _b[n] = S[i + 2]; _k[n] = k; _i[n] = a; if (a > a0) a0 = a; if (a < a1) a1 = a; sk += k; mr += S[i] * k; mg += S[i + 1] * k; mb += S[i + 2] * k; }
    // độ phủ: hai đầu + sáu mức giữa
    ra[o] = a0; ra[o + 1] = a1; if (a0 > a1) { const k = 7 / (a0 - a1); let v = 0, n = 0, p = o + 2; for (let i = 0; i < 16; i++) { const t = ((a0 - _i[i]) * k + 0.5) | 0; v |= (t === 0 ? 0 : t === 7 ? 1 : t + 1) << n; n += 3; if (n === 24) { ra[p] = v & 255; ra[p + 1] = (v >> 8) & 255; ra[p + 2] = (v >> 16) & 255; p += 3; v = 0; n = 0; } } }
    // màu: trục chính của đám điểm, hai đầu là hai hình chiếu xa nhất, rồi chỉnh một lượt bình phương tối thiểu
    mr /= sk; mg /= sk; mb /= sk; let rr = 0, gg = 0, bb = 0, rg = 0, rb = 0, gb = 0; for (let i = 0; i < 16; i++) { const r = _r[i] - mr, g = _g[i] - mg, b = _b[i] - mb, k = _k[i]; rr += r * r * k; gg += g * g * k; bb += b * b * k; rg += r * g * k; rb += r * b * k; gb += g * b * k; }
    let x = rr >= gg && rr >= bb ? rr : rg + rb, y = gg >= rr && gg >= bb ? gg : rg + gb, z = bb >= rr && bb >= gg ? bb : rb + gb; for (let t = 0; t < 4; t++) { const X = rr * x + rg * y + rb * z, Y = rg * x + gg * y + gb * z, Z = rb * x + gb * y + bb * z, l = max(abs(X), abs(Y), abs(Z)); if (l < 1e-6) break; x = X / l; y = Y / l; z = Z / l; }
    const l = sqrt(x * x + y * y + z * z) || 1; x /= l; y /= l; z /= l; let t0 = -1e9, t1 = 1e9; for (let i = 0; i < 16; i++) { if (_k[i] < 1 && sk > 0.5) continue; const t = (_r[i] - mr) * x + (_g[i] - mg) * y + (_b[i] - mb) * z; if (t > t0) t0 = t; if (t < t1) t1 = t; } if (t0 < t1) t0 = t1 = 0;
    let r0 = mr + x * t0, g0 = mg + y * t0, b0 = mb + z * t0, r1 = mr + x * t1, g1 = mg + y * t1, b1 = mb + z * t1, c0 = e565(r0, g0, b0), c1 = e565(r1, g1, b1), v = 0;
    for (let lan = 0; lan < 2; lan++) {
      const R0 = (c0 >> 11) * 255 / 31, G0 = ((c0 >> 5) & 63) * 255 / 63, B0 = (c0 & 31) * 255 / 31, dr = (c1 >> 11) * 255 / 31 - R0, dg = ((c1 >> 5) & 63) * 255 / 63 - G0, db = (c1 & 31) * 255 / 31 - B0, d2 = dr * dr + dg * dg + db * db; v = 0; if (d2 < 1e-3) break;
      let aa = 0, ab = 0, b2 = 0, ar = 0, ag = 0, a3 = 0, br = 0, bg = 0, b3 = 0; for (let i = 0; i < 16; i++) { const q = min(3, max(0, ((_r[i] - R0) * dr + (_g[i] - G0) * dg + (_b[i] - B0) * db) / d2 * 3 + 0.5)) | 0, k = _k[i], u = 1 - q / 3, e = q / 3; v |= DOI[q] << (i * 2); aa += u * u * k; ab += u * e * k; b2 += e * e * k; ar += u * _r[i] * k; ag += u * _g[i] * k; a3 += u * _b[i] * k; br += e * _r[i] * k; bg += e * _g[i] * k; b3 += e * _b[i] * k; }
      if (lan) break; const dt = aa * b2 - ab * ab; if (abs(dt) < 1e-4) break; const f = 1 / dt, n0 = e565((ar * b2 - br * ab) * f, (ag * b2 - bg * ab) * f, (a3 * b2 - b3 * ab) * f), n1 = e565((br * aa - ar * ab) * f, (bg * aa - ag * ab) * f, (b3 * aa - a3 * ab) * f); if (n0 === c0 && n1 === c1) break; c0 = n0; c1 = n1;
    }
    ra[o + 8] = c0 & 255; ra[o + 9] = c0 >> 8; ra[o + 10] = c1 & 255; ra[o + 11] = c1 >> 8; ra[o + 12] = v & 255; ra[o + 13] = (v >>> 8) & 255; ra[o + 14] = (v >>> 16) & 255; ra[o + 15] = (v >>> 24) & 255;
  }
  return ra;
}
/** Ảnh RGBA 8 bit → đủ các mức BC3, đúng dạng mipmaps của THREE.CompressedTexture */
const NHAP = new KhoNhap();
export const nenAnh = (D, w, h, srgb) => { const L = chuoiMip(D, w, h, srgb, NHAP).map((m) => ({ data: nenBC3(m.D, m.w, m.h), width: m.w, height: m.h })); NHAP.tra(); return L; };

/** Giải một mức BC3 về RGBA (cho phép thử và để đo sai số) */
export function giaiBC3(N, w, h) {
  const O = new Uint8Array(w * h * 4), bw = max(1, (w + 3) >> 2), A = new Float32Array(8), C = new Float32Array(12);
  for (let k = 0, o = 0; o < N.length; k++, o += 16) {
    const a0 = N[o], a1 = N[o + 1]; A[0] = a0; A[1] = a1; for (let i = 1; i < 7; i++) A[i + 1] = a0 > a1 ? ((7 - i) * a0 + i * a1) / 7 : i < 5 ? ((5 - i) * a0 + i * a1) / 5 : i === 5 ? 0 : 255; const c = [N[o + 8] | (N[o + 9] << 8), N[o + 10] | (N[o + 11] << 8)]; for (let i = 0; i < 2; i++) { C[i * 3] = (c[i] >> 11) * 255 / 31; C[i * 3 + 1] = ((c[i] >> 5) & 63) * 255 / 63; C[i * 3 + 2] = (c[i] & 31) * 255 / 31; } for (let e = 0; e < 3; e++) { C[6 + e] = (C[e] * 2 + C[3 + e]) / 3; C[9 + e] = (C[e] + C[3 + e] * 2) / 3; }
    for (let i = 0; i < 16; i++) { const x = (k % bw) * 4 + (i & 3), y = ((k / bw) | 0) * 4 + (i >> 2); if (x >= w || y >= h) continue; const p = i * 3, ia = ((N[o + 2 + (p >> 3)] | ((N[o + 3 + (p >> 3)] ?? 0) << 8)) >> (p & 7)) & 7, ic = (N[o + 12 + (i >> 2)] >> ((i & 3) * 2)) & 3, q = (y * w + x) * 4; for (let e = 0; e < 3; e++) O[q + e] = C[ic * 3 + e] + 0.5; O[q + 3] = A[ia] + 0.5; }
  }
  return O;
}
