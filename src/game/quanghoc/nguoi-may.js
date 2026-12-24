// ============================================================================
//  QUANG HỌC › MAY LẠI ÁO: bỏ tóc, râu đúc liền trong mô hình thì áo thủng đúng chỗ chúng dính vào vải. Tệp này tìm các vòng mép lỗ
//  (cạnh có một bên là vải còn, một bên vừa bỏ) rồi dệt vải mới vào: lỗ nhỏ là một mặt căng; lỗ ôm quanh cổ (master: râu trước ngực nối
//  tóc sau lưng qua hai vai) là một tấm vành khăn từ vòng cổ ra tới mép vải. Hàng ngoài cùng trùng chỗ và trùng trọng số xương với mép vải
//  nên không hở khi cử động. Hoạ tiết (cổ giao lĩnh, nẹp vàng, đai) vẽ trong surface.js theo vị trí lúc nghỉ.
// ============================================================================

/** Các vòng mép lỗ: mỗi vòng là dãy đỉnh đại diện theo chiều đi của miếng vá (ngược chiều tam giác vải kề bên). con(nhãn): tam giác được giữ */
export function vongMep(I, m, NL, rep, con) {
  const n = rep.length, giu = new Set(), bo = new Set(), sau = new Map(), vong = [];
  for (let t = 0; t < m; t++) { const a = rep[I[t * 3]], b = rep[I[t * 3 + 1]], c = rep[I[t * 3 + 2]]; if (a === b || b === c || a === c) continue; const S = con(NL[t]) ? giu : bo; S.add(a * n + b); S.add(b * n + c); S.add(c * n + a); }
  for (const k of giu) { const b = k % n, a = (k - b) / n, r = b * n + a; if (giu.has(r) || !(bo.has(r) || bo.has(k))) continue; const l = sau.get(b); if (l) l.push(a); else sau.set(b, [a]); }
  for (const s of sau.keys()) while (sau.get(s).length) {
    const P = [s], cho = new Map([[s, 0]]); let i = s;
    for (;;) { const l = sau.get(i); if (!l || !l.length) { if (P.length > 2) vong.push(P.slice()); break; } const j = l.pop(), k = cho.get(j); if (k === undefined) { cho.set(j, P.length); P.push(j); i = j; continue; } if (P.length - k > 2) vong.push(P.slice(k)); for (const x of P.splice(k + 1)) cho.delete(x); i = j; if (P.length === 1 && !sau.get(i)?.length) break; }
  }
  return vong;
}

const PI2 = Math.PI * 2, kep = (x, a, b) => (x < a ? a : x > b ? b : x), em = (a, b, x) => { const t = kep((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, goc = (x, z) => Math.atan2(x, z + 76);

/** Chiều dài (mm) và số vòng quấn quanh cổ của một vòng mép */
export function doVong(V, L) {
  let s = 0, w = 0, y0 = 1e9, y1 = -1e9; for (let k = 0; k < L.length; k++) { const a = L[k] * 3, b = L[(k + 1) % L.length] * 3; s += Math.hypot(V[a] - V[b], V[a + 1] - V[b + 1], V[a + 2] - V[b + 2]); let d = goc(V[b], V[b + 2]) - goc(V[a], V[a + 2]); d -= Math.round(d / PI2) * PI2; w += d; y0 = Math.min(y0, V[a + 1]); y1 = Math.max(y1, V[a + 1]); }
  return { s, w: Math.round(w / PI2), y0, y1 };
}

/** Dệt vải vào một vòng mép. V: đỉnh (mm, khung đầu) · L: vòng mép · truc(y): z của trục thân · vanh: lỗ ôm quanh cổ, hàng trong cùng đặt sát cổ (không thì các hàng tụ về tâm lỗ).
 *  vanh: true hoặc { r, y, z } (vòng cổ riêng: ngực trần thì vòng nằm lọt trong cổ, da ngực mọc ra từ mặt cổ) · tho: lưới xa, dệt thưa.
 *  Trả { X: đỉnh mới [x, y, z] (co đỉnh đầu là vòng cổ), tam: chỉ số (0 … X.length − 1 là đỉnh mới, từ X.length là đỉnh mép L[k]) } */
export function detLo(V, L, truc, vanh, tho = false) {
  const N = L.length, Q = Array.from(L, (i) => [V[i * 3], V[i * 3 + 1], V[i * 3 + 2]]), s = [0]; for (let k = 0; k < N; k++) { const a = Q[k], b = Q[(k + 1) % N]; s.push(s[k] + Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])); }
  const S = s[N], M = vanh ? kep(Math.round(S / (tho ? 110 : 62)), tho ? 14 : 28, tho ? 30 : 60) : kep(Math.round(S / (tho ? 60 : 34)), tho ? 4 : 6, tho ? 14 : 26), K = vanh ? (tho ? 5 : 12) : kep(Math.round(S / 130), 2, tho ? 3 : 6), O = [];
  for (let j = 0, k = 0; j < M; j++) { const u = j / M * S; while (s[k + 1] < u) k++; const f = (u - s[k]) / (s[k + 1] - s[k] || 1), a = Q[k], b = Q[(k + 1) % N]; O.push([0, 1, 2].map((e) => a[e] + (b[e] - a[e]) * f)); } // mép chia đều theo chiều dài
  const X = []; let R = null, tam0 = null;
  if (vanh) { // góc trên vòng cổ: tiến đều theo chiều đi của mép, làm mượt để các đường dệt không xoắn
    let w = 0; const d = O.map((p, j) => { const q = O[(j + 1) % M]; let e = goc(q[0], q[2]) - goc(p[0], p[2]); e -= Math.round(e / PI2) * PI2; w += e; return e; }), dau = Math.sign(w) || 1; let g = d.map((e) => Math.max(0.2 * PI2 / M, e * dau)); for (let it = 0; it < 4; it++) g = g.map((e, j) => (g[(j + M - 1) % M] + 2 * e + g[(j + 1) % M]) / 4);
    const tg = g.reduce((a, b) => a + b, 0), A = [0]; for (let j = 1; j < M; j++) A.push(A[j - 1] + dau * PI2 * g[j - 1] / tg); let cs = 0, sn = 0; for (let j = 0; j < M; j++) { const e = goc(O[j][0], O[j][2]) - A[j]; cs += Math.cos(e); sn += Math.sin(e); } const lech = Math.atan2(sn, cs);
    R = A.map((a) => { const u = a + lech; return vanh.r ? [vanh.r * Math.sin(u), vanh.y, vanh.z + vanh.r * Math.cos(u)] : [58.5 * Math.sin(u), -98 - 5 * Math.cos(u), -76 + 58.5 * Math.cos(u)]; });
  } else { const c = [0, 1, 2].map((e) => O.reduce((p, q) => p + q[e], 0) / M); tam0 = c; R = O.map((p) => c.map((v, e) => v + (p[e] - v) * 0.02)); }
  const G = []; for (let i = 0; i <= K; i++) G.push(O.map((p, j) => R[j].map((v, e) => v + (p[e] - v) * i / K)));
  const lam = (vong, i0) => { for (let it = 0; it < vong; it++) for (let i = i0; i < K; i++) for (let j = 0; j < M; j++) { const p = G[i][j], a = G[i ? i - 1 : 0][i ? j : (j + (M >> 1)) % M], b = G[i + 1][j], l = G[i][(j + M - 1) % M], r = G[i][(j + 1) % M]; for (let e = 0; e < 3; e++) p[e] += ((a[e] + b[e] + l[e] + r[e]) / 4 - p[e]) * 1.6; } };
  lam(64, 1);
  // mặt căng đi thẳng giữa hai mép nên ngực bị lép: đẩy ra theo bán kính (quanh trục thân) của vải ở cùng độ cao
  const bk = O.map((p) => Math.hypot(p[0], p[2] - truc(p[1]))), am = O.map((p) => Math.atan2(p[0], p[2] - truc(p[1])));
  for (let i = 1; i < K; i++) for (let j = 0; j < M; j++) { const p = G[i][j], z = truc(p[1]), r = Math.hypot(p[0], p[2] - z), f = (vanh ? 0.72 * em(-128, -205, p[1]) : 0.5) * em(0, 0.22, 1 - i / K) ; if (f < 0.01 || r < 8) continue; const a = Math.atan2(p[0], p[2] - z); let t = 0, w = 0; for (let k = 0; k < M; k++) { let d = am[k] - a; d -= Math.round(d / PI2) * PI2; const q = Math.exp(-(((O[k][1] - p[1]) / 42) ** 2)) / (d * d + 0.06); t += q * bk[k]; w += q; } if (w < 1e-3) continue; const n = r + (Math.max(r, t / w) - r) * f; p[0] *= n / r; p[2] = z + (p[2] - z) * n / r; }
  lam(5, 1);
  const tam = [], id = (i, j) => X_[i] + (j % M), X_ = []; if (!vanh) { X.push(tam0.map((_, e) => G[1].reduce((p, q) => p + q[e], 0) / M)); } for (let i = vanh ? 0 : 1; i < K; i++) { X_[i] = X.length; for (const p of G[i]) X.push(p); }
  if (!vanh) for (let j = 0; j < M; j++) tam.push(id(1, j), id(1, j + 1), 0);
  for (let i = vanh ? 0 : 1; i < K - 1; i++) for (let j = 0; j < M; j++) tam.push(id(i + 1, j), id(i + 1, j + 1), id(i, j), id(i, j), id(i + 1, j + 1), id(i, j + 1));
  for (let j = 0, k = 0; j < M || k < N;) { const uj = (j + 1) / M * S, uk = s[k + 1] ?? 1e18; if (k < N && (j >= M || uk <= uj)) { tam.push(X.length + k, X.length + (k + 1) % N, id(K - 1, j)); k++; } else { tam.push(id(K - 1, j), X.length + k % N, id(K - 1, j + 1)); j++; } } // khâu hàng dệt cuối vào từng đỉnh mép
  return { X, tam, co: vanh ? M : 0 };
}

/** Trọng số xương cho các đỉnh mới. Lấy riêng từng đỉnh theo «mép gần nhất» thì hai đỉnh cạnh nhau khác trọng số → cử động là áo gợn răng cưa. Ở đây coi mỗi xương là một trường trên tấm vải:
 *  mép giữ đúng trọng số vải, vòng cổ bám xương ngực, ở giữa san phẳng dần (trung bình láng giềng). Xương tay mất 14 % sau mỗi bước láng giềng nên tắt êm dần khi vào trong. Trả mảng [[xương, trọng số]…] tối đa 4 cho từng đỉnh mới */
export function xuongMay({ X, tam, co = 0 }, V, L, SI, SW, than) {
  const nx = X.length, N = nx + L.length, xs = new Map(), cot = (b) => { let c = xs.get(b); if (c === undefined) xs.set(b, c = xs.size); return c; }; for (const i of L) for (let e = 0; e < 4; e++) if (SW.getComponent(i, e) > 0) cot(SI.getComponent(i, e)); if (co) for (const [b] of than.co) cot(b);
  const B = xs.size, W = new Float32Array(N * B), lg = Array.from({ length: nx }, () => new Set()); for (let k = 0; k < L.length; k++) for (let e = 0; e < 4; e++) { const w = SW.getComponent(L[k], e); if (w > 0) W[(nx + k) * B + cot(SI.getComponent(L[k], e))] += w; } // SW đã chuẩn hoá 0…1
  for (let t = 0; t < tam.length; t += 3) for (let e = 0; e < 3; e++) { const a = tam[t + e], b = tam[t + (e + 1) % 3]; if (a < nx) lg[a].add(b); if (b < nx) lg[b].add(a); }
  for (let i = 0; i < nx; i++) { const p = X[i]; let d0 = 1e18, g = 0; for (let k = 0; k < L.length; k++) { const j = L[k] * 3, d = (V[j] - p[0]) ** 2 + (V[j + 1] - p[1]) ** 2 + (V[j + 2] - p[2]) ** 2; if (d < d0) { d0 = d; g = k; } } for (let c = 0; c < B; c++) W[i * B + c] = W[(nx + g) * B + c]; }
  for (let i = 0; i < co; i++) { for (let c = 0; c < B; c++) W[i * B + c] = 0; for (const [b, w] of than.co) W[i * B + cot(b)] = w; } // co đỉnh đầu tiên: vòng cổ
  const tat = new Float32Array(B).fill(0.86); for (const [b, c] of xs) if (than.xuong.has(b)) tat[c] = 1; const dau = new Int32Array(nx + 1), ke = []; lg.forEach((l, i) => { for (const j of l) ke.push(j * B); dau[i + 1] = ke.length; }); const K = Int32Array.from(ke); for (let it = 0; it < 48; it++) for (let h = co; h < nx; h++) { const i = it & 1 ? nx - 1 - (h - co) : h, a = dau[i], b = dau[i + 1], o = i * B; for (let c = 0; c < B; c++) { let v = 0; for (let e = a; e < b; e++) v += W[K[e] + c]; W[o + c] += (v / (b - a) * tat[c] - W[o + c]) * 1.6; } } for (let k = co * B; k < nx * B; k++) if (W[k] < 0) W[k] = 0;
  const kq = []; for (let i = 0; i < nx; i++) { const l = []; for (const [b, c] of xs) { const w = W[i * B + c]; if (w > 1e-4) l.push([b, w]); } l.sort((a, b) => b[1] - a[1]); l.length = Math.min(4, l.length); const t = l.reduce((a, b) => a + b[1], 0) || 1; kq.push(l.map(([b, w]) => [b, w / t])); }
  return kq;
}

/** Mép trong của nẹp áo khoác của master (mm từ giữa thân) theo độ cao; surface.js dùng cùng công thức */
export const nepAo = (y) => (y > -380 ? 57 + 25.5 * kep((-104 - y) / 276, 0, 1) : 82.5 - 0.13 * (y + 380));

/** Mép cổ áo khoét (độ cao mm). M: [đáy cổ trước, nâng lên bao nhiêu ở vai, đáy cổ sau, nâng ở vai]; surface.js dùng cùng công thức (qhCo[40…43]) */
export const mepCo = (M, x, z) => { const f = em(-130, -40, z), q = (Math.abs(x) / 93) ** 1.6; return (M[2] + M[3] * q) * (1 - f) + (M[0] + M[1] * q) * f; };

/** Gọt mép: tam giác vải có từ hai cạnh nằm trên mép lỗ thì chỉ là một cái «tai» nhọn → bỏ (nhãn 4), lặp ba lượt */
export function gotMep(I, m, NL, rep, trong, con) {
  const n = rep.length; let tong = 0; for (let v = 0; v < 3; v++) {
    const giu = new Set(), bo = new Set(), them = []; for (let t = 0; t < m; t++) { const a = rep[I[t * 3]], b = rep[I[t * 3 + 1]], c = rep[I[t * 3 + 2]], S = con(NL[t]) ? giu : bo; S.add(a * n + b); S.add(b * n + c); S.add(c * n + a); }
    for (let t = 0; t < m; t++) { if (NL[t] !== 0 || !trong(t)) continue; let k = 0; for (let e = 0; e < 3; e++) { const a = rep[I[t * 3 + e]], b = rep[I[t * 3 + (e + 1) % 3]], r = b * n + a; if (!giu.has(r) && (bo.has(r) || bo.has(a * n + b))) k++; } if (k > 1) them.push(t); }
    if (!them.length) break; for (const t of them) NL[t] = 4; tong += them.length;
  } return tong;
}
