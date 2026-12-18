// ============================================================================
//  HUYỀN QUÁN — SINH VẬT AMBIENT (thợ sinh vật & juice; docs/GAME-SIEU-THUC-THIET-KE.md §sinh vật)
//  Không physics engine — CPU chỉ compose ma trận instance (pattern skyLanterns render3d.js:1261-1268):
//   • đàn chim én 2–3 đàn × 36–48 con, MỘT lệnh vẽ cho mọi con; đường nón xoắn ốc quanh tâm ổ;
//     vỗ cánh bằng shader (transformed.y += sin(uT·9+aPh)·|position.x|·0.55 — cánh origin vai),
//     aPh = InstancedBufferAttribute lệch pha từng con; đàn né người (dịch tâm ổ 40 m, lerp dt·0,5);
//     ẩn đêm (L.night > 0,5); chim hót chirp() khi đàn trong 80 m, 1 lần / 4–9 s
//   • hạc trắng Thiên Bàn: 3 con cùng hệ vỗ cánh (chậm hơn), mesh code-built ~120 tam giác,
//     vòng quanh Thiên Bàn Đảo (terrain.js SKY_DISTRICT)
//   • cá hồ sen (mật độ area/9, tối đa 20/hồ) bơi hút về cụm sen giữa hồ + bóng cá decal elip
//     alpha 0,25; NHÔ ĐỚP MỒI 8–14 s: cá nhô lên (0,55 s) → gợn 0,85 m + tiếng plip
//   • cá bến sông: 2 cụm × 15 con tại Bến Nam Môn / Bến Cùng Thông (boats.js docks()) tái dùng gợn
//  Vị trí hook: render3d.js tạo sau spawnRipple (truyền callback gợn), update mỗi khung.
// ============================================================================
import * as THREE from 'three';
import * as T from './terrain.js';
import { PONDS, POND_LEVEL } from './court.js';
import { docks } from './boats.js';
import { rng } from './textures.js';
import * as AU from './audio.js';
import { libParts } from './world3d.js';
import { platformTop, tallTopAt } from './obstacles.js';
import { plazas } from './citylayout.js';
import { createFauna } from './fauna/fauna3d.js'; // [Meshy 12/2026] thú sống — chó, mèo, trâu, ngựa, hươu, thỏ (docs/MESHY-CREDIT-2026-12-MANIFEST.md §7)

const MT4 = new THREE.Matrix4(), QT = new THREE.Quaternion(), VS1 = new THREE.Vector3(), VS2 = new THREE.Vector3(), ETMP = new THREE.Euler(), UP = new THREE.Vector3(0, 1, 0);
const uT = { value: 0 }; // đồng hồ dùng chung mọi hệ vỗ cánh (cập nhật một lần / khung)

/** vá material thành «vỗ cánh»: cánh lệch theo |x| (origin vai) — đúng kiểu onBeforeCompile của grass.js/water3d.js.
 *  Xuất ra cho heaven3d.js dùng chung (hạc Thiên Bàn nâng cấp tại chỗ — doc §3.8/§1: «không làm asset mới»);
 *  đồng hồ uT do createCreatures.update tick mỗi khung (render3d.js) nên bên mượn khỏi tự tick.
 *  perAmp: nhân thêm thuộc tính instance aFlap (0–1) — đàn chim tắt dần cú vỗ khi ĐẬU (state perch §4.5). */
export function flapMaterial(mat, { freq = 9.0, amp = 0.55, key = 'fx-flap', perAmp = false } = {}) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uT = uT;
    sh.vertexShader = `uniform float uT;\nattribute float aPh;${perAmp ? '\nattribute float aFlap;' : ''}\n${sh.vertexShader}`.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
  transformed.y += sin(uT * ${freq.toFixed(1)} + aPh) * abs(position.x) * ${amp.toFixed(2)}${perAmp ? ' * aFlap' : ''};`,
    );
  };
  mat.customProgramCacheKey = () => key;
  return mat;
}

// --- chim én: 3 tam giác (thân + 2 cánh), 7 đỉnh — gộp như lotus stepFx render3d.js:527-528 ---
function birdGeometry() {
  const pos = new Float32Array([
    0, 0, 0.5, -0.07, 0.01, -0.35, 0.07, 0.01, -0.35, // thân (mũi +z, đuôi rộng)
    0.02, 0.02, 0.14, -0.62, 0.1, -0.12, 0.02, 0.02, -0.1, // cánh trái (vai → đầu cánh)
    -0.02, 0.02, 0.14, 0.02, 0.02, -0.1, 0.62, 0.1, -0.12, // cánh phải
  ]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setIndex([0, 1, 2, 3, 4, 5, 6, 7, 8]);
  return g;
}

/** lib_bird_swallow (§1.10 — asset CHÍNH THỨC của đàn chim §3.8): GLB 76 tri có 4 mảnh vật liệu,
 *  gộp THÀN 1 hình học màu đỉnh (nướng baseColor từng mảnh vào COLOR_0) → cả đàn MỘT lệnh vẽ với
 *  MeshStandardMaterial CÓ ÁNH SÁNG (hết «mảnh tối #2a2622 không sáng»); cánh nằm trong mảnh
 *  plumage với đỉnh xa vai (|x| lớn) nên công thức vỗ transformed.y += sin·|x| vẫn đúng nguyên.
 *  Trả null khi thiếu file → caller giữ chim 3 tam giác cũ (không vỡ). */
async function swallowGeometry() {
  const parts = await libParts('lib_lib_bird_swallow');
  if (!parts) return null;
  const pos = [], nrm = [], col = [], c = new THREE.Color();
  for (const { geo, mat } of parts.parts) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    const p = g.attributes.position, n = g.attributes.normal, v = g.attributes.color;
    c.copy(mat.color || new THREE.Color(1, 1, 1));
    for (let i = 0; i < p.count; i++) {
      pos.push(p.getX(i), p.getY(i), p.getZ(i));
      nrm.push(n.getX(i), n.getY(i), n.getZ(i));
      col.push((v ? v.getX(i) : 1) * c.r, (v ? v.getY(i) : 1) * c.g, (v ? v.getZ(i) : 1) * c.b);
    }
    if (g !== geo) g.dispose();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeBoundingBox();
  return g;
}

/** hạc trắng ~120 tam giác code-built: thân lathe + cổ ngửa + đầu/mỏ + cánh dài (vỗ bằng shader) */
export function craneGeometry() {
  const body = new THREE.LatheGeometry(
    [[0.015, 0], [0.075, 0.1], [0.1, 0.26], [0.095, 0.42], [0.07, 0.56], [0.04, 0.68], [0.015, 0.78]].map(([r, y]) => new THREE.Vector2(r, y)), 8,
  );
  const neck = new THREE.CylinderGeometry(0.02, 0.032, 0.52, 5);
  neck.rotateX(-0.9); neck.translate(0, 0.86, 0.18);
  const head = new THREE.ConeGeometry(0.045, 0.3, 5);
  head.rotateX(Math.PI / 2 - 0.25); head.translate(0, 1.02, 0.42);
  const tail = new THREE.ConeGeometry(0.06, 0.26, 5);
  tail.rotateX(Math.PI / 2 + 2.6); tail.translate(0, 0.1, -0.32);
  const wing = new THREE.PlaneGeometry(1.55, 0.34);
  wing.rotateX(-Math.PI / 2); wing.translate(0, 0.5, 0.02);
  const wingL = wing.clone(); wingL.translate(-0.78, 0, 0);
  const wingR = wing.clone(); wingR.translate(0.78, 0, 0);
  return merge([body, neck, head, tail, wingL, wingR]);
}
function merge(list) {
  const out = [];
  for (const g of list) out.push(g.index ? g.toNonIndexed() : g);
  // gộp tay (tránh kéo BufferGeometryUtils vào chỉ vì 6 mảnh)
  const pos = [];
  for (const g of out) { const a = g.attributes.position; for (let i = 0; i < a.count; i++) pos.push(a.getX(i), a.getY(i), a.getZ(i)); }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  return geo;
}

// --- texture cá vẽ canvas (pattern soft() effects.js:17-26): thân elip + đuôi tam giác ---
function fishTexture() {
  const c = document.createElement('canvas'); c.width = 64; c.height = 32;
  const g = c.getContext('2d');
  g.clearRect(0, 0, 64, 32);
  g.fillStyle = '#ffffff';
  g.beginPath(); g.ellipse(30, 16, 16, 7, 0, 0, Math.PI * 2); g.fill(); // thân (mũi +x)
  g.beginPath(); g.moveTo(44, 16); g.lineTo(60, 8); g.lineTo(60, 24); g.closePath(); g.fill(); // đuôi
  g.fillStyle = 'rgba(0,0,0,0.35)';
  g.beginPath(); g.ellipse(20, 14, 4, 2.4, 0, 0, Math.PI * 2); g.fill(); // mang
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createCreatures(scene, { quality = 'mid', ripple = null } = {}) {
  const r = rng(1413);
  const hi = quality === 'high', low = quality === 'low';
  let disposed = false, nowT = 0;

  // ============================ ĐÀN CHIM (§3.8 + §4.5 — 4 ổ spawn) ============================
  // §4.5: (1) Sân Sơn Môn + hồ sen (0,0 ±120) sẻ nâu 45 con cao 15–25 m vòng r 25 —
  // (2) Rừng Bắc (0,−2480) đàn én 60 con cao 30–40 m vòng r 40, bay xuyên tán —
  // (3) Hồ Cùng Thông bồ câu trắng 40 con quanh bến + đảo nhỏ, cao 10–18 m —
  // (4) Quảng Trường Huyền Thành sẻ 40 con, 17h30 ĐÁP THÀNH HÀNG trên mái hiên (state perch).
  const lakeDock = docks().find((d) => d.id === 'lake');
  const plazaNoi = plazas().find((p) => p.id === 'plaza-noi'); // «Quảng Trường Huyền Thành» (citylayout.js:205)
  const HUBS = [
    { cx: 24, cz: 46, up: 20, r0: 25, n: 45, tint: '#b98a63' },
    { cx: 0, cz: -2480, up: 35, r0: 40, n: 60, tint: null },
    { cx: lakeDock ? lakeDock.spawn.x : 0, cz: lakeDock ? lakeDock.spawn.z : 0, up: 14, r0: 30, n: 40, tint: '#d8d5cc' },
    plazaNoi ? { cx: plazaNoi.centre.x, cz: plazaNoi.centre.z, up: 16, r0: 24, n: 40, tint: '#b98a63', perch: true } : null,
  ].filter(Boolean);
  const FLOCKS = (low ? [] : HUBS).map((h, fi) => ({
    ...h, cy: T.heightAt(h.cx, h.cz) + h.up, w: (fi % 2 ? -1 : 1) * (0.14 + r() * 0.14), avoidT: 0, mode: 'fly',
  }));
  const birds = [];
  for (const f of FLOCKS) for (let i = 0; i < f.n; i++) {
    birds.push({ f, i, ang: r() * Math.PI * 2, rj: 0.72 + r() * 0.56, y: -4 + r() * 8, ph: r() * Math.PI * 2, s: 0.85 + r() * 0.4, flap: 1, pp: null, pk: 0 });
  }
  const birdMesh = birds.length ? new THREE.InstancedMesh(birdGeometry(), flapMaterial(new THREE.MeshBasicMaterial({ color: '#2a2622', side: THREE.DoubleSide, fog: true }), { perAmp: true }), birds.length) : null;
  let birdSpan = 1; // hệ số scale sau khi đổi sang GLB swallow — chuẩn hoá sải cánh ~1,05 m (thấy rõ từ mặt đất)
  if (birdMesh) {
    const aPh = new Float32Array(birds.length), aFlap = new Float32Array(birds.length).fill(1), aTint = new Float32Array(birds.length * 3);
    const tc = new THREE.Color();
    for (let i = 0; i < birds.length; i++) {
      aPh[i] = r() * Math.PI * 2;
      tc.set(birds[i].f.tint || '#ffffff'); // sắc loài theo ổ §4.5: sẻ nâu / én nguyên màu / bồ câu trắng đục
      aTint[i * 3] = tc.r; aTint[i * 3 + 1] = tc.g; aTint[i * 3 + 2] = tc.b;
    }
    birdMesh.geometry.setAttribute('aPh', new THREE.InstancedBufferAttribute(aPh, 1));
    birdMesh.geometry.setAttribute('aFlap', new THREE.InstancedBufferAttribute(aFlap, 1));
    birdMesh.instanceColor = new THREE.InstancedBufferAttribute(aTint, 3);
    birdMesh.frustumCulled = false; birdMesh.visible = false; scene.add(birdMesh);
    // §1.10/§3.8: đàn chim = lib_bird_swallow InstancedMesh — nạp xong thì ĐỔI geometry + vật liệu
    // Standard (có ánh sáng); aPh/aFlap chuyển sang geometry mới. Thiếu file → giữ chim 3 tam giác cũ.
    swallowGeometry().then((g) => {
      if (disposed || !g || !birdMesh.parent) return;
      birdSpan = 1.05 / Math.max(1e-3, g.boundingBox.max.x - g.boundingBox.min.x);
      const oldGeo = birdMesh.geometry;
      g.setAttribute('aPh', oldGeo.getAttribute('aPh'));
      g.setAttribute('aFlap', oldGeo.getAttribute('aFlap'));
      birdMesh.geometry = g;
      oldGeo.dispose();
      birdMesh.material.dispose();
      birdMesh.material = flapMaterial(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.85, metalness: 0, fog: true }), { perAmp: true, key: 'fx-bird-lib' });
    });
  }
  let chirpAt = 3 + r() * 5;

  // ============================ HẠC THIÊN BÀN ============================
  const CRANE_N = low ? 0 : 3;
  const craneMesh = CRANE_N ? new THREE.InstancedMesh(craneGeometry(), flapMaterial(new THREE.MeshBasicMaterial({ color: '#fbfaf5', side: THREE.DoubleSide, fog: true }), { freq: 4.6, amp: 0.3, key: 'fx-crane-flap' }), CRANE_N) : null;
  const cranes = CRANE_N ? Array.from({ length: CRANE_N }, (_, i) => ({ ang: (i / CRANE_N) * Math.PI * 2, r: 70 + i * 20, y: T.SKY_Y + 14 + i * 4, w: 0.05 + r() * 0.04, ph: r() * 6.28 })) : null;
  if (craneMesh) {
    const aPh = new Float32Array(CRANE_N);
    for (let i = 0; i < CRANE_N; i++) aPh[i] = r() * Math.PI * 2;
    craneMesh.geometry.setAttribute('aPh', new THREE.InstancedBufferAttribute(aPh, 1));
    craneMesh.frustumCulled = false; scene.add(craneMesh);
  }

  // ============================ CÁ ============================
  const fishTex = fishTexture();
  const card = (() => { const g = new THREE.PlaneGeometry(0.36, 0.13); g.rotateX(-Math.PI / 2); return g; })();
  function fishMesh(n) {
    // renderOrder −1: vẽ TRƯỚC mọi mặt nước (hồ sen renderOrder 0, sông 2 — world3d.js:351) →
    // lớp nước alpha đè lên cho hiệu ứng «dưới nước»; mặt nước ghi depth nên vẽ sau sẽ bị bỏ
    const m = new THREE.InstancedMesh(card, new THREE.MeshBasicMaterial({ map: fishTex, color: '#7f9878', transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide, fog: true }), n);
    m.frustumCulled = false; m.count = 0; m.renderOrder = -1; m.userData.dynamic = true; scene.add(m);
    return m;
  }

  // hồ sen: mật độ area/9 (tối đa 20/hồ) — bơi hút về cụm sen giữa hồ
  const schools = [];
  for (const p of PONDS) {
    const n = low ? 6 : Math.max(4, Math.min(20, Math.round((p.W * p.D) / 9)));
    const data = Array.from({ length: n }, () => {
      const a = r() * Math.PI * 2; // đoạn bơi hướng về tâm (cụm sen) — điểm đầu trong 60% trong
      const x0 = p.cx + Math.cos(a) * (p.W * 0.3) * r(), z0 = p.cz + Math.sin(a) * (p.D * 0.3) * r();
      const inX = p.cx + (r() - 0.5) * p.W * 0.5, inZ = p.cz + (r() - 0.5) * p.D * 0.5;
      const dx = inX - x0, dz = inZ - z0, len = Math.max(1e-3, Math.hypot(dx, dz));
      return { x0, z0, dx: dx / len, dz: dz / len, len, ph: r() * 20, sp: 0.35 + r() * 0.4, s: 0.75 + r() * 0.5 };
    });
    schools.push({ kind: 'pond', x: p.cx, z: p.cz, level: POND_LEVEL, n, data, mesh: fishMesh(n), gulpAt: 6 + r() * 8, gulp: null });
  }
  // bến sông: 2 cụm × 15 cá «lóe» tại Bến Nam Môn / Bến Cùng Thông (tái dùng gợn)
  if (!low) for (const d of docks()) {
    if (d.id !== 'river_nammon' && d.id !== 'lake') continue;
    const cx = d.spawn.x, cz = d.spawn.z, n = 15;
    const data = Array.from({ length: n }, () => {
      const a = r() * Math.PI * 2, rr2 = 2 + r() * 5;
      const x0 = cx + Math.cos(a) * rr2, z0 = cz + Math.sin(a) * rr2;
      const b = r() * Math.PI * 2, len = 2 + r() * 4;
      return { x0, z0, dx: Math.cos(b), dz: Math.sin(b), len, ph: r() * 20, sp: 0.5 + r() * 0.5, s: 0.7 + r() * 0.4 };
    });
    schools.push({ kind: 'river', x: cx, z: cz, level: T.WATER, n, data, mesh: fishMesh(n), gulpAt: 5 + r() * 7, gulp: null });
  }
  // bóng cá (chỉ hồ sen — decal elip alpha 0,25 dưới đàn, sát đáy)
  const pondSchools = schools.filter((s) => s.kind === 'pond');
  const shadowTotal = pondSchools.reduce((a2, s) => a2 + s.n, 0);
  const shadowGeo = new THREE.CircleGeometry(0.5, 12); shadowGeo.rotateX(-Math.PI / 2); shadowGeo.scale(0.34, 1, 0.2);
  const shadow = shadowTotal ? new THREE.InstancedMesh(shadowGeo, new THREE.MeshBasicMaterial({ color: '#06231f', transparent: true, opacity: 0.25, depthWrite: false }), shadowTotal) : null;
  if (shadow) { shadow.frustumCulled = false; shadow.count = 0; shadow.renderOrder = -1; shadow.userData.dynamic = true; scene.add(shadow); }

  let shadowTop = 0;
  // thú sống: mỗi con một bộ não (fauna/brain.js); window.__hqFauna để đo (stats)
  const fauna = createFauna(scene, { quality });
  if (typeof window !== 'undefined') window.__hqFauna = fauna;
  return {
    update(dt, t, ctx) {
      const { px, py, pz, night } = ctx;
      fauna.update(dt, t, { px, pz, cheapHide: false });
      const cheap = !!ctx.cheap;
      uT.value = t;
      nowT = t;

      // --- đàn chim: nón xoắn ốc + né người (dịch cả tâm ổ, không tách từng con) + ĐẬU MÁI 17h30 ---
      if (birdMesh) {
        const day = night < 0.5 && !cheap;
        birdMesh.visible = day;
        if (day) {
          const hour = ctx.hour ?? 12;
          for (const f of FLOCKS) {
            f.avoidT -= dt;
            if (f.avoidT <= 0) {
              f.avoidT = 0.25;
              const dx = f.cx - px, dz = f.cz - pz, d = Math.hypot(dx, dz);
              if (d < f.r0 + 30 && d > 1e-3) { f.tx = f.cx + (dx / d) * 40; f.tz = f.cz + (dz / d) * 40; }
            }
            if (f.tx != null) {
              const k = Math.min(1, dt * 0.5);
              f.cx += (f.tx - f.cx) * k; f.cz += (f.tz - f.cz) * k;
            }
            // §4.5 ổ Quảng Trường: 17h30 đáp thành hàng trên mái hiên — cửa sổ [17,5 · 18,2) đóng
            // trước giờ ẩn đêm (night>0,5 ≈ 18h2 → đàn khuất dần vào tối, không «dời chỗ» đột ngột).
            if (f.perch) {
              const want = hour >= 17.5 && hour < 18.2;
              if (want !== (f.mode === 'perch')) {
                f.mode = want ? 'perch' : 'fly';
                if (want) {
                  // điểm mái: quét platformTop quanh quảng trường (mái hiên/quầy 2,5–14 m — doc §4.5);
                  // phố nội thành không đăng ký platform → rơi về tallTopAt (mái nhà cao 2,5–16 m,
                  // quét rộng 120 m — đo quanh plaza-noi: platform 0 điểm, tall 72 điểm)
                  const pts = [];
                  const scan = (fn, R, st2, yMax) => { for (let gx = -R; gx <= R; gx += st2) for (let gz = -R; gz <= R; gz += st2) { const y = fn(f.cx + gx, f.cz + gz); if (y != null && y > 2.5 && y < yMax) pts.push({ x: f.cx + gx, y: y + 0.12, z: f.cz + gz }); } };
                  scan(platformTop, 45, 5, 14);
                  if (pts.length <= 8) { pts.length = 0; scan(tallTopAt, 120, 10, 16); }
                  if (pts.length > 8) for (const b of birds) {
                    if (b.f !== f) continue;
                    b.pp = pts[(b.i * 7 + 3) % pts.length]; // rải theo lưới ô → tự thành hàng trên mái
                    b.pk = -(r() * 1.2); // lệch lượt đáp (pk đơn vị 3 s/quãng → trễ tối đa ~3,6 s)
                  } else f.mode = 'fly';
                } else for (const b of birds) if (b.f === f) { b.pp = null; b.pk = 0; }
              }
            }
          }
          const flapAttr = birdMesh.geometry.getAttribute('aFlap');
          for (let i = 0; i < birds.length; i++) {
            const b = birds[i], f = b.f;
            // vỗ cánh tắt dần khi GẦN chạm mái (pk ≥ 0,9), mở lại khi bay trở lại nón
            b.flap += (((b.pp && b.pk >= 0.9) ? 0 : 1) - b.flap) * Math.min(1, dt * 2.5);
            if (flapAttr) flapAttr.array[i] = b.flap;
            if (b.pp) {
              // đường bay hiện tại → điểm mái (ease 3 s sau khi hết lệch lượt), ngồi: lượn lức đầu
              b.pk += dt / 3;
              const k = Math.max(0, Math.min(1, b.pk)), e = k * k * (3 - 2 * k);
              b.ang += f.w * dt;
              const rr2 = f.r0 * b.rj * (1 + 0.25 * Math.sin(t * 0.13 + b.ph));
              const fx0 = f.cx + Math.cos(b.ang) * rr2, fz0 = f.cz + Math.sin(b.ang) * rr2, fy0 = f.cy + b.y;
              const x = fx0 + (b.pp.x - fx0) * e, z = fz0 + (b.pp.z - fz0) * e;
              const y = fy0 + (b.pp.y - fy0) * e + (k >= 1 ? 0.02 * Math.sin(t * 1.3 + b.ph) : (1 - e) * 1.5);
              ETMP.set(0, k >= 1 ? Math.PI : Math.atan2(b.pp.x - fx0, b.pp.z - fz0), k >= 1 ? 0.09 * Math.sin(t * 1.1 + b.ph) : 0);
              QT.setFromEuler(ETMP);
              MT4.compose(VS1.set(x, y, z), QT, VS2.setScalar(b.s * birdSpan));
              birdMesh.setMatrixAt(i, MT4);
              continue;
            }
            b.ang += f.w * dt;
            const rr2 = f.r0 * b.rj * (1 + 0.25 * Math.sin(t * 0.13 + b.ph));
            const x = f.cx + Math.cos(b.ang) * rr2, z = f.cz + Math.sin(b.ang) * rr2;
            const y = f.cy + b.y + Math.sin(t * 0.7 + b.ph) * 2;
            const vx = -Math.sin(b.ang) * Math.sign(f.w), vz = Math.cos(b.ang) * Math.sign(f.w);
            ETMP.set(0, Math.atan2(vx, vz), -0.2 * Math.sign(f.w) + 0.08 * Math.sin(t * 0.9 + b.ph));
            QT.setFromEuler(ETMP);
            MT4.compose(VS1.set(x, y, z), QT, VS2.setScalar(b.s * birdSpan));
            birdMesh.setMatrixAt(i, MT4);
          }
          if (flapAttr) flapAttr.needsUpdate = true;
          birdMesh.instanceMatrix.needsUpdate = true;
          // chim hót: đàn gần nhất trong 80 m, 1 lần / 4–9 s (ban ngày)
          chirpAt -= dt;
          if (chirpAt <= 0) {
            chirpAt = 4 + r() * 5;
            const near = FLOCKS.some((f) => Math.hypot(f.cx - px, f.cz - pz) < 80 + f.r0);
            if (near) AU.chirp(0.045);
          }
        }
      }

      // --- hạc Thiên Bàn: vòng chậm quanh đảo chủ ---
      if (craneMesh) {
        craneMesh.visible = !cheap;
        if (!cheap) {
          for (let i = 0; i < CRANE_N; i++) {
            const c = cranes[i];
            c.ang += c.w * dt;
            const x = Math.cos(c.ang) * c.r, z = Math.sin(c.ang) * c.r, y = c.y + Math.sin(t * 0.4 + c.ph) * 2.5;
            ETMP.set(0, Math.atan2(-Math.sin(c.ang) * Math.sign(c.w), Math.cos(c.ang) * Math.sign(c.w)), 0.12 * Math.sign(c.w));
            QT.setFromEuler(ETMP);
            MT4.compose(VS1.set(x, y, z), QT, VS2.setScalar(2.4));
            craneMesh.setMatrixAt(i, MT4);
          }
          craneMesh.instanceMatrix.needsUpdate = true;
        }
      }

      // --- cá: bơi đoạn (ping-pong), nhô đớp mồi định kỳ; xa quá thì ngừng vẽ ---
      shadowTop = 0;
      for (const s of schools) {
        const near = !cheap && (s.x - px) ** 2 + (s.z - pz) ** 2 < 130 * 130;
        s.mesh.count = near ? s.n : 0;
        if (!near) continue;

        s.gulpAt -= dt;
        if (s.gulpAt <= 0 && !s.gulp) {
          s.gulpAt = (s.burstUntil && t < s.burstUntil) ? 0.7 : (s.kind === 'pond' ? 8 : 6) + r() * 6; // «phóng sinh cá»: nhô liên hồi ~4 s
          s.gulp = { i: Math.floor(r() * s.n), t0: t, done: false };
        }

        for (let i = 0; i < s.n; i++) {
          const f = s.data[i];
          const u = (t * f.sp + f.ph) % (2 * f.len);
          const fwd = u < f.len;
          const d2 = fwd ? u : 2 * f.len - u;
          const x = f.x0 + f.dx * d2, z = f.z0 + f.dz * d2;
          let y = s.level - 0.28 - 0.12 * Math.sin(t * 2 + f.ph);
          let sc = f.s;
          if (s.gulp && s.gulp.i === i) {
            const e = Math.min(1, (t - s.gulp.t0) / 0.55);
            y = s.level - 0.26 * (0.5 + 0.5 * Math.cos(Math.PI * e)); // nhô lên rồi lặn về
            sc = f.s * (1 + 0.5 * Math.sin(Math.PI * e)); // lóe
            if (!s.gulp.done && e >= 0.5) {
              s.gulp.done = true;
              ripple?.(x, s.level, z, s.kind === 'pond' ? 0.85 : 0.5, 1.2);
              AU.plip(0.08);
            }
            if (e >= 1) s.gulp = null;
          }
          ETMP.set(0, Math.atan2(f.dx * (fwd ? 1 : -1), f.dz * (fwd ? 1 : -1)), 0);
          QT.setFromEuler(ETMP);
          MT4.compose(VS1.set(x, y, z), QT, VS2.set(sc, sc, sc));
          s.mesh.setMatrixAt(i, MT4);
          // bóng cá dưới con (chỉ hồ — sông sâu / chảy)
          if (shadow && s.kind === 'pond') {
            MT4.compose(VS1.set(x, s.level - 0.85, z), QT, VS2.set(sc, 1, sc));
            shadow.setMatrixAt(shadowTop++, MT4);
          }
        }
        s.mesh.instanceMatrix.needsUpdate = true;
      }
      if (shadow) {
        shadow.count = shadowTop;
        if (shadowTop) shadow.instanceMatrix.needsUpdate = true;
      }
    },
    /** «Phóng sinh cá» (Lư Hương công đức): cụm cá hồ sen gần nhất nhô đớp mồi liên hồi ~4 s cho có hội. */
    burst(px, pz) {
      let best = null;
      for (const s of schools) {
        if (s.kind !== 'pond') continue;
        const d = (s.x - px) ** 2 + (s.z - pz) ** 2;
        if (!best || d < best.d) best = { s, d };
      }
      if (best) { best.s.burstUntil = nowT + 4; best.s.gulpAt = 0; }
    },
    dispose() {
      disposed = true;
      fauna.dispose();
      if (birdMesh) { scene.remove(birdMesh); birdMesh.geometry.dispose(); birdMesh.material.dispose(); }
      if (craneMesh) { scene.remove(craneMesh); craneMesh.geometry.dispose(); craneMesh.material.dispose(); }
      for (const s of schools) { scene.remove(s.mesh); s.mesh.material.dispose(); }
      card.dispose(); fishTex.dispose();
      if (shadow) { scene.remove(shadow); shadowGeo.dispose(); shadow.material.dispose(); }
    },
  };
}
