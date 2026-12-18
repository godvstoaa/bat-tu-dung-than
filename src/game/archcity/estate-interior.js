import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { archMats, boxUV, SPAN } from './mats.js';
import { addLight, LIGHTS } from '../lights.js';

const EPS = 1e-5;
const UP = new THREE.Vector3(0, 1, 0);
const FIXTURE_RE = /^estate_(portal|baluster|trim)_(.+)$/i;
const FIXTURE_CACHE = new WeakMap();
const round = (n) => Math.round(n * 1e5) / 1e5;
const finite = (n, fallback = 0) => Number.isFinite(Number(n)) ? Number(n) : fallback;
const positive = (n, fallback = 0.01) => { const v = Number(n); return Number.isFinite(v) && v > EPS ? v : fallback; };

function styleInfo(m, building) {
  const style = String(m?.style || m?.layout?.style || m?.id || building?.style || '').toLowerCase();
  const S = m?.S || m?.layout?.S || m?.styleData || {};
  const fam = String(S.fam || m?.fam || '').toLowerCase();
  let family = fam;
  if (!family) {
    if (style === 'tudor' || S.timber) family = 'tudor';
    else if (style === 'mughal' || style.startsWith('thien_')) family = 'mughal';
    else if (['kinh', 'toigian', 'nhietdoi'].includes(style)) family = 'modern';
    else if (['cungdinh', 'giangnam', 'hanok', 'hue', 'nhavuon', 'nhatban', 'thai', 'bali'].includes(style)) family = 'asian';
    else family = 'western';
  }
  if (style === 'tudor' || S.timber) family = 'tudor';
  if (style === 'mughal') family = 'mughal';
  return { style, family, S };
}

function levelPalette(info, level) {
  const n = ((Math.trunc(finite(level)) % 3) + 3) % 3;
  const walls = info.S.wall;
  if (info.family === 'tudor') return {
    floor: ['#765337', '#68472e', '#805d3d'][n], beam: ['#4b2e20', '#573624', '#42291e'][n],
    trim: ['#3d271c', '#4b3022', '#38251d'][n], stone: ['#a59a84', '#b2a58d', '#968d7d'][n],
    wall: '#e2d8c2', floorKind: 'plank', beamKind: 'plank', wallKind: 'plaster', trimKind: 'plank',
  };
  if (info.family === 'modern') return {
    floor: ['#b8b5aa', '#a9afb1', '#c6c2b8'][n], beam: ['#44484a', '#51565a', '#3c4245'][n],
    trim: ['#555b5d', '#6b7070', '#464b4e'][n], stone: ['#73797b', '#888985', '#6d7375'][n],
    wall: walls || ['#e4e3dc', '#d9dedc', '#ecebe5'][n], floorKind: 'marble', beamKind: 'stone',
    wallKind: 'plaster', trimKind: 'stone',
  };
  if (info.family === 'mughal') return {
    floor: ['#e2d9c6', '#ece6d8', '#d9d1c1'][n], beam: ['#873f30', '#9a4d38', '#71352b'][n],
    trim: ['#bd9860', '#c6a46a', '#aa8053'][n], stone: ['#bd7657', '#c58464', '#aa674f'][n],
    wall: walls || '#eee8dc', floorKind: 'marble', beamKind: 'plank', wallKind: 'plaster', trimKind: 'marble',
  };
  if (info.family === 'asian') {
    const jap = ['nhatban', 'hanok', 'bali'].includes(info.style);
    return {
      floor: jap ? ['#876b4d', '#795f45', '#927654'][n] : ['#88775d', '#786c58', '#99836a'][n],
      beam: jap ? ['#493528', '#3e3026', '#59402d'][n] : ['#672b20', '#7b3425', '#56261f'][n],
      trim: jap ? ['#443126', '#4d3829', '#392a23'][n] : ['#a53d2c', '#b94a32', '#913426'][n],
      stone: ['#c1b7a3', '#b5ae9f', '#c9bfaa'][n], wall: walls || (jap ? '#e6dfcf' : '#e1d6c2'),
      floorKind: jap ? 'plank' : 'stone', beamKind: 'plank', wallKind: 'plaster', trimKind: jap ? 'plank' : 'lacquer',
    };
  }
  const western = {
    palladian: { floor: '#e7e0d2', beam: '#6b5139', trim: '#f0eadb', stone: '#cbbf9f', wall: '#eee4cf' },
    chateau: { floor: '#ddd5c5', beam: '#55483a', trim: '#ece5d6', stone: '#bdb39a', wall: '#e7e0d1' },
    phap: { floor: '#e2ddd2', beam: '#633f2a', trim: '#f1e8d4', stone: '#b9b2a2', wall: '#ead7ad' },
    tuscan: { floor: '#bf9e70', beam: '#61452e', trim: '#d7be92', stone: '#bca982', wall: '#e5c995' },
    diatrunghai: { floor: '#d6cbb8', beam: '#76513a', trim: '#e9dfcc', stone: '#c6b69c', wall: '#f0e4d2' },
  }[info.style];
  const palette = western || { floor: '#e6dfd0', beam: '#604532', trim: '#c7b99d', stone: '#c5bda9', wall: walls || '#e9e2d3' };
  const variation = n === 1 ? 0.96 : n === 2 ? 1.035 : 1;
  const shade = (color, factor) => `#${new THREE.Color(color).multiplyScalar(factor).getHexString()}`;
  return {
    ...palette,
    floor: shade(palette.floor, variation), beam: shade(palette.beam, n === 1 ? 1.06 : n === 2 ? 0.94 : 1),
    trim: shade(palette.trim, variation), stone: shade(palette.stone, n === 1 ? 0.97 : n === 2 ? 1.04 : 1),
    wall: walls || palette.wall, floorKind: 'marble', beamKind: 'plank', wallKind: 'plaster', trimKind: 'marble',
  };
}

function makeMaterials(info, floor, owned, familyIdx) {
  const A = archMats();
  const p = levelPalette(info, floor.i);
  const bases = { plank: A.plank, marble: A.marble, stone: A.stone, plaster: A.plasterWhite, lacquer: A.col };
  const tinted = (kind, color) => {
    const mat = bases[kind].clone();
    mat.color.set(color);
    owned.add(mat);
    return mat;
  };
  const rugPalette = familyIdx === 2
    ? { field: '#cfc5b0', border: '#3c4146', borderRough: 0.68, borderMetal: 0.08 }
    : familyIdx === 1
      ? {
        field: (info.family === 'mughal' || info.family === 'tudor' || info.style === 'tuscan') ? '#5f2a2a' : '#2b3c54',
        border: '#d7c496', borderRough: 0.58, borderMetal: 0.14,
      }
      : { field: '#6e2124', border: '#c99b44', borderRough: 0.50, borderMetal: 0.28 };
  const rug = A.plasterWhite.clone();
  rug.color.set(rugPalette.field);
  rug.roughness = 0.94;
  rug.metalness = 0.02;
  rug.normalScale.set(0.35, 0.35);
  rug.polygonOffset = true;
  rug.polygonOffsetFactor = -1;
  rug.polygonOffsetUnits = -1;
  owned.add(rug);
  const rugBorder = A.marble.clone();
  rugBorder.color.set(rugPalette.border);
  rugBorder.roughness = rugPalette.borderRough;
  rugBorder.metalness = rugPalette.borderMetal;
  rugBorder.normalScale.set(0.22, 0.22);
  rugBorder.polygonOffset = true;
  rugBorder.polygonOffsetFactor = -2;
  rugBorder.polygonOffsetUnits = -2;
  owned.add(rugBorder);
  return {
    floor: tinted(p.floorKind, p.floor), wall: tinted(p.wallKind, p.wall),
    beam: tinted(p.beamKind, p.beam), trim: tinted(p.trimKind, p.trim),
    stone: tinted('stone', p.stone), marker: tinted('marble', p.trim),
    rug, rugBorder,
  };
}

function uvGeometry(geometry, material) {
  const span = SPAN[material?.userData?.tiled] || 1;
  const out = boxUV(geometry, { span });
  if (out !== geometry) geometry.dispose();
  return out;
}

function pushGeometry(buckets, material, geometry) {
  if (!buckets.has(material)) buckets.set(material, []);
  buckets.get(material).push(uvGeometry(geometry, material));
}

function finishBuckets(parent, buckets, ownedGeometries, name, floorId, noShadowMats = null) {
  for (const [material, parts] of buckets) {
    if (!parts.length) continue;
    const merged = parts.length === 1 ? parts[0] : mergeGeometries(parts, false);
    for (const part of parts) if (part !== merged) part.dispose();
    if (!merged) continue;
    ownedGeometries.add(merged);
    const mesh = new THREE.Mesh(merged, material);
    mesh.name = name;
    mesh.userData.floorIndex = floorId;
    mesh.castShadow = !(noShadowMats?.has(material));
    mesh.receiveShadow = true;
    parent.add(mesh);
  }
}

function addBox(buckets, material, w, h, d, x, y, z, yaw = 0) {
  if (!(w > EPS && h > EPS && d > EPS)) return;
  const geometry = new THREE.BoxGeometry(w, h, d);
  if (yaw) geometry.rotateY(yaw);
  geometry.translate(x, y, z);
  pushGeometry(buckets, material, geometry);
}

function addOrientedBeam(buckets, material, a, b, width = 0.1, depth = width) {
  const from = new THREE.Vector3(finite(a?.x), finite(a?.y), finite(a?.z));
  const to = new THREE.Vector3(finite(b?.x), finite(b?.y), finite(b?.z));
  const delta = new THREE.Vector3().subVectors(to, from);
  const length = delta.length();
  if (length < EPS) return;
  const geometry = new THREE.BoxGeometry(width, length, depth);
  geometry.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, delta.multiplyScalar(1 / length)));
  geometry.translate((from.x + to.x) / 2, (from.y + to.y) / 2, (from.z + to.z) / 2);
  pushGeometry(buckets, material, geometry);
}

function rectOfSlab(slab) {
  const x = finite(slab?.x), z = finite(slab?.z), w = positive(slab?.w), d = positive(slab?.d);
  return { x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2 };
}

function stairSegments(stair) {
  const runs = Array.isArray(stair?.runs) ? stair.runs : [];
  if (!runs.length) return [stair || {}];
  const { steps, landings, rails, runs: _runs, ...base } = stair;
  return runs.map((run, index) => {
    const data = Array.isArray(run) ? { steps: run } : (run || {});
    return {
      ...base,
      ...data,
      ...(index === 0 && !data.steps && Array.isArray(steps) ? { steps } : {}),
      ...(index === 0 && !data.landings && Array.isArray(landings) ? { landings } : {}),
      ...(index === 0 && !data.rails && Array.isArray(rails) ? { rails } : {}),
      from: data.from ?? stair.from,
      to: data.to ?? stair.to,
      acrossZ: data.acrossZ ?? stair.acrossZ,
    };
  });
}

function stairLevels(stair, floorAt) {
  const runs = stairSegments(stair);
  return runs.map((run) => ({
    run,
    from: floorAt(run.from ?? stair?.from),
    to: floorAt(run.to ?? stair?.to),
  }));
}

function rectOfOpening(hole) {
  if (!hole || !Number.isFinite(Number(hole.w)) || !Number.isFinite(Number(hole.d))) return null;
  const x = finite(hole.x), z = finite(hole.z), w = positive(hole.w), d = positive(hole.d);
  return { x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2 };
}

function rectOfParts(parts) {
  if (!parts.length) return null;
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const part of parts) {
    const x = finite(part.x), z = finite(part.z), w = positive(part.w), d = positive(part.d);
    x0 = Math.min(x0, x - w / 2); x1 = Math.max(x1, x + w / 2);
    z0 = Math.min(z0, z - d / 2); z1 = Math.max(z1, z + d / 2);
  }
  return { x0, x1, z0, z1 };
}

function openingsForRun(run) {
  const explicit = [rectOfOpening(run?.hole), ...(Array.isArray(run?.holes) ? run.holes.map(rectOfOpening) : [])].filter(Boolean);
  if (explicit.length) return explicit;
  const opening = rectOfParts([...(run?.steps || []), ...(run?.landings || [])]);
  return opening ? [opening] : [];
}

function openingKey(rect) {
  return [rect.x0, rect.x1, rect.z0, rect.z1].map(round).join(':');
}

function appendOpenings(target, openings) {
  const seen = new Set(target.map(openingKey));
  for (const opening of openings) {
    const key = openingKey(opening);
    if (!seen.has(key)) { target.push(opening); seen.add(key); }
  }
}

function floorOpenings(floor) {
  return [rectOfOpening(floor?.hole), ...(Array.isArray(floor?.holes) ? floor.holes.map(rectOfOpening) : [])].filter(Boolean);
}

function openingAssignments(stair, floorAt) {
  const connections = stairLevels(stair, floorAt).filter(({ from, to }) => from && to && to.y > from.y);
  const whole = rectOfOpening(stair?.hole);
  const assignments = [];
  if (whole && connections.length) {
    const upper = connections.reduce((highest, connection) => !highest || connection.to.y > highest.y ? connection.to : highest, null);
    assignments.push({ floor: upper, rects: [whole], from: connections.map((connection) => connection.from) });
  } else {
    for (const connection of connections) {
      const rects = openingsForRun(connection.run);
      if (rects.length) assignments.push({ floor: connection.to, rects, from: [connection.from] });
    }
  }
  return { connections, assignments, whole };
}

function slabGeometry(slab, y, thickness, openings) {
  const r = rectOfSlab(slab), clipped = [];
  for (const hole of openings) {
    const q = { x0: Math.max(r.x0, hole.x0), x1: Math.min(r.x1, hole.x1), z0: Math.max(r.z0, hole.z0), z1: Math.min(r.z1, hole.z1) };
    if (q.x1 - q.x0 > EPS && q.z1 - q.z0 > EPS) clipped.push(q);
  }
  const xs = [...new Set([r.x0, r.x1, ...clipped.flatMap((q) => [q.x0, q.x1])].map(round))].sort((a, b) => a - b);
  const zs = [...new Set([r.z0, r.z1, ...clipped.flatMap((q) => [q.z0, q.z1])].map(round))].sort((a, b) => a - b);
  const solid = Array.from({ length: xs.length - 1 }, (_, i) => Array.from({ length: zs.length - 1 }, (_, j) => {
    const x = (xs[i] + xs[i + 1]) / 2, z = (zs[j] + zs[j + 1]) / 2;
    return !clipped.some((q) => x > q.x0 - EPS && x < q.x1 + EPS && z > q.z0 - EPS && z < q.z1 + EPS);
  }));
  const positions = [];
  const quad = (a, b, c, d) => positions.push(...a, ...b, ...c, ...a, ...c, ...d);
  const top = y, bottom = y - thickness;
  for (let i = 0; i < solid.length; i++) for (let j = 0; j < solid[i].length; j++) {
    if (!solid[i][j]) continue;
    const x0 = xs[i], x1 = xs[i + 1], z0 = zs[j], z1 = zs[j + 1];
    quad([x0, top, z0], [x0, top, z1], [x1, top, z1], [x1, top, z0]);
    quad([x0, bottom, z1], [x0, bottom, z0], [x1, bottom, z0], [x1, bottom, z1]);
    if (i === 0 || !solid[i - 1][j]) quad([x0, bottom, z0], [x0, bottom, z1], [x0, top, z1], [x0, top, z0]);
    if (i === solid.length - 1 || !solid[i + 1][j]) quad([x1, bottom, z1], [x1, bottom, z0], [x1, top, z0], [x1, top, z1]);
    if (j === 0 || !solid[i][j - 1]) quad([x1, bottom, z0], [x0, bottom, z0], [x0, top, z0], [x1, top, z0]);
    if (j === solid[i].length - 1 || !solid[i][j + 1]) quad([x0, bottom, z1], [x1, bottom, z1], [x1, top, z1], [x0, top, z1]);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.computeVertexNormals();
  return geo;
}

function ringGeometry(x, y, z, radius, tube) {
  const geometry = new THREE.TorusGeometry(radius, tube, 6, 24);
  geometry.rotateX(Math.PI / 2);
  geometry.translate(x, y, z);
  return geometry;
}

function exteriorSide(wall, bounds) {
  const x = finite(wall?.x), z = finite(wall?.z), w = positive(wall?.w), d = positive(wall?.d);
  const tol = 0.65;
  if (w >= d && Math.abs(Math.abs(z) - bounds.d / 2) <= tol) return z >= 0 ? 'front' : 'back';
  if (d > w && Math.abs(Math.abs(x) - bounds.w / 2) <= tol) return x >= 0 ? 'right' : 'left';
  return 'interior';
}

function wallFrame(wall, bounds) {
  const side = exteriorSide(wall, bounds);
  const alongX = positive(wall.w) >= positive(wall.d);
  const length = alongX ? positive(wall.w) : positive(wall.d);
  const thickness = alongX ? positive(wall.d) : positive(wall.w);
  let x = finite(wall.x), z = finite(wall.z);
  if (side === 'front') z -= thickness / 2 + 0.025;
  else if (side === 'back') z += thickness / 2 + 0.025;
  else if (side === 'left') x += thickness / 2 + 0.025;
  else if (side === 'right') x -= thickness / 2 + 0.025;
  else if (alongX) z += z >= 0 ? -thickness / 2 - 0.025 : thickness / 2 + 0.025;
  else x += x >= 0 ? -thickness / 2 - 0.025 : thickness / 2 + 0.025;
  return { side, alongX, length, thickness, x, z, yaw: alongX ? 0 : -Math.PI / 2 };
}

function wallBucket(sideBuckets, side) {
  if (!sideBuckets.has(side)) sideBuckets.set(side, new Map());
  return sideBuckets.get(side);
}

function subtractIntervals(start, end, cuts) {
  let parts = [[start, end]];
  for (const [c0, c1] of cuts) {
    const next = [];
    for (const [a, b] of parts) {
      if (c1 <= a + EPS || c0 >= b - EPS) { next.push([a, b]); continue; }
      if (c0 > a + EPS) next.push([a, Math.min(c0, b)]);
      if (c1 < b - EPS) next.push([Math.max(c1, a), b]);
    }
    parts = next;
  }
  return parts.filter(([a, b]) => b - a > EPS);
}

function cofferBeam(buckets, material, x0, x1, zc, width, height, y, openings) {
  const cuts = openings.filter((q) => q.z1 > zc - width / 2 && q.z0 < zc + width / 2).map((q) => [q.x0, q.x1]);
  for (const [a, b] of subtractIntervals(x0, x1, cuts)) addBox(buckets, material, b - a, height, width, (a + b) / 2, y, zc);
}

function cofferBeamZ(buckets, material, z0, z1, xc, width, height, y, openings) {
  const cuts = openings.filter((q) => q.x1 > xc - width / 2 && q.x0 < xc + width / 2).map((q) => [q.z0, q.z1]);
  for (const [a, b] of subtractIntervals(z0, z1, cuts)) addBox(buckets, material, width, height, b - a, xc, y, (a + b) / 2);
}

function addCoffers(buckets, material, slabs, openings, floor) {
  const beamY = floor.y + Math.max(1.7, floor.h - 0.28);
  const beamH = 0.19, beamW = 0.15, step = 3.0;
  for (const slab of slabs) {
    const r = rectOfSlab(slab), inset = Math.min(0.18, (r.x1 - r.x0) * 0.04, (r.z1 - r.z0) * 0.04);
    const x0 = r.x0 + inset, x1 = r.x1 - inset, z0 = r.z0 + inset, z1 = r.z1 - inset;
    if (x1 - x0 < 0.5 || z1 - z0 < 0.5) continue;
    for (let z = z0 + step; z < z1 - EPS; z += step) cofferBeam(buckets, material, x0, x1, z, beamW, beamH, beamY, openings);
    for (let x = x0 + step; x < x1 - EPS; x += step) cofferBeamZ(buckets, material, z0, z1, x, beamW, beamH, beamY, openings);
    for (const z of [z0 + beamW / 2, z1 - beamW / 2]) cofferBeam(buckets, material, x0, x1, z, beamW, beamH, beamY, openings);
    for (const x of [x0 + beamW / 2, x1 - beamW / 2]) cofferBeamZ(buckets, material, z0, z1, x, beamW, beamH, beamY, openings);
  }
}

function sourceInfo(root) {
  if (!root?.isObject3D) return null;
  if (FIXTURE_CACHE.has(root)) return FIXTURE_CACHE.get(root);
  root.updateMatrixWorld(true);
  const inverseRoot = root.matrixWorld.clone().invert();
  const bounds = new THREE.Box3().makeEmpty();
  const meshes = [];
  root.traverse((node) => {
    if (!node.isMesh || node.isSkinnedMesh || !node.geometry || !node.material) return;
    node.geometry.computeBoundingBox?.();
    if (!node.geometry.boundingBox) return;
    const relativeMatrix = inverseRoot.clone().multiply(node.matrixWorld);
    bounds.union(node.geometry.boundingBox.clone().applyMatrix4(relativeMatrix));
    meshes.push({ node, relativeMatrix });
  });
  if (!meshes.length || bounds.isEmpty()) { FIXTURE_CACHE.set(root, null); return null; }
  const result = { box: bounds, size: bounds.getSize(new THREE.Vector3()), center: bounds.getCenter(new THREE.Vector3()), meshes };
  FIXTURE_CACHE.set(root, result);
  return result;
}

class FixtureBatch {
  constructor(parent, name, floorId) {
    this.group = new THREE.Group();
    this.group.name = name;
    this.group.userData.shared = true;
    this.group.userData.floorIndex = floorId;
    this.parent = parent;
    this.floorId = floorId;
    this.parts = new Map();
  }

  add(root, position, { yaw = 0, scale = 1, targetSize = null } = {}) {
    const info = sourceInfo(root);
    if (!info) return false;
    const size = new THREE.Vector3(Math.max(EPS, info.size.x), Math.max(EPS, info.size.y), Math.max(EPS, info.size.z));
    const scale3 = targetSize
      ? new THREE.Vector3(positive(targetSize.x, size.x) / size.x, positive(targetSize.y, size.y) / size.y, positive(targetSize.z, size.z) / size.z)
      : new THREE.Vector3(scale, scale, scale);
    const rotation = new THREE.Quaternion().setFromAxisAngle(UP, yaw);
    const target = new THREE.Matrix4().compose(new THREE.Vector3(finite(position.x), finite(position.y), finite(position.z)), rotation, scale3);
    target.multiply(new THREE.Matrix4().makeTranslation(-info.center.x, -info.box.min.y, -info.center.z));
    for (const { node, relativeMatrix } of info.meshes) {
      if (!this.parts.has(node.uuid)) this.parts.set(node.uuid, { mesh: node, matrices: [] });
      this.parts.get(node.uuid).matrices.push(target.clone().multiply(relativeMatrix));
    }
    return true;
  }

  flush() {
    for (const { mesh, matrices } of this.parts.values()) {
      if (!matrices.length) continue;
      const instances = new THREE.InstancedMesh(mesh.geometry, mesh.material, matrices.length);
      instances.name = `${this.group.name}:instances`;
      instances.userData.sharedGeometry = true;
      instances.userData.floorIndex = this.floorId;
      instances.castShadow = true;
      instances.receiveShadow = true;
      matrices.forEach((matrix, i) => instances.setMatrixAt(i, matrix));
      instances.instanceMatrix.needsUpdate = true;
      instances.computeBoundingSphere();
      this.group.add(instances);
    }
    this.parent.add(this.group);
    this.parts.clear();
  }
}

function fixtureIndex(sharedFixtures) {
  const byKind = { portal: [], baluster: [], trim: [] };
  const seen = new Set();
  const add = (name, node) => {
    if (!node?.isObject3D) return;
    const match = String(name || node.name || '').match(FIXTURE_RE);
    if (!match) return;
    const kind = match[1].toLowerCase();
    const key = `${kind}:${match[2]}:${node.uuid}`;
    if (!byKind[kind] || seen.has(key)) return;
    seen.add(key);
    byKind[kind].push({ name: String(name || node.name), variant: match[2], root: node });
  };
  const visited = new Set();
  const visit = (value, key = '') => {
    if (!value || typeof value !== 'object' || visited.has(value)) return;
    if (value.isObject3D) {
      visited.add(value);
      value.traverse((node) => add(node.name, node));
      add(key, value);
      return;
    }
    visited.add(value);
    if (value.scene?.isObject3D) visit(value.scene, key);
    if (Array.isArray(value.scenes)) for (const scene of value.scenes) visit(scene, key);
    if (value instanceof Map) for (const [k, child] of value) visit(child, String(k));
    else if (Array.isArray(value)) for (const child of value) visit(child);
    else for (const [k, child] of Object.entries(value)) visit(child, k);
  };
  visit(sharedFixtures);
  for (const list of Object.values(byKind)) list.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
  return byKind;
}

function chooseFixture(index, kind, variant) {
  const list = index[kind] || [];
  if (!list.length) return null;
  const exact = list.find((item) => item.variant === String(variant));
  return exact || list[((Math.abs(Math.trunc(finite(variant))) % list.length) + list.length) % list.length];
}

function floorRecords(building) {
  const raw = Array.isArray(building?.floors) ? building.floors : [];
  return raw.map((data, index) => ({ data, index, i: data?.i ?? index, y: finite(data?.y), h: positive(data?.h, 3.2) }));
}

function sidesFromCamera(cameraFacing) {
  const hidden = new Set();
  if (cameraFacing == null || cameraFacing === 'all' || cameraFacing === false) return hidden;
  if (typeof cameraFacing === 'string') {
    const aliases = { 'z+': 'front', 'z-': 'back', 'x+': 'right', 'x-': 'left', front: 'front', back: 'back', right: 'right', left: 'left' };
    const hit = aliases[cameraFacing.toLowerCase()];
    if (hit) hidden.add(hit);
    return hidden;
  }
  const x = finite(cameraFacing.x), z = finite(cameraFacing.z);
  const len = Math.hypot(x, z);
  if (len <= EPS) return hidden;
  const nx = x / len, nz = z / len;
  // Cắt mọi mặt tường hướng về phía camera (góc xiên ẩn cả 2 mặt liền kề — không để lộ trụ/xà lơ lửng)
  if (nz > 0.20) hidden.add('front');
  else if (nz < -0.20) hidden.add('back');
  if (nx > 0.20) hidden.add('right');
  else if (nx < -0.20) hidden.add('left');
  if (!hidden.size) {
    if (Math.abs(nx) > Math.abs(nz)) hidden.add(nx >= 0 ? 'right' : 'left');
    else hidden.add(nz >= 0 ? 'front' : 'back');
  }
  return hidden;
}

function sidePoint(frame, along, offset = 0) {
  return {
    x: frame.x + (frame.alongX ? along : offset),
    z: frame.z + (frame.alongX ? offset : along),
  };
}

function addFoundationAndWall(sideBuckets, wall, side, frame, mats, floor, isGround, trimFixture, trimBatches, isModern = false) {
  const buckets = wallBucket(sideBuckets, side);
  const h = positive(wall.h), y = finite(wall.y), top = y + h;
  const normalYaw = side === 'front' ? Math.PI : side === 'right' ? -Math.PI / 2 : side === 'left' ? Math.PI / 2 : 0;
  if (side === 'interior') {
    addBox(buckets, mats.wall, positive(wall.w), h, positive(wall.d), finite(wall.x), y + h / 2, finite(wall.z));
  } else {
    const surface = new THREE.PlaneGeometry(frame.length, h);
    surface.rotateY(normalYaw);
    surface.translate(frame.x, y + h / 2, frame.z);
    pushGeometry(buckets, mats.wall, surface);
  }

  // These finishes sit on the room-facing surface only; the exterior facade owns the other face.
  const baseMat = isModern ? mats.stone : mats.beam;
  if (isGround && h > 0.65) {
    const baseH = 0.10;
    addBox(buckets, baseMat, frame.length, baseH, 0.07, frame.x, y + baseH / 2, frame.z, frame.yaw);
    const panelH = Math.min(0.52, h * 0.22), panelBottom = y + baseH;
    const count = Math.max(1, Math.ceil(frame.length / 1.8)), segment = frame.length / count;
    for (let i = 0; i < count; i++) {
      const along = -frame.length / 2 + (i + 0.5) * segment;
      const at = sidePoint(frame, along);
      addBox(buckets, mats.stone, Math.max(0.16, segment - 0.07), panelH, 0.055, at.x, panelBottom + panelH / 2, at.z, frame.yaw);
    }
    addBox(buckets, mats.trim, frame.length, 0.065, 0.06, frame.x, panelBottom + panelH + 0.032, frame.z, frame.yaw);
  } else if (h > 0.65) {
    // Upper floors: crisp architectural baseboard strip + thin top molding bead so walls ground cleanly onto floor slabs.
    const baseH = 0.14;
    addBox(buckets, baseMat, frame.length, baseH, 0.065, frame.x, y + baseH / 2, frame.z, frame.yaw);
    addBox(buckets, mats.trim, frame.length, 0.032, 0.055, frame.x, y + baseH + 0.016, frame.z, frame.yaw);
  }
  addBox(buckets, mats.trim, frame.length, Math.min(0.10, h * 0.08), 0.055, frame.x, top - Math.min(0.10, h * 0.08) / 2, frame.z, frame.yaw);
  if (trimFixture && h > 1.2 && frame.length >= 2.2) {
    const pilSpan = 4.6;
    const pilCount = Math.max(2, Math.floor(frame.length / pilSpan) + 1);
    const pilH = Math.max(0.8, h - 0.14);
    for (let i = 0; i < pilCount; i++) {
      const u = pilCount === 1 ? 0 : -frame.length / 2 + 0.45 + ((frame.length - 0.9) * i) / (pilCount - 1);
      const at = sidePoint(frame, u);
      trimBatches.get(side)?.add(trimFixture, { x: at.x, y: y + 0.03, z: at.z }, {
        yaw: normalYaw, targetSize: { x: 0.28, y: pilH, z: 0.14 },
      });
    }
  }
}

function addFloorGuard(buckets, batch, fixture, mats, guard) {
  const w = positive(guard.w), d = positive(guard.d), h = positive(guard.h, 0.9);
  const x = finite(guard.x), z = finite(guard.z), bottom = finite(guard.y);
  const top = bottom + h, alongX = w >= d, length = alongX ? w : d;
  addBox(buckets, mats.trim, w, 0.075, d, x, top - 0.0375, z);
  addBox(buckets, mats.beam, w, 0.065, d, x, bottom + 0.0325, z);
  const count = Math.max(1, Math.ceil(length / 0.75)), postH = Math.max(0.12, h - 0.14);
  for (let i = 0; i <= count; i++) {
    const u = -length / 2 + length * i / count;
    const px = x + (alongX ? u : 0), pz = z + (alongX ? 0 : u);
    if (fixture && batch) batch.add(fixture, { x: px, y: bottom + 0.065, z: pz }, { targetSize: { x: 0.09, y: postH, z: 0.09 } });
    else addBox(buckets, mats.trim, 0.075, postH, 0.075, px, bottom + 0.065 + postH / 2, pz);
  }
}

function stairSurface(buckets, mats, surface, kind = 'stair') {
  const w = positive(surface.w), d = positive(surface.d), rise = positive(surface.rise, 0.16);
  const bodyDrop = kind === 'step' ? rise + 0.09 : rise;
  const x = finite(surface.x), z = finite(surface.z), top = finite(surface.y);
  addBox(buckets, mats.stone, w, bodyDrop, d, x, top - bodyDrop / 2, z);
}

function addStairRail(buckets, batch, fixture, mats, rail, inheritedAcrossZ) {
  const a = rail?.a, end = rail?.b;
  if (!a || !end) return;
  const dx = finite(end.x) - finite(a.x), dy = finite(end.y) - finite(a.y), dz = finite(end.z) - finite(a.z);
  const length = Math.hypot(dx, dy, dz);
  if (length < EPS) return;
  const axis = new THREE.Vector3(dx / length, dy / length, dz / length);
  const worldUp = UP.clone().addScaledVector(axis, -UP.dot(axis)).normalize();
  if (worldUp.lengthSq() < EPS) worldUp.set(0, 0, 1);
  const capCenterA = new THREE.Vector3(finite(a.x), finite(a.y), finite(a.z)).addScaledVector(worldUp, 1.02 - 0.06);
  const capCenterB = new THREE.Vector3(finite(end.x), finite(end.y), finite(end.z)).addScaledVector(worldUp, 1.02 - 0.06);
  addOrientedBeam(buckets, mats.trim, capCenterA, capCenterB, 0.12, 0.12);
  const acrossZ = rail.acrossZ ?? inheritedAcrossZ;
  const horizontalLength = Math.hypot(dx, dz);
  const count = Math.max(1, Math.ceil(horizontalLength / 0.4));
  const postHeight = Math.max(0.08, 1.02 - 0.12);
  for (let i = 0; i < count; i++) {
    const t = (i + 0.5) / count;
    const x = THREE.MathUtils.lerp(finite(a.x), finite(end.x), t);
    const z = THREE.MathUtils.lerp(finite(a.z), finite(end.z), t);
    const y = THREE.MathUtils.lerp(finite(a.y), finite(end.y), t);
    const postW = acrossZ ? 0.10 : horizontalLength / count + 0.03;
    const postD = acrossZ ? horizontalLength / count + 0.03 : 0.10;
    addBox(buckets, mats.beam, postW, postHeight, postD, x, y + postHeight / 2, z);
    if (fixture && batch) batch.add(fixture, { x, y, z }, { yaw: acrossZ ? 0 : Math.PI / 2, targetSize: { x: postW, y: postHeight, z: postD } });
  }
}

function addFoundation(buckets, mats, bounds, height) {
  const h = finite(height);
  if (h <= 0.12) return;
  const w = bounds.w + 2.4, d = bounds.d + 2.4;
  const bodyH = Math.max(0.05, h - 0.16);
  addBox(buckets, mats.stone, w, bodyH, d, 0, bodyH / 2, 0);
  const panelH = Math.max(0.08, bodyH - 0.18), inset = 0.055;
  const panelDepth = 0.075, panelSpan = 1.6;
  const rows = Math.max(1, Math.ceil(panelH / 0.72));
  const rowH = panelH / rows;
  const faces = [
    { length: w, x: 0, z: d / 2 - panelDepth / 2, yaw: 0 },
    { length: w, x: 0, z: -d / 2 + panelDepth / 2, yaw: 0 },
    { length: d - 0.26, x: w / 2 - panelDepth / 2, z: 0, yaw: -Math.PI / 2 },
    { length: d - 0.26, x: -w / 2 + panelDepth / 2, z: 0, yaw: -Math.PI / 2 },
  ];
  for (const face of faces) {
    const count = Math.max(1, Math.ceil(face.length / panelSpan)), segment = face.length / count;
    for (let row = 0; row < rows; row++) for (let col = 0; col < count; col++) {
      const x = face.x + (face.yaw ? 0 : -face.length / 2 + (col + 0.5) * segment);
      const z = face.z + (face.yaw ? -face.length / 2 + (col + 0.5) * segment : 0);
      addBox(buckets, mats.stone, face.yaw ? panelDepth : Math.max(0.12, segment - inset), rowH - 0.055,
        face.yaw ? Math.max(0.12, segment - inset) : panelDepth,
        x, 0.09 + row * rowH + rowH / 2, z, face.yaw);
      if (col > 0) {
        const sx = face.x + (face.yaw ? 0 : -face.length / 2 + col * segment);
        const sz = face.z + (face.yaw ? -face.length / 2 + col * segment : 0);
        addBox(buckets, mats.trim, face.yaw ? panelDepth + 0.018 : 0.05, rowH - 0.025,
          face.yaw ? 0.05 : panelDepth + 0.018, sx, 0.09 + row * rowH + rowH / 2, sz, face.yaw);
      }
    }
  }
  addBox(buckets, mats.trim, w + 0.16, 0.16, d + 0.16, 0, h - 0.08, 0);
}

function subtractRects(rect, cuts) {
  let parts = [rect];
  for (const cut of cuts) {
    const next = [];
    for (const r of parts) {
      if (cut.x1 <= r.x0 + EPS || cut.x0 >= r.x1 - EPS || cut.z1 <= r.z0 + EPS || cut.z0 >= r.z1 - EPS) {
        next.push(r);
        continue;
      }
      const ix0 = Math.max(r.x0, cut.x0), ix1 = Math.min(r.x1, cut.x1);
      const iz0 = Math.max(r.z0, cut.z0), iz1 = Math.min(r.z1, cut.z1);
      if (ix0 > r.x0 + EPS) next.push({ x0: r.x0, x1: ix0, z0: r.z0, z1: r.z1 });
      if (r.x1 > ix1 + EPS) next.push({ x0: ix1, x1: r.x1, z0: r.z0, z1: r.z1 });
      if (iz0 > r.z0 + EPS) next.push({ x0: ix0, x1: ix1, z0: r.z0, z1: iz0 });
      if (r.z1 > iz1 + EPS) next.push({ x0: ix0, x1: ix1, z0: iz1, z1: r.z1 });
    }
    parts = next;
  }
  return parts.filter((r) => r.x1 - r.x0 > 0.03 && r.z1 - r.z0 > 0.03);
}

function addCenterRug(buckets, mats, bounds, surfaceY, familyIdx, avoidRects) {
  if (!(bounds.w >= 10 && bounds.d >= 8)) return;
  const hw = Math.min(bounds.w / 2 - 2.1, bounds.w * 0.33);
  const hd = Math.min(bounds.d / 2 - 2.0, bounds.d * 0.28);
  if (hw < 2.2 || hd < 1.6) return;

  const rugTopY = surfaceY + 0.012;
  const rugThick = 0.012;
  const trimTopY = surfaceY + 0.017;
  const trimThick = 0.005;

  const addClipped = (mat, x0, x1, z0, z1, topY, thick) => {
    if (x1 - x0 <= 0.02 || z1 - z0 <= 0.02) return;
    for (const q of subtractRects({ x0, x1, z0, z1 }, avoidRects)) {
      addBox(buckets, mat, q.x1 - q.x0, thick, q.z1 - q.z0, (q.x0 + q.x1) / 2, topY - thick / 2, (q.z0 + q.z1) / 2);
    }
  };
  const addFrame = (x0, x1, z0, z1, stroke) => {
    if (x1 - x0 <= stroke * 2.2 || z1 - z0 <= stroke * 2.2) return;
    addClipped(mats.rugBorder, x0, x1, z0, z0 + stroke, trimTopY, trimThick);
    addClipped(mats.rugBorder, x0, x1, z1 - stroke, z1, trimTopY, trimThick);
    addClipped(mats.rugBorder, x0, x0 + stroke, z0 + stroke, z1 - stroke, trimTopY, trimThick);
    addClipped(mats.rugBorder, x1 - stroke, x1, z0 + stroke, z1 - stroke, trimTopY, trimThick);
  };
  const clearOfCuts = (cx, cz, r) => !avoidRects.some((c) => cx + r + 0.22 > c.x0 && cx - r - 0.22 < c.x1 && cz + r + 0.22 > c.z0 && cz - r - 0.22 < c.z1);
  const addFlatRing = (cx, cz, rIn, rOut, segs, rotY = 0) => {
    if (rOut <= rIn + 0.02 || !clearOfCuts(cx, cz, rOut)) return;
    const g = new THREE.RingGeometry(rIn, rOut, segs);
    g.rotateX(-Math.PI / 2);
    if (rotY) g.rotateY(rotY);
    g.translate(cx, trimTopY, cz);
    pushGeometry(buckets, mats.rugBorder, g);
  };
  const addDiamondFrame = (cx, cz, radius, stroke) => {
    if (radius <= stroke * 1.8 || !clearOfCuts(cx, cz, radius)) return;
    const side = radius * Math.SQRT2;
    const half = side / 2;
    const off = half - stroke / 2;
    const bars = [
      [side, stroke, 0, off],
      [side, stroke, 0, -off],
      [stroke, side - stroke * 2, off, 0],
      [stroke, side - stroke * 2, -off, 0],
    ];
    // Matches THREE.BufferGeometry.rotateY(+PI/4): x' = (x + z)/sqrt(2), z' = (-x + z)/sqrt(2)
    const cos45 = Math.SQRT1_2;
    for (const [w, d, lx, lz] of bars) {
      const wx = cx + (lx + lz) * cos45;
      const wz = cz + (-lx + lz) * cos45;
      addBox(buckets, mats.rugBorder, w, trimThick, d, wx, trimTopY - trimThick / 2, wz, Math.PI / 4);
    }
  };

  // Main carpet / gallery rug body
  addClipped(mats.rug, -hw, hw, -hd, hd, rugTopY, rugThick);

  const minHalf = Math.min(hw, hd);
  if (familyIdx === 0) {
    // Asian Imperial Brocade: double gilt-gold border + Hồi Văn corner fret inlays + ceremonial medallions
    const outInset = Math.min(0.24, minHalf * 0.08);
    const outStroke = Math.min(0.24, minHalf * 0.075);
    const inInset = outInset + outStroke + Math.min(0.24, minHalf * 0.075);
    const inStroke = Math.min(0.10, minHalf * 0.032);
    addFrame(-hw + outInset, hw - outInset, -hd + outInset, hd - outInset, outStroke);
    addFrame(-hw + inInset, hw - inInset, -hd + inInset, hd - inInset, inStroke);

    // Subtle Imperial key-fret (Hồi Văn) nested corner accents inside the 4 inner corners
    const ix = hw - inInset - inStroke - 0.14;
    const iz = hd - inInset - inStroke - 0.14;
    const arm = Math.min(1.25, Math.min(ix, iz) * 0.42);
    const fBar = Math.min(0.11, arm * 0.12);
    if (arm >= 0.42) {
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        const cx = sx * ix, cz = sz * iz;
        addClipped(mats.rugBorder, Math.min(cx, cx - sx * arm), Math.max(cx, cx - sx * arm), Math.min(cz, cz - sz * fBar), Math.max(cz, cz - sz * fBar), trimTopY, trimThick);
        addClipped(mats.rugBorder, Math.min(cx, cx - sx * fBar), Math.max(cx, cx - sx * fBar), Math.min(cz, cz - sz * arm), Math.max(cz, cz - sz * arm), trimTopY, trimThick);
        // Inner square hook
        const h0x = cx - sx * (fBar + 0.14), h0z = cz - sz * (fBar + 0.14);
        const hook = arm * 0.46;
        addClipped(mats.rugBorder, Math.min(h0x, h0x - sx * hook), Math.max(h0x, h0x - sx * hook), Math.min(h0z, h0z - sz * fBar * 0.8), Math.max(h0z, h0z - sz * fBar * 0.8), trimTopY, trimThick);
        addClipped(mats.rugBorder, Math.min(h0x, h0x - sx * fBar * 0.8), Math.max(h0x, h0x - sx * fBar * 0.8), Math.min(h0z, h0z - sz * hook), Math.max(h0z, h0z - sz * hook), trimTopY, trimThick);
      }
    }

    const medR = Math.min(2.35, Math.min(ix, iz) * 0.52);
    if (medR >= 0.95) {
      addDiamondFrame(0, 0, medR, 0.13);
      addDiamondFrame(0, 0, medR * 0.62, 0.08);
      addFlatRing(0, 0, medR * 0.24, medR * 0.34, 8, Math.PI / 8);
    }
    if (hw >= 9.0) {
      // Wide palace halls: flanking bay dividers & side ceremonial medallions
      const divX = hw * 0.42;
      addClipped(mats.rugBorder, -divX - 0.05, -divX + 0.05, -hd + inInset, hd - inInset, trimTopY, trimThick);
      addClipped(mats.rugBorder, divX - 0.05, divX + 0.05, -hd + inInset, hd - inInset, trimTopY, trimThick);
      const sideR = Math.min(1.65, Math.min((ix - divX) * 0.46, iz * 0.48));
      const sideX = (divX + ix) * 0.5;
      if (sideR >= 0.7) {
        for (const sx of [-1, 1]) {
          addDiamondFrame(sx * sideX, 0, sideR, 0.10);
          addFlatRing(sx * sideX, 0, sideR * 0.25, sideR * 0.38, 8, Math.PI / 8);
        }
      }
    }
  } else if (familyIdx === 1) {
    // Western Aubusson / Mughal Medallion Carpet: wide cream-gold border + rosette corners + medallions
    const outInset = Math.min(0.26, minHalf * 0.085);
    const outStroke = Math.min(0.28, minHalf * 0.09);
    const inInset = outInset + outStroke + Math.min(0.26, minHalf * 0.08);
    const inStroke = Math.min(0.09, minHalf * 0.03);
    addFrame(-hw + outInset, hw - outInset, -hd + outInset, hd - outInset, outStroke);
    addFrame(-hw + inInset, hw - inInset, -hd + inInset, hd - inInset, inStroke);

    const ix = hw - inInset - inStroke - 0.30;
    const iz = hd - inInset - inStroke - 0.30;
    const cornerR = Math.min(0.68, Math.min(ix, iz) * 0.22);
    if (cornerR >= 0.32) {
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        addDiamondFrame(sx * (ix - cornerR * 0.75), sz * (iz - cornerR * 0.75), cornerR, 0.08);
      }
    }
    const medR = Math.min(2.65, Math.min(ix, iz) * 0.62);
    if (medR >= 0.95) {
      addFlatRing(0, 0, medR * 0.86, medR, 12);
      addFlatRing(0, 0, medR * 0.44, medR * 0.54, 12, Math.PI / 12);
      addDiamondFrame(0, 0, medR * 0.80, 0.09);
    }
    if (hw >= 9.0) {
      const sideX = hw * 0.54;
      const sideR = Math.min(1.65, Math.min(ix - sideX, iz * 0.50));
      if (sideR >= 0.72) {
        for (const sx of [-1, 1]) {
          addFlatRing(sx * sideX, 0, sideR * 0.82, sideR, 12);
          addDiamondFrame(sx * sideX, 0, sideR * 0.55, 0.08);
        }
      }
    }
  } else {
    // Modern Gallery Rug: warm honed travertine with crisp charcoal geometric architectural inlay
    const outInset = Math.min(0.18, minHalf * 0.06);
    const outStroke = Math.min(0.18, minHalf * 0.06);
    const inInset = outInset + outStroke + Math.min(0.28, minHalf * 0.09);
    addFrame(-hw + outInset, hw - outInset, -hd + outInset, hd - outInset, outStroke);
    addFrame(-hw + inInset, hw - inInset, -hd + inInset, hd - inInset, 0.065);

    const railZ = (hd - inInset) * 0.42;
    if (railZ >= 0.65) {
      addClipped(mats.rugBorder, -hw + inInset, hw - inInset, -railZ - 0.032, -railZ + 0.032, trimTopY, trimThick);
      addClipped(mats.rugBorder, -hw + inInset, hw - inInset, railZ - 0.032, railZ + 0.032, trimTopY, trimThick);
    }
    if (hw >= 6.0) {
      const barL = -hw * 0.34, barR = hw * 0.24;
      addClipped(mats.rugBorder, barL - 0.035, barL + 0.035, -hd + inInset, hd - inInset, trimTopY, trimThick);
      addClipped(mats.rugBorder, barR - 0.035, barR + 0.035, -hd + inInset, hd - inInset, trimTopY, trimThick);
    }
  }
}

export function makeEstateInterior(parent, m, building, sharedFixtures) {
  const b = building?.b || {};
  const bounds = { w: positive(b.w, 1), d: positive(b.d, 1) };
  const info = styleInfo(m, building);
  const familyIdx = Number.isInteger(building?.family)
    ? building.family
    : info.family === 'modern' ? 2 : (info.family === 'western' || info.family === 'tudor' || info.family === 'mughal') ? 1 : 0;
  const floors = floorRecords(building);
  const stairs = Array.isArray(building?.stairs) ? building.stairs : [];
  let fixtures = null;
  const getFixtures = () => (fixtures ||= fixtureIndex(sharedFixtures));
  const root = new THREE.Group();
  root.name = `estate-interior:${building?.id ?? 'building'}`;
  root.position.set(finite(b.x), 0, finite(b.z));
  root.rotation.y = finite(b.ry);
  root.userData.estateInterior = true;
  root.userData.buildingId = building?.id;
  parent?.add(root);

  const groups = new Map();
  const floorById = new Map(floors.map((floor) => [String(floor.i), floor]));
  const floorAt = (ref) => {
    if (ref == null) return null;
    const id = typeof ref === 'object' ? (ref.i ?? ref.index ?? ref.data?.i) : ref;
    const direct = floorById.get(String(id));
    if (direct) return direct;
    const n = Number(id);
    return Number.isInteger(n) && n >= 0 ? floors[n] || null : null;
  };
  const openingsByFloor = new Map(floors.map((floor) => [floor, []]));
  for (const floor of floors) {
    const explicit = [rectOfOpening(floor.data?.hole), ...(Array.isArray(floor.data?.holes) ? floor.data.holes.map(rectOfOpening) : [])].filter(Boolean);
    if (explicit.length) openingsByFloor.set(floor, explicit);
  }
  for (const stair of stairs) {
    const connections = stairLevels(stair, floorAt);
    const whole = rectOfOpening(stair?.hole);
    if (whole && connections.length) {
      const upper = connections.find(({ from, to }) => from && to && to.y > from.y)?.to;
      const target = openingsByFloor.get(upper);
      if (target && !target.length) target.push(whole);
      continue;
    }
    for (const { run, from, to } of connections) {
      if (!from || !to || to.y <= from.y) continue;
      const target = openingsByFloor.get(to);
      if (!target?.length) target?.push(...openingsForRun(run));
    }
  }

  let disposed = false;
  let currentFloor = null;
  let activeStairs = [];
  let activeLights = [];
  const clearLights = () => {
    for (const L of activeLights) { const idx = LIGHTS.indexOf(L); if (idx >= 0) LIGHTS.splice(idx, 1); }
    activeLights = [];
  };
  const dropStair = (record) => {
    root.remove(record.group);
    record.group.traverse((node) => { if (node.isInstancedMesh) node.dispose?.(); });
    for (const geometry of record.geometries) geometry.dispose();
    record.geometries.clear();
  };
  const dropFloor = (record) => {
    root.remove(record.group);
    record.group.traverse((node) => { if (node.isInstancedMesh) node.dispose?.(); });
    for (const geometry of record.geometries) geometry.dispose();
    for (const material of record.materials) material.dispose();
    record.geometries.clear();
    record.materials.clear();
  };

  function buildFloor(floor) {
    if (!floor || groups.has(floor)) return groups.get(floor);
    const data = floor.data || {};
    const slabs = Array.isArray(data.slabs) ? data.slabs : [];
    const walls = Array.isArray(data.walls) ? data.walls : [];
    const guards = Array.isArray(data.guards) ? data.guards : [];
    const openings = openingsByFloor.get(floor) || [];
    const geometries = new Set(), materials = new Set();
    const mats = makeMaterials(info, floor, materials, familyIdx);
    const group = new THREE.Group();
    group.name = `estate-interior-floor:${floor.i}`;
    group.userData.floorIndex = floor.i;
    group.userData.floorName = data.name || '';
    group.visible = false;
    root.add(group);

    const core = new THREE.Group();
    core.name = `estate-interior-floor-core:${floor.i}`;
    group.add(core);
    const coreBuckets = new Map();
    if (floor.index === 0) addFoundation(coreBuckets, mats, bounds, positive(b.plinth));
    // Exterior estatekit plinths (est-cn / est-modern) include a +0.03 m top floor cap inside shell.bg;
    // lifting the ground interior finish by +0.034 m guarantees 0 z-fighting on ground floor while upper floors stay exact.
    const surfaceY = floor.y + (floor.index === 0 ? 0.034 : 0);
    for (const slab of slabs) {
      const geometry = slabGeometry(slab, surfaceY, floor.index === 0 ? 0.274 : 0.24, openings);
      if (geometry.getAttribute('position').count) pushGeometry(coreBuckets, mats.floor, geometry);
      else geometry.dispose();
    }
    // Family-authentic architectural centerpiece floor rug / inlay (strictly clipped away from stair openings & runs).
    if (!building?.tower && bounds.w >= 10 && bounds.d >= 8) {
      const avoidRects = [];
      for (const q of openings) avoidRects.push({ x0: q.x0 - 0.45, x1: q.x1 + 0.45, z0: q.z0 - 0.45, z1: q.z1 + 0.45 });
      for (const stair of stairs) {
        for (const { run, from } of stairLevels(stair, floorAt)) {
          if (from !== floor) continue;
          const r = rectOfParts([...(run.steps || []), ...(run.landings || [])]);
          if (r) avoidRects.push({ x0: r.x0 - 0.62, x1: r.x1 + 0.62, z0: r.z0 - 0.62, z1: r.z1 + 0.62 });
        }
      }
      for (const g of guards) {
        const x = finite(g.x), z = finite(g.z), hw = positive(g.w) / 2 + 0.28, hd = positive(g.d) / 2 + 0.28;
        avoidRects.push({ x0: x - hw, x1: x + hw, z0: z - hd, z1: z + hd });
      }
      addCenterRug(coreBuckets, mats, bounds, surfaceY, familyIdx, avoidRects);
    }
    // Bỏ lưới xà trần chắn ngang phía trên tầng đang cắt vách để góc nhìn dollhouse luôn thoáng nét.
    mats.marker.emissive?.set(familyIdx === 2 ? '#4db8d6' : '#c89232');
    mats.marker.emissiveIntensity = 0.45;

    const portal = data.portal;
    if (portal) {
      const px = finite(portal.x), pz = finite(portal.z);
      pushGeometry(coreBuckets, mats.marker, ringGeometry(finite(portal.spawnX), surfaceY + 0.035, finite(portal.spawnZ), 0.34, 0.028));
      pushGeometry(coreBuckets, mats.marker, ringGeometry(px, surfaceY + 0.035, pz, 0.78, 0.035));
      // Màn sáng phù văn dịu bên trong Cổng Dịch Chuyển Tầng (dễ nhận biết ngay khi nhìn vào tầng)
      const runeMat = new THREE.MeshStandardMaterial({
        color: familyIdx === 2 ? '#8ed4e8' : '#e6c373',
        emissive: familyIdx === 2 ? '#54b9d6' : '#d69e3a',
        emissiveIntensity: 0.65,
        roughness: 0.3,
        metalness: 0.15,
        transparent: true,
        opacity: 0.24,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      materials.add(runeMat);
      const veilGeo = new THREE.PlaneGeometry(1.56, 2.28);
      geometries.add(veilGeo);
      const veil = new THREE.Mesh(veilGeo, runeMat);
      veil.name = `estate-interior-portal-veil:${floor.i}`;
      veil.position.set(px, surfaceY + 1.18, pz);
      veil.rotation.y = finite(portal.ry);
      group.add(veil);

      const portalFixture = chooseFixture(getFixtures(), 'portal', familyIdx)?.root || null;
      if (portalFixture) {
        const batch = new FixtureBatch(group, `estate-interior-portal:${floor.i}`, floor.i);
        batch.add(portalFixture, { x: px, y: surfaceY, z: pz }, { yaw: finite(portal.ry), scale: 1 });
        batch.flush();
      } else {
        // The fallback matches the collision jambs (centres ±1.04 m, 2.62 m high).
        const halfSpan = 1.04, post = 0.36, height = 2.62, depth = 0.32;
        addBox(coreBuckets, mats.trim, post, height, depth, px - halfSpan, surfaceY + height / 2, pz);
        addBox(coreBuckets, mats.trim, post, height, depth, px + halfSpan, surfaceY + height / 2, pz);
        addBox(coreBuckets, mats.trim, 2 * halfSpan + post, 0.18, depth, px, surfaceY + height + 0.02, pz);
        addBox(coreBuckets, mats.marker, 2 * halfSpan + post + 0.16, 0.06, depth + 0.12, px, surfaceY + height + 0.14, pz);
      }
    }

    const sideBuckets = new Map(), sideGroups = new Map(), trimBatches = new Map();
    const trimFixture = chooseFixture(getFixtures(), 'trim', familyIdx)?.root || null;
    const lowest = floors.reduce((low, next) => next.y < low.y ? next : low, floor);
    const isModern = familyIdx === 2;
    for (const wall of walls) {
      const frame = wallFrame(wall, bounds), side = frame.side;
      if (!sideGroups.has(side)) {
        const sideGroup = new THREE.Group();
        sideGroup.name = `estate-interior-walls:${floor.i}:${side}`;
        sideGroup.userData.cameraSide = side;
        sideGroup.userData.floorIndex = floor.i;
        group.add(sideGroup);
        sideGroups.set(side, sideGroup);
      }
      if (trimFixture && !trimBatches.has(side)) trimBatches.set(side, new FixtureBatch(sideGroups.get(side), `estate-interior-trim:${floor.i}:${side}`, floor.i));
      addFoundationAndWall(sideBuckets, wall, side, frame, mats, floor, floor === lowest, trimFixture, trimBatches, isModern);
    }
    // Horizontal floor slabs, rugs & floor markers receive crisp shadows but skip shadow-pass casting (saves draw calls + eliminates floor shadow acne).
    const noShadowCore = new Set([mats.floor, mats.marker, mats.rug, mats.rugBorder]);
    finishBuckets(core, coreBuckets, geometries, `estate-interior:floor:${floor.i}`, floor.i, noShadowCore);
    for (const [side, buckets] of sideBuckets) {
      finishBuckets(sideGroups.get(side), buckets, geometries, `estate-interior:wall:${floor.i}:${side}`, floor.i);
      trimBatches.get(side)?.flush();
    }

    const guardBuckets = new Map();
    const balusterFixture = chooseFixture(getFixtures(), 'baluster', familyIdx)?.root || null;
    const guardBatch = balusterFixture ? new FixtureBatch(group, `estate-interior-balusters:${floor.i}`, floor.i) : null;
    for (const guard of guards) addFloorGuard(guardBuckets, guardBatch, balusterFixture, mats, guard);
    finishBuckets(group, guardBuckets, geometries, `estate-interior:guards:${floor.i}`, floor.i);
    guardBatch?.flush();
    const record = { group, sideGroups, mats, geometries, materials };
    groups.set(floor, record);
    return record;
  }

  function buildStair(stair, from, to, mats, run = stair) {
    const geometries = new Set(), group = new THREE.Group();
    group.name = `estate-interior-stair:${from.i}-${to.i}`;
    group.userData.fromFloor = from.i;
    group.userData.toFloor = to.i;
    group.visible = false;
    root.add(group);
    const buckets = new Map();
    const balusterFixture = chooseFixture(getFixtures(), 'baluster', familyIdx)?.root || null;
    const railBatch = balusterFixture ? new FixtureBatch(group, `${group.name}:balusters`, from.i) : null;
    for (const step of run.steps || []) stairSurface(buckets, mats, step);
    for (const landing of run.landings || []) stairSurface(buckets, mats, landing);
    for (const rail of run.rails || []) {
      const a = rail.a, end = rail.b;
      if (!a || !end) continue;
      // Spec endpoints sit at tread height; set both posts and the cap at +0.82 m.
      const capY = 0.82, topA = { ...a, y: finite(a.y) + capY }, topB = { ...end, y: finite(end.y) + capY };
      addOrientedBeam(buckets, mats.trim, topA, topB, 0.12, 0.12);
      const length = Math.hypot(finite(end.x) - finite(a.x), finite(end.z) - finite(a.z));
      const count = Math.max(1, Math.ceil(length / 0.72)), postH = capY - 0.12;
      for (let i = 0; i <= count; i++) {
        const t = i / count;
        const x = THREE.MathUtils.lerp(finite(a.x), finite(end.x), t);
        const z = THREE.MathUtils.lerp(finite(a.z), finite(end.z), t);
        const y = THREE.MathUtils.lerp(finite(a.y), finite(end.y), t);
        if (balusterFixture && railBatch) railBatch.add(balusterFixture, { x, y: y + 0.06, z }, { targetSize: { x: 0.12, y: postH + 0.02, z: 0.12 } });
        else addBox(buckets, mats.beam, 0.075, postH, 0.075, x, y + 0.08 + postH / 2, z);
      }
    }
    finishBuckets(group, buckets, geometries, group.name, from.i);
    railBatch?.flush();
    return { group, geometries, from, to };
  }

  function show(floorIndex = null, cameraFacing = 'front') {
    if (disposed) return null;
    const active = floorIndex == null ? null : floorAt(floorIndex);
    if (active !== currentFloor) {
      for (const stair of activeStairs) dropStair(stair);
      activeStairs = [];
      clearLights();
      currentFloor = active;
      if (active) {
        const index = floors.indexOf(active);
        const adjacent = floors[index + 1] || floors[index - 1] || null;
        const wanted = new Set([active, adjacent].filter(Boolean));
        // Drop the previous active pair before building a new one; peak geometry stays two floors.
        for (const [floor, record] of [...groups]) {
          if (!wanted.has(floor)) { dropFloor(record); groups.delete(floor); }
        }
        for (const floor of wanted) buildFloor(floor);
        const activeRecord = groups.get(active);
        for (const stair of stairs) {
          for (const { run, from, to } of stairLevels(stair, floorAt)) {
            if (!from || !to || (from !== active && to !== active)) continue;
            activeStairs.push(buildStair(stair, from, to, activeRecord.mats, run));
          }
        }
        if (typeof m?.toWorld === 'function') {
          const lightY = active.y + Math.min(2.85, active.h - 0.35);
          const lightColor = familyIdx === 2 ? '#fff4e0' : familyIdx === 1 ? '#ffe0a8' : '#ffd088';
          const bry = finite(b.ry), cosB = Math.cos(bry), sinB = Math.sin(bry);
          const bx = finite(b.x), bz = finite(b.z);
          const spans = bounds.w >= 26
            ? [[-bounds.w * 0.28, 0.98], [0, 1.05], [bounds.w * 0.28, 0.98]]
            : bounds.w >= 16
              ? [[-bounds.w * 0.22, 0.95], [bounds.w * 0.22, 0.95]]
              : [[0, 0.95]];
          for (const [ox, power] of spans) {
            const w = m.toWorld(bx + cosB * ox, bz - sinB * ox);
            activeLights.push(addLight(w.x, lightY, w.z, { color: lightColor, power }));
          }
        }
      }
    }
    for (const [floor, record] of groups) {
      record.group.visible = floor === active;
      const cutSides = floor === active ? sidesFromCamera(cameraFacing) : null;
      for (const [side, sideGroup] of record.sideGroups) sideGroup.visible = floor === active && !cutSides?.has(side);
    }
    for (const stair of activeStairs) stair.group.visible = !!active;
    return active?.data || null;
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    clearLights();
    for (const stair of activeStairs) dropStair(stair);
    activeStairs = [];
    for (const record of groups.values()) dropFloor(record);
    groups.clear();
    parent?.remove(root);
    currentFloor = null;
  }

  return {
    group: root,
    floors: groups,
    get stairs() { return activeStairs; },
    show,
    dispose,
    get currentFloor() { return currentFloor?.i ?? null; },
  };
}
