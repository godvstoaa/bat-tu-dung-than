// ============================================================================
//  DÂN THÀNH BÁT QUÁI — NPC từng khu (batquai.js › CITIZENS): đứng việc của mình hoặc đi lại trên
//  đại lộ, quay nhìn + chào khi khách tới gần, nói câu theo vai (bark cục bộ, không qua mạng).
//  Nhân vật Meshy có xương (characters.js) — chỉ dựng khi người chơi trong 70 m, cất đi khi xa
//  85 m (tối đa ~15 nhân vật hoạt động một lúc); áo nhuộm theo hành của quẻ.
// ============================================================================
import * as THREE from 'three';
import { citizenList, toWorld, guaById } from './batquai.js';
import { createCharacter, WX_HSV } from './characters.js';
import { rng, hashSeed } from './npc.js';
import { blockedStatic } from './obstacles.js';
import { advanceNpc, settleNpc } from './npc-navigation.js';

const NEAR = 70, NEAR_PHO = 55, TALK = 4.5, GREET = 4.5, LABEL = 24;
let MAX_ACTIVE = 24; // tối đa nhân vật có xương cùng lúc (máy yếu: 16 — setCitizenCap); v5.1: người đi đường rải dày quanh phố có tiệm
export function setCitizenCap(n) { MAX_ACTIVE = n; }
const hsvOf = (hex) => { const c = new THREE.Color(hex), r = c.r, g = c.g, b = c.b, mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; let h = 0; if (d > 0) h = mx === r ? ((g - b) / d + (g < b ? 6 : 0)) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; return [h / 6, mx ? d / mx : 0, mx]; };
const angDiff = (a, b) => (((b - a + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2) - Math.PI;

// gợi ý nhiệm vụ mệnh (P5): main.js đặt hàm trả câu gợi ý cho NPC cùng hành (null = không có)
let HINT = null;
export function setHint(fn) { HINT = fn; }
export function createCitizens({ scene, layer, groundY, extra = [] }) {
  const makeNpc = (c) => {
    const g = guaById(c.gua || 'li');
    // hướng nghỉ: nhìn ra đại lộ khu (điểm cùng u trên trục) — NPC cung Khảm nhìn về giếng/lối giữa
    const l = { u: c.x * g.dir[0] + c.z * g.dir[1] };
    const look = c.world ? { x: 0, z: -71 } : toWorld(g, l.u, 0);
    const rest = c.face ?? (Math.hypot(look.x - c.x, look.z - c.z) > 0.5 ? Math.atan2(look.x - c.x, look.z - c.z) : 0);
    // nhãn + bong bóng DOM dựng lười (lần đầu hiện) — ~800 người đi đường không còn ~1.600 nút DOM thường trực
    return {
      ...c, ry: rest, rest, ch: null, loading: false, active: false, label: null, bub: null,
      tint: c.tint || { primary: WX_HSV[c.wx] || WX_HSV.土, accent: hsvOf(g.color) },
      speed: c.walkSpeed ?? c.speed ?? 1.05,
      seg: 0, dirn: 1, t: 0, wait: 2 + (hashSeed(c.id) % 40) / 10, moving: false,
      greeted: false, bark: null, round: 0, nextAt: 0,
      near: c.near ?? (c.indoor ? 16 : c.id.startsWith('pho_') ? NEAR_PHO : NEAR), // dân phố Ngoại Thành: dựng gần hơn · người trong nhà: chỉ khi ở trong phòng
    };
  };
  const list = [...citizenList(), ...extra].map(makeNpc);
  function dom(n) {
    if (n.label) return;
    const label = document.createElement('div'); label.className = 'hq-label'; label.style.display = 'none';
    label.textContent = n.name; label.title = n.role; layer.appendChild(label);
    const bub = document.createElement('div'); bub.className = 'hq-bubble'; bub.hidden = true; layer.appendChild(bub);
    n.label = label; n.bub = bub;
  }
  const hideDom = (n) => { if (n.label) { n.label.style.display = 'none'; n.bub.hidden = true; } };
  // ứng viên: chỉ NPC có thể vào tầm (d < near + 40) hoặc đang hiện — quét lại cả danh sách khi người chơi đi > 20 m
  // hoặc mỗi 0,5 s (NPC chưa hiện thì đứng yên, nên biên 40 m > 20 m đi được là đủ an toàn)
  let cand = [], scanAt = -1, sx = 1e9, sz = 1e9, dirty = true;
  function rescan(w, t) {
    cand = []; for (const n of list) if (n.active || Math.hypot(w.x - n.x, w.z - n.z) < n.near + 40) cand.push(n);
    scanAt = t; sx = w.x; sz = w.z; dirty = false;
  }
  /** NPC trong phòng dựng lười (chủ tiệm…): thêm / bỏ khi phòng dựng / giải phóng */
  function add(c) { if (list.some((n) => n.id === c.id)) return; list.push(makeNpc({ ...c, indoor: true, world: true })); dirty = true; }
  function remove(id) {
    const i = list.findIndex((n) => n.id === id); if (i < 0) return;
    const n = list[i]; n.removed = true; n.active = false; if (n.ch) { scene.remove(n.ch.obj); n.ch.dispose?.(); } n.label?.remove(); n.bub?.remove(); list.splice(i, 1); dirty = true;
  }

  function spawn(n) {
    if (n.ch || n.loading) return;
    n.loading = true;
    createCharacter(n.look, {
      height: n.height || undefined,
      tint: n.tint,
      build: n.build || undefined,
      gear: n.gear || undefined,
      walkClip: n.walkClip || undefined,
      rate: n.animRate || undefined,
    }).then((ch) => {
      n.loading = false;
      if (!ch) return;
      if (n.removed) { ch.dispose?.(); return; }
      n.ch = ch;
      if (String(n.id).startsWith('pho') || n.pose === 'sit') ch.obj.traverse((o) => { if (o.isMesh) o.castShadow = false; }); // người đi đường / khách ngồi: không đổ bóng
      if (n.pose === 'sit' && ch.has('sit')) ch.setBase('sit'); // khách ngồi ghế trong quán (G-5.4) // người đi đường: không đổ bóng (đông người → lượt bóng nhân đôi lệnh vẽ)
      ch.obj.position.set(n.x, groundY(n.x, n.z), n.z); ch.obj.rotation.y = n.ry;
      if (n.active) scene.add(ch.obj);
    });
  }

  // KHÔNG ĐỨNG / ĐI XUYÊN VẬT (TIEN-PHU-MANIFEST §9b): NPC ngoài trời tự kiểm chỗ đứng bằng lớp vật cản thật
  // (đặc 2D + voxel theo tầng — lớp voxel tiên phủ nạp SAU khi NPC đã hiện, nên kiểm lại mỗi giây chứ không chỉ lúc dựng).
  // Đứng trong cột / vách → dời ra chỗ trống gần nhất (≤ 4 m, cùng mặt nền ± 0,6 m). Khách ngồi / người trong phòng: giữ chỗ.
  const outdoor = (n) => (n.outdoor || !n.indoor) && n.pose !== 'sit'; // add() gắn indoor cho cả gia nhân phủ / tiên → họ mang outdoor: true
  const navigation = (n) => ({
    // mansionNpcs supplies exact padded OBB + lot bounds; runtime static checks
    // also catch furniture / voxels loaded after its route was generated.
    blocked: n.navBlocked ? (x, z, y) => n.navBlocked(x, z, y) || blockedStatic(x, z, y) : blockedStatic,
    ground: groundY, segmentClear: n.navSegmentClear,
  });
  function settle(n) { return settleNpc(n, navigation(n)); }

  const actors = [];
  /** Mỗi khung: w = vị trí người chơi (mét). Trả danh sách vòng chặn (actors) của NPC đang hiện. */
  function update(dt, t, w, nowMs, dayKey = '') {
    actors.length = 0;
    if (dirty || t - scanAt > 0.5 || t < scanAt || Math.hypot(w.x - sx, w.z - sz) > 20) rescan(w, t);
    let act = 0;
    for (const n of cand) if (n.active) act++;
    for (const n of cand) {
      if (n.removed) continue;
      const d = Math.hypot(w.x - n.x, w.z - n.z);
      if (!n.active && d < n.near && act < MAX_ACTIVE) { if (outdoor(n)) { settle(n); n.chkAt = t + 1; } n.active = true; act++; dom(n); spawn(n); if (n.ch) scene.add(n.ch.obj); }
      else if (n.active && d > n.near + 15) { n.active = false; act--; if (n.ch) scene.remove(n.ch.obj); n.bark = null; hideDom(n); }
      if (!n.active) continue;
      if (outdoor(n) && t >= (n.chkAt || 0)) { n.chkAt = t + 1; settle(n); }
      // đi lại: qua lại giữa các điểm lộ trình, nghỉ 3–6 s ở đầu mút; khách đứng chắn trước mặt thì dừng
      let goal = n.rest;
      if (n.path && n.path.length > 1) {
        if (n.wait > 0) { n.wait -= dt; n.moving = false; }
        else {
          const to = n.path[n.seg + n.dirn] || n.path[n.seg];
          const dx = to.x - n.x, dz = to.z - n.z, L = Math.hypot(dx, dz);
          const ahead = d < 1.4 && ((w.x - n.x) * dx + (w.z - n.z) * dz) > 0;
          if (L < 0.05) {
            n.seg += n.dirn;
            if (n.seg <= 0 || n.seg >= n.path.length - 1) { n.dirn = -n.dirn; n.wait = 3 + (hashSeed(n.id + n.round++) % 30) / 10; }
            n.moving = false;
          } else if (!ahead) {
            if (outdoor(n)) {
              const x = n.x, z = n.z;
              const step = advanceNpc(n, to, dt, t, navigation(n));
              n.moving = step.moved;
              if (step.moved) goal = Math.atan2(n.x - x, n.z - z);
              if (step.blocked) n.bumped = (n.bumped || 0) + 1;
              // An unreachable target idles until the bounded replan cooldown;
              // never change route direction merely because a wall was hit.
            } else {
              const step = Math.min(L, dt * (n.walkSpeed || n.speed || 1.05));
              n.x += (dx / L) * step; n.z += (dz / L) * step; n.moving = true; goal = Math.atan2(dx, dz);
            }
          } else n.moving = false;
        }
        if (!n.moving && d < GREET + 1) goal = Math.atan2(w.x - n.x, w.z - n.z);
        else if (!n.moving) goal = n.ry;
      } else if (n.pose === 'sit') goal = n.rest; // khách đang ngồi: giữ hướng vào bàn
      else if (d < GREET + 1.5) goal = Math.atan2(w.x - n.x, w.z - n.z); // quay nhìn khách
      n.ry += angDiff(n.ry, goal) * Math.min(1, dt * (n.moving ? 8 : 3));
      if (n.ch) {
        n.ch.setBase(n.pose === 'sit' && n.ch.has('sit') ? 'sit' : n.moving ? 'walk' : 'idle');
        if (d < GREET && !n.greeted && n.pose !== 'sit') {
          n.greeted = true;
          const gClip = n.greetClip && n.ch.has(n.greetClip) ? n.greetClip : (n.ch.has('wave') ? 'wave' : 'bow');
          n.ch.play(gClip);
        }
        if (d > GREET + 2) n.greeted = false;
        // xa > 30 m: tính hoạt ảnh 1 / 3 khung (gộp thời gian — nhịp đi vẫn đúng), đỡ CPU khi phố đông người
        n.animAcc = (n.animAcc || 0) + dt;
        if ((d <= 30 && n.pose !== 'sit') || ((n.animTick = (n.animTick || 0) + 1) % 3 === 0)) { n.ch.update(n.animAcc); n.animAcc = 0; } // khách ngồi: tư thế gần như tĩnh
        if (n.pose === 'hold' && !n.moving) n.ch.hold(t);
        n.ch.obj.position.set(n.x, groundY(n.x, n.z), n.z);
        n.ch.obj.rotation.y = n.ry;
      }
      // câu nói: khách trong TALK m → thưa (v4: 30–45 s một câu) (theo ngày + lượt, không Math.random trần)
      if (d < TALK) {
        if (!n.bark && nowMs >= n.nextAt) {
          const seed = `${dayKey}|${n.id}|${n.round++}`, r = rng(hashSeed(seed));
          const hintTxt = null; // v4: bỏ chen gợi ý nhiệm vụ vào lời NPC (thông báo thừa) — HINT giữ cho nơi khác
          n.bark = { text: hintTxt || n.lines[hashSeed(seed) % n.lines.length], until: nowMs + 4200 + Math.floor(r() * 1800) };
          n.nextAt = n.bark.until + 30000 + Math.floor(r() * 15000); // v4: mỗi NPC ≤ 1 câu / 30–45 giây
        } else if (n.bark && nowMs >= n.bark.until) n.bark = null;
      } else n.bark = null;
      actors.push({ x: n.x, z: n.z, r: 0.35 });
    }
    return actors;
  }

  /** Nhãn tên + bong bóng (place/showBubble của render3d — cùng khuôn với NPC khác) */
  function ui(w, place, showBubble) {
    for (const n of cand) {
      if (!n.label || n.removed) continue; // chưa từng hiện → không có nút DOM
      if (!n.active || !n.ch) { if (n.label.style.display !== 'none') hideDom(n); continue; }
      const d = Math.hypot(w.x - n.x, w.z - n.z);
      const gy = groundY(n.x, n.z), hh = (n.height || 1.72) + 0.55;
      if (d < LABEL && !n.noLabel) place(n.label, n.x, gy + hh, n.z); else if (n.label.style.display !== 'none') n.label.style.display = 'none';
      if (n.bark || !n.bub.hidden) showBubble(n.bub, n.bark, n.x, gy + hh - (n.pose === 'sit' ? 0.7 : 0.15), n.z);
    }
  }

  /** gỡ lỗi / kiểm (scripts/probe-npc.mjs): chỗ (x, z) có vật cản thật ở tầm thân người trên mặt nền không */
  const blockedAtGround = (x, z) => blockedStatic(x, z, groundY(x, z));
  return { list, update, ui, add, remove, blockedAtGround, get activeCount() { return list.filter((n) => n.active && n.ch).length; } };
}
