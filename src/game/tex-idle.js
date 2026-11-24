// iOS (docs/IOS-DICH-CHUYEN-MANIFEST.md §25): nhật ký iPhone 2026-11-24 11:29 — Sơn Môn → dịch chuyển thẳng tới phủ 286, dựng trọn, 6 lượt
// khối va chạm xong, rồi chết im lặng. Đo giả lập ở phủ 286: 294 MB texture GPU, trong đó 111 MB thuộc vật liệu trong cảnh mà KHÔNG được vẽ
// (phần lớn Sơn Môn cách 5.500 m — canvas, KTX2, DataTexture), đều còn dữ liệu CPU để nạp lại.
// Cách làm: đóng dấu «kỳ» lên vật liệu mỗi lần three vẽ nó (Material.onBeforeRender mặc định rỗng); mỗi 5 s tăng kỳ (chỉ khi trang đang vẽ);
// texture chỉ thuộc vật liệu không được vẽ ≥ IDLE kỳ và còn nạp lại được thì texture.dispose() — chỉ nhả bản GPU, đối tượng giữ nguyên;
// vẽ lại thì three tự đẩy lên GPU (cùng ảnh, cùng cỡ — không đổi hình). Texture bị đẩy lên lại mà vẫn «không thấy vẽ» (dùng qua đường
// khác: uniform tự gắn, onBeforeCompile…) thì ghim, không nhả nữa → không nạp đi nạp lại.
import * as THREE from 'three';

const PERIOD = 5000, IDLE = 6; // 6 kỳ × 5 s = 30 s không vẽ
let epoch = 1, draws = 0, last = 0, root = null;
const pinned = new WeakSet(), freed = new WeakSet();

export function startTexIdle(scene) {
  if (root) return;
  root = scene;
  THREE.Material.prototype.onBeforeRender = function () { this.__ep = epoch; draws++; };
}

const reloadable = (t) => !t.isRenderTargetTexture && !t.isVideoTexture && !t.isDepthTexture && !t.isFramebufferTexture && !t.userData?.cpuFreed
  && (t.isCompressedTexture ? t.mipmaps?.length > 0 : !!(t.image && (t.image.data || t.image.width)));

export function texIdleTick(now = performance.now()) {
  if (!root || now - last < PERIOD) return;
  last = now;
  if (draws < 30) { draws = 0; return; } // trang ẩn / không vẽ → không tính kỳ, khỏi nhả hàng loạt lúc hiện lại
  draws = 0; epoch++;
  const used = new Set(), cand = new Set();
  const texOf = (m, cb) => { for (const k in m) { const v = m[k]; if (v && v.isTexture) cb(v); } if (m.uniforms) for (const k in m.uniforms) { const v = m.uniforms[k]?.value; if (v && v.isTexture) cb(v); } };
  root.traverse((o) => {
    for (const m of [].concat(o.material || [])) {
      if (!m) continue;
      if (epoch - (m.__ep ?? epoch) < IDLE) texOf(m, (t) => used.add(t)); // vật liệu mới (chưa có dấu) coi như đang dùng
      else texOf(m, (t) => cand.add(t));
      if (m.__ep === undefined) m.__ep = epoch;
    }
  });
  let n = 0;
  for (const t of cand) {
    if (used.has(t) || pinned.has(t) || !reloadable(t)) continue;
    if (t.__gpu === false) continue; // đã nhả, chưa ai đẩy lên lại
    // đã nhả rồi bị đẩy lên lại trong IDLE kỳ gần đây mà vật liệu của nó không hề được vẽ → dùng qua đường khác → ghim
    if (freed.has(t) && t.__upEp > epoch - IDLE) { pinned.add(t); continue; }
    if (!freed.has(t)) { const prev = t.onUpdate; t.onUpdate = function (x) { t.__upEp = epoch; t.__gpu = true; if (prev) prev.call(this, x); }; }
    t.__gpu = false; freed.add(t);
    t.dispose(); n++;
  }
  if (n) globalThis.__texIdle = (globalThis.__texIdle || 0) + n;
}
