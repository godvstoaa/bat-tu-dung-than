// ============================================================================
//  QUANG HỌC › PHỦ XA — 265 khuôn viên (16 biệt phủ · 240 biệt thự · 9 tiên phủ) nhìn ngoài tầm dựng chi tiết
//
//  Trước: mỗi nhà là hộp trơn đội chóp màu gắt, sân trống; mà chỉ 8 biệt thự và 3 phủ gần nhất được dựng thật, nên hầu hết khuôn viên
//  nhìn thấy trên phố đều là hộp. Nay dựng từ đúng số đo trong bản quy hoạch (gian, tầng, nền, diềm, nóc) theo 28 phong cách: mái cong
//  có bờ nóc, mái mansard có cửa sổ mái, lỗ châu mai, vòm củ hành, tháp nhiều tầng, cổng, lối đi, ao, tường rào. Cửa sổ, cột, gân ngói,
//  song cửa tính trong shader theo mét. Cây vườn đúng chỗ, đúng loài của bản gần (bộ gom Mộc).
//  Một lưới, một lệnh vẽ như cũ: mansion3d.js tự gộp và tự ẩn từng khuôn viên qua thuộc tính aEst.
// ============================================================================
import * as THREE from 'three';
import { estates } from '../mansions.js';
import { I, isInstalled } from './chunks.js';
import { giao } from './tam.js';

export const phuXaStats = { phu: 0, nha: 0, tam: 0, cay: 0, an: 0, ms: 0, ghep: 0 };

// ------------------------------------------------------------------------------------------------ bảng phong cách
// f mặt tiền (0 gỗ Á Đông · 1 vữa/đá Tây · 2 kính · 3 vòm nhọn Ấn – Ba Tư · 4 khung gỗ Anh · 5 Gothic · 6 Tây Tạng) · w tường · t khung/cột
// r mái · n nền · m kiểu mái · h mái hiên lưng tầng · rao [kiểu, màu, màu nóc] · thap kiểu tháp · g vật liệu mái (0 ngói ống · 1 đá đen · 2 rơm · 3 phẳng)
// v, vt mặt tiền riêng của nhà (7 gỗ + vữa trắng · 8 vữa + cửa chớp · 9 kính + lam gỗ) và màu của nó · tiên phủ: r2 mái nhà phụ (xanh: nhà vẫn lợp như chính điện),
// rc mái cổng, rl/wl mái và tường lầu, co màu thảm cỏ, hoa màu bồn hoa
const KIEU = {
  cungdinh: { f: 0, w: '#8f8a80', t: '#7d2118', r: '#154029', n: '#b9b6ad', m: 'xie', rao: ['ngoi', '#74281d', '#154029'], thap: 'lau' },
  hue: { f: 0, w: '#8a5a34', t: '#3e2517', r: '#552f20', n: '#8d8577', m: 'chong', rao: ['ngoi', '#652c20', '#4a2b1e'], thap: 'lau' },
  nhatban: { f: 0, v: 7, w: '#ddd6c4', t: '#2e2219', r: '#2b2e33', n: '#8f8b80', m: 'xie', h: 1, rao: ['ngoi', '#4a3a28', '#282b30'], thap: 'lau' },
  giangnam: { f: 0, v: 7, w: '#dcd8cd', t: '#33241a', r: '#282b30', n: '#9c988d', m: 'xie', h: 1, lift: 1.7, rao: ['ngoi', '#b3afa5', '#282b30'], thap: 'lau' },
  hanok: { f: 0, v: 7, w: '#d8d1bf', t: '#4a3120', r: '#2c3036', n: '#9a968b', m: 'xie', h: 1, rao: ['ngoi', '#8d887b', '#2c3036'], thap: 'lau' },
  thai: { f: 0, w: '#e6ded0', t: '#a87a24', r: '#7e2c18', n: '#c9c2b2', m: 'thai', rao: ['tron', '#bdb6a7', '#aca595'], thap: 'chedi' },
  bali: { f: 0, w: '#c9b48e', t: '#4e3a26', r: '#6f5a3a', n: '#8a8274', m: 'xie', g: 2, lift: 0.1, rao: ['tron', '#8f7f66', '#796a53'], thap: 'meru' },
  nhavuon: { f: 0, w: '#a5794a', t: '#3e2517', r: '#4e2b1f', n: '#8d8577', m: 'vuon', rao: ['ngoi', '#652c20', '#4a2b1e'] },
  moorish: { f: 1, w: '#dcd8cc', t: '#38617f', r: '#b9b3a3', n: '#a79f8f', m: 'rang', arch: 1, rao: ['tron', '#b8b2a3', '#a69f8f'], thap: 'gach' },
  tuscan: { f: 1, v: 8, vt: '#4d3a28', w: '#c89a5e', t: '#d8c49a', r: '#6f3421', n: '#a79f8f', m: 'hip', loggia: 1, rao: ['tron', '#bdb7a9', '#aca595'], thap: 'chuong' },
  palladian: { f: 1, w: '#dfd9cb', t: '#e6e2d8', r: '#6e3626', n: '#b7b1a3', m: 'hip', pedi: 1, rao: ['sat', '#b2ad9f', '#2a2c2e'], thap: 'tron' },
  chateau: { f: 1, w: '#d9d0bc', t: '#efe9dc', r: '#262d38', n: '#b0a996', m: 'mansard', turret: 1, g: 1, rao: ['sat', '#b1aa98', '#2a2c2e'], thap: 'tron' },
  tudor: { f: 4, w: '#cfc4ae', t: '#2c1d15', r: '#512b20', n: '#7e4030', m: 'gable', rao: ['giau', '#2f4a22', '#35522a'], thap: 'gach' },
  diatrunghai: { f: 1, v: 8, vt: '#2b4c60', w: '#e6e0d4', t: '#d9d3c6', r: '#833a22', n: '#9c5a3c', m: 'hip', arch: 1, rao: ['ngoi', '#bfb8aa', '#833a22'] },
  phap: { f: 1, v: 8, vt: '#1c3c30', w: '#c0a263', t: '#ddd3bd', r: '#262f3d', n: '#a9a190', m: 'mansard', chim: '#6e3224', g: 1, rao: ['sat', '#a19b8b', '#1d1f21'] },
  kinh: { f: 2, w: '#eceeee', t: '#2c3136', r: '#cfd0cc', n: '#b9b8b1', m: 'slab', rao: ['tron', '#b1afa7', '#a19f97'], thap: 'kinh' },
  toigian: { f: 2, w: '#dedbd4', t: '#8b9095', r: '#a9a79f', n: '#c4c1b8', m: 'khoi', dac: 0.42, rao: ['tron', '#777775', '#696967'], thap: 'xep' },
  nhietdoi: { f: 2, v: 9, w: '#d6d0c4', t: '#4c3522', r: '#3e2d20', n: '#a39b8b', m: 'slab', lam: 1, rao: ['tron', '#9e998e', '#79766d'], thap: 'kinh' },
  mughal: { f: 3, w: '#eae6dd', t: '#c9b48a', r: '#e4e0d6', n: '#a5503a', m: 'vom', phu: '#a5503a', rao: ['tron', '#85402f', '#bfb8a9'], thap: 'minaret' },
  // tiên phủ Cửu Trọng Thiên
  thien_quan: { f: 0, w: '#8e261c', t: '#6d1a13', r: '#1f5a38', r2: '#373c42', xanh: ['jiale'], rc: '#b8841c', rl: '#2b3a33', n: '#b9b3a4', m: 'xie', rao: ['ngoi', '#7c2a1e', '#8a6420'], lau: 'xie', co: '#8f9468' },
  thien_thuong: { f: 0, v: 7, w: '#e4e1d6', t: '#2e2219', r: '#3a3e45', n: '#8f8b80', m: 'xie', rao: ['ngoi', '#a39f94', '#3a3e45'], lau: 'thanh', co: '#728a4c' },
  thien_bien: { f: 6, w: '#ece7da', t: '#1e1916', r: '#c9a24a', wl: '#7d2a20', n: '#8d8577', m: 'tang', cot: '#6e2018', rao: ['tron', '#3a2a24', '#6e2018'], lau: 'tang', co: '#a39b68' },
  thien_huyen: { f: 5, w: '#b3a68c', t: '#857a66', r: '#2f3740', n: '#8d8577', m: 'gable', g: 1, rao: ['rang', '#45484c', '#3a3d41'], lau: 'chop', co: '#6c9346', hoa: '#c9486a' },
  thien_u: { f: 2, w: '#d3bf8f', t: '#3b3a38', r: '#aeb2b6', wl: '#b4b0a5', n: '#a9a498', m: 'bac', dac: 0.45, rao: ['tron', '#b5af9f', '#3b3a38'], lau: 'bac', co: '#6fa04a', hoa: '#c9486a' },
  thien_hao: { f: 1, w: '#c2ab85', t: '#d6c6a4', r: '#3a424b', wl: '#c9b692', n: '#b9b4a6', m: 'hip', arch: 1, pedi: 1, g: 1, rao: ['sat', '#b3a78c', '#3a3a34'], lau: 'vom', co: '#a7ad74', hoa: '#c9486a' },
  thien_chu: { f: 0, w: '#8f1f18', t: '#5c140f', r: '#b57d1c', n: '#a9a190', m: 'chong', rao: ['ngoi', '#7e3422', '#8a6420'], lau: 'xie', co: '#7f9c50' },
  thien_viem: { f: 0, w: '#eae3d5', t: '#b08a2c', r: '#ab421e', n: '#cbc5b6', m: 'thai', rao: ['tron', '#c3bcad', '#aca595'], lau: 'prang', co: '#7aa64c' },
  thien_duong: { f: 3, w: '#8d4f3f', t: '#cdbfa4', r: '#dcd8cf', wl: '#dedad1', n: '#93432f', m: 'vom', phu: '#84473a', rao: ['rang', '#6a3228', '#6a3228'], lau: 'taj', co: '#86a85a', hoa: '#c9486a' },
};
const VANG = '#c2952e', TOI = '#14110f', DA = '#a9a394';
const LOI = { stone: '#a39d8e', gravel: '#b5a582', brick: '#84523f', poly: '#b0aa9c' };
const P = { VACH: 0, MAI: 1, TRON: 2, LOI: 3, NUOC: 4, RAO: 5, DA: 6, VOM: 7, LA: 8, RANG: 9, VANG: 10, CUA: 11, CO: 12, HOA: 13, DAO: 14 }; // phần

// ------------------------------------------------------------------------------------------------ bộ dựng khối
const lin = new Map(), C0 = new THREE.Color();
const mau = (h) => { let v = lin.get(h); if (!v) { C0.set(h); v = [C0.r, C0.g, C0.b].map((x) => Math.round(Math.sqrt(x) * 255)); lin.set(h, v); } return v; }; // lưu căn bậc hai: 8 bit vẫn mịn ở màu tối
const kep = (x, a, b) => Math.min(b, Math.max(a, x));
class Khoi {
  constructor() { this.P = []; this.N = []; this.C = []; this.T = []; this.S = []; this.L = []; this.E = []; this.I = []; this.n = 0; this.est = 0; this.K = { x: 0, z: 0, c: 1, s: 0 }; this.B = { x: 0, y: 0, z: 0, c: 1, s: 0 }; this.sd = 0; this.nen('#888888', '#555555', 0); this.nhip(3.6, 3.6); }
  phu(x, z, ry) { this.K = { x, z, c: Math.cos(ry), s: Math.sin(ry) }; return this.dat(0, 0, 0); }
  /** khung của một toà trong khuôn viên */
  dat(x, z, ry = 0, y = 0) { const K = this.K, c = Math.cos(ry), s = Math.sin(ry); this.B = { x: K.x + K.c * x + K.s * z, z: K.z - K.s * x + K.c * z, y, c: K.c * c - K.s * s, s: K.s * c + K.c * s }; this.sd = Math.abs(Math.sin(this.B.x * 12.9898 + this.B.z * 78.233) * 43758.5453) % 1; return this; }
  nen(w, t, fam = 0, ex = 0) { this.cw = [...mau(w), Math.round(ex * 255)]; if (t) this.ct = [...mau(t), fam * 16]; return this; }
  nhip(fh, bw) { this.fh = kep(Math.round(fh * 16), 0, 255); this.bw = kep(Math.round(bw * 16), 0, 255); return this; }
  /** đa giác lồi 3–4 đỉnh; uv phẳng [u, v, …]; h: phía ngoài (để mặt luôn quay ra) */
  m(V, uv, part, h) {
    const a = V[0], b = V[1], c = V[2]; let nx = (b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]), ny = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]), nz = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    const l = Math.hypot(nx, ny, nz); if (l < 1e-6) return this; const f = nx * h[0] + ny * h[1] + nz * h[2] < 0 ? -1 : 1; nx *= f / l; ny *= f / l; nz *= f / l;
    const B = this.B, o = this.n, N = [Math.round((B.c * nx + B.s * nz) * 127), Math.round(ny * 127), Math.round((-B.s * nx + B.c * nz) * 127), 0], S = [this.fh, this.bw, Math.round(this.sd * 255), part * 8];
    for (let i = 0; i < V.length; i++) { const p = V[i]; this.P.push(B.x + B.c * p[0] + B.s * p[2], B.y + p[1], B.z - B.s * p[0] + B.c * p[2]); this.N.push(N[0], N[1], N[2], 0); this.C.push(this.cw[0], this.cw[1], this.cw[2], this.cw[3]); this.T.push(this.ct[0], this.ct[1], this.ct[2], this.ct[3]); this.S.push(S[0], S[1], S[2], S[3]); this.L.push(uv[i * 2], uv[i * 2 + 1]); this.E.push(this.est); }
    for (let i = 1; i + 1 < V.length; i++) f > 0 ? this.I.push(o, o + i, o + i + 1) : this.I.push(o, o + i + 1, o + i); this.n += V.length; return this;
  }
  /** bốn vách của một thân nhà: u theo gian (lẻ), v theo tầng; nghiêng (batter): đỉnh thu vào k mét */
  than(w, d, y0, y1, fh, bay, part = P.VACH, k = 0, nv = (y1 - y0) / fh) {
    for (const [W, ax, az, nx, nz, D] of [[w, 1, 0, 0, 1, d], [w, -1, 0, 0, -1, d], [d, 0, -1, 1, 0, w], [d, 0, 1, -1, 0, w]]) {
      const ba = 2 * Math.max(0, Math.round((W / bay - 1) / 2)) + 1, e = W / 2, g = D / 2; this.nhip(fh, W / ba);
      const q = (s, y, t) => [nx * (g - t) + ax * s * (e - t), y, nz * (g - t) + az * s * (e - t)]; this.m([q(-1, y0, 0), q(1, y0, 0), q(1, y1, k), q(-1, y1, k)], [0, 0, ba, 0, ba, nv, 0, nv], part, [nx, 0, nz]);
    } return this;
  }
  /** hộp trơn (không đáy); uv bằng mét */
  hop(w, d, y0, y1, part = P.TRON, x = 0, z = 0, nap = true) {
    const e = w / 2, g = d / 2;
    for (const [nx, nz, W] of [[0, 1, w], [0, -1, w], [1, 0, d], [-1, 0, d]]) { const ax = Math.abs(nz), az = Math.abs(nx), p = (s, y) => [x + nx * e + ax * s * W / 2, y, z + nz * g + az * s * W / 2]; this.m([p(-1, y0), p(1, y0), p(1, y1), p(-1, y1)], [0, y0, W, y0, W, y1, 0, y1], part, [nx, 0, nz]); }
    return nap ? this.m([[x - e, y1, z - g], [x + e, y1, z - g], [x + e, y1, z + g], [x - e, y1, z + g]], [0, 0, w, 0, w, d, 0, d], part, [0, 1, 0]) : this;
  }
  san(w, d, y, part, x = 0, z = 0, ry = 0) { const c = Math.cos(ry), s = Math.sin(ry), q = (a, b) => [x + c * a + s * b, y, z - s * a + c * b], e = w / 2, g = d / 2; return this.m([q(-e, -g), q(e, -g), q(e, g), q(-e, g)], [0, 0, w, 0, w, d, 0, d], part, [0, 1, 0]); }
  bau(rx, rz, y, part, x = 0, z = 0, n = 14) { const v = []; for (let i = 0; i < n; i++) { const a = i / n * 6.2832; v.push([x + Math.cos(a) * rx, y, z + Math.sin(a) * rz]); } return this.m(v, v.flatMap((p) => [p[0], p[2]]), part, [0, 1, 0]); }
  /** thân / chóp n cạnh từ bán kính r0 (cao y0) tới r1 (y1); lech: xoay góc */
  lang(n, r0, y0, r1, y1, part, { nap = false, u = 1, v0 = 0, v1 = null, x = 0, z = 0, a0 = Math.PI / n, cong = 0 } = {}) {
    const p = (i, r, y) => { const a = a0 + i / n * 6.2832; return [x + Math.sin(a) * r, y, z + Math.cos(a) * r]; }, W = 2 * r0 * Math.sin(Math.PI / n), H = Math.hypot(r1 - r0, y1 - y0), vb = v1 ?? H;
    for (let i = 0; i < n; i++) { const am = a0 + (i + 0.5) / n * 6.2832, a = p(i, r0, y0 + cong), b = p(i + 1, r0, y0 + cong), c = p(i + 1, r1, y1), d = p(i, r1, y1), h = [Math.sin(am), r0 > r1 ? 0.3 : 0, Math.cos(am)], q = u === 1 ? W : u; if (cong) { const e = [(a[0] + b[0]) / 2, y0, (a[2] + b[2]) / 2]; this.m([a, e, d], [0, v0, q / 2, v0, 0, vb], part, h); this.m(r1 > 0.02 ? [e, b, c, d] : [e, b, d], r1 > 0.02 ? [q / 2, v0, q, v0, q, vb, 0, vb] : [q / 2, v0, q, v0, q / 2, vb], part, h); } else this.m(r1 > 0.02 ? [a, b, c, d] : [a, b, d], r1 > 0.02 ? [0, v0, q, v0, q, vb, 0, vb] : [0, v0, q, v0, q / 2, vb], part, h); }
    if (nap) this.m(Array.from({ length: n }, (_, i) => p(i, r1, y1)), Array.from({ length: n * 2 }, () => 0), part, [0, 1, 0]); return this;
  }
}

// ------------------------------------------------------------------------------------------------ mái
/** Mái cong bốn mặt (歇山: có hồi tam giác; bốn dốc khi hip). Sườn võng, góc hếch, diềm, gầm mái, bờ nóc, bờ dải. */
function maiCong(k, w, d, y, rise, over, S, { hip = false, lift = 0.5, gon = false } = {}) {
  const X = w / 2 + over, Z = d / 2 + over, vu = Math.abs(w - d) < 1.5, qg = hip || vu ? 1 : 0.46, Xg = Math.max(0, X - Z * qg), us = gon ? [-1, -0.7, 0.7, 1] : [-1, -0.9, -0.62, 0, 0.62, 0.9, 1], L = Math.hypot(Z, rise), day = 0.30;
  const yq = (q) => y + rise * (0.44 * q + 0.56 * q * q), up = (u, q) => lift * Math.abs(u) ** 5 * (1 - q / qg) ** 2;
  const pt = (s, u, q) => { const e = up(u, q), x = X + (Xg - X) * q / qg + e * 0.5, z = Z * (1 - q) + e * 0.5; return s < 2 ? [u * x, yq(q) + e, s ? -z : z] : [s === 2 ? x : -x, yq(q) + e, u * z]; }, H = [[0, 1, 0.6], [0, 1, -0.6], [0.6, 1, 0], [-0.6, 1, 0]];
  const rows = gon ? [0, qg] : [0, qg * 0.42, qg]; k.nen(S.r, S.t, S.f, (S.g || 0) / 8);
  for (let s = 0; s < 4; s++) {
    const W = s < 2 ? X : Z; for (let i = 0; i + 1 < rows.length; i++) for (let j = 0; j + 1 < us.length; j++) k.m([pt(s, us[j], rows[i]), pt(s, us[j + 1], rows[i]), pt(s, us[j + 1], rows[i + 1]), pt(s, us[j], rows[i + 1])], [us[j] * W, rows[i] * L, us[j + 1] * W, rows[i] * L, us[j + 1] * (W - (X - Xg) * rows[i + 1] / qg), rows[i + 1] * L, us[j] * (W - (X - Xg) * rows[i + 1] / qg), rows[i + 1] * L], P.MAI, H[s]);
  }
  if (qg < 1) {
    const xg = Xg + 0.55; for (const s of [1, -1]) { for (const [a, b] of gon ? [[qg, 1]] : [[qg, 0.74], [0.74, 1]]) k.m([[-xg, yq(a), s * Z * (1 - a)], [xg, yq(a), s * Z * (1 - a)], [xg, yq(b), s * Z * (1 - b)], [-xg, yq(b), s * Z * (1 - b)]], [-xg, a * L, xg, a * L, xg, b * L, -xg, b * L], P.MAI, [0, 1, 0.6 * s]); }
    k.nen(S.f ? S.w : S.t, null, 0, 0.3); for (const s of [1, -1]) k.m([[s * (Xg + 0.15), yq(qg) - 0.1, Z * (1 - qg)], [s * (Xg + 0.15), yq(qg) - 0.1, -Z * (1 - qg)], [s * (Xg + 0.15), yq(1), 0]], [0, 0, 1, 0, 0.5, 1], P.TRON, [s, 0, 0]);
  }
  // diềm + gầm
  k.nen(S.g === 2 ? S.r : S.t, null, 0, 0.15); for (let s = 0; s < 4; s++) for (let j = 0; j + 1 < us.length; j++) { const a = pt(s, us[j], 0), b = pt(s, us[j + 1], 0); k.m([[a[0], a[1] - day, a[2]], [b[0], b[1] - day, b[2]], b, a], [0, 0, 1, 0, 1, 1, 0, 1], P.TRON, [H[s][0], 0, H[s][2]]); }
  for (const [nx, nz] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) { const a = nz ? [-X, Z * nz] : [X * nx, -Z], b = nz ? [X, Z * nz] : [X * nx, Z], c = nz ? [w / 2, d / 2 * nz] : [w / 2 * nx, d / 2], e = nz ? [-w / 2, d / 2 * nz] : [w / 2 * nx, -d / 2]; k.m([[a[0], y - day, a[1]], [b[0], y - day, b[1]], [c[0], y - 0.05, c[1]], [e[0], y - 0.05, e[1]]], [0, 0, 1, 0, 1, 1, 0, 1], P.TRON, [0, -1, 0]); }
  // bờ nóc, bờ dải
  if (S.g !== 2) {
    k.nen(S.bo || S.r, null, 0, 0.1); const bh = kep(rise * 0.10, 0.25, 0.75), xr = (qg < 1 ? Xg + 0.6 : Xg), y1 = yq(1); if (xr > 0.6) { k.hop(xr * 2, 0.36, y1 - 0.15, y1 + bh, P.TRON); for (const s of [1, -1]) k.hop(0.5, 0.42, y1, y1 + bh * 2.3, P.TRON, s * (xr - 0.2)); } else k.lang(6, 0.5, y1 - 0.2, 0.12, y1 + bh * 3.2, P.VANG);
    for (const sx of [1, -1]) for (const sz of [1, -1]) for (let i = 0; i + 1 < rows.length; i++) { const e0 = pt(0, 1, rows[i]), e1 = pt(0, 1, rows[i + 1]), g = 0.18, hh = bh * 0.6, A = [sx * e0[0], e0[1], sz * e0[2]], B = [sx * e1[0], e1[1], sz * e1[2]], nx = sz * g * 0.7, nz = -sx * g * 0.7; for (const t of [1, -1]) k.m([[A[0] + nx * t, A[1], A[2] + nz * t], [B[0] + nx * t, B[1], B[2] + nz * t], [B[0], B[1] + hh, B[2]], [A[0], A[1] + hh, A[2]]], [0, 0, 1, 0, 1, 1, 0, 1], P.TRON, [nx * t, 0.3, nz * t]); }
  }
}
/** Mái hiên quanh thân (lưng tầng, tầng dưới của mái chồng) */
function maiHien(k, w, d, y, drop, over, S, lift = 0.35) {
  const X = w / 2, Z = d / 2, us = [-1, -0.8, 0.8, 1], L = Math.hypot(over, drop);
  for (const [nx, nz] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
    const W = nz ? X : Z, D = nz ? Z : X, p = (u, o) => { const e = o ? lift * Math.abs(u) ** 5 : 0, a = u * (W + o), b = D + o; return nz ? [a, y - (o ? drop : 0) + e, nz * b] : [nx * b, y - (o ? drop : 0) + e, a]; }, h = [nx, 1, nz];
    k.nen(S.r, S.t, S.f, (S.g || 0) / 8); for (let j = 0; j < 3; j++) k.m([p(us[j], over), p(us[j + 1], over), p(us[j + 1], 0), p(us[j], 0)], [us[j] * (W + over), 0, us[j + 1] * (W + over), 0, us[j + 1] * W, L, us[j] * W, L], P.MAI, h);
    k.nen(S.t, null, 0, 0.15); for (let j = 0; j < 3; j++) { const a = p(us[j], over), b = p(us[j + 1], over); k.m([[a[0], a[1] - 0.24, a[2]], [b[0], b[1] - 0.24, b[2]], b, a], [0, 0, 1, 0, 1, 1, 0, 1], P.TRON, [nx, 0, nz]); }
    { const a = p(-1, over), b = p(1, over), c = p(1, 0), e = p(-1, 0), g = y - drop - 0.24; k.m([[a[0], g, a[2]], [b[0], g, b[2]], [c[0], g, c[2]], [e[0], g, e[2]]], [0, 0, 1, 0, 1, 1, 0, 1], P.TRON, [0, -1, 0]); }
  }
}
/** Mái phẳng bốn dốc kiểu Tây (sườn thẳng) + gờ mái */
function maiDoc(k, w, d, y, rise, over, S) {
  k.nen(S.t, null, 0, 0.2).hop(w + over * 1.5, d + over * 1.5, y - 0.55, y, P.TRON, 0, 0, false);
  const X = w / 2 + over, Z = d / 2 + over, R = Math.max(0, X - Z), T = Math.max(0, Z - X), L = Math.hypot(Math.min(X, Z), rise); k.nen(S.r, S.t, S.f, (S.g || 0) / 8);
  const A = [[-X, y, Z], [X, y, Z], [X, y, -Z], [-X, y, -Z]], a = [-R, y + rise, T], b = [R, y + rise, T], c = [R, y + rise, -T], e = [-R, y + rise, -T];
  k.m(T ? [A[0], A[1], b] : [A[0], A[1], b, a], T ? [-X, 0, X, 0, 0, L] : [-X, 0, X, 0, R, L, -R, L], P.MAI, [0, 1, 1]).m(T ? [A[2], A[3], e] : [A[2], A[3], a, b], T ? [-X, 0, X, 0, 0, L] : [-X, 0, X, 0, R, L, -R, L], P.MAI, [0, 1, -1]);
  k.m(T ? [A[1], A[2], c, b] : [A[1], A[2], b], T ? [-Z, 0, Z, 0, T, L, -T, L] : [-Z, 0, Z, 0, 0, L], P.MAI, [1, 1, 0]).m(T ? [A[3], A[0], a, e] : [A[3], A[0], a], T ? [-Z, 0, Z, 0, T, L, -T, L] : [-Z, 0, Z, 0, 0, L], P.MAI, [-1, 1, 0]);
  k.nen(S.t, null, 0, 0.2); for (const [nx, nz] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) { const p = (s, o) => nz ? [s * (w / 2 + o), y, nz * (d / 2 + o)] : [nx * (w / 2 + o), y, s * (d / 2 + o)]; k.m([p(-1, 0), p(1, 0), p(1, over), p(-1, over)], [0, 0, 1, 0, 1, 1, 0, 1], P.TRON, [0, -1, 0]); }
}
/** Mái đầu hồi, nóc dọc x (doc = 'z': nóc dọc z). hoi: vẽ tường hồi tam giác bằng vách */
function maiHoi(k, w, d, y, rise, over, S, { doc = 'x', x = 0, z = 0, hoi = true, vien = null } = {}) {
  const dx = doc === 'x', W = (dx ? w : d) / 2 + over * 0.6, D = (dx ? d : w) / 2 + over, y0 = y - rise * over / (D - over), L = Math.hypot(D, y + rise - y0), f = (a, h, b) => dx ? [x + a, h, z + b] : [x + b, h, z + a];
  k.nen(S.r, S.t, S.f, (S.g || 0) / 8); for (const s of [1, -1]) k.m([f(-W, y0, s * D), f(W, y0, s * D), f(W, y + rise, 0), f(-W, y + rise, 0)], [-W, 0, W, 0, W, L, -W, L], P.MAI, dx ? [0, 1, s] : [s, 1, 0]);
  for (const s of [1, -1]) k.m([f(-W, y0 - 0.22, s * D), f(W, y0 - 0.22, s * D), f(W, y0, s * D), f(-W, y0, s * D)], [0, 0, 1, 0, 1, 1, 0, 1], P.TRON, dx ? [0, 0, s] : [s, 0, 0]);
  if (vien) { k.nen(vien, null, 0, 0.1); for (const s of [1, -1]) for (const t of [1, -1]) k.m([f(t * W, y0 - 0.1, s * D), f(t * W, y0 + 0.45, s * D), f(t * W, y + rise + 0.5, 0), f(t * W, y + rise - 0.1, 0)], [0, 0, 1, 0, 1, 1, 0, 1], P.VANG, dx ? [t, 0, 0] : [0, 0, t]); }
  if (hoi) { k.nen(S.w, S.t, S.f, 0); const e = (dx ? d : w) / 2, X = (dx ? w : d) / 2; for (const s of [1, -1]) k.m([f(s * X, y, -e), f(s * X, y, e), f(s * X, y + rise, 0)], [0, 0, e * 2, 0, e, rise], P.TRON, dx ? [s, 0, 0] : [0, 0, s]); }
}
/** Vòm củ hành + đầu nhọn; r bán kính chân */
function vom(k, r, y, S, { x = 0, z = 0, n = 12, col = S.r, cu = true, cao = 1.15 } = {}) {
  const pf = cu ? [[0.92, 0], [1.08, 0.24], [1.02, 0.52], [0.74, 0.80], [0.36, 0.97], [0.05, 1.10]] : [[1, 0], [0.94, 0.30], [0.74, 0.62], [0.42, 0.86], [0.05, 0.97]]; k.nen(col, null, 0, 0.3);
  for (let i = 0; i + 1 < pf.length; i++) k.lang(n, pf[i][0] * r, y + pf[i][1] * r * cao, pf[i + 1][0] * r, y + pf[i + 1][1] * r * cao, P.VOM, { x, z, v0: pf[i][1] * r, v1: pf[i + 1][1] * r });
  k.nen(VANG, null, 0).lang(4, r * 0.09, y + r * cao * (cu ? 1.08 : 0.95), 0, y + r * cao * (cu ? 1.5 : 1.35), P.VANG, { x, z });
}
/** chòi vòm nhỏ (chattri): 6 cột gộp thành thân thủng */
function choi(k, r, y, S, x, z, h = r * 1.5) { k.nen(S.w, S.t, 3).nhip(h, r).lang(6, r, y, r, y + h, P.CUA, { x, z, u: 1.001, v0: 0, v1: 1 }); k.nen(S.t, null, 0, 0.2).lang(6, r * 1.35, y + h, r * 1.05, y + h + 0.18, P.TRON, { x, z }); vom(k, r * 0.95, y + h + 0.1, S, { x, z, n: 8 }); }

// ------------------------------------------------------------------------------------------------ nhà
/** nền đá + bậc trước */
function nenNha(k, S, w, d, ph, bac = true) {
  if (ph < 0.12) return; k.nen(S.n || DA, null, 0, 0.2).hop(w, d, 0, ph, P.DA); if (!bac || ph < 0.4) return;
  const b = kep(w * 0.26, 2, 14), r = ph * 1.9, z = d / 2; k.m([[-b / 2, ph, z], [b / 2, ph, z], [b / 2, 0, z + r], [-b / 2, 0, z + r]], [0, 0, b, 0, b, r, 0, r], P.DA, [0, 1, 0.5]); for (const s of [1, -1]) k.m([[s * b / 2, 0, z], [s * b / 2, 0, z + r], [s * b / 2, ph, z]], [0, 0, r, 0, 0, ph], P.DA, [s, 0, 0]);
}
function nha(k, S, o) {
  // số đo: nhà phủ/biệt thự: h = thân; nhà của tiên phủ: foot cho nền, thân, diềm, nóc
  const F = o.foot, ph = F ? F.ph : o.plinth || 0.6, w0 = F ? F.body[0] : o.w, d0 = F ? F.body[1] : o.d, xoay = d0 > w0 * 1.15 && S.m !== 'hip' && S.m !== 'bac' && S.m !== 'tang', w = xoay ? d0 : w0, d = xoay ? w0 : d0, top = F ? F.top : 0, eave = F ? F.eave || ph + (top - ph) * (S.m === 'bac' || S.m === 'tang' ? 0.92 : 0.5) : ph + o.h, H = Math.max(2.6, eave - ph), fl = kep(F ? Math.round(H / 4.2) : o.floors || Math.round(H / 3.6), 1, 9), fh = H / fl, gon = !!o.gon, y = eave;
  const Sw = o.main || !S.phu ? S : { ...S, w: S.phu }, bay = S.f === 0 ? (gon ? 3.4 : 4.2) : S.f === 3 ? 5.2 : S.f === 2 ? 3.6 : gon ? 3.0 : 3.6, ex = fl / 16; k.dat(o.x, o.z, o.ry || 0); phuXaStats.nha++;
  const vach = (W, D, y0, y1, n, b = bay, kk = 0) => k.nen(Sw.w, S.vt || S.t, S.v ?? S.f, ex).than(W, D, y0, y1, (y1 - y0) / n, b, P.VACH, kk, n);
  nenNha(k, S, w0 + (gon ? 1.2 : 2.4), d0 + (gon ? 1.2 : 2.4), ph); if (xoay) k.dat(o.x, o.z, (o.ry || 0) + Math.PI / 2);
  switch (S.m) {
    case 'xie': case 'chong': {
      const du = F ? top - eave : 0, over = kep(d * 0.13, 1.1, 2.6), lift = (S.lift ?? 1) * kep(d * 0.055, 0.3, 1.1);
      if (F && du > (d + over * 2) * 0.40) { // nóc cao hơn hẳn → mái chồng (trùng thiềm)
        vach(w, d, ph, y, fl); const w2 = w - 3.2, d2 = d - 3.2, dr = du * 0.17, co = du * 0.20; maiHien(k, w2, d2, y + dr, dr, over + 1.6, S, lift); vach(w2, d2, y + dr, y + dr + co, 1); maiCong(k, w2, d2, y + dr + co, du - dr - co - 0.4, over, S, { lift });
      } else if (S.m === 'chong' && !gon) { // Huế: trùng thiềm điệp ốc — mái dưới rộng thấp, cổ diêm, mái trên
        const y1 = ph + H * 0.62, w2 = w * 0.80, d2 = d * 0.58, dr = H * 0.20; vach(w, d, ph, y1, Math.max(1, fl - 1)); maiHien(k, w2, d2, y1 + dr, dr + 0.35, (d - d2) / 2 + 1.5, S, 0.2); k.nen(S.t, S.t, 0, 0.2).hop(w2, d2, y1 + dr - 0.4, ph + H + 0.2, P.TRON, 0, 0, false); maiCong(k, w2, d2, ph + H + 0.2, F ? Math.max(2, du) : d * 0.27, 1.2, S, { lift: 0.25 });
      } else {
        if (S.h && fl > 1) { const y1 = ph + fh; vach(w + 0.4, d + 0.4, ph, y1, 1); maiHien(k, w - 0.1, d - 0.1, y1 + 0.75, 0.95, gon ? 1.3 : 1.9, S, lift * 0.5); vach(w, d, y1, y, fl - 1); } else vach(w, d, ph, y, fl);
        maiCong(k, w, d, y, F ? du - 0.5 : kep((d / 2 + over) * (S.g === 2 ? 0.95 : 0.62), 2, 8), over, S, { lift, gon });
      } break;
    }
    case 'vuon': { // nhà vườn Huế: thân thấp một tầng, mái bốn dốc cao rộng trùm gần hết nhà
      const y1 = ph + kep(H * 0.55, 2.8, 4.2), ov = 1.9; vach(w, d, ph, y1, 1, 2.6); maiCong(k, w, d, y1, (d / 2 + ov) * 0.86, ov, S, { hip: true, lift: 0.22, gon }); break;
    }
    case 'thai': { // ba lớp mái đầu hồi lồng nhau, viền vàng
      vach(w, d, ph, y, fl, 3.4); const r = F ? (top - eave) * 0.78 : d * 0.52, L = [[w, 0, r * 0.80], [w * 0.76, 0.9, r * 0.92], [w * 0.5, 1.8, r]]; L.forEach(([W, up, R], i) => maiHoi(k, W, d, y + up * 0.55, R, 1.1 - i * 0.12, S, { vien: S.t, hoi: true })); k.nen(S.t, null, 0).lang(4, 0.5, y + r, 0.05, y + r * 1.5, P.VANG); break;
    }
    case 'hip': {
      vach(w, d, ph, y, fl); const ov = gon ? 0.55 : 0.9; maiDoc(k, w, d, y, F ? kep(top - eave, 2, 9) * 0.8 : (Math.min(w, d) / 2 + ov) * 0.42, ov, S);
      if (S.pedi && o.main) { // tiền sảnh cột + trán tường tam giác
        const pw = w * 0.32, pd = 3.2, z = d / 2; k.nen(S.t, null, 0, 0.3); for (let i = 0; i < 6; i++) k.hop(1.0, 1.0, ph, y - 1.4, P.TRON, -pw / 2 + 0.6 + i * (pw - 1.2) / 5, z + pd - 0.7, false); k.hop(pw + 0.8, pd + 0.3, y - 1.4, y, P.TRON, 0, z + pd / 2); k.nen(S.n, null, 0, 0.2).hop(pw + 1.4, pd + 1, 0, ph, P.DA, 0, z + pd / 2); maiHoi(k, pw, pd + d * 0.4, y, pw * 0.20, 0.5, S, { doc: 'z', z: z + pd / 2 - d * 0.2 });
      }
      if (S.loggia && o.main) { k.nen(S.w, S.t, S.f, 1 / 16).than(w * 0.36, d * 0.42, y, y + 4.6, 4.6, 3.2); maiDoc(k, w * 0.36, d * 0.42, y + 4.6, 1.8, 0.8, S); }
      if (F && o.main) { k.nen(S.w, S.t, S.f, 0.1).than(12, 12, y, y + 6, 6, 4); vom(k, 6.2, y + 6, S, { cu: false, n: 14, col: '#59615f' }); }
      break;
    }
    case 'mansard': {
      vach(w, d, ph, y, fl); const mh = gon ? 3.4 : 5.0, inn = mh * 0.30; k.nen(S.t, null, 0, 0.2).hop(w + 0.9, d + 0.9, y - 0.5, y + 0.12, P.TRON);
      k.nen(S.r, S.t, S.f, 1 / 8).nhip(mh, 3); const e = w / 2 + 0.15, g = d / 2 + 0.15; for (const [nx, nz] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) { const W = nz ? e : g, D = nz ? g : e, p = (s, h, t) => nz ? [s * (W - t), y + h, nz * (D - t)] : [nx * (D - t), y + h, s * (W - t)]; k.m([p(-1, 0.1, 0), p(1, 0.1, 0), p(1, mh, inn), p(-1, mh, inn)], [0, 0, W * 2, 0, W * 2, mh, 0, mh], P.MAI, [nx, 0.2, nz]); }
      maiDoc(k, w - inn * 2, d - inn * 2, y + mh, gon ? 0.9 : 2.0, 0.15, S);
      const nd = Math.max(2, Math.round(w / (gon ? 3.4 : 4.6))); for (const s of [1, -1]) for (let i = 0; i < nd; i++) { const x = (i + 0.5) / nd * w * 0.92 - w * 0.46, z = s * (d / 2 - 0.35), W = gon ? 1.0 : 1.3; k.nen(S.t, S.t, 1).nhip(mh * 0.5, W); k.m([[x - W / 2, y + 0.5, z + s * 0.35], [x + W / 2, y + 0.5, z + s * 0.35], [x + W / 2, y + mh * 0.62, z + s * 0.35], [x - W / 2, y + mh * 0.62, z + s * 0.35]], [0, 0, 1, 0, 1, 1, 0, 1], P.CUA, [0, 0, s]); k.nen(S.r, null, 0, 1 / 8); k.m([[x - W / 2 - 0.15, y + mh * 0.60, z + s * 0.5], [x, y + mh * 0.82, z + s * 0.5], [x, y + mh * 0.82, z - s * 1.2], [x - W / 2 - 0.15, y + mh * 0.60, z - s * 1.2]], [0, 0, 1, 0, 1, 1, 0, 1], P.MAI, [-1, 1, 0]).m([[x + W / 2 + 0.15, y + mh * 0.60, z + s * 0.5], [x, y + mh * 0.82, z + s * 0.5], [x, y + mh * 0.82, z - s * 1.2], [x + W / 2 + 0.15, y + mh * 0.60, z - s * 1.2]], [0, 0, 1, 0, 1, 1, 0, 1], P.MAI, [1, 1, 0]); }
      k.nen(S.chim || S.w, null, 0, 0.1); for (const s of [1, -1]) k.hop(gon ? 0.9 : 1.6, gon ? 1.4 : 2.2, y + mh * 0.5, y + mh + (gon ? 2.6 : 4.4), P.DA, s * w * 0.36, -d * 0.12);
      if (S.turret && o.main) for (const sx of [1, -1]) for (const sz of [1, -1]) { const x = sx * w / 2, z = sz * d / 2; k.nen(S.w, S.t, 1, ex).nhip(fh, 2.6).lang(8, 2.5, ph, 2.5, y + 1.6, P.VACH, { x, z, u: 1.001, v0: 0, v1: fl + 0.4 }); k.nen(S.t, null, 0, 0.2).lang(8, 2.9, y + 1.4, 2.9, y + 2.0, P.TRON, { x, z }); k.nen(S.r, null, 0, 1 / 8).lang(8, 3.0, y + 2.0, 0, y + 9.5, P.MAI, { x, z }); }
      break;
    }
    case 'gable': {
      vach(w, d, ph, y, fl, gon ? 3 : 3.6); const r = F ? kep(top - eave, 3, 14) : d * 0.52; maiHoi(k, w, d, y, r, 0.6, S); const n = Math.max(1, Math.round(w / 13)), gw = kep(w / n * 0.42, 3.4, 7);
      if (d < w * 1.1) for (let i = 0; i < n; i++) { const x = ((i + 0.5) / n - 0.5) * w * 0.94; for (const s of [1, -1]) { maiHoi(k, gw, d * 0.5, y, gw * 0.62, 0.4, S, { doc: 'z', x, z: s * (d * 0.25 + 0.25) }); } }
      k.nen(S.f === 5 ? S.w : '#7e4030', null, 0, 0.1); for (const s of [1, -1]) k.hop(1.8, 1.2, y, y + r + 2.2, P.DA, s * w * 0.31, 0);
      if (S.f === 5) for (const sx of [1, -1]) for (const sz of [1, -1]) k.nen(S.r, null, 0, 1 / 8).lang(4, 1.3, y + 1.2, 0, y + 6.4, P.MAI, { x: sx * w / 2, z: sz * d / 2 }).nen(S.w, null, 0, 0.1).lang(4, 1.1, ph, 1.1, y + 1.2, P.DA, { x: sx * w / 2, z: sz * d / 2 });
      break;
    }
    case 'rang': { // mái bằng, lỗ châu mai, tháp góc
      vach(w, d, ph, y, fl); k.nen(S.r, null, 0, 0.3).san(w, d, y - 0.05, P.TRON); k.nen(S.w, S.t, 1, 0.1).than(w + 0.7, d + 0.7, y - 0.3, y + 1.5, 1.8, 1.8, P.RANG, 0, 1);
      if (o.main) for (const sx of [1, -1]) for (const sz of [1, -1]) k.nen(S.w, S.t, 1, 1 / 16).dat(o.x, o.z, o.ry || 0).hop(5, 5, y - 0.5, y + 3.2, P.DA, sx * (w / 2 - 2), sz * (d / 2 - 2)); break;
    }
    case 'slab': { // sàn nổi, mái vươn
      const c = gon ? 1.0 : 1.6; vach(w, d, ph, y, fl, S.lam ? 3.0 : 4.0); k.nen(S.lam ? S.r : S.w, null, 0, 0.4); k.hop(w + c * 2, d + c * 2, y, y + 0.55, P.TRON); k.m([[-w / 2 - c, y, -d / 2 - c], [w / 2 + c, y, -d / 2 - c], [w / 2 + c, y, d / 2 + c], [-w / 2 - c, y, d / 2 + c]], [0, 0, 1, 0, 1, 1, 0, 1], P.TRON, [0, -1, 0]);
      for (let i = 1; i < fl; i++) k.nen(S.w, null, 0, 0.5).hop(w + 0.9, d + 0.9, ph + i * fh - 0.18, ph + i * fh + 0.18, P.TRON); if (S.lam) k.nen(S.r, null, 0, 0.05).san(w + c * 2 - 0.4, d + c * 2 - 0.4, y + 0.6, P.MAI); if (o.main && !gon) k.nen(S.w, S.t, 2, 1 / 16).dat(o.x, o.z, o.ry || 0).hop(w * 0.3, d * 0.4, y + 0.55, y + 3.2, P.TRON, -w * 0.2, 0); break;
    }
    case 'khoi': { // các khối trắng xếp lệch
      const a = w * 0.62, b = d * 0.86, y1 = ph + H * 0.55; k.nen(S.w, S.t, 2, S.dac).than(w, d, ph, y1, H * 0.55 / Math.max(1, fl - 1), 4.4); k.nen(S.w, null, 0, 0.5).hop(w + 0.5, d + 0.5, y1, y1 + 0.5, P.TRON); k.dat(o.x, o.z, o.ry || 0, 0); const s = k.sd > 0.5 ? 1 : -1, B = { ...k.B }; k.B = { ...B, x: B.x + B.c * s * w * 0.17, z: B.z - B.s * s * w * 0.17 }; k.nen(S.w, S.t, 2, S.dac).than(a, b, y1 + 0.5, y, y - y1 - 0.5, 4.4, P.VACH, 0, 1); k.nen(S.w, null, 0, 0.5).hop(a + 0.4, b + 0.4, y, y + 0.45, P.TRON); k.B = B; break;
    }
    case 'bac': { // Art Deco: ba bậc lùi, gờ đứng
      let W = w, D = d, y0 = ph; const HH = F ? top - ph : H; for (const [f, s] of [[0.5, 1], [0.8, 0.78], [1, 0.54]]) { W = w * s; D = d * (0.4 + 0.6 * s); const y1 = ph + HH * f; k.nen(S.w, S.t, 2, S.dac).than(W, D, y0, y1, Math.max(3, (y1 - y0) / Math.max(1, Math.round((y1 - y0) / 4.6))), 3.2); k.nen(S.t, null, 0, 0.2).hop(W + 0.4, D + 0.4, y1 - 0.35, y1 + 0.2, P.TRON); y0 = y1; } break;
    }
    case 'tang': { // Tây Tạng: vách dốc, dải cỏ đỏ, mái vàng
      const HH = F ? Math.min(H, top - ph) : H, y1 = ph + HH; k.nen(S.w, S.t, 6, ex).than(w, d, 0, y1, HH / fl, 3.6, P.VACH, HH * 0.075); const w2 = w - HH * 0.15, d2 = d - HH * 0.15; k.nen(S.cot, null, 0, 0.2).hop(w2 + 0.3, d2 + 0.3, y1 - 0.4, y1 + 1.3, P.TRON); k.nen('#8d8577', null, 0, 0.3).san(w2, d2, y1 + 1.32, P.TRON); if (o.main || k.sd > 0.6) { k.nen(S.cot, S.t, 0, 1 / 16).than(w2 * 0.34, d2 * 0.34, y1 + 1.3, y1 + 4.6, 3.3, 3.2); maiCong(k, w2 * 0.34, d2 * 0.34, y1 + 4.6, Math.max(2, d2 * 0.09), 1.2, { ...S, g: 3 }, { lift: 0.5, gon: true }); } break;
    }
    case 'vom': { // cung đá: cổng vòm giữa, chòi bốn góc, vòm giữa
      vach(w, d, ph, y, fl, 5.2); k.nen(S.t, null, 0, 0.3).hop(w + 0.8, d + 0.8, y - 0.1, y + 0.55, P.TRON, 0, 0, false); k.nen(Sw.w, null, 0, 0.3).san(w + 0.8, d + 0.8, y + 0.55, P.DA).than(w + 0.3, d + 0.3, y + 0.5, y + 1.5, 1, 1.4, P.RANG, 0, 1);
      const r = kep(Math.min(w, d) * 0.20, 1.6, 9.5), Sv = { ...S, w: Sw.w }; if (o.main || F) { k.nen(Sw.w, S.t, 3, 1 / 16).hop(w * 0.24, 1.8, ph, y + 2.4, P.DA, 0, d / 2 + 0.7); k.nen(TOI, null, 0).nhip(H, 1).m([[-w * 0.075, ph, d / 2 + 1.64], [w * 0.075, ph, d / 2 + 1.64], [w * 0.075, ph + H * 0.6, d / 2 + 1.64], [0, ph + H * 0.82, d / 2 + 1.64], [-w * 0.075, ph + H * 0.6, d / 2 + 1.64]], [0, 0, 0, 0, 0, 0, 0, 0, 0, 0], P.TRON, [0, 0, 1]); k.nen(Sw.w, S.t, 3, 0.05).lang(12, r * 0.98, y + 0.5, r * 0.98, y + 2.4 + r * 0.25, P.VACH, { u: 1.001, v0: 0, v1: 1 }); vom(k, r, y + 2.4 + r * 0.25, S); }
      const cr = kep(r * 0.36, 0.9, 2.6); for (const sx of [1, -1]) for (const sz of [1, -1]) choi(k, cr, y + 0.5, Sv, sx * (w / 2 - cr), sz * (d / 2 - cr)); break;
    }
  }
}

// ------------------------------------------------------------------------------------------------ tháp, đình, cổng, rào
function thap(k, S, t) {
  const H = t.h, a = t.w / 2; k.dat(t.x, t.z, t.ry || 0); phuXaStats.nha++; k.nen(S.n, null, 0, 0.2).hop(t.w + 2.4, t.d + 2.4, 0, 0.9, P.DA);
  switch (S.thap) {
    case 'lau': case 'meru': { // bảo tháp nhiều tầng thu dần
      const rom = S.thap === 'meru', nt = rom ? 7 : S === KIEU.hue || S === KIEU.nhatban || S === KIEU.hanok ? 5 : 7, n = S === KIEU.cungdinh || S === KIEU.giangnam || S === KIEU.hue ? 8 : 4, HB = H * 0.80, k0 = n === 4 ? a * 1.18 : a * 0.92; let y = 0.9;
      for (let i = 0; i < nt; i++) { const f = 1 - i / nt * 0.52, r = k0 * f, h = HB / nt * (rom ? (i ? 0.62 : 1.5) : 1), hw = h * 0.72; k.nen(S.w, S.t, 0, 1 / 16).nhip(hw, r).lang(n, r, y, r, y + hw, P.VACH, { u: 1.001, v0: 0, v1: 1 }); k.nen(S.r, S.t, 0, (S.g || 0) / 8).lang(n, r * 1.30 + 0.5, y + hw - 0.15, r * 0.90, y + h, P.MAI, { cong: rom ? 0 : 0.35 }); y += h; }
      k.nen(S.r, S.t, 0, (S.g || 0) / 8).lang(n, k0 * 0.62, y - 0.1, 0.15, y + H * 0.08, P.MAI).nen(VANG, null, 0).lang(6, 0.32, y + H * 0.07, 0.03, y + H * 0.17, P.VANG); break;
    }
    case 'chedi': { k.nen(VANG, null, 0); let y = 0.9, r = a * 0.95; for (const [f, h] of [[1, 2], [0.84, 2], [0.70, 2.2]]) { k.lang(8, r * f, y, r * f * 0.95, y + h, P.VANG, { nap: true }); y += h; } for (const [r0, r1, h] of [[0.60, 0.62, 2.5], [0.62, 0.40, 3.4], [0.40, 0.22, 2.2], [0.22, 0.16, 4], [0.16, 0.02, 11]]) { k.lang(10, a * r0, y, a * r1, y + h, P.VANG); y += h; } break; }
    case 'gach': { // tháp gạch vuông
      const B = S === KIEU.tudor ? '#8a4a36' : '#8b5b41', D = { ...S, w: B }; k.nen(B, S.w, 1, 0.5).than(t.w * 0.86, t.d * 0.86, 0.9, H * 0.86, 5.2, t.w * 0.43); k.nen(S.w, null, 0, 0.2); for (const f of [0.3, 0.58, 0.85]) k.hop(t.w * 0.92, t.d * 0.92, H * f, H * f + 0.5, P.TRON); k.nen(B, null, 0, 0.1).than(t.w * 0.94, t.d * 0.94, H * 0.86, H * 0.90, 1.5, 1.6, P.RANG, 0, 1); k.nen(D.w, S.t, 1, 1 / 16).lang(8, t.w * 0.26, H * 0.86, t.w * 0.26, H * 0.95, P.CUA, { u: 1.001, v0: 0, v1: 1 }); k.nen(S.r === '#b9b3a3' ? '#6e6558' : '#4a5a5c', null, 0, 1 / 8).lang(8, t.w * 0.30, H * 0.95, 0, H * 1.05, P.VOM); break;
    }
    case 'chuong': { k.nen(S.w, S.t, 1, 0.5).than(t.w * 0.72, t.d * 0.72, 0.9, H * 0.72, 5.4, t.w * 0.72); k.nen(S.t, null, 0, 0.2).hop(t.w * 0.80, t.d * 0.80, H * 0.72, H * 0.72 + 0.7, P.TRON); k.nen(S.w, S.t, 1, 1 / 16).nhip(6, t.w * 0.33).than(t.w * 0.66, t.d * 0.66, H * 0.74, H * 0.90, H * 0.16, t.w * 0.33, P.CUA, 0, 1); maiDoc(k, t.w * 0.68, t.d * 0.68, H * 0.90, H * 0.07, 0.7, S); break; }
    case 'tron': { let y = 0.9; for (const [f, h] of [[1, 0.44], [0.86, 0.30], [0.66, 0.12]]) { const r = a * f * 0.92, y1 = y + H * h, n = Math.max(1, Math.round(H * h / 5)); k.nen(S.w, S.t, 1, 0.3).nhip(H * h / n, 2.8).lang(12, r, y, r, y1, P.VACH, { u: 1.001, v0: 0, v1: n }); k.nen(S.t, null, 0, 0.2).lang(12, r * 1.10, y1 - 0.3, r * 1.10, y1 + 0.3, P.TRON, { nap: true }); y = y1 + 0.3; } if (S.g === 1) k.nen(S.r, null, 0, 1 / 8).lang(12, a * 0.66, y, 0, y + H * 0.22, P.MAI); else vom(k, a * 0.60, y, S, { cu: false, col: '#6d7a78' }); break; }
    case 'kinh': { const n = Math.round(H / 4); k.nen(S.w, S.t, 2, 0.12).than(t.w * 0.92, t.d * 0.92, 0.9, H, (H - 0.9) / n, 2.4); k.nen(S.lam ? S.r : S.w, null, 0, 0.5); for (let i = 2; i <= n; i += 2) k.hop(t.w * 1.02, t.d * 1.02, 0.9 + i * (H - 0.9) / n - 0.16, 0.9 + i * (H - 0.9) / n + 0.16, P.TRON); k.hop(t.w * (S.lam ? 1.4 : 1.1), t.d * (S.lam ? 1.4 : 1.1), H, H + 0.6, P.TRON); break; }
    case 'xep': { let y = 0.5; for (let i = 0; i < 5; i++) { const h = H / 5 - 0.5, s = 0.86, dx = (i % 2 ? 1 : -1) * t.w * 0.05, B = { ...k.B }; k.B = { ...B, x: B.x + B.c * dx, z: B.z - B.s * dx }; k.nen(S.w, S.t, 2, 0.55).than(t.w * s, t.d * s, y, y + h, h, t.w * s / 3, P.VACH, 0, 1); k.nen(S.w, null, 0, 0.5).hop(t.w * s, t.d * s, y + h, y + h + 0.02, P.TRON); k.B = B; k.nen(S.t, null, 0, 0.1).hop(t.w * 0.7, t.d * 0.7, y + h, y + h + 0.5, P.TRON); y += h + 0.5; } break; }
    case 'minaret': { let y = 0.9; for (const f of [1, 0.86, 0.74]) { const r = a * 0.46 * f, h = H * 0.27; k.nen(S.phu, S.w, 3, 0.4).nhip(h / 3, 1.6).lang(8, r, y, r * 0.94, y + h, P.VACH, { u: 1.001, v0: 0, v1: 3 }); k.nen(S.w, null, 0, 0.2).lang(8, r * 1.45, y + h, r * 1.45, y + h + 0.6, P.TRON, { nap: true }); y += h + 0.6; } choi(k, a * 0.36, y, S, 0, 0); break; }
  }
}
function dinh(k, S, p) {
  const F = p.foot, y0 = p.y || 0, w = F ? F.body[0] : p.w, d = F ? F.body[1] : p.d, ph = F ? F.ph || 0.5 : p.plinth ?? 0.5, top = F ? F.top : 0, h = F ? Math.max(2.6, (F.eave || ph + (top - ph) * 0.55) - ph) : p.h; k.dat(p.x, p.z, p.ry || 0, y0); phuXaStats.nha++; nenNha(k, S, w + 0.8, d + 0.8, ph, false);
  if (F && !p.octa && w > 9 && S.f !== 2) { nha(k, S, { ...p, x: p.x, z: p.z, main: false, gon: true }); return; }
  const n = p.octa ? 8 : 4, a = Math.min(w, d) / 2 - 0.3, y = ph + h; k.nen(S.t, null, 0, 0.2); for (let i = 0; i < n; i++) { const t = (i + 0.5) / n * 6.2832, r = n === 4 ? a * 1.32 : a; k.hop(0.36, 0.36, ph, y, P.TRON, Math.sin(t) * r, Math.cos(t) * r, false); }
  k.hop(a * 1.9, a * 1.9, y - 0.4, y, P.TRON, 0, 0, false); const rise = F ? Math.max(1.4, top - y) : a * 0.72;
  if (S.f === 2) k.nen(S.lam ? S.r : S.w, null, 0, 0.5).hop(w + 1.2, d + 1.2, y, y + 0.45, P.TRON); else if (S.f === 3 || (S === KIEU.palladian) || (S.f === 1 && p.octa)) { k.nen(S.t, null, 0, 0.2).lang(8, a * 1.35, y, a * 1.15, y + 0.4, P.TRON, { nap: true }); vom(k, a * 0.98, y + 0.4, S, { cu: S.f === 3, col: S.f === 3 ? S.r : '#cfcabe' }); } else { k.nen(S.r, S.t, S.f, (S.g || 0) / 8); k.lang(n, (n === 4 ? 1.72 : 1.42) * a, y - 0.1, a * 0.42, y + rise * 0.52, P.MAI, { cong: S.f ? 0 : 0.4 }).lang(n, a * 0.42, y + rise * 0.52, 0.06, y + rise * 1.12, P.MAI); k.nen(S.f ? S.t : VANG, null, 0).lang(4, 0.2, y + rise * 1.05, 0.02, y + rise * 1.35, P.VANG); }
}
function cong(k, S, x, z, ry, w, villa, R) {
  k.dat(x, z, ry); const [, cr, cn] = S.rao;
  if (villa) { k.nen(cr, null, 0, 0.1); for (const s of [1, -1]) k.hop(0.55, 0.55, 0, 2.5, P.DA, s * (w / 2 + 0.2), 0); if (S.f === 0) maiCong(k, w + 0.6, 0.6, 2.6, 0.75, 0.6, S, { hip: false, lift: 0.18, gon: true }); else if (S.f === 1 && S.g !== 1) { k.hop(w + 1, 0.5, 2.3, 2.9, P.DA); } else if (S.f === 2) k.nen(S.lam ? S.r : S.w, null, 0, 0.5).hop(w + 1.6, 1.8, 2.5, 2.7, P.TRON); return; }
  const big = R > 300, W = big ? w * 2.1 : 13, D = big ? 9 : 5, H = big ? 9 : 5.2; k.nen(S.phu || (S.f === 0 && !big ? cr : S.w), S.t, S.f === 0 ? 0 : 1, 0.05); const a = (W - w * 0.62) / 2; for (const s of [1, -1]) k.hop(a, D, 0, H, P.DA, s * (w * 0.31 + a / 2), 0, false); k.nen(S.t, null, 0, 0.15).hop(w * 0.64, D * 0.9, H * 0.70, H, P.TRON); k.nen(TOI, null, 0).hop(w * 0.62, 0.3, 0, H * 0.7, P.TRON, 0, -D * 0.1, false);
  if (S.f === 0 && S.m !== 'thai') maiCong(k, W, D, H, big ? 5 : 2.7, big ? 2.4 : 1.4, S, { lift: big ? 0.9 : 0.5 }); else if (S.m === 'thai') maiHoi(k, W, D, H, D * 0.62, 0.9, S, { vien: S.t }); else if (S.f === 2) k.nen(S.lam ? S.r : S.w, null, 0, 0.5).hop(W + 2, D + 2, H, H + 0.5, P.TRON); else if (S.m === 'hip') maiDoc(k, W, D, H, 1.7, 0.7, S); else { k.nen(S.phu || S.w, null, 0, 0.1).than(W + 0.4, D + 0.4, H, H + 1.3, 1.3, 1.7, P.RANG, 0, 1).san(W, D, H, P.TRON); if (S.f === 3) for (const s of [1, -1]) choi(k, 1.2, H + 0.3, S, s * (W / 2 - 1.2), 0); }
}
function rao(k, S, L, big) {
  const [kd, c, cn] = S.rao; k.sd = 0.5;
  for (const o of L) {
    k.dat(o.x, o.z, o.ry); const l = o.len / 2, h = kd === 'sat' ? o.h : o.h, t = (kd === 'giau' ? 1.3 : o.t) / 2, part = kd === 'giau' ? P.LA : kd === 'sat' ? P.RAO : kd === 'rang' ? P.RAO : P.RAO, kx = kd === 'sat' ? 0.9 : kd === 'rang' ? 0.6 : kd === 'giau' ? 0 : 0.2; k.nen(c, cn, 0, kx).nhip(h, big ? 6 : 4);
    for (const s of [1, -1]) k.m([[-l, 0, s * t], [l, 0, s * t], [l, h, s * t], [-l, h, s * t]], [0, 0, l * 2, 0, l * 2, h, 0, h], part, [0, 0, s]);
    if (kd === 'ngoi') { const e = t + 0.28 + (big ? 0.35 : 0), r = big ? 0.9 : 0.42; k.nen(cn, null, 0, 0); for (const s of [1, -1]) k.m([[-l, h - 0.06, s * e], [l, h - 0.06, s * e], [l, h + r, 0], [-l, h + r, 0]], [0, 0, l * 2, 0, l * 2, e * 1.3, 0, e * 1.3], P.MAI, [0, 1, s]); } else if (kd !== 'sat') k.nen(cn, null, 0, 0.2).m([[-l, h, -t], [l, h, -t], [l, h, t], [-l, h, t]], [0, 0, l * 2, 0, l * 2, t * 2, 0, t * 2], kd === 'giau' ? P.LA : P.TRON, [0, 1, 0]);
  }
}
/** Lầu mười tầng của tiên phủ: thân n cạnh, mỗi tầng một mái / gờ, đỉnh theo phong cách */
function lau(k, S, T) {
  const s = T.spec, n = s.n === 4 ? 4 : s.n, q = n === 4 ? Math.SQRT2 : 1 / Math.cos(Math.PI / n), pd = s.podium, FH = s.FH || 5, top = s.deck.y; k.dat(T.x, T.z, 0); phuXaStats.nha++;
  if (S.lau === 'taj') return taj(k, S, s); const W = S.wl || S.w, po = S.f === 3 ? S.phu : S.n; k.nen(po, null, 0, 0.2); if (pd.kind === 'battered' || pd.kind === 'ishigaki') k.than(pd.a * 2 + pd.y * 0.5, pd.a * 2 + pd.y * 0.5, 0, pd.y, pd.y, 4, P.DA, pd.y * 0.25).san(pd.a * 2, pd.a * 2, pd.y, P.DA); else { const st = pd.kind.startsWith('terrace') ? 3 : 1; for (let i = 0; i < st; i++) k.hop((pd.a + (st - 1 - i) * 1.6) * 2, (pd.a + (st - 1 - i) * 1.6) * 2, pd.y * i / st, pd.y * (i + 1) / st, P.DA); }
  s.floors.forEach((f, i) => {
    const r = f.a * q, y1 = f.y + FH, nx = i + 1 < s.floors.length ? s.floors[i + 1].a : f.a * 0.92, L = S.lau; k.nen(W, S.t, S.v ?? S.f, L === 'xie' || L === 'prang' ? 1 / 16 : L === 'thanh' ? 0.9 : 0.5); const bay = Math.max(1, Math.round(2 * f.a / (S.f === 0 ? 4.4 : 3.8)));
    if (n === 4) k.than(f.a * 2, f.a * 2, f.y, y1, FH, 2 * f.a / bay, P.VACH, 0, 1); else k.nhip(FH, 2 * f.a * Math.tan(Math.PI / n) / Math.max(1, Math.round(bay * 0.5))).lang(n, r, f.y, r, y1, P.VACH, { u: Math.max(1, Math.round(bay * 0.5)) + 0.001, v0: 0, v1: 1 });
    if (L === 'xie') k.nen(S.r, S.t, 0, 0).lang(n, r * 1.05 + 2.6 * q, y1 - 0.9, nx * q * 0.98, y1 + 0.7, P.MAI, { cong: 0.7 }).nen(S.t, null, 0, 0.1).lang(n, r * 1.0, y1 - 1.5, r * 1.05 + 2.3 * q, y1 - 0.95, P.TRON);
    else if (L === 'thanh') { // thiên thủ Nhật: vữa trắng, mái xám mỏng từng tầng, hồi tam giác xen kẽ
      k.nen(S.r, S.t, 0, 0).lang(n, r + 1.15 * q, y1 - 0.42, Math.min(r, nx * q) * 0.99, y1 + 0.40, P.MAI, { cong: 0.3 }).nen(W, null, 0, 0.1).lang(n, r * 1.0, y1 - 0.7, r + 1.0 * q, y1 - 0.46, P.TRON);
      if (i % 3 === 1 && i < 8) { const gw = f.a * (i % 2 ? 0.95 : 0.7), o = { hoi: true }; for (const t of [1, -1]) { maiHoi(k, gw, 5, y1 - 0.4, gw * 0.46, 0.7, S, { ...o, doc: 'z', z: t * (f.a - 1.2) }); maiHoi(k, 5, gw, y1 - 0.4, gw * 0.46, 0.7, S, { ...o, doc: 'x', x: t * (f.a - 1.2) }); } }
    } else if (L === 'prang') k.nen(S.t, null, 0).lang(n, r * 1.08, y1 - 0.9, r * 1.02, y1 + 0.1, P.VANG); else k.nen(L === 'tang' ? S.cot : S.t, null, 0, 0.2).lang(n, r + 0.5, y1 - (L === 'tang' ? 1.0 : 0.45), r + 0.5, y1 + 0.1, P.TRON, { nap: f.a - nx > 0.3 });
  });
  const a = s.deck.a; switch (S.lau) {
    case 'xie': if (n === 4) maiCong(k, a * 2, a * 2 * 0.86, top + 3.6, a * 0.62, 2.4, S, { lift: 0.9 }); else k.nen(S.r, S.t, 0, 0).lang(n, a * q + 2.4, top + 3.2, a * 0.42, top + 3.2 + a * 0.52, P.MAI, { cong: 0.7 }).lang(n, a * 0.42, top + 3.2 + a * 0.52, 0.1, top + 3.6 + a * 1.05, P.MAI).nen(VANG, null, 0).lang(6, 0.7, top + 3.4 + a, 0.05, top + 7 + a, P.VANG); k.nen(S.t, null, 0, 0.1); for (let i = 0; i < n * 2; i++) { const t = i / (n * 2) * 6.2832 + Math.PI / n; k.hop(0.6, 0.6, top, top + 3.6, P.TRON, Math.sin(t) * a * 0.98, Math.cos(t) * a * 0.98, false); } break;
    case 'tang': k.nen(S.cot, S.t, 0, 1 / 16).than(a * 1.2, a * 1.2, top, top + 3.6, 3.6, 3.2); maiCong(k, a * 1.2, a * 1.2, top + 3.6, a * 0.34, 1.8, S, { lift: 0.6 }); break;
    case 'thanh': k.nen(W, S.t, S.v, 1 / 16).than(a * 1.7, a * 1.7, top, top + 4.4, 4.4, 3.4); maiCong(k, a * 1.7, a * 1.7, top + 4.4, a * 0.62, 2.2, S, { lift: 0.7 }); break;
    case 'chop': { // vọng lâu Gothic: đỉnh bằng có răng lược, bốn tháp góc vượt lên
      const rr = a * q * 1.05; k.nen(S.n, null, 0, 0.3).lang(n, rr, top - 0.6, rr, top, P.TRON, { nap: true }).nen(W, null, 0, 0.1).lang(n, rr, top, rr, top + 1.9, P.RANG, { u: 7, v0: 0, v1: 1 });
      if (s.turrets) for (let i = 0; i < 4; i++) { const t = Math.PI / 4 + i * Math.PI / 2, tr = s.turrets * 0.72, x = Math.sin(t) * a * 1.16, z = Math.cos(t) * a * 1.16; k.nen(W, S.t, 5, 0.6).nhip(6.4, 2.6).lang(8, tr, pd.y, tr, top + 6, P.VACH, { x, z, u: 1.001, v0: 0, v1: 9 }).nen(S.t, null, 0, 0.2).lang(8, tr * 1.14, top + 5.6, tr * 1.14, top + 6.3, P.TRON, { x, z, nap: true }).nen(W, null, 0, 0.1).lang(8, tr * 1.14, top + 6.3, tr * 1.14, top + 7.9, P.RANG, { x, z, u: 2, v0: 0, v1: 1 }); } break;
    }
    case 'bac': { let y = top; for (const [f, h] of [[0.8, 3], [0.56, 3.4], [0.34, 4]]) { k.nen(W, S.t, 2, 0.4).than(a * 2 * f, a * 2 * f, y, y + h, h, 2.6); k.nen('#b9bcc0', null, 0, 0.2).hop(a * 2 * f + 0.4, a * 2 * f + 0.4, y + h - 0.3, y + h + 0.1, P.TRON); y += h; } k.nen('#c6c9cd', null, 0).lang(8, a * 0.16, y, 0, y + 15, P.VANG); break; }
    case 'vom': if (S.f === 3) { vom(k, a * 0.78, top + 1.2, S, { n: 16 }); for (let i = 0; i < 4; i++) { const t = Math.PI / 4 + i * Math.PI / 2; choi(k, a * 0.17, top, S, Math.sin(t) * a * 1.25, Math.cos(t) * a * 1.25); } } else { k.nen(W, S.t, 1, 1 / 16).nhip(4, 2).lang(16, a * 0.80, top, a * 0.80, top + 4, P.VACH, { u: 1.001, v0: 0, v1: 1 }); vom(k, a * 0.84, top + 4, S, { cu: false, n: 16, col: '#59615f' }); } break;
    case 'prang': { let y = top; k.nen(VANG, null, 0); for (const [r0, r1, h] of [[0.98, 0.90, 4], [0.84, 0.74, 4], [0.66, 0.50, 5], [0.44, 0.22, 6], [0.16, 0.02, 12]]) { k.lang(8, a * r0, y, a * r1, y + h, P.VANG, { nap: true }); y += h; } break; }
  }
}
/** Lăng đá trắng kiểu Taj: đài vuông, bốn tháp góc, thân vát góc có bốn cổng vòm lớn, vòm củ hành giữa bốn chòi */
function taj(k, S, s) {
  const W = S.wl, [f0, f1] = s.floors, y0 = s.podium.y, y1 = f1.y, a = f1.a, y2 = s.floors.find((f) => f.a < a * 0.8)?.y || y1 + 25, H = y2 - y1, e = f0.a, Q = 1 / Math.cos(Math.PI / 8), M = { ...S, w: W };
  k.nen(S.phu, null, 0, 0.2).hop(e * 2 + 12, e * 2 + 12, 0, y0, P.DA).nen(W, S.t, 3, 0.4).than(e * 2, e * 2, y0, y1, y1 - y0, 4.2, P.VACH, 0, 1).nen('#c9c4b8', null, 0, 0.2).san(e * 2, e * 2, y1, P.DA).nen(W, null, 0, 0.1).than(e * 2 + 0.2, e * 2 + 0.2, y1, y1 + 1.0, 1, 1.6, P.RANG, 0, 1);
  for (const sx of [1, -1]) for (const sz of [1, -1]) { const x = sx * (e - 3.4), z = sz * (e - 3.4); let y = y1, r = 2.7; for (let i = 0; i < 3; i++) { const h = H * 0.44; k.nen(W, null, 0, 0.3).lang(10, r, y, r * 0.90, y + h, P.VOM, { x, z }).nen(S.t, null, 0, 0.2).lang(10, r * 1.38, y + h, r * 1.38, y + h + 0.6, P.TRON, { x, z, nap: true }); y += h + 0.6; r *= 0.88; } choi(k, r * 0.80, y, M, x, z, 3.4); } // tháp góc
  k.nen(W, S.t, 3, 2 / 16).nhip(H / 2, a * 0.42).lang(8, a * Q, y1, a * Q, y2, P.VACH, { u: 2.001, v0: 0, v1: 2 }).nen(S.t, null, 0, 0.3).lang(8, a * Q * 1.02, y2 - 0.2, a * Q * 1.02, y2 + 0.5, P.TRON).nen(W, null, 0, 0.2).lang(8, a * Q * 1.02, y2 + 0.5, a * Q * 0.98, y2 + 0.52, P.TRON, { nap: true });
  const pw = a * 0.40, ph = H * 1.12, g = a + 0.9, by = y1 + ph * 0.78; for (const [nx, nz] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) { const v = (u, y, o = 0) => nz ? [u, y, nz * (g + o)] : [nx * (g + o), y, u], bx = nz ? [pw * 2, 2.4] : [2.4, pw * 2]; k.nen(W, null, 0, 0.2).hop(bx[0], bx[1], y1, y1 + ph, P.VOM, nx * (g - 1.2), nz * (g - 1.2)).nen('#8d877a', null, 0, 0.2).m([v(-pw * 0.62, y1, 0.05), v(pw * 0.62, y1, 0.05), v(pw * 0.62, y1 + ph * 0.54, 0.05), v(0, by, 0.05), v(-pw * 0.62, y1 + ph * 0.54, 0.05)], Array(10).fill(0), P.TRON, [nx, 0, nz]).nen(TOI, null, 0).m([v(-pw * 0.24, y1, 0.08), v(pw * 0.24, y1, 0.08), v(pw * 0.24, y1 + ph * 0.24, 0.08), v(0, y1 + ph * 0.33, 0.08), v(-pw * 0.24, y1 + ph * 0.24, 0.08)], Array(10).fill(0), P.TRON, [nx, 0, nz]); }
  const r = a * 0.50; k.nen(W, null, 0, 0.3).lang(18, r * 0.96, y2 + 0.4, r * 0.96, y2 + H * 0.34, P.VOM); vom(k, r, y2 + H * 0.34, M, { n: 20, cao: 1.28 }); for (let i = 0; i < 4; i++) { const t = Math.PI / 4 + i * Math.PI / 2; choi(k, a * 0.17, y2 + 0.4, M, Math.sin(t) * a * 0.80, Math.cos(t) * a * 0.80, a * 0.24); }
}
/** Lối đi, ao, bể, thảm cỏ, bồn hoa trong sân */
function san(k, S, m) {
  const L = m.layout, TIEN = !!m.heaven; k.sd = 0.3;
  if (TIEN) {
    k.dat(0, 0).nen(S.co, null, 0, 0).san(m.W - 1.8, m.D - 1.8, 0.04, P.CO); const F = L.forecourt, Z = L.zen; if (F) k.dat(F.x, F.z).nen('#b9b3a5', null, 0, 0.1).san(F.w, F.d, 0.10, P.LOI); if (Z) k.dat(Z.x, Z.z).nen('#cfc6ad', null, 0, 0.1).san(Z.w, Z.d, 0.10, P.LOI);
    for (const b of L.beds || []) { k.dat(b.x, b.z).nen(S.hoa || '#c9486a', null, 0, 0).hop(b.w - 1.2, b.d - 1.2, 0, 0.55, P.HOA); k.nen('#2f4a26', null, 0, 0); for (const s of [1, -1]) k.hop(b.w + 0.6, 0.6, 0, 0.9, P.LA, 0, s * b.d / 2).hop(0.6, b.d, 0, 0.9, P.LA, s * b.w / 2, 0); }
    for (const o of L.islands || []) k.dat(o.x, o.z).nen(S.co, null, 0, 0).bau(o.r, o.r, 0.14, P.DAO, 0, 0, 16);
  }
  for (const p of L.paths || []) k.dat(p.x, p.z, p.ry || 0).nen(LOI[p.surface || (p.poly ? 'poly' : 'stone')] || LOI.stone, null, 0, 0.1).san(p.w, p.d, TIEN ? 0.10 : 0.05, P.LOI);
  for (const o of L.water || []) {
    k.dat(o.x, o.z, 0); if (TIEN) { k.nen('#3d7579', null, 0, 0.1); if (o.shape === 'ellipse') k.bau(o.rx, o.rz, 0.08, P.NUOC, 0, 0, 22); else if (o.hw) k.san(o.hw * 2, o.hd * 2, 0.08, P.NUOC, 0, 0, o.ry || 0); continue; }
    const kd = o.kind; if (kd === 'parterre') { k.nen('#2f4a22', null, 0); for (const s of [1, -1]) k.hop(o.w, 0.7, 0, 0.7, P.LA, 0, s * (o.d / 2 - 0.35)).hop(0.7, o.d, 0, 0.7, P.LA, s * (o.w / 2 - 0.35), 0); k.nen(LOI.gravel, null, 0, 0.1).bau(Math.min(o.w, o.d) * 0.3, Math.min(o.w, o.d) * 0.3, 0.06, P.LOI); continue; }
    if (kd === 'zen') { k.nen('#cfc6ad', null, 0, 0.1).san(o.w, o.d, 0.06, P.LOI); continue; } const be = kd === 'pool' || kd === 'canal';
    k.nen(DA, null, 0, 0.2); if (be) k.san(o.w + 1, o.d + 1, 0.05, P.DA); else k.bau(o.w / 2 + 0.5, o.d / 2 + 0.5, 0.05, P.DA); k.nen(be ? '#347a84' : '#2b5450', null, 0, 0.1); if (be) k.san(o.w, o.d, 0.10, P.NUOC); else k.bau(o.w / 2, o.d / 2, 0.10, P.NUOC);
  }
}

// ------------------------------------------------------------------------------------------------ vật liệu
const VERT_PARS = 'attribute vec2 aPL; attribute vec4 aPS, aPT; varying vec2 vPL; flat varying vec4 vPS, vPT;\n';
const FRAG_PARS = 'varying vec2 vPL; flat varying vec4 vPS, vPT; float gQhTm = 0.0;\n'; // phẳng: hạt giống và mã phần không được nội suy (nội suy → băm ra hạt nhiễu)
const FRAG = (I) => /* glsl */`
  vec3 qEm = vec3( 0.0 ); float qNh = 0.86, qKl = 0.0;
  {
    #define AAS( a, x ) smoothstep( ( a ) - px, ( a ) + px, x )
    float px = length( vViewPosition ) * 0.00085 + 0.002, part = floor( vPS.w * 31.875 + 0.5 ), fam = floor( vPT.a * 15.9375 + 0.5 ), fh = vPS.x * 15.9375, bw = vPS.y * 15.9375, sd = vPS.z, ex = floor( vColor.a * 255.0 + 0.5 ) / 255.0;
    vec3 C0 = vColor.rgb * vColor.rgb, T0 = vPT.rgb * vPT.rgb, c = C0; bool vach = part < 0.5 || ( part > 10.5 && part < 11.5 ); vec2 mt = vach ? vPL * vec2( bw, fh ) : vPL; vec4 n = qhN4( vec3( mt * 0.40, sd * 37.0 ) );
    if ( vach ) {
      float f = floor( vPL.y ), y = fract( vPL.y ) * fh, id = floor( vPL.x ), xx = ( fract( vPL.x ) - 0.5 ) * bw, ax = abs( xx ), nf = ex * 16.0, tren = ( nf - vPL.y ) * fh; bool tret = f < 0.5;
      vec3 hs = fract( sin( vec3( dot( vec3( id, f, sd * 91.0 ), vec3( 12.9898, 78.233, 37.719 ) ), dot( vec3( id, f, sd * 57.0 ), vec3( 39.346, 11.135, 83.155 ) ), dot( vec3( id, f, sd * 23.0 ), vec3( 73.156, 52.235, 9.151 ) ) ) ) * 43758.5453 );
      float cua = 0.0, sang = 0.42, nan = 0.0; vec3 kinh = vec3( 0.030, 0.040, 0.050 ); c = C0 * ( 0.86 + 0.28 * n.b ); vec3 am = mix( vec3( 1.0, 0.40, 0.10 ), vec3( 1.0, 0.63, 0.29 ), hs.y );
      if ( part > 10.5 ) { float w = bw * 0.30, h = fh * 0.78, r = min( w, h * 0.5 ), dd = y < h - r ? ax - w : length( vec2( ax, y - h + r ) ) - r; cua = 1.0 - AAS( 0.0, dd ); c = mix( c, vec3( 0.022, 0.024, 0.026 ), cua ); qNh = mix( 0.8, 0.35, cua ); sang = 0.30; } // vòm lầu chuông, chòi
      else if ( fam < 0.5 || ( fam > 6.5 && fam < 7.5 ) ) { // gỗ Á Đông: cột, xà, cửa bức bàn tầng trệt, cửa sổ song tầng trên (7: tầng trên vữa trắng, cửa hẹp)
        bool vu = fam > 6.5; vec2 hb = tret && ( !vu || nf > 1.5 ) ? vec2( bw * 0.5 - 0.20, fh * 0.37 ) : vu ? vec2( bw * 0.25, fh * 0.19 ) : vec2( bw * 0.5 - 0.42, fh * 0.24 ), o = vec2( xx, y - ( tret ? fh * 0.41 : fh * 0.50 ) ), q = hb - abs( o ); float m = min( q.x, q.y ); cua = AAS( 0.0, m );
        nan = 1.0 - AAS( 0.05, abs( fract( o.x / 0.50 + 0.5 ) - 0.5 ) * 0.50 ); float kh = cua * ( 1.0 - AAS( 0.10, m ) ), cot = max( AAS( bw * 0.5 - ( vu && !tret ? 0.09 : 0.17 ), ax ), AAS( fh - ( vu && !tret ? 0.22 : 0.34 ), y ) );
        c = mix( c, vu ? mix( vec3( 0.150, 0.108, 0.062 ), T0, clamp( nan * 0.75 + 0.18, 0.0, 1.0 ) ) : mix( vec3( 0.390, 0.312, 0.198 ), T0, nan * 0.62 + 0.08 ), cua ); c = mix( c, T0, max( kh * 0.85, cot ) ); sang = 0.40; nan *= 0.7; cua *= 1.0 - kh * 0.8;
      } else if ( fam < 1.5 || ( fam > 4.5 && fam < 5.5 ) || ( fam > 7.5 && fam < 8.5 ) ) { // vữa / đá Tây: cửa sổ đứng có viền, vòm tầng trệt, gờ tầng; Gothic: cửa nhọn hẹp; 8: thêm hai cánh cửa chớp
        bool ch = fam > 7.5; vec3 K0 = ch ? min( C0 * 1.22 + 0.05, vec3( 0.80 ) ) : T0; float go = ch ? 0.0 : step( 4.5, fam ), hw = min( mix( 0.60, 0.42, go ), bw * 0.24 ) * ( tret ? 1.25 : 1.0 ), hh = fh * ( tret ? 0.34 : 0.27 ), cy = fh * ( tret ? 0.42 : 0.50 ); vec2 o = vec2( ax, y - cy ); float vm = max( go, tret ? 1.0 : 0.0 ), dd = max( o.x - hw, abs( o.y ) - hh );
        if ( vm > 0.5 && o.y > hh - hw ) dd = mix( length( vec2( o.x, o.y - hh + hw ) ) - hw, max( o.x - hw, 0.0 ) + o.x * 0.9 + ( o.y - hh ) * 0.62, go * 0.8 );
        cua = 1.0 - AAS( 0.0, dd ); float vien = ( 1.0 - AAS( 0.17, dd ) ) * ( 1.0 - cua ), g = max( AAS( fh - 0.16, y ), ( 1.0 - AAS( 0.16, y ) ) * ( tret ? 0.0 : 1.0 ) ), goc = AAS( bw * 0.5 - 0.10, ax ) * go;
        nan = max( 1.0 - AAS( 0.035, ax ), 1.0 - AAS( 0.035, abs( fract( o.y / 0.62 ) - 0.5 ) * 0.62 ) ); c = mix( c, K0, max( vien, g * 0.8 ) ); if ( ch && !tret ) { float la = AAS( hw + 0.03, ax ) * ( 1.0 - AAS( hw * 1.92, ax ) ) * ( 1.0 - AAS( hh, abs( o.y ) ) ), cs = clamp( 1.0 - px / 0.05, 0.0, 1.0 ); c = mix( c, T0 * ( 0.80 + 0.45 * cs * ( abs( fract( o.y / 0.13 ) - 0.5 ) * 2.0 - 0.5 ) + 0.1 ), la ); } c = mix( c, C0 * 0.80, goc ); c = mix( c, mix( kinh, T0 * 0.6, nan * 0.55 ), cua );
        c *= 1.0 - 0.10 * ( 1.0 - AAS( 0.012, abs( fract( y / 0.42 ) - 0.5 ) * 0.42 ) ) * ( tret ? 1.0 : go ); qNh = mix( 0.86, 0.10, cua ); sang = 0.44;
      } else if ( fam < 2.5 || fam > 8.5 ) { // kính hiện đại: dải kính liền, đố mảnh, mảng đặc theo tỉ lệ ex; 9: kính nâu đồng xen vách lam gỗ
        bool lg = fam > 8.5; float dac = lg ? step( hs.y, 0.42 ) : step( hs.y, ex < 0.35 ? 0.0 : ex ), band = AAS( 0.32, y ) * ( 1.0 - AAS( fh - 0.55, y ) ); cua = band * ( 1.0 - dac ); nan = max( AAS( bw * 0.5 - 0.05, ax ), 1.0 - AAS( 0.03, abs( abs( xx ) - bw * 0.166 ) ) );
        vec3 xanh = lg ? mix( vec3( 0.034, 0.032, 0.029 ), vec3( 0.070, 0.062, 0.052 ), hs.x ) : mix( vec3( 0.040, 0.052, 0.058 ), vec3( 0.072, 0.094, 0.102 ), hs.x ); if ( lg ) c = mix( c, T0 * ( 0.55 + 0.75 * mix( 0.5, step( 0.42, fract( xx / 0.20 ) ), clamp( 1.0 - px / 0.10, 0.0, 1.0 ) ) ), band * dac ); c = mix( c, mix( xanh, T0, nan * 0.85 ), cua ); qNh = mix( 0.80, 0.07, cua * ( 1.0 - nan ) ); sang = 0.55; am = mix( vec3( 1.0, 0.66, 0.34 ), vec3( 1.0, 0.80, 0.56 ), hs.y );
      } else if ( fam < 3.5 ) { // Ấn – Ba Tư: hốc vòm nhọn trong khung chữ nhật
        float hw = bw * 0.30, hh = fh * 0.37; vec2 o = vec2( ax, y - fh * 0.45 ); float kv = max( o.x - hw - 0.32, abs( o.y ) - hh - 0.32 ), dd = o.y < hh * 0.15 ? max( o.x - hw, - o.y - hh ) : o.x - hw * sqrt( max( 0.0, 1.0 - ( o.y - hh * 0.15 ) / ( hh * 0.85 ) ) );
        cua = 1.0 - AAS( 0.0, dd ); c = mix( c, T0, ( 1.0 - AAS( 0.10, abs( kv ) ) ) * 0.8 ); c = mix( c, C0 * 0.42, cua ); float tr = ( 1.0 - AAS( hw * 0.5, ax ) ) * ( 1.0 - AAS( hh * 0.25, o.y ) ) * cua; c = mix( c, vec3( 0.030, 0.026, 0.022 ), tr ); cua = tr; sang = 0.38;
      } else if ( fam < 4.5 ) { // khung gỗ Anh: đố đứng, xà ngang, chống xiên, cửa sổ chì
        float g = 1.0 - AAS( 0.09, abs( fract( vPL.x * bw / 0.82 ) - 0.5 ) * 0.82 ), nx = max( 1.0 - AAS( 0.20, y ), 1.0 - AAS( 0.09, abs( y - fh * 0.52 ) ) ), ch = ( 1.0 - AAS( 0.10, abs( ax - ( y / fh ) * bw * 0.42 ) ) ) * step( 0.5, fract( ( id + f ) * 0.5 ) ) * step( y, fh * 0.52 );
        vec2 q = vec2( bw * 0.24, fh * 0.20 ) - abs( vec2( xx, y - fh * 0.68 ) ); float m = min( q.x, q.y ); cua = AAS( 0.0, m ); float da = tret ? 1.0 : 0.0; c = mix( c, vec3( 0.200, 0.066, 0.040 ) * ( 0.8 + 0.4 * n.b ), da ); c = mix( c, T0, max( max( g, nx ), ch ) * ( 1.0 - da ) ); nan = 1.0 - AAS( 0.03, abs( fract( xx / 0.36 ) - 0.5 ) * 0.36 ); c = mix( c, mix( kinh, vec3( 0.30 ), nan * 0.4 ), cua ); c = mix( c, T0, cua * ( 1.0 - AAS( 0.08, m ) ) ); qNh = mix( 0.86, 0.2, cua ); sang = 0.46;
      } else { // Tây Tạng: ô cửa hình thang viền đen, rèm đỏ
        vec2 o = vec2( ax, y - fh * 0.48 ); float w = bw * 0.17, dd = max( o.x - w, abs( o.y ) - fh * 0.24 ), vv = max( o.x - w - 0.28 + o.y * 0.10, abs( o.y ) - fh * 0.24 - 0.22 ); cua = 1.0 - AAS( 0.0, dd ); c = mix( c, T0, 1.0 - AAS( 0.0, vv ) ); c = mix( c, vec3( 0.060, 0.030, 0.020 ), cua ); c = mix( c, vec3( 0.250, 0.040, 0.020 ), cua * step( fh * 0.12, o.y ) ); sang = 0.36;
      }
      float mai = fam < 2.0 || fam > 3.5 ? 1.0 : 0.0; if ( part < 0.5 && nf < 9.5 ) c *= 1.0 - 0.46 * mai * ( 1.0 - smoothstep( 0.0, 1.7, tren ) ); c *= 0.80 + 0.20 * smoothstep( 0.0, 1.5, vPL.y * fh );
      qEm = am * ( cua * ( 1.0 - nan * 0.7 ) * step( hs.x, sang ) * ( 0.35 + 1.25 * hs.z ) * clamp( qhU[${I.lamp}].x * 0.5, 0.0, 1.0 ) * qhU[${I.chr}].w * 1.5 );
    } else if ( part < 1.5 ) { // mái: gân ngói ống / đá phiến / rơm
      float kd = floor( ex * 8.0 + 0.5 ), kr = clamp( 1.0 - px / 0.12, 0.0, 1.0 ), kh = clamp( 1.0 - px / 0.16, 0.0, 1.0 ); vec4 n2 = qhN4( vec3( vPL * vec2( 0.09, 0.16 ), sd * 19.0 + 3.0 ) );
      if ( kd < 0.5 ) { float hang = smoothstep( 0.30, 0.0, abs( fract( vPL.y / 0.34 ) - 0.5 ) * 2.0 ) * kh; c = C0 * ( 0.74 + 0.50 * n.b ) * ( 1.0 + cos( vPL.x * 22.4 ) * kr * 0.30 ) * ( 1.0 - hang * 0.16 ); c = mix( c, mix( vec3( 0.082, 0.092, 0.044 ), C0 * 0.55, 0.4 ), smoothstep( 0.60, 0.84, n2.r ) * 0.38 ); qNh = dot( C0, vec3( 0.33 ) ) > 0.12 ? 0.42 : 0.74; }
      else if ( kd < 1.5 ) { vec2 q = vec2( vPL.x / 0.42 + floor( vPL.y / 0.26 ) * 0.5, vPL.y / 0.26 ); float r = fract( sin( dot( floor( q ), vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ); c = C0 * ( 0.80 + 0.40 * n.b ) * mix( 1.0, 0.72 + 0.56 * r, kr ) * ( 1.0 - 0.30 * smoothstep( 0.80, 1.0, fract( q.y ) ) * kh ); qNh = 0.52; }
      else if ( kd < 2.5 ) { c = C0 * ( 0.66 + 0.70 * qhN4( vec3( vPL.x * 2.6, vPL.y * 0.30, sd * 9.0 ) ).b ) * ( 0.85 + 0.3 * n2.g ); qNh = 0.98; }
      else { c = C0 * ( 0.86 + 0.28 * n.b ); qNh = 0.30; qKl = 0.8; }
      c *= 0.90 + 0.10 * smoothstep( 0.0, 1.2, vPL.y );
    } else if ( part < 2.5 ) { c = C0 * ( 0.84 + 0.32 * n.b ); qNh = 0.80; } // gờ, bờ, diềm, cột
    else if ( part < 3.5 ) { vec2 q = vPL / vec2( 0.9, 0.6 ); float r = fract( sin( dot( floor( q ), vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ), kr = clamp( 1.0 - px / 0.3, 0.0, 1.0 ); c = C0 * ( 0.82 + 0.34 * n.b ) * mix( 1.0, 0.84 + 0.32 * r, kr ); qNh = 0.90; } // lối đi
    else if ( part < 4.5 ) { c = C0 * ( 0.7 + 0.4 * n.b ) * 0.8; qNh = 0.05; } // nước
    else if ( part < 5.5 ) { // tường rào: gạch / vữa; ex 0,9 = chân đá + trụ + song sắt; 0,6 = răng lược
      c = C0 * ( 0.80 + 0.40 * n.b ); float tr = fh; if ( ex > 0.8 ) { float u = abs( fract( vPL.x / 4.0 ) - 0.5 ) * 4.0, tru = AAS( 1.68, u ); if ( vPL.y > 0.55 && tru < 0.5 ) { float s = px < 0.05 ? step( 0.80, fract( vPL.x / 0.30 ) ) : step( mod( gl_FragCoord.x + 2.0 * floor( gl_FragCoord.y ), 4.0 ), 1.0 ); if ( s < 0.5 && vPL.y < tr - 0.10 ) discard; c = T0; } } else if ( ex > 0.5 ) { if ( vPL.y > tr - 1.0 && fract( vPL.x / 2.0 ) > 0.52 ) discard; }
      c = mix( ex > 0.8 ? c : vec3( 0.20, 0.19, 0.17 ), c, AAS( 0.42, vPL.y ) ); c *= 0.82 + 0.18 * smoothstep( 0.0, 1.2, vPL.y );
    } else if ( part < 6.5 ) { vec2 q = vPL / vec2( 0.92, 0.44 ); q.x += floor( q.y ) * 0.5; float r = fract( sin( dot( floor( q ), vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ), kr = clamp( 1.0 - px / 0.2, 0.0, 1.0 ); c = C0 * ( 0.80 + 0.36 * n.b ) * mix( 1.0, 0.84 + 0.32 * r, kr ); } // đá xây
    else if ( part < 7.5 ) { c = C0 * ( 0.88 + 0.22 * n.b ); qNh = 0.40; } // vòm
    else if ( part < 8.5 ) { vec4 l = qhN4( vec3( vPL * 1.7, sd * 5.0 ) ); c = C0 * ( 0.55 + 0.95 * l.b ); qNh = 0.95; } // giậu xén
    else if ( part > 11.5 ) { gQhTm = part > 12.5 && part < 13.5 ? 2.0 : 1.0; c = C0; qNh = 0.95; } // thảm cỏ, bồn hoa: surface.js vẽ (dùng chung với bản gần)
    else if ( part < 9.5 ) { if ( fract( vPL.x ) > 0.56 && vPL.y > 0.42 ) discard; c = C0 * ( 0.82 + 0.36 * n.b ); } // răng lược mái
    else { c = C0 * ( 0.80 + 0.40 * n.b ); qNh = 0.34; qKl = 0.85; } // mạ vàng
    diffuseColor.rgb = c;
  }`;

/** Gắn mặt tiền vào vật liệu của mansion3d (nó đã có sẵn phần ẩn theo khuôn viên); gọi một lần trước lượt biên dịch đầu. */
let LUOI = null, AN = null, VUON = null;
export function phuXaGhep(root) {
  if (LUOI || !isInstalled()) return; root.traverse((o) => { if (!LUOI && o.isMesh && o.geometry.attributes.aPL && o.geometry.attributes.aEst) LUOI = o; }); if (!LUOI) return;
  const m = LUOI.material, cu = m.onBeforeCompile; m.name = 'qh-phu-xa'; m.flatShading = false; m.side = THREE.DoubleSide; m.defines = { ...m.defines, QH_VE: '', QH_XA: '', QH_THAMX: '' }; LUOI.name = 'phu-xa'; LUOI.userData.noCollide = true;
  m.onBeforeCompile = (sh, r) => {
    cu.call(m, sh, r); AN = sh.uniforms.uHide?.value || null;
    sh.vertexShader = VERT_PARS + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vPL = aPL; vPS = aPS; vPT = aPT;').replace('#include <project_vertex>', '#include <project_vertex>\n  { float p = floor( aPS.w * 31.875 + 0.5 ); float kp = p > 13.5 ? 0.991 : p > 11.5 && p < 12.5 ? 0.998 : p > 2.5 && p < 3.5 ? 0.996 : p > 3.5 && p < 4.5 ? 0.994 : 1.0; if ( kp < 1.0 ) { vec4 g = projectionMatrix * vec4( mvPosition.xyz * kp, 1.0 ); gl_Position.z = g.z / g.w * gl_Position.w; } }');
    sh.fragmentShader = FRAG_PARS + sh.fragmentShader.replace('#include <color_fragment>', FRAG(I)).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n  roughnessFactor = qNh;').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n  metalnessFactor = qKl;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance = qEm;');
  };
  m.customProgramCacheKey = () => 'qh-phu-xa-3|qh1'; m.needsUpdate = true; phuXaStats.ghep++; if (VUON) trong(VUON);
}

// ------------------------------------------------------------------------------------------------ cây vườn
const O = [];
/** Cây của mọi khuôn viên, rải qua hàng việc nền; ẩn khi bản gần của khuôn viên đó hiện ra (đọc bảng ẩn của mansion3d) */
function trong(E) {
  const q = E.map((m, i) => ({ m, i })).filter((e) => e.m.layout.trees?.length); let nap = null;
  Promise.all([import('../tienphu/bigtrees.js'), import('../archcity/estate-dress.js')]).then(([a]) => { nap = a; }).catch(() => { q.length = 0; });
  giao(() => {
    if (!nap) return !q.length; const e = q.shift(); if (!e) return true; const { m, i } = e, T = m.layout.trees, V = m.kind === 'villa', G = new THREE.Group(); G.name = `phu-xa:${m.h}`; G.position.set(m.x, 0, m.z); G.rotation.y = m.ry; G.userData.noCollide = true;
    const L = m.heaven ? T.filter((t) => nap.BIG[t.kind]) : T.map((t, j) => ({ kind: nap.BIG[`e_${t.kind}`] ? `e_${t.kind}` : 'e_osmanthus', x: t.x, z: t.z, s: (V ? 0.85 : 0.95) + ((j * 0.37) % 1) * 0.25 })); if (L.length) { LUOI.add(G); nap.plantBigTrees(G, L); O.push({ i, G, on: true }); phuXaStats.cay += L.length; } return !q.length;
  });
}
/** mỗi khung: bản gần của khuôn viên nào đang hiện thì cây xa của nó ẩn (và ngược lại) */
export function phuXaKhung() { if (!AN || !O.length) return; const d = AN.image.data; let a = 0; for (const o of O) { const on = d[o.i * 4] < 128; if (!on) a++; if (on !== o.on) { o.on = on; o.G.visible = on; } } phuXaStats.an = a; }

// ------------------------------------------------------------------------------------------------ cửa vào
/** Thay bản xa cũ của archkit.farProxyGeometry. list: tham số mansion3d truyền (cùng thứ tự estates()). Trả [BufferGeometry] hoặc null. */
export function phuXa(list) {
  if (!isInstalled()) return null; const E = estates(); if (E.length !== list.length || E.some((m, i) => m.x !== list[i].x || m.z !== list[i].z)) return null;
  VUON = E; return [dungPhuXa(E)];
}
/** Dựng lưới (tách riêng để kiểm bằng Node, không cần trình duyệt) */
export function dungPhuXa(E) {
  const t0 = performance.now(), k = new Khoi(); phuXaStats.nha = 0;
  E.forEach((m, i) => {
    const S = KIEU[m.style] || KIEU.giangnam, S2 = S.r2 ? { ...S, r: S.r2 } : S, Sc = S.rc ? { ...S, r: S.rc } : S, Sl = S.rl ? { ...S, r: S.rl } : S, L = m.layout, V = m.kind === 'villa', big = !!m.heaven; k.est = i; k.phu(m.x, m.z, m.ry);
    rao(k, S, m.walls, big); if (big) for (const g of m.tp.gates) cong(k, Sc, g.x, g.z, g.ry, g.w, false, 520); else cong(k, S, L.gate?.x || 0, m.D / 2, 0, L.gate?.w || 4, V, m.W); san(k, S, m);
    for (const b of L.buildings) nha(k, b.main || S.xanh?.includes(b.id) ? S : S2, { ...b, gon: V }); for (const p of L.pavs) dinh(k, S2, p); for (const t of L.towers || []) thap(k, S, t); if (m.tp) lau(k, Sl, m.tp.tower);
  });
  const g = new THREE.BufferGeometry(), at = (A, T, n, nm) => new THREE.BufferAttribute(new T(A), n, nm); g.setAttribute('position', at(k.P, Float32Array, 3)); g.setAttribute('normal', at(k.N, Int8Array, 4, true)); g.setAttribute('color', at(k.C, Uint8Array, 4, true)); g.setAttribute('aEst', at(k.E, Float32Array, 1)); g.setAttribute('aPL', at(k.L, Float32Array, 2)); g.setAttribute('aPS', at(k.S, Uint8Array, 4, true)); g.setAttribute('aPT', at(k.T, Uint8Array, 4, true)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(k.I), 1));
  phuXaStats.phu = E.length; phuXaStats.tam = k.I.length / 3; phuXaStats.ms = Math.round(performance.now() - t0); return g;
}
