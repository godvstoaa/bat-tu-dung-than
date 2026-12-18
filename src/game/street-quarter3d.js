// Shared procedural AAA PBR kiosk kit. Batched InstancedMesh draws per occupied citydress cell
// (stone plinth, plank timber frame, lacquer trim/goods, yin-yang tile roof, warm glowing silk lanterns)
// plus 2 registered street_stool seats flanking tea/snack/leisure kiosks (clear of stand & access lanes).
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { addSolidCircle, addSolidOBB, addTall } from './obstacles.js';
import { addGlow, addLight } from './lights.js';
import { registerSingleSeat } from './seating.js';
import { roomByKey, setOpenSpots, setRoomExtraSpots } from './rooms.js';
import { archMats, boxUV, SPAN, tiled } from './archcity/mats.js';
import { dressHash, KIOSK, planStreetQuarters } from './street-quarter-plan.js';

const OWNER = 'street-quarter';
const TRADE = {
  moc: '#ad895c', gom: '#a86e52', den: '#c4523c', thuhoa: '#5f8296', hoavien: '#728c5c',
  phongthuy: '#5c8f7b', huong: '#a66570', tratrang: '#7f9b62', duoc: '#5e967a', loren: '#7d7a80',
  tralau: '#9c6e3c', tuu: '#b04838',
};
const STOOL_TRADES = new Set(['tratrang', 'hoavien', 'duoc', 'tralau', 'tuu']);
const TONES = [0.93, 0.98, 1.03, 1.08];
let KIT = null;

function prep(geo, { span = 1, roof = false, color = null } = {}) {
  const g = boxUV(geo, { roof, span });
  for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') g.deleteAttribute(k);
  if (color != null) {
    const c = new THREE.Color(color);
    const n = g.attributes.position.count;
    const arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) c.toArray(arr, i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  }
  return g;
}

function mergeBucket(list) {
  const out = mergeGeometries(list, false);
  for (const g of list) g.dispose();
  if (out) out.computeBoundingSphere();
  return out;
}

function kit() {
  if (KIT) return KIT;
  const { hw, hd, height, solidHw, solidHd, solidZ } = KIOSK;
  const stoneParts = [], timberParts = [], accentParts = [], roofParts = [], glowParts = [];

  const pushBox = (bucket, w, h, d, x, y, z, { span = 1, roof = false, color = null, rx = 0, ry = 0, rz = 0 } = {}) => {
    const g = new THREE.BoxGeometry(w, h, d);
    if (rx) g.rotateX(rx);
    if (ry) g.rotateY(ry);
    if (rz) g.rotateZ(rz);
    g.translate(x, y, z);
    bucket.push(prep(g, { span, roof, color }));
  };
  const pushCyl = (bucket, rt, rb, h, seg, x, y, z, { span = 1, color = null, rx = 0, rz = 0 } = {}) => {
    const g = new THREE.CylinderGeometry(rt, rb, h, seg);
    if (rx) g.rotateX(rx);
    if (rz) g.rotateZ(rz);
    g.translate(x, y, z);
    bucket.push(prep(g, { span, color }));
  };

  // 1) Stone plinth & carved front column foot pads (grounded at y = 0, strictly inside solid OBB)
  pushBox(stoneParts, 2 * solidHw, 0.14, 2 * solidHd, 0, 0.07, solidZ, { span: SPAN.stone });
  pushBox(stoneParts, 2 * solidHw - 0.1, 0.05, 2 * solidHd - 0.08, 0, 0.165, solidZ, { span: SPAN.stone });
  for (const side of [-1, 1]) {
    pushBox(stoneParts, 0.30, 0.19, 0.30, side * 0.94, 0.095, 0.24, { span: SPAN.stone });
    pushBox(stoneParts, 0.24, 0.06, 0.24, side * 0.94, 0.22, 0.24, { span: SPAN.stone });
    pushBox(stoneParts, 0.28, 0.18, 0.30, side * 0.94, 0.09, -0.58, { span: SPAN.stone });
  }

  // 2) Timber frame, recessed panelled counter, back wall, eaves beams & brackets (archcity plank PBR)
  const darkWood = '#68442a', warmWood = '#b88852', midWood = '#8c623d', brass = '#cfa35a';
  // Recessed counter body + bevelled counter slab + lower kick-rail
  pushBox(timberParts, 1.90, 0.78, 0.48, 0, 0.56, 0.05, { span: SPAN.plank, color: darkWood });
  pushBox(timberParts, 1.66, 0.09, 0.08, 0, 0.24, 0.31, { span: SPAN.plank, color: warmWood });
  pushBox(timberParts, 1.66, 0.07, 0.07, 0, 0.84, 0.31, { span: SPAN.plank, color: warmWood });
  for (const sx of [-0.54, 0, 0.54]) {
    pushBox(timberParts, 0.06, 0.54, 0.05, sx, 0.54, 0.30, { span: SPAN.plank, color: warmWood });
  }
  pushBox(timberParts, 2.08, 0.08, 0.64, 0, 0.97, 0.08, { span: SPAN.plank, color: warmWood });
  pushBox(timberParts, 2.02, 0.04, 0.58, 0, 0.92, 0.07, { span: SPAN.plank, color: darkWood });
  // Panelled timber back wall + interior display shelf
  pushBox(timberParts, 1.98, 1.92, 0.14, 0, 1.14, -0.68, { span: SPAN.plank, color: midWood });
  pushBox(timberParts, 1.76, 0.07, 0.28, 0, 1.44, -0.49, { span: SPAN.plank, color: warmWood });
  pushBox(timberParts, 1.76, 0.06, 0.24, 0, 1.82, -0.51, { span: SPAN.plank, color: warmWood });
  // Corner pilasters, front posts, knee braces (雀替), eaves frame & lantern caps
  for (const side of [-1, 1]) {
    const x = side * 0.94;
    pushBox(timberParts, 0.20, 2.06, 0.48, x, 1.19, -0.32, { span: SPAN.plank, color: darkWood });
    pushBox(timberParts, 0.16, 1.98, 0.16, x, 1.24, 0.24, { span: SPAN.plank, color: warmWood });
    pushBox(timberParts, 0.08, 0.66, 0.08, side * 0.74, 0.54, 0.31, { span: SPAN.plank, color: warmWood });
    // Decorative knee braces under front lintel
    pushBox(timberParts, 0.28, 0.14, 0.10, x - side * 0.18, 2.06, 0.24, { span: SPAN.plank, color: darkWood });
    // Hanging lantern timber frame (top cap, base collar, tassel stem)
    const lx = side * 0.86, lz = 0.46;
    pushCyl(timberParts, 0.012, 0.012, 0.14, 5, lx, 2.21, lz, { span: 0.5, color: brass });
    pushCyl(timberParts, 0.08, 0.135, 0.055, 6, lx, 2.13, lz, { span: 0.5, color: darkWood });
    pushCyl(timberParts, 0.10, 0.07, 0.045, 6, lx, 1.85, lz, { span: 0.5, color: darkWood });
  }
  pushBox(timberParts, 2.12, 0.18, 1.06, 0, 2.24, -0.14, { span: SPAN.plank, color: darkWood });
  pushBox(timberParts, 2.16, 0.09, 0.12, 0, 2.18, 0.42, { span: SPAN.plank, color: warmWood });
  // Wooden display tray + stacked crate on counter
  pushBox(timberParts, 0.54, 0.05, 0.36, -0.54, 1.035, 0.12, { span: SPAN.plank, color: brass });
  pushBox(timberParts, 0.44, 0.04, 0.30, 0.50, 1.03, 0.12, { span: SPAN.plank, color: darkWood });

  // 3) Lacquer trade fascia signboard, trim bands & multi-item display goods (tinted subtly by trade via instanceColor)
  pushBox(accentParts, 1.18, 0.30, 0.08, 0, 2.04, 0.35, { span: SPAN.lacquer, color: '#8e3828' });
  pushBox(accentParts, 1.22, 0.04, 0.10, 0, 2.19, 0.35, { span: SPAN.lacquer, color: '#e2bd72' });
  pushBox(accentParts, 1.22, 0.04, 0.10, 0, 1.89, 0.35, { span: SPAN.lacquer, color: '#e2bd72' });
  pushBox(accentParts, 0.90, 0.06, 0.025, 0, 2.04, 0.402, { span: SPAN.lacquer, color: '#f0ce82' });
  // Counter cloth runner & front fascia valance
  pushBox(accentParts, 1.62, 0.22, 0.03, 0, 0.72, 0.315, { span: SPAN.lacquer, color: '#c49862' });
  // Ceramic tea/apothecary jars of varied heights on counter & shelf (cylinders with necks/lids, NOT single boxes!)
  pushCyl(accentParts, 0.095, 0.115, 0.22, 8, -0.64, 1.16, 0.10, { span: 0.5, color: '#6b9a84' });
  pushCyl(accentParts, 0.065, 0.085, 0.05, 8, -0.64, 1.29, 0.10, { span: 0.5, color: '#d8b46c' });
  pushCyl(accentParts, 0.08, 0.095, 0.17, 8, -0.42, 1.135, 0.14, { span: 0.5, color: '#b45a3c' });
  pushCyl(accentParts, 0.055, 0.07, 0.04, 8, -0.42, 1.24, 0.14, { span: 0.5, color: '#e5d4b0' });
  // Woven display basket + folded cloth bolts + lacquer gift boxes on right counter
  pushCyl(accentParts, 0.17, 0.12, 0.14, 8, 0.04, 1.08, 0.11, { span: 0.5, color: '#c8a264' });
  pushCyl(accentParts, 0.14, 0.15, 0.06, 8, 0.04, 1.16, 0.11, { span: 0.5, color: '#7d9858' });
  pushCyl(accentParts, 0.065, 0.065, 0.34, 8, 0.44, 1.11, 0.12, { span: 0.5, color: '#c2523c', rz: Math.PI / 2 });
  pushCyl(accentParts, 0.062, 0.062, 0.34, 8, 0.52, 1.19, 0.09, { span: 0.5, color: '#4d7396', rz: Math.PI / 2 });
  pushBox(accentParts, 0.22, 0.14, 0.20, 0.72, 1.12, 0.11, { span: 0.5, color: '#d4b88c' });
  // Back shelf jars & scrolls (depth and silhouette at eye level)
  for (let i = -2; i <= 2; i++) {
    const sx = i * 0.31;
    const hJar = 0.18 + (Math.abs(i) % 2) * 0.07;
    pushCyl(accentParts, 0.075, 0.09, hJar, 7, sx, 1.48 + hJar / 2, -0.49, {
      span: 0.5,
      color: ['#7a9c84', '#c26c48', '#d4b26e', '#5d7b92', '#a85a62'][i + 2],
    });
  }
  // Crimson lantern tassels
  for (const side of [-1, 1]) {
    pushCyl(accentParts, 0.018, 0.032, 0.12, 5, side * 0.86, 1.77, 0.46, { span: 0.4, color: '#b83226' });
  }

  // 4) Pitched Yin-Yang Tile Roof (archcity tile PBR with raised 3D tile ribs & crowned ridge, strictly inside hw/hd/height)
  for (const side of [-1, 1]) {
    pushBox(roofParts, 2 * hw, 0.085, 0.80, 0, 2.45, side * 0.38, { span: SPAN.tile, roof: true, rx: side * 0.31 });
    pushBox(roofParts, 2 * hw + 0.02, 0.09, 0.09, 0, 2.33, side * (hd - 0.05), { span: SPAN.tile, roof: true });
    // Raised 3D tile ribs running down the roof slope
    const nRibs = 7;
    for (let r = 0; r < nRibs; r++) {
      const rxPos = -hw + 0.14 + (r / (nRibs - 1)) * (2 * hw - 0.28);
      pushBox(roofParts, 0.055, 0.045, 0.80, rxPos, 2.495, side * 0.38, { span: SPAN.tile, roof: true, rx: side * 0.31 });
    }
  }
  pushBox(roofParts, 2 * hw, 0.12, 0.15, 0, height - 0.06, 0, { span: SPAN.tile, roof: true });
  for (const sx of [-1, 1]) {
    pushBox(roofParts, 0.11, 0.16, 0.17, sx * (hw - 0.055), height - 0.04, 0, { span: SPAN.tile, roof: true });
  }

  // 5) Twin Warm Glowing Silk Lantern Cores (emissive glow wired into lights.js addGlow!)
  for (const side of [-1, 1]) {
    pushCyl(glowParts, 0.115, 0.105, 0.24, 6, side * 0.86, 1.99, 0.46, { span: 0.5 });
  }

  const arch = archMats();
  const timberMat = tiled('plank', '#ffffff', { rough: 0.90, bump: 0.85 });
  timberMat.vertexColors = true;
  const accentMat = tiled('lacquer', '#ffffff', { rough: 0.62, bump: 0.72 });
  accentMat.vertexColors = true;
  const roofMat = tiled('tile', '#6d777d', { rough: 0.86, bump: 1.0, side: THREE.DoubleSide });
  const glowMat = new THREE.MeshStandardMaterial({
    color: '#ffe5a8',
    emissive: '#ffaa4a',
    emissiveIntensity: 0.55,
    roughness: 0.55,
  });
  addGlow(glowMat, { base: 0.45, night: 2.5, color: '#ffae4e' });

  KIT = {
    parts: [
      { name: 'street-quarter:stone', geo: mergeBucket(stoneParts), mat: arch.stone, tinted: false },
      { name: 'street-quarter:timber', geo: mergeBucket(timberParts), mat: timberMat, tinted: false },
      { name: 'street-quarter:accent', geo: mergeBucket(accentParts), mat: accentMat, tinted: true },
      { name: 'street-quarter:roof', geo: mergeBucket(roofParts), mat: roofMat, tinted: false },
      { name: 'street-quarter:glow', geo: mergeBucket(glowParts), mat: glowMat, tinted: false },
    ],
  };
  return KIT;
}

let byCell = null;
/** Aggregate once per existing shop, never per streamed cell. Published records are the ones rendered. */
export function registerStreetQuarters() {
  if (byCell) return byCell;
  const parents = new Map(), cells = new Map();
  for (const k of planStreetQuarters().kiosks) {
    let spots = parents.get(k.shopKey);
    if (!spots) {
      const room = roomByKey(k.shopKey);
      if (room?.kind !== 'shop' || !room.shop) throw new Error(`Missing shop for kiosk ${k.id}: ${k.shopKey}`);
      parents.set(k.shopKey, (spots = []));
    }
    spots.push({
      id: k.id, kind: 'owner', name: `Sạp · ${k.shopName}`, verb: `Xem hàng · ${k.shopName}`,
      ...k.stand, floorY: k.y, r: KIOSK.radius,
    });
    const sx = k.x + Math.sin(k.ry) * KIOSK.solidZ, sz = k.z + Math.cos(k.ry) * KIOSK.solidZ;
    addSolidOBB(sx, sz, KIOSK.solidHw, KIOSK.solidHd, k.ry);
    addTall(sx, sz, KIOSK.solidHw, KIOSK.solidHd, k.ry, k.y + KIOSK.height);
    if (!cells.has(k.cell)) cells.set(k.cell, []);
    cells.get(k.cell).push(k);
  }
  for (const [key, spots] of parents) {
    setOpenSpots(key, spots);
    // stationById uses roomSpots(), whose base switches to the indoor list when a shop is built.
    // An extra owner preserves outdoor IDs without replacing or rebuilding real indoor stations.
    setRoomExtraSpots(key, OWNER, spots);
  }
  byCell = cells;
  return cells;
}

/** `side` is true only on the first citydress build of this cell; shared kit survives drop/rebuild. */
export function buildStreetQuarterCell(near, kiosks, side, opts = {}) {
  if (!kiosks?.length) return;
  const { parts } = kit();
  const transform = new THREE.Matrix4(), color = new THREE.Color(), white = new THREE.Color('#ffffff');
  const meshes = [];
  for (const part of parts) {
    const mesh = new THREE.InstancedMesh(part.geo, part.mat, kiosks.length);
    mesh.name = part.name;
    mesh.receiveShadow = true;
    for (let i = 0; i < kiosks.length; i++) {
      const k = kiosks[i];
      transform.makeRotationY(k.ry).setPosition(k.x, k.y, k.z);
      mesh.setMatrixAt(i, transform);
      if (part.tinted) {
        mesh.setColorAt(i, color.set(TRADE[k.trade] || '#ae946f').lerp(white, 0.52).multiplyScalar(TONES[k.finish]));
      }
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
    near.add(mesh);
    meshes.push(mesh);
  }

  const solidC = opts.solidC || ((x, z, r) => (side ? addSolidCircle(x, z, r) : undefined));
  const tallAt = opts.tallAt || ((x, z, hw, hd, ry, top) => (side ? addTall(x, z, hw, hd, ry, top) : undefined));
  const lightAt = opts.lightAt || ((x, y, z, o) => (side ? addLight(x, y, z, o) : null));
  const canPlace = opts.canPlace || (() => true);
  const markPlaced = opts.markPlaced || (() => {});
  const addStreetProp = opts.addStreetProp || null;

  let stoolIdx = 0;
  for (let i = 0; i < kiosks.length; i++) {
    const k = kiosks[i];
    const cellId = opts.cellId || k.cell;
    const c = Math.cos(k.ry), s = Math.sin(k.ry);
    if (side && !byCell) {
      const x = k.x + s * KIOSK.solidZ, z = k.z + c * KIOSK.solidZ;
      addSolidOBB(x, z, KIOSK.solidHw, KIOSK.solidHd, k.ry);
      addTall(x, z, KIOSK.solidHw, KIOSK.solidHd, k.ry, k.y + KIOSK.height);
    }
    if (side && k.finish === 0) {
      lightAt(k.x + s * 0.45, k.y + 2.05, k.z + c * 0.45, { color: '#ffa84e', power: 0.85 });
    }
    // Place & register 2 street_stool seats flanking tea/snack/leisure kiosks (clear of stand & access lanes!)
    if (STOOL_TRADES.has(k.trade)) {
      for (const sideSign of [-1, 1]) {
        const lx = sideSign * (KIOSK.hw + 0.40); // ±1.55 m from kiosk center: clear of body (±1.15) & stand/access (±0.75)
        const lz = 0.36;                         // aligned beside front counter, well behind stand (z = 1.4)
        const sx = k.x + c * lx + s * lz;
        const sz = k.z - s * lx + c * lz;
        const sy = k.y;
        if (!canPlace(sx, sz, 0.26)) continue;
        const h = dressHash(`${k.id}:st:${sideSign}`);
        const variant = k.trade === 'tratrang' || k.trade === 'tralau'
          ? ((h & 1) ? 0 : 2)
          : (k.trade === 'hoavien' ? ((h & 1) ? 2 : 1) : ((h & 1) ? 0 : 1));
        const facing = k.ry - sideSign * 0.35;
        const label = variant === 0 ? 'Đôn gỗ' : (variant === 1 ? 'Đôn đá' : 'Đôn gốm');
        const idx = stoolIdx++;
        registerSingleSeat({
          id: `cell:${cellId}:ks${idx}`,
          label,
          pose: 'chair',
          seatY: 0.45,
          x: sx,
          y: sy,
          z: sz,
          facing,
          standOffset: 0.78,
          scope: `cell:${cellId}`,
          mmoKey: `ks_${cellId}_${idx}`,
        });
        solidC(sx, sz, 0.24);
        tallAt(sx, sz, 0.24, 0.24, facing, sy + 0.46);
        markPlaced(sx, sz, 0.55);
        if (addStreetProp) addStreetProp(`street_stool_${variant}`, sx, sy, sz, facing, true);
      }
    }
  }
  return meshes[0];
}
