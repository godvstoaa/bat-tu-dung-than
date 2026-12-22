// ============================================================================
//  BỘ NÃO THÚ (docs/MESHY-CREDIT-2026-12-MANIFEST.md §7 — luật «nhân vật sống = tác tử độc lập»)
//  Thuần JS, không three.js → đo được bằng scripts/test-game-fauna.mjs (mô phỏng ≥ 10 phút).
//  Mỗi con: tính cách (5 trục, 0–1) · động lực trôi theo thời gian (đói, mệt, sợ, chán) · nhận thức có TRỄ RIÊNG
//  (người chơi lại gần / chạy nhanh, con cùng đàn bỏ chạy) · chọn hành động bằng UTILITY × tính cách × động lực
//  × phạt lặp (trí nhớ 4 việc) × phạt trùng đàn (bảng đen chung) → softmax nhiệt độ T. RNG riêng (hạt từ id).
//  CẤM: xoay vòng chỉ số, hẹn giờ cố định, sin(t) giả ngẫu nhiên.
// ============================================================================

/** RNG riêng mỗi con (mulberry32, hạt = băm FNV của id) */
export function rngFor(id) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < id.length; i++) { h ^= id.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  let a = h || 1;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const gauss = (r) => { let u = 0; while (u < 1e-9) u = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * r()); };
/** log-normal: trung vị m, độ trải s (thời gian giữ việc, độ trễ phản ứng — người/thú thật đều lệch phải) */
export const logn = (r, m, s) => m * Math.exp(s * gauss(r));
const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);

// Tính cách gốc theo loài (5 trục ≈ Big Five cho thú): bold = can đảm (ngược Nhiễu tâm), curious = cởi mở,
// active = hướng ngoại / năng động, social = dễ chịu với người, calm = tận tâm / ổn định. Mỗi con lệch ±0,15.
export const SPECIES = {
  dog:     { bold: 0.62, curious: 0.70, active: 0.62, social: 0.72, calm: 0.45, walk: 1.3, run: 4.6, flee: 7, home: 22, acts: ['idle', 'wander', 'eat', 'happy', 'approach', 'flee', 'rest'] },
  cat:     { bold: 0.38, curious: 0.55, active: 0.35, social: 0.35, calm: 0.65, walk: 0.8, run: 3.8, flee: 6, home: 14, acts: ['idle', 'wander', 'happy', 'approach', 'flee', 'rest'] },
  buffalo: { bold: 0.80, curious: 0.20, active: 0.25, social: 0.30, calm: 0.85, walk: 0.9, run: 3.0, flee: 3, home: 26, acts: ['idle', 'wander', 'eat', 'alert', 'flee', 'rest'] },
  horse:   { bold: 0.50, curious: 0.40, active: 0.50, social: 0.45, calm: 0.60, walk: 1.5, run: 6.5, flee: 6, home: 24, acts: ['idle', 'wander', 'eat', 'alert', 'flee', 'rest'] },
  deer:    { prey: 1, bold: 0.18, curious: 0.35, active: 0.45, social: 0.10, calm: 0.40, walk: 1.2, run: 7.5, flee: 16, home: 40, acts: ['idle', 'wander', 'eat', 'alert', 'flee'] },
  fox:     { bold: 0.30, curious: 0.80, active: 0.50, social: 0.30, calm: 0.55, walk: 1.1, run: 5.8, flee: 8, home: 26, acts: ['idle', 'wander', 'eat', 'happy', 'approach', 'flee', 'rest'] }, // linh hồ: nhát nhưng tò mò — rình lại gần rồi giữ khoảng cách; rest = ngồi (idle2)
  // 7 loài đợt 22/12 (manifest §9). pred = thú săn · prey = biết sợ thú săn · alt = biến thể clip của cùng một việc
  nghe:    { bold: 0.95, curious: 0.55, active: 0.30, social: 0.55, calm: 0.90, walk: 1.2, run: 4.5, flee: 0.1, home: 3, acts: ['idle', 'wander', 'happy', 'approach', 'alert', 'rest'], alt: { idle: ['idleb'], alert: ['idleb'] } }, // linh thú gác cổng: đứng chầu, không bỏ chạy, không ăn
  tiger:   { bold: 0.90, curious: 0.40, active: 0.45, social: 0.15, calm: 0.60, walk: 1.1, run: 7.0, flee: 2, home: 24, pred: 1, acts: ['idle', 'wander', 'approach', 'alert', 'rest'] },
  wolf:    { bold: 0.60, curious: 0.65, active: 0.75, social: 0.15, calm: 0.35, walk: 1.3, run: 6.5, flee: 6, home: 30, pred: 1, acts: ['idle', 'wander', 'eat', 'alert', 'flee'], alt: { idle: ['idleb'], alert: ['alert2'] } },
  panda:   { bold: 0.55, curious: 0.45, active: 0.20, social: 0.50, calm: 0.85, walk: 0.7, run: 2.8, flee: 3, home: 14, acts: ['idle', 'wander', 'eat', 'approach', 'flee', 'rest'], alt: { eat: ['eat2'], rest: ['idle2', 'lie'] } },
  qilin:   { bold: 0.70, curious: 0.50, active: 0.35, social: 0.30, calm: 0.90, walk: 1.3, run: 7.0, flee: 4, home: 26, acts: ['idle', 'wander', 'eat', 'approach', 'alert', 'flee'], alt: { idle: ['idleb'] } },
  goat:    { bold: 0.45, curious: 0.75, active: 0.65, social: 0.40, calm: 0.35, walk: 1.0, run: 5.0, flee: 6, home: 18, prey: 1, acts: ['idle', 'wander', 'eat', 'happy', 'approach', 'alert', 'flee'] },
  pig:     { bold: 0.50, curious: 0.60, active: 0.40, social: 0.45, calm: 0.60, walk: 0.7, run: 3.4, flee: 4, home: 12, prey: 1, acts: ['idle', 'wander', 'eat', 'approach', 'alert', 'flee', 'rest'], alt: { eat: ['eat2'] } },
  rabbit:  { prey: 1, bold: 0.12, curious: 0.45, active: 0.60, social: 0.08, calm: 0.30, walk: 0.9, run: 5.5, flee: 11, home: 16, acts: ['idle', 'wander', 'eat', 'alert', 'flee'] },
};
// việc → clip (fauna3d phát; thiếu clip thì rơi về idle). rest của mèo = ngủ; loài khác = idle2 nếu có.
export const CLIP = { idle: ['idle', 'idle2'], wander: ['walk'], eat: ['eat'], happy: ['happy'], approach: ['walk'], flee: ['run'], rest: ['sleep', 'lie', 'idle2', 'idle'], alert: ['alert', 'look', 'idle'] };
// trung vị thời gian giữ việc (s) — nhân với hệ số tính cách lúc chọn
const HOLD = { idle: 5, wander: 7, eat: 9, happy: 3.5, approach: 6, flee: 3.2, rest: 22, alert: 2.6 };

export function makeAnimal(id, species, home) {
  const S = SPECIES[species], r = rngFor(id);
  const T = {}; for (const k of ['bold', 'curious', 'active', 'social', 'calm']) T[k] = clamp01(S[k] + (r() - 0.5) * 0.3);
  return {
    id, species, S, r, T, home: { x: home.x, z: home.z },
    x: home.x + (r() - 0.5) * S.home, z: home.z + (r() - 0.5) * S.home, yaw: r() * Math.PI * 2, speed: 0,
    // động lực bắt đầu lệch nhau → cả đàn không đói / buồn ngủ cùng lúc
    hunger: r() * 0.7, fatigue: r() * 0.6, fear: 0, bored: r() * 0.4,
    act: 'idle', clip: 'idle', holdT: logn(r, 2, 0.6), memory: [],
    target: null, threat: null,
    // nhận thức có trễ: sự kiện vào hàng đợi, chín sau độ trễ log-normal riêng (con nhát phản ứng nhanh hơn)
    pending: [], reactMed: 0.25 + 0.45 * T_reactScale(T), rate: 0.9 + r() * 0.2, mirror: r() < 0.5,
    stats: { decisions: 0, reactions: [], acts: {} },
  };
}
function T_reactScale(T) { return 0.4 + 0.6 * T.calm; }

/** bảng đen chung: mỗi việc đang có bao nhiêu con của cùng đàn (nhóm theo loài + nhà) làm */
export function blackboard(animals) {
  const bb = new Map();
  for (const a of animals) { const k = a.species + '|' + a.home.x + '|' + a.home.z; let m = bb.get(k); if (!m) bb.set(k, (m = { acts: {}, n: 0, flee: 0 })); m.acts[a.act] = (m.acts[a.act] || 0) + 1; m.n++; if (a.act === 'flee' && a.scared) { m.flee++; m.threat = a.threat; } }
  return bb;
}
const LAST_DECIDE = new Map(); // bảng đen: khung quyết định gần nhất của từng đàn
const herdKey = (a) => a.species + '|' + a.home.x + '|' + a.home.z;

/** Điểm utility từng việc — ngữ cảnh × tính cách × động lực */
function utility(a, act, ctx, herd) {
  const T = a.T, dP = ctx.dPlayer;
  const near = dP < 12 ? 1 - dP / 12 : 0;
  switch (act) {
    case 'idle': return 0.55 + 0.4 * T.calm - 0.4 * a.bored;
    case 'wander': if (a.post) return Math.hypot(a.x - a.post.x, a.z - a.post.z) > 0.9 ? 2.4 : 0.05 + 0.25 * T.active + 0.35 * a.bored; // gác cổng: lệch chỗ thì về
      return 0.25 + 0.6 * T.active + 0.7 * a.bored - 0.6 * a.fatigue;
    case 'eat': return 0.1 + 1.3 * a.hunger - 0.8 * a.fear;
    case 'happy': return (0.1 + 0.6 * T.social) * (near > 0 ? 1.4 : 0.4) - a.fear;
    case 'approach': return near > 0 && dP > 2.2 ? (0.9 * T.curious * T.social + 0.3 * T.bold) * (1 - a.fear) : 0;
    case 'flee': return 2.6 * a.fear * (1 - 0.5 * T.bold) + (herd && herd.flee ? 0.6 * (1 - T.bold) : 0);
    case 'rest': return 0.05 + 1.4 * a.fatigue * (1 - a.fear) * (a.fatigue > 0.45 ? 1 : 0.3);
    case 'alert': return 0.1 + 1.1 * a.fear * T.bold + 0.5 * near * (1 - T.social);
    default: return 0;
  }
}

/** chọn việc: softmax(utility × phạt lặp × phạt trùng đàn / T) */
function decide(a, ctx, herd) {
  const tempK = 0.22 + 0.12 * (1 - a.T.calm);
  const sc = [];
  for (const act of a.S.acts) {
    let u = utility(a, act, ctx, herd);
    if (u <= 0) continue;
    const rep = a.memory.filter((m) => m === act).length;
    u *= Math.pow(0.62, rep);                                               // trí nhớ: vừa làm rồi thì ngán
    if (herd && act !== 'flee' && act !== 'eat') u *= 1 / (1 + 0.45 * ((herd.acts[act] || 0) - (a.act === act ? 1 : 0))); // né trùng cả đàn
    sc.push([act, u]);
  }
  if (!sc.length) return 'idle';
  const mx = Math.max(...sc.map((s) => s[1]));
  let tot = 0; for (const s of sc) { s[2] = Math.exp((s[1] - mx) / tempK); tot += s[2]; }
  let x = a.r() * tot; for (const s of sc) { x -= s[2]; if (x <= 0) return s[0]; }
  return sc[sc.length - 1][0];
}

function pickTarget(a, act, ctx) {
  const S = a.S, r = a.r;
  // có chỗ gác (nghê): dạo vài bước rồi về đúng vị trí chầu
  if (act === 'wander' && a.post) { const off = Math.hypot(a.x - a.post.x, a.z - a.post.z); if (off > 0.7 && r() < 0.8) return { x: a.post.x, z: a.post.z }; for (let i = 0; i < 6; i++) { const ang = a.post.yaw + (r() - 0.5) * 2.4, d = 1.2 + r() * S.home, x = a.post.x + Math.sin(ang) * d, z = a.post.z + Math.cos(ang) * d; if (!ctx.blocked || !ctx.blocked(x, z)) return { x, z }; } return null; }
  if (act === 'wander' && Math.hypot(a.x - a.home.x, a.z - a.home.z) > S.home * 1.6) return { x: a.home.x + (r() - 0.5) * S.home * 0.5, z: a.home.z + (r() - 0.5) * S.home * 0.5 }; // lạc xa → về
  if (act === 'wander') { for (let i = 0; i < 6; i++) { const ang = r() * Math.PI * 2, d = S.home * (0.25 + 0.7 * Math.sqrt(r())); const x = a.home.x + Math.cos(ang) * d, z = a.home.z + Math.sin(ang) * d; if (!ctx.blocked || !ctx.blocked(x, z)) return { x, z }; } return null; }
  if (act === 'approach') { const dx = ctx.px - a.x, dz = ctx.pz - a.z, d = Math.hypot(dx, dz) || 1, stop = 1.6 + r() * 1.2; return { x: ctx.px - (dx / d) * stop, z: ctx.pz - (dz / d) * stop }; }
  if (act === 'flee') { const dx = a.x - (a.threat?.x ?? ctx.px), dz = a.z - (a.threat?.z ?? ctx.pz), d = Math.hypot(dx, dz) || 1, j = (r() - 0.5) * 1.1, ca = Math.cos(j), sa = Math.sin(j); const ux = (dx / d) * ca - (dz / d) * sa, uz = (dx / d) * sa + (dz / d) * ca; const L = S.flee * (1.2 - 0.5 * a.T.bold); return { x: a.x + ux * L, z: a.z + uz * L }; }
  return null;
}

/**
 * Một bước não. ctx: { t, px, pz, pSpeed, blocked(x,z) }. herdMap từ blackboard(). Trả true khi đổi việc (fauna3d đổi clip).
 * Di chuyển (x, z, yaw, speed) cũng tính ở đây — fauna3d chỉ đặt y theo mặt đất và phát clip.
 */
export function step(a, dt, ctx, herdMap) {
  const S = a.S, T = a.T, herd = herdMap?.get(herdKey(a));
  ctx.dPlayer = Math.hypot(ctx.px - a.x, ctx.pz - a.z);
  // --- động lực trôi ---
  const moving = a.act === 'wander' || a.act === 'approach' || a.act === 'flee';
  a.hunger = clamp01(a.hunger + dt / (260 + 120 * T.calm) - (a.act === 'eat' ? dt / 25 : 0));
  a.fatigue = clamp01(a.fatigue + (moving ? dt / (a.act === 'flee' ? 40 : 200) : dt / 900) - (a.act === 'rest' ? dt / 45 : 0));
  a.bored = clamp01(a.bored + (moving ? -dt / 20 : dt / (40 + 60 * T.calm)));
  const half = 3 + 9 * T.calm;                                               // chu kỳ bán rã nỗi sợ (s)
  a.fear *= Math.pow(0.5, dt / half);
  // --- nhận thức: sự kiện vào hàng đợi với độ trễ riêng ---
  const scareR = S.flee * (1.1 - 0.5 * T.bold) + (ctx.pSpeed > 4 ? 4 : 0);
  if (ctx.dPlayer < scareR && !a.pending.some((e) => e.k === 'player')) {
    const sev = (1 - ctx.dPlayer / scareR) * (ctx.pSpeed > 4 ? 1.4 : ctx.pSpeed > 0.5 ? 0.8 : 0.45) * (1.25 - T.bold) * (1 - 0.6 * T.social * (a.species === 'dog' || a.species === 'cat' ? 1 : 0));
    if (sev > 0.08) { const dl = logn(a.r, a.reactMed, 0.5); a.pending.push({ k: 'player', at: ctx.t + dl, dl, sev, x: ctx.px, z: ctx.pz }); }
  }
  if (herd && herd.flee && a.act !== 'flee' && !a.pending.some((e) => e.k === 'herd') && a.r() < dt * (1.5 - T.bold)) { const dl = logn(a.r, a.reactMed * 1.6, 0.6); a.pending.push({ k: 'herd', at: ctx.t + dl, dl, sev: 0.5 * (1 - T.bold), x: herd.threat?.x ?? ctx.px, z: herd.threat?.z ?? ctx.pz }); }
  // thú mồi thấy thú săn trong 16 m → sợ (trễ riêng, chạy xa CON ĐÓ chứ không phải người chơi)
  if (S.prey && ctx.preds) for (const p of ctx.preds) {
    const dp = Math.hypot(p.x - a.x, p.z - a.z); if (dp > 16 || a.pending.some((e) => e.k === 'pred')) continue;
    if (a.r() < dt * (2 - T.bold)) { const dl = logn(a.r, a.reactMed, 0.5); a.pending.push({ k: 'pred', at: ctx.t + dl, dl, sev: 0.35 + 0.6 * (1 - dp / 16) * (1.2 - T.bold), x: p.x, z: p.z }); a.stats.preds = (a.stats.preds || 0) + 1; }
  }
  // tò mò: người đứng gần và đi chậm → con hiếu kỳ + thân người tự xét lại việc đang làm (có trễ riêng; không thêm sợ)
  const curio = T.curious * T.social;
  if (ctx.dPlayer < 10 && ctx.pSpeed < 2 && curio > 0.3 && a.fear < 0.3 && a.act !== 'approach' && a.act !== 'happy' && !a.pending.some((e) => e.k === 'curious') && a.r() < dt * curio)
    { const dl = logn(a.r, a.reactMed * 2, 0.5); a.pending.push({ k: 'curious', at: ctx.t + dl, dl, sev: 0, x: ctx.px, z: ctx.pz }); }
  let reacted = false;
  for (let i = a.pending.length - 1; i >= 0; i--) {
    const e = a.pending[i]; if (e.at > ctx.t) continue;
    a.pending.splice(i, 1);
    if (e.k === 'curious') { if (a.fear < 0.3) { reacted = true; a.stats.curious = (a.stats.curious || 0) + 1; } continue; }
    a.fear = clamp01(a.fear + e.sev); a.threat = { x: e.x, z: e.z };
    if (e.k !== 'herd') a.scared = e.sev > 0; // chỉ con TẬN MẮT thấy mối nguy mới lây sợ cho đàn (trước 22/12 con chạy theo cũng lây lại → cả đàn chạy mãi)
    a.stats.reactions.push(+e.dl.toFixed(3)); // độ trễ phản ứng (đo độ lệch giữa các con)
    if (a.fear > 0.35 && a.act !== 'flee') reacted = true;               // tự quyết: chỉ cắt ngang việc đang làm khi đủ sợ
  }
  // --- quyết định ---
  a.holdT -= dt;
  let changed = false;
  let due = a.holdT <= 0 || reacted || (a.target && Math.hypot(a.target.x - a.x, a.target.z - a.z) < 0.4);
  // nhường lượt: con cùng đàn vừa quyết định trong khung này → hoãn 0,08–0,3 s (log-normal) — không bao giờ cả đàn đổi cùng khung
  const hk = herdKey(a);
  if (due && LAST_DECIDE.get(hk) === ctx.t) { due = false; a.holdT = logn(a.r, 0.15, 0.4); a.stats.yielded = (a.stats.yielded || 0) + 1; if (reacted) a.pending.push({ k: 'player', at: ctx.t + a.holdT, dl: a.holdT, sev: 0, x: ctx.px, z: ctx.pz }); }
  if (due) {
    LAST_DECIDE.set(hk, ctx.t);
    const act = decide(a, ctx, herd);
    a.stats.decisions++;
    a.stats.acts[act] = (a.stats.acts[act] || 0) + 1;
    a.memory.push(act); if (a.memory.length > 4) a.memory.shift();
    const k = act === 'rest' ? 1 + T.calm : act === 'wander' ? 0.7 + 0.6 * T.active : 1;
    a.holdT = logn(a.r, HOLD[act] * k, 0.45);
    a.target = pickTarget(a, act, ctx);
    if (act !== a.act) changed = true;
    if (act !== 'flee' || a.fear < 0.1) a.scared = false;
    a.act = act;
    const opts = CLIP[act]; a.clipWant = opts; const alt = S.alt?.[act]; if (alt && a.r() < 0.45) a.clipWant = [alt[(a.r() * alt.length) | 0], ...opts]; a.turning = false; a.rate = 0.9 + a.r() * 0.2; a.mirror = a.r() < 0.5;
  }
  // --- di chuyển ---
  let want = 0;
  if (a.target && moving) {
    const dx = a.target.x - a.x, dz = a.target.z - a.z, d = Math.hypot(dx, dz);
    if (d > 0.3) {
      const tYaw = Math.atan2(dx, dz); let dy = tYaw - a.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      a.yaw += dy * Math.min(1, dt * (a.act === 'flee' ? 7 : 3));
      want = a.act === 'flee' ? S.run : S.walk * (0.85 + 0.3 * T.active);
      if (Math.abs(dy) > 1.2) want *= 0.3;                                 // quay gắt thì chậm lại, không trượt ngang
    } else a.target = null;
  }
  // về tới chỗ gác: bước tại chỗ xoay mặt ra ngoài rồi mới đứng / ngồi (không xoay trượt chân)
  if (a.post && !moving && a.act !== 'alert' && Math.hypot(a.post.x - a.x, a.post.z - a.z) < 0.9) {
    let dy = a.post.yaw - a.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    if (!a.turning && Math.abs(dy) > 0.35) { a.turning = true; a.clipWant = ['walk']; }
    if (a.turning) { a.yaw += Math.sign(dy) * Math.min(Math.abs(dy), dt * 1.1); if (Math.abs(dy) < 0.04) { a.turning = false; a.clipWant = CLIP[a.act]; } }
  }
  a.speed += (want - a.speed) * Math.min(1, dt * 4);
  if (a.speed > 0.02) {
    const nx = a.x + Math.sin(a.yaw) * a.speed * dt, nz = a.z + Math.cos(a.yaw) * a.speed * dt;
    if (!ctx.blocked || !ctx.blocked(nx, nz)) { a.x = nx; a.z = nz; } else { a.target = null; a.holdT = Math.min(a.holdT, 0.3); }
  }
  // xa nhà quá → lần chọn sau đi về
  if (Math.hypot(a.x - a.home.x, a.z - a.home.z) > S.home * 2.2 && a.act !== 'flee' && !moving) { a.bored = 1; a.holdT = Math.min(a.holdT, 0.5); }
  return changed;
}
