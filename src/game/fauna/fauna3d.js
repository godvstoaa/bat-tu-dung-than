// ============================================================================
//  THÚ SỐNG (docs/MESHY-CREDIT-2026-12-MANIFEST.md §7) — 14 loài Meshy 12/2026, mỗi con một bộ não (fauna/brain.js).
//  Móc: fx-creatures.js › createCreatures tạo + update mỗi khung (2 dòng). Không sửa file lõi.
//  Ngân sách: mô hình chỉ tải khi người chơi tới gần đàn (≤ LOAD m) · não chạy ≤ THINK m · mixer theo bậc khoảng cách
//  (≤ 30 m mỗi khung, ≤ 60 m 1/2, ≤ 100 m 1/4, xa hơn ẩn) · đổ bóng ≤ 35 m. Bộ đếm `stats` đọc được khi đo (luật §4.6).
// ============================================================================
import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import * as T from '../terrain.js';
import { loadModel } from '../assets.js';
import { blockedStatic, platformTop, tallTopAt } from '../obstacles.js';
import { plazas } from '../citylayout.js';
import { docks } from '../boats.js';
import { COURT } from '../court.js';
import { makeAnimal, step, blackboard, logn } from './brain.js';
import { GROUND } from './ground.js';
import { animalCall } from '../audio.js';
import { makePaddy } from './paddy.js';

// --- nhìn (đầu + cổ quay về điểm nhìn, giữ log-normal) · kêu (theo sự kiện não, suy giảm theo khoảng cách) ---
const GAZE_YAW = 1.2, GAZE_PITCH = 0.42, GAZE_NEAR = 30, CALL_FAR = 38;
const _qa = new THREE.Quaternion(), _qb = new THREE.Quaternion(), _qp = new THREE.Quaternion(), _qd = new THREE.Quaternion(), _v = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);
function findBones(obj) {
  let head = null; const necks = [];
  obj.traverse((o) => { if (!head && o.isBone && /^head$/i.test(o.name)) head = o; });
  // cả chuỗi cổ (chó, ngựa: 3 xương; mèo: 1) — chỉ xoay neck2 + đầu thì chó gần như không đổi (ảnh gaze-sheet 18/12)
  if (head) { let p = head.parent; while (p && p.isBone && necks.length < 3) { if (/neck/i.test(p.name)) necks.unshift(p); else if (necks.length) break; p = p.parent; } }
  return { head, necks };
}
/** xoay xương b thêm `delta` biểu diễn trong KHÔNG GIAN MÔ HÌNH (obj, dưới gốc có thể lật X) sau khi mixer đặt dáng:
 *  local' = P⁻¹·D·P·local, P = tích quaternion từ obj xuống cha của b. Không dùng ma trận thế giới → không vướng scale −1. */
function turnBone(b, obj, delta) {
  _qp.identity(); for (let n = b.parent; n && n !== obj; n = n.parent) _qp.premultiply(n.quaternion);
  _qa.copy(_qp).invert().multiply(delta).multiply(_qp); b.quaternion.premultiply(_qa);
}
const XN = new THREE.Vector3(-1, 0, 0); // trục ngẩng trong không gian mô hình (mặt hướng +Z): quay dương quanh (-1,0,0) đưa mõm lên
/** chọn điểm nhìn mới (gọi khi hết thời gian giữ). Trả 'player' | 'mate' | 'ground' | 'fwd' */
function pickGaze(a, dP, mates) {
  const r = a.r, T = a.T;
  if (a.act === 'flee' || a.act === 'rest') return { k: 'fwd' };          // bỏ chạy: nhìn đường · ngủ: mắt nhắm
  const wP = dP < 18 ? (a.act === 'alert' || a.act === 'approach' || a.act === 'happy' ? 3 : 0.6 + 1.4 * T.curious) * (1 - dP / 22) : 0;
  const wM = mates.length ? 0.5 + T.social : 0;
  const wG = a.act === 'eat' ? 2.5 : 0.35 + 0.4 * T.calm;
  const wF = 0.8;
  let x = r() * (wP + wM + wG + wF);
  if ((x -= wP) < 0) return { k: 'player' };
  if ((x -= wM) < 0) return { k: 'mate', m: mates[Math.floor(r() * mates.length)] };
  if ((x -= wG) < 0) return { k: 'ground' };
  return { k: 'fwd' };
}
const CALL_OF = { dog: 'dog', cat: 'cat', buffalo: 'buffalo', horse: 'horse', deer: 'deer', fox: 'fox', rabbit: 'rabbit', nghe: 'nghe', tiger: 'tiger', wolf: 'wolf', panda: 'panda', qilin: 'qilin', goat: 'goat', pig: 'pig' };

const LOAD = 140, THINK = 160, HIDE = 110;
// chiều cao toàn thân (m) theo khung bao lúc nghỉ
const SIZE = { dog: 0.62, cat: 0.32, buffalo: 1.5, horse: 1.75, deer: 1.25, fox: 0.52, rabbit: 0.34, nghe: 1.6, tiger: 1.05, wolf: 0.8, panda: 0.9, qilin: 2.0, goat: 0.85, pig: 0.55 }; // kỳ lân tính cả gạc

// bù chạm đất theo PHA clip (ground.js do scripts/fauna-ground.mjs sinh từ lưới sau xương): clip thư viện nhắm tỉ lệ chân khác
// → hở / lún tới 14 % chiều cao, đổi trong một chu kỳ nên một hằng số không đủ. Trộn theo trọng số crossfade thật của mixer.
function groundCurve(sp, v) {
  const g = GROUND[sp]; if (!g) return 0;
  let s = 0, w = 0;
  for (const n in v.actions) {
    const ac = v.actions[n], k = ac.isRunning() ? ac.getEffectiveWeight() : 0; if (k < 0.001) continue;
    w += k; const c = g[n]; if (!c) continue;
    if (c.length === 1) { s += k * c[0]; continue; }
    const N = c.length - 1, f = Math.max(0, Math.min(1, ac.time / ac.getClip().duration)) * N, i = Math.min(N - 1, f | 0); s += k * (c[i] + (c[i + 1] - c[i]) * (f - i));
  }
  return w > 0 ? s / w / 1000 : 0;
}

function herdPlan() {
  const out = [];
  const add = (sp, n, x, z, tag, posts) => { if (Number.isFinite(x) && Number.isFinite(z)) out.push({ sp, n, x, z, tag, posts }); };
  add('dog', 2, 24, 46, 'son-mon'); add('cat', 1, 10, 30, 'son-mon');
  // cặp nghê chầu hai bên vòm giữa Sơn Môn, mặt ra ngoài (tục nghê đứng đôi ở lối vào đình chùa); trụ giữa vòm giữa và vòm bên
  const gz = COURT.z1 + 7.6; /* ngoài mép mái cổng (mái tính là vật cản tới z1 + 6,9 → đứng dưới mái thì nghê kẹt) */ add('nghe', 2, 0, gz, 'son-mon', [{ x: -3.65, z: gz, yaw: -0.12, mirror: false }, { x: 3.65, z: gz, yaw: 0.12, mirror: true }]);
  const pn = plazas().find((p) => p.id === 'plaza-noi');
  if (pn) { add('dog', 2, pn.centre.x + 12, pn.centre.z - 8, 'plaza-noi'); add('cat', 2, pn.centre.x - 14, pn.centre.z + 10, 'plaza-noi'); }
  const D = docks(), lake = D.find((d) => d.id === 'lake'), cua = D.find((d) => d.id === 'river_cuasong'), nam = D.find((d) => d.id === 'river_nammon');
  if (lake) add('horse', 3, lake.spawn.x - 18, lake.spawn.z - 14, 'ben-ho');
  if (cua) add('buffalo', 3, cua.spawn.x + 10, cua.spawn.z + 16, 'cua-song');
  // trâu: bãi cỏ ven sông. (18/12 thử đặt vào lô «Linh Điền Khôn Nguyên» của cityblocks.generateCity → ảnh cho thấy sân lát:
  // cityblocks3d › wardFeatures, nơi duy nhất gọi field(), không được gọi trong thành v4 — game chưa có ruộng dựng thật)
  //  → đợt 4: đàn Nam Môn có thửa ruộng riêng (fauna/paddy.js), dựng ở chỗ phẳng gần bến
  if (nam) add('buffalo', 2, nam.spawn.x - 20, nam.spawn.z + 18, 'nam-mon');
  const R = (id) => T.REGIONS.find((r) => r.id === id);
  const tl = R('thulau'), pt = R('phongthuy'), ld = R('lichduong');
  if (tl) { add('deer', 4, tl.x + 40, tl.z + 60, 'thu-lau'); add('rabbit', 4, tl.x - 30, tl.z + 40, 'thu-lau'); }
  if (pt) { add('rabbit', 3, pt.x + 25, pt.z - 20, 'phong-thuy'); add('deer', 2, pt.x - 30, pt.z + 35, 'phong-thuy'); }
  if (pt) add('fox', 2, pt.x + 4, pt.z + 48, 'phong-thuy'); if (tl) add('fox', 1, tl.x - 48, tl.z + 78, 'thu-lau'); // cáo trắng: vườn Phong Thủy + bìa rừng Thư Lâu
  if (ld) add('horse', 2, ld.x - 20, ld.z + 25, 'lich-duong');
  // đợt 22/12 (manifest §9): hổ / sói xa đàn hươu ≥ 60 m để thỉnh thoảng mới chạm mặt
  if (tl) { add('tiger', 1, tl.x + 95, tl.z + 5, 'thu-lau'); add('wolf', 2, tl.x - 95, tl.z + 10, 'thu-lau'); }
  if (pt) add('panda', 2, pt.x + 45, pt.z + 80, 'phong-thuy');
  if (ld) add('qilin', 1, ld.x + 20, ld.z + 85, 'lich-duong');
  if (nam) add('goat', 3, nam.spawn.x + 24, nam.spawn.z + 22, 'nam-mon');
  if (lake) add('pig', 3, lake.spawn.x + 20, lake.spawn.z - 26, 'ben-ho');
  return out;
}
const groundY = (x, z) => { const h = T.heightAt(x, z), p = platformTop(x, z, h + 2); return p != null && p > h - 0.5 && p < h + 2.5 ? p : h; };
// không đi lên tường / bệ lan can / mái (ảnh kiểm 18/12: chó đứng trên bệ lan can cầu Sơn Môn): mặt nền phải gần đất (≤ 0,35 m)
// mép nước 4 m — địa hình tĩnh nên nhớ theo ô 2 m (không nhớ: chi phí cả đàn 0,3 → 0,6 ms / khung)
const WET = new Map();
const nearWater = (x, z) => { const i = Math.round(x / 2), j = Math.round(z / 2), k = i * 100003 + j; let v = WET.get(k); if (v === undefined) { const X = i * 2, Z = j * 2, w = T.WATER; v = T.heightAt(X + 4, Z) < w || T.heightAt(X - 4, Z) < w || T.heightAt(X, Z + 4) < w || T.heightAt(X, Z - 4) < w; if (WET.size > 20000) WET.clear(); WET.set(k, v); } return v; };
const badGround = (x, z) => { if (!T.walkable(x, z) || blockedStatic(x, z) || tallTopAt(x, z) != null) return true; const h = T.heightAt(x, z); if (h < T.WATER + 0.25 || nearWater(x, z)) return true; /* bờ kè đá cao hơn địa hình: dê lún nửa thân (ảnh 22/12) → tránh mép nước 4 m */ const p = platformTop(x, z, h + 2); return p != null && p > h + 0.35; };
/** chỗ đặt ruộng W×D: xoắn ốc tới ~90 m, lưới 6×5 điểm đều đi được, chênh cao ≤ 0,45 m; thử 4 góc xoay */
function paddySite(x0, z0, W = 12, D = 9) {
  for (let k = 0; k < 220; k++) {
    const a = k * 2.399, d = 2 * Math.sqrt(k) * 3, x = x0 + Math.cos(a) * d, z = z0 + Math.sin(a) * d;
    for (const yaw of [0, 0.785, 1.571, 2.356]) {
      const cs = Math.cos(yaw), sn = Math.sin(yaw); let ok = true, lo = 1e9, hi = -1e9;
      for (let i = 0; i <= 5 && ok; i++) for (let j = 0; j <= 4 && ok; j++) {
        const u = (i / 5 - 0.5) * (W + 1), v = (j / 4 - 0.5) * (D + 1), px = x + u * cs + v * sn, pz = z - u * sn + v * cs;
        if (badGround(px, pz)) { ok = false; break; } const y = groundY(px, pz); lo = Math.min(lo, y); hi = Math.max(hi, y); if (hi - lo > 0.45) ok = false;
      }
      if (ok) return { x, z, yaw };
    }
  }
  return null;
}
/** tìm chỗ thả đàn: xoắn ốc quanh điểm neo tới 80 m, cần một đĩa 4 m đi được */
function settle(x0, z0) {
  for (let k = 0; k < 160; k++) {
    const a = k * 2.399, d = 2.2 * Math.sqrt(k) * 3;
    const x = x0 + Math.cos(a) * d, z = z0 + Math.sin(a) * d;
    if (badGround(x, z)) continue;
    let ok = true; for (let i = 0; i < 6 && ok; i++) { const b = i * 1.047; if (badGround(x + Math.cos(b) * 4, z + Math.sin(b) * 4)) ok = false; }
    if (ok) return { x, z };
  }
  return null;
}

const OFF = typeof location !== 'undefined' && /[?&]nofauna=1(&|$)/.test(location.search); // đo A/B hiệu năng
export function createFauna(scene, { quality = 'mid' } = {}) {
  if (OFF) return { stats: { off: true }, herds: [], update() {}, dispose() {} };
  const low = quality === 'low';
  const stats = { herds: 0, animals: 0, loaded: 0, visible: 0, mixerTicks: 0, brainSteps: 0, grounded: 0, unheld: 0, apart: 0, gazeShifts: 0, gazePlayer: 0, headTurns: 0, calls: 0, callsWanted: 0, wantByCause: {}, callsByCause: {}, mirrored: 0, withHead: 0, decisions: 0, clipChanges: 0, ms: 0, frames: 0, skipped: [] };
  const herds = []; let paddy = null;
  for (const h of herdPlan()) {
    let p = h.posts ? { x: h.x, z: h.z } : settle(h.x, h.z);
    if (h.sp === 'buffalo' && h.tag === 'nam-mon') { const st = paddySite(h.x, h.z); if (st) { paddy = makePaddy(scene, st.x, st.z, st.yaw, groundY, { seed: 4021 }); p = { x: st.x, z: st.z }; stats.paddy = { x: +st.x.toFixed(1), z: +st.z.toFixed(1), yaw: st.yaw, ...paddy.stats }; } else stats.paddy = null; }
    if (!p) { stats.skipped.push(h.tag + ':' + h.sp); continue; }
    const n = low ? Math.max(1, Math.ceil(h.n / 2)) : h.n;
    const hd = { ...h, x: p.x, z: p.z, members: [], state: 'idle' };
    for (let i = 0; i < n; i++) {
      const a = makeAnimal(`${h.tag}:${h.sp}#${i}`, h.sp, p);
      // chỗ xuất phát: đi được và cách con khác ≥ 1,3 thân (trước 22/12 hai con cùng vướng thì cùng rơi về tâm đàn → chồng lên nhau)
      const tight = () => hd.members.some((m) => Math.hypot(m.x - a.x, m.z - a.z) < 1.3 * SIZE[h.sp]);
      for (let k = 0; k < 24 && (badGround(a.x, a.z) || tight()); k++) { const an = a.r() * 6.283, d = 1.5 + a.r() * (2 + k * 0.5); a.x = p.x + Math.cos(an) * d; a.z = p.z + Math.sin(an) * d; }
      if (badGround(a.x, a.z)) { a.x = p.x; a.z = p.z; }
      if (h.posts) { const q = a.post = h.posts[i % h.posts.length]; a.x = q.x; a.z = q.z; a.yaw = q.yaw; }
      if (paddy && h.tag === 'nam-mon' && h.sp === 'buffalo') a.S = { ...a.S, home: 7 };                 // trâu ở ruộng: gặm quanh thửa 12×9 m
      a.view = null; a.size = SIZE[h.sp] * (0.92 + a.r() * 0.14); a.tick = (a.r() * 4) | 0;
      hd.members.push(a);
    }
    herds.push(hd); stats.herds++; stats.animals += hd.members.length;
  }
  const all = herds.flatMap((h) => h.members);
  const FIT = new Map();
  let lastPx = null, lastPz = null, pSpeed = 0, frame = 0;
  const ctx = { t: 0, px: 0, pz: 0, pSpeed: 0, blocked: badGround };

  async function load(h) {
    h.state = 'loading';
    const g = await loadModel(`fauna_${h.sp}`).catch(() => null);
    if (!g) { h.state = 'fail'; return; }
    for (const a of h.members) {
      const obj = cloneSkinned(g.scene);
      const meshes = [];
      obj.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; meshes.push(o); } });
      let fit = FIT.get(h.sp);
      if (!fit) { obj.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(obj, true); fit = { h: b.getSize(new THREE.Vector3()).y || 1, minY: b.min.y, spheres: meshes.map((m) => { if (!m.isSkinnedMesh) return null; m.computeBoundingSphere(); const s = m.boundingSphere.clone(); s.radius *= 1.6; return s; }) }; FIT.set(h.sp, fit); }
      meshes.forEach((m, i) => { const s = fit.spheres[i]; if (s) { m.boundingSphere = s.clone(); m.frustumCulled = true; } });
      const k = a.size / fit.h; obj.scale.setScalar(k); obj.position.y = -fit.minY * k;
      const root = new THREE.Group(); root.add(obj); scene.add(root);
      const mixer = new THREE.AnimationMixer(obj), actions = {};
      for (const c of g.animations) actions[c.name] = mixer.clipAction(c);
      // soi gương cố định theo con (không lật giữa chừng → không giật): nửa đàn bước/ăn/nhìn theo dáng đối xứng
      a.mirrorFixed = a.r() < 0.5; if (a.post) a.mirrorFixed = a.post.mirror; if (a.mirrorFixed) { root.scale.x = -1; stats.mirrored++; }
      const bones = findBones(obj); if (bones.head) stats.withHead++;
      a.voice = 0.86 + a.r() * 0.28; a.nextCall = logn(a.r, 45, 0.7); a.lastAct = a.act;
      a.view = { root, mixer, actions, meshes, cur: null, clipName: null, shadow: true, obj, ...bones, gaze: { k: 'fwd' }, gazeUntil: 0, gy: 0, gp: 0, y0: obj.position.y, dy: 0 };
      playFor(a, 0);
      stats.loaded++;
    }
    h.state = 'ready';
  }
  function playFor(a, fade = 0.35) {
    const v = a.view; if (!v) return;
    const want = (a.clipWant || ['idle']).find((n) => v.actions[n]) || 'idle';
    if (want === v.clipName) return;
    const next = v.actions[want]; if (!next) return;
    next.reset(); next.setEffectiveWeight(1); next.time = a.r() * next.getClip().duration; // vào ở pha ngẫu nhiên
    next.setEffectiveTimeScale(a.rate || 1);
    if (fade > 0) next.fadeIn(fade); next.play();
    if (v.cur) { if (fade > 0) v.cur.fadeOut(fade); else v.cur.stop(); }
    v.cur = next; v.clipName = want; stats.clipChanges++;
  }

  const herdOf = new Map(); for (const h of herds) for (const a of h.members) herdOf.set(a, h);
  const h_of = (a) => herdOf.get(a);
  let lastCallT = -9;
  function gaze(a, v, d, c, h) {
    if (ctx.t >= v.gazeUntil || ((a.act === 'flee' || a.act === 'rest') && v.gaze.k !== 'fwd')) {
      v.gaze = pickGaze(a, d, h ? h.members.filter((m) => m !== a && m.view) : []);
      v.gazeUntil = ctx.t + logn(a.r, v.gaze.k === 'player' ? 1.8 : 1.3, 0.55); // thời gian giữ log-normal (không hẹn giờ cố định)
      stats.gazeShifts++; if (v.gaze.k === 'player') stats.gazePlayer++;
    }
    const g = v.gaze; let ty = 0, tp = 0;
    _v.set(a.x, groundY(a.x, a.z) + a.size * 0.8, a.z);
    if (g.k === 'player' || g.k === 'mate') {
      const tx = g.k === 'player' ? c.px : g.m.x, tz = g.k === 'player' ? c.pz : g.m.z;
      const tyW = g.k === 'player' ? groundY(c.px, c.pz) + 1.55 : groundY(g.m.x, g.m.z) + g.m.size * 0.75;
      const dx = tx - _v.x, dz = tz - _v.z, hd = Math.hypot(dx, dz) || 1;
      ty = Math.atan2(Math.sin(Math.atan2(dx, dz) - a.yaw), Math.cos(Math.atan2(dx, dz) - a.yaw));
      tp = Math.atan2(tyW - _v.y, hd);
      if (Math.abs(ty) > GAZE_YAW * 1.35) ty = 0;                         // sau lưng quá: không vặn cổ, nhìn thẳng
    } else if (g.k === 'ground') tp = -0.3;
    ty = Math.max(-GAZE_YAW, Math.min(GAZE_YAW, ty)); tp = Math.max(-GAZE_PITCH, Math.min(GAZE_PITCH, tp));
    const k = Math.min(1, ctx.dt * 6); v.gy += (ty - v.gy) * k; v.gp += (tp - v.gp) * k;
    if (v.force) { v.gy = v.force[0]; v.gp = v.force[1]; }                   // móc kiểm ảnh (scripts/meshy-ingame-shots.mjs gaze) // mắt/đầu tới dần (≈ 0,17 s)
    if (Math.abs(v.gy) < 0.01 && Math.abs(v.gp) < 0.01) return;
    const chain = [...v.necks, v.head], w = 1 / chain.length, sy = a.mirrorFixed ? -1 : 1; // gốc lật X: trái thế giới = phải mô hình
    _qd.setFromAxisAngle(UP, v.gy * w * sy).multiply(_qb.setFromAxisAngle(XN, v.gp * w));
    // mixer chỉ ghi xương khi giá trị clip ĐỔI → cổ đứng yên trong clip sẽ cộng dồn góc nhìn mỗi khung (22/12: cổ gấu trúc xoắn, lưới vỡ) → nhớ dáng gốc, trả lại trước lần update sau
    v.held = chain.map((b) => [b, b.quaternion.clone()]);
    for (const b of chain) {
      turnBone(b, v.obj, _qd);
    }
    stats.headTurns++;
  }
  function voice(a, d, c) {
    let cause = null;
    if (a.act !== a.lastAct) {
      const r = a.r();
      if (a.act === 'flee' && r < 0.55) cause = 'flee';
      else if ((a.act === 'approach' || a.act === 'happy') && r < 0.45 * a.T.social + 0.1) cause = 'greet';
      else if (a.act === 'alert' && r < 0.4 + 0.3 * a.T.bold) cause = 'alert';
      a.lastAct = a.act;
    }
    if (!cause && ctx.t >= a.nextCall) { a.nextCall = ctx.t + logn(a.r, 45 + 40 * a.T.calm, 0.7); if (a.act !== 'rest') cause = 'idle'; }
    if (!cause || d > CALL_FAR || ctx.t - lastCallT < 0.35) return;       // không đồng ca cùng khung
    const fall = 1 - d / CALL_FAR, vol = (cause === 'flee' || cause === 'alert' ? 0.16 : 0.11) * fall * fall;
    stats.callsWanted++; stats.wantByCause[cause] = (stats.wantByCause[cause] || 0) + 1;
    if (animalCall(CALL_OF[a.species], vol, a.voice, a.r())) { lastCallT = ctx.t; stats.calls++; stats.callsByCause[cause] = (stats.callsByCause[cause] || 0) + 1; }
  }

  return {
    stats, herds,
    update(dt, t, c) {
      const t0 = performance.now(); frame++; stats.frames++;
      if (lastPx != null && dt > 0) pSpeed += (Math.hypot(c.px - lastPx, c.pz - lastPz) / dt - pSpeed) * Math.min(1, dt * 5);
      lastPx = c.px; lastPz = c.pz;
      ctx.t = t; ctx.dt = Math.min(dt, 0.1); ctx.px = c.px; ctx.pz = c.pz; ctx.pSpeed = pSpeed > 30 ? 0 : pSpeed; // dịch chuyển tức thời: không coi là chạy xộc tới
      const dtc = Math.min(dt, 0.1);
      let near = null;
      for (const h of herds) {
        const dh = Math.hypot(h.x - c.px, h.z - c.pz);
        if (h.state === 'idle' && dh < LOAD) load(h);
        h.active = dh < THINK;
        if (h.active) (near || (near = [])).push(...h.members);
      }
      let vis = 0;
      if (near) {
        const bb = blackboard(near); ctx.preds = near.filter((a) => a.S.pred);
        for (const a of near) {
          stats.brainSteps++;
          const was = a.stats.decisions;
          const changed = step(a, dtc, ctx, bb);
          if (a.stats.decisions !== was) stats.decisions++;
          // khoảng riêng: đang đi mà lấn vào con cùng đàn thì lách ra (con đứng yên không bị đẩy → không trượt chân)
          if (a.speed > 0.1) for (const m of h_of(a).members) { if (m === a) continue; const ex = a.x - m.x, ez = a.z - m.z, ed = Math.hypot(ex, ez), R0 = 0.65 * (a.size + m.size); if (ed < R0 && ed > 1e-3) { const q = Math.min(R0 - ed, a.speed * dtc * 0.9) / ed; if (!badGround(a.x + ex * q, a.z + ez * q)) { a.x += ex * q; a.z += ez * q; stats.apart++; } } }
          const v = a.view; if (!v) continue;
          const d = Math.hypot(a.x - c.px, a.z - c.pz);
          const show = d < HIDE && !c.cheapHide;
          v.root.visible = show; if (!show) continue;
          vis++;
          if (changed || a.view.clipName == null || a.clipWant) { playFor(a); a.clipWant = null; }
          // bước chân theo tốc độ thật (không trượt): đi / chạy tỉ lệ theo vận tốc
          if (v.cur && (v.clipName === 'walk' || v.clipName === 'run')) { const ref = v.clipName === 'run' ? a.S.run : a.S.walk; v.cur.setEffectiveTimeScale(Math.max(0.55, Math.min(1.5, a.speed / ref || 0.55)) * (a.rate || 1)); }
          v.root.position.set(a.x, groundY(a.x, a.z), a.z);
          v.root.rotation.y = a.yaw;
          const sh = d < 35; if (sh !== v.shadow) { v.shadow = sh; for (const m of v.meshes) m.castShadow = sh; }
          const every = d < 30 ? 1 : d < 60 ? 2 : 4;
          a.acc = (a.acc || 0) + dtc;
          if ((frame + a.tick) % every === 0) {
            if (v.held) { for (const [b, q] of v.held) b.quaternion.copy(q); v.held = null; stats.unheld++; }
            v.mixer.update(a.acc); v.dy = groundCurve(a.species, v) * a.size; v.obj.position.y = v.y0 + v.dy; stats.grounded++; a.acc = 0; stats.mixerTicks++;
            if (d < GAZE_NEAR && v.head) gaze(a, v, d, c, h_of(a));
          }
          voice(a, d, c);
        }
      }
      for (const h of herds) if (!h.active) for (const a of h.members) if (a.view) a.view.root.visible = false;
      stats.visible = vis;
      if (paddy) paddy.group.visible = Math.hypot(stats.paddy.x - c.px, stats.paddy.z - c.pz) < 220; // ruộng chỉ vẽ khi tới gần
      stats.ms += performance.now() - t0;
    },
    dispose() { if (paddy) paddy.dispose(); for (const a of all) if (a.view) { scene.remove(a.view.root); a.view.mixer.stopAllAction(); } },
  };
}
export { logn };
