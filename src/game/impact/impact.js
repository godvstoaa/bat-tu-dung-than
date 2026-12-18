// ============================================================================
//  ĐẠO DIỄN VA CHẠM — impact.js · ĐIỂM VÀO. Nhận sự kiện (quan sát viên đọc mỗi bước vật lý + FXJ.land) → nhận
//  CHẤT NỀN → tra CÔNG THỨC (nền × cấp × mức đồ hoạ) → phát hiệu ứng (decal · mảnh vỡ · hạt · xung camera · nén ·
//  thế người · âm thanh · rung máy). Thiết kế: output/flora-char-2026-11-25/design/impact/impact-design.md.
//
//   createImpact(scene, { quality, camera, ripple }) → Đạo Diễn:
//     update(dt, t, ctx) · observe(P, inp, dt) · feedLand(x, y, z, vy, heavy) · camFx(camera, dt) · squashNow() ·
//     pose(t) · lantern(wx, wz) · stats() · dispose()
//     + API gọi tay (test / script chụp): land(x, y, z, vy, ground) · bump(x, y, z, nx, nz, speed, surface) ·
//       splash(x, y, z, vy) · head(x, y, z) · takeoff(x, y, z) · footstep(x, y, z, heading, left) · flush()
//   + hàm tự do cho MÓC (scripts/impact-hooks.mjs): impactLand · impactCamFx · impactSquash · impactPose · impactLantern ·
//       impactUpdate · impactDispose · impactObserve. Tắt toàn bộ bằng ?impact=off (y như chưa nối).
// ============================================================================
import { createObserver, EV_LAND, EV_WATER, EV_HEAD, EV_TAKEOFF, EV_BUMP, EV_NAMES, tierOf, bumpTier, seedRng, hash2i, G, clamp } from './impact-core.js';
import { makePlan, planLand, planWater, planBump, planHead, planTakeoff, footSurface, MAX_CRATER } from './impact-recipes.js';
import { impactSurfaceAt, makeSurface, wallKindAt, SEG_NEAR } from './impact-surface.js';
import { createImpactFx } from './impact-fx.js';
import { createPoseBlender } from './impact-poses.js';
import * as AU from './impact-audio.js';
import * as AUM from '../audio.js';
import { buzz } from '../haptics.js';

const OFF = typeof location !== 'undefined' && new URLSearchParams(location.search).get('impact') === 'off';
const IOS_UA = typeof navigator !== 'undefined' && (/iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));
const TERRAIN_KINDS = { grass: 1, dirt: 1, sand: 1, rock: 1, snow: 1 };
let DIR = null;
AU.initImpactAudio(AUM.impactAudio);

const defaultScheduler = typeof requestIdleCallback === 'function' ? (fn) => requestIdleCallback(() => fn(), { timeout: 400 }) : (fn) => setTimeout(fn, 24);

/** Tạo Đạo Diễn Va Chạm cho một cảnh — gọi từ FXJ.createJuice (móc F-create). ?impact=off → null, không tạo gì. */
export function createImpact(scene, { quality = 'mid', camera = null, ripple = null, shadow = true, scheduler = defaultScheduler } = {}) {
  if (OFF) return null;
  if (DIR) DIR.dispose();
  DIR = createDirector(scene, { quality, camera, ripple, shadow, scheduler });
  try { if ((typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.DEV) || (typeof location !== 'undefined' && location.hostname === '127.0.0.1')) window.__impact = DIR; } catch (e) { /* không có window */ }
  return DIR;
}

function createDirector(scene, opts) {
  const quality = opts.quality || 'mid', camera = opts.camera;
  const fx = createImpactFx(scene, camera, { quality, shadow: opts.shadow !== false, scheduler: opts.scheduler });
  fx.setRipple(opts.ripple || null);
  const obs = createObserver(), plan = makePlan(), S = makeSurface(), poses = createPoseBlender();
  const PRE = { air: false, vy: 0 }, EV = { kind: 0, x: 0, y: 0, z: 0, v: 0, h: 0, s: 0, dx: 0, dy: 0, dz: 0, n: 0 };
  const count = { land: 0, slide: 0, waterIn: 0, head: 0, bump: 0, takeoff: 0, fallStart: 0 };
  const seg = SEG_NEAR[quality] || 96, OUT = { events: {}, debrisByFamily: {} };
  let cheap = false, t = 0, seq = 0, P = null, hasP = false, lastDt = 1 / 60;
  let footT = 0, footSide = 1, sliding = 0, slideT = 0, landSkipT = -9, waterSkipT = -9, lastObsT = -9, headAt = -9;
  let wind = 0, hidden = false, assets = { debris: 'none', atlas: 'none' };
  const seed = (x, z) => seedRng(hash2i(Math.floor(x * 8), Math.floor(z * 8), 0x1000 + (++seq & 1023)));

  // ---------------------------------------------------------------- sự kiện → hiệu ứng
  function doLand(ev, slide) {
    let v = ev.v;
    if (slide) v = Math.min(v, 13.5);                                              // trượt dốc = nhiều cú chạm nhỏ: không đục hố
    const tier = tierOf(v);
    planLand(S.kind, tier, quality, cheap, v, plan, fx.atlas);
    seed(ev.x, ev.z);
    const k = 0.7 + 0.3 * Math.max(0, tier);
    fx.dustRing(ev.x, S.y, ev.z, plan.dust, plan.dustColor, { up: plan.dustUp, size: plan.dustSize, spread: plan.spread, power: k, dirx: ev.dx, dirz: ev.dz, bias: slide ? 1.2 : 0.6 });
    if (plan.sparks) fx.sparks(ev.x, S.y, ev.z, plan.sparks);
    if (S.kind === 'sand' || S.kind === 'snow') fx.grains(ev.x, S.y, ev.z, Math.round(plan.dust * 0.5), plan.dustColor, S.y, 1);
    fx.debrisBurst(ev.x, S.y, ev.z, plan, { speed: 3.5 + 0.32 * Math.min(v, 30) });
    if (plan.nDecal && S.slope <= 1.0 && !(cheap && fx.decals.aliveImpact >= Math.min(6, MAX_CRATER[quality]))) fx.marks(ev.x, S.y, ev.z, plan, S.flat);
    if (plan.cam) fx.kick(0, -1, 0, plan.cam.drop, plan.cam.lat, plan.cam.fov, plan.cam.ms);   // đáp = xuống
    fx.squash(plan.squash, plan.squashMs);
    poses.play(plan.pose, plan.poseMs);
    if (plan.buzz) buzz(plan.buzz);
    AU.impactSound(plan.sound, tier, plan.vol);
    if (tier >= 2) fx.lanternKick(ev.x, ev.z);
    count[slide ? 'slide' : 'land']++;
  }
  /**
   * Lối đi CHUNG của mọi cú đáp (từ FXJ.land lẫn quan sát viên): nhận nền → phân biệt TRƯỢT DỐC với đáp đất
   * (dốc > 0,3 · chạy > 2 m/s · trên không > 60 % nửa giây → MỘT sự kiện khi bắt đầu trượt, các cú chạm sau bị nuốt).
   * forcedKind: nền do người gọi chỉ định (API gọi tay).
   */
  function landCore(x, y, z, v, hs, dx, dz, forcedKind = null, forceSlide = false) {
    if (forcedKind) { S.kind = forcedKind; S.flat = !TERRAIN_KINDS[forcedKind]; S.y = y; S.slope = 0; S.nx = 0; S.ny = 1; S.nz = 0; S.water = null; }
    else impactSurfaceAt(x, z, y, S);
    if (sliding) return false;
    if (t - headAt < 0.9) return false;                                             // vừa đụng trần: rơi xuống 0,7 m sau đó KHÔNG tính là cú đáp
    const slide = forceSlide || (S.slope > 0.3 && hs > 2 && obs.airRatio() > 0.6);
    if (slide) { sliding = 1; slideT = 0; }
    EV.x = x; EV.y = y; EV.z = z; EV.v = v; EV.s = hs; EV.dx = dx; EV.dz = dz; EV.n = 0;
    doLand(EV, slide);
    return true;
  }
  function doWater(ev, vy) {
    impactSurfaceAt(ev.x, ev.z, ev.y, S);
    const wy = S.kind === 'water' ? S.y : ev.y, tier = Math.max(0, tierOf(vy));
    planWater(tier, quality, cheap, plan);
    seed(ev.x, ev.z);
    fx.splash(ev.x, wy, ev.z, vy, tier, plan);                                     // giọt + vương miện + bọt + vòng sóng — KHÔNG bụi đất, KHÔNG thump đất
    if (plan.cam) fx.kick(0, -1, 0, plan.cam.drop, 0, plan.cam.fov, plan.cam.ms);
    if (plan.buzz) buzz(plan.buzz);
    AU.impactSound('water', tier, plan.vol);
    if (tier >= 2) fx.lanternKick(ev.x, ev.z);
    count.waterIn++;
  }
  function doHead(ev) {
    planHead(cheap, plan);
    seed(ev.x, ev.z);
    if (plan.cam) fx.kick(0, 1, 0, plan.cam.drop, 0, plan.cam.fov, plan.cam.ms);   // trần = LÊN
    poses.play(plan.pose, plan.poseMs);
    buzz(plan.buzz);
    AU.headSound(plan.vol);
    headAt = t;
    count.head++;
  }
  /** ev.dx, ev.dz = pháp tuyến chỉ RA KHỎI thứ bị đâm. forced: chất do người gọi chỉ định (API gọi tay). Trả false nếu quá nhẹ. */
  function doBump(ev, forced) {
    const bt = bumpTier(ev.s);
    if (bt < 0) return false;
    const kind = forced || wallKindAt(ev.x, ev.z, ev.y, S.kind);
    planBump(kind, bt, quality, cheap, plan);
    seed(ev.x, ev.z);
    const solid = kind === 'stone' || kind === 'wood' || kind === 'actor';
    const hy = ev.y + (solid ? (ev.n ? 0.9 : 0.95) : 0.18);                        // tường / đồ: ngang ngực; bậc đất: sát chân
    fx.dustCone(ev.x, hy, ev.z, ev.dx, ev.dz, plan.dust, plan.dustColor, 0.8 + 0.5 * bt);
    if (plan.family && plan.debris) fx.debris.emit(plan.family, ev.x, hy, ev.z, plan.debris, { sMin: plan.dMin, sMax: plan.dMax, speed: 1.6, up: 1, spread: 0.2, color: plan.debrisColor, vx: ev.dx * 1.6, vz: ev.dz * 1.6 });
    if (plan.cam) fx.kick(ev.dx, 0, ev.dz, plan.cam.drop, 0, plan.cam.fov, plan.cam.ms);   // ngược pháp tuyến
    fx.squash(plan.squash, plan.squashMs);
    poses.play(plan.pose, plan.poseMs);
    if (plan.buzz) buzz(plan.buzz);
    AU.bumpSound(kind, bt, plan.vol);
    count.bump++;
    return true;
  }
  function doTakeoff(ev, kind) {
    if (!kind || kind === 'auto') { impactSurfaceAt(ev.x, ev.z, ev.y, S); kind = S.kind; }
    planTakeoff(kind, quality, cheap, plan);
    seed(ev.x, ev.z);
    const water = kind === 'water', wy = water ? ev.y + 0.95 : ev.y;                // từ dưới nước bật lên: chân ở level − 1 m
    if (water) { fx.drops(ev.x, wy, ev.z, plan.drops, 1); fx.ripple(ev.x, wy, ev.z, 0.5, 1.1, 0); }
    else fx.dustRing(ev.x, wy, ev.z, plan.dust, plan.dustColor, { up: 0.7, size: 0.2, spread: 0.6, power: 0.7 });
    poses.play('jump', 220);
    fx.squash(plan.squash, plan.squashMs);
    count.takeoff++;
  }
  /** Móc freeStep: điểm chạm = chân + hướng đẩy × 0,35 m; đứng trên nền nào thì S mang nền đó. */
  function standSurface(x, z, y) { impactSurfaceAt(x, z, y, S); return S.kind; }

  const d = {
    quality, fx, obs, plan, count, seg,
    get cheap() { return cheap; }, get P() { return P; },
    // ------------------------------------------------------------ API gọi tay (test / script chụp)
    /** Đáp đất tại (x, y, z) với tốc độ vy (m/s, dương). ground: 'grass' | 'dirt' | … hoặc null = tự nhận nền. */
    land(x, y, z, vy, ground = null, slide = false) { landCore(x, y, z, Math.abs(vy), slide ? 5.6 : 0, 0, 0, ground, slide); },
    /** Đâm vào thứ chất `surface` ('stone' · 'wood' · 'actor' · 'dirt' …); (nx, nz) = pháp tuyến chỉ ra khỏi nó; y = cao độ chân. */
    bump(x, y, z, nx, nz, speed, surface = 'stone', inAir = false) {
      EV.x = x; EV.y = y; EV.z = z; EV.s = speed; EV.dx = nx; EV.dz = nz; EV.n = inAir ? 1 : 0;
      doBump(EV, surface);
    },
    splash(x, y, z, vy) { EV.x = x; EV.y = y; EV.z = z; doWater(EV, Math.abs(vy)); },
    head(x, y, z) { EV.x = x; EV.y = y; EV.z = z; doHead(EV); },
    takeoff(x, y, z, kind = 'auto') { EV.x = x; EV.y = y; EV.z = z; doTakeoff(EV, kind); },
    footstep(x, y, z, heading, left) {
      impactSurfaceAt(x, z, y, S);
      if (footSurface(S.kind)) fx.foot(x, y, z, heading, left, S.kind, S.flat);
    },
    /** Vẽ nốt atlas decal đồng bộ (test / đo). */
    flush() { fx.flushAtlas(); },
    /** Thử đổi sang asset Blender (trình duyệt). Trả { debris, atlas }. */
    async upgradeAssets() {
      try { assets = await (await import('./impact-assets.js')).tryUpgradeAssets(fx, { ios: IOS_UA }); }
      catch (e) { assets = { debris: 'error', atlas: 'error' }; }
      return assets;
    },
    // ------------------------------------------------------------ móc
    /** FXJ.land(x, y, z, vy, heavy) → true nếu Đạo Diễn đã nhận (fx-juice bỏ hiệu ứng cũ). */
    feedLand(x, y, z, vy, heavy) {
      const v = Math.abs(vy) + G * lastDt * 0.5;
      if (heavy) {                                                                   // «hạ từ bay» 0,6 s sau khi tháo kiếm (P2): chỉ nhận khi THẬT sự đứng đất
        if (P && (P.air || P.climb || P.swim)) return true;
        d.land(x, y, z, Math.abs(vy));
        return true;
      }
      if (P && P.swim) { waterSkipT = t; doWater({ x, y, z }, v); return true; }       // đáp xuống nước (P3): công thức nước, không bụi / thump đất
      if (obs.has && (Math.abs(y - obs.py) > 8 || (x - obs.px) ** 2 + (z - obs.pz) ** 2 > 64)) return true;   // dịch chuyển giữa chừng: không có cú đáp nào
      landSkipT = t;                                                                 // sự kiện land của quan sát viên cùng khung sẽ bị nuốt
      landCore(x, y, z, v, obs.has ? obs.hs : 0, obs.odx, obs.odz);
      return true;
    },
    /** Móc main.js freeStep (sau moveFree): một bước vật lý. inp: { dx, dz, mag, preAir, preVy }. */
    observe(Pm, inp, dt) {
      if (hidden) return null;
      if (t - lastObsT > 0.25) obs.reset();                                           // lâu không có bước vật lý → đặt lại đồng hồ
      lastObsT = t;
      P = Pm; hasP = true; lastDt = dt;
      PRE.air = !!inp.preAir; PRE.vy = inp.preVy || 0;
      const ev = obs.step(Pm, inp, dt, PRE);
      if (sliding) { if (Pm.air) slideT = 0; else { slideT += dt; if (slideT > 0.45 || obs.airT > 0.6) sliding = 0; } }
      if (!ev.kind) return null;                                                      // trả về sự kiện CHỈ khi thật sự đã xử lý
      switch (ev.kind) {
        case EV_LAND:                                                                 // đã có cú land từ FXJ.land cùng khung → bỏ
          if (t - landSkipT < 0.06) return null;
          return landCore(ev.x, ev.y, ev.z, ev.v, ev.s, ev.dx, ev.dz) ? ev : null;
        case EV_WATER: if (t - waterSkipT < 0.06) return null; doWater(ev, ev.v); break;
        case EV_HEAD: doHead(ev); break;
        case EV_TAKEOFF: doTakeoff(ev, 'auto'); break;
        case EV_BUMP: standSurface(Pm.x, Pm.z, Pm.y3 == null ? 0 : Pm.y3); if (!doBump(ev, null)) return null; break;
        default: count[EV_NAMES[ev.kind]]++; break;
      }
      return ev;
    },
    camFx(cameraObj, dt) { fx.camFx(cameraObj, dt); },
    squashNow() { return cheap ? 1 : fx.squashNow(); },
    pose(tt) { return cheap ? null : poses.pose(tt); },
    lantern: (wx, wz) => fx.lantern(wx, wz),
    // ------------------------------------------------------------ mỗi khung (móc F-update)
    update(dt, tI, ctx = {}) {
      if (hidden) return;
      t = tI; cheap = !!ctx.cheap;
      const px = ctx.px || 0, py = ctx.py || 0, pz = ctx.pz || 0;
      const falling = hasP && P.air && !P.climb && !P.swim && P.vy < -9;              // gió rít + thế rơi khi rơi nhanh
      poses.setFall(falling);
      const target = falling ? clamp((-P.vy - 14) / 16, 0, 1) : 0;
      if (Math.abs(target - wind) > 0.02) { wind += (target - wind) * Math.min(1, dt * 6); AU.impactWind(wind); }
      if (!cheap && ctx.walking && !ctx.sitting) {                                    // dấu chân theo nhịp bước 0,36 s, chân trái / phải xen kẽ
        footT -= dt;
        if (footT <= 0) {
          footT = 0.36;
          impactSurfaceAt(px, pz, py, S);
          if (footSurface(S.kind)) fx.foot(px, py, pz, ctx.heading || 0, footSide > 0, S.kind, S.flat);
          footSide = -footSide;
        }
      } else footT = 0;
      poses.update(dt);
      fx.update(dt, t, px, pz);
    },
    /** Số đo cho test / script (đối tượng dùng lại): pool, lệnh vẽ, tam giác, bộ nhớ GPU ước tính, số sự kiện. */
    stats() {
      const s = fx.stats(), o = OUT;
      o.quality = quality; o.cheap = cheap; o.seg = seg;
      o.decals = s.decals; o.decalsImpact = s.decalsImpact; o.decalsFoot = s.decalsFoot; o.decalsPeak = s.decalsPeak;
      o.debris = s.debris; o.debrisPeak = s.debrisPeak; o.debrisByFamily = s.debrisByFamily;
      o.particles = s.particles; o.particlesPeak = s.particlesPeak;
      o.calls = s.calls; o.tris = s.tris; o.gpuBytes = s.gpuBytes;
      Object.assign(o.events, count); o.atlasReady = fx.decals.ready; o.assets = assets;
      o.player = hasP ? [P.x, P.y3, P.z, P.vy, P.air ? 1 : 0] : null;
      return o;
    },
    dispose() {
      if (onVis) { try { document.removeEventListener('visibilitychange', onVis); } catch (e) { /* không có document */ } onVis = null; }
      fx.dispose(); AU.disposeImpactAudio();
      if (DIR === d) DIR = null;
      try { if (typeof window !== 'undefined' && window.__impact === d) delete window.__impact; } catch (e) { /* ignore */ }
    },
  };
  // tab ẩn → ngừng mọi hiệu ứng (không đốt GPU / pin); quay lại thì đặt lại quan sát viên
  let onVis = null;
  if (typeof document !== 'undefined') {
    onVis = () => { hidden = !!document.hidden; if (hidden) AU.impactWind(0); else obs.reset(); };
    document.addEventListener('visibilitychange', onVis);
  }
  if (typeof setTimeout === 'function' && typeof document !== 'undefined') setTimeout(() => { if (DIR === d) d.upgradeAssets(); }, 2500);
  return d;
}

// ---------------------------------------------------------------- hàm tự do cho MÓC (chưa có Đạo Diễn → không làm gì)
export const impactEnabled = () => !OFF;
export const getImpact = () => DIR;
export function impactLand(x, y, z, vy, heavy) {
  if (!DIR) { if (OFF) buzz(heavy ? 'heavy' : 'medium'); return false; }          // tắt → giữ đúng rung máy cũ
  return DIR.feedLand(x, y, z, vy, heavy);
}
export function impactCamFx(camera, dt) { if (!DIR) return false; DIR.camFx(camera, dt); return true; }
export function impactSquash() { return DIR ? DIR.squashNow() : 1; }
export function impactPose() { return DIR ? DIR.pose(performance.now() / 1000) : null; }
export function impactLantern(wx, wz) { return DIR ? DIR.lantern(wx, wz) : false; }
export function impactUpdate(dt, t, ctx) { if (DIR) DIR.update(dt, t, ctx); }
export function impactDispose() { if (DIR) DIR.dispose(); }
export function impactObserve(P, inp, dt) { if (DIR) DIR.observe(P, inp, dt); }
