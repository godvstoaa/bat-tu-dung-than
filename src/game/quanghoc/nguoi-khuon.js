// ============================================================================
//  QUANG HỌC › KHUÔN ĐẦU NGƯỜI dựng bằng số đo (docs/QUANG-HOC-MANIFEST.md §11). Thuần JS, đơn vị mm, chạy được trong Node.
//  Gốc = điểm giữa hai tâm nhãn cầu · x sang trái nhân vật · y lên · z ra trước. Số đo: 7.376 người Kinh 18–25 tuổi
//  (TCNCYH 162(1), 2023): mặt rộng 138,6 / 131,2 · hàm 119,6 / 117,9 · gian mắt 35,2 / 34,2 · mắt 31,6 / 30,8 · mũi 40,8 / 37,5
//  · miệng 50,4 / 48,3 · tr–gn 180,3 / 174,2 · n–gn 108,3 / 106,1 · đầu rộng 152,3 / 148,9, dài 180,8 / 174,6.
//  Cách dựng: hàm khoảng cách (khối sọ + bản đồ độ sâu mặt + mũi + cổ) → LƯỚI CÓ CẤU TRÚC (hàng ôm theo mí và môi, có khe mắt, khe miệng)
//  chiếu lên mặt khoảng cách → mí và môi tính bằng công thức riêng. Bậc chi tiết = lấy bớt hàng / cột của cùng một lưới.
// ============================================================================
const { abs, min, max, sqrt, hypot, sin, cos, exp, PI } = Math;
export const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x), mix = (a, b, t) => a + (b - a) * t;
export const ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const smin = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * h * k / 6; }, smax = (a, b, k) => -smin(-a, -b, k);
const gau = (x, y, x0, y0, sx, sy) => exp(-(((x - x0) / sx) ** 2) - ((y - y0) / sy) ** 2);
const ell = (x, y, z, cx, cy, cz, rx, ry, rz) => { const a = (x - cx) / rx, b = (y - cy) / ry, c = (z - cz) / rz, k0 = hypot(a, b, c), k1 = hypot(a / rx, b / ry, c / rz); return k1 < 1e-9 ? -min(rx, ry, rz) : k0 * (k0 - 1) / k1; };
// hình nón cụt đầu tròn (đoạn a→b, bán kính ra→rb) — đủ gần đúng cho dò tia
const cone = (x, y, z, ax, ay, az, bx, by, bz, ra, rb) => { const ux = bx - ax, uy = by - ay, uz = bz - az, t = clamp(((x - ax) * ux + (y - ay) * uy + (z - az) * uz) / (ux * ux + uy * uy + uz * uz)); return hypot(x - ax - ux * t, y - ay - uy * t, z - az - uz * t) - mix(ra, rb, t); };

// Bản đồ độ sâu mặt (chưa có mũi, môi, mí): hàng y, cột |x|; trộn số đo mặt nghiêng với trung vị 9 khuôn mặt sẵn có của game sau khi bỏ độ ngửa 4,5°
const RX = [0, 10, 20, 30, 40, 50, 58, 64, 69, 73];
const RELIEF = [
  [108, -8, -9, -12, -17, -26, -40, -56, -72, -88, -110], [96, 4, 3, 0.5, -4, -12, -24, -38, -52, -68, -90], [84, 11.5, 11, 9, 4.5, -3, -14, -27, -41, -57, -80], [72, 17, 16.6, 15, 11, 4.4, -6.5, -18.5, -32, -48, -72],
  [60, 21, 20.8, 19.4, 16, 9.8, 0, -12, -25, -42, -66], [48, 23.4, 23.2, 22, 19, 13.4, 4, -8, -21, -38, -62], [38, 24.4, 24.3, 23.3, 20.8, 15.6, 6.2, -6.2, -19.5, -37, -61], [29, 25, 25, 24.6, 22.4, 17.4, 8, -5, -18.5, -36, -60],
  [22, 24.2, 24.2, 23.8, 22.4, 18.2, 9.2, -4.4, -17.8, -35, -58], [15, 21.4, 20.8, 21.4, 20.9, 17.8, 9.4, -4.5, -17.4, -34, -56], [8, 17.6, 16.2, 16.9, 16.5, 14.4, 7.4, -4.8, -17, -33, -54], [0, 15.8, 13.6, 11.6, 12, 10.8, 5.6, -4.8, -16.4, -31, -52],
  [-8, 16.5, 14, 11.6, 12.2, 10.8, 5.6, -4, -14.8, -29, -50], [-16, 18, 16.2, 13.4, 12.8, 11.2, 6.6, -2.6, -13.4, -28, -50], [-24, 19.8, 18, 14.8, 13.6, 11.6, 7, -2.4, -14.4, -30, -54], [-32, 21, 19.4, 15.9, 13.8, 11.2, 5.8, -4.6, -18.4, -36.5, -62],
  [-40, 22, 20.6, 16.9, 13.7, 9.8, 3.2, -9, -25, -46, -74], [-48, 22.6, 21.4, 17.9, 13.4, 7.8, -0.6, -15, -34, -57, -86], [-56, 22.6, 21.4, 18.1, 12.8, 5.4, -4.8, -21.5, -44, -69, -98], [-64, 21.6, 20.4, 17.2, 11.6, 2.8, -9.4, -29, -55, -82, -110],
  [-72, 19.4, 18.4, 15.2, 9.4, -0.2, -14.4, -37, -66, -94, -120], [-80, 16.9, 16, 12.8, 6.6, -4, -20.5, -46, -78, -106, -130], [-88, 18.2, 17, 12.6, 4.4, -8.6, -28, -57, -90, -116, -138], [-94, 18, 16.4, 10.6, 0.8, -14.2, -36, -68, -99, -124, -144],
  [-100, 15.4, 13.4, 6.4, -5, -21.5, -45.5, -78, -108, -131, -150], [-106, 9, 6.6, -1.4, -13.5, -31, -56, -88, -116, -138, -155], [-113, -4, -7, -15, -27, -45, -70, -100, -126, -146, -160], [-122, -26, -29, -37, -49, -66, -90, -118, -140, -158, -170],
];
const HX = 2, HY = 2, NX = 45, NY = 122, Y0 = -126; // lưới nội suy sẵn 2 mm
const bs = (t) => { const t2 = t * t, t3 = t2 * t; return [(1 - 3 * t + 3 * t2 - t3) / 6, (4 - 6 * t2 + 3 * t3) / 6, (1 + 3 * t + 3 * t2 - 3 * t3) / 6, t3 / 6]; };
const locate = (a, v, dir) => { let i = 0; while (i < a.length - 2 && (a[i + 1] - v) * dir < 0) i++; return [i, (v - a[i]) / (a[i + 1] - a[i])]; };

/** Tham số đầu: mọi giá trị 0 = người trung bình. nu 0 nam … 1 nữ · tuoi 0 (20) … 1 (75) · be 0 … 1 (6 tuổi) · beo −1 … 1 · còn lại −1 … 1 */
export const THAM = { nu: 0, tuoi: 0, be: 0, beo: 0, dai: 0, rong: 0, tran: 0, ham: 0, cam: 0, goMa: 0, may: 0, matTo: 0, matXech: 0, mi: 0.6, songMui: 0, muiTo: 0, moiDay: 0, mayY: 0, mayN: 0 };

/** Nắn khuôn mặt sau khi dựng (mm, sửa tại chỗ): dai mặt dài / ngắn · rong gò má rộng / hẹp · tran trán cao / thấp · ham góc hàm bạnh · be mặt trẻ con (nửa dưới ngắn).
 *  Vùng mắt đứng yên nên nhãn cầu và mí không lệch nhau; tóc và râu đi qua cùng phép nắn này. */
export function nanMat(q) { const f = nanMat0(q), k = q.khoi ? khoiMat(q.khoi) : null; return k ? (p) => k(f(p)) : f; }
// ---- khối mặt riêng của từng nhân vật (nguoi-khoi.js): bản đồ lệch theo hướng nhìn từ tâm mặt, bước 2,5°, đối xứng hai bên + độ dời cằm
export const KHOI = { tam: [0, -30, -55], buoc: 2.5, NT: 45, NF: 57, f0: -78 };
/** Khối { d: Float32Array(NT × NF) mm dọc tia, cam: dời cằm theo y (mm) } → hàm nắn một điểm (mm, tại chỗ) */
export function khoiMat({ d, cam = 0 }) {
  const { tam, buoc, NT, NF, f0 } = KHOI, at = (i, j) => d[min(NF - 1, max(0, j)) * NT + min(NT - 1, max(0, i < 0 ? -i : i))], G = 180 / PI;
  return (p) => {
    const z0 = p[2]; if (z0 < -118) return p; if (cam) p[1] += cam * ss(-46, -98, p[1]) * ss(-118, -70, z0); const x = p[0] - tam[0], y = p[1] - tam[1], z = p[2] - tam[2], r = hypot(x, y, z); if (r < 1) return p;
    const u = Math.atan2(abs(x), z) * G / buoc, v = (Math.asin(y / r) * G - f0) / buoc; if (u >= NT || v < 0 || v > NF - 1) return p; const i = Math.floor(u), j = Math.floor(v), a = bs(u - i), b = bs(v - j); let s = 0; for (let m = 0; m < 4; m++) for (let n = 0; n < 4; n++) s += a[m] * b[n] * at(i + m - 1, j + n - 1);
    const k = 1 + s / r; p[0] = tam[0] + x * k; p[1] = tam[1] + y * k; p[2] = tam[2] + z * k; return p; };
}
function nanMat0(q) {
  const ky = 0.085 * q.dai - 0.19 * q.be, kt = 0.07 * q.tran + 0.05 * q.be, kr = 5.2 * q.rong - 1.0 * q.be, kh = 5.0 * q.ham - 2.0 * q.nu * (1 - q.be) - 2.6 * q.be, kn = 1 - 0.03 * q.be, kc = 6.8 * q.be, km = 4.4 * q.be;
  return (p) => { const x = p[0], y = p[1], z = p[2], ax = abs(x), sg = x < 0 ? -1 : 1, tr = ss(-112, -30, z);
    if (y < -12) p[1] = -12 + max(y + 12, -110) * (1 + ky) + min(0, y + 122) + kc * ss(-14, -38, y) * (1 - ss(-44, -102, y)) * tr; else if (y > 24) p[1] = 24 + (y - 24) * (1 + kt * ss(-90, 10, z));
    p[0] = sg * (ax * mix(1, kn, ss(-14, -60, y) * tr) + kr * ss(36, 66, ax) * ss(-100, -30, z) * (1 - 0.5 * ss(20, 80, y)) * (1 - 0.4 * ss(-40, -100, y)) + kh * ss(24, 56, ax) * ss(-34, -76, y) * (1 - ss(-108, -150, y)) * tr + (km ? km * ss(22, 54, ax) * ss(-16, -46, y) * (1 - ss(-52, -92, y)) * tr : 0)); return p; };
}

function reliefGrid(q) { // bản đồ độ sâu 2 mm đã gồm đặc điểm giới, tuổi, béo gầy
  const G = new Float32Array(NX * NY), ys = RELIEF.map((r) => r[0]);
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
    const x = i * HX, y = Y0 + j * HY, [r, v] = locate(ys, y, -1), [c, u] = locate(RX, x, 1), bv = bs(clamp(v, -0.2, 1.2)), bu = bs(clamp(u, 0, 1.6)); let z = 0;
    for (let a = 0; a < 4; a++) { const R = RELIEF[clamp(r + a - 1, 0, RELIEF.length - 1)]; for (let b = 0; b < 4; b++) { const k = c + b - 1; z += bv[a] * bu[b] * (k < 0 ? R[2] : R[1 + min(k, RX.length - 1)] - (k >= RX.length ? 26 : 0)); } }
    const g = (x0, y0, sx, sy) => gau(x, y, x0, y0, sx, sy), n = q.nu, t = q.tuoi, B = q.be, w = q.beo;
    z += n * (-2.6 * g(22, 22, 20, 9) + 1.6 * g(0, 62, 34, 20) + 1.4 * g(34, -30, 16, 16) - 1.8 * g(0, -92, 16, 10) - 1.2 * g(52, -62, 14, 18)); // nữ: cung mày phẳng, trán tròn, má đầy, cằm nhỏ
    z += t * (-3.4 * g(46, -48, 13, 17) - 3.2 * g(56, 24, 11, 15) - 1.6 * g(30, 10, 12, 5) + 1.7 * g(33, -14, 11, 4.5) + 2.6 * g(34, -80, 12, 11) - 1.5 * g(0, -66, 26, 12)); // già: má hóp, thái dương lõm, bọng mắt, má xệ
    z += -t * 2.3 * exp(-(((x - 21 - max(0, -36 - y) * 0.42) / 2.7) ** 2)) * ss(-28, -38, y) * ss(-78, -60, y); // rãnh mũi má
    z += (0.9 + t * 1.6) * exp(-(((x - 24.5 - max(0, -36 - y) * 0.42) / 7) ** 2)) * ss(-26, -40, y) * ss(-74, -56, y); // khối má phía ngoài rãnh
    z += w * (4.6 * g(44, -46, 18, 24) + 3.2 * g(52, -70, 16, 18) + 2.2 * g(24, -96, 22, 12)); // béo
    z += B * (5.4 * g(40, -44, 20, 20) + 3.0 * g(48, -64, 18, 18) + 1.6 * g(26, -80, 15, 13) + 1.7 * g(0, -46, 15, 9) + 2.4 * g(56, 16, 12, 18) + 3 * g(0, 58, 36, 22) - 3.2 * g(22, 22, 22, 9) - 2.4 * g(0, -90, 16, 11)); // trẻ con: má phính tới ngang miệng, thái dương đầy, trán dô, cằm nhỏ
    z += q.goMa * 2.8 * g(43, -20, 12, 9) + q.may * 2.4 * g(20, 22, 18, 7) + q.cam * 3.2 * g(0, -90, 14, 9) + q.ham * (3.4 * g(54, -66, 11, 16) + 1.6 * g(24, -92, 13, 9));
    G[j * NX + i] = z;
  }
  return G;
}
const at = (G, x, y) => { const u = clamp(abs(x) / HX, 0, NX - 1.001), v = clamp((y - Y0) / HY, 0, NY - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * NX + i; return mix(mix(G[k], G[k + 1], a), mix(G[k + NX], G[k + NX + 1], a), b); };

/** Khoảng cách tới da (mũi, sọ, cổ; chưa có mí và môi) */
export function khoang(q) {
  const G = reliefGrid(q), n = q.nu, B = q.be, w = q.beo, m = 1 + q.muiTo * 0.10 - n * 0.075, sb = q.songMui * 2.2 - n * 0.9 * (1 - B) - B * 5.6, tip = -n * 2.6 * (1 - B) - B * 8.4 + q.songMui * 0.8, cr = 58 - n * 9 - B * 14 + w * 6;
  const jaw = (z) => (z > 4 ? -104.5 : z > -58 ? mix(-104.5, -74 - w * 5, ss(4, -60, z) * 0.55 + clamp((4 - z) / 62) * 0.45) : -74 - w * 5 + (-58 - z) * 0.9);
  const D = (px, y, z) => {
    const x = abs(px), h = at(G, x, y), gx = (at(G, x + 2, y) - at(G, x - 2, y)) / 4, gy = (at(G, x, y + 2) - at(G, x, y - 2)) / 4;
    let f = (z - h) / sqrt(1 + gx * gx + gy * gy); // khối mặt
    f = smax(f, -84 - z, 24); f = smax(f, x - (71.2 - n * 3.2 + w * 3 - ss(-14, -98, y) * 13 * (1 - 0.5 * B) + ss(10, 60, y) * 4), 14); f = smax(f, (jaw(z) - y) * 0.86, 13); f = smax(f, y - 84, 44);
    let d = smin(f, ell(x, y, z, 0, 42 + B * 4, -69, 75.5 - n * 1.2, 82 + B * 3, 87.5 - n * 3), 16); // sọ
    d = smin(d, smin(cone(x, y, z, 0, -34, -76, 0, -138, -97, cr - 9, cr), cone(x, y, z, 0, -138, -97, 0, -215, -112, cr, cr + 27), 16), 17); // cổ nghiêng ra trước, loe xuống vai
    d = smin(d, cone(x, y, z, 57 - n * 5 - B * 6, -26, -92, 20 - n * 2, -178, -55, 12.5 - n * 2, 8 - n), 13); // cơ ức đòn chũm: từ sau tai xuống xương ức
    if (n < 0.6 && B < 0.3) d = smin(d, ell(x, y, z, 0, -130, -44.5 - w * 2, 8, 10, 9), 10); // yết hầu
    if (y < 34 && y > -58 && x < 34 && z > 0) { // mũi
      const z1 = 14.8 + sb, z2 = 22.4 + sb * 0.55 + tip * 0.35, z3 = 29.6 + tip;
      let s = cone(x, y, z, 0, 18, 17.8 + sb * 0.6, 0, 7, z1, 6, 5.4); s = smin(s, cone(x, y, z, 0, 7, z1, 0, -13, z2, 5.4, 5.9), 4); s = smin(s, cone(x, y, z, 0, -13, z2, 0, -31, z3, 5.9, 7), 4); // sống
      s = smin(s, cone(x, y, z, 0, 8, z1 - 7.6, 0, -30, 17.6 + tip * 0.5, 8.6, 12.6 * m), 6); // sườn mũi loe xuống
      s = smin(s, ell(x, y, z, 0, -34.4 + B * 1.4, 28.6 + tip + B * 0.8, 9.4 * m * (1 + 0.14 * B), 8 * (1 + 0.1 * B), 10.4), 5 + 2 * B); // chóp (trẻ con: tròn, không gãy ở mép dưới)
      s = smin(s, ell(x, y, z, 13.4 * m, -35.8, 20.4 + tip * 0.4, 6.9 * m, 7.2, 9.4), 4.6); // cánh
      s = smin(s, cone(x, y, z, 0, -42, 20, 0, -40.2, 31 + tip, 3.2, 3.4), 3); // trụ mũi
      d = smin(d, s, 6 + 5 * B);
      if (B < 0.4) { const c = 0.86, e = 0.51, X = x - 7.9 * m, Z = z - 26.6 - tip * 0.6, a = X * c + Z * e, b = Z * c - X * e; d = smax(d, -ell(a, y, b, 0, -43.6, 0, 3.0 * m, 4.6, 5.0), 2.4); } /* trẻ con: mũi nhỏ, chỉ tô tối (nguoi-dau.js) */ // lỗ mũi bầu dục chếch (lõm nông, phần tối do ảnh da lo)
    }
    return d;
  };
  D.jaw = jaw; return D;
}

/** Dò tia theo hàm khoảng cách; bước vượt vào trong thì chia đôi để về đúng mặt. Trả quãng đường t. */
export function doTia(D, ox, oy, oz, dx, dy, dz, tm = 190) { let t = 0, a = 0; for (let i = 0; i < 48; i++) { const d = D(ox + dx * t, oy + dy * t, oz + dz * t); if (d < 0.02) { if (d > -0.05 || !i) return t; let b = t; for (let j = 0; j < 11; j++) { const m = (a + b) / 2; if (D(ox + dx * m, oy + dy * m, oz + dz * m) > 0) a = m; else b = m; } return (a + b) / 2; } a = t; t += d * 0.8; if (t > tm) break; } return t; }

// ---------------------------------------------------------------------------------------------------------------- lưới có cấu trúc
// Hàng: mỗi nhóm nối hai đường mốc; số hàng mỗi nhóm. Khe mắt sau nhóm 'mi', khe miệng sau nhóm 'moiT'.
export const NHOM = [['dinh', 9], ['tran', 9], ['may', 6], ['mi', 6], ['mi2', 2], ['bo2', 2], ['bong', 7], ['mui', 11], ['day', 8], ['nhan', 5], ['moiT', 7], ['mo2', 2], ['mo3', 2], ['moiD', 7], ['cam', 7], ['duoi', 5], ['ham', 5], ['co', 7]];
const COT = [0, 1.4, 2.8, 4.2, 5.6, 7, 8.4, 9.8, 11.2, 12.7, 14.3, 15.9, 17.4, 18.7, 20, 21.3, 22.6, 23.8, 25, 26.3, 27.6, 29, 30.4, 31.8, 33.2, 34.6, 36, 37.4, 38.8, 40.2, 41.6, 43, 44.4, 45.7, 47, 48.1, 49.2, 50.6, 52.6, 55, 58, 61];
const C0 = 38; // cột cuối còn chiếu thẳng từ trước mặt (x = 52,6 mm); sau đó tia quay quanh trục đầu tới giữa gáy
export const NC = COT.length + 12;

/** Đường mốc phụ thuộc x: mí, nếp mí, môi. e: số đo mắt / miệng của đầu này */
export function moc(q) {
  const n = q.nu, B = q.be, W = (31.8 - n * 0.4 + q.matTo * 1.6) * (1 - B * 0.025), xi = 17.4 - n * 0.4, xo = xi + W, tilt = 2.6 + n * 0.9 + q.matXech * 2.2 - q.tuoi * 2.4, H = 8.9 + n * 0.9 + q.matTo * 1.25 + B * 2.1 - q.tuoi * 1.7;
  const yi = -1.9 - max(0, tilt - 2.6) * 0.5, yo = yi + tilt, sh = (u, a, b) => { u = clamp(u, 1e-4, 1 - 1e-4); const p = a / (a + b); return (u ** a * (1 - u) ** b) / (p ** a * (1 - p) ** b); };
  const up = (x) => { const u = (x - xi) / W; return u <= 0 ? yi : u >= 1 ? yo : mix(yi, yo, u) + (H * 0.52) * sh(u, 0.56, 0.74); }, lo = (x) => { const u = (x - xi) / W; return u <= 0 ? yi : u >= 1 ? yo : mix(yi, yo, u) - (H * 0.48) * sh(u, 0.9, 0.66); };
  const fold = 1.3 + q.mi * 3.0 - q.tuoi * 0.9, crease = (x) => { const u = clamp((x - xi) / W, -0.12, 1.14); return up(clamp(x, xi, xo)) + fold * (0.42 + 0.58 * sh(clamp(u * 0.86 + 0.1), 0.5, 0.42)) + max(0, u - 0.9) * -4; };
  const ml = 25.0 - n * 2.0 * (1 - B) - B * 3.4, k = 1 + q.moiDay * 0.28 + n * 0.10 - q.tuoi * 0.32, ys = -62.8, nhec = (x) => (0.30 + n * 0.75 + B * 0.5 - q.tuoi * 0.7) * clamp(x / ml) ** 2.4, bow = (x) => { const u = clamp(x / ml), p = 5.4; return x < p ? mix(8.3, 9.5, ss(0, p, x)) * k : 9.5 * k * (1 - ((x - p) / (ml - p)) ** 1.35 * 1.0) ** 0.92 * (u < 1 ? 1 : 0); };
  const upB = (x) => nhec(x) + (x < ml ? ys + max(0.25, bow(x) || 0) : ys + 0.25), loB = (x) => { const u = clamp(x / ml); return nhec(x) + ys - 0.4 * u * u - max(0.25, 10.6 * k * (1 - u * u) ** 0.78); }, st = (x) => { const u = clamp(x / ml); return nhec(x) + ys + 0.80 * ss(0, 0.44, u) * (1 - ss(0.44, 1, u)) - 0.30 * exp(-((x / 3.6) ** 2)) - 0.4 * u * u; }; /* khe môi: trũng ở giữa phải trơn, không thì hé miệng ra viền môi dưới gãy thành chữ V */
  return { xi, xo, W, H, up, lo, crease, ml, upB, loB, st, yi, yo, eye: [31.5 - n * 0.5 + B * 0.2, 0, 0], re: 12 };
}

/** Lưới NỬA TRÁI nhân vật (x ≥ 0), hàng × cột; ghép soi gương ở dungDau(). P: toạ độ mm · hang: { g nhóm, t vị trí trong nhóm }. */
export function dungNua(q0 = {}) {
  const q = { ...THAM, ...q0 }, D = khoang(q), M = moc(q), hang = [], E = M.eye, ex = E[0], Rl = 14.05;
  const can = (x) => (x < M.xi ? mix(-0.6, M.yi, ss(2, M.xi, x)) : x > M.xo ? mix(M.yo, 1.5, ss(M.xo, 66, x)) : 0), ngoai = (f, y) => (x) => mix(f(min(x, M.ml)), y, ss(M.ml, M.ml + 16, x));
  // đường mốc: [y(x) phía trước, y bên tai, y sau gáy]
  const L = {
    hair: [(x) => 82 - ss(20, 60, x) * 10, 71, 66], brow: [(x) => 24 - ss(44, 62, x) * 4, 20, 6], cre: [(x) => mix(11.5, M.crease(x), ss(8, 19, x) * (1 - ss(50, 60, x))), 12, -4], upm: [(x) => (x > M.xi && x < M.xo ? M.up(x) : can(x)), 3, -14],
    lom: [(x) => (x > M.xi && x < M.xo ? M.lo(x) : can(x)), 3, -14], inf: [() => -15, -8, -25], tip: [() => -40.4, -26, -44], sub: [() => -43.8, -29, -47], ub: [ngoai(M.upB, -57), -40, -57], sto: [ngoai(M.st, -63), -46, -63],
    lb: [ngoai(M.loB, -69), -52, -69], sul: [(x) => -90 + 25 * ss(14, 66, x) ** 1.8, -63, -84], men: [(x) => -100 + 4 * ss(6, 26, x) + 30.5 * ss(14, 66, x) ** 1.8, -70.5, -95], cer: [(x) => -113 + 8 * ss(20, 61, x), -103, -112], base: [() => -186, -182, -184],
  };
  const pairs = { tran: ['hair', 'brow'], may: ['brow', 'cre'], mi: ['cre', 'upm'], mi2: ['upm', 'upm'], bo2: ['lom', 'lom'], bong: ['lom', 'inf'], mui: ['inf', 'tip'], day: ['tip', 'sub'], nhan: ['sub', 'ub'], moiT: ['ub', 'sto'], mo2: ['sto', 'sto'], mo3: ['sto', 'sto'], moiD: ['sto', 'lb'], cam: ['lb', 'sul'], duoi: ['sul', 'men'], ham: ['men', 'cer'], co: ['cer', 'base'] };
  for (const [g, n] of NHOM) for (let i = 0; i < n + (g === 'mi' || g === 'moiT' || g === 'co' ? 1 : 0); i++) hang.push({ g, t: g === 'mi2' || g === 'mo2' ? (i + 1) / n : i / n });
  const NR = hang.length, P = new Float32Array(NR * NC * 3), kv = (r, c) => (r * NC + c) * 3;
  const ray = (...a) => doTia(D, ...a), truoc = (x, y) => 80 - ray(x, y, 80, 0, 0, -1);
  // cột bám khoé mắt và khoé miệng của đầu này
  const keo = (c, d, e) => (c < d ? c / d * e : e + (c - d)), cotX = (c, g, t) => { const x = COT[c]; if (g === 'may' || g === 'mi' || g === 'mi2' || g === 'bo2' || g === 'bong') return x < 17.4 ? x / 17.4 * M.xi : x < 49.2 ? mix(M.xi, M.xo, (x - 17.4) / 31.8) : mix(M.xo, 61, (x - 49.2) / 11.8); if (g === 'moiT' || g === 'moiD' || g === 'mo2' || g === 'mo3' || g === 'nhan' || g === 'cam') { const m = x < 25 ? x / 25 * M.ml : mix(M.ml, 61, (x - 25) / 36); return g === 'nhan' ? mix(x, m, ss(0, 1, t)) : g === 'cam' ? mix(m, x, ss(0, 1, t)) : m; } return x; }; /* miệng hẹp (trẻ con): cột chuyển dần, không xô lệch trong một hàng */
  // ----- mặt mang mí: cầu ôm nhãn cầu (dưới mí dưới dẹt lại), hai khoé lùi sâu
  const zc = (x, y, R) => { const dx = x - ex, y2 = y < -3.5 ? -3.5 + (y + 3.5) * 0.5 : y, v = R * R - dx * dx - y2 * y2, u = clamp((x - M.xi) / M.W, -0.3, 1.3); return smax(v > 0 ? sqrt(v) : -6, mix(7.4, 1.8, u), 3.2); };
  const luiMat = 1.9 + 2.3 * ss(0.1, 0.7, q.tuoi), luiDai = mix(17, 9.6, ss(0.1, 0.6, q.tuoi)); // độ sâu, chiều dài hõm dưới mắt (mm)
  const lid = q.tuoi * 0.9 + (1 - q.mi) * 0.8, ml = M.ml, vol = 1 + q.moiDay * 0.35 + q.nu * 0.12 - q.tuoi * 0.45;
  const moiZ = (g, t, x, y) => { // độ nhô của môi so với da
    const u = clamp(x / ml), fall = 1 - u ** 2.4; let dz = 0; if (x > ml + 12) return 0;
    if (g === 'moiT') { const s = 1 - t; dz = (3.4 * sin(clamp(s * 1.25 + 0.16) * PI * 0.62) ** 0.9 * (1 - s * 0.42) + 0.8 * exp(-((x / 3.4) ** 2)) * (1 - s)) * fall * vol - 2.6 * exp(-s * 8) * (1 - u ** 6) + 0.5 * exp(-(((s - 1) / 0.16) ** 2)) * fall; }
    else if (g === 'moiD') dz = 3.9 * sin(clamp(t * 1.15 + 0.12) * PI * 0.66) * (1 - t * 0.62) * fall * vol * (1 - 0.10 * exp(-((x / 2.6) ** 2))) - 2.8 * exp(-t * 8) * (1 - u ** 6);
    else if (g === 'nhan') dz = (0.55 * exp(-(((x - 4.6) / 1.9) ** 2)) - 1.15 * exp(-((x / 2.6) ** 2))) * ss(0, 0.25, t) * ss(1.25, 0.8, t) + 1.5 * (1 - 0.5 * q.be) * t * t * fall * vol;
    else dz = 0.9 * exp(-t * 7) * fall * vol - 1.4 * exp(-(((t - 0.36) / 0.2) ** 2)) * (1 - ss(10, 24, x));
    return dz - 1.5 * exp(-(((x - ml - 0.6) / 4.2) ** 2)) * exp(-(((y + 62.9) / 4) ** 2)); };
  const dau = (g) => hang.findIndex((h) => h.g === g), cuoi = (g) => NR - 1 - [...hang].reverse().findIndex((h) => h.g === g);
  for (let r = dau('tran'); r < dau('co'); r++) {
    const { g, t } = hang[r], f = pairs[g], u = g === 'mi' ? 1 - (1 - t) ** 0.92 : g === 'bong' ? t ** 1.25 : t, A = L[f[0]], B = L[f[1]];
    for (let c = 0; c <= C0; c++) {
      const k = kv(r, c), x = cotX(c, g, t), yf = mix(A[0](x), B[0](x), u); let y = yf, z = 0; P[k] = x;
      if (g === 'day' && t > 0 && x < 21) { // đáy mũi: tia từ dưới lên, vào tới trong lỗ mũi
        const zz = mix(truoc(x, A[0](x)), truoc(x, B[0](x)), u), T = ray(x, -64, zz + 2.4, 0, 0.995, -0.0998, 60), y1 = -64 + T * 0.995, ok = y1 < -31 ? 1 - ss(15.5, 21, x) : 0; z = mix(truoc(x, yf), zz + 2.4 - T * 0.0998, ok); y = mix(yf, y1, ok);
      } else z = truoc(x, yf);
      if (g === 'mui' && y > -26) { const dn = M.lo(clamp(x, M.xi, M.xo)) - y; z -= (1 - ss(2.0, luiDai, dn)) * luiMat * ss(11, 17, x) * (1 - ss(M.xo + 0.5, M.xo + 8, x)); } // hõm dưới mắt tan dần xuống má, không dừng thành một nếp ngang
      if (g === 'may' || g === 'mi' || g === 'bong') { const wx = ss(11, 17, x) * (1 - ss(M.xo + 0.5, M.xo + 8, x)); // mí
        if (wx > 0 && g === 'bong') { const dn = M.lo(clamp(x, M.xi, M.xo)) - y, rec = 1 - ss(2.0, luiDai, dn); z = mix(z, smax(z - rec * luiMat, zc(x, y, Rl + (0.24 + 0.12 * q.nu + 0.3 * q.tuoi) * exp(-(((dn - 2.8) / 2.2) ** 2))), 3.2), wx); }
        else if (wx > 0) { const yc = M.crease(x), dy = y - yc, rec = (1 - ss(-1.5, 10, dy)) ** 1.25; z = mix(z, smax(z - rec * (2.9 + q.mi * 0.8 + 1.8 * ss(0.3, 0.9, q.tuoi) + 0.7 * (1 - q.nu) * (1 - q.be)) - 0.55 * exp(-(((dy - 0.2) / 1.5) ** 2)) + 0.9 * exp(-(((dy - 2.6) / 2.2) ** 2)) + (1 - rec) * lid * ss(9, 0, dy), zc(x, y, Rl), 0.8), wx * (1 - ss(17, 22, y))); } }
      else if (g === 'mi2' || g === 'bo2') { const up = g === 'mi2', m = x > M.xi && x < M.xo, tt = up ? t : 1 - t, w = min(ss(M.xi, M.xi + 2.5, x), 1 - ss(M.xo - 2.5, M.xo, x)), sg = up ? 1 : -1, zm = smax(z - 4.2 - q.mi, zc(x, y, Rl), 1.4); // bề dày bờ mí rồi vòng vào trong
        if (m) { if (tt < 0.75) { y -= sg * 0.18 * w; z = min(zm, zc(x, y, 12.62)); } else { y += sg * 3.4 * w; z = min(zm - 1.2, zc(x, y, 12.3)) - 0.4; } } }
      else if (g === 'moiT' || g === 'moiD' || g === 'nhan' || g === 'cam') z += moiZ(g, t, x, y);
      else if (g === 'mo2' || g === 'mo3') { const up = g === 'mo2', tt = up ? t : 1 - t, w = 1 - ss(ml - 3, ml, x), z0 = z + moiZ(up ? 'moiT' : 'moiD', up ? 1 : 0, x, y); y += (up ? 1 : -1) * (tt < 0.75 ? -0.25 : 3.2) * w; z = z0 - (tt < 0.75 ? 2.6 : 7) * w; }
      P[k + 1] = y; P[k + 2] = z;
    }
    // hông và gáy: góc quay quanh trục đầu tăng đều từ điểm cuối phía trước tới giữa gáy → không bao giờ gập lưới
    const k0 = kv(r, C0), x0 = P[k0], z0 = P[k0 + 2], yf = P[k0 + 1], ys = mix(A[1], B[1], u), yb = mix(A[2], B[2], u), cz = mix(-62, -80, ss(-55, -100, ys)), f0 = Math.atan2(x0, z0 - cz);
    for (let c = C0 + 1; c < NC; c++) { const k = kv(r, c), e = (c - C0) / (NC - 1 - C0), a = f0 + (PI - f0) * e ** 1.45, y = mix(mix(yf, ys, ss(f0, 1.62, a)), yb, ss(1.7, 2.9, a)), dx = sin(a), dz = cos(a), T = 140 - ray(dx * 140, y, cz + dz * 140, -dx, 0, -dz); P[k] = c === NC - 1 ? 0 : dx * T; P[k + 1] = y; P[k + 2] = cz + dz * T; }
  }
  { // chỏm đầu: vòng quanh cực, cột nối thẳng với hàng tóc trán · cổ: tia quanh trục cổ, cột nối thẳng với viền hàm
    const rt = dau('tran'), rm = dau('ham'), rc = dau('co'); let bt = -1;
    for (let c = 0; c < NC; c++) {
      const k = kv(rt, c), a = Math.atan2(P[k], P[k + 2] + 69), e0 = Math.atan2(P[k + 1] - 42, hypot(P[k], P[k + 2] + 69));
      for (let r = 0; r < rt; r++) { const t = r / rt, el = mix(PI / 2, e0, t), dx = sin(a) * cos(el), dz = cos(a) * cos(el), dy = sin(el), T = 150 - ray(dx * 150, 42 + dy * 150, -69 + dz * 150, -dx, -dy, -dz), i = kv(r, c); P[i] = c === NC - 1 ? 0 : dx * T; P[i + 1] = 42 + dy * T; P[i + 2] = -69 + dz * T; }
      const m = kv(rm, c), b = c === NC - 1 ? PI : c ? max(bt + 0.012, Math.atan2(P[m], P[m + 2] + 92)) : 0, yc = mix(-113 + 9 * ss(0.5, 1.6, b), -112, ss(1.8, 3, b));
      bt = b;
      for (let r = rc; r < NR; r++) { const t = hang[r].t ** 1.15, y = mix(yc, -186, t), cz = -76 + (34 + y) * 0.2, dx = sin(b), dz = cos(b), T = 130 - ray(dx * 130, y, cz + dz * 130, -dx, 0, -dz), i = kv(r, c); P[i] = c === NC - 1 ? 0 : dx * T; P[i + 1] = y; P[i + 2] = cz + dz * T; }
    }
  }
  { // gầm cằm và góc hàm: đường cong bậc hai từ viền hàm, vòng qua đáy cằm, tới gốc cổ
    const r0 = dau('ham'), r1 = dau('co'); for (let c = 0; c < NC; c++) { const a = kv(r0, c), b = kv(r1, c), h = 6.4 * (1 - 0.6 * ss(20, 52, P[a])), Q = [mix(P[a], P[b], 0.14), min(P[a + 1] - h, D.jaw(P[a + 2] - 4) - 3.5 * (1 - ss(-40, -74, P[a + 2]))), mix(P[a + 2], P[b + 2], 0.14)];
      for (let r = r0 + 1; r < r1; r++) { const u = hang[r].t, k = kv(r, c); for (let e = 0; e < 3; e++) P[k + e] = (1 - u) * (1 - u) * P[a + e] + 2 * u * (1 - u) * Q[e] + u * u * P[b + e]; } } }
  for (const [a, b, trong] of [['mi', 'bong', (x) => x > M.xi + 0.05 && x < M.xo - 0.05], ['moiT', 'moiD', (x) => x < ml - 0.05]]) { // ngoài khe: hàn các hàng trùng nhau thành một đường
    const r0 = cuoi(a), r1 = dau(b); for (let c = 0; c < NC; c++) { const i = kv(r0, c), j = kv(r1, c); if (c <= C0 && trong(P[i])) continue; for (let e = 0; e < 3; e++) { const v = (P[i + e] + P[j + e]) / 2; for (let r = r0; r <= r1; r++) P[kv(r, c) + e] = v; } } }
  return { P, NR, hang, M, q, D };
}
