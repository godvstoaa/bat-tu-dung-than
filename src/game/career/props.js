import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { getLang, tx, registerCanvasRedraw } from '../i18n.js';
import { registerSingleSeat, clearScope } from '../seating.js';

// All dimensions below are metres, relative to the location supplied by the controller.
// The visitor approaches along +Z. Nothing in this module chooses a world location.
const TAU = Math.PI * 2;
const UP = new THREE.Vector3(0, 1, 0);
const TITLES = {
  kitchen: ['BẾP ĐẠI HỒ', 'Chia phần · nấu thử · giao đúng'],
  joinery: ['XƯỞNG MỘC', 'Theo thớ · khớp mộng · thử ghế'],
  delivery: ['DỊCH TRẠM', 'Giữ lời hứa trong từng kiện hàng'],
  scribe: ['THƯ HỌA CÁC', 'Đọc kỹ · đối chiếu · giữ căn cứ'],
  stage: ['GÁNH HÁT', 'Để mọi người cùng nhìn thấy'],
  ledger: ['BÀN ĐỐI CHIẾU', 'Mỗi phiếu có một dấu vết'],
};
export const CAREER_FAMILIES = Object.freeze(Object.keys(TITLES));

function makeResources(low) {
  const geometries = new Set(), materials = new Set(), textures = new Set();
  const cache = new Map();
  let disposed = false;
  const ownGeometry = (g) => { geometries.add(g); return g; };
  const geometry = (key, make) => {
    if (!cache.has(key)) cache.set(key, ownGeometry(make()));
    return cache.get(key);
  };
  const material = (options) => {
    const m = new THREE.MeshStandardMaterial({ roughness: 0.8, ...options });
    materials.add(m); return m;
  };
  function canvas(w, h, paint) {
    if (typeof document === 'undefined') return null;
    const element = document.createElement('canvas'); element.width = w; element.height = h;
    const ctx = element.getContext('2d');
    if (!ctx) return null;
    paint(ctx, w, h);
    const texture = new THREE.CanvasTexture(element);
    texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = low ? 1 : 4;
    textures.add(texture);
    return { texture, ctx, width: w, height: h };
  }
  // Actual timber grain, used on modeled joinery and furniture, rather than a billboard.
  const grain = canvas(512, 256, (c, w, h) => {
    c.fillStyle = '#d8ba87'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 106; i++) {
      c.beginPath(); c.lineWidth = i % 5 ? 0.7 : 1.5;
      c.strokeStyle = i % 3 ? 'rgba(76,45,20,.13)' : 'rgba(255,239,196,.23)';
      for (let x = 0; x <= w; x += 8) {
        const y = i * h / 106 + Math.sin(x * 0.018 + i * 1.71) * 1.6 + Math.sin(x * 0.043 + i) * 0.6;
        if (x === 0) c.moveTo(x, y); else c.lineTo(x, y);
      }
      c.stroke();
    }
    for (let r = 16; r > 1; r -= 2) {
      c.strokeStyle = 'rgba(87,46,25,.14)'; c.beginPath(); c.ellipse(337, 122, r * 2.2, r * 0.43, 0.05, 0, TAU); c.stroke();
    }
  });
  const M = {
    wood: material({ color: 0xa77c4b, map: grain?.texture, roughness: 0.77 }),
    paleWood: material({ color: 0xe5c797, map: grain?.texture, roughness: 0.7 }),
    darkWood: material({ color: 0x63412d, map: grain?.texture, roughness: 0.82 }),
    iron: material({ color: 0x303839, metalness: 0.72, roughness: 0.48 }),
    copper: material({ color: 0xba7950, metalness: 0.7, roughness: 0.36 }),
    brass: material({ color: 0xc4a56a, metalness: 0.67, roughness: 0.38 }),
    stone: material({ color: 0x655f54, roughness: 0.96 }),
    clay: material({ color: 0x9e6149, roughness: 0.83 }),
    glaze: material({ color: 0x8eb7a2, roughness: 0.27, metalness: 0.06 }),
    porcelain: material({ color: 0xe8e2c9, roughness: 0.3 }),
    ink: material({ color: 0x232e2c, roughness: 0.4 }),
    paper: material({ color: 0xf3e8c8, roughness: 0.93, side: THREE.DoubleSide }),
    teal: material({ color: 0x316760, roughness: 0.9, side: THREE.DoubleSide }),
    red: material({ color: 0x934b40, roughness: 0.88, side: THREE.DoubleSide }),
    linen: material({ color: 0xd5c3a0, roughness: 1, side: THREE.DoubleSide }),
    rope: material({ color: 0xc6a675, roughness: 1 }),
    rice: material({ color: 0xf7efd7, roughness: 0.82 }),
    green: material({ color: 0x78964f, roughness: 0.8 }),
    meat: material({ color: 0xac6853, roughness: 0.61 }),
    skin: material({ color: 0xd9aa83, roughness: 0.9 }),
    soup: material({ color: 0xb59045, roughness: 0.27 }),
    seal: material({ color: 0xa74232, roughness: 0.48 }),
    glow: material({ color: 0xffd399, emissive: 0xffa34e, emissiveIntensity: 0.7, roughness: 0.6 }),
  };
  function mesh(parent, g, m, at = [0, 0, 0], rotation) {
    const o = new THREE.Mesh(g, m); o.position.fromArray(at);
    if (rotation) o.rotation.set(...rotation);
    o.castShadow = !low; o.receiveShadow = true; parent.add(o); return o;
  }
  function box(parent, size, at, m = M.wood, radius = 0.012) {
    const [w, h, d] = size, r = Math.min(radius, w / 3, h / 3, d / 3);
    return mesh(parent, geometry(`box:${size}:${r}`, () => r > 0
      ? new RoundedBoxGeometry(w, h, d, low ? 1 : 2, r)
      : new THREE.BoxGeometry(w, h, d)), m, at);
  }
  function cylinder(parent, r1, r2, height, at, m = M.wood, rotation) {
    return mesh(parent, geometry(`cyl:${r1}:${r2}:${height}`, () => new THREE.CylinderGeometry(r1, r2, height, low ? 12 : 24)), m, at, rotation);
  }
  function sphere(parent, size, at, m) {
    const o = mesh(parent, geometry('sphere', () => new THREE.SphereGeometry(1, low ? 10 : 16, low ? 6 : 10)), m, at);
    o.scale.fromArray(size); return o;
  }
  function ring(parent, radius, tube, at, m = M.copper, rotation = [-Math.PI / 2, 0, 0], arc = TAU) {
    return mesh(parent, geometry(`ring:${radius}:${tube}:${arc}`, () => new THREE.TorusGeometry(radius, tube, low ? 5 : 8, low ? 20 : 40, arc)), m, at, rotation);
  }
  function lathe(parent, points, at, m) {
    return mesh(parent, geometry(`lathe:${points.flat()}`, () => new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), low ? 18 : 32)), m, at);
  }
  function beam(parent, a, b, radius = 0.02, m = M.wood) {
    const av = new THREE.Vector3(...a), bv = new THREE.Vector3(...b), v = bv.clone().sub(av);
    const o = cylinder(parent, radius, radius, v.length(), av.add(bv).multiplyScalar(0.5).toArray(), m);
    o.quaternion.setFromUnitVectors(UP, v.normalize()); return o;
  }
  function curve(parent, points, radius = 0.015, m = M.rope) {
    const c = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
    return mesh(parent, ownGeometry(new THREE.TubeGeometry(c, low ? 10 : 20, radius, low ? 5 : 7, false)), m);
  }
  function group(parent, at = [0, 0, 0], dynamic = false) {
    const g = new THREE.Group(); g.position.fromArray(at); g.userData.careerDynamic = dynamic; parent.add(g); return g;
  }
  function label(parent, title, detail = '', width = 0.85, at = [0, 0, 0], height = 0.24) {
    height = Math.max(height, detail ? 0.32 : 0.23); width = Math.max(width, 0.68);
    const g = group(parent, at);
    box(g, [width + 0.045, height + 0.035, 0.035], [0, 0, 0], M.darkWood);
    let text = '';
    const paint = (c, w, h, lang = getLang()) => {
      c.fillStyle = '#eee0be'; c.fillRect(0, 0, w, h);
      c.fillStyle = '#386d62'; c.fillRect(0, 0, 11, h);
      c.strokeStyle = '#b59a65'; c.lineWidth = 3; c.strokeRect(18, 9, w - 29, h - 18);
      c.fillStyle = '#2c3530'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.font = '600 47px "Segoe UI", sans-serif'; c.fillText(tx(title, lang), w / 2 + 4, detail ? h * 0.36 : h * 0.51, w - 45);
      if (detail) { c.font = '30px "Segoe UI", sans-serif'; c.fillStyle = '#655c49'; c.fillText(tx(detail, lang), w / 2 + 4, h * 0.74, w - 42); }
    };
    const image = canvas(512, Math.max(120, Math.round(512 * height / width)), paint);
    if (image) registerCanvasRedraw(image.texture, (lang) => { if (!disposed) { paint(image.ctx, image.width, image.height, lang); image.texture.needsUpdate = true; } });
    const m = material({ color: image ? 0xffffff : 0xeee0be, map: image?.texture, roughness: 0.92 });
    const plane = mesh(g, geometry(`label:${width}:${height}`, () => new THREE.PlaneGeometry(width, height)), m, [0, 0, 0.020]);
    plane.castShadow = false;
    return { group: g, set(nextTitle, nextDetail = '') {
      const next = `${nextTitle}|${nextDetail}`;
      if (disposed || next === text) return;
      text = next; title = String(nextTitle); detail = String(nextDetail);
      if (image) { paint(image.ctx, image.width, image.height); image.texture.needsUpdate = true; }
    } };
  }
  function paper(parent, width, depth, at, lines = ['BẢN GHI', 'Đối chiếu trước khi xác nhận']) {
    const g = group(parent, at);
    box(g, [width, 0.009, depth], [0, 0, 0], M.paper, 0.002);
    const drawPaper = (c, w, h, lang = getLang()) => {
      c.fillStyle = '#f3e8c8'; c.fillRect(0, 0, w, h);
      c.fillStyle = '#37483e'; c.font = '600 32px "Segoe UI", sans-serif'; c.fillText(tx(lines[0], lang), 38, 52, w - 76);
      c.font = '23px "Segoe UI", sans-serif';
      lines.slice(1).forEach((line, i) => c.fillText(tx(line, lang), 38, 96 + 36 * i, w - 76));
      c.strokeStyle = '#b9aa85'; c.lineWidth = 1;
      for (let y = 200; y < h - 28; y += 27) { c.beginPath(); c.moveTo(38, y); c.lineTo(w - 38 - ((y / 27) % 3) * 18, y); c.stroke(); }
      c.strokeStyle = '#b9826a'; c.beginPath(); c.moveTo(24, 25); c.lineTo(24, h - 20); c.stroke();
    };
    const image = canvas(512, 384, drawPaper);
    if (image) registerCanvasRedraw(image.texture, (lang) => { if (!disposed) { drawPaper(image.ctx, image.width, image.height, lang); image.texture.needsUpdate = true; } });
    if (image) {
      const m = material({ map: image.texture, roughness: 0.98, side: THREE.DoubleSide });
      mesh(g, geometry(`paper:${width}:${depth}`, () => new THREE.PlaneGeometry(width, depth)), m, [0, 0.006, 0], [-Math.PI / 2, 0, 0]).castShadow = false;
    }
    return g;
  }
  // Bake only our fixed geometry; moving/interactive groups remain independent.
  // Cached GLB meshes are attached later by scene.js and never enter this ownership set.
  function batch(root) {
    root.updateMatrixWorld(true);
    const inverse = root.matrixWorld.clone().invert(), buckets = new Map();
    const walk = (node) => {
      for (const o of [...node.children]) {
        if (o.userData.careerDynamic || o.userData.careerObject) { if (o.isGroup) batch(o); continue; }
        if (o.isMesh && !Array.isArray(o.material) && !o.isInstancedMesh) {
          const key = `${o.material.uuid}:${o.castShadow}:${o.receiveShadow}`;
          if (!buckets.has(key)) buckets.set(key, { material: o.material, cast: o.castShadow, receive: o.receiveShadow, sources: [] });
          buckets.get(key).sources.push(o);
        } else if (o.isGroup) walk(o);
      }
    };
    walk(root);
    for (const b of buckets.values()) {
      if (b.sources.length < 2) continue;
      const parts = b.sources.map((o) => (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone())
        .applyMatrix4(new THREE.Matrix4().multiplyMatrices(inverse, o.matrixWorld)));
      const merged = mergeGeometries(parts, false); parts.forEach((p) => p.dispose());
      if (!merged) continue;
      const o = mesh(root, ownGeometry(merged), b.material); o.castShadow = b.cast; o.receiveShadow = b.receive;
      b.sources.forEach((source) => source.removeFromParent());
    }
  }
  function dispose() {
    if (disposed) return; disposed = true;
    geometries.forEach((g) => g.dispose()); materials.forEach((m) => m.dispose()); textures.forEach((t) => t.dispose());
    geometries.clear(); materials.clear(); textures.clear(); cache.clear();
  }
  return { low, M, material, canvas, geometry, ownGeometry, mesh, box, cylinder, sphere, ring, lathe, beam, curve, group, label, paper, batch, dispose };
}

// Clone only the named authored subtree, preserving the hierarchy and shared GPU
// assets. The wrapper provides a +Y-up motion pivot independent of Blender axes.
function artPart(source, name, at = null) {
  const node = source.getObjectByName(name);
  if (!node) return null;
  const pivot = new THREE.Group(), piece = node.clone(true);
  node.matrixWorld.decompose(pivot.position, piece.quaternion, piece.scale);
  piece.position.set(0, 0, 0);
  if (at) pivot.position.fromArray(at);
  pivot.add(piece);
  return pivot;
}
function table(A, parent, x, z, width = 2, depth = 1.1, top = 0.85) {
  const { group, box, M } = A, g = group(parent, [x, 0, z]);
  for (let i = 0; i < 5; i++) box(g, [width, 0.075, depth / 5 - 0.008], [0, top - 0.0375, -depth / 2 + (i + 0.5) * depth / 5], i % 2 ? M.wood : M.paleWood);
  for (const xx of [-width / 2 + 0.13, width / 2 - 0.13]) {
    for (const zz of [-depth / 2 + 0.12, depth / 2 - 0.12]) {
      box(g, [0.11, top - 0.075, 0.11], [xx, (top - 0.075) / 2, zz], M.darkWood);
      box(g, [0.125, 0.055, 0.125], [xx, 0.055, zz], M.iron);
    }
    box(g, [0.07, 0.1, depth - 0.15], [xx, 0.25, 0], M.wood);
  }
  box(g, [width - 0.15, 0.14, 0.06], [0, top - 0.15, depth / 2 - 0.06], M.darkWood);
  box(g, [width - 0.15, 0.09, 0.07], [0, 0.25, 0], M.wood);
  return g;
}
function tray(A, parent, width, depth, at, m = A.M.paleWood) {
  const g = A.group(parent, at);
  A.box(g, [width, 0.025, depth], [0, 0.0125, 0], m);
  for (const x of [-width / 2, width / 2]) A.box(g, [0.035, 0.11, depth], [x, 0.055, 0], m);
  for (const z of [-depth / 2, depth / 2]) A.box(g, [width, 0.11, 0.035], [0, 0.055, z], m);
  return g;
}
function bowl(A, parent, at, radius = 0.22, mat = A.M.glaze) {
  const g = A.group(parent, at);
  A.lathe(g, [[0, 0.018], [radius * 0.46, 0.018], [radius * 0.62, 0.04], [radius * 0.92, 0.15], [radius, 0.21], [radius - 0.015, 0.214], [radius * 0.83, 0.14], [radius * 0.46, 0.043], [0, 0.043]], [0, 0, 0], mat);
  A.ring(g, radius - 0.005, 0.012, [0, 0.21, 0], A.M.porcelain);
  return g;
}
function jar(A, parent, at, radius = 0.18, mat = A.M.clay) {
  const g = A.group(parent, at);
  A.lathe(g, [[0, 0], [radius * 0.63, 0], [radius, 0.08], [radius * 1.05, 0.25], [radius * 0.75, 0.35], [radius * 0.49, 0.39], [radius * 0.52, 0.43], [0, 0.43]], [0, 0, 0], mat);
  A.cylinder(g, radius * 0.59, radius * 0.56, 0.055, [0, 0.445, 0], A.M.darkWood);
  A.ring(g, radius * 0.58, 0.014, [0, 0.405, 0], A.M.rope);
  return g;
}
function stool(A, parent, at) {
  const g = A.group(parent, at);
  A.box(g, [0.42, 0.065, 0.34], [0, 0.43, 0], A.M.paleWood, 0.035);
  for (const x of [-0.14, 0.14]) for (const z of [-0.1, 0.1]) A.beam(g, [x * 1.2, 0.025, z * 1.2], [x, 0.405, z], 0.027, A.M.darkWood);
  for (const z of [-0.1, 0.1]) A.beam(g, [-0.16, 0.19, z], [0.16, 0.19, z], 0.018);
  return g;
}
function stamp(A, parent, at) {
  const g = A.group(parent, at, true);
  A.box(g, [0.15, 0.045, 0.14], [0, 0.0225, 0], A.M.copper);
  A.cylinder(g, 0.046, 0.068, 0.11, [0, 0.10, 0], A.M.darkWood);
  A.sphere(g, [0.068, 0.045, 0.058], [0, 0.17, 0], A.M.darkWood);
  return g;
}
function openBook(A, parent, at, title = 'SỔ ĐỐI CHIẾU') {
  const g = A.group(parent, at);
  for (const s of [-1, 1]) {
    A.box(g, [0.51, 0.025, 0.69], [s * 0.263, 0.014, 0], A.M.teal);
    for (let i = 0; i < 5; i++) A.box(g, [0.48, 0.008, 0.65], [s * 0.26, 0.035 + i * 0.008, 0], A.M.paper, 0.001);
    const page = A.paper(g, 0.48, 0.65, [s * 0.26, 0.075, 0], [s < 0 ? title : 'BẢN ĐỐI CHIẾU', s < 0 ? 'Giữ nguyên bản ghi gốc' : 'Ghi rõ phần đã kiểm', 'Không đoán phần còn thiếu']);
    page.rotation.z = -s * 0.045;
  }
  A.cylinder(g, 0.025, 0.025, 0.7, [0, 0.025, 0], A.M.darkWood, [Math.PI / 2, 0, 0]);
  A.box(g, [0.023, 0.003, 0.83], [-0.07, 0.082, 0.08], A.M.red, 0);
  const leaf = A.group(g, [0, 0.083, 0], true);
  A.paper(leaf, 0.48, 0.64, [0.255, 0, 0], ['GHI CHÚ', 'Đối chiếu từng dòng']);
  return { group: g, leaf };
}
function brushKit(A, parent, at) {
  const g = A.group(parent, at);
  A.box(g, [0.31, 0.045, 0.23], [0, 0.0225, 0], A.M.iron, 0.04);
  A.sphere(g, [0.105, 0.012, 0.068], [0, 0.05, 0], A.M.ink);
  const cup = bowl(A, g, [0.27, 0, -0.13], 0.095, A.M.porcelain); cup.scale.y = 1.3;
  for (let i = 0; i < 3; i++) {
    const p = A.group(g, [0.26 + i * 0.025, 0.18, -0.13]); p.rotation.z = (i - 1) * 0.12;
    A.cylinder(p, 0.012, 0.013, 0.37, [0, 0.15, 0], A.M.paleWood);
    A.cylinder(p, 0.015, 0.001, 0.075, [0, -0.07, 0], A.M.ink);
    A.ring(p, 0.014, 0.005, [0, -0.027, 0], A.M.brass);
  }
  return g;
}
function silhouette(A, parent) {
  const g = A.group(parent, [0, 0, 0], true);
  // A small, friendly robed worker remains usable while the existing rig loads.
  for (const x of [-0.095, 0.095]) {
    A.box(g, [0.12, 0.08, 0.24], [x, 0.045, 0.055], A.M.darkWood, 0.045);
    A.cylinder(g, 0.052, 0.048, 0.34, [x, 0.23, 0], A.M.ink);
  }
  A.lathe(g, [[0, 0.36], [0.24, 0.36], [0.205, 0.67], [0.17, 0.91], [0.19, 1.1], [0.115, 1.18], [0, 1.18]], [0, 0, 0], A.M.teal);
  A.box(g, [0.35, 0.07, 0.24], [0, 0.91, 0.012], A.M.red, 0.03);
  for (const s of [-1, 1]) {
    A.beam(g, [s * 0.17, 1.1, 0], [s * 0.3, 0.85, 0.06], 0.075, A.M.teal);
    A.beam(g, [s * 0.3, 0.85, 0.06], [s * 0.19, 0.81, 0.17], 0.058, A.M.teal);
    A.sphere(g, [0.045, 0.055, 0.042], [s * 0.17, 0.80, 0.18], A.M.skin);
  }
  A.cylinder(g, 0.055, 0.06, 0.11, [0, 1.19, 0], A.M.skin);
  A.sphere(g, [0.125, 0.16, 0.115], [0, 1.36, 0], A.M.skin);
  A.sphere(g, [0.127, 0.09, 0.118], [0, 1.46, -0.012], A.M.ink);
  A.sphere(g, [0.055, 0.05, 0.055], [0, 1.54, -0.035], A.M.ink);
  for (const x of [-0.042, 0.042]) A.sphere(g, [0.009, 0.012, 0.006], [x, 1.38, 0.106], A.M.ink);
  A.curve(g, [[-0.027, 1.315, 0.108], [0, 1.307, 0.116], [0.027, 1.315, 0.108]], 0.003, A.M.clay);
  return g;
}

function mineKitchenBackdrop(C) {
  const { A, root, solid } = C, { M } = A;
  const wall = A.group(root, [0, 0, -3.7], true);
  wall.name = 'career:kitchen:mine-backdrop';
  const mortar = A.material({ color: 0x393530, roughness: 1 });
  const slate = [0x57514a, 0x4a4945, 0x60574a, 0x4e4741].map((color) => A.material({ color, roughness: 0.97 }));
  const rock = A.geometry('mine-wall-rock', () => new THREE.DodecahedronGeometry(1, 0));
  A.box(wall, [9, 2.8, 0.32], [0, 1.4, 0], mortar, 0);
  // Offset the exposed rubble by course. The continuous dark core fills the joints.
  for (let row = 0; row < 5; row++) {
    const shift = row % 2 ? 0.47 : 0;
    for (let left = -4.95 + shift, col = 0; left < 4.5; left += 0.96, col++) {
      const x0 = Math.max(-4.48, left), x1 = Math.min(4.48, left + 0.98);
      if (x1 - x0 < 0.15) continue;
      const seed = row * 11 + col, y = 0.28 + row * 0.55 + Math.sin(seed * 2.31) * 0.035;
      const o = A.mesh(wall, rock, slate[(seed * 7 + row) % slate.length], [(x0 + x1) / 2, y, 0.17 + Math.cos(seed * 1.7) * 0.035], [0, 0, Math.sin(seed) * 0.13]);
      o.scale.set((x1 - x0) * 0.55, 0.29 + Math.cos(seed * 1.2) * 0.035, 0.16);
      o.castShadow = false;
    }
  }
  A.box(wall, [9.1, 0.21, 0.53], [0, 0.105, 0.06], slate[1], 0);
  solid('mine-rear-wall', 0, -3.7, 9.1, 0.68, 2.8);
  // Short buttresses only: the whole +Z approach remains open.
  for (const x of [-4.23, 4.23]) {
    A.box(wall, [0.54, 1.08, 0.99], [x, 0.54, 0.8], mortar, 0);
    for (let i = 0; i < 3; i++) {
      A.box(wall, [0.63, 0.31, 1.0 - i * 0.06], [x, 0.16 + i * 0.32, 0.8], slate[i], 0);
    }
    A.box(wall, [0.2, 2.55, 0.2], [x, 1.29, 0.92], M.darkWood, 0);
    A.box(wall, [0.29, 0.12, 0.27], [x, 2.39, 0.92], M.iron, 0);
    A.beam(wall, [x, 2.13, 0.92], [x * 0.89, 2.76, 0.82], 0.061, M.wood);
    solid(`mine-buttress-${x}`, x, -2.9, 0.66, 0.96, 2.58);
  }
  // A shallow timber canopy hugs the rear wall, behind and above the central sign.
  A.box(wall, [8.85, 0.14, 0.19], [0, 2.76, 0.91], M.darkWood, 0);
  for (let i = 0; i < 11; i++) {
    const x = (i - 5) * 0.8;
    A.box(wall, [0.085, 0.10, 1.14], [x, 2.84, 0.46], M.wood, 0).rotation.x = 0.10;
    A.box(wall, [0.79, 0.04, 0.98], [x, 2.94, 0.39], i % 2 ? M.darkWood : M.wood, 0).rotation.x = 0.10;
  }
  for (const x of [-2.76, 2.76]) {
    A.beam(wall, [x, 2.76, 0.86], [x, 2.48, 0.86], 0.012, M.iron);
    A.lathe(wall, [[0, 0], [0.095, 0], [0.125, 0.075], [0.119, 0.21], [0.078, 0.28], [0, 0.28]], [x, 2.19, 0.86], M.glow);
    for (const y of [2.20, 2.46]) A.cylinder(wall, 0.105, 0.105, 0.036, [x, y, 0.86], M.iron);
    for (const s of [-1, 1]) A.beam(wall, [x + s * 0.084, 2.21, 0.92], [x + s * 0.084, 2.45, 0.92], 0.009, M.copper);
  }
}

function kitchen(C) {
  const { A, root, target, solid, channel, onSync, onUpdate, onEffect } = C, { M } = A;
  mineKitchenBackdrop(C);
  const bench = target('bench', 'Bàn chia phần', [0, 0, 0], [0, 0.86, 1.08], [1.02, 0.36]);
  table(A, bench, 0, 0.83, 1.9, 0.66); solid('bench', 0, 0.83, 1.95, 0.72, 0.85);
  A.label(bench, 'BÀN CHIA PHẦN', 'Làm từng khâu, kiểm trước giao', 1.2, [0, 0.64, 1.18]);
  const supplies = target('supplies', 'Vật tư · bát định mức', [-2.05, 0, -0.35], [0, 0.99, 0.23], [0.95, 0.7]);
  const prepTable = table(A, supplies, 0, 0, 1.85, 1.25); prepTable.userData.careerDynamic = true;
  solid('supplies-table', -2.05, -0.35, 1.9, 1.3, 0.85);
  C.art('cq_prep', (part) => {
    const authored = part('prep_bench'); if (!authored) return false;
    // Preserve the prepared bowls and twelve functional boxes, replacing only timber.
    const fit = new THREE.Group(); fit.scale.set(1.85 / 1.8, 0.85 / 0.892, 1.25 / 0.86);
    fit.add(authored); supplies.add(fit); prepTable.removeFromParent(); return true;
  });
  const prepared = A.group(supplies, [0, 0.85, 0.32], true);
  const ingredientMats = [M.rice, M.green, M.meat];
  for (let i = 0; i < 3; i++) {
    const x = (i - 1) * 0.55, g = bowl(A, supplies, [x, 0.85, -0.2]);
    A.sphere(g, [0.17, 0.055, 0.16], [0, 0.16, 0], ingredientMats[i]);
    const n = A.low ? 8 : 16;
    for (let j = 0; j < n; j++) {
      const a = j * 2.399, r = 0.12 * Math.sqrt((j + 1) / n);
      const p = A.sphere(g, i === 0 ? [0.025, 0.012, 0.011] : i === 1 ? [0.048, 0.012, 0.027] : [0.038, 0.018, 0.026], [Math.cos(a) * r, 0.195 + (1 - r / 0.18) * 0.016, Math.sin(a) * r], ingredientMats[i]); p.rotation.y = a;
    }
    A.label(supplies, ['GẠO', 'RAU / ĐẬU', 'THỊT'][i], '', 0.46, [x, 0.72, 0.65], 0.15);
  }
  for (let i = 0; i < 4; i++) bowl(A, prepared, [(i - 1.5) * 0.38, 0, 0], 0.125, M.porcelain);
  A.sphere(supplies, [0.26, 0.29, 0.22], [-0.45, 0.3, 0.02], M.linen);
  A.ring(supplies, 0.095, 0.018, [-0.45, 0.55, 0.02], M.rope);
  jar(A, supplies, [0.35, 0.015, 0], 0.2);
  const potTarget = target('pot', 'Nồi gang · nồi dự phòng', [0, 0, -1.33], [0, 1.06, 0.17], [1.1, 0.64]);
  const pots = A.group(potTarget, [0, 0, 0], true);
  solid('stove', 0, -1.33, 2.1, 1.15, 1.35);
  A.box(pots, [1.7, 0.46, 1.05], [0, 0.23, 0], M.stone, 0.055);
  for (const x of [-0.52, 0.52]) {
    A.box(pots, [0.45, 0.23, 0.035], [x, 0.20, 0.535], M.iron, 0.035);
    for (let i = 0; i < 4; i++) A.cylinder(pots, 0.035, 0.035, 0.32, [x - 0.12 + i * 0.08, 0.11, 0.52], M.glow, [Math.PI / 2, 0, 0]);
  }
  A.box(pots, [1.83, 0.07, 1.14], [0, 0.495, 0], M.iron, 0.035);
  const lids = [], soups = [];
  for (const [index, x] of [-0.46, 0.46].entries()) {
    const p = A.group(pots, [x, 0.53, 0]); p.scale.setScalar(index ? 0.83 : 1);
    A.lathe(p, [[0, 0], [0.24, 0], [0.35, 0.06], [0.39, 0.22], [0.40, 0.39], [0.37, 0.405], [0.35, 0.18], [0.23, 0.04], [0, 0.04]], [0, 0, 0], M.iron);
    A.ring(p, 0.388, 0.023, [0, 0.39, 0]);
    for (const s of [-1, 1]) A.ring(p, 0.11, 0.022, [s * 0.415, 0.27, 0], M.copper, [0, Math.PI / 2, 0]);
    const soup = A.group(p, [0, 0, 0], true);
    A.cylinder(soup, 0.35, 0.35, 0.014, [0, 0.31, 0], M.soup);
    for (let i = 0; i < 7; i++) A.sphere(soup, [0.025, 0.009, 0.018], [Math.cos(i * 2.4) * 0.22, 0.322, Math.sin(i * 2.4) * 0.22], i % 2 ? M.green : M.rice);
    soups.push(soup);
    const lid = A.group(p, [0, 0.408, -0.36], true);
    A.lathe(lid, [[0, 0.115], [0.16, 0.105], [0.32, 0.055], [0.405, 0.012], [0.405, -0.012], [0, -0.012]], [0, 0, 0.36], M.iron);
    A.ring(lid, 0.399, 0.016, [0, 0.008, 0.36]);
    A.sphere(lid, [0.058, 0.038, 0.052], [0, 0.143, 0.36], M.darkWood);
    lids.push(lid);
  }
  const ladle = A.group(pots, [-0.43, 0.94, 0.07], true);
  A.beam(ladle, [0, -0.18, 0], [0, 0.42, 0.2], 0.018, M.paleWood);
  A.sphere(ladle, [0.075, 0.025, 0.068], [0, -0.18, 0], M.copper);
  A.ring(ladle, 0.03, 0.006, [0, 0.44, 0.21], M.iron, [Math.PI / 2, 0, 0]);
  const ventTarget = target('vent', 'Khe thông gió · cửa chớp', [0, 0, -2.36], [0, 1.6, 0.12], [0.82, 0.24]);
  const vent = A.group(ventTarget, [0, 0, 0], true);
  for (const x of [-0.82, 0.82]) A.box(vent, [0.09, 2.1, 0.13], [x, 1.05, 0], M.darkWood);
  A.box(vent, [1.7, 0.1, 0.15], [0, 2.08, 0], M.darkWood);
  A.box(vent, [1.65, 0.72, 0.07], [0, 1.65, -0.05], M.iron);
  const shutters = [];
  for (let i = 0; i < 5; i++) {
    const blade = A.group(vent, [0, 1.37 + i * 0.137, 0.08], true);
    A.box(blade, [1.5, 0.11, 0.035], [0, 0, 0], M.copper); shutters.push(blade);
  }
  A.label(vent, 'KHE GIÓ', 'Xem luồng hơi trước khi chỉnh', 1.3, [0, 1.04, 0.1]);
  solid('vent', 0, -2.36, 1.8, 0.28, 2.15);
  let authoredStove = null;
  C.art('cq_kitchen', (part) => {
    const body = part('stove_body'), hood = part('vent_hood'), damper = part('vent_damper');
    const ironPots = ['left', 'right'].map((side) => part(`pot_${side}`));
    const tool = part('ladle');
    if (!body || !hood || !damper || !tool || ironPots.some((o) => !o)) return false;
    const tops = ironPots.map((p, i) => p.getObjectByName(`pot_lid_${i ? 'right' : 'left'}`));
    const liquids = ironPots.map((p, i) => p.getObjectByName(`pot_liquid_${i ? 'right' : 'left'}`));
    if (tops.some((o) => !o) || liquids.some((o) => !o)) return false;
    const lidRest = tops.map((o) => o.position.y);
    const toolRest = tool.position.clone();
    potTarget.add(body, ...ironPots, tool);
    // Align the separate hood to the hearth while leaving the fallback clearable
    // layout intact; the vent interaction now points to the real damper.
    const stack = new THREE.Group(); stack.position.z = 1.03; stack.add(hood, damper); ventTarget.add(stack);
    pots.removeFromParent(); vent.removeFromParent();
    C.aim('vent', 0, 1.90, 0.89);
    authoredStove = { tops, liquids, lidRest, tool, toolRest, damper };
    return true;
  });
  const meals = target('tray', 'Khay · mười hai hộp cơm', [1.95, 0, -0.22], [0, 1.02, 0.2], [0.96, 0.72]);
  table(A, meals, 0, 0, 1.85, 1.28); solid('tray-table', 1.95, -0.22, 1.9, 1.33, 0.85);
  tray(A, meals, 1.66, 1.08, [0, 0.85, 0]);
  const boxes = [];
  for (let i = 0; i < 12; i++) {
    const x = ((i % 4) - 1.5) * 0.39, z = (Math.floor(i / 4) - 1) * 0.33;
    const g = tray(A, meals, 0.33, 0.275, [x, 0.88, z]);
    g.name = `career:kitchen:portion-${i + 1}`;
    g.userData.careerDynamic = true;
    const food = A.group(g, [0, 0.035, 0], true);
    A.sphere(food, [0.12, 0.035, 0.09], [0, 0.025, 0], M.rice);
    const protein = A.sphere(food, [0.06, 0.018, 0.028], [-0.04, 0.055, 0.027], M.meat);
    A.sphere(food, [0.042, 0.018, 0.035], [0.065, 0.05, -0.015], M.green);
    const lid = A.group(g, [0, 0.115, -0.137], true);
    A.box(lid, [0.34, 0.018, 0.28], [0, 0, 0.14], M.paleWood);
    const band = A.box(lid, [0.026, 0.022, 0.28], [0, 0.012, 0.14], M.teal, 0.002);
    boxes.push({ group: g, food, lid, band, protein });
  }
  const mealSign = A.label(meals, '12 HỘP · KIỂM TRƯỚC GIAO', 'Từng phần có vị trí riêng', 1.52, [0, 0.66, 0.67]);
  const lessonLabels = [-0.38, 0.38].map((x, i) => {
    const sign = A.label(meals, '', '', 0.68, [x, 1.17, -0.35], 0.28);
    sign.group.name = `career:kitchen:lesson-label-${i + 1}`;
    sign.group.userData.careerDynamic = true;
    return sign;
  });
  const doc = target('document', 'Phiếu món · sổ mẻ', [0, 0.85, 0.8], [0, 0.1, 0], [0.6, 0.38]);
  const book = openBook(A, doc, [0, 0.01, 0], 'SỔ MẺ BẾP'); book.group.scale.setScalar(0.72);
  const steamCount = A.low ? 4 : 18, positions = new Float32Array(steamCount * 3);
  const steamGeo = A.ownGeometry(new THREE.BufferGeometry()); steamGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const dot = A.canvas(64, 64, (c) => { const g = c.createRadialGradient(32, 32, 1, 32, 32, 31); g.addColorStop(0, 'rgba(255,255,255,.8)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); });
  const steamMat = new THREE.PointsMaterial({ color: 0xefe8d8, size: A.low ? 0.13 : 0.19, transparent: true, opacity: 0.45, depthWrite: false, map: dot?.texture });
  // Track the non-standard material in the same ownership ledger.
  const steam = new THREE.Points(steamGeo, steamMat); steam.position.set(-0.71, 0.96, -1.33); steam.frustumCulled = false; root.add(steam);
  C.extraDispose.push(() => steamMat.dispose()); steam.raycast = () => {};
  const pairedLabels = A.label(meals, 'HAI KHAY ĐÃ ĐỐI NHÃN', 'Bạn và người phụ cùng kiểm', 1.35, [0, 1.26, -0.18], 0.3);
  pairedLabels.group.userData.careerDynamic = true;
  pairedLabels.group.name = 'career:kitchen:paired-labels';
  const sampleNote = A.label(doc, 'MẺ THỬ · ĐÃ CHỈNH NHIỆT', 'Giữ ghi chép cho ba mẻ sau', 1.35, [0, 0.45, 0], 0.3);
  sampleNote.group.userData.careerDynamic = true;
  sampleNote.group.name = 'career:kitchen:sample-note';
  const prep = channel('prepared'), cook = channel('cooked'), pack = channel('packed'), air = channel('vented');
  const right = channel('rightPot');
  let stir = 0, q02 = false;
  onSync((p) => {
    prep.set(p.flags.prepared); cook.set(p.flags.cooked); pack.set(p.flags.packed); air.set(p.flags.vented); right.set(p.flags.rightPot);
    q02 = p.questId === 'q02';
    const lesson = p.questId === 'q11';
    const labelLesson = lesson && p.routeId === 'a';
    const visiblePortions = [0, 1, 4, 2, 3, 7];
    C.name('tray', lesson ? 'Khay · sáu suất của bài học' : 'Khay · mười hai hộp cơm');
    mealSign.set(lesson ? '6 SUẤT · KIỂM TRƯỚC GIAO' : '12 HỘP · KIỂM TRƯỚC GIAO', lesson ? 'Hai nhóm, mỗi nhóm ba suất' : 'Từng phần có vị trí riêng');
    C.aim('pot', p.flags.rightPot ? 0.51 : 0, authoredStove ? 1.18 : 1.06, 0.17);
    boxes.forEach(({ group, band, protein }, i) => {
      group.visible = !lesson || visiblePortions.includes(i);
      const tofu = (q02 && i >= 9) || (labelLesson && [2, 3, 7].includes(i));
      band.material = tofu ? M.red : M.teal; protein.material = tofu ? M.porcelain : M.meat;
    });
    lessonLabels.forEach((sign, i) => {
      const fixed = !!p.flags.relabeled;
      const dish = (fixed ? ['CƠM', 'ĐẬU'] : ['ĐẬU', 'CƠM'])[i];
      sign.group.visible = labelLesson;
      sign.group.userData.careerDishLabel = labelLesson ? dish : null;
      sign.set(dish, i === 0 ? 'Hình bát cơm · 3 suất' : 'Hình miếng đậu · 3 suất');
    });
    pairedLabels.group.visible = !lesson && !!p.flags.relabeled;
    sampleNote.group.visible = !!p.flags.sampleNoted;
  });
  onEffect((e) => { if (e.object === 'pot') stir = 1.8; });
  onUpdate((dt, t) => {
    stir = Math.max(0, stir - dt);
    const pulse = Math.sin(stir / 1.8 * Math.PI);
    const heat = [1 - right.value, 0.25 + right.value * 0.75];
    if (authoredStove) {
      const { tops, liquids, lidRest, tool, toolRest, damper } = authoredStove;
      tops.forEach((g, i) => { g.position.y = lidRest[i] + heat[i] * (pulse * 0.16 + cook.value * 0.05); g.rotation.x = -heat[i] * (pulse * 0.21 + cook.value * 0.09); });
      liquids.forEach((g, i) => { g.visible = heat[i] > 0.1 && (stir > 0 || cook.value > 0.02); });
      tool.position.set(toolRest.x - (1 - right.value) * pulse * 1.23, toolRest.y + pulse * 0.17, toolRest.z);
      tool.rotation.z = pulse * Math.sin(t * 5) * 0.35; tool.rotation.x = pulse * Math.cos(t * 5) * 0.22;
      damper.rotation.x = air.value * 0.75;
    } else {
      lids.forEach((g, i) => { g.rotation.x = -0.08 - heat[i] * (cook.value * 0.52 + pulse * 0.45); });
      soups.forEach((g) => { g.visible = stir > 0 || cook.value > 0.02; });
      ladle.position.x = -0.43 + right.value * 0.86;
      ladle.rotation.z = stir ? Math.sin(t * 5) * 0.23 : -0.23; ladle.rotation.x = stir ? Math.cos(t * 5) * 0.15 : 0.18;
      shutters.forEach((g) => { g.rotation.x = air.value * 0.92; });
    }
    prepared.visible = prep.value > 0.02;
    boxes.forEach(({ food, lid }) => { food.visible = cook.value > 0.01 || pack.value > 0; lid.rotation.x = -(1 - pack.value) * 1.1; });
    steam.position.x = -0.49 + right.value * 1.0;
    steam.position.y = authoredStove ? 1.18 : 0.97;
    steam.visible = (cook.value > 0.02 || pulse > 0.17) && pack.value < 0.95;
    for (let i = 0; i < steamCount; i++) {
      const ph = (t * 0.27 + i / steamCount) % 1;
      positions[i * 3] = Math.sin(i * 2.399 + t * 0.5) * (0.07 + ph * 0.14) + air.value * ph * 0.27;
      positions[i * 3 + 1] = ph * 0.85;
      positions[i * 3 + 2] = Math.cos(i * 2.399 + t * 0.4) * 0.13 - air.value * ph * 0.38;
    }
    steamGeo.attributes.position.needsUpdate = true;
  });
}

function mealBox(A, parent, at) {
  const group = A.group(parent, at, true);
  group.name = 'career:meal-box';
  const fallback = A.group(group);
  const body = tray(A, fallback, 0.96, 0.68, [0, 0, 0]);
  A.box(body, [0.026, 0.105, 0.63], [0, 0.065, 0], A.M.paleWood, 0.005);
  for (const x of [-0.47, 0.47]) for (const z of [-0.29, 0.29]) A.box(body, [0.04, 0.065, 0.04], [x, 0.04, z], A.M.brass, 0.005);
  const lid = A.group(fallback, [0, 0.16, -0.34], true);
  A.box(lid, [0.99, 0.042, 0.70], [0, 0, 0.35], A.M.wood, 0.014);
  for (const x of [-0.28, 0.28]) A.box(lid, [0.05, 0.03, 0.65], [x, 0.035, 0.35], A.M.darkWood, 0.006);
  const repairedPin = A.group(group, [0.45, 0.08, 0.22], true);
  repairedPin.name = 'career:repair:pin';
  A.box(repairedPin, [0.08, 0.14, 0.07], [0, 0, 0], A.M.brass, 0.008);
  A.ring(repairedPin, 0.026, 0.008, [0, 0.08, 0], A.M.iron);
  const repairedSlat = A.group(group, [0, 0.075, 0.34], true);
  repairedSlat.name = 'career:repair:slat';
  A.box(repairedSlat, [0.7, 0.085, 0.025], [0, 0, 0], A.M.paleWood, 0.009);
  for (const x of [-0.24, 0.24]) A.cylinder(repairedSlat, 0.018, 0.018, 0.032, [x, 0, 0.018], A.M.brass, [Math.PI / 2, 0, 0]);
  const sign = A.label(group, 'HỘP GIỮ ẤM', 'Có cửa hơi', 0.94, [0, -0.13, 0.46], 0.25);
  let authored = null, vented = false;
  return {
    group,
    attach(part) {
      const body = part('mealbox', [0, 0.01, 0]);
      const top = part('mealbox_lid', [0, 0.02, 0]);
      if (!body || !top) return false;
      const sourceBody = body.children[0], sourceTop = top.children[0];
      sourceBody.updateMatrixWorld(true); sourceTop.updateMatrixWorld(true);
      const bounds = new THREE.Box3().setFromObject(sourceBody);
      const lidBounds = new THREE.Box3().setFromObject(sourceTop);
      sourceBody.position.sub(bounds.getCenter(new THREE.Vector3()));
      sourceBody.position.y += (bounds.max.y - bounds.min.y) / 2;
      sourceTop.position.sub(lidBounds.getCenter(new THREE.Vector3()));
      const socket = A.group(group, [0, 0, 0], true);
      socket.scale.setScalar(2.7); socket.add(body, top);
      authored = { top, socket }; fallback.visible = false;
      return true;
    },
    sync(flags) {
      group.visible = !!flags.visible;
      vented = !!flags.vented;
      const open = flags.closed ? (vented ? 0.12 : 0.015) : 0.55;
      lid.rotation.x = -open * 1.6;
      if (authored) { authored.top.position.y = flags.closed ? 0.135 + (vented ? 0.035 : 0) : 0.38; authored.top.rotation.x = flags.closed ? 0 : -0.5; }
      group.userData.careerBoxStyle = vented ? 'vented' : 'heat';
      group.userData.careerRepair = flags.repair || null;
      repairedPin.visible = flags.repair === 'pin';
      repairedSlat.visible = flags.repair === 'slat';
      sign.set(flags.repair ? 'HỘP ĐÃ SỬA' : vented ? 'HỘP THOÁNG' : 'HỘP GIỮ ẤM', flags.repair === 'pin' ? 'Chốt mới · giữ ván tốt' : flags.repair === 'slat' ? 'Ván mới · giữ chốt cũ' : vented ? 'Khe hở · giao gần trước' : 'Cửa hơi · giao xa trước');
    },
  };
}

function joinery(C) {
  const { A, target, solid, channel, onSync, onUpdate, onEffect } = C, { M } = A;
  const benchTarget = target('bench', 'Bàn mộc · dụng cụ ghép mộng', [-1.4, 0, -0.45], [0, 0.97, 0.1], [1.18, 0.75]);
  const bench = A.group(benchTarget, [0, 0, 0], true);
  table(A, bench, 0, 0, 2.2, 1.25); solid('joinery-bench', -1.4, -0.45, 2.3, 1.65, 0.91);
  A.label(benchTarget, 'BÀN MỘC', 'Đọc thớ · thử mộng · tự kiểm', 1.43, [0, 0.65, 0.65]);
  C.art('cq_joinery', (part) => {
    const pieces = ['joinery_bench', 'bench_drawer', 'chisel', 'hand_saw', 'mallet', 'vise_fixed', 'vise_handle', 'vise_jaw'].map((name) => part(name));
    if (pieces.some((p) => !p)) return false;
    const frame = new THREE.Group(); frame.scale.set(2.2 / 1.62, 0.85 / 0.92, 1.08); frame.add(...pieces);
    benchTarget.add(frame); bench.removeFromParent(); return true;
  });
  // A real face vice, mallet, plane, square and chisel, all resting on the bench.
  A.box(bench, [0.42, 0.19, 0.11], [0.63, 0.78, 0.7], M.darkWood);
  A.cylinder(bench, 0.028, 0.028, 0.34, [0.63, 0.77, 0.76], M.iron, [Math.PI / 2, 0, 0]);
  A.beam(bench, [0.49, 0.77, 0.9], [0.77, 0.77, 0.9], 0.018, M.paleWood);
  A.box(bench, [0.15, 0.12, 0.34], [-0.62, 0.91, -0.18], M.darkWood);
  A.box(bench, [0.07, 0.07, 0.11], [-0.62, 0.995, -0.22], M.iron).rotation.x = -0.5;
  A.box(bench, [0.12, 0.045, 0.22], [-0.62, 1.04, -0.14], M.paleWood, 0.025);
  A.beam(bench, [-0.25, 0.87, 0.32], [-0.08, 0.87, -0.12], 0.022, M.paleWood);
  A.box(bench, [0.21, 0.11, 0.10], [-0.07, 0.91, -0.14], M.wood, 0.025);
  A.box(bench, [0.32, 0.015, 0.035], [0.44, 0.868, -0.2], M.iron, 0.002);
  A.box(bench, [0.035, 0.015, 0.26], [0.29, 0.868, -0.09], M.iron, 0.002);
  for (let i = 0; i < 8; i++) A.box(bench, [0.006, 0.003, 0.028], [0.33 + i * 0.033, 0.88, -0.2], M.brass, 0);
  A.beam(bench, [0.78, 0.88, -0.15], [0.78, 0.88, 0.15], 0.023, M.darkWood);
  A.box(bench, [0.047, 0.012, 0.16], [0.78, 0.875, 0.23], M.iron, 0.002);
  const supply = target('supplies', 'Gỗ theo thớ · mẫu mộng', [-2.1, 0, -1.95], [0, 0.95, 0.1], [0.9, 0.42]);
  table(A, supply, 0, 0, 1.7, 0.65); solid('wood-rack', -2.1, -1.95, 1.8, 0.72, 0.94);
  for (let i = 0; i < 4; i++) {
    const plank = A.box(supply, [1.45, 0.065, 0.12], [0, 0.89, (i - 1.5) * 0.145], i % 2 ? M.wood : M.paleWood); plank.rotation.y = i % 2 ? 0.02 : -0.02;
  }
  A.label(supply, 'THỚ DỌC · MỘNG THÁO ĐƯỢC', '', 1.4, [0, 0.68, 0.35], 0.18);
  const chair = target('chair', 'Ghế · chân, mặt, thanh giằng', [1.23, 0, -0.3], [0, 0.62, 0.25], [1.1, 0.85]);
  solid('chair-assembly', 1.23, -0.3, 2.0, 1.5, 1.1);
  const rack = A.group(chair, [0, 0, -0.75]);
  A.box(rack, [1.9, 0.055, 0.45], [0, 0.07, 0], M.darkWood);
  const legParts = [], seatParts = [], braceParts = [];
  function part(list, start, end, make, rz = 0) {
    const g = A.group(chair, start, true); make(g); list.push({ g, start: new THREE.Vector3(...start), end: new THREE.Vector3(...end), rz }); return g;
  }
  for (let i = 0; i < 4; i++) {
    const x = i % 2 ? 0.28 : -0.28, z = i > 1 ? 0.26 : -0.26;
    part(legParts, [-0.71 + i * 0.42, 0.16, -0.75], [x, 0.26, z], (g) => {
      A.cylinder(g, 0.035, 0.025, 0.45, [0, 0, 0], M.wood);
      A.box(g, [0.07, 0.14, 0.07], [0, 0.17, 0], M.paleWood);
      A.box(g, [0.028, 0.04, 0.004], [0, 0.18, 0.037], M.darkWood, 0.001);
      A.ring(g, 0.032, 0.006, [0, -0.16, 0], M.darkWood);
    }, Math.PI / 2);
  }
  part(seatParts, [0.68, 0.15, -0.03], [0, 0.53, 0], (g) => {
    for (let i = 0; i < 4; i++) A.box(g, [0.67, 0.065, 0.16], [0, 0, (i - 1.5) * 0.158], i % 2 ? M.wood : M.paleWood, 0.018);
    for (const z of [-0.27, 0.27]) A.box(g, [0.58, 0.09, 0.045], [0, -0.07, z], M.darkWood);
  });
  part(seatParts, [-0.74, 0.35, -0.28], [0, 0.76, -0.28], (g) => {
    for (const x of [-0.28, 0.28]) A.beam(g, [x, -0.25, 0], [x, 0.25, 0], 0.028, M.wood);
    A.box(g, [0.61, 0.14, 0.065], [0, 0.18, 0], M.paleWood, 0.035);
    A.box(g, [0.54, 0.06, 0.05], [0, -0.01, 0], M.wood);
  });
  for (const s of [-1, 1]) part(braceParts, [s * 0.3, 0.14, 0.65], [s * 0.28, 0.22, 0], (g) => {
    A.beam(g, [0, 0, -0.28], [0, 0, 0.28], 0.025, M.paleWood);
    for (const z of [-0.245, 0.245]) A.cylinder(g, 0.012, 0.012, 0.07, [0, 0, z], M.darkWood, [0, 0, Math.PI / 2]);
  });
  C.art('cq_chair', (part) => {
    const legs = ['back_left', 'back_right', 'front_left', 'front_right'].map((side) => part(`chair_leg_${side}`));
    const seats = ['chair_seat', 'chair_back'].map((name) => part(name));
    const braces = ['left', 'right', 'front', 'back'].map((side) => part(`chair_brace_${side}`));
    if ([...legs, ...seats, ...braces].some((p) => !p)) return false;
    for (const item of [...legParts, ...seatParts, ...braceParts]) item.g.removeFromParent();
    for (const list of [legParts, seatParts, braceParts]) list.length = 0;
    const add = (list, g, start, rz = 0) => {
      const end = g.position.clone(); chair.add(g);
      list.push({ g, start: new THREE.Vector3(...start), end, rz });
    };
    legs.forEach((g, i) => add(legParts, g, [-0.86 + i * 0.44, 0.16, -0.75], Math.PI / 2));
    add(seatParts, seats[0], [0.66, 0.1, -0.05]); add(seatParts, seats[1], [-0.72, 0.15, 0.23]);
    braces.forEach((g, i) => add(braceParts, g, [(i - 1.5) * 0.21, 0.046, 0.63 + (i % 2) * 0.13]));
    return true;
  });
  const assemblySign = A.label(chair, 'CHÂN · MẶT · GIẰNG', 'Từng chi tiết đều có thể thay', 1.5, [0, 0.16, 0.95]);
  const boxTarget = target('box', 'Hộp cơm · nắp và khe hơi', [1.23, 0, -0.3], [0, 0.96, 0.15], [0.65, 0.45]);
  const box = mealBox(A, boxTarget, [0, 0.86, 0]);
  const boxTable = table(A, boxTarget, 0, 0, 1.7, 1.2);
  C.art('cq_prep', (part) => box.attach(part));
  const doc = target('document', 'Bản vẽ · mẫu ghép', [1.05, 0, -2.05], [0, 0.96, 0], [0.8, 0.4]);
  table(A, doc, 0, 0, 1.5, 0.65); solid('drawing-table', 1.05, -2.05, 1.55, 0.7, 0.85);
  A.paper(doc, 0.9, 0.52, [0, 0.856, 0], ['GHẾ SỬA ĐƯỢC', 'Chân → mặt → thanh giằng', 'Kiểm mộng trước khi giao']);
  const frame = channel('frame'), seat = channel('seat'), braces = channel('braced'); let test = 0;
  onSync((p) => {
    frame.set(p.flags.frame); seat.set(p.flags.seat); braces.set(p.flags.braced);
    chair.visible = !p.flags.boxWork;
    boxTarget.visible = !!p.flags.boxWork;
    box.sync({ visible: p.flags.boxWork, closed: p.flags.boxClosed, vented: p.flags.boxVented, repair: p.flags.repairPin ? 'pin' : p.flags.repairSlat ? 'slat' : null });
    assemblySign.group.visible = !p.flags.boxWork;
    boxTable.visible = !!p.flags.boxWork;
  });
  onEffect((e) => { if (e.object === 'chair' || e.object === 'box') test = 1.1; });
  onUpdate((dt, t) => {
    test = Math.max(0, test - dt);
    for (const [parts, ch] of [[legParts, frame], [seatParts, seat], [braceParts, braces]]) for (const p of parts) {
      p.g.position.lerpVectors(p.start, p.end, ch.value); p.g.rotation.z = p.rz * (1 - ch.value);
    }
    chair.rotation.z = test * Math.sin(t * 15) * 0.007 * braces.value;
  });
}

function delivery(C) {
  const { A, target, solid, channel, onSync, onUpdate, onEffect } = C, { M } = A;
  const cargo = target('cargo', 'Xe hàng · ba kiện riêng', [0, 0, -0.6], [0, 0.95, 0.2], [1.28, 1.05]);
  const chassis = A.group(cargo, [0, 0, 0], true);
  for (let i = 0; i < 6; i++) A.box(chassis, [2.15, 0.075, 0.22], [0, 0.63, (i - 2.5) * 0.22], i % 2 ? M.wood : M.paleWood);
  for (const x of [-0.92, 0.92]) {
    A.box(chassis, [0.10, 0.22, 1.5], [x, 0.49, 0], M.darkWood);
    A.beam(chassis, [x, 0.53, 0.25], [x * 0.72, 0.6, 2.15], 0.045, M.darkWood);
    A.cylinder(chassis, 0.055, 0.055, 0.25, [x * 0.72, 0.6, 2.1], M.rope, [Math.PI / 2, 0, 0]);
    for (const z of [-0.61, 0.61]) A.box(chassis, [0.07, 0.46, 0.07], [x, 0.86, z], M.darkWood);
    A.box(chassis, [0.055, 0.075, 1.3], [x, 1.05, 0], M.wood);
  }
  A.beam(chassis, [-1.23, 0.39, 0], [1.23, 0.39, 0], 0.055, M.iron);
  const wheels = [];
  for (const x of [-1.18, 1.18]) {
    const wheel = A.group(chassis, [x, 0.39, 0], true); wheels.push(wheel);
    A.ring(wheel, 0.34, 0.045, [0, 0, 0], M.darkWood, [0, Math.PI / 2, 0]);
    A.ring(wheel, 0.365, 0.016, [0, 0, 0], M.iron, [0, Math.PI / 2, 0]);
    A.cylinder(wheel, 0.075, 0.075, 0.15, [0, 0, 0], M.copper, [0, 0, Math.PI / 2]);
    for (let i = 0; i < 8; i++) { const a = i * TAU / 8; A.beam(wheel, [0, 0, 0], [0, Math.cos(a) * 0.32, Math.sin(a) * 0.32], 0.018, M.paleWood); }
  }
  solid('cart', 0, -0.6, 2.55, 1.54, 1.4);
  for (const x of [-0.82, 0.82]) solid(`cart-handle-${x}`, x, 0.9, 0.25, 1.35, 0.68);
  let authoredCart = null;
  C.art('cq_cart', (part) => {
    const pieces = ['cart_frame', 'cart_front_gate', 'cart_wheel_left', 'cart_wheel_right'].map((name) => part(name));
    if (pieces.some((o) => !o)) return false;
    const shell = new THREE.Group(); shell.position.z = 0.61; shell.scale.set(1.54, 1, 1.29);
    const sockets = ['straw', 'weather', 'paper'].map((name) => part(`cargo_socket_${name}`));
    if (sockets.some((o) => !o)) return false;
    sockets.forEach((o, i) => loads[i].end.copy(o.position).multiply(shell.scale).add(shell.position));
    shell.add(...pieces); cargo.add(shell); chassis.removeFromParent();
    cargo.add(cover); cover.position.z = 0.02;
    authoredCart = { shell, wheels: pieces.slice(2) };
    return true;
  });
  const starts = [[-2.35, 0.09, -0.4], [-2.35, 0.09, -1.5], [2.35, 0.09, -0.4]], loads = [];
  for (let i = 0; i < 3; i++) {
    const g = A.group(cargo, starts[i], true), width = 0.61, depth = 0.8;
    A.box(g, [width, 0.04, depth], [0, 0.02, 0], M.darkWood);
    for (const x of [-width / 2, width / 2]) for (const z of [-depth / 2, depth / 2]) A.box(g, [0.055, 0.48, 0.055], [x, 0.24, z], M.darkWood);
    for (let k = 0; k < 3; k++) {
      for (const x of [-width / 2, width / 2]) A.box(g, [0.035, 0.07, depth], [x, 0.08 + k * 0.12, 0], M.paleWood);
      for (const z of [-depth / 2, depth / 2]) A.box(g, [width, 0.07, 0.035], [0, 0.08 + k * 0.12, z], M.wood);
    }
    for (let k = 0; k < (A.low ? 8 : 20); k++) {
      const x = Math.sin(k * 2.399) * 0.23, z = Math.cos(k * 1.94) * 0.29;
      A.beam(g, [x - 0.09, 0.057, z - 0.06], [x + 0.1, 0.07, z + 0.04], 0.006, M.rope);
    }
    if (i === 0) for (const z of [-0.19, 0.18]) jar(A, g, [0, 0.07, z], 0.16, M.glaze);
    if (i === 1) {
      for (const z of [-0.18, 0.18]) {
        A.sphere(g, [0.21, 0.21, 0.17], [0, 0.26, z], M.linen);
        A.ring(g, 0.065, 0.012, [0, 0.46, z], M.rope);
      }
    }
    if (i === 2) for (const x of [-0.12, 0.12]) {
      A.cylinder(g, 0.075, 0.075, 0.51, [x, 0.18, 0], M.paper, [Math.PI / 2, 0, 0]);
      A.ring(g, 0.079, 0.01, [x, 0.18, 0], M.red, [0, 0, 0]);
      for (const z of [-0.28, 0.28]) A.cylinder(g, 0.025, 0.025, 0.07, [x, 0.18, z], M.darkWood, [Math.PI / 2, 0, 0]);
    }
    const sign = A.label(g, ['ĐỒ GỐM', 'HÀNG KHÔ', 'THƯ CUỘN'][i], ['Dễ vỡ · có đệm', 'Che mưa · giữ khô', 'Giữ dấu niêm'][i], 0.56, [0, 0.31, depth / 2 + 0.022], 0.2).group;
    sign.userData.careerDynamic = true;
    loads.push({ g, sign, start: new THREE.Vector3(...starts[i]), end: new THREE.Vector3((i - 1) * 0.68, 0.68, -0.04) });
    // Include staging pallets even when their crates move, so the collision plan stays stable.
    solid(`cargo-pallet-${i}`, starts[i][0], starts[i][2] - 0.6, 0.76, 0.94, 0.58);
    A.box(cargo, [0.76, 0.065, 0.93], [starts[i][0], 0.033, starts[i][2]], M.darkWood);
  }
  let weatherCover = null, weatherCoverRest = 0;
  C.art('cq_cargo', (part) => {
    // The authored padded pottery and sealed papers replace their matching
    // crates. Keep the dry-goods fallback if the cover subtree is unavailable.
    const packed = ['cargo_straw', 'cargo_weather', 'cargo_paper'].map((name) => part(name, [0, 0.014, 0]));
    if (packed.some((o) => !o)) return false;
    weatherCover = packed[1].getObjectByName('cargo_weather_cover');
    if (!weatherCover) return false;
    weatherCoverRest = weatherCover.position.y;
    for (let i = 0; i < packed.length; i++) {
      // Cargo labels remain on both versions; move the authored contents with
      // the same root used by the procedural payload and its cart socket.
      const g = loads[i].g;
      for (const child of [...g.children]) if (child !== loads[i].sign) child.removeFromParent();
      g.add(packed[i]);
    }
    return true;
  });
  const cover = A.group(chassis, [0, 0, 0], true);
  for (const z of [-0.58, 0.56]) A.curve(cover, [[-0.95, 1.06, z], [-0.85, 1.57, z], [0, 1.82, z], [0.85, 1.57, z], [0.95, 1.06, z]], 0.018, M.paleWood);
  const cloth = new THREE.PlaneGeometry(1, 1, 20, 3), pa = cloth.attributes.position;
  for (let i = 0; i < pa.count; i++) { const u = pa.getX(i), v = pa.getY(i); pa.setXYZ(i, u * 1.96, 1.35 + Math.cos(u * Math.PI) * 0.46, v * 1.23); }
  cloth.computeVertexNormals(); A.mesh(cover, A.ownGeometry(cloth), M.linen);
  for (const x of [-0.9, 0.9]) A.curve(cover, [[x, 1.4, -0.52], [x, 1.05, -0.52], [x, 0.7, -0.46]], 0.012, M.rope);
  const bench = target('bench', 'Bàn giao nhận', [2.25, 0, -2.1], [0, 0.87, 0], [0.82, 0.44]);
  table(A, bench, 0, 0, 1.5, 0.75); solid('delivery-desk', 2.25, -2.1, 1.6, 0.83, 0.85);
  const doc = target('document', 'Phiếu tuyến · lời hứa', [2.0, 0.86, -2.1], [0, 0.04, 0], [0.42, 0.32]);
  A.paper(doc, 0.65, 0.52, [0, 0, 0], ['PHIẾU TUYẾN', 'Kiểm kiện và nơi nhận', 'Hẹn đúng thứ tự']);
  const receipt = target('receipt', 'Biên nhận giao hàng', [2.75, 0.86, -2.02], [0, 0.05, 0], [0.24, 0.27]);
  A.paper(receipt, 0.3, 0.43, [0, 0, 0], ['BIÊN NHẬN', 'Đối chiếu mã kiện']); stamp(A, receipt, [0, 0.015, -0.1]);
  const supplies = target('supplies', 'Rơm đệm · dây buộc', [-2.8, 0, 0.6], [0, 0.4, 0], [0.45, 0.4]);
  const basket = bowl(A, supplies, [0, 0.03, 0], 0.3, M.rope); basket.scale.y = 1.5;
  for (let i = 0; i < 6; i++) A.ring(supplies, 0.16 - i * 0.014, 0.012, [0, 0.35 + i * 0.014, 0], M.rope);
  const mealRack = A.group(cargo, [0, 0.71, 0], true);
  const mealBoxes = [[-0.5, 0, 0], [0.5, 0, 0]].map((at) => mealBox(A, mealRack, at));
  C.art('cq_prep', (part) => mealBoxes.every((box) => box.attach(part)));
  const loaded = channel('loaded'), covered = channel('covered'); let roll = 0;
  onSync((p) => {
    loaded.set(p.flags.loaded && !p.flags.handedOver); covered.set(p.flags.covered && !p.flags.handedOver);
    mealRack.visible = !!p.flags.mealRun;
    loads.forEach(({ g }) => { g.visible = !p.flags.mealRun; });
    mealBoxes.forEach((box, i) => box.sync({ visible: p.flags.mealRun && p.flags.loaded && !p.flags.mealsDone && (!p.flags.halfDelivered || i === 1), closed: p.flags.loaded, vented: p.flags.boxVented }));
  });
  onEffect((e) => { if (e.object === 'cargo' || e.object === 'customer') roll = 1.25; });
  onUpdate((dt, t) => {
    roll = Math.max(0, roll - dt);
    loads.forEach(({ g, start, end }) => g.position.lerpVectors(start, end, loaded.value));
    cover.visible = covered.value > 0.02 && !weatherCover; cover.scale.y = Math.max(0.02, covered.value);
    if (weatherCover) {
      weatherCover.visible = covered.value > 0.02 && !mealRack.visible;
      weatherCover.position.y = weatherCoverRest + (1 - covered.value) * 0.15;
    }
    // A short settling movement, not an autonomous cart leaving its collision footprint.
    const moving = authoredCart ?? { shell: chassis, wheels };
    moving.shell.rotation.x = roll * Math.sin(t * 11) * 0.006;
    moving.wheels.forEach((w) => { w.rotation.x = roll * Math.sin(t * 5) * 0.06; });
  });
}

function scribe(C) {
  const { A, target, solid, channel, onSync, onUpdate, onEffect } = C, { M } = A;
  const bench = target('bench', 'Bàn chép sách', [0, 0, -0.5], [0, 0.87, 0.5], [1.65, 0.77]);
  table(A, bench, 0, 0, 3.1, 1.3); solid('scribe-table', 0, -0.5, 3.2, 1.4, 0.85);
  A.box(bench, [1.7, 0.01, 0.85], [-0.25, 0.857, 0], M.linen, 0.003);
  A.label(bench, 'BÀN HIỆU ĐÍNH', 'Giữ bản gốc, ghi riêng điều chỉnh', 1.6, [0, 0.65, 0.67]);
  const doc = target('document', 'Sách mở · bản chép · trang đối chiếu', [-0.4, 0.87, -0.45], [0, 0.13, 0.12], [0.64, 0.48]);
  const book = openBook(A, doc, [0, 0, 0], 'SỔ BẾP'); book.group.rotation.x = 0.1;
  const supplies = target('supplies', 'Bút lông · nghiên mực', [0.9, 0.85, -0.65], [0, 0.17, 0.1], [0.39, 0.38]);
  brushKit(A, supplies, [0, 0, 0]);
  const receipt = target('receipt', 'Ghi chú · dấu đối chiếu', [0.85, 0.855, -0.05], [0, 0.06, 0], [0.36, 0.25]);
  A.paper(receipt, 0.58, 0.39, [0, 0, 0], ['GHI CHÚ NGUỒN', 'Phần chưa rõ: giữ lại']);
  const press = stamp(A, receipt, [0.14, 0.02, 0]);
  const seal = A.group(receipt, [-0.1, 0.014, 0.03], true); A.box(seal, [0.11, 0.003, 0.1], [0, 0, 0], M.seal, 0.008);
  const rack = A.group(bench, [0, 0, -1.35]);
  for (const x of [-1.15, 1.15]) A.box(rack, [0.09, 1.65, 0.09], [x, 0.825, 0], M.darkWood);
  for (const y of [0.35, 0.93, 1.5]) {
    A.box(rack, [2.4, 0.06, 0.42], [0, y, 0], M.wood);
    for (let i = 0; i < 5; i++) {
      const x = (i - 2) * 0.42;
      A.cylinder(rack, 0.075, 0.075, 0.32, [x, y + 0.105, 0], M.paper, [Math.PI / 2, 0, 0]);
      A.ring(rack, 0.078, 0.009, [x, y + 0.105, 0], i % 2 ? M.teal : M.red, [0, 0, 0]);
    }
  }
  solid('scribe-shelf', 0, -1.85, 2.5, 0.5, 1.7);
  const written = channel('written'), sealed = channel('sealed'); let flip = 0, pressing = 0;
  onSync((p) => { written.set(p.flags.written); sealed.set(p.flags.sealed); });
  onEffect((e) => { if (e.object === 'document') flip = 1.35; if (e.object === 'receipt' || e.type === 'complete') pressing = 0.8; });
  onUpdate((dt) => {
    flip = Math.max(0, flip - dt); pressing = Math.max(0, pressing - dt);
    book.leaf.rotation.z = flip ? Math.PI * (1 - flip / 1.35) : written.value * Math.PI;
    book.leaf.position.y = 0.083 + (flip ? Math.sin((1 - flip / 1.35) * Math.PI) * 0.04 : 0);
    press.position.y = 0.02 + Math.sin(pressing / 0.8 * Math.PI) * 0.18;
    seal.visible = sealed.value > 0.01;
  });
}

function stage(C) {
  const { A, root, target, solid, channel, onSync, onUpdate, onEffect } = C, { M } = A;
  const bench = target('bench', 'Sân khấu · phách tổng duyệt', [0, 0, -1.15], [0, 0.36, 0.8], [2.35, 1.4]);
  for (let i = 0; i < 11; i++) A.box(bench, [4.5, 0.11, 0.225], [0, 0.28, (i - 5) * 0.229], i % 2 ? M.wood : M.paleWood);
  for (const x of [-2.1, 2.1]) for (const z of [-1.08, 1.08]) A.box(bench, [0.2, 0.24, 0.2], [x, 0.12, z], M.darkWood);
  A.box(bench, [4.65, 0.23, 0.07], [0, 0.18, 1.29], M.darkWood);
  A.box(bench, [4.6, 0.025, 0.08], [0, 0.29, 1.32], M.brass);
  A.box(bench, [1.7, 0.14, 0.36], [0, 0.07, 1.49], M.wood, 0.025);
  solid('stage-platform', 0, -1.15, 4.7, 2.65, 0.35); solid('stage-step', 0, 0.34, 1.7, 0.36, 0.15);
  const curtains = [];
  for (const s of [-1, 1]) {
    A.box(bench, [0.12, 2.6, 0.12], [s * 2.22, 1.63, -1.13], M.darkWood);
    A.sphere(bench, [0.10, 0.10, 0.1], [s * 2.22, 2.98, -1.13], M.brass);
    const curtain = A.group(bench, [s * 2.12, 0.38, -1.08], true), geo = new THREE.PlaneGeometry(1, 1, 18, 8), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) { const u = p.getX(i) + 0.5, v = p.getY(i) + 0.5; p.setXYZ(i, -s * u * 1.8, v * 2.42 - Math.sin(u * Math.PI) * 0.10, Math.sin(u * TAU * 5) * 0.065); }
    geo.computeVertexNormals(); A.mesh(curtain, A.ownGeometry(geo), M.red); curtains.push(curtain);
    A.curve(bench, [[s * 2.18, 1.2, -1.0], [s * 1.89, 1.08, -0.93], [s * 1.65, 1.19, -1.0]], 0.025, M.brass);
  }
  A.box(bench, [4.6, 0.12, 0.12], [0, 2.85, -1.13], M.darkWood);
  for (const x of [-0.82, 0.82]) {
    A.box(bench, [0.37, 1.15, 0.018], [x, 1.9, -1.15], M.teal, 0.005);
    A.label(bench, x < 0 ? 'NGHE' : 'NHÌN', 'Cùng một buổi diễn', 0.58, [x, 1.9, -1.125], 0.24);
    for (let i = 0; i < 5; i++) A.beam(bench, [x - 0.14 + i * 0.07, 1.32, -1.14], [x - 0.14 + i * 0.07, 1.2, -1.14], 0.008, M.brass);
  }
  const light = target('light', 'Đèn sân khấu · hướng chiếu', [0, 0, 0], [0, 1.65, -0.55], [2.15, 0.55]);
  const lanterns = [];
  for (const s of [-1, 1]) {
    const g = A.group(light, [s * 1.87, 0.335, -0.73]);
    A.cylinder(g, 0.2, 0.24, 0.07, [0, 0.035, 0], M.iron);
    A.cylinder(g, 0.029, 0.045, 1.65, [0, 0.88, 0], M.darkWood);
    A.beam(g, [0, 1.66, 0], [-s * 0.23, 1.7, 0], 0.03, M.copper);
    const swivel = A.group(g, [-s * 0.23, 1.49, 0], true);
    A.ring(swivel, 0.085, 0.012, [0, 0.2, 0], M.iron, [0, 0, 0]);
    A.lathe(swivel, [[0, -0.19], [0.14, -0.18], [0.22, -0.07], [0.23, 0.08], [0.16, 0.18], [0, 0.19]], [0, 0, 0], M.glow);
    for (const y of [-0.18, 0.18]) A.cylinder(swivel, 0.16, 0.16, 0.04, [0, y, 0], M.iron);
    for (let i = 0; i < 8; i++) { const a = TAU * i / 8; A.curve(swivel, [[Math.cos(a) * 0.15, -0.18, Math.sin(a) * 0.15], [Math.cos(a) * 0.235, 0, Math.sin(a) * 0.235], [Math.cos(a) * 0.15, 0.18, Math.sin(a) * 0.15]], 0.007, M.copper); }
    A.label(g, s < 0 ? 'ĐÈN TRÁI' : 'ĐÈN PHẢI', 'Chỉnh về phần diễn', 0.63, [0, 0.75, 0.09], 0.2);
    const poolMaterial = A.material({ color: 0xf3ca85, emissive: 0xe7b765, emissiveIntensity: 0.3, transparent: true, opacity: 0.16, depthWrite: false });
    const pool = A.mesh(root, A.geometry('light-pool', () => new THREE.CircleGeometry(0.53, A.low ? 16 : 32)), poolMaterial, [s * 1.25, 0.345, -0.3], [-Math.PI / 2, 0, 0]); pool.scale.y = 1.25; pool.userData.careerDynamic = true; pool.raycast = () => {}; pool.castShadow = false;
    let spot = null, aim = null;
    if (!A.low && (s < 0 || C.quality === 'high')) {
      spot = new THREE.SpotLight(0xffd69e, 7, 6, 0.65, 0.85, 2); spot.castShadow = false; spot.position.set(s * 1.64, 1.88, -0.73);
      aim = new THREE.Object3D(); root.add(aim, spot); spot.target = aim;
    }
    lanterns.push({ s, swivel, pool, spot, aim });
  }
  const supplies = target('supplies', 'Hộp đạo cụ · phách', [-2.9, 0, -0.9], [0, 0.7, 0], [0.43, 0.47]);
  const chest = tray(A, supplies, 0.72, 0.65, [0, 0.05, 0]); chest.scale.y = 3.8;
  for (const x of [-0.14, 0.14]) A.cylinder(supplies, 0.025, 0.025, 0.5, [x, 0.49, 0], M.paleWood, [Math.PI / 2, 0, 0]);
  A.label(supplies, 'PHÁCH · DÂY · VẢI', '', 0.7, [0, 0.28, 0.35], 0.17); solid('stage-props', -2.9, -0.9, 0.85, 0.8, 0.6);
  const doc = target('document', 'Sổ tiết mục · đường nhìn', [2.9, 0, -0.8], [0, 0.93, 0], [0.44, 0.45]);
  table(A, doc, 0, 0, 0.75, 0.75); A.paper(doc, 0.6, 0.58, [0, 0.858, 0], ['TỔNG DUYỆT', 'Giữ khoảng trống giữa sân', 'Đèn hướng về phần diễn']); solid('stage-notes', 2.9, -0.8, 0.83, 0.83, 0.85);
  const STAGE_STOOLS = [];
  for (const x of [-2.65, 2.65]) for (const z of [1.15, 2.0]) { stool(A, root, [x, 0, z]); solid(`audience-${x}-${z}`, x, z, 0.5, 0.42, 0.48); STAGE_STOOLS.push([x, z]); }
  const seatVec = new THREE.Vector3();
  let lastSeatPose = '';
  const syncStageSeats = () => {
    root.updateWorldMatrix(true, false);
    const e = root.matrixWorld.elements;
    const poseKey = `${e[12].toFixed(3)},${e[13].toFixed(3)},${e[14].toFixed(3)},${e[8].toFixed(4)},${e[10].toFixed(4)}`;
    if (poseKey === lastSeatPose) return;
    lastSeatPose = poseKey;
    clearScope('career:stage');
    const worldYaw = Math.atan2(e[8], e[10]);
    STAGE_STOOLS.forEach(([lx, lz], idx) => {
      seatVec.set(lx, 0, lz).applyMatrix4(root.matrixWorld);
      const localFacing = Math.atan2(-lx, -1.15 - lz);
      registerSingleSeat({
        id: `career:stage:stool_${idx}`,
        label: 'Ghế gỗ',
        pose: 'chair',
        scope: 'career:stage',
        x: seatVec.x,
        y: seatVec.y,
        z: seatVec.z,
        facing: localFacing + worldYaw,
        seatY: 0.45,
        standOffset: 0.75,
      });
    });
  };
  syncStageSeats();
  C.extraDispose.push(() => clearScope('career:stage'));
  const storyBoard = A.group(root, [0, 0.36, -1.3], true);
  storyBoard.name = 'career:stage:story-board';
  const returnedBox = mealBox(A, storyBoard, [0.78, 0.025, 0.64]);
  returnedBox.group.name = 'career:stage:returned-box';
  returnedBox.group.scale.setScalar(0.86);
  C.art('cq_prep', (part) => {
    if (!returnedBox.attach(part)) return false;
    returnedBox.group.traverse((object) => { object.raycast = () => {}; });
    return true;
  });
  ['NHẬN ĐƠN', 'CHIA NỒI', 'ĐÚNG KHAY', 'SỬA HỘP', 'NỐI VIỆC'].forEach((title, index) => {
    const sign = A.label(storyBoard, `${index + 1} · ${title}`, '', 0.72, [(index - 2) * 0.75, 0.6, 0], 0.28);
    sign.group.rotation.y = (index - 2) * -0.045;
  });
  const cueSign = A.label(root, 'BẢNG KỂ TRỌN CHUYỆN', 'Một người dẫn · năm cảnh', 1.9, [0, 1.8, -2.25], 0.4);
  cueSign.group.userData.careerDynamic = true;
  cueSign.group.name = 'career:stage:chapter-cue';
  const lane = A.group(storyBoard, [1.85, 0.002, 0.6], true);
  lane.name = 'career:stage:chosen-lane';
  A.box(lane, [0.12, 0.009, 1.7], [0, 0, 0], M.teal, 0);
  for (const z of [-0.6, 0, 0.6]) A.box(lane, [0.24, 0.012, 0.045], [0, 0.003, z], M.brass, 0);
  const cueToken = A.label(storyBoard, '', '', 1.27, [0, 1.05, 0.05], 0.26);
  cueToken.group.userData.careerDynamic = true;
  cueToken.group.name = 'career:stage:chosen-cue';
  for (const item of [lane, cueToken.group, returnedBox.group]) item.traverse((object) => { object.raycast = () => {}; });
  let storyMode = null, stagePlan = null;
  const arranged = channel('arranged'), rehearsed = channel('rehearsed'); let pulse = 0;
  onSync((p) => {
    syncStageSeats();
    arranged.set(p.flags.arranged); rehearsed.set(p.flags.rehearsed);
    storyBoard.visible = cueSign.group.visible = !!p.flags.stageStory;
    returnedBox.sync({ visible: !!p.flags.stageStory && !!p.flags.stageRepair, closed: true, repair: p.flags.stageRepair });
    storyMode = p.flags.stageLabels ? 'labels' : p.flags.stageSamples ? 'samples' : p.flags.stageSolo ? 'solo' : null;
    stagePlan = p.flags.stagePlan || null;
    storyBoard.userData.careerStageMode = storyMode;
    storyBoard.userData.careerStagePlan = stagePlan;
    storyBoard.userData.careerStagePreview = !!p.flags.stagePlanPreview;
    lane.visible = !!stagePlan?.path;
    const rearLane = stagePlan?.path?.index === 1 && storyMode !== 'solo';
    const laneX = rearLane ? 0 : storyMode === 'solo' && stagePlan?.path?.index === 0 ? -1.8 : 1.8;
    lane.position.set(laneX, 0.002, rearLane ? -0.84 : 0.6);
    lane.rotation.y = rearLane ? Math.PI / 2 : 0;
    cueToken.group.visible = !!stagePlan?.cue;
    cueToken.group.position.x = stagePlan?.cue?.index === 1 ? 0.62 : -0.62;
    cueToken.set(stagePlan?.cue?.label || 'DẤU CHUYỂN CẢNH');
    cueSign.set(storyMode === 'labels' ? 'AN GIỮ NHÃN · BẠN DÀN SÁNG' : storyMode === 'samples' ? 'AN ĐỐI MẪU · DẤU KHÔNG CHỚP' : 'BẢNG KỂ TRỌN CHUYỆN', p.flags.stagePlanPreview ? 'Đang thử cách dàn sân' : stagePlan?.light?.label || (storyMode === 'solo' ? 'Một người dẫn · năm cảnh' : 'Cùng nghiệm thu từ hàng cuối'));
  });
  onEffect((e) => { if (e.object === 'light' || e.object === 'bench') pulse = 1.4; });
  onUpdate((dt, t) => {
    syncStageSeats();
    pulse = Math.max(0, pulse - dt);
    curtains.forEach((g) => { g.scale.x = 1 - arranged.value * 0.64; });
    const selectedLight = stagePlan?.light?.index;
    const selectedSide = selectedLight == null ? 0 : selectedLight === 0 ? -1 : 1;
    lanterns.forEach(({ s, swivel, pool, spot, aim }) => {
      const selected = selectedSide === s;
      swivel.rotation.x = selected ? 0.32 : 0.19 * (1 - arranged.value);
      swivel.rotation.z = selected ? -s * 0.26 : s * (0.12 - arranged.value * 0.07);
      const offset = storyMode === 'labels' ? -0.18 : storyMode === 'samples' ? 0.18 : 0;
      pool.position.x = selected ? s * 0.33 : s * (1.2 - arranged.value * 0.55) + offset;
      pool.position.z = selected ? -0.8 : -0.02 - arranged.value * 1.25;
      pool.scale.set(selected ? 1.42 : 1, selected ? 1.65 : 1.25, 1);
      pool.material.opacity = selectedSide ? (selected ? 0.31 : 0.045) : storyMode === 'samples' ? 0.11 : 0.16;
      if (spot) {
        const beamSide = C.quality !== 'high' && selectedSide ? selectedSide : s;
        const aimed = beamSide === selectedSide;
        spot.position.x = beamSide * 1.64;
        aim.position.copy(pool.position);
        if (aimed) aim.position.set(beamSide * 0.33, pool.position.y, -0.8);
        spot.intensity = (5 + rehearsed.value * 3) * (selectedSide ? (aimed ? 1.24 : 0.32) : 1) + pulse * Math.sin(t * 3) * 0.4;
      }
    });
  });
}

function ledger(C) {
  const { A, target, solid, channel, onSync, onUpdate, onEffect } = C, { M } = A;
  const bench = target('bench', 'Quầy đối soát', [0, 0, -0.65], [0, 0.9, 0.5], [1.85, 0.78]);
  table(A, bench, 0, 0, 3.4, 1.3); solid('ledger-desk', 0, -0.65, 3.5, 1.4, 0.85);
  A.label(bench, 'PHIẾU GỐC · BẢN ĐỐI CHIẾU', 'Ghi sửa có căn cứ, giữ lại bản đầu', 2.0, [0, 0.65, 0.68]);
  const receipt = target('receipt', 'Phiếu trong giá · dấu xác nhận', [0.3, 0.85, -0.83], [0, 0.31, 0.2], [1.23, 0.48]);
  const leaves = [];
  for (let i = 0; i < 3; i++) {
    const g = A.group(receipt, [(i - 1) * 0.68, 0, 0]);
    A.box(g, [0.58, 0.065, 0.43], [0, 0.035, 0], M.darkWood);
    A.box(g, [0.58, 0.07, 0.045], [0, 0.085, 0.22], M.brass);
    const holder = A.group(g, [0, 0.06, 0.05]); holder.rotation.x = -Math.PI / 2 + 0.32;
    A.box(holder, [0.54, 0.025, 0.64], [0, 0, -0.19], M.wood);
    const leaf = A.group(holder, [0, 0.025, -0.19], true);
    A.paper(leaf, 0.48, 0.60, [0, 0, 0], [['PHIẾU GỐC', 'BẢN ĐỐI', 'GHI ĐIỀU CHỈNH'][i], 'Mã lô · người nhận', 'Chỉ ghi sau khi kiểm']);
    leaves.push(leaf);
    A.label(g, ['GỐC', 'ĐỐI CHIẾU', 'ĐÃ KIỂM'][i], '', 0.52, [0, 0.105, 0.25], 0.14);
  }
  const press = stamp(A, receipt, [0.84, 0.02, 0.39]);
  A.box(receipt, [0.22, 0.035, 0.17], [0.57, 0.018, 0.39], M.iron, 0.025);
  A.box(receipt, [0.18, 0.009, 0.13], [0.57, 0.04, 0.39], M.seal, 0.015);
  const seal = A.group(receipt, [0.70, 0.10, 0.2], true); A.box(seal, [0.1, 0.006, 0.1], [0, 0, 0], M.seal, 0.004);
  const doc = target('document', 'Sổ đối chiếu các phiếu', [-1.14, 0.855, -0.38], [0, 0.07, 0], [0.49, 0.35]);
  const book = openBook(A, doc, [0, 0, 0], 'SỔ NHẬN'); book.group.scale.setScalar(0.68);
  const supplies = target('supplies', 'Thẻ lô · dây lưu hồ sơ', [1.2, 0.85, -0.24], [0, 0.06, 0.05], [0.3, 0.28]);
  const tags = tray(A, supplies, 0.42, 0.33, [0, 0, 0]);
  for (let i = 0; i < 5; i++) A.box(tags, [0.17, 0.008, 0.22], [-0.07 + i * 0.03, 0.04 + i * 0.012, 0], M.paper, 0.004);
  A.ring(supplies, 0.09, 0.012, [0.15, 0.05, 0], M.rope);
  const archive = A.group(bench, [0, 0, -1.25]);
  for (const x of [-1.35, 1.35]) A.box(archive, [0.1, 1.1, 0.1], [x, 0.55, 0], M.darkWood);
  for (const y of [0.25, 0.74]) {
    A.box(archive, [2.8, 0.055, 0.52], [0, y, 0], M.wood);
    for (let i = 0; i < 4; i++) {
      const x = (i - 1.5) * 0.62;
      A.box(archive, [0.5, 0.14, 0.4], [x, y + 0.1, 0], M.paper);
      A.box(archive, [0.035, 0.148, 0.41], [x, y + 0.1, 0], M.teal, 0.002);
    }
  }
  solid('archive', 0, -1.9, 2.9, 0.6, 1.15);
  const reconciled = channel('reconciled'), sealed = channel('sealed'); let pressing = 0, flip = 0;
  onSync((p) => { reconciled.set(p.flags.reconciled); sealed.set(p.flags.sealed); });
  onEffect((e) => { if (e.object === 'receipt' || e.type === 'complete') pressing = 0.85; if (e.object === 'document') flip = 1.1; });
  onUpdate((dt) => {
    pressing = Math.max(0, pressing - dt); flip = Math.max(0, flip - dt);
    leaves[2].position.y = 0.025 + reconciled.value * 0.025;
    press.position.y = 0.02 + Math.sin(pressing / 0.85 * Math.PI) * 0.2;
    seal.visible = sealed.value > 0.01;
    book.leaf.rotation.z = flip ? Math.PI * (1 - flip / 1.1) : reconciled.value * Math.PI;
  });
}

/** Private art API used by scene.js; only owned procedural GPU resources are disposed. */
export function buildCareerWorkbench(family, { quality = 'mid' } = {}) {
  if (!CAREER_FAMILIES.includes(family)) throw new TypeError(`Unknown career family: ${family}`);
  const A = makeResources(quality === 'low'), root = new THREE.Group(); root.name = `career:${family}`;
  const interactions = [], solids = [], channels = new Map(), syncHooks = [], updateHooks = [], effectHooks = [], extraDispose = [];
  const artHooks = new Map(), attachedArt = new Set();
  let snap = true, disposed = false;
  const C = {
    A, root, quality, extraDispose,
    solid(id, x, z, w, d, h) { solids.push({ id, min: { x: x - w / 2, y: 0, z: z - d / 2 }, max: { x: x + w / 2, y: h, z: z + d / 2 } }); },
    target(id, label, at, aim, footprint = [0.5, 0.4]) {
      const g = A.group(root, at); g.name = `career:${family}:${id}`; g.userData.careerObject = id;
      const anchor = new THREE.Object3D(); anchor.position.fromArray(aim); g.add(anchor);
      const cue = A.group(g, [aim[0], Math.max(0.025, aim[1] - 0.08), aim[2]], true);
      const mat = A.material({ color: 0xebc97c, emissive: 0xd6a63f, emissiveIntensity: 0.7, roughness: 0.5, transparent: true, opacity: 0.9, depthWrite: false });
      const [w, d] = footprint;
      // Four physical corner brackets mark an area; shape and pulse accompany color.
      for (const x of [-w, w]) for (const z of [-d, d]) {
        A.box(cue, [0.16, 0.012, 0.018], [x - Math.sign(x) * 0.07, 0, z], mat, 0.004).castShadow = false;
        A.box(cue, [0.018, 0.012, 0.14], [x, 0, z - Math.sign(z) * 0.06], mat, 0.004).castShadow = false;
      }
      cue.visible = false; cue.traverse((o) => { o.raycast = () => {}; });
      interactions.push({ id, object: id, label, root: g, anchor, cue, cueMaterial: mat }); return g;
    },
    channel(name) {
      if (!channels.has(name)) channels.set(name, { value: 0, target: 0, set(v) { this.target = v ? 1 : 0; if (snap) this.value = this.target; } });
      return channels.get(name);
    },
    onSync(fn) { syncHooks.push(fn); }, onUpdate(fn) { updateHooks.push(fn); }, onEffect(fn) { effectHooks.push(fn); },
    art(id, fn) { artHooks.set(id, fn); },
    name(id, title) { interactions.find((entry) => entry.id === id).label = title; },
    aim(id, x, y, z) {
      const item = interactions.find((entry) => entry.id === id);
      item.anchor.position.set(x, y, z); item.cue.position.set(x, Math.max(0.025, y - 0.08), z);
    },
  };
  // Thin woven ground runner; no platform collision and no front wall across the approach.
  A.box(root, [7.4, 0.018, 4.6], [0, 0.011, -0.3], A.M.linen, 0.007);
  for (const x of [-3.59, 3.59]) A.box(root, [0.09, 0.006, 4.48], [x, 0.023, -0.3], A.M.teal, 0);
  for (const z of [-2.49, 1.89]) A.box(root, [7.18, 0.006, 0.08], [0, 0.023, z], A.M.teal, 0);
  if (family !== 'stage') {
    for (const x of [-3.25, 3.25]) { A.box(root, [0.10, 2.55, 0.10], [x, 1.275, -2.75], A.M.darkWood); C.solid(`sign-post-${x}`, x, -2.75, 0.18, 0.18, 2.6); }
    A.box(root, [6.65, 0.12, 0.14], [0, 2.49, -2.75], A.M.darkWood);
    A.label(root, TITLES[family][0], TITLES[family][1], 2.65, [0, 2.37, -2.65], 0.48);
  }
  ({ kitchen, joinery, delivery, scribe, stage, ledger })[family](C);
  const customer = C.target('customer', 'Người giao việc · khách nhận', [-3.55, 0, 0.7], [0, 0.95, 0.03], [0.4, 0.36]);
  const fallback = silhouette(A, customer);
  const workerSocket = A.group(customer, [0, 0, 0], true);
  const npcDetail = 'Xác nhận yêu cầu · bàn giao';
  const npcSign = A.label(customer, family === 'kitchen' ? 'Đại Hồ' : 'NGƯỜI CÙNG LÀM', npcDetail, 1.02, [0, 0.25, 0.42], 0.24);
  C.solid('worker', -3.55, 0.7, 0.6, 0.6, 1.6);
  const status = A.label(root, 'CHÂN NGHỀ', 'Chọn vật trên bàn để bắt đầu', 1.9, [0, 0.24, 2.1], 0.34);
  for (const x of [-0.75, 0.75]) A.box(root, [0.04, 0.22, 0.04], [x, 0.11, 2.1], A.M.darkWood);
  // Persistent career outcomes live on a small workshop archive, not in the run-only props.
  const archive = A.group(root, [2.2, 0, -2.22], true);
  archive.name = `career:${family}:archive`;
  archive.visible = false;
  A.box(archive, [2.45, 2.62, 0.13], [0, 1.31, 0], A.M.darkWood, 0.025);
  A.box(archive, [2.32, 2.48, 0.045], [0, 1.31, 0.077], A.M.paper, 0.008);
  A.label(archive, 'SỔ DẤU ẤN', 'Việc đã tự tay hoàn thành', 1.55, [0, 2.38, 0.11], 0.33);
  const archiveSlots = Array.from({ length: 16 }, (_, index) => {
    const column = index % 2, row = Math.floor(index / 2);
    const card = A.group(archive, [column ? 0.59 : -0.59, 2.02 - row * 0.245, 0.12], true);
    A.box(card, [1.06, 0.23, 0.045], [0, 0, 0], A.M.teal, 0.012);
    const plaque = A.label(card, '', '', 0.96, [0, 0, 0.03], 0.20);
    card.visible = false;
    return { group: card, plaque };
  });
  A.batch(root);
  // The bridge may inspect the hit mesh directly or walk its ancestors; both work.
  for (const item of interactions) item.root.traverse((o) => { if (!o.userData.careerObject) o.userData.careerObject = item.id; });
  return {
    group: root, interactions, solids, workerSocket, fallback, archiveSlots,
    setArchive(entries) {
      if (disposed) return;
      const values = Array.isArray(entries) ? entries.slice(0, archiveSlots.length) : [];
      archive.visible = values.length > 0;
      archiveSlots.forEach((slot, index) => {
        const item = values[index];
        slot.group.visible = !!item;
        if (item) {
          slot.group.userData.careerOutcomeKey = String(item.key || '');
          slot.plaque.set(String(item.title || item.key || 'Dấu ấn'), String(item.detail || ''));
        } else {
          delete slot.group.userData.careerOutcomeKey;
        }
      });
    },
    attachArt(id, source, semanticNames) {
      const attach = artHooks.get(id);
      if (disposed || !attach || attachedArt.has(id)) return;
      source.updateWorldMatrix(true, true);
      const allowed = new Set(semanticNames);
      if (attach((name, at) => allowed.has(name) ? artPart(source, name, at) : null)) {
        attachedArt.add(id);
        updateHooks.forEach((fn) => fn(0, 0));
      }
    },
    setNpcLabel(name, detail = npcDetail) {
      if (typeof name !== 'string' || !name.trim()) return;
      const entry = interactions.find((x) => x.id === 'customer');
      if (entry) entry.label = name;
      npcSign.set(name, detail);
    },
    sync(progress, { immediate = false } = {}) {
      if (disposed) return;
      snap = immediate; syncHooks.forEach((fn) => fn(progress)); snap = false;
      status.set(progress.complete ? (progress.assisted ? 'ĐÃ XONG · CÓ HỖ TRỢ' : 'ĐÃ HOÀN THÀNH') : TITLES[family][0], progress.complete ? 'Đã bàn giao · xem minh chứng trong sổ nghề' : progress.stepTitle || 'Chọn vật trên bàn để bắt đầu');
      if (immediate) updateHooks.forEach((fn) => fn(0, 0));
    },
    effect(event) { if (!disposed) effectHooks.forEach((fn) => fn(event)); },
    update(dt, t) {
      if (disposed) return;
      const k = 1 - Math.exp(-dt * 8);
      for (const ch of channels.values()) ch.value += (ch.target - ch.value) * k;
      updateHooks.forEach((fn) => fn(dt, t));
    },
    dispose() {
      if (disposed) return; disposed = true;
      root.removeFromParent(); extraDispose.forEach((fn) => fn()); A.dispose();
      interactions.length = 0; solids.length = 0; channels.clear(); syncHooks.length = 0; updateHooks.length = 0; effectHooks.length = 0;
      root.clear();
    },
  };
}
