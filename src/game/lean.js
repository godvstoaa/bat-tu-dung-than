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

/** iOS: mọi ảnh nạp qua ImageBitmapLoader (GLTFLoader của assets VÀ của các bộ nạp riêng — cây cổ thụ tienphu/bigtrees…) thu nhỏ
 *  cạnh dài ≤ max ngay khi giải mã xong. Trên iPhone bộ nhớ GPU tính chung vào trần ~1,5 GB của tab Safari
 *  (docs/IOS-DICH-CHUYEN-MANIFEST.md §11). Giữ nguyên alpha (premultiplyAlpha none) để lá cây cắt alpha không viền đen. */
export function capBitmaps(max) {
  const proto = THREE.ImageBitmapLoader.prototype;
  if (proto.__capped) return; proto.__capped = true;
  const load = proto.load;
  proto.load = function (url, onLoad, onProgress, onError) {
    return load.call(this, url, (bmp) => {
      if (!onLoad) return;
      if (!bmp || Math.max(bmp.width, bmp.height) <= max) { onLoad(bmp); return; }
      const k = max / Math.max(bmp.width, bmp.height);
      createImageBitmap(bmp, { resizeWidth: Math.max(1, Math.round(bmp.width * k)), resizeHeight: Math.max(1, Math.round(bmp.height * k)), resizeQuality: 'high', premultiplyAlpha: 'none', colorSpaceConversion: 'none' })
        .then((s) => { try { bmp.close(); } catch (e) { /* */ } onLoad(s); }, () => onLoad(bmp));
    }, onProgress, onError);
  };
}
