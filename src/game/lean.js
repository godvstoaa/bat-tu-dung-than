// ============================================================================
//  CHẾ ĐỘ GỌN BỘ NHỚ (iOS) — docs/IOS-DICH-CHUYEN-MANIFEST.md §8
//  Safari / WKWebView giết trang khi tiến trình trang vượt trần bộ nhớ. Đo 2026-11-22 (giả lập iPhone): tiến trình trang
//  1,45 GB lúc vừa vào game, mỗi lần dịch chuyển vọt +100–300 MB. Phần lớn là BẢN SAO trên CPU của thứ đã nằm trên GPU.
//  leanGeometry(): hình đã gộp xong (mergeStatic, phần nhà estatekit) — sau khi three đẩy lên GPU thì nhả mảng pháp tuyến /
//  UV / màu trên CPU. GIỮ vị trí + chỉ số (va chạm rasterJob, chọn vật bằng tia, khung bao). Chỉ dùng cho hình KHÔNG bị gộp /
//  sao chép lại về sau (đọc lại mảng đã nhả cho ra NaN).
// ============================================================================
import * as THREE from 'three';

export const IOS = typeof navigator !== 'undefined' && (/iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));
export const LEAN = { on: false };

const KEEP = new Set(['position']);
function freeAfterUpload() { if (this.usage === THREE.StaticDrawUsage && this.array?.length) this.array = new this.array.constructor(0); }

export function leanGeometry(g) {
  if (!LEAN.on || !g || g.userData.lean) return g;
  g.userData.lean = true;
  for (const [k, a] of Object.entries(g.attributes)) if (!KEEP.has(k) && !a.isInterleavedBufferAttribute) a.onUpload(freeAfterUpload);
  return g;
}
export function leanTree(root) {
  if (LEAN.on && root) root.traverse((o) => { if (o.isMesh && !o.isInstancedMesh && !o.isSkinnedMesh && o.geometry) leanGeometry(o.geometry); });
  return root;
}
