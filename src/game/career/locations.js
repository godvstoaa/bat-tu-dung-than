import { CMINE } from '../jobplaces.js';
import { cityShops } from '../shops.js';
import { allHouses, isRemoved } from '../city4.js';
import { roomByKey, setRoomWorkArea } from '../rooms.js';
import { dockById } from '../boats.js';
import { heightAt } from '../terrain.js';
import { blockedByBuilding, platformTop } from '../obstacles.js';
import { DISTRICTS, guaById, toWorld } from '../batquai.js';

let locations = null;
const round = (n) => Math.round(n * 10) / 10;
function roomLocation(id, type, label) {
  const shops = cityShops().filter((s) => s.type === type);
  const chosen = shops.find((s) => s.inner) || shops.sort((a, b) => Math.hypot(a.house?.x || 0, a.house?.z || 0) - Math.hypot(b.house?.x || 0, b.house?.z || 0))[0];
  if (!chosen) throw new Error(`Chưa có phòng nghề ${type}`);
  const roomKey = `shop:${chosen.k}`, r = roomByKey(roomKey);
  setRoomWorkArea(roomKey, { owner: 'career', x: 0, z: 0, w: 9, d: 8 });
  return { id, x: r.origin.x, y: 0, z: r.origin.z, ry: 0, roomKey, label, standing: { x: r.origin.x, z: r.origin.z + Math.min(4, r.d / 2 - 2.2) } };
}
function openLocation(id, x, z, label, size = 9, avoid = []) {
  const houses = allHouses().filter((h) => !isRemoved(h.id) && Math.hypot(h.x - x, h.z - z) < 125);
  const insidePlot = (px, pz) => houses.some((h) => {
    const c = Math.cos(h.ry), s = Math.sin(h.ry), dx = px - h.x, dz = pz - h.z;
    return Math.abs(c * dx - s * dz) < h.w / 2 + 1.4 && Math.abs(s * dx + c * dz) < h.d / 2 + 1.4;
  });
  let best = null;
  for (let radius = 0; radius <= 90 && !best; radius += 4) {
    const count = radius ? 16 : 1;
    for (let i = 0; i < count; i++) {
      const px = round(x + Math.cos(i / count * Math.PI * 2) * radius), pz = round(z + Math.sin(i / count * Math.PI * 2) * radius);
      const base = platformTop(px, pz) ?? heightAt(px, pz);
      if (base < 0 || avoid.some((p) => Math.hypot(px - p.x, pz - p.z) < 18)) continue;
      let free = true;
      for (let dx = -size / 2; dx <= size / 2 && free; dx += 1.5) for (let dz = -3.3; dz <= 4.8; dz += 1.5) {
        const h = platformTop(px + dx, pz + dz) ?? heightAt(px + dx, pz + dz);
        if (h < 0 || Math.abs(h - base) > 0.4 || insidePlot(px + dx, pz + dz) || blockedByBuilding(px + dx, pz + dz)) { free = false; break; }
      }
      if (free) best = { id, x: px, y: base + 0.025, z: pz, ry: 0, label, standing: { x: px, z: pz + 3.8 } };
    }
  }
  if (!best) throw new Error(`Chưa tìm được sân trống cho ${label}`);
  return best;
}
export function careerLocations() {
  if (locations) return locations;
  const dock = dockById('river_nammon');
  const stageSpec = DISTRICTS.dui.buildings.find((b) => b.name === 'Ca Đài');
  const stagePoint = toWorld(guaById('dui'), stageSpec.u, stageSpec.v);
  const kitchen = { id: 'kitchen', x: CMINE.x - 9, y: 0.025, z: CMINE.z + 10, ry: 0, label: 'Bếp mỏ · Đại Hồ', standing: { x: CMINE.x - 9, z: CMINE.z + 14 } };
  const delivery = openLocation('delivery-start', dock.x + 13, dock.z - 10, 'Dịch trạm · Bến Nam Môn');
  const checkpoint = openLocation('delivery-checkpoint', delivery.x + 24, delivery.z - 10, 'Trạm nhận cơm', 9, [delivery]);
  const end = openLocation('delivery-end', delivery.x + 45, delivery.z - 18, 'Trạm nhận gốm và sổ', 9, [delivery, checkpoint]);
  const stage = openLocation('stage', stagePoint.x, stagePoint.z + 32, 'Sân tập Ca Đài', 10);
  locations = {
    kitchen,
    joinery: roomLocation('joinery', 'moc', 'Xưởng mộc · Chiếc ghế của khách'),
    delivery, 'delivery-start': delivery, 'delivery-checkpoint': checkpoint, 'delivery-end': end,
    scribe: roomLocation('scribe', 'thuhoa', 'Thư Họa Các · Bàn phục dựng'),
    stage,
    'stage-rear': { ...stage, id: 'stage-rear', label: 'Ca Đài · Hàng ghế cuối', standing: { x: stage.x, z: stage.z + 7.2 } },
    ledger: roomLocation('ledger', 'namon', 'Nha Môn · Bàn đối soát'),
  };
  return locations;
}
export function locationFor(quest, step = null) {
  const all = careerLocations();
  return all[step?.location] || all[quest?.family] || all.kitchen;
}
export function workbenchLocation(quest) { return careerLocations()[quest?.family] || careerLocations().kitchen; }
