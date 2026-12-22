// ============================================================================
//  QUANG HỌC — tầng tạo ảnh của game (docs/QUANG-HOC-MANIFEST.md)
//  render3d.js chỉ gọi: createQuangHoc(...) · applyTime(...) · frame(...) · pipeline.render()
//  Tắt để so sánh: ?qh=off — mọi thứ trở về đường ống cũ, không đổi một vật liệu nào.
// ============================================================================
import * as THREE from 'three';
import { installHook, isInstalled, U, I, setU, getU, hookStats } from './chunks.js';
import { createFS, rtBytes } from './gpu.js';
import { solar, luma } from './atmos.js';
import { createSky, createDome, createEnvScene } from './sky.js';
import { createPipeline } from './post.js';
import { createField } from './field.js';
import { createScreen } from './screen.js';
import { createClouds } from './clouds.js';
import { createFarlands } from './farlands.js';
import { createGlow } from './glow.js';
import { mocStats } from './moc.js';
export { initMoc } from './moc.js';

const Q = typeof location === 'undefined' ? new URLSearchParams() : new URLSearchParams(location.search);
export const QH_ON = Q.get('qh') !== 'off' && installHook();
const off = new Set((Q.get('qhoff') || '').split(',')); // đo từng phần: ?qhoff=ao,field,vol,cloud,lamp,bloom

const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;

// đơn vị game: độ rọi mặt trời ngoài khí quyển. 4,2 → tường trắng có nắng rơi vào 78 % sRGB ở phơi sáng ngày
/** Bảng số chỉnh tay (đọc / sửa sống khi dò ảnh: __hq.renderer.qh.P). */
export const P = {
  sun: 4.2, sky: 2.7, ref: 0.95, adapt: 0.62,          // nắng, hệ số trời, mốc thích nghi, độ thích nghi khi trời tối dần
  moon: 0.95, moonSky: 2.7,                            // trăng: đèn hướng, trời
  exp: [2.45, 3.1], key: [0.62, 0.24], auto: 0.55, evMax: 1.1, // phơi sáng tay ngày / đêm, đích đo, độ kéo, trần kéo
  fog: 0.00036, fogDusk: 0.00052, fogNight: 0.00016, fogRay: 0.000034, fogH: 170,
  bounce: 1.5, vis: 0.85, ao: 1, contact: 0.85,
  lamp: 2.4, lampFall: 0.20, volSun: 0.0011, volLamp: 0.0028,
  bloom: [0.045, 0.075], cloudSun: 2.2, cloudAmb: 1.25, cloudCover: 0.47, cloudShadow: [0.72, 0.4], glow: 5.5, albedo: 0.66, macro: 0.16,
};
const GROUND = [0.30, 0.265, 0.215]; // màu đất đá trung bình của thành (ART_BIBLE §5, tông chủ đạo)
const MOON = [0.50, 0.66, 1.0];

export function capsOf({ quality, coarse, ios }) {
  if (quality === 'low') return { tier: 1, N: 256, lutW: 96, msaa: 0, smaa: false, ao: false, vol: false, cloud: 0, pipe: false };
  if (coarse || ios) return { tier: 1, N: 256, lutW: 96, msaa: 0, smaa: false, ao: false, vol: false, cloud: 0, pipe: true };
  if (quality === 'mid') return { tier: 2, N: 512, lutW: 192, msaa: 0, smaa: false, ao: true, vol: false, cloud: 512, pipe: true };
  return { tier: 3, N: 1024, lutW: 192, msaa: 4, smaa: true, ao: true, vol: true, cloud: 1024, pipe: true };
}

export function createQuangHoc({ renderer, scene, camera, sun, hemi, fill, fog, world, quality, coarse = false, ios = false, moc = null }) {
  if (!QH_ON || !isInstalled()) return null;
  const caps = capsOf({ quality, coarse, ios });
  const fs = createFS(renderer), state = { bloomK: 0.055 };
  const glow = createGlow(); scene.add(glow.points);
  const field = createField(renderer, fs, { N: caps.N, world, on: !off.has('field'), onLamps: (a) => { glow.fill((put) => { for (let i = 0; i < a.length; i += 8) put(a[i], a[i + 1], a[i + 2], a[i + 3], a[i + 4], a[i + 5], a[i + 6], a[i + 7]); }); } });
  U.qhField.value = field.texture;
  const white = new THREE.DataTexture(new Uint8Array([255, 255, 0, 0]), 1, 1); white.needsUpdate = true; U.qhScreen.value = white;
  const sky = createSky(renderer, fs);
  const pipeline = caps.pipe ? createPipeline({ renderer, scene, camera, fs, msaa: caps.msaa, smaa: caps.smaa, bloom: !off.has('bloom'), state }) : null;
  const screen = pipeline && caps.ao && !off.has('ao') ? createScreen({ renderer, fs, camera, sun, pipeline, high: caps.tier >= 3, vol: caps.vol && !off.has('vol') }) : null;
  if (!screen) caps.ao = false;
  renderer.toneMapping = THREE.CustomToneMapping; // đường vẽ thẳng (mức thấp) dùng cùng đường cong

  const domeU = { uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunDisc: { value: new THREE.Vector3() }, tCloud: { value: null }, uCloudOn: { value: 0 }, uCloudSun: { value: new THREE.Vector3() }, uCloudAmb: { value: new THREE.Vector3() }, uTime: { value: 0 } };
  const dome = createDome(domeU); scene.add(dome);
  const clouds = pipeline && caps.cloud && !off.has('cloud') ? createClouds({ renderer, fs, field, size: caps.cloud }) : null;
  if (clouds) { domeU.tCloud.value = clouds.texture; domeU.uCloudOn.value = 1; } else caps.cloud = 0;
  const far = off.has('far') ? null : createFarlands({ high: caps.tier >= 2 });
  if (far) { scene.add(far.group); camera.far = 16000; camera.updateProjectionMatrix(); }
  const env = createEnvScene(), pmrem = new THREE.PMREMGenerator(renderer);
  let envRT = null, envKey = '';

  const A = U.qhU.value;
  setU(I.misc, 0, 0, caps.N, caps.lutW);
  setU(I.surf, 0.78, 0.35, 0.16, 0);
  setU(I.scr, 1, 1, 0, 0);
  const stats = { lut: 0, env: 0, time: 0, indoor: 0, caps, hook: hookStats };
  const S = { key: '', day: null, moon: null, nightMix: 0, adapt: 1, moonLut: false, sunCol: [1, 1, 1] };
  const _c = new THREE.Color(), lutDir = new THREE.Vector3(), shadowDir = new THREE.Vector3(0, 1, 0);

  /** Gọi mỗi khi giờ đổi (render3d.applyTime): đặt nắng, trời, sương, môi trường, phơi sáng theo hướng mặt trời thật. */
  function applyTime({ night, sunDir, moonDir, lightDir, fogColor, indoor = false, heaven = false }) {
    stats.time++;
    const k = `${sunDir.x.toFixed(3)},${sunDir.y.toFixed(3)}`;
    if (k !== S.key) { S.key = k; S.day = solar(sunDir); }
    const D = S.day, nm = ss(0.46, 0.86, night), moonK = ss(0.42, 0.92, night);
    // mắt thích nghi khi trời tối dần: nâng cả nắng lẫn trời, phần còn lại để tự phơi sáng lo
    const Eh = luma(D.sky) * P.sky + luma(D.sun) * Math.max(0, sunDir.y), ad = Math.min(60, Math.pow(P.ref / Math.max(Eh, 1e-5), P.adapt)), K = P.sun * ad;
    const mLut = nm > 0.985;
    lutDir.copy(mLut ? moonDir : sunDir);
    const lk = `${mLut ? 'm' : 's'}${lutDir.x.toFixed(3)},${lutDir.y.toFixed(3)}`;
    if (lk !== S.lk) { S.lk = lk; S.lutDirty = true; const h = Math.hypot(lutDir.x, lutDir.z) || 1; setU(I.az, lutDir.x / h, lutDir.z / h, 0, 0); if (mLut) S.moon = solar(moonDir); }
    // --- đèn hướng: nắng tắt dần, trăng lên dần
    const sunI = D.sun.map((v) => v * K * (1 - moonK)), mv = P.moon * ss(0.5, 0.95, night), I3 = sunI.map((v, i) => v + MOON[i] * mv), mx = Math.max(...I3, 1e-4);
    sun.color.setRGB(I3[0] / mx, I3[1] / mx, I3[2] / mx, THREE.LinearSRGBColorSpace); sun.intensity = mx; fill.intensity = 0;
    shadowDir.copy(lightDir);
    // --- trời
    const skyK = mLut ? P.moonSky : P.sky * K, M = mLut ? S.moon : D;
    setU(I.sky, 1, 1, 1, skyK);
    setU(I.art, fogColor.r * 0.9, fogColor.g * 0.9, fogColor.b * 0.95, nm);
    const E = M.sky.map((v) => v * skyK);
    hemi.color.setRGB(...E.map((v) => v / Math.max(...E, 1e-4)), THREE.LinearSRGBColorSpace); hemi.intensity = Math.max(...E, 1e-4) * (indoor ? 0.6 : 1);
    const g = GROUND.map((r, i) => r * (E[i] * 0.7 + I3[i] * Math.max(0, lightDir.y) * 0.25) / Math.max(hemi.intensity, 1e-4));
    hemi.groundColor.setRGB(g[0], g[1], g[2], THREE.LinearSRGBColorSpace);
    scene.environmentIntensity = skyK * (indoor ? 0.45 : 1);
    const G = GROUND.map((r, i) => r * M.sky[i] / Math.PI * 0.75); env.u.uGround.value.setRGB(G[0], G[1], G[2], THREE.LinearSRGBColorSpace);
    // --- sương: đặc sát đất, mỏng dần theo cao; Rayleigh làm vật xa ngả lam
    const dusk = ss(0.1, 0.5, night) * (1 - ss(0.75, 1, night));
    setU(I.fog, (heaven ? 0.00016 : mix(P.fog, P.fogDusk, dusk) + P.fogNight * nm), 1 / (heaven ? 900 : P.fogH), heaven ? 0.00005 : P.fogRay, 0.985);
    // --- hắt sáng, đèn đêm, bề mặt
    setU(I.light, lightDir.x, lightDir.y, lightDir.z, field.ready && !indoor ? 1 : 0);
    setU(I.sun, I3[0], I3[1], I3[2], 1);
    const hy = Math.max(0, lightDir.y); { const b = hy * P.bounce; setU(I.bounce, I3[0] * b * GROUND[0], I3[1] * b * GROUND[1], I3[2] * b * GROUND[2], 1); }
    setU(I.lamp, off.has('lamp') || indoor ? 0 : P.lamp * ss(0.32, 0.8, night), P.lampFall, 0, 0);
    setU(I.amb, caps.ao ? P.ao : 0, caps.ao ? P.contact : 0, field.ready && !indoor ? P.vis : 0, indoor ? 1 : 0);
    setU(I.surf, P.albedo, 0.35, P.macro, 0); if (screen?.volU) { screen.volU.x = P.volSun; screen.volU.w = indoor ? 0 : P.volLamp; }
    A[I.misc * 4 + 1] = indoor ? 0.7 : 0.0; // hemi trên vật liệu PBR: ngoài trời đã có môi trường lo
    // --- vòm trời
    domeU.uSunDir.value.copy(sunDir); const dk = Math.min(26, 90 / Math.max(1, K)) * K;
    domeU.uSunDisc.value.set(D.sun[0] * dk, D.sun[1] * dk, D.sun[2] * dk);
    // mây: nắng (hoặc trăng) tán xạ + trời; hệ số 2,2 bù phần tán xạ nhiều lần không dò
    const mvC = MOON.map((v) => v * mv);
    domeU.uCloudSun.value.set(...[0, 1, 2].map((i) => (sunI[i] * 1.06 + mvC[i]) * P.cloudSun)); domeU.uCloudAmb.value.set(...[0, 1, 2].map((i) => mix(D.avg[i] * P.sky * K, (S.moon || D).avg[i] * P.moonSky * 0.55, nm) * P.cloudAmb));
    if (clouds) env.u.uCover.value.set(...[0, 1, 2].map((i) => (I3[i] * P.cloudSun * 0.07 + E[i] / Math.PI) / skyK), 0.32);
    S.heaven = heaven; S.indoor = indoor; S.lampK = off.has('lamp') ? 0 : ss(0.32, 0.8, night);
    dome.visible = nm < 0.995 || !!clouds; if (world.sky) world.sky.visible = nm > 0.01;
    // --- phơi sáng + bảng màu
    if (pipeline) {
      pipeline.exp.set(mix(P.exp[0], P.exp[1], nm), mix(P.key[0], P.key[1], nm), indoor ? 0.75 : P.auto, indoor ? 1.6 : P.evMax);
      const gold = ss(0.42, 0.10, sunDir.y) * (1 - nm);
      S.look = nm > 0.01 ? ['golden', 'night', nm] : ['day', 'golden', gold]; pipeline.setLook(...S.look);
      state.bloomK = mix(P.bloom[0], P.bloom[1], Math.max(nm, gold * 0.6)); pipeline.fx.z = mix(0.14, 0.24, nm);
    } else renderer.toneMappingExposure = mix(P.exp[0], P.exp[1], nm);
    Object.assign(S, { nightMix: nm, adapt: ad, K, skyK, sunCol: I3, horizon: M.horizon.map((v) => v * skyK) });
    return S;
  }
  if (pipeline) pipeline.relook = () => S.look && pipeline.setLook(...S.look);

  function bakeEnv() {
    const key = S.lk.slice(0, 1) + [lutDir.x, lutDir.y, lutDir.z].map((v) => Math.round(v * 28)).join(',');
    if (key === envKey) return; envKey = key;
    const tm = renderer.toneMapping; renderer.toneMapping = THREE.NoToneMapping;
    const next = pmrem.fromScene(env.scene, 0.015); renderer.toneMapping = tm;
    envRT?.dispose(); envRT = next; scene.environment = next.texture; stats.env++;
  }

  /** Mỗi khung, trước khi vẽ: cập nhật trường quanh người chơi, vị trí camera, LUT nếu giờ đổi. */
  function frame({ x, z, t = 0, dt = 0.016, hero = null }) {
    moc?.update(x, z, t, hero);
    field.ensure();
    A[0] = camera.position.x; A[1] = camera.position.y; A[2] = camera.position.z; A[3] = t;
    if (S.lutDirty) { S.lutDirty = false; sky.update(lutDir, field.target, 4, caps.lutW); stats.lut++; bakeEnv(); }
    field.update({ x, z, dir: shadowDir, night: S.nightMix, dt });
    if (clouds) { clouds.uW.z = P.cloudCover; clouds.update({ dir: shadowDir, dt, x, z, strength: S.indoor || S.heaven ? 0 : mix(P.cloudShadow[0], P.cloudShadow[1], S.nightMix) }); }
    if (far) { if (!far.done) far.step(); far.group.visible = !S.indoor && !S.heaven; }
    glow.update(camera, t, S.indoor || S.heaven ? 0 : (S.lampK || 0) * P.glow, renderer.domElement.height);
    if (dome.visible) { domeU.uTime.value = t; }
  }
  return {
    P, caps, stats, pipeline, field, sky, screen, clouds, far, glow, U, state: S, applyTime, frame, dome,
    set dbg(v) { A[I.scr * 4 + 2] = v; }, // cần ?qhdbg=1
    resetExposure() { pipeline?.resetExposure(); field.invalidate(); clouds?.invalidate(); },
    /** Biển đo: số lần chạy từng phần + bộ nhớ ước lượng (MB). */
    report() { return { ...stats, sky: { ...sky.stats }, pipe: pipeline ? { ...pipeline.stats } : null, field: field.stats, screen: screen?.stats, clouds: clouds?.stats, farTris: far?.tris(), moc: { ...mocStats }, unif: { fog: getU(I.fog, 0), lamp: getU(I.lamp, 0), skyK: getU(I.sky, 3) }, mb: +(((pipeline?.bytes() || 0) + field.bytes() + rtBytes(envRT) + (screen?.bytes() || 0) + (clouds?.bytes() || 0)) / 1048576).toFixed(1) }; },
  };
}
