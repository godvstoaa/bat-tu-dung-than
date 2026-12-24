// ============================================================================
//  QUANG HỌC › THỢ DỰNG ĐẦU (chạy trong Worker; trình duyệt không cho Worker thì gọi thẳng `lam` ở luồng chính).
//  Vào: { khoa, q, khoi, kieu, hat, bac, ep, coAo, cu, bim, vo, rau, mu } — ra: mảng đỉnh của đầu và tóc ở một bậc chi tiết, sẵn để đẩy lên card màn hình.
// ============================================================================
import { dungNua, nanMat, NC } from './nguoi-khuon.js';
import { ghepDau, epCoAo } from './nguoi-dau.js';
import { dungToc, boiDaDau } from './nguoi-toc.js';
import { layKhoi } from './nguoi-khoi.js';

const nho = new Map(); // khuôn nửa mặt là phần đắt (~150 ms): giữ 6 bản dùng gần nhất
const nua = (khoa, q, khoi) => { let h = nho.get(khoa); if (h) nho.delete(khoa); else h = dungNua({ ...q, khoi: layKhoi(khoi) }); nho.set(khoa, h); if (nho.size > 6) nho.delete(nho.keys().next().value); return h; };

/** Vỏ ngoài (đầu + tóc) theo hướng nhìn từ tâm sọ: 64 phương vị × 32 góc cao, mm — để đẩy mũ, băng đầu cũ ra ngoài tóc mới */
export const VO = { A: 64, E: 32, tam: [0, 42, -69] };
function voNgoai(g, t) {
  const { A, E, tam } = VO, o = new Float32Array(A * E); for (const s of [g, t]) if (s) for (let i = 0; i < s.pos.length / 3; i++) { const x = s.pos[i * 3] * 1000 - tam[0], y = s.pos[i * 3 + 1] * 1000 - tam[1], z = s.pos[i * 3 + 2] * 1000 - tam[2], r = Math.hypot(x, y, z); if (r < 40 || r > 132 || (y < -40 && z > 20)) continue; const a = Math.floor(((Math.atan2(x, z) / (2 * Math.PI)) % 1 + 1) % 1 * A) % A, e = Math.min(E - 1, Math.max(0, Math.floor((Math.asin(y / r) / Math.PI + 0.5) * E))); if (r > o[e * A + a]) o[e * A + a] = r; }
  for (let it = 0; it < 4; it++) { const p = o.slice(); for (let e = 0; e < E; e++) for (let a = 0; a < A; a++) if (!p[e * A + a]) { let s = 0, n = 0; for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const f = e + j; if (f < 0 || f >= E) continue; const v = p[f * A + (a + i + A) % A]; if (v) { s += v; n++; } } if (n) o[e * A + a] = s / n; } }
  const q = o.slice(); for (let e = 0; e < E; e++) for (let a = 0; a < A; a++) { let m = q[e * A + a]; for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const f = e + j; if (f >= 0 && f < E) m = Math.max(m, q[f * A + (a + i + A) % A] * 0.995); } o[e * A + a] = m; } return o;
}

/** Bề ngang, bề sâu, đỉnh đầu kể cả tóc (mét, hệ khuôn đầu) — phụ kiện đội đầu đọc ở lưới «qh-dau».userData.so */
const soDo = (g, t) => { let x = 0, a = -9, b = 9, y = 0; for (const s of [g, t]) if (s) for (let i = 0; i < s.pos.length; i += 3) { const Y = s.pos[i + 1]; if (Y > y) y = Y; if (Y < 0.005 || Y > 0.09) continue; x = Math.max(x, Math.abs(s.pos[i])); a = Math.max(a, s.pos[i + 2]); b = Math.min(b, s.pos[i + 2]); } return { rong: x * 2, sau: a - b, dinh: y }; };

/** Đường viền đầu + tóc ở mặt phẳng vành mũ (mm, nguoi-do.js › DOI): nửa bề ngang, mép trước, mép sau; dai: thêm viền 16 cung cho dải quấn trán của mũ mạng.
 *  Cắt từng CẠNH tam giác bằng mặt phẳng: gom đỉnh gần mặt phẳng thì bậc lưới thưa hụt cả vầng trán. */
function vienMu(g, t, mu) {
  const k = Math.tan(mu.nga * Math.PI / 180), xs = [], zs = [], ph = (a, p) => { a.sort((x, y) => x - y); return a.length ? a[Math.min(a.length - 1, Math.round(p * (a.length - 1)))] : 0; }, cung = mu.dai ? Array.from({ length: 16 }, () => []) : null;
  const cat = (y0, nhan) => { for (const s of [g, t]) if (s) { const P = s.pos, I = s.ix, n = P.length / 3, d = new Float32Array(n); for (let i = 0; i < n; i++) d[i] = (P[i * 3 + 1] * 1000 - y0 - (P[i * 3 + 2] * 1000 - 12) * k); for (let i = 0; i < I.length; i += 3) for (let e = 0; e < 3; e++) { const a = I[i + e], b = I[i + (e + 1) % 3]; if ((d[a] < 0) === (d[b] < 0)) continue; const u = d[a] / (d[a] - d[b]), x = (P[a * 3] + (P[b * 3] - P[a * 3]) * u) * 1000, z = (P[a * 3 + 2] + (P[b * 3 + 2] - P[a * 3 + 2]) * u) * 1000; if (z > -190 && z < 60) nhan(x, z); } } };
  cat(mu.y, (x, z) => { xs.push(Math.abs(x)); if (Math.abs(x) < 34) zs.push(z); }); if (xs.length < 12 || zs.length < 6) return null;
  const o = { x: ph(xs, 0.985), zt: ph(zs, 0.985), zs: ph(zs, 0.015), pts: null }; if (cung) { cat(mu.dai, (x, z) => cung[Math.floor(((Math.atan2(x, z + 76) / (2 * Math.PI) + 1 + 1 / 32) % 1) * 16)].push(Math.hypot(x, z + 76))); o.pts = cung.map((c) => (c.length ? ph(c, 0.95) : o.x) + 4); } return o;
}

/** Mốc của đầu này sau khi nắn (mm): mày, cánh mũi, khe môi, cằm, nửa bề rộng miệng; cỡ mặt so với khuôn; giữa hai bờ mí và nửa khoảng cách của chúng — cho cơ mặt (nguoi-co.js) */
export const mocCo = (h) => { const f = nanMat(h.q), y = (a, b, c) => f([a, b, c])[1], M = h.M, k = f([M.ml, M.st(M.ml), 14]); let a = -99, b = 99; h.hang.forEach(({ g }, r) => { if (g === 'mi2' || g === 'bo2') for (let c = r * NC, e = c + NC; c < e; c++) { const x = h.P[c * 3], v = h.P[c * 3 + 1]; if (x < M.xi || x > M.xo || h.P[c * 3 + 2] < -40) continue; if (v > a) a = v; if (v < b) b = v; } }); return { yMat: (a + b) / 2, rMat: (a - b) / 2, yMay: y(30, 20, 22), yMui: y(13.4, -36, 22), yMieng: y(0, M.st(0), 22), yCam: y(0, -92, 18), ml: k[0], he: 1 - 0.14 * (h.q.be || 0) }; };

export function lam({ khoa, q, khoi = null, kieu, hat = 1, bac, ep = null, coAo = null, cu = null, bim = null, vo = false, rau = '', mu = null }) {
  const t0 = performance.now(), h = nua(khoa, q, khoi), g0 = ghepDau(h, bac), t = dungToc(kieu, h, Math.min(bac, 2), hat, { cu, bim, rau, mu }); if (t) boiDaDau(g0, t.DA); const g = epCoAo(g0, ep, coAo, bac < 2);
  const n = g.tot, nor = new Int16Array(n * 4), uv = new Uint16Array(n * 2); for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) nor[i * 4 + k] = Math.round(g.nor[i * 3 + k] * 32767); for (let i = 0; i < n * 2; i++) uv[i] = Math.round(Math.min(1, Math.max(0, g.uv[i])) * 65535);
  const M = h.M, o = { khoa, bac, M: { eye: [...M.eye], xi: M.xi, xo: M.xo, W: M.W, H: M.H, yo: M.yo, yi: M.yi, co: mocCo(h) }, q: { ...h.q, khoi: null }, dau: { pos: g.pos, nor, uv, pt: g.pt, A: g.A, C: g.C, SI: g.SI, SW: g.SW, ix: g.ix }, toc: t && t.tris ? { pos: t.pos, nor: t.nor, tan: t.tan, uv: t.uv, h: t.h, SI: t.SI, SW: t.SW, ix: t.ix } : null, vo: vo ? voNgoai(g, t) : null, so: { ...soDo(g, t), bui: t?.bui || null, vien: mu ? vienMu(g, t, mu) : null }, ms: 0 };
  o.ms = performance.now() - t0; return o;
}
/** Mảng chuyển quyền sở hữu qua luồng khác, không chép */
export const chuyen = (o) => [...Object.values(o.dau), ...(o.toc ? Object.values(o.toc) : []), ...(o.vo ? [o.vo] : [])].map((a) => a.buffer);

if (typeof WorkerGlobalScope !== 'undefined' && globalThis instanceof WorkerGlobalScope) globalThis.onmessage = (e) => { try { const o = lam(e.data); globalThis.postMessage(o, chuyen(o)); } catch (x) { globalThis.postMessage({ khoa: e.data?.khoa, bac: e.data?.bac, loi: String(x?.stack || x).slice(0, 600) }); } };
