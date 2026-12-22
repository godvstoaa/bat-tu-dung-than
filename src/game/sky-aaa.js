// ============================================================================
//  SKY & NINE HEAVENS AAA — bầu trời 24 giờ liền mạch, trăng sao ngân hà,
//  mây tầng volumetric FBM (0 texture VRAM), biển mây rìa 3D 4 biến thể,
//  khí quyển Quận Đảo Bay «Thiên Bàn» (y 460) & Cửu Trọng Thiên (9 Tiên Phủ).
//  Không cấp phát Vector3/Matrix4/Color mỗi khung; an toàn iOS & UnrealBloomPass.
// ============================================================================
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { seasonOf } from './season.js';
import { wind } from './water.js';
import { rng } from './textures.js';
import { LOCAL } from './quanghoc/mayle.js'; // Quang Học: mây khối (null khi ?qh=off / máy yếu → lưới cũ)

// --- 1. HẰNG SỐ MÙA & 9 CÕI CỬU TRỌNG THIÊN --------------------------------
export const SEASON_ATM = {
  // Xuân: sương đào ấm dịu
  xuan: { tint: new THREE.Color('#f7e2da'), mix: 0.14, turbidity: 6.2, rayleigh: 1.48, cloudCover: 0.58 },
  // Hạ: thanh thiên trong sáng
  ha:   { tint: new THREE.Color('#8ec4ec'), mix: 0.12, turbidity: 4.3, rayleigh: 1.85, cloudCover: 0.54 },
  // Thu: kim khí hổ phách trong trẻo
  thu:  { tint: new THREE.Color('#f4dbb0'), mix: 0.15, turbidity: 4.9, rayleigh: 1.56, cloudCover: 0.50 },
  // Đông: ngọc lam sương lạnh
  dong: { tint: new THREE.Color('#c8dfdf'), mix: 0.16, turbidity: 6.7, rayleigh: 1.36, cloudCover: 0.62 },
};
export const seasonAtm = (s = seasonOf()) => SEASON_ATM[s] || SEASON_ATM.ha;

// 9 cõi Cửu Trọng Thiên (khớp TIEN_PLAN id): sắc khí nhẹ hoà vào biển mây & linh khí
export const HEAVEN_REALM_TINTS = {
  quan:   new THREE.Color('#e8c97a'), // Quân Thiên — hoàng kim ngọc
  thuong: new THREE.Color('#62c29d'), // Thương Thiên — thanh ngọc
  bien:   new THREE.Color('#78cbd4'), // Biến Thiên — lam sương
  huyen:  new THREE.Color('#7a90cc'), // Huyền Thiên — huyền lam ngân
  u:      new THREE.Color('#9d82cc'), // U Thiên — tử hà
  hao:    new THREE.Color('#eae6de'), // Hạo Thiên — bạch ngọc trân châu
  chu:    new THREE.Color('#df7e78'), // Chu Thiên — chu sa hồng
  viem:   new THREE.Color('#e89c5e'), // Viêm Thiên — hổ phách hoàng hôn
  duong:  new THREE.Color('#f0be62'), // Dương Thiên — dương kim rực rỡ
};

// --- 2. UNIFORM KHÍ QUYỂN DÙNG CHUNG (kiểu water3d.SHARED_UNIFORMS) ---------
export const SHARED_ATM = {
  uTime:       { value: 0 },
  uWindOffset: { value: new THREE.Vector2(0, 0) },
  uWindDir:    { value: new THREE.Vector2(0.7, 0.7) },
  uSunDir:     { value: new THREE.Vector3(0.4, 0.85, 0.35).normalize() },
  uMoonDir:    { value: new THREE.Vector3(-0.45, 0.62, -0.64).normalize() },
  uLightDir:   { value: new THREE.Vector3(0.4, 0.85, 0.35).normalize() },
  uSunColor:   { value: new THREE.Color('#fff0d2') },
  uSkyTop:     { value: new THREE.Color('#6e9cc9') },
  uSkyMid:     { value: new THREE.Color('#efdcb4') },
  uSkyBottom:  { value: new THREE.Color('#cdbda2') },
  uFogColor:   { value: new THREE.Color('#d8cbb0') },
  uFogDensity: { value: 0.00085 },
  uNight:      { value: 0 },
  uMoonVis:    { value: 0 },
  uSeasonTint: { value: new THREE.Color('#8ec4ec') },
  uSeasonMix:  { value: 0.12 },
  uCloudCover: { value: 0.48 },
  uRealmTint:  { value: new THREE.Color('#e8c97a') },
  uRealmMix:   { value: 0 },
  uCameraY:    { value: 2 },
  uPixelRatio: { value: 1 },
};

// Scratch tái dùng — 0 cấp phát mỗi khung
const _sV1 = new THREE.Vector3();
const _sV2 = new THREE.Vector3();
const _sV3 = new THREE.Vector3();
const _sQ1 = new THREE.Quaternion();
const _sM4 = new THREE.Matrix4();
const _sC1 = new THREE.Color();
const _UP  = new THREE.Vector3(0, 1, 0);

const smoothstep = (e0, e1, x) => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};

// --- 3. QUỸ ĐẠO MẶT TRỜI / TRĂNG / ÁNH SÁNG 24 GIỜ LIỀN MẠCH ----------------
/** Tính hướng mặt trời, mặt trăng và đèn chính mượt suốt 24h (không nhảy bậc lúc 0,6 / 0,9). */
export function computeCelestialArc(hour, night, outSunDir, outMoonDir, outLightDir) {
  const h = ((hour % 24) + 24) % 24;
  // Mặt trời: mọc Đông (+X) lúc 6h, đỉnh trưa 12h, lặn Tây (-X) lúc 18h, dưới chân trời lúc đêm
  const sunA = ((h - 6.0) / 24.0) * Math.PI * 2;
  outSunDir.set(Math.cos(sunA), Math.sin(sunA) * 0.92, 0.36).normalize();

  // Mặt trăng: mọc lúc chạng vạng (~18h), lên cao đẹp về phía Tây-Bắc/Bắc (20h–03h), lặn lúc bình minh (~6h)
  const moonA = ((h - 18.0) / 24.0) * Math.PI * 2;
  outMoonDir.set(
    -Math.cos(moonA) * 0.72 - 0.18,
    Math.sin(moonA) * 0.72 + 0.08,
    -0.58 - 0.12 * Math.cos(moonA),
  ).normalize();

  // Hướng đèn chính (bóng đổ): chuyển mượt từ mặt trời sang trăng qua hoàng hôn/bình minh, luôn giữ y >= 0,18
  _sV1.set(outSunDir.x, Math.max(0.16, outSunDir.y), outSunDir.z).normalize();
  _sV2.set(outMoonDir.x, Math.max(0.28, outMoonDir.y), outMoonDir.z).normalize();
  const moonBlend = smoothstep(0.42, 0.92, night);
  // Nâng nhẹ đỉnh cung giữa lúc chuyển giao để hướng bóng xoay mượt trên vòm trời, không xuyên qua 0
  outLightDir.copy(_sV1).lerp(_sV2, moonBlend);
  outLightDir.y += Math.sin(moonBlend * Math.PI) * 0.22;
  if (outLightDir.lengthSq() < 1e-4) outLightDir.set(0, 1, 0);
  else outLightDir.normalize();
}

let _lastSeasonCheck = -999;
let _curSeason = SEASON_ATM.ha;

/** Đồng bộ toàn bộ uniform khí quyển (gọi mỗi khung). */
export function syncAtmosphere({
  t = null, dt = 0, night = 0, top, mid, bottom, fog, fogDensity,
  sunColor, sunDir, moonDir, lightDir, cameraY = 2, pixelRatio = 1, skyDome = null,
}) {
  if (t != null) SHARED_ATM.uTime.value = t;
  const curT = SHARED_ATM.uTime.value;
  const w = wind(curT);
  SHARED_ATM.uWindDir.value.set(w.dx, w.dz);
  if (dt > 0 && dt < 0.5) {
    // Tích phân gió liên tục để đổi hướng gió không làm mây giật ngược
    const spd = w.speed * dt;
    SHARED_ATM.uWindOffset.value.x = (SHARED_ATM.uWindOffset.value.x + w.dx * spd) % 100000;
    SHARED_ATM.uWindOffset.value.y = (SHARED_ATM.uWindOffset.value.y + w.dz * spd) % 100000;
  }
  if (sunDir) SHARED_ATM.uSunDir.value.copy(sunDir);
  if (moonDir) SHARED_ATM.uMoonDir.value.copy(moonDir);
  if (lightDir) SHARED_ATM.uLightDir.value.copy(lightDir);
  if (sunColor) SHARED_ATM.uSunColor.value.copy(sunColor);
  if (top) SHARED_ATM.uSkyTop.value.copy(top);
  if (mid) SHARED_ATM.uSkyMid.value.copy(mid);
  if (bottom) SHARED_ATM.uSkyBottom.value.copy(bottom);
  if (fog) SHARED_ATM.uFogColor.value.copy(fog);
  if (fogDensity != null) SHARED_ATM.uFogDensity.value = fogDensity;
  SHARED_ATM.uNight.value = night;
  const my = SHARED_ATM.uMoonDir.value.y;
  SHARED_ATM.uMoonVis.value = smoothstep(0.16, 0.74, night) * smoothstep(-0.05, 0.14, my);
  SHARED_ATM.uCameraY.value = cameraY;
  SHARED_ATM.uPixelRatio.value = pixelRatio;

  if (curT - _lastSeasonCheck > 5 || _lastSeasonCheck < 0) {
    _lastSeasonCheck = curT;
    _curSeason = seasonAtm();
    SHARED_ATM.uSeasonTint.value.copy(_curSeason.tint);
    SHARED_ATM.uSeasonMix.value = _curSeason.mix;
    SHARED_ATM.uCloudCover.value = _curSeason.cloudCover;
  }
  if (skyDome?.material?.uniforms) {
    const su = skyDome.material.uniforms;
    if (su.turbidity) su.turbidity.value = _curSeason.turbidity + night * 1.4;
    if (su.rayleigh) su.rayleigh.value = _curSeason.rayleigh;
    if (su.sunPosition && sunDir) su.sunPosition.value.copy(sunDir);
  }
}

// --- 4. GLSL NOISE & FBM KHÔNG DÙNG SIN (CHÍNH XÁC CAO TRÊN MOBILE / IOS) ---
const GLSL_NOISE = /* glsl */`
float hash21(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}
const mat2 ROT2 = mat2(0.80, -0.60, 0.60, 0.80);
float fbm3(vec2 p) {
  float v = 0.0, a = 0.52;
  for (int i = 0; i < 3; i++) {
    v += a * vnoise(p);
    p = ROT2 * p * 2.04 + vec2(17.3, 9.2);
    a *= 0.5;
  }
  return v;
}
float fbm4(vec2 p) {
  float v = 0.0, a = 0.50;
  for (int i = 0; i < 4; i++) {
    v += a * vnoise(p);
    p = ROT2 * p * 2.03 + vec2(13.7, 29.1);
    a *= 0.5;
  }
  return v;
}
float hgPhase(float cosTheta, float g) {
  float g2 = g * g;
  float denom = max(1.0 - 2.0 * g * cosTheta + g2, 0.0025);
  return 0.07957747 * ((1.0 - g2) / pow(denom, 1.5));
}
`;

// --- 5. VÒM TRỜI 24 GIỜ LIỀN MẠCH + NGÂN HÀ (1 DRAW CALL, 0 TEXTURE) --------
export function createCelestialDome() {
  const uniforms = {
    // Giữ đúng tên uniform của Three.js Sky để world3d.setSun / PMREM tương thích tuyệt đối
    turbidity:       { value: 5.5 },
    rayleigh:        { value: 1.6 },
    mieCoefficient:  { value: 0.005 },
    mieDirectionalG: { value: 0.82 },
    sunPosition:     { value: new THREE.Vector3(0.4, 0.85, 0.35) },
    up:              { value: new THREE.Vector3(0, 1, 0) },
    // Uniform dùng chung từ SHARED_ATM
    uSkyTop:         SHARED_ATM.uSkyTop,
    uSkyMid:         SHARED_ATM.uSkyMid,
    uSkyBottom:      SHARED_ATM.uSkyBottom,
    uFogColor:       SHARED_ATM.uFogColor,
    uSunDir:         SHARED_ATM.uSunDir,
    uMoonDir:        SHARED_ATM.uMoonDir,
    uNight:          SHARED_ATM.uNight,
    uMoonVis:        SHARED_ATM.uMoonVis,
    uSeasonTint:     SHARED_ATM.uSeasonTint,
    uSeasonMix:      SHARED_ATM.uSeasonMix,
    uTime:           SHARED_ATM.uTime,
  };

  const mat = new THREE.ShaderMaterial({
    name: 'CelestialDomeAAA',
    uniforms,
    side: THREE.BackSide,
    depthWrite: false,
    depthTest: true,
    fog: false,
    toneMapped: true,
    vertexShader: /* glsl */`
      uniform vec3 sunPosition;
      uniform float rayleigh;
      uniform float turbidity;
      uniform float mieCoefficient;
      uniform vec3 up;

      varying vec3 vDir;
      varying vec3 vSunDir;
      varying float vSunfade;
      varying vec3 vBetaR;
      varying vec3 vBetaM;
      varying float vSunE;

      const float e = 2.718281828459045;
      const vec3 totalRayleigh = vec3(5.804542996261093E-6, 1.3562911419845635E-5, 3.0265902468824876E-5);
      const vec3 MieConst = vec3(1.8399918514433978E14, 2.7798023919660528E14, 4.0790479543861094E14);
      const float cutoffAngle = 1.6110731556870734;
      const float steepness = 1.5;
      const float EE = 1000.0;

      float sunIntensity(float zenithAngleCos) {
        float c = clamp(zenithAngleCos, -1.0, 1.0);
        return EE * max(0.0, 1.0 - pow(e, -((cutoffAngle - acos(c)) / steepness)));
      }
      vec3 totalMie(float T) {
        float c = (0.2 * T) * 10E-18;
        return 0.434 * c * MieConst;
      }

      void main() {
        vDir = position;
        // Bỏ tịnh tiến camera → vòm trời vô cực, không bao giờ lệch khi bay lên y=460 hay sang Cửu Trọng Thiên
        vec4 mv = vec4(mat3(viewMatrix) * position, 1.0);
        vec4 clip = projectionMatrix * mv;
        gl_Position = vec4(clip.xy, clip.w * 0.99999, clip.w);

        vSunDir = normalize(sunPosition + vec3(0.0, 1e-5, 0.0));
        vSunE = sunIntensity(dot(vSunDir, up));
        vSunfade = 1.0 - clamp(1.0 - exp(sunPosition.y / 450000.0), 0.0, 1.0);
        float rayleighCoeff = max(0.2, rayleigh - (1.0 - vSunfade));
        vBetaR = totalRayleigh * rayleighCoeff;
        vBetaM = totalMie(turbidity) * mieCoefficient;
      }
    `,
    fragmentShader: /* glsl */`
      uniform float mieDirectionalG;
      uniform vec3 up;
      uniform vec3 uSkyTop;
      uniform vec3 uSkyMid;
      uniform vec3 uSkyBottom;
      uniform vec3 uFogColor;
      uniform vec3 uSunDir;
      uniform vec3 uMoonDir;
      uniform float uNight;
      uniform float uMoonVis;
      uniform vec3 uSeasonTint;
      uniform float uSeasonMix;
      uniform float uTime;

      varying vec3 vDir;
      varying vec3 vSunDir;
      varying float vSunfade;
      varying vec3 vBetaR;
      varying vec3 vBetaM;
      varying float vSunE;

      const float PI = 3.141592653589793;
      const float rayleighZenithLength = 8.4E3;
      const float mieZenithLength = 1.25E3;
      const float THREE_OVER_SIXTEENPI = 0.05968310365946075;

      ${GLSL_NOISE}

      float rayleighPhase(float cosTheta) {
        return THREE_OVER_SIXTEENPI * (1.0 + cosTheta * cosTheta);
      }

      void main() {
        vec3 dir = normalize(vDir);
        float h = dir.y;

        // 1) Tán xạ vật lý Preetham ban ngày (an toàn NaN)
        float zenithAngle = acos(clamp(dot(up, dir), 0.0, 1.0));
        float zDeg = (zenithAngle * 180.0) / PI;
        float invDenom = max(cos(zenithAngle) + 0.15 * pow(max(93.885 - zDeg, 0.1), -1.253), 0.005);
        float inv = 1.0 / invDenom;
        float sR = rayleighZenithLength * inv;
        float sM = mieZenithLength * inv;
        vec3 Fex = exp(-(vBetaR * sR + vBetaM * sM));

        float cosTheta = dot(dir, vSunDir);
        vec3 betaRTheta = vBetaR * rayleighPhase(cosTheta * 0.5 + 0.5);
        vec3 betaMTheta = vBetaM * hgPhase(cosTheta, mieDirectionalG);
        vec3 betaSum = max(vBetaR + vBetaM, vec3(1e-12));
        vec3 scatter = (betaRTheta + betaMTheta) / betaSum;

        vec3 Lin = pow(max(vSunE * scatter * (1.0 - Fex), vec3(0.0)), vec3(1.5));
        float sunElevFade = clamp(pow(max(1.0 - dot(up, vSunDir), 0.0), 5.0), 0.0, 1.0);
        Lin *= mix(vec3(1.0), pow(max(vSunE * scatter * Fex, vec3(0.0)), vec3(0.5)), sunElevFade);

        vec3 L0 = vec3(0.1) * Fex;
        vec3 texColor = max((Lin + L0) * 0.04 + vec3(0.0, 0.0003, 0.00075), vec3(0.0));
        vec3 daySky = pow(texColor, vec3(1.0 / max(1.2 + 1.2 * vSunfade, 0.5)));

        // Hoà nhẹ sắc khí mùa (xuân / hạ / thu / đông)
        float horizonBand = exp(-abs(h) * 4.2);
        daySky = mix(daySky, daySky * mix(vec3(1.0), uSeasonTint * 1.15, 0.65), uSeasonMix * (0.4 + 0.6 * horizonBand));

        // Quầng nắng mềm + đĩa mặt trời (lặn mượt xuống dưới chân trời, không cháy bloom)
        float sunAbove = smoothstep(-0.02, 0.07, vSunDir.y) * smoothstep(-0.02, 0.03, h);
        float sunDisk = smoothstep(0.99935, 0.99985, cosTheta);
        float sunAureole = pow(max(cosTheta, 0.0), 48.0) * 0.32 + pow(max(cosTheta, 0.0), 7.0) * 0.09;
        vec3 sunGlowCol = mix(vec3(1.0, 0.56, 0.28), vec3(1.0, 0.95, 0.84), smoothstep(0.02, 0.28, vSunDir.y));
        daySky += sunGlowCol * (sunAureole + sunDisk * 0.85) * sunAbove * (1.0 - smoothstep(0.45, 0.85, uNight));

        // 2) Vòm trời nghệ thuật chuyển mượt ngày ↔ hoàng hôn ↔ giờ xanh ↔ đêm sâu
        vec3 artTop = mix(uSkyTop, uSkyTop * (0.85 + 0.3 * uSeasonTint), uSeasonMix * 0.5);
        vec3 artMid = mix(uSkyMid, uSeasonTint, uSeasonMix * 0.28 * (1.0 - uNight * 0.7));
        vec3 artSky = h >= 0.0
          ? mix(artMid, artTop, pow(clamp(h, 0.0, 1.0), 0.40))
          : mix(artMid, uSkyBottom, pow(clamp(-h, 0.0, 1.0), 0.45));

        // Dải ráng chiều / bình minh hướng về phía mặt trời khi chạng vạng (không nhảy màu)
        float twilight = smoothstep(0.06, 0.42, uNight) * (1.0 - smoothstep(0.55, 0.96, uNight));
        vec2 sunXZ = normalize(vSunDir.xz + vec2(1e-4, 0.0));
        vec2 dirXZ = normalize(dir.xz + vec2(1e-4, 0.0));
        float sunAz = 0.5 + 0.5 * dot(dirXZ, sunXZ);
        float belt = exp(-max(h, 0.0) * 7.5) * smoothstep(-0.18, 0.02, h) * pow(max(sunAz, 0.0), 1.8);
        vec3 duskCol = mix(vec3(0.96, 0.46, 0.28), vec3(0.84, 0.42, 0.56), smoothstep(0.35, 0.78, uNight));
        artSky += duskCol * belt * twilight * 0.42;

        // Pha mượt tuyệt đối giữa Preetham (ngày) & vòm nghệ thuật (chạng vạng/đêm) — 0 pop!
        float nightMix = smoothstep(0.08, 0.76, uNight);
        vec3 col = mix(daySky, artSky, nightMix);
        // Phần dưới chân trời hoà mượt về màu sương/đáy trời
        float belowMask = smoothstep(0.06, -0.10, h);
        col = mix(col, mix(uFogColor, uSkyBottom, 0.45), belowMask * (0.72 + 0.2 * nightMix));

        // 3) Dải Ngân Hà (Milky Way / Thiên Hà) kiểu thuỷ mặc nhẹ nhàng trên vòm đêm
        float mwVis = smoothstep(0.35, 0.88, uNight) * smoothstep(0.03, 0.26, h);
        if (mwVis > 0.002) {
          vec3 galN = normalize(vec3(0.46, 0.62, -0.63));
          vec3 galU = normalize(cross(vec3(0.0, 1.0, 0.0), galN));
          vec3 galV = cross(galN, galU);
          float glat = dot(dir, galN);
          float band = exp(-glat * glat * 18.0);
          // Chiếu liên tục lên mặt phẳng ngân hà → 0 đường nối (seam) ở mọi góc thiên cầu
          vec2 gUv = vec2(dot(dir, galU), dot(dir, galV)) * 2.8 + vec2(glat * 1.6, -glat * 1.2);
          vec2 warp = vec2(fbm3(gUv + vec2(2.4, 1.1)), fbm3(gUv + vec2(6.7, 4.3)));
          float neb = fbm4(gUv * 1.45 + warp * 1.35);
          float rift = 1.0 - 0.65 * exp(-glat * glat * 95.0) * smoothstep(0.36, 0.72, fbm3(gUv * 2.3 - warp * 0.9));
          float dust = smoothstep(0.28, 0.78, neb) * band * rift;
          // Dịu bớt quanh ánh trăng sáng
          float moonWash = 1.0 - 0.55 * pow(max(dot(dir, uMoonDir), 0.0), 4.0) * uMoonVis;
          vec3 mwCol = mix(vec3(0.11, 0.16, 0.30), vec3(0.28, 0.27, 0.34), smoothstep(0.45, 0.78, neb));
          col += mwCol * dust * mwVis * moonWash * 0.52;
        }

        // 4) Quầng tán xạ ánh trăng trên nền trời đêm
        float moonDot = max(dot(dir, uMoonDir), 0.0);
        float moonScatter = pow(moonDot, 10.0) * 0.14 + pow(moonDot, 3.0) * 0.04;
        col += vec3(0.28, 0.38, 0.62) * moonScatter * uMoonVis * smoothstep(-0.05, 0.15, h);

        // 5) Hoà đường chân trời mượt vào màu sương (không lộ vạch chia)
        float horFog = exp(-abs(h) * 14.0) * 0.42;
        col = mix(col, uFogColor, horFog);

        col = clamp(col, vec3(0.0), vec3(1.06));
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });

  const mesh = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), mat);
  mesh.name = 'sky-celestial-dome';
  mesh.isSky = true;
  mesh.renderOrder = -20;
  mesh.frustumCulled = false;
  return mesh;
}

// --- 6. MẶT TRĂNG AAA BÁM CAMERA (ĐỊA HÌNH NGUYỆT HẢI + PHA + QUẦNG SÁNG) ---
export function createMoonMesh() {
  const geo = new THREE.PlaneGeometry(1, 1);
  const mat = new THREE.ShaderMaterial({
    name: 'MoonAAA',
    uniforms: {
      uMoonVis:  SHARED_ATM.uMoonVis,
      uNight:    SHARED_ATM.uNight,
      uSkyMid:   SHARED_ATM.uSkyMid,
      uFogColor: SHARED_ATM.uFogColor,
    },
    transparent: true,
    depthWrite: false,
    depthTest: true,
    fog: false,
    toneMapped: true,
    vertexShader: /* glsl */`
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */`
      uniform float uMoonVis;
      uniform float uNight;
      uniform vec3 uSkyMid;
      uniform vec3 uFogColor;
      varying vec2 vUv;

      ${GLSL_NOISE}

      void main() {
        if (uMoonVis < 0.004) discard;
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        if (r > 1.0) discard;

        const float R_DISC = 0.24;
        vec3 col = vec3(0.0);
        float alpha = 0.0;

        // Quầng trong vàng bạc ấm + vựng trăng rộng lam ngân (không lộ cạnh vuông)
        float outerFade = smoothstep(1.0, 0.22, r);
        float innerGlow = exp(-max(r - R_DISC, 0.0) * 9.0) * 0.42 * outerFade;
        float corona = exp(-r * 3.1) * 0.24 * outerFade;
        vec3 haloCol = vec3(0.95, 0.91, 0.80) * innerGlow + vec3(0.50, 0.65, 0.92) * corona;

        // Đĩa trăng sắc nét có địa hình nguyệt hải (maria) & miệng hố nhẹ
        float discMask = 1.0 - smoothstep(R_DISC - 0.007, R_DISC + 0.005, r);
        if (discMask > 0.001) {
          vec2 lp = p / R_DISC;
          float r2 = dot(lp, lp);
          float nz = sqrt(max(0.0, 1.0 - min(r2, 1.0)));
          vec3 N = normalize(vec3(lp, nz));

          // Nguyệt hải kiểu Á Đông (bóng cây đa / thỏ ngọc tự nhiên) + chi tiết hố nhỏ
          float mariaBase = fbm4(lp * 2.4 + vec2(1.85, -0.95));
          float mariaDetail = fbm3(lp * 6.5 + vec2(-2.1, 3.4));
          float maria = smoothstep(0.42, 0.68, mariaBase * 0.78 + mariaDetail * 0.22);
          // Vành hố sáng nhẹ (Tycho / highland rays)
          float crater = smoothstep(0.62, 0.82, vnoise(lp * 11.0 + vec2(4.2, -1.7))) * 0.12;

          // Pha trăng tròn khuyết nhẹ (~88% sáng — có khối cầu thật, không bẹt)
          vec3 phaseLight = normalize(vec3(0.42, 0.22, 0.88));
          float ndl = dot(N, phaseLight);
          float phase = smoothstep(-0.22, 0.36, ndl);
          float limb = pow(max(nz, 0.0), 0.28);

          vec3 highland = vec3(0.94, 0.91, 0.83) + vec3(crater);
          vec3 mareCol  = vec3(0.56, 0.60, 0.68);
          vec3 surf = mix(highland, mareCol, maria * 0.64);
          // Ánh phản xạ trái đất rất dịu phần tối
          vec3 lit = surf * (0.14 + 0.86 * phase) * (0.72 + 0.28 * limb);
          // Sắc ấm nhẹ lúc trăng mới mọc / chạng vạng
          lit = mix(lit * vec3(1.0, 0.88, 0.72), lit, smoothstep(0.35, 0.85, uNight));

          col = mix(haloCol, lit, discMask);
          alpha = max(discMask, clamp((innerGlow + corona) * 1.15, 0.0, 0.85));
        } else {
          col = haloCol;
          alpha = clamp((innerGlow + corona) * 1.15, 0.0, 0.85);
        }

        alpha *= uMoonVis;
        if (alpha < 0.003) discard;
        col = clamp(col, vec3(0.0), vec3(0.95));
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'moon-aaa';
  mesh.scale.setScalar(168);
  mesh.renderOrder = -18;
  mesh.frustumCulled = false;

  const update = (camera) => {
    const vis = SHARED_ATM.uMoonVis.value > 0.004;
    mesh.visible = vis;
    if (!vis) return;
    mesh.position.copy(camera.position).addScaledVector(SHARED_ATM.uMoonDir.value, 680);
    mesh.quaternion.copy(camera.quaternion);
  };

  return {
    mesh,
    material: mat,
    update,
    dispose() { geo.dispose(); mat.dispose(); },
  };
}

// --- 7. SAO ĐA NHIỆT ĐỘ LẤP LÁNH + TỤ DẢI NGÂN HÀ (1 DRAW CALL) -------------
export function createStarField(count = 1400) {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(count * 3);
  const col = new Float32Array(count * 3);
  const size = new Float32Array(count);
  const phase = new Float32Array(count * 2); // [phase, twinkleFreq]

  const r = rng(77);
  // Bảng nhiệt độ sao thực tế (K ấm, G ngà, A trắng trong, B lam ngọc)
  const PAL = [
    new THREE.Color('#ffd3a1'), // K-class ấm vàng
    new THREE.Color('#fff4e2'), // F/G-class trắng ngà
    new THREE.Color('#eef5ff'), // A-class trắng xanh tinh khiết
    new THREE.Color('#a4cbff'), // B-class lam bích
  ];
  const galN = new THREE.Vector3(0.46, 0.62, -0.63).normalize();
  const galU = new THREE.Vector3(0, 1, 0).cross(galN).normalize();
  const galV = new THREE.Vector3().crossVectors(galN, galU).normalize();
  const dir = new THREE.Vector3();

  for (let i = 0; i < count; i++) {
    // 32% sao tập trung dọc dải Ngân Hà, 68% phủ đều vòm trên
    if (i < count * 0.32) {
      const lon = r() * Math.PI * 2;
      const lat = (r() + r() - 1.0) * 0.24;
      dir.set(0, 0, 0)
        .addScaledVector(galU, Math.cos(lon) * Math.cos(lat))
        .addScaledVector(galV, Math.sin(lon) * Math.cos(lat))
        .addScaledVector(galN, Math.sin(lat))
        .normalize();
      if (dir.y < 0.03) dir.y = Math.abs(dir.y) + 0.04;
      dir.normalize();
    } else {
      const az = r() * Math.PI * 2;
      const sinE = 0.035 + Math.pow(r(), 1.15) * 0.965;
      const cosE = Math.sqrt(Math.max(0, 1 - sinE * sinE));
      dir.set(Math.cos(az) * cosE, sinE, Math.sin(az) * cosE);
    }

    const R = 650;
    pos[i * 3]     = dir.x * R;
    pos[i * 3 + 1] = dir.y * R;
    pos[i * 3 + 2] = dir.z * R;

    const tc = r();
    const c = tc < 0.22 ? PAL[0] : tc < 0.60 ? PAL[1] : tc < 0.84 ? PAL[2] : PAL[3];
    const br = 0.65 + 0.35 * r();
    col[i * 3]     = c.r * br;
    col[i * 3 + 1] = c.g * br;
    col[i * 3 + 2] = c.b * br;

    // Phân bố cấp sao luỹ thừa: đa số tinh tú nhỏ sắc, vài chục sao sáng dẫn đường
    size[i] = 1.35 + Math.pow(r(), 4.2) * 3.6;
    phase[i * 2]     = r() * Math.PI * 2;
    phase[i * 2 + 1] = 1.4 + r() * 2.8;
  }

  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
  geo.setAttribute('aPhase', new THREE.BufferAttribute(phase, 2));

  const mat = new THREE.ShaderMaterial({
    name: 'StarFieldAAA',
    uniforms: {
      uTime:       SHARED_ATM.uTime,
      uNight:      SHARED_ATM.uNight,
      uMoonDir:    SHARED_ATM.uMoonDir,
      uMoonVis:    SHARED_ATM.uMoonVis,
      uPixelRatio: SHARED_ATM.uPixelRatio,
    },
    transparent: true,
    depthWrite: false,
    depthTest: true,
    blending: THREE.AdditiveBlending,
    fog: false,
    toneMapped: true,
    vertexShader: /* glsl */`
      attribute vec3 aColor;
      attribute float aSize;
      attribute vec2 aPhase;
      uniform float uTime;
      uniform float uNight;
      uniform vec3 uMoonDir;
      uniform float uMoonVis;
      uniform float uPixelRatio;

      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        vec3 dir = normalize(position);
        float horFade = smoothstep(0.025, 0.22, dir.y);
        float nightFade = smoothstep(0.24, 0.82, uNight);
        // Nhấp nháy mạnh hơn gần chân trời như tán xạ khí quyển thật
        float scintAmp = mix(0.32, 0.14, clamp(dir.y * 2.0, 0.0, 1.0));
        float tw = 1.0 - scintAmp + scintAmp * (0.5 + 0.5 * sin(uTime * aPhase.y + aPhase.x));
        // Sao dịu bớt ngay cạnh đĩa trăng
        float nearMoon = 1.0 - 0.72 * smoothstep(0.95, 0.996, dot(dir, uMoonDir)) * uMoonVis;

        vColor = aColor;
        vAlpha = horFade * nightFade * tw * nearMoon;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = clamp(aSize * uPixelRatio, 1.2, 7.5);
      }
    `,
    fragmentShader: /* glsl */`
      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        if (vAlpha < 0.005) discard;
        vec2 p = gl_PointCoord * 2.0 - 1.0;
        float r2 = dot(p, p);
        if (r2 > 1.0) discard;
        float core = exp(-r2 * 6.5);
        float halo = 0.28 * exp(-r2 * 1.9);
        float k = (core + halo) * vAlpha;
        vec3 c = clamp(vColor * k, vec3(0.0), vec3(0.86));
        gl_FragColor = vec4(c, k);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });

  const points = new THREE.Points(geo, mat);
  points.name = 'stars-aaa';
  points.renderOrder = -19;
  points.frustumCulled = false;

  const update = (camera) => {
    const vis = SHARED_ATM.uNight.value > 0.22;
    points.visible = vis;
    if (vis) points.position.copy(camera.position);
  };

  return {
    points,
    material: mat,
    update,
    dispose() { geo.dispose(); mat.dispose(); },
  };
}

// --- 8. VÒM MÂY TẦNG VOLUMETRIC FBM TRÊN ĐỈNH ĐẦU (1 DRAW CALL, 0 VRAM) -----
export function createSkyClouds({ quality = 'mid' } = {}) {
  const geo = new THREE.SphereGeometry(520, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.54);
  const isLow = quality === 'low';
  const mat = new THREE.ShaderMaterial({
    name: 'SkyCloudsVolumetricAAA',
    uniforms: {
      uTime:       SHARED_ATM.uTime,
      uWindOffset: SHARED_ATM.uWindOffset,
      uWindDir:    SHARED_ATM.uWindDir,
      uSunDir:     SHARED_ATM.uSunDir,
      uMoonDir:    SHARED_ATM.uMoonDir,
      uSunColor:   SHARED_ATM.uSunColor,
      uSkyTop:     SHARED_ATM.uSkyTop,
      uSkyMid:     SHARED_ATM.uSkyMid,
      uFogColor:   SHARED_ATM.uFogColor,
      uNight:      SHARED_ATM.uNight,
      uMoonVis:    SHARED_ATM.uMoonVis,
      uCloudCover: SHARED_ATM.uCloudCover,
      uCameraY:    SHARED_ATM.uCameraY,
    },
    side: THREE.BackSide,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    fog: false,
    toneMapped: true,
    vertexShader: /* glsl */`
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */`
      uniform float uTime;
      uniform vec2 uWindOffset;
      uniform vec2 uWindDir;
      uniform vec3 uSunDir;
      uniform vec3 uMoonDir;
      uniform vec3 uSunColor;
      uniform vec3 uSkyTop;
      uniform vec3 uSkyMid;
      uniform vec3 uFogColor;
      uniform float uNight;
      uniform float uMoonVis;
      uniform float uCloudCover;
      uniform float uCameraY;

      varying vec3 vDir;

      ${GLSL_NOISE}

      // Mật độ mây tích tầng giữa (domain-warped billowy cumulus)
      float cumulusSample(vec2 p, float cover) {
        vec2 w = vec2(fbm3(p * 0.55 + vec2(3.1, 1.7)), fbm3(p * 0.55 + vec2(8.4, 5.2)));
        float base = ${isLow ? 'fbm3' : 'fbm4'}(p + (w - 0.5) * 0.72);
        // Tạo khối bồng bềnh (billow) mềm mại
        float puff = 1.0 - abs(vnoise(p * 2.15 + w * 0.4) * 2.0 - 1.0);
        float d = base * 0.76 + puff * 0.24;
        float thresh = 0.66 - cover * 0.26;
        return smoothstep(thresh, thresh + 0.30, d);
      }

      void main() {
        vec3 dir = normalize(vDir);
        float y = dir.y;
        if (y < 0.015) discard;

        // Chiếu lên vỏ cầu khí quyển cong → mây thu nhỏ sâu hút về chân trời
        float altLift = 1.0 + clamp(uCameraY / 1600.0, 0.0, 0.35);
        vec2 proj = dir.xz / (y + 0.175);
        vec2 windUV = uWindOffset * 0.00055;

        // --- Lớp 1: Mây ti cao mỏng (wispy cirrus) kéo nhẹ theo chiều gió
        vec2 wDir = normalize(uWindDir + vec2(1e-4, 0.0));
        vec2 wPerp = vec2(-wDir.y, wDir.x);
        vec2 pCir = proj * (0.42 * altLift) - windUV * 0.65;
        vec2 cStretch = vec2(dot(pCir, wDir) * 0.45, dot(pCir, wPerp) * 1.65);
        float cirWarp = fbm3(cStretch * 0.9 + vec2(4.2, -2.1));
        float cirRaw = fbm3(cStretch * 1.85 + vec2(cirWarp * 0.9, -cirWarp * 0.5));
        float cirrus = smoothstep(0.55, 0.84, cirRaw) * 0.34;

        // --- Lớp 2: Mây tích bồng bềnh tầng giữa (billowing cumulus)
        vec2 pCum = proj * (0.68 * altLift) - windUV * 1.15;
        float cum = cumulusSample(pCum, uCloudCover);

        // Độ dày quang học về hướng ánh sáng (Beer-Lambert + hiệu ứng powder)
        vec3 activeLight = mix(uSunDir, uMoonDir, smoothstep(0.45, 0.88, uNight));
        vec2 lightOff = normalize(activeLight.xz + vec2(1e-4, 0.0)) * 0.11;
        float cumLight = cumulusSample(pCum + lightOff, uCloudCover);
        float opticalDepth = max(0.0, cumLight - cum) * 2.4 + cum * 0.85;
        float transmittance = exp(-opticalDepth * 1.38);
        float powder = 1.0 - 0.34 * exp(-cum * 3.8);
        float lit = clamp(transmittance * (0.55 + 0.55 * powder), 0.0, 1.0);

        // Tán xạ thuận Henyey-Greenstein (viền bạc / vàng kim quanh mặt trời)
        float cosSun = dot(dir, uSunDir);
        float sunSilver = (hgPhase(cosSun, 0.68) * 0.52 + hgPhase(cosSun, -0.22) * 0.14)
                        * smoothstep(-0.02, 0.12, uSunDir.y) * (1.0 - smoothstep(0.5, 0.9, uNight));
        float cosMoon = dot(dir, uMoonDir);
        float moonSilver = pow(max(cosMoon, 0.0), 7.0) * 0.36 * uMoonVis;

        // Bảng màu 24 giờ: ngày sáng ấm · hoàng hôn hồng mơ/cam đào · đêm xanh chàm ánh trăng (KHÔNG trắng bệch!)
        float twilight = smoothstep(0.08, 0.42, uNight) * (1.0 - smoothstep(0.55, 0.94, uNight));
        float nightK = smoothstep(0.28, 0.88, uNight);

        vec3 dayLit  = mix(vec3(0.92, 0.90, 0.85), uSunColor * 0.98, 0.55);
        vec3 dayShad = mix(uSkyTop, uSkyMid, 0.48) * 0.66;

        vec3 duskLit  = vec3(0.95, 0.68, 0.52);
        vec3 duskShad = vec3(0.42, 0.30, 0.40);

        vec3 nightLit  = vec3(0.32, 0.40, 0.58);
        vec3 nightShad = vec3(0.08, 0.11, 0.21);

        vec3 cLit  = mix(mix(dayLit, duskLit, twilight * 0.85), nightLit, nightK);
        vec3 cShad = mix(mix(dayShad, duskShad, twilight * 0.85), nightShad, nightK);

        vec3 cumCol = mix(cShad, cLit, smoothstep(0.06, 0.88, lit));
        // Viền vàng bạc quanh mặt trời & viền bạc lạnh quanh mặt trăng
        vec3 silverCol = mix(vec3(1.0, 0.72, 0.44), vec3(1.0, 0.95, 0.86), smoothstep(0.04, 0.28, uSunDir.y));
        cumCol += silverCol * sunSilver * (1.0 - cum * 0.45) * 0.55;
        cumCol += vec3(0.48, 0.60, 0.86) * moonSilver * (1.0 - cum * 0.35);

        // Màu mây ti cao (bắt ráng chiều sớm/muộn rất đẹp)
        vec3 cirCol = mix(cLit * 0.96, vec3(0.96, 0.66, 0.56), twilight * 0.72);
        cirCol = mix(cirCol, vec3(0.26, 0.34, 0.50), nightK);

        // Gộp 2 lớp mây
        float cumA = cum * 0.86;
        float cirA = cirrus * (1.0 - cumA * 0.82);
        float totalA = clamp(cumA + cirA, 0.0, 0.90);
        vec3 col = (cumCol * cumA + cirCol * cirA) / max(totalA, 0.001);

        // Hoà mờ mượt vào đường chân trời (không răng cưa xa)
        float horFade = smoothstep(0.02, 0.18, y);
        col = mix(uFogColor, col, smoothstep(0.02, 0.28, y));
        float alpha = totalA * horFade;
        if (alpha < 0.004) discard;

        // Kẹp an toàn dưới ngưỡng UnrealBloomPass (< 0.92)
        col = clamp(col, vec3(0.0), vec3(0.89));
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'sky-clouds-aaa';
  mesh.renderOrder = -16;
  mesh.frustumCulled = false;

  const update = (camera) => {
    mesh.position.copy(camera.position);
  };

  return {
    mesh,
    material: mat,
    update,
    dispose() { geo.dispose(); mat.dispose(); },
  };
}

// --- 9. HÌNH HỌC MÂY TÍCH 3D ĐA THÙY 4 BIẾN THỂ (SCULPTED CUMULUS CLUSTERS) --
let _CUMULUS_VARIANTS = null;

/** Sinh 4 biến thể lưới mây tích 3D đa thùy đáy phẳng đỉnh bồng, pháp tuyến volumetric mềm. */
export function getCumulusVariants() {
  if (_CUMULUS_VARIANTS) return _CUMULUS_VARIANTS;

  // Mỗi biến thể: danh sách thùy [ox, oy, oz, rx, ry, rz]
  const SPECS = [
    // 0: Băng mây rộng 3 đỉnh bồng bềnh
    [
      [0.0, 0.16, 0.0, 0.92, 0.62, 0.78],
      [-0.78, 0.06, 0.18, 0.68, 0.46, 0.62],
      [0.82, 0.10, -0.14, 0.72, 0.50, 0.64],
      [-0.36, 0.46, -0.08, 0.54, 0.48, 0.52],
      [0.40, 0.42, 0.12, 0.50, 0.44, 0.48],
      [-1.32, -0.06, 0.04, 0.46, 0.30, 0.44],
      [1.36, -0.04, 0.08, 0.48, 0.32, 0.45],
      [0.05, 0.02, 0.58, 0.56, 0.36, 0.46],
    ],
    // 1: Tháp mây cumulus đỉnh cao hùng vĩ
    [
      [0.0, 0.42, 0.0, 0.78, 0.74, 0.74],
      [0.06, 0.82, -0.05, 0.48, 0.46, 0.46],
      [-0.68, 0.12, 0.22, 0.66, 0.44, 0.62],
      [0.72, 0.16, 0.15, 0.64, 0.46, 0.58],
      [-0.24, 0.08, -0.58, 0.62, 0.42, 0.56],
      [0.34, 0.06, 0.56, 0.58, 0.38, 0.54],
      [-1.15, -0.05, -0.10, 0.44, 0.28, 0.42],
      [1.14, -0.02, -0.18, 0.46, 0.30, 0.44],
    ],
    // 2: Dải mây xuôi gió (wind-sheared shelf)
    [
      [-0.18, 0.18, 0.0, 1.05, 0.46, 0.64],
      [0.72, 0.24, 0.06, 0.76, 0.44, 0.56],
      [-0.96, 0.04, -0.08, 0.72, 0.36, 0.54],
      [1.42, 0.06, -0.04, 0.54, 0.30, 0.42],
      [-1.55, -0.06, 0.06, 0.44, 0.24, 0.38],
      [0.24, 0.44, -0.06, 0.56, 0.38, 0.46],
      [-0.50, 0.34, 0.16, 0.48, 0.32, 0.42],
    ],
    // 3: Cụm sóng mây gối tầng (rolling cloud bank)
    [
      [0.0, 0.12, 0.0, 0.88, 0.52, 0.82],
      [-0.66, 0.28, -0.24, 0.62, 0.48, 0.58],
      [0.64, 0.22, 0.26, 0.64, 0.46, 0.60],
      [-0.42, 0.06, 0.56, 0.58, 0.36, 0.52],
      [0.54, 0.08, -0.52, 0.56, 0.38, 0.50],
      [0.0, 0.50, 0.06, 0.52, 0.42, 0.50],
      [-1.12, -0.04, 0.14, 0.46, 0.28, 0.44],
      [1.12, -0.02, -0.08, 0.48, 0.30, 0.44],
    ],
  ];

  _CUMULUS_VARIANTS = SPECS.map((lobes, vi) => {
    const r = rng(401 + vi * 37);
    const parts = [];
    for (let li = 0; li < lobes.length; li++) {
      const [ox, oy, oz, rx, ry, rz] = lobes[li];
      const g = new THREE.IcosahedronGeometry(1, 2);
      const pos = g.attributes.position;
      const ph1 = r() * 6.28, ph2 = r() * 6.28, ph3 = r() * 6.28;
      for (let i = 0; i < pos.count; i++) {
        let x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
        // Biến dạng hữu cơ nhẹ để không giống hình cầu nguyên thủy
        const bump = 1.0
          + 0.11 * Math.sin(x * 3.2 + ph1) * Math.cos(z * 2.9 + ph2)
          + 0.07 * Math.sin((y + x) * 4.3 + ph3);
        x *= rx * bump;
        // Làm đáy hơi phẳng (mức ngưng tụ LCL thật của mây tích)
        y = (y < 0 ? y * 0.42 : y) * ry * bump;
        z *= rz * bump;
        pos.setXYZ(i, x + ox, y + oy, z + oz);
      }
      g.computeVertexNormals();
      const nonIdx = g.index ? g.toNonIndexed() : g;
      if (nonIdx !== g) g.dispose();
      parts.push(nonIdx);
    }

    const merged = mergeGeometries(parts, false);
    parts.forEach((g) => g.dispose());

    // Tính dải Y và chuẩn hoá pháp tuyến volumetric (pha pháp tuyến thùy + pháp tuyến tâm cụm)
    const p = merged.attributes.position;
    const n = merged.attributes.normal;
    let minY = Infinity, maxY = -Infinity, maxR = 0.01;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
      const rad = Math.hypot(x, y, z);
      if (rad > maxR) maxR = rad;
    }
    const spanY = Math.max(0.01, maxY - minY);
    const info = new Float32Array(p.count * 3); // [hNorm, puffAO, seed]
    const vN = new THREE.Vector3(), vC = new THREE.Vector3();

    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const hNorm = Math.min(1, Math.max(0, (y - minY) / spanY));
      vN.set(n.getX(i), n.getY(i), n.getZ(i));
      vC.set(x, (y - minY) * 1.15 - spanY * 0.25, z);
      if (vC.lengthSq() > 1e-5) vC.normalize(); else vC.set(0, 1, 0);
      // Pha 58% pháp tuyến cụm → khối mây mượt như bông, không bị rãnh tối kiểu chùm nho
      vN.lerp(vC, 0.58).normalize();
      n.setXYZ(i, vN.x, vN.y, vN.z);

      const radial = Math.min(1, Math.hypot(x, (y - minY) * 0.8, z) / maxR);
      const ao = Math.min(1, Math.max(0.32, 0.36 + radial * 0.42 + hNorm * 0.28));
      const seed = (Math.sin(x * 4.1 + z * 3.7 + vi) * 0.5 + 0.5);
      info[i * 3]     = hNorm;
      info[i * 3 + 1] = ao;
      info[i * 3 + 2] = seed;
    }
    merged.setAttribute('aCloudInfo', new THREE.BufferAttribute(info, 3));
    merged.computeBoundingSphere();
    return merged;
  });

  return _CUMULUS_VARIANTS;
}

/** Vật liệu mây 3D chiếu sáng mặt trời + tán xạ xuyên mây (SSS) + viền sáng + trôi GPU. */
export function createCumulusMaterial({
  fogScale = 0.55,
  driftAmp = 1.0,
  realmInfluence = 0.0,
  softBase = 0.22,
  opacity = 0.94,
} = {}) {
  return new THREE.ShaderMaterial({
    name: 'Cumulus3DAAA',
    uniforms: {
      uTime:       SHARED_ATM.uTime,
      uWindOffset: SHARED_ATM.uWindOffset,
      uWindDir:    SHARED_ATM.uWindDir,
      uSunDir:     SHARED_ATM.uSunDir,
      uMoonDir:    SHARED_ATM.uMoonDir,
      uSunColor:   SHARED_ATM.uSunColor,
      uSkyTop:     SHARED_ATM.uSkyTop,
      uSkyMid:     SHARED_ATM.uSkyMid,
      uFogColor:   SHARED_ATM.uFogColor,
      uFogDensity: SHARED_ATM.uFogDensity,
      uNight:      SHARED_ATM.uNight,
      uMoonVis:    SHARED_ATM.uMoonVis,
      uRealmTint:  SHARED_ATM.uRealmTint,
      uRealmMix:   SHARED_ATM.uRealmMix,
      uFogScale:   { value: fogScale },
      uDriftAmp:   { value: driftAmp },
      uRealmInf:   { value: realmInfluence },
      uSoftBase:   { value: softBase },
      uOpacity:    { value: opacity },
    },
    transparent: true,
    depthWrite: true,
    side: THREE.FrontSide,
    fog: false,
    toneMapped: true,
    vertexShader: /* glsl */`
      attribute vec3 aCloudInfo;
      attribute vec4 aInstMeta; // [driftSpeed, phase, wrapSpan, alphaScale]

      uniform float uTime;
      uniform vec2 uWindOffset;
      uniform vec2 uWindDir;
      uniform float uDriftAmp;

      varying vec3 vNormalW;
      varying vec3 vWorldPos;
      varying vec3 vInfo;
      varying float vAlphaScale;

      void main() {
        vInfo = aCloudInfo;
        vAlphaScale = aInstMeta.w;

        // Thở nhẹ bồng bềnh theo thời gian trên GPU (0 CPU)
        float ph = aInstMeta.y;
        float breathe = 1.0 + 0.035 * sin(uTime * 0.35 + ph + aCloudInfo.z * 3.14);
        vec3 localP = position * vec3(1.0, breathe, 1.0);
        localP.y += sin(uTime * 0.24 + ph) * 0.06;

        #ifdef USE_INSTANCING
          vec4 wp = modelMatrix * instanceMatrix * vec4(localP, 1.0);
          mat3 nMat = mat3(modelMatrix) * mat3(instanceMatrix);
        #else
          vec4 wp = modelMatrix * vec4(localP, 1.0);
          mat3 nMat = mat3(modelMatrix);
        #endif

        // Trôi tuần hoàn nhẹ theo chiều gió toàn cục (giữ nguyên quanh vị trí neo, không bao giờ bay mất)
        float driftCycle = sin(uTime * 0.045 * aInstMeta.x + ph) * aInstMeta.z * uDriftAmp;
        wp.xz += uWindDir * driftCycle;

        vWorldPos = wp.xyz;
        vNormalW = normalize(nMat * normal + vec3(0.0, 1e-5, 0.0));
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */`
      uniform vec3 uSunDir;
      uniform vec3 uMoonDir;
      uniform vec3 uSunColor;
      uniform vec3 uSkyTop;
      uniform vec3 uSkyMid;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      uniform float uNight;
      uniform float uMoonVis;
      uniform vec3 uRealmTint;
      uniform float uRealmMix;
      uniform float uFogScale;
      uniform float uRealmInf;
      uniform float uSoftBase;
      uniform float uOpacity;

      varying vec3 vNormalW;
      varying vec3 vWorldPos;
      varying vec3 vInfo;
      varying float vAlphaScale;

      ${GLSL_NOISE}

      void main() {
        vec3 N = normalize(vNormalW);
        vec3 toCam = cameraPosition - vWorldPos;
        float dist = length(toCam);
        vec3 V = toCam / max(dist, 1e-4);

        float hNorm = vInfo.x;
        float ao = vInfo.y;

        // Chi tiết gợn bông thủ tục nhẹ trên bề mặt mây (tránh vẻ bóng nhựa nhẵn)
        float puffNoise = vnoise(vWorldPos.xz * 0.022 + vec2(vWorldPos.y * 0.035, 0.0)) * 0.65
                        + vnoise(vWorldPos.xz * 0.055 - vec2(0.0, vWorldPos.y * 0.06)) * 0.35;
        float detail = (puffNoise - 0.5) * 0.22;

        // Chiếu sáng bọc mềm (wrapped diffuse) theo mặt trời ngày / mặt trăng đêm
        float nightK = smoothstep(0.28, 0.88, uNight);
        float twilight = smoothstep(0.08, 0.42, uNight) * (1.0 - smoothstep(0.55, 0.94, uNight));
        vec3 L = normalize(mix(uSunDir, uMoonDir, smoothstep(0.42, 0.88, uNight)) + vec3(0.0, 1e-5, 0.0));

        float wrap = clamp((dot(N, L) + 0.62) / 1.62, 0.0, 1.0);
        // Nhìn từ dưới lên (camera thấp hơn mây): giữ sáng phản xạ mềm từ mặt đất/mây xung quanh
        float lookingUp = smoothstep(vWorldPos.y + 15.0, vWorldPos.y - 35.0, cameraPosition.y);
        float lit = clamp((wrap * (0.52 + 0.48 * hNorm) + lookingUp * 0.22) * ao + detail, 0.0, 1.0);

        // Bảng màu 24h (đêm xanh bạc dịu, không trắng bệch)
        vec3 dayTop  = mix(vec3(0.93, 0.91, 0.87), uSunColor * 0.97, 0.52);
        vec3 dayBot  = mix(uSkyTop, uSkyMid, 0.58) * 0.70;

        vec3 duskTop = vec3(0.95, 0.68, 0.50);
        vec3 duskBot = vec3(0.44, 0.31, 0.42);

        vec3 nightTop = vec3(0.28, 0.38, 0.56);
        vec3 nightBot = vec3(0.08, 0.12, 0.23);

        vec3 cTop = mix(mix(dayTop, duskTop, twilight * 0.85), nightTop, nightK);
        vec3 cBot = mix(mix(dayBot, duskBot, twilight * 0.85), nightBot, nightK);

        // Sắc cõi Cửu Trọng Thiên nhẹ nhàng khi bật uRealmInf (đêm hãm sáng giữ chàm ngân, KHÔNG trắng bệch!)
        if (uRealmInf > 0.01 && uRealmMix > 0.01) {
          float rm = uRealmInf * uRealmMix * mix(1.0, 0.38, nightK);
          vec3 realmLit = uRealmTint * mix(1.0, 0.42, nightK);
          cTop = mix(cTop, mix(cTop, realmLit, 0.42), rm);
          cBot = mix(cBot, cBot * (0.74 + 0.40 * uRealmTint), rm);
        }

        vec3 col = mix(cBot, cTop, smoothstep(0.06, 0.92, lit));

        // Tán xạ xuyên mây (subsurface forward scatter) & viền Fresnel mềm
        float ndv = clamp(dot(N, V), 0.0, 1.0);
        float fresnel = pow(1.0 - ndv, 2.2);
        float backScatter = pow(max(dot(-V, L), 0.0), 3.6) * (1.15 - ao * 0.42);
        vec3 nightRim = vec3(0.42, 0.56, 0.86) * (0.45 + 0.55 * uMoonVis);
        vec3 rimCol = mix(mix(uSunColor, vec3(1.0, 0.72, 0.48), twilight), nightRim, nightK);
        col += rimCol * (backScatter * 0.32 + fresnel * 0.15 * (0.45 + 0.55 * wrap));

        // Sương luỹ thừa đồng bộ scene.fog (có hệ số uFogScale để biển mây xa vẫn giữ chiều sâu)
        float fd = uFogDensity * uFogScale * dist;
        float fogK = 1.0 - exp(-fd * fd);
        col = mix(col, uFogColor, clamp(fogK, 0.0, 0.90));

        // Chỉ làm mờ chân mây khi nhìn TỪ TRÊN xuống biển mây; nhìn TỪ DƯỚI lên (phố ngước nhìn đảo bay) giữ đáy mây dày bồng
        float fromAbove = 1.0 - lookingUp;
        float baseSoft = mix(1.0, smoothstep(0.0, max(uSoftBase, 0.01), hNorm + 0.06), fromAbove * step(0.005, uSoftBase));
        float rimSoft = mix(0.68, 1.0, smoothstep(0.0, 0.34, ndv));
        float alpha = uOpacity * vAlphaScale * baseSoft * rimSoft;
        if (alpha < 0.02) discard;

        col = clamp(col, vec3(0.0), vec3(0.88));
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

const REALM_K = { get value() { return SHARED_ATM.uRealmMix.value * 0.22; } }; // sắc khí 9 cõi trên mây khối
/** Tạo nhóm 4 InstancedMesh mây 3D từ danh sách cụm [{ x, y, z, sx, sy, sz, ry, v, drift, phase, span, alpha }]. */
function buildCloudInstancedGroup(items, mat, { name = 'clouds-3d', renderOrder = 3 } = {}) {
  if (LOCAL.banks && name !== 'world-rim-clouds') { mat.dispose(); return LOCAL.banks(items, { name, renderOrder, ...(name === 'heaven-cloud-banks-3d' ? { tint: { color: SHARED_ATM.uRealmTint, k: REALM_K } } : { keep: 0.7 }) }); } // Quang Học: mây khối dò tia
  const grp = new THREE.Group();
  grp.name = name;
  const variants = getCumulusVariants();
  const buckets = [[], [], [], []];
  for (let i = 0; i < items.length; i++) buckets[items[i].v & 3].push(items[i]);

  const meshes = [];
  for (let vi = 0; vi < 4; vi++) {
    const list = buckets[vi];
    if (!list.length) continue;
    const geo = variants[vi].clone();
    const meta = new Float32Array(list.length * 4);
    const im = new THREE.InstancedMesh(geo, mat, list.length);
    for (let i = 0; i < list.length; i++) {
      const it = list[i];
      _sV1.set(it.x, it.y, it.z);
      _sQ1.setFromAxisAngle(_UP, it.ry);
      _sV2.set(it.sx, it.sy, it.sz);
      im.setMatrixAt(i, _sM4.compose(_sV1, _sQ1, _sV2));
      meta[i * 4]     = it.drift ?? 1.0;
      meta[i * 4 + 1] = it.phase ?? (i * 1.37);
      meta[i * 4 + 2] = it.span ?? 16.0;
      meta[i * 4 + 3] = it.alpha ?? 1.0;
    }
    geo.setAttribute('aInstMeta', new THREE.InstancedBufferAttribute(meta, 4));
    im.instanceMatrix.needsUpdate = true;
    im.renderOrder = renderOrder;
    im.frustumCulled = false;
    grp.add(im);
    meshes.push(im);
  }

  return {
    group: grp,
    meshes,
    material: mat,
    dispose() {
      meshes.forEach((m) => m.geometry.dispose());
      mat.dispose();
    },
  };
}

// --- 10. BIỂN MÂY RÌA THẾ GIỚI 3D (THAY 70 PLANE → CHỈ 4 DRAW CALLS) --------
export function createRimCloudSea(edgeRadius = 3800, cloudSeaY = -70, { quality = 'mid' } = {}) {
  const count = quality === 'low' ? 56 : quality === 'mid' ? 76 : 96;
  const r = rng(31);
  const items = [];
  for (let i = 0; i < count; i++) {
    // Rải vòng đều quanh rìa thế giới r = 3572..7144, y = -58..-24
    const a = (i / count) * Math.PI * 2 + (r() - 0.5) * (Math.PI * 2 / count) * 0.85;
    const d = edgeRadius * 0.94 + r() * edgeRadius * 0.94;
    const baseS = 220 + r() * 240;
    items.push({
      x: Math.cos(a) * d,
      y: cloudSeaY + 12 + r() * 34, // -58..-24
      z: Math.sin(a) * d,
      sx: baseS * (1.05 + r() * 0.45),
      sy: baseS * (0.28 + r() * 0.20),
      sz: baseS * (0.95 + r() * 0.40),
      ry: r() * Math.PI * 2,
      v: i & 3,
      drift: 0.5 + r() * 0.9,
      phase: r() * Math.PI * 2,
      span: 45 + r() * 65,
      alpha: 0.86 + r() * 0.14,
    });
  }
  const mat = createCumulusMaterial({ fogScale: 0.34, driftAmp: 1.0, softBase: 0.16, opacity: 0.95 });
  return buildCloudInstancedGroup(items, mat, { name: 'world-rim-clouds', renderOrder: 2 });
}

// --- 11. KHÍ QUYỂN QUẬN ĐẢO BAY «THIÊN BÀN» (y = 460) -----------------------
export function createSkyDistrictAtmosphere(skyDistrict, skyBridges, skyY = 460, { quality = 'mid' } = {}) {
  const group = new THREE.Group();
  group.name = 'sky-district-atmosphere';

  // A) Tầng biển mây trung độ y = 345 (1 draw call, 0 texture VRAM, viền tròn tan mượt 0 cạnh vuông)
  const deckGeo = new THREE.CircleGeometry(2150, 64);
  deckGeo.rotateX(-Math.PI / 2);
  const isLow = quality === 'low';
  const deckMat = new THREE.ShaderMaterial({
    name: 'SkyDistrictCloudDeckAAA',
    uniforms: {
      uTime:       SHARED_ATM.uTime,
      uWindOffset: SHARED_ATM.uWindOffset,
      uSunDir:     SHARED_ATM.uSunDir,
      uMoonDir:    SHARED_ATM.uMoonDir,
      uSunColor:   SHARED_ATM.uSunColor,
      uSkyTop:     SHARED_ATM.uSkyTop,
      uSkyMid:     SHARED_ATM.uSkyMid,
      uFogColor:   SHARED_ATM.uFogColor,
      uFogDensity: SHARED_ATM.uFogDensity,
      uNight:      SHARED_ATM.uNight,
      uMoonVis:    SHARED_ATM.uMoonVis,
      uDeckY:      { value: 355.0 },
    },
    side: THREE.DoubleSide,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    fog: false,
    toneMapped: true,
    vertexShader: /* glsl */`
      varying vec3 vWorldPos;
      varying float vRadial;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vRadial = length(position.xz) / 2150.0;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */`
      uniform float uTime;
      uniform vec2 uWindOffset;
      uniform vec3 uSunDir;
      uniform vec3 uMoonDir;
      uniform vec3 uSunColor;
      uniform vec3 uSkyTop;
      uniform vec3 uSkyMid;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      uniform float uNight;
      uniform float uMoonVis;
      uniform float uDeckY;

      varying vec3 vWorldPos;
      varying float vRadial;

      ${GLSL_NOISE}

      float cloudWave(vec2 p) {
        vec2 w = vec2(fbm3(p * 0.55 + vec2(2.3, 4.1)), fbm3(p * 0.55 + vec2(7.1, 1.9)));
        float n = ${isLow ? 'fbm3' : 'fbm4'}(p + (w - 0.5) * 0.85);
        float billow = 1.0 - abs(vnoise(p * 2.1 + w * 0.35) * 2.0 - 1.0);
        return clamp(n * 0.74 + billow * 0.26, 0.0, 1.0);
      }

      void main() {
        float radFade = smoothstep(1.0, 0.36, vRadial);
        if (radFade < 0.004) discard;

        vec2 p = vWorldPos.xz * 0.0024 - uWindOffset * 0.0012;
        float h = cloudWave(p);
        float dens = smoothstep(0.32, 0.78, h);

        vec3 L = normalize(mix(uSunDir, uMoonDir, smoothstep(0.42, 0.88, uNight)) + vec3(0.0, 1e-5, 0.0));
        float hLight = cloudWave(p + normalize(L.xz + vec2(1e-4, 0.0)) * 0.14);
        float selfShadow = clamp(0.55 + (h - hLight) * 2.2 + (h - 0.45) * 0.75, 0.0, 1.0);

        float nightK = smoothstep(0.28, 0.88, uNight);
        float twilight = smoothstep(0.08, 0.42, uNight) * (1.0 - smoothstep(0.55, 0.94, uNight));

        vec3 dayHi  = mix(vec3(0.93, 0.91, 0.86), uSunColor * 0.98, 0.5);
        vec3 dayLo  = mix(uSkyTop, uSkyMid, 0.5) * 0.64;
        vec3 duskHi = vec3(0.96, 0.68, 0.50);
        vec3 duskLo = vec3(0.40, 0.29, 0.42);
        vec3 ngtHi  = vec3(0.30, 0.40, 0.58);
        vec3 ngtLo  = vec3(0.08, 0.12, 0.22);

        vec3 hi = mix(mix(dayHi, duskHi, twilight * 0.85), ngtHi, nightK);
        vec3 lo = mix(mix(dayLo, duskLo, twilight * 0.85), ngtLo, nightK);

        // Nhìn từ trên (y=460): biển mây dày rực nắng · nhìn từ mặt đất lên: màn mây thanh thoát ôm chân đảo
        float fromAbove = smoothstep(uDeckY - 25.0, uDeckY + 35.0, cameraPosition.y);
        vec3 col = mix(lo, hi, mix(0.25 + 0.55 * selfShadow, selfShadow, fromAbove));

        // Ánh rìa nắng/trăng khi nhìn nghiêng
        vec3 toCam = cameraPosition - vWorldPos;
        float dist = length(toCam);
        vec3 V = toCam / max(dist, 1e-4);
        float scatter = pow(max(dot(-V, L), 0.0), 4.5) * (1.0 - dens * 0.45);
        col += mix(uSunColor, vec3(0.5, 0.65, 0.92), nightK) * scatter * 0.28;

        // Sương khoảng cách dịu
        float fd = uFogDensity * 0.55 * dist;
        col = mix(col, uFogColor, clamp(1.0 - exp(-fd * fd), 0.0, 0.88));

        float maxA = mix(0.46, 0.88, fromAbove);
        float alpha = dens * radFade * maxA;
        if (alpha < 0.004) discard;

        col = clamp(col, vec3(0.0), vec3(0.88));
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const deckMesh = new THREE.Mesh(deckGeo, deckMat);
  deckMesh.position.set(0, 355, 0);
  deckMesh.renderOrder = 2;
  deckMesh.frustumCulled = false;
  if (LOCAL.sea) group.add(LOCAL.sea({ y0: 318, y1: 386, radius: 2600, cover: 0.50, size: 520, opacity: 0.075 }).group); // Quang Học: biển mây khối, thấy thành phố qua khe
  else group.add(deckMesh);

  // B) 4 biến thể cụm mây 3D bồng bềnh ôm kín vành & đáy chóp nón của CẢ 9 đảo bay + 4 cầu vân
  //    (từ dưới phố ngước lên thấy tiên đảo ẩn hiện trong mây bồng, KHÔNG còn đáy nón trơ trụi như UFO;
  //     trên mặt sân y = 460 mọi đỉnh mây giữ ≤ 456 nên không che lối đi!)
  const r = rng(146);
  const items = [];
  for (const s of skyDistrict) {
    const isMain = s.r > 200;
    const isMed  = s.r > 100 && !isMain;
    // Độ sâu chóp đáy nón thật (landmarks.js:291/311): chủ 125 m (y 335), vừa 63.5 m (y 396.5), nhỏ 44 m (y 416)
    const coneH = isMain ? 125 : isMed ? 64 : 44;

    // 1) Vành mây trên ôm sát chu vi đảo (đỉnh mây đảm bảo ≤ skyY - 6 = 454 < 460 kể cả nhịp thở GPU)
    const rimN = isMain ? (isLow ? 10 : 14) : isMed ? (isLow ? 6 : 9) : (isLow ? 5 : 7);
    for (let k = 0; k < rimN; k++) {
      const a = (k / rimN) * Math.PI * 2 + (r() - 0.5) * 0.28;
      const d = s.r * (0.82 + r() * 0.28);
      const sz = (isMain ? 76 : isMed ? 48 : 36) + r() * (isMain ? 30 : 20);
      const sy = Math.min(sz * (0.26 + r() * 0.08), isMain ? 22 : 16);
      const y = (skyY - 6) - sy * 1.45 - r() * 10;
      items.push({
        x: s.x + Math.cos(a) * d,
        y,
        z: s.z + Math.sin(a) * d,
        sx: sz * (1.15 + r() * 0.35),
        sy,
        sz: sz * (0.98 + r() * 0.35),
        ry: a + Math.PI * 0.5 + (r() - 0.5) * 0.6,
        v: items.length & 3,
        drift: 0.45 + r() * 0.55,
        phase: r() * Math.PI * 2,
        span: 10 + r() * 14,
        alpha: 0.90 + r() * 0.10,
      });
    }

    // 2) Tầng mây bồng ôm trọn thân chóp đáy nón (đỉnh mây ≤ skyY - 12 = 448)
    const underN = isMain ? (isLow ? 8 : 11) : isMed ? (isLow ? 4 : 6) : (isLow ? 3 : 5);
    for (let k = 0; k < underN; k++) {
      const a = (k / underN) * Math.PI * 2 + r() * 0.55;
      const d = s.r * (0.28 + r() * 0.44);
      const sz = (isMain ? 92 : isMed ? 54 : 40) + r() * (isMain ? 34 : 22);
      const sy = Math.min(sz * (0.30 + r() * 0.12), isMain ? 32 : 20);
      const y = Math.min((skyY - 12) - sy * 1.45, skyY - coneH * (0.50 + r() * 0.42));
      items.push({
        x: s.x + Math.cos(a) * d,
        y,
        z: s.z + Math.sin(a) * d,
        sx: sz * (1.15 + r() * 0.4),
        sy,
        sz: sz * (1.0 + r() * 0.35),
        ry: r() * Math.PI * 2,
        v: items.length & 3,
        drift: 0.5 + r() * 0.6,
        phase: r() * Math.PI * 2,
        span: 12 + r() * 16,
        alpha: 0.92 + r() * 0.08,
      });
    }

    // 3) Đám mây đệm ngay dưới đỉnh chóp nón đảo — nhìn từ phố lên như tiên đảo mọc ra từ biển mây
    const capSz = isMain ? 132 : isMed ? 74 : 56;
    const capSy = Math.min(capSz * 0.34, isMain ? 38 : isMed ? 24 : 18);
    items.push({
      x: s.x + (r() - 0.5) * s.r * 0.06,
      y: Math.min((skyY - 6) - capSy * 1.45, skyY - coneH * 1.05),
      z: s.z + (r() - 0.5) * s.r * 0.06,
      sx: capSz * 1.18,
      sy: capSy,
      sz: capSz * 1.08,
      ry: r() * Math.PI * 2,
      v: items.length & 3,
      drift: 0.30 + r() * 0.35,
      phase: r() * Math.PI * 2,
      span: 5 + r() * 6,
      alpha: 0.96,
    });

    // 4) 1–2 cụm mây tầng đáy bọc kín mũi chóp nón (đặc biệt đảo vừa/nhỏ r ≤ 130) — đỉnh mây luôn ≤ skyY - 6
    const tipN = isLow ? 1 : 2;
    const tipBaseA = r() * Math.PI * 2;
    for (let k = 0; k < tipN; k++) {
      const a = tipBaseA + k * Math.PI + (r() - 0.5) * 0.65;
      const d = s.r * (isMain ? (0.10 + r() * 0.14) : (0.12 + r() * 0.18));
      const tSz = (isMain ? 104 : isMed ? 62 : 48) + r() * (isMain ? 24 : 16);
      const tSy = Math.min(tSz * (0.30 + r() * 0.08), isMain ? 34 : isMed ? 21 : 17);
      const y = Math.min((skyY - 6) - tSy * 1.45, skyY - coneH * (1.06 + k * 0.08 + r() * 0.06));
      items.push({
        x: s.x + Math.cos(a) * d,
        y,
        z: s.z + Math.sin(a) * d,
        sx: tSz * (1.10 + r() * 0.25),
        sy: tSy,
        sz: tSz * (0.98 + r() * 0.22),
        ry: a + (r() - 0.5) * 0.8,
        v: (items.length + k) & 3,
        drift: 0.28 + r() * 0.35,
        phase: r() * Math.PI * 2,
        span: 4 + r() * 5,
        alpha: 0.93 + r() * 0.06,
      });
    }
  }

  // Cụm mây bồng ôm bụng & đáy 4 khối đảo đá nổi trang trí tầng giữa (landmarks.js:252, tái dùng cùng 4 InstancedMesh → 0 draw call mới!)
  const midSkyRocks = [
    { x:  150, y: 170, z: -120, s:  60 },
    { x: -170, y: 230, z:   60, s:  74 },
    { x:   80, y: 270, z:  200, s:  88 },
    { x:  -90, y: 210, z: -210, s: 102 },
  ];
  for (let ri = 0; ri < midSkyRocks.length; ri++) {
    const rk = midSkyRocks[ri];
    // 1 cụm mây đỡ ngay dưới rễ/đáy đá nổi
    const baseR = rk.s * (0.54 + r() * 0.16);
    const baseSy = baseR * 0.34;
    items.push({
      x: rk.x + (r() - 0.5) * rk.s * 0.14,
      y: Math.min((skyY - 6) - baseSy * 1.45, rk.y - rk.s * (0.14 + r() * 0.08)),
      z: rk.z + (r() - 0.5) * rk.s * 0.14,
      sx: baseR * 0.74,
      sy: baseSy,
      sz: baseR * 0.82,
      ry: r() * Math.PI * 2,
      v: (items.length + ri) & 3,
      drift: 0.32 + r() * 0.35,
      phase: r() * Math.PI * 2,
      span: 4 + r() * 5,
      alpha: 0.84 + r() * 0.10,
    });

    // 3–4 dải mây bồng ôm quanh bụng dưới khối đá (tổng 4–5 cụm mỗi khối đá)
    const collarN = isLow ? 2 : (rk.s >= 80 ? 4 : 3);
    const collarBaseA = r() * Math.PI * 2;
    for (let k = 0; k < collarN; k++) {
      const a = collarBaseA + (k / collarN) * Math.PI * 2 + (r() - 0.5) * 0.42;
      const d = rk.s * (0.34 + r() * 0.16);
      const wR = rk.s * (0.48 + r() * 0.24); // bán kính mây tỉ lệ 0.48..0.85 * s
      const wSy = wR * (0.28 + r() * 0.08);
      const y = Math.min((skyY - 6) - wSy * 1.45, rk.y + rk.s * (-0.08 + r() * 0.16));
      items.push({
        x: rk.x + Math.cos(a) * d,
        y,
        z: rk.z + Math.sin(a) * d,
        sx: wR * 0.78,
        sy: wSy,
        sz: wR * 0.66,
        ry: a + Math.PI * 0.5 + (r() - 0.5) * 0.45,
        v: (items.length + k) & 3,
        drift: 0.42 + r() * 0.45,
        phase: r() * Math.PI * 2,
        span: 5 + r() * 7,
        alpha: 0.78 + r() * 0.14,
      });
    }
  }

  // Cụm mây bồng ôm gầm & hai bên 4 cầu vân B1–B4 (đỉnh mây ≤ skyY - 6 = 454 < 460)
  for (const b of skyBridges) {
    const steps = isLow ? [0.22, 0.5, 0.78] : [0.16, 0.34, 0.52, 0.70, 0.86];
    for (let si = 0; si < steps.length; si++) {
      const f = steps[si];
      const mx = b.a.x + (b.b.x - b.a.x) * f;
      const mz = b.a.z + (b.b.z - b.a.z) * f;
      const side = (si % 2 === 0 ? -1 : 1) * (10 + r() * 20);
      const sz = 32 + r() * 22;
      const sy = Math.min(sz * 0.28, 12);
      items.push({
        x: mx - b.uz * side,
        y: (skyY - 6) - sy * 1.45 - r() * 8,
        z: mz + b.ux * side,
        sx: sz * 1.28,
        sy,
        sz: sz * 0.98,
        ry: Math.atan2(b.ux, b.uz) + (r() - 0.5) * 0.5,
        v: items.length & 3,
        drift: 0.7 + r() * 0.6,
        phase: r() * Math.PI * 2,
        span: 10 + r() * 12,
        alpha: 0.86 + r() * 0.12,
      });
    }
  }

  // Vành mây viễn cảnh tầng trung quanh quận đảo bay (y = 330..395, đỉnh mây kẹp ≤ skyY - 6 = 454)
  const ringN = isLow ? 14 : 24;
  for (let i = 0; i < ringN; i++) {
    const a = (i / ringN) * Math.PI * 2 + r() * 0.3;
    const d = 820 + r() * 880;
    const sz = 88 + r() * 78;
    const sy = sz * (0.30 + r() * 0.16);
    items.push({
      x: Math.cos(a) * d,
      y: Math.min((skyY - 6) - sy * 1.45, 330 + r() * 64),
      z: Math.sin(a) * d,
      sx: sz * (1.2 + r() * 0.4),
      sy,
      sz: sz * (1.0 + r() * 0.35),
      ry: r() * Math.PI * 2,
      v: i & 3,
      drift: 0.5 + r() * 0.8,
      phase: r() * Math.PI * 2,
      span: 24 + r() * 26,
      alpha: 0.82 + r() * 0.16,
    });
  }

  const bankMat = createCumulusMaterial({ fogScale: 0.42, driftAmp: 1.0, softBase: 0.18, opacity: 0.94 });
  const banks = buildCloudInstancedGroup(items, bankMat, { name: 'sky-district-cloud-banks', renderOrder: 3 });
  group.add(banks.group);

  return {
    group,
    deckMesh,
    banks,
    dispose() {
      deckGeo.dispose();
      deckMat.dispose();
      banks.dispose();
    },
  };
}

// --- 12. CỘT SÁNG TIÊN KHÍ FRESNEL + DẢI LINH KHÍ XOẮN (VÂN THANG / THIÊN THÊ)
export function createCelestialBeamMaterial({
  color = '#ffe29a',
  accent = '#fff6da',
  opacity = 0.48,
  speed = 1.6,
} = {}) {
  return new THREE.ShaderMaterial({
    name: 'CelestialBeamAAA',
    uniforms: {
      uTime:    SHARED_ATM.uTime,
      uNight:   SHARED_ATM.uNight,
      uColor:   { value: new THREE.Color(color) },
      uAccent:  { value: new THREE.Color(accent) },
      uOpacity: { value: opacity },
      uSpeed:   { value: speed },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    fog: false,
    toneMapped: true,
    vertexShader: /* glsl */`
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vNormalW = normalize(mat3(modelMatrix) * normal + vec3(0.0, 1e-5, 0.0));
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */`
      uniform float uTime;
      uniform float uNight;
      uniform vec3 uColor;
      uniform vec3 uAccent;
      uniform float uOpacity;
      uniform float uSpeed;

      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vWorldPos;

      void main() {
        vec3 N = normalize(vNormalW);
        vec3 V = normalize(cameraPosition - vWorldPos + vec3(0.0, 1e-5, 0.0));
        // Cạnh trụ mềm tuyệt đối bằng Fresnel (tâm sáng, viền tan = 0)
        float core = pow(abs(dot(N, V)), 1.55);
        // Mờ mượt ở chân & vuốt tan lên trời cao
        float vFade = smoothstep(0.0, 0.08, vUv.y) * pow(max(1.0 - vUv.y, 0.0), 1.35);

        // Hai dải linh khí xoắn ngược chiều bay lên
        float ang = vUv.x * 6.2831853;
        float rib1 = 0.5 + 0.5 * sin(ang * 3.0 - vUv.y * 14.0 - uTime * uSpeed);
        float rib2 = 0.5 + 0.5 * sin(ang * 2.0 + vUv.y * 9.0 - uTime * (uSpeed * 0.72) + 1.4);
        float ribbons = pow(rib1, 3.0) * 0.65 + pow(rib2, 4.0) * 0.45;
        float pulse = 0.86 + 0.14 * sin(uTime * 1.9 - vUv.y * 4.0);

        float strength = core * vFade * (0.34 + 0.66 * ribbons) * pulse * uOpacity * (0.78 + 0.35 * uNight);
        if (strength < 0.003) discard;

        vec3 col = mix(uColor, uAccent, clamp(ribbons * 0.85, 0.0, 1.0));
        col = clamp(col * strength, vec3(0.0), vec3(0.92));
        gl_FragColor = vec4(col, strength);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

/** Vòng hào quang mặt đất mềm cho chân Vân Thang / Thiên Thê / đầu cầu. */
export function createHaloRingMaterial({ color = '#ffd87e', opacity = 0.52 } = {}) {
  return new THREE.ShaderMaterial({
    name: 'CelestialHaloAAA',
    uniforms: {
      uTime:    SHARED_ATM.uTime,
      uNight:   SHARED_ATM.uNight,
      uColor:   { value: new THREE.Color(color) },
      uOpacity: { value: opacity },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    fog: false,
    toneMapped: true,
    vertexShader: /* glsl */`
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */`
      uniform float uTime;
      uniform float uNight;
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec2 vUv;
      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        float ang = atan(p.y, p.x);
        float ring = exp(-pow((r - 0.78) * 7.5, 2.0));
        float rune = 0.68 + 0.32 * sin(ang * 8.0 + uTime * 0.9);
        float pulse = 0.82 + 0.18 * sin(uTime * 2.2);
        float a = ring * rune * pulse * uOpacity * (0.75 + 0.35 * uNight);
        if (a < 0.004) discard;
        vec3 col = clamp(uColor * a, vec3(0.0), vec3(0.88));
        gl_FragColor = vec4(col, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

// --- 13. ĐẢO ĐÁ NỔI KARST PHÂN TẦNG + VÒNG MÂY ÔM CHÂN (THAY DODECAHEDRON) --
export function createFloatingKarstIslets() {
  const g = new THREE.Group();
  g.name = 'floating-karst-islets';
  const r = rng(41);

  const rockMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0.02, flatShading: false }); rockMat.defines.QH_ROCK = '';
  const collarMat = new THREE.ShaderMaterial({
    name: 'IsletCloudCollarAAA',
    uniforms: {
      uTime:     SHARED_ATM.uTime,
      uSunColor: SHARED_ATM.uSunColor,
      uSkyMid:   SHARED_ATM.uSkyMid,
      uFogColor: SHARED_ATM.uFogColor,
      uNight:    SHARED_ATM.uNight,
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: false,
    toneMapped: true,
    vertexShader: /* glsl */`
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec3 p = position;
        p.y += sin(uv.x * 12.566 + uTime * 0.55) * 0.18;
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */`
      uniform float uTime;
      uniform vec3 uSunColor;
      uniform vec3 uSkyMid;
      uniform vec3 uFogColor;
      uniform float uNight;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      ${GLSL_NOISE}
      void main() {
        float radial = sin(vUv.y * 3.14159265);
        float ang = vUv.x * 6.2831853 - uTime * 0.08;
        vec2 np = vec2(cos(ang), sin(ang)) * 1.65 + vec2(vUv.y * 1.8, -vUv.y * 1.4);
        float wisp = smoothstep(0.22, 0.74, fbm3(np));
        float a = radial * radial * wisp * 0.60;
        if (a < 0.01) discard;
        float nk = smoothstep(0.25, 0.85, uNight);
        float tw = smoothstep(0.08, 0.42, uNight) * (1.0 - smoothstep(0.55, 0.94, uNight));
        vec3 dayC = mix(uSunColor * 0.92, uSkyMid, 0.35);
        vec3 col = mix(mix(dayC, vec3(0.86, 0.58, 0.48), tw * 0.82), vec3(0.20, 0.28, 0.46), nk);
        col = clamp(col, vec3(0.0), vec3(0.86));
        gl_FragColor = vec4(col, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });

  const cTop = new THREE.Color('#5a7a48');
  const cLimestone = new THREE.Color('#958a78');
  const cStrata = new THREE.Color('#6f675b');
  const cBase = new THREE.Color('#484644');
  const cTmp = new THREE.Color();
  const barkMat = new THREE.MeshStandardMaterial({ color: '#584130', roughness: 0.92 });
  const pineMat = new THREE.MeshStandardMaterial({ color: '#39573a', roughness: 0.85 });

  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + r();
    const d = 34 + r() * 18;
    const s = 1.2 + r() * 2.1;
    const h = s * (2.6 + r() * 1.4);
    const rk = new THREE.Group();

    // Đá karst thuôn nhọn có tầng trầm tích ngang + khe nứt dọc
    const geo = new THREE.CylinderGeometry(s * 1.05, s * 0.12, h, 20, 9, false);
    geo.translate(0, -h * 0.35, 0);
    const pos = geo.attributes.position;
    const cols = new Float32Array(pos.count * 3);
    const seed = r() * 100;
    for (let k = 0; k < pos.count; k++) {
      let x = pos.getX(k), y = pos.getY(k), z = pos.getZ(k);
      const t = Math.min(1, Math.max(0, (h * 0.15 - y) / h)); // 0 = đỉnh, 1 = chóp đáy
      const th = Math.atan2(z, x);
      const strata = 1.0 + 0.11 * Math.sin(t * 22.0 + seed) * (1.0 - t * 0.4);
      const ridge = 0.84 + 0.30 * Math.abs(Math.sin(th * 3.0 + seed) * Math.cos(th * 2.0 - t * 3.0));
      const asym = 1.0 + 0.18 * Math.sin(th + seed * 0.5);
      x *= strata * ridge * asym;
      z *= strata * ridge * (2.0 - asym) * 0.92;
      if (t < 0.04) y += Math.sin(x * 1.3 + z * 1.1) * s * 0.08;
      pos.setXYZ(k, x, y, z);

      if (t < 0.10) cTmp.copy(cTop).lerp(cLimestone, t / 0.10);
      else {
        const band = 0.5 + 0.5 * Math.sin(t * 22.0 + seed);
        cTmp.copy(cLimestone).lerp(cStrata, band * 0.65).lerp(cBase, Math.min(1, t * 1.1));
      }
      cTmp.toArray(cols, k * 3);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    geo.computeVertexNormals();
    rk.add(new THREE.Mesh(geo, rockMat));

    // Cây tùng dáng cổ thụ thu nhỏ (thân uốn + tán đĩa xếp tầng, không còn nón thô)
    if (r() < 0.65) {
      const bonsai = new THREE.Group();
      const trunk = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(s * 0.12, s * 0.35, s * 0.05),
        new THREE.Vector3(-s * 0.08, s * 0.72, -s * 0.04),
        new THREE.Vector3(s * 0.10, s * 1.05, 0),
      ]);
      bonsai.add(new THREE.Mesh(new THREE.TubeGeometry(trunk, 8, s * 0.065, 6), barkMat));
      for (const [ox, oy, oz, rad] of [[s * 0.28, s * 0.56, s * 0.12, s * 0.36], [-s * 0.24, s * 0.78, -s * 0.10, s * 0.32], [s * 0.10, s * 1.08, 0, s * 0.40]]) {
        const pad = new THREE.Mesh(new THREE.IcosahedronGeometry(rad, 1), pineMat);
        pad.scale.set(1.25, 0.42, 1.15);
        pad.position.set(ox, oy, oz);
        bonsai.add(pad);
      }
      bonsai.position.set((r() - 0.5) * s * 0.3, h * 0.14, (r() - 0.5) * s * 0.3);
      bonsai.rotation.y = r() * Math.PI * 2;
      rk.add(bonsai);
    }

    // Vòng mây mỏng uốn lượn quanh eo & đáy đảo đá
    const collarGeo = new THREE.CylinderGeometry(s * 1.85, s * 1.05, s * 1.40, 24, 1, true);
    const collar = new THREE.Mesh(collarGeo, collarMat);
    collar.position.y = -h * 0.48;
    collar.renderOrder = 3;
    rk.add(collar);

    rk.position.set(Math.cos(a) * d, -2 + r() * 10, Math.sin(a) * d);
    rk.userData.bob = r() * 6;
    g.add(rk);
  }
  return g;
}

// --- 14. CỬU TRỌNG THIÊN — BỘ HOÀ SẮC 9 CÕI + BIỂN MÂY VOLUMETRIC 3 LỚP ----
/** Bộ hoà sắc không gian 9 Tiên Phủ (0 cấp phát mỗi khung). */
export function createHeavenRealmBlender(plots) {
  const entries = plots.map((p) => ({
    x: p.x,
    z: p.z,
    color: HEAVEN_REALM_TINTS[p.id] || HEAVEN_REALM_TINTS.quan,
  }));
  return function updateRealmTint(px, pz, active = true) {
    if (!active) {
      SHARED_ATM.uRealmMix.value = 0;
      return;
    }
    let wSum = 0, cr = 0, cg = 0, cb = 0;
    for (let i = 0; i < entries.length; i++) {
      const e = entries[i];
      const dx = px - e.x, dz = pz - e.z;
      const d2 = dx * dx + dz * dz;
      const w = 1.0 / (d2 + 120000); // vùng chuyển mượt ~350 m quanh từng đảo
      wSum += w;
      cr += e.color.r * w;
      cg += e.color.g * w;
      cb += e.color.b * w;
    }
    if (wSum > 0) {
      SHARED_ATM.uRealmTint.value.setRGB(cr / wSum, cg / wSum, cb / wSum);
      SHARED_ATM.uRealmMix.value = 1.0;
    }
  };
}

/** Biển mây Cửu Trọng Thiên 3 lớp volumetric FBM (3 draw calls, 0 texture VRAM, 0 đường nối UV). */
export function createHeavenCloudSea(cx, cz) {
  if (LOCAL.sea) return LOCAL.sea({ cx, cz, y0: -86, y1: -9, radius: 5600, cover: 0.86, size: 560, opacity: 0.085, tint: { color: SHARED_ATM.uRealmTint, k: REALM_K }, name: 'heaven-cloud-sea-aaa' });
  const group = new THREE.Group();
  group.name = 'heaven-cloud-sea-aaa';
  const center = new THREE.Vector2(cx, cz);

  const makeLayer = ({ radius, y, scale, speedMul, contrast, maxAlpha, isFloor, renderOrder }) => {
    const geo = new THREE.CircleGeometry(radius, 64);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.ShaderMaterial({
      name: isFloor ? 'HeavenCloudFloorAAA' : 'HeavenCloudWaveAAA',
      uniforms: {
        uTime:       SHARED_ATM.uTime,
        uWindOffset: SHARED_ATM.uWindOffset,
        uSunDir:     SHARED_ATM.uSunDir,
        uMoonDir:    SHARED_ATM.uMoonDir,
        uSunColor:   SHARED_ATM.uSunColor,
        uSkyTop:     SHARED_ATM.uSkyTop,
        uSkyMid:     SHARED_ATM.uSkyMid,
        uFogColor:   SHARED_ATM.uFogColor,
        uFogDensity: SHARED_ATM.uFogDensity,
        uNight:      SHARED_ATM.uNight,
        uMoonVis:    SHARED_ATM.uMoonVis,
        uRealmTint:  SHARED_ATM.uRealmTint,
        uRealmMix:   SHARED_ATM.uRealmMix,
        uCenter:     { value: center },
        uRadius:     { value: radius },
        uScale:      { value: scale },
        uSpeedMul:   { value: speedMul },
        uContrast:   { value: contrast },
        uMaxAlpha:   { value: maxAlpha },
        uIsFloor:    { value: isFloor ? 1.0 : 0.0 },
      },
      transparent: true,
      depthWrite: false,
      depthTest: true,
      fog: false,
      toneMapped: true,
      vertexShader: /* glsl */`
        uniform vec2 uCenter;
        uniform float uRadius;
        varying vec2 vLocalXZ;
        varying vec3 vWorldPos;
        varying float vRad;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          vLocalXZ = wp.xz - uCenter;
          vRad = length(vLocalXZ) / max(uRadius, 1.0);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */`
        uniform float uTime;
        uniform vec2 uWindOffset;
        uniform vec3 uSunDir;
        uniform vec3 uMoonDir;
        uniform vec3 uSunColor;
        uniform vec3 uSkyTop;
        uniform vec3 uSkyMid;
        uniform vec3 uFogColor;
        uniform float uFogDensity;
        uniform float uNight;
        uniform float uMoonVis;
        uniform vec3 uRealmTint;
        uniform float uRealmMix;
        uniform float uScale;
        uniform float uSpeedMul;
        uniform float uContrast;
        uniform float uMaxAlpha;
        uniform float uIsFloor;

        varying vec2 vLocalXZ;
        varying vec3 vWorldPos;
        varying float vRad;

        ${GLSL_NOISE}

        float seaWave(vec2 p) {
          vec2 w = vec2(fbm3(p * 0.52 + vec2(1.7, 5.3)), fbm3(p * 0.52 + vec2(8.2, 2.6)));
          float f = fbm4(p + (w - 0.5) * 0.92);
          float crest = 1.0 - abs(vnoise(p * 2.05 + w * 0.42) * 2.0 - 1.0);
          return clamp(f * 0.72 + crest * 0.28, 0.0, 1.0);
        }

        void main() {
          float edgeFade = smoothstep(1.0, 0.56, vRad);
          if (edgeFade < 0.004) discard;

          float nightK = smoothstep(0.28, 0.88, uNight);
          float twilight = smoothstep(0.08, 0.42, uNight) * (1.0 - smoothstep(0.55, 0.94, uNight));
          vec3 L = normalize(mix(uSunDir, uMoonDir, smoothstep(0.42, 0.88, uNight)) + vec3(0.0, 1e-5, 0.0));

          // Bảng màu 24h + hoà sắc 9 cõi Tiên Phủ (đêm sâu chàm ngân, KHÔNG trắng bệch!)
          vec3 dayHi  = mix(vec3(0.94, 0.91, 0.85), uSunColor * 0.97, 0.48);
          vec3 dayLo  = mix(uSkyTop, uSkyMid, 0.48) * 0.62;
          vec3 duskHi = vec3(0.96, 0.67, 0.52);
          vec3 duskLo = vec3(0.38, 0.26, 0.42);
          vec3 ngtHi  = vec3(0.26, 0.36, 0.56);
          vec3 ngtLo  = vec3(0.06, 0.09, 0.19);

          vec3 hi = mix(mix(dayHi, duskHi, twilight * 0.85), ngtHi, nightK);
          vec3 lo = mix(mix(dayLo, duskLo, twilight * 0.85), ngtLo, nightK);

          // Sắc khí riêng của 9 cõi Tiên Phủ (ban đêm hãm cường độ để biển mây giữ sắc chàm ngân dưới trăng)
          float rInf = uRealmMix * mix(0.24, 0.15, nightK);
          vec3 realmSea = uRealmTint * mix(1.0, 0.42, nightK);
          hi = mix(hi, mix(hi, realmSea, 0.52), rInf);
          lo = mix(lo, lo * (0.76 + 0.40 * uRealmTint), rInf);

          vec3 toCam = cameraPosition - vWorldPos;
          float dist = length(toCam);
          vec3 V = toCam / max(dist, 1e-4);

          vec3 col;
          float alpha;
          if (uIsFloor > 0.5) {
            // Tầng đáy biển mây sâu: sương phát sáng mịn che kín vực trống phía dưới
            vec2 pf = vLocalXZ * uScale - uWindOffset * (uSpeedMul * 0.0005);
            float n = fbm3(pf);
            col = mix(lo * 0.85, mix(lo, hi, 0.42), n);
            alpha = uMaxAlpha * edgeFade;
          } else {
            // Tầng sóng mây volumetric có tự đổ bóng hướng nắng & viền sáng đỉnh sóng
            vec2 p = vLocalXZ * uScale - uWindOffset * (uSpeedMul * 0.0010);
            float h = seaWave(p);
            float hL = seaWave(p + normalize(L.xz + vec2(1e-4, 0.0)) * 0.14);
            float shade = clamp(0.48 + (h - hL) * 2.5 + (h - 0.48) * 0.85, 0.0, 1.0);
            float dens = smoothstep(0.50 - uContrast, 0.50 + uContrast, h);

            col = mix(lo, hi, shade);
            // Tán xạ rìa nắng hoàng hôn & ánh trăng trên đỉnh sóng mây
            float fwd = pow(max(dot(-V, L), 0.0), 4.0) * (0.35 + 0.65 * shade);
            vec3 moonRim = vec3(0.44, 0.60, 0.88) * (0.45 + 0.55 * uMoonVis);
            col += mix(uSunColor, moonRim, nightK) * fwd * 0.25;
            alpha = dens * uMaxAlpha * edgeFade;
          }

          // Sương chân trời mượt (dịu hơn sương mặt đất để thấy rõ 8 đảo xa 900–1124 m)
          float fd = uFogDensity * 0.42 * dist;
          col = mix(col, uFogColor, clamp(1.0 - exp(-fd * fd), 0.0, 0.88));
          if (alpha < 0.004) discard;

          col = clamp(col, vec3(0.0), vec3(0.88));
          gl_FragColor = vec4(col, alpha);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    });

    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(cx, y, cz);
    mesh.renderOrder = renderOrder;
    mesh.frustumCulled = false;
    group.add(mesh);
    return { mesh, geo, mat };
  };

  const floor = makeLayer({ radius: 5800, y: -62, scale: 0.00095, speedMul: 0.45, contrast: 0.35, maxAlpha: 0.97, isFloor: true, renderOrder: 1 });
  const seaB  = makeLayer({ radius: 4900, y: -36, scale: 0.00175, speedMul: 0.78, contrast: 0.27, maxAlpha: 0.88, isFloor: false, renderOrder: 2 });
  const seaA  = makeLayer({ radius: 4300, y: -16, scale: 0.00255, speedMul: 1.15, contrast: 0.24, maxAlpha: 0.92, isFloor: false, renderOrder: 3 });

  return {
    group,
    layers: [floor, seaB, seaA],
    dispose() {
      [floor, seaB, seaA].forEach((l) => { l.geo.dispose(); l.mat.dispose(); });
    },
  };
}

/** 4 biến thể cụm mây 3D volumetric quanh 9 đảo Tiên Phủ & dọc 8 cầu ngọc (4 draw calls). */
export function createHeavenCloudBanks(layout, cx, cz) {
  const r = rng(77);
  const items = [];

  // Khoảng cách an toàn ra ngoài mép mọi nền đảo & cầu ngọc (dương = hoàn toàn ngoài nền đi được y = 0)
  const clearance = (px, pz) => {
    let minD = Infinity;
    for (const s of layout.islands) {
      const c = Math.cos(s.ry || 0), sn = Math.sin(s.ry || 0);
      const dx = px - s.x, dz = pz - s.z;
      const lx = Math.abs(c * dx - sn * dz) - s.hw;
      const lz = Math.abs(sn * dx + c * dz) - s.hd;
      const d = Math.max(lx, lz);
      if (d < minD) minD = d;
    }
    for (const b of layout.bridges) {
      const ux = (b.b.x - b.a.x) / (b.len || 1);
      const uz = (b.b.z - b.a.z) / (b.len || 1);
      const dx = px - b.a.x, dz = pz - b.a.z;
      const along = dx * ux + dz * uz;
      const cl = Math.max(0, Math.min(b.len, along));
      const d = Math.hypot(dx - ux * cl, dz - uz * cl) - b.w * 0.5;
      if (d < minD) minD = d;
    }
    return minD;
  };

  // Dọc 2 bên 8 cầu ngọc (đỉnh mây đảm bảo ≤ -4 dưới mặt cầu y = 0 → đi cầu như rẽ mây!)
  for (const b of layout.bridges) {
    const ux = (b.b.x - b.a.x) / (b.len || 1);
    const uz = (b.b.z - b.a.z) / (b.len || 1);
    for (const f of [0.22, 0.50, 0.78]) {
      const side = (r() < 0.5 ? -1 : 1) * (26 + r() * 34);
      const sz = 30 + r() * 26;
      const sy = Math.min(sz * 0.28, 13);
      items.push({
        x: b.a.x + ux * (b.len * f) - uz * side,
        y: -4 - sy * 1.35 - r() * 5,
        z: b.a.z + uz * (b.len * f) + ux * side,
        sx: sz * (1.15 + r() * 0.4),
        sy,
        sz: sz * (0.95 + r() * 0.35),
        ry: r() * Math.PI * 2,
        v: items.length & 3,
        drift: 0.7 + r() * 0.7,
        phase: r() * Math.PI * 2,
        span: 14 + r() * 18,
        alpha: 0.84 + r() * 0.14,
      });
    }
  }

  // Ôm gầm & rìa ngoài 9 đảo Tiên Phủ (quanh Nam Thiên Môn đặt 8 cụm vào đúng 8 khoảng trời thoáng giữa 8 cầu;
  // ngoài khoảng thoáng mới nhô sóng mây +8..+22 m để đứng từ mép sân Nam Thiên Môn & 9 Tiên Phủ thấy biển mây bồng bềnh,
  // chỗ gần mép đảo/cầu luôn kẹp ≤ -6 m tuyệt đối không chạm nền đi được!)
  for (const s of layout.islands) {
    const n = s.centre ? 8 : 3;
    const cRy = Math.cos(s.ry || 0), sRy = Math.sin(s.ry || 0);
    // 8 đảo ngoài: cổng (+z cục bộ) nối cầu quay vào tâm → đặt 3 cụm ở 3 mặt thoáng ngoài (Tây / Hậu / Đông: π, −π/2, 0)
    const outerAngles = [Math.PI * 0.06, -Math.PI * 0.5, Math.PI * 0.94];
    for (let k = 0; k < n; k++) {
      const a = s.centre
        ? (k + 0.5) * (Math.PI * 2 / n) + (r() - 0.5) * 0.08
        : outerAngles[k] + (r() - 0.5) * 0.22;
      const ca = Math.cos(a), sa = Math.sin(a);
      const edgeR = Math.min(s.hw / Math.max(Math.abs(ca), 1e-4), s.hd / Math.max(Math.abs(sa), 1e-4));
      // Tìm khoảng đệm thoáng tối ưu ngoài mép đảo (145..200 m cho đảo giữa, 140..195 m cho đảo ngoài)
      const isSouthFlank = s.centre && (k === 1 || k === 2);
      const pad = s.centre
        ? (isSouthFlank ? (145 + r() * 14) : (182 + r() * 22))
        : (148 + r() * 48);
      const lx = ca * (edgeR + pad), lz = sa * (edgeR + pad);
      const wx = s.x + cRy * lx + sRy * lz;
      const wz = s.z - sRy * lx + cRy * lz;

      const sz = isSouthFlank
        ? (40 + r() * 12)
        : (s.centre ? 46 : 52) + r() * (s.centre ? 16 : 24);
      const sx = sz * (1.10 + r() * 0.20);
      const szOut = sz * (0.90 + r() * 0.18);
      const sy = Math.min(sz * 0.36, 24);
      const span = 10 + r() * 8;
      const footprint = Math.max(sx * 1.62, szOut * 1.02) + span;
      const openChasm = clearance(wx, wz) > footprint + 8;
      const y = openChasm
        ? (10 + r() * 14) - sy * 1.25
        : -6 - sy * 1.45 - r() * 8;
      items.push({
        x: wx,
        y,
        z: wz,
        sx,
        sy,
        sz: szOut,
        ry: (s.ry || 0) + a + Math.PI * 0.5 + (r() - 0.5) * 0.28,
        v: items.length & 3,
        drift: 0.45 + r() * 0.65,
        phase: r() * Math.PI * 2,
        span,
        alpha: 0.86 + r() * 0.12,
      });
    }
  }

  // Vành mây viễn cảnh quanh chân trời Cửu Trọng Thiên (≥ 1880 m, hoàn toàn ngoài mọi góc 9 đảo, nhô bồng rõ cả hoàng hôn & đêm)
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + (r() - 0.5) * 0.20;
    const d = 1880 + r() * 580;
    const sz = 112 + r() * 86;
    const sy = sz * (0.30 + r() * 0.14);
    items.push({
      x: cx + Math.cos(a) * d,
      y: -16 + r() * 24,
      z: cz + Math.sin(a) * d,
      sx: sz * (1.25 + r() * 0.35),
      sy,
      sz: sz * (1.0 + r() * 0.32),
      ry: a + Math.PI * 0.5 + (r() - 0.5) * 0.6,
      v: i & 3,
      drift: 0.4 + r() * 0.7,
      phase: r() * Math.PI * 2,
      span: 24 + r() * 22,
      alpha: 0.84 + r() * 0.14,
    });
  }

  const mat = createCumulusMaterial({ fogScale: 0.38, driftAmp: 1.0, realmInfluence: 0.65, softBase: 0.26, opacity: 0.93 });
  return buildCloudInstancedGroup(items, mat, { name: 'heaven-cloud-banks-3d', renderOrder: 4 });
}

// --- 15. VẬT LIỆU ĐÁ NỔI LỆCH PHA ĐỘC LẬP TRÊN GPU (1 DRAW CALL, 0 CPU) -----
export function createDecoupledFloatRockMat() {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.93, flatShading: true }); mat.defines.QH_ROCK = '';
  mat.customProgramCacheKey = () => 'heaven-float-rock-phase-v1';
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = SHARED_ATM.uTime;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 aFloatPhase;\nuniform float uTime;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        transformed.y += sin(uTime * aFloatPhase.y + aFloatPhase.x) * aFloatPhase.z;
        transformed.x += cos(uTime * (aFloatPhase.y * 0.6) + aFloatPhase.x * 1.3) * (aFloatPhase.z * 0.18);`);
  };
  return mat;
}

// --- 16. LINH KHÍ VÀNG TRÔI BÁM NGƯỜI CHƠI (CỬU TRỌNG THIÊN & QUẬN ĐẢO BAY) --
export function createSpiritMotes({
  count = 220,
  spreadXZ = 90,
  spreadY = 34,
  riseSpeed = 0.65,
  seed = 903,
} = {}) {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(count * 3);
  const meta = new Float32Array(count * 4); // [size, phase, speedMul, tintMix]
  const r = rng(seed);
  for (let i = 0; i < count; i++) {
    pos[i * 3]     = (r() - 0.5) * spreadXZ;
    pos[i * 3 + 1] = (r() - 0.5) * spreadY;
    pos[i * 3 + 2] = (r() - 0.5) * spreadXZ;
    meta[i * 4]     = 2.6 + r() * 4.4;
    meta[i * 4 + 1] = r() * Math.PI * 2;
    meta[i * 4 + 2] = 0.6 + r() * 0.9;
    meta[i * 4 + 3] = r();
  }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aMeta', new THREE.BufferAttribute(meta, 4));

  const uFocus = { value: new THREE.Vector3() };
  const uActive = { value: 0 };
  const mat = new THREE.ShaderMaterial({
    name: 'CelestialSpiritMotesAAA',
    uniforms: {
      uTime:       SHARED_ATM.uTime,
      uNight:      SHARED_ATM.uNight,
      uRealmTint:  SHARED_ATM.uRealmTint,
      uRealmMix:   SHARED_ATM.uRealmMix,
      uPixelRatio: SHARED_ATM.uPixelRatio,
      uFocus,
      uActive,
      uSpread:     { value: new THREE.Vector3(spreadXZ, spreadY, spreadXZ) },
      uRise:       { value: riseSpeed },
    },
    transparent: true,
    depthWrite: false,
    depthTest: true,
    blending: THREE.AdditiveBlending,
    fog: false,
    toneMapped: true,
    vertexShader: /* glsl */`
      attribute vec4 aMeta;
      uniform float uTime;
      uniform float uPixelRatio;
      uniform vec3 uFocus;
      uniform float uActive;
      uniform vec3 uSpread;
      uniform float uRise;

      varying float vAlpha;
      varying float vTint;

      void main() {
        float ph = aMeta.y;
        float spd = aMeta.z;
        // Cuộn tuần hoàn quanh vị trí người chơi trên GPU — 0 cập nhật buffer CPU
        vec3 rel = position;
        rel.x += sin(uTime * 0.32 * spd + ph) * 2.4;
        rel.z += cos(uTime * 0.28 * spd + ph * 1.3) * 2.4;
        rel.y += uTime * uRise * spd;

        vec3 wrapped = mod(rel - uFocus + uSpread * 0.5, uSpread) - uSpread * 0.5;
        vec3 wp = uFocus + wrapped;

        // Mờ mượt gần rìa hộp bao để hạt không bật tắt đột ngột
        vec3 boxNorm = abs(wrapped) / max(uSpread * 0.5, vec3(1.0));
        float edgeFade = (1.0 - smoothstep(0.65, 1.0, boxNorm.x))
                       * (1.0 - smoothstep(0.65, 1.0, boxNorm.y))
                       * (1.0 - smoothstep(0.65, 1.0, boxNorm.z));
        float twinkle = 0.52 + 0.48 * sin(uTime * (1.8 * spd) + ph * 2.1);

        vAlpha = edgeFade * twinkle * uActive;
        vTint = aMeta.w;

        vec4 mv = viewMatrix * vec4(wp, 1.0);
        gl_Position = projectionMatrix * mv;
        float distScale = 22.0 / max(-mv.z, 2.5);
        gl_PointSize = clamp(aMeta.x * distScale * uPixelRatio, 1.5, 11.0);
      }
    `,
    fragmentShader: /* glsl */`
      uniform float uNight;
      uniform vec3 uRealmTint;
      uniform float uRealmMix;
      varying float vAlpha;
      varying float vTint;

      void main() {
        if (vAlpha < 0.005) discard;
        vec2 p = gl_PointCoord * 2.0 - 1.0;
        float r2 = dot(p, p);
        if (r2 > 1.0) discard;
        float glow = exp(-r2 * 5.2) + 0.25 * exp(-r2 * 1.8);
        vec3 gold = mix(vec3(0.96, 0.84, 0.50), vec3(1.0, 0.94, 0.74), vTint);
        vec3 jade = vec3(0.58, 0.90, 0.82);
        vec3 base = mix(gold, mix(jade, uRealmTint, uRealmMix), vTint * 0.32);
        float a = glow * vAlpha * (0.52 + 0.34 * uNight);
        vec3 col = clamp(base * a, vec3(0.0), vec3(0.86));
        gl_FragColor = vec4(col, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });

  const points = new THREE.Points(geo, mat);
  points.name = 'celestial-spirit-motes';
  points.renderOrder = 6;
  points.frustumCulled = false;

  const update = (x, y, z, activeAmount) => {
    const a = Math.min(1, Math.max(0, activeAmount));
    uActive.value = a;
    points.visible = a > 0.005;
    if (points.visible) uFocus.value.set(x, y + 4, z);
  };

  return {
    points,
    material: mat,
    update,
    dispose() { geo.dispose(); mat.dispose(); },
  };
}

/** Hạt linh khí bay lên quanh cột sáng Thiên Thê (48 hạt, 1 draw call). */
export function createPillarMotes({ count = 48, radius = 3.8, height = 46, seed = 611 } = {}) {
  const geo = new THREE.BufferGeometry();
  const data = new Float32Array(count * 4); // [ang0, rad, y0, speed]
  const pos = new Float32Array(count * 3);
  const r = rng(seed);
  for (let i = 0; i < count; i++) {
    const a = r() * Math.PI * 2;
    const rad = 0.8 + r() * radius;
    const y0 = r();
    data[i * 4]     = a;
    data[i * 4 + 1] = rad;
    data[i * 4 + 2] = y0;
    data[i * 4 + 3] = 0.04 + r() * 0.06;
    pos[i * 3]     = Math.cos(a) * rad;
    pos[i * 3 + 1] = y0 * height;
    pos[i * 3 + 2] = Math.sin(a) * rad;
  }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aMote', new THREE.BufferAttribute(data, 4));

  const mat = new THREE.ShaderMaterial({
    name: 'PillarMotesAAA',
    uniforms: {
      uTime:       SHARED_ATM.uTime,
      uNight:      SHARED_ATM.uNight,
      uPixelRatio: SHARED_ATM.uPixelRatio,
      uHeight:     { value: height },
    },
    transparent: true,
    depthWrite: false,
    depthTest: true,
    blending: THREE.AdditiveBlending,
    fog: false,
    toneMapped: true,
    vertexShader: /* glsl */`
      attribute vec4 aMote;
      uniform float uTime;
      uniform float uPixelRatio;
      uniform float uHeight;
      varying float vAlpha;
      void main() {
        float yNorm = fract(aMote.z + uTime * aMote.w);
        float ang = aMote.x + uTime * 0.45 + yNorm * 4.5;
        float rad = aMote.y * (1.0 - yNorm * 0.35);
        vec3 p = vec3(cos(ang) * rad, yNorm * uHeight, sin(ang) * rad);
        vAlpha = smoothstep(0.0, 0.12, yNorm) * smoothstep(1.0, 0.62, yNorm);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp((3.2 * 18.0 / max(-mv.z, 2.0)) * uPixelRatio, 1.6, 9.0);
      }
    `,
    fragmentShader: /* glsl */`
      uniform float uNight;
      varying float vAlpha;
      void main() {
        if (vAlpha < 0.005) discard;
        vec2 p = gl_PointCoord * 2.0 - 1.0;
        float r2 = dot(p, p);
        if (r2 > 1.0) discard;
        float g = exp(-r2 * 5.5) * vAlpha * (0.65 + 0.35 * uNight);
        vec3 col = clamp(vec3(1.0, 0.89, 0.56) * g, vec3(0.0), vec3(0.88));
        gl_FragColor = vec4(col, g);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });

  const points = new THREE.Points(geo, mat);
  points.name = 'pillar-motes-aaa';
  points.renderOrder = 5;
  points.frustumCulled = false;
  return { points, dispose() { geo.dispose(); mat.dispose(); } };
}
