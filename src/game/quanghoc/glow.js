// QUANG HỌC › đốm đèn của cả thành phố nhìn từ xa: một lệnh vẽ, ~12.000 điểm. Gần thì mờ đi, nhường cho đèn lồng thật.
import * as THREE from 'three';

export function createGlow(cap = 20480) {
  const g = new THREE.BufferGeometry(), a = (n) => { const b = new THREE.BufferAttribute(new Float32Array(cap * n), n); b.setUsage(THREE.DynamicDrawUsage); return b; };
  g.setAttribute('position', a(3)); g.setAttribute('aC', a(4)); g.setDrawRange(0, 0); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
  const u = { uK: { value: 0 }, uT: { value: 0 }, uPx: { value: 800 }, uCam: { value: new THREE.Vector3() } };
  const m = new THREE.ShaderMaterial({
    name: 'QuangHocGlow', uniforms: u, transparent: true, depthWrite: false, depthTest: true, fog: false, toneMapped: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */`attribute vec4 aC; uniform float uK, uT, uPx; uniform vec3 uCam; varying vec3 vC;
      void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); float d = length(position - uCam), house = step(0.0, -aC.w), s = 0.85 * uPx / max(d, 1.0), px = clamp(s, 1.6, 30.0);
        float near = mix(smoothstep(9.0, 26.0, d), smoothstep(60.0, 130.0, d), house), ph = fract(position.x * 0.37 + position.z * 0.73) * 6.2832;
        float k = uK * abs(aC.w) * near * min(1.0, pow(s / 1.6, 0.62)) * exp(-d * 0.00034) * (0.90 + 0.10 * sin(uT * (2.1 + ph * 0.4) + ph));
        vC = aC.rgb * k; gl_PointSize = px; gl_Position = projectionMatrix * mv; if (k < 0.004) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); }`,
    fragmentShader: 'varying vec3 vC; void main() { vec2 q = gl_PointCoord * 2.0 - 1.0; float r = dot(q, q); if (r > 1.0) discard; float k = (1.0 - r); gl_FragColor = vec4(vC * (k * k * k + 0.10 * k), 1.0); }',
  });
  const p = new THREE.Points(g, m); p.frustumCulled = false; p.renderOrder = 7; p.name = 'qh-glow'; p.matrixAutoUpdate = false; p.visible = false;
  return {
    points: p, u,
    /** list(put): put(x, y, z, r, g, b, power, isHouse) */
    fill(list) { const P = g.attributes.position.array, C = g.attributes.aC.array; let n = 0; list((x, y, z, r, gg, b, w, house) => { if (n >= cap) return; P[n * 3] = x; P[n * 3 + 1] = y; P[n * 3 + 2] = z; C[n * 4] = r; C[n * 4 + 1] = gg; C[n * 4 + 2] = b; C[n * 4 + 3] = house ? -w : w; n++; }); g.setDrawRange(0, n); g.attributes.position.needsUpdate = g.attributes.aC.needsUpdate = true; return n; },
    update(camera, t, k, h) { p.visible = k > 0.01; if (!p.visible) return; u.uK.value = k; u.uT.value = t; u.uPx.value = h / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))); u.uCam.value.copy(camera.position); },
  };
}
