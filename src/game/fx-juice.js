// ============================================================================
//  HUYỀN QUÁN — JUICE NGƯỜI CHƠI (thợ sinh vật & juice; docs/GAME-SIEU-THUC-THIET-KE.md §juice)
//  Không physics engine — hiệu ứng rẻ, tắt được bằng lowQuality (ctx.cheap):
//   • land(v):           đáp đất — 6 hạt bụi vòng nở 0,5 s + rung camera 150 ms + thump;
//                        hạ từ bay bản nặng ×2 + rung FOV 5° 0,3 s (hook FS.LAND→OFF ở main.js)
//   • stepDust:          bụi chân + tiếng chân theo CHẤT NỀN (groundAt trên CPU — không đọc
//                        uField DataTexture GPU); 1 InstancedMesh 48 hạt = 1 lệnh vẽ
//   • sitKick/sitDip:    đệm bồ đoàn lún — spring damped {v,s}, nhân vật nén cùng hệ số
//   • lantern swing:     đèn lồng đung đưa (con lắc sin, pivot tại móc treo), người tới / gió giật
//   • lá rơi:            InstancedMesh 100 lá theo mùa (thu/đông lá, xuân cánh hoa hồng) + gió WIND-V2
//   • cụm đom đóm:       3 cụm quanh cổng / hồ sen, nhấp nháy lệch pha (gate đêm sẵn của render3d)
//   • ve sầu:            nền ban ngày gần rừng (audio.cicada — synth thuần)
//   • chạm hồ sen:       lội xuống hồ → gợn ×2 lệch 0,15 s + splash nhẹ (spawnRipple của render3d)
//  Vị trí hook: render3d.js (tạo + update + applyCamFx), main.js (land / sitKick).
// ============================================================================
import * as THREE from 'three';
import { thaoOn } from './quanghoc/thao.js';
import { isInstalled as QH } from './quanghoc/chunks.js';
import * as T from './terrain.js';
import { groundAt } from './terrain-mesh.js';
import { platformTop } from './obstacles.js';
import { pondAt, POND_LEVEL } from './court.js';
import { WIND } from './fx-foliage.js';
import { seasonOf } from './season.js';
import { rng } from './textures.js';
import * as AU from './audio.js';
import { createImpact, impactLand, impactCamFx, impactSquash, impactPose, impactLantern, impactUpdate, impactDispose } from './impact/impact.js'; // [impact] Đạo Diễn Va Chạm — src/game/impact/* (tắt: ?impact=off)
export { impactPose }; // [impact] render3d.js gọi FXJ.impactPose()

// --- trạng thái dùng chung cấp module (main.js gọi land/sitKick trước khi có cảnh 3D → guard) ---
let sys = null;
let cheapNow = false;
const CAM = { shakeT: 0, shakeA: 0, fovT: 0, fovK: 0, applied: 0 };
const SPRING = { v: 0, s: 1 }; // đệm bồ đoàn: s=1 nghỉ, ngồi kick v=−1,4

/** Đáp đất: bụi burst + rung camera + thump. heavy (hạ từ bay) ×2 biên + rung FOV 5°. */
export function land(x, y, z, vy, { heavy = false } = {}) {
  if (impactLand(x, y, z, vy, heavy)) return; // [impact] đã nhận → bỏ bụi đất + thump cũ (tắt ?impact=off → chạy bản cũ)
  const k = 0.7 + 0.3 * Math.min(1, Math.min(-vy, 16) / 10); // đạp mạnh hơn khi rơi nhanh
  CAM.shakeT = 0.15; CAM.shakeA = (heavy ? 0.1 : 0.05) * k;
  if (heavy) { CAM.fovT = 0.3; CAM.fovK = 5; }
  AU.thump(heavy ? 0.34 : 0.22);
  if (sys && !cheapNow) sys.burst(x, y, z, heavy ? 12 : 6, heavy ? 1.5 : 1);
}

/** Rung camera + FOV áp sau camera.lookAt (delta theo fov nên không phá resize). */
export function applyCamFx(camera, dt) {
  if (impactCamFx(camera, dt)) return; // [impact] lò xo k=900 ζ=0,6 theo hướng va chạm + FOV theo cấp
  if (!cheapNow && CAM.shakeT > 0) {
    CAM.shakeT -= dt;
    const k = (Math.max(0, CAM.shakeT) / 0.15) * CAM.shakeA;
    camera.position.x += (Math.random() * 2 - 1) * k;
    camera.position.y += (Math.random() * 2 - 1) * k * 0.7;
    camera.position.z += (Math.random() * 2 - 1) * k;
  }
  let want = 0;
  if (CAM.fovT > 0) { CAM.fovT -= dt; const e = 1 - Math.max(0, CAM.fovT) / 0.3; want = CAM.fovK * Math.sin(Math.PI * Math.min(1, Math.max(0, e))); }
  const d = want - CAM.applied;
  if (Math.abs(d) > 1e-4) { camera.fov += d; CAM.applied = want; camera.updateProjectionMatrix(); }
}

/** Ngồi bồ đoàn: kick lò xo một lần (gọi tại điểm đổi p.sitting=true — main.js). */
export function sitKick() { SPRING.v = -1.4; }
/** Hệ số nén hiện tại (1 = chưa nén) — nhân vật + đệm hạ cùng hệ số, chân giữ nguyên chỗ. */
export function sitDip() { return impactSquash() * (0.82 + 0.18 * SPRING.s); } // [impact] nén trục Y khi đáp, duỗi khi bật nhảy

// --- chất nền cho bụi / tiếng chân: groundAt(x,z,h,slope,GA) TRÊN CPU (terrain-mesh.js:23) ---
const GA = new Float32Array(7);
function groundKindAt(x, z, y) {
  // sàn gỗ / gác trong dải phòng phía Đông: nền nhân tạo cao hơn địa hình (platformTop)
  const pt = platformTop(x, z, y);
  if (pt != null && pt > T.heightAt(x, z) + 0.3) return x > T.ROOM_X0 - 40 ? 'wood' : 'rock'; // sân Sơn Môn lát đá
  const s = Math.hypot(T.heightAt(x + 2, z) - T.heightAt(x - 2, z), T.heightAt(x, z + 2) - T.heightAt(x, z - 2)) / 4;
  groundAt(x, z, y, s, GA); // → [cỏ, đất, đá, tuyết, tông…]
  if (GA[3] > 0.5) return 'snow';
  if (GA[2] > 0.4) return 'rock';
  if (GA[1] > GA[0]) return 'dirt';
  return 'grass';
}
const DUST_COLOR = { grass: 0x6f9a4f, dirt: 0xa8845c, rock: 0x9a978f, wood: 0x8a6a48, snow: 0xe8eef2 };

function softCanvas() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'); const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(0.45, 'rgba(255,255,255,0.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  return c;
}

const MT4 = new THREE.Matrix4(), QT = new THREE.Quaternion(), VS1 = new THREE.Vector3(), VS2 = new THREE.Vector3(), CTMP = new THREE.Color(), ETMP = new THREE.Euler();

export function createJuice(scene, {
  quality = 'mid', camera = null, ripple = null,
  lanterns = [], treeSpots = [], fireflyAnchors = [],
} = {}) {
  const r = rng(2026);
  createImpact(scene, { quality, camera, ripple }); // [impact] pool decal / mảnh vỡ / hạt (tự tắt ?impact=off)
  const hi = quality === 'high';

  // --- bụi: 1 InstancedMesh 48 hạt, fade theo từng hạt bằng attribute aFade (1 lệnh vẽ) ---
  const DUST_N = 48;
  const dustGeo = new THREE.PlaneGeometry(1, 1);
  const dustFade = new THREE.InstancedBufferAttribute(new Float32Array(DUST_N), 1);
  dustGeo.setAttribute('aFade', dustFade);
  const dustMat = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(softCanvas()), transparent: true, depthWrite: false, fog: true, opacity: 0.9 });
  dustMat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aFade;\nvarying float vFade;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFade = aFade;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vFade;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.a *= vFade;');
  };
  dustMat.customProgramCacheKey = () => 'fx-juice-dust-v1';
  const dust = new THREE.InstancedMesh(dustGeo, dustMat, DUST_N);
  dust.frustumCulled = false; dust.count = 0; scene.add(dust);
  const parts = Array.from({ length: DUST_N }, () => ({ on: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: 0, dur: 0.5, size: 0.2, a: 0.5 }));
  let dustTop = 0;
  function puff(x, y, z, { vx = 0, vy = 0.35, vz = 0, dur = 0.7, size = 0.22, a = 0.45, col = 0xa8845c } = {}) {
    let k = -1;
    for (let i = 0; i < DUST_N; i++) { const c = (dustTop + i) % DUST_N; if (!parts[c].on) { k = c; dustTop = (c + 1) % DUST_N; break; } }
    if (k < 0) { k = dustTop; dustTop = (dustTop + 1) % DUST_N; }
    Object.assign(parts[k], { on: true, x, y, z, vx, vy, vz, life: 0, dur, size, a });
    dust.setColorAt(k, CTMP.set(col));
    if (dust.instanceColor) dust.instanceColor.needsUpdate = true;
  }
  function burst(x, y, z, n = 6, power = 1) { // vòng nở: n hạt toả vòng tròn
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + r() * 0.4;
      puff(x + Math.cos(a) * 0.22, y + 0.06, z + Math.sin(a) * 0.22, {
        vx: Math.cos(a) * 1.2 * power, vy: 0.5 * power, vz: Math.sin(a) * 1.2 * power,
        dur: 0.5, size: 0.26 + r() * 0.14, a: 0.55, col: DUST_COLOR.dirt,
      });
    }
  }

  // --- đèn lồng: bọc pivot tại móc treo (không đổi geometry dùng chung) rồi con lắc sin ---
  const swings = [];
  for (const l of lanterns) {
    try {
      const parent = l.parent; if (!parent) continue;
      const box = new THREE.Box3().setFromObject(l); // cha chưa biến đổi → world ≈ local
      const hookY = (box.max.y - l.position.y) + 0.06;
      const pivot = new THREE.Group();
      pivot.position.copy(l.position); pivot.position.y += hookY;
      parent.add(pivot); parent.remove(l);
      l.position.set(0, -hookY, 0); pivot.add(l);
      swings.push({ pivot, amp: 0.25, ph: r() * 6.28 });
    } catch (e) { /* đèn lạ — bỏ qua, không kéo cả cảnh */ }
  }

  // --- lá rơi / cánh hoa: 100 lá card 2 tam giác, màu theo mùa, drift theo gió WIND-V2 ---
  const LEAF_N = 100;
  // phiến lá nhọn hai đầu, gập theo gân giữa, mép cong (10 tam giác) và nhận nắng thật — trước là tấm vuông không nhận sáng: ngày như giấy vụn, đêm vẫn vàng rực
  // ?qh=off, iPhone: giữ tấm cũ, vì vật liệu nhận sáng ở cách vẽ cũ không có ánh trời → mặt khuất nắng đen kịt (24/12)
  const leafGeo = QH() ? new THREE.BufferGeometry() : new THREE.PlaneGeometry(0.2, 0.28); if (QH()) {
    const P = [], C = [], I = [], H = 5; for (let i = 0; i <= H; i++) { const t = i / H, w = 0.088 * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.82)), 0.85) + 0.002, y = (t - 0.5) * 0.30, z = 0.05 * (t - 0.4) * (t - 0.4); P.push(-w, y, z + w * 0.42, 0, y, z, w, y, z + w * 0.42); C.push(1, 1, 1, 0.62, 0.58, 0.50, 0.94, 0.94, 0.94); if (i < H) for (const k of [0, 1]) { const a = i * 3 + k; I.push(a, a + 1, a + 4, a, a + 4, a + 3); } }
    leafGeo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); leafGeo.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); leafGeo.setIndex(I); leafGeo.computeVertexNormals();
  }
  const leaves = new THREE.InstancedMesh(leafGeo, QH() ? new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, vertexColors: true, fog: true }) : new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, transparent: true, opacity: 0.92, depthWrite: false, fog: true }), LEAF_N);
  leaves.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(LEAF_N * 3).fill(1), 3); // có màu từ đầu: màu theo mùa gán ở khung đầu tiên từng đổi chương trình, luồng chính đứng chờ 0,4 s
  leaves.frustumCulled = false; leaves.visible = false; scene.add(leaves);
  const leafData = Array.from({ length: LEAF_N }, () => ({ x: 0, y: 0, z: 0, ph: r() * 6.28, sp: 0.4 + r() * 0.8, sz: 0.7 + r() * 0.6, live: false }));
  const LEAF_SEASON = {
    thu: [0xd98a2b, 0xc8641f, 0xe8b04a],
    dong: [0xb08a58, 0x9a7a50, 0xc0a06a],
    xuan: [0xf6a8be, 0xefa8c4, 0xffd9e6], // xuân: cánh hoa hồng (tiền lệ petals 90 điểm render3d.js)
  };
  let leafSeason = '';
  function setLeafSeason(px, py, pz) {
    const se = seasonOf();
    leafSeason = se;
    const pal = LEAF_SEASON[se];
    leaves.visible = !!pal && !cheapNow && !thaoOn(); // Quang Học › Thảo rải lá thật quanh từng cây
    if (!pal) return;
    for (let i = 0; i < LEAF_N; i++) {
      const d = leafData[i];
      if (!d.live) { d.live = true; d.x = px + (r() - 0.5) * 76; d.z = pz + (r() - 0.5) * 76; d.y = py + 4 + r() * 8; }
      leaves.setColorAt(i, CTMP.set(pal[i % pal.length]));
    }
    if (leaves.instanceColor) leaves.instanceColor.needsUpdate = true;
  }

  // --- cụm đom đóm (3 cụm × 36 điểm, lệch pha) — tiền lệ points() render3d.js:465-473 ---
  const flyClusters = fireflyAnchors.slice(0, hi ? 3 : 2).map(([ax, az], ci) => {
    const n = 36, pos = new Float32Array(n * 3), seed = [];
    for (let i = 0; i < n; i++) { pos[i * 3] = ax + (r() - 0.5) * 9; pos[i * 3 + 1] = 0.3 + r() * 2.4; pos[i * 3 + 2] = az + (r() - 0.5) * 9; seed.push(r() * 10); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const m = new THREE.PointsMaterial({ color: '#d6ff7a', size: 0.16, map: dustMat.map, transparent: true, depthWrite: false, opacity: 0, blending: THREE.AdditiveBlending });
    const pts = new THREE.Points(g, m); pts.visible = false; pts.userData.seed = seed; pts.frustumCulled = false;
    scene.add(pts);
    return { pts, ph: ci * 2.1 + 0.7 };
  });

  // --- ve sầu: hẹn giờ 4–10 s, chỉ ban ngày gần cây ---
  let cicadaAt = 4 + r() * 6;
  const nearTree = (px, pz) => treeSpots.some(([tx, tz]) => (px - tx) ** 2 + (pz - tz) ** 2 < 22 * 22);

  // --- chạm hồ sen (lội xuống): gợn ×2 lệch 0,15 s + splash nhẹ ---
  let wasWading = false;
  const rippleQueue = [];

  let stepT = 0, seasonT = 0;
  sys = {
    burst,
    update(dt, t, ctx) {
      const { px, py, pz, heading, walking, sitting, night, wade } = ctx;
      impactUpdate(dt, t, ctx); // [impact] mỗi khung
      cheapNow = !!ctx.cheap;

      // đệm bồ đàn: spring damped (dt của game đã kẹp ≤ 0,05 → Euler ổn định, ω≈7,7 rad/s)
      SPRING.v += (-60 * (SPRING.s - 1) - 8 * SPRING.v) * dt;
      SPRING.s = Math.min(1.6, Math.max(0.35, SPRING.s + SPRING.v * dt));
      if (!sitting && Math.abs(SPRING.s - 1) < 0.004 && Math.abs(SPRING.v) < 0.02) { SPRING.s = 1; SPRING.v = 0; }

      // bụi chân + tiếng chân: 1 timer chung 0,36 s (cùng nhịp stepFx); tiếng chân vẫn kêu
      // ở máy hạ bậc (rẻ), chỉ bụi là tắt theo lowQuality
      if (walking) {
        stepT -= dt;
        if (stepT <= 0) {
          stepT = 0.36;
          const kind = groundKindAt(px, pz, py);
          if (!cheapNow) {
            const c = Math.cos(heading), s = Math.sin(heading);
            for (const sd of [-1, 1]) {
              puff(px + c * 0.15 * sd + (r() - 0.5) * 0.1, py + 0.04, pz + s * 0.15 * sd + (r() - 0.5) * 0.1,
                { vx: (r() - 0.5) * 0.2, vy: 0.35, vz: (r() - 0.5) * 0.2, dur: 0.7, size: 0.16 + r() * 0.08, a: 0.4, col: DUST_COLOR[kind] });
            }
          }
          AU.step(0.045, kind);
        }
      } else stepT = 0;

      // hạt bụi bay
      let dn = 0;
      for (let i = 0; i < DUST_N; i++) {
        const p = parts[i];
        if (p.on) {
          p.life += dt;
          if (p.life >= p.dur) { p.on = false; }
          else {
            p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
            const k = p.life / p.dur;
            dustFade.array[i] = p.a * (1 - k);
          }
        }
        if (p.on) { dn++; VS1.set(p.x, p.y, p.z); VS2.setScalar(p.size * (0.6 + 0.9 * (p.life / p.dur))); MT4.compose(VS1, camera ? camera.quaternion : QT.identity(), VS2); }
        else { VS2.setScalar(0); MT4.compose(VS1.set(0, -500, 0), QT.identity(), VS2); }
        dust.setMatrixAt(i, MT4);
      }
      dust.visible = dn > 0 && !cheapNow;
      if (dust.visible) { dust.count = DUST_N; dust.instanceMatrix.needsUpdate = true; dustFade.needsUpdate = true; }

      // đèn lồng lắc: người tới gần / gió giật → amp=1 rồi *=exp(−dt·0,7) về nền 0,25
      for (const L of swings) {
        const wx = L.pivot.position.x, wz = L.pivot.position.z;
        if ((px - wx) ** 2 + (pz - wz) ** 2 < 1.5 * 1.5) L.amp = 1;
        if (impactLantern(wx, wz)) L.amp = 1.7; // [impact] xung có hướng khi va chạm gần đèn
        else if (WIND.uGust.value > 0.8) L.amp = 1;
        L.amp = 0.25 + (L.amp - 0.25) * Math.exp(-dt * 0.7);
        L.pivot.rotation.z = L.amp * (0.12 * Math.sin(t * 1.8 + L.ph) + 0.05 * Math.sin(t * 3.1 + L.ph * 2));
        L.pivot.rotation.x = L.amp * 0.08 * Math.sin(t * 1.3 + L.ph * 1.7);
      }

      // lá rơi / cánh hoa theo mùa (kiểm tra mùa mỗi 60 s — đổi mùa giữa phiên cũng kịp)
      seasonT -= dt;
      if (seasonT <= 0) { seasonT = 60; setLeafSeason(px, py, pz); }
      if (leaves.visible) {
        const dirX = WIND.uDir.value.x, dirZ = WIND.uDir.value.y, gust = WIND.uGust.value;
        for (let i = 0; i < LEAF_N; i++) {
          const d = leafData[i];
          d.y -= (0.35 + 0.12 * gust) * dt; // gravity 0,35 m/s + gió thêm chút
          d.x += (dirX * 0.55 * gust + Math.sin(t * 0.9 + d.ph) * 0.3) * dt;
          d.z += (dirZ * 0.55 * gust + Math.cos(t * 0.7 + d.ph * 1.3) * 0.3) * dt;
          // quanh người trong 40 m (toroidal); chạm đất (≈ cao độ người − 3 m) / quá xa → sinh lại trên tán
          const rx = d.x - px, rz = d.z - pz;
          if (d.y < py - 3) { d.y = py + 3 + r() * 5; d.x = px + (r() - 0.5) * 76; d.z = pz + (r() - 0.5) * 76; }
          else if (Math.abs(rx) > 40) { d.x = px - Math.sign(rx) * 38 + (r() - 0.5) * 6; d.y = py + 4 + r() * 8; }
          else if (Math.abs(rz) > 40) { d.z = pz - Math.sign(rz) * 38 + (r() - 0.5) * 6; d.y = py + 4 + r() * 8; }
          VS1.set(d.x, d.y, d.z);
          ETMP.set(t * d.sp + d.ph, t * d.sp * 0.7 + d.ph, t * d.sp * 0.5);
          QT.setFromEuler(ETMP);
          VS2.setScalar(d.sz);
          MT4.compose(VS1, QT, VS2);
          leaves.setMatrixAt(i, MT4);
        }
        leaves.instanceMatrix.needsUpdate = true;
      }

      // cụm đom đóm: đêm mới thấy, nhấp nháy lệch pha theo cụm; lượn sin/cos như flies
      for (const cl of flyClusters) {
        const k = Math.max(0, night - 0.3);
        cl.pts.visible = k > 0.02 && !cheapNow;
        if (!cl.pts.visible) continue;
        cl.pts.material.opacity = k * 0.9 * (0.55 + 0.4 * Math.sin(t * 1.3 + cl.ph));
        const a = cl.pts.geometry.attributes.position, sd = cl.pts.userData.seed;
        for (let i = 0; i < a.count; i++) {
          a.setX(i, a.getX(i) + Math.sin(t * 0.8 + sd[i]) * dt * 0.5);
          a.setZ(i, a.getZ(i) + Math.cos(t * 0.7 + sd[i] * 1.3) * dt * 0.5);
          a.setY(i, 0.6 + Math.abs(Math.sin(t * 0.5 + sd[i] + cl.ph)) * 2.0);
        }
        a.needsUpdate = true;
      }

      // ve sầu ban ngày gần rừng
      cicadaAt -= dt;
      if (cicadaAt <= 0) { cicadaAt = 4 + r() * 6; if (night < 0.3 && nearTree(px, pz)) AU.cicada(0.05); }

      // chạm hồ sen (lội xuống lòng hồ): gợn ×2 lệch 0,15 s + splash nhẹ
      const inPond = !!wade && !!pondAt(px, pz);
      if (inPond && !wasWading && ripple) {
        ripple(px, POND_LEVEL, pz, 0.5, 1.2);
        rippleQueue.push({ at: t + 0.15, x: px, z: pz });
        AU.splash(0.12);
      }
      wasWading = inPond;
      for (let i = rippleQueue.length - 1; i >= 0; i--) {
        const q = rippleQueue[i];
        if (t >= q.at) { ripple(q.x, POND_LEVEL, q.z, 0.5, 1.2); rippleQueue.splice(i, 1); }
      }
    },
    dispose() {
      scene.remove(dust, leaves);
      impactDispose(); // [impact] nhả geometry / material / texture của Đạo Diễn
      for (const cl of flyClusters) scene.remove(cl.pts);
      dustGeo.dispose(); dustMat.dispose(); dustMat.map.dispose(); leafGeo.dispose(); leaves.material.dispose();
      for (const cl of flyClusters) { cl.pts.geometry.dispose(); cl.pts.material.dispose(); }
      if (sys === this) sys = null;
    },
  };
  return sys;
}
