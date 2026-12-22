// ============================================================================
//  QUANG HỌC › BẬC CHI TIẾT CHO CÔNG TRÌNH LỚN
//
//  assets.js chỉ lên bản chi tiết khi người chơi cách TÂM công trình dưới 90 m × 1,5 (trần đặt cho sân Sơn Môn). Cung trời rộng 240 m vì thế
//  gần như luôn hiện bản .vc 9 nghìn tam giác tô màu đỉnh: khối đá xanh low-poly đập ngay vào mắt khi vừa lên đảo.
//  Ở đây: công trình cỡ v ≥ 60 m được thêm một bậc từ bản gốc (~80 nghìn tam giác, ảnh 1024), hiện trong 2,1 × v, nhả khi ra ngoài 3,2 × v.
// ============================================================================
import { loadModel, warmObject } from '../assets.js';
import { isInstalled } from './chunks.js';

const L = []; export const lodStats = { n: 0, on: 0, loads: 0, drops: 0 };
/** landmarks.js gọi sau khi đặt một công trình; lod: THREE.LOD của assets.js, v: cỡ đích (m). */
export function bigLod(lod, id, v) { if (!isInstalled() || !lod?.isLOD || !(v >= 60) || L.some((e) => e.lod === lod)) return; L.push({ lod, id, v, st: 0, far: lod.levels.map((l) => [l.object, l.distance]) }); lodStats.n = L.length; }
let tick = 0;
export function tickBigLods(x, y, z, dt) {
  if ((tick -= dt) > 0) return; tick = 0.7; if (L.some((e) => e.st === 1)) return; // mỗi lúc một công trình
  let best = null, bd = 1e9;
  for (const e of L) {
    if (!e.lod.parent) continue; const p = e.lod.position, dy = Math.max(0, Math.abs(p.y - y) - e.v), d = Math.hypot(p.x - x, p.z - z, dy * 2);
    if (e.st === 0 && d < e.v * 2.1 && d < bd) { bd = d; best = e; }
    if (e.st === 2 && d > e.v * 3.2) { const i = e.lod.levels.findIndex((l) => l.object === e.obj); if (i >= 0) { e.lod.levels.splice(i, 1); e.lod.remove(e.obj); } for (const l of e.lod.levels) { const f = e.far.find((q) => q[0] === l.object); if (f) l.distance = f[1]; } e.st = 0; e.obj = null; lodStats.on--; lodStats.drops++; }
  }
  if (!best) return; const e = best; e.st = 1;
  (async () => {
    const g = (await loadModel(`${e.id}.bk`)) || (await loadModel(e.id)); if (!g) { e.st = 3; return; }
    const o = g.scene.clone(true); o.userData.tier = 'qh'; o.traverse((m) => { if (m.isMesh) { m.castShadow = false; m.receiveShadow = true; } }); // bóng của công trình lớn đã có trong trường cao độ
    await warmObject(o); if (!e.lod.parent) { e.st = 0; return; }
    const top = e.v * 2.2; for (const l of e.lod.levels) if (l.object.userData.tier !== 'near') l.distance = Math.max(l.distance, l.object.userData.vc2 ? top * 1.6 : top);
    e.lod.addLevel(o, e.lod.levels.some((l) => l.object.userData.tier === 'near') ? 90 : 0, 0.05); e.lod.levels.sort((a, b) => a.distance - b.distance); e.obj = o; e.st = 2; lodStats.on++; lodStats.loads++;
  })().catch(() => { e.st = 3; });
}
