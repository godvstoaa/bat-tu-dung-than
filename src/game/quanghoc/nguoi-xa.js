// ============================================================================
//  QUANG HỌC › LƯỚI XA RÁCH ẢNH
//  Năm mô hình gốc (hero_m, npc_merchant, npc_lao, npc_ba, npc_nu) có bản xa rút gọn bắc ngang nhiều mảnh UV: 47–65 % diện tích lấy màu ở chỗ vô nghĩa
//  → từ 15 m trở ra áo quần thành «rằn ri». Riêng từng ĐỈNH thì toạ độ ảnh vẫn đúng → đọc màu tại đỉnh một lần lúc nạp rồi nội suy MÀU, không nội suy UV.
//  Đỉnh cách nhau 2–3 cm, ở 15 m chưa tới 2 điểm ảnh: không mất nét. Không thêm lệnh vẽ, không thêm ảnh; chương trình bóng dùng chung (thuộc tính vắng mặt = 0 → đọc ảnh như cũ).
//  Đo mức rách: output/uvhong.mjs. Đếm lượt chạy: xaStats (qh.report().nguoi.xa)
// ============================================================================
import * as THREE from 'three';

export const xaStats = { soat: 0, va: 0, dinh: 0, ms: 0, nen: 0, loi: 0 }; // nen: ảnh nén GPU (KTX2, iPhone) không đọc được bằng canvas → lưới xa giữ như cũ
const daXet = new WeakMap(); // lưới → có rách không
/** Lưới này có bị rách ảnh không (đã xét bằng vaMauXa). Hỏi THUỘC TÍNH chứ không hỏi sổ theo lưới: bản sao dùng chung thuộc tính (nguoi-cat.js › boKhuon) không có tên trong sổ, tra nhãn sai chỗ là áo nhuộm lốm đốm màu da (24/12). */
export const luoiRach = (g) => g?.attributes?.aQhMau !== undefined;

/** Cờ từng tam giác bắc ngang mảnh UV (cạnh UV dài hơn 4 lần mức thường so với cạnh thật) và tỉ lệ diện tích */
function vatNgang(g) {
  const I = g.index.array, P = g.attributes.position, U = g.attributes.uv, m = I.length / 3, R = new Float32Array(m), A = new Float32Array(m), co = new Uint8Array(m);
  for (let t = 0; t < m; t++) {
    let r = 0; const d3 = [0, 0, 0];
    for (let e = 0; e < 3; e++) { const a = I[t * 3 + e], b = I[t * 3 + (e + 1) % 3], l = d3[e] = Math.hypot(P.getX(a) - P.getX(b), P.getY(a) - P.getY(b), P.getZ(a) - P.getZ(b)); r = Math.max(r, Math.hypot(U.getX(a) - U.getX(b), U.getY(a) - U.getY(b)) / Math.max(l, 1e-9)); }
    const p = (d3[0] + d3[1] + d3[2]) / 2; R[t] = r; A[t] = Math.sqrt(Math.max(0, p * (p - d3[0]) * (p - d3[1]) * (p - d3[2])));
  }
  const q = Float32Array.from(R).sort()[Math.floor(m * 0.25)] * 4; let xau = 0, tong = 0; for (let t = 0; t < m; t++) { tong += A[t]; if (R[t] > q) { co[t] = 1; xau += A[t]; } }
  return { co, tiLe: xau / (tong || 1) };
}

const LIN = Float32Array.from({ length: 256 }, (_, i) => { const x = i / 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; });
/** Đọc màu ảnh tại đỉnh → thuộc tính aQhMau (căn bậc hai của màu tuyến tính, 8 bit; 0 = không có). Lưới gần và lưới lành thì bỏ qua. */
function vaMot(g, map) {
  if (!g?.index || daXet.has(g)) return; if (g.index.count > 30000 || !g.attributes.uv || !map?.image?.width) { daXet.set(g, false); return; } if (map.isCompressedTexture) { xaStats.nen++; daXet.set(g, false); return; }
  const t0 = performance.now(), { co, tiLe } = vatNgang(g); xaStats.soat++; if (tiLe < 0.12) { daXet.set(g, false); return; }
  const W = Math.min(512, map.image.width), H = Math.min(512, map.image.height), cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext('2d', { willReadFrequently: true }); c.drawImage(map.image, 0, 0, W, H); const D = c.getImageData(0, 0, W, H).data; cv.width = cv.height = 0;
  const I = g.index.array, U = g.attributes.uv, n = U.count, S = new Float32Array(n * 4), doc = (u, v, o, w) => { const x = Math.min(W - 1, Math.max(0, Math.floor(u * W))), y = Math.min(H - 1, Math.max(0, Math.floor((map.flipY ? 1 - v : v) * H))), q = (y * W + x) * 4; for (let e = 0; e < 3; e++) S[o * 4 + e] += LIN[D[q + e]] * w; S[o * 4 + 3] += w; };
  // Màu đỉnh = trung bình vài điểm nằm TRONG các tam giác lành quanh nó (đỉnh hay nằm đúng mép mảnh ảnh, đọc thẳng dễ dính nền)
  for (let t = 0; t < co.length; t++) { if (co[t]) continue; const J = [I[t * 3], I[t * 3 + 1], I[t * 3 + 2]]; for (let e = 0; e < 3; e++) { const a = J[e], b = J[(e + 1) % 3], d = J[(e + 2) % 3]; for (const [p, q, r] of [[0.76, 0.12, 0.12], [0.52, 0.34, 0.14], [0.52, 0.14, 0.34]]) doc(U.getX(a) * p + U.getX(b) * q + U.getX(d) * r, U.getY(a) * p + U.getY(b) * q + U.getY(d) * r, a, 1); } }
  for (let i = 0; i < n; i++) if (!S[i * 4 + 3]) doc(U.getX(i), U.getY(i), i, 1);
  const M = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { for (let e = 0; e < 3; e++) M[i * 4 + e] = Math.max(3, Math.round(Math.sqrt(S[i * 4 + e] / S[i * 4 + 3]) * 255)); M[i * 4 + 3] = 255; }
  g.setAttribute('aQhMau', new THREE.BufferAttribute(M, 4, true)); daXet.set(g, true); xaStats.va++; xaStats.dinh += n; xaStats.ms += performance.now() - t0;
}

/** Xét mọi lưới có xương của một nhân vật vừa tạo (kể cả bản dáng ngồi), mỗi lưới gốc một lần cho cả phiên */
export function vaMauXa(ch) {
  try { ch.obj.traverse((o) => { if (!o.isSkinnedMesh || o.userData.qhDau) return; const map = [].concat(o.material)[0]?.map; for (const g of new Set([o.geometry, o.userData.geo0, o.userData.geo1])) vaMot(g, map); }); } catch (e) { xaStats.loi++; console.warn('[quanghoc] đọc màu lưới xa:', e?.message); }
}
