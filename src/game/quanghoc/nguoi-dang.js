// ============================================================================
//  QUANG HỌC › GẮN ĐỘ ĐỔI TRỌNG SỐ XƯƠNG VÀO LƯỚI (toán ở nguoi-phap.js, shader ở chunks.js › skinnormal_vertex)
//  Mỗi lưới một lần: chép vị trí, pháp tuyến, xương, trọng số sang mảng phẳng (2–4 ms), giao Worker tính (15–40 ms), nhận về hai thuộc tính đỉnh 16 bit (16 byte một đỉnh).
//  Hai thuộc tính gắn ngay với số trung tính (shader cho ảnh như cũ), Worker trả về thì đổ số vào: mọi bản cắt dùng chung thuộc tính cùng đúng theo, không biên dịch lại.
//  Tắt: ?qhoff=dang. Đếm: qh.report().nguoi.dang
// ============================================================================
import * as THREE from 'three';
import { lamDang } from './nguoi-phap.js';

export const dangStats = { giao: 0, luoi: 0, dinh: 0, theo: 0, ms: 0, msMax: 0, chep: 0, loi: 0 };
const daGan = new WeakSet();
/** nho(tin, xong): nhờ Worker (nguoi-nep.js); không có thì làm tại chỗ */
export function ganDang(geo, nho = null) {
  if (daGan.has(geo)) return false; daGan.add(geo); const P = geo.attributes.position, NN = geo.attributes.normal, S = geo.attributes.skinIndex, WW = geo.attributes.skinWeight; if (!P || !NN || !S || !WW || !geo.index || geo.attributes.aNgaT) return false;
  const t0 = performance.now(), n = P.count, V = new Float32Array(n * 3), N = new Float32Array(n * 3), X = new Int32Array(n * 4), W = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    const a = i * 3, o = i * 4; V[a] = P.getX(i); V[a + 1] = P.getY(i); V[a + 2] = P.getZ(i); const x = NN.getX(i), y = NN.getY(i), z = NN.getZ(i), l = Math.sqrt(x * x + y * y + z * z) || 1; N[a] = x / l; N[a + 1] = y / l; N[a + 2] = z / l;
    X[o] = S.getX(i); X[o + 1] = S.getY(i); X[o + 2] = S.getZ(i); X[o + 3] = S.getW(i); const p = WW.getX(i), q = WW.getY(i), r = WW.getZ(i), u = WW.getW(i), s = p + q + r + u || 1; W[o] = p / s; W[o + 1] = q / s; W[o + 2] = r / s; W[o + 3] = u / s;
  }
  const tt = () => { const A = new Uint16Array(n * 4); for (let i = 3; i < A.length; i += 4) A[i] = 0x3c00; return new THREE.Float16BufferAttribute(A, 4); }, aT = tt(), aB = tt(); geo.setAttribute('aNgaT', aT); geo.setAttribute('aNgaB', aB);
  const st = dangStats; st.giao++; st.chep += performance.now() - t0;
  const xong = (k) => {
    if (k.loi) { st.loi++; console.warn('[quanghoc] pháp tuyến theo dáng:', k.loi); return; }
    if (k.X) { const Y = k.X; for (let i = 0; i < n; i++) S.setXYZW(i, Y[i * 4], Y[i * 4 + 1], Y[i * 4 + 2], Y[i * 4 + 3]); if (S.data) S.data.needsUpdate = true; else S.needsUpdate = true; } // chỉ đụng ô có trọng số 0: vị trí đỉnh không đổi
    aT.array.set(k.T); aB.array.set(k.B); aT.needsUpdate = aB.needsUpdate = true; st.luoi++; st.dinh += n; st.theo += k.theo; st.ms += k.ms; st.msMax = Math.max(st.msMax, k.ms);
  };
  const tin = { V, N, I: geo.index.array, X, W, n }; if (nho) nho(tin, xong); else xong(lamDang(tin)); return true;
}
