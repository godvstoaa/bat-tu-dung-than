// ============================================================================
//  QUANG HỌC › CHỈ SỐ XƯƠNG BẰNG SỐ THỰC (bỏ lượt biên dịch shader đỉnh thứ hai)
//  Tệp glb ghi chỉ số xương của mỗi đỉnh bằng số nguyên 8 hoặc 16 bit, còn shader của three khai báo vec4. Direct3D 11 không có kiểu
//  «số nguyên đọc thành số thực» (USCALED), nên trình duyệt trên Windows (ANGLE) nhận bằng uint4 rồi đổi trong shader. Lúc nối chương trình
//  nó đoán mọi đầu vào là số thực, tới lần VẼ ĐẦU TIÊN mới thấy uint4: dịch lại cả shader đỉnh, ngay trên luồng chính của tiến trình đồ hoạ.
//  Lệnh nào chờ trả lời đúng lúc đó thì luồng chính của trang đứng theo. Đo 24/12 (output/vet-d3d.mjs, bản dựng, mức cao): 14 lần dịch lại,
//  1,64 giây, 7 lần rơi vào ngay sau lúc mở màn → một cú khựng 1,47 giây khi vừa vào game; cả 14 đều có «uint4 _skinIndex».
//  Đổi sang số thực 32 bit ngay lúc lưới gắn vào bộ xương, trước mọi lượt biên dịch và đẩy lên card: kiểu gốc của D3D11, đúng cái đã đoán.
//  Hàm getX, getComponent, clone, mảng .array vẫn đọc ra đúng chỉ số. Giá: thêm 8–12 byte mỗi đỉnh. Trọng số xương 8 bit chuẩn hoá vốn là kiểu gốc: giữ.
//  Tắt: ?qhoff=xuong. Đếm: qh.report().xuong (luoi: số lưới đã đổi, boDem: số bộ đệm thật, them: byte thêm)
// ============================================================================
import * as THREE from 'three';

export const xuongStats = { luoi: 0, boDem: 0, dinh: 0, them: 0, ms: 0 };
let daCai = false; // tắt (?qhoff=xuong, iPhone) thì mọi thứ y như trước
const daDoi = new WeakMap(); // bộ đệm cũ → bộ đệm mới: nhiều lưới dùng chung một bộ đệm thì vẫn dùng chung

/** Đổi tại chỗ thuộc tính skinIndex của một lưới; trả true nếu vừa đổi. Gọi lại bao nhiêu lần cũng được. */
export function xuongThuc(geo) {
  const a = geo?.attributes?.skinIndex, M = a && (a.isInterleavedBufferAttribute ? a.data.array : a.array); if (!M?.length || M instanceof Float32Array || a.isFloat16BufferAttribute) return false;
  let b = daDoi.get(a);
  if (!b) {
    const t0 = performance.now(), n = a.count, k = a.itemSize; let F;
    if (!a.isInterleavedBufferAttribute) F = new Float32Array(M); else { F = new Float32Array(n * k); for (let i = 0; i < n; i++) for (let c = 0; c < k; c++) F[i * k + c] = a.getComponent(i, c); }
    b = new THREE.BufferAttribute(F, k); b.name = a.name; daDoi.set(a, b); xuongStats.boDem++; xuongStats.dinh += n; xuongStats.them += F.byteLength - n * k * M.BYTES_PER_ELEMENT; xuongStats.ms += performance.now() - t0;
  }
  geo.setAttribute('skinIndex', b); xuongStats.luoi++; return true;
}

/** Lưới đầu, tóc của nguoi.js: chỉ mã của tôi đọc, chỉ số tới 17 → số thực 16 bit, cũng là kiểu gốc, dung lượng không đổi (8 byte mỗi đỉnh) */
const NUA = Array.from({ length: 64 }, (_, i) => THREE.DataUtils.toHalfFloat(i));
export const xuongNua = (S) => { if (!daCai) return new THREE.BufferAttribute(S, 4); const H = new Uint16Array(S.length); for (let i = 0; i < S.length; i++) H[i] = NUA[S[i]]; return new THREE.Float16BufferAttribute(H, 4); };

/** Cài một lần, trước khi nạp mô hình đầu tiên: mọi lưới có xương (glb, bản nhân, đồ đeo, thú) đều đi qua SkinnedMesh.bind */
export function caiXuong() {
  if (daCai) return false; daCai = true; const P = THREE.SkinnedMesh.prototype, bind = P.bind;
  P.bind = function (sk, m) { xuongThuc(this.geometry); return bind.call(this, sk, m); }; return true;
}

/** Bài đo: lưới có xương nào trong cảnh vẫn còn chỉ số số nguyên (phải rỗng) */
export const xuongSot = (scene) => { const S = new Set(); scene?.traverse((o) => { const a = o.isSkinnedMesh && o.geometry?.attributes.skinIndex; if (!a) return; const M = a.isInterleavedBufferAttribute ? a.data.array : a.array; if (!(M instanceof Float32Array) && !a.isFloat16BufferAttribute) S.add(o.name || o.parent?.name || '?'); }); return [...S]; };
