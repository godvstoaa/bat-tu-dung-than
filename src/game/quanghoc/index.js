// ============================================================================
//  QUANG HỌC — tầng tạo ảnh của game (docs/QUANG-HOC-MANIFEST.md)
//  render3d.js chỉ gọi: createQuangHoc(...) · applyTime(...) · frame(...) · pipeline.render()
//  Tắt để so sánh: ?qh=off — mọi thứ trở về đường ống cũ, không đổi một vật liệu nào.
//  iPhone mặc định tắt (?qh=on để thử); máy không chạy nổi thì tự lùi 7 ngày (cauchi.js).
// ============================================================================
import * as THREE from 'three';
import { installHook, isInstalled, shadowMode, U, I, setU, getU, hookStats } from './chunks.js';
import { createFS, hamNong, rtBytes, moiTruongRong } from './gpu.js';
import { ganTia, tiaStats } from './tia.js';
import { ganMaTran, xepDac, bienDichBen, motLuot, soVe, hamVua, dangKe, chiDen, nheStats } from './nhe.js';
export { motLuot, moiThu, chiDen } from './nhe.js';
import { solar, luma } from './atmos.js';
import { createSky, createDome, createEnvScene } from './sky.js';
import { createPipeline } from './post.js';
import { createField } from './field.js';
import { createScreen } from './screen.js';
import { createClouds } from './clouds.js';
import { createFarlands } from './farlands.js';
import { createDaoBay } from './daobay.js';
import { createDa } from './dada.js';
import { createGlow } from './glow.js';
import { seasonOf } from '../season.js';
import { mocStats } from './moc.js';
import { nhaXaStats } from './nhaxa.js';
import { phuXaGhep, phuXaKhung, phuXaStats } from './phuxa.js';
import { thanhXaStats } from './thanhxa.js';
import { TAM, chay } from './tam.js';
import { installLocalClouds, LOCAL } from './mayle.js';
import { createMayNhe } from './maynhe.js';
import { createRoomEnv, nhaStats, restyle } from './trongnha.js';
import { tickBigLods, lodStats } from './lodlon.js';
import { createPhong, phongStats } from './phong.js';
import { taoNguoi, nguoiStats, soatPhap } from './nguoi.js';
import { tatPhap } from './nguoi-min.js';
import { caiXuong, xuongStats, xuongSot } from './xuong.js';
import { quyet, lui, canhSong } from './cauchi.js';
import { IOS } from '../lean.js';
export { initMoc } from './moc.js';
export { initThao } from './thao.js';
export { denTroi } from './dentroi.js';

const Q = typeof location === 'undefined' ? new URLSearchParams() : new URLSearchParams(location.search);
const kho = (() => { try { return globalThis.localStorage || null; } catch (e) { return null; } })(); // chế độ riêng tư: chỉ đọc thôi cũng ném lỗi
const CHON = quyet({ qh: Q.get('qh'), ios: IOS, kho }), cauChi = { vi: CHON.vi, shaderHong: 0, daLui: '' }; // bộ đếm: report().cauChi
export const QH_ON = CHON.bat && installHook();
/** cho nhật ký sập (render3d.js): máy đang vẽ bằng lớp nào, vì sao */
export const qhGhi = QH_ON ? 'Quang Học' : 'cách vẽ cũ (' + (CHON.vi || 'không cài được') + ')';
const luiVi = (vi) => { const ok = QH_ON && !CHON.vi && lui(kho, vi); if (ok) cauChi.daLui = vi; return ok; }; // ?qh=on: người thử chọn, không lùi hộ
/** render3d.js › webglcontextlost, khi đã ở mức thấp mà vẫn mất ngữ cảnh. true: nên tải lại, lần sau vẽ kiểu cũ */
export const luiNguCanh = () => luiVi('ngucanh');
/** Trình điều khiển từ chối shader thì vật đó vô hình. Báo như three vẫn báo rồi ghi dấu lùi; màn nạp còn che thì tải lại ngay, đang chơi thì để lần vào sau. */
function gacMay(renderer) {
  renderer.debug.onShaderError = (gl, program, vs, fs) => {
    if (gl.isContextLost()) return; cauChi.shaderHong++;
    console.error('THREE.WebGLProgram: Shader Error (Quang Học)', gl.getProgramInfoLog(program), gl.getShaderInfoLog(vs), gl.getShaderInfoLog(fs));
    const m = document.getElementById('hq-loading'); if (luiVi('shader') && m && !m.hidden) setTimeout(() => location.reload(), 300);
  };
  if (!CHON.vi && kho) canhSong({ kho, win: window, tl: document });
}
let _hamSom = null;
/** Mở màn sớm (mức thấp, điện thoại): render3d mở màn mà không hâm nóng gì, nên khung đầu tiên đứng chờ từng shader — đo 24/12: 4,7 s riêng mặt đất.
 *  world3d.js › prepare gọi hàm này ở đầu (luồng biên dịch còn rảnh cả chục giây) và ở cuối (vật vừa dựng). Màn nạp đầy đủ thì trả về ngay. */
export const hamSom = () => (_hamSom ? _hamSom() : Promise.resolve());
const off = new Set((Q.get('qhoff') || '').split(',')); // đo từng phần: ?qhoff=ao,field,vol,cloud,lamp,bloom
if (QH_ON && !IOS && !off.has('xuong')) caiXuong(); // chỉ số xương bằng số thực: card khỏi dịch lại shader đỉnh ở lần vẽ đầu (xuong.js). iPhone chưa thử được: giữ như cũ
tatPhap(off.has('phap')); I.tatNhuom = off.has('nhuom'); // áo nhuộm theo ngưỡng cũ (chunks.js › NHUOM)

const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;

// đơn vị game: độ rọi mặt trời ngoài khí quyển. 4,2 → tường trắng có nắng rơi vào 78 % sRGB ở phơi sáng ngày
/** Bảng số chỉnh tay (đọc / sửa sống khi dò ảnh: __hq.renderer.qh.P). */
export const P = {
  sun: 4.2, sky: 1.9, skyTint: [1.0, 1.0, 1.0], ref: 0.95, adapt: 0.62,          // nắng, hệ số trời, mốc thích nghi, độ thích nghi khi trời tối dần
  moon: 0.9, moonSky: 2.3,                            // trăng: đèn hướng, trời
  exp: [2.55, 3.1], expPhong: [1.7, 1.45], key: [0.62, 0.24], auto: 0.55, evMax: 1.1, // phơi sáng tay ngày / đêm, đích đo, độ kéo, trần kéo
  fog: 0.00021, fogDusk: 0.00052, fogNight: 0.00016, fogRay: 0.000034, fogH: 170,
  bounce: 1.5, vis: 0.85, ao: 1, contact: 0.85,
  lamp: 2.9, cua: 1.5, lampIn: 2.6, lampDay: 0.45, winSun: 1.9, winMoon: 2.8, winSky: 1.0, winDoi: 0.30, volPhong: 0.080, envIn: 1.0, volSun: 0.0011, volLamp: 0.0028,
  bloom: [0.045, 0.075], cloudSun: 2.2, cloudAmb: 1.25, cloudCover: 0.47, cloudShadow: [0.72, 0.4], glow: 5.5, albedo: 0.66, macro: 0.16,
  relief: 0.016, micro: 0.0030, grime: 1, wet: [0, 0.75], skin: 1, rim: [1.5, 0.9], ssr: 1, ssrLen: 420, ssrRough: 0.5, sunSize: 3.2,
};
const GROUND = [0.30, 0.265, 0.215]; // màu đất đá trung bình của thành (ART_BIBLE §5, tông chủ đạo)
const MOON = [0.50, 0.66, 1.0];
const DRY = { xuan: 0.06, ha: 0.02, thu: 0.30, dong: 0.20 }[seasonOf()] ?? 0.2; // cỏ úa theo mùa (0 non mướt … 1 khô)

export function capsOf({ quality, coarse, ios }) {
  if (quality === 'low') return { tier: 1, N: 512, near: 640, lutW: 96, msaa: 0, smaa: false, ao: false, vol: false, cloud: 0, pipe: false };
  if (coarse || ios) return { tier: 1, N: 256, near: 512, lutW: 96, msaa: 0, smaa: false, ao: false, vol: false, cloud: 0, pipe: true };
  if (quality === 'mid') return { tier: 2, N: 512, near: 640, lutW: 192, msaa: 0, smaa: false, ao: true, vol: false, cloud: 512, pipe: true };
  return { tier: 3, N: 1024, lutW: 192, msaa: 4, smaa: true, ao: true, vol: true, cloud: 1536, pipe: true };
}

export function createQuangHoc({ renderer, scene, camera, sun, hemi, fill, fog, world, quality, coarse = false, ios = false, moc = null, thao = null }) {
  if (!QH_ON || !isInstalled()) return null;
  gacMay(renderer);
  const caps = capsOf({ quality, coarse, ios }), soft = caps.tier >= 3 && !off.has('pcss'); shadowMode(soft); bienDichBen(renderer); if (!off.has('tia')) ganTia(renderer.getContext()); if (!off.has('nhe')) { ganMaTran(scene); renderer.setOpaqueSort(xepDac); }
  const fs = createFS(renderer), state = { bloomK: 0.055 };
  const glow = createGlow(); scene.add(glow.points);
  const field = createField(renderer, fs, { N: caps.N, near: caps.near, world, on: !off.has('field'), onLamps: (a) => { glow.fill((put) => { for (let i = 0; i < a.length; i += 8) put(a[i], a[i + 1], a[i + 2], a[i + 3], a[i + 4], a[i + 5], a[i + 6], a[i + 7]); }); } });
  U.qhField.value = field.texture;
  const white = new THREE.DataTexture(new Uint8Array([255, 255, 0, 0]), 1, 1); white.needsUpdate = true; U.qhScreen.value = white;
  const sky = createSky(renderer, fs);
  const pipeline = caps.pipe ? createPipeline({ renderer, scene, camera, fs, msaa: caps.msaa, smaa: caps.smaa, bloom: !off.has('bloom'), state }) : null;
  const screen = pipeline && caps.ao && !off.has('ao') ? createScreen({ renderer, fs, camera, sun, pipeline, high: caps.tier >= 3, vol: caps.vol && !off.has('vol') }) : null;
  if (!screen) caps.ao = false;
  scene.remove(fill, fill.target); // đèn phụ cũ: gỡ hẳn (ẩn không đủ: lượt làm nóng shader bật mọi vật ẩn → hai bộ chương trình, đo 22/12: 383 thay vì ~230)
  renderer.toneMapping = THREE.CustomToneMapping; // đường vẽ thẳng (mức thấp) dùng cùng đường cong

  const domeU = { uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunDisc: { value: new THREE.Vector3() }, tCloud: { value: null }, uCloudOn: { value: 0 }, uCloudSun: { value: new THREE.Vector3() }, uCloudAmb: { value: new THREE.Vector3() }, uTime: { value: 0 } };
  const dome = createDome(domeU); scene.add(dome);
  const clouds = pipeline && caps.cloud && !off.has('cloud') ? createClouds({ renderer, fs, field, size: caps.cloud }) : null;
  if (clouds) { domeU.tCloud.value = clouds.texture; domeU.uCloudOn.value = 1; } else caps.cloud = 0;
  const local = clouds && screen && caps.tier >= 2 && !off.has('mayle') ? installLocalClouds({ camera, shared: { tN: { value: clouds.noise }, uCloudSun: domeU.uCloudSun, uCloudAmb: domeU.uCloudAmb } }) : null; // render3d dựng đảo bay SAU dòng này → sky-aaa.js thấy LOCAL
  const mayNhe = !local && caps.tier < 2 && !off.has('mayle') ? createMayNhe({ renderer, fs, camera, shared: { uCloudSun: domeU.uCloudSun, uCloudAmb: domeU.uCloudAmb } }) : null; // mức thấp, điện thoại: mây nướng sẵn sáu hướng sáng
  const far = off.has('far') ? null : createFarlands({ renderer, fs, high: caps.tier >= 2, uT: domeU.uTime });
  if (far) { scene.add(far.group); camera.far = 16000; camera.updateProjectionMatrix(); }
  const dao = off.has('dao') ? null : createDaoBay({ high: caps.tier >= 2, a2c: caps.msaa > 0 }); if (dao) scene.add(dao.group);
  const da = off.has('da') ? null : createDa({ scene, tier: caps.tier });
  // Núi xa, rễ đảo, cột đá dựng từng phần. Màn nạp có 5–7 giây luồng chính ngồi không (chờ tải, chờ shader): làm vào những lúc đó, tới khi mở màn thì đã xong.
  // Trước đây mỗi khung hình đầu tiên làm một phần → mở màn chậm 1 giây, rồi còn vài khung khựng tới 67 ms. Trình duyệt không có requestIdleCallback (Safari): vẫn làm theo khung.
  const buoc = () => { for (const p of [far, dao, da, mayNhe]) if (p && !p.done) { p.step(); stats.buocRanh++; return true; } return false; };
  if (typeof requestIdleCallback === 'function') { const ranh = (h) => { if (h.timeRemaining() < 6 || buoc()) requestIdleCallback(ranh); }; requestIdleCallback(ranh); }
  const phong = off.has('phong') ? null : createPhong({ scene, sun });
  const coHoan = renderer.extensions.has('KHR_parallel_shader_compile') && !off.has('hoan'); // cổng «vẽ không chờ biên dịch»: hệ đầu người bên dưới cũng cần biết
  const nguoi = off.has('nguoi') || (ios && !Q.has('nguoi')) || caps.tier < 1 ? null : taoNguoi({ renderer, scene, camera, tier: caps.tier, a2c: caps.msaa > 0, coNep: !off.has('nep'), coDang: !off.has('dang'), san: (o, g) => !coHoan || so.san(o, g), thayDuoc: (o) => !!so.lui(o), hoan: coHoan });
  I.dauCu = !nguoi; // chunks.js › nhuom: không có đầu mới thì shader thân người giữ nguyên bản gốc
  const env = createEnvScene(), roomEnv = createRoomEnv(), pmrem = new THREE.PMREMGenerator(renderer);
  let envRT = null, envKey = '';

  const A = U.qhU.value;
  setU(I.misc, 0, 0, caps.N, caps.lutW);
  setU(I.surf, 0.78, thao ? 1 : 0, 0.16, 0);
  setU(I.scr, 1, 1, 0, 0);
  const stats = { lut: 0, env: 0, time: 0, indoor: 0, buocRanh: 0, caps, hook: hookStats };
  const S = { key: '', day: null, moon: null, nightMix: 0, adapt: 1, moonLut: false, sunCol: [1, 1, 1] };
  const _c = new THREE.Color(), lutDir = new THREE.Vector3(), shadowDir = new THREE.Vector3(0, 1, 0);

  const setSh = () => { const c = sun.shadow.camera, w = c.right - c.left, k = 0.0093 * P.sunSize * (c.far - c.near) / w; S.shW = w; setU(I.sh, soft ? 1 : 0, 0.42 / w, k, 1.15 / sun.shadow.mapSize.x); };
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
    const tint = P.skyTint; setU(I.sky, tint[0], tint[1], tint[2], skyK);
    setU(I.art, fogColor.r * 0.9, fogColor.g * 0.9, fogColor.b * 0.95, nm);
    const E = M.sky.map((v, i) => v * skyK * tint[i]);
    hemi.color.setRGB(...E.map((v) => v / Math.max(...E, 1e-4)), THREE.LinearSRGBColorSpace); hemi.intensity = Math.max(...E, 1e-4) * (indoor ? 0.6 : 1);
    const g = GROUND.map((r, i) => r * (E[i] * 0.7 + I3[i] * Math.max(0, lightDir.y) * 0.25) / Math.max(hemi.intensity, 1e-4));
    hemi.groundColor.setRGB(g[0], g[1], g[2], THREE.LinearSRGBColorSpace);
    scene.environmentIntensity = indoor ? P.envIn : skyK; if (indoor !== S.indoor) S.lutDirty = true;
    if (indoor) roomEnv.u.uWin.value.setRGB(...E.map((v, i) => v * [0.30, 0.26, 0.20][i]), THREE.LinearSRGBColorSpace);
    const G = GROUND.map((r, i) => r * M.sky[i] / Math.PI * 0.75); env.u.uGround.value.setRGB(G[0], G[1], G[2], THREE.LinearSRGBColorSpace);
    // --- sương: đặc sát đất, mỏng dần theo cao; Rayleigh làm vật xa ngả lam
    const dusk = ss(0.1, 0.5, night) * (1 - ss(0.75, 1, night));
    setU(I.fog, (heaven ? 0.00016 : mix(P.fog, P.fogDusk, dusk) + P.fogNight * nm), 1 / (heaven ? 900 : P.fogH), heaven ? 0.00005 : P.fogRay, 0.985);
    // --- hắt sáng, đèn đêm, bề mặt
    setU(I.light, lightDir.x, lightDir.y, lightDir.z, field.ready && !indoor ? 1 : 0);
    setU(I.sun, I3[0], I3[1], I3[2], 1);
    const hy = Math.max(0, lightDir.y); { const b = hy * P.bounce; setU(I.bounce, I3[0] * b * GROUND[0], I3[1] * b * GROUND[1], I3[2] * b * GROUND[2], 1); }
    S.lampBase = off.has('lamp') ? 0 : indoor ? P.lampIn * mix(P.lampDay, 1, nm) : P.lamp * ss(0.32, 0.8, night); setU(I.lamp, S.lampBase, 0);
    setU(I.amb, caps.ao ? P.ao : 0, caps.ao ? P.contact : 0, field.ready && !indoor ? P.vis : 0, indoor ? 1 : 0);
    setU(I.surf, P.albedo, thao ? 1 : 0, P.macro, DRY); setU(I.fx, P.relief, P.micro, P.grime, mix(P.wet[0], P.wet[1], S.damp = ss(0.55, 0.95, night) * (indoor || heaven ? 0 : 1)));
    setU(I.chr, P.skin, P.rim[0] * (indoor ? 0.04 : 1), P.rim[1] * (indoor ? 0.12 : 1), P.cua); setU(I.ssr, screen && !off.has('ssr') ? P.ssr : 0, P.ssrLen, P.ssrRough, 0);
    setSh(); if (screen?.volU) { screen.volU.x = indoor ? P.volPhong : P.volSun; screen.volU.w = indoor ? P.volLamp * 0.12 : P.volLamp; }
    A[I.misc * 4 + 1] = indoor ? 0.10 : 0.0; // hemi trên vật liệu PBR: ngoài trời đã có môi trường lo
    // --- vòm trời
    domeU.uSunDir.value.copy(sunDir); const dk = Math.min(26, 90 / Math.max(1, K)) * K;
    domeU.uSunDisc.value.set(D.sun[0] * dk, D.sun[1] * dk, D.sun[2] * dk);
    // mây: nắng (hoặc trăng) tán xạ + trời; hệ số 2,2 bù phần tán xạ nhiều lần không dò
    const mvC = MOON.map((v) => v * mv);
    domeU.uCloudSun.value.set(...[0, 1, 2].map((i) => (sunI[i] * 1.06 + mvC[i]) * P.cloudSun)); domeU.uCloudAmb.value.set(...[0, 1, 2].map((i) => mix(D.avg[i] * P.sky * K, (S.moon || D).avg[i] * P.moonSky * 0.55, nm) * P.cloudAmb * tint[i]));
    if (clouds) env.u.uCover.value.set(...[0, 1, 2].map((i) => (I3[i] * P.cloudSun * 0.07 + E[i] / Math.PI) / skyK), 0.32);
    nguoi?.datNang(sunDir, indoor ? 0 : (1 - nm) * ss(0.0, 0.10, sunDir.y));
    S.heaven = heaven; S.indoor = indoor; S.lampK = off.has('lamp') ? 0 : ss(0.32, 0.8, night);
    dome.visible = nm < 0.995 || !!clouds; if (world.sky) world.sky.visible = nm > 0.01;
    // --- phơi sáng + bảng màu
    if (pipeline) {
      pipeline.exp.set(mix(P.exp[0], P.exp[1], nm), mix(P.key[0], P.key[1], nm), indoor ? 0.75 : P.auto, indoor ? 1.6 : P.evMax);
      const gold = ss(0.42, 0.10, sunDir.y) * (1 - nm);
      S.look = nm > 0.01 ? ['golden', 'night', nm] : ['day', 'golden', gold]; pipeline.setLook(...S.look);
      state.bloomK = mix(P.bloom[0], P.bloom[1], Math.max(nm, gold * 0.6)); pipeline.fx.z = mix(0.14, 0.24, nm);
    } else S.expT = mix(P.exp[0], P.exp[1], nm) * (indoor ? mix(P.expPhong[0], P.expPhong[1], nm) : heaven ? 0.9 : 1); // vẽ thẳng: không có tự phơi sáng, trong phòng nâng tay
    S.sky3 = E; Object.assign(S, { nightMix: nm, adapt: ad, K, skyK, sunCol: I3, horizon: M.horizon.map((v) => v * skyK) });
    // lần đầu = đầu màn nạp (render3d.js › napDau): shader đầu người nặng nhất game (7 giây) đi TRƯỚC cả cảnh. Gọi sau thì nó xếp cuối hàng gửi, mọi thứ khác đã xong mà màn nạp vẫn đứng chờ nó.
    if (!S.nongDau) { S.nongDau = true; nguoi?.hamNong(); }
    return S;
  }
  if (pipeline) pipeline.relook = () => S.look && pipeline.setLook(...S.look);

  function bakeEnv() {
    const key = S.indoor ? `phong${roomEnv.u.uWin.value.r.toFixed(2)}` : S.lk.slice(0, 1) + [lutDir.x, lutDir.y, lutDir.z].map((v) => Math.round(v * 28)).join(',');
    if (key === envKey) return; envKey = key;
    const tm = renderer.toneMapping; renderer.toneMapping = THREE.NoToneMapping;
    const next = pmrem.fromScene((S.indoor ? roomEnv : env).scene, 0.015); renderer.toneMapping = tm;
    if (!stats.env) stats.envKhop = next.height === envRT?.height; // ảnh rỗng lúc dựng phải cùng cỡ ảnh thật, lệch là mọi chương trình dịch lại lần hai
    envRT?.dispose(); envRT = next; scene.environment = next.texture; stats.env++;
  }

  // VẼ KHÔNG CHỜ BIÊN DỊCH: vật nạp muộn (người, thú, đồ gỗ) có chương trình chưa xong thì khung này bỏ qua nó, gửi biên dịch song song rồi vẽ khi sẵn sàng.
  // Trước đây lần vẽ đầu ép luồng chính đứng chờ 0,5 s mỗi chương trình (đo 23/12: ba lần trong 3 giây đầu). stats.hoan = số vật liệu đã hoãn.
  // Vật chỉ ĐỔI VẬT LIỆU (nhân vật vừa nạp xong bản gần, thay áo) thì trong lúc chờ vẽ tiếp bằng vật liệu cũ: không ai biến mất. stats.veLui đếm số lượt. Đổi HÌNH thì vẽ tiếp hình cũ (stats.veHinhCu).
  const PR = renderer.properties, so = soVe(renderer, stats), hoan = so.hang;
  if (coHoan) {
    const ve = renderer.renderBufferDirect;
    renderer.renderBufferDirect = function (cam, sc, geo, mat, obj, grp) {
      if (obj.qhVe === mat && obj.qhVb === mat.version && obj.qhVg === geo) return ve(cam, sc, geo, mat, obj, grp); // đã xét đúng bộ ba này (≈ mọi lượt vẽ)
      if (mat.isMeshStandardMaterial && U.qhU.value[I.misc * 4] > 0.5) {
        if (!so.xet(mat, geo, obj)) { const c = so.lui(obj, geo); if (c) { stats.veLui++; return ve(cam, sc, geo, c, obj, grp); } const o = so.luiHinh(obj, mat, geo); if (o) { stats.veHinhCu++; return ve(cam, sc, o.geometry, mat, o, grp); } stats.boVe++; if (dangKe(obj, geo, cam)) stats.boVeTo++; return; }
        obj.qhVe = mat; obj.qhVb = mat.version; obj.qhVg = geo;
      }
      return ve(cam, sc, geo, mat, obj, grp);
    };
  }
  const guiHoan = () => {
    if (!hoan.length) return; const L = hoan.splice(0), cu = renderer.getRenderTarget(); renderer.setRenderTarget(pipeline ? pipeline.hdr : null);
    const denSan = chiDen(scene); for (const b of new Set(L.map((e) => e[2]))) { const K = L.filter((e) => e[2] === b); denSan(() => renderer.compile({ traverse(f) { for (const e of K) f(e[0]); }, traverseVisible() {} }, camera, scene)); for (const [, m, , S] of K) S.cho.set(b, PR.get(m).currentProgram || null); }
    renderer.setRenderTarget(cu);
  };
  const daHam = new WeakMap(); stats.hamSom = 0; // vật liệu → các loại vật đã gửi
  _hamSom = () => {
    if (S.nongDau || ios) return Promise.resolve(); // vừa, cao: render3d › napDau lo cả cảnh. iPhone: chưa thử được, giữ như cũ
    restyle(scene); nguoi?.hamNong(); const L = [];
    scene.traverse((o) => {
      if (!(o.isMesh || o.isPoints || o.isLine || o.isSprite) || !o.geometry) return; const a = o.geometry.attributes, mt = o.geometry.morphAttributes, nm = (mt.position || mt.normal || mt.color)?.length || 0;
      for (const m of [].concat(o.material || [])) { if (!m?.isMaterial) continue; motLuot(m); const k = [o.isSkinnedMesh ? 1 : 0, o.isInstancedMesh ? (o.instanceColor ? 2 : 1) : 0, o.isPoints ? 1 : o.isLine ? 2 : o.isSprite ? 3 : 0, a.color?.itemSize || 0, a.tangent ? 1 : 0, nm].join(); let s = daHam.get(m); if (!s) daHam.set(m, s = new Set()); if (s.has(k)) continue; s.add(k); L.push(m === o.material ? o : Object.create(o, { material: { value: m } })); }
    });
    if (!L.length) return Promise.resolve(); stats.hamSom += L.length; const cu = renderer.getRenderTarget(); renderer.setRenderTarget(pipeline ? pipeline.hdr : null);
    try { return renderer.compileAsync({ traverse(f) { for (const o of L) f(o); }, traverseVisible() {} }, camera, scene); } finally { renderer.setRenderTarget(cu); }
  };
  stats.hamNong = hamNong(renderer); // mọi lượt vẽ toàn màn hình + nướng ảnh: gửi biên dịch song song trước
  // Môi trường phải có NGAY LÚC DỰNG, trước mọi lượt biên dịch: thiếu envMap thì khoá chương trình đổi khi có nó → biên dịch lại
  // (đo 22/12: thiếu tới khung đầu = khung đầu 30,6 s; thiếu tới applyTime đầu = thừa 55 chương trình)
  // Chỉ cần nó CÓ MẶT đúng cỡ: ảnh thật (và bảng khí quyển) nướng ở khung nháp đầu tiên, khi shader nướng đã dịch xong. Nướng ngay ở đây thì cả luồng chính lẫn tiến trình đồ hoạ đứng chờ chúng dịch (đo 24/12: 0,3 + 0,45 giây).
  envRT = moiTruongRong(); scene.environment = envRT.texture; S.lutDirty = true; lutDir.set(0.42, 0.78, 0.46).normalize(); S.lk = 's';

  /** Bảng khí quyển + ảnh môi trường, chỉ khi giờ đã đổi (và lần đầu: trước khung nháp của màn nạp, render3d.js › napDau) */
  function nuong() { field.ensure(); if (!S.lutDirty) return; S.lutDirty = false; sky.update(lutDir, field.target, 4, caps.lutW); stats.lut++; bakeEnv(); }
  /** Mỗi khung, trước khi vẽ: cập nhật trường quanh người chơi, vị trí camera, LUT nếu giờ đổi. */
  function frame({ x, y = 0, z, t = 0, dt = 0.016, hero = null, room = null, floor = 0, stand = true, alt = 0 }) {
    { const al = S.indoor || S.heaven ? 0 : alt; TAM.on = !S.indoor && !S.heaven; TAM.x = x; TAM.z = z; TAM.alt = al < 6 ? 0 : al; TAM.k = al > (TAM.k > 1 ? 18 : 26) ? 1.8 : 1; }
    if (TAM.on) chay(TAM.alt ? 3 : 1.6);
    moc?.update(x, z, t, hero); thao?.update({ x, y, z, camera, dt, active: !S.indoor });
    { const n = stats.boVeTo; S.thieu = n - (S.boVe0 || 0); S.boVe0 = n; S.lanVe = (S.lanVe || 0) + 1; } // khung vừa vẽ xong bỏ qua mấy vật vì chương trình chưa sẵn (hamVua đọc)
    guiHoan(); field.ensure();
    A[0] = camera.position.x; A[1] = camera.position.y; A[2] = camera.position.z; A[3] = t;
    nuong();
    // trong phòng: đèn hướng xoay về phía cửa sổ, trời và nắng dội thành đèn giả
    let W = null; if (S.indoor && phong) W = phong.update({ key: room, light: shadowDir, dt, floor }); else phong?.leave();
    let extra = null, ek = '';
    if (W) {
      const kn = mix(P.winSun, P.winMoon, S.nightMix), s3 = S.sunCol, m = Math.max(...s3, 1e-4), L = Math.max(S.lampBase, 0.1); sun.intensity = m * kn; setU(I.sun, s3[0] * kn, s3[1] * kn, s3[2] * kn, 1);
      sun.position.copy(sun.target.position).addScaledVector(W.dir, 60); setU(I.light, W.dir.x, W.dir.y, W.dir.z, 0);
      const sk = S.sky3.map((v) => v * P.winSky / L), wm = s3.map((v, i) => v * kn * W.k * W.dir.y * [0.34, 0.24, 0.15][i] * P.winDoi / L); extra = () => W.fill(sk, wm); ek = `|${[...sk, ...wm].map((v) => (Math.log2(Math.max(v, 1e-3)) * 6).toFixed(0)).join()},${(Math.atan2(W.dir.z, W.dir.x) * 12).toFixed(0)}`;
    } else if (S.wasW) { sun.intensity = Math.max(...S.sunCol, 1e-4); setU(I.sun, ...S.sunCol, 1); setU(I.light, shadowDir.x, shadowDir.y, shadowDir.z, 0); }
    S.wasW = !!W; { const c = sun.shadow.camera; if (c.right - c.left !== S.shW) setSh(); }
    field.update({ x, y: floor, z, dir: shadowDir, night: S.nightMix, dt, room, extra, extraKey: ek });
    { const o = I.lamp * 4, f = t * 7.3, n = Math.sin(f) * Math.sin(f * 0.37 + 1.3) * Math.sin(f * 0.11 + 4.1); A[o] = (S.lampBase || 0) * (1 + n * 0.05); A[o + 2] = floor; if (hero) setU(I.hero, hero.x, hero.y - 1.62, hero.z, stand && !off.has('cap') ? 0.9 : 0); } // lửa đèn hơi động; bóng người dưới đèn
    if (clouds) { clouds.uW.z = P.cloudCover; clouds.update({ dir: shadowDir, dt, x, z, strength: S.indoor || S.heaven ? 0 : mix(P.cloudShadow[0], P.cloudShadow[1], S.nightMix) }); }
    if (far) { if (!far.done) far.step(); far.group.visible = !S.indoor && !S.heaven; }
    if (dao) { if (!dao.done && (!far || far.done)) dao.step(); dao.group.visible = !S.indoor && !S.heaven; }
    if (da) { if (!da.done && (!far || far.done)) da.step(); da.update(x, z, y, !S.indoor && !S.heaven); }
    if (mayNhe) { if (!mayNhe.done && (!far || far.done)) mayNhe.step(); mayNhe.update(t); }
    glow.update(camera, t, S.indoor || S.heaven ? 0 : (S.lampK || 0) * P.glow, renderer.domElement.height);
    // mây dưới chân lúc ngự kiếm (effects.js: vật liệu không nhận sáng): lấy đúng độ sáng của một khối trắng dưới nắng + trời lúc này, đêm không còn trắng loá
    if ((S.vanT = (S.vanT ?? 0) - dt) < 0 && S.sky3) { S.vanT = 0.6; const c = S.sky3.map((e, i) => Math.min(0.8, (S.sunCol[i] * 0.42 + e) * 0.29)); for (const g of scene.children) if (g.name === 'giatri') g.traverse((o) => { const m = o.material; if (m?.isMeshBasicMaterial && m.transparent && m.blending === THREE.NormalBlending) m.color.setRGB(c[0], c[1], c[2], THREE.LinearSRGBColorSpace); }); S.van = c; }
    domeU.uTime.value = t; local?.update(t); phuXaKhung(); if (caps.tier >= 3 && !S.indoor) tickBigLods(x, y, z, dt); if (nguoi) nguoi.khung(dt); else soatPhap();
  }
  return {
    /** lượt hâm nóng cuối màn nạp (render3d.js › warmScene): đợi vừa đủ. null: đợi hết như cũ (máy không biên dịch song song, iPhone, ?qhoff=cho) */
    choVua: coHoan && !ios && !off.has('cho') ? () => hamVua(renderer, stats, { thieu: () => [S.lanVe, S.thieu] }) : null,
    /** gửi ngay những chương trình đang xếp hàng (bình thường đầu mỗi khung mới gửi): lúc màn nạp chưa có khung nào */
    nuong: () => { nguoi?.soat(); nuong(); },
    restyle: () => { restyle(scene); phuXaGhep(scene); }, P, caps, stats, pipeline, field, sky, screen, clouds, far, glow, thao, moc, nguoi, U, state: S, applyTime, frame, dome,
    set dbg(v) { A[I.scr * 4 + 2] = v; }, // cần ?qhdbg=1
    /** Mức thấp, điện thoại không ống hậu kỳ: vẽ thẳng ra màn hình. Móc bề mặt + ánh sáng chỉ bật trong lượt này (trước đây chỉ post.js bật nên mức thấp mất đèn, núi xa cháy trắng, trong nhà đen) */
    veThang() { const e = S.expT || P.exp[0]; stats.thang = (stats.thang || 0) + 1; S.expN = S.expN ? S.expN + (e - S.expN) * 0.12 : e; renderer.toneMappingExposure = S.expN; A[I.misc * 4] = 1; renderer.render(scene, camera); A[I.misc * 4] = 0; },
    /** render3d tự hạ bậc khi máy yếu: bỏ phản chiếu màn hình + khối sáng, 2 mẫu khử răng cưa, đầu người lùi bậc sớm. Chỉ đổi giá trị, không biên dịch lại gì. */
    haBac(n) { stats.haBac = n; P.ssr = n ? 0 : 1; setU(I.ssr, screen && !off.has('ssr') ? P.ssr : 0, P.ssrLen, P.ssrRough, 0); if (screen) screen.khoiSang = !n; pipeline?.soMau(n ? 2 : caps.msaa); nguoi?.haBac(n); },
    /** Ảnh chụp từ canvas: có ống thì chạy trọn ống (vẽ thẳng cảnh HDR ra màn hình sẽ mất phơi sáng, bảng màu) */
    chup() { if (pipeline) pipeline.render(); else this.veThang(); },
    resetExposure() { pipeline?.resetExposure(); field.invalidate(); clouds?.invalidate(); },
    /** Biển đo: số lần chạy từng phần + bộ nhớ ước lượng (MB). */
    report() { return { ...stats, cauChi: { ...cauChi }, tia: { ...tiaStats }, nhe: { ...nheStats }, sky: { ...sky.stats }, pipe: pipeline ? { ...pipeline.stats } : null, field: field.stats, screen: screen?.stats, clouds: clouds?.stats, farTris: far?.tris(), daoTris: dao?.tris(), da: da ? { ...da.stats } : null, moc: { ...mocStats }, nha: { ...nhaStats }, nhaxa: nhaXaStats, phuxa: { ...phuXaStats }, thanhxa: { ...thanhXaStats }, tam: { ...TAM }, phong: { ...phongStats }, lod: { ...lodStats }, local: { ...LOCAL.stats }, thao: thao ? { ...thao.stats } : null, nguoi: { ...nguoiStats }, xuong: { ...xuongStats, sot: xuongSot(scene) }, unif: { fog: getU(I.fog, 0), lamp: getU(I.lamp, 0), skyK: getU(I.sky, 3) }, mb: +(((pipeline?.bytes() || 0) + field.bytes() + rtBytes(envRT) + (screen?.bytes() || 0) + (clouds?.bytes() || 0) + (thao?.bytes() || 0) + (far?.bytes() || 0)) / 1048576).toFixed(1) }; },
  };
}
