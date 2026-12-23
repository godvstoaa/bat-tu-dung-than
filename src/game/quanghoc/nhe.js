// QUANG HỌC — nhẹ khung hình: việc thừa trên luồng chính (docs/QUANG-HOC-MANIFEST.md §10)
//
// Đo 23/12 ở đại lộ, mỗi khung: 2.134 lượt vẽ, 274 lần three tra lại chương trình, 10.526 vật tính lại ma trận (5.703 vật đang ẩn).
//   · Vỏ nhà lớn mang cờ «trong suốt» vĩnh viễn chỉ để có lúc làm mờ khi che người chơi → mỗi mảng vẽ HAI lượt (mặt sau rồi mặt trước),
//     mỗi lượt three đánh dấu vật liệu «vừa đổi» và tra lại chương trình: 84 lượt vẽ + 186 lần tra thừa mỗi khung.
//   · Danh sách vật đặc chỉ xếp theo vật liệu: vật xa tô trước rồi bị vật gần đè lên; một vật liệu dùng chung cho vật thường và vật nhân bản thì lật chương trình qua lại.
//   · Vật ẩn vẫn đi hết cây con để tính ma trận.
import * as THREE from 'three';
import { isInstalled } from './chunks.js';

export const nheStats = { vo: 0, mo: 0, motLuot: 0, bo: 0, xet: 0 }; // vo: vật liệu vỏ nhà đã đổi · mo: số lần chuyển đặc↔mờ · bo: nhánh ẩn được bỏ qua (cộng dồn) · xet: vật đã xét

/**
 * Vật liệu vỏ nhà làm mờ được: ĐẶC khi độ mờ = 1, trong suốt một lượt khi đang mờ.
 * `blending` khác NormalBlending lúc đặc nên khoá chương trình của three («opaque») giống hệt nhau ở hai trạng thái: đổi qua lại không biên dịch gì.
 */
export function voMo(c) {
  if (!isInstalled()) return c;
  let o = 1; nheStats.vo++;
  const dat = (m, v) => { const mo = v < 0.995; if (m.transparent !== mo) { m.transparent = mo; nheStats.mo++; } m.blending = mo ? THREE.NormalBlending : THREE.NoBlending; };
  c.forceSinglePass = true; c.userData.voMo = true; dat(c, 1);
  Object.defineProperty(c, 'opacity', { configurable: true, enumerable: true, get: () => o, set(v) { o = v; dat(this, v); } });
  return c;
}

/** Tấm phẳng hai mặt không ghi độ sâu (cá, vòng la bàn trời, tia cộng sáng): vẽ hai lượt không khác gì một lượt. */
export function motLuot(m) {
  if (m.isMeshBasicMaterial && m.transparent && m.side === THREE.DoubleSide && !m.forceSinglePass && (!m.depthWrite || m.blending === THREE.AdditiveBlending)) { m.forceSinglePass = true; nheStats.motLuot++; }
}

const loai = (o) => { let k = o._qhK; if (k === undefined) { const c = o.geometry?.attributes.color; k = o._qhK = (o.isInstancedMesh ? (o.instanceColor ? 2 : 1) : o.isSkinnedMesh ? 3 : 0) + (c && c.itemSize === 4 ? 4 : 0); } return k; };
const GAN = 30;
/**
 * Thứ tự vẽ vật đặc: nhóm, renderOrder, rồi vật có tâm trong 30 m vẽ TRƯỚC (che được phần lớn màn hình, vật xa khỏi tô những điểm ảnh bị khuất); trong mỗi quãng gom theo vật liệu,
 * loại vật, gần trước xa sau. Đo 23/12: 4K bờ sông 22,3 → 17,5 ms, đại lộ 33,9 → 30,3 ms; 1600×900 không đổi. Bốn quãng hay gần trước hẳn thì tốn thêm lần đổi vật liệu, không lợi hơn.
 * `z` của three ở đây là z trước khi chia w: gần đúng bằng cự ly mét.
 */
export function xepDac(a, b) {
  if (a.groupOrder !== b.groupOrder) return a.groupOrder - b.groupOrder;
  if (a.renderOrder !== b.renderOrder) return a.renderOrder - b.renderOrder;
  const x = a.z < GAN; if (x !== b.z < GAN) return x ? -1 : 1;
  const d = a.material.id - b.material.id; if (d !== 0) return d;
  const k = loai(a.object) - loai(b.object); if (k !== 0) return k;
  return a.z !== b.z ? a.z - b.z : a.id - b.id;
}

/**
 * Tính ma trận thế giới cho cả cảnh nhưng KHÔNG đi vào cây con của vật ẩn khi vật ẩn đó đứng yên.
 * Vật ẩn vẫn tính ma trận của chính nó; khác lần trước (hoặc số con đổi) thì đi hết cây con như three → lúc hiện lại, tia chọn vật và chỗ gắn đồ luôn đúng.
 */
export function ganMaTran(scene) {
  const goc = THREE.Object3D.prototype.updateMatrixWorld;
  const di = (o, ep) => {
    if (o.updateMatrixWorld !== goc) { o.updateMatrixWorld(ep); return; } // lưới có xương, camera, vật tự viết hàm riêng
    if (o.matrixAutoUpdate) o.updateMatrix();
    if (o.matrixWorldNeedsUpdate || ep) { if (o.matrixWorldAutoUpdate === true) o.matrixWorld.multiplyMatrices(o.parent.matrixWorld, o.matrix); o.matrixWorldNeedsUpdate = false; ep = true; }
    const C = o.children, n = C.length; if (n === 0) return;
    if (o.visible === false) {
      const e = o.matrixWorld.elements; let w = o._qhW, giong = !!w && w[12] === n;
      if (giong) for (let i = 0; i < 12; i++) if (w[i] !== e[i < 3 ? i : i < 6 ? i + 1 : i < 9 ? i + 2 : i + 3]) { giong = false; break; }
      if (giong) { nheStats.bo++; return; }
      w ||= o._qhW = new Float64Array(13); w[12] = n; for (let i = 0; i < 12; i++) w[i] = e[i < 3 ? i : i < 6 ? i + 1 : i < 9 ? i + 2 : i + 3];
    } else if (o._qhW) o._qhW = null; // đã hiện: lần ẩn sau đi hết một lượt rồi mới nghỉ
    for (let i = 0; i < n; i++) di(C[i], ep);
  };
  scene.updateMatrixWorld = function (ep) {
    if (ep) return goc.call(this, true);
    if (this.matrixAutoUpdate) this.updateMatrix();
    if (this.matrixWorldNeedsUpdate) { this.matrixWorld.copy(this.matrix); this.matrixWorldNeedsUpdate = false; ep = true; }
    const C = this.children; for (let i = 0; i < C.length; i++) di(C[i], ep);
  };
}
