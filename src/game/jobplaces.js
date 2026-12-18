// ============================================================================
//  MỎ DÂN SỰ KHOÁNG SƠN (thuần — nền, vách, điểm tương tác; jobplaces3d.js dựng hình).
//  Dải nội thất phía Đông, cạnh mỏ khổ sai (prison.js) nhưng tách hẳn: thợ mỏ làm thuê lấy Văn, không phải tù.
//  Xuống mỏ bằng xe goòng ở Lò Rèn (interior-build › điểm 'job:cart'), về bằng xe goòng trong mỏ.
// ============================================================================
import { addPlatform, addSolidRect, addSolidOBB, addSolidCircle, addTall } from './obstacles.js';
import { setOpenSpots } from './rooms.js';
import { CMINE, ORE_NODES } from './guild-core.js';

export { CMINE, ORE_NODES };
export const CART = { x: CMINE.x - CMINE.w / 2 + 6, z: CMINE.z + CMINE.d / 2 - 6 };
export const BOSS = { x: CMINE.x + 6, z: CMINE.z + CMINE.d / 2 - 4 };

let done = false;
export function registerJobPlaces() {
  if (done) return; done = true;
  const b = CMINE;
  const solidBox = (x, z, hw, hd, top) => { addSolidOBB(x, z, hw, hd, 0); addTall(x, z, hw, hd, 0, top); };
  addPlatform(b.x, b.z, b.w, b.d, 0, 0);
  addSolidRect(b.x - b.w / 2, b.z - b.d / 2, b.x + b.w / 2, b.z - b.d / 2 + 0.6);
  addTall(b.x, b.z - b.d / 2 + 0.3, b.w / 2, 0.3, 0, 10);
  addSolidRect(b.x - b.w / 2, b.z + b.d / 2 - 0.6, b.x + b.w / 2, b.z + b.d / 2);
  addTall(b.x, b.z + b.d / 2 - 0.3, b.w / 2, 0.3, 0, 1.8);
  addSolidRect(b.x - b.w / 2, b.z - b.d / 2, b.x - b.w / 2 + 0.6, b.z + b.d / 2);
  addTall(b.x - b.w / 2 + 0.3, b.z, 0.3, b.d / 2, 0, 10);
  addSolidRect(b.x + b.w / 2 - 0.6, b.z - b.d / 2, b.x + b.w / 2, b.z + b.d / 2);
  addTall(b.x + b.w / 2 - 0.3, b.z, 0.3, b.d / 2, 0, 10);
  // lán đốc công (6 × 3 × 3,2 m, chóp 5 m), bàn sổ (2 × 1 m), giá cuốc, đống quặng, xe goòng (1,9 × 2,6 × 1,45 m)
  solidBox(BOSS.x, BOSS.z + 1.2, 3.0, 1.5, 5.0);
  solidBox(BOSS.x - 3.8, BOSS.z - 0.4, 1.0, 0.5, 0.9);
  solidBox(BOSS.x + 4.6, BOSS.z, 0.65, 0.28, 1.8);
  solidBox(BOSS.x - 7.2, BOSS.z + 2.25, 1.45, 0.95, 1.5);
  solidBox(CART.x, CART.z, 0.95, 1.3, 1.45);
  // 10 mạch quặng (tảng đá r = 1,4 × 1,1 = 1,54 m, cao 2,8 m)
  for (const o of ORE_NODES) { addSolidCircle(o.x, o.z, 1.54); addTall(o.x, o.z, 1.54, 1.54, 0, 2.8); }
  setOpenSpots(CMINE.key, [
    { id: 'boss', kind: 'job', name: 'Đốc công mỏ', verb: 'Gặp đốc công · vào ca / tan ca', x: BOSS.x, z: BOSS.z - 1.1, r: 2.4 },
    { id: 'cart', kind: 'job', name: 'Xe goòng về thành', verb: 'Lên xe goòng về Lò Rèn', x: CART.x + 2.6, z: CART.z, r: 2.4 },
    ...ORE_NODES.map((o) => ({ id: o.id, kind: 'job', ore: true, name: 'Mạch quặng', verb: 'Đào quặng', x: o.x, z: o.z + 2.2, r: 2.2 })),
  ]);
}
