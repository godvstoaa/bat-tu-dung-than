// ============================================================================
//  HUYỀN QUÁN 3D — cảnh, camera thứ ba, ánh sáng theo giờ thật, hạt, nhãn HTML,
//  chọn điểm bằng raycast. Spec mục 5 + 9. Cùng giao diện với renderer 2D:
//  { resize, frame(scene, dt), yaw, rotate(step), celebrate(wx), mode: '3d' }.
// ============================================================================
import { crisisActive } from '../engine/crisis.js';
import * as THREE from 'three';
import { createQuangHoc, QH_ON, qhGhi, luiNguCanh, initMoc, initThao, denTroi, motLuot, moiThu, chiDen } from './quanghoc/index.js'; // tầng tạo ảnh — import NGAY SAU three để móc vật liệu được cài trước mọi lần biên dịch (docs/QUANG-HOC-MANIFEST.md)
// gió v2 cây phố (fx-foliage.js — mô-đun của phiên đồ hoạ cỏ / gió): nạp mềm qua glob → thiếu file thì bỏ qua (compileLike vẫn chạy)
let sweepCityWind = () => {};
for (const ld of Object.values(import.meta.glob('./fx-foliage.js'))) ld().then((m) => { if (m.sweepCityWind) sweepCityWind = m.sweepCityWind; }).catch(() => {});
import { span, record } from './perf.js';
import { stagedTick, stagedFlush, stagedLastEnd, stagedSliceMs, STAGED } from './loading/staged.js'; // phần xa của cảnh dựng tiếp sau khi mở màn, mỗi khung một khối (đợt 2 tốc độ vào game); ?loadstage=early: máy tính mở màn sớm (đo A/B)
import * as MD from './models.js';
import * as TX from './textures.js';
import * as MG from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import * as T from './terrain.js';
import { LIGHTS, GLOW_MATS, addLight } from './lights.js';
import { createGiatri } from './effects.js';
import { createInteriors } from './interior.js';
import { roomAt } from './world.js';
import { STATIONS, stationById, SKY_UP } from './world.js';
import { incenseState } from './state.js';
import { createIncense } from './incense3d.js';
import { updateLotus } from './lotus.js';
import { ROBE } from './render.js';
import { FEATURES, hasStation, TEXT } from './features.js';
import { createWorld, QUALITY } from './world3d.js';
import { createLandmarks } from './landmarks.js';
import { cityTrees } from './archcity/trees.js';
import { LEAN, capBitmaps, installGpuReadback, GPUFREE } from './lean.js';
import * as CL from './crashlog.js'; // nhật ký sập (docs/IOS-DICH-CHUYEN-MANIFEST.md §9)
import { setModelQuality, setWarmup, settleLods, loadModel as loadGlb, placeModel, instanceModel, trimModelCache, setTextureCap, setLeanMemory, enableKtx2 } from './assets.js';
import { createCharacter, setViewer, NPC_TINT } from './characters.js';
import { faceForPlayer } from './facegen/facegen.js'; // [facegen]
import { buildCaseClientAppearance, getWorldVariety } from './npc-variety.js';
import { poseOf } from './flight-poses.js';
import { createCitizens, setCitizenCap } from './citizens.js';
import { walkers4 } from './city4.js';
import { createRoomBuilder } from './interior-build.js';
import { createMansions } from './mansion3d.js';
import { registerHeaven, inHeaven } from './heaven.js';
import { createHeaven } from './heaven3d.js';
import {
  computeCelestialArc,
  syncAtmosphere,
  createMoonMesh,
  createStarField,
  createSkyClouds,
  createSkyDistrictAtmosphere,
  createCelestialBeamMaterial,
  createHaloRingMaterial,
  createFloatingKarstIslets,
  createSpiritMotes,
} from './sky-aaa.js';
import { createRiver } from './river3d.js';
import * as MO from './motion.js';
import { createFleet, makeBoat, makeBoatByIdx, floatBoat } from './boats3d.js';
import { docks as boatDocks } from './boats.js';
import { splash as playSplash, paddle as playPaddle } from './audio.js';
import { createPrison } from './prison3d.js';
import { registerPrison } from './prison.js';
import { createLifePlaces, makeYoke } from './lifeplaces3d.js';
import { registerLifePlaces } from './lifeplaces.js';
import { createJobPlaces, makeParcel } from './jobplaces3d.js';
import { registerJobPlaces } from './jobplaces.js';
import * as RZ from './raze.js';
import { homeInfoOf } from './rooms.js';
import { setEstateOwner, setEstateLookup } from './cityident3d.js';
import { buildSect, COURT_TREES } from './sect.js';
import { createOutfit } from './accessories.js';
import { ITEM, decodeCos } from './cosmetics.js';
import { displayPeerTitle } from './titles-data.js';
import { syncOverheadNameTag } from './titles-ui.js';
import { addFootprint, footprintIdle } from './collide.js';
import { stoneReady } from './ground-tex.js';
import { COURT, COURT_STATIONS, DAIS, PONDS, POND_LEVEL, TANGY, inCourt } from './court.js';
import { pickBark } from './bark-pool.js'; // NPC-AI G0 bark pool — thuần, không DOM (docs/npc-ai/15 §15.5b)
import { hashSeed, rng } from './npc.js';  // rng theo hạt giống — không Math.random trần
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { SMAAPass } from 'three/examples/jsm/postprocessing/SMAAPass.js';
import { ripple as waterRipple } from './water3d.js';
import * as FXJ from './fx-juice.js';     // (sinh vật & juice) bụi chân, đáp đất, đệm lún, đèn lắc, lá rơi, đom đóm, ve sầu
import * as FXC from './fx-creatures.js'; // (sinh vật & juice) đàn chim flap shader, hạc Thiên Bàn, cá hồ sen / bến sông
import { setActors, blockedByBuilding, platformTop, tallTopAt, addSolidCircle, addTall } from './obstacles.js';
import { zones as jobZones } from './jobzones.js';

// Mức chất lượng: ghi đè bằng localStorage «huyenquan:quality» = low | mid | high
function pickQuality(coarse, renderer) {
  try { const q = localStorage.getItem('huyenquan:quality'); if (QUALITY[q]) return q; } catch (e) { /* ignore */ }
  if (coarse) return 'mid';
  // card đồ hoạ tích hợp (Intel UHD / Iris, AMD APU…): mặc định «mid» — đo trên Intel UHD: high 17 fps
  try {
    const gl = renderer.getContext(), ext = gl.getExtension('WEBGL_debug_renderer_info');
    const name = String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
    // không có GPU thật (dựng hình bằng CPU: máy cũ / driver bị chặn / máy ảo) → THẤP ngay, «vừa» vẫn đứng hình
    if (/SwiftShader|llvmpipe|softpipe|Basic Render|Software/i.test(name)) { document.documentElement.dataset.hqSoftGl = '1'; return 'low'; }
    if (/Intel|UHD|Iris|Mali|Adreno|PowerVR|Apple GPU|Radeon\(TM\) Graphics|Vega \d+ Graphics/i.test(name)) return 'mid';
  } catch (e) { /* ignore */ }
  return 'high';
}

const WX_COLOR = { 木: '#5fd27a', 火: '#ff5a3c', 土: '#f0b54a', 金: '#f4efe0', 水: '#4f9bff' };
// nhãn gian trong sân: độ cao theo mô hình cũ, dời theo bố cục Sơn Môn (court.js)
const OLD_ANCHOR = {
  tra: [-10.4, 3.7, -8.0], compass: [10.4, 1.9, -8.0], xam: [-11.2, 2.3, 0],
  huong: [0, 2.15, 0.8], lich: [11.2, 3.0, 0], an0: [-7.2, 2.9, 2.4], an1: [7.2, 2.9, 2.4], an2: [7.2, 2.9, -4.0],
};
const LABEL_ANCHOR = { thay: [DAIS.x, DAIS.y + 9.6, DAIS.z + 2.6], sen: [PONDS[0].cx, 1.4, PONDS[0].cz], tangy: [TANGY.x, 3.6, TANGY.z] };
const STATION_CENTER = {};
const COURT_OF = {};
for (const c of COURT_STATIONS) {
  COURT_OF[c.id] = c; STATION_CENTER[c.id] = c.center;
  const a = OLD_ANCHOR[c.id]; if (a) LABEL_ANCHOR[c.id] = [a[0] + c.offset[0], a[1] + c.y, a[2] + c.offset[1]];
}
// mô hình thủ công dựng sẵn ở toạ độ cũ → dời tới chỗ mới
const shift = (id, g) => { const c = COURT_OF[id]; g.position.set(c.offset[0], c.y, c.offset[1]); return g; };

// Khung màu theo giờ (spec 9.5): nội suy tuyến tính giữa các mốc.
const KEYS = [
  // đêm: trời xanh thẫm có trăng sáng (không đen kịt) — người chơi chủ yếu chơi buổi tối
  { h: 0, sky: ['#0d1430', '#26305e', '#171b38'], fog: '#202848', sun: ['#a9bcff', 1.15], hemi: 1.0, night: 1 },
  { h: 5, sky: ['#121a3a', '#33386a', '#1c1f3c'], fog: '#262c4e', sun: ['#a9bcff', 1.15], hemi: 1.0, night: 1 },
  { h: 6.5, sky: ['#4b5d9a', '#f0a36b', '#a9768a'], fog: '#c08f86', sun: ['#ffb27a', 1.3], hemi: 0.7, night: 0.35 },
  { h: 8, sky: ['#6e9cc9', '#efdcb4', '#cdbda2'], fog: '#d8cbb0', sun: ['#fff0d2', 2.6], hemi: 1.0, night: 0 },
  { h: 16, sky: ['#6e9cc9', '#efdcb4', '#cdbda2'], fog: '#d8cbb0', sun: ['#fff0d2', 2.6], hemi: 1.0, night: 0 },
  // chiều tà / giờ xanh (docs/DOHOA-MANIFEST.md G-8.2): sương bớt hồng nâu (lệch với trời tán xạ còn xanh lúc 18 h), thêm mốc tím hoa cà
  // 18,9 h — trước đây vòm trời pha cam #f08a4b với xanh đêm thành đỏ máu lúc 18 h 45 (ảnh shots/gfx/dusk-old.png)
  { h: 18, sky: ['#3b4a82', '#f0955a', '#8e6a7c'], fog: '#b8a09c', sun: ['#ff9a5a', 1.4], hemi: 0.65, night: 0.4 },
  { h: 18.9, sky: ['#1c2550', '#8a6582', '#3a3456'], fog: '#4a4766', sun: ['#c2c6ff', 1.2], hemi: 0.85, night: 0.8 },
  { h: 19.5, sky: ['#121a3a', '#33386a', '#1c1f3c'], fog: '#262c4e', sun: ['#a9bcff', 1.15], hemi: 1.0, night: 1 },
  { h: 24, sky: ['#0d1430', '#26305e', '#171b38'], fog: '#202848', sun: ['#a9bcff', 1.15], hemi: 1.0, night: 1 },
];
const tmpA = new THREE.Color(), tmpB = new THREE.Color();
function lerpHex(a, b, t, out) { return out.copy(tmpA.set(a)).lerp(tmpB.set(b), t); }
// scratch dùng lại qua các khung hình — không cấp phát Matrix4/Quaternion/Vector3/Color mới mỗi khung
const MT4 = new THREE.Matrix4(), QT4 = new THREE.Quaternion(), VS1 = new THREE.Vector3(), VS2 = new THREE.Vector3();
const WHITE = new THREE.Color('#ffffff');
const HEMI_DAY_GND = new THREE.Color('#5a4a3a');
const HEMI_NIGHT_GND = new THREE.Color('#232940');
const HEMI_TWILIGHT_SKY = new THREE.Color('#7f94d4');

const _tl = { top: new THREE.Color(), mid: new THREE.Color(), bottom: new THREE.Color(), fog: new THREE.Color(), sunColor: new THREE.Color(), sun: 2.6, hemi: 1, night: 0 };
function timeLook(hour) {
  let i = 0;
  while (i < KEYS.length - 2 && hour >= KEYS[i + 1].h) i++;
  const A = KEYS[i], B = KEYS[i + 1];
  const t = Math.min(1, Math.max(0, (hour - A.h) / (B.h - A.h)));
  lerpHex(A.sky[0], B.sky[0], t, _tl.top);
  lerpHex(A.sky[1], B.sky[1], t, _tl.mid);
  lerpHex(A.sky[2], B.sky[2], t, _tl.bottom);
  lerpHex(A.fog, B.fog, t, _tl.fog);
  lerpHex(A.sun[0], B.sun[0], t, _tl.sunColor);
  _tl.sun = A.sun[1] + (B.sun[1] - A.sun[1]) * t;
  _tl.hemi = A.hemi + (B.hemi - A.hemi) * t;
  _tl.night = A.night + (B.night - A.night) * t;
  return _tl;
}

export function create3D(canvas, { onTap, reduced = false } = {}) {
  const coarse = matchMedia('(pointer: coarse)').matches;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !coarse, powerPreference: 'high-performance' });
  if (globalThis.__noShaderCheck) renderer.debug.checkShaderErrors = false; // đo: getProgramInfoLog đồng bộ lúc dùng lần đầu (docs/TRE-DICH-CHUYEN-MANIFEST.md)
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  /* giữ 9000 m: phông núi xa (3 lớp dãy núi 3–4,6 km) nằm ngoài vòng sương — cắt còn 1800 m thì đỉnh núi bị chặt (đã thử, ảnh shots/far1800) */
  const camera = new THREE.PerspectiveCamera(45, 1, 0.3, 9000);
  let debugCam = null;
  // sương luỹ thừa (FogExp2): không còn đường nối «trời↔sương» ở xa — màu lấy đúng L.fog bảng KEYS
  // trong applyTime, mật độ theo giờ (ngày 0,00085 / hoàng hôn 0,0011 / đêm 0,0014)
  const fog = new THREE.FogExp2('#d8cbb0', 0.00085);
  scene.fog = fog;

  // --- sao đa nhiệt độ lấp lánh + trăng AAA bám camera (vòm trời 24h liền mạch + Ngân Hà nằm ở world.sky)
  const starsAAA = createStarField(1400); scene.add(starsAAA.points);
  const moonAAA = createMoonMesh(); scene.add(moonAAA.mesh);

  // núi xa kiểu tranh thuỷ mặc (docs/DOHOA-MANIFEST.md §3.3): 3 lớp dãy núi vòng quanh camera, đỉnh nhọn có gờ
  // (nhiễu «ridged» tuần hoàn theo góc → không có đường nối), lớp gần đậm, lớp xa nhạt dần vào sương; chân núi tan vào mù.
  // Khi lên Cửu Trọng Thiên, chìm mượt xuống dưới biển mây vô tận (uFade → 0).
  const mountains = new THREE.Group(); scene.add(mountains);
  const mr = TX.rng(91);
  const MTN_SLATE = new THREE.Color('#58637a');
  const mtnUni = { uFog: { value: new THREE.Color() }, uInk: { value: new THREE.Color() }, uFade: { value: 1.0 } };
  const MTN_LAYERS = [{ d: 4600, base: 380, amp: 620, k: 0.32 }, { d: 3800, base: 260, amp: 520, k: 0.52 }, { d: 3000, base: 150, amp: 420, k: 0.74 }];
  for (const L of MTN_LAYERS) {
    const N = 720, waves = Array.from({ length: 6 }, (_, i) => ({ f: [3, 5, 9, 14, 23, 37][i] + Math.floor(mr() * 3), p: mr() * 6.283, w: [1, 0.6, 0.38, 0.22, 0.12, 0.07][i] }));
    const wsum = waves.reduce((a, w) => a + w.w, 0);
    const pos = new Float32Array((N + 1) * 2 * 3), hh = new Float32Array((N + 1) * 2), idx = [];
    for (let i = 0; i <= N; i++) {
      const a = (i / N) * Math.PI * 2;
      let r = 0; for (const w of waves) { const v = 1 - Math.abs(Math.sin(w.f * a * 0.5 + w.p)); r += w.w * v * v; }
      const h = L.base + L.amp * Math.pow(r / wsum, 1.35) * 1.6;
      const x = Math.cos(a) * L.d, z = Math.sin(a) * L.d;
      pos.set([x, -120, z, x, h, z], i * 6); hh.set([0, 1], i * 2);
      if (i < N) { const b = i * 2; idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aH', new THREE.BufferAttribute(hh, 1)); g.setIndex(idx);
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: { ...mtnUni, uK: { value: L.k } }, side: THREE.DoubleSide, fog: false, // ghi độ sâu: trời tán xạ (vẽ sau) không đè lên núi
      vertexShader: 'attribute float aH; varying float vH; void main(){ vH = aH; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: 'uniform vec3 uFog; uniform vec3 uInk; uniform float uK; uniform float uFade; varying float vH; void main(){ float t = uK * uFade * smoothstep(0.0, 1.0, vH * 1.15); gl_FragColor = vec4(mix(uFog, uInk, t), 1.0); }',
    }));
    m.frustumCulled = false; m.renderOrder = -9; mountains.add(m); // sau trời (−20) & mây tầng (−16), trước mọi thứ khác
  }

  // --- ánh sáng
  const hemi = new THREE.HemisphereLight('#cfe2ff', '#5a4a3a', 1); scene.add(hemi);
  const sun = new THREE.DirectionalLight('#fff0d2', 2.5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(coarse ? 1024 : 2048, coarse ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, near: 1, far: 400 });
  sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.03;
  sun.shadow.camera.layers.enable(1); // assets.SHADOW_LAYER: lưới chỉ-bóng chỉ vào lượt bóng, không vào lượt vẽ chính
  scene.add(sun, sun.target);
  // fill lam đêm (muộn): chống cảnh ACES xám lun khi night > 0,6 — 1 DirectionalLight không bóng, gần như miễn phí
  const fill = new THREE.DirectionalLight('#1a2440', 0);
  fill.position.set(-60, 90, -48); scene.add(fill, fill.target);

  // --- thế giới
  const mats = MD.materials();
  const pickables = [];
  const fadeGroups = [];
  const station = (id, g, { fade = false } = {}) => {
    g.userData.station = id;
    if (fade) { MD.ownMaterials(g); fadeGroups.push(g); }
    MD.mergeStatic(g);
    scene.add(g); pickables.push(g);
    if (fade) g.userData.box = new THREE.Box3().setFromObject(g);
    return g;
  };

  // --- THẾ GIỚI MỞ Huyền Giới: địa hình 2048², trời tán xạ, nước, rừng (docs/DAI-THE-GIOI-DESIGN.md)
  // iOS (docs/IOS-DICH-CHUYEN-MANIFEST.md §2.4): Safari / WKWebView GIẾT trang khi vượt trần bộ nhớ — không có sự kiện «mất ngữ cảnh»
  // như Android nên đường tự hạ mức bên dưới không chạy. Dấu «đang chạy» đặt lúc vào game, xoá khi rời trang / ẩn ứng dụng; vào lại
  // mà dấu còn = lần trước bị giết giữa chừng → tự xuống mức THẤP (một lần, kèm lời báo ở main.js), không sập lặp lại mỗi lần dịch chuyển.
  const IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (IOS) try {
    // KHÔNG tự hạ mức thấp nữa (người chơi cần đồ hoạ tối đa; hạ mức cũng không chữa được sập — §12). Mức «low» do bản cũ tự lưu: xoá một lần.
    if (!localStorage.getItem('huyenquan:iosq2')) { localStorage.setItem('huyenquan:iosq2', '1'); if (localStorage.getItem('huyenquan:quality') === 'low') localStorage.removeItem('huyenquan:quality'); }
    const live = (v) => { try { if (v) localStorage.setItem('huyenquan:alive', '1'); else localStorage.removeItem('huyenquan:alive'); } catch (e) { /* */ } };
    live(true);
    addEventListener('pagehide', () => live(false));
    document.addEventListener('visibilitychange', () => live(document.visibilityState === 'visible'));
  } catch (e) { /* chế độ riêng tư: không có localStorage */ }
  const quality = pickQuality(coarse, renderer);
  // MỞ MÀN SỚM (FEEDBACK_LOG 25/11 «vào game lâu»): điện thoại / máy yếu được vào NGAY sau phần cần thiết (địa hình,
  // Sơn Môn, va chạm). Phần đánh bóng trước màn (biên dịch sẵn ~260 chương trình shader + kiểm tra liên kết, đẩy texture,
  // vẽ nháp với bóng cả thế giới) đo trên CPU chậm 4× tốn 20–30 s — profile 25/11: output/flora-char-2026-11-25/loading/.
  // Trên máy đó shader biên dịch theo lúc vật xuất hiện (vật nạp nền đã có warmObject). Desktop giữ nguyên luồng cũ.
  const earlyReveal = STAGED.early || quality === 'low' || (coarse && Math.min(window.innerWidth || 9999, window.innerHeight || 9999) < 900); // ?loadstage=early (đợt 2, đo A/B): máy tính cũng mở màn sớm
  CL.crumb(`vào 3D: mức ${quality}, tỉ lệ điểm ảnh ${renderer.getPixelRatio()}, ${IOS ? 'iOS' : 'không iOS'}, ${qhGhi}`, true);
  CL.setStatsProvider(() => { const m = renderer.info.memory; return `hình ${m.geometries} · texture ${m.textures} · shader ${renderer.info.programs?.length} · lệnh vẽ ${renderer.info.render.calls}`; });
  document.documentElement.dataset.hqQuality = quality; /* để kiểm / hỗ trợ: xem mức đồ hoạ đang dùng */
  // iOS / mức thấp: texture GLB màu ≤ 1024, pháp tuyến / nhám ≤ 512; mọi texture khác ≤ 1024 (three tự thu nhỏ khi đẩy lên GPU)
  if (IOS || globalThis.__lean) { setLeanMemory(true); LEAN.on = true; } // nhả bản sao CPU (ảnh texture GLB, mảng phụ hình đã gộp) sau khi lên GPU — lean.js
  if (IOS || globalThis.__iosTex) { installGpuReadback(renderer.getContext()); enableKtx2(renderer); capBitmaps(1024); setTextureCap(1024, 512, 1024, 512); renderer.capabilities.maxTextureSize = Math.min(renderer.capabilities.maxTextureSize, 1024); }
  else if (quality === 'low' || globalThis.__texCap) { setTextureCap(1024, 512); renderer.capabilities.maxTextureSize = Math.min(renderer.capabilities.maxTextureSize, 1024); }
  // ô đo fps cho người chơi tự kiểm (docs/DOHOA-MANIFEST.md): mở game.html?fps — fps · mức đồ hoạ · tỉ lệ điểm ảnh, cập nhật mỗi giây
  if (new URLSearchParams(location.search).has('fps')) {
    const box = document.createElement('div'); box.className = 'hq-fps'; document.body.appendChild(box);
    let n = 0, t0 = performance.now();
    const QN = { low: 'thấp', mid: 'vừa', high: 'cao', ultra: 'rất cao' };
    const tick = () => { n++; const now = performance.now(); if (now - t0 >= 1000) { box.textContent = `${Math.round(n * 1000 / (now - t0))} khung/giây · ${QN[quality] || quality} · ${renderer.getPixelRatio().toFixed(2)}×`; n = 0; t0 = now; } requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  }
  /* dựng hình bằng CPU: chi phí tỉ lệ số điểm ảnh → ½ độ phân giải (¼ điểm ảnh) + không bóng đổ (đỡ một lượt vẽ cả cảnh) */
  const softGl = !!document.documentElement.dataset.hqSoftGl;
  if (softGl || quality === 'low') renderer.shadowMap.enabled = false; /* mức thấp: không bóng đổ ngay từ đầu (lượt bóng vẽ lại cả cảnh gần ~ +40% tam giác); tắt lúc đầu không phải biên dịch lại shader */
  // v4: máy hết bộ nhớ đồ họa (WebGL mất ngữ cảnh — trình duyệt hay báo «xảy ra sự cố») → tự tải lại ở mức THẤP thay vì treo / sập
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    CL.crumb(`MẤT NGỮ CẢNH ĐỒ HỌA (mức ${quality}) · hình ${renderer.info.memory.geometries} · kết cấu ${renderer.info.memory.textures} · trình đổ bóng ${renderer.info.programs?.length}`, true);
    console.warn('[huyenquan] mất ngữ cảnh WebGL — tải lại ở mức thấp');
    try { if (localStorage.getItem('huyenquan:quality') !== 'low') { localStorage.setItem('huyenquan:quality', 'low'); localStorage.setItem('huyenquan:autoLow', '1'); setTimeout(() => location.reload(), 300); return; } } catch (err) { /* ignore */ }
    if (luiNguCanh()) { setTimeout(() => location.reload(), 300); return; } // đã ở mức thấp mà vẫn mất: lần sau vẽ bằng cách cũ (quanghoc/cauchi.js)
    const d = document.createElement('div'); d.className = 'hq-loading'; d.style.zIndex = 99; d.textContent = 'Máy hết bộ nhớ đồ họa — đóng bớt thẻ / ứng dụng khác rồi tải lại trang.'; document.body.appendChild(d);
  }, false);
  if (quality !== 'high') renderer.shadowMap.type = THREE.PCFShadowMap; // bóng mềm PCFSoft: đắt trên máy yếu
  let qualityForced = false; try { qualityForced = !!QUALITY[localStorage.getItem('huyenquan:quality')]; } catch (e) { /* ignore */ }
  // v4: một phần cảnh hỏng (dân phố, thuyền, kè sông, biệt phủ…) chỉ bỏ phần đó — KHÔNG kéo cả game rơi về 2D
  const initErrors = [];
  const noop = new Proxy({}, { get: () => () => undefined });
  const safeInit = (name, fn, stub = noop) => { try { return fn(); } catch (e) { console.error(`[huyenquan] 3D: bỏ phần «${name}» vì lỗi`, e); initErrors.push(`${name}: ${e?.message || e}`); return stub; } };
  const moc = QH_ON ? initMoc(renderer, scene, quality === 'low' || coarse || IOS) : null; // Quang Học › Mộc: mọi cây dựng bằng code, gom chung lệnh vẽ (quanghoc/moc.js)
  const thao = QH_ON && quality !== 'low' && !coarse && !IOS ? safeInit('cỏ quang học', () => initThao({ renderer, scene, high: quality === 'high' }), null) : null; // Quang Học › Thảo: cỏ GPU mọc theo ảnh chụp mặt đất (quanghoc/thao.js)
  const world = span('init:world', () => createWorld(scene, renderer, { quality }));
  // --- mây tầng trên đỉnh đầu (volumetric FBM, 0 VRAM, 1 lệnh vẽ) + hạt linh khí vàng trên Cửu Trọng Thiên & Quận Đảo Bay
  const skyCloudsAAA = createSkyClouds({ quality }); scene.add(skyCloudsAAA.mesh);
  const spiritMotesAAA = createSpiritMotes({ count: quality === 'low' ? 120 : 220, spreadXZ: 90, spreadY: 36 }); scene.add(spiritMotesAAA.points);
  // Vá (a) §5.4 GAME-TROI-THIET-KE: world3d.groundY (world3d.js:379) là 2D — mọi nền đảo bay đều
  // «dựng» lên tận 460 dù người ở dưới. world3d.js ngoài danh mục file của thợ truy cập nên bọc
  // TẠI ĐIỂM DÙNG: groundY(x, z, y) chỉ tính nền có mặt dưới ≤ y+0,3 (obstacles › platformTop),
  // y = null giữ nguyên hành vi 2D cũ.
  const groundY2 = world.groundY;
  world.groundY = (x, z, y = null) => {
    if (y == null) return groundY2(x, z);
    if (inCourt(x, z)) return platformTop(x, z, y) ?? 0;
    return Math.max(T.heightAt(x, z), T.WATER - 1.2, platformTop(x, z, y) ?? -1e9);
  };
  // cỏ bám chân người: world3d.update gọi grass.update(px, groundY 2D) trong closure của nó —
  // nền đảo làm cỏ mọc lơ lửng y 460 giữa sân Sơn Môn. Bọc lại, tính lại nền theo probe terrain.
  // (fx-foliage) luồng thêm vận tốc (vx, vz): ngọn cỏ rạp theo hướng chạy, lò xo hồi khi dừng.
  if (world.grass?.update) {
    const gu = world.grass.update.bind(world.grass);
    world.grass.update = (px, _gy, pz, t, vx = 0, vz = 0) => gu(px, MO.groundHeight(px, pz, T.heightAt(px, pz) + 1), pz, t, vx, vz);
  }
  setModelQuality(quality);
  const landmarks = span('init:landmarks', () => createLandmarks(scene));
  const interiors = span('init:interiors', () => createInteriors(scene)); // điện thờ vào được (world.js › ROOMS) // tài sản Meshy theo vùng (nạp khi tới gần)
  sun.shadow.mapSize.set(QUALITY[quality].shadow, QUALITY[quality].shadow);
  // nhóm đèn điểm động (lights.js): gán cho các đèn lồng / nến gần người chơi nhất
  const POOL_N = QH_ON ? 0 : quality === 'high' ? 6 : quality === 'mid' ? 4 : 3; // Quang Học: trường đèn (quanghoc/field.js) thay hẳn nhóm này · mỗi đèn điểm = thêm chi phí cho MỌI điểm ảnh lit
  const lightPool = Array.from({ length: POOL_N }, () => { const l = new THREE.PointLight('#ffa04a', 0, 26, 1.6); l.position.set(0, -500, 0); scene.add(l); return l; });
  // (đèn đêm §a) 2 đèn GẦN NHẤT đổ bóng thật (chỉ high) — SPOT HƯỚNG XUỐNG thay vì đèn điểm:
  // bóng loang đúng dưới ngọn đèn, MỘT lượt vẽ bóng thay vì 6 mặt cube. Đo 2026-11-16 đêm tại
  // Sơn Môn: 2 đèn điểm cube = +586 lệnh vẽ / +2,66M tri MỖI KHUNG (mesh tĩnh gộp lớn bị vẽ lại
  // 12 lần) → vượt ngân sách §5. Đặt lúc khởi tạo để shader biên dịch sẵn một lần, không đổi giữa chừng.
  if (quality === 'high') for (let i = 0; i < Math.min(2, lightPool.length); i++) {
    const old = lightPool[i];
    const s = new THREE.SpotLight('#ffa04a', 0, 26, 1.05, 0.55, 1.6); // góc ~60°, viền mềm — đổ hồ sáng xuống nền
    s.position.copy(old.position); s.castShadow = true; s.shadow.mapSize.set(512, 512); s.shadow.camera.far = 8; s.shadow.bias = -0.002;
    scene.add(s, s.target); scene.remove(old);
    lightPool[i] = s;
  }
  // (đèn đêm §b) bóng loang dưới đèn: 1 InstancedMesh đĩa radial alpha 0,35 — MỘT lệnh vẽ cho mọi đèn trong tầm
  const BLOB_N = 48;
  const blobGeo = new THREE.CircleGeometry(0.55, 18); blobGeo.rotateX(-Math.PI / 2);
  const blob = new THREE.InstancedMesh(blobGeo, new THREE.MeshBasicMaterial({ color: '#0a0f1e', map: TX.softTex('rgba(255,255,255,0.85)', 'rgba(255,255,255,0)'), transparent: true, opacity: 0.35, depthWrite: false }), BLOB_N);
  blob.count = 0; blob.frustumCulled = false; blob.userData.dynamic = true; scene.add(blob);
  // SỐ đèn trong cảnh phải cố định: bật/tắt `visible` làm đổi số đèn → three.js biên dịch lại shader
  // của MỌI vật liệu (khựng 250–400 ms mỗi lần đi qua vùng có đèn). Đèn rỗi: cường độ 0, cất dưới đất.
  let lightNight = 0, lightTick = 0, lightRoom = null, anchorTick = 0, absorbT = 5;
  function updateLightPool(px, py, pz, dt) {
    lightTick -= dt; if (lightTick > 0) return; lightTick = 0.3; if (!POOL_N) { blob.visible = false; return; }
    const near = [];
    for (const L of LIGHTS) {
      if ((L.room || null) !== lightRoom || !(L.power > 0)) continue;
      const d = (L.x - px) ** 2 + (L.z - pz) ** 2 + ((L.y - py) * 0.5) ** 2;
      if (d < 140 * 140) near.push([d, L]);
    }
    near.sort((a, b) => a[0] - b[0]);
    // 2 đèn pool có castShadow (high) CHỈ nhận việc ban đêm / trong điện: cube-shadow của đèn điểm
    // vẽ 6 mặt × 2 đèn lại cảnh quanh đèn mỗi khung — đo 2026-11-16 ban ngày tại Sơn Môn
    // +586 lệnh vẽ / +2,66M tri (rừng Bắc +70 / +1,41M vì hồ Cùng Thông gần) → vượt ngân sách §5.
    // Ngày ngoài trời: đỗ (0,−500,0) ngoài tầm camera bóng (far 6 m) ≈ 0 chi phí; castShadow
    // GIỮ nguyên (bật/tắt giữa chừng làm biên dịch lại shader toàn cảnh — progs 292→375 đo thật).
    const dayOut = !lightRoom && lightNight <= 0.15;
    let ai = 0;
    for (const pl of lightPool) {
      if (pl.castShadow && dayOut) { pl.intensity = 0; pl.position.set(0, -500, 0); if (pl.isSpotLight) pl.target.position.set(0, -508, 0); continue; }
      const e = near[ai++];
      if (!e) { pl.intensity = 0; pl.position.set(0, -500, 0); if (pl.isSpotLight) pl.target.position.set(0, -508, 0); continue; }
      const L = e[1];
      pl.position.set(L.x, L.y, L.z); pl.color.set(L.color);
      if (pl.isSpotLight) pl.target.position.set(L.x, L.y - 8, L.z); // spot bóng đèn: chiếu/hứng bóng xuống nền dưới ngọn
      // trong điện luôn thắp nến; ngoài trời đèn mạnh dần theo đêm
      pl.intensity = L.power * (lightRoom ? 14 : 1.2 + 16 * lightNight);
    }
    // bóng loang (chỉ ngoài trời, khi đêm): nền dưới đèn theo probe y-aware — đúng cả trên đảo bay / bậc đá
    let bn = 0;
    blob.visible = lightNight > 0.2 && !lightRoom;
    if (blob.visible) for (const [, L] of near) {
      if (bn >= BLOB_N) break;
      VS1.set(L.x, world.groundY(L.x, L.z, L.y - 0.4) + 0.04, L.z);
      const s = 0.9 + L.power * 1.1;
      MT4.compose(VS1, QT4, VS2.set(s, 1, s));
      blob.setMatrixAt(bn++, MT4);
    }
    blob.count = bn;
    if (bn) blob.instanceMatrix.needsUpdate = true;
  }
  let composer = null, bloomPass = null, smaaPass = null;
  const qh = QH_ON ? createQuangHoc({ renderer, scene, camera, sun, hemi, fill, fog, world, quality, coarse, ios: IOS, moc, thao }) : null; // ?qh=off → đường ống cũ bên dưới
  if (qh?.pipeline) { composer = qh.pipeline; bloomPass = composer.bloom; smaaPass = composer.smaa; composer.setPixelRatio(renderer.getPixelRatio()); }
  else if (!qh && QUALITY[quality].bloom) {
    composer = new EffectComposer(renderer);
    // 26/11 — khử răng cưa nhiều mẫu (MSAA 4×) cho đích vẽ của composer, CHỈ bậc high trên máy tính: cảnh vẽ vào render
    // target mặc định không có AA nên mọi hình học mảnh hơn 1 điểm ảnh (ngọn lá cỏ 3D, cành cây, lan can) thành chuỗi
    // đốm rời màu sẫm (A/B ở output/flora-char-2026-11-25/grass2/dots: tắt lá thật → đốm mất). SMAA là hậu kỳ, không cứu
    // được nét mảnh hơn 1 điểm ảnh. Tốn thêm bộ nhớ video ~4× khung đệm nên không bật cho bậc mid / low / máy cảm ứng.
    if (quality === 'high' && !coarse) { for (const rt of [composer.renderTarget1, composer.renderTarget2]) { rt.samples = 4; rt.dispose(); } } // dispose trước lần vẽ đầu: lần dùng sau lập lại đích có mẫu
    composer.addPass(new RenderPass(scene, camera));
    // mid: bloom nhẹ 0.22/0.98 (chỉ trời/trăng — máy tích hợp không trắng hoá); high: 0.28, đêm nở thêm trong applyTime
    composer.addPass(bloomPass = new UnrealBloomPass(new THREE.Vector2(512, 512), quality === 'mid' ? 0.22 : 0.28, 0.5, quality === 'mid' ? 0.98 : 0.96));
    // lưới an toàn NaN (2026-11-21): một điểm ảnh NaN/Inf lọt vào high-pass bị chuỗi mip-blur nhòe ra CẢ màn hình (đen hẳn).
    // Làm sạch ngay lúc đọc texel trong pass sẵn có — không thêm pass; điểm ảnh NaN gốc chỉ còn cục bộ, không lan.
    { const m = bloomPass.materialHighPassFilter;
      m.fragmentShader = m.fragmentShader.replace('vec4 texel = texture2D( tDiffuse, vUv );',
        'vec4 texel = texture2D( tDiffuse, vUv );\n\t\t\tif ( any( isnan( texel ) ) || any( isinf( texel ) ) ) texel = vec4( 0.0 );\n\t\t\ttexel = clamp( texel, 0.0, 64.0 );');
      m.needsUpdate = true; }
    composer.addPass(new OutputPass());
    // SMAA sau OutputPass (khử răng cưa ảnh cuối): chỉ high — mặc TẮT, frame0 bật khi fps cửa sổ 3 s > 50,
    // tắt khi < 42 hoặc đã hạ bậc (EffectComposer tự chuyển renderToScreen về pass bật cuối → không biên dịch lại)
    if (quality === 'high') { smaaPass = new SMAAPass(512, 512); smaaPass.enabled = false; composer.addPass(smaaPass); }
    composer.setPixelRatio(renderer.getPixelRatio()); // render target của bloom cùng tỉ lệ pixel với canvas
  }
  // Huyền Quán Sơn Môn (sect.js theo court.js): sân, tường, cổng, nền đá, Chính Đường, điện phụ, tháp, cây
  const ripple = TX.rippleTex();
  const sect = buildSect(scene, {
    ripple,
    onBig: (obj) => { MD.ownMaterials(obj); obj.userData.box = new THREE.Box3().setFromObject(obj); fadeGroups.push(obj); },
  });
  pickables.push(...sect.pickables);

  // Bàn Thầy Tử Bình: bệ có mái trên tầng 2, trước Chính Đường
  const daisG = MD.masterDais(undefined, TEXT.han); daisG.position.set(DAIS.x, DAIS.y, DAIS.z);
  const hallG = station('thay', daisG, { fade: true });
  addFootprint(daisG, { base: DAIS.y });
  const seatY = DAIS.y + MD.DAIS_FLOOR;
  const masterG = MD.master(); masterG.position.set(DAIS.x, seatY, DAIS.z); scene.add(masterG);
  let masterChar = null;
  createCharacter('master', {}).then((m) => {
    if (!m) return;
    masterChar = m; m.obj.position.set(DAIS.x, seatY, DAIS.z + 0.15); m.setBase('idle'); scene.add(m.obj);
    masterG.visible = false;
  });
  const teaG = station('tra', shift('tra', MD.teaPavilion()), { fade: true });
  const compG = station('compass', shift('compass', MD.compassTerrace()));
  // bản iOS: không có án xăm — đặt giá sách cổ (không tương tác) vào chỗ đó
  const xamG = hasStation('xam') ? station('xam', shift('xam', MD.xamAltar())) : null;
  let scrollRackG = null;
  if (!xamG) { scrollRackG = shift('xam', MD.scrollRack()); MD.mergeStatic(scrollRackG); scene.add(scrollRackG); }
  const incG = station('huong', shift('huong', MD.incenseBurner()));
  // lư hương chung: nhang của cả phòng (lư lớn + 8 lư nhỏ quanh Đại Đỉnh — incense3d.js)
  const incense = (() => { const I = incG.userData.incense; I.group.visible = false; const top = I.top.clone().add(incG.position); const r = createIncense(scene, mats, { mainTop: top, merge: MD.mergeStatic, instanceModel }); const ca = incG.userData.cauldronAt; placeModel(incG, 'cauldron', { fit: { height: MD.CAULDRON_FIT.height }, at: { ...ca, ry: Math.PI / 2 } }).catch(() => {}); for (const g of r.root.children) if (g.userData.station) pickables.push(g); return r; })();
  const cal = TX.calendarCanvas();
  const calG = station('lich', shift('lich', MD.calendarBoard(cal.texture)));
  const P0 = PONDS[0];
  const pondG = (() => { const p = MD.pond(ripple, undefined, { cz: 0, W: P0.W, D: P0.D }); p.position.set(P0.cx, 0, P0.cz); if (hasStation('sen')) return station('sen', p); scene.add(p); return p; })();

  // Sảnh nghề ngoài thế giới: dấu vàng xoay + vòng sáng trên mặt đất
  const deskMarks = STATIONS.filter((st) => st.world).map((st) => {
    const g = new THREE.Group(); g.position.set(st.world.x, T.heightAt(st.world.x, st.world.z), st.world.z); g.userData.station = st.id;
    const marker = new THREE.Mesh(new THREE.OctahedronGeometry(0.35, 0), new THREE.MeshStandardMaterial({ color: '#ffd27a', emissive: '#d9a441', emissiveIntensity: 0.9, metalness: 0.6, roughness: 0.3 }));
    marker.position.y = 2.9; g.add(marker);
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.2, 1.45, 40), new THREE.MeshBasicMaterial({ color: '#ffd27a', transparent: true, opacity: 0.55, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.05; g.add(ring);
    scene.add(g); pickables.push(g);
    return { marker, g };
  });

  // người bán ở quầy Tàng Y Các — cúi chào khi khách lại gần;
  // NPC dân phân hoá theo cung bằng tint (charPlan §3.3): Bà T tư — cung Đoài (Tây, nhà thương mại)
  let tailor = null;
  createCharacter('npc_villager', {
    height: 1.62,
    build: { x: 0.96, z: 0.96 },
    tint: { paletteId: 'tailor_batu', family: 'plum', primary: [0.83, 0.38, 0.56], accent: [0.12, 0.34, 0.80], skinShift: -0.02, weave: 2, hem: 0.03 },
    gear: { head: 'npc_hair_jadebun', collar: 'npc_shawl_collar', hand: 'npc_hand_fan', tone: 4 },
  }).then((ch) => { if (!ch) return; tailor = ch; ch.obj.position.set(TANGY.x + 1.2, 0, TANGY.z - 1.2); scene.add(ch.obj); });

  // --- NPC-AI G2 · bark cục bộ (docs/npc-ai/05 §05.2; luật không-lộ-chuyện mục 13:
  //     bark chỉ gán DOM tại máy này, KHÔNG thêm field nào vào payload mạng, không
  //     import net.js/protocol.js; người chơi khác không bao giờ thấy bark của máy này) ---
  // Nhịp bark theo hạt giống ngày+lượt (hashSeed/rng npc.js — không Math.random trần):
  // cùng ngày + cùng lượt → cùng bark, mai tự đổi; pool rỗng/lạ → im lặng như hôm nay
  // (mục 05 §05.3), KHÔNG bịa giọng, KHÔNG đổi hành vi render sẵn có.
  const makeBark = () => ({ round: 0, nextAt: 0, bark: null });
  function tickBark(bk, active, nowMs, seedBase, poolId) {
    if (!active) { bk.bark = null; return; }
    if (!bk.bark && nowMs >= bk.nextAt) {
      const seed = `${seedBase}|${bk.round++}`;
      const r = rng(hashSeed(seed));
      const text = crisisActive() ? null : pickBark(poolId, seed); // cờ khủng hoảng 30 phút → im lặng
      if (text) bk.bark = { text, until: nowMs + 4200 + Math.floor(r() * 1800) }; // hiện 4,2–6 giây
      bk.nextAt = nowMs + (bk.bark ? bk.bark.until - nowMs + 5000 : 2500) + Math.floor(r() * 4000); // nghỉ 5–9 giây
    } else if (bk.bark && nowMs >= bk.bark.until) bk.bark = null;
  }
  // bark Bà Tư (hồ sơ 34 — pool `tho_may` bark-pool.js): hiện khi khách lại gần quầy
  // Tàng Y Các (cùng điều kiện S.near 'tangy' của cúi chào), mỗi lượt một câu theo
  // seed ngày + số lượt trong phiên (G2b stations dùng cùng múi `${dayKey}:tangy`)
  const tangyBark = makeBark();
  // [F3 audit] Pool bark khách ❓ chọn theo CHỦ ĐỀ án của CHÍNH khách đó (npc.topic
  // — npc.js QUESTIONS: career/wealth/love/study/move) vì chuyện án của khách sinh
  // theo topic (story-gen.js TOPIC_FILES); bong bóng nói chuyện sảnh khác án
  // (điều hậu/cách cục như kiểu khe chẵn/lẻ cũ) là tự mâu thuẫn. Mapping topic→pool:
  // hai pool khach_* hiện có đều là câu RIÊNG của sảnh — khach_dieuhau: khí hậu/
  // điều hậu lá số; khach_cachcuc: cách thành/bại — không topic sân nào khớp hương
  // vị nào, và không pool có câu TRUNG TÍNH chung → trả null: khách im lặng, KHÔNG
  // bịa câu ngoài pool (mục 05 §05.3). G2b khi viết pool khách theo chủ đề (vd
  // 'khach_career'), bổ sung ánh xạ vào bảng dưới — mọi chỗ khác giữ nguyên.
  const KHACH_TOPIC_POOL = {
    // career: 'khach_career', wealth: 'khach_wealth', … — chưa có pool khớp
  };
  const khachPoolOf = (topic) => KHACH_TOPIC_POOL[topic] || null;
  // Tutorial Lão Tùng gác cổng (hồ sơ 33 §33.5.2 nhánh B — TẤT ĐỊNH, không AI, không
  // hạt giống): 3 câu dẫn nhập nguyên văn (06-11:52 / :53 / :119), mỗi câu 7 giây.
  // Chỉ hiện MỘT lần cho người chơi mới lần đầu tới Sơn Môn — flag localStorage
  // 'huyenquan:gaccong' (không đụng state game; máy chưa có save → flag chưa có → nói).
  // Câu quyền riêng tư (S3) KHÔNG nằm ở đây — thuộc tutorial đầy đủ của G2b, chỉ nói 1 lần (T3).
  const LT_TUT = Object.freeze([
    'Khách tới Sơn Môn à. Hề hề. Ngày giờ sinh của khách là gì?',
    'Lão không biết đọc lá số. Lão chỉ hỏi ngày sinh. Đọc là việc của thầy.',
    'Ở Huyền Giới, lá số là nhân vật của khách. Không khai thì lão không biết khách là ai. Khai sai thì nhân vật sai, không ai phạt.',
  ]);
  let ltSeen = false;
  try { ltSeen = !!localStorage.getItem('huyenquan:gaccong'); } catch (e) { /* kho bị khoá — coi như lần đầu trong phiên */ }
  const lt = { i: -1, until: 0, bark: null };
  const GATE_SM = { x: 0, z: COURT.z1 + 1.2 }; // Sơn Môn — sect.js đặt gate_sect đúng tại đây
  // --- godray rẻ (0 hậu kỳ, chỉ high): dải sáng elip additive bằng texture gradient canvas —
  // mỗi khung opacity = smoothstep(dot(cameraDir, sunDir), 0.2, 0.85) × 0.5 → chỉ hiện khi nhìn VỀ mặt trời
  const godrays = (() => {
    const g = new THREE.Group(); g.visible = false; scene.add(g);
    const c = document.createElement('canvas'); c.width = 128; c.height = 512;
    const cg = c.getContext('2d'); cg.translate(64, 256); cg.scale(1, 4);
    const gr = cg.createRadialGradient(0, 0, 0, 0, 0, 64);
    gr.addColorStop(0, 'rgba(255,246,220,0.85)'); gr.addColorStop(0.5, 'rgba(255,240,205,0.28)'); gr.addColorStop(1, 'rgba(255,238,196,0)');
    cg.fillStyle = gr; cg.beginPath(); cg.arc(0, 0, 64, 0, Math.PI * 2); cg.fill();
    const mat = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: true, fog: false, opacity: 0 });
    // 7 dải: cổng Sơn Môn + đại lộ trước cổng (khe cây / cột đền)
    const geo = new THREE.PlaneGeometry(2.4, 24);
    [[0, 2], [-2.6, 6], [2.6, 6], [0, 22], [-5, 40], [5, 58], [-14, 78]].forEach(([ox, oz], i) => {
      const x = GATE_SM.x + ox, z = GATE_SM.z + oz;
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, T.heightAt(x, z) + 12.5, z);
      m.rotation.y = i * 0.9; m.rotation.z = (i % 2 ? 1 : -1) * 0.05;
      m.scale.x = 0.8 + (i % 3) * 0.25;
      g.add(m);
    });
    return { group: g, mat };
  })();

  // Khách hỏi việc (Giải Án): 3 nhân vật đứng chờ + dấu ❓ vàng xoay khi chưa giải
  // NPC dân theo cung (charPlan §3.3): mỗi khe một cung — Ly/Chấn/Khảm — bộ màu 60-30-10 của NPC_TINT
  const CASE_GUA = { an0: 'li', an1: 'chan', an2: 'kham' };
  const caseNpcs = ['an0', 'an1', 'an2'].map((id) => {
    const [x, z] = STATION_CENTER[id];
    const g = new THREE.Group(); g.position.set(x, 0, z); g.userData.station = id;
    const marker = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), new THREE.MeshStandardMaterial({ color: '#ffd27a', emissive: '#d9a441', emissiveIntensity: 0.9, metalness: 0.6, roughness: 0.3 }));
    marker.position.y = 2.75; g.add(marker);
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.55, 32), new THREE.MeshBasicMaterial({ color: '#ffd27a', transparent: true, opacity: 0.55, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.03; g.add(ring);
    scene.add(g); pickables.push(g);
    return { id, g, marker, ring, av: null, robe: null, bark: makeBark(), bub: null };
  });

  // cây (vị trí theo PROPS của world.js) + trúc ngoài tường
  const trees = [];
  const treeSpots = []; // (fx-juice) mốc cây cho ve sầu ban ngày — thợ sinh vật & juice
  // (2026-11-19, docs/CONG-TRINH-LAM-LAI-MANIFEST.md §2.3) cây khối thô (đào 9 cầu, tùng nón, tre lá nón) → model Meshy CC0
  //   lib_tp_*: anh đào ở 4 chỗ đào cũ, tùng đen ở 2 chỗ tùng, trắc bách thay 11 bụi tre (sân đạo quán: bách cổ)
  const courtTreeList = [];
  for (const [kind, x, z, s] of [['sakura', -31, 34, 0.9], ['kuromatsu', 31, 34, 0.95], ['sakura', -31, 15, 1], ['kuromatsu', 31, 15, 0.85], ['sakura', -12, 60, 0.85], ['sakura', 12, 60, 0.9]]) {
    courtTreeList.push({ kind, x, z, s }); treeSpots.push([x, z]);
  }
  for (const [x, z, s] of [[-46, 36, 1], [-46, 44, 2], [-34, 45, 3], [46, 36, 4], [46, 44, 5], [34, 45, 6], [-46, 20, 7], [-34, 19, 8], [46, 18, 9], [56, 2, 10], [-56, 2, 11]]) {
    courtTreeList.push({ kind: 'kuromatsu', x, z, s: 0.85 + (s % 4) * 0.06 }); treeSpots.push([x, z]); // tùng đen thấp (baichcn = model buxu phóng 10 m: lá to như lá chuối ở gần)
  }
  const courtTrees = cityTrees(scene, [...courtTreeList, ...COURT_TREES]);
  treeSpots.push([-52, -158]); // rừng Hậu Sơn (am Vân Cốc)
  // đảo đá karst phân tầng + vòng mây ôm chân (thay dodecahedron nguyên thủy cũ)
  const rocks = createFloatingKarstIslets(); scene.add(rocks);
  // đá trôi thành đảo nổi lơ lửng trên Huyền Thành (cao 140–260 m)
  rocks.children.forEach((r, i) => { r.position.x *= 6; r.position.z *= 6; r.position.y = 140 + (i * 37) % 120; r.scale.setScalar(3 + (i % 3)); });

  // đèn lồng có ánh sáng: 2 ở chính đường, 2 ở cổng
  const lanternLights = [];
  const lanternGroups = []; // (fx-juice) đèn lồng lắc — thợ sinh vật & juice
  for (const [x, y, z] of [[DAIS.x - 4.6, seatY + 3.3, DAIS.z + 3.25], [DAIS.x + 4.6, seatY + 3.3, DAIS.z + 3.25], [-3.8, 4.2, 64.2], [3.8, 4.2, 64.2]]) {
    const l = MD.lantern(1.1, { light: true }); l.position.set(x, y, z); scene.add(l);
    lanternGroups.push(l);
    l.traverse((o) => { if (o.isPointLight) lanternLights.push(o); });
  }
  // dây đèn mở khoá (Môn Sinh)
  const extraLanterns = new THREE.Group();
  for (let i = 0; i < 7; i++) { const l = MD.lantern(0.7); l.position.set(DAIS.x - 3.6 + i * 1.2, seatY + 3.55 + Math.sin(i * 0.9) * 0.05, DAIS.z + 3.25); extraLanterns.add(l); }
  extraLanterns.visible = false; scene.add(extraLanterns);
  const craneG = MD.crane(); craneG.position.set(DAIS.x + 2.4, seatY + 8.0, DAIS.z); craneG.rotation.y = -0.6; craneG.visible = false; scene.add(craneG);

  // Thiên Bàn
  const tb = MD.thienBan(); tb.position.set(0, 78, -80); tb.rotation.x = -0.32; tb.scale.setScalar(2.6); scene.add(tb);
  let celebrate = 0; const celebColor = new THREE.Color(); const baseRing = new THREE.Color('#ffd27a');

  // đèn trời (instanced)
  const skyLanternGeo = new THREE.LatheGeometry([[0.001, -0.5], [0.3, -0.45], [0.42, 0], [0.36, 0.4], [0.2, 0.55], [0.001, 0.56]].map(([r, y]) => new THREE.Vector2(r, y)), 10);
  const SLN = 40;
  const skyLanterns = QH_ON ? denTroi(SLN) : new THREE.InstancedMesh(skyLanternGeo, new THREE.MeshBasicMaterial({ color: '#ff9b45', toneMapped: true, fog: true }), SLN);
  const slData = []; const lr = TX.rng(55);
  for (let i = 0; i < SLN; i++) slData.push({ a: lr() * Math.PI * 2, r: 28 + lr() * 55, y: -12 + lr() * 40, v: 0.35 + lr() * 0.5, w: (lr() - 0.5) * 0.02, s: 0.6 + lr() * 0.7 });
  scene.add(skyLanterns);

  // biển mây cũ đã thay bằng biển mây 3D world3d + mây tầng sky-aaa.js (giữ stub nhẹ, 0 CPU/VRAM)
  const clouds = new THREE.Group(); clouds.visible = false;

  // hạt: bụi vàng, đom đóm, cánh đào
  function points(n, color, size, spread, opts = {}) {
    const g = new THREE.BufferGeometry(); const p = new Float32Array(n * 3); const r = TX.rng(opts.seed || 5);
    for (let i = 0; i < n; i++) { p[i * 3] = (r() - 0.5) * spread[0]; p[i * 3 + 1] = spread[1][0] + r() * (spread[1][1] - spread[1][0]); p[i * 3 + 2] = (r() - 0.5) * spread[2]; }
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    const m = new THREE.PointsMaterial({ color, size, map: TX.softTex(), transparent: true, depthWrite: false, opacity: opts.opacity ?? 0.8, blending: opts.additive ? THREE.AdditiveBlending : THREE.NormalBlending });
    const pts = new THREE.Points(g, m); pts.userData.seed = Array.from({ length: n }, () => r() * 10);
    scene.add(pts); return pts;
  }
  const dust = points(420, '#ffd98a', 0.09, [110, [0.3, 7], 120], { seed: 3, opacity: 0.55 });
  const flies = points(220, '#d6ff7a', 0.16, [110, [0.3, 3], 120], { seed: 4, opacity: 0, additive: true });
  const petals = points(90, '#f6a8be', 0.11, [6, [0.2, 4], 6], { seed: 6, opacity: 0.9 });

  // khói nhang
  const smokeMat = new THREE.SpriteMaterial({ map: TX.softTex('rgba(235,235,240,0.9)', 'rgba(235,235,240,0)'), transparent: true, depthWrite: false });
  const smoke = [];
  for (let i = 0; i < 90; i++) { const s = new THREE.Sprite(smokeMat.clone()); s.visible = false; scene.add(s); smoke.push({ s, life: 0, vx: 0, vz: 0 }); }
  let smokeT = 0;

  // chén trà trên tay khi ngồi Trà Thất + hơi nóng bốc lên
  const teaCup = new THREE.Group(); teaCup.visible = false; scene.add(teaCup);
  {
    const cel = new THREE.MeshStandardMaterial({ color: '#9fbfae', roughness: 0.25 });
    const cup = new THREE.Mesh(new THREE.LatheGeometry([[0.001, 0], [0.032, 0.004], [0.045, 0.05], [0.042, 0.052], [0.001, 0.018]].map(([r, y]) => new THREE.Vector2(r, y)), 14), cel);
    const tea = new THREE.Mesh(new THREE.CircleGeometry(0.039, 14), new THREE.MeshStandardMaterial({ color: '#b89a4a', roughness: 0.15 }));
    tea.rotation.x = -Math.PI / 2; tea.position.y = 0.042;
    teaCup.add(cup, tea);
  }
  const steamMat = new THREE.SpriteMaterial({ map: TX.softTex('rgba(245,245,250,0.85)', 'rgba(245,245,250,0)'), transparent: true, depthWrite: false });
  const steam = Array.from({ length: 7 }, (_, i) => { const s = new THREE.Sprite(steamMat.clone()); s.visible = false; scene.add(s); return { s, life: i * 0.4 }; });
  const handV = new THREE.Vector3(), fwdV = new THREE.Vector3();

  // khách
  let av = null, avRobe = null;
  const avState = { heading: Math.PI, phase: 0, walk: 0, lastX: null, lastZ: null, wasSitting: false };
  // Nhân vật Meshy cho người chơi (dáng hero_m / hero_f); procedural chỉ hiện khi chưa nạp xong
  let hero = null, heroLook = null, heroLoading = false;
  // phương tiện đi đất (P4, vehicles.js): ngựa (lib_horse), lừa (ngựa thu nhỏ, sẫm màu), xe ngựa (ngựa + lib_cart)
  const MOUNT = { lua: { h: 1.3, saddle: 0.95, tint: '#7a6a5a' }, ngua: { h: 1.75, saddle: 1.22 }, xengua: { h: 1.75, saddle: 1.05, cart: true } };
  const mountTpl = new Map();
  async function mountTemplate(id) {
    const M = MOUNT[id]; if (!M) return null;
    if (!mountTpl.has(id)) mountTpl.set(id, (async () => {
      const hg = (await loadGlb('lib_horse.mid')) || (await loadGlb('lib_horse.far')) || (await loadGlb('lib_horse'));
      if (!hg) return null;
      const g = new THREE.Group(), horse = hg.scene.clone(true);
      let b = new THREE.Box3().setFromObject(horse), sz = b.getSize(new THREE.Vector3());
      const k = M.h / (sz.y || 1); horse.scale.setScalar(k); b = new THREE.Box3().setFromObject(horse);
      const c = b.getCenter(new THREE.Vector3()); horse.position.set(-c.x, -b.min.y, -c.z);
      const len = b.getSize(new THREE.Vector3()); if (len.x > len.z) horse.rotation.y = Math.PI / 2; // mô hình dọc trục x → quay theo hướng đi (+z)
      if (M.tint) horse.traverse((o) => { if (o.isMesh) { o.material = o.material.clone(); o.material.color.multiply(new THREE.Color(M.tint)); } });
      horse.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
      g.add(horse);
      if (M.cart) { const cg = (await loadGlb('lib_cart.mid')) || (await loadGlb('lib_cart.far')); if (cg) { const cart = cg.scene.clone(true); let cb = new THREE.Box3().setFromObject(cart); const ck = 2.2 / (cb.getSize(new THREE.Vector3()).y || 1); cart.scale.setScalar(ck); cb = new THREE.Box3().setFromObject(cart); const cc = cb.getCenter(new THREE.Vector3()); cart.position.set(-cc.x, -cb.min.y, -cc.z - 2.6); g.add(cart); } }
      return g;
    })());
    const tpl = await mountTpl.get(id); return tpl ? tpl.clone(true) : null;
  }
  let myMount = null, myMountId = null, myMountBusy = false;
  // dấu chân đạp nước (P14): tiên đạo → đài sen phát sáng (Bộ Bộ Sinh Liên, ≤ 24) · khí công → sương / bọt (sprite, ≤ 24)
  const stepFx = (() => {
    const petal = new THREE.ConeGeometry(0.12, 0.28, 5); petal.rotateX(Math.PI / 2.6); petal.translate(0, 0.05, 0.1);
    const parts = []; for (let k = 0; k < 8; k++) { const g = petal.clone(); g.rotateY((k / 8) * Math.PI * 2); parts.push(g); }
    const lotusGeo = MG.mergeGeometries(parts); const lotusMat = new THREE.MeshBasicMaterial({ color: '#ffb7d0', transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending });
    const lotus = Array.from({ length: 24 }, () => { const m = new THREE.Mesh(lotusGeo, lotusMat.clone()); m.visible = false; m.userData.life = 9; scene.add(m); return m; });
    const mistMat = new THREE.SpriteMaterial({ map: TX.softTex('rgba(240,248,255,0.9)', 'rgba(240,248,255,0)'), transparent: true, depthWrite: false });
    const mist = Array.from({ length: 24 }, () => { const m = new THREE.Sprite(mistMat.clone()); m.visible = false; m.userData.life = 9; scene.add(m); return m; });
    let t0 = 0;
    return {
      step(fx, x, y, z, heading, dt, moving) {
        if ((t0 -= dt) > 0 || !moving) return; t0 = 0.36;
        if (fx === 'lotus' && !lowQuality && !reduced) { const m = lotus.find((q) => q.userData.life > 1.5) || lotus[0]; m.position.set(x, y + 0.02, z); m.rotation.y = heading; m.userData.life = 0; m.visible = true; }
        else if (fx === 'qi' && !lowQuality && !reduced) for (const sd of [-1, 1]) { const m = mist.find((q) => q.userData.life > 1) || mist[0]; m.position.set(x + Math.cos(heading) * 0.35 * sd, y + 0.15, z - Math.sin(heading) * 0.35 * sd); m.userData.life = 0; m.userData.sd = sd; m.visible = true; }
      },
      tick(dt) {
        for (const m of lotus) { if (!m.visible) continue; m.userData.life += dt; const k = m.userData.life / 1.5; if (k >= 1) { m.visible = false; continue; } m.scale.setScalar(0.6 + k * 0.6); m.material.opacity = 0.85 * (1 - k); }
        for (const m of mist) { if (!m.visible) continue; m.userData.life += dt; const k = m.userData.life; if (k >= 1) { m.visible = false; continue; } m.scale.setScalar(0.3 + k * 0.9); m.position.y += dt * 0.25; m.material.opacity = 0.55 * (1 - k); }
      },
    };
  })();
  // cột sáng nhiệm vụ mệnh (P5) — chỉ dựng trên máy người đúng mệnh
  const fateG = (() => {
    const g = new THREE.Group(); g.visible = false;
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.9, 26, 20, 1, true), new THREE.MeshBasicMaterial({ color: '#ffe08a', transparent: true, opacity: 0.22, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    col.position.y = 13; g.add(col);
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.6, 2.1, 40), new THREE.MeshBasicMaterial({ color: '#ffd36a', transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.06; g.add(ring);
    g.userData = { col, ring }; scene.add(g); return g;
  })();
  // biển «Chiêu công» ở khu làm của nghề ngoài tiệm (P7 — jobzones.js): cột gỗ + bảng giấy đỏ + đèn lồng nhỏ
  const jobSigns = (() => {
    const g = new THREE.Group(); scene.add(g);
    const postG = new THREE.BoxGeometry(0.16, 2.6, 0.16), boardG = new THREE.BoxGeometry(1.4, 0.85, 0.08), lampG = new THREE.SphereGeometry(0.18, 10, 8);
    const wood = new THREE.MeshStandardMaterial({ color: '#5a3a22', roughness: 0.9 }), paper = new THREE.MeshStandardMaterial({ color: '#b3261e', emissive: '#3a0805', roughness: 0.8 }), lamp = new THREE.MeshBasicMaterial({ color: '#ffb347' });
    const list = [], seenSign = new Set();
    for (const z of Object.values(jobZones())) for (const s of z.spots) {
      const m = new THREE.Group(), p1 = new THREE.Mesh(postG, wood), b = new THREE.Mesh(boardG, paper), l = new THREE.Mesh(lampG, lamp);
      p1.position.y = 1.3; b.position.set(0, 2.25, 0.1); l.position.set(0.62, 2.85, 0.1); m.add(p1, b, l); m.position.set(s.x, 0, s.z); m.visible = false; g.add(m); list.push(m);
      const sk = `${s.x},${s.z}`;
      if (!seenSign.has(sk)) {
        seenSign.add(sk);
        const sy = Math.max(world.groundY(s.x, s.z, T.heightAt(s.x, s.z) + 1), -5.6);
        addSolidCircle(s.x, s.z, 0.45);
        addTall(s.x, s.z, 0.7, 0.25, 0, sy + 2.85);
      }
    }
    return list;
  })();
  // phẩm phục: tô áo theo Dụng thần (robe), đai theo Hỷ thần (accent) — đổi màu thì dựng lại nhân vật
  // phẩm phục Tàng Y Các: món có look → HSV riêng; không thì theo Dụng / Hỷ thần
  const robeTint = (robe, accent, item) => (ITEM[item]?.look ? { primary: ITEM[item].look.pri, accent: ITEM[item].look.acc } : { primary: robe, accent });
  function ensureHero(look, robe, accent, robeItem = null, pl = null) {
    const key = `${look}|${robe}|${accent || ''}|${robeItem || ''}`;
    if (heroLook === key || heroLoading) return;
    heroLoading = true;
    createCharacter(look, { tint: robeTint(robe, accent, robeItem), face: faceForPlayer(pl), player: true }).then((h) => { // [facegen] mặt theo lá số đang dùng (kiếp này / ngày sinh thật)
      heroLoading = false;
      if (!h) { heroLook = key; return; }
      if (hero) { hero.dispose(); scene.remove(hero.obj); } // hủy mixer + material clone của bản cũ
      hero = h; heroLook = key; scene.add(h.obj);
    });
  }
  let lastEmote = null;
  let giatri = null, giatriWx = null; const giatriPos = new THREE.Vector3();
  const outfit = createOutfit(scene); // phụ kiện 3D của người chơi (accessories.js)

  function ensureAvatar(robe) {
    if (av && avRobe === robe) return;
    if (av) scene.remove(av);
    av = MD.avatar(ROBE[robe] || ROBE.土); avRobe = robe;
    av.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    scene.add(av);
  }

  // --- người chơi khác (MMO): mẫu gộp hình theo (màu áo × tư thế) → mỗi người 1–2 draw call
  const remoteTpl = new Map();
  function remoteTemplate(robe, sitting) {
    const key = robe + (sitting ? ':s' : ':w');
    if (!remoteTpl.has(key)) {
      const a = MD.avatar(ROBE[robe] || ROBE.土);
      MD.poseAvatar(a, { sitting, walk: 0, phase: 0, idle: 0 });
      const g = new THREE.Group(); g.add(a);
      MD.mergeStatic(g);
      g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
      remoteTpl.set(key, g);
    }
    return remoteTpl.get(key);
  }
  const remotes = new Map(); // id → { grp, walk, sit, robe, label, bubble, heading }
  const remoteGroups = [];
  function remoteEntry(o) {
    let r = remotes.get(o.id);
    const oc = decodeCos(o.cos || '');
    if (r && (r.robe !== o.robe || r.acc !== (o.acc || '') || r.robeItem !== (oc.robe || ''))) { dropRemote(o.id); r = null; }
    if (!r) {
      const grp = new THREE.Group(); grp.userData.remoteId = o.id;
      const walk = remoteTemplate(o.robe, false).clone(), sit = remoteTemplate(o.robe, true).clone();
      grp.add(walk, sit); scene.add(grp); remoteGroups.push(grp);
      const label = document.createElement('div'); label.className = 'hq-label hq-name hq-other'; label.setAttribute('data-hq-no-i18n', '1');
      const bub = document.createElement('div'); bub.className = 'hq-bubble'; bub.hidden = true;
      layer.append(label, bub);
      r = { grp, walk, sit, robe: o.robe, acc: o.acc || '', robeItem: oc.robe || '', label, bub, heading: o.h || 0, ch: null, outfit: createOutfit(scene, { remoteLight: true }), fx: null, fxKey: '', fxNear: false };
      remotes.set(o.id, r);
      const rr = r;
      createCharacter(o.look === 'hero_f' ? 'hero_f' : 'hero_m', { tint: robeTint(o.robe, o.acc, oc.robe) }).then((ch) => {
        if (!ch) return;
        if (!remotes.has(o.id)) { ch.dispose(); return; } // người đã rời phòng trước khi nạp xong — dọn bản vừa dựng
        rr.ch = ch; grp.add(ch.obj); rr.walk.visible = rr.sit.visible = false;
      });
    }
    return r;
  }
  function dropRemote(id) {
    const r = remotes.get(id); if (!r) return;
    if (r.boat) scene.remove(r.boat);
    if (r.mount) scene.remove(r.mount);
    scene.remove(r.grp); r.label.remove(); r.bub.remove();
    r.outfit.dispose(); // hủy geometry/material/texture của phụ kiện
    r.ch?.dispose();    // hủy mixer + material clone của nhân vật
    if (r.fx) { scene.remove(r.fx.obj); scene.remove(r.fx.trail); r.fx.dispose(); }
    remoteGroups.splice(remoteGroups.indexOf(r.grp), 1);
    remotes.delete(id);
  }
  const selfBub = document.createElement('div'); selfBub.className = 'hq-bubble'; selfBub.hidden = true;
  // bong bóng của Thầy (đang luận bằng AI)
  const masterBub = document.createElement('div'); masterBub.className = 'hq-bubble master'; masterBub.hidden = true;
  // bong bóng bark NPC (G2 — mục 05/13): Bà T tư quầy Tàng Y + Lão Tùng cổng Sơn Môn;
  // tái dùng đúng cơ chế showBubble/place của bong bóng Thầy — không dựng cơ chế mới
  const tailorBub = document.createElement('div'); tailorBub.className = 'hq-bubble'; tailorBub.hidden = true;
  const gateBub = document.createElement('div'); gateBub.className = 'hq-bubble'; gateBub.hidden = true;

  // nhãn HTML
  const layer = document.createElement('div');
  layer.className = 'hq-labels';
  canvas.parentElement.appendChild(layer);
  const labels = STATIONS.map((st) => {
    const d = document.createElement('div'); d.className = 'hq-label'; d.textContent = st.name; layer.appendChild(d);
    const anchor = LABEL_ANCHOR[st.id] || (st.world ? [st.world.x, (st.world.y ?? T.heightAt(st.world.x, st.world.z)) + 3.4, st.world.z] : [0, 3, 0]);
    return { id: st.id, el: d, pos: new THREE.Vector3(...anchor) };
  });
  const nameTag = document.createElement('div'); nameTag.className = 'hq-label hq-name'; nameTag.setAttribute('data-hq-no-i18n', '1'); layer.appendChild(nameTag);
  layer.appendChild(selfBub);
  layer.appendChild(masterBub);
  layer.appendChild(tailorBub);
  layer.appendChild(gateBub);
  for (const cn of caseNpcs) { const b = document.createElement('div'); b.className = 'hq-bubble'; b.hidden = true; layer.appendChild(b); cn.bub = b; } // bark khách ❓ từng khe

  // --- NPC-AI G3 · Vân Cốc & Khổng Tiên Sinh (hồ sơ 17/18) — 2 NPC canon đứng TĨNH
  //     cạnh Am Vân Cốc — Hậu Sơn. KHÔNG tạo caseNpc mới (hệ đó chỉ cho khách án):
  //     gắn thẳng scene root từ đầu ở toạ độ tĩnh (2 mesh, chi phí thấp), dựng đúng
  //     khuôn Thầy/người bán (createCharacter + tint) và bark đúng khuôn tickBark/
  //     showBubble sẵn có — pool persona tương ứng trong bark-pool.js (PERSONA_POOLS,
  //     id trùng persona), seed ngày + tên, hiện khi người chơi tới gần 8 m, nhịp
  //     nghỉ 5–9 s theo khung tickBark hiện hành. landmarks.js › SPOTS 'amvancoc'
  //     đã đặt am tại world (-56,-163) quay ry≈0,57 về bậc Hậu Sơn, bàn scholar_desk
  //     ≈ (-49,8;-153,3), chiếu lệch tiếp 2,2 m — toạ độ dưới khớp cụm đó.
  const HSV_OF = (hex) => { // hex → [h,s,v] 0–1 — tintMaterial (characters.js) nhận mảng HSV, không nhận hex
    const c = new THREE.Color(hex), r = c.r, g = c.g, b = c.b;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
    let h = 0;
    if (d > 0) h = mx === r ? ((g - b) / d + (g < b ? 6 : 0)) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return [h / 6, mx === 0 ? 0 : d / mx, mx];
  };
  const hermits = [
    { id: 'van_coc', name: 'Vân Cốc', look: 'master', height: 1.72, x: -51.8, z: -154.5,
      build: { x: 0.98, z: 0.98 },
      ry: Math.atan2(0 - -51.8, -76 - -154.5), // quay ra lối vào — dời 0,35 m+ khỏi chân tường gạch sau bàn thoại
      tint: { primary: HSV_OF('#d97b29'), accent: HSV_OF('#6b3b18'), weave: 1, skinShift: 0.02 }, // tăng bào vàng cam đất — «lão tăng am tranh» (hồ sơ 17.1)
      gear: { face: 'npc_beard_long', hand: 'npc_hand_whisk', tone: 5 },
      hold: false, ch: null, bark: makeBark(), gy: 0, bub: null },
    { id: 'khong_tiensinh', name: 'Khổng Tiên Sinh', look: 'hero_m', height: 1.76, x: -49.8, z: -151.5,
      build: { x: 0.99, z: 0.99 },
      ry: Math.atan2(-49.78 - -49.8, -153.33 - -151.5), // cúi mặt xuống bàn thoại như đang ngồi đọc thẻ tre
      tint: { primary: HSV_OF('#9fb6bf'), accent: HSV_OF('#e8e2d4'), weave: 2, skinShift: -0.02 }, // áo đạo sĩ xanh xám nhạt, đai trắng ngà (hồ sơ 18.1: thẻ tre, bàn tính)
      gear: { head: 'npc_hat_scholar', face: 'npc_beard_goatee', collar: 'npc_shawl_collar', back: 'npc_back_scrolls', hand: 'npc_hand_fan', tone: 3 },
      hold: true, ch: null, bark: makeBark(), gy: 0, bub: null }, // hold: tay phải trước ngực — quạt giấy gấp của tiên sinh
  ];
  for (const hn of hermits) {
    hn.gy = T.heightAt(hn.x, hn.z); // cao độ đất tại chỗ đứng — landmarks dùng cùng hàm H
    hn.bub = document.createElement('div'); hn.bub.className = 'hq-bubble'; hn.bub.hidden = true; layer.appendChild(hn.bub);
    const el = document.createElement('div'); el.className = 'hq-label'; el.textContent = hn.name; layer.appendChild(el);
    labels.push({ id: hn.id, el, pos: new THREE.Vector3(hn.x, hn.gy + 3.3, hn.z) }); // đi chung vòng nhãn: ẩn ngoài tầm nhìn + mờ theo khoảng cách
    createCharacter(hn.look, { height: hn.height, tint: hn.tint, build: hn.build, gear: hn.gear }).then((ch) => {
      if (!ch) return; // thiếu GLB → không dựng (khuôn createCharacter trả null như Thầy/người bán)
      hn.ch = ch;
      ch.obj.position.set(hn.x, hn.gy, hn.z);
      ch.obj.rotation.y = hn.ry;
      scene.add(ch.obj);
    });
  }
  const extraActorProviders = new Map();
  let extraActorSeq = 0;
  // dân thành Bát Quái (citizens.js): ~33 NPC theo 8 khu — dựng khi tới gần
  if (quality === 'low') setCitizenCap(16); // máy yếu: ít nhân vật có xương cùng lúc
  const dockDir = getWorldVariety();
  const DOCK_PREFIX = [
    { prefix: 'Lão Lái', gender: 'nam' },
    { prefix: 'Cô Đò', gender: 'nữ' },
    { prefix: 'Chú Chèo', gender: 'nam' },
    { prefix: 'Bà Bến', gender: 'nữ' },
  ];
  const DOCK_LINES = [
    'Khách đi thuyền không? Đò, thuyền hoa, thuyền buồm có cả!',
    'Ngược dòng giữa lạch thì chèo mỏi tay đấy, men theo bờ cho nhẹ.',
    'Thuyền buồm cột cao, không qua được thủy môn đâu khách ạ.',
  ];
  const worldWalkers = walkers4();
  const dockNpcs = boatDocks().map((d, i) => {
    const spec = DOCK_PREFIX[i % DOCK_PREFIX.length];
    return dockDir.enrichNpc({
      id: `chudo_${d.id}`,
      role: 'Chủ đò',
      gender: spec.gender,
      gua: 'kan',
      wx: '水',
      lines: [DOCK_LINES[i % DOCK_LINES.length], DOCK_LINES[(i + 1) % DOCK_LINES.length], DOCK_LINES[(i + 2) % DOCK_LINES.length]],
      x: d.x + 1.5,
      z: d.z + 1.5,
      path: null,
    }, { seed: `chudo|${d.id}`, roleKey: 'boat', assignName: true, namePrefix: spec.prefix, nameStyle: 'two' });
  });
  const citizens = safeInit('citizens', () => createCitizens({ scene, layer, groundY: (x, z) => platformTop(x, z) ?? T.heightAt(x, z), extra: [...worldWalkers, ...dockNpcs] }), { update: () => [], ui: () => {}, add: () => {}, remove: () => {} }); // + dân phố + chủ đò các bến
  // phòng lưới (rooms.js): cửa hàng / nhà riêng / điện — dựng lười khi bước vào, chủ tiệm thêm vào citizens
  const roomsB = createRoomBuilder({ scene, citizens });
  // 16 biệt phủ đi bộ thật ở vành phủ Ngoại Thành (mansion3d.js): va chạm ngay, hình chi tiết dựng lười
  const phuG = new THREE.Group(); phuG.name = 'mansions'; scene.add(phuG);
  registerPrison(); const prison = createPrison(scene); // Thiên Lao + Khoáng Sơn (luật pháp — law.js)
  registerHeaven(); const heaven = safeInit('heaven', () => createHeaven(scene, { citizens })); // Cửu Trọng Thiên: 9 đảo trời, tiên phủ (heaven.js — NHA-DIADIEM-MANIFEST §2)
  // QUẬN ĐẢO BAY «THIÊN BÀN» — phần RENDER (§5.10): đèn điểm ấm mỗi đảo ngoài + đầu cầu, cột sáng
  // Vân Thang (vàng son) và đầu cầu (lưu ly), nhãn tên 9 đảo. Nền đi được (bát giác + cầu vân) do
  // terrain.js › registerSkyDistrict đăng ký ngay lúc nạp (cờ sky: nền trời bị bỏ qua bởi lời gọi
  // 2D — obstacles.platformTop) — KHÔNG đăng ký lại ở đây kẻo nền đôi.
  // QUẬN ĐẢO BAY «THIÊN BÀN» — biển mây trung độ y=355 + cụm mây 3D ôm 9 đảo bay & 4 cầu vân + cột sáng Fresnel
  const skyDistrictAAA = createSkyDistrictAtmosphere(T.SKY_DISTRICT, T.SKY_BRIDGES, T.SKY_Y, { quality });
  scene.add(skyDistrictAAA.group);
  {
    const Y = T.SKY_Y;
    // đầu cầu B1–B4: neo theo mép nền bát giác THẬT (công thức skyOctReach của terrain.js —
    // neo theo r−8 của đĩa sẽ hở 8–45 m tuỳ hướng), đèn/cột sáng đặt tại 2 đầu mỗi cầu
    const octReach = (r, ux, uz) => Math.max((r * Math.SQRT1_2) / Math.max(Math.abs(ux), Math.abs(uz)), r / (Math.abs(ux) + Math.abs(uz)));
    const BY = new Map(T.SKY_DISTRICT.map((s) => [s.id, s]));
    const heads = [];
    for (const [ai, bi] of [['thienban', 'quanthinh'], ['thienban', 'thudao'], ['thienban', 'laungoc'], ['thienban', 'thiendan']]) {
      const A = BY.get(ai), B = BY.get(bi);
      const d = Math.hypot(B.x - A.x, B.z - A.z) || 1, ux = (B.x - A.x) / d, uz = (B.z - A.z) / d;
      heads.push({ x: A.x + ux * (octReach(A.r, ux, uz) - 10), z: A.z + uz * (octReach(A.r, ux, uz) - 10) });
      heads.push({ x: B.x - ux * (octReach(B.r, ux, uz) - 10), z: B.z - uz * (octReach(B.r, ux, uz) - 10) });
    }
    // §5.10: sương 190–1700 mờ đảo xa → mỗi đảo ngoài 1 đèn + mỗi đầu cầu 1 đèn ấm vàng son
    for (const s of T.SKY_DISTRICT.slice(1)) addLight(s.x, s.y + 6, s.z, { color: '#ffb35c', power: 0.9 });
    for (const e of heads) addLight(e.x, Y + 3, e.z, { color: '#ffb35c', power: 0.7 });
    addLight(SKY_UP.x, T.heightAt(SKY_UP.x, SKY_UP.z) + 4, SKY_UP.z, { color: '#ffb35c', power: 1 }); // chân Vân Thang
    // cột sáng Fresnel mềm có dải linh khí xoắn bay lên: Vân Thang VÀNG SON lớn ở sân, mỗi đầu cầu một cột LƯU LY
    const beamG = [], ringG = [];
    {
      const sy0 = T.heightAt(SKY_UP.x, SKY_UP.z);
      const g = new THREE.CylinderGeometry(2.2, 3.6, 62, 24, 1, true); g.translate(SKY_UP.x, sy0 + 31, SKY_UP.z); beamG.push(g);
      const r = new THREE.PlaneGeometry(9.2, 9.2); r.rotateX(-Math.PI / 2); r.translate(SKY_UP.x, sy0 + 0.06, SKY_UP.z); ringG.push(r);
    }
    for (const e of heads) {
      const g = new THREE.CylinderGeometry(1.1, 2.0, 28, 18, 1, true); g.translate(e.x, Y + 14, e.z); beamG.push(g);
      const r = new THREE.PlaneGeometry(5.0, 5.0); r.rotateX(-Math.PI / 2); r.translate(e.x, Y + 0.06, e.z); ringG.push(r);
    }
    const goldMat = createCelestialBeamMaterial({ color: '#ffe39b', accent: '#fff9e0', opacity: 0.52, speed: 1.5 });
    const tealMat = createCelestialBeamMaterial({ color: '#8ee6dc', accent: '#e0fff9', opacity: 0.44, speed: 1.8 });
    const goldRingMat = createHaloRingMaterial({ color: '#ffd574', opacity: 0.56 });
    const tealRingMat = createHaloRingMaterial({ color: '#84dcd4', opacity: 0.48 });
    // cấu kiện gộp: 1 mesh cột vàng son (Vân Thang) + 1 mesh cột lưu ly (đầu cầu) + 2 mesh vòng
    const bGold = beamG.shift(), rGold = ringG.shift();
    const mBGold = new THREE.Mesh(bGold, goldMat); mBGold.renderOrder = 4;
    const mRGold = new THREE.Mesh(rGold, goldRingMat); mRGold.renderOrder = 4;
    scene.add(mBGold, mRGold);
    if (beamG.length) { const m = new THREE.Mesh(MG.mergeGeometries(beamG, false), tealMat); m.renderOrder = 4; scene.add(m); }
    if (ringG.length) { const m = new THREE.Mesh(MG.mergeGeometries(ringG, false), tealRingMat); m.renderOrder = 4; scene.add(m); }
    beamG.forEach((g) => g.dispose()); ringG.forEach((g) => g.dispose());
    // nhãn tên 9 đảo (cùng vòng nhãn: ẩn ngoài 70 m, khỏi hiện cho người dưới sân)
    for (const s of T.SKY_DISTRICT) {
      const el = document.createElement('div'); el.className = 'hq-label'; el.textContent = s.name; layer.appendChild(el);
      labels.push({ id: `sky_${s.id}`, el, pos: new THREE.Vector3(s.x, s.y + 3.4, s.z) });
    }
  }
  RZ.initRaze(scene); // công trình ngoài thành phá được (raze.js)
  registerLifePlaces(); const lifePlaces = createLifePlaces(scene); // quầy cơm, liêu xá, giếng quanh Sơn Môn (sinh tồn — life.js)
  const yoke = makeYoke(); yoke.visible = false; scene.add(yoke); // đòn gánh nước trên vai khi đang gánh
  // gợn nước: vòng sóng THẬT (water3d.uRipples — méo mặt nước) + vòng mesh mảnh đè lên (pool 8 vòng)
  const ripples = [];
  { const geo = new THREE.RingGeometry(0.42, 0.55, 28); geo.rotateX(-Math.PI / 2);
    for (let i = 0; i < 8; i++) { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: '#e8f1ef', transparent: true, opacity: 0, depthWrite: false })); m.visible = false; m.renderOrder = 3; scene.add(m); ripples.push({ m, age: 9, life: 1.6, s: 1 }); } }
  let rippleNext = 0, rippleT = 0, splashSeen = 0, wakeT = 0, myBoat = null;
  const fleet = safeInit('fleet', () => createFleet(scene)); // thuyền NPC trên sông, hồ
  const spawnRipple = (x, y, z, s = 1, life = 1.6) => {
    waterRipple(x, z, Math.min(1.5, 0.35 + s * 0.55)); // vòng sóng thật: hồ sen / kênh / sông cùng nhoẻn
    const r = ripples[rippleNext]; rippleNext = (rippleNext + 1) % ripples.length; r.age = 0; r.life = life; r.s = s; r.m.position.set(x, y + 0.03, z); r.m.visible = !qh; // Quang Học: chỉ sóng thật (uRipples) + phản chiếu, không vòng trắng đè lên
  };
  const tickRipples = (dt) => { for (const r of ripples) { if (!r.m.visible) continue; r.age += dt; const k = r.age / r.life; if (k >= 1) { r.m.visible = false; continue; } r.m.scale.setScalar(r.s * (0.6 + k * 4.2)); r.m.material.opacity = 0.55 * (1 - k) * Math.min(1, k * 6); } };
  // === (fx-juice / fx-creatures) SINH VẬT + JUICE — thợ sinh vật & juice ====================
  // juice: bụi chân + tiếng chân theo chất nền (groundAt CPU), đáp đất (hook main.js gọi
  // FXJ.land), đệm bồ đoàn lún (sitKick/sitDip), đèn lồng lắc, lá rơi theo mùa, cụm đom đóm
  // quanh cổng / hồ sen, ve sầu ban ngày gần rừng, gợn ×2 khi lội xuống hồ sen.
  // sinh vật: đàn chim én vỗ cánh bằng shader + né người, hạc Thiên Bàn, cá hồ sen bơi hút
  // cụm sen + nhô đớp mồi, cá lóe hai bến sông — mọi gợn qua spawnRipple (méo nước uRipples).
  const fxJuice = FXJ.createJuice(scene, {
    quality, camera, ripple: spawnRipple,
    lanterns: [...lanternGroups, ...extraLanterns.children],
    treeSpots,
    fireflyAnchors: [[0, 64.2], [PONDS[0].cx, PONDS[0].cz], [PONDS[1].cx, PONDS[1].cz]],
  });
  const fxCreatures = FXC.createCreatures(scene, { quality, ripple: spawnRipple });
  // === ĐÈN HOA ĐĂNG (trạm Hồ Sen — stations.js «Ngọn đèn chạm mặt nước, chầm chậm trôi ra giữa hồ») ===
  // 1 InstancedMesh (vỏ giấy lathe + nến phát sáng) nổi theo POND_LEVEL, dạt 0,3 m/s về tâm hồ,
  // bấp bềnh theo pha; tối đa 24 ngọn (đèn cũ nhường chỗ đèn mới), nến rực dần khi chạng vạng.
  const WLN_MAX = 24;
  const wlnGeo = new THREE.LatheGeometry([[0.001, 0], [0.09, 0.005], [0.13, 0.03], [0.145, 0.07], [0.1, 0.1], [0.045, 0.115], [0.001, 0.12]].map(([rr, y]) => new THREE.Vector2(rr, y)), 10);
  const wlnMat = new THREE.MeshStandardMaterial({ color: '#e8d9b8', emissive: '#ffb066', emissiveIntensity: 0.5, roughness: 0.7, metalness: 0, fog: true });
  const waterLanterns = new THREE.InstancedMesh(wlnGeo, wlnMat, WLN_MAX);
  waterLanterns.count = 0; waterLanterns.frustumCulled = false; waterLanterns.castShadow = false; waterLanterns.receiveShadow = false;
  waterLanterns.userData.dynamic = true; scene.add(waterLanterns);
  const wlnData = [];
  let lastPX = 0, lastPZ = 0; // vị trí người chơi gần nhất — đèn thả từ mép hồ phía người đứng
  const lanternDrop = () => {
    let best = null;
    for (const p of PONDS) { const d = Math.hypot(p.cx - lastPX, p.cz - lastPZ); if (!best || d < best.d) best = { p, d }; }
    if (!best) return;
    const p = best.p, a = Math.atan2(lastPZ - p.cz, lastPX - p.cx);
    const x = p.cx + Math.cos(a) * (p.W / 2 - 1.2), z = p.cz + Math.sin(a) * (p.D / 2 - 1.2);
    if (wlnData.length >= WLN_MAX) wlnData.shift(); // «Mỗi ngày một ngọn đèn» — cũ nhường chỗ mới
    wlnData.push({ x, z, tx: p.cx + (Math.random() - 0.5) * 5, tz: p.cz + (Math.random() - 0.5) * 2.5, ph: Math.random() * 6.28 });
    spawnRipple(x, POND_LEVEL, z, 0.55, 1.4); // «ngọn đèn CHẠM MẶT NƯỚC» — vòng loang lúc thả
  };
  registerJobPlaces(); const jobPlaces = createJobPlaces(scene); // mỏ dân sự Khoáng Sơn (việc làm P2 — guild-core.js)
  const parcel = makeParcel(); parcel.visible = false; scene.add(parcel); // kiện hàng sau lưng phu dịch trạm
  const river = safeInit('river', () => span('init:river', () => createRiver(scene))); // thủy đạo Bát Môn: hào Nội Thành + kênh Khảm / Tốn, thuyền hoa
  const mansionsB = safeInit('mansions', () => span('init:mansions', () => createMansions(phuG, { provider: (key) => homeInfoOf(key), citizens })));
  const targetRing = new THREE.Mesh(new THREE.RingGeometry(0.28, 0.4, 32), new THREE.MeshBasicMaterial({ color: '#ffd27a', transparent: true, opacity: 0.8, depthWrite: false }));
  targetRing.rotation.x = -Math.PI / 2; targetRing.visible = false; scene.add(targetRing);

  // --- camera thứ ba
  const cam = { yaw: 0, pitch: 0.4, dist: 11, target: new THREE.Vector3(3.5, 1.2, 3.5), yawGoal: 0 };
  const proj = new THREE.Vector3();
  const careerPickables = new Map();
  let workbenchFocus = null, workbenchRestore = null, careerAction = null;

  // điều khiển con trỏ: kéo = xoay, chạm/click ngắn = đi tới
  const ptrs = new Map(); let down = null; let pinch = 0;
  // cần điều khiển động (P16): chạm ở góc dưới (trái — hoặc phải khi bật tay trái) thì cần hiện dưới ngón tay;
  // chạm nhanh không kéo (< 150 ms, < 10 px) vẫn là chạm để đi
  let stickHook = null; const stickPtrs = new Map();
  canvas.addEventListener('pointerdown', (e) => {
    if (!workbenchFocus && stickHook && e.pointerType === 'touch' && !ptrs.size && stickHook.zone(e)) { try { canvas.setPointerCapture(e.pointerId); } catch (_) { /* bỏ */ } stickPtrs.set(e.pointerId, { x: e.clientX, y: e.clientY, t: performance.now(), moved: false }); stickHook.start(e); e.stopImmediatePropagation(); }
  }, true);
  canvas.addEventListener('pointermove', (e) => {
    const sp = stickPtrs.get(e.pointerId); if (!sp) return;
    if (!sp.moved && Math.hypot(e.clientX - sp.x, e.clientY - sp.y) > 10) sp.moved = true;
    stickHook.move(e); e.stopImmediatePropagation();
  }, true);
  const stickUp = (e) => {
    const sp = stickPtrs.get(e.pointerId); if (!sp) return;
    stickPtrs.delete(e.pointerId); stickHook.end(e); e.stopImmediatePropagation();
    if (e.type === 'pointerup' && !sp.moved && performance.now() - sp.t < 150) { const hit = pick(e.clientX, e.clientY); if (hit && onTap) onTap(hit); }
  };
  canvas.addEventListener('pointerup', stickUp, true); canvas.addEventListener('pointercancel', stickUp, true);
  canvas.addEventListener('pointerdown', (e) => {
    try { canvas.setPointerCapture(e.pointerId); } catch (_) { /* con trỏ không còn hoạt động */ }
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (ptrs.size === 1) down = { x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, t: performance.now(), moved: false };
    else { down = null; const [a, b] = [...ptrs.values()]; pinch = Math.hypot(a.x - b.x, a.y - b.y); }
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!ptrs.has(e.pointerId)) return;
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (ptrs.size === 2) {
      const [a, b] = [...ptrs.values()]; const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinch) cam.dist = Math.min(48, Math.max(2.4, cam.dist * (pinch / d)));
      pinch = d; return;
    }
    if (!down) return;
    if (!down.moved && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 8) down.moved = true;
    if (down.moved) {
      cam.yawGoal -= (e.clientX - down.lx) * 0.006;
      // kéo lên = ngước nhìn trời (pitch âm), kéo xuống = nhìn từ trên cao
      cam.pitch = Math.min(1.15, Math.max(-0.75, cam.pitch + (e.clientY - down.ly) * 0.004));
      down.lx = e.clientX; down.ly = e.clientY;
    }
  });
  const up = (e) => {
    if (down && !down.moved && performance.now() - down.t < 450 && ptrs.size === 1) {
      const hit = pick(e.clientX, e.clientY);
      if (hit && onTap) onTap(hit);
    }
    ptrs.delete(e.pointerId);
    if (ptrs.size < 2) pinch = 0;
    if (!ptrs.size) down = null;
  };
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', (e) => { ptrs.delete(e.pointerId); down = null; pinch = 0; });
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); cam.dist = Math.min(48, Math.max(2.4, cam.dist * (1 + e.deltaY * 0.0012))); }, { passive: false });

  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  function pick(cx, cy) {
    const r = canvas.getBoundingClientRect();
    ndc.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    // Cụm nghề đăng ký theo owner; không sửa bộ pickables tĩnh hoặc geometry thư viện.
    const roots = [...careerPickables.values()].filter((g) => g.visible && g.parent);
    for (const h of ray.intersectObjects(roots, true)) {
      let o = h.object, shown = true;
      for (let n = o; n; n = n.parent) if (!n.visible) { shown = false; break; }
      if (!shown) continue;
      while (o && !o.userData.careerObject) o = o.parent;
      if (o) return { careerObject: o.userData.careerObject, point: { x: h.point.x, y: h.point.y, z: h.point.z }, ...MD.toTile(h.point.x, h.point.z) };
      if (workbenchFocus) return null; // mặt bàn chắn vật ở sau, không xuyên qua để chọn
    }
    const rh = ray.intersectObjects(remoteGroups, true)[0];
    if (rh) {
      let o = rh.object; while (o && !o.userData.remoteId) o = o.parent;
      if (o) return { player: o.userData.remoteId, ...MD.toTile(rh.point.x, rh.point.z) };
    }
    // mặt đất: sân quán + các chunk địa hình gần camera
    const near = world.terrainMeshes().filter((m) => m.geometry.boundingSphere && m.geometry.boundingSphere.center.distanceTo(camera.position) < 700);
    const hits = ray.intersectObjects([...pickables, ...near], true);
    for (const h of hits) {
      let o = h.object;
      while (o && !o.userData.station) o = o.parent;
      if (o) return { station: stationById(o.userData.station), ...MD.toTile(h.point.x, h.point.z) };
      return { station: null, ...MD.toTile(h.point.x, h.point.z) };
    }
    // dải phía Đông (phòng tiệm / nhà / điện, Cửu Trọng Thiên): không có địa hình để bắn tia → bấm sàn không đi (bản live
    // 2026-11-12). Dự phòng: mặt phẳng sàn ở độ cao nền dưới chân, chỉ nhận điểm trong 60 m quanh người chơi.
    if (cam.target.x > T.ROOM_X0 - 40) {
      const fy = platformTop(cam.target.x, cam.target.z) ?? 0;
      if (Math.abs(ray.ray.direction.y) > 1e-3) {
        const k = (fy - ray.ray.origin.y) / ray.ray.direction.y;
        if (k > 0) { const x = ray.ray.origin.x + ray.ray.direction.x * k, z = ray.ray.origin.z + ray.ray.direction.z * k; if (Math.hypot(x - cam.target.x, z - cam.target.z) < 60) return { station: null, ...MD.toTile(x, z) }; }
      }
    }
    return null;
  }

  // --- vòng cập nhật
  let calKey = '';
  // [F6 audit] seed ngày bark dựng MỘT LẦN mỗi ngày (so ba số ngày trước khi
  // lắp chuỗi + padStart) — không cấp phát chuỗi mỗi khung hình
  let barkDay = { y: -1, m: -1, d: -1 }, barkDayKey = '';
  // máy quá chậm ở bậc hạ 2: dải báo hỏi người chơi có chuyển đồ hoạ nhẹ (tải lại) không — mỗi phiên hỏi một lần
  function suggestLow(fps) {
    if (document.querySelector('.hq-lowq')) return;
    const d = document.createElement('div'); d.className = 'hq-lowq';
    d.innerHTML = `<span>Máy đang chậm (~${Math.round(fps)} khung/giây). Chuyển đồ hoạ nhẹ cho mượt? Trang sẽ tải lại, về chỗ cũ.</span><button type="button" class="hq-btn hq-primary" data-a="ok">Chuyển đồ hoạ nhẹ</button><button type="button" class="hq-btn" data-a="no">Để nguyên</button>`;
    d.querySelector('[data-a=ok]').onclick = () => { try { localStorage.setItem('huyenquan:quality', 'low'); localStorage.setItem('huyenquan:autoLow', '1'); } catch (err) { /* ignore */ } location.reload(); };
    d.querySelector('[data-a=no]').onclick = () => d.remove();
    (canvas.closest('.hq-root') || document.body).appendChild(d);
  }
  let fpsAcc = 0, fpsN = 0, fpsT = 0, lowQuality = false, degrade = 0, firstT = null, lastReal = 0, jumpX = null, jumpZ = 0, quietUntil = 0, slowRuns = 0;
  let dynPR = 1; // độ phân giải động (sau bậc hạ 1): 0,6–1 × — máy nghẽn ở khâu tô điểm ảnh (đo 2026-11-12: ¼ điểm ảnh → +33 % fps)
  const tmpV = new THREE.Vector3();
  const tmpV2 = new THREE.Vector3();
  const headV = new THREE.Vector3();

  function resize() {
    const w = canvas.clientWidth || 640, h = canvas.clientHeight || 448;
    renderer.setPixelRatio(softGl ? 0.5 : lowQuality ? dynPR : Math.min(window.devicePixelRatio || 1, quality === 'high' ? 1.5 : 1.25)); // 2× = gấp 1,8 lần điểm ảnh, gần như không thấy khác
    renderer.setSize(w, h, false);
    composer?.setPixelRatio(renderer.getPixelRatio()); // bloom theo đúng tỉ lệ pixel của renderer
    composer?.setSize(w, h);
    camera.aspect = w / h;
    // màn dọc (điện thoại): mở rộng góc nhìn để thấy đủ sân
    camera.fov = camera.aspect < 0.8 ? 64 : 45;
    camera.updateProjectionMatrix();
  }

  const camDir = new THREE.Vector3();
  let debugHour = null, camHit = 1, curHour = 12, baseFogDensity = 0.00085, mtnHeavenK = 0, prevUpSky = false; // camHit: phần đường camera còn trống (1 = không bị nhà chắn)
  const sunDir = new THREE.Vector3(), lightDir = new THREE.Vector3(), moonDir = new THREE.Vector3(-0.45, 0.62, -0.64).normalize();
  function applyTime(now) {
    const hour = debugHour ?? (now.getHours() + now.getMinutes() / 60);
    curHour = hour; // giờ hiển thị gần nhất — fx-creatures dùng cho state «chim đáp mái» 17h30 (§4.5)
    const L = timeLook(hour);
    // Vòm trời 24h hợp nhất (world.sky): chuyển mượt ngày ↔ hoàng hôn ↔ đêm ngân hà, KHÔNG nhảy bậc 0,6!
    if (world.sky) world.sky.visible = true;
    fog.color.copy(L.fog);
    // mật độ sương nền theo giờ: ngày 0,00085 → hoàng hôn 0,0011 → đêm 0,0014 (giảm mượt theo độ cao trong frame0)
    baseFogDensity = 0.00085 + 0.00025 * THREE.MathUtils.smoothstep(L.night, 0.15, 0.5) + 0.0003 * THREE.MathUtils.smoothstep(L.night, 0.5, 1);
    fog.density = baseFogDensity;
    mtnUni.uFog.value.copy(L.fog); mtnUni.uInk.value.copy(L.fog).lerp(L.top, 0.35).lerp(MTN_SLATE, 0.45).multiplyScalar(0.7); // mực núi: sương pha sắc trời + xám lam (không đỏ lệch trời)
    // môi trường PMREM (bầu trời) đã chiếu sáng vật liệu PBR → đèn bán cầu bổ sung sắc trời hoàng hôn/đêm lam mát
    // (tránh .lerp(WHITE, 0.5) trong không gian tuyến tính làm bay màu lam khiến bóng đổ trên đá granit ám xanh rêu)
    const duskK = THREE.MathUtils.smoothstep(L.night, 0.15, 0.9);
    hemi.intensity = L.hemi * (0.35 + 0.28 * L.night);
    hemi.color.copy(L.top).lerp(WHITE, 0.46 * (1 - duskK)).lerp(HEMI_TWILIGHT_SKY, 0.52 * duskK);
    hemi.groundColor.copy(HEMI_DAY_GND).lerp(HEMI_NIGHT_GND, duskK);
    scene.environmentIntensity = 0.55 * (1 - 0.68 * duskK);
    sun.color.copy(L.sunColor); sun.intensity = L.sun;
    // Quỹ đạo mặt trời / mặt trăng / hướng bóng đổ liên tục 24 giờ — KHÔNG nhảy bậc lúc L.night === 0.9!
    computeCelestialArc(hour, L.night, sunDir, moonDir, lightDir);
    world.setSun(sunDir);
    syncAtmosphere({
      dt: 0, night: L.night,
      top: L.top, mid: L.mid, bottom: L.bottom,
      fog: fog.color, fogDensity: baseFogDensity,
      sunColor: L.sunColor, sunDir, moonDir, lightDir,
      cameraY: camera.position.y,
      pixelRatio: renderer.getPixelRatio(),
      skyDome: world.sky,
    });
    const glow = 0.25 + L.night * 0.9;
    mats.lanternRed.emissiveIntensity = glow * 1.4;
    for (const l of lanternLights) l.intensity = L.night * 6 + 0.4;
    flies.material.opacity = Math.max(0, L.night - 0.3) * 0.95;
    renderer.toneMappingExposure = 0.78 + L.night * 0.22; // đêm bớt «xám sáng» dưới ACES
    fill.intensity = 0.12 * THREE.MathUtils.smoothstep(L.night, 0.6, 1); // fill lam muộn
    if (bloomPass) { bloomPass.strength = quality === 'mid' ? 0.22 : 0.28 + 0.22 * L.night; bloomPass.threshold = quality === 'mid' ? 0.98 : 0.96 - 0.08 * L.night; } // high đêm: nở 0.5, ngưỡng 0.88 cho đèn lồng; mid giữ nhẹ
    // đèn lồng / nến phát sáng: ngày dịu, đêm rực
    for (const m of GLOW_MATS) { const gg = m.userData.glow; m.emissiveIntensity = gg.base + gg.night * L.night; }
    lightNight = L.night;
    if (qh) { // Quang Học: nắng, trời, sương, môi trường, phơi sáng suy từ hướng mặt trời (ghi đè các số tay ở trên)
      const S = qh.applyTime({ night: L.night, sunDir, moonDir, lightDir, fogColor: L.fog, indoor: cam.target.x > T.ROOM_X0 - 40 && !inHeaven(cam.target.x, cam.target.z), heaven: inHeaven(cam.target.x, cam.target.z) || camera.position.y > 400 });
      mtnUni.uFog.value.setRGB(...S.horizon, THREE.LinearSRGBColorSpace).lerp(L.fog, S.nightMix); mtnUni.uInk.value.copy(mtnUni.uFog.value).multiplyScalar(0.62);
    }
    return L;
  }

  // Culling cụm Sơn Môn & các SPOT landmarks xa khuất sương/tường thành (đặc biệt khi góc nhìn cutaway trong nhà nhìn ngang về tâm thành):
  // chỉ bật/tắt `.visible` trên nhóm có sẵn — KHÔNG động vào shader/shadowMap/composer (0 biên dịch lại).
  let courtVis = true, lastCutaway = false, lastLmCount = -1, lmCullTick = 0;
  const lmCullBox = new THREE.Box3(), lmCullSphere = new THREE.Sphere();
  function updateOutdoorCull(px, pz, py, inCutaway, dt) {
    const courtDist = Math.hypot(px, pz);
    if (py > 85) courtVis = true;
    else if (courtVis && courtDist > 720) courtVis = false;
    else if (!courtVis && courtDist < 640) courtVis = true;

    sect.root.visible = courtVis;
    hallG.visible = courtVis;
    teaG.visible = courtVis;
    compG.visible = courtVis;
    if (xamG) xamG.visible = courtVis;
    if (scrollRackG) scrollRackG.visible = courtVis;
    incG.visible = courtVis;
    incense.root.visible = courtVis;
    calG.visible = courtVis;
    pondG.visible = courtVis;
    if (lifePlaces?.group) lifePlaces.group.visible = courtVis;
    if (courtTrees?.group) courtTrees.group.visible = courtVis;
    masterG.visible = courtVis && !masterChar;
    if (masterChar) masterChar.obj.visible = courtVis;
    if (tailor) tailor.obj.visible = courtVis;
    for (const hn of hermits) if (hn.ch) hn.ch.obj.visible = courtVis;
    for (const lg of lanternGroups) lg.visible = courtVis;
    skyLanterns.visible = courtVis;
    waterLanterns.visible = courtVis;
    for (const d of deskMarks) d.g.visible = !inCutaway && Math.hypot(d.g.position.x - px, d.g.position.z - pz) < 260;

    if (fleet?.group) fleet.group.visible = !inCutaway;
    if (world.clouds) world.clouds.visible = !inCutaway;
    if (inCutaway && world.grass?.mesh) {
      world.grass.mesh.visible = false;
      if (world.grass.flowers) world.grass.flowers.visible = false;
    }

    const lmKids = landmarks?.root?.children;
    if (!lmKids) return;
    lmCullTick -= dt;
    if (lmCullTick > 0 && inCutaway === lastCutaway && lmKids.length === lastLmCount) return;
    lmCullTick = 0.25;
    lastCutaway = inCutaway;
    lastLmCount = lmKids.length;
    const nowMs = performance.now();
    for (const cg of lmKids) {
      let c = cg.userData._lmCull;
      const needBounds = !c || (!c.always && (c.kids !== cg.children.length || (c.refreshAt && nowMs > c.refreshAt)));
      if (needBounds) {
        if (cg.children.some((ch) => ch.name === 'wall-brick' || ch.name === 'citydress')) {
          c = { always: true };
        } else {
          lmCullBox.makeEmpty();
          lmCullBox.setFromObject(cg);
          if (lmCullBox.isEmpty()) {
            c = { always: true, kids: cg.children.length, refreshAt: nowMs + 2000 };
          } else {
            lmCullBox.getBoundingSphere(lmCullSphere);
            c = {
              always: lmCullSphere.radius > 900,
              cx: lmCullSphere.center.x,
              cz: lmCullSphere.center.z,
              r: lmCullSphere.radius,
              minY: lmCullBox.min.y,
              maxY: lmCullBox.max.y,
              kids: cg.children.length,
              refreshAt: c ? 0 : nowMs + 3000,
            };
          }
        }
        cg.userData._lmCull = c;
      }
      if (c.always) { cg.visible = true; continue; }
      if (c.minY > 200) { cg.visible = !inCutaway; continue; }
      if (py >= 70) { cg.visible = true; continue; }
      const edgeDist = Math.hypot(c.cx - px, c.cz - pz) - c.r;
      const maxDist = inCutaway ? (c.maxY > 45 ? 900 : 420) : (c.maxY > 45 ? 2400 : 950);
      cg.visible = edgeDist < maxDist;
    }
  }

  let shadowTick = 0;
  function frame(S, dt) {
    CL.frameTick();
    // bậc 1: bản đồ bóng vẽ lại cách một khung (đo sân Sơn Môn: đóng băng bóng +5 fps; bóng trễ 1 khung ~30 ms không thấy) · bậc 2: 1/6 khung
    if (degrade >= 2) { if (++shadowTick % 6 === 0) renderer.shadowMap.needsUpdate = true; } else if (degrade === 1) { renderer.shadowMap.autoUpdate = false; if (++shadowTick % 2 === 0) renderer.shadowMap.needsUpdate = true; }
    const tF = performance.now(); frame0(S, dt); const jsMs = performance.now() - tF - lastRenderMs; record('frame:js', jsMs);
    // DỰNG TIẾP SAU KHI MỞ MÀN (đợt 2 tốc độ vào game, 26/11): mỗi khung một khối ≤ MỘT NỬA thời gian luồng chính vừa rảnh giữa hai
    // khung (tối đa 7 ms máy tính · 10 ms máy cảm ứng) — việc nền nằm gọn trong phần rảnh nên không kéo dài khung (đo 26/11: ngân sách
    // cố định 7 ms làm khung giữa 50 → 66,7 ms trên máy đang 20 khung/s). Máy không có thời gian rảnh (quá tải): cứ đủ 4 ms «tích lũy»
    // (chậm nhất 40 ms mỗi giây thật) là làm một khối 4 ms — phần xa không bao giờ đứng hẳn, cũng không lấy quá ~2 % mỗi khung chậm.
    frameNo++;
    const idle = lastFrameEnd ? tF - Math.max(lastFrameEnd, stagedLastEnd()) : 0, real = lastFrameEnd ? Math.min(1000, tF - lastFrameEnd) : 16.7;
    credit = Math.min(40, Math.max(0, credit + real * 0.04 - stagedSliceMs()));
    const budget = Math.max(idle >= 4 ? Math.min(coarse ? 10 : 7, idle * 0.5) : 0, credit >= 4 ? Math.min(credit, 4) : 0);
    if (budget > 0) stagedTick(budget);
    lastFrameEnd = performance.now();
  }
  let lastFrameEnd = 0, frameNo = 0, credit = 0; // đo thời gian rảnh giữa hai khung + «tích lũy» tối thiểu cho việc nền sau khi mở màn
  let lastRenderMs = 0;
  function frame0(S, dt) {
    const t = S.time / 1000;
    const now = S.now;
    // seed ngày cho bark (đúng khuôn todayStr — state.js) để cùng ngày ra cùng bark;
    // [F6] chỉ dựng lại khi số năm/tháng/ngày đổi (qua 0h) — giữa ngày dùng bản cache
    if (now.getFullYear() !== barkDay.y || now.getMonth() !== barkDay.m || now.getDate() !== barkDay.d) {
      barkDay = { y: now.getFullYear(), m: now.getMonth(), d: now.getDate() };
      barkDayKey = `${barkDay.y}-${String(barkDay.m + 1).padStart(2, '0')}-${String(barkDay.d).padStart(2, '0')}`;
    }
    const dayKey = barkDayKey;
    const L = applyTime(now);
    // (đèn đêm §c) ngọn đèn thở: glowAll (lights.js GLOW_MATS) + đèn lồng trạm nhân nhịp theo t
    { let gi = 0;
      for (const m of GLOW_MATS) { const gg = m.userData.glow; if (!gg) continue; const h = (gi++) * 2.399; m.emissiveIntensity = (gg.base + gg.night * L.night) * (1 + 0.18 * Math.sin(t * 11 + h) + 0.08 * Math.sin(t * 2.9 + h * 1.7)); }
      for (const l of lanternLights) l.intensity = (L.night * 6 + 0.4) * (1 + 0.12 * Math.sin(t * 11 + l.position.x * 1.7)); }
    const p = S.player;
    ensureAvatar(p.robe);

    // khách: vị trí, hướng, nhịp bước
    const w = MD.toWorld(p.x, p.y);
    lastPX = w.x; lastPZ = w.z;
    const dx = avState.lastX == null ? 0 : w.x - avState.lastX, dz = avState.lastZ == null ? 0 : w.z - avState.lastZ;
    avState.lastX = w.x; avState.lastZ = w.z;
    const speed = dt > 0 ? Math.hypot(dx, dz) / dt : 0;
    let goal = avState.heading;
    if (careerAction?.heading != null) goal = careerAction.heading;
    else if (p.sitting) goal = Number.isFinite(p.seatFacing) ? p.seatFacing : Math.PI;
    else if (speed > 0.3) goal = Math.atan2(dx, dz);
    else if (S.near && (STATION_CENTER[S.near.id] || S.near.world)) { const c = STATION_CENTER[S.near.id] || [S.near.world.x, S.near.world.z]; goal = Math.atan2(c[0] - w.x, c[1] - w.z); }
    if (p.sitting) {
      // Khóa ngay hướng nhìn về mặt trước ghế/băng khi vừa ngồi xuống và suốt lúc ngồi (không trễ góc quay ở khung đầu / FPS thấp)
      avState.heading = goal;
      avState.walk = 0;
    } else {
      let dh = ((goal - avState.heading + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
      avState.heading += dh * Math.min(1, dt * 10);
      avState.walk += ((speed > 0.3 ? 1 : 0) - avState.walk) * Math.min(1, dt * 8);
    }
    avState.wasSitting = !!p.sitting;
    avState.phase += dt * 9.5 * avState.walk;
    // bay lượn: độ cao trên mặt đất mượt dần (ngự kiếm cất cánh / hạ xuống)
    // ngự kiếm: độ cao mượt dần · đi bộ / nhảy / leo / bơi: cao độ thật từ motion.js (tức thời)
    avState.alt = p.flying ? (avState.alt || 0) + ((p.alt || 0) - (avState.alt || 0)) * Math.min(1, dt * 3) : (p.alt || 0);
    // trên mặt đất / dưới nước / đang ngồi trên bệ hoặc sàn tầng: dùng cao độ thật p.y3 (resetPhysAt đồng bộ khi ngồi);
    // đi bộ trong phòng nội thất không ngồi: mặt đất + độ cao như cũ
    const realY = p.y3 != null && (p.sitting || w.x <= T.ROOM_X0 - 40 || inHeaven(w.x, w.z)); // vùng trời: vật lý thật (tiên phủ nhiều tầng — TIEN-PHU-MANIFEST §4)
    // bơi: người nằm sấp trên mặt nước khi bơi, đứng thẳng đạp nước khi nổi yên
    avState.swimK = (avState.swimK || 0) + ((p.swim ? (avState.walk > 0.25 ? 1 : 0.25) : 0) - (avState.swimK || 0)) * Math.min(1, dt * 4);
    // trên thuyền: thuyền nổi theo mặt sóng, người đứng / ngồi trên sàn thuyền
    if (p.boat) { const id = p.boat.b?.id || 'do'; if (!myBoat || myBoat.userData.type !== id) { if (myBoat) scene.remove(myBoat); myBoat = makeBoat(id); scene.add(myBoat); } myBoat.visible = true; avState.heading = p.boat.h; }
    else if (myBoat) myBoat.visible = false;
    const boatY = p.boat ? floatBoat(myBoat, w.x, w.z, p.boat.h) + (myBoat.userData.type === 'buom' ? 1.1 : myBoat.userData.type === 'hoa' ? 0.5 : 0.3) : null;
    let gy = boatY ?? ((realY ? p.y3 : world.groundY(w.x, w.z, T.heightAt(w.x, w.z) + 1) + avState.alt) + avState.swimK * 0.72); // §5.4 :913 — probe terrain khi chưa có y3 (dưới đảo không nhảy 460)
    // đang cưỡi: dựng phương tiện dưới chân, người ngồi trên yên, nhấp nhô theo nước kiệu
    const rideId = !p.flying && !p.boat ? p.ride : null;
    if (rideId !== myMountId && !myMountBusy) {
      if (myMount) { scene.remove(myMount); myMount = null; }
      myMountId = rideId;
      if (rideId) { myMountBusy = true; mountTemplate(rideId).then((m) => { myMountBusy = false; if (m && myMountId === rideId) { myMount = m; scene.add(m); } }); }
    }
    if (myMount && rideId) {
      const bob = avState.walk > 0.3 && !reduced ? Math.abs(Math.sin(t * 11)) * 0.06 : 0;
      myMount.position.set(w.x, gy + bob * 0.4, w.z); myMount.rotation.y = avState.heading; myMount.visible = true;
      gy += (MOUNT[rideId].saddle || 1) + bob;
    }
    av.position.set(w.x, gy, w.z);
    av.scale.y = FXJ.sitDip(); // (fx-juice) đệm bồ đoàn lún — bản dựng thủ công nén cùng hệ số
    const cos = S.cos || {};
    ensureHero(p.look || 'hero_m', p.robe, p.accent, cos.robe, S.state?.player); // [facegen] hồ sơ người chơi (birth / incarnation / yong)
    const sitChair = !!(p.sitting && (p.seatPose === 'chair' || p.seatPose === 'bench'));
    const showTeaCup = !!(p.sitting && (!p.seatPose || p.seatPose === 'tea'));
    if (hero) {
      av.visible = false;
      hero.obj.position.set(w.x, gy, w.z);
      hero.obj.scale.y = FXJ.sitDip(); // (fx-juice) đệm bồ đoàn lún: nhân vật nén cùng hệ số, chân giữ nguyên chỗ
      hero.obj.rotation.order = 'YXZ'; hero.obj.rotation.y = avState.heading; hero.obj.rotation.x = avState.swimK * 1.25;
      // ngồi ghế/băng: clip 'sit' khớp cao độ seatY · ngồi bồ đoàn: nền idle (thân trên thở) + tư thế xếp bằng
      const flyPose = (p.flying || p.fs === 5) && p.fs ? poseOf(cos.mount || 'kiem', p.fs) : null; // tư thế bay độc bản (P15)
      hero.setBase(
        flyPose ? (hero.has(flyPose.base) ? flyPose.base : 'idle')
          : sitChair ? (hero.has('sit') ? 'sit' : 'idle')
            : myMount && rideId ? (hero.has('sit') ? 'sit' : 'idle')
              : p.flying || (p.air && !p.climb) ? 'idle'
                : p.climb ? 'run'
                  : p.swim ? (avState.walk > 0.2 ? 'walk' : 'idle')
                    : !p.sitting && avState.walk > 0.4 ? 'run' : 'idle',
      );
      if (S.selfEmote && S.selfEmote !== lastEmote) { lastEmote = S.selfEmote; hero.play(S.selfEmote.e === 'wave' ? 'wave' : 'bow'); }
      hero.update(dt);
      if (flyPose) hero.pose(flyPose, t);
      else if (p.sitting) {
        if (sitChair) hero.seat('chair', t, p.seatY ?? 0.45);
        else if (p.seatPose === 'cushion') hero.seat('calm', t, p.seatY ?? 0.14);
        else hero.seat('tea', t, p.seatY ?? 0.14);
      } else if (FXJ.impactPose()) hero.pose(FXJ.impactPose(), t); // [impact] Đạo Diễn Va Chạm: thế đáp đất / đâm / đụng trần / rơi
      else if (p.boat && myBoat?.userData.type === 'do') hero.seat('tea', t);
      else hero.unseat(); // ngồi đò
      // cầm đồ Tàng Y Các khi đứng yên: đưa tay lên trước ngực
      if (!p.sitting && cos.hand && avState.walk < 0.3 && (!p.flying || !!cos.hand)) hero.hold(t); // [outfit] bay có cầm đồ: vẫn đưa tay phải cầm
      if (careerAction && !p.flying && !p.sitting) {
        careerAction.left = Math.max(0, careerAction.left - dt);
        const wave = reduced ? 0 : Math.sin(t * (careerAction.kind === 'chair' ? 11 : 5)) * 0.08;
        hero.pose({ lean: 0.12, bones: [['RightArm', 'RightForeArm', [0.22, -0.55 + wave, 0.78]], ['RightForeArm', 'RightHand', [-0.12, -0.12 + wave, 0.9]], ['LeftArm', 'LeftForeArm', [0.3, -0.65, 0.55]]] }, t);
        if (!careerAction.left) careerAction = null;
      }
    }
    // chén trà chỉ hiện khi ngồi thưởng trà ('tea'); bồ đoàn tĩnh tọa/ghế ngồi không tự sinh chén trà
    const hand = showTeaCup && hero ? hero.hand(true) : null;
    teaCup.visible = !!hand;
    if (hand) {
      hand.getWorldPosition(handV);
      fwdV.set(Math.sin(avState.heading), 0, Math.cos(avState.heading));
      teaCup.position.copy(handV).addScaledVector(fwdV, 0.05); teaCup.position.y -= 0.03;
      if (S.teaColor) teaCup.children[1].material.color.set(S.teaColor);
      for (const st of steam) {
        st.life += dt;
        if (st.life > 2.8) { st.life = 0; st.ox = (Math.random() - 0.5) * 0.03; st.oz = (Math.random() - 0.5) * 0.03; }
        const k = st.life / 2.8;
        st.s.visible = !reduced;
        st.s.position.set(teaCup.position.x + (st.ox || 0) + Math.sin(t * 1.3 + st.life * 3) * 0.02 * k, teaCup.position.y + 0.07 + k * 0.45, teaCup.position.z + (st.oz || 0));
        st.s.scale.setScalar(0.04 + k * 0.16);
        st.s.material.opacity = 0.35 * Math.sin(Math.PI * k);
      }
    } else for (const st of steam) st.s.visible = false;
    // gia trì nguyên tố theo hành Dụng thần (progress.js) — dựng lại khi đổi hành
    if (S.fate) { fateG.visible = true; fateG.position.set(S.fate.x, world.groundY(S.fate.x, S.fate.z, T.heightAt(S.fate.x, S.fate.z) + 1), S.fate.z); fateG.userData.col.material.opacity = 0.16 + Math.sin(t * 2.2) * 0.06; fateG.userData.ring.rotation.z = t * 0.6; fateG.userData.ring.scale.setScalar(1 + Math.sin(t * 2.2) * 0.08); }
    else fateG.visible = false;
    for (const m of jobSigns) { const near = Math.hypot(m.position.x - w.x, m.position.z - w.z) < 260; m.visible = near; if (near) m.position.y = Math.max(world.groundY(m.position.x, m.position.z, T.heightAt(m.position.x, m.position.z) + 1), -5.6); }
    const gKey = `${p.robe}|${cos.aura || ''}|${cos.trail || ''}|${cos.mount || ''}`;
    if (!giatri || giatriWx !== gKey) {
      if (giatri) { scene.remove(giatri.obj); scene.remove(giatri.trail); giatri.dispose(); } // hủy material/texture bản cũ
      giatri = createGiatri(p.robe, { aura: cos.aura, trail: cos.trail, mount: cos.mount }); giatriWx = gKey; scene.add(giatri.obj); scene.add(giatri.trail);
    }
    giatri.set(S.giatri || []);
    giatri.obj.position.set(w.x, gy, w.z); giatri.obj.rotation.y = avState.heading;
    giatriPos.set(w.x, gy, w.z);
    giatri.update(dt, t, { moving: avState.walk > 0.4, flying: !!p.flying, world: giatriPos });
    // phụ kiện bám xương (mũ, lưng, tay) — cầm chén trà thì cất đồ cầm tay;
    // hero 'wow' mặc định (charPlan §3.4): chưa đội mũ gì → búi tóc cài trâm ngọc (bun_ngoc)
    outfit.set({ head: cos.head || 'bun_ngoc', back: cos.back, hand: p.sitting ? null : cos.hand });
    outfit.update(hero, avState.heading, t, { night: L.night, visible: !!hero && av.visible === false });
    // gợn nước quanh người chơi trong nước; tóe nước + tiếng khi rơi xuống
    tickRipples(dt);
    // đội thuyền NPC (tránh người chơi + người khác) · vệt sóng sau thuyền mình
    fleet.update(dt, w.x, w.z, [...remotes.values()].map((q) => q.grp.position));
    if (p.boat && myBoat && (wakeT -= dt) < 0) { const b = p.boat.b; const v = b ? Math.hypot(b.vx, b.vz) : 0; wakeT = v > 0.5 ? 0.35 : 1.5; if (v > 0.3) { const L2 = (b.type.len / 2) * 0.9; spawnRipple(w.x - Math.sin(p.boat.h) * L2, myBoat.position.y - 0.1, w.z - Math.cos(p.boat.h) * L2, b.type.beam * 0.5, 2.4); playPaddle(0.05); } }
    stepFx.tick(dt);
    // (fx-juice/creatures) cập nhật từng khung — cheap = lowQuality/reduced tắt hạt + sinh vật nặng
    fxJuice.update(dt, t, {
      px: w.x, py: gy, pz: w.z, heading: avState.heading,
      walking: avState.walk > 0.3 && !p.swim && !p.flying && speed > 0.3,
      sitting: !!p.sitting, night: L.night, wade: !!p.wade,
      cheap: lowQuality || reduced,
    });
    fxCreatures.update(dt, t, { px: w.x, py: gy, pz: w.z, night: L.night, hour: curHour, cheap: lowQuality || reduced });
    if (p.waterWalk && p.waterY != null) stepFx.step(p.waterWalk.fx, w.x, p.waterY, w.z, avState.heading, dt, avState.walk > 0.3);
    if (p.waterY != null && !p.flying && !p.boat) {
      if ((p.splash || 0) > splashSeen) { splashSeen = p.splash; for (let k = 0; k < 3; k++) spawnRipple(w.x, p.waterY, w.z, 0.8 + k * 0.5, 1.4 + k * 0.4); playSplash(); }
      if ((rippleT -= dt) < 0) { rippleT = avState.walk > 0.3 ? 0.42 : 1.1; spawnRipple(w.x + Math.sin(avState.heading) * 0.4, p.waterY, w.z + Math.cos(avState.heading) * 0.4, p.swim ? 1 : 0.7); if (avState.walk > 0.3) playPaddle(); }
    } else splashSeen = p.splash || 0;
    yoke.visible = !!S.carry && !p.flying; if (yoke.visible) { yoke.position.set(w.x, gy + 1.5, w.z); yoke.rotation.y = avState.heading; }
    parcel.visible = !!S.parcel && !p.flying; if (parcel.visible) { parcel.position.set(w.x - Math.sin(avState.heading) * 0.32, gy + 1.25, w.z - Math.cos(avState.heading) * 0.32); parcel.rotation.y = avState.heading; }
    // bóng đổ + mặt trời bám theo người chơi
    sun.target.position.set(w.x, gy, w.z);
    sun.position.copy(sun.target.position).addScaledVector(lightDir, 160);
    span('f:world', () => world.update(w.x, w.z, dt, t, dt > 0 ? dx / dt : 0, dt > 0 ? dz / dt : 0)); // (fx-foliage) kèm vận tốc → cỏ rạp theo hướng chạy
    lightRoom = roomAt(w.x, w.z)?.id || null; // trong điện: chỉ thắp nến / đèn của điện đó
    updateLightPool(w.x, gy + 2, w.z, dt);
    if ((absorbT -= dt) < 0) { absorbT = 5; absorbLights(); } // đèn điểm của vùng mới nạp
    interiors.root.visible = w.x > T.ROOM_X0 - 40 && !inHeaven(w.x, w.z); // điện thờ ở dải phòng phía Đông: ngoài đó thì không vẽ (hàng trăm mesh)
    if (interiors.root.visible) interiors.ensure(); // dựng lười lần đầu tới dải phòng
    interiors.update(dt);
    roomsB.update(w.x, w.z, dt);
    span('f:mansions', () => mansionsB.update(w.x, w.z, dt, p.y3 ?? null, cam.yaw));
    river.update(dt, t);
    const upSky = inHeaven(w.x, w.z); heaven?.update?.(w.x, w.z, dt, camera); // trên trời: không vẽ Thiên Lao / mỏ / điện thờ ở dải phòng
    prison.setVisible(w.x > T.ROOM_X0 - 40 && !upSky); prison.update(dt);
    jobPlaces.setVisible(w.x > T.ROOM_X0 - 40 && !upSky); jobPlaces.update(dt);
    RZ.tickRaze(dt, w.x, w.z);
    // nhãn + dấu vàng của trạm có toạ độ thế giới: bám mặt sàn thật (nền bậc, sàn điện) — cập nhật thưa
    anchorTick -= dt;
    if (anchorTick <= 0) {
      anchorTick = 2;
      for (const lb of labels) { const st = stationById(lb.id); if (st?.world) lb.pos.y = (st.world.y ?? world.groundY(st.world.x, st.world.z, T.heightAt(st.world.x, st.world.z) + 1)) + 3.4; } // §5.4 :1011 — trạm đảo khai world.y
      for (const d of deskMarks) d.g.position.y = world.groundY(d.g.position.x, d.g.position.z, T.heightAt(d.g.position.x, d.g.position.z) + 1);
    }
    span('f:landmarks', () => landmarks.update(w.x, w.z, undefined, gy));
    courtTrees.update(w.x, w.z);
    av.rotation.y = avState.heading;
    MD.poseAvatar(av, { walk: avState.walk, phase: avState.phase, sitting: p.sitting, seatPose: p.seatPose, seatY: p.seatY, idle: t });

    // camera bám khách, giảm chấn
    cam.yaw += (cam.yawGoal - cam.yaw) * Math.min(1, dt * 8);
    // màn dọc: nhìn vượt lên trước khách → khách nằm 1/3 dưới, khung dành cho quán
    const portrait = camera.aspect < 0.8;
    const close = Math.min(1, Math.max(0, (6.5 - cam.dist) / 4)); // camera sát (≤ 6,5 m): nhìn ngang mặt nhân vật, không vượt lên trước
    const ahead = (p.sitting ? 0.6 : (portrait ? 3.4 : 1.0)) * (1 - close);
    const sitCamY = p.sitting ? (sitChair ? 1.1 : 0.9) : 1.3;
    if (workbenchFocus) tmpV.set(workbenchFocus.x, workbenchFocus.y, workbenchFocus.z);
    else tmpV.set(w.x - Math.sin(cam.yaw) * ahead, gy + sitCamY + close * 0.28, w.z - Math.cos(cam.yaw) * ahead);
    // dịch chuyển xa (truyền tống / hồi sinh): camera nhảy thẳng, không trượt qua nửa bản đồ
    if (cam.target.distanceTo(tmpV) > 40) cam.target.copy(tmpV); else cam.target.lerp(tmpV, Math.min(1, dt * 5));
    const cd = cam.dist * (p.sitting ? 0.75 : 1) * (portrait ? 0.9 : 1) * (p.boat ? ({ do: 1.25, hoa: 1.7, buom: 2.5 }[myBoat?.userData.type] || 1) : 1); // trên thuyền: lùi camera theo cỡ thuyền
    // ngước nhìn trời: camera hạ sát đất (không chui xuống đất), điểm nhìn nâng dần lên theo độ ngước
    const elev = Math.max(cam.pitch, 0.06);
    const lookUp = cam.pitch < 0.15 ? (0.15 - cam.pitch) * cd * 2.4 : 0;
    camera.position.set(
      cam.target.x + Math.sin(cam.yaw) * Math.cos(elev) * cd,
      cam.target.y + Math.sin(elev) * cd,
      cam.target.z + Math.cos(cam.yaw) * Math.cos(elev) * cd,
    );
    // trong điện: camera không xuyên tường / trần
    const inRoom = roomAt(cam.target.x, cam.target.z);
    // trong gian biệt phủ: camera kẹp trong lòng gian (vỏ gian đã mờ — mansion3d.update), không cao quá mái hiên
    const inHall = !inRoom && mansionsB.hallAt(cam.target.x, cam.target.z, cam.target.y - 1.2);
    // camera không chui vào mái / thân nhà (docs/DOHOA-MANIFEST.md G-8.3 — ảnh phố: cả màn hình là mặt trong mái đen):
    // dò 14 điểm từ đầu nhân vật ra camera, gặp điểm đầu tiên nằm dưới đỉnh vật cao (nhà phố: mái đứng được = 62 % chiều cao
    // → cộng 2 m cho bờ nóc) thì kéo camera vào trước điểm đó. Bị chặn: kéo vào ngay; hết chặn: lùi ra dần (không giật).
    if (!inRoom && !inHall && (!inHeaven(cam.target.x, cam.target.z) || mansionsB.towerFloor?.(cam.target.x, cam.target.z, 0))) { // tiên phủ có lầu 10 tầng / sảnh: camera không chui vào mái
      let free = 1;
      const tx = cam.target.x, ty = cam.target.y, tz = cam.target.z, ex = camera.position.x - tx, ey = camera.position.y - ty, ez = camera.position.z - tz;
      const startTop = tallTopAt(tx, tz); // vật đang ở ngay chỗ nhân vật (đứng trên mái / tường, hay dưới mái cổng): không tính là vật chắn
      const len = Math.hypot(ex, ey, ez) || 1;
      for (let k = 2; k <= 14; k++) {
        const f = k / 14, x = tx + ex * f, z = tz + ez * f, y = ty + ey * f, top = tallTopAt(x, z);
        if (top != null && y < top + 2 && !(startTop != null && Math.abs(top - startTop) < 0.5)) { free = Math.max(2.4 / len, (k - 1.5) / 14); break; }
      }
      camHit = free < camHit ? free : Math.min(free, camHit + dt * 1.6);
      if (camHit < 0.999) camera.position.set(tx + ex * camHit, ty + ey * camHit, tz + ez * camHit);
    } else camHit = 1;
    // Kẹp địa hình đa điểm cho camera (sửa lỗ trắng nhìn xuyên sườn núi ở góc dốc y45 p0.25):
    // kiểm tâm + vòng 0,9 m quanh camera + 2 điểm tiến về phía mục tiêu để mặt phẳng near (0,3 m) không bao giờ cắt xuyên tam giác sườn núi dốc.
    let floorY = world.groundY(camera.position.x, camera.position.z, camera.position.y - 0.7) + 0.6; // §5.4 :1055 — clamp mục tiêu ngay dưới camera: SPAWN (3,43) dưới đảo chủ không bị kẹp y 460,6
    if (!inRoom && !inHall && !inHeaven(camera.position.x, camera.position.z)) {
      const cx0 = camera.position.x, cz0 = camera.position.z;
      const h0 = T.heightAt(cx0, cz0);
      let hMax = h0;
      const rPad = 0.9;
      const dxT = cam.target.x - cx0, dzT = cam.target.z - cz0, dlT = Math.hypot(dxT, dzT) || 1;
      const uxT = dxT / dlT, uzT = dzT / dlT;
      for (const [ox, oz] of [[rPad, 0], [-rPad, 0], [0, rPad], [0, -rPad], [uxT * 0.65, uzT * 0.65], [uxT * 1.35, uzT * 1.35]]) {
        const hs = T.heightAt(cx0 + ox, cz0 + oz);
        if (hs > hMax) hMax = hs;
      }
      const slopeExtra = Math.min(0.85, Math.max(0, hMax - h0) * 0.45);
      const terrainFloor = hMax + 0.65 + slopeExtra;
      if (terrainFloor > floorY) floorY = terrainFloor;
    }
    if (camera.position.y < floorY) camera.position.y = floorY;
    if (inHall) {
      const c = Math.cos(inHall.ry), s = Math.sin(inHall.ry), dx = camera.position.x - inHall.cx, dz = camera.position.z - inHall.cz;
      const pad = inHall.cutaway ? -2.2 : 0.6;
      let lx = c * dx - s * dz, lz = s * dx + c * dz;
      lx = Math.max(-inHall.hw + pad, Math.min(inHall.hw - pad, lx)); lz = Math.max(-inHall.hd + pad, Math.min(inHall.hd - pad, lz));
      camera.position.x = inHall.cx + c * lx + s * lz; camera.position.z = inHall.cz - s * lx + c * lz;
      const maxY = inHall.top + (inHall.cutaway ? 2.8 : 1.5);
      camera.position.y = Math.min(maxY, camera.position.y);
      if (inHall.minY != null) camera.position.y = Math.max(inHall.minY, camera.position.y);
    }
    if (inRoom) {
      const ox = inRoom.origin.x, oz = inRoom.origin.z, mx = inRoom.w / 2 - 0.9, mz = inRoom.d / 2 - 0.9;
      camera.position.x = Math.min(ox + mx, Math.max(ox - mx, camera.position.x));
      camera.position.z = Math.min(oz + mz, Math.max(oz - mz, camera.position.z));
      camera.position.y = Math.min(inRoom.h - 1, camera.position.y);
    }
    // Bảng nghề ở cạnh phải (desktop) hoặc dưới (mobile): dành vùng trống,
    // không để đạo cụ nằm sau bảng. Offset quang học vẫn giữ dò tường/sàn bên trên.
    if (workbenchFocus) {
      const wv = canvas.clientWidth || 1280, hv = canvas.clientHeight || 720;
      const ox = wv >= 900 ? wv * 0.14 : 0, oy = wv >= 900 ? 0 : hv * 0.14;
      camera.setViewOffset(wv, hv, ox, oy, wv, hv);
    } else if (camera.view?.enabled) camera.clearViewOffset();
    tmpV2.copy(cam.target); tmpV2.y += lookUp;
    camera.lookAt(tmpV2);
    FXJ.applyCamFx(camera, dt); // (fx-juice) rung camera 150 ms + rung FOV khi đáp đất — thợ sinh vật & juice
    setViewer(camera.position);
    // cắt nhà ngoài khung nhìn: hướng nhìn ngang + nửa góc nhìn ngang (dọc 45° → ngang theo tỉ lệ khung)
    camera.getWorldDirection(camDir);
    updateOutdoorCull(w.x, w.z, gy, !!inHall?.cutaway, dt);
    // godray (chỉ high): hiện khi nhìn VỀ mặt trời, mờ dần khi quay đi; tắt khi mặt trời xuống núi / đêm / hạ bậc
    godrays.group.visible = !qh && courtVis && quality === 'high' && !lowQuality && !reduced && L.night < 0.7 && sunDir.y > 0.04;
    if (godrays.group.visible) godrays.mat.opacity = THREE.MathUtils.smoothstep(camDir.dot(sunDir), 0.2, 0.85) * 0.5 * THREE.MathUtils.smoothstep(sunDir.y, 0.04, 0.18);
    landmarks.view?.(camera.position.x, camera.position.z, camDir.x, camDir.z, Math.atan(Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect), camera.position.y, camDir.y, THREE.MathUtils.degToRad(camera.fov / 2));
    if (debugCam) { camera.position.fromArray(debugCam.pos); camera.lookAt(...debugCam.look); }
    span('f:occl', () => world.occlusion(w.x, w.z, camera.position.x, camera.position.z));
    // --- Đồng bộ khí quyển AAA (sương theo độ cao, trăng/sao bám camera, mây tầng, linh khí, ẩn núi hạ giới khi lên trời)
    const camInHeaven = upSky || inHeaven(camera.position.x, camera.position.z);
    const altK = THREE.MathUtils.smoothstep(camera.position.y, 120, 420);
    const skyFogDens = 0.00032 + 0.00008 * L.night;
    const hvnFogDens = 0.00036 + 0.00010 * L.night;
    const effFogDensity = camInHeaven
      ? hvnFogDens
      : baseFogDensity + (skyFogDens - baseFogDensity) * altK;
    fog.density = effFogDensity;
    syncAtmosphere({
      t, dt, night: L.night,
      top: L.top, mid: L.mid, bottom: L.bottom,
      fog: fog.color, fogDensity: effFogDensity,
      sunColor: L.sunColor, sunDir, moonDir, lightDir,
      cameraY: camera.position.y,
      pixelRatio: renderer.getPixelRatio(),
      skyDome: world.sky,
    });
    starsAAA.update(camera);
    moonAAA.update(camera);
    skyCloudsAAA.update(camera); if (qh?.clouds) skyCloudsAAA.mesh.visible = false; // mây thể tích thay lớp mây phẳng
    const moteAct = !reduced && !inHall?.cutaway
      ? (camInHeaven ? 1.0 : THREE.MathUtils.smoothstep(camera.position.y, 260, 420))
      : 0;
    spiritMotesAAA.update(camera.position.x, camInHeaven ? Math.max(gy, 0) : Math.max(camera.position.y - 6, 456), camera.position.z, moteAct);
    const mtnGoal = camInHeaven ? 1 : 0;
    mtnHeavenK = (camInHeaven !== prevUpSky)
      ? mtnGoal
      : mtnHeavenK + (mtnGoal - mtnHeavenK) * Math.min(1, dt * 4);
    prevUpSky = camInHeaven;
    mtnUni.uFade.value = 1 - mtnHeavenK;
    mountains.visible = mtnHeavenK < 0.99 && !qh?.far; // Quang Học: dãy núi thật (quanghoc/farlands.js)
    if (mountains.visible) mountains.position.set(camera.position.x, -mtnHeavenK * 1400, camera.position.z);
    skyDistrictAAA.group.visible = !inHall?.cutaway && !camInHeaven;
    rocks.visible = !inHall?.cutaway && !camInHeaven;
    if (world.clouds) world.clouds.visible = !inHall?.cutaway && !camInHeaven && !qh?.far; // Quang Học: núi thật + sương thay biển mây rìa

    // làm mờ công trình che khuất khách
    headV.set(w.x, gy + 1.2, w.z);
    ray.set(camera.position, tmpV.copy(headV).sub(camera.position).normalize());
    const far = camera.position.distanceTo(headV);
    for (const g of fadeGroups) {
      const hit = ray.ray.intersectBox(g.userData.box, proj);
      const block = hit && camera.position.distanceTo(proj) < far - 0.5 && !g.userData.box.containsPoint(headV);
      const goalO = block ? 0.22 : 1;
      for (const m of g.userData.fadeMats) { m.opacity += (goalO - m.opacity) * Math.min(1, dt * 8); m.depthWrite = m.opacity > 0.95; }
    }

    if (courtVis) sect.update?.(t);
    if (tailor) { tailor.update(dt); const nearT = S.near?.id === 'tangy'; if (nearT && !tailor.greeted) { tailor.greeted = true; tailor.play('bow'); } if (!nearT) tailor.greeted = false; }
    // bark Bà T tư: chỉ khi khách đứng gần quầy (cùng cơ chế S.near của cúi chào/nhãn trạm)
    const barkMs = performance.now();
    tickBark(tangyBark, S.near?.id === 'tangy', barkMs, `${dayKey}:tangy`, 'tho_may');
    // bark Vân Cốc & Khổng (G3): hiện khi người chơi tới gần 8 m — pool persona
    // tương ứng (id trùng persona trong bark-pool.js), seed ngày + tên cùng múi
    // `${dayKey}:…` với hệ bark sẵn có; mixer vẫn chạy để tư thế đứng thở idle
    for (const hn of hermits) {
      if (hn.ch) { hn.ch.update(dt); if (hn.hold) hn.ch.hold(t); }
      tickBark(hn.bark, Math.hypot(w.x - hn.x, w.z - hn.z) < 8, barkMs, `${dayKey}:${hn.id}`, hn.id);
    }
    // tutorial Lão Tùng: người chơi mới (chưa từng nghe) tới gần Sơn Môn lần đầu → 3 câu
    // dẫn nhập tất định, mỗi câu 7 giây; hết trình tự đánh dấu localStorage để không nói lại
    if (lt.i >= 0 && lt.i < LT_TUT.length) {
      if (barkMs >= lt.until) {
        lt.i++; lt.until = barkMs + 7000;
        if (lt.i >= LT_TUT.length) { ltSeen = true; try { localStorage.setItem('huyenquan:gaccong', '1'); } catch (e) { /* kho bị khoá: lần tới sẽ nghe lại — chấp nhận */ } }
      }
    } else if (!ltSeen && Math.hypot(w.x - GATE_SM.x, w.z - GATE_SM.z) < 16) { lt.i = 0; lt.until = barkMs + 7000; }
    // [F6 audit] tutorial 3 câu × 7 giây ≈ 21 giây: chỉ tạo object bark MỚI khi
    // câu ĐỔI — `until` gắn cứng cùng lúc đổi câu nên giữa hai lần đổi không có
    // gì để cập nhật; hết trình tự thì trả về null đúng như trước.
    const ltText = lt.i >= 0 && lt.i < LT_TUT.length ? LT_TUT[lt.i] : null;
    if (ltText == null) lt.bark = null;
    else if (!lt.bark || lt.bark.text !== ltText) lt.bark = { text: ltText, until: lt.until };
    if (masterChar) { masterChar.update(dt); masterChar.seat('write', t); if (S.near?.id === 'thay' && !masterChar.greeted) { masterChar.greeted = true; masterChar.play('bow'); } if (S.near?.id !== 'thay') masterChar.greeted = false; }
    // thầy: viết, thỉnh thoảng ngẩng nhìn khách khi khách lại gần
    const mr = masterG.userData.rig;
    mr.arm.rotation.x = Math.sin(t * 2.2) * 0.08; mr.arm.rotation.y = Math.sin(t * 1.1) * 0.1;
    const look = S.near?.id === 'thay' ? 1 : 0;
    mr.head.rotation.x = look ? -0.05 : 0.22 + Math.sin(t * 0.7) * 0.03;
    mr.head.rotation.y = look ? Math.atan2(w.x - DAIS.x, w.z - DAIS.z) * 0.6 : Math.sin(t * 0.3) * 0.2;

    // la bàn: kim run nhẹ
    if (!reduced) compG.userData.needle.rotation.y = Math.sin(t * 0.9) * 0.12 + Math.sin(t * 3.1) * 0.02;
    // nến xăm
    if (xamG) {
      for (const f of xamG.userData.flames) f.scale.set(1, 0.85 + Math.sin(t * 13 + f.position.z * 7) * 0.15, 1);
      xamG.userData.candleLight.intensity = 1.8 + Math.sin(t * 11) * 0.3 + L.night * 2;
    }

    // nhang: hương chung của phòng (S.incense) + nén của mình khi chưa có máy chủ
    const I = incG.userData.incense;
    const inc = incenseState(S.state, now.getTime());
    I.group.visible = false;
    const incList = (S.incense || []).slice();
    if (inc.burning && !incList.some((e) => e.mine)) incList.push({ k: 0, at: S.state.incense.litAt, mine: true });
    const nearInc = Math.hypot(w.x - incG.position.x, w.z - incG.position.z) < 150;
    const nSticks = incense.update(incList, now.getTime(), t, nearInc);
    I.light.intensity = 0;
    if (nSticks) {
      smokeT -= dt;
      if (smokeT <= 0 && !reduced && !lowQuality) {
        smokeT = 0.09 / Math.min(4, 1 + Math.sqrt(nSticks / 3) * 0.6);
        const sm = smoke.find((x) => !x.s.visible), tip = incense.randomTip();
        // (fx-juice) pseudo-curl: mỗi sợi khói có pha riêng, drift tính theo độ cao đang bay (không random phẳng)
        if (sm && tip) { sm.s.position.copy(tip); sm.life = 0; sm.ph = Math.random() * 6.28; sm.s.visible = true; }
      }
    }
    for (const sm of smoke) {
      if (!sm.s.visible) continue;
      sm.life += dt;
      // (fx-juice) khói xoắn lên kiểu curl: vx/vz theo sin/cos của độ cao + pha — nhìn xoắn mà không cần noise lib
      sm.s.position.x += 0.12 * Math.sin(sm.s.position.y * 2.1 + (sm.ph || 0)) * dt + Math.sin(sm.life * 2 + (sm.ph || 0) * 3) * 0.004;
      sm.s.position.y += dt * 0.55;
      sm.s.position.z += 0.12 * Math.cos(sm.s.position.y * 1.7 + (sm.ph || 0) * 1.3) * dt;
      sm.s.scale.setScalar(0.12 + sm.life * 0.28);
      sm.s.material.opacity = Math.max(0, 0.5 * (1 - sm.life / 3.2));
      if (sm.life > 3.2) sm.s.visible = false;
    }

    // hồ: gợn nước + đèn hoa đăng của khách
    if (!reduced) updateLotus(w.x, w.z, t, dt); // hồ sen trong tầm: lá dập dềnh, hoa đung đưa, cá bơi
    const B = pondG.userData.bounds;
    pondG.userData.lanterns.forEach((Lt, i) => {
      Lt.visible = i < Math.min(6, S.todayLanterns.length);
      if (!Lt.visible) return;
      const span = B.x1 - B.x0;
      Lt.position.set(B.x0 + ((t * 0.18 + i * 2.1) % span), 0.14 + Math.sin(t * 1.3 + i) * 0.02, B.z0 + (B.z1 - B.z0) * (0.5 + 0.4 * Math.sin(t * 0.21 + i * 1.7)));
      Lt.rotation.y = t * 0.2 + i;
    });

    // lịch đổi theo ngày
    const key = `${now.getFullYear()}-${now.getMonth()}-${now.getDate()}-${S.dayGanZhi}`;
    if (key !== calKey) { calKey = key; cal.draw({ day: now.getDate(), month: now.getMonth() + 1, year: now.getFullYear(), lunar: S.lunarText, gz: S.dayGanZhi }); }

    // trà, cây, mở khoá
    if (S.teaColor) for (const c of teaG.userData.cups || []) c.material.color.set(S.teaColor);
    const bloom = !!S.peachBloom;
    if (trees.length && trees[0].userData.bloom !== bloom) for (const tr of trees) { tr.userData.bloom = bloom; tr.userData.crown.traverse((o) => { if (o.isMesh) o.material = bloom ? mats.blossom : mats.leaf; }); }
    petals.visible = courtVis && bloom && !lowQuality && !reduced;
    extraLanterns.visible = courtVis && !!S.lanterns;
    craneG.visible = courtVis && !!S.crane;

    // Thiên Bàn
    const R = tb.userData.rings;
    if (!reduced) { R[0].rotation.z = t * 0.03; R[1].rotation.z = -t * 0.05; R[2].rotation.z = t * 0.08; tb.userData.core.rotation.z = -t * 0.02; }
    if (celebrate > 0) {
      celebrate -= dt;
      const k = Math.min(1, celebrate / 1.5);
      for (const r of R) r.material.color.copy(baseRing).lerp(celebColor, k);
      tb.userData.rim.emissiveIntensity = 0.6 + 2 * k;
    }

    // đèn trời, đá trôi, mây (dùng scratch module-level, không cấp phát mới mỗi khung)
    for (let i = 0; i < SLN; i++) {
      const d = slData[i];
      if (!reduced) { d.y += d.v * dt; d.a += d.w * dt; if (d.y > 34) d.y = -14; }
      VS1.set(Math.cos(d.a) * d.r, d.y, Math.sin(d.a) * d.r); VS2.setScalar(d.s);
      MT4.compose(VS1, QT4, VS2); skyLanterns.setMatrixAt(i, MT4);
    }
    skyLanterns.instanceMatrix.needsUpdate = true;
    // đèn hoa đăng (Hồ Sen): chầm chậm trôi ra giữa hồ 0,3 m/s + bấp bềnh; nến rực dần khi tối
    waterLanterns.count = wlnData.length;
    if (wlnData.length) {
      wlnMat.emissiveIntensity = 0.4 + 1.3 * L.night;
      for (let i = 0; i < wlnData.length; i++) {
        const W = wlnData[i];
        const dx = W.tx - W.x, dz = W.tz - W.z, dd = Math.hypot(dx, dz);
        if (dd > 0.04) { const v = Math.min(dd, dt * 0.3); W.x += (dx / dd) * v; W.z += (dz / dd) * v; } // đến nơi thì nán lại
        MT4.compose(VS1.set(W.x, POND_LEVEL + 0.015 + 0.028 * Math.sin(t * 1.6 + W.ph), W.z), QT4, VS2.setScalar(1));
        waterLanterns.setMatrixAt(i, MT4);
      }
      waterLanterns.instanceMatrix.needsUpdate = true;
    }
    if (!reduced) {
      rocks.children.forEach((r, i) => { r.position.y += Math.sin(t * 0.4 + r.userData.bob) * dt * 0.15; r.rotation.y += dt * 0.02 * (i % 2 ? 1 : -1); });
    }

    // hạt
    if (courtVis && !reduced && !lowQuality) {
      const animate = (pts, fn) => { const a = pts.geometry.attributes.position; for (let i = 0; i < a.count; i++) fn(a, i, pts.userData.seed[i]); a.needsUpdate = true; };
      animate(dust, (a, i, s) => { a.setY(i, a.getY(i) + dt * 0.08); a.setX(i, a.getX(i) + Math.sin(t * 0.3 + s) * dt * 0.1); if (a.getY(i) > 6) a.setY(i, 0.3); });
      if (flies.material.opacity > 0.01) animate(flies, (a, i, s) => { a.setX(i, a.getX(i) + Math.sin(t * 0.8 + s) * dt * 0.5); a.setZ(i, a.getZ(i) + Math.cos(t * 0.7 + s * 1.3) * dt * 0.5); a.setY(i, 0.6 + Math.abs(Math.sin(t * 0.5 + s)) * 2.2); });
      if (petals.visible) animate(petals, (a, i, s) => {
        let y = a.getY(i) - dt * 0.35; if (y < 0.05) y = 3.8;
        a.setY(i, y); a.setX(i, a.getX(i) + Math.sin(t + s) * dt * 0.25);
      });
    }
    dust.visible = courtVis && !lowQuality;
    flies.visible = courtVis && flies.material.opacity > 0.01;
    petals.position.set(-31, 0, 34); // cánh hoa rơi dưới cây anh đào sân Tây (courtTreeList[0])

    // khách hỏi việc: đổi màu áo theo khách trong ngày, nhìn về phía người chơi khi lại gần
    for (const cn of caseNpcs) {
      const info = (S.cases || []).find((c) => c.id === cn.id);
      if (!info) { cn.g.visible = false; continue; }
      cn.g.visible = courtVis;
      const appKey = `${info.npc.key}|${info.npc.gender}|${info.npc.age}|${info.npc.job || ''}`;
      if (cn.robe !== appKey) {
        if (cn.av) cn.g.remove(cn.av);
        cn.av = MD.avatar(ROBE[info.npc.robe] || ROBE.土, { hat: info.npc.gender === 'nam' });
        cn.av.traverse((o) => { if (o.isMesh) o.castShadow = true; });
        cn.g.add(cn.av); cn.robe = appKey;
        const app = buildCaseClientAppearance(info.npc, caseNpcs.indexOf(cn));
        const seq = (cn._spawnSeq = (cn._spawnSeq || 0) + 1);
        if (cn.ch) { cn.g.remove(cn.ch.obj); cn.ch.dispose(); cn.ch = null; }
        createCharacter(app.look, { height: app.height, tint: app.tint, build: app.build, gear: app.gear }).then((ch) => {
          if (!ch) return;
          if (cn._spawnSeq !== seq) { ch.dispose(); return; }
          cn.ch = ch; cn.g.add(ch.obj); cn.av.visible = false;
        });
      }
      MD.poseAvatar(cn.av, { walk: 0, phase: 0, sitting: false, idle: t + cn.g.position.x });
      if (cn.ch) {
        cn.ch.update(dt);
        const near2 = Math.hypot(w.x - cn.g.position.x, w.z - cn.g.position.z) < 6;
        if (near2 && !cn.waved) { cn.waved = true; cn.ch.play(cn.ch.has('wave') ? 'wave' : 'bow'); }
        if (!near2) cn.waved = false;
      }
      const dxp = w.x - cn.g.position.x, dzp = w.z - cn.g.position.z;
      const lookGoal = Math.hypot(dxp, dzp) < 6 ? Math.atan2(dxp, dzp) : 0;
      cn.av.rotation.y += (((lookGoal - cn.av.rotation.y + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI) * Math.min(1, dt * 4);
      if (cn.ch) cn.ch.obj.rotation.y = cn.av.rotation.y;
      // bark khách ❓ (chưa giải — nhóm khách AI-light mục 14): hiện khi người chơi lại gần
      // (bán kính 6 m, cùng cơ chế wave/bow phía trên). [F3] Pool theo npc.topic của chính
      // khách (xem khachPoolOf phía trên) — không còn khe chẵn/lẻ; topic không khớp pool
      // nào → khách im lặng thay vì nói điều trái án mình. Seed = chính hạt giống
      // ngày·khe·pid của main.js (info.npc.key) → cùng khách hôm nay ra cùng câu trên máy
      // chủ nhân của nó; bark KHÔNG rời máy này (mục 13 Quyết 3).
      const khachPool = khachPoolOf(info.npc.topic);
      tickBark(cn.bark, !!khachPool && !info.done && Math.hypot(w.x - cn.g.position.x, w.z - cn.g.position.z) < 6, barkMs, info.npc.key, khachPool);
      cn.marker.visible = !info.done; cn.ring.visible = !info.done;
      if (!info.done && !reduced) { cn.marker.rotation.y = t * 1.6; cn.marker.position.y = 2.75 + Math.sin(t * 2 + cn.g.position.x) * 0.08; }
      const lb = labels.find((l) => l.id === cn.id);
      if (lb) { const txt = `${info.npc.call} ${info.done ? '✓' : '❓'}`; if (lb.el.textContent !== txt) lb.el.textContent = txt; }
    }
    if (!reduced) for (const d of deskMarks) { d.marker.rotation.y = t * 1.6; d.marker.position.y = 2.9 + Math.sin(t * 2) * 0.1; }

    // người chơi khác
    // NPC đứng yên → vòng chặn cho người chơi (không đi xuyên / đứng chồng lên NPC)
    const actors = [];
    for (const hn of hermits) actors.push({ x: hn.x, z: hn.z, y: hn.ch ? hn.ch.obj.position.y : hn.gy, r: 0.35 });
    if (tailor) actors.push({ x: tailor.obj.position.x, z: tailor.obj.position.z, y: tailor.obj.position.y, r: 0.35 });
    for (const cn of caseNpcs) if (cn.g.visible) actors.push({ x: cn.g.position.x, z: cn.g.position.z, y: cn.g.position.y, r: 0.35 });
    for (const a of citizens.update(dt, t, w, barkMs, dayKey)) actors.push({ ...a, y: a.y ?? (platformTop(a.x, a.z) ?? T.heightAt(a.x, a.z)) });
    for (const fn of extraActorProviders.values()) {
      try {
        const extraList = fn?.() || [];
        for (const a of extraList) {
          if (a && Number.isFinite(a.x) && Number.isFinite(a.z)) {
            actors.push({
              x: a.x,
              z: a.z,
              y: Number.isFinite(a.y) ? a.y : (platformTop(a.x, a.z) ?? T.heightAt(a.x, a.z)),
              r: Number.isFinite(a.r) ? a.r : 0.55,
            });
          }
        }
      } catch (e) { /* ignore provider error */ }
    }
    setActors(actors);
    // người chơi khác: tách nhẹ khi đứng sát nhau / sát mình / sát NPC (chỉ phần hiển thị — vị trí mạng giữ nguyên)
    // → hết cảnh nhiều nhân vật đứng chồng một chỗ ở cùng một trạm
    const occupied = [{ x: w.x, z: w.z }, ...actors];
    const seen = new Set();
    for (const o of S.others || []) {
      seen.add(o.id);
      const r = remoteEntry(o);
      const ow = MD.toWorld(o.x, o.y);
      const sitting = !!o.s;
      const sitChairR = o.s === 2;
      // xa (> 90 m, trễ tới 80 m): thay nhân vật có xương bằng hình rút gọn (một mesh tĩnh) — phòng 60 người không phải
      // chạy da / xương cho người chỉ cao vài điểm ảnh
      const dcam = camera.position.distanceTo(r.grp.position);
      if (dcam > 90) r.lite = true; else if (dcam < 80) r.lite = false;
      const useCh = r.ch && !r.lite;
      r.walk.visible = !sitting && !useCh; r.sit.visible = sitting && !useCh;
      if (r.ch) r.ch.obj.visible = useCh;
      if (useCh) {
        const close = dcam < 60;
        r.ch.setBase((o.w === 4 || sitChairR) && r.ch.has('sit') ? 'sit' : !sitting && o.moving ? 'run' : 'idle');
        if (o.bubble && o.bubble !== r.lastBub) { r.lastBub = o.bubble; if (o.bubble.text === '🙇' || o.bubble.text === '🙏') r.ch.play('bow'); else if (o.bubble.text === '👋') r.ch.play('wave'); }
        if (close) {
          r.ch.update(dt);
          if (sitChairR) r.ch.seat('chair', t, 0.45);
          else if (sitting) r.ch.seat('calm', t);
          else r.ch.unseat();
        } else if (r.lastSitMode !== (o.s || 0)) {
          r.lastSitMode = o.s || 0;
          r.ch.update(0.05);
          if (!sitting) r.ch.unseat();
        }
        const oc = decodeCos(o.cos || ''); // decode MỘT lần cho cả đồ cầm tay + trang bị + hào quang
        if (close && oc.hand && !sitting && !o.moving) r.ch.hold(t);
        // trang bị người khác (Tàng Y Các): phụ kiện + hào quang skin + ngự vật khi bay — chỉ khi ở gần;
        // cùng luật mặc định hero 'wow' (charPlan §3.4): chưa đội mũ → trâm ngọc — mọi máy vẽ như nhau
        r.outfit.set({ head: oc.head || 'bun_ngoc', back: oc.back, hand: sitting ? null : oc.hand });
        r.outfit.update(r.ch, r.heading, t, { night: L.night, visible: close });
        // hào quang / vệt / ngự vật người khác: dựng MỘT LẦN mỗi người (chỉ dựng lại khi đổi skin),
        // bật/tắt theo khoảng cách với hysteresis 60/75 m — hết churn dựng/hủy quanh ngưỡng 60 m
        const hasFx = !!(oc.aura || oc.trail || (o.a || 0) > 0.5);
        const fk = `${o.robe}|${oc.aura || ''}|${oc.trail || ''}|${oc.mount || ''}`;
        if (hasFx && fk !== r.fxKey) {
          if (r.fx) { scene.remove(r.fx.obj); scene.remove(r.fx.trail); r.fx.dispose(); r.fx = null; }
          r.fx = createGiatri(o.robe, { aura: oc.aura, trail: oc.trail, mount: oc.mount });
          r.fx.set([]); r.fx.obj.visible = r.fx.trail.visible = false;
          scene.add(r.fx.obj); scene.add(r.fx.trail);
          r.fxKey = fk;
        }
        if (r.fx) {
          const dc = camera.position.distanceTo(r.grp.position);
          if (dc < 60) r.fxNear = true; else if (dc > 75) r.fxNear = false; // vùng 60–75 m giữ nguyên trạng thái
          const show = hasFx && r.fxNear;
          r.fx.obj.visible = r.fx.trail.visible = show;
          if (show) { r.fx.obj.position.copy(r.grp.position); r.fx.obj.rotation.y = r.heading; r.fx.update(dt, t, { moving: !!o.moving, flying: (o.a || 0) > 0.5, world: r.grp.position }); }
        }
        const fc = `hq-label hq-name hq-other${oc.frame ? ` hq-frame-${oc.frame}` : ''}`;
        if (r.label.className !== fc) r.label.className = fc;
      }
      if (!r.sep) r.sep = { x: 0, z: 0 };
      let px = 0, pz = 0;
      if (!sitting && !(o.a > 0.5)) {
        for (const q of occupied) {
          const ddx = ow.x + r.sep.x - q.x, ddz = ow.z + r.sep.z - q.z, d = Math.hypot(ddx, ddz), need = 0.85;
          if (d < need) { const k = (need - d) / need, a = d > 1e-3 ? 1 / d : 0; const ang = String(o.id).length * 2.39 + String(o.id).charCodeAt(0); px += (a ? ddx * a : Math.cos(ang)) * k; pz += (a ? ddz * a : Math.sin(ang)) * k; }
        }
      }
      const gx = r.sep.x + px * 0.6, gz = r.sep.z + pz * 0.6, lim = Math.hypot(gx, gz);
      const cap = lim > 1.2 ? 1.2 / lim : 1;
      const tx = gx * cap, tz = gz * cap;
      if (!blockedByBuilding(ow.x + tx, ow.z + tz)) { r.sep.x += (tx - r.sep.x) * Math.min(1, dt * 6); r.sep.z += (tz - r.sep.z) * Math.min(1, dt * 6); }
      if (o.moving && !px && !pz) { r.sep.x *= 1 - Math.min(1, dt * 2); r.sep.z *= 1 - Math.min(1, dt * 2); } // đang đi thì nhả dần về đúng vị trí
      const sx = ow.x + r.sep.x, sz = ow.z + r.sep.z;
      occupied.push({ x: sx, z: sz });
      // người khác đang bơi: nổi theo mặt sóng ở máy mình (cùng hàm water.js) — gói mv không mang cao độ âm
      // người khác trên thuyền: dựng thuyền đúng loại dưới chân, nổi theo sóng
      if (o.w === 4) { const rid = ['lua', 'ngua', 'xengua'][o.b || 0] || 'ngua'; if (r.mountId !== rid && !r.mountBusy) { if (r.mount) scene.remove(r.mount); r.mount = null; r.mountId = rid; r.mountBusy = true; mountTemplate(rid).then((m) => { r.mountBusy = false; if (m && r.mountId === rid && remotes.has(o.id)) { r.mount = m; scene.add(m); } }); } }
      else if (r.mount) { scene.remove(r.mount); r.mount = null; r.mountId = null; }
      if (o.w === 3) { const want = String(o.b || 0); if (!r.boat || r.boat.userData.idx !== want) { if (r.boat) scene.remove(r.boat); r.boat = makeBoatByIdx(o.b || 0); r.boat.userData.idx = want; scene.add(r.boat); } r.boat.visible = true; }
      else if (r.boat) r.boat.visible = false;
      const by = o.w === 3 && r.boat ? floatBoat(r.boat, sx, sz, o.h || 0) + (r.boat.userData.type === 'buom' ? 1.1 : r.boat.userData.type === 'hoa' ? 0.5 : 0.3) : null;
      const wy = o.w === 2 ? MO.waterLevelAt(sx, sz) : null;
      const wwY = o.w === 5 ? MO.waterLevelAt(sx, sz) : null; // người khác đạp nước: đứng trên mặt sóng (P14)
      r.swimK = (r.swimK || 0) + ((o.w === 2 ? (o.moving ? 1 : 0.25) : 0) - (r.swimK || 0)) * Math.min(1, dt * 4);
      // §5.4 + sửa 2026-11-14: ay = cao độ TUYỆT ĐỐI y3 của người gửi — «a» tương đối (kẹp ≤ 420)
      // cộng vào probe terrain không bao giờ chạm nền đảo bay (bot 455, terrain dưới đảo < 34 m)
      // nên người đứng trên đảo bị vẽ xuống đất, người bay trên đảo lệch ~400 m. Máy gửi cũ
      // (ay null) giữ nguyên đường probe cũ theo «a».
      const gyRemote = o.ay != null ? o.ay : world.groundY(sx, sz, T.heightAt(sx, sz) + (o.a || 0) + 0.5) + (o.a || 0);
      r.grp.position.set(sx, by ?? (wwY != null ? wwY + 0.02 : wy != null ? wy - MO.FLOAT + r.swimK * 0.72 : gyRemote) + (sitting || o.w ? 0 : (o.moving && !reduced ? Math.abs(Math.sin(t * 9.5 + ow.x)) * 0.07 : 0)), sz);
      r.grp.rotation.order = 'YXZ'; r.grp.rotation.x = r.swimK * 1.25;
      const goalH = o.h || 0;
      if (sitting) {
        r.heading = goalH;
      } else {
        const dh2 = ((goalH - r.heading + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
        r.heading += dh2 * Math.min(1, dt * 8);
      }
      r.grp.rotation.y = r.heading;
      if (r.mount) { r.mount.position.set(sx, r.grp.position.y, sz); r.mount.rotation.y = r.heading; r.grp.position.y += MOUNT[r.mountId]?.saddle || 1; }
      r.data = o;
    }
    for (const id of [...remotes.keys()]) if (!seen.has(id)) dropRemote(id);

    // vòng đích
    if (S.target && !p.sitting) { const tw = MD.toWorld(S.target.x, S.target.y); targetRing.position.set(tw.x, world.groundY(tw.x, tw.z, T.heightAt(tw.x, tw.z) + 1) + 0.03, tw.z); targetRing.visible = true; targetRing.scale.setScalar(1 + Math.sin(t * 6) * 0.1); }
    else targetRing.visible = false;

    {
      const p0 = renderer.info.programs.length, t0 = renderer.info.memory.textures, a = performance.now();
      qh?.frame({ x: w.x, y: headV.y - 1.2, z: w.z, t, dt, hero: headV, room: lightRoom, floor: gy, stand: !p.flying, alt: p.flying ? avState.alt : 0 });
      if (composer) composer.render(); else if (qh) qh.veThang(); else renderer.render(scene, camera); // KHÔNG đổi giữa composer ↔ vẽ thẳng lúc chơi: đổi đường vẽ = biên dịch lại mọi shader
      const d = performance.now() - a, dp = renderer.info.programs.length - p0, dt2 = renderer.info.memory.textures - t0;
      lastRenderMs = d;
      record(dp ? `render:+${dp} shader ${renderer.info.programs.slice(-dp).map((q) => `${q.name}:${q.cacheKey.split(',').slice(-4, -2).join('/')}`).join(' ')}` : dt2 > 0 ? `render:+${dt2} tex` : 'render', d); // __perf.top(): khung chậm do biên dịch shader / đẩy texture
    }

    // nhãn HTML
    const rw = canvas.clientWidth, rh = canvas.clientHeight;
    // nhãn gian: chỉ trong tầm ~70 m, và không «xuyên tường» — đứng ngoài sân Sơn Môn thì không
    // thấy nhãn các gian bên trong (và ngược lại) trừ khi đã sát (≤ 28 m)
    const meIn = inCourt(w.x, w.z);
    for (const lb of labels) {
      proj.copy(lb.pos).project(camera);
      const dl = Math.hypot(lb.pos.x - w.x, lb.pos.z - w.z);
      const vis = proj.z < 1 && Math.abs(proj.x) < 1.15 && Math.abs(proj.y) < 1.15 && dl < 70 && (dl < 28 || inCourt(lb.pos.x, lb.pos.z) === meIn);
      lb.el.style.display = vis ? '' : 'none';
      if (!vis) continue;
      const near = S.near?.id === lb.id;
      const dist = camera.position.distanceTo(lb.pos);
      lb.el.style.transform = `translate(-50%,-100%) translate(${(proj.x * 0.5 + 0.5) * rw}px,${(-proj.y * 0.5 + 0.5) * rh}px)`;
      lb.el.style.opacity = near ? 1 : Math.max(0.35, Math.min(0.9, 1.4 - dist / 30));
      lb.el.classList.toggle('near', near);
    }
    const sitTagY = p.sitting ? (sitChair ? 2.0 : 1.75) : 2.45;
    proj.set(w.x, gy + sitTagY, w.z).project(camera);
    syncOverheadNameTag(nameTag, p.name || '', p.title && p.showTitle !== false ? p.title : '', p.titleRarity || 0, p.titleIcon || '');
    if (nameTag.dataset.frame !== (cos.frame || '')) { nameTag.dataset.frame = cos.frame || ''; nameTag.className = `hq-label hq-name${cos.frame ? ` hq-frame-${cos.frame}` : ''}`; }
    nameTag.classList.toggle('gold', !!p.gold);
    nameTag.style.transform = `translate(-50%,-100%) translate(${(proj.x * 0.5 + 0.5) * rw}px,${(-proj.y * 0.5 + 0.5) * rh}px)`;
    const place = (el, x, y, z, dy = 0) => {
      proj.set(x, y, z).project(camera);
      const vis = proj.z < 1 && Math.abs(proj.x) < 1.1 && Math.abs(proj.y) < 1.1;
      el.style.display = vis ? '' : 'none';
      if (vis) el.style.transform = `translate(-50%,-100%) translate(${(proj.x * 0.5 + 0.5) * rw}px,${(-proj.y * 0.5 + 0.5) * rh + dy}px)`;
      return vis;
    };
    const nowMs = performance.now();
    const showBubble = (el, b, x, y, z, dy = -22) => {
      const on = b && nowMs < b.until;
      el.hidden = !on;
      if (on) { if (el.textContent !== b.text) el.textContent = b.text; place(el, x, y, z, dy); qh?.nguoi?.noiO(b, x, z); }
    };
    showBubble(selfBub, S.selfBubble, w.x, gy + sitTagY, w.z, nameTag._hqHasBadge ? -44 : -22);
    showBubble(masterBub, S.masterBubble, DAIS.x, DAIS.y + 2.6, DAIS.z);
    // bark NPC cục bộ (không qua /ws — mục 13): Bà T tư tại quầy, Lão Tùng tại cổng, khách ❓ từng khe
    showBubble(tailorBub, tangyBark.bark, TANGY.x + 1.2, 2.8, TANGY.z - 1.2);
    showBubble(gateBub, lt.bark, GATE_SM.x, 5.6, GATE_SM.z - 0.8);
    for (const cn of caseNpcs) showBubble(cn.bub, cn.g.visible ? cn.bark.bark : null, cn.g.position.x, 3.3, cn.g.position.z); // trên nhãn ❓ (y≈2.9)
    for (const hn of hermits) showBubble(hn.bub, hn.bark.bark, hn.x, hn.gy + 2.9, hn.z); // dưới nhãn tên (y≈3,3) — đúng khuôn bark NPC cục bộ
    citizens.ui(w, place, showBubble);
    for (const r of remotes.values()) {
      const o = r.data; if (!o) continue;
      const ow = MD.toWorld(o.x, o.y);
      const near = camera.position.distanceTo(r.grp.position) < 24;
      const hy = (o.ay != null ? o.ay : world.groundY(ow.x, ow.z, T.heightAt(ow.x, ow.z) + (o.a || 0) + 0.5) + (o.a || 0)) + (o.s === 2 ? 2.0 : o.s ? 1.75 : 2.45); // §5.4 :1410 — nhãn tên theo cao độ gói mv (ay tuyệt đối khi có — cùng sửa avatar ở trên)
      if (near) { if (r._tIn !== o.title || r._tDv !== FEATURES.divination) { r._tIn = o.title; r._tDv = FEATURES.divination; r._tSafe = displayPeerTitle(o.title, FEATURES.divination); } syncOverheadNameTag(r.label, o.name || '', r._tSafe, 0, ''); place(r.label, ow.x, hy, ow.z); } else r.label.style.display = 'none';
      showBubble(r.bub, near ? o.bubble : null, ow.x, hy, ow.z, r.label._hqHasBadge ? -44 : -22);
    }

    // tự hạ chất lượng nếu chậm
    // bỏ qua giai đoạn nạp (khung giật do dựng kết cấu / nạp mô hình) và các khung giật đơn lẻ
    // người chơi đã tự chọn mức chất lượng (localStorage «huyenquan:quality») → không tự hạ
    if (firstT == null) firstT = t;
    /* bỏ khung giật đơn lẻ (> 1 s) — KHÔNG bỏ khung chậm thường xuyên: máy rất yếu (2–4 fps) trước đây không bao giờ được hạ */
    /* đo bằng đồng hồ THẬT: dt từ vòng lặp đã bị kẹp ≤ 0,05 s (vật lý) nên máy 3 fps vẫn «đo» ra 20 fps, không bao giờ được hạ */
    const realNow = performance.now(), rdt = lastReal ? (realNow - lastReal) / 1000 : 0; lastReal = realNow;
    // vừa dịch chuyển (xe, menu Địa điểm, thăng thiên…): 15 s đầu đang nạp vùng mới — khung chậm KHÔNG tính là máy yếu
    // (bản live 2026-11-12: nạp vùng sau dịch chuyển < 12 fps một cửa sổ 3 s → tự tải lại trang về màn cổng giữa chừng)
    if (jumpX != null && Math.hypot(w.x - jumpX, w.z - jumpZ) > 50) { quietUntil = realNow + 15000; fpsAcc = fpsN = fpsT = 0; }
    jumpX = w.x; jumpZ = w.z;
    if (t - firstT > 8 && realNow > quietUntil && rdt > 0 && rdt < 1) { fpsAcc += rdt; fpsN++; fpsT += rdt; }
    if (fpsT > 3) {
      const fps = fpsN / fpsAcc;
      if (fps >= 12) slowRuns = 0;
      // SMAA (chỉ high có smaaPass) theo fps cửa sổ 3 s: bật khi > 50, tắt khi < 42 hoặc đã hạ bậc
      if (smaaPass) {
        if (!smaaPass.enabled && fps > 50 && degrade === 0) smaaPass.enabled = true;
        else if (smaaPass.enabled && (fps < 42 || degrade >= 1)) smaaPass.enabled = false;
      }
      // hạ theo bậc — bóng đổ giữ tới cùng (tắt bóng làm cả cảnh phẳng, «giả» hẳn):
      // bậc 1: độ phân giải 1×, tắt bloom/hạt bụi, cỏ còn ½, bóng 1024 · bậc 2: tắt bóng
      if (qualityForced) { /* người chơi chọn mức đồ hoạ: không tự hạ bậc (chỉ độ phân giải động ở mức thấp, dưới đây) */ }
      else if (fps < 35 && degrade === 0) {
        degrade = 1; lowQuality = true; renderer.setPixelRatio(softGl ? 0.5 : 1); composer?.setPixelRatio(renderer.getPixelRatio()); if (bloomPass) bloomPass.enabled = false; if (smaaPass) smaaPass.enabled = false;
        world.grass?.setDensity(0.5); qh?.haBac(1);
        if (sun.shadow.mapSize.x > 1024) { sun.shadow.mapSize.set(1024, 1024); sun.shadow.map?.dispose(); sun.shadow.map = null; }
      } else if (fps < 24 && degrade === 1) {
        // KHÔNG tắt shadowMap (tắt = biên dịch lại mọi shader, đứng hình 1–2 s): giữ bóng nhưng chỉ vẽ lại bản đồ bóng thưa
        degrade = 2; renderer.shadowMap.autoUpdate = false;
      } else if (fps < 12 && degrade === 2 && quality !== 'low' && ++slowRuns >= 2) { // hai cửa sổ liền (6 s) mới tải lại
        // vẫn quá chậm: tải lại ở mức THẤP (ít nhà chi tiết, tầm nhìn ngắn) — một lần, người chơi được báo khi vào lại
        // KHÔNG tự tải lại nữa (người chơi bị đá về màn cổng giữa chừng — bản live 2026-11-12): hỏi bằng dải báo, đồng ý mới tải lại
        degrade = 3; console.warn(`[huyenquan] fps ${fps.toFixed(1)} hai cửa sổ liền — đề nghị chuyển mức thấp`); suggestLow(fps);
      }
      // ĐỘ PHÂN GIẢI ĐỘNG (sau bậc 1): đích ~40 fps — fps < 36 → bớt 10 % tỉ lệ điểm ảnh (sàn 0,7; mức thấp 0,6); fps > 52 → nâng lại
      // (tối đa 1). Trước đây ngưỡng 27 / 48 nên game đứng yên ở 27–35 fps («chưa mượt» — người chơi 2026-11-12). Đo sân Sơn Môn:
      // nghẽn ở khâu tô điểm ảnh (tỉ lệ 0,6 → +48 % fps). Mỗi cửa sổ đo 3 s một bước — không nhấp nháy (docs/DOHOA-MANIFEST.md)
      if ((degrade >= 1 || quality === 'low') && !softGl) {
        lowQuality = true;
        const prev = dynPR, floor = quality === 'low' ? 0.6 : 0.7;
        if (fps < 36 && dynPR > floor) dynPR = Math.max(floor, Math.round(dynPR * 0.9 * 100) / 100);
        else if (fps > 52 && dynPR < 1) dynPR = Math.min(1, Math.round((dynPR / 0.9) * 100) / 100);
        if (dynPR !== prev) { renderer.setPixelRatio(dynPR); composer?.setPixelRatio(dynPR); }
      }
      fpsAcc = 0; fpsN = 0; fpsT = 0;
    }
  }

  // --- hâm nóng: shader biên dịch song song (KHR_parallel_shader_compile), texture đẩy lên GPU
  // từng cái một mỗi khung — mô hình nạp giữa lúc chơi không làm khựng khung hình
  const nextFrame = () => new Promise((r) => requestAnimationFrame(() => r()));
  const TEX_KEYS = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'aoMap', 'alphaMap'];
  const uploaded = new WeakSet();
  async function uploadTextures(root, budgetMs = 6) {
    const list = [];
    root.traverse((o) => { if (!o.material) return; for (const m of [].concat(o.material)) for (const k of TEX_KEYS) { const t = m[k]; if (t && !uploaded.has(t)) { uploaded.add(t); list.push(t); } } });
    let t0 = performance.now();
    for (const t of list) {
      renderer.initTexture(t);
      if (performance.now() - t0 > budgetMs) { await nextFrame(); t0 = performance.now(); }
    }
  }
  /**
   * BIÊN DỊCH TRƯỚC ĐÚNG BIẾN THỂ SẼ VẼ (docs/TRE-DICH-CHUYEN-MANIFEST.md §4e). Hai lỗi đo được 2026-11-20 (travel-probe DIAG):
   *  1 · khoá chương trình phụ thuộc đích vẽ: vẽ thật qua EffectComposer (RenderPass → render target: không tone mapping,
   *      đầu ra tuyến tính) còn compile() chạy với đích = màn hình (ACES + sRGB) → mọi bản làm nóng là BIẾN THỂ SAI, bản
   *      dùng thật vẫn biên dịch đồng bộ lúc vẽ. Nay đặt đích = bộ đệm của composer trong phần đồng bộ của compileAsync.
   *  2 · compile() chỉ duyệt vật đang hiện → bật tạm vật ẩn (bậc chi tiết chưa tới, thân bậc vừa, nhân bản chờ cắt, cây).
   */
  //  3 · BIẾN THỂ BÓNG (§4f): compile() không biên dịch chương trình lượt bóng. WebGLShadowMap.getDepthMaterial dùng
  //      object.customDepthMaterial (cây gió …) hoặc MeshDepthMaterial(RGBA) chung, rồi gán side = shadowSide[material.side]
  //      (đảo trước / sau), map / alphaMap / alphaTest / displacement của vật liệu gốc → dựng lưới thay thế mang đúng vật
  //      liệu bóng đó (cùng hình học, cùng cờ nhân bản) và biên dịch chung, đích là render target tuyến tính như bản đồ bóng.
  const SHADOW_SIDE = { [THREE.FrontSide]: THREE.BackSide, [THREE.BackSide]: THREE.FrontSide, [THREE.DoubleSide]: THREE.DoubleSide };
  const depthRT = new THREE.WebGLRenderTarget(1, 1);
  // three vẽ bóng đổ với cảnh RỖNG (scene = null) nên khoá chương trình không có sương. Hâm nóng bằng cảnh thật (có sương) là ra khoá khác: tới 24/12 mọi chương trình bóng gửi trước đều bỏ phí, khung nháp vẫn đứng biên dịch lại từng cái.
  let caKhongSuong = null; const khongSuong = (s) => (caKhongSuong && Object.getPrototypeOf(caKhongSuong) === s ? caKhongSuong : (caKhongSuong = Object.create(s, { fog: { value: null } })));
  // (đợt 2 TỐC ĐỘ VÀO GAME — 26/11) nhận danh sách vật cần hâm nóng bóng (trước đây duyệt cả cảnh mỗi lần)
  function depthProxies(list) {
    const g = new THREE.Group();
    for (const o of list) {
      if (!o.isMesh || (!o.castShadow && !o.customDepthMaterial) || (o.isSkinnedMesh && !QH_ON) || !o.geometry) continue; // cây: bậc gần bật đổ bóng lúc chạy — vẫn có customDepthMaterial sẵn
      for (const m of [].concat(o.material)) {
        if (!m) continue;
        const d = o.customDepthMaterial || new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
        d.side = m.shadowSide !== null && m.shadowSide !== undefined ? m.shadowSide : SHADOW_SIDE[m.side];
        d.map = m.map || null; d.alphaMap = m.alphaMap || null; d.alphaTest = m.alphaTest || 0;
        d.displacementMap = m.displacementMap || null; d.displacementScale = m.displacementScale ?? 1;
        const px = o.isInstancedMesh ? new THREE.InstancedMesh(o.geometry, d, 1) : o.isSkinnedMesh ? new THREE.SkinnedMesh(o.geometry, d) : new THREE.Mesh(o.geometry, d); // người, thú: trước đây bỏ qua nên lần đổ bóng đầu của mỗi loại đứng chờ 70 ms
        if (o.isInstancedMesh) px.instanceColor = o.instanceColor;
        px.castShadow = true; px.receiveShadow = o.receiveShadow; px.matrixWorld.copy(o.matrixWorld); px.matrixAutoUpdate = false;
        g.add(px);
      }
    }
    return g;
  }
  // HÂM NÓNG LẦN NỢI (đợt 2 tốc độ vào game — 26/11): main.js sau 10 khung gọi warmScene() cho cả cảnh để bắt vật dựng lười
  // (nhân vật, phụ kiện…). Trước đây lượt hai đi lại MỌI vật: mỗi vật đã biên dịch vẫn tốn getParameters + tra khoá chương trình
  // (~1 ms/vật → 2–3 s trên máy tính, đo output/flora-char-2026-11-25/load2/). Lượt đó giờ chỉ đi qua vật CHƯA biên dịch /
  // vừa đổi (vật liệu, hình học, cờ bóng, vật liệu bóng riêng). Đèn vẫn lấy từ cảnh thật (targetScene) nên chương trình sinh ra
  // đúng như cũ. CHỈ dùng khi trạng thái đèn / sương / môi trường của cảnh không đổi giữa hai lượt — đổi là mọi vật liệu có
  // khoá chương trình mới → biên dịch lại cả cảnh như cũ (lần đầu làm sai chỗ này: ~260 chương trình biên dịch đồng bộ lúc
  // vẽ khung nháp, một cú chặn 7 s — xem docs/designs/MAN-CHO-VA-TOC-DO-VAO-GAME-2026-11-25.md «Đợt 2»).
  const warmSig = new WeakMap();
  let warmSceneSig = null;
  const matSig = (m) => Array.isArray(m) ? m.map(matSig).join('§') : m ? [m.uuid, m.version, m.side, m.shadowSide, m.map?.uuid ?? 0, m.alphaMap?.uuid ?? 0, m.alphaTest, m.displacementMap?.uuid ?? 0, m.displacementScale].join('|') : '';
  const objSig = (o) => matSig(o.material) + '§' + [o.customDepthMaterial?.uuid ?? '', o.geometry?.uuid ?? '', o.castShadow ? 1 : 0, o.receiveShadow ? 1 : 0, o.isInstancedMesh ? (o.instanceColor ? 2 : 1) : 0, o.isSkinnedMesh ? 1 : 0].join('|');
  const sceneSig = (s) => { let d = 0, p = 0, sp = 0, h = 0, a = 0, sh = 0; s.traverseVisible((o) => { if (o.isDirectionalLight) d++; else if (o.isPointLight) p++; else if (o.isSpotLight) sp++; else if (o.isHemisphereLight) h++; else if (o.isAmbientLight) a++; else return; if (o.castShadow) sh++; }); return [d, p, sp, h, a, sh, s.fog ? 1 : 0, s.environment ? 1 : 0, QH_ON ? 0 : s.environmentIntensity].join('|'); }; // cường độ môi trường chỉ là uniform, không nằm trong khoá chương trình
  const isDrawable = (o) => (o.isMesh || o.isPoints || o.isLine || o.isSprite) && !!o.material;
  // QUANG HỌC: vật cùng vật liệu, cùng loại (có xương / nhân bản / màu đỉnh …) thì cùng một chương trình → gửi một đại diện
  const loaiVat = (o) => { const g = o.geometry, a = g?.attributes, m = g?.morphAttributes; return [matSig(o.material), o.isInstancedMesh ? (o.instanceColor ? 2 : 1) : 0, o.isSkinnedMesh ? 1 : 0, o.isPoints ? 1 : o.isLine ? 2 : o.isSprite ? 3 : 0, o.receiveShadow ? 1 : 0, o.castShadow ? 1 : 0, o.customDepthMaterial?.uuid || '', a?.color?.itemSize === 4 ? 1 : 0, a?.tangent ? 1 : 0, m?.position?.length || 0, m?.normal?.length || 0].join('|'); };
  const daiDien = (L) => { const K = new Set(); return L.filter((o) => { const k = loaiVat(o); if (K.has(k)) return false; K.add(k); return true; }); };
  // Gửi theo ĐỢT trong lúc màn che còn dựng cảnh: thả hết một lượt thì 31 luồng biên dịch giành nhân với luồng chính và thợ dựng địa hình
  // (đo 23/12, máy 32 luồng: tổng CPU biên dịch 92 → 165 s, dựng địa hình chậm thêm 2 s). Trần ≈ 45 % số nhân.
  let gomCho = null; // mảng lời hứa khi màn che đang dựng cảnh (ready), null khi đang chơi
  const dangBien = new Set(), TRAN_BIEN = Math.max(3, Math.round((navigator.hardwareConcurrency || 8) * 0.45));
  async function guiDan(L, tScene, bong) {
    const denSan = chiDen(tScene), xong = []; for (let i = 0; i < L.length;) {
      for (const p of dangBien) if (p.isReady()) dangBien.delete(p); if (dangBien.size >= TRAN_BIEN && gomCho) { await new Promise((r) => setTimeout(r, 12)); continue; } // hết giai đoạn màn che (gomCho = null): thôi giữ, gửi nốt
      const K = L.slice(i, i += 5), n0 = renderer.info.programs.length, cu = renderer.getRenderTarget(); if (composer) renderer.setRenderTarget(composer.readBuffer);
      try { xong.push(denSan(() => renderer.compileAsync({ traverse: (fn) => { for (const o of K) fn(o); }, traverseVisible() {} }, camera, tScene))); } finally { renderer.setRenderTarget(cu); }
      for (const p of renderer.info.programs.slice(n0)) dangBien.add(p);
    }
    if (bong) { const cu = renderer.getRenderTarget(); renderer.setRenderTarget(depthRT); try { xong.push(renderer.compileAsync(depthProxies(L), camera, khongSuong(tScene))); } finally { renderer.setRenderTarget(cu); } }
    await Promise.all(xong);
  }
  /** `freshOnly`: chỉ biên dịch vật mới kể từ lần trước (dành cho lượt hâm nóng lại cả cảnh sau khi vào game). */
  function compileLike(obj, tScene = obj, freshOnly = false) {
    CL.hotCount('biên dịch'); if (QH_ON && !warmSceneSig) { absorbLights(); qh?.restyle(); } // Quang Học không có đèn điểm nào trong cảnh: gom trước lượt biên dịch đầu tiên
    try { sweepCityWind(obj); } catch (e) { /* cây phố chưa đủ dữ liệu — world3d quét lại sau */ } // vá gió v2 + vật liệu bóng TRƯỚC khi biên dịch (world3d quét mỗi 2 s → sau làm nóng: khoá ':w2' / ':depth' biên dịch lúc vẽ)
    const hidden = []; obj.traverse((o) => { if (!o.visible) { hidden.push(o); o.visible = true; } });
    try {
      const sig = freshOnly && obj === tScene ? sceneSig(tScene) : null;
      if (sig !== null && sig !== warmSceneSig) freshOnly = false; // đèn / sương / môi trường đã đổi → biên dịch lại tất cả
      if (!freshOnly && obj === tScene) warmSceneSig = sceneSig(tScene); // lần đầy đủ: ghi trạng thái cảnh của lượt này
      const all = [], fresh = []; // `all`: mọi vật; `fresh`: vật chưa biên dịch (hoặc vừa đổi) — ghi dấu ngay
      obj.traverse((o) => { if (!isDrawable(o)) return; if (QH_ON) for (const m of [].concat(o.material)) motLuot(m); all.push(o); const s = objSig(o); if (warmSig.get(o) !== s) fresh.push(o); warmSig.set(o, s); });
      const list = QH_ON ? daiDien(freshOnly ? fresh : all) : freshOnly ? fresh : all;
      if (!list.length) return Promise.resolve();
      if (gomCho) return guiDan(list, tScene, renderer.shadowMap.enabled && !globalThis.__noDepthWarm);
      const prev = renderer.getRenderTarget();
      try {
        if (composer) renderer.setRenderTarget(composer.readBuffer);
        // mọi vật đều phải đi qua → compile thẳng vào cảnh; chỉ một phần → «cửa sổ» thăm đúng phần đó (đèn lấy ở targetScene)
        const view = list.length === all.length ? obj : { traverse: (fn) => { for (const o of list) fn(o); }, traverseVisible() {} };
        const p = renderer.compileAsync(view, camera, tScene); { const a = performance.now(), n0 = renderer.info.programs.length; p.then(() => record(`làm nóng ${list.length} vật · ${n0} chương trình`, performance.now() - a), () => {}); } // __perf.top()
        if (renderer.shadowMap.enabled && !globalThis.__noDepthWarm) { renderer.setRenderTarget(depthRT); const pd = renderer.compileAsync(depthProxies(list), camera, khongSuong(tScene)); return Promise.all([p, pd]); }
        return p;
      } finally { renderer.setRenderTarget(prev); }
    } finally { for (const o of hidden) o.visible = false; }
  }
  // QUANG HỌC (23/12, đo bằng output/hangbd.mjs): trước khi mở màn thì GỬI biên dịch rồi đặt vật ngay, gom lại chờ MỘT lần ở bước «ánh sáng».
  // Trước đây mỗi công trình tự đứng chờ shader của mình 1–2 s, còn shader nặng nhất (mặt đất 3,6 s, đầu người 3,7 s) lại gửi sau cùng.
  setWarmup(async (obj) => {
    if (qh?.nguoi?.truocNong(obj) === false) return uploadTextures(obj); // nhân vật chưa đăng ký với hệ đầu mới: đẩy ảnh trước, biên dịch khi đăng ký xong (quanghoc/nguoi.js › ham)
    const p = compileLike(obj, scene); if (gomCho) gomCho.push(p); else await p;
    await uploadTextures(obj);
  });

  /**
   * Màn nạp: chờ mọi thứ nặng xong TRƯỚC khi mở màn — sinh địa hình/kết cấu (Worker), dựng sơn môn
   * và vùng gần, cắt lát va chạm, biên dịch toàn bộ shader, đẩy texture lên GPU, vẽ nháp vài khung.
   * Nhờ vậy vào game là mượt ngay, không «khựng dần» trong nửa phút đầu.
   */
  // Đèn điểm gắn sẵn trong mô hình (đèn lồng Sơn Môn, nến bàn xăm, đốm hương…): mỗi đèn điểm có mặt trong
  // cảnh là thêm chi phí cho MỌI điểm ảnh được chiếu sáng (Intel UHD: 14 đèn ≈ −20% khung hình). Chuyển hết
  // sang danh sách LIGHTS — nhóm đèn (lightPool) gán cho vài nguồn gần người chơi nhất.
  const absorbLights = () => {
    const pool = new Set(lightPool), stray = [];
    scene.traverse((o) => { if (o.isPointLight && !pool.has(o)) stray.push(o); });
    const P = new THREE.Vector3();
    for (const l of stray) { l.getWorldPosition(P); addLight(P.x, P.y, P.z, { color: '#' + l.color.getHexString(), power: Math.max(0.4, Math.min(1.2, l.intensity || 0.6)) }); l.parent.remove(l); }
  };
  // Mười khung cuối dưới màn che (main.js) dựng nốt người và đồ đeo. Trước đây tới khung thứ mười (warmScene) mới gửi biên dịch rồi ngồi chờ 1,9–3,8 giây; nay gửi ngay khi chúng vừa có mặt, các luồng biên dịch lúc này đang ngồi không.
  const guiSom = async () => { for (const n of [2, 2, 3]) { for (let i = 0; i < n; i++) await nextFrame(); compileLike(scene, scene, true); } };
  async function ready(...a) { try { await napDau(...a); } finally { gomCho = null; } if (qh?.choVua && !earlyReveal) guiSom(); } // hỏng hay bị huỷ giữa chừng: từ đó vật nạp muộn lại chờ shader của mình như cũ
  async function napDau(px, pz, onStep0 = () => {}, isCancelled = () => false) {
    const onStep = (t) => { CL.crumb(`nạp: ${t}`, true); onStep0(t); }; // nhật ký sập: chết giữa màn nạp cũng biết ở bước nào
    absorbLights();
    const cap = (p, ms) => Promise.race([p, new Promise((r) => setTimeout(r, ms))]);
    const boxG = new THREE.BoxGeometry(), moiVL = () => { const g = new THREE.Group(); for (const m of Object.values(mats)) if (m?.isMaterial) { const o = new THREE.Mesh(boxG, m); o.castShadow = o.receiveShadow = true; g.add(o); } return g; };
    if (QH_ON && !earlyReveal) { applyTime(new Date()); gomCho = []; gomCho.push(compileLike(scene, scene), compileLike(moiVL(), scene), compileLike(moiThu(), scene)); qh.nguoi?.hamNong(); } // mọi thứ đã có trong cảnh: gửi ngay lúc các luồng biên dịch còn rảnh
    await world.prepare(px, pz, onStep);
    if (isCancelled()) return;
    if (gomCho) gomCho.push(compileLike(scene, scene, true)); // mặt đất, rừng, nước vừa dựng
    onStep('Đang dựng Sơn Môn…');
    // mở màn sớm: chỉ dựng trước công trình mốc trong 170 m — vùng xa nạp nền sau khi vào game (landmarks.update, 2 vùng/lượt)
    await cap(Promise.all([sect.loaded, stoneReady(), landmarks.prepare(px, pz, earlyReveal ? 170 : 350)]), 25000);
    await cap(settleLods(px, pz, 90, 5000, inHeaven(px, pz) ? T.SKY_Y : T.heightAt(px, pz)), 6000); // công trình gần lên bản chi tiết trước khi mở màn (tính cả cao độ py để không nạp sky_palace 460 m khi đứng mặt đất)
    onStep('Đang đặt va chạm công trình…');
    await cap(footprintIdle(), 8000);
    if (earlyReveal) return; // mở màn sớm: hết phần cần thiết là vào — không đánh bóng trước màn (xem earlyReveal)
    onStep('Đang chuẩn bị ánh sáng…');
    // trời / môi trường PMREM / sương / mặt trời phải có TRƯỚC khi biên dịch — thiếu environment lúc
    // biên dịch thì khung đầu tiên sau màn nạp sẽ biên dịch lại toàn bộ vật liệu (khựng ~250 ms)
    if (isCancelled()) return;
    applyTime(new Date());
    // vật liệu dùng chung chỉ được gán về sau (hoa đào nở theo mùa, đèn, mái…) — biên dịch luôn bây giờ (moiVL)
    if (gomCho) { const L = gomCho; gomCho = null; await Promise.all([...L, compileLike(scene, scene, true), compileLike(moiVL(), scene)]); if (isCancelled()) return; }
    else { await compileLike(scene, scene); if (isCancelled()) return; await compileLike(moiVL(), scene); }
    boxG.dispose();
    // iOS (§13): nhật ký iPhone mức mid — tab chết ngay ở màn nạp: bước này đẩy MỌI texture trong cảnh (cả bậc LOD đang ẩn) lên GPU
    if (!IOS) await uploadTextures(scene, 10);
    if (isCancelled()) return;
    // vẽ nháp: bản đồ bóng, PMREM, bộ đệm hậu kỳ khởi tạo xong khi màn còn che
    // khung bóng phủ cả thế giới trong lúc vẽ nháp → shader bóng (depth) của MỌI vật thể đổ bóng
    // (cây instanced, nhân vật skinned, mô hình có alpha…) biên dịch luôn, không đợi tới lúc chúng
    // lọt vào vùng bóng quanh người chơi giữa lúc chơi
    qh?.nuong(); const sc = sun.shadow.camera, keep = { l: sc.left, r: sc.right, t: sc.top, b: sc.bottom, f: sc.far };
    // iOS (§13): khung bóng phủ cả thế giới = mọi vật đổ bóng toàn bản đồ lên GPU một lượt (mid: 2.138 hình lúc nạp, low không bóng: ~660)
    if (!IOS) { Object.assign(sc, { left: -T.HALF, right: T.HALF, top: T.HALF, bottom: -T.HALF, far: T.WORLD * 1.5 }); sc.updateProjectionMatrix(); }
    const sp = sun.position.clone(); sun.position.copy(sun.target.position).addScaledVector(lightDir.lengthSq() ? lightDir : new THREE.Vector3(0.4, 0.8, 0.3), 1400);
    // vật thể chưa từng vào vùng bóng (cây instanced đang 0 bản sao, chunk núi chưa đổ bóng…) vẫn
    // phải có mặt trong lượt nháp này thì shader bóng của chúng mới được biên dịch sẵn
    const restore = [];
    try {
      scene.traverse((o) => {
        if (o.isInstancedMesh && o.count === 0) { restore.push([o, 'count', 0]); o.count = 1; }
        if (o.isMesh && o.userData.terrain && !o.castShadow) { restore.push([o, 'castShadow', false]); o.castShadow = true; }
      });
      if (composer) composer.render(); else if (qh) qh.veThang(); else renderer.render(scene, camera);
    } finally {
      restore.forEach(([o, k, v]) => { o[k] = v; });
      Object.assign(sc, { left: keep.l, right: keep.r, top: keep.t, bottom: keep.b, far: keep.f }); sc.updateProjectionMatrix(); sun.position.copy(sp);
    }
    await nextFrame();
    if (isCancelled()) return;
    for (let i = 0; i < 3; i++) { if (composer) composer.render(); else if (qh) qh.veThang(); else renderer.render(scene, camera); await nextFrame(); }
  }

  // dọn bộ đệm mô hình định kỳ (đi bộ qua nhiều vùng cũng tích texture) — docs/IOS-DICH-CHUYEN-MANIFEST.md §2.3
  let trimT = 0; setInterval(() => { try { trimModelCache(scene); } catch (e) { /* */ } }, 90000);
  return {
    setStickHook(h) { stickHook = h; },
    registerPickables(owner, group) { if (typeof owner === 'string' && group?.isObject3D) careerPickables.set(owner, group); },
    unregisterPickables(owner) { careerPickables.delete(owner); },
    playHermitClip(idOrIdx, clipName) {
      if (typeof clipName !== 'string' || !clipName) return false;
      const hn = typeof idOrIdx === 'number' ? hermits[idOrIdx] : hermits.find((h) => h.id === idOrIdx);
      if (!hn?.ch) return false;
      hn.ch.play(clipName);
      return true;
    },
    registerExtraActors(ownerOrFn, maybeFn = null) {
      if (typeof ownerOrFn === 'function') {
        const key = `__extra_${++extraActorSeq}`;
        extraActorProviders.set(key, ownerOrFn);
        return () => { extraActorProviders.delete(key); };
      }
      if (typeof ownerOrFn === 'string') {
        if (typeof maybeFn === 'function') {
          extraActorProviders.set(ownerOrFn, maybeFn);
          return () => { extraActorProviders.delete(ownerOrFn); };
        }
        extraActorProviders.delete(ownerOrFn);
      }
      return () => {};
    },
    unregisterExtraActors(ownerOrFn) {
      if (typeof ownerOrFn === 'string') extraActorProviders.delete(ownerOrFn);
      else if (typeof ownerOrFn === 'function') {
        for (const [k, v] of extraActorProviders) if (v === ownerOrFn) extraActorProviders.delete(k);
      }
    },
    trimCache: () => { try { return trimModelCache(scene); } catch (e) { return 0; } },
    labelsLayer: layer,
    focusWorkbench({ x, y, z, yaw = 0, pitch = 0.65, dist = 8 } = {}) {
      if (![x, y, z].every(Number.isFinite)) return;
      if (!workbenchRestore) workbenchRestore = { yaw: cam.yaw, yawGoal: cam.yawGoal, pitch: cam.pitch, dist: cam.dist };
      workbenchFocus = { x, y, z };
      cam.yaw = cam.yawGoal = yaw; cam.pitch = Math.max(0.25, Math.min(1.05, pitch)); cam.dist = Math.max(3.5, Math.min(13, dist));
    },
    restoreWorkbench() { workbenchFocus = null; careerAction = null; if (workbenchRestore) { Object.assign(cam, workbenchRestore); workbenchRestore = null; } },
    playWorkAction(kind, heading) { careerAction = { kind, heading, left: reduced ? 0.35 : 1.1 }; },
    get workbenchActive() { return !!workbenchFocus; },
    morphStats: () => world.morphStats(),
    mode: '3d',
    /** groundY y-aware (§5.4) — main.js dùng đồng bộ y3 khi bay / truy vấn nền theo cao độ. */
    groundY: (x, z, y = null) => world.groundY(x, z, y),
    ready,
    earlyReveal, // main.js: bỏ lượt hâm nóng sau màn và hạ trần chờ (máy yếu vào sớm)
    citizens, // gỡ lỗi: dân thành Bát Quái
    prepareRoom: (key) => roomsB.prepare(key),
    rebuildRoom: (key) => { roomsB.rebuild(key); const m = /^est:(\d+)$/.exec(key || ''); if (m) mansionsB.refurnish(Number(m[1])); },
    mansions: mansionsB, // gỡ lỗi
    prefetchAt: (x, z) => { // dựng sẵn biệt phủ quanh điểm đến (main.travelTo); 25 s sau dọn mô hình vùng cũ (docs/IOS-DICH-CHUYEN-MANIFEST.md)
      try { stagedFlush(); } catch (e) { /* chỉ để va chạm nhà vùng xa đủ trước khi tới nơi */ } // mọi lối dịch chuyển đều qua đây: dựng nốt ngay phần còn trong hàng sau màn
      clearTimeout(trimT); trimT = setTimeout(() => { try { trimModelCache(scene); } catch (e) { /* chỉ để đỡ bộ nhớ */ } }, 25000);
      return mansionsB.prefetch?.(x, z);
    },
    raze: RZ, // phá hủy công trình ngoài thành (main.js)
    rooms: roomsB, // gỡ lỗi
    setEstateOwner, setEstateLookup, // biển nhà rao bán / tên chủ nhà ngoài phố
    warmScene: () => { absorbLights(); const p = compileLike(scene, scene, true); return qh?.choVua ? qh.choVua() : p; }, // lượt hai: chỉ vật mới kể từ lượt đầu (xem compileLike) · choVua: vật tới muộn thì hiện sau, không giữ màn (quanghoc/nhe.js)
    scene, // kiểm thử / gỡ lỗi
    initErrors, // phần cảnh bị bỏ vì lỗi (v4)
    resize,
    frame,
    pick,
    get yaw() { return cam.yaw; },
    get cam() { return cam; }, // gỡ lỗi / chụp ảnh kiểm (scripts)
    rotate(step) { cam.yawGoal += step; },
    celebrate(wx) { celebColor.set(WX_COLOR[wx] || '#ffd27a'); celebrate = 6; },
    /** Trạm Hồ Sen «thả đèn»: ngọn đèn hoa đăng chạm mặt nước hồ sen gần người chơi, trôi ra giữa hồ. */
    lanternDrop() { lanternDrop(); },
    /** Lư Hương «phóng sinh cá»: cụm cá hồ sen gần nhất nhô đớp mồi liên hồi (fx-creatures.burst). */
    fishBurst() { fxCreatures?.burst?.(lastPX, lastPZ); },
    /** API cho code khác gọi khi chạm nước: gợn vòng loang tại (x, z) thế giới (bỏ qua nếu chỗ đó khô). */
    ripple(x, z, s = 1) { const y = MO.waterLevelAt(x, z); if (y != null) spawnRipple(x, y, z, s); },
    get lowQuality() { return lowQuality; },
    get degrade() { return degrade; },
    // gỡ lỗi hiệu năng: tổng lệnh vẽ / tam giác của CẢ một khung (bóng + cảnh + hậu kỳ)
    webgl: renderer, camera, // đo / gỡ lỗi (scripts/shot-city.mjs)
    frameStats() { const inf = renderer.info; inf.autoReset = false; inf.reset(); if (composer) composer.render(); else if (qh) qh.veThang(); else renderer.render(scene, camera); const r = { calls: inf.render.calls, tris: inf.render.triangles, geo: inf.memory.geometries, tex: inf.memory.textures, progs: inf.programs.length }; inf.autoReset = true; return r; },
    info: () => ({ ...renderer.info.render, quality, dynPR, degrade, trees: world.treeCount, pending: world.pending, cam: camera.position.toArray().map((v) => Math.round(v)), target: cam.target.toArray().map((v) => Math.round(v)) }),
    // Ảnh chụp canvas (kiểm thử / chia sẻ): vẽ lại rồi đọc ngay trong cùng tác vụ.
    snapshot(type = 'image/jpeg') { if (qh) qh.chup(); else renderer.render(scene, camera); return canvas.toDataURL(type, 0.85); },
    // Kiểm thử ánh sáng theo giờ: ghi đè giờ hiển thị (null = giờ thật).
    setDebugHour(h) { debugHour = h; }, qh, get composer() { return composer; },
    // gỡ lỗi: camera tự do { pos:[x,y,z], look:[x,y,z] } — null để trả về bám khách
    // dữ liệu cá nhân cho điện (interior.js) + nhãn cổng đại vận theo can chi của người chơi
    setRoomData(d) {
      interiors.setData(d);
      for (const lb of labels) {
        const m = /^van(\d)$/.exec(lb.id); if (!m) continue;
        const g = d?.van?.gates?.[Number(m[1])];
        if (g) lb.el.textContent = `${g.ganZhi} · ${g.ages.replace('t', ' tuổi')}${d.van.current === Number(m[1]) ? ' ★' : ''}`;
      }
    },
    setDebugCam(v) { debugCam = v; },
    // Kiểm thử / ảnh chụp: đặt góc nhìn camera
    suggestLow, // gỡ lỗi: hiện dải báo máy chậm
    setView({ yaw, pitch, dist } = {}) { if (yaw != null) { cam.yaw = cam.yawGoal = yaw; } if (pitch != null) cam.pitch = pitch; if (dist != null) cam.dist = dist; },
  };
}
