// Đo bộ não thú (src/game/fauna/brain.js) — luật §3 mục 7: mô phỏng 10 phút, không cần trình duyệt.
//   node scripts/test-game-fauna.mjs   → in số đo + ĐẠT/KHÔNG ĐẠT từng ngưỡng (ngưỡng ghi ở docs/MESHY-CREDIT-2026-12-MANIFEST.md §7)
import { makeAnimal, step, blackboard, SPECIES } from '../src/game/fauna/brain.js';
const HERDS = [['dog', 3, 0, 0], ['cat', 2, 30, 0], ['buffalo', 3, 120, 40], ['horse', 3, -100, 60], ['deer', 5, 0, -300], ['rabbit', 5, 40, -320], ['fox', 2, -240, 48]];
const animals = [];
for (const [sp, n, x, z] of HERDS) for (let i = 0; i < n; i++) animals.push(makeAnimal(`${sp}#${i}`, sp, { x, z }));
const dt = 1 / 30, DUR = 600;
// người chơi: đi bộ giữa các đàn, cứ ~45 s chạy xộc vào một đàn (sự kiện đáng sợ)
const tour = HERDS.map((h) => ({ x: h[2] + 7, z: h[3] + 7 }));
let px = 0, pz = 20, leg = 0, linger = 0;
const sameSwitch = { pairs: 0, frames: 0 }, sameAct = { same: 0, tot: 0 };
let ms = 0, steps = 0;
const fleeBy = {}, nearBy = {};
for (let k = 0, t = 0; t < DUR; k++, t += dt) {
  // dừng xem mỗi đàn 20 s (đứng yên) rồi đi tiếp; giữa đường cứ ~45 s chạy 8 s
  const tgt = tour[leg % tour.length], sprint = (t % 45) < 8 && linger <= 0;
  const dx = tgt.x - px, dz = tgt.z - pz, d = Math.hypot(dx, dz);
  let sp = sprint ? 6 : 1.4;
  if (linger > 0) { linger -= dt; sp = 0; if (linger <= 0) leg++; }
  else if (d < 1) linger = 20; else { px += (dx / d) * sp * dt; pz += (dz / d) * sp * dt; }
  const bb = blackboard(animals), ctx = { t, px, pz, pSpeed: sp, blocked: null };
  const t0 = performance.now();
  const before = animals.map((a) => a.act);
  const ch = animals.map((a) => step(a, dt, ctx, bb));
  ms += performance.now() - t0; steps++;
  // cặp cùng đàn đổi việc CÙNG khung → dấu hiệu «cả dàn phản ứng cùng lúc»
  for (let i = 0; i < animals.length; i++) for (let j = i + 1; j < animals.length; j++) {
    const a = animals[i], b = animals[j]; if (a.species !== b.species || a.home.x !== b.home.x) continue;
    sameAct.tot++; if (a.act === b.act) sameAct.same++;
    if (ch[i] && ch[j] && a.act === b.act) sameSwitch.pairs++; // CÙNG chuyển sang một việc trong cùng khung (đổi khác việc cùng khung = trùng hợp, không tính)
  }
  sameSwitch.frames++;
  for (const a of animals) { const near = Math.hypot(px - a.x, pz - a.z) < 6; nearBy[a.species] = (nearBy[a.species] || 0) + (near ? dt : 0); if (a.act === 'flee') fleeBy[a.species] = (fleeBy[a.species] || 0) + dt; }
}
const ent = (o) => { const v = Object.values(o), s = v.reduce((x, y) => x + y, 0); return -v.reduce((h, c) => h + (c ? (c / s) * Math.log2(c / s) : 0), 0); };
const R = {};
for (const sp of Object.keys(SPECIES)) {
  const A = animals.filter((a) => a.species === sp), acts = {};
  for (const a of A) for (const [k, v] of Object.entries(a.stats.acts)) acts[k] = (acts[k] || 0) + v;
  const reac = A.flatMap((a) => a.stats.reactions), mean = reac.reduce((x, y) => x + y, 0) / (reac.length || 1);
  const sd = Math.sqrt(reac.reduce((x, y) => x + (y - mean) ** 2, 0) / (reac.length || 1));
  R[sp] = { n: A.length, decisions: A.reduce((x, a) => x + a.stats.decisions, 0), entropyBits: +ent(acts).toFixed(2), acts, reactions: reac.length, reactMedS: +[...reac].sort((a, b) => a - b)[reac.length >> 1]?.toFixed(2), reactSdS: +sd.toFixed(2), fleeSecPerAnimal: +((fleeBy[sp] || 0) / A.length).toFixed(1) };
}
const out = {
  species: R,
  sameSwitchPerMin: +(sameSwitch.pairs / (DUR / 60)).toFixed(2),
  sameActShare: +(sameAct.same / sameAct.tot).toFixed(3),
  msPerAnimalPerStep: +(ms / steps / animals.length).toFixed(4),
};
console.log(JSON.stringify(out, null, 1));
const checks = [
  ['mỗi loài có quyết định (cổng bộ não chạy thật)', Object.values(R).every((r) => r.decisions > 20)],
  ['entropy phân bố việc ≥ 1,5 bit mọi loài', Object.values(R).every((r) => r.entropyBits >= 1.5)],
  ['cặp cùng đàn cùng chuyển sang một việc trong cùng khung ≤ 1 / phút', out.sameSwitchPerMin <= 1],
  ['cặp cùng đàn làm cùng việc ≤ 50 % thời gian', out.sameActShare <= 0.5],
  ['độ trễ phản ứng trải ra (sd ≥ 0,1 s) ở loài có phản ứng', Object.values(R).filter((r) => r.reactions > 5).every((r) => r.reactSdS >= 0.1)],
  ['tính cách trái ngược: hươu bỏ chạy ≥ 3× trâu', (R.deer.fleeSecPerAnimal) >= 3 * Math.max(0.5, R.buffalo.fleeSecPerAnimal)],
  ['chó có lại gần người (approach > 0)', (R.dog.acts.approach || 0) > 0],
  ['chi phí ≤ 0,03 ms / con / bước', out.msPerAnimalPerStep <= 0.03],
];
let bad = 0; for (const [n, ok] of checks) { console.log(`${ok ? 'ĐẠT ' : 'KHÔNG ĐẠT'}  ${n}`); if (!ok) bad++; }
process.exit(bad ? 1 : 0);
