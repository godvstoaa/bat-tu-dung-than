// ============================================================================
// Authored estate grounds, opt-in replacement for mansion3d's path/water block.
//
//   const grounds = addEstateGrounds(estateGroup, m, { waterParts: waterParts(m) });
//   await grounds.ready;       // optional: existing Blender planting is now ready
//   grounds.update(t, dt);     // optional; water/wind use water3d's WORLD clock
//   grounds.dispose();         // REQUIRED before unloading/rebuilding this estate
//
// Coordinates are ESTATE LOCAL. The parent owns its world translation/rotation.
// Layout paths (including ry/surface), waterParts and bridge dimensions are the
// authority; no collision, route, tree, wall, light or legacy renderer is changed.
// Do not overlay the old paths/waterFeature meshes on this group.
//
// Ownership: this group owns its merged masonry, normalized GLB geometry copies,
// cloned materials and instance buffers. All textures, water materials, and the
// estate-dress rock templates/materials remain borrowed. dispose() never disposes
// those shared resources. userData.shared/dynamic keep models.mergeStatic and the
// legacy recursive disposer away; call this group's dispose() explicitly instead.
// Async asset completion is cancellation-safe. There is no per-estate texture,
// global registration, new animation loop, reflection render target or GLB cache.
// Existing self-authored Blender sources: scripts/blender/gen_lib_{shrub_under,
// flower_meadow,lotus3d,rock_pebble}.py; no paid/downloaded assets are introduced.
// ============================================================================
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { archMats, boxUV, SPAN } from './mats.js';
import { pondRim, rocks } from './estate-dress.js';
import { waterParts as estateWaterParts, estateLecternPos } from '../mansions.js';
import { loadModel } from '../assets.js';
import { waterMaterial, SHARED_UNIFORMS } from '../water3d.js';
import { addLight, LIGHTS } from '../lights.js';

const TAU = Math.PI * 2, CELL = 48;
const rand = (seed) => () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
const finite = (n, fallback = 0) => Number.isFinite(n) ? n : fallback;
const dimensions = (p) => Number.isFinite(p.x) && Number.isFinite(p.z) && p.w > 0 && p.d > 0 && Number.isFinite(p.w + p.d);
const framePoint = (p, x, z) => { const a = finite(p.ry), c = Math.cos(a), s = Math.sin(a); return { x: p.x + c * x + s * z, z: p.z - s * x + c * z }; };
const localPoint = (p, x, z) => { const a = finite(p.ry), c = Math.cos(a), s = Math.sin(a), dx = x - p.x, dz = z - p.z; return { x: c * dx - s * dz, z: s * dx + c * dz }; };
const inRect = (p, x, z, pad = 0) => { const q = localPoint(p, x, z); return Math.abs(q.x) < p.w / 2 + pad && Math.abs(q.z) < p.d / 2 + pad; };

// Closed, genuinely beveled masonry, with OUTER dimensions exactly w/h/d.
// Subdivision is spent on the bevel; fine stone relief comes from arch normals.
function block(w, h, d, x, y, z, ry = 0, bevel = 0.025) {
  const b = Math.min(bevel, w * 0.18, d * 0.18, h * 0.3), hw = w / 2 - b, hd = d / 2 - b;
  const sh = new THREE.Shape(); sh.moveTo(-hw, -hd); sh.lineTo(hw, -hd); sh.lineTo(hw, hd); sh.lineTo(-hw, hd); sh.closePath();
  const g = new THREE.ExtrudeGeometry(sh, { depth: h - 2 * b, steps: 1, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 1, curveSegments: 1 });
  g.rotateX(-Math.PI / 2); g.translate(0, y + b, 0); g.rotateY(ry); g.translate(x, 0, z);
  return g;
}
function ring(rx, rz, width, y, h, x, z, segments = 48) {
  const b = Math.min(0.025, h * 0.24, width * 0.16), sh = new THREE.Shape(), hole = new THREE.Path();
  sh.absellipse(0, 0, rx - b, rz - b, 0, TAU);
  hole.absellipse(0, 0, Math.max(0.025, rx - width + b), Math.max(0.025, rz - width + b), 0, TAU, true); sh.holes.push(hole);
  const g = new THREE.ExtrudeGeometry(sh, { depth: h - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 1, curveSegments: segments });
  g.rotateX(-Math.PI / 2); g.translate(x, y + b, z); return g;
}
function turned(profile, x, z, scale = 1, segments = 32) {
  const g = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r * scale, y * scale)), segments);
  g.translate(x, 0, z); return g;
}
function preserveShader(source, target) {
  target.onBeforeCompile = source.onBeforeCompile;
  target.customProgramCacheKey = source.customProgramCacheKey;
  return target;
}

// A finite set of borrowed materials, shared across all lots. Reuses water3d's
// rolling normals, Fresnel/environment reflection, touch ripples and global time.
// Shore pinning keeps water INSIDE the authored kerb; no second scene render.
const WATER = new Map();
function gardenWater(pool = false) {
  const key = pool ? 'pool' : 'pond'; if (WATER.has(key)) return WATER.get(key);
  const source = waterMaterial({ kind: 'pond', color: pool ? '#316a70' : '#244a3e', tile: pool ? 0.38 : 0.55 });
  const m = source.clone(); m.color.set(pool ? '#35686d' : '#294f42'); m.roughness = pool ? 0.12 : 0.16;
  m.opacity = pool ? 0.86 : 0.83; m.envMapIntensity = 0.75;
  m.onBeforeCompile = (sh) => {
    source.onBeforeCompile(sh);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
attribute vec3 aGardenShore;
float gardenEdge() { return 1.0 - (aGardenShore.z > 0.5 ? length(aGardenShore.xy) : max(abs(aGardenShore.x), abs(aGardenShore.y))); }`)
      .replace('objectNormal = normalize(vec3(-wg.x, 1.0, -wg.y));', `float egEdge = smoothstep(0.0, 0.14, gardenEdge());
  wg *= egEdge;
  float egD = max(length(aGardenShore.xy), 0.015);
  float egRing = cos(egD * 46.0 - uT * 4.4) * 0.026 * exp(-egD * 1.7) * step(1.5, aGardenShore.z) * egEdge;
  wg += aGardenShore.xy / egD * egRing;
  objectNormal = normalize(vec3(-wg.x, 1.0, -wg.y));`)
      .replace('vShore = 1.0 - max(abs(uv.x - 0.5), abs(uv.y - 0.5)) * 2.0;', 'vShore = max(0.0, gardenEdge());')
      .replace('transformed.y += wvH(wpos.xz) * uAmp + ripH(wpos.xz);', 'transformed.y += (wvH(wpos.xz) * uAmp + ripH(wpos.xz)) * smoothstep(0.0, 0.14, gardenEdge());');
    sh.fragmentShader = sh.fragmentShader.replace('clamp(foam, 0.0, 1.0) * 0.75', 'clamp(foam, 0.0, 1.0) * 0.18');
    if (pool) sh.fragmentShader = sh.fragmentShader.replace('vec3(0.16, 0.34, 0.30), deepC = vec3(0.035, 0.115, 0.105)', 'vec3(0.18, 0.39, 0.38), deepC = vec3(0.055, 0.20, 0.22)');
  };
  m.customProgramCacheKey = () => `estate-water-v1:${key}`;
  WATER.set(key, m); return m;
}
function waterGeometry(w, d, shape = 'rect') {
  const g = new THREE.PlaneGeometry(w, d, Math.max(2, Math.ceil(w / 1.2)), Math.max(2, Math.ceil(d / 1.2)));
  g.rotateX(-Math.PI / 2);
  const p = g.attributes.position, shore = new Float32Array(p.count * 3), ellipse = shape !== 'rect';
  for (let i = 0; i < p.count; i++) {
    let u = p.getX(i) / (w / 2), v = p.getZ(i) / (d / 2);
    if (ellipse) { const k = Math.max(Math.abs(u), Math.abs(v)) / (Math.hypot(u, v) || 1); u *= k; v *= k; p.setXYZ(i, u * w / 2, 0, v * d / 2); }
    shore.set([u, v, shape === 'fountain' ? 2 : ellipse ? 1 : 0], i * 3);
  }
  g.setAttribute('aGardenShore', new THREE.BufferAttribute(shore, 3)); g.computeVertexNormals();
  g.computeBoundingBox(); g.boundingBox.expandByScalar(0.08); g.computeBoundingSphere(); g.boundingSphere.radius += 0.08;
  return g;
}

/** Add estate-local paths, apron, and the ACTUAL mansions.waterParts features.
 * options.waterParts accepts an array or waterParts(m) function; omission uses the
 * canonical function. options.assets=false is for structural tests only, not a
 * visual fallback. options.apron=false suppresses the legacy main-door apron.
 * Returns THREE.Group with .group (self), .ready, .update(t,dt), .dispose(). */
export function addEstateGrounds(parent, m, options = {}) {
  if (!m?.layout) throw new TypeError('addEstateGrounds requires an estate with layout');
  const g = new THREE.Group(); g.name = `estate-grounds:${m.h ?? m.style ?? ''}`;
  g.userData.dynamic = true; g.userData.shared = true; g.userData.noCollide = true;
  const ownedGeo = new Set(), ownedMat = new Set(), instances = new Set(), batches = new Map(), borrowedRoots = [];
  const A = archMats(), villa = m.kind === 'villa', r = rand((finite(m.h, finite(m.k)) + 1) * 71237);
  const materials = new Map(), placements = { shrub: [], flower: [], lotus: [], pebble: [] };
  let disposed = false;
  const input = options.waterParts;
  const parts = (Array.isArray(input) ? input : typeof input === 'function' ? input(m) : estateWaterParts(m)).filter((p) => p && Number.isFinite(p.x) && Number.isFinite(p.z));
  const paths = (m.layout.paths || []).filter(dimensions);
  g.userData.grounds = { version: 1, paths: paths.length, parts: parts.length, missingAssets: [] };
  function material(key, source = A.stone, color) {
    if (materials.has(key)) return materials.get(key);
    const mt = preserveShader(source, source.clone()); mt.vertexColors = true;
    if (color) mt.color.set(color);
    materials.set(key, mt); ownedMat.add(mt); return mt;
  }
  const stone = material('stone'), floor = material('floor', A.floor), coping = material('coping', A.stone, '#c7bfae');
  const wet = material('wet', A.stone, '#647265'); wet.roughness = 0.75;
  const soil = material('soil', A.floor, '#62513b'); soil.normalScale.set(0.65, 0.65);
  const moss = material('moss', A.floor, '#77805b'); moss.normalScale.set(0.45, 0.45);

  // All static additions are merged per material and local 48 m cell. Varying
  // vertex albedo gives joints/contact ageing without new textures or draw calls.
  function add(mt, geo, { contact = 0, variation = 0.08, uv = true, cast = true } = {}) {
    const src = geo;
    if (uv) geo = boxUV(geo, { span: SPAN[mt.userData?.tiled] || SPAN.stone });
    if (geo !== src) src.dispose();
    if (geo.index) { const old = geo; geo = old.toNonIndexed(); old.dispose(); }
    const p = geo.attributes.position, colors = new Float32Array(p.count * 3), k = 1 + (r() - 0.5) * variation;
    geo.computeBoundingBox(); const bb = geo.boundingBox, cx = (bb.min.x + bb.max.x) / 2, cz = (bb.min.z + bb.max.z) / 2;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i), stain = contact * (1 - THREE.MathUtils.smoothstep(y, bb.min.y, bb.min.y + Math.min(0.28, bb.max.y - bb.min.y + 0.001)));
      colors.set([k * (1 - stain * 0.35), k * (1 - stain * 0.22), k * (1 - stain * 0.38)], i * 3);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    for (const key of Object.keys(geo.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(key)) geo.deleteAttribute(key);
    if (!geo.attributes.uv) geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(p.count * 2), 2));
    const key = `${mt.uuid}:${cast}:${Math.floor(cx / CELL)}:${Math.floor(cz / CELL)}`;
    if (!batches.has(key)) batches.set(key, { mt, cast, list: [] }); batches.get(key).list.push(geo);
  }
  function masonry(mt, w, h, d, x, y, z, ry = 0, opt) { if (w > 0.012 && h > 0.006 && d > 0.012) add(mt, block(w, h, d, x, y, z, ry), opt); }
  function flush() {
    for (const { mt, cast, list } of batches.values()) {
      const geo = mergeGeometries(list, false); for (const old of list) old.dispose();
      if (!geo) throw new Error('Estate grounds geometry attributes do not match');
      ownedGeo.add(geo); geo.computeBoundingSphere();
      const mesh = new THREE.Mesh(geo, mt); mesh.name = `grounds:${[...materials].find(([, v]) => v === mt)?.[0] || 'detail'}`;
      mesh.castShadow = cast; mesh.receiveShadow = true; mesh.matrixAutoUpdate = false; mesh.updateMatrix(); g.add(mesh);
    }
    batches.clear();
  }
  function surface(p, y, shape = 'rect', pool = false) {
    const w = shape === 'rect' ? p.w : shape === 'fountain' ? p.r * 2 : p.rx * 2, d = shape === 'rect' ? p.d : shape === 'fountain' ? p.r * 2 : p.rz * 2;
    if (!(w > 0 && d > 0 && Number.isFinite(w + d))) return;
    const geo = waterGeometry(w, d, shape); ownedGeo.add(geo);
    const mesh = new THREE.Mesh(geo, gardenWater(pool)); mesh.name = `grounds:water:${shape}`;
    mesh.position.set(p.x, y, p.z); mesh.receiveShadow = true; mesh.userData.dynamic = true;
    mesh.userData.waterPart = { shape, x: p.x, z: p.z, w, d, y }; g.add(mesh);
  }
  function adopt(root) {
    borrowedRoots.push(root);
    root.traverse((o) => {
      if (!o.isMesh) return;
      if (o.isInstancedMesh) instances.add(o);
      let shared = false; for (let p = o; p; p = p.parent) { if (p.userData.shared) shared = true; if (p === root) break; }
      if (!shared && o.geometry) ownedGeo.add(o.geometry);
    });
    g.add(root);
  }
  function plant(kind, x, y, z, w, h, d, ry = r() * TAU, variant = -1) {
    const limit = villa ? { shrub: 64, flower: 32, lotus: 16, pebble: 40 } : { shrub: 240, flower: 144, lotus: 42, pebble: 100 };
    if (placements[kind].length >= limit[kind]) return;
    placements[kind].push({ x, y, z, w, h, d, ry, variant, tint: 0.91 + r() * 0.18, phase: r() * 0.1 - 0.05 });
  }
  // Slim flush borders stay INSIDE each walkable footprint, not beside it; rotated
  // paths/aprons are transformed once as a whole (including grain and edging).
  function pave(p) {
    const wood = /wood|plank|deck|timber|engawa/i.test(p.surface || ''), gravel = /gravel|sand|zen/i.test(p.surface || ''), brick = /brick|terracotta/i.test(p.surface || '');
    const mt = wood ? material('deck', A.plank) : gravel ? material('path-gravel', A.floor, '#bcb5a3') : brick ? material('path-brick', A.brick, '#a98165') : floor;
    const min = Math.min(p.w, p.d), trim = Math.min(0.18, min * 0.1), ry = finite(p.ry);
    masonry(mt, p.w, 0.055, p.d, p.x, 0.005, p.z, ry, { cast: false, contact: 0.12 });
    if (gravel) return;
    const n = Math.max(1, Math.ceil(p.d / 2.4)), step = p.d / n;
    for (const side of [-1, 1]) for (let i = 0; i < n; i++) {
      const q = framePoint(p, side * (p.w / 2 - trim / 2), -p.d / 2 + step * (i + 0.5));
      masonry(wood ? mt : coping, trim, 0.058, step - 0.018, q.x, 0.004, q.z, ry, { cast: false, contact: 0.2 });
    }
  }
  for (const p of paths) pave(p);
  const main = m.layout.buildings?.[0];
  if (options.apron !== false && main && dimensions(main)) {
    const d = villa ? 1.6 : 5, at = framePoint(main, 0, main.d / 2 + finite(main.plinth) + d / 2 + 0.6);
    const apron = { ...at, w: main.w + (villa ? 0 : 6), d, ry: finite(main.ry), surface: main.surface || 'stone' };
    pave(apron); g.userData.grounds.apron = apron;
  }
  function border(p, width = 0.15, h = 0.18, outer = 0) {
    for (const s of [-1, 1]) {
      masonry(coping, p.w + 2 * outer, h, width, p.x, -0.025, p.z + s * (p.d / 2 + outer - width / 2), 0, { contact: 0.7 });
      masonry(coping, width, h, Math.max(0.02, p.d + 2 * outer - 2 * width), p.x + s * (p.w / 2 + outer - width / 2), -0.025, p.z, 0, { contact: 0.7 });
    }
  }
  function basin(p) {
    // Keep the old 0.30 m coping centred on the canonical water edge; widening
    // the basin would steal space from the dry routes between adjacent rills.
    border(p, 0.3, 0.4, 0.15);
    masonry(wet, Math.max(0.1, p.w - 0.3), 0.065, Math.max(0.1, p.d - 0.3), p.x, 0.055, p.z, 0, { contact: 0.4, cast: false });
    for (const side of [-1, 1]) {
      masonry(wet, p.w - 0.2, 0.07, 0.035, p.x, 0.205, p.z + side * (p.d / 2 - 0.145), 0, { cast: false });
      masonry(wet, 0.035, 0.07, p.d - 0.3, p.x + side * (p.w / 2 - 0.145), 0.205, p.z, 0, { cast: false });
    }
    surface(p, 0.25, 'rect', p.kind === 'pool');
    // End courses/expansion joints read as cut stone, not a single plastic box.
    const n = Math.min(20, Math.ceil(p.d / 1.4));
    for (const side of [-1, 1]) for (let i = 0; i < n; i++) {
      const z = p.z - p.d / 2 + (i + 0.5) * p.d / n;
      masonry(coping, 0.3, 0.08, p.d / n - 0.025, p.x + side * p.w / 2, 0.35, z, 0, { contact: 0.25 });
    }
  }
  function fountain(p) {
    const rr = p.r, s = Math.min(1, rr / 0.9), wall = Math.min(0.24, rr * 0.17);
    add(stone, turned([[0, 0.02], [rr * 0.92, 0.02], [rr, 0.08], [rr, 0.16], [rr * 0.96, 0.21], [0, 0.21]], p.x, p.z), { contact: 0.7 });
    add(coping, ring(rr * 0.97, rr * 0.97, wall, 0.16, 0.38 * s, p.x, p.z), { contact: 0.7 });
    const inner = rr * 0.97 - wall + 0.015;
    const bed = new THREE.CircleGeometry(inner, 40); bed.rotateX(-Math.PI / 2); bed.translate(p.x, 0.23, p.z); add(wet, bed, { cast: false });
    surface({ ...p, r: inner }, 0.45 * s, 'fountain');
    const stem = [[0, 0.22], [rr * 0.19, 0.22], [rr * 0.21, 0.31], [rr * 0.21, 0.4], [rr * 0.14, 0.46], [rr * 0.115, 0.65], [rr * 0.09, 1.25], [rr * 0.14, 1.38], [rr * 0.17, 1.44], [rr * 0.17, 1.5]];
    // Radius already uses rr; only the vertical profile follows the small-lot scale.
    add(stone, turned(stem.map(([x, y]) => [x, y * s]), p.x, p.z), { contact: 0.45 });
    add(coping, turned([[0, 1.42 * s], [rr * 0.15, 1.42 * s], [rr * 0.32, 1.59 * s], [rr * 0.44, 1.83 * s], [rr * 0.46, 1.94 * s], [rr * 0.45, 2.0 * s], [rr * 0.41, 2.0 * s], [rr * 0.39, 1.91 * s], [rr * 0.29, 1.71 * s], [rr * 0.12, 1.6 * s], [0, 1.6 * s]], p.x, p.z), { contact: 0.22 });
    surface({ ...p, r: rr * 0.385 }, 1.91 * s, 'fountain');
    const spray = material('spray', A.stone, '#d2e1d6'); spray.transparent = true; spray.opacity = 0.48; spray.depthWrite = false; spray.roughness = 0.2;
    const jets = [], count = villa ? 4 : 6;
    for (let i = 0; i < count; i++) {
      const a = i / count * TAU + 0.24, ca = Math.cos(a), sa = Math.sin(a);
      const points = [[rr * 0.36, 1.95 * s], [rr * 0.52, 1.75 * s], [rr * 0.62, 1.15 * s], [rr * 0.66, 0.46 * s]].map(([rad, y]) => new THREE.Vector3(p.x + ca * rad, y, p.z + sa * rad));
      jets.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 8, (villa ? 0.012 : 0.018), 4, false));
    }
    jets.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(p.x, 1.92 * s, p.z), new THREE.Vector3(p.x + 0.03, 2.35 * s, p.z), new THREE.Vector3(p.x + 0.09, 2.18 * s, p.z + 0.03)]), 8, 0.019 * s, 5, false));
    for (const jet of jets) add(spray, jet, { contact: 0, variation: 0.04, cast: false });
  }
  function parterre(p) {
    const edge = Math.min(0.13, p.w * 0.09, p.d * 0.09); border(p, edge, 0.16);
    masonry(soil, p.w - edge * 2, 0.08, p.d - edge * 2, p.x, 0.005, p.z, 0, { contact: 0.3, cast: false });
    // Boxwood-like low evergreen drifts, open soil and three flower species from
    // the authored Blender atlas. The bed footprint is never a hot-pink slab.
    const size = Math.min(0.75, p.w * 0.22, p.d * 0.25), inset = edge + size * 0.64;
    const ww = Math.max(0, p.w - 2 * inset), dd = Math.max(0, p.d - 2 * inset), per = (ww + dd) * 2;
    const n = Math.min(villa ? 18 : 48, Math.max(6, Math.ceil(per / Math.max(0.3, size * 0.8))));
    for (let i = 0; i < n; i++) {
      let u = (i + 0.5 + (r() - 0.5) * 0.35) / n * per, x, z;
      if (u < ww) { x = -ww / 2 + u; z = -dd / 2; }
      else if ((u -= ww) < dd) { x = ww / 2; z = -dd / 2 + u; }
      else if ((u -= dd) < ww) { x = ww / 2 - u; z = dd / 2; }
      else { u -= ww; x = -ww / 2; z = dd / 2 - u; }
      plant('shrub', p.x + x, 0.065, p.z + z, size * (0.8 + r() * 0.2), 0.42 + r() * 0.24, size * (0.78 + r() * 0.2), r() * TAU, i % 3);
    }
    const nFlowers = Math.min(villa ? 14 : 36, Math.max(6, Math.round(p.w * p.d * 0.36))), clearance = edge + 0.52;
    for (let i = 0; i < nFlowers; i++) {
      const a = r() * TAU, cluster = i % 3, cx = Math.sin(cluster * 2.2 + 0.5) * Math.max(0, p.w / 2 - 1.2) * 0.62, cz = Math.cos(cluster * 2.1) * Math.max(0, p.d / 2 - 0.8) * 0.6;
      const x = THREE.MathUtils.clamp(cx + Math.cos(a) * Math.sqrt(r()) * p.w * 0.18, -p.w / 2 + Math.min(clearance, p.w * 0.35), p.w / 2 - Math.min(clearance, p.w * 0.35));
      const z = THREE.MathUtils.clamp(cz + Math.sin(a) * Math.sqrt(r()) * p.d * 0.21, -p.d / 2 + Math.min(clearance, p.d * 0.35), p.d / 2 - Math.min(clearance, p.d * 0.35));
      const sz = Math.min(0.65, p.w * 0.28, p.d * 0.28) * (0.8 + r() * 0.25);
      plant('flower', p.x + x, 0.08, p.z + z, sz, 0.33 + r() * 0.18, sz);
    }
  }
  function gravel(p) {
    border(p, Math.min(0.14, Math.min(p.w, p.d) * 0.07), 0.12);
    const mt = material('raked-gravel', A.floor, '#d0c6ad'); mt.normalScale.set(0.36, 0.36); mt.roughness = 1;
    if (!mt.userData.gardenRaking) {
      const st = parts.filter((q) => q.shape === 'rock').slice(0, 5).map((q) => new THREE.Vector3(q.x, q.z, q.r));
      while (st.length < 5) st.push(new THREE.Vector3(1e5, 1e5, 0));
      const before = mt.onBeforeCompile;
      mt.onBeforeCompile = (sh) => {
        before(sh); sh.uniforms.uGardenStones = { value: st };
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vGardenP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGardenP = position;');
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vGardenP; uniform vec3 uGardenStones[5];
float gardenRake(vec2 p) {
  float v = sin(p.y * 36.0 + sin(p.x * 0.17) * 0.8);
  for (int i = 0; i < 5; i++) {
    float d = distance(p, uGardenStones[i].xy), radius = uGardenStones[i].z;
    float k = 1.0 - smoothstep(radius + 0.4, radius + 1.8, d);
    v = mix(v, sin((d - radius) * 36.0), k);
  } return v;
}`)
          .replace('#include <color_fragment>', `#include <color_fragment>
float egRake = gardenRake(vGardenP.xz);
float egGrain = fract(sin(dot(floor(vGardenP.xz * 85.0), vec2(12.9898,78.233))) * 43758.5453);
diffuseColor.rgb *= (0.92 + egRake * 0.065) * (0.91 + egGrain * 0.15);`)
          .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
vec3 egDx = dFdx(-vViewPosition), egDy = dFdy(-vViewPosition);
vec3 egR1 = cross(egDy, normal), egR2 = cross(normal, egDx);
float egDet = dot(egDx, egR1), egHeight = egRake * 0.0024;
normal = normalize(abs(egDet) * normal - sign(egDet) * (dFdx(egHeight) * egR1 + dFdy(egHeight) * egR2));`);
      };
      mt.customProgramCacheKey = () => 'estate-raked-gravel-v1'; mt.userData.gardenRaking = true;
    }
    masonry(mt, Math.max(0.1, p.w - 0.2), 0.035, Math.max(0.1, p.d - 0.2), p.x, 0.012, p.z, 0, { contact: 0.12, cast: false });
    const stones = parts.filter((q) => q.shape === 'rock' && inRect(p, q.x, q.z));
    for (const q of stones) {
      const rad = q.r * 0.8;
      add(moss, ring(rad * 1.22, rad * 0.88, Math.max(0.06, rad * 0.55), 0.042, 0.02, q.x, q.z, 20), { cast: false, variation: 0.2 });
      for (let i = 0; i < 6; i++) {
        const a = r() * TAU, rr = q.r * (0.8 + r() * 0.5), x = q.x + Math.cos(a) * rr, z = q.z + Math.sin(a) * rr;
        if (inRect(p, x, z, -0.25)) plant('pebble', x, 0.035, z, 0.12 + r() * 0.1, 0.04 + r() * 0.04, 0.1 + r() * 0.12);
      }
    }
  }
  function pond(p) {
    // Reuse the existing rim/rock variants at the canonical pond dimensions.
    adopt(pondRim(p, finite(m.h, 1) + 1));
    const sh = new THREE.Shape(); sh.absellipse(0, 0, p.rx, p.rz, 0, TAU);
    const bed = new THREE.ShapeGeometry(sh, 48); bed.rotateX(-Math.PI / 2); bed.translate(p.x, 0.065, p.z); add(wet, bed, { cast: false });
    surface(p, 0.12, 'ellipse');
    // Low stone bridge: deck TOP equals mansionSolids' 0.45 m platform. Its
    // original x/z0/z1/w stay authoritative, and the 0.32 m rim passes below it.
    if (p.bridge) {
      const b = p.bridge, len = Math.abs(b.z1 - b.z0), z = (b.z0 + b.z1) / 2;
      masonry(stone, b.w, 0.21, len, b.x, 0.24, z, 0, { contact: 0.6 });
      for (const side of [-1, 1]) {
        const x = b.x + side * (b.w / 2 - 0.09), n = Math.max(2, Math.ceil(len / 1.6));
        masonry(coping, 0.14, 0.12, len, x, 1.0, z, 0, { contact: 0.15 });
        for (let i = 0; i <= n; i++) {
          const zz = z - len / 2 + i * len / n;
          masonry(stone, 0.18, 0.58, 0.18, x, 0.45, zz, 0, { contact: 0.35 });
          masonry(coping, 0.23, 0.1, 0.23, x, 1.02, zz, 0, { contact: 0.15 });
        }
      }
    }
    const n = Math.min(villa ? 10 : 28, Math.max(5, Math.round((p.rx + p.rz) * 0.7)));
    for (let i = 0; i < n; i++) {
      const a = r() * TAU, x = p.x + Math.cos(a) * p.rx * (0.55 + r() * 0.2), z = p.z + Math.sin(a) * p.rz * (0.58 + r() * 0.16);
      if (p.bridge && Math.abs(x - p.bridge.x) < p.bridge.w / 2 + 0.8) continue;
      const s = villa ? 0.35 + r() * 0.2 : 0.5 + r() * 0.3;
      plant('lotus', x, 0.125, z, s, s * 0.65, s, r() * TAU, i % 3);
    }
    // Moss and sparse underplanting lie on the planted outer bank, never in the
    // bridge entrance, an authored path, building, pavilion or furnishing zone.
    for (let i = 0; i < (villa ? 4 : 10); i++) {
      const a = r() * TAU, x = p.x + Math.cos(a) * (p.rx + 0.95), z = p.z + Math.sin(a) * (p.rz + 0.95);
      if (p.bridge && Math.abs(x - p.bridge.x) < p.bridge.w / 2 + 0.8) continue;
      if ([...paths, ...(m.layout.buildings || []), ...(m.layout.pavs || []), ...(m.zones || [])].some((q) => dimensions(q) && inRect(q, x, z, 0.7))) continue;
      if (Math.abs(x) > m.W / 2 - 1 || Math.abs(z) > m.D / 2 - 1) continue;
      plant('shrub', x, 0.01, z, 0.55 + r() * 0.25, 0.35 + r() * 0.35, 0.6, r() * TAU, i % 3);
    }
  }
  for (const p of parts) {
    if (p.shape === 'rect' && dimensions(p)) basin(p);
    else if (p.shape === 'hedge' && dimensions(p)) parterre(p);
    else if (p.shape === 'gravel' && dimensions(p)) gravel(p);
    else if (p.shape === 'fountain' && p.r > 0 && Number.isFinite(p.r)) fountain(p);
    else if (p.shape === 'ellipse' && p.rx > 0 && p.rz > 0 && Number.isFinite(p.rx + p.rz)) pond(p);
  }
  const zenStones = parts.filter((p) => p.shape === 'rock' && p.r > 0 && Number.isFinite(p.r));
  if (zenStones.length) adopt(rocks(zenStones.map((p, i) => ({ x: p.x, z: p.z, y: 0.02, s: p.r * 0.7, ry: i * 2.3, taihu: false }))));

  // Bàn Bản Vẽ Kiến Trúc (lectern) đặt ngay tiền sân trong cổng — cùng tọa độ chuẩn với va chạm mansions.js
  const { x: lecternX, z: lecternZ } = estateLecternPos(m);
  {
    const wood = material('lectern-wood', A.plank, '#6c4930');
    const paper = material('lectern-paper', A.plasterWhite, '#f0e5c8');
    masonry(coping, 0.76, 0.14, 0.62, lecternX, 0, lecternZ, 0, { contact: 0.6 });
    masonry(wood, 0.24, 0.92, 0.22, lecternX, 0.14, lecternZ, 0, { contact: 0.3 });
    const board = block(0.86, 0.07, 0.62, 0, 0, 0, 0, 0.015);
    board.rotateX(0.32); board.translate(lecternX, 1.08, lecternZ); add(wood, board, { contact: 0.1 });
    const sheet = block(0.72, 0.02, 0.48, 0, 0.045, 0, 0, 0.005);
    sheet.rotateX(0.32); sheet.translate(lecternX, 1.08, lecternZ); add(paper, sheet, { cast: false });
  }

  // Đèn sân vườn tương tác (accents.lanterns): trụ đá/sắt/bazan vát cạnh + lõi kính phát sáng bật/tắt mượt qua bể lights.js
  const lanternState = [];
  const lanternList = m.layout.accents?.lanterns || [];
  const fam = m.S?.fam || 'asian';
  for (let li = 0; li < lanternList.length; li++) {
    const pt = lanternList[li];
    if (!Number.isFinite(pt?.x) || !Number.isFinite(pt?.z)) continue;
    const hScale = villa ? 0.76 : 1.0;
    const bodyMat = fam === 'modern' ? material('lantern-metal', A.stone, '#494f56') : fam === 'western' ? material('lantern-iron', A.stone, '#3c3e42') : coping;
    // Bệ + thân cột + mũ đèn vát cạnh thật
    masonry(stone, 0.56 * hScale, 0.16 * hScale, 0.56 * hScale, pt.x, 0, pt.z, 0, { contact: 0.7 });
    masonry(bodyMat, 0.24 * hScale, 1.05 * hScale, 0.24 * hScale, pt.x, 0.16 * hScale, pt.z, 0, { contact: 0.35 });
    masonry(bodyMat, 0.46 * hScale, 0.12 * hScale, 0.46 * hScale, pt.x, 1.21 * hScale, pt.z, 0, { contact: 0.2 });
    if (fam !== 'modern') {
      masonry(bodyMat, 0.66 * hScale, 0.16 * hScale, 0.66 * hScale, pt.x, 1.66 * hScale, pt.z, Math.PI / 4, { contact: 0.15 });
      masonry(bodyMat, 0.22 * hScale, 0.18 * hScale, 0.22 * hScale, pt.x, 1.82 * hScale, pt.z, Math.PI / 4, { contact: 0.1 });
    } else {
      masonry(bodyMat, 0.40 * hScale, 0.10 * hScale, 0.40 * hScale, pt.x, 1.64 * hScale, pt.z, 0, { contact: 0.1 });
    }
    // Lõi kính phát sáng riêng để bật/tắt từng cây đèn
    const glowMat = new THREE.MeshStandardMaterial({
      color: '#ffe5b0', emissive: '#ffb84d', emissiveIntensity: 1.05, roughness: 0.32, metalness: 0.05,
    });
    ownedMat.add(glowMat);
    const coreGeo = new THREE.BoxGeometry(0.30 * hScale, 0.34 * hScale, 0.30 * hScale);
    ownedGeo.add(coreGeo);
    const coreMesh = new THREE.Mesh(coreGeo, glowMat);
    coreMesh.name = `grounds:lantern-core:${li}`;
    coreMesh.position.set(pt.x, 1.48 * hScale, pt.z);
    g.add(coreMesh);
    let lightRef = null;
    if (typeof m.toWorld === 'function' && li < (villa ? 2 : 6)) {
      const w = m.toWorld(pt.x, pt.z);
      lightRef = addLight(w.x, 1.55 * hScale, w.z, { color: '#ffb556', power: 0.85 });
    }
    lanternState.push({ id: li, tag: pt.tag || `Đèn sân vườn ${li + 1}`, x: pt.x, z: pt.z, on: true, mat: glowMat, lightRef });
  }

  flush();

  // Bình / đỉnh trang trí tiểu cảnh từ Blender (estate_urn_0..2 trong estate-fixtures.glb)
  async function populateUrns() {
    const urns = m.layout.accents?.urns || [];
    if (!urns.length || options.assets === false) return;
    const gltf = await loadModel('estate-fixtures');
    if (disposed || !gltf?.scene) return;
    const styleIdx = Math.max(0, Math.min(2, m.layout.accents?.urnStyle ?? (fam === 'modern' ? 2 : fam === 'western' || fam === 'mughal' ? 1 : 0)));
    let rootNode = null;
    gltf.scene.traverse((node) => {
      if (!rootNode && node.name === `estate_urn_${styleIdx}`) rootNode = node;
    });
    if (!rootNode) gltf.scene.traverse((node) => { if (!rootNode && /^estate_urn_/i.test(node.name || '')) rootNode = node; });
    if (!rootNode) return;
    rootNode.updateWorldMatrix(true, true);
    const inv = rootNode.matrixWorld.clone().invert();
    const bb = new THREE.Box3().makeEmpty();
    const meshes = [];
    rootNode.traverse((n) => {
      if (!n.isMesh || !n.geometry || Array.isArray(n.material)) return;
      n.geometry.computeBoundingBox?.();
      if (!n.geometry.boundingBox) return;
      const rel = inv.clone().multiply(n.matrixWorld);
      bb.union(n.geometry.boundingBox.clone().applyMatrix4(rel));
      meshes.push({ node: n, rel });
    });
    if (!meshes.length || bb.isEmpty()) return;
    const sz = bb.getSize(new THREE.Vector3()), cen = bb.getCenter(new THREE.Vector3());
    const targetH = villa ? 0.88 : 1.32;
    const sc = targetH / Math.max(0.01, sz.y);
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(sc, sc, sc);
    const shift = new THREE.Matrix4().makeTranslation(-cen.x, -bb.min.y, -cen.z);
    for (const { node, rel } of meshes) {
      const geo = node.geometry.clone().applyMatrix4(shift.clone().multiply(rel));
      ownedGeo.add(geo);
      const im = new THREE.InstancedMesh(geo, node.material, urns.length);
      instances.add(im);
      im.name = `grounds:urn:${styleIdx}`;
      urns.forEach((pt, idx) => {
        Q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), (idx * 1.1) % TAU);
        M.compose(P.set(pt.x, 0, pt.z), Q, S);
        im.setMatrixAt(idx, M);
      });
      im.instanceMatrix.needsUpdate = true;
      im.computeBoundingSphere();
      im.castShadow = true; im.receiveShadow = true; im.userData.dynamic = true;
      g.add(im);
    }
  }

  // Normalize a Blender VARIANT (not a whole file containing several variants),
  // retain its UV/vertex colour, then instance per source material/48 m cell.
  // Material maps are borrowed; normalized geometry and material clones are ours.
  async function populate(kind, id) {
    const items = placements[kind]; if (!items.length || options.assets === false) return;
    const gltf = await loadModel(id); if (disposed) return;
    if (!gltf?.scene) { g.userData.grounds.missingAssets.push(id); return; }
    const source = gltf.scene; source.updateMatrixWorld(true);
    let variants = source.children.filter((o) => { let yes = false; o.traverse((n) => { if (n.isMesh) yes = true; }); return yes; });
    if (kind === 'shrub') variants.sort((a, b) => { const rank = (n) => /fern/i.test(n) ? 0 : /weed/i.test(n) ? 1 : 2; return rank(a.name) - rank(b.name); });
    if (kind === 'lotus') variants = variants.filter((o) => !/duckweed|young/i.test(o.name));
    if (!variants.length) return;
    const mtCache = new Map(), matFor = (src) => {
      if (mtCache.has(src.uuid)) return mtCache.get(src.uuid);
      const mt = preserveShader(src, src.clone()); mt.metalness = 0; mt.roughness = Math.max(0.75, mt.roughness); mt.transparent = false;
      if (kind === 'pebble') { mt.map = A.stone.map; mt.normalMap = A.stone.normalMap; mt.normalScale.set(0.5, 0.5); }
      else {
        const before = mt.onBeforeCompile;
        mt.onBeforeCompile = (sh) => {
          before(sh); sh.uniforms.uGardenTime = SHARED_UNIFORMS.uT; sh.uniforms.uGardenWindA = SHARED_UNIFORMS.uWindA;
          sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uGardenTime; uniform float uGardenWindA;')
            .replace('#include <begin_vertex>', `#include <begin_vertex>
vec4 egP = vec4(position, 1.0);
#ifdef USE_INSTANCING
 egP = instanceMatrix * egP;
#endif
float egSway = sin(uGardenTime * 1.25 + egP.x * 0.8 + egP.z * 0.6) * 0.026 * pow(max(position.y, 0.0), 2.0);
transformed.xz += vec2(cos(uGardenWindA), sin(uGardenWindA)) * egSway;
${kind === 'lotus' ? 'transformed.y += sin(uGardenTime * 0.9 + egP.x * 0.8 + egP.z * 0.6) * 0.006;' : ''}`);
        };
        mt.customProgramCacheKey = () => `estate-plant-wind-v1:${kind === 'lotus' ? 'floating' : 'rooted'}`;
      }
      ownedMat.add(mt); mtCache.set(src.uuid, mt); return mt;
    };
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(), C = new THREE.Color();
    for (let vi = 0; vi < variants.length; vi++) {
      const variant = variants[vi], list = items.filter((it, i) => (it.variant < 0 ? i % variants.length : it.variant % variants.length) === vi); if (!list.length) continue;
      const bb = new THREE.Box3().setFromObject(variant), sz = bb.getSize(new THREE.Vector3()), center = bb.getCenter(new THREE.Vector3());
      const normalizer = new THREE.Matrix4().makeScale(1 / (sz.x || 1), 1 / (sz.y || 1), 1 / (sz.z || 1)).multiply(new THREE.Matrix4().makeTranslation(-center.x, -bb.min.y, -center.z));
      variant.traverse((o) => {
        if (!o.isMesh || Array.isArray(o.material)) return;
        const geo = o.geometry.clone().applyMatrix4(normalizer.clone().multiply(o.matrixWorld)); ownedGeo.add(geo);
        if (kind === 'pebble') { const mapped = boxUV(geo, { span: 0.45 }); if (mapped !== geo) { ownedGeo.delete(geo); geo.dispose(); ownedGeo.add(mapped); } stamp(mapped); }
        else stamp(geo);
        function stamp(geometry) {
          const byCell = new Map(); for (const it of list) { const key = `${Math.floor(it.x / CELL)}:${Math.floor(it.z / CELL)}`; if (!byCell.has(key)) byCell.set(key, []); byCell.get(key).push(it); }
          for (const cell of byCell.values()) {
            const im = new THREE.InstancedMesh(geometry, matFor(o.material), cell.length); instances.add(im); im.name = `grounds:${kind}:${variant.name}`;
            cell.forEach((it, i) => { E.set(kind === 'lotus' ? 0 : it.phase, it.ry, kind === 'lotus' ? 0 : -it.phase * 0.7); Q.setFromEuler(E); M.compose(P.set(it.x, it.y, it.z), Q, S.set(it.w, it.h, it.d)); im.setMatrixAt(i, M); im.setColorAt(i, C.setRGB(it.tint, it.tint, it.tint * 0.97)); });
            im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
            im.computeBoundingSphere(); if (im.boundingSphere) im.boundingSphere.radius += 0.12;
            im.castShadow = false; im.receiveShadow = true; im.userData.dynamic = true; g.add(im);
          }
        }
      });
    }
  }
  g.group = g;
  g.lectern = { x: lecternX, z: lecternZ };
  g.lanterns = lanternState;
  g.toggleLantern = (idx) => {
    const it = lanternState[idx];
    if (!it) return null;
    it.on = !it.on;
    it.mat.emissiveIntensity = it.on ? 1.05 : 0.05;
    it.mat.color.set(it.on ? '#ffe5b0' : '#7b7468');
    it.mat.needsUpdate = true;
    if (it.lightRef) it.lightRef.power = it.on ? 0.85 : 0;
    return { on: it.on, tag: it.tag };
  };
  g.ready = Promise.all([
    populate('shrub', 'lib_lib_shrub_under.lod'), populate('flower', 'lib_lib_flower_meadow.lod'),
    populate('lotus', 'lib_lib_lotus3d.lod'), populate('pebble', 'lib_lib_rock_pebble.lod'),
    populateUrns(),
  ]).then(() => g).catch((e) => { if (!disposed) g.userData.grounds.assetError = String(e?.message || e); return g; });
  // World3d ticks shared water/wind once for the entire scene. This explicit no-op
  // keeps integration uniform with estateTrees without advancing a shared clock
  // once per estate or storing callbacks that survive scene removal.
  g.update = () => !disposed;
  g.dispose = () => {
    if (disposed) return; disposed = true;
    for (const it of lanternState) {
      if (it.lightRef) { const idx = LIGHTS.indexOf(it.lightRef); if (idx >= 0) LIGHTS.splice(idx, 1); it.lightRef = null; }
    }
    lanternState.length = 0;
    for (const im of instances) im.dispose();
    for (const geo of ownedGeo) geo.dispose();
    for (const mt of ownedMat) mt.dispose();
    instances.clear(); ownedGeo.clear(); ownedMat.clear(); materials.clear();
    for (const list of Object.values(placements)) list.length = 0;
    borrowedRoots.length = 0; g.clear(); g.removeFromParent();
  };
  if (parent) parent.add(g);
  return g;
}

/** Standalone equivalent; the caller owns attaching/placing the returned group. */
export function estateGrounds(m, options = {}) { return addEstateGrounds(null, m, options); }
