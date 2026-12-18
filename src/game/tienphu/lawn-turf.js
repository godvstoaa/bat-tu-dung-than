// ============================================================================
//  THẢM CỎ TIÊN PHỦ — vẽ kết cấu cỏ thật lên mặt thảm (trước đây là MỘT MÀU PHẲNG: mats.js › lawn).
//  Dùng tile cỏ nướng từ Blender (public/models/flora-turf-alb*.webp — cùng master với nền đất thế giới mở,
//  docs/designs/CO-THAT-VA-NHAN-VAT-BLENDER-2026-11-25.md §4.4), lấy mẫu theo toạ độ THẾ GIỚI ở hai tỉ lệ
//  (3,2 m và 13 m xoay 45° — y như shader địa hình) + nhiễu mảng lớn. Màu trung bình vẫn do `material.color`
//  quyết định (mùa × màu nền chữ ký từng phủ) nên sắc từng phủ không đổi; tile chưa nạp xong / hỏng → giữ màu phẳng.
//  Một program chung cho mọi thảm (`tp-lawn-turf-v1`); texture nạp MỘT lần cho cả phiên, chia sẻ.
//
//  HAI CỠ TILE (26/11/2026 — việc «Cỏ giống thật» đợt 2: tile 512² cho 3,2 m bị mờ khi lại gần):
//    · 1024²  models/flora-turf-alb-1k.webp (4 MB + mip 5,3 MB GPU) — chỉ bậc đồ hoạ high / mid;
//    · 512²   models/flora-turf-alb.webp     (1,3 MB GPU)          — bậc low (tiết kiệm bộ nhớ iPhone: game từng sập tab
//      vì tràn bộ nhớ) và mọi trường hợp không chắc chắn.
//  Bậc lấy đúng chỗ game đã ghi (render3d.js › pickQuality: localStorage «huyenquan:quality» = low | mid | high).
//  Chưa ghi (để tự chọn) → không biết máy là bậc nào: máy cảm ứng / GPU phần mềm đang là mid «mỏng» hoặc low → 512²;
//  còn lại (máy bàn để tự chọn) → 1024². Thiếu file / lỗi mạng → quay về 512² — thảm không bao giờ mất texture.
// ============================================================================
import * as THREE from 'three';

const TILE = 3.2;
export const TURF_FILES = Object.freeze({ sd: 'models/flora-turf-alb.webp', hd: 'models/flora-turf-alb-1k.webp' });

/** File tile cho máy này — hàm thuần (test được trong Node): quality = giá trị đã ghi ('low'|'mid'|'high'|null), coarse = máy cảm ứng, softGl = GPU phần mềm. */
export function pickTurfFile({ quality = null, coarse = false, softGl = false } = {}) {
  if (quality === 'low') return TURF_FILES.sd;
  if (quality === 'mid' || quality === 'high') return TURF_FILES.hd;
  return (coarse || softGl) ? TURF_FILES.sd : TURF_FILES.hd;
}
function tierNow() {
  let quality = null, coarse = false, softGl = false;
  try { quality = (localStorage.getItem('huyenquan:quality') || '').trim() || null; } catch (e) { /* không có localStorage */ }
  try { coarse = matchMedia('(pointer: coarse)').matches; softGl = document.documentElement.dataset.hqSoftGl === '1'; } catch (e) { /* chưa có DOM */ }
  return { quality, coarse, softGl };
}
/** cờ gỡ lỗi (tiền lệ ?turf=off của ground-tile.js): ?turf=512 luôn lấy 512² · ?turf=1k luôn lấy 1024² — để chụp ảnh so trước / sau. */
function forcedFile() {
  try {
    const v = new URLSearchParams(location.search).get('turf');
    return v === '512' ? TURF_FILES.sd : v === '1k' ? TURF_FILES.hd : null;
  } catch (e) { return null; }
}

// albedo trung bình của tile (sRGB 92,120,58 → tuyến tính): chia cho nó để màu vật liệu giữ vai trò màu trung bình
const MEAN = new THREE.Color().setRGB(92 / 255, 120 / 255, 58 / 255, THREE.SRGBColorSpace);
const live = new Set();
let turf = null, request = null;

// MÀU THẢM THEO PHỦ → HỆ CỎ 3D (flora/*): thảm có màu trung bình chính là `material.color` (kết cấu chỉ đổi quanh màu đó), còn lá +
// thẻ cỏ nướng theo màu cỏ ngoài trời. Không bù thì cỏ dại xanh đậm lấm tấm trên thảm phủ, và ở phủ chọn mùa (tuyết, úa) cỏ vẫn xanh.
// estate3d.js ghi nhận màu thảm khi dựng phủ (noteLawnColour); hệ cỏ hỏi lại rồi đổi sắc lá + thẻ về màu này, giữ độ sáng
// tương đối (flora.js › update, flora-shaders.js › FRAG_LAWN).
const LAWN_COLOURS = new Map(); // m.h → [r, g, b] tuyến tính
export function noteLawnColour(m, mat) { if (m?.heaven && mat?.color) LAWN_COLOURS.set(m.h, [mat.color.r, mat.color.g, mat.color.b]); }
/** màu thảm trung bình [r, g, b] tuyến tính của phủ tiên đang đứng; null = thành thị (phủ thường không có thảm riêng) hoặc phủ chưa dựng */
export function lawnColourOf(m) { const c = m?.heaven ? LAWN_COLOURS.get(m.h) : null; return c || null; }

/** chỗ trống 1×1 màu trắng dùng chung MỘT thể hiện cho sampler khi tile chưa về (không tạo mới mỗi vật liệu) */
let blankTex = null;
function blank() {
  if (!blankTex) {
    blankTex = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1, THREE.RGBAFormat);
    blankTex.needsUpdate = true;
  }
  return blankTex;
}

function loadOne(file) {
  return new Promise((resolve, reject) => {
    new THREE.TextureLoader().load(new URL(file, document.baseURI).href, (t) => {
      t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = Math.min(8, t.anisotropy || 8);
      turf = t; t.name = `turf:${t.image?.width || '?'}px`;
      for (const u of live) { u.uTurf.value = t; u.uOn.value = 1; }
      live.clear(); // tile đã có: không giữ tham chiếu uniform vật liệu cũ để GC thu hồi khi dỡ phủ
      resolve(t);
    }, undefined, () => reject(new Error('không nạp được ' + file)));
  });
}

function loadTurf() {
  if (turf) return;
  if (!request) {
    const files = [forcedFile() || pickTurfFile(tierNow()), TURF_FILES.sd]; // [chính, dự phòng 512²]
    const step = () => loadOne(files[0]).catch(() => { if (files.length > 1) { files.shift(); return step(); } throw new Error('thiếu mọi bản tile'); });
    request = step().catch(() => { request = null; /* thiếu file → thảm giữ màu phẳng, không báo lỗi ra màn hình */ return null; });
  }
  return request;
}

/** Bật kết cấu cỏ cho một vật liệu thảm (MeshStandardMaterial). Gọi lại sau mỗi lần clone — Material.copy không chép onBeforeCompile. */
export function turfLawn(mat) {
  const U = { uTurf: { value: turf || blank() }, uOn: { value: turf ? 1 : 0 }, uTurfMean: { value: MEAN } };
  if (!turf) {
    live.add(U);
    mat.addEventListener?.('dispose', () => live.delete(U));
  }
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vTurfWP;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvTurfWP = (modelMatrix * vec4(position, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
uniform sampler2D uTurf; uniform float uOn; uniform vec3 uTurfMean; varying vec3 vTurfWP;
float turfHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float turfNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(turfHash(i), turfHash(i + vec2(1.0, 0.0)), f.x), mix(turfHash(i + vec2(0.0, 1.0)), turfHash(i + vec2(1.0, 1.0)), f.x), f.y); }`)
      .replace('#include <map_fragment>', `#include <map_fragment>
if (uOn > 0.5) {
  vec2 wp = vTurfWP.xz;
  vec2 uA = wp / ${TILE.toFixed(2)};
  vec2 uB = vec2(wp.x * 0.7071 - wp.y * 0.7071, wp.x * 0.7071 + wp.y * 0.7071) / 13.0;
  float far = smoothstep(55.0, 150.0, length(vTurfWP - cameraPosition));
  vec3 a = textureGrad(uTurf, uA, dFdx(uA), dFdy(uA)).rgb, b = textureGrad(uTurf, uB, dFdx(uB), dFdy(uB)).rgb;
  vec3 t = mix(mix(a, b, 0.35), b, far);
  float m = turfNoise(wp * 0.19) * 0.5 + turfNoise(wp * 0.061 + 7.3) * 0.3 + turfNoise(wp * 0.021 + 3.1) * 0.2; // mảng 1,5–5 m · 5–16 m · 16–48 m
  diffuseColor.rgb *= (t / uTurfMean) * (0.74 + 0.52 * m); // ±26 %: nhìn từ camera game (10–40 m) thảm vẫn có mảng chứ không một màu
}`);
  };
  mat.customProgramCacheKey = () => 'tp-lawn-turf-v2';
  // tile chưa nạp → kích hoạt nạp một lần cho cả phiên
  if (!turf) loadTurf();
  return mat;
}

/** Nhân bản một thảm đã bật kết cấu rồi bật lại (dùng ở chỗ nhuộm màu nền chữ ký từng phủ). */
export function cloneTurfLawn(mat) { return turfLawn(mat.clone()); }

/** chỉ để kiểm thử: trạng thái nạp tile ('ready' | 'loading' | 'missing') */
export const turfState = () => (turf ? 'ready' : request ? 'loading' : 'missing');
/** chỉ để kiểm thử: cỡ pixel của tile đã nạp (0 = chưa có) */
export const turfSize = () => (turf && turf.image && turf.image.width) || 0;
