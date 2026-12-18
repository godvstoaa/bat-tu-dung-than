// ============================================================================
//  BIẾN ĐỔI ĐỈNH THEO KHỐI — thay 3 hàm của THREE.BufferAttribute (applyMatrix4, applyNormalMatrix,
//  transformDirection) bằng bản tính thẳng trên mảng. Kết quả phải Y HỆT hàm gốc (test so từng giá trị:
//  scripts/test-game-fast-geometry.mjs); mọi trường hợp ngoài vùng an toàn (ma trận phối cảnh, mảng không phải
//  số thực, itemSize < 3) đều trả về cho hàm gốc.
//  Lý do (profile CPU lúc vào game 25/11, scripts/loading-profile.mjs + loading-window.mjs, điện thoại mô phỏng
//  CPU chậm 4×): ba giai đoạn «trồng rừng» · «địa hình quanh bạn» · «Sơn Môn» (≈ 60 s) có 40–60 % thời gian nằm
//  trong fromBufferAttribute/getX/getY/getZ + applyMatrix4 — bản gốc đọc từng toạ độ qua 3 lời gọi hàm mỗi đỉnh.
//  Gắn sớm (mount.js) để mọi module đều dùng bản này.
// ============================================================================
import * as THREE from 'three';

export function installFastGeometry() {
  const P = THREE.BufferAttribute.prototype;
  if (P.__hqFastGeometry) return P.__hqFastGeometry;
  const orig = { applyMatrix4: P.applyMatrix4, applyNormalMatrix: P.applyNormalMatrix, transformDirection: P.transformDirection };
  const real = (a) => a instanceof Float32Array || a instanceof Float64Array;
  const affine = (e) => e[3] === 0 && e[7] === 0 && e[11] === 0 && e[15] === 1;

  P.applyMatrix4 = function (left) { // r170: chỉ MỘT ma trận (tham số thứ hai đã bị three bỏ)
    const a = this.array, s = this.itemSize, o = (this.offset || 0) * s;
    if (s < 3 || !real(a) || !affine(left.elements)) return orig.applyMatrix4.call(this, left);
    const n = this.count, e = left.elements;
    for (let i = 0, k = o; i < n; i++, k += s) {
      const x = a[k], y = a[k + 1], z = a[k + 2]; // cùng thứ tự phép tính với Vector3.applyMatrix4 (w = 1)
      a[k] = e[0] * x + e[4] * y + e[8] * z + e[12];
      a[k + 1] = e[1] * x + e[5] * y + e[9] * z + e[13];
      a[k + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
    }
    return this;
  };
  P.applyNormalMatrix = function (m) {
    const a = this.array, s = this.itemSize, o = (this.offset || 0) * s;
    if (s < 3 || !real(a)) return orig.applyNormalMatrix.call(this, m);
    const e = m.elements;
    for (let i = 0, k = o; i < this.count; i++, k += s) {
      const x = a[k], y = a[k + 1], z = a[k + 2];
      const u = e[0] * x + e[3] * y + e[6] * z, v = e[1] * x + e[4] * y + e[7] * z, w = e[2] * x + e[5] * y + e[8] * z;
      const il = 1 / (Math.sqrt(u * u + v * v + w * w) || 1); // Vector3.normalize: chia cho (độ dài || 1)
      a[k] = u * il; a[k + 1] = v * il; a[k + 2] = w * il;
    }
    return this;
  };
  P.transformDirection = function (m) {
    const a = this.array, s = this.itemSize, o = (this.offset || 0) * s;
    if (s < 3 || !real(a)) return orig.transformDirection.call(this, m);
    const e = m.elements;
    for (let i = 0, k = o; i < this.count; i++, k += s) {
      const x = a[k], y = a[k + 1], z = a[k + 2];
      const u = e[0] * x + e[4] * y + e[8] * z, v = e[1] * x + e[5] * y + e[9] * z, w = e[2] * x + e[6] * y + e[10] * z;
      const il = 1 / (Math.sqrt(u * u + v * v + w * w) || 1);
      a[k] = u * il; a[k + 1] = v * il; a[k + 2] = w * il;
    }
    return this;
  };
  P.__hqFastGeometry = { orig };
  return P.__hqFastGeometry;
}

installFastGeometry(); // lắp ngay khi nạp module — mount.js nạp file này TRƯỚC mọi module khác của game
