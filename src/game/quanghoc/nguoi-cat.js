// ============================================================================
//  QUANG HỌC › CẮT ĐẦU CŨ: từ lưới gốc của nhân vật làm ra một lưới «không đầu» dùng chung thuộc tính đỉnh với lưới gốc (chỉ thêm chỉ số mới,
//  một cờ da, và vị trí nếu phải dời mũ). Lưới gốc không bị sửa: nhân vật ở xa, máy yếu, cảnh khác vẫn dùng nó.
//  Nhãn từng tam giác tra theo tâm UV trong bản đồ nướng sẵn (nguoi-nhan.js); lưới xa không mang UV thì theo số thứ tự tam giác.
//  Nhãn: 0 vải · 1 da giữ lại (tay, ngực) · 2 bỏ (mặt, tóc, râu, cổ trên) · 3 mũ, đồ cài · 4 tóc, râu dài cũ (bỏ: tóc mới phủ đúng dáng cũ, đo trong nguoi-nhan.js › cu)
//  Cổ áo: cắt theo ĐƯỜNG CONG đo sẵn quanh cổ (nguoi-nhan.js › co), từng điểm ảnh, trong surface.js: aDa = (cờ, vị trí nghỉ trong khung đầu / 300 mm). Cờ −1 cổ áo · −0,5 mép mũ (theo màu da cũ) · +1 da cũ giữ lại, nhuộm theo da mặt mới.
//  Mảnh rời nhỏ quanh đầu (tam giác tra nhầm nhãn, treo lơ lửng) bị lọc theo diện tích.
// ============================================================================
import * as THREE from 'three';
import { VO } from './nguoi-tho.js';
import { trucCo, vienCo, bangCo } from './nguoi-dau.js';
import { luoiRach } from './nguoi-xa.js';

const giaiNen = (b64, n) => {
  const s = atob(b64), o = new Uint8Array(n); let i = 0, k = 0;
  while (i < s.length && k < n) { const c = s.charCodeAt(i++), v = c >> 5; let r = c & 15; if (c & 16) r = r << 8 | s.charCodeAt(i++); o.fill(v, k, k += r); }
  return o;
};
const banDo = new Map(), theoTam = new Map(); // mô hình → bản đồ nhãn · nhãn lưới xa
// Nhớ bằng WeakMap, không ghi vào geometry.userData: three chép userData BẰNG THAM CHIẾU khi clone() (bản trọng số ngồi của master là một bản clone)
const kho = new WeakMap(), nguon = new WeakMap();
/** Lưới gốc của một lưới đã cắt (undefined nếu chưa cắt) */
export const gocCua = (g) => nguon.get(g);
/** Bản đã cắt của lưới gốc, null: không cắt được, undefined: chưa thử */
export const banCat = (g) => kho.get(g);

/** Nhãn của mọi tam giác trong một lưới; null nếu lưới không khớp bảng (mô hình đã đổi) */
export function nhanCua(geo, id, B) {
  const ix = geo.index, uv = geo.attributes.uv, m = ix.count / 3;
  if (!uv) { if (!B.l || B.lt !== m) return null; if (!theoTam.has(id)) theoTam.set(id, giaiNen(B.l, m)); return theoTam.get(id); }
  if (!banDo.has(id)) banDo.set(id, giaiNen(B.n, B.r * B.r));
  const D = banDo.get(id), r = B.r, o = new Uint8Array(m), kep = (x) => (x < 0 ? 0 : x >= r ? r - 1 : x);
  const rach = luoiRach(geo), tai = (i) => D[kep(Math.floor(uv.getY(i) * r)) * r + kep(Math.floor(uv.getX(i) * r))];
  for (let t = 0; t < m; t++) {
    const a = ix.getX(t * 3), b = ix.getX(t * 3 + 1), c = ix.getX(t * 3 + 2);
    if (rach) { const p = tai(a), q = tai(b), s = tai(c); if (p === q || p === s) { o[t] = p; continue; } if (q === s) { o[t] = q; continue; } } // lưới xa rách UV: tâm tam giác rơi vào mảnh ảnh khác → ba đỉnh bỏ phiếu
    o[t] = D[kep(Math.floor((uv.getY(a) + uv.getY(b) + uv.getY(c)) / 3 * r)) * r + kep(Math.floor((uv.getX(a) + uv.getX(b) + uv.getX(c)) / 3 * r))];
  }
  return o;
}

export const catStats = { luoi: 0, ms: 0, bo: 0, giu: 0, doi: 0, lech: 0, soat: 0, manh: 0, mep: 0, va: 0, lot: 0, vaAo: 0, lotAo: 0, tocRoi: 0, rauCu: 0 };

/** Bán kính vỏ ngoài của đầu mới theo hướng (x,y,z tính từ VO.tam) */
const banKinhVo = (vo, x, y, z, r) => {
  const a = ((Math.atan2(x, z) / (2 * Math.PI)) % 1 + 1) % 1 * VO.A - 0.5, e = Math.min(VO.E - 1.001, Math.max(0, (Math.asin(y / r) / Math.PI + 0.5) * VO.E - 0.5));
  const a0 = (Math.floor(a) + VO.A) % VO.A, a1 = (a0 + 1) % VO.A, e0 = Math.floor(e), fa = a - Math.floor(a), fe = e - e0, at = (p, q) => vo[q * VO.A + p];
  return (at(a0, e0) * (1 - fa) + at(a1, e0) * fa) * (1 - fe) + (at(a0, e0 + 1) * (1 - fa) + at(a1, e0 + 1) * fa) * fe;
};

const trongVung = (V, i) => V[i * 3 + 1] > -240 && Math.abs(V[i * 3]) < 240;
/** Bỏ mảnh rời nhỏ hơn 9 cm² (nằm trọn quanh cổ, đầu: 30 cm²; đồ cài: 0,9 cm²). Chạy hai lượt: trước và sau khi cắt cổ áo (cắt xong lại rơi ra vụn mới, từng lơ lửng quanh vai hero_f). Trả các tam giác đã xét. */
function locManh(I, m, n, V, NL, rep) {
  const trong = (i) => trongVung(V, i);
  const cha = new Int32Array(n + 1), tim = (i) => { while (cha[i] !== i) i = cha[i] = cha[cha[i]]; return i; }; for (let i = 0; i <= n; i++) cha[i] = i;
  const vung = []; for (let t = 0; t < m; t++) { if (NL[t] === 2 || NL[t] === 4) continue; const a = I[t * 3], b = I[t * 3 + 1], c = I[t * 3 + 2]; if (!trong(a) && !trong(b) && !trong(c)) continue; vung.push(t); let r = tim(trong(a) ? rep[a] : n); for (const i of [b, c]) { const s = tim(trong(i) ? rep[i] : n); if (s !== r) { if (s === n) { cha[r] = s; r = s; } else cha[s] = r; } } } // n = phần thân ngoài vùng: luôn giữ
  const goc = tim(n), S = new Map(); for (const t of vung) { const r = tim(trong(I[t * 3]) ? rep[I[t * 3]] : n); if (r === goc) continue; const a = I[t * 3] * 3, b = I[t * 3 + 1] * 3, c = I[t * 3 + 2] * 3, ux = V[b] - V[a], uy = V[b + 1] - V[a + 1], uz = V[b + 2] - V[a + 2], wx = V[c] - V[a], wy = V[c + 1] - V[a + 1], wz = V[c + 2] - V[a + 2]; let s = S.get(r); if (!s) S.set(r, s = { s: 0, mu: 0, y: 1e9, t: [] }); s.y = Math.min(s.y, V[a + 1], V[b + 1], V[c + 1]); s.s += 0.5 * Math.hypot(uy * wz - uz * wy, uz * wx - ux * wz, ux * wy - uy * wx); s.t.push(t); if (NL[t] === 3) s.mu++; }
  for (const s of S.values()) if (s.s < (s.mu * 2 > s.t.length ? 90 : s.y > -135 ? 3000 : 900)) { for (const t of s.t) NL[t] = 2; catStats.manh++; }
  return vung;
}

/** Hàn các đỉnh trùng chỗ quanh đầu rồi bỏ mảnh rời nhỏ hơn 9 cm² (nằm trọn quanh cổ, đầu: 30 cm²; đồ cài: 0,9 cm²). V: đỉnh trong khung đầu (mm); NL: nhãn, sửa tại chỗ (→ 2). Trả đỉnh đại diện. */
function gom(I, m, n, V, NL, dai) {
  const rep = new Int32Array(n), key = new Map(), trong = (i) => trongVung(V, i);
  for (let i = 0; i < n; i++) { rep[i] = i; if (!trong(i) && !(dai && V[i * 3 + 1] > -900 && Math.abs(V[i * 3]) < 400)) continue; const k = (Math.round(V[i * 3] * 4) + 4096) + (Math.round(V[i * 3 + 1] * 4) + 4096) * 8192 + (Math.round(V[i * 3 + 2] * 4) + 8192) * 67108864, r = key.get(k); if (r === undefined) key.set(k, i); else rep[i] = r; }
  const vung = locManh(I, m, n, V, NL, rep);
  { // lỗ nhỏ: tam giác bị bỏ nhầm nằm lọt giữa vải hoặc giữa mũ → trả lại (liền nhau theo CẠNH, chỉ khi viền quanh lỗ là vải / mũ)
    const bo = [], canh = new Map(), khoa = (a, b) => (a < b ? a * n + b : b * n + a); for (let t = 0; t < m; t++) if (NL[t] === 2 && trong(I[t * 3]) && trong(I[t * 3 + 1]) && trong(I[t * 3 + 2])) bo.push(t);
    const cb = new Int32Array(bo.length), goc2 = (i) => { while (cb[i] !== i) i = cb[i] = cb[cb[i]]; return i; }; for (let k = 0; k < bo.length; k++) { cb[k] = k; for (let e = 0; e < 3; e++) { const key = khoa(rep[I[bo[k] * 3 + e]], rep[I[bo[k] * 3 + (e + 1) % 3]]), o = canh.get(key); if (o === undefined) canh.set(key, k); else cb[goc2(k)] = goc2(o); } }
    const L = new Map(); for (let k = 0; k < bo.length; k++) { const r = goc2(k); let l = L.get(r); if (!l) L.set(r, l = { t: [], y: -1e9, v: 0, m: 0 }); l.t.push(bo[k]); for (let e = 0; e < 3; e++) l.y = Math.max(l.y, V[I[bo[k] * 3 + e] * 3 + 1]); }
    for (const t of vung) { const l = NL[t]; if (l === 2) continue; for (let e = 0; e < 3; e++) { const o = canh.get(khoa(rep[I[t * 3 + e]], rep[I[t * 3 + (e + 1) % 3]])); if (o === undefined) continue; const c = L.get(goc2(o)); if (l === 3) c.m++; else c.v++; } }
    for (const l of L.values()) { const c = l.t.length, x = l.y < -104 && c < 60 && l.v > c * 0.35 ? 0 : l.y > 10 && c < 9 && l.m >= Math.min(3, c + 1) ? 3 : -1; if (x < 0) continue; for (const t of l.t) NL[t] = x; catStats.va += c; }
  }
  return rep;
}

/** Áo hở dưới tóc dài: giữ các tam giác tóc cũ dính liền với vải, kéo phẳng thành mặt căng giữa các mép vải (trung bình láng giềng, mép giữ yên), cho đi theo xương của mép vải gần nhất. Trả { tam, vi, cho } hoặc null. */
function vaAo(I, m, n, V, NL, rep) {
  const vai = new Uint8Array(n), gan = new Uint8Array(n); for (let t = 0; t < m; t++) if (NL[t] === 0 || NL[t] === 5) for (let e = 0; e < 3; e++) vai[rep[I[t * 3 + e]]] = 1;
  const lg = new Map(), tam = [], them = (a, b) => { let l = lg.get(a); if (!l) lg.set(a, l = []); if (!l.includes(b)) l.push(b); }; for (let t = 0; t < m; t++) if (NL[t] === 4) { const a = rep[I[t * 3]], b = rep[I[t * 3 + 1]], c = rep[I[t * 3 + 2]]; them(a, b); them(b, a); them(b, c); them(c, b); them(a, c); them(c, a); }
  const hang = []; for (const i of lg.keys()) if (vai[i] && V[i * 3 + 1] < -60) { gan[i] = 1; hang.push(i); } if (hang.length < 6) return null; // lan từ mép vải vào: chỉ lấy phần tóc liền với áo
  const X = new Map(), goc = new Map(), cap = new Map(); for (const i of hang) { X.set(i, [V[i * 3], V[i * 3 + 1], V[i * 3 + 2]]); goc.set(i, i); cap.set(i, 0); } for (let h = 0; h < hang.length; h++) { const i = hang[h]; for (const j of lg.get(i)) if (!X.has(j)) { X.set(j, X.get(goc.get(i)).slice()); goc.set(j, goc.get(i)); cap.set(j, cap.get(i) + 1); gan[j] = 2; hang.push(j); } }
  const tr = hang.filter((i) => gan[i] === 2); for (let it = 0; it < 260; it++) for (const i of tr) { const l = lg.get(i), p = X.get(i); let x = 0, y = 0, z = 0; for (const j of l) { const q = X.get(j); x += q[0]; y += q[1]; z += q[2]; } const k = l.length, w = 1.5; p[0] += (x / k - p[0]) * w; p[1] += (y / k - p[1]) * w; p[2] += (z / k - p[2]) * w; }
  const mep = hang.filter((i) => gan[i] === 1); for (const i of tr) { const p = X.get(i); let d = 1e18, b = goc.get(i); for (const j of mep) { const q = X.get(j), e = (q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2 + (q[2] - p[2]) ** 2; if (e < d) { d = e; b = j; } } goc.set(i, b); }
  for (let t = 0; t < m; t++) if (NL[t] === 4 && [0, 1, 2].every((e) => X.has(rep[I[t * 3 + e]]))) { const [a, b, c] = [0, 1, 2].map((e) => X.get(rep[I[t * 3 + e]])), ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], wx = c[0] - a[0], wy = c[1] - a[1], wz = c[2] - a[2]; if (Math.hypot(uy * wz - uz * wy, uz * wx - ux * wz, ux * wy - uy * wx) > 0.5) tam.push(t); }
  return tam.length ? { tam, X, goc } : null;
}

/** Người tóc dài: mảng tóc cũ mang nhầm nhãn áo, rời hẳn khỏi thân và giáp phần tóc vừa bỏ → bỏ nốt (từng treo thành vảy nâu sau lưng npc_nu). */
function locTocRoi(I, m, n, V, NL, rep) {
  const cha = new Int32Array(n), tim = (i) => { while (cha[i] !== i) i = cha[i] = cha[cha[i]]; return i; }, bo = new Uint8Array(n), S = new Map(); for (let i = 0; i < n; i++) cha[i] = i;
  for (let t = 0; t < m; t++) { const a = rep[I[t * 3]], b = rep[I[t * 3 + 1]], c = rep[I[t * 3 + 2]]; if (NL[t] === 2 || NL[t] === 4) { bo[a] = bo[b] = bo[c] = 1; continue; } const r = tim(a); cha[tim(b)] = r; cha[tim(c)] = r; }
  for (let t = 0; t < m; t++) { if (NL[t] !== 0) continue; const a = I[t * 3] * 3, b = I[t * 3 + 1] * 3, c = I[t * 3 + 2] * 3, r = tim(rep[I[t * 3]]), ux = V[b] - V[a], uy = V[b + 1] - V[a + 1], uz = V[b + 2] - V[a + 2], wx = V[c] - V[a], wy = V[c + 1] - V[a + 1], wz = V[c + 2] - V[a + 2]; let s = S.get(r); if (!s) S.set(r, s = { s: 0, giap: 0, t: [], y: -1e9 }); s.s += 0.5 * Math.hypot(uy * wz - uz * wy, uz * wx - ux * wz, ux * wy - uy * wx); s.t.push(t); s.y = Math.max(s.y, V[a + 1]); for (let e = 0; e < 3; e++) if (bo[rep[I[t * 3 + e]]]) s.giap++; }
  for (const s of S.values()) if (s.s < 60000 && s.giap > s.t.length * 0.3) { for (const t of s.t) NL[t] = 4; catStats.tocRoi += s.t.length; }
}

const LOT_A = 36, LOT_Y = 15, LOT_DAY = -470;
/** Lót thân áo: tóc, râu dài của mô hình gốc dính liền với vải, bỏ chúng đi thì áo thủng và nhìn xuyên người. Dựng một ống trơn nằm lọt trong lớp vải ngoài cùng còn lại
 *  (bán kính đo theo hướng × độ cao, chỗ thủng suy từ xung quanh), bám xương thân, tô màu vải (nguoi-nhan.js › lot). Dùng lại đỉnh bỏ không của tóc cũ. than: { truc: [[y, z]…] mm, từ cổ xuống hông; xuong: Set chỉ số xương thân } */
function lotThan(I, m, V, NL, geo, B, than, ranh) {
  const A = ranh.length >= LOT_A * LOT_Y ? LOT_A : 18, Y = A === LOT_A ? LOT_Y : 8; if (ranh.length < A * Y || than.truc.length < 2) return null;
  const T = than.truc, truc = (y) => { let k = 0; while (k < T.length - 2 && T[k + 1][0] > y) k++; const [y0, z0] = T[k], [y1, z1] = T[k + 1]; return z0 + (z1 - z0) * Math.min(1, Math.max(0, (y0 - y) / (y0 - y1 || 1))); };
  const dinh = Float32Array.from({ length: A }, (_, a) => Math.min(-100, Math.max(-126, vienCo(B.co, Math.sin(a / A * 2 * Math.PI), Math.cos(a / A * 2 * Math.PI)) - 14))), R = new Float32Array(A * Y), Rt = new Float32Array(A * Y), ung = [];
  for (let t = 0; t < m; t++) { // bán kính lớp vải ngoài cùng, chỉ tính mặt quay ra
    if (NL[t] !== 0 && NL[t] !== 5 && !(B.nguc && NL[t] === 1)) continue; const a = I[t * 3] * 3, b = I[t * 3 + 1] * 3, c = I[t * 3 + 2] * 3, cy = (V[a + 1] + V[b + 1] + V[c + 1]) / 3; if (cy > -90 || cy < LOT_DAY - 40) continue;
    const ux = V[b] - V[a], uy = V[b + 1] - V[a + 1], uz = V[b + 2] - V[a + 2], wx = V[c] - V[a], wy = V[c + 1] - V[a + 1], wz = V[c + 2] - V[a + 2], cx = (V[a] + V[b] + V[c]) / 3, cz = (V[a + 2] + V[b + 2] + V[c + 2]) / 3 - truc(cy); if ((uy * wz - uz * wy) * cx + (ux * wy - uy * wx) * cz <= 0) continue;
    if (Math.abs(cx) < 150) ung.push(I[t * 3 + t % 3]); const q = Math.min(7, 1 + Math.ceil(Math.max(Math.hypot(ux, uy, uz), Math.hypot(wx, wy, wz), Math.hypot(ux - wx, uy - wy, uz - wz)) / 13));
    for (let i = 0; i <= q; i++) for (let j = 0; j <= q - i; j++) { const x = V[a] + (ux * i + wx * j) / q, y = V[a + 1] + (uy * i + wy * j) / q, z = V[a + 2] + (uz * i + wz * j) / q - truc(y), r = Math.hypot(x, z); if (r > 172 || r < 25) continue; const g = Math.round(((Math.atan2(x, z) / (2 * Math.PI)) + 1) % 1 * A) % A, h = Math.round(Math.max(0, (y - dinh[g]) / (LOT_DAY - dinh[g])) ** 0.8 * (Y - 1)); if (y > dinh[g] + 12 || h >= Y) continue; const i9 = h * A + g; if (r > R[i9]) R[i9] = r; if (!Rt[i9] || r < Rt[i9]) Rt[i9] = r; }
  }
  for (let i = 0; i < R.length; i++) if (Rt[i] > R[i] * 0.5) R[i] = Rt[i]; // áo khoác mở vạt: lót phải nằm trong cả áo trong, không bám vạt ngoài
  const biet = Uint8Array.from(R, (r) => (r > 0 ? 1 : 0)); if (ung.length < 40 || biet.reduce((a, b) => a + b, 0) < A * Y * 0.12) return null;
  const o4 = (h, g) => [h > 0 ? (h - 1) * A + g : -1, h < Y - 1 ? (h + 1) * A + g : -1, h * A + (g + 1) % A, h * A + (g + A - 1) % A].filter((i) => i >= 0); for (let it = 0; it < 90; it++) for (let h = 0; h < Y; h++) for (let g = 0; g < A; g++) { const i = h * A + g; if (biet[i]) continue; let s = 0, k = 0; for (const j of o4(h, g)) if (R[j]) { s += R[j]; k++; } if (k) R[i] = s / k; }
  const E = R.map((_, i) => { const h = Math.floor(i / A), g = i % A; let v = R[i]; for (const j of o4(h, g)) { v = Math.min(v, R[j]); for (const k of o4(Math.floor(j / A), j % A)) v = Math.min(v, R[k]); } return v; }); let S = E.slice(); for (let it = 0; it < 3; it++) { const p = S.slice(); for (let i = 0; i < p.length; i++) { const l = o4(Math.floor(i / A), i % A); let s = 0; for (const j of l) s += p[j]; S[i] = Math.min(E[i], 0.5 * p[i] + 0.5 * s / l.length); } }
  // trọng số: trung bình bốn đỉnh vải gần nhất, chỉ giữ xương thân (đỉnh gần nách không được kéo theo tay)
  const SI = geo.attributes.skinIndex, SW = geo.attributes.skinWeight, uv = []; { const thua = Math.max(1, Math.floor(ung.length / 900)); for (let k = 0; k < ung.length; k += thua) { let w = 0; for (let e = 0; e < 4; e++) if (than.xuong.has(SI.getComponent(ung[k], e))) w += SW.getComponent(ung[k], e); if (w > 0.55) uv.push(ung[k]); } } if (uv.length < 8) return null;
  const dinhMoi = ranh.slice(0, A * Y), X = new Float32Array(A * Y * 3), W = []; for (let h = 0; h < Y; h++) for (let g = 0; g < A; g++) { const i = h * A + g, u = g / A * 2 * Math.PI, y = dinh[g] + (LOT_DAY - dinh[g]) * (h / (Y - 1)) ** 1.25, f9 = Math.min(1, Math.max(0, (dinh[g] - y) / 72)), r = Math.max(20, Math.min(S[i] - 6, 57 + (Math.max(57, S[i] - 6) - 57) * f9 * (2 - f9))) /* miệng ống ôm vào cổ, xuôi dần thành vai */, x = r * Math.sin(u), z = truc(y) + r * Math.cos(u); X[i * 3] = x; X[i * 3 + 1] = y; X[i * 3 + 2] = z;
    const gan = []; for (const j of uv) { const d = (V[j * 3] - x) ** 2 + (V[j * 3 + 1] - y) ** 2 + (V[j * 3 + 2] - z) ** 2; if (gan.length < 4) { gan.push([d, j]); gan.sort((p, q) => p[0] - q[0]); } else if (d < gan[3][0]) { gan[3] = [d, j]; gan.sort((p, q) => p[0] - q[0]); } } const M = new Map(); for (const [d, j] of gan) for (let e = 0; e < 4; e++) { const b = SI.getComponent(j, e), w = SW.getComponent(j, e) / (d + 40); if (w && than.xuong.has(b)) M.set(b, (M.get(b) || 0) + w); } const l = [...M].sort((p, q) => q[1] - p[1]).slice(0, 4), tg = l.reduce((p, e) => p + e[1], 0) || 1; W.push(l.map(([b, w]) => [b, w / tg])); }
  const tam = []; for (let h = 0; h < Y - 1; h++) for (let g = 0; g < A; g++) { const a = dinhMoi[h * A + g], b = dinhMoi[h * A + (g + 1) % A], c = dinhMoi[(h + 1) * A + g], d = dinhMoi[(h + 1) * A + (g + 1) % A]; tam.push(a, c, b, b, c, d); }
  const nor = new Float32Array(X.length); for (let h = 0; h < Y; h++) for (let g = 0; g < A; g++) { const i = (h * A + g) * 3, p = (h * A + (g + 1) % A) * 3, q = (h * A + (g + A - 1) % A) * 3, r = (Math.min(Y - 1, h + 1) * A + g) * 3, s = (Math.max(0, h - 1) * A + g) * 3, ax = X[r] - X[s], ay = X[r + 1] - X[s + 1], az = X[r + 2] - X[s + 2], bx = X[p] - X[q], by = X[p + 1] - X[q + 1], bz = X[p + 2] - X[q + 2], x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx, k = Math.hypot(x, y, z) || 1; nor[i] = x / k; nor[i + 1] = y / k; nor[i + 2] = z / k; }
  return { dinh: dinhMoi, X, W, tam, nor };
}

/** khung: ma trận khuôn đầu (mét) → toạ độ thuộc tính position của lưới này. vo: vỏ ngoài của đầu mới (nguoi-tho.js). */
export function catDau(geo, id, B, khung, vo, than = null) {
  const co = kho.get(geo); if (co !== undefined) return co;
  const t0 = performance.now(), N = nhanCua(geo, id, B); if (!N) { kho.set(geo, null); catStats.lech++; return null; }
  const ix = geo.index, P = geo.attributes.position, n = P.count, m = N.length, giu = [];
  const da = new Int8Array(n), mu = new Uint8Array(n);
  // Lưới xa: tam giác giản lược có khi vắt qua hai mảnh UV nên tra nhầm nhãn (vệt áo dính trên mặt, lỗ thủng trên thân) → soát lại theo vị trí trong khung đầu
  const xa = m < 9500 && geo.attributes.uv, rach = xa && luoiRach(geo) /* chỉ lưới rách UV mới tra nhầm nhãn: soát cả lưới lành thì khoét thủng mũ sắt của lính */, V = new Float32Array(n * 3), cv = new THREE.Vector3(), Fm = khung.clone().invert().premultiply(new THREE.Matrix4().makeScale(1000, 1000, 1000)), NL = Uint8Array.from(N), I = ix.array;
  for (let i = 0; i < n; i++) cv.fromBufferAttribute(P, i).applyMatrix4(Fm).toArray(V, i * 3); // toạ độ đỉnh trong khung đầu (mm)
  const cx = new Float32Array(m), cy = new Float32Array(m), cz = new Float32Array(m);
  for (let t = 0; t < m; t++) {
    const a = I[t * 3] * 3, b = I[t * 3 + 1] * 3, c = I[t * 3 + 2] * 3, x = cx[t] = (V[a] + V[b] + V[c]) / 3, y = cy[t] = (V[a + 1] + V[b + 1] + V[c + 1]) / 3, z = cz[t] = (V[a + 2] + V[b + 2] + V[c + 2]) / 3; if (!rach) continue; const l = NL[t], R = Math.hypot(x, z + 70);
    if (l === 2 && (y < -190 || R > 270)) { NL[t] = 0; catStats.soat++; } else if (l !== 2 && l !== 4 && y > (z > -30 ? -90 : z > -95 ? -72 : -24) && R < 118 && (l !== 3 || (y < 40 && z > -40 && Math.abs(x) < 62))) { NL[t] = 2; catStats.soat++; }
  }
  if (B.nguc && B.cu) for (let t = 0; t < m; t++) { // ngực trần có râu dài: mặt dưới của râu cũ quay VÀO trục cổ nhưng cùng màu da nên lọt nhãn «da giữ» → da ngực thật luôn quay ra
    if (NL[t] > 1 || cy[t] > -92 || cy[t] < -218 || Math.abs(cx[t]) > 84) continue; const rz = cz[t] - trucCo(cy[t]); if (rz < 8 || Math.hypot(cx[t], rz) > 112) continue;
    const a = I[t * 3] * 3, b = I[t * 3 + 1] * 3, c = I[t * 3 + 2] * 3, ux = V[b] - V[a], uy = V[b + 1] - V[a + 1], uz = V[b + 2] - V[a + 2], wx = V[c] - V[a], wy = V[c + 1] - V[a + 1], wz = V[c + 2] - V[a + 2]; if ((uy * wz - uz * wy) * cx[t] + (ux * wy - uy * wx) * rz < 0) { NL[t] = 4; catStats.rauCu++; }
  }
  const ghep = gom(I, m, n, V, NL, !!B.cu); if (B.cu) locTocRoi(I, m, n, V, NL, ghep); // hàn đỉnh trùng chỗ quanh đầu, bỏ mảnh rời nhỏ
  { const nD = new Uint8Array(n), vm = new Uint8Array(n); for (let t = 0; t < m; t++) if (NL[t] === 1) for (let e = 0; e < 3; e++) nD[I[t * 3 + e]] = 1; else if (NL[t] === 3) for (let e = 0; e < 3; e++) vm[ghep[I[t * 3 + e]]] = 1;
    if (B.boc) for (let t = 0; t < m; t++) if (NL[t] === 2 && cy[t] > 8 && cz[t] > -95 && [0, 1, 2].filter((e) => vm[ghep[I[t * 3 + e]]]).length > (cy[t] > 34 ? 0 : 1)) { NL[t] = 6; catStats.mep++; for (let e = 0; e < 3; e++) { const i = I[t * 3 + e]; da[i] = -64; if (!mu[i]) mu[i] = vm[ghep[i]] ? 1 : 2; } } // 2: đỉnh ngoài mũ → chìm vào trong da, mép dưới của dải viền không lộ ra trán
    if (B.co) { // cổ áo: tam giác nào có phần nằm dưới đường viền đã đo thì giữ; surface.js cắt đúng theo đường đó
      const s = new Float32Array(n).fill(NaN), R = new Float32Array(n), tren = (i) => { if (s[i] !== s[i]) { const x = V[i * 3], y = V[i * 3 + 1], z = V[i * 3 + 2] - trucCo(y); R[i] = Math.hypot(x, z); s[i] = y - vienCo(B.co, x, z); } return s[i]; };
      const kd = B.nguc || B.giu, T = B.rc && !kd && !xa && bangCo(B), lot = new Float32Array(n).fill(NaN), sau = (i) => { if (lot[i] !== lot[i]) { const q = T.vai(V[i * 3], V[i * 3 + 2] - trucCo(V[i * 3 + 1]), -2); lot[i] = q ? R[i] - q : 9; } return lot[i]; }; // < 0: nằm trong mặt vải ở mép cổ
      for (let t = 0; t < m; t++) { const l = NL[t]; if (l > 2 || cy[t] > -44 || cy[t] < -236) continue; const a = I[t * 3], b = I[t * 3 + 1], c = I[t * 3 + 2], p = tren(a), q = tren(b), r = tren(c), lo = Math.min(p, q, r), hi = Math.max(p, q, r), bk = Math.max(R[a], R[b], R[c]); if (bk > 150) continue; if (B.giu && !B.nguc && l) { const g = Math.abs(Math.atan2(cx[t], cz[t] - trucCo(cy[t]))); if (g > 2.02 || (g > 0.87 ? bk > 70 && cy[t] > -205 : lo > -6 && bk > 64)) { NL[t] = 2; catStats.soat++; continue; } } /* cổ áo kín: da gáy cũ, vạt tóc cũ rủ lên vai (từng bị nhuộm thành da), gầm cằm cũ → bỏ hẳn */ if (T && hi > -40 && (lo > 0 ? Math.max(sau(a), sau(b), sau(c)) < 1 : (sau(a) + sau(b) + sau(c)) / 3 < -3.5 && Math.min(sau(a), sau(b), sau(c)) < -6)) { NL[t] = 2; catStats.lot++; continue; }
        if (l === 2) { if (lo > (kd ? 4.6 : 0) || bk > 118) continue; NL[t] = 5; } else if (lo > 0) { if ((bk < 86 || (l === 0 && cz[t] > -10 && bk < 132 && lo > 3)) && (l === 1 || cy[t] < -62) && !B.nguc) { NL[t] = 2; catStats.soat++; } continue; } else if (hi < 0 || (l === 0 && bk > 100)) continue;
        if (l === 1 && kd) continue; if (kd) { if (l === 2) for (const i of [a, b, c]) if (da[i] >= 0) da[i] = 127; continue; } /* dải da cũ sát áo: giữ, nhuộm, phai dần lên trên */ catStats.mep++; for (const i of [a, b, c]) { da[i] = -127; nD[i] = 2; } } }
    if (B.cu) { const bo = new Uint8Array(n); for (let t = 0; t < m; t++) if (NL[t] === 2 || NL[t] === 4) for (let e = 0; e < 3; e++) bo[ghep[I[t * 3 + e]]] = 1; for (let t = 0; t < m; t++) if (NL[t] === 0 && cy[t] > -620) for (let e = 0; e < 3; e++) if (bo[ghep[I[t * 3 + e]]]) { for (let k = 0; k < 3; k++) { const i = I[t * 3 + k]; if (!nD[i]) da[i] = -127; } break; } } } // người tóc dài: vải sát mảng tóc vừa bỏ cũng soát từng điểm ảnh
  if (B.co) locManh(I, m, n, V, NL, ghep);
  const va = B.va && !xa ? vaAo(I, m, n, V, NL, ghep) : null; if (va) { for (const t of va.tam) NL[t] = 7; catStats.vaAo += va.tam.length; } // 7: miếng vá áo
  for (let t = 0; t < m; t++) {
    const l = NL[t]; if (l === 2 || l === 4) { catStats.bo++; continue; }
    for (let e = 0; e < 3; e++) { const i = I[t * 3 + e]; giu.push(i); if (l === 1) { if (da[i] >= 0) da[i] = 127; } else if (l === 3) mu[i] = 1; }
  }
  let lot = null; if (B.lot && than) { const dung = new Uint8Array(n); for (const i of giu) dung[i] = 1; const ranh = []; for (let i = 0; i < n; i++) if (!dung[i]) ranh.push(i); lot = lotThan(I, m, V, NL, geo, B, than, ranh); if (lot) { for (const i of lot.tam) giu.push(i); catStats.lotAo += lot.tam.length / 3; } }
  catStats.giu += giu.length / 3;
  const g = new THREE.BufferGeometry(); for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]);
  // Morph mặt cũ (12 dáng mặt của facegen) chỉ đụng vùng vừa bỏ → không mang theo: hero_f khỏi tải ảnh morph 18,5 MB. Bản sửa váy lúc ngồi (corrIdx) thì giữ.
  if (geo.userData.corrIdx !== undefined) { for (const k in geo.morphAttributes) g.morphAttributes[k] = geo.morphAttributes[k]; g.morphTargetsRelative = geo.morphTargetsRelative; }
  g.setIndex(new THREE.BufferAttribute(n > 65535 ? new Uint32Array(giu) : new Uint16Array(giu), 1)); const D4 = new Int16Array(n * 4), k16 = (x) => Math.round(Math.max(-1, Math.min(1, x)) * 32767); for (let i = 0; i < n; i++) { if (!da[i]) continue; D4[i * 4] = k16(da[i] / 127); for (let e = 0; e < 3; e++) D4[i * 4 + 1 + e] = k16(V[i * 3 + e] / 300); } for (let t = 0; t < giu.length; t += 3) if (da[giu[t]] || da[giu[t + 1]] || da[giu[t + 2]]) for (let e = 0; e < 3; e++) { const i = giu[t + e]; if (!da[i]) for (let k = 0; k < 3; k++) D4[i * 4 + 1 + k] = k16(V[i * 3 + k] / 300); } // đỉnh kề cũng cần vị trí để nội suy đúng
  if (va) for (const t of va.tam) for (let e = 0; e < 3; e++) { const i = I[t * 3 + e]; D4[i * 4] = -32767; D4[i * 4 + 2] = 32767; } // cờ vá: y nghỉ = +300 mm, không đỉnh thật nào cao thế
  if (lot) for (const i of lot.dinh) { D4[i * 4] = -32767; D4[i * 4 + 1] = D4[i * 4 + 3] = 0; D4[i * 4 + 2] = 32767; }
  g.setAttribute('aDa', new THREE.BufferAttribute(D4, 4, true));
  if (va || lot || (mu.includes(1) && (B.doi || B.boc))) { // vị trí riêng: dời đồ cài, đẩy mũ và băng đầu ra ngoài tóc
    const Q = new Float32Array(n * 3), v = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      v.fromBufferAttribute(P, i);
      const q9 = va?.X.get(ghep[i]); if (q9 && va.goc.get(ghep[i]) !== ghep[i]) v.fromArray(q9).multiplyScalar(0.001).applyMatrix4(khung); else if (mu[i]) {
        v.fromArray(V, i * 3); // mm, hệ khuôn đầu
        if (B.doi && mu[i] === 1) v.set(v.x + B.doi[0], v.y + B.doi[1], v.z + B.doi[2]);
        if (B.boc && vo) { const [tx, ty, tz] = VO.tam, x = v.x - tx, y = v.y - ty, z = v.z - tz, r = Math.hypot(x, y, z), R = banKinhVo(vo, x, y, z, r) + (mu[i] === 2 ? -3 : B.boc); if (mu[i] === 2 ? r > R : r < R && r > R - 26) { const k = R / r; v.set(tx + x * k, ty + y * k, tz + z * k); catStats.doi++; } }
        v.multiplyScalar(0.001).applyMatrix4(khung);
      }
      Q[i * 3] = v.x; Q[i * 3 + 1] = v.y; Q[i * 3 + 2] = v.z;
    }
    if (lot) for (let k = 0; k < lot.dinh.length; k++) v.fromArray(lot.X, k * 3).multiplyScalar(0.001).applyMatrix4(khung).toArray(Q, lot.dinh[k] * 3);
    g.setAttribute('position', new THREE.BufferAttribute(Q, 3));
    if (va) { for (const k of ['skinIndex', 'skinWeight', 'normal']) { const a = geo.attributes[k]; if (!a) continue; const c = a.clone(); for (let i = 0; i < n; i++) { const j = va.goc.get(ghep[i]); if (j === undefined || j === ghep[i]) continue; for (let e = 0; e < a.itemSize; e++) c.setComponent(i, e, a.getComponent(j, e)); } g.setAttribute(k, c); } }
    if (lot) { const chep = (k) => { let a = g.attributes[k]; if (a === geo.attributes[k]) g.setAttribute(k, a = a.clone()); return a; }, si = chep('skinIndex'), sw = chep('skinWeight'), no = geo.attributes.normal && chep('normal'); for (let k = 0; k < lot.dinh.length; k++) { const i = lot.dinh[k]; for (let e = 0; e < 4; e++) { const w = lot.W[k][e]; si.setComponent(i, e, w ? w[0] : 0); sw.setComponent(i, e, w ? w[1] : 0); } if (no) { v.fromArray(lot.nor, k * 3).transformDirection(khung); no.setXYZ(i, v.x, v.y, v.z); } } }
  }
  g.boundingBox = geo.boundingBox; g.boundingSphere = geo.boundingSphere; g.userData = { ...geo.userData };
  kho.set(geo, g); nguon.set(g, geo); catStats.luoi++; catStats.ms += performance.now() - t0; return g;
}
