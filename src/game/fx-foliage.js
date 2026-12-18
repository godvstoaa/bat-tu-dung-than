// ============================================================================
//  HUYỀN GIỚI — GIÓ LÁ THỐNG NHẤT WIND-V2
//  (docs/GAME-SIEU-THUC-THIET-KE.md §2.1–2.2, §4.3).
//  • WIND: một bộ uniform dùng chung { uT, uDir, uGust } — hướng LẤY ĐÚNG
//    water.wind(t) (cùng nguồn với mặt nước: sông và lá cùng chiều), sức gió
//    theo wind(t).speed. Hôm nay 3 hệ gió lệch nhịp: rừng windU (forest.js:21),
//    phố WIND = performance.now() (citydress3d.js:74), cỏ gust riêng (grass.js:104).
//  • applyWindV2() / windDepthMat(): inject sau #include <begin_vertex> đúng
//    công thức §2.1 — pha theo vị trí instance, 2 tần số sway + jit 6.3, gust
//    2 tần số, thân cũng lay (nền 12%); customDepthMaterial copy CHÍNH XÁC
//    displacement + map/alphaTest → bóng lá lắc khớp ngọn (kỹ thuật foliage #2–#3).
//  • windifyForest(): thay gió rừng cũ (chỉ tán y>2.5, biên 0.016) bằng V2;
//    sweepCityWind(): cây phố giữ nguyên logic mùa/màu của windMat, chỉ đổi
//    đồng hồ + hướng + thân lay, và gắn bóng đồng bộ (bộ bóng .vc của phố).
//  • Cỏ / hoa quanh người chơi: ĐÃ DỜI sang src/game/flora/ (createFlora thay createGrassFX cũ) — 27/11 dọn hệ cỏ cũ.
// ============================================================================
import * as THREE from 'three';
import { wind } from './water.js';
import { seasonOf } from './season.js';
import { rng } from './textures.js';

// --- §2.1 uniform gió dùng chung — MỘT CHỖ DUY NHẤT cho mọi foliage instance ---
export const WIND = {
  uT: { value: 0 },
  uDir: { value: new THREE.Vector2(0.82, 0.48) },
  uGust: { value: 1 },
};
/** cập nhật mỗi khung từ đồng hồ thế giới; hướng = water.wind(t) (sông và lá cùng chiều) */
export function tickWind(t) {
  WIND.uT.value = t;
  const w = wind(t);
  WIND.uDir.value.set(w.dx, w.dz);
  WIND.uGust.value = 0.7 + 0.3 * Math.min(1, w.speed / 5.6);
}

const WIND_DECL = 'uniform float uT; uniform vec2 uDir; uniform float uGust;\n';
/**
 * Khối GLSL gió §2.1 — dùng chung cho material chính VÀ customDepthMaterial
 * (copy chính xác để bóng khớp ngọn thật). pha lấy từ cột dịch chuyển của
 * instanceMatrix nên mỗi cây trong InstancedMesh lắc lệch pha tự nhiên.
 */
function windChunk({ amp = 1, treeH = 1, trunk = false }) {
  const a = (+amp).toFixed(3), H = (+treeH).toFixed(2);
  return `
#ifdef USE_INSTANCING
  vec3 w2ip = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
#else
  vec3 w2ip = vec3(0.0);
#endif
float w2ph = dot(w2ip.xz, vec2(0.131, 0.173));
float w2h = clamp(position.y / ${H}, 0.0, 1.0);
float w2g = sin(uT * 0.37 + w2ip.x * 0.021 + w2ip.z * 0.013) * 0.45 + sin(uT * 0.13 + w2ph * 0.05) * 0.25 + 0.4; // gust 2 tần số
// hằng số 0.020/0.008/0.015 của §2.1 tính theo CHIỀU CAO CHUẨN HOÁ 1 (cây phố: instance scale ~8 m nhân giúp
// thành ~0.02-0.28 m). Rừng lib_ / thủ tục có geometry mét thật, instance scale ≈1 → phải nhân ${H} để ra
// biên độ mét (~2.8% chiều cao): không nhân thì tán 13 m chỉ lệch ~0.031 m — vô invisible (finding vòng 1).
float w2s = (sin(uT * 1.3 + w2ph) * 0.020 + sin(uT * 3.9 + w2ph * 1.7) * 0.008) * ${H} * ${a} * ${trunk ? '(w2h * w2h * 0.88 + 0.12)' : 'w2h * w2h'} * w2g * uGust;
float w2j = ${trunk ? '0.0' : `sin(uT * 6.3 + w2ph * 3.1 + position.y * 5.0) * 0.015 * ${H} * ${a} * w2h`};
transformed.x += uDir.x * w2s + uDir.y * w2j;
transformed.z += uDir.y * w2s - uDir.x * w2j;`;
}

/** Ghi đè onBeforeCompile của một material bằng gió V2 (KHÔNG đụng nhà/đá). */
export function applyWindV2(mat, { amp = 1, treeH = 1, trunk = false, normalFlip = false, key = 'wind-v2' } = {}) {
  const chunk = windChunk({ amp, treeH, trunk });
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, WIND);
    sh.vertexShader = WIND_DECL + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>${chunk}`);
    if (normalFlip) sh.fragmentShader = sh.fragmentShader
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal);'); // thẻ lá 2 mặt: không lật pháp tuyến mặt sau
  };
  mat.customProgramCacheKey = () => `${key}:${amp}:${treeH}:${trunk}`;
  return mat;
}

/** Bóng đồng bộ: MeshDepthMaterial RGBADepthPacking + map/alphaTest, CHÍNH XÁC displacement như vật liệu chính. */
export function windDepthMat(src, opts = {}, key = 'wind-v2-depth') {
  const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: src?.map || null, alphaTest: src?.alphaTest || 0 });
  applyWindV2(d, { ...opts, key });
  return d;
}

// --- rừng (forest.js): thay gió cũ «chỉ tán y>2.5» bằng V2 + bóng đồng bộ ---
const FOREST_H = [13, 10]; // forest.js SPECIES theo thứ tự Object.entries: pine, leaf
export function windifyForest(group) {
  // material tán/thân DÙNG CHUNG giữa near/vừa (và giữa 2 biến thể) → vá material một lần,
  // nhưng customDepthMaterial phải gán cho TỪNG mesh (sau lần vá cacheKey đổi nên nhận diện qua userData)
  const cnt = { fol: 0, bark: 0, imp: 0 }, depthCache = new Map();
  let depth = 0;
  group.traverse((o) => {
    if (!o.isMesh || !o.material) return;
    const m = o.material;
    if (!m.userData.windV2Forest) {
      let kind = null;
      if (m.customProgramCacheKey?.() === 'foliage-v1') kind = 'fol'; // tán lá (thẻ lá hai mặt)
      // thân: MeshStandardMaterial KHÔNG có cacheKey riêng — mặc định Material.customProgramCacheKey()
      // trả về onBeforeCompile.toString() (không phải rỗng!) nên phải soi thuộc tính có sẵn trên chính nó;
      // terrain / nước trong cùng group đều GÁN cacheKey riêng → loại được
      else if (!Object.hasOwn(m, 'customProgramCacheKey') && m.isMeshStandardMaterial && m.map && !m.transparent && !m.vertexColors) kind = 'bark';
      else if (m.isMeshLambertMaterial && m.map && m.alphaTest) kind = 'imp'; // impostor xa (2 biến thể × 2 loài)
      if (!kind) return;
      m.userData.windV2Forest = kind;
      const HS = kind === 'imp' ? [13, 13, 10, 10] : FOREST_H; // theo thứ tự thêm: pine v0/v1, leaf v0/v1
      const H = HS[Math.min(cnt[kind], HS.length - 1)]; cnt[kind]++;
      if (kind === 'imp') { applyWindV2(m, { amp: 0.35, treeH: H, key: 'impostor-wind-v2' }); return; } // wobble nhẹ
      const opts = { amp: 1.0, treeH: H, trunk: kind === 'bark' }; // thân cũng lay: nền 12%
      applyWindV2(m, { ...opts, normalFlip: kind === 'fol', key: kind === 'fol' ? 'foliage-wind-v2' : 'bark-wind-v2' });
      depthCache.set(m, windDepthMat(m, opts));
    }
    const d = depthCache.get(m);
    if (d) { o.customDepthMaterial = d; depth++; } // bóng lá lắc khớp ngọn — kể cả mesh cùng material
  });
  return depth;
}

// --- cây phố (citydress3d.js windMat «tree-wind-*»): giữ mùa/màu, đổi đồng hồ + hướng + thân lay ---
// khối gió cũ (citydress3d.js:259-260) — hai dòng literal, không nội suy
const CITY_OLD_WIND = /transformed\.x \+= \(sin\(uWind \* 1\.3 \+ ph\)[\s\S]*?transformed\.z \+= \(cos\(uWind \* 1\.05 \+ ph \* 0\.8\)[^;]*;/;
function unifyCityMat(m) {
  const key = m.customProgramCacheKey(); // 'tree-wind-<amp>-<vc|map>-<flat>-<sp>'
  const f = key.split('-');
  const amp = parseFloat(f[2]) || 1, flat = f[4] === 'true';
  const orig = m.onBeforeCompile;
  const chunk = `float w2h = clamp(position.y, 0.0, 1.0); // cây phố: hình học chuẩn hoá cao 1 (uTreeH = 1)
  float w2g = sin(uWind * 0.37 + wp.x * 0.021 + wp.y * 0.013) * 0.45 + sin(uWind * 0.13 + ph * 0.05) * 0.25 + 0.4;
  float w2s = (sin(uWind * 1.3 + ph) * 0.020 + sin(uWind * 3.9 + ph * 1.7) * 0.008) * ${amp.toFixed(3)} * ${flat ? '1.0' : '(w2h * w2h * 0.88 + 0.12)'} * w2g * uGust;
  float w2j = ${flat ? '0.0' : `sin(uWind * 6.3 + ph * 3.1 + position.y * 5.0) * 0.015 * ${amp.toFixed(3)} * w2h`};
  transformed.x += uDir.x * w2s + uDir.y * w2j;
  transformed.z += uDir.y * w2s - uDir.x * w2j;`;
  m.onBeforeCompile = (sh) => {
    orig(sh); // mùa (uSeasonTint/uSparse) + màu + thẻ lá giữ nguyên
    sh.uniforms.uWind = WIND.uT; // đồng hồ chung — hết lệch nhịp performance.now()
    sh.uniforms.uDir = WIND.uDir;
    sh.uniforms.uGust = WIND.uGust;
    sh.vertexShader = 'uniform vec2 uDir; uniform float uGust;\n' + sh.vertexShader;
    if (CITY_OLD_WIND.test(sh.vertexShader)) sh.vertexShader = sh.vertexShader.replace(CITY_OLD_WIND, chunk);
    else console.warn('[fx-foliage] cây phố: khối gió cũ không khớp — chỉ đồng bộ đồng hồ');
  };
  m.customProgramCacheKey = () => `${key}:w2`;
}
/** quét định kỳ (cây phố dựng dần theo ô): vá material một lần + gắn bóng đồng bộ cho mesh đổ bóng. */
export function sweepCityWind(root) {
  root.traverse((o) => {
    if (!o.isMesh || !o.material) return;
    const m = o.material;
    if (!(m.customProgramCacheKey?.() || '').startsWith('tree-wind-')) return;
    if (!m.userData.windV2) { m.userData.windV2 = true; unifyCityMat(m); }
    if (o.castShadow && !o.userData.windV2Depth) { // bộ bóng .vc của phố: patch cùng displacement
      o.userData.windV2Depth = true;
      const key = m.customProgramCacheKey();
      const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: m.map || null, alphaTest: m.alphaTest || 0 });
      d.onBeforeCompile = m.onBeforeCompile; // chính xác đoạn displacement của vật liệu chính
      d.customProgramCacheKey = () => `${key}:depth`;
      o.customDepthMaterial = d;
    }
  });
}
