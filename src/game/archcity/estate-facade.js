import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { FAM_OF } from './estatekit.js';
import { archMats, boxUV, SPAN } from './mats.js';
import { Acc, boxB, beam, slabXY, V } from '../tienphu/arch/kit.js';
import {
  put, slabHoles, rectPts, archPts, opening, ringFrame,
  column as stoneColumn, pilaster, frMats, band,
} from '../tienphu/arch/fr-kit.js';
import { windowC, hoodC, quoins } from './est-classic-kit.js';
import { column as timberColumn, dougongRow } from '../tienphu/arch/cn.js';

const EPS = 1e-5, DOOR_W = 2.4;
const finite = (v, fallback = 0) => Number.isFinite(Number(v)) ? Number(v) : fallback;
const positive = (v, fallback = 0) => finite(v) > 0 ? Number(v) : fallback;
const ASIAN = new Set(['cungdinh', 'giangnam', 'hanok', 'hue', 'nhavuon', 'nhatban', 'thai', 'bali']);
const MODERN = new Set(['kinh', 'toigian', 'nhietdoi']);
const CLASSICAL = new Set(['palladian', 'chateau', 'phap']);

function floorsOf(building, b) {
  const given = Array.isArray(building.floors) ? building.floors.filter((f) => Number.isFinite(f.y) && positive(f.h)) : [];
  if (given.length) return given.map((f, i) => ({ i: f.i ?? i, y: f.y, h: f.h, id: f.zone?.id || f.id }));
  const count = Math.max(1, Math.min(12, Math.floor(positive(b.floors, 1)))), h = positive(b.h, count * 3.15) / count;
  return Array.from({ length: count }, (_, i) => ({ i, y: finite(b.plinth) + i * h, h }));
}

function identity(m, b) {
  const S = m?.layout?.S || m?.S || {}, style = String(m?.layout?.style || m?.style || b.style || 'palladian');
  if (!FAM_OF[style]?.hall) throw new Error(`estate-facade: unavailable architectural family ${style}`);
  const variant = ((finite(b.variant, finite(m?.layout?.variant, finite(m?.h))) | 0) % 3 + 3) % 3;
  return { style, S, variant, villa: m?.kind === 'villa', asian: ASIAN.has(style), modern: MODERN.has(style) };
}

// Borrow family textures/materials. Own only merged buffers and material clones;
// no estatePiece cache hold survives a building visit.
class Batches {
  constructor() { this.geometries = new Set(); this.materials = new Map(); this.parts = new Map(); }
  add(parent, material, geometry, { uv = false, roof = false } = {}) {
    if (!geometry || !material) { geometry?.dispose(); return; }
    let g = geometry;
    if (g.index) { g = geometry.toNonIndexed(); geometry.dispose(); }
    if (uv && material.userData.tiled) boxUV(g, { span: SPAN[material.userData.tiled] || 1, roof });
    for (const name of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(name)) g.deleteAttribute(name);
    if (!g.attributes.normal) g.computeVertexNormals();
    const n = g.attributes.position.count;
    if (!n) { g.dispose(); return; }
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(n * 2), 2));
    const previous = g.attributes.color, colors = new Float32Array(n * 3), c = material.color || new THREE.Color(1, 1, 1);
    for (let i = 0; i < n; i++) {
      colors[3 * i] = c.r * (material.vertexColors && previous ? previous.getX(i) : 1);
      colors[3 * i + 1] = c.g * (material.vertexColors && previous ? previous.getY(i) : 1);
      colors[3 * i + 2] = c.b * (material.vertexColors && previous ? previous.getZ(i) : 1);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    const key = [material.type, material.customProgramCacheKey(), material.map?.uuid, material.normalMap?.uuid,
      material.roughnessMap?.uuid, material.emissiveMap?.uuid, material.alphaMap?.uuid,
      material.roughness, material.metalness, material.transparent, material.opacity, material.depthWrite,
      material.side, material.normalScale?.x, material.normalScale?.y, material.emissive?.getHex(), material.emissiveIntensity,
      material.alphaTest, material.flatShading, material.polygonOffset, material.polygonOffsetFactor, material.polygonOffsetUnits].join('|');
    if (!this.materials.has(key)) {
      const mat = material.clone(); mat.onBeforeCompile = material.onBeforeCompile; mat.customProgramCacheKey = material.customProgramCacheKey;
      mat.color.set(0xffffff); mat.vertexColors = true; this.materials.set(key, mat);
    }
    if (!this.parts.has(parent)) this.parts.set(parent, new Map());
    const by = this.parts.get(parent);
    if (!by.has(key)) by.set(key, []);
    by.get(key).push(g);
  }
  acc(parent, acc, mats) {
    for (const [key, list] of acc.parts) {
      if (!mats[key] && list.length) throw new Error(`estate-facade: missing material ${key}`);
      for (const g of list) this.add(parent, mats[key], g, { uv: true, roof: /^(tile|rib|ridge|edge)/i.test(key) });
    }
    acc.parts.clear();
  }
  flush() {
    for (const [parent, by] of this.parts) for (const [key, list] of by) {
      const geometry = mergeGeometries(list, false);
      for (const g of list) g.dispose();
      list.length = 0;
      if (!geometry) throw new Error('estate-facade: incompatible geometry attributes');
      geometry.computeBoundingBox(); geometry.computeBoundingSphere(); this.geometries.add(geometry);
      const mesh = new THREE.Mesh(geometry, this.materials.get(key));
      mesh.name = `${parent.name}:batch`; mesh.castShadow = mesh.receiveShadow = true;
      mesh.userData.disposalOwner = 'estate-facade'; parent.add(mesh);
    }
    this.parts.clear();
  }
  dispose() {
    for (const by of this.parts.values()) for (const list of by.values()) for (const g of list) g.dispose();
    this.parts.clear();
    for (const g of this.geometries) g.dispose();
    for (const m of this.materials.values()) m.dispose();
    this.geometries.clear(); this.materials.clear();
  }
}

function palette(info) {
  const A = archMats(), F = frMats(), { style, S, asian, modern } = info, owned = new Set();
  function tint(source, color) {
    const mat = source.clone(); mat.color.set(color);
    mat.onBeforeCompile = source.onBeforeCompile; mat.customProgramCacheKey = source.customProgramCacheKey;
    owned.add(mat); return mat;
  }
  const woodColor = ({ cungdinh: '#813225', giangnam: '#493a2b', hanok: '#967451', nhatban: '#65513c', hue: '#624025', nhavuon: '#705039', bali: '#883c2a' })[style] || '#72513a';
  const wall = tint(style === 'chateau' || style === 'mughal' ? A.marble : A.plasterWhite, S.wall || (style === 'tudor' ? '#eee5d2' : '#e8e2d3'));
  const trim = tint(asian || style === 'tudor' ? A.wood : A.marble, asian ? woodColor : modern ? '#deded6' : S.trim || '#d7c9ac');
  const wood = tint(A.plank, woodColor), stone = tint(A.stone, modern ? '#99978e' : '#b9ad96'), dark = tint(A.brickDark, '#45423a');
  const glass = new THREE.MeshStandardMaterial({ color: modern ? '#a6c1c6' : '#667d80', roughness: 0.24, metalness: 0.12,
    transparent: true, opacity: modern ? 0.58 : 0.76, depthWrite: false, side: THREE.DoubleSide });
  const metal = new THREE.MeshStandardMaterial({ color: modern ? '#414a4c' : '#574e3f', roughness: 0.45, metalness: 0.55 });
  owned.add(glass); owned.add(metal);
  const mats = {
    wall, trim, cap: trim, carve: trim, col: trim, stone, ash: stone, rust: stone, wood, shutter: wood, louver: wood,
    timber: wood, beam: wood, beam2: wood, colTimber: wood, marble: stone, dougong: wood, dougongB: trim, groove: dark,
    dark, accent: tint(A.plasterRed, style === 'mughal' ? '#a9543b' : S.trim || '#8d4c37'),
    iron: metal, railBar: metal, tileGlass: modern ? glass : F.tileGlass || glass, glass,
    brick: tint(A.brick, '#a76b4e'), roof: tint(A.tileGray, S.roofCol || '#595b58'),
  };
  return { mats, dispose: () => { for (const mat of owned) mat.dispose(); owned.clear(); } };
}

function bevelBlock(w, h, d, x, y, z, radius = 0.035) {
  const r = Math.min(radius, w / 4, h / 4, d / 4), shape = new THREE.Shape();
  shape.moveTo(-w / 2 + r, -h / 2 + r); shape.lineTo(w / 2 - r, -h / 2 + r);
  shape.lineTo(w / 2 - r, h / 2 - r); shape.lineTo(-w / 2 + r, h / 2 - r); shape.closePath();
  const g = new THREE.ExtrudeGeometry(shape, { depth: d - 2 * r, bevelEnabled: true, bevelThickness: r, bevelSize: r, bevelSegments: 1, steps: 1, curveSegments: 1 });
  g.translate(x, y, z - d / 2 + r); return g;
}

function foundation(parent, building, b, floors, mats, batches) {
  const p = building.podium || b.podium || {}, f0 = floors.reduce((a, f) => f.y < a.y ? f : a, floors[0]);
  const w = positive(p.w, b.w + 2.4), d = positive(p.d, b.d + 2.4), x = finite(p.x), z = finite(p.z);
  const top = finite(p.top ?? p.y ?? p.h, f0.y), bottom = Math.min(finite(p.bottom), top - 0.02), h = top - bottom, acc = new Acc();
  acc.add('stone', bevelBlock(w, h, d, x, bottom + h / 2, z, 0.045));
  const capH = Math.min(0.12, h * 0.35);
  for (const sz of [-1, 1]) acc.add('trim', boxB(w - 0.02, capH, 0.16, x, top - capH, z + sz * (d / 2 - 0.08)));
  for (const sx of [-1, 1]) acc.add('trim', boxB(0.16, capH, d - 0.02, x + sx * (w / 2 - 0.08), top - capH, z));
  const steps = [];
  for (const stair of building.exterior || []) for (const q of stair.steps || []) {
    if (!(q.w > 0 && q.d > 0 && Number.isFinite(q.y))) continue;
    const base = Math.min(0, q.y - positive(q.rise, 0.17)), sh = q.y - base;
    acc.add('stone', bevelBlock(q.w, sh, q.d, finite(q.x), base + sh / 2, finite(q.z), 0.008));
    const nh = Math.min(0.035, sh / 3), nd = Math.min(0.055, q.d / 3);
    acc.add('trim', boxB(q.w - 0.02, nh, nd, finite(q.x), q.y - nh - 0.003,
      finite(q.z) + (stair.sign < 0 ? -1 : 1) * (q.d / 2 - nd / 2 - 0.005)));
    steps.push({ x: q.x, z: q.z, w: q.w, d: q.d, y: q.y, rise: q.rise });
  }
  parent.userData.podium = { x, z, w, d, top, bottom }; parent.userData.steps = steps;
  batches.acc(parent, acc, mats);
}

// Preserve roof ornaments/gables sharing wall material keys by clipping actual
// triangles at a datum, interpolating normals, UVs and existing vertex colors.
function above(geometry, y) {
  geometry.computeBoundingBox();
  const bb = geometry.boundingBox;
  if (!bb || bb.max.y < y - EPS) return null;
  if (bb.min.y >= y - EPS) return geometry.clone();
  const src = geometry.index ? geometry.toNonIndexed() : geometry;
  const p = src.attributes.position, n = src.attributes.normal, uv = src.attributes.uv, col = src.attributes.color;
  const out = { position: [], normal: [], uv: [], color: [] };
  const vertex = (i) => [p.getX(i), p.getY(i), p.getZ(i), n?.getX(i) || 0, n?.getY(i) || 0, n?.getZ(i) || 0,
    uv?.getX(i) || 0, uv?.getY(i) || 0, col?.getX(i) ?? 1, col?.getY(i) ?? 1, col?.getZ(i) ?? 1];
  function emit(v) {
    out.position.push(...v.slice(0, 3)); out.normal.push(...v.slice(3, 6)); out.uv.push(...v.slice(6, 8));
    if (col) out.color.push(...v.slice(8, 11));
  }
  for (let i = 0; i < p.count; i += 3) {
    const poly = [vertex(i), vertex(i + 1), vertex(i + 2)], clipped = [];
    for (let j = 0; j < 3; j++) {
      const a = poly[j], b = poly[(j + 1) % 3], ai = a[1] >= y, bi = b[1] >= y;
      if (ai) clipped.push(a);
      if (ai !== bi) { const t = (y - a[1]) / (b[1] - a[1]); clipped.push(a.map((v, k) => v + t * (b[k] - v))); }
    }
    for (let j = 1; j + 1 < clipped.length; j++) { emit(clipped[0]); emit(clipped[j]); emit(clipped[j + 1]); }
  }
  if (src !== geometry) src.dispose();
  if (!out.position.length) return null;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(out.position, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(out.normal, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(out.uv, 2));
  if (col) g.setAttribute('color', new THREE.Float32BufferAttribute(out.color, 3));
  if (!n) g.computeVertexNormals(); else g.normalizeNormals();
  return g;
}

function nativeCrown(parent, b, floors, info, batches) {
  const P = Math.min(...floors.map((f) => f.y)), top = Math.max(...floors.map((f) => f.y + f.h));
  // Most Asian recipes expose a single-storey crown. jpHouse requires two
  // source storeys to build its upper roof; select that roof above its skirt.
  const japanese = info.style === 'nhatban';
  const sourceB = { ...b, x: 0, z: 0, ry: 0, plinth: P, h: top - P,
    floors: japanese ? 2 : info.asian && info.style !== 'thai' ? 1 : info.modern ? Math.min(3, floors.length) : floors.length };
  if (japanese) {
    // jpHouse insets its upper storey. Expand only its disposable source so the
    // selected upper crown covers the real walls and retains its authored eaves.
    const inset = info.villa ? [0.9, 1.15, 0.75][info.variant] : b.id === 'main' ? 1.8 : 1.3;
    sourceB.w += 2 * inset; sourceB.d += 2 * inset;
  }
  const raw = FAM_OF[info.style].hall(info.style, info.S, sourceB, { villa: info.villa, variant: info.variant });
  if (!raw?.acc) throw new Error(`estate-facade: no hall recipe for ${info.style}`);
  const accs = raw.acc.parts ? [raw.acc] : [raw.acc.base, raw.acc.shell].filter(Boolean);
  const entries = accs.flatMap((a) => [...a.parts.entries()].flatMap(([key, list]) => list.map((g) => ({ key, g }))));
  const temporary = new Set(entries.map(({ g }) => g)), native = new Acc(), keys = new Set();
  let cut = top - 0.28;
  if (info.asian && info.style !== 'thai') {
    const roofKey = /^(tile(?:Gray|Green|Yellow|Terra|Jp\d?|Kokera|Thatch)|thatch|ijuk)$/i;
    let low = Infinity;
    for (const { key, g } of entries) if (roofKey.test(key)) {
      g.computeBoundingBox();
      // The lower skirt terminates near y2. The complete upper roof begins
      // above y2 + 1, including gable-facing tsumairi and kokera variants.
      if (!japanese || g.boundingBox.min.y > raw.info.y2 + 1) low = Math.min(low, g.boundingBox.min.y);
    }
    if (Number.isFinite(low)) cut = low - (japanese ? 0.44 : 0.08);
  }
  const shift = info.asian && info.style !== 'thai' ? top - 0.16 - cut : 0;
  let original, finished;
  try {
    for (const { key, g } of entries) {
      const clipped = above(g, cut);
      if (clipped) { native.add(key, clipped); temporary.add(clipped); keys.add(key); }
    }
    if (!native.parts.size) throw new Error(`estate-facade: empty crown for ${info.style}`);
    original = native.build(raw.mats, `native-crown:${info.style}`);
    original.traverse((n) => { if (n.isMesh) temporary.add(n.geometry); });
    finished = raw.post?.(original) || original;
    finished.traverse((n) => { if (n.isMesh) temporary.add(n.geometry); });
    finished.updateMatrixWorld(true);
    finished.traverse((n) => {
      if (!n.isMesh) return;
      if (Array.isArray(n.material)) throw new Error('estate-facade: unsupported crown material array');
      batches.add(parent, n.material, n.geometry.clone().applyMatrix4(n.matrixWorld).translate(0, shift, 0));
    });
    parent.userData.crown = { recipe: raw.info?.kind || info.style, sourceDatum: cut, y: cut + shift, keys: [...keys] };
  } finally {
    for (const g of temporary) g.dispose();
    for (const a of accs) a.parts.clear();
    original?.clear(); if (finished !== original) finished?.clear(); native.parts.clear();
  }
}

function bays(L, info) {
  const pitch = info.modern ? (info.style === 'toigian' ? 4.8 : 3.8) : info.asian ? 3.5 : 3.8;
  let n = Math.max(3, Math.round((L - 1.4) / pitch));
  if (n % 2 === 0) n++;
  const span = L - 2, step = span / n;
  return { xs: Array.from({ length: n }, (_, j) => -span / 2 + step * (j + 0.5)), step };
}

function mould(acc, L, y, info, height = 0.2) {
  const layers = info.modern ? [[height * 0.75, 0.15], [height * 0.25, 0.09]] : [[height * 0.28, 0.12], [height * 0.42, 0.18], [height * 0.30, 0.24]];
  let yy = y - height;
  for (const [h, pr] of layers) { band(acc, -L / 2 - 0.025, L / 2 + 0.025, yy, h, 0, pr, 'trim', 0.22); yy += h; }
}

function lattice(acc, x0, x1, y0, h, z, info, kind = 'lattice') {
  if (h < 0.1) return;
  const w = x1 - x0, framed = kind !== 'screen', gap = info.style === 'nhietdoi' || kind === 'screen' ? 0.22 : 0.32;
  if (framed) {
    for (const x of [x0, x1]) acc.add('wood', boxB(0.08, h, 0.11, x, y0, z));
    for (const yy of [y0, y0 + h - 0.08]) acc.add('wood', boxB(w, 0.08, 0.11, (x0 + x1) / 2, yy, z));
  }
  const n = Math.max(2, Math.ceil(w / gap));
  for (let j = 1; j < n; j++) acc.add('wood', boxB(kind === 'screen' ? 0.075 : 0.035, h - (framed ? 0.12 : 0), kind === 'screen' ? 0.15 : 0.065, x0 + w * j / n, y0 + (framed ? 0.06 : 0), z));
  if (kind === 'screen') return;
  const rows = info.style === 'nhatban' ? 3 : 2;
  for (let j = 1; j <= rows; j++) acc.add('wood', boxB(w - 0.08, 0.035, 0.065, (x0 + x1) / 2, y0 + h * j / (rows + 1), z + 0.012));
  if (['giangnam', 'mughal', 'moorish'].includes(info.style)) for (let x = x0 + 0.3; x < x1 - 0.15; x += 0.65) {
    const yc = y0 + h * 0.55, r = Math.min(0.21, h * 0.17);
    for (const sign of [-1, 1]) {
      acc.add('wood', beam(V(x - r, yc, z + 0.04), V(x, yc + sign * r, z + 0.04), 0.035, 0.04));
      acc.add('wood', beam(V(x, yc + sign * r, z + 0.04), V(x + r, yc, z + 0.04), 0.035, 0.04));
    }
  }
}

function windowSpec(x, floor, info, step, j) {
  const { style, modern, asian } = info;
  const w = Math.min(step * (modern ? 0.82 : asian ? 0.67 : 0.47), modern ? 3.5 : asian ? 2.25 : 1.55);
  const dy = modern ? (style === 'toigian' ? 1 : 0.45) : 0.65;
  const h = Math.max(0.7, Math.min(floor.h - dy - 0.55, modern ? 2.55 : asian ? 2 : 2.25));
  const arch = style === 'moorish' || style === 'mughal' || (['tuscan', 'diatrunghai'].includes(style) && j % 2 === 0);
  return { x, y0: floor.y + dy, w, h, kind: arch ? 'arch' : 'rect' };
}

function timberGrid(acc, L, floor, xs, info, entrance) {
  const tudor = info.style === 'tudor', depth = tudor ? 0.11 : 0.09;
  const spans = entrance ? [[-L / 2, -1.23], [1.23, L / 2]] : [[-L / 2, L / 2]];
  for (const [a, c] of spans) acc.add('wood', boxB(c - a, tudor ? 0.18 : 0.12, depth, (a + c) / 2, floor.y + 0.1, 0.04));
  acc.add('wood', boxB(L, tudor ? 0.18 : 0.12, depth, 0, floor.y + floor.h - 0.22, 0.04));
  const edges = [-L / 2 + 0.12, ...xs.slice(1).map((x, j) => (x + xs[j]) / 2), L / 2 - 0.12].filter((x) => !entrance || Math.abs(x) > 1.5);
  for (const x of edges) {
    acc.add('wood', boxB(tudor ? 0.16 : 0.12, floor.h - 0.15, depth + 0.04, x, floor.y + 0.05, 0.05));
    if (tudor && Math.abs(x) > 2 && Math.abs(x) + 0.6 < L / 2 - 0.1) {
      const yy = floor.y + 0.23;
      acc.add('wood', beam(V(x - 0.6, yy, 0.07), V(x, yy + 0.42, 0.07), 0.075, 0.1));
      acc.add('wood', beam(V(x, yy + 0.42, 0.07), V(x + 0.6, yy, 0.07), 0.075, 0.1));
    }
  }
  if (info.style === 'cungdinh') for (const x of edges) timberColumn(acc, x, 0.1, floor.y, floor.h - 0.18, 0.24, 'colTimber');
  if (info.style === 'hue' || info.style === 'nhavuon') for (const x of edges) acc.add('beam2', slabXY([[0, 0], [0.42, -0.05], [0.2, -0.28], [0, -0.4]], 0.12, x, floor.y + floor.h - 0.32, 0.09));
}

function wallFace(acc, L, floor, ground, entrance, info, floorNumber) {
  const { xs, step } = bays(L, info), shapes = [], doorH = Math.max(2.1, Math.min(2.65, floor.h - 0.42));
  for (let j = 0; j < xs.length; j++) {
    const h = windowSpec(xs[j], floor, info, step, j);
    if (entrance && Math.abs(h.x) - h.w / 2 < DOOR_W / 2 + 0.38) continue;
    if (info.style === 'toigian' && j % 3 === 0 && xs.length > 3 && floorNumber % 2) continue;
    if (CLASSICAL.has(info.style)) {
      shapes.push(h.kind === 'arch' ? archPts(h.x, h.y0, h.w, h.h) : rectPts(h.x - h.w / 2, h.y0, h.x + h.w / 2, h.y0 + h.h));
      windowC(acc, { ...h, glass: 'tileGlass', cross: info.style === 'chateau', shutter: info.style === 'phap', hood: floorNumber === 1 ? (j % 2 ? 'seg' : 'tri') : undefined, leaves: false });
    } else {
      shapes.push(opening(acc, { ...h, glass: info.modern ? 'glass' : 'tileGlass' }, 0.1, { reveal: 0.18,
        sillKey: info.asian || info.style === 'tudor' ? 'wood' : 'trim', frame: { key: info.asian || info.style === 'tudor' ? 'wood' : 'trim', w: info.modern ? 0.055 : 0.12, d: info.modern ? 0.09 : 0.07 } }));
      if (info.asian || ['mughal', 'moorish'].includes(info.style)) lattice(acc, h.x - h.w / 2 + 0.1, h.x + h.w / 2 - 0.1, h.y0 + 0.1, h.h - (h.kind === 'arch' ? h.w / 2 + 0.05 : 0.2), 0.13, info);
      else if (info.style === 'tudor') {
        for (const dx of [-0.25, 0.25]) acc.add('trim', boxB(0.045, h.h, 0.07, h.x + dx * h.w, h.y0, 0.14));
        acc.add('trim', boxB(h.w, 0.055, 0.07, h.x, h.y0 + h.h * 0.6, 0.14));
      } else if (info.modern && h.w > 1.8) acc.add('iron', boxB(0.045, h.h, 0.06, h.x, h.y0, 0.15));
    }
  }
  let outer = rectPts(-L / 2, floor.y, L / 2, floor.y + floor.h);
  if (entrance) {
    const a = DOOR_W / 2;
    outer = [[-L / 2, floor.y], [-a, floor.y], [-a, floor.y + doorH], [a, floor.y + doorH], [a, floor.y], [L / 2, floor.y], [L / 2, floor.y + floor.h], [-L / 2, floor.y + floor.h]];
    for (const [fw, pr] of [[0.10, 0.10], [0.20, 0.055]]) {
      for (const sx of [-1, 1]) acc.add(info.asian ? 'wood' : 'trim', bevelBlock(fw, doorH + fw, pr, sx * (a + fw / 2), floor.y + (doorH + fw) / 2, 0.12 + pr / 2, 0.012));
      acc.add(info.asian ? 'wood' : 'trim', bevelBlock(DOOR_W + 2 * fw, fw, pr, 0, floor.y + doorH + fw / 2, 0.12 + pr / 2, 0.012));
    }
    if (!info.asian && !info.modern) hoodC(acc, { x: 0, y0: floor.y, w: DOOR_W, h: doorH + 0.05, hood: 'flat' }, 0.18);
  }
  acc.add(info.style === 'tudor' && ground ? 'brick' : 'wall', slabHoles(outer, shapes, 0.1, 0.22));
  for (const [a, c] of entrance ? [[-L / 2, -1.22], [1.22, L / 2]] : [[-L / 2, L / 2]]) if (c > a) acc.add(info.asian || info.style === 'tudor' ? 'wood' : 'stone', boxB(c - a, 0.14, 0.16, (a + c) / 2, floor.y + 0.015, 0.09));
  mould(acc, L, floor.y + floor.h, info, info.modern ? 0.18 : 0.22);
  if (info.asian || info.style === 'tudor') timberGrid(acc, L, floor, xs, info, entrance);
  else if (CLASSICAL.has(info.style)) {
    quoins(acc, L, floor.y + 0.24, floor.y + floor.h - 0.27, 'ash', 0.06, 0.6, 0.38);
    if (info.style !== 'phap') for (let j = 1; j < xs.length; j++) {
      const x = (xs[j - 1] + xs[j]) / 2;
      if (entrance && Math.abs(x) < 1.6) continue;
      pilaster(acc, floorNumber ? 'ionic' : 'doric', x, floor.y + 0.16, 0.1, floor.h - 0.45, 0.25, 0.085, { key: 'trim', capKey: 'cap', light: true });
    }
  } else if (['moorish', 'mughal'].includes(info.style)) {
    acc.add('accent', boxB(L, 0.1, 0.08, 0, floor.y + floor.h - 0.35, 0.14));
    if (info.style === 'mughal') for (const x of [-L / 2 + 0.3, L / 2 - 0.3]) acc.add('accent', boxB(0.16, floor.h - 0.4, 0.09, x, floor.y + 0.16, 0.14));
  }
}

function walls(parent, b, floors, info, mats, batches) {
  const acc = new Acc(), lowest = Math.min(...floors.map((f) => f.y));
  floors.forEach((floor, i) => {
    for (const [L, x, z, ry, front, back] of [[b.w, 0, b.d / 2, 0, true, false], [b.w, 0, -b.d / 2, Math.PI, false, true], [b.d, b.w / 2, 0, Math.PI / 2, false, false], [b.d, -b.w / 2, 0, -Math.PI / 2, false, false]]) {
      const face = new Acc(), ground = Math.abs(floor.y - lowest) < EPS;
      wallFace(face, L, floor, ground, ground && (front || (back && b.back)), info, i); put(acc, face, x, 0, z, ry);
    }
  });
  const top = Math.max(...floors.map((f) => f.y + f.h));
  acc.add(info.asian || info.style === 'tudor' ? 'wood' : 'wall', boxB(b.w + 0.12, 0.16, b.d + 0.12, 0, top - 0.16, 0));
  if (info.style === 'cungdinh' && b.main) for (const sz of [-1, 1]) dougongRow(acc, -b.w / 2 + 0.3, sz * b.d / 2, b.w / 2 - 0.3, sz * b.d / 2, top - 0.2, 0, sz, 0.045, 1.5);
  if (info.style === 'palladian') {
    const grand = !info.villa && b.w >= 30, H = top - lowest, entH = grand ? 1.9 : Math.min(1.45, 0.17 * H), hc = H - entH, D = hc / 9, nc = grand ? 6 : 4;
    for (let j = 0; j < nc / 2; j++) for (const sign of [-1, 1]) {
      const x = sign * (2 * D + j * 3.25 * D);
      if (Math.abs(x) - D * 0.9 > 1.22) stoneColumn(acc, 'ionic', x, lowest, b.d / 2 + (grand ? 1 : 0.85), hc, D, { key: 'col', capKey: 'cap', baseKey: 'cap', seg: 12 });
    }
  }
  batches.acc(parent, acc, mats);
}

function rail(acc, x0, x1, y, z, info, height = 0.92) {
  const key = info.asian ? 'wood' : 'iron';
  for (const yy of [y + 0.08, y + height]) acc.add(key, boxB(x1 - x0, 0.06, 0.08, (x0 + x1) / 2, yy, z));
  const n = Math.max(2, Math.ceil((x1 - x0) / (info.modern ? 0.7 : 0.25)));
  for (let j = 0; j <= n; j++) acc.add(key, boxB(j === 0 || j === n ? 0.09 : 0.035, height, 0.06, x0 + (x1 - x0) * j / n, y + 0.06, z));
}

function canopy(acc, x, w, y, d, info, pergola = false) {
  const key = info.modern && info.style !== 'nhietdoi' ? 'trim' : 'wood';
  for (const sx of [-1, 1]) {
    const xx = x + sx * (w / 2 - 0.12);
    acc.add(key, beam(V(xx, y - 0.38, 0.16), V(xx, y - 0.08, d * 0.86), 0.09, 0.12));
  }
  if (!pergola) {
    const g = bevelBlock(w + 0.16, 0.12, d + 0.12, 0, 0, 0, 0.015);
    if (info.asian && !['bali', 'nhatban'].includes(info.style)) g.rotateX(0.045);
    g.translate(x, y, d / 2 + 0.1); acc.add(info.asian ? 'roof' : key, g);
    acc.add(key, boxB(w + 0.2, 0.1, 0.1, x, y - 0.12, d + 0.14));
  } else {
    acc.add(key, boxB(w + 0.16, 0.13, 0.12, x, y - 0.07, d));
    const n = Math.max(3, Math.ceil(w / 0.36));
    for (let j = 0; j <= n; j++) acc.add(key, boxB(0.08, 0.16, d + 0.25, x - w / 2 + w * j / n, y, d / 2 + 0.07));
  }
}

function siteFeatures(parent, m, building, b, floors, info, mats, batches) {
  const features = b.detail?.features || building.detail?.features || [], acc = new Acc(), records = [];
  const ordered = [...floors].sort((a, c) => a.y - c.y), f0 = ordered[0];
  for (const q of features) {
    const kind = q.kind, w = positive(q.w, 1), d = positive(q.d, 0.35);
    if (!['lattice', 'canopy', 'bay', 'terrace', 'loggia', 'buttress', 'pergola', 'gallery', 'screen'].includes(kind)) continue;
    const floor = ['terrace', 'bay'].includes(kind) ? ordered[Math.min(ordered.length - 1, 1)] : f0;
    const h = Math.min(positive(q.h, 1.8), floor.h - 0.25), y = floor.y, x = finite(q.x);
    const xx = floor === f0 && Math.abs(x) - w / 2 < 1.25 ? (x < 0 ? -1 : 1) * (1.3 + w / 2) : x, face = new Acc();
    if (kind === 'lattice' || kind === 'screen') {
      lattice(face, xx - w / 2, xx + w / 2, y + 0.45, Math.min(h, floor.h - 0.75), d, info, kind);
      if (kind === 'screen' && info.style === 'toigian') for (const yy of [y + 0.38, y + h + 0.52]) face.add('trim', boxB(w + 0.18, 0.14, d + 0.12, xx, yy, d / 2));
    } else if (kind === 'canopy' || kind === 'pergola') {
      canopy(face, xx, w, y + floor.h - Math.max(0.35, h * 0.45), d, info, kind === 'pergola');
    } else if (kind === 'terrace' || kind === 'gallery') {
      face.add(info.asian ? 'wood' : 'trim', bevelBlock(w + 0.12, 0.16, d, xx, y - 0.08, d / 2 + 0.1));
      rail(face, xx - w / 2 + 0.06, xx + w / 2 - 0.06, y, d + 0.04, info, kind === 'terrace' ? Math.min(1, Math.max(0.75, h)) : 0.88);
      if (kind === 'gallery') {
        for (const sx of [-1, 1]) timberColumn(face, xx + sx * (w / 2 - 0.14), d - 0.1, y, floor.h - 0.38, 0.18, 'colTimber');
        canopy(face, xx, w, y + floor.h - 0.25, d + 0.15, info);
      }
    } else if (kind === 'bay') {
      const bayH = Math.min(h, floor.h - 0.55), yb = y + 0.24;
      for (const yy of [yb - 0.08, yb + bayH]) face.add('trim', bevelBlock(w + 0.18, 0.16, d + 0.15, xx, yy, d / 2));
      for (const sx of [-1, 1]) face.add('trim', boxB(0.13, bayH, d, xx + sx * w / 2, yb, d / 2));
      face.add('glass', boxB(w - 0.18, bayH - 0.08, 0.035, xx, yb + 0.04, d));
      for (let j = 1; j < 4; j++) face.add(info.style === 'tudor' ? 'wood' : 'trim', boxB(0.06, bayH, 0.09, xx - w / 2 + w * j / 4, yb, d + 0.02));
      canopy(face, xx, w, yb + bayH + 0.16, d + 0.18, info);
    } else if (kind === 'loggia') {
      const count = Math.max(2, Math.round(w / 2.8)), H = Math.min(h, floor.h - 0.4);
      for (let j = 0; j <= count; j++) stoneColumn(face, info.style === 'moorish' ? 'doric' : 'ionic', xx - w / 2 + 0.16 + (w - 0.32) * j / count, y, d, H, 0.22, { key: 'trim', capKey: 'trim', baseKey: 'stone', seg: 10 });
      face.add('trim', bevelBlock(w + 0.16, 0.2, d + 0.15, xx, y + H + 0.1, d / 2));
      for (let j = 0; j < count; j++) {
        const ww = (w - 0.32) / count - 0.22, xc = xx - w / 2 + 0.16 + (w - 0.32) * (j + 0.5) / count, ah = ww / 2 + 0.15;
        face.add('trim', ringFrame({ kind: 'arch', x: xc, y0: y + H - ah, w: ww, h: ah }, 0.09, d, 0.08));
      }
    } else if (kind === 'buttress') {
      const ww = Math.min(w, 1.1);
      face.add('stone', bevelBlock(ww, h * 0.58, d, xx, y + h * 0.29, d / 2));
      face.add('trim', bevelBlock(ww * 0.7, h * 0.42, d * 0.7, xx, y + h * 0.79, d * 0.35));
      face.add('trim', slabXY([[-ww / 2, 0], [ww / 2, 0], [0, 0.25]], d + 0.06, xx, y + h, d / 2));
    }
    put(acc, face, 0, 0, b.d / 2 + 0.12); records.push({ kind, x: xx, w, h, d, floor: floor.i, y });
  }
  parent.userData.features = records; parent.userData.facadeDescription = m?.layout?.site?.facade || '';
  parent.userData.composition = b.detail?.composition || m?.layout?.site?.signature || '';
  batches.acc(parent, acc, mats);
}

/**
 * parent is already building-local: (b.x,0,b.z), rotation.y=b.ry in the estate.
 * The returned group stays at identity. +z is the front entrance. Authoritative
 * floor.y values use the yard datum; b.plinth is never added to them again.
 * show(null) restores the exterior. show(validFloor,cameraFacing) hides ALL
 * above-apron geometry; estate-interior exclusively owns the floor cutaway.
 * The foundation and exact exterior treads remain. cameraFacing is accepted.
 */
export function makeEstateFacade(parent, m, levelBuilding) {
  if (!parent?.isObject3D) throw new TypeError('makeEstateFacade requires a building-local Object3D parent');
  const building = levelBuilding || {}, b = building.b || building;
  if (!(b.w > DOOR_W + 0.6 && b.d > 1)) throw new RangeError('estate-facade: invalid building footprint');
  const floors = floorsOf(building, b), info = identity(m, b), group = new THREE.Group(), stack = new THREE.Group(), base = new THREE.Group();
  group.name = `estate-facade:${b.id || building.id || 'building'}`;
  stack.name = 'estate-facade:exterior'; base.name = 'estate-facade:foundation';
  group.userData.dynamic = true; group.userData.shared = true; group.userData.disposalOwner = 'estate-facade';
  group.userData.style = info.style; group.userData.floors = floors.map((f) => ({ ...f })); group.userData.storyCount = floors.length;
  group.add(base, stack);
  const batches = new Batches(), pal = palette(info);
  let disposed = false;
  function dispose() {
    if (disposed) return;
    disposed = true; group.userData.disposed = true; group.removeFromParent(); batches.dispose(); group.clear();
  }
  function show(floorIndex, cameraFacing) {
    if (disposed) return;
    const floor = floorIndex == null ? null : floors.find((f) => f.i === floorIndex || String(f.i) === String(floorIndex) || (f.id != null && f.id === floorIndex)) || (Number.isInteger(floorIndex) ? floors[floorIndex] : null);
    stack.visible = !floor; base.visible = true; group.userData.activeFloor = floor?.i ?? null;
  }
  group.dispose = dispose; group.userData.dispose = dispose;
  try {
    foundation(base, building, b, floors, pal.mats, batches); walls(stack, b, floors, info, pal.mats, batches);
    siteFeatures(stack, m, building, b, floors, info, pal.mats, batches); nativeCrown(stack, b, floors, info, batches); batches.flush();
    let triangles = 0, meshes = 0, bytes = 0;
    group.traverse((n) => { if (n.isMesh) { meshes++; triangles += n.geometry.attributes.position.count / 3; for (const a of Object.values(n.geometry.attributes)) bytes += a.array.byteLength; } });
    group.userData.stats = { meshes, triangles: Math.round(triangles), geometryBytes: bytes }; parent.add(group);
  } catch (error) { dispose(); throw error; }
  finally { pal.dispose(); }
  return { group, show, dispose };
}

export function estateFacadeOptions(m, levelBuilding) {
  const b = levelBuilding?.b || levelBuilding || {}, floors = floorsOf(levelBuilding || {}, b);
  const bottom = Math.min(...floors.map((f) => f.y)), top = Math.max(...floors.map((f) => f.y + f.h));
  return { x: finite(b.x), z: finite(b.z), ry: finite(b.ry), activeFloors: floors.length, activeStoryHeights: floors.map((f) => f.h),
    activeWallHeight: top - bottom, activeRoofBase: top, legacyKitHeight: positive(b.h, top - bottom), legacyKitOverhang: Math.max(0, finite(b.h) - (top - bottom)) };
}
