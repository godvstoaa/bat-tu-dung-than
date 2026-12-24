// ============================================================================
//  QUANG HỌC › CẮT ĐẦU CŨ: từ lưới gốc của nhân vật làm ra một lưới «không đầu» dùng chung thuộc tính đỉnh với lưới gốc (chỉ thêm chỉ số mới,
//  một cờ da, và vị trí nếu phải dời mũ). Lưới gốc không bị sửa: nhân vật ở xa, máy yếu, cảnh khác vẫn dùng nó.
//  Nhãn từng tam giác tra theo tâm UV trong bản đồ nướng sẵn (nguoi-nhan.js); lưới xa không mang UV thì theo số thứ tự tam giác.
//  Nhãn: 0 vải · 1 da giữ lại (tay, ngực) · 2 bỏ (mặt, tóc, râu, cổ trên) · 3 mũ, đồ cài · 4 tóc, râu dài cũ (bỏ: tóc mới phủ đúng dáng cũ, đo trong nguoi-nhan.js › cu)
//  Cổ áo: cắt theo ĐƯỜNG CONG đo sẵn quanh cổ (nguoi-nhan.js › co), từng điểm ảnh, trong surface.js: aDa = (cờ, vị trí nghỉ trong khung đầu / 300 · 700 · 300 mm). Cờ −1 cổ áo · −0,5 mép mũ (theo màu da cũ) · +1 da cũ giữ lại, nhuộm theo da mặt mới.
//  Mảnh rời nhỏ quanh đầu (tam giác tra nhầm nhãn, treo lơ lửng) bị lọc theo diện tích.
// ============================================================================
import * as THREE from 'three';
import { VO } from './nguoi-tho.js';
import { trucCo, vienCo, bangCo } from './nguoi-dau.js';
import { luoiRach } from './nguoi-xa.js';
import { suaPhap } from './nguoi-min.js';
import { mepCo, vongMep, doVong, detLo, xuongMay, gotMep, nepAo } from './nguoi-may.js';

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
/**
 * Lưới thân CÒN đầu cũ: bỏ 12 khuôn nét mặt (facegen). Có đầu mới rồi thì đầu cũ chỉ hiện khi cao dưới 10–17 điểm ảnh hoặc vài nhịp đầu, không ai thấy nét mặt. Còn mang khuôn thì cùng một thân phải có HAI
 * chương trình đồ hoạ, trước và sau khi cắt (đo 24/12: 16 giây CPU biên dịch thừa), mỗi đỉnh đọc thêm 24 ô ảnh khuôn. Hình mới dùng chung mọi thuộc tính với hình gốc. Dáng chỉnh áo lúc ngồi (corrIdx) giữ nguyên.
 */
const tron = new WeakMap();
export function boKhuon(m) {
  const g = m.geometry; if (!g.morphAttributes.position || g.userData.corrIdx !== undefined || nguon.has(g)) return; let k = tron.get(g);
  if (!k) { k = new THREE.BufferGeometry(); for (const t in g.attributes) k.setAttribute(t, g.attributes[t]); k.setIndex(g.index); for (const x of g.groups) k.addGroup(x.start, x.count, x.materialIndex); k.boundingBox = g.boundingBox; k.boundingSphere = g.boundingSphere; k.userData = { ...g.userData }; tron.set(g, k); catStats.tron++; }
  m.geometry = k;
}
/** Bản đã cắt, bỏ luôn đồ cài đúc liền trong mô hình (khăn buộc búi của lái buôn, băng đầu của thư sinh): dùng khi NPC đội thêm mũ, không thì khăn chọc xuyên qua mũ. Không có đồ cài thì trả chính nó. */
const boMu = new WeakMap(), chiMu = new WeakMap();
export function khongDoCai(g) { const ix = chiMu.get(g); if (!ix) return g; let k = boMu.get(g); if (!k) { k = new THREE.BufferGeometry(); for (const t in g.attributes) k.setAttribute(t, g.attributes[t]); for (const t in g.morphAttributes) k.morphAttributes[t] = g.morphAttributes[t]; k.morphTargetsRelative = g.morphTargetsRelative; k.setIndex(new THREE.BufferAttribute(ix, 1)); k.boundingBox = g.boundingBox; k.boundingSphere = g.boundingSphere; k.userData = { ...g.userData }; boMu.set(g, k); nguon.set(k, nguon.get(g)); } return k; }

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

/** Đỉnh nào là vải, cho phép nhuộm áo (chunks.js › NHUOM): aVai.x = 1 vải · 0,75 đỉnh chung của vải và thứ khác · 0,5 da, tóc, mũ. Ghi thẳng vào LƯỚI GỐC (lưới cắt dùng chung thuộc tính) để người ở xa, còn đầu cũ, cũng nhuộm đúng chỗ. */
const daXetVai = new WeakSet();
export const coVai = (g) => daXetVai.has(g);
export function ganVai(geo, id, B, N = nhanCua(geo, id, B), xuong = null) {
  if (daXetVai.has(geo)) return false; daXetVai.add(geo); if (!N) return false; const n = geo.attributes.position.count, I = geo.index.array, c = new Uint8Array(n), A = new Uint8Array(n * 4);
  let ban = null; if (B.dep && xuong) { const S = geo.attributes.skinIndex, W = geo.attributes.skinWeight, X = new Set(xuong.flatMap((b, i) => (/foot|toe/i.test(b.name) ? [i] : []))); ban = (i) => { let w = 0; for (let e = 0; e < 4; e++) if (X.has(S.getComponent(i, e))) w += W.getComponent(i, e); return w > 0.5; }; } // dep: dép rơm cùng sắc với áo, không phải vải áo
  for (let t = 0; t < N.length; t++) { const b = N[t] === 0 && !(ban && ban(I[t * 3]) && ban(I[t * 3 + 1]) && ban(I[t * 3 + 2])) ? 1 : 2; c[I[t * 3]] |= b; c[I[t * 3 + 1]] |= b; c[I[t * 3 + 2]] |= b; }
  for (let i = 0; i < n; i++) A[i * 4] = c[i] === 1 ? 255 : c[i] === 3 ? 191 : 128;
  geo.setAttribute('aVai', new THREE.BufferAttribute(A, 4, true)); catStats.vai++; return true;
}

export const catStats = { tron: 0, vai: 0, luoi: 0, ms: 0, bo: 0, giu: 0, doi: 0, lech: 0, soat: 0, manh: 0, mep: 0, va: 0, lot: 0, vaAo: 0, lotAo: 0, tocRoi: 0, rauCu: 0, vaHong: 0, det: 0, detTam: 0 };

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
  const tr = [], mep = [], so = new Int32Array(n), Q = new Float64Array(hang.length * 3); hang.forEach((i, h) => { so[i] = h; Q.set(X.get(i), h * 3); (gan[i] === 2 ? tr : mep).push(h); }); const dau = new Int32Array(tr.length + 1), ke = []; tr.forEach((h, k) => { for (const j of lg.get(hang[h])) ke.push(so[j] * 3); dau[k + 1] = ke.length; }); const K = Int32Array.from(ke);
  for (let it = 0; it < 260; it++) for (let k = 0; k < tr.length; k++) { const p = tr[k] * 3, a = dau[k], b = dau[k + 1]; let x = 0, y = 0, z = 0; for (let e = a; e < b; e++) { const j = K[e]; x += Q[j]; y += Q[j + 1]; z += Q[j + 2]; } const c = b - a, w = 1.5; Q[p] += (x / c - Q[p]) * w; Q[p + 1] += (y / c - Q[p + 1]) * w; Q[p + 2] += (z / c - Q[p + 2]) * w; }
  for (const h of tr) { const p = h * 3; let d = 1e18, b = -1; for (const j of mep) { const q = j * 3, e = (Q[q] - Q[p]) ** 2 + (Q[q + 1] - Q[p + 1]) ** 2 + (Q[q + 2] - Q[p + 2]) ** 2; if (e < d) { d = e; b = j; } } if (b >= 0) goc.set(hang[h], hang[b]); X.set(hang[h], [Q[p], Q[p + 1], Q[p + 2]]); }
  for (let t = 0; t < m; t++) if (NL[t] === 4 && [0, 1, 2].every((e) => X.has(rep[I[t * 3 + e]]))) { const [a, b, c] = [0, 1, 2].map((e) => X.get(rep[I[t * 3 + e]])), ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], wx = c[0] - a[0], wy = c[1] - a[1], wz = c[2] - a[2]; if (Math.hypot(uy * wz - uz * wy, uz * wx - ux * wz, ux * wy - uy * wx) > 0.5) tam.push(t); }
  return tam.length ? { tam, X, goc, gan } : null;
}

/** Mảng vải sạch trên lưng áo: tam giác vải mà cả ô 48 × 48 mm quanh nó vẫn là vải và cùng một phép vị trí → UV (đối chiếu với các tam giác lân cận). Trả { u, v, a, b, c, d }: UV của tâm và của 1 mm theo x, y. */
function mauVai(I, m, V, NL, uv, laVai, [ox, oy1, oy0] = [85, -125, -400]) {
  const ds = []; for (let t = 0; t < m; t++) { if (NL[t] !== 0) continue; const [A, B, C] = [0, 1, 2].map((e) => { const i = I[t * 3 + e]; return [V[i * 3], V[i * 3 + 1], V[i * 3 + 2], uv.getX(i), uv.getY(i)]; }), x = (A[0] + B[0] + C[0]) / 3, y = (A[1] + B[1] + C[1]) / 3, z = (A[2] + B[2] + C[2]) / 3; if (z > -95 || Math.abs(x) > ox || y > oy1 || y < oy0) continue;
    const de = (B[0] - A[0]) * (C[1] - A[1]) - (C[0] - A[0]) * (B[1] - A[1]); if (Math.abs(de) < 3) continue; const g = (k) => [((B[k] - A[k]) * (C[1] - A[1]) - (C[k] - A[k]) * (B[1] - A[1])) / de, ((C[k] - A[k]) * (B[0] - A[0]) - (B[k] - A[k]) * (C[0] - A[0])) / de], [a, b] = g(3), [c, d] = g(4); ds.push({ x, y, u: (A[3] + B[3] + C[3]) / 3, v: (A[4] + B[4] + C[4]) / 3, a, b, c, d }); }
  let tot = null, diem = 1e9; const buoc = Math.max(1, Math.floor(ds.length / 260)); for (let k = 0; k < ds.length; k += buoc) { const e = ds[k]; let sach = true; for (let i = -2; i <= 2 && sach; i++) for (let j = -2; j <= 2; j++) if (!laVai(e.u + e.a * i * 13 + e.b * j * 13, e.v + e.c * i * 13 + e.d * j * 13)) { sach = false; break; } if (!sach) continue;
    let q = 0, n = 0; for (let h = 0; h < ds.length; h += 1 + (buoc >> 1)) { const o = ds[h], dx = o.x - e.x, dy = o.y - e.y; if (Math.abs(dx) > 28 || Math.abs(dy) > 28) continue; q += Math.hypot(e.u + e.a * dx + e.b * dy - o.u, e.v + e.c * dx + e.d * dy - o.v); n++; } if (n < 4) continue; q = q / n / Math.hypot(e.a, e.b, e.c, e.d); if (q < diem) { diem = q; tot = e; } }
  return tot && diem < 40 ? tot : null;
}
/** Miếng vá áo mặc đỉnh riêng (đỉnh bỏ không của tóc cũ): dùng chung đỉnh với vải thì cờ của miếng vá lan sang tam giác vải kề bên, shader cắt cổ áo khoét thành một khe đen.
 *  Ảnh vải: trải mảng vải sạch của lưng áo lên miếng vá, gấp qua gấp lại trong ±24 mm nên không bao giờ ra khỏi mảng. Trả { dinh, tu, X, UV, F, tam } hoặc null khi thiếu đỉnh / không có mảng sạch. */
function mayVa(I, m, V, NL, rep, uv, va, ranh, laVai, o) {
  const tu = [...new Set(va.tam.flatMap((t) => [rep[I[t * 3]], rep[I[t * 3 + 1]], rep[I[t * 3 + 2]]]))], M = uv && ranh.length >= tu.length ? mauVai(I, m, V, NL, uv, laVai, o) : null; if (!M) return null;
  const moi = new Map(tu.map((i, k) => [i, ranh[k]])), F = new Map(tu.map((i) => [i, [0, 0, 0]])), tam = [], gap = (x) => { const p = ((x / 24) % 4 + 4) % 4; return 24 * (p < 1 ? p : p < 3 ? 2 - p : p - 4); };
  for (const t of va.tam) { const r = [0, 1, 2].map((e) => rep[I[t * 3 + e]]), [a, b, c] = r.map((i) => va.X.get(i)), ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], wx = c[0] - a[0], wy = c[1] - a[1], wz = c[2] - a[2]; for (const i of r) { const l = F.get(i); l[0] += uy * wz - uz * wy; l[1] += uz * wx - ux * wz; l[2] += ux * wy - uy * wx; tam.push(moi.get(i)); } }
  return { dinh: tu.map((i) => moi.get(i)), tu, X: tu.map((i) => va.X.get(i)), UV: tu.map((i) => { const [x, y] = va.X.get(i), p = gap(x), q = gap(y); return [M.u + M.a * p + M.b * q, M.v + M.c * p + M.d * q]; }), goc: tu.map((i) => va.goc.get(i)), F, gan: va.gan, tam };
}

/** Người tóc dài: mảng tóc cũ mang nhầm nhãn áo, rời hẳn khỏi thân và giáp phần tóc vừa bỏ → bỏ nốt (từng treo thành vảy nâu sau lưng npc_nu). */
function locTocRoi(I, m, n, V, NL, rep) {
  const cha = new Int32Array(n), tim = (i) => { while (cha[i] !== i) i = cha[i] = cha[cha[i]]; return i; }, bo = new Uint8Array(n), S = new Map(); for (let i = 0; i < n; i++) cha[i] = i;
  for (let t = 0; t < m; t++) { const a = rep[I[t * 3]], b = rep[I[t * 3 + 1]], c = rep[I[t * 3 + 2]]; if (NL[t] === 2 || NL[t] === 4) { bo[a] = bo[b] = bo[c] = 1; continue; } const r = tim(a); cha[tim(b)] = r; cha[tim(c)] = r; }
  for (let t = 0; t < m; t++) { if (NL[t] !== 0) continue; const a = I[t * 3] * 3, b = I[t * 3 + 1] * 3, c = I[t * 3 + 2] * 3, r = tim(rep[I[t * 3]]), ux = V[b] - V[a], uy = V[b + 1] - V[a + 1], uz = V[b + 2] - V[a + 2], wx = V[c] - V[a], wy = V[c + 1] - V[a + 1], wz = V[c + 2] - V[a + 2]; let s = S.get(r); if (!s) S.set(r, s = { s: 0, giap: 0, t: [], y: -1e9 }); s.s += 0.5 * Math.hypot(uy * wz - uz * wy, uz * wx - ux * wz, ux * wy - uy * wx); s.t.push(t); s.y = Math.max(s.y, V[a + 1]); for (let e = 0; e < 3; e++) if (bo[rep[I[t * 3 + e]]]) s.giap++; }
  for (const s of S.values()) if (s.s < 60000 && s.giap > s.t.length * 0.3) { for (const t of s.t) NL[t] = 4; catStats.tocRoi += s.t.length; }
}

const LOT_A = 36, LOT_Y = 15, LOT_DAY = -470, DV = [300, 700, 300];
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
  const o4 = (h, g) => [h > 0 ? (h - 1) * A + g : -1, h < Y - 1 ? (h + 1) * A + g : -1, h * A + (g + 1) % A, h * A + (g + A - 1) % A].filter((i) => i >= 0); const thieu = []; for (let i = 0; i < A * Y; i++) if (!biet[i]) thieu.push([i, o4(Math.floor(i / A), i % A)]); for (let it = 0; it < 90; it++) for (const [i, l] of thieu) { let s = 0, k = 0; for (const j of l) if (R[j]) { s += R[j]; k++; } if (k) R[i] = s / k; }
  const E = R.map((_, i) => { const h = Math.floor(i / A), g = i % A; let v = R[i]; for (const j of o4(h, g)) { v = Math.min(v, R[j]); for (const k of o4(Math.floor(j / A), j % A)) v = Math.min(v, R[k]); } return v; }); let S = E.slice(); for (let it = 0; it < 3; it++) { const p = S.slice(); for (let i = 0; i < p.length; i++) { const l = o4(Math.floor(i / A), i % A); let s = 0; for (const j of l) s += p[j]; S[i] = Math.min(E[i], 0.5 * p[i] + 0.5 * s / l.length); } }
  // trọng số: trung bình bốn đỉnh vải gần nhất, chỉ giữ xương thân (đỉnh gần nách không được kéo theo tay)
  const SI = geo.attributes.skinIndex, SW = geo.attributes.skinWeight, uv = []; { const thua = Math.max(1, Math.floor(ung.length / 900)); for (let k = 0; k < ung.length; k += thua) { let w = 0; for (let e = 0; e < 4; e++) if (than.xuong.has(SI.getComponent(ung[k], e))) w += SW.getComponent(ung[k], e); if (w > 0.55) uv.push(ung[k]); } } if (uv.length < 8) return null;
  const uX = Float64Array.from({ length: uv.length * 3 }, (_, k) => V[uv[Math.floor(k / 3)] * 3 + k % 3]), gD = new Float64Array(4), gJ = new Int32Array(4), dinhMoi = ranh.slice(0, A * Y), X = new Float32Array(A * Y * 3), W = []; for (let h = 0; h < Y; h++) for (let g = 0; g < A; g++) { const i = h * A + g, u = g / A * 2 * Math.PI, y = dinh[g] + (LOT_DAY - dinh[g]) * (h / (Y - 1)) ** 1.25, f9 = Math.min(1, Math.max(0, (dinh[g] - y) / 72)), r = Math.max(20, Math.min(S[i] - 6, 57 + (Math.max(57, S[i] - 6) - 57) * f9 * (2 - f9))) /* miệng ống ôm vào cổ, xuôi dần thành vai */, x = r * Math.sin(u), z = truc(y) + r * Math.cos(u); X[i * 3] = x; X[i * 3 + 1] = y; X[i * 3 + 2] = z;
    gD.fill(1e18); for (let q = 0; q < uv.length; q++) { const d = (uX[q * 3] - x) ** 2 + (uX[q * 3 + 1] - y) ** 2 + (uX[q * 3 + 2] - z) ** 2; if (d >= gD[3]) continue; let e = 3; while (e > 0 && gD[e - 1] > d) { gD[e] = gD[e - 1]; gJ[e] = gJ[e - 1]; e--; } gD[e] = d; gJ[e] = uv[q]; } const M = new Map(), gan = [0, 1, 2, 3].map((e) => [gD[e], gJ[e]]); for (const [d, j] of gan) for (let e = 0; e < 4; e++) { const b = SI.getComponent(j, e), w = SW.getComponent(j, e) / (d + 40); if (w && than.xuong.has(b)) M.set(b, (M.get(b) || 0) + w); } const l = [...M].sort((p, q) => q[1] - p[1]).slice(0, 4), tg = l.reduce((p, e) => p + e[1], 0) || 1; W.push(l.map(([b, w]) => [b, w / tg])); }
  const tam = []; for (let h = 0; h < Y - 1; h++) for (let g = 0; g < A; g++) { const a = dinhMoi[h * A + g], b = dinhMoi[h * A + (g + 1) % A], c = dinhMoi[(h + 1) * A + g], d = dinhMoi[(h + 1) * A + (g + 1) % A]; tam.push(a, c, b, b, c, d); }
  const nor = new Float32Array(X.length); for (let h = 0; h < Y; h++) for (let g = 0; g < A; g++) { const i = (h * A + g) * 3, p = (h * A + (g + 1) % A) * 3, q = (h * A + (g + A - 1) % A) * 3, r = (Math.min(Y - 1, h + 1) * A + g) * 3, s = (Math.max(0, h - 1) * A + g) * 3, ax = X[r] - X[s], ay = X[r + 1] - X[s + 1], az = X[r + 2] - X[s + 2], bx = X[p] - X[q], by = X[p + 1] - X[q + 1], bz = X[p + 2] - X[q + 2], x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx, k = Math.hypot(x, y, z) || 1; nor[i] = x / k; nor[i + 1] = y / k; nor[i + 2] = z / k; }
  return { dinh: dinhMoi, X, W, tam, nor };
}

/** khung: ma trận khuôn đầu (mét) → toạ độ thuộc tính position của lưới này. vo: vỏ ngoài của đầu mới (nguoi-tho.js). */
export function catDau(geo, id, B, khung, vo, than = null, chi = null, xuong = null) { // chi: Set chỉ số xương cánh tay, cẳng tay, chân (trừ bàn tay)
  const co = kho.get(geo); if (co !== undefined) return co;
  const t0 = performance.now(), N = nhanCua(geo, id, B); if (!N) { kho.set(geo, null); catStats.lech++; return null; }
  ganVai(geo, id, B, N, xuong); suaPhap(geo); const ix = geo.index, P = geo.attributes.position, n = P.count, m = N.length, giu = [];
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
  if (B.dai) for (let t = 0; t < m; t++) if (NL[t] === 4 && cy[t] > B.dai[0] && cy[t] < B.dai[1] && cz[t] > B.dai[2]) { NL[t] = 0; catStats.va++; } // đai lưng đen từng bị nướng nhầm nhãn tóc (npc_villager): trả lại
  if (B.vet) { const [x0, x1, y0, y1] = B.vet.da; for (let t = 0; t < m; t++) if (NL[t] === 1 && cx[t] > x0 && cx[t] < x1 && cy[t] > y0 && cy[t] < y1) NL[t] = 0; } // vải bị vẽ lem màu da nên từng nướng nhầm nhãn da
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
  if (B.va && !xa) for (let v = m > 15000 ? 2 : 1; v--;) { const bo = new Uint8Array(n), them = []; for (let t = 0; t < m; t++) if (NL[t] === 4) for (let e = 0; e < 3; e++) bo[ghep[I[t * 3 + e]]] = 1; for (let t = 0; t < m; t++) if (NL[t] === 0 && Math.abs(cx[t]) > (B.vaR ? B.vaR[0] : 38) && cy[t] > (B.vaR ? B.vaR[1] : -330) && (!B.vaR || cz[t] < B.vaR[2]) && (bo[ghep[I[t * 3]]] || bo[ghep[I[t * 3 + 1]]] || bo[ghep[I[t * 3 + 2]]])) them.push(t); for (const t of them) NL[t] = 4; } // vải giáp bím tóc cũ có ảnh nhoè lẫn tóc: bỏ thêm ~9 mm cho miếng vá bắt đầu từ vải sạch
  const det = []; if (B.det && than) { // áo dệt lại (nguoi-may.js)
    if (m > 9500) { const bo = new Uint8Array(n), them = []; for (let t = 0; t < m; t++) if (NL[t] === 4) for (let e = 0; e < 3; e++) bo[ghep[I[t * 3 + e]]] = 1; for (let t = 0; t < m; t++) if (NL[t] === 0 && cy[t] > -640 && (bo[ghep[I[t * 3]]] || bo[ghep[I[t * 3 + 1]]] || bo[ghep[I[t * 3 + 2]]])) them.push(t); for (const t of them) NL[t] = 4; }
    if (B.det.k === 1) for (let t = 0; t < m; t++) { if (NL[t] !== 0 || cz[t] < -40 || cy[t] < -566 || cy[t] > -90) continue; const q = Math.abs(cx[t]) - nepAo(cy[t]); if (q < -1.5) { if (cy[t] > -563) NL[t] = 4; continue; } if (cy[t] < -400 && cy[t] > -446 && q > 0 && q < 64 && cz[t] > 0 && cz[t] < 46) { NL[t] = 4; continue; } if (q > 40 || cy[t] > -404 || cz[t] < 15) continue;
      const a = I[t * 3] * 3, b = I[t * 3 + 1] * 3, c = I[t * 3 + 2] * 3, nz = (V[b] - V[a]) * (V[c + 1] - V[a + 1]) - (V[b + 1] - V[a + 1]) * (V[c] - V[a]), ny = (V[b + 2] - V[a + 2]) * (V[c] - V[a]) - (V[b] - V[a]) * (V[c + 2] - V[a + 2]), nx = (V[b + 1] - V[a + 1]) * (V[c + 2] - V[a + 2]) - (V[b + 2] - V[a + 2]) * (V[c + 1] - V[a + 1]); if (nz < 0.15 * Math.hypot(nx, ny, nz) || (q < 26 && cz[t] < 65 - (cy[t] + 460) * 0.33)) NL[t] = 4; } // mặt trong áo khoác và hai đầu đai cũ khuất sau nẹp: hở ra thành vụn sáng khi thân xoay
    if (B.det.k === 3) for (let t = 0; t < m; t++) { if (NL[t] === 2 || NL[t] === 4 || NL[t] === 3 || cy[t] < -260 || Math.hypot(cx[t], cz[t] + 84) > 132) continue; if (cy[t] - mepCo(B.det.mep, cx[t], cz[t]) > (NL[t] ? -B.det.sau : 3)) NL[t] = 4; } // ngực trần: da cũ rách nát quanh chòm râu (npc_lao), vệt tối vẽ sẵn ở hõm cổ (npc_ba) → bỏ hẳn tới mép vải, dệt một mặt liền
    for (const [x0, x1, y0, y1, z0] of B.det.cat || []) for (let t = 0; t < m; t++) if (NL[t] === 0 && cx[t] > x0 && cx[t] < x1 && cy[t] > y0 && cy[t] < y1 && cz[t] > z0) NL[t] = 4; // giữa hai nẹp áo khoác: bỏ đai và áo trong cũ (rách quanh chòm râu), dệt một mặt liền
    gotMep(I, m, NL, ghep, (t) => cy[t] > -640 && cy[t] < -60 && Math.abs(cx[t]) < 190 && (B.det.k !== 3 || cy[t] - mepCo(B.det.mep, cx[t], cz[t]) > -60), (l) => l !== 2 && l !== 4);
    { const cha = new Int32Array(n), tim = (i) => { while (cha[i] !== i) i = cha[i] = cha[cha[i]]; return i; }, S = new Map(); for (let i = 0; i < n; i++) cha[i] = i; const con = (t) => NL[t] !== 2 && NL[t] !== 4; for (let t = 0; t < m; t++) if (con(t)) { const r = tim(ghep[I[t * 3]]); cha[tim(ghep[I[t * 3 + 1]])] = r; cha[tim(ghep[I[t * 3 + 2]])] = r; } // vụn vải rời quanh lỗ: treo thành mảnh sáng trước áo mới
      for (let t = 0; t < m; t++) if (con(t)) { const a = I[t * 3] * 3, b = I[t * 3 + 1] * 3, c = I[t * 3 + 2] * 3, r = tim(ghep[I[t * 3]]), ux = V[b] - V[a], uy = V[b + 1] - V[a + 1], uz = V[b + 2] - V[a + 2], wx = V[c] - V[a], wy = V[c + 1] - V[a + 1], wz = V[c + 2] - V[a + 2]; let s = S.get(r); if (!s) S.set(r, s = { s: 0, t: [], trong: true }); s.s += 0.5 * Math.hypot(uy * wz - uz * wy, uz * wx - ux * wz, ux * wy - uy * wx); s.t.push(t); if (cy[t] < -640 || cy[t] > -60 || Math.abs(cx[t]) > 175 || NL[t] === 3 || (B.det.k === 3 && cy[t] - mepCo(B.det.mep, cx[t], cz[t]) < -40)) s.trong = false; /* npc_ba: cả thân áo là các mảnh rời → chỉ dọn quanh cổ áo */ } for (const s of S.values()) if (s.trong && s.s < 9000) { for (const t of s.t) NL[t] = 2; catStats.manh++; } }
    const T = than.truc, truc = (y) => { let k = 0; while (k < T.length - 2 && T[k + 1][0] > y) k++; const [y0, z0] = T[k], [y1, z1] = T[k + 1]; return z0 + (z1 - z0) * Math.min(1, Math.max(0, (y0 - y) / (y0 - y1 || 1))); };
    for (const L of vongMep(I, m, NL, ghep, (l) => l !== 2 && l !== 4)) { const q = doVong(V, L); if (L.length < 4 || q.s < 60 || q.y0 < -720 || q.y1 > (q.w ? -20 : -60) || (q.w && q.s < (B.det.vong ? 500 : 1000))) continue; det.push({ L, ...detLo(V, L, truc, q.w ? B.det.vong || true : false, m < 9500) }); }
    if (B.det.k & 1) { const M = det.flatMap((d) => d.L), laDa = new Uint8Array(n); if (B.det.k === 3) for (let t = 0; t < m; t++) if (NL[t] === 1 || NL[t] === 5) for (let e = 0; e < 3; e++) laDa[I[t * 3 + e]] = 1; const [r0, r1] = B.det.ve || [14, 32], h = [1e9, -1e9, 1e9, -1e9, 1e9, -1e9], Mx = new Float32Array(M.length * 3); M.forEach((j, k) => { for (let e = 0; e < 3; e++) { const v = Mx[k * 3 + e] = V[j * 3 + e]; h[e * 2] = Math.min(h[e * 2], v - r0 - r1); h[e * 2 + 1] = Math.max(h[e * 2 + 1], v + r0 + r1); } }); for (let i = 0; i < n; i++) { const x = V[i * 3], y = V[i * 3 + 1], z = V[i * 3 + 2]; if (y < -640 || y > -60 || laDa[i] || x < h[0] || x > h[1] || y < h[2] || y > h[3] || z < h[4] || z > h[5]) continue; let d = 1e9; for (let k = 0; k < Mx.length; k += 3) { const e = (Mx[k] - x) ** 2 + (Mx[k + 1] - y) ** 2 + (Mx[k + 2] - z) ** 2; if (e < d) d = e; } d = Math.sqrt(d); if (d < r0 + r1) da[i] = -Math.round(127 * Math.min(1, Math.max(0.05, 1 - (d - r0) / r1))); } } // vải quanh mép: hoạ tiết mới tan dần vào ảnh cũ
  }
  if (B.vet) { const laDa = new Uint8Array(n), [x0, x1, y0, y1] = B.vet.o; for (let t = 0; t < m; t++) if (NL[t] !== 0) for (let e = 0; e < 3; e++) laDa[I[t * 3 + e]] = 1; for (let i = 0; i < n; i++) if (!laDa[i] && !da[i] && V[i * 3] > x0 && V[i * 3] < x1 && V[i * 3 + 1] > y0 && V[i * 3 + 1] < y1) da[i] = -127; } // vết màu da vẽ lem trên vải trong ảnh gốc: surface.js nhận theo sắc rồi trả về màu vải
  const SI0 = geo.attributes.skinIndex, SW0 = geo.attributes.skinWeight, tayChan = (i) => { let b = 0; for (let e = 1; e < 4; e++) if (SW0.getComponent(i, e) > SW0.getComponent(i, b)) b = e; return chi.has(SI0.getComponent(i, b)); };
  let coMu = 0; const va = B.va && !xa ? vaAo(I, m, n, V, NL, ghep) : null; if (va) { for (const t of va.tam) NL[t] = 7; catStats.vaAo += va.tam.length; } // 7: miếng vá áo
  const giuKhong = []; for (let t = 0; t < m; t++) {
    const l = NL[t]; if (l === 2 || l === 4) { catStats.bo++; continue; } if (l === 7) continue; if (l === 3 || l === 6) coMu++; else giuKhong.push(I[t * 3], I[t * 3 + 1], I[t * 3 + 2]);
    for (let e = 0; e < 3; e++) { const i = I[t * 3 + e]; giu.push(i); if (l === 1) { if (da[i] >= 0 && da[i] < 112) da[i] = chi && SI0 && tayChan(i) ? 112 : 127; } else if (l === 3) mu[i] = 1; } // 112: cẳng tay, chân → surface.js lọc theo sắc da từng điểm ảnh (nhãn nướng theo tam giác, mép áo còn lẫn)
  }
  let vaM = null; if (va) { const dung = new Uint8Array(n), r = B.r, L = banDo.get(id), o1 = (x) => Math.min(r - 1, Math.max(0, Math.floor(x * r))); for (const i of giu) dung[i] = 1; const ranh = []; for (let i = 0; i < n && ranh.length < va.tam.length * 3 && ranh.length < n; i++) if (!dung[i]) ranh.push(i);
    vaM = mayVa(I, m, V, NL, ghep, geo.attributes.uv, va, ranh, (x, y) => !L || L[o1(y) * r + o1(x)] === 0, B.vaO); if (vaM) for (const i of vaM.tam) { giu.push(i); giuKhong.push(i); } else catStats.vaHong++; }
  let detM = null; if (det.length) { const dung = new Uint8Array(n); for (const i of giu) dung[i] = 1; const ranh = []; for (let i = 0; i < n; i++) if (!dung[i]) ranh.push(i); const can = det.reduce((a, d) => a + d.X.length + d.L.length, 0); if (can > ranh.length) { catStats.vaHong++; catStats.vaHongAi = `${id} ${m} tam giác: cần ${can} đỉnh, còn ${ranh.length}`; } else { let k = 0; const r = B.r, L = banDo.get(id), o1 = (x) => Math.min(r - 1, Math.max(0, Math.floor(x * r))), uv = geo.attributes.uv; detM = { mau: uv && !xa ? mauVai(I, m, V, NL, uv, (x, y) => !L || L[o1(y) * r + o1(x)] === 0, B.det.o) : null, D: [] }; for (const d of det) { const dinh = ranh.slice(k, k += d.X.length + d.L.length), tam = d.tam.map((i) => dinh[i]); detM.D.push({ ...d, goc: d.tam, dinh, tam }); for (const i of tam) { giu.push(i); giuKhong.push(i); } catStats.det++; catStats.detTam += tam.length / 3; } } }
  let lot = null; if (B.lot && than && !(detM && B.det.k)) { const dung = new Uint8Array(n); for (const i of giu) dung[i] = 1; const ranh = []; for (let i = 0; i < n; i++) if (!dung[i]) ranh.push(i); lot = lotThan(I, m, V, NL, geo, B, than, ranh); if (lot) { for (const i of lot.tam) { giu.push(i); giuKhong.push(i); } catStats.lotAo += lot.tam.length / 3; } }
  catStats.giu += giu.length / 3;
  const g = new THREE.BufferGeometry(); for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]);
  // Morph mặt cũ (12 dáng mặt của facegen) chỉ đụng vùng vừa bỏ → không mang theo: hero_f khỏi tải ảnh morph 18,5 MB. Bản sửa váy lúc ngồi (corrIdx) thì giữ.
  if (geo.userData.corrIdx !== undefined) { for (const k in geo.morphAttributes) g.morphAttributes[k] = geo.morphAttributes[k]; g.morphTargetsRelative = geo.morphTargetsRelative; }
  g.setIndex(new THREE.BufferAttribute(n > 65535 ? new Uint32Array(giu) : new Uint16Array(giu), 1)); const D4 = new Int16Array(n * 4), k16 = (x) => Math.round(Math.max(-1, Math.min(1, x)) * 32767); for (let i = 0; i < n; i++) { if (!da[i]) continue; D4[i * 4] = k16(da[i] / 127); for (let e = 0; e < 3; e++) D4[i * 4 + 1 + e] = k16(V[i * 3 + e] / DV[e]); } for (let t = 0; t < giu.length; t += 3) if (da[giu[t]] || da[giu[t + 1]] || da[giu[t + 2]]) for (let e = 0; e < 3; e++) { const i = giu[t + e]; if (!da[i]) for (let k = 0; k < 3; k++) D4[i * 4 + 1 + k] = k16(V[i * 3 + k] / DV[k]); } // đỉnh kề cũng cần vị trí để nội suy đúng
  if (vaM) for (let k = 0; k < vaM.dinh.length; k++) { const i = vaM.dinh[k]; D4[i * 4] = -32767; for (let e = 0; e < 3; e++) D4[i * 4 + 1 + e] = k16(vaM.X[k][e] / DV[e]); }
  if (detM) for (const { X, L, dinh } of detM.D) for (let k = 0; k < dinh.length; k++) { const i = dinh[k], j = k < X.length ? -1 : L[k - X.length] * 3, p = j < 0 ? X[k] : [V[j], V[j + 1], V[j + 2]]; D4[i * 4] = -32767; D4[i * 4 + 1] = k16(p[0] / 300); D4[i * 4 + 2] = k16(p[1] / 700); D4[i * 4 + 3] = B.det.k ? k16(0.9 + p[2] / 3000) : k16(p[2] / 300); } // áo may có hoạ tiết: z dời lên 0,9 để shader nhận ra
  if (lot) for (const i of lot.dinh) { D4[i * 4] = -32767; D4[i * 4 + 1] = D4[i * 4 + 3] = 0; D4[i * 4 + 2] = 32767; }
  g.setAttribute('aDa', new THREE.BufferAttribute(D4, 4, true));
  if (vaM || detM || lot) { const a = geo.attributes.aVai.clone(), dat = (i) => { a.array[i * 4] = 255; }; vaM?.dinh.forEach(dat); detM?.D.forEach((d) => d.dinh.forEach(dat)); lot?.dinh.forEach(dat); g.setAttribute('aVai', a); } // đỉnh của vải dệt mới mượn chỗ của tóc, mặt đã bỏ: nay là vải
  if (vaM || lot || detM || (mu.includes(1) && (B.doi || B.boc))) { // vị trí riêng: dời đồ cài, đẩy mũ và băng đầu ra ngoài tóc
    const Q = new Float32Array(n * 3), v = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      v.fromBufferAttribute(P, i);
      if (mu[i]) {
        v.fromArray(V, i * 3); // mm, hệ khuôn đầu
        if (B.doi && mu[i] === 1) v.set(v.x + B.doi[0], v.y + B.doi[1], v.z + B.doi[2]);
        if (B.boc && vo) { const [tx, ty, tz] = VO.tam, x = v.x - tx, y = v.y - ty, z = v.z - tz, r = Math.hypot(x, y, z), R = banKinhVo(vo, x, y, z, r) + (mu[i] === 2 ? -3 : B.boc); if (mu[i] === 2 ? r > R : r < R && r > R - 26) { const k = R / r; v.set(tx + x * k, ty + y * k, tz + z * k); catStats.doi++; } }
        v.multiplyScalar(0.001).applyMatrix4(khung);
      }
      Q[i * 3] = v.x; Q[i * 3 + 1] = v.y; Q[i * 3 + 2] = v.z;
    }
    if (lot) for (let k = 0; k < lot.dinh.length; k++) v.fromArray(lot.X, k * 3).multiplyScalar(0.001).applyMatrix4(khung).toArray(Q, lot.dinh[k] * 3);
    g.setAttribute('position', new THREE.BufferAttribute(Q, 3));
    if (vaM) { const { dinh, tu, X, UV, goc, F, gan } = vaM, A = {}; for (const k of ['uv', 'skinIndex', 'skinWeight', 'normal']) if (geo.attributes[k]) g.setAttribute(k, A[k] = geo.attributes[k].clone());
      for (let k = 0; k < dinh.length; k++) { const i = dinh[k], j = goc[k]; v.fromArray(X[k]).multiplyScalar(0.001).applyMatrix4(khung).toArray(Q, i * 3); A.uv.setXY(i, UV[k][0], UV[k][1]); for (const t of ['skinIndex', 'skinWeight']) for (let e = 0; e < 4; e++) A[t]?.setComponent(i, e, geo.attributes[t].getComponent(j, e));
        if (A.normal) { v.fromBufferAttribute(geo.attributes.normal, j); if (gan[tu[k]] === 2) { const w = new THREE.Vector3().fromArray(F.get(tu[k])).transformDirection(khung); if (w.dot(v) < 0) w.negate(); v.multiplyScalar(0.35).addScaledVector(w, 0.65).normalize(); } A.normal.setXYZ(i, v.x, v.y, v.z); } } }
    if (detM) { const A = {}, w = new THREE.Vector3(), SI = geo.attributes.skinIndex, SW = geo.attributes.skinWeight; for (const k of ['uv', 'skinIndex', 'skinWeight', 'normal', 'color']) if (g.attributes[k]) { if (g.attributes[k] === geo.attributes[k]) g.setAttribute(k, geo.attributes[k].clone()); A[k] = g.attributes[k]; }
      for (const d of detM.D) { const { X, L, dinh, tam } = d, nx = X.length, WX = xuongMay({ X, tam: d.goc, co: d.co }, V, L, SI, SW, than), S = new Map(), cong = (i, nn) => { const l = S.get(i); if (l) { l[0] += nn[0]; l[1] += nn[1]; l[2] += nn[2]; } else S.set(i, nn.slice()); };
        const cho = (k) => (k < nx ? X[k] : [V[L[k - nx] * 3], V[L[k - nx] * 3 + 1], V[L[k - nx] * 3 + 2]]), so = new Map(dinh.map((i, k) => [i, k])), phap = (a, b, c) => { const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], wx = c[0] - a[0], wy = c[1] - a[1], wz = c[2] - a[2]; return [uy * wz - uz * wy, uz * wx - ux * wz, ux * wy - uy * wx]; };
        for (let t = 0; t < tam.length; t += 3) { const [a, b, c] = [so.get(tam[t]), so.get(tam[t + 1]), so.get(tam[t + 2])], nn = phap(cho(a), cho(b), cho(c)); for (const k of [a, b, c]) cong(k < nx ? k : 'm' + L[k - nx], nn); }
        const mep = new Set(L), o3 = (i) => [V[i * 3], V[i * 3 + 1], V[i * 3 + 2]], cung = new Map(); for (let t = 0; t < m; t++) { if (NL[t] !== 0 && NL[t] !== 5) continue; const v3 = [I[t * 3], I[t * 3 + 1], I[t * 3 + 2]]; if (!v3.some((i) => mep.has(ghep[i]))) continue; const nn = phap(...v3.map(o3)); for (const i of v3) if (mep.has(ghep[i])) { cong('m' + ghep[i], nn); (cung.get(ghep[i]) || cung.set(ghep[i], new Set()).get(ghep[i])).add(i); } } // pháp tuyến ở mép tính lại từ cả hai bên: đường khâu không còn vệt tối của tóc cũ
        const datN = (i, nn) => { w.fromArray(nn).transformDirection(khung); A.normal.setXYZ(i, w.x, w.y, w.z); };
        for (let k = 0; k < dinh.length; k++) { const i = dinh[k], p = cho(k), j = k < nx ? -1 : L[k - nx]; v.fromArray(p).multiplyScalar(0.001).applyMatrix4(khung).toArray(Q, i * 3); if (j < 0) { const W = WX[k]; for (let e = 0; e < 4; e++) { A.skinIndex.setComponent(i, e, W[e] ? W[e][0] : 0); A.skinWeight.setComponent(i, e, W[e] ? W[e][1] : 0); } } else for (const kk of ['skinIndex', 'skinWeight']) for (let e = 0; e < 4; e++) A[kk].setComponent(i, e, geo.attributes[kk].getComponent(j, e));
          if (A.uv) { const M = detM.mau; if (M) A.uv.setXY(i, M.u, M.v); else A.uv.setXY(i, geo.attributes.uv.getX(L[0]), geo.attributes.uv.getY(L[0])); } /* một điểm ảnh cố định giữa mảng vải sạch: màu do shader vẽ; trải ảnh gấp qua gấp lại thì ảnh pháp tuyến của áo hiện thành vân đồng tâm như kính vạn hoa */ if (A.color) for (let e = 0; e < A.color.itemSize; e++) A.color.setComponent(i, e, geo.attributes.color.getComponent(L[0], e)); if (A.normal) datN(i, S.get(j < 0 ? k : 'm' + j) || [0, 1, 0]); }
        if (A.normal) for (const [r, l] of cung) for (const i of l) datN(i, S.get('m' + r)); } }
    if (lot) { const chep = (k) => { let a = g.attributes[k]; if (a === geo.attributes[k]) g.setAttribute(k, a = a.clone()); return a; }, si = chep('skinIndex'), sw = chep('skinWeight'), no = geo.attributes.normal && chep('normal'); for (let k = 0; k < lot.dinh.length; k++) { const i = lot.dinh[k]; for (let e = 0; e < 4; e++) { const w = lot.W[k][e]; si.setComponent(i, e, w ? w[0] : 0); sw.setComponent(i, e, w ? w[1] : 0); } if (no) { v.fromArray(lot.nor, k * 3).transformDirection(khung); no.setXYZ(i, v.x, v.y, v.z); } } }
  }
  g.boundingBox = geo.boundingBox; g.boundingSphere = geo.boundingSphere; g.userData = { ...geo.userData };
  kho.set(geo, g); nguon.set(g, geo); if (coMu) chiMu.set(g, n > 65535 ? new Uint32Array(giuKhong) : new Uint16Array(giuKhong)); catStats.luoi++; { const ms = performance.now() - t0; catStats.ms += ms; (catStats.tung ||= []).push([id, m, Math.round(ms)]); } return g;
}
