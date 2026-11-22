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
  if (!LEAN.on || LEAN.gl || !g || g.userData.lean) return g; // đã cài đọc-ngược-từ-GPU cho mọi hình (installGpuReadback) → không cần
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

/**
 * NHẢ BẢN CPU CỦA MỌI HÌNH — ĐỌC LẠI TỪ GPU KHI CẦN (docs/IOS-DICH-CHUYEN-MANIFEST.md §12). Trên iPhone bộ nhớ GPU và CPU cùng
 * tính vào trần tab Safari, nên hình nào cũng đang chiếm hai lần (mảng JS + bộ đệm WebGL). three r170 gọi attribute.onUploadCallback()
 * NGAY sau gl.bindBuffer + gl.bufferData của bộ đệm mới (WebGLAttributes.createBuffer) → lấy được đúng bộ đệm đó, nhả mảng JS và
 * thay bằng hàm đọc: có mã nào đọc lại (gộp hình, sao chép, cập nhật, chọn vật) thì đọc ngược từ GPU (WebGL2 getBufferSubData)
 * ra ĐÚNG dữ liệu gốc rồi giữ lại — không còn rủi ro NaN như cách nhả mảng rỗng. Giữ: vị trí (va chạm đọc ngay sau khi dựng),
 * chỉ số, thuộc tính động / nhân bản / xen kẽ.
 */
export const GPUFREE = { bytes: 0, readback: 0 };
export function installGpuReadback(gl) {
  if (LEAN.gl) return; LEAN.gl = gl;
  globalThis.__gpuFree = GPUFREE; // đo / gỡ lỗi
  const set = THREE.BufferGeometry.prototype.setAttribute; // đánh dấu vị trí (thuộc tính three không mang tên)
  THREE.BufferGeometry.prototype.setAttribute = function (name, attr) { if (name === 'position' && attr) attr.__pos = true; return set.call(this, name, attr); };
  THREE.BufferAttribute.prototype.onUploadCallback = function () { releaseToGpu(this); };
}
function releaseToGpu(a) {
  const arr = a.array;
  if (!arr?.length || a.usage !== THREE.StaticDrawUsage || a.isInstancedBufferAttribute || a.isInterleavedBufferAttribute || a.keepCpu) return;
  if (a.itemSize === 1 && !(arr instanceof Float32Array)) return; // chỉ số (ELEMENT_ARRAY_BUFFER — không phải bộ đệm vừa gắn ở ARRAY_BUFFER)
  if (a.__pos) return;
  const gl = LEAN.gl, buf = gl.getParameter(gl.ARRAY_BUFFER_BINDING); if (!buf) return;
  const Ctor = arr.constructor, len = arr.length;
  const keep = (v) => Object.defineProperty(a, 'array', { value: v, writable: true, configurable: true, enumerable: true });
  Object.defineProperty(a, 'array', {
    configurable: true, enumerable: true,
    get() {
      const v = new Ctor(len);
      if (gl.isBuffer(buf)) { gl.bindBuffer(gl.COPY_READ_BUFFER, buf); gl.getBufferSubData(gl.COPY_READ_BUFFER, 0, v); gl.bindBuffer(gl.COPY_READ_BUFFER, null); GPUFREE.readback++; }
      keep(v); return v;
    },
    set(v) { keep(v); },
  });
  GPUFREE.bytes += arr.byteLength;
}
