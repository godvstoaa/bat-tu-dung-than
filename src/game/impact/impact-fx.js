// ============================================================================
//  ĐẠO DIỄN VA CHẠM — impact-fx.js · THẾ GIỚI HIỆU ỨNG: gộp 3 pool (decal · mảnh vỡ · hạt) + xung camera lò xo +
//  nén người + xung đèn lồng. Chỉ nghe lệnh «phát gì, ở đâu, mạnh bao nhiêu» — việc NHẬN sự kiện nằm ở impact.js.
//  · camera: LÒ XO TẮT DẦN một khối (k = 900, ζ = 0,6), tích phân chính xác → nhịp khung nào cũng cùng quỹ đạo;
//    hướng theo sự kiện (đáp = xuống, đâm = ngược pháp tuyến, trần = lên) + FOV theo thời lượng.
//  · mọi phun hạt / mảnh đều TẤT ĐỌNG: người gọi seedRng() trước, ở đây chỉ gọi rnd().
//  Ngân sách (§8): lệnh vẽ +2 thường xuyên (hạt + decal hoặc 1 họ mảnh), tối đa +4; tam giác ≤ 2.000.
// ============================================================================
import { rnd, rr, hash2i, clamp } from './impact-core.js';
import { createDecalPool } from './impact-fx-decal.js';
import { createDebris, DEBRIS_FAMILIES } from './impact-fx-debris.js';
import { createParticles, PUFF, DROP, SPARK, SHEET, FOAM, GRAIN, RING } from './impact-fx-particle.js';
import { buildProcVariants } from './impact-debris-mesh.js';
import { SEG_NEAR } from './impact-surface.js';
import { GROUND_TINT, FOOT_LIFE, FOOT_FADE_MS } from './impact-recipes.js';

const TAU = Math.PI * 2;
const OMK = 30, A_Z = 18, WD = 24, V0 = 60.2;       // ω = √900 · ζω = 0,6·30 · ωd = 24 · xung vận tốc cho đỉnh dịch chuyển 1 m
const rgb = (hex) => [(hex >> 16 & 255) / 255, (hex >> 8 & 255) / 255, (hex & 255) / 255];
const FOOT_TINT = {                                                               // [hệ số tối r, g, b, alpha] — đá / gỗ / nước: 0 = không để lại dấu
  dirt: [0.74, 0.67, 0.58, 0.85], sand: [0.80, 0.74, 0.64, 0.9], snow: [0.80, 0.87, 0.97, 0.9], grass: [0.84, 0.90, 0.76, 0.42],
  stone: [1, 1, 1, 0], rock: [1, 1, 1, 0], wood: [1, 1, 1, 0], water: [1, 1, 1, 0], actor: [1, 1, 1, 0] };
const RIPPLE_N = 8;

export function createImpactFx(scene, camera, { quality = 'high', shadow = true, scheduler = null } = {}) {
  const seg = SEG_NEAR[quality] || 96;
  const decals = createDecalPool(scene, { quality, seg, scheduler });
  const variants = buildProcVariants();
  const debris = createDebris(scene, { seg, shadow: shadow && quality !== 'low', variants });
  const parts = createParticles(scene, camera, quality === 'low' ? 0 : 96);
  const atlas = { get cells() { return decals.cells; }, get neutral() { return decals.neutral; } };

  // đèn của cảnh (để hạt không sáng lốt đốt giữa đêm)
  let hemi = null, sun = null;
  scene.traverse((o) => { if (o.isHemisphereLight && !hemi) hemi = o; else if (o.isDirectionalLight && o.castShadow && !sun) sun = o; });
  let lightT = 0;

  // --- camera: lò xo tắt dần {s, v} mỗi trục + xung FOV
  const cam = { sx: 0, sy: 0, sz: 0, vx: 0, vy: 0, vz: 0, fA: 0, fT: 0, fD: 0, fApp: 0, on: true };
  // --- nén trục Y: biên độ a, thời gian d
  const sq = { a: 0, t: 0, d: 0.14 };
  // --- xung đèn lồng
  const lan = { x: 0, z: 0, t: 0, r2: 16 };
  // --- hàng đợi vòng sóng nước (gợn thật của render3d: spawnRipple)
  const rip = []; for (let i = 0; i < RIPPLE_N; i++) rip.push({ on: false, at: 0, x: 0, y: 0, z: 0, s: 1, life: 1.6 });
  let ripCur = 0, ripple = null, now = 0;

  const fx = {
    decals, debris, parts, atlas, quality,
    setRipple(fn) { ripple = fn; },
    // ---------------------------------------------------------------- xung camera / nén / đèn
    /** Xung camera theo hướng (dx, dy, dz). drop: đỉnh dịch chuyển (m) · lat: lệch ngang (m) · fov: độ · ms. */
    kick(dx, dy, dz, drop, lat, fov, ms) {
      if (!cam.on) return;
      cam.vx += dx * V0 * drop; cam.vy += dy * V0 * drop; cam.vz += dz * V0 * drop;
      if (lat > 0) { const a = rnd() * TAU; cam.vx += Math.cos(a) * V0 * lat; cam.vz += Math.sin(a) * V0 * lat; }
      if (fov) { cam.fA = fov; cam.fD = cam.fT = ms / 1000; }
    },
    setCamera(on) { cam.on = !!on; if (!on) { cam.sx = cam.sy = cam.sz = cam.vx = cam.vy = cam.vz = 0; } },
    /** Gọi ngay sau camera.lookAt (thay FXJ.applyCamFx). Cộng độ dời lò xo vào camera.position + FOV. */
    camFx(camObj, dt) {
      const e = Math.exp(-A_Z * dt), c = Math.cos(WD * dt), s = Math.sin(WD * dt);
      let t = e * (cam.sx * c + ((cam.vx + A_Z * cam.sx) / WD) * s); let u = e * (cam.vx * c - ((OMK * OMK * cam.sx + A_Z * cam.vx) / WD) * s); cam.sx = t; cam.vx = u;
      t = e * (cam.sy * c + ((cam.vy + A_Z * cam.sy) / WD) * s); u = e * (cam.vy * c - ((OMK * OMK * cam.sy + A_Z * cam.vy) / WD) * s); cam.sy = t; cam.vy = u;
      t = e * (cam.sz * c + ((cam.vz + A_Z * cam.sz) / WD) * s); u = e * (cam.vz * c - ((OMK * OMK * cam.sz + A_Z * cam.vz) / WD) * s); cam.sz = t; cam.vz = u;
      if (Math.abs(cam.sx) + Math.abs(cam.sy) + Math.abs(cam.sz) > 2e-4) { camObj.position.x += cam.sx; camObj.position.y += cam.sy; camObj.position.z += cam.sz; }
      let want = 0;
      if (cam.fT > 0) { cam.fT -= dt; want = cam.fA * Math.sin(Math.PI * clamp(1 - Math.max(0, cam.fT) / cam.fD, 0, 1)); }
      const d = want - cam.fApp;
      if (Math.abs(d) > 1e-4 || (want === 0 && cam.fApp !== 0)) { camObj.fov += d; cam.fApp = want; camObj.updateProjectionMatrix(); }
    },
    squash(amp, ms) { if (!(amp !== 0) || !Number.isFinite(amp)) return; sq.a = amp; sq.t = 0; sq.d = Math.max(0.08, ms / 1000); },
    /** Hệ số nén trục Y hiện tại (1 = chưa nén) — nhân vào FXJ.sitDip(). */
    squashNow() { return sq.a !== 0 ? 1 - sq.a * (sq.t < 0.045 ? sq.t / 0.045 : sq.t < sq.d ? 1 - (sq.t - 0.045) / (sq.d - 0.045) : 0) : 1; },
    lanternKick(x, z) { lan.x = x; lan.z = z; lan.t = 1.2; },
    lantern(wx, wz) { return lan.t > 0 && (wx - lan.x) ** 2 + (wz - lan.z) ** 2 < lan.r2; },
    // ---------------------------------------------------------------- hạt
    /** Vòng bụi nở quanh chân. o: { up, size, spread, power, dirx, dirz, bias } — bias > 0 dồn bụi về hướng bay tới. */
    dustRing(x, y, z, n, color, o = {}) {
      const cr = rgb(color);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU + rr(-0.35, 0.35), dx = Math.cos(a), dz = Math.sin(a), rad = rr(0.14, 0.36) * (o.spread || 1);
        const k = 1 + (o.bias || 0) * (dx * (o.dirx || 0) + dz * (o.dirz || 0)), sp = rr(0.9, 2.3) * (o.power || 1) * (o.spread || 1), j = rr(0.9, 1.1);
        parts.spawn(PUFF, x + dx * rad, y + rr(0.04, 0.16), z + dz * rad, dx * sp * k + (o.dirx || 0) * (o.bias || 0) * 1.5, rr(0.3, 0.95) * (o.up || 1), dz * sp * k + (o.dirz || 0) * (o.bias || 0) * 1.5,
          rr(0.14, 0.26) * ((o.size || 0.26) / 0.26), 1, rr(0, TAU), rr(-1.2, 1.2), cr[0] * j, cr[1] * j, cr[2] * j, rr(0.34, 0.5), rr(0.45, 0.85));
      }
    },
    /** Bụi văng theo PHÁP TUYẾN (đâm tường): hình nón ± 60° quanh hướng (nx, nz), thấp và ngắn — khác vòng bụi đáp đất. */
    dustCone(x, y, z, nx, nz, n, color, power = 1) {
      const cr = rgb(color), a0 = Math.atan2(nz, nx);
      for (let i = 0; i < n; i++) {
        const a = a0 + rr(-1.05, 1.05), sp = rr(0.8, 2.2) * power, j = rr(0.9, 1.1);
        parts.spawn(PUFF, x + nx * 0.04 + rr(-0.05, 0.05), y + rr(-0.06, 0.06), z + nz * 0.04 + rr(-0.05, 0.05), Math.cos(a) * sp, rr(0.15, 0.9), Math.sin(a) * sp,
          rr(0.1, 0.2), 1, rr(0, TAU), rr(-1.5, 1.5), cr[0] * j, cr[1] * j, cr[2] * j, rr(0.36, 0.5), rr(0.34, 0.6));
      }
    },
    /** Tia lửa đá (T2+ trên đá): nhanh, ngắn, trắng-vàng. */
    sparks(x, y, z, n) {
      for (let i = 0; i < n; i++) {
        const a = rnd() * TAU, sp = rr(2, 5.5);
        parts.spawn(SPARK, x, y + 0.05, z, Math.cos(a) * sp, rr(1.5, 4.5), Math.sin(a) * sp, rr(0.04, 0.085), 1, 0, 0, 1.0, 0.78 + rnd() * 0.1, 0.3, 0.95, rr(0.16, 0.3), -1e9, 0.01);
      }
    },
    /** Hạt cát / tuyết văng (chạm đất thì biến mất). */
    grains(x, y, z, n, color, floorY, power = 1) {
      const cr = rgb(color);
      for (let i = 0; i < n; i++) {
        const a = rnd() * TAU, sp = rr(1.2, 3.4) * power;
        parts.spawn(GRAIN, x + Math.cos(a) * 0.15, y + 0.06, z + Math.sin(a) * 0.15, Math.cos(a) * sp, rr(1.6, 4.6), Math.sin(a) * sp, rr(0.025, 0.05), 1, 0, 0, cr[0], cr[1], cr[2], 0.95, 1.4, floorY - 0.01, 0.01);
      }
    },
    /** Giọt nước văng lên (bật nhảy từ dưới nước). */
    drops(x, y, z, n, power = 1) {
      for (let i = 0; i < n; i++) {
        const a = rnd() * TAU, sp = rr(0.4, 1.6) * power;
        parts.spawn(DROP, x, y + 0.02, z, Math.cos(a) * sp, rr(1.6, 3.6) * power, Math.sin(a) * sp, rr(0.04, 0.08), 1.25, 0, 0, 0.88, 0.95, 0.98, 0.9, 1.2, y);
      }
    },
    /** Xếp một vòng sóng thật (spawnRipple của render3d) sau delay giây. */
    ripple(x, y, z, s, life, delay = 0) {
      const r = rip[ripCur]; ripCur = (ripCur + 1) % RIPPLE_N;
      r.on = true; r.at = now + delay; r.x = x; r.y = y; r.z = z; r.s = s; r.life = life;
    },
    /**
     * Vào nước: giọt có trọng lực + vương miện (tờ dựng quanh vòng) + vệt bọt + vòng sóng thật (ripple của render3d).
     * plan: { drops, crown, rings } — KHÔNG bụi đất, KHÔNG thump đất.
     */
    splash(x, y, z, v, tier, plan) {
      const k = clamp((v - 4) / 26, 0, 1), n = plan.drops;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU + rr(-0.2, 0.2), rad = rr(0.12, 0.5) * (0.6 + k), sp = rr(0.8, 3.2) * (0.6 + 0.9 * k);
        parts.spawn(DROP, x + Math.cos(a) * rad, y + 0.03, z + Math.sin(a) * rad, Math.cos(a) * sp, rr(2.5, 6.5) * (0.6 + k), Math.sin(a) * sp, rr(0.05, 0.11), 1.25, 0, 0, 0.88, 0.95, 0.98, 0.92, rr(0.9, 1.6), y + 0.012);
      }
      if (plan.crown) {
        const ns = 12 + 4 * tier, R = 0.26 + 0.2 * tier + 0.3 * k, h = (0.34 + 0.32 * tier) * (0.7 + 0.6 * k);
        for (let i = 0; i < ns; i++) {
          const a = (i / ns) * TAU, hw = (Math.PI * R / ns) * 1.3;
          parts.spawn(SHEET, x + Math.cos(a) * R * 0.6, y - 0.03, z + Math.sin(a) * R * 0.6, Math.cos(a) * rr(0.5, 1.1), rr(2.2, 3.4) * (0.7 + 0.5 * k), Math.sin(a) * rr(0.5, 1.1),
            hw, h / hw, -a - Math.PI / 2, 0, 0.9, 0.96, 0.98, rr(0.5, 0.72), rr(0.5, 0.75), y - 0.02, 0.02);
        }
      }
      if (plan.drops === 0 && !plan.crown) { for (let i = 0; i < plan.rings; i++) fx.ripple(x, y, z, 0.45 + 0.3 * i, 1.4 + 0.3 * i, i * 0.14); return; }   // máy hạ bậc: chỉ vòng sóng thật, không hạt
      parts.spawn(FOAM, x, y + 0.025, z, 0, 0, 0, rr(0.5, 0.9) * (0.6 + 0.6 * k), 1, rnd() * TAU, 0, 0.92, 0.96, 0.97, 0.62, rr(1.3, 2.0), -1e9, 0.08);
      parts.spawn(RING, x, y + 0.03, z, 0, 0, 0, 0.45 * (0.7 + 0.6 * k), 1, 0, 0, 0.95, 0.98, 1, 0.7, 0.6, -1e9, 0.02);
      for (let i = 0; i < plan.rings; i++) {
        const r = rip[ripCur]; ripCur = (ripCur + 1) % RIPPLE_N;
        r.on = true; r.at = now + i * 0.14; r.x = x; r.y = y; r.z = z; r.s = 0.45 + 0.25 * tier + 0.3 * i; r.life = 1.4 + 0.3 * i;   // cỡ gần vòng của game (0,8–1,8)
      }
    },
    /** Phun mảnh vỡ theo kế hoạch (family / số / cỡ / màu đã chọn theo nền × cấp × mức đồ hoạ). */
    debrisBurst(x, y, z, plan, o = {}) {
      if (!plan.family || !plan.debris) return 0;
      return debris.emit(plan.family, x, y, z, plan.debris, { sMin: plan.dMin, sMax: plan.dMax, speed: o.speed || 6, up: 1, spread: plan.spread || 1, color: plan.debrisColor, waterY: o.waterY });
    },
    /** In các decal của kế hoạch (vết nứt dưới, hố trên). yaw tất định theo vị trí → cùng chỗ luôn cùng vết. */
    marks(x, y, z, plan, flat, alpha = 1) {
      for (let i = 0; i < plan.nDecal; i++) {
        const d = plan.decal[i];
        decals.put(d.cell, x, y + i * 0.004, z, d.size, (hash2i(Math.floor(x * 8), Math.floor(z * 8), 7) / 4294967296) * TAU, d.r, d.g, d.b, alpha * (d.kind === 'grass_ring' ? 0.9 : 1), d.life / 1000, d.fade / 1000, flat);
      }
    },
    /** Dấu chân: tint / đậm theo nền; đá, gỗ, nước không để lại dấu. */
    foot(x, y, z, heading, left, kind, flat) {
      const t = FOOT_TINT[kind] || FOOT_TINT.stone;
      if (!t[3]) return false;
      const cx = Math.cos(heading), cz = Math.sin(heading), sd = left ? -1 : 1;       // ngang hướng đi = (cos, sin), tiến = (sin, cos)
      return decals.foot(x + cx * 0.15 * sd + Math.sin(heading) * 0.1, y, z + cz * 0.15 * sd + Math.cos(heading) * 0.1, heading, left, t[0], t[1], t[2], t[3], FOOT_LIFE[kind === 'grass' ? 'faint' : kind === 'snow' ? 'snow' : 'deep'] / 1000, FOOT_FADE_MS / 1000, flat, kind === 'snow');
    },
    // ---------------------------------------------------------------- mỗi khung
    update(dt, t, px, pz) {
      now = t;
      decals.update(dt, px, pz); debris.update(dt, px, pz); parts.update(dt);
      for (let i = 0; i < RIPPLE_N; i++) { const r = rip[i]; if (r.on && t >= r.at) { r.on = false; if (ripple) ripple(r.x, r.y, r.z, r.s, r.life); } }
      if (sq.a > 0) { sq.t += dt; if (sq.t >= sq.d) sq.a = 0; }
      if (lan.t > 0) lan.t -= dt;
      if ((lightT -= dt) <= 0) {                                    // sáng cảnh cho hạt (không lit) — mỗi 0,25 s là đủ
        lightT = 0.25;
        let r = 0.4, g = 0.4, b = 0.44;
        if (hemi) { r = hemi.color.r * hemi.intensity; g = hemi.color.g * hemi.intensity; b = hemi.color.b * hemi.intensity; }
        if (sun) { const p = sun.position, l = Math.hypot(p.x, p.y, p.z) || 1, up = Math.max(0.12, p.y / l), k = sun.intensity * 0.22 * up; r += sun.color.r * k; g += sun.color.g * k; b += sun.color.b * k; }
        parts.setLight(Math.max(0.14, r / 1.12), Math.max(0.14, g / 1.12), Math.max(0.16, b / 1.12)); decals.setLight(r / 2.2, g / 2.2, b / 2.2);
      }
    },
    /** Số đo (đối tượng dùng lại): lệnh vẽ / tam giác đang thêm vào khung, đỉnh từng pool, bộ nhớ GPU ước tính. */
    stats() {
      const by = {}; for (const k of DEBRIS_FAMILIES) by[k] = debris.fam[k] ? debris.fam[k].alive : 0;
      const S = fx._s;
      S.decals = decals.alive; S.decalsImpact = decals.aliveImpact; S.decalsFoot = decals.aliveFoot; S.decalsPeak = decals.peak;
      S.debris = debris.alive; S.debrisPeak = debris.peak; S.debrisByFamily = by;
      S.particles = parts.alive; S.particlesPeak = parts.peak;
      S.calls = (decals.alive > 0 ? 1 : 0) + debris.calls + parts.calls;
      S.tris = (decals.alive > 0 ? 128 * Math.min(decals.capacity, Math.max(1, decals.alive)) : 0) + debris.tris + parts.tris;
      S.gpuBytes = decals.bytes + debris.bytes + parts.bytes;
      return S;
    },
    _s: { decals: 0, decalsImpact: 0, decalsFoot: 0, decalsPeak: 0, debris: 0, debrisPeak: 0, debrisByFamily: {}, particles: 0, particlesPeak: 0, calls: 0, tris: 0, gpuBytes: 0 },
    /** Đổi sang atlas Blender (texture + impact-decals-cells.json). */
    setAtlas(texture, doc) { return decals.setAtlas(texture, doc); },
    /** Đổi 3 biến thể của một họ mảnh sang lưới GLB của Blender. */
    setVariants(name, vs) { return debris.setVariants(name, vs); },
    /** Vẽ nốt atlas decal đồng bộ (test / đo). */
    flushAtlas() { decals.flush(); },
    dispose() { decals.dispose(); debris.dispose(); parts.dispose(); ripple = null; hemi = sun = null; },
  };
  return fx;
}
void GROUND_TINT; void GRAIN;
