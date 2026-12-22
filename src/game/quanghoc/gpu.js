// QUANG HỌC › tiện ích vẽ toàn màn hình (một tam giác lớn, không cấp phát theo khung).
import * as THREE from 'three';

export const VERT = 'varying vec2 vUv; void main(){ vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }';

export function createFS(renderer) {
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  const mesh = new THREE.Mesh(geo, null); mesh.frustumCulled = false; mesh.matrixAutoUpdate = false;
  const scene = new THREE.Scene(); scene.add(mesh); scene.matrixWorldAutoUpdate = false;
  /** Vẽ `mat` vào `target` (null = màn hình); layer cho đích mảng. Gọi trong begin()/end(). */
  const pass = (mat, target, layer = 0) => { renderer.setRenderTarget(target, layer); mesh.material = mat; renderer.render(scene, cam); };
  let autoClear = true, shadowAuto = true, depth = 0;
  return {
    pass,
    begin() { if (depth++ === 0) { autoClear = renderer.autoClear; shadowAuto = renderer.shadowMap.autoUpdate; renderer.autoClear = false; renderer.shadowMap.autoUpdate = false; } },
    end(target = null) { if (--depth === 0) { renderer.autoClear = autoClear; renderer.shadowMap.autoUpdate = shadowAuto; renderer.setRenderTarget(target); } },
  };
}

export const fsMat = (frag, uniforms = {}, extra = {}) => new THREE.ShaderMaterial({
  uniforms, vertexShader: VERT, fragmentShader: frag, depthTest: false, depthWrite: false, toneMapped: false, fog: false, ...extra,
});

export function rt(w, h, { type = THREE.HalfFloatType, format = THREE.RGBAFormat, filter = THREE.LinearFilter, wrap = THREE.ClampToEdgeWrapping, depth = false, name = 'qh' } = {}) {
  const t = new THREE.WebGLRenderTarget(Math.max(1, w | 0), Math.max(1, h | 0), {
    type, format, minFilter: filter, magFilter: filter, wrapS: wrap, wrapT: wrap, depthBuffer: depth, stencilBuffer: false, generateMipmaps: false, colorSpace: THREE.NoColorSpace,
  });
  t.texture.name = name; return t;
}
const BPP = { [THREE.HalfFloatType]: 2, [THREE.FloatType]: 4, [THREE.UnsignedByteType]: 1 };
const CH = { [THREE.RGBAFormat]: 4, [THREE.RGFormat]: 2, [THREE.RedFormat]: 1 };
/** Dung lượng (byte) của một đích vẽ — cho biển đo ngân sách. */
export const rtBytes = (t) => t ? t.width * t.height * (t.depth || 1) * (BPP[t.texture.type] || 1) * (CH[t.texture.format] || 4) * (1 + (t.samples || 0)) : 0;
