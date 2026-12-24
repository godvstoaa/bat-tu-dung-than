// ============================================================================
//  QUANG HỌC › BỘ NÃO NÉT MẶT (docs/QUANG-HOC-MANIFEST.md §12.4). Thuần JS, không three, chạy được trong Node để đo 10 phút.
//  Mỗi người một tính, một bộ số ngẫu nhiên, một trí nhớ. Nét mặt là những «đợt» chồng lên một nền rất nhẹ theo tâm trạng:
//    lên và xuống theo đường giật tối thiểu (tốc độ đỉnh tỉ lệ với biên độ, như số đo thật), độ dài log-normal, hai bên lệch nhau.
//  Tỉ lệ và độ dài khi trò chuyện lấy từ Nota 2021 (34 cặp, 11.331 lượt nói); nhịp cười, nhướn mày từ Schmidt 2009.
//  Nguyên nhân (đếm ở netStats.ly): câu mới · đang nghe · một mình · vui · buồn · giật mình · bắt gặp ánh mắt · động tác thân · lây cười, lây ngáp.
// ============================================================================
import { CO } from './nguoi-co.js';

const { min, max, exp, log, sqrt, cos, PI, abs } = Math, kep = (x, a = 0, b = 1) => min(b, max(a, x));
const gau = (r) => sqrt(-2 * log(max(1e-6, r()))) * cos(2 * PI * r()), logn = (r, m, s) => m * exp(s * gau(r));
/** Đường giật tối thiểu 0 → 1 */
export const mj = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * x * (10 + x * (6 * x - 15)));

/** Số kênh: 24 số đầu là cơ (trùng chỗ với CO), rồi độ há hàm (rad) và nhắm mắt thêm (0…1) */
export const HAM = 24, NHAM = 25, KENH = 26;
const BEN = new Uint8Array(KENH); for (const k in CO) if (CO[k] < 24) BEN[CO[k]] = /T$/.test(k) ? 1 : /P$/.test(k) ? 2 : 0; // 1 bên trái, 2 bên phải

/** Bù cho phần trí nhớ và tránh trùng lấy mất, để cả nhóm người ra đúng tỉ lệ trong bảng (hiệu chỉnh bằng scripts/quanghoc-net.mjs) */
const BU = 2.05;
/** Nét: [số lần trên 100 lượt nói, trung vị độ dài (s), σ log, lên (s), xuống (s)] */
export const BANG_NET = {
  cuoi: [28.1, 1.8, 0.80, 0.60, 0.85], nhuong: [27.7, 0.64, 1.06, 0.26, 0.34], cau: [11.8, 0.96, 0.95, 0.34, 0.42], nheo: [11.4, 0.92, 0.86, 0.24, 0.34], mo: [4.7, 0.68, 0.79, 0.16, 0.30],
  nhuong1: [3.8, 0.40, 0.73, 0.18, 0.26], mim: [3.4, 0.62, 0.65, 0.20, 0.28], lo: [2.2, 1.08, 0.95, 0.36, 0.50], tre: [1.9, 0.62, 0.69, 0.24, 0.32], nhanMui: [1.4, 0.52, 0.79, 0.18, 0.28],
};
const TEN = Object.keys(BANG_NET), KHAC = { ngap: [0, 5.6, 0.18, 2.3, 1.5], nuot: [0, 0.8, 0.2, 0.28, 0.32] };
/** Hai nét không đi cùng nhau (cùng cơ, ngược hướng) */
const CHOI = { nhuong: 1, cau: 1, lo: 1, nhuong1: 1, mo: 1, nhanMui: 1, ngap: 1, cuoi: 2, mim: 2, tre: 2 };

export const netStats = { chay: 0, dot: 0, boQua: 0, tranh: 0, net: {}, ly: {}, nen: 0 };
const dem = (o, k) => { o[k] = (o[k] || 0) + 1; };

/** Bảng đen chung: nét vừa bắt đầu ở đâu, lúc nào — để tránh cả nhóm làm một lượt, và để lây cười, lây ngáp */
const DEN = { t: 0, i: 0, o: Array.from({ length: 24 }, () => ({ ten: '', t: -99, x: 0, z: 0, ai: 0 })) };
export const troi = (dt) => { DEN.t += dt; };
let soAi = 0;

/** hs: hồ sơ mặt (nguoi-ho-so.js); tinh: { E hướng ngoại, calm điềm tĩnh } của characters.js */
export function taoNet(r, tinh, hs) {
  const q = hs.q || {}, E = kep(tinh?.E ?? 0.55), calm = kep(tinh?.calm ?? 0.55), c0 = hs.cuoi ?? (q.nu > 0.5 ? 0.48 : 0.26), nghiem = c0 < 0 ? 1 : 0;
  const S = {
    r, E, calm, ai: ++soAi, w: new Float32Array(KENH), nen: new Float32Array(KENH), dich: new Float32Array(KENH), tron: new Float32Array(KENH),
    de: kep(0.35 + 0.25 * E + (r() - 0.5) * 0.5), // dễ chịu: hay cười theo người khác
    lech: 0.035 + gau(r) * 0.06, // bên trội cố định của mỗi người, trung bình hơi nghiêng trái
    song: 0.80 + 0.35 * E + (r() - 0.5) * 0.25 - 0.10 * calm, // mặt linh hoạt hay kín
    rang: r() < (nghiem ? 0.1 : 0.35 + 0.45 * E) || c0 > 1, // quen cười hở răng hay cười mím
    ben: r() < 0.62 ? 1 : 2, nhay: 0.6 + r() * 0.7, c0, nghiem, be: q.be || 0, tuoi: q.tuoi || 0,
    dot: Array.from({ length: 5 }, () => ({ on: false, ten: '', t: 0, len: 1, giu: 1, xuong: 1, lech: 0, a: new Float32Array(KENH) })),
    nho: Object.fromEntries([...TEN, 'ngap', 'nuot'].map((k) => [k, -99])), P: null, A: 0.4, xem: r() * 0.3, nghi: 0.5 + r() * 3, cau: 0, gap: 4 + r() * 6, nuot: 20 + r() * 60, ngap: 240 + r() * 2400, clip: '', ganLay: DEN.t, ou: 0, choi: 0, lyCuoi: '',
  };
  return S;
}

/** Trọng số cơ lúc đỉnh của một nét, ghi vào a. b: biên độ 0…1; that: cười thật (có cơ vòng mắt) */
function khuonNet(S, ten, b, that, a) {
  const r = S.r, D = (n, v) => { a[CO[`${n}T`]] = v; a[CO[`${n}P`]] = v; }, x = (lo, hi) => lo + (hi - lo) * r(); a.fill(0);
  if (ten === 'cuoi') {
    const rg = S.rang && b > 0.45; D('n12', rg ? b : min(b, 0.62)); if (that) D('n6', b * x(0.55, 1)); a[CO.n7] = b * x(0.05, 0.30);
    if (rg) { D('n10', b * x(0.10, 0.34)); a[HAM] = b * b * x(0.02, 0.075); } else { a[CO.n24] = x(0, 0.22); D('n14', x(0, 0.25)); }
  } else if (ten === 'nhuong') { D('n1', b * x(0.55, 1)); D('n2', b * x(0.65, 1)); }
  else if (ten === 'cau') { D('n4', b); a[CO.n7] = b * x(0.1, 0.5); if (r() < 0.3) a[CO.n24] = b * x(0.1, 0.35); }
  else if (ten === 'nheo') { a[CO.n7] = b; D('n6', b * x(0.15, 0.5)); D('n4', b * x(0, 0.35)); }
  else if (ten === 'mo') { a[CO.n5] = b; const v = b * x(0.2, 0.6); D('n1', v); D('n2', v); }
  else if (ten === 'nhuong1') { const T = S.ben === 1; a[T ? CO.n2T : CO.n2P] = b; a[T ? CO.n1T : CO.n1P] = b * 0.35; a[T ? CO.n4P : CO.n4T] = b * x(0.1, 0.4); }
  else if (ten === 'mim') { a[CO.n24] = b; a[CO.n17] = b * x(0.1, 0.5); D('n14', b * x(0, 0.45)); }
  else if (ten === 'lo') { D('n1', b * x(0.7, 1)); D('n4', b * x(0.55, 0.9)); if (r() < 0.4) D('n15', b * 0.35); }
  else if (ten === 'tre') { D('n15', b * x(0.6, 1)); a[CO.n17] = b * x(0.4, 0.9); if (r() < 0.45) { D('n1', b * 0.35); D('n2', b * 0.45); } }
  else if (ten === 'nhanMui') { a[CO.n9] = b; D('n10', b * x(0.2, 0.6)); D('n4', b * x(0.1, 0.4)); a[CO.n7] = b * 0.35; }
  else if (ten === 'ngap') { a[HAM] = 0.26 + 0.10 * r(); D('n1', 0.45); D('n4', 0.35); D('n6', 0.55); a[CO.n7] = 0.6; D('n10', 0.2); a[NHAM] = x(0.7, 1); a[CO.n38] = 0.8; }
  else if (ten === 'nuot') { a[CO.n24] = 0.28; a[CO.n17] = 0.40; }
}

/** Bắt đầu một nét sau `tre` giây. Trả false khi không còn chỗ hoặc nét ngược đang chạy */
export function batDau(S, ten, b, ly, { tre = 0, that = true, k = 1, x = 0, z = 0 } = {}) {
  const c = CHOI[ten]; let o = null; for (const d of S.dot) { if (!d.on) { o ||= d; continue; } if (d.ten === ten || (c && CHOI[d.ten] === c)) { if (d.t > d.len * 0.5 && d.t < d.len + d.giu) d.giu = max(d.t - d.len, d.giu * 0.7); netStats.tranh++; return false; } } if (!o) return false;
  const r = S.r, [, md, sg, len, xu] = BANG_NET[ten] || KHAC[ten]; let dai = kep(logn(r, md * k, sg), 0.16, md * 9); b = kep(b * S.song * exp(gau(r) * 0.18), 0.12, 1);
  o.len = kep(logn(r, len * (0.55 + 0.45 * b / 0.6), 0.32), 0.10, dai * 0.62); o.xuong = kep(logn(r, xu, 0.32), 0.14, max(0.16, dai)); o.giu = max(0, dai - o.len - o.xuong * 0.5); o.t = -tre; o.lech = gau(r) * 0.035 * (ten === 'cuoi' ? 1.6 : 1); o.ten = ten; o.on = true;
  khuonNet(S, ten, b, that, o.a); const l = S.lech + gau(r) * 0.045; if (ten !== 'nhuong1') for (let i = 4; i < 20; i++) o.a[i] *= BEN[i] === 1 ? 1 + l : 1 - l;
  S.nho[ten] = DEN.t + tre; const e = DEN.o[DEN.i = (DEN.i + 1) % DEN.o.length]; e.ten = ten; e.t = DEN.t + tre; e.x = x; e.z = z; e.ai = S.ai; e.b = b; netStats.dot++; dem(netStats.net, ten); dem(netStats.ly, ly); S.lyCuoi = ly; return true;
}

/** Mức ưa từng nét lúc này: bảng số đo × tính cách × tâm trạng × trí nhớ × tránh trùng người bên cạnh */
function ua(S, ten, x, z) {
  const { E, calm, P, A } = S, v = P - 0.15; let u = BANG_NET[ten][0] / 100;
  if (ten === 'cuoi') u *= exp(1.6 * v) * (0.45 + 1.0 * E) * (S.nghiem ? 0.35 : 1) * (1 + 0.4 * S.be + 0.3 * kep(S.c0 - 0.5)); else if (ten === 'cau' || ten === 'lo' || ten === 'tre') u *= exp(-2.0 * v) * (1.35 - 0.6 * calm) * (S.nghiem && ten === 'cau' ? 1.7 : 1); else if (ten === 'nhuong' || ten === 'mo') u *= (0.6 + 0.7 * E) * (0.75 + 0.6 * A); else if (ten === 'mim') u *= 1.3 - 0.6 * E;
  u *= 1 - 0.85 * exp(-(DEN.t - S.nho[ten]) / 12);
  for (const e of DEN.o) if (e.ten === ten && e.ai !== S.ai && abs(DEN.t - e.t) < 0.4 && (e.x - x) ** 2 + (e.z - z) ** 2 < 36) { u *= 0.2; break; }
  return u;
}
const bienDo = (S, ten) => { const r = S.r(); return ten === 'cuoi' ? 0.38 + 0.42 * r + 0.35 * kep(S.P) : ten === 'nhuong' ? 0.35 + 0.55 * r : ten === 'cau' ? 0.30 + 0.50 * r : ten === 'nheo' ? 0.35 + 0.45 * r : 0.45 + 0.45 * r; };
const _u = new Float64Array(TEN.length);
/** Một cơ hội lúc không nói: chọn một nét hoặc không làm gì, softmax trên mức ưa (nhiệt độ 0,85) */
function coHoi(S, he, ly, x, z) {
  let t = 0; for (let i = 0; i < TEN.length; i++) t += _u[i] = (ua(S, TEN[i], x, z) * he) ** (1 / 0.85); const im = max(0.05, 1 - t); let k = S.r() * (t + im); if (k < im) { netStats.boQua++; return; } k -= im;
  for (let i = 0; i < TEN.length; i++) if ((k -= _u[i]) <= 0) { batDau(S, TEN[i], bienDo(S, TEN[i]) * (ly === 'mot' ? 0.62 : 0.85), ly, { that: S.r() < (TEN[i] === 'cuoi' && ly === 'nghe' ? 0.8 : 0.97), x, z }); return; }
}

// Động tác thân → nét giữ suốt lúc diễn (đích của lớp nền), và nét mở đầu một lần
const GIU = [[/^(doze|deskdoze)$/, { NHAM: 1, n1: 0.10, HAM: 0.018 }], [/^(pant|run)$/, { HAM: 0.05, n38: 0.8, n9: 0.12, n4: 0.12, n10: 0.10 }], [/^(pickup|pick|rub)$/, { n4: 0.22, n7: 0.28, n24: 0.30, n17: 0.12 }], [/^(gawk)$/, { n1: 0.40, n2: 0.45, n5: 0.45, HAM: 0.028 }], [/^(look|inspect)$/, { n4: 0.22, n7: 0.34 }], [/^(listen)$/, { n1: 0.22, n2: 0.30 }]];
const MO_DAU = [[/^(hello|wave|vai|agree|salute|bow)$/, 'cuoi', 0.62], [/^(shrug)$/, 'tre', 0.85], [/^(scratch)$/, 'nhuong1', 0.6], [/^(gawk)$/, 'nhuong', 0.8]];
const kenhSo = (k) => (k === 'HAM' ? [HAM] : k === 'NHAM' ? [NHAM] : CO[k] !== undefined ? [CO[k]] : [CO[`${k}T`], CO[`${k}P`]]);
const GIU2 = GIU.map(([re, o]) => [re, Object.entries(o).flatMap(([k, v]) => kenhSo(k).map((i) => [i, v]))]);

function xemXet(S, bc) { // mỗi 0,2–0,35 s: tâm trạng, động tác, ánh mắt, người bên cạnh
  const r = S.r, { P, A, x, z } = bc, dP = S.P === null ? 0 : P - S.P, dA = S.P === null ? 0 : A - S.A; S.P = P; S.A = A; const cham = 0.55 + 0.9 * S.calm;
  if (dP >= 0.05) { if (r() < 0.45 + 0.5 * S.E) batDau(S, 'cuoi', 0.42 + 2.2 * dP, 'vui', { tre: kep(logn(r, 0.40 * cham, 0.4), 0.15, 1.8), that: r() < 0.97, k: 1.25, x, z }); else netStats.boQua++; }
  else if (dP <= -0.05) { if (r() < 0.75 - 0.35 * S.calm) { const k = r(); batDau(S, k < 0.5 ? 'cau' : k < 0.72 ? 'tre' : k < 0.88 ? 'mim' : 'lo', 0.42 + 2.0 * abs(dP), 'buon', { tre: kep(logn(r, 0.45 * cham, 0.4), 0.15, 2), k: 1.3, x, z }); } else netStats.boQua++; }
  if (dA >= 0.10 && r() < 0.62 - 0.35 * S.calm) batDau(S, r() < 0.7 ? 'nhuong' : 'mo', 0.40 + 1.4 * dA, 'giat', { tre: kep(logn(r, 0.22 * cham, 0.4), 0.08, 0.9), x, z });
  const D = S.dich; D.fill(0); const vui = max(0, P - 0.12), buon = max(0, 0.02 - P); // nền rất nhẹ theo tâm trạng
  { const v = max(0, S.c0) * 0.40 + vui * 0.30; D[CO.n12T] = D[CO.n12P] = v; D[CO.n6T] = D[CO.n6P] = vui * 0.20 + max(0, S.c0 - 0.7) * 0.8; if (S.c0 > 1) { D[CO.n10T] = D[CO.n10P] = 0.16; } }
  { const v = buon * 0.45 + max(0, -S.c0) * 0.55; D[CO.n4T] = D[CO.n4P] = v; D[CO.n15T] = D[CO.n15P] = buon * 0.40 + max(0, -S.c0) * 0.60; D[CO.n1T] = D[CO.n1P] = buon * 0.25; D[CO.n17] = buon * 0.2; } D[CO.n5] = max(0, A - 0.55) * 0.5;
  if (bc.choi > 0) { const g = kep(bc.choi * S.nhay); D[CO.n7] = max(D[CO.n7], 0.75 * g); D[CO.n6T] = max(D[CO.n6T], 0.42 * g); D[CO.n6P] = max(D[CO.n6P], 0.42 * g); D[CO.n4T] = max(D[CO.n4T], 0.34 * g); D[CO.n4P] = max(D[CO.n4P], 0.34 * g); D[CO.n10T] = D[CO.n10P] = max(D[CO.n10P], 0.10 * g); if (g > 0.25) dem(netStats.ly, 'choiNang'); }
  if (bc.clip !== S.clip) { S.clip = bc.clip; for (const [re, ten, b] of MO_DAU) if (re.test(bc.clip) && r() < 0.8) { batDau(S, ten, b * (0.8 + 0.4 * r()), 'dongTac', { tre: 0.1 + r() * 0.5, that: r() < 0.72, k: 1.2, x, z }); break; } }
  for (const [re, l] of GIU2) if (re.test(bc.clip)) { for (const [i, v] of l) D[i] = max(D[i], v * (0.8 + 0.2 * S.song)); break; }
  if (D[NHAM] > 0.5) { D[CO.n12T] *= 0.3; D[CO.n12P] *= 0.3; S.nghi = max(S.nghi, 1); return; }
  // bắt gặp ánh mắt người chơi: nhướn mày chào rồi cười
  if (bc.nhin && bc.d < 4.2 && S.gap <= 0) { S.gap = logn(r, 32, 0.4); if (r() < 0.22 + 0.6 * S.E) { const t0 = logn(r, 0.30 * cham, 0.35); if (r() < 0.7) batDau(S, 'nhuong', 0.55 + 0.3 * r(), 'anhMat', { tre: t0, k: 0.75, x, z }); batDau(S, 'cuoi', 0.34 + 0.42 * S.E * (0.6 + 0.4 * r()), 'anhMat', { tre: t0 + 0.18 + 0.35 * r(), that: r() < 0.5 + 0.45 * S.de, k: 1.15, x, z }); } else netStats.boQua++; }
  // lây: người bên cạnh vừa cười hoặc ngáp
  for (const e of DEN.o) if (e.ai !== S.ai && e.t > S.ganLay && e.t <= DEN.t) { const d2 = (e.x - x) ** 2 + (e.z - z) ** 2; if (e.ten === 'cuoi' && d2 < 9 && r() < 0.12 + 0.42 * S.de) batDau(S, 'cuoi', 0.30 + 0.35 * r(), 'lay', { tre: kep(logn(r, 0.65, 0.4), 0.3, 1.8), that: r() < 0.7, x, z }); else if (e.ten === 'ngap' && d2 < 25 && r() < 0.22) S.ngap = min(S.ngap, 3 + r() * 16); } S.ganLay = DEN.t;
}

/** Mỗi khung. bc: { P, A, clip, noi, cau (số câu đã nói), nhin, d, choi, x, z, ho (đang nói: độ há 0…1), khep (đang khép môi b m p) }. Kết quả ở S.w */
export function songNet(S, dt, bc) {
  const r = S.r, w = S.w, n = S.nen, D = S.dich; netStats.chay++; S.gap -= dt; S.nuot -= dt; S.ngap -= dt * (S.A < 0.35 ? 1.5 : 0.7); S.xem -= dt;
  if (S.xem <= 0) { S.xem = 0.2 + r() * 0.15; xemXet(S, bc); }
  if (bc.noi) { // câu mới: từng nét trong bảng tự bốc, lệch −0,25…+0,5 s so với đầu câu (không lùi được quá khứ nên câu nào cũng trễ 0,12 s)
    if (bc.cau !== S.cau) { S.cau = bc.cau; let c = 0; for (const ten of TEN) if (r() < ua(S, ten, bc.x, bc.z) * BU && c < 3 && batDau(S, ten, bienDo(S, ten), 'noi', { tre: max(0, 0.12 + gau(r) * 0.22), that: r() < 0.94, x: bc.x, z: bc.z })) c++; S.nghi = 1 + r() * 2; }
  } else { S.cau = bc.cau; S.nghi -= dt; if (S.nghi <= 0) { const nghe = bc.nhin && bc.d < 5; S.nghi = kep(logn(r, nghe ? 2.2 : 2.6, 0.6), 0.5, 12); coHoi(S, nghe ? 0.5 : 0.36, nghe ? 'nghe' : 'mot', bc.x, bc.z); } }
  if (S.nuot <= 0) { S.nuot = logn(r, 75, 0.4); if (!bc.noi) batDau(S, 'nuot', 1, 'nuot', { x: bc.x, z: bc.z }); } if (S.ngap <= 0) { S.ngap = logn(r, 1900, 0.45); if (!bc.noi && !S.nghiem && bc.d > 1.6) batDau(S, 'ngap', 1, 'ngap', { x: bc.x, z: bc.z }); }
  S.ou += -S.ou * dt / 0.7 + gau(r) * sqrt(dt) * 0.085; // nét đang giữ vẫn run nhẹ (nhiễu Ornstein – Uhlenbeck), không đông cứng
  const k = 1 - exp(-dt / 0.55), rung = 1 + kep(S.ou, -0.18, 0.18); let m = 0; for (let i = 0; i < KENH; i++) w[i] = n[i] += (D[i] - n[i]) * k;
  for (const d of S.dot) if (d.on) {
    d.t += dt; if (d.t <= 0) continue; const e = (t) => (t < d.len ? mj(t / d.len) : t < d.len + d.giu ? 1 : 1 - mj((t - d.len - d.giu) / d.xuong)), a = e(d.t) * rung, b = e(d.t - abs(d.lech)) * rung, T = d.lech > 0 ? a : b, Q = d.lech > 0 ? b : a; if (d.t > d.len + d.giu + d.xuong + abs(d.lech)) { d.on = false; continue; }
    for (let i = 0; i < KENH; i++) { const v = d.a[i]; if (v) { const x = v * (BEN[i] === 1 ? T : BEN[i] === 2 ? Q : a); w[i] = i >= HAM ? max(w[i], x) : w[i] + (1 - w[i]) * x; } }
  }
  if (bc.noi) { w[CO.n16] = max(w[CO.n16], 0.55 * bc.ho); w[CO.n24] = max(w[CO.n24] * (1 - bc.ho), 0.42 * bc.khep); const h = 0.12 * bc.ho; w[CO.n10T] = max(w[CO.n10T], h); w[CO.n10P] = max(w[CO.n10P], h); } // môi theo tiếng: «a» hạ môi dưới, b m p mím lại
  if (w[HAM] > 0.10) w[CO.n24] *= 0.2; for (let i = 1; i < 24; i++) { if (w[i] > 1) w[i] = 1; else if (w[i] < 0) w[i] = 0; if (w[i] > m) m = w[i]; } w[0] = m; return w;
}
