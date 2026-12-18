// ============================================================================
//  EXHAUSTIVE PER-BUILDING-ONE-BY-ONE STATIC COLLISION AUDITOR (ALL 11 REGIONS)
//  Loads the REAL game modules in Node (lightweight DOM/Canvas + virtual:model-files
//  + local GLB fetch shim) and audits EVERY SINGLE STRUCTURE ONE BY ONE across:
//    1. Sơn Môn Courtyard (court.js + sect.js)
//    2. Outer LifePlaces (lifeplaces.js + lifeplaces3d.js)
//    3. Inner City Bát Quái Thành (batquai.js + batquai3d.js + streetRow + innerfill)
//    4. Outer City (outerWall, 8 Outer Gates, 3 Watergates, 8 Corner Towers,
//       ALL 17,373 street houses, ALL 1,304 craft kiosks, citydress3d all 17 plazas,
//       streetDressing carts/crates/poles)
//    5. ALL 13 Outer City Landmarks + 6 Mountain Sects + Hậu Sơn (terrace())
//    6. ALL 5 River Bridges + Quays + 4 Docks
//    7. ALL 9 Sky District Islands (y = 460 m) + 0 downward bleed at y = 0
//    8. ALL 16 Biệt Phủ (h=0..15) & ALL 240 Biệt Thự (h=16..255) — 256/256!
//    9. Cửu Trọng Thiên & ALL 9 Tiên Phủ (h=283..291) + trunghoa lions + nhatban lantern
//   10. Thiên Lao + Khoáng Sơn + Civil Mine (all 24 ore nodes, bars, huts, desks, carts)
//   11. ALL 10 Fixed Rooms (interior.js) & ALL 15 Shop Types + 'may' + Homes + Temples
// ============================================================================
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { registerHooks } from 'node:module';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const MODELS_DIR = path.join(ROOT, 'public', 'models');

// ----------------------------------------------------------------------------
// 0) Lightweight Node Shims: virtual:model-files + DOM/Canvas/Image/fetch
// ----------------------------------------------------------------------------
const MODEL_FILES_LIST = fs.existsSync(MODELS_DIR)
  ? fs.readdirSync(MODELS_DIR).filter((f) => f.endsWith('.glb')).map((f) => f.slice(0, -4)).sort()
  : [];

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === 'virtual:model-files') {
      return { url: 'stub:virtual-model-files', shortCircuit: true };
    }
    return nextResolve(specifier, context);
  },
  load(url, context, nextLoad) {
    if (url === 'stub:virtual-model-files') {
      return {
        format: 'module',
        source: `export default ${JSON.stringify(MODEL_FILES_LIST)};`,
        shortCircuit: true,
      };
    }
    return nextLoad(url, context);
  },
});

// Minimal 2D Canvas Context stub covering textures.js, ground-tex.js, citydress3d.js, etc.
function makeCtx2D(canvas) {
  const grad = { addColorStop() {} };
  return {
    canvas,
    fillStyle: '#000',
    strokeStyle: '#000',
    lineWidth: 1,
    globalAlpha: 1,
    font: '16px serif',
    textAlign: 'left',
    textBaseline: 'alphabetic',
    lineCap: 'butt',
    lineJoin: 'miter',
    shadowColor: 'transparent',
    shadowBlur: 0,
    save() {},
    restore() {},
    translate() {},
    rotate() {},
    scale() {},
    setTransform() {},
    resetTransform() {},
    clearRect() {},
    fillRect() {},
    strokeRect() {},
    beginPath() {},
    closePath() {},
    moveTo() {},
    lineTo() {},
    quadraticCurveTo() {},
    bezierCurveTo() {},
    arc() {},
    arcTo() {},
    ellipse() {},
    rect() {},
    fill() {},
    stroke() {},
    clip() {},
    setLineDash() {},
    fillText() {},
    strokeText() {},
    drawImage() {},
    measureText(txt) { return { width: String(txt || '').length * 10 }; },
    createLinearGradient() { return grad; },
    createRadialGradient() { return grad; },
    createPattern() { return {}; },
    createImageData(w, h) { return { width: w, height: h, data: new Uint8ClampedArray(Math.max(1, w * h * 4)) }; },
    getImageData(x, y, w, h) { return { width: w, height: h, data: new Uint8ClampedArray(Math.max(1, w * h * 4)) }; },
    putImageData() {},
  };
}

class MockCanvas {
  constructor(w = 64, h = 64) {
    this.width = w;
    this.height = h;
    this._ctx = null;
  }
  getContext(type) {
    if (type === '2d') return (this._ctx ||= makeCtx2D(this));
    return null;
  }
  toDataURL(mime) {
    return mime === 'image/webp' ? 'data:image/webp;base64,' : 'data:image/png;base64,';
  }
}

class MockImage {
  constructor() {
    this.width = 1;
    this.height = 1;
    this.naturalWidth = 1;
    this.naturalHeight = 1;
    this.complete = true;
    this._src = '';
    this.onload = null;
    this.onerror = null;
    this._listeners = { load: new Set(), error: new Set() };
  }
  set src(v) {
    this._src = v;
    queueMicrotask(() => {
      if (this.onload) this.onload();
      for (const fn of [...this._listeners.load]) fn();
    });
  }
  get src() { return this._src; }
  addEventListener(ev, fn) {
    if (this._listeners[ev]) this._listeners[ev].add(fn);
  }
  removeEventListener(ev, fn) {
    if (this._listeners[ev]) this._listeners[ev].delete(fn);
  }
}

const memStorage = new Map();
globalThis.localStorage = {
  getItem: (k) => (memStorage.has(k) ? memStorage.get(k) : null),
  setItem: (k, v) => { memStorage.set(String(k), String(v)); },
  removeItem: (k) => { memStorage.delete(String(k)); },
  clear: () => { memStorage.clear(); },
};
globalThis.Image = MockImage;
globalThis.OffscreenCanvas = MockCanvas;
globalThis.createImageBitmap = async () => ({ width: 1, height: 1, close() {} });
if (!globalThis.URL.createObjectURL) globalThis.URL.createObjectURL = () => 'blob:mock';
if (!globalThis.URL.revokeObjectURL) globalThis.URL.revokeObjectURL = () => {};
globalThis.document = {
  baseURI: 'http://localhost/',
  documentElement: { dataset: {}, style: {} },
  head: { appendChild() {} },
  body: { appendChild() {} },
  createElement(tag) {
    if (tag === 'canvas') return new MockCanvas();
    if (tag === 'img') return new MockImage();
    return { style: {}, dataset: {}, appendChild() {}, setAttribute() {}, addEventListener() {}, removeEventListener() {} };
  },
  createElementNS(_ns, tag) {
    return this.createElement(tag);
  },
  addEventListener() {},
  removeEventListener() {},
};
globalThis.window = globalThis;
globalThis.self = globalThis;
if (typeof globalThis.navigator === 'undefined') {
  Object.defineProperty(globalThis, 'navigator', {
    value: { userAgent: 'node-audit', platform: 'Win32', maxTouchPoints: 0 },
    configurable: true,
  });
}
globalThis.addEventListener = () => {};
globalThis.removeEventListener = () => {};
globalThis.matchMedia = () => ({ matches: false, addEventListener() {} });

// Suppress expected Node headless texture warnings (Canvas/GLB blob decoding skipped in Node)
const _origWarn = console.warn;
const _origErr = console.error;
const isHeadlessTexMsg = (a) => {
  const s = String(a[0] ?? '');
  return s.includes('THREE.Texture: Unable to serialize Texture') || s.includes("THREE.GLTFLoader: Couldn't load texture");
};
console.warn = (...a) => { if (!isHeadlessTexMsg(a)) _origWarn(...a); };
console.error = (...a) => { if (!isHeadlessTexMsg(a)) _origErr(...a); };

// Serve public/models/*.glb directly from disk (fast, deterministic, zero network)
const origFetch = globalThis.fetch;
globalThis.fetch = async (url, opts) => {
  const s = String(url);
  const m = /models\/([^/?#]+\.glb)(?:[?#].*)?$/i.exec(s);
  if (m) {
    const file = path.join(MODELS_DIR, m[1]);
    if (!fs.existsSync(file)) return { ok: false, status: 404, async arrayBuffer() { return new ArrayBuffer(0); } };
    const buf = fs.readFileSync(file);
    return {
      ok: true,
      status: 200,
      async arrayBuffer() {
        return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
      },
    };
  }
  if (origFetch) return origFetch(url, opts);
  return { ok: false, status: 404, async arrayBuffer() { return new ArrayBuffer(0); } };
};

// ----------------------------------------------------------------------------
// 1) Audit Harness (Exact per-region tracking)
// ----------------------------------------------------------------------------
let failedCount = 0;
const REGIONS = [];
let curRegion = null;

function beginRegion(num, title) {
  curRegion = { num, title, checked: 0, passed: 0, failed: 0, failures: [] };
  REGIONS.push(curRegion);
  console.log(`\n=== REGION ${num}: ${title} ===`);
}

function check(label, cond, detail = '') {
  curRegion.checked++;
  if (cond) {
    curRegion.passed++;
    return true;
  }
  curRegion.failed++;
  failedCount++;
  const msg = detail ? `${label} — ${detail}` : label;
  curRegion.failures.push(msg);
  if (curRegion.failures.length <= 25) {
    console.log(`  [FAIL] ${msg}`);
  } else if (curRegion.failures.length === 26) {
    console.log(`  [FAIL] ... (suppressing further inline logs for Region ${curRegion.num}; all failures summarized at end)`);
  }
  return false;
}

function endRegion() {
  const r = curRegion;
  const tag = r.failed ? 'FAIL' : 'PASS';
  console.log(`  --> [${tag}] Region ${r.num}: checked=${r.checked}, passed=${r.passed}, failed=${r.failed}`);
}

// ----------------------------------------------------------------------------
// 2) Main Auditor
// ----------------------------------------------------------------------------
async function main() {
  const tStart = performance.now();

  // Disable expensive procedural stone texture baking during collision audit
  const groundTex = await import('../src/game/ground-tex.js');
  groundTex.setGenerator(() => Promise.resolve(null));

  const THREE = await import('three');
  const OB = await import('../src/game/obstacles.js');
  const CL = await import('../src/game/collide.js');
  const MO = await import('../src/game/motion.js');
  const T = await import('../src/game/terrain.js');
  const COURT_MOD = await import('../src/game/court.js');
  const WORLD = await import('../src/game/world.js');
  const SECT = await import('../src/game/sect.js');
  const LIFE = await import('../src/game/lifeplaces.js');
  const LIFE3D = await import('../src/game/lifeplaces3d.js');
  const BQ = await import('../src/game/batquai.js');
  const BQ3D = await import('../src/game/batquai3d.js');
  const LM_ARCH = await import('../src/game/archcity/landmarks.js');
  const WALL_ARCH = await import('../src/game/archcity/citywall.js');
  const STREETS = await import('../src/game/streets.js');
  const INNERFILL = await import('../src/game/innerfill.js');
  const CB = await import('../src/game/cityblocks.js');
  const CB3D = await import('../src/game/cityblocks3d.js');
  const CITY4 = await import('../src/game/city4.js');
  const LAYOUT = await import('../src/game/citylayout.js');
  const DRESS3D = await import('../src/game/citydress3d.js');
  const SQ_PLAN = await import('../src/game/street-quarter-plan.js');
  const SQ3D = await import('../src/game/street-quarter3d.js');
  const PROC_H = await import('../src/game/archcity/houses.js');
  const BRIDGES = await import('../src/game/bridges.js');
  const RIVER3D = await import('../src/game/river3d.js');
  const BOATS = await import('../src/game/boats.js');
  const WW = await import('../src/game/waterways.js');
  const LANDMARKS = await import('../src/game/landmarks.js');
  const ASSETS = await import('../src/game/assets.js');
  const MANSIONS = await import('../src/game/mansions.js');
  const MANSION3D = await import('../src/game/mansion3d.js');
  const EST_LV = await import('../src/game/estate-levels.js');
  const EST_PHYS = await import('../src/game/estate-level-physics.js');
  const HEAVEN = await import('../src/game/heaven.js');
  const TP_REG = await import('../src/game/tienphu/register.js');
  const TP_3D = await import('../src/game/tienphu/estate3d.js');
  const TP_VOX = await import('../src/game/tienphu/voxel.js');
  const PRISON = await import('../src/game/prison.js');
  const JOBS = await import('../src/game/jobplaces.js');
  const INTERIOR = await import('../src/game/interior.js');
  const INT_BUILD = await import('../src/game/interior-build.js');
  const ROOMS = await import('../src/game/rooms.js');
  const { WORK } = await import('../src/game/jobs.js');

  const {
    blockedByBuilding, blockedStatic, platformTop, tallTopAt, solid3At,
    cellOf, cellKey, setVoxelLayer,
  } = OB;
  const { flushFootprints, footprints } = CL;
  const { moveFree, groundHeight } = MO;

  // March along segment (x0,z0)->(x1,z1) at height y (null = 2D), return first blocked point or null
  function march(x0, z0, x1, z1, y = 0, step = 0.2) {
    const d = Math.hypot(x1 - x0, z1 - z0);
    const n = Math.max(1, Math.ceil(d / step));
    for (let k = 0; k <= n; k++) {
      const t = k / n;
      const x = x0 + (x1 - x0) * t;
      const z = z0 + (z1 - z0) * t;
      if (blockedByBuilding(x, z, y)) return { x, z, t };
    }
    return null;
  }

  // Real physics walk helper (supports sprint!)
  function walkPhys(p, tx, tz, { maxSteps = 260, sprint = false, tol = 0.32 } = {}) {
    for (let s = 0; s < maxSteps; s++) {
      p.stamina = 100;
      const dx = tx - p.x, dz = tz - p.z;
      const dist = Math.hypot(dx, dz);
      if (dist < tol) return true;
      moveFree(p, { dx: dx / dist, dz: dz / dist, mag: 1, sprint }, 0.05, 5.6);
    }
    return Math.hypot(tx - p.x, tz - p.z) < Math.max(0.55, tol);
  }

  const localPt = (cx, cz, ry, lx, lz) => ({
    x: cx + Math.cos(ry) * lx + Math.sin(ry) * lz,
    z: cz - Math.sin(ry) * lx + Math.cos(ry) * lz,
  });

  // --------------------------------------------------------------------------
  // BUILD WORLD (Real Game Pipeline)
  // --------------------------------------------------------------------------
  console.log('Loading & constructing full 3D game world in Node...');
  const scene = new THREE.Scene();

  // 1. Sect (Sơn Môn Courtyard)
  const sect = SECT.buildSect(scene, { ripple: () => {} });
  await sect.loaded;

  // 2. LifePlaces (sync + async 3D)
  LIFE.registerLifePlaces();
  await Promise.all([
    ASSETS.loadModel('lib_stall_timber.vc').catch(() => null),
    ASSETS.loadModel('bq_inn.vc').catch(() => null),
  ]);
  LIFE3D.createLifePlaces(scene);
  await new Promise((r) => setTimeout(r, 80));

  // 3. Landmarks (Bát Quái Thành, Outer Wall/Gates/Watergates, ALL 17,373 + 155 houses,
  //    streetDressing, craft kiosks, 12 outer landmarks, 6 mountain sects, Hậu Sơn,
  //    5 river bridges, ALL 9 Sky District islands)
  const lm = LANDMARKS.createLandmarks(scene);
  await lm.prepare(0, 0, 20000);

  // Flush ALL queued addFootprint jobs synchronously
  flushFootprints();

  // 4. River quays & landings
  RIVER3D.createRiver(scene);

  // 5. Build ALL remaining citydress3d plaza cells (so ALL 17 plazas + ward squares + shops/lamps are audited)
  const settledInitial = new Set(
    LAYOUT.cellsInRange(3, 42, 300)
      .sort((a, b) => {
        const c = (id) => {
          const [i, j] = id.split('_').map(Number);
          return Math.hypot(-4096 + (i + 0.5) * 256 - 3, -4096 + (j + 0.5) * 256 - 42);
        };
        return c(a) - c(b);
      })
      .slice(0, 12),
  );
  const quartersByCell = SQ3D.registerStreetQuarters();
  const plazaCells = new Set();
  for (const p of LAYOUT.plazas()) {
    const cidC = `${Math.floor((p.centre.x + 4096) / 256)}_${Math.floor((p.centre.z + 4096) / 256)}`;
    plazaCells.add(cidC);
    for (const poly of p.polys) {
      const cx = poly.reduce((a, q) => a + q.x, 0) / poly.length;
      const cz = poly.reduce((a, q) => a + q.z, 0) / poly.length;
      plazaCells.add(`${Math.floor((cx + 4096) / 256)}_${Math.floor((cz + 4096) / 256)}`);
    }
  }
  // Also include a few ward-square cells around the city to cover pavilions & paifangs thoroughly
  const builtDressCells = new Set(settledInitial);
  for (const cid of plazaCells) {
    if (!builtDressCells.has(cid)) {
      DRESS3D._test.buildCell(cid, false, quartersByCell.get(cid));
      builtDressCells.add(cid);
    }
  }
  // Also ensure we have cells covering ward squares across inner/mid/outer rings
  for (const w of LAYOUT.wards()) {
    const cid = `${Math.floor((w.x + 4096) / 256)}_${Math.floor((w.z + 4096) / 256)}`;
    if (!builtDressCells.has(cid) && LAYOUT.cell(cid)) {
      DRESS3D._test.buildCell(cid, false, quartersByCell.get(cid));
      builtDressCells.add(cid);
    }
  }
  await new Promise((r) => setTimeout(r, 30));
  flushFootprints();

  // NOTE: Audit Region 7 Sky District downward bleed BEFORE createMansions adds terrestrial estate exact3!
  // Let's capture sky downward-bleed probe results right now (exact3 at y=0 has ZERO estates yet, only bridges/quays/sky).
  const preMansionSolid3At0 = (x, z) => solid3At(x, z, 0);

  // Build Sky District test list before createMansions so we can verify 0 bleed cleanly
  const skyBleedChecks = [];
  {
    const faceTo = (x, z, tx, tz) => Math.atan2(tx - x, tz - z);
    const addBleed = (label, x, z) => {
      skyBleedChecks.push({ label, x, z, solid3At0: preMansionSolid3At0(x, z), platAt0: platformTop(x, z, 0), plat2D: platformTop(x, z, null) });
    };
    addBleed('thienban:sky_palace_core', 0, 0);
    addBleed('thienban:sky_palace_wallN', 20, -13 - 92.75);
    addBleed('thienban:sky_palace_wallS', 20, -13 + 92.75);
    addBleed('thienban:sky_palace_wallW', 20 - 64.75, -13);
    addBleed('thienban:sky_palace_wallE', 20 + 64.75, -13);
    addBleed('thienban:lib_nam_mon_pierW', -8.3, 225);
    addBleed('thienban:lib_nam_mon_pierE', 8.3, 225);
    addBleed('thienban:lib_dien_dai_core', -170, -40);
    addBleed('thienban:lib_tieu_quan_1', 155, -135);
    addBleed('thienban:lib_tieu_quan_2', 170, 75);
    addBleed('thienban:lib_noi_that', -150, -25);
    addBleed('thienban:nameBoard', 0, 250);
    addBleed('thienban:balustrade_E', 47.8 * (520 / 264), 0);
    for (const s of T.SKY_DISTRICT.slice(1)) {
      if (s.id === 'quanthinh' || s.id === 'thudao' || s.id === 'thiendan' || s.id === 'vancanh') addBleed(`${s.id}:center`, s.x, s.z);
      if (s.id === 'laungoc') { addBleed('laungoc:twinW', s.x - 22, s.z - 2); addBleed('laungoc:twinE', s.x + 22, s.z + 2); }
      if (s.id === 'thienquan') {
        for (let k = 0; k < 3; k++) {
          const a = (k * Math.PI * 2) / 3 - Math.PI / 2;
          addBleed(`thienquan:hut_${k}`, s.x + Math.cos(a) * 32, s.z + Math.sin(a) * 32);
        }
      }
      if (s.id === 'ansi') {
        addBleed('ansi:hut', s.x, s.z - 30);
        addBleed('ansi:rock_0', s.x - 34, s.z + 20);
        addBleed('ansi:rock_1', s.x + 30, s.z + 28);
      }
      if (s.id === 'duocvien') addBleed('duocvien:hut', s.x - 28, s.z);
    }
    for (const b of T.SKY_BRIDGES) {
      const mx = (b.a.x + b.b.x) / 2, mz = (b.a.z + b.b.z) / 2;
      const off = T.SKY_BRIDGE_W / 2 - 0.15;
      addBleed(`bridge:${b.id}:railL`, mx - b.uz * off, mz + b.ux * off);
      addBleed(`bridge:${b.id}:railR`, mx + b.uz * off, mz - b.ux * off);
    }
    void faceTo;
  }

  // 6. Mansions (ALL 256 city estates + ALL 9 Tiên Phủ registerTien)
  const mansionGrp = new THREE.Group();
  scene.add(mansionGrp);
  MANSION3D.createMansions(mansionGrp);

  // 7. Heaven (Cửu Trọng Thiên)
  HEAVEN.registerHeaven();

  // 8. Prison + Khoáng Sơn + Civil Mine
  PRISON.registerPrison();
  JOBS.registerJobPlaces();

  // 9. Fixed Interiors (ALL 10 rooms in interior.js)
  const interiors = INTERIOR.createInteriors(scene);
  interiors.ensure();
  await new Promise((r) => setTimeout(r, 40));

  // 10. Dynamic Room Builder (interior-build.js)
  const roomsB = INT_BUILD.createRoomBuilder({ scene, citizens: null });

  flushFootprints();
  console.log(`World bootstrapped in ${((performance.now() - tStart) / 1000).toFixed(2)}s (static solid cells: ${OB.solidCount()}, solid3: ${OB.solid3Count()}, footprints: ${footprints().length})`);

  // ==========================================================================
  // REGION 1: SƠN MÔN COURTYARD
  // ==========================================================================
  beginRegion(1, 'Sơn Môn Courtyard');
  {
    const { COURT, TERRACES, STAIRS, PONDS, PLACE, DAIS, TANGY, MAIN_HALL, BURNERS, TEA_SEATS } = COURT_MOD;
    const WT = COURT.wall;
    // Perimeter walls (6 wall segments)
    for (const [name, x, z] of [
      ['West wall mid', COURT.x0 - WT / 2, 0],
      ['West wall north', COURT.x0 - WT / 2, -45],
      ['West wall south', COURT.x0 - WT / 2, 45],
      ['East wall mid', COURT.x1 + WT / 2, 0],
      ['East wall north', COURT.x1 + WT / 2, -45],
      ['East wall south', COURT.x1 + WT / 2, 45],
      ['South wall west', -35, COURT.z1 + WT / 2],
      ['South wall east', 35, COURT.z1 + WT / 2],
      ['North wall west', -35, COURT.z0 - WT / 2],
      ['North wall east', 35, COURT.z0 - WT / 2],
    ]) {
      check(`Perimeter ${name}`, blockedByBuilding(x, z, 0) && (tallTopAt(x, z) ?? 0) >= COURT.wallH - 0.1,
        `at (${x.toFixed(1)},${z.toFixed(1)}) solid=${blockedByBuilding(x, z, 0)} tall=${tallTopAt(x, z)}`);
    }

    // Sơn Môn (3 arches open + 4 piers solid)
    const smZ = COURT.z1 + WT / 2;
    const smPiers = [[-11, -8.2], [-5.0, -2.3], [2.3, 5.0], [8.2, 11]];
    smPiers.forEach(([x0, x1], i) => {
      const mx = (x0 + x1) / 2;
      check(`Sơn Môn pier #${i + 1}`, blockedByBuilding(mx, smZ, 0.45) && (tallTopAt(mx, smZ) ?? 0) >= 13,
        `x=${mx} z=${smZ} solid=${blockedByBuilding(mx, smZ, 0.45)} tall=${tallTopAt(mx, smZ)}`);
    });
    for (const [aname, ax] of [['left', -6.6], ['center', 0], ['right', 6.6]]) {
      const hitTunnel = march(ax, smZ - 4.0, ax, smZ + 3.8, 0.45, 0.15);
      check(`Sơn Môn ${aname} arch tunnel open (z=${(smZ - 4.0).toFixed(1)}..${(smZ + 3.8).toFixed(1)})`, !hitTunnel,
        hitTunnel ? `blocked inside tunnel at (${hitTunnel.x.toFixed(2)},${hitTunnel.z.toFixed(2)})` : '');
      const hitFull = march(ax, smZ - 6, ax, smZ + 6, 0.45, 0.15);
      check(`Sơn Môn ${aname} arch full approach/exit open (z=${(smZ - 6).toFixed(1)}..${(smZ + 6).toFixed(1)})`, !hitFull,
        hitFull ? `obstructed at (${hitFull.x.toFixed(2)},${hitFull.z.toFixed(2)})` : '');
    }

    // Hậu Môn (3 arches open + 4 piers solid)
    const hmZ = COURT.z0 - WT / 2;
    const hmPiers = [[-7.5, -5.7], [-3.3, -1.8], [1.8, 3.3], [5.7, 7.5]];
    hmPiers.forEach(([x0, x1], i) => {
      const mx = (x0 + x1) / 2;
      check(`Hậu Môn pier #${i + 1}`, blockedByBuilding(mx, hmZ, 0.45) && (tallTopAt(mx, hmZ) ?? 0) >= 11,
        `x=${mx} z=${hmZ} solid=${blockedByBuilding(mx, hmZ, 0.45)} tall=${tallTopAt(mx, hmZ)}`);
    });
    for (const [aname, ax] of [['left', -4.5], ['center', 0], ['right', 4.5]]) {
      const hit = march(ax, hmZ - 5, ax, hmZ + 5, 0.45, 0.15);
      check(`Hậu Môn ${aname} arch open`, !hit, hit ? `blocked at (${hit.x.toFixed(2)},${hit.z.toFixed(2)})` : '');
    }

    // Chính Đường body + 3 front stair flights
    for (const [lbl, x, z] of [
      ['center', MAIN_HALL.x, MAIN_HALL.z],
      ['west wing', MAIN_HALL.x - 18, MAIN_HALL.z],
      ['east wing', MAIN_HALL.x + 18, MAIN_HALL.z],
      ['north rear', MAIN_HALL.x, MAIN_HALL.z - 8],
      ['south front', MAIN_HALL.x, MAIN_HALL.z + 8],
    ]) {
      check(`Chính Đường body (${lbl})`, blockedByBuilding(x, z, 4) && (tallTopAt(x, z) ?? 0) >= 20,
        `(${x},${z}) solid=${blockedByBuilding(x, z, 4)} tall=${tallTopAt(x, z)}`);
    }
    for (const [fi, [cx, w]] of [[-5.7, 4.32], [0, 6.0], [5.7, 4.32]].entries()) {
      const zE = MAIN_HALL.z + 9.55, run = 0.34, n = 8;
      const zFoot = zE + n * run - 0.17, zTop = zE + 0.17;
      const pFoot = platformTop(MAIN_HALL.x + cx, zFoot, 4.2);
      const pTop = platformTop(MAIN_HALL.x + cx, zTop, 5.2);
      const hit = march(MAIN_HALL.x + cx, zFoot + 0.3, MAIN_HALL.x + cx, zTop + 0.35, 4.5, 0.15);
      check(`Chính Đường stair flight #${fi + 1} walkable`,
        pFoot != null && pTop != null && pTop > pFoot + 0.8 && !hit,
        `pFoot=${pFoot} pTop=${pTop} hit=${hit ? `${hit.x.toFixed(2)},${hit.z.toFixed(2)}` : 'none'}`);
      for (const sx of [-1, 1]) {
        const cwx = MAIN_HALL.x + cx + sx * (w / 2 + 0.25);
        check(`Chính Đường stair #${fi + 1} cheek (${sx > 0 ? 'E' : 'W'})`,
          blockedByBuilding(cwx, zE + 1.3, 4), `(${cwx.toFixed(2)}, ${(zE + 1.3).toFixed(2)})`);
      }
    }

    // masterDais: 6 columns, 6.2m rear screen, 2 scroll racks, desk, master seat, walkable dais
    check('masterDais walkable deck',
      Math.abs((platformTop(DAIS.x + 2.5, DAIS.z, DAIS.y + 0.25) ?? -1) - (DAIS.y + 0.25)) < 0.05 &&
      !blockedByBuilding(DAIS.x + 2.5, DAIS.z, DAIS.y + 0.25),
      `top=${platformTop(DAIS.x + 2.5, DAIS.z, DAIS.y + 0.25)}`);
    const daisCols = [[-4.6, -8.1], [4.6, -8.1], [-4.6, -13.9], [-1.7, -13.9], [1.7, -13.9], [4.6, -13.9]];
    daisCols.forEach(([cx, cz], i) => {
      check(`masterDais column #${i + 1}`, blockedByBuilding(cx, cz, DAIS.y + 0.25) && (tallTopAt(cx, cz) ?? 0) >= DAIS.y + 4.3,
        `(${cx},${cz}) solid=${blockedByBuilding(cx, cz, DAIS.y + 0.25)} tall=${tallTopAt(cx, cz)}`);
    });
    for (const [slbl, sx] of [['left', -2.6], ['center', 0], ['right', 2.6]]) {
      check(`masterDais 6.2m rear screen (${slbl})`, blockedByBuilding(sx, -13.2, DAIS.y + 0.25) && (tallTopAt(sx, -13.2) ?? 0) >= DAIS.y + 3.2,
        `(${sx},-13.2)`);
    }
    for (const sx of [-1, 1]) {
      check(`masterDais scroll rack (${sx < 0 ? 'W' : 'E'})`, blockedByBuilding(sx * 3.6, -12.6, DAIS.y + 0.25),
        `(${sx * 3.6},-12.6)`);
    }
    check('masterDais desk', blockedByBuilding(0, -9.6, DAIS.y + 0.25), '(0,-9.6)');
    check('masterDais master seat', blockedByBuilding(DAIS.x, DAIS.z, DAIS.y + 0.25), `(${DAIS.x},${DAIS.z})`);

    // teaPavilion: deck walkable, 4 columns, back rail, tea shelf, bonsai, tea table, TEA_SEATS open
    check('teaPavilion deck walkable',
      Math.abs((platformTop(-40.4, 22.45, 0.32) ?? -1) - 0.32) < 0.05 && !blockedByBuilding(-40.4, 22.45, 0.32),
      `top=${platformTop(-40.4, 22.45, 0.32)}`);
    let tpCol = 0;
    for (const cx of [-44.1, -36.7]) for (const cz of [21.45, 23.45]) {
      check(`teaPavilion column #${++tpCol}`, blockedByBuilding(cx, cz, 0.32) && (tallTopAt(cx, cz) ?? 0) >= 3.7, `(${cx},${cz})`);
    }
    for (const bx of [-42.5, -40.4, -38.0]) {
      check(`teaPavilion back rail x=${bx}`, blockedByBuilding(bx, 21.42, 0.32), `(${bx},21.42)`);
    }
    check('teaPavilion tea table', blockedByBuilding(-40.0, 24.0, 0), '(-40,24)');
    TEA_SEATS.forEach((t, i) => {
      const wx = (t.x - 10) * COURT_MOD.U, wz = (t.y - 7) * COURT_MOD.U;
      check(`teaPavilion TEA_SEAT #${i + 1} open`, !blockedByBuilding(wx, wz, 0), `(${wx.toFixed(2)},${wz.toFixed(2)})`);
    });

    // Courtyard props: lich, compass, xam, huong, tangy, 8 burners, 0 ghost boxes at an0/1/2
    check('Station lich solid', blockedByBuilding(40, 40, 0) && (tallTopAt(40, 40) ?? 0) >= 2.9, '(40,40)');
    check('Station compass solid', blockedByBuilding(PLACE.compass[0], PLACE.compass[1], 0), `(${PLACE.compass})`);
    check('Station xam solid', blockedByBuilding(-40.37, 40, 0), '(-40.37,40)');
    check('Station huong solid', blockedByBuilding(0, 34, 0), '(0,34)');
    check('Station tangy counter solid', blockedByBuilding(TANGY.x, TANGY.z, 0), `(${TANGY.x},${TANGY.z})`);
    for (const sx of [-1, 1]) {
      check(`Tàng Y robe rack (${sx < 0 ? 'W' : 'E'})`, blockedByBuilding(TANGY.x + sx * 4.2, TANGY.z - 0.2, 0),
        `(${TANGY.x + sx * 4.2}, ${TANGY.z - 0.2})`);
    }
    const smallBurners = BURNERS.filter((b) => !b.main);
    check('8 small burners count', smallBurners.length === 8, `count=${smallBurners.length}`);
    smallBurners.forEach((b, i) => {
      check(`Burner #${i + 1} solid`, blockedByBuilding(b.x, b.z, 0) && (tallTopAt(b.x, b.z) ?? 0) >= 1.5, `(${b.x},${b.z})`);
    });
    for (const id of ['an0', 'an1', 'an2']) {
      const [ax, az] = PLACE[id];
      check(`0 ghost box at ${id}`, !blockedByBuilding(ax, az, 0), `unexpected solid at (${ax},${az})`);
    }

    // Terraces + stairs + pond curbs + sect buildings
    for (const t of TERRACES) {
      check(`Terrace ${t.id} walkable top`, Math.abs((platformTop(t.x0 + 5, (t.z0 + t.z1) / 2, t.top) ?? -1) - t.top) < 0.05);
      check(`Terrace ${t.id} west rail solid`, blockedByBuilding(t.x0 + 0.25, (t.z0 + t.z1) / 2, t.top));
      check(`Terrace ${t.id} east rail solid`, blockedByBuilding(t.x1 - 0.25, (t.z0 + t.z1) / 2, t.top));
      check(`Terrace ${t.id} south rail (off-stair) solid`, blockedByBuilding(t.x0 + 5, t.z1 - 0.25, t.top));
    }
    STAIRS.forEach((s, i) => {
      const dir = Math.sign(s.zHigh - s.zLow);
      const p = { x: 0, z: s.zLow - dir * 1.5, y3: s.y0, vy: 0, air: false, stamina: 100 };
      const ok = walkPhys(p, 0, s.zHigh + dir * 2.0, { maxSteps: 140 });
      check(`Court stair #${i + 1} climbable (${s.y0}->${s.y1})`, ok && Math.abs(p.y3 - s.y1) < 0.35,
        `end y=${p.y3.toFixed(2)} vs ${s.y1}`);
      check(`Court stair #${i + 1} cheek walls solid`,
        blockedByBuilding(s.x0 - 0.3, (s.zLow + s.zHigh) / 2, s.y0) && blockedByBuilding(s.x1 + 0.3, (s.zLow + s.zHigh) / 2, s.y0));
    });
    for (const pd of PONDS) {
      const x0 = pd.cx - pd.W / 2 - 0.4, x1 = pd.cx + pd.W / 2 + 0.4;
      const z0 = pd.cz - pd.D / 2 - 0.4, z1 = pd.cz + pd.D / 2 + 0.4;
      const gapMid = pd.cx + (pd.gap[0] + pd.gap[1]) / 2;
      check(`Pond ${pd.id} N/W/E curbs solid`,
        blockedByBuilding(pd.cx, z0 + 0.2, 0) && blockedByBuilding(x0 + 0.2, pd.cz, 0) && blockedByBuilding(x1 - 0.2, pd.cz, 0));
      check(`Pond ${pd.id} S curbs solid & gap open`,
        blockedByBuilding(x0 + 1.5, z1 - 0.2, 0) && blockedByBuilding(x1 - 1.5, z1 - 0.2, 0) && !blockedByBuilding(gapMid, z1 - 0.2, 0),
        `gapMid=${gapMid.toFixed(1)}`);
    }
    // Side halls, bell/drum towers, 4 corner pagodas, cauldron
    check('Đại Đỉnh cauldron solid', blockedByBuilding(0, 27.5, 0));
    for (const sx of [-1, 1]) {
      check(`Side hall (${sx < 0 ? 'W' : 'E'})`, blockedByBuilding(sx * 47, -36, 0));
      check(`Bell/Drum tower (${sx < 0 ? 'W' : 'E'})`, blockedByBuilding(sx * 47, -9, 0));
      check(`North pagoda (${sx < 0 ? 'W' : 'E'})`, blockedByBuilding(sx * 53, -58, 0));
      check(`South pagoda (${sx < 0 ? 'W' : 'E'})`, blockedByBuilding(sx * 53, 58, 0));
    }
  }
  endRegion();

  // ==========================================================================
  // REGION 2: OUTER LIFEPLACES
  // ==========================================================================
  beginRegion(2, 'Outer LifePlaces (Liêu Xá, Quán Cơm, Giếng Nước)');
  {
    const { DORM, STALL, WELL, spotById } = LIFE;
    // Liêu Xá (bq_inn) body solid at multiple interior points
    const dormPts = [
      ['center', DORM.x + 0.1, DORM.z],
      ['west-inner', DORM.x - 2.5, DORM.z],
      ['east-inner', DORM.x + 3.0, DORM.z],
      ['north-inner', DORM.x + 0.1, DORM.z - 5.5],
      ['south-inner', DORM.x + 0.1, DORM.z + 5.5],
      ['NW-inner', DORM.x - 2.0, DORM.z - 4.5],
      ['SE-inner', DORM.x + 2.5, DORM.z + 4.5],
    ];
    for (const [lbl, x, z] of dormPts) {
      check(`Liêu Xá bq_inn body solid (${lbl})`, blockedByBuilding(x, z, 0) && (tallTopAt(x, z) ?? 0) >= 10,
        `(${x.toFixed(1)},${z.toFixed(1)}) solid=${blockedByBuilding(x, z, 0)} tall=${tallTopAt(x, z)}`);
    }
    // Liêu Xá west porch open!
    const dormSpot = spotById('dorm');
    for (const [lbl, x, z] of [
      ['dorm interaction spot', dormSpot.x, dormSpot.z],
      ['west porch outer', DORM.x - DORM.d / 2 - 0.6, DORM.z],
      ['west porch mid', DORM.x - DORM.d / 2 - 0.1, DORM.z],
      ['west porch north', DORM.x - DORM.d / 2 - 0.4, DORM.z - 3.0],
      ['west porch south', DORM.x - DORM.d / 2 - 0.4, DORM.z + 3.0],
    ]) {
      check(`Liêu Xá west porch open (${lbl})`, !blockedByBuilding(x, z, 0),
        `blocked at (${x.toFixed(2)},${z.toFixed(2)})`);
    }
    // Quán Cơm stall
    const stallSpot = spotById('stall');
    check('Quán Cơm stall solid', blockedByBuilding(STALL.x, STALL.z, 0) && (tallTopAt(STALL.x, STALL.z) ?? 0) >= 3.0,
      `(${STALL.x},${STALL.z})`);
    check('Quán Cơm spot open', !blockedByBuilding(stallSpot.x, stallSpot.z, 0), `(${stallSpot.x},${stallSpot.z})`);
    // Giếng Nước well
    const wellSpot = spotById('well');
    check('Giếng Nước well solid', blockedByBuilding(WELL.x, WELL.z, 0) && (tallTopAt(WELL.x, WELL.z) ?? 0) >= 3.0,
      `(${WELL.x},${WELL.z})`);
    check('Giếng Nước spot open', !blockedByBuilding(wellSpot.x, wellSpot.z, 0), `(${wellSpot.x},${wellSpot.z})`);
  }
  endRegion();

  // ==========================================================================
  // REGION 3: INNER CITY BÁT QUÁI THÀNH
  // ==========================================================================
  beginRegion(3, 'Inner City Bát Quái Thành');
  {
    // Octagonal walls (all 16 segments)
    for (const seg of BQ.wallSegments()) {
      const mx = (seg.a.x + seg.b.x) / 2, mz = (seg.a.z + seg.b.z) / 2;
      check(`Inner oct wall (${seg.g.id}) mid solid`,
        blockedByBuilding(mx, mz, 0) && (tallTopAt(mx, mz) ?? 0) >= BQ.WALL_H - 1.5,
        `(${mx.toFixed(1)},${mz.toFixed(1)}) solid=${blockedByBuilding(mx, mz, 0)} tall=${tallTopAt(mx, mz)}`);
    }

    // Cảnh Môn (3 arches open + 4 piers solid) + ALL 7 other inner gates (including 3 cardinal side gates)
    for (const gg of BQ.GUA) {
      const p = BQ.toWorld(gg, BQ.OCT_A, 0), ry = BQ.faceAxis(gg, true);
      const W = BQ.gateWidth(gg);
      const info = WALL_ARCH.cityGateTower({ W, D: 14, H: BQ.WALL_H, big: W >= 60 }).info;
      info.piers.forEach(([x0, x1], pi) => {
        if (x1 - x0 <= 0.1) return;
        const pt = localPt(p.x, p.z, ry, (x0 + x1) / 2, 0);
        check(`Inner gate ${gg.gate} pier #${pi + 1} solid`,
          blockedByBuilding(pt.x, pt.z, 0) && (tallTopAt(pt.x, pt.z) ?? 0) >= BQ.WALL_H,
          `(${pt.x.toFixed(1)},${pt.z.toFixed(1)}) solid=${blockedByBuilding(pt.x, pt.z, 0)} tall=${tallTopAt(pt.x, pt.z)}`);
      });
      info.arches.forEach((a, ai) => {
        const pIn = localPt(p.x, p.z, ry, a.cx, -8);
        const pOut = localPt(p.x, p.z, ry, a.cx, 8);
        const hit = march(pIn.x, pIn.z, pOut.x, pOut.z, 0, 0.2);
        check(`Inner gate ${gg.gate} arch #${ai + 1} (cx=${a.cx.toFixed(1)}) open`, !hit,
          hit ? `blocked at (${hit.x.toFixed(1)},${hit.z.toFixed(1)})` : '');
      });
    }

    // ALL 8 corner towers: every single one of the 4 rotated corners solid + tallTopAt > 12
    const octVerts = BQ.octVertices();
    octVerts.forEach((p, idx) => {
      const ry = Math.atan2(p.x, p.z) + Math.PI / 4;
      const y = T.heightAt(p.x, p.z);
      check(`Inner corner tower #${idx + 1} center`,
        blockedByBuilding(p.x, p.z, y) && (tallTopAt(p.x, p.z) ?? 0) > 12,
        `(${p.x.toFixed(1)},${p.z.toFixed(1)}) tall=${tallTopAt(p.x, p.z)}`);
      for (const [ci, [lx, lz]] of [[-7.2, -7.2], [7.2, -7.2], [7.2, 7.2], [-7.2, 7.2]].entries()) {
        const cp = localPt(p.x, p.z, ry, lx, lz);
        check(`Inner corner tower #${idx + 1} rotated corner #${ci + 1}`,
          blockedByBuilding(cp.x, cp.z, y) && (tallTopAt(cp.x, cp.z) ?? 0) > 12,
          `(${cp.x.toFixed(1)},${cp.z.toFixed(1)}) solid=${blockedByBuilding(cp.x, cp.z, y)} tall=${tallTopAt(cp.x, cp.z)}`);
      }
    });

    // 4 Open Pavilions (bq_music_pav, bq_stage, bq_sword_pav, bq_herb_pav)
    const openPavIds = ['bq_music_pav', 'bq_stage', 'bq_sword_pav', 'bq_herb_pav'];
    for (const gg of BQ.GUA) {
      const D = BQ.DISTRICTS[gg.id];
      for (const b of D.buildings) {
        const pid = b.model.find((id) => openPavIds.includes(id));
        if (!pid) continue;
        const w = BQ.toWorld(gg, b.u, b.v), y = T.heightAt(w.x, w.z);
        const ry = b.face === 'center' ? BQ.faceAxis(gg, false) : b.face === 'axis' ? BQ.faceAxis(gg, true) : BQ.faceAvenue(gg, b.v);
        const info = LM_ARCH.landmarkGroup(pid).userData.info;
        const deckY = y + info.ph;
        check(`Open pavilion ${pid} (${b.name}) deck walkable`,
          Math.abs((platformTop(w.x, w.z, deckY) ?? -1) - deckY) < 0.05 && !blockedByBuilding(w.x, w.z, deckY),
          `(${w.x.toFixed(1)},${w.z.toFixed(1)}) plat=${platformTop(w.x, w.z, deckY)} blocked=${blockedByBuilding(w.x, w.z, deckY)}`);
        // Columns solid
        let colOk = true, badCol = '';
        for (const lx of info.xs) for (const lz of [info.D / 2, -info.D / 2]) {
          const cp = localPt(w.x, w.z, ry, lx, lz);
          if (!blockedByBuilding(cp.x, cp.z, deckY)) { colOk = false; badCol = `(${cp.x.toFixed(1)},${cp.z.toFixed(1)})`; }
        }
        check(`Open pavilion ${pid} all columns solid`, colOk, badCol);
        // Back & side rails solid
        const railPts = [
          localPt(w.x, w.z, ry, 0, -info.D / 2),
          localPt(w.x, w.z, ry, info.xs[0], 0),
          localPt(w.x, w.z, ry, info.xs[info.xs.length - 1], 0),
        ];
        check(`Open pavilion ${pid} back & side rails solid`,
          railPts.every((rp) => blockedByBuilding(rp.x, rp.z, deckY)),
          railPts.map((rp) => `${rp.x.toFixed(1)},${rp.z.toFixed(1)}:${blockedByBuilding(rp.x, rp.z, deckY)}`).join(' '));
      }
    }

    // 8 Lôi Đài flagpoles (zhen arena)
    {
      const zhen = BQ.guaById('zhen'), a = BQ.DISTRICTS.zhen.arena;
      const w = BQ.toWorld(zhen, a.u, a.v);
      check('Chấn Lôi Đài body solid', blockedByBuilding(w.x, w.z, 0));
      for (const gg of BQ.GUA) {
        const fx = w.x + gg.dir[0] * (a.r + 0.9), fz = w.z + gg.dir[1] * (a.r + 0.9);
        check(`Lôi Đài flagpole (${gg.id}) solid`,
          blockedByBuilding(fx, fz, 0) && (tallTopAt(fx, fz) ?? 0) >= 5.5,
          `(${fx.toFixed(1)},${fz.toFixed(1)}) solid=${blockedByBuilding(fx, fz, 0)} tall=${tallTopAt(fx, fz)}`);
      }
    }

    // ALL 13 lib_courtyard houses: each individually solid + tallTopAt < 40, NO 300x300m roof!
    let courtyardCount = 0;
    for (const gg of BQ.GUA) {
      for (const [u, v] of BQ.DISTRICTS[gg.id].houses) {
        courtyardCount++;
        const w = BQ.toWorld(gg, u, v), y = T.heightAt(w.x, w.z);
        const top = tallTopAt(w.x, w.z);
        check(`lib_courtyard #${courtyardCount} (${gg.id} u=${u},v=${v}) solid & tall<40`,
          blockedByBuilding(w.x, w.z, y) && top != null && top > 4 && top < 40,
          `(${w.x.toFixed(1)},${w.z.toFixed(1)}) solid=${blockedByBuilding(w.x, w.z, y)} tall=${top}`);
      }
    }
    check('lib_courtyard total count === 13', courtyardCount === 13, `got ${courtyardCount}`);
    // Verify NO 300x300m mega-roof exists in open avenues between courtyards
    for (const [ax, az] of [[0, 100], [100, 0], [-100, 0], [84, 0], [-84, 0]]) {
      const t = tallTopAt(ax, az);
      check(`No giant phantom roof on inner avenue (${ax},${az})`, t == null || t < 1, `unexpected tallTopAt=${t}`);
    }

    // ALL 11 streetRow houses
    const sHouses = STREETS.streetHouses();
    check('streetRow count === 11', sHouses.length === 11, `got ${sHouses.length}`);
    sHouses.forEach((h, i) => {
      const dx = Math.sin(h.ry), dz = Math.cos(h.ry);
      const ox = Math.cos(h.ry), oz = -Math.sin(h.ry);
      // Interior back point away from carved door circle
      const bx = h.x - dx * 1.2, bz = h.z - dz * 1.2;
      const doorX = h.spec[4] || 0;
      const drx = h.x + dx * (h.spec[2] / 2 - 0.7) + ox * doorX;
      const drz = h.z + dz * (h.spec[2] / 2 - 0.7) + oz * doorX;
      check(`streetRow #${i + 1} (${h.spec[0]}) body solid & door open`,
        blockedByBuilding(bx, bz, 0) && !blockedByBuilding(drx, drz, 0) && (tallTopAt(h.x, h.z) ?? 0) >= h.spec[3] - 0.5,
        `body(${bx.toFixed(1)},${bz.toFixed(1)})=${blockedByBuilding(bx, bz, 0)} door(${drx.toFixed(1)},${drz.toFixed(1)})=${blockedByBuilding(drx, drz, 0)} tall=${tallTopAt(h.x, h.z)}`);
    });

    // Precompute house model sizes (matching cityblocks3d.cityHouses) for innerfill + outer city
    const allRendered = [...CITY4.renderHouses(), ...INNERFILL.innerHouses().map((h) => ({ ...h, lotF: h.f }))];
    const usedIds = [...new Set(allRendered.map((h) => h.id))];
    const sizeById = new Map();
    for (const id of usedIds) {
      const g = (PROC_H.isProcHouse(id) && PROC_H.procHouse(id).mid)
        || (CB.HOUSE_SPECS[id]?.mid && (await ASSETS.loadModel(`${id}.${CB.HOUSE_SPECS[id].mid}`)))
        || (await ASSETS.loadModel(`${id}.vc`))
        || (await ASSETS.loadModel(`${id}.lod1`))
        || (await ASSETS.loadModel(`${id}.far`))
        || (await ASSETS.loadModel(`${id}.lod`));
      if (g) {
        g.scene.updateMatrixWorld(true);
        sizeById.set(id, new THREE.Box3().setFromObject(g.scene).getSize(new THREE.Vector3()));
      }
    }
    const houseOBBOf = (h) => {
      const size = sizeById.get(h.id);
      let cx = h.x, cz = h.z, hw = h.hw - 0.04, hd = h.hd - 0.25, sh = 0;
      if (size) {
        const { kx, kz } = CB3D.houseScale(h, size);
        const actualW = size.x * kx, actualDepth = size.z * kz;
        sh = h.d ? Math.max(0, (h.d - actualDepth) / 2) : 0;
        cx = h.x + Math.sin(h.ry) * sh;
        cz = h.z + Math.cos(h.ry) * sh;
        hw = Math.max(0.5, actualW / 2 - 0.04);
        const proc = PROC_H.isProcHouse(h.id);
        const bodyD = proc ? (PROC_H.procHouse(h.id).D + 0.5) * kz : actualDepth;
        hd = Math.max(0.5, bodyD / 2 - (proc ? 0.05 : 0.25));
      }
      return { cx, cz, hw, hd, sh };
    };

    // ALL 155 innerfill houses
    const inH = INNERFILL.innerHouses();
    check('innerfill count === 155', inH.length === 155, `got ${inH.length}`);
    inH.forEach((h, i) => {
      const hh = { ...h, lotF: h.f };
      const { cx, cz, hd } = houseOBBOf(hh);
      const y = T.heightAt(h.x, h.z);
      const off = Math.max(0.2, hd - 0.35);
      const fx = cx + Math.sin(h.ry) * off, fz = cz + Math.cos(h.ry) * off;
      const bx = cx - Math.sin(h.ry) * off, bz = cz - Math.cos(h.ry) * off;
      const ok = blockedByBuilding(cx, cz, y) && blockedByBuilding(fx, fz, y) && blockedByBuilding(bx, bz, y) && (tallTopAt(cx, cz) ?? 0) > y + 2;
      check(`innerfill #${i + 1} (${h.id} g=${h.g})`, ok,
        `(${cx.toFixed(1)},${cz.toFixed(1)}) c=${blockedByBuilding(cx, cz, y)} f=${blockedByBuilding(fx, fz, y)} b=${blockedByBuilding(bx, bz, y)} tall=${tallTopAt(cx, cz)}`);
    });

    // Save houseOBBOf on global for Region 4
    globalThis.__auditHouseOBBOf = houseOBBOf;
  }
  endRegion();

  // ==========================================================================
  // REGION 4: OUTER CITY
  // ==========================================================================
  beginRegion(4, 'Outer City (Walls, 8 Gates, 3 Watergates, 8 Corner Towers, 17,373 Houses, 1,304 Kiosks, 17 Plazas, StreetDressing)');
  {
    const A = LAYOUT.CITY.A, WH = 34, TOP = WH - 1.5;
    const Lside = A * BQ.TAN8, hGap = CB.OUTER_GATE_W / 2 - 1;
    const houseOBBOf = globalThis.__auditHouseOBBOf;

    // Outer octagonal walls (sample dry sections on all 8 sides)
    for (const gg of BQ.GUA) {
      for (const side of [-1, 1]) {
        const v = side * (hGap + 120);
        const p = BQ.toWorld(gg, A + 2.4, v);
        if (T.heightAt(p.x, p.z) < -1.5) continue;
        check(`Outer wall ${gg.id} (${side > 0 ? '+v' : '-v'}) solid & tall`,
          blockedByBuilding(p.x, p.z, 0) && (tallTopAt(p.x, p.z) ?? 0) >= TOP - 1,
          `(${p.x.toFixed(1)},${p.z.toFixed(1)}) solid=${blockedByBuilding(p.x, p.z, 0)} tall=${tallTopAt(p.x, p.z)}`);
      }
    }

    // ALL 8 Outer Gates: all 24 arches open + all 32 piers solid!
    const OGT = WALL_ARCH.outerGateTower({ W: CB.OUTER_GATE_W * 1.45, D: 18, H: WH - 0.5 });
    let outerArches = 0, outerPiers = 0;
    for (const gg of BQ.GUA) {
      const c = BQ.toWorld(gg, A + 2.4, 0), ry = BQ.faceAxis(gg, true), y = T.heightAt(c.x, c.z);
      OGT.info.piers.forEach(([x0, x1], pi) => {
        if (x1 - x0 <= 0.05) return;
        outerPiers++;
        const pt = localPt(c.x, c.z, ry, (x0 + x1) / 2, 0);
        check(`Outer gate ${gg.gate} pier #${pi + 1} solid`,
          blockedByBuilding(pt.x, pt.z, y) && (tallTopAt(pt.x, pt.z) ?? 0) >= y + WH - 1,
          `(${pt.x.toFixed(1)},${pt.z.toFixed(1)}) solid=${blockedByBuilding(pt.x, pt.z, y)} tall=${tallTopAt(pt.x, pt.z)}`);
      });
      OGT.info.arches.forEach((a, ai) => {
        outerArches++;
        const pIn = localPt(c.x, c.z, ry, a.cx, -12);
        const pOut = localPt(c.x, c.z, ry, a.cx, 12);
        const hit = march(pIn.x, pIn.z, pOut.x, pOut.z, y, 0.25);
        check(`Outer gate ${gg.gate} arch #${ai + 1} (cx=${a.cx.toFixed(1)}) open`, !hit,
          hit ? `blocked at (${hit.x.toFixed(1)},${hit.z.toFixed(1)})` : '');
      });
    }
    check('Outer gates total 24 arches & 32 piers', outerArches === 24 && outerPiers === 32,
      `arches=${outerArches}, piers=${outerPiers}`);

    // ALL 3 Watergates: all water arches open at y = -1 + stone piers solid + overhead wall walkway walkable!
    const wgs = BRIDGES.waterGates();
    check('Watergates count === 3', wgs.length === 3, `got ${wgs.length}`);
    for (const w of wgs) {
      const f = BRIDGES.waterGateFrame(w);
      const bays = BRIDGES.waterGateBays(f.wAlong);
      // Find matching oct wall side g
      let bestG = null, bestU = Infinity, wgV = 0;
      for (const gg of BQ.GUA) {
        const p0 = BQ.toWorld(gg, A, 0), p1 = BQ.toWorld(gg, A, 1);
        const ex = p1.x - p0.x, ez = p1.z - p0.z, nn = Math.hypot(ex, ez);
        const u = Math.abs(((w.x - p0.x) * gg.dir[0] + (w.z - p0.z) * gg.dir[1]) / Math.hypot(...gg.dir));
        const v = ((w.x - p0.x) * ex + (w.z - p0.z) * ez) / nn;
        if (u < bestU && Math.abs(v) < Lside + 5) { bestU = u; bestG = gg; wgV = v; }
      }
      const p0 = BQ.toWorld(bestG, A, wgV);
      const nVec = new THREE.Vector3(bestG.dir[0], 0, bestG.dir[1]).normalize();
      const tVec = new THREE.Vector3().crossVectors(nVec, new THREE.Vector3(0, 1, 0));
      const p1 = BQ.toWorld(bestG, A, wgV + 1);
      const sgn = Math.sign((p1.x - p0.x) * tVec.x + (p1.z - p0.z) * tVec.z) || 1;
      const archVs = bays.centers.map((dz) => wgV + sgn * dz).sort((x, y) => x - y);
      const IN0 = -4.2, OUT1 = 3.5, uMid = (IN0 + OUT1) / 2;
      archVs.forEach((av, ai) => {
        const pIn = BQ.toWorld(bestG, A + IN0 - 2.5, av);
        const pOut = BQ.toWorld(bestG, A + OUT1 + 2.5, av);
        const hit = march(pIn.x, pIn.z, pOut.x, pOut.z, -1, 0.25);
        check(`Watergate ${w.id} arch #${ai + 1}/${bays.n} open at y=-1`, !hit,
          hit ? `blocked at (${hit.x.toFixed(1)},${hit.z.toFixed(1)})` : '');
      });
      // Stone piers solid (between arches + end piers)
      const pierVs = [
        archVs[0] - bays.s / 2 - bays.p / 2,
        ...archVs.slice(0, -1).map((v, i) => (v + archVs[i + 1]) / 2),
        archVs[bays.n - 1] + bays.s / 2 + bays.p / 2,
      ];
      pierVs.forEach((pv, pi) => {
        const pc = BQ.toWorld(bestG, A + uMid, pv);
        check(`Watergate ${w.id} stone pier #${pi + 1} solid`, blockedByBuilding(pc.x, pc.z, -1),
          `(${pc.x.toFixed(1)},${pc.z.toFixed(1)})`);
      });
      // Overhead wall walkway walkable at TOP and NOT snapping swimmers at y=-1
      const wc = BQ.toWorld(bestG, A + uMid, wgV);
      const topAtWall = platformTop(wc.x, wc.z, TOP);
      const topUnder = platformTop(wc.x, wc.z, -1);
      check(`Watergate ${w.id} overhead walkway walkable (TOP=${TOP}) & no snap at y=-1`,
        Math.abs((topAtWall ?? -1) - TOP) < 0.05 && (topUnder == null || topUnder < TOP - 5),
        `topAtWall=${topAtWall} topUnder=${topUnder}`);
    }

    // ALL 8 Outer Corner Towers: r=18.8m edge solid + cornerLou tallTopAt
    const clInfo = WALL_ARCH.cornerLou().info;
    BQ.octVertices(A).forEach((p, idx) => {
      const y = Math.max(0, T.heightAt(p.x, p.z));
      let edgeOk = true, badEdge = '';
      for (let k = 0; k < 8; k++) {
        const a = (k * Math.PI) / 4;
        const ex = p.x + Math.cos(a) * 18.2, ez = p.z + Math.sin(a) * 18.2;
        if (!blockedByBuilding(ex, ez, y)) { edgeOk = false; badEdge = `(${ex.toFixed(1)},${ez.toFixed(1)})`; }
      }
      const top = tallTopAt(p.x, p.z);
      check(`Outer corner tower #${idx + 1} r=18.8m edge solid`, edgeOk, badEdge);
      check(`Outer corner tower #${idx + 1} cornerLou tallTopAt`,
        top != null && top >= y + TOP + 0.8 + clInfo.top - 0.5,
        `tall=${top} expected>=${(y + TOP + 0.8 + clInfo.top - 0.5).toFixed(1)}`);
    });

    // ALL 17,373 Outer City street houses (100% exhaustive — every single house!)
    const outerHouses = CITY4.renderHouses();
    check('Outer City street houses count === 17373', outerHouses.length === 17373, `got ${outerHouses.length}`);
    for (let i = 0; i < outerHouses.length; i++) {
      const h = outerHouses[i];
      const { cx, cz, hd } = houseOBBOf(h);
      const y = T.heightAt(h.x, h.z);
      const off = Math.max(0.15, hd - 0.35);
      const fx = cx + Math.sin(h.ry) * off, fz = cz + Math.cos(h.ry) * off;
      const bx = cx - Math.sin(h.ry) * off, bz = cz - Math.cos(h.ry) * off;
      const ok = blockedByBuilding(cx, cz, y) && blockedByBuilding(fx, fz, y) && blockedByBuilding(bx, bz, y) && (tallTopAt(cx, cz) ?? 0) > y + 2;
      check(`Outer house #${i + 1} (${h.key} ${h.id}) OBB aligned`, ok,
        `center(${cx.toFixed(1)},${cz.toFixed(1)})=${blockedByBuilding(cx, cz, y)} front=${blockedByBuilding(fx, fz, y)} back=${blockedByBuilding(bx, bz, y)} tall=${tallTopAt(cx, cz)}`);
    }

    // ALL 1,304 craft kiosks (registerStreetQuarters)
    const allKiosks = SQ_PLAN.planStreetQuarters().kiosks;
    check('Craft kiosks count === 1304', allKiosks.length === 1304, `got ${allKiosks.length}`);
    for (const k of allKiosks) {
      const sx = k.x + Math.sin(k.ry) * SQ_PLAN.KIOSK.solidZ;
      const sz = k.z + Math.cos(k.ry) * SQ_PLAN.KIOSK.solidZ;
      const ok = blockedByBuilding(sx, sz, k.y) && (tallTopAt(sx, sz) ?? 0) >= k.y + SQ_PLAN.KIOSK.height - 0.1;
      check(`Craft kiosk ${k.id} solid & tall`, ok,
        `(${sx.toFixed(1)},${sz.toFixed(1)}) solid=${blockedByBuilding(sx, sz, k.y)} tall=${tallTopAt(sx, sz)}`);
    }

    // citydress3d: ALL 17 plazas (market pagodas, market stalls) + ward squares (pavilions, paifang 2 pillars solid + center arch open) + shop front stalls + corner garden lamps
    const plazas = LAYOUT.plazas();
    check('Plazas count === 17', plazas.length === 17, `got ${plazas.length}`);
    const dressHash = SQ_PLAN.dressHash;
    for (const p of plazas) {
      // Market pagoda on plaza-trung*
      if (p.id.startsWith('plaza-trung')) {
        const P0 = p.polys[0];
        const c0x = P0.reduce((a, q) => a + q.x, 0) / 4;
        const c0z = P0.reduce((a, q) => a + q.z, 0) / 4;
        const y0 = T.heightAt(c0x, c0z);
        check(`Plaza ${p.id} market pagoda solid & tall`,
          blockedByBuilding(c0x, c0z, y0) && (tallTopAt(c0x, c0z) ?? 0) >= y0 + 29,
          `(${c0x.toFixed(1)},${c0z.toFixed(1)}) solid=${blockedByBuilding(c0x, c0z, y0)} tall=${tallTopAt(c0x, c0z)}`);
      }
      // Market stalls on every poly of this plaza
      let stallN = 0, stallBad = 0;
      for (const P of p.polys) {
        const cx = P.reduce((a, q) => a + q.x, 0) / P.length;
        const cz = P.reduce((a, q) => a + q.z, 0) / P.length;
        SQ_PLAN.marketDressSlots(P, `mk${p.id}${Math.round(cx)}`, SQ_PLAN.plazaMarketAvoid(p, cx, cz), false, (x, z, ry) => {
          stallN++;
          const sx = x + Math.sin(ry) * 1.0, sz = z + Math.cos(ry) * 1.0;
          const y = T.heightAt(x, z);
          if (!blockedByBuilding(sx, sz, y) || (tallTopAt(sx, sz) ?? 0) < y + 2.4) stallBad++;
        });
      }
      check(`Plaza ${p.id} market stalls (${stallN} stalls)`, stallBad === 0, `${stallBad}/${stallN} missing solid/tall`);
    }

    // Ward squares (pavilions + paifangs), shop front stalls, corner garden lamps across all built dress cells
    const housesByCell = new Map();
    for (const h of outerHouses) {
      const cid = String(h.key).split(':')[0];
      let l = housesByCell.get(cid);
      if (!l) housesByCell.set(cid, (l = []));
      l.push(h);
    }
    let wardPavChecked = 0, paifangChecked = 0, shopStallChecked = 0, gardenLampChecked = 0;
    for (const cid of builtDressCells) {
      const C = LAYOUT.cell(cid);
      if (!C) continue;
      // Ward squares: open walkable pavilions (stampOpenWardPavilion) & 4-pillar procedural wardPailou
      for (const ct of C.courts) {
        if (!ct.square || ct.poly.some((p) => CITY4.inPhuPlot(p.x, p.z))) continue;
        const cx = ct.poly.reduce((a, p) => a + p.x, 0) / 4;
        const cz = ct.poly.reduce((a, p) => a + p.z, 0) / 4;
        const cy = T.heightAt(cx, cz);
        const face = ct.passes[0] ? Math.atan2(ct.passes[0].nx, ct.passes[0].nz) : 0;
        const pavId = (dressHash(ct.ward) & 1) ? 'bq_herb_pav' : 'bq_music_pav';
        const info = LM_ARCH.landmarkGroup(pavId)?.userData?.info;
        wardPavChecked++;
        if (info) {
          const deckY = cy + info.ph;
          const deckOk = Math.abs((platformTop(cx, cz, deckY) ?? -1) - deckY) < 0.05 && !blockedByBuilding(cx, cz, deckY);
          let colsOk = true, badCol = '';
          for (const lx of info.xs) for (const lz of [info.D / 2, -info.D / 2]) {
            const cp = localPt(cx, cz, face, lx, lz);
            if (!blockedByBuilding(cp.x, cp.z, deckY) || (tallTopAt(cp.x, cp.z) ?? 0) < cy + info.top - 0.5) {
              colsOk = false; badCol = `col(${cp.x.toFixed(1)},${cp.z.toFixed(1)})`; break;
            }
          }
          const railPts = [
            localPt(cx, cz, face, 0, -info.D / 2),
            localPt(cx, cz, face, info.xs[0], 0),
            localPt(cx, cz, face, info.xs[info.xs.length - 1], 0),
          ];
          const railsOk = railPts.every((rp) => blockedByBuilding(rp.x, rp.z, deckY));
          check(`Ward square ${ct.ward} open pavilion (${pavId}) deck + cols + rails`,
            deckOk && colsOk && railsOk,
            `deck=${deckOk}(plat=${platformTop(cx, cz, deckY)}) cols=${colsOk}(${badCol}) rails=${railsOk}`);
        } else {
          check(`Ward square ${ct.ward} pavilion solid & tall`,
            blockedByBuilding(cx, cz, cy) && (tallTopAt(cx, cz) ?? 0) >= cy + 13,
            `(${cx.toFixed(1)},${cz.toFixed(1)}) solid=${blockedByBuilding(cx, cz, cy)} tall=${tallTopAt(cx, cz)}`);
        }
        for (const ps of ct.passes) {
          const gx = ps.x - ps.nx * (LAYOUT.CITY.COURT_INSET + 1);
          const gz = ps.z - ps.nz * (LAYOUT.CITY.COURT_INSET + 1);
          const pry = Math.atan2(ps.nx, ps.nz);
          const pc = Math.cos(pry), psn = Math.sin(pry);
          const gy = T.heightAt(gx, gz);
          const pillarHits = [-4.2, -2.4, 2.4, 4.2].map((sx) => {
            const px = gx + sx * pc, pz = gz - sx * psn;
            return blockedByBuilding(px, pz, gy);
          });
          const midBlocked = blockedByBuilding(gx, gz, gy);
          paifangChecked++;
          check(`Ward square ${ct.ward} paifang #${paifangChecked} 4 pillars solid + center arch open`,
            pillarHits.every(Boolean) && !midBlocked,
            `pillars=[${pillarHits.join(',')}] mid=${midBlocked} at (${gx.toFixed(1)},${gz.toFixed(1)})`);
        }
      }
      // Shop front stalls in built cells
      for (const h of housesByCell.get(cid) || []) {
        if ((h.use === 'shop' || h.use === 'fortune') && dressHash(`${h.key}|aw`) % 4 === 0 && h.f >= 5.5) {
          const nx = Math.sin(h.ry), nz = Math.cos(h.ry);
          const ax = h.x + nx * h.hd, az = h.z + nz * h.hd;
          const scx = ax + nx * 0.95, scz = az + nz * 0.95;
          const y = T.heightAt(h.x, h.z);
          shopStallChecked++;
          check(`Shop front stall (${h.key}) solid & tall`,
            blockedByBuilding(scx, scz, y) && (tallTopAt(scx, scz) ?? 0) >= y + 2.4,
            `(${scx.toFixed(1)},${scz.toFixed(1)})`);
        }
      }
      // Corner garden lamps in built cells
      for (const s of C.gardens) {
        if (CITY4.inPhuPlot(s.x, s.z)) continue;
        const lx = s.x + s.nx * 3, lz = s.z + s.nz * 3, ly = T.heightAt(lx, lz);
        gardenLampChecked++;
        check(`Corner garden lamp (${cid}:${gardenLampChecked}) solid & tall`,
          blockedByBuilding(lx, lz, ly) && (tallTopAt(lx, lz) ?? 0) >= ly + 2.3,
          `(${lx.toFixed(1)},${lz.toFixed(1)})`);
      }
    }
    check('citydress3d checked ward pavilions, paifangs, shop stalls, corner lamps',
      wardPavChecked > 0 && paifangChecked > 0 && shopStallChecked > 0 && gardenLampChecked > 0,
      `pavilions=${wardPavChecked}, paifangs=${paifangChecked}, shopStalls=${shopStallChecked}, lamps=${gardenLampChecked}`);

    // streetDressing carts/crates/poles (exact v4 roads4 FNV reproduction from cityblocks3d.js:476-595)
    const fnv = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
    const segDist = (x, z, a, b) => {
      const vx = b.x - a.x, vz = b.z - a.z, ll = vx * vx + vz * vz || 1;
      const t = Math.max(0, Math.min(1, ((x - a.x) * vx + (z - a.z) * vz) / ll));
      return Math.hypot(x - a.x - vx * t, z - a.z - vz * t);
    };
    const doorsMap = new Map();
    for (const h of CITY4.allHouses()) {
      if (!h.door) continue;
      const k = Math.floor(h.door.x / 2) * 100000 + Math.floor(h.door.z / 2);
      (doorsMap.get(k) || doorsMap.set(k, []).get(k)).push(h.door);
    }
    const nearDoor = (x, z) => {
      const gi = Math.floor(x / 2), gj = Math.floor(z / 2);
      for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++)
        for (const d of doorsMap.get((gi + a) * 100000 + gj + b) || [])
          if (Math.hypot(d.x - x, d.z - z) < 2.6) return true;
      return false;
    };
    const dryRoads = CITY4.roads4().filter((r) => !r.bridge);
    const RCELL = 128, roadGrid = new Map(), rKey = (i, j) => i * 4096 + j;
    for (const r of dryRoads) {
      const pad = r.w / 2 + 8;
      const i0 = Math.floor((Math.min(r.a.x, r.b.x) - pad) / RCELL), i1 = Math.floor((Math.max(r.a.x, r.b.x) + pad) / RCELL);
      const j0 = Math.floor((Math.min(r.a.z, r.b.z) - pad) / RCELL), j1 = Math.floor((Math.max(r.a.z, r.b.z) + pad) / RCELL);
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const k = rKey(i, j);
        let l = roadGrid.get(k); if (!l) roadGrid.set(k, (l = []));
        l.push(r);
      }
    }
    const nearCross = (x, z, self) => {
      const list = roadGrid.get(rKey(Math.floor(x / RCELL), Math.floor(z / RCELL)));
      if (!list) return false;
      for (const o of list) if (o !== self && segDist(x, z, o.a, o.b) < o.w / 2 + 4.5) return true;
      return false;
    };
    const plazaPolys = [];
    for (const p of LAYOUT.plazas()) for (const poly of p.polys) {
      const xs = poly.map((q) => q.x), zs = poly.map((q) => q.z);
      plazaPolys.push({ poly, x0: Math.min(...xs) - 4, x1: Math.max(...xs) + 4, z0: Math.min(...zs) - 4, z1: Math.max(...zs) + 4 });
    }
    const inPlaza = (x, z) => {
      for (const P of plazaPolys) {
        if (x < P.x0 || x > P.x1 || z < P.z0 || z > P.z1) continue;
        let sgn = 0, inside = true;
        for (let i = 0; i < P.poly.length; i++) {
          const a = P.poly[i], b = P.poly[(i + 1) % P.poly.length];
          if (segDist(x, z, a, b) < 3.5) return true;
          const cr = (b.x - a.x) * (z - a.z) - (b.z - a.z) * (x - a.x);
          if (Math.abs(cr) < 1e-9) continue;
          if (sgn && Math.sign(cr) !== sgn) { inside = false; break; }
          sgn = Math.sign(cr);
        }
        if (inside) return true;
      }
      return false;
    };
    const v4Gates = LAYOUT.gates(), v4Stations = LAYOUT.stations(), v4Bridges = LAYOUT.bridges();
    const v4Doors = LAYOUT.landmarks().filter((m) => m.door).map((m) => m.door);
    let cartN = 0, crateN = 0, poleN = 0;
    for (const r of dryRoads) {
      if (r.kind !== 'avenue' && r.kind !== 'ring') continue;
      const dx = r.b.x - r.a.x, dz = r.b.z - r.a.z, len = Math.hypot(dx, dz);
      if (len < 36) continue;
      const tx = dx / len, tz = dz / len, nx = -tz, nz = tx;
      const off = r.w / 2 - 1.4;
      const step = r.kind === 'avenue' ? 42 : 64;
      const start = r.kind === 'avenue' ? 24.5 : (fnv(r.id) & 1 ? 60 : 28);
      for (let d = start; d <= len - 20; d += step) {
        const hs = fnv(`v4pp|${r.id}|${Math.round(d)}`);
        if (hs % 100 < 48) continue;
        const cx = r.a.x + tx * d, cz = r.a.z + tz * d;
        const side = (hs >> 7) & 1 ? 1 : -1;
        const x = cx + nx * side * off, z = cz + nz * side * off;
        const oct = T.cityOctDist(x, z);
        if (oct > -24 || oct < -(T.CITY_OCT - 204)) continue;
        if (WW.isWater(x, z, WW.QUAY_W + 2) || Math.hypot(x - WW.LAKE.x, z - WW.LAKE.z) < WW.LAKE.r + 22) continue;
        if (CITY4.inPhuPlot(x, z)) continue;
        const y = T.heightAt(x, z);
        if (Math.abs(y) > 0.25) continue;
        if (nearCross(x, z, r) || inPlaza(x, z) || nearDoor(x, z)) continue;
        if (v4Gates.some((p) => Math.hypot(p.x - x, p.z - z) < 28)) continue;
        if (v4Stations.some((p) => Math.hypot(p.x - x, p.z - z) < 14)) continue;
        if (v4Doors.some((p) => Math.hypot(p.x - x, p.z - z) < 14)) continue;
        if (v4Bridges.some((br) => { const l = BRIDGES.localOf(br, x, z); return Math.abs(l.t) < br.L + 16 && Math.abs(l.n) < br.W / 2 + 8; })) continue;
        const k = fnv(`v4kk|${r.id}|${Math.round(d)}`) % 100;
        if (k < 30) {
          crateN++;
          const s = (hs >> 11) % 10 < 3 ? 0.62 : 0.85;
          check(`streetDressing crate #${crateN} solid & tall`,
            blockedByBuilding(x, z, y) && (tallTopAt(x, z) ?? 0) >= y + s - 0.05,
            `(${x.toFixed(1)},${z.toFixed(1)}) solid=${blockedByBuilding(x, z, y)} tall=${tallTopAt(x, z)}`);
        } else if (k < 58) {
          cartN++;
          check(`streetDressing cart #${cartN} solid & tall`,
            blockedByBuilding(x, z, y) && (tallTopAt(x, z) ?? 0) >= y + 1.3,
            `(${x.toFixed(1)},${z.toFixed(1)}) solid=${blockedByBuilding(x, z, y)} tall=${tallTopAt(x, z)}`);
        } else if (k < 78) {
          poleN++;
          check(`streetDressing pole #${poleN} solid & tall`,
            blockedByBuilding(x, z, y) && (tallTopAt(x, z) ?? 0) >= y + 3.9,
            `(${x.toFixed(1)},${z.toFixed(1)}) solid=${blockedByBuilding(x, z, y)} tall=${tallTopAt(x, z)}`);
        }
      }
    }
    check('streetDressing v4 carts/crates/poles found > 0', cartN > 0 && crateN > 0 && poleN > 0, `carts=${cartN}, crates=${crateN}, poles=${poleN}`);
  }
  endRegion();

  // ==========================================================================
  // REGION 5: ALL 13 OUTER CITY LANDMARKS + 6 MOUNTAIN SECTS + HẬU SƠN
  // ==========================================================================
  beginRegion(5, 'Outer City Landmarks + 6 Mountain Sects + Hậu Sơn (terrace())');
  {
    const faceTo = (x, z, tx, tz) => Math.atan2(tx - x, tz - z);
    const reg = (id) => T.REGIONS.find((r) => r.id === id);

    // Exact terrace geometry audit helper
    function auditTerrace(label, { x, z, ry, w, d, levels, rise, stepD }) {
      const hs = [];
      for (let i = -1; i <= 1; i += 0.25) for (let j = -1; j <= 1; j += 0.25) {
        const px = x + Math.cos(ry) * i * w / 2 + Math.sin(ry) * j * d / 2;
        const pz = z - Math.sin(ry) * i * w / 2 + Math.cos(ry) * j * d / 2;
        hs.push(T.heightAt(px, pz));
      }
      hs.sort((p, q) => p - q);
      const lo = hs[0], base = hs[Math.floor(hs.length * 0.65)], top = base + levels * rise;
      const kTop = 1 - (levels - 1) * 0.12, wTop = w * kTop, dTop = d * kTop;
      const yLow = base + rise;
      const stairW = w * 0.22, stairHalfW = stairW / 2;

      // 1) Upper tier center-front edge at top height, AND each lower tier ledge strictly LOWER than upper tier (doesn't float!)
      const pUpper = localPt(x, z, ry, 0, dTop / 2 - 1.5);
      // Midpoint strictly inside Level 0 ledge (between w*(1-0.12)/2 and w/2 => 0.94 * w/2)
      const pLowerLedge = localPt(x, z, ry, w * 0.47, 0);
      const topUp = platformTop(pUpper.x, pUpper.z, top + 0.1);
      const topLow = platformTop(pLowerLedge.x, pLowerLedge.z, top + 0.1);
      let midOk = true, midInfo = '';
      if (levels >= 3) {
        const pMidLedge = localPt(x, z, ry, w * 0.41, 0); // strictly inside Level 1 (0.76..0.88 * w/2)
        const topMid = platformTop(pMidLedge.x, pMidLedge.z, top + 0.1);
        const yMidExp = base + 2 * rise;
        midOk = topMid != null && Math.abs(topMid - yMidExp) < 0.05 && topMid < top - 0.5;
        midInfo = `, topMid=${topMid?.toFixed(2)} (exp ${yMidExp.toFixed(2)})`;
      }
      check(`Terrace [${label}] upper tier at top & lower tiers strictly lower (no mid-air float)`,
        topUp != null && Math.abs(topUp - top) < 0.05 && topLow != null && topLow < top - 0.5 && Math.abs(topLow - yLow) < 0.05 && midOk,
        `topUp=${topUp?.toFixed(2)} (exp ${top.toFixed(2)}), topLow=${topLow?.toFixed(2)} (exp ${yLow.toFixed(2)})${midInfo}`);

      // 2) Compute visible stair length & verify climbable via real moveFree!
      const steps = Math.ceil((top - lo + 4) / 0.9);
      let visSteps = 0;
      for (let s = 0; s < steps; s++) {
        const sy = top - 0.45 - s * 0.9;
        const sz = d / 2 + stepD / 2 + s * stepD;
        const wp = localPt(x, z, ry, 0, sz);
        if (sy + 0.45 < T.heightAt(wp.x, wp.z) - 0.5) break;
        visSteps++;
      }
      let maxZ = d / 2 + visSteps * stepD;
      const SUB = 3, subRise = 0.9 / SUB, subD = stepD / SUB;
      for (let extra = 0; extra < 6; extra++) {
        const subTop = top - (visSteps * SUB + extra) * subRise;
        const subZ = d / 2 + (visSteps + (extra + 0.5) / SUB) * stepD;
        const wp = localPt(x, z, ry, 0, subZ);
        if (subTop < T.heightAt(wp.x, wp.z) + 0.1) break;
        maxZ = Math.max(maxZ, subZ + subD / 2);
      }
      const pStartW = localPt(x, z, ry, 0, maxZ + 1.2);
      const pGoalW = localPt(x, z, ry, 0, dTop / 2 - 1.8);
      const player = { x: pStartW.x, z: pStartW.z, y3: groundHeight(pStartW.x, pStartW.z), vy: 0, air: false, stamina: 100 };
      const climbed = walkPhys(player, pGoalW.x, pGoalW.z, { maxSteps: 360 });
      check(`Terrace [${label}] stairs climbable via moveFree`,
        climbed && Math.abs(player.y3 - top) < 0.4,
        `end (${player.x.toFixed(1)},${player.z.toFixed(1)}) y=${player.y3.toFixed(2)} vs top=${top.toFixed(2)} dist=${Math.hypot(pGoalW.x - player.x, pGoalW.z - player.z).toFixed(2)}`);

      // 3) Cheek walls solid (both stair run & upper deck cheeks if levels > 1)
      let cheekOk = true, badCheek = '';
      if (visSteps > 0) {
        const zm = (d / 2 + maxZ) / 2;
        for (const sx of [-1, 1]) {
          const cp = localPt(x, z, ry, sx * (stairHalfW + 0.55), zm);
          if (!blockedByBuilding(cp.x, cp.z, top)) { cheekOk = false; badCheek = `stair cheek (${cp.x.toFixed(1)},${cp.z.toFixed(1)})`; }
        }
      }
      if (levels > 1) {
        const cz = (dTop / 2 + d / 2) / 2;
        for (const sx of [-1, 1]) {
          const cp = localPt(x, z, ry, sx * (stairHalfW + 0.55), cz);
          if (!blockedByBuilding(cp.x, cp.z, top)) { cheekOk = false; badCheek = `deck cheek (${cp.x.toFixed(1)},${cp.z.toFixed(1)})`; }
        }
      }
      check(`Terrace [${label}] cheek walls solid`, cheekOk, badCheek);
    }

    // All 13 Outer City Landmarks (12 terraced + sonmon already audited in Region 1)
    const lmList = LAYOUT.landmarks();
    check('Outer City Landmarks total === 13 (12 terraced + sonmon)', lmList.length === 13, `got ${lmList.length}`);
    for (const l of lmList) {
      if (!l.w || l.kind === 'sonmon') {
        check(`Landmark [${l.id}] (courtyard hub)`, l.kind === 'sonmon');
        continue;
      }
      const ry = l.door ? Math.atan2(l.door.x - l.x, l.door.z - l.z) : (l.ry || 0);
      auditTerrace(`outer:${l.id}`, { x: l.x, z: l.z, ry, w: l.w, d: l.d, levels: 2, rise: 0.9, stepD: 1.2 });
    }

    // 6 Mountain Sects
    const sects = [
      { id: 'tubinh', x: reg('tubinh').x, z: reg('tubinh').z, ry: faceTo(reg('tubinh').x, reg('tubinh').z, 0, 0), w: 190, d: 160, levels: 3, rise: 5, stepD: 1.6 },
      { id: 'manh', x: reg('manh').x, z: reg('manh').z, ry: faceTo(reg('manh').x, reg('manh').z, 0, 0), w: 150 * 0.75, d: 120 * 0.75, levels: 3, rise: 3.2 * 0.75, stepD: 1.6 },
      { id: 'trichthien', x: reg('trichthien').x, z: reg('trichthien').z, ry: faceTo(reg('trichthien').x, reg('trichthien').z, 0, 0), w: 120, d: 120, levels: 3, rise: 4, stepD: 1.6 },
      { id: 'thulau', x: reg('thulau').x, z: reg('thulau').z, ry: faceTo(reg('thulau').x, reg('thulau').z, 0, 0), w: 110, d: 110, levels: 3, rise: 3.5, stepD: 1.6 },
      { id: 'phongthuy', x: reg('phongthuy').x, z: reg('phongthuy').z - 40, ry: faceTo(reg('phongthuy').x, reg('phongthuy').z, 0, 0), w: 150 * 0.6, d: 120 * 0.6, levels: 3, rise: 3.2 * 0.6, stepD: 1.6 },
      { id: 'lichduong', x: reg('lichduong').x, z: reg('lichduong').z - 40, ry: faceTo(reg('lichduong').x, reg('lichduong').z, 0, 0), w: 150 * 0.6, d: 120 * 0.6, levels: 3, rise: 3.2 * 0.6, stepD: 1.6 },
    ];
    for (const s of sects) auditTerrace(`sect:${s.id}`, s);

    // Hậu Sơn
    auditTerrace('hauson', { x: 0, z: -113, ry: 0, w: 150 * 0.6, d: 66, levels: 3, rise: 3.2 * 0.6, stepD: 0.9 });
  }
  endRegion();

  // ==========================================================================
  // REGION 6: ALL 5 RIVER BRIDGES + QUAYS + 4 DOCKS
  // ==========================================================================
  beginRegion(6, 'ALL 5 River Bridges + Quays + 4 Docks');
  {
    const bridges = BRIDGES.riverBridges();
    check('River bridges count === 5', bridges.length === 5, `got ${bridges.length}`);
    for (const b of bridges) {
      const along = (t) => ({ x: b.x + b.ax * t, z: b.z + b.az * t });
      const ptArch = (c, lx, lz) => ({ x: c.x + b.az * lx + b.ax * lz, z: c.z - b.ax * lx + b.az * lz });

      // 1) Deck walkable end-to-end
      let deckOk = true, badDeck = '';
      for (let t = -b.L + 1; t <= b.L - 1; t += 2.0) {
        const c = along(t), dy = BRIDGES.deckTop(b, t);
        const pt = platformTop(c.x, c.z, dy);
        if (pt == null || Math.abs(pt - dy) > 0.2 || blockedByBuilding(c.x, c.z, dy)) {
          deckOk = false; badDeck = `t=${t.toFixed(1)} dy=${dy.toFixed(2)} plat=${pt} blk=${blockedByBuilding(c.x, c.z, dy)}`; break;
        }
      }
      check(`Bridge ${b.id} deck walkable`, deckOk, badDeck);

      if (BRIDGES.isWideBridge(b)) {
        // 2) Wide avenue bridge (W >= 18m): mid-bridge pavilion 8 pillars solid at deckY, center carriageway open!
        const cMid = along(0), yMid = BRIDGES.deckTop(b, 0);
        let pavPillarsOk = true, badPav = '';
        for (const sx of [-1, 1]) for (const lz of [-5.7, -1.9, 1.9, 5.7]) {
          const p = ptArch(cMid, sx * 5.2, lz);
          if (!blockedByBuilding(p.x, p.z, yMid)) { pavPillarsOk = false; badPav = `(${p.x.toFixed(1)},${p.z.toFixed(1)})`; }
        }
        const pPavA = ptArch(cMid, 0, -6), pPavB = ptArch(cMid, 0, 6);
        const pavHit = march(pPavA.x, pPavA.z, pPavB.x, pPavB.z, yMid, 0.25);
        check(`Bridge ${b.id} (wide W=${b.W}m) mid-bridge pavilion 8 pillars solid & center open`, pavPillarsOk && !pavHit,
          `${badPav} ${pavHit ? `center blocked at (${pavHit.x.toFixed(1)},${pavHit.z.toFixed(1)})` : ''}`);

        // 3) Wide avenue bridge: both end gatehouses side piers solid at deckY, center carriageway open!
        const wG = b.W + 2, hwOut = wG / 2 + 0.7, gap = 2.15, wing = hwOut - gap;
        for (const sg of [-1, 1]) {
          const t = sg * (b.L - 6), c = along(t), y = BRIDGES.deckTop(b, t);
          let pierOk = true, badP = '';
          if (wing > 0.2) for (const sx of [-1, 1]) {
            const p = ptArch(c, sx * (gap + wing / 2), 0);
            if (!blockedByBuilding(p.x, p.z, y)) { pierOk = false; badP = `pier sx=${sx} (${p.x.toFixed(1)},${p.z.toFixed(1)})`; }
          }
          const gA = ptArch(c, 0, -4), gB = ptArch(c, 0, 4);
          const gHit = march(gA.x, gA.z, gB.x, gB.z, y, 0.25);
          check(`Bridge ${b.id} (wide W=${b.W}m) gatehouse (${sg > 0 ? '+end' : '-end'}) piers solid & center open`,
            pierOk && !gHit, `${badP} ${gHit ? `center blocked` : ''}`);
        }
      } else {
        // 2-3) Footbridge (W < 18m): 4 carved stone end piers solid at deckY + center walkway open end-to-end
        const piers4 = BRIDGES.footbridgePierOffsets(b);
        let piersOk = piers4.length === 4, badP = '';
        for (const fp of piers4) {
          const c = along(fp.t), y = BRIDGES.deckTop(b, fp.t);
          const px = c.x - fp.n * b.az, pz = c.z + fp.n * b.ax;
          if (!blockedByBuilding(px, pz, y)) { piersOk = false; badP = `pier (${px.toFixed(1)},${pz.toFixed(1)})`; }
        }
        const cMid = along(0), yMid = BRIDGES.deckTop(b, 0);
        const midHit = march(ptArch(cMid, 0, -6).x, ptArch(cMid, 0, -6).z, ptArch(cMid, 0, 6).x, ptArch(cMid, 0, 6).z, yMid, 0.25);
        check(`Bridge ${b.id} (footbridge W=${b.W}m) 4 end stone piers solid & center walkway open`,
          piersOk && !midHit, `${badP} ${midHit ? 'center blocked' : ''}`);
      }

      // 4) Left/right railings solid at deckY
      const railOff = b.W / 2 - 0.13;
      let railsOk = true, badRail = '';
      for (let t = -b.L + 3; t <= b.L - 3; t += 6) {
        const c = along(t), dy = BRIDGES.deckTop(b, t);
        for (const sn of [-1, 1]) {
          const rx = c.x + sn * railOff * b.az, rz = c.z - sn * railOff * b.ax;
          if (!blockedByBuilding(rx, rz, dy)) { railsOk = false; badRail = `t=${t.toFixed(1)} sn=${sn}`; }
        }
      }
      check(`Bridge ${b.id} L/R railings solid at deckY`, railsOk, badRail);

      // 5) Swimmers at y = -1 NOT blocked under bridge spans (between piers!)
      const pierTs = (b.piers || []).map((p) => p.t).sort((a, c) => a - c);
      let spanT = 0;
      if (pierTs.length >= 2) {
        let bestGap = 0;
        for (let i = 0; i + 1 < pierTs.length; i++) {
          if (pierTs[i + 1] - pierTs[i] > bestGap) { bestGap = pierTs[i + 1] - pierTs[i]; spanT = (pierTs[i] + pierTs[i + 1]) / 2; }
        }
      }
      const spC = along(spanT);
      check(`Bridge ${b.id} swimmer at y=-1 NOT blocked under span (t=${spanT.toFixed(1)})`,
        !blockedByBuilding(spC.x, spC.z, -1) && (platformTop(spC.x, spC.z, -1) ?? -99) < 0,
        `blk=${blockedByBuilding(spC.x, spC.z, -1)} plat=${platformTop(spC.x, spC.z, -1)}`);
    }

    // Quays solid at y = -0.8 (not blocking street at y = 0) & landings open + 4 docks open
    const dockList = BOATS.docks();
    check('Boat docks count === 4', dockList.length === 4, `got ${dockList.length}`);
    let quayChecked = 0, landingChecked = 0;
    const dockGaps = dockList.map((d) => ({ x: d.x, z: d.z, r: 5.5 }));
    for (const ch of LAYOUT.water().channels) {
      const P = ch.pts;
      for (const side of [-1, 1]) {
        let lastStep = -1e9;
        const landings = [];
        for (let i = 0; i + 6 < P.length; i += 6) {
          const a = P[i], b = P[i + 6];
          const off = (p) => ({ x: p.x - p.tz * side * (p.w + 0.4), z: p.z + p.tx * side * (p.w + 0.4) });
          const A = off(a), B = off(b), mx = (A.x + B.x) / 2, mz = (A.z + B.z) / 2;
          if (!RIVER3D.isQuaySegmentInCity(A, B, mx, mz)) continue;
          if (Math.hypot(mx - LAYOUT.water().lake.x, mz - LAYOUT.water().lake.z) < LAYOUT.water().lake.r + 20) continue;
          if (a.s - lastStep > 150) {
            lastStep = a.s;
            landings.push({ x: A.x, z: A.z });
          }
        }
        // Check landings open
        for (const ld of landings) {
          landingChecked++;
          // Skip landings right under a bridge pier
          const nearBridge = bridges.some((br) => Math.hypot(br.x - ld.x, br.z - ld.z) < br.L + 5);
          if (nearBridge) continue;
          check(`Quay landing #${landingChecked} open at y=-0.8`, !blockedByBuilding(ld.x, ld.z, -0.8),
            `(${ld.x.toFixed(1)},${ld.z.toFixed(1)})`);
        }
        // Sample quay walls away from landings/docks/bridges
        for (let i = 18; i + 6 < P.length; i += 36) {
          const a = P[i], b = P[i + 6];
          const off = (p) => ({ x: p.x - p.tz * side * (p.w + 0.4), z: p.z + p.tx * side * (p.w + 0.4) });
          const A = off(a), B = off(b), mx = (A.x + B.x) / 2, mz = (A.z + B.z) / 2;
          if (!RIVER3D.isQuaySegmentInCity(A, B, mx, mz)) continue;
          if (Math.hypot(mx - LAYOUT.water().lake.x, mz - LAYOUT.water().lake.z) < LAYOUT.water().lake.r + 20) continue;
          if (landings.some((l) => Math.hypot(l.x - mx, l.z - mz) < 10)) continue;
          if (dockGaps.some((d) => Math.hypot(d.x - mx, d.z - mz) < 10)) continue;
          if (bridges.some((br) => Math.hypot(br.x - mx, br.z - mz) < br.L + 5)) continue;
          quayChecked++;
          check(`Quay wall #${quayChecked} solid at y=-0.8`, blockedByBuilding(mx, mz, -0.8),
            `(${mx.toFixed(1)},${mz.toFixed(1)})`);
        }
      }
    }
    for (const d of dockList) {
      check(`Dock ${d.id} stand open at y=0`, !blockedByBuilding(d.x, d.z, 0), `(${d.x.toFixed(1)},${d.z.toFixed(1)})`);
    }
  }
  endRegion();

  // ==========================================================================
  // REGION 7: ALL 9 SKY DISTRICT ISLANDS (y = 460 m) + 0 DOWNWARD BLEED AT y = 0
  // ==========================================================================
  beginRegion(7, 'ALL 9 Sky District Islands (y = 460 m) + 0 Downward Bleed');
  {
    const SY = T.SKY_Y;
    const faceTo = (x, z, tx, tz) => Math.atan2(tx - x, tz - z);
    const skyById = (id) => T.SKY_DISTRICT.find((s) => s.id === id);

    // 1) Main island (thienban): platform, sky_palace, lib_nam_mon (arch open + piers solid),
    //    lib_dien_dai, 2 lib_tieu_quan, lib_noi_that, nameBoard, balustrade, doors/arrive
    check('Sky thienban platform at y=460', platformTop(0, 205, SY) === SY);
    for (const [lbl, x, z] of [
      ['sky_palace core', 0, 0],
      ['sky_palace wall N', 20, -13 - 92.75],
      ['sky_palace wall S', 20, -13 + 92.75],
      ['sky_palace wall W', 20 - 64.75, -13],
      ['sky_palace wall E', 20 + 64.75, -13],
      ['lib_nam_mon pier W', -8.3, 225],
      ['lib_nam_mon pier E', 8.3, 225],
      ['lib_dien_dai core', -170, -40],
      ['lib_tieu_quan #1', 155, -135],
      ['lib_tieu_quan #2', 170, 75],
      ['lib_noi_that', -150, -25],
      ['nameBoard thienban', 0, 250],
    ]) {
      check(`Sky thienban [${lbl}] solid at y=460`, blockedByBuilding(x, z, SY), `(${x},${z})`);
    }
    // lib_nam_mon center arch open at y=460
    {
      const hit = march(0, 218, 0, 232, SY, 0.25);
      check('Sky lib_nam_mon center arch open at y=460', !hit, hit ? `blocked at (${hit.x.toFixed(1)},${hit.z.toFixed(1)})` : '');
    }
    // Main island balustrade (sample away from 4 bridge mouths [0, 118.5, 180, 241.5])
    {
      const rMain = 47.8 * (520 / 264);
      for (const deg of [45, 90, 150, 210, 270, 315]) {
        const rad = (deg * Math.PI) / 180;
        const bx = Math.sin(rad) * rMain, bz = Math.cos(rad) * rMain;
        check(`Sky thienban balustrade deg=${deg} solid at y=460`, blockedByBuilding(bx, bz, SY), `(${bx.toFixed(1)},${bz.toFixed(1)})`);
      }
    }
    // 4 Sky bridges: walkable deck + L/R rails solid at y=460
    for (const b of T.SKY_BRIDGES) {
      const mx = (b.a.x + b.b.x) / 2, mz = (b.a.z + b.b.z) / 2;
      const off = T.SKY_BRIDGE_W / 2 - 0.15;
      check(`Sky bridge ${b.id} deck walkable & L/R rails solid at y=460`,
        platformTop(mx, mz, SY) === SY && !blockedByBuilding(mx, mz, SY) &&
        blockedByBuilding(mx - b.uz * off, mz + b.ux * off, SY) &&
        blockedByBuilding(mx + b.uz * off, mz - b.ux * off, SY),
        `deck=${platformTop(mx, mz, SY)} midBlk=${blockedByBuilding(mx, mz, SY)}`);
    }

    // 2) All 8 outer islands
    const discRy = (s, i) => {
      for (const b of T.SKY_BRIDGES) for (const e of [b.a, b.b]) if (Math.hypot(e.x - s.x, e.z - s.z) < s.r) return Math.atan2(e.x - s.x, e.z - s.z);
      return (i * 2.4) % (Math.PI * 2);
    };
    T.SKY_DISTRICT.slice(1).forEach((s, idx) => {
      check(`Sky island ${s.id} platform at y=460`, platformTop(s.x, s.z, SY) === SY);
      // Balustrade (90 deg away from bridge mouths [0, 180])
      const sc = s.r > 100 ? 264 : 183;
      const rb = 47.8 * (sc / 264);
      const ry0 = discRy(s, idx);
      const th = Math.PI / 2 + ry0;
      check(`Sky island ${s.id} balustrade solid at y=460`,
        blockedByBuilding(s.x + Math.sin(th) * rb, s.z + Math.cos(th) * rb, SY));

      if (s.id === 'quanthinh') {
        check('Sky quanthinh lib_lau_cac solid at y=460', blockedByBuilding(s.x, s.z, SY));
        const d = Math.hypot(s.x, s.z), bx = s.x + (-s.x / d) * (s.r * 0.82), bz = s.z + (-s.z / d) * (s.r * 0.82);
        check('Sky quanthinh nameBoard solid at y=460', blockedByBuilding(bx, bz, SY));
      } else if (s.id === 'thudao') {
        check('Sky thudao lib_lau_cac solid at y=460', blockedByBuilding(s.x, s.z, SY));
        const d = Math.hypot(s.x, s.z), bx = s.x + (-s.x / d) * (s.r * 0.82), bz = s.z + (-s.z / d) * (s.r * 0.82);
        check('Sky thudao nameBoard solid at y=460', blockedByBuilding(bx, bz, SY));
      } else if (s.id === 'laungoc') {
        check('Sky laungoc twin tower W solid at y=460', blockedByBuilding(s.x - 22, s.z - 2, SY));
        check('Sky laungoc twin tower E solid at y=460', blockedByBuilding(s.x + 22, s.z + 2, SY));
      } else if (s.id === 'thiendan') {
        const toC = faceTo(s.x, s.z, 0, 0);
        const wN = localPt(s.x, s.z, toC, 0, -20.8);
        check('Sky thiendan altar core & rim solid at y=460',
          blockedByBuilding(s.x, s.z, SY) && blockedByBuilding(wN.x, wN.z, SY));
      } else if (s.id === 'thienquan') {
        for (let k = 0; k < 3; k++) {
          const a = (k * Math.PI * 2) / 3 - Math.PI / 2;
          check(`Sky thienquan hut #${k + 1} solid at y=460`,
            blockedByBuilding(s.x + Math.cos(a) * 32, s.z + Math.sin(a) * 32, SY));
        }
      } else if (s.id === 'ansi') {
        check('Sky ansi hut solid at y=460', blockedByBuilding(s.x, s.z - 30, SY));
        check('Sky ansi rock #1 solid at y=460', blockedByBuilding(s.x - 34, s.z + 20, SY));
        check('Sky ansi rock #2 solid at y=460', blockedByBuilding(s.x + 30, s.z + 28, SY));
      } else if (s.id === 'duocvien') {
        check('Sky duocvien hut solid at y=460', blockedByBuilding(s.x - 28, s.z, SY));
      } else if (s.id === 'vancanh') {
        check('Sky vancanh tea_pavilion solid at y=460', blockedByBuilding(s.x, s.z, SY));
      }
    });

    // 3) Sky arrive & ALL 4 sky villa doors reachable at y=460
    check('Sky SKY_ARRIVE reachable at y=460',
      platformTop(WORLD.SKY_ARRIVE.x, WORLD.SKY_ARRIVE.z, SY) === SY && !blockedByBuilding(WORLD.SKY_ARRIVE.x, WORLD.SKY_ARRIVE.z, SY));
    for (const vr of INTERIOR.VILLA_ROOMS) {
      check(`Sky door ${vr.id} reachable at y=460`,
        platformTop(vr.door.x, vr.door.z, SY) === SY && !blockedByBuilding(vr.door.x, vr.door.z, SY),
        `(${vr.door.x},${vr.door.z}) plat=${platformTop(vr.door.x, vr.door.z, SY)} blk=${blockedByBuilding(vr.door.x, vr.door.z, SY)}`);
    }

    // 4) ZERO downward bleed at y = 0 for EVERY Sky District solid & platform!
    for (const sb of skyBleedChecks) {
      check(`Sky 0 downward bleed at y=0 [${sb.label}]`,
        !sb.solid3At0 && (sb.platAt0 == null || sb.platAt0 < 400) && (sb.plat2D == null || sb.plat2D < 400),
        `(${sb.x.toFixed(1)},${sb.z.toFixed(1)}) solid3@0=${sb.solid3At0} plat@0=${sb.platAt0} plat2D=${sb.plat2D}`);
    }
    void skyById;
  }
  endRegion();

  // ==========================================================================
  // REGION 8: ALL 16 BIỆT PHỦ (h=0..15) & ALL 240 BIỆT THỰ (h=16..255) — 256/256!
  // ==========================================================================
  beginRegion(8, 'ALL 16 Biệt Phủ & ALL 240 Biệt Thự (256/256 Exhaustive)');
  {
    const cityEstates = MANSIONS.estates().filter((m) => !m.heaven);
    check('City estates count === 256', cityEstates.length === 256, `got ${cityEstates.length}`);

    let totalSlots = 0, totalLecterns = 0, totalLanterns = 0, totalUrns = 0;
    let totalPondBridges = 0, totalMounds = 0, totalTowers = 0, totalPavs = 0;
    let totalHallFloors = 0, totalVillaFloors = 0, totalTowerFloors = 0;

    for (const m of cityEstates) {
      const L = m.layout;
      const solids = MANSIONS.mansionSolids(m);
      const phu = m.kind === 'phu';

      // A) Gatehouse: entrance arch open + piers/wings solid
      {
        const hd = m.D / 2;
        const zStart = hd + 4.0, zEnd = hd - (phu ? 11.2 : 3.2);
        const steps = 40;
        let archHit = null;
        for (let k = 0; k <= steps; k++) {
          const lz = zStart + ((zEnd - zStart) * k) / steps;
          const p = m.toWorld(0, lz);
          const py = Math.max(0, platformTop(p.x, p.z, 1.2) ?? 0);
          if (blockedByBuilding(p.x, p.z, py)) { archHit = { lx: 0, lz, py }; break; }
        }
        // Piers/wings from exact3 located near gate z (local z > hd - 10, |lx| > 1.2)
        const gateBoxes = solids.exact3.filter((o) => {
          const lc = MANSIONS.toLocal(m, o.x, o.z);
          return lc.z > hd - 10.5 && Math.abs(lc.x) > 1.2 && o.y1 - o.y0 >= 1.5;
        });
        let piersOk = gateBoxes.length >= 2;
        let badPier = piersOk ? '' : `only ${gateBoxes.length} gate boxes`;
        for (const o of gateBoxes) {
          if (!blockedByBuilding(o.x, o.z, o.y0 + 0.1)) {
            piersOk = false; badPier = `pier not solid at (${o.x.toFixed(1)},${o.z.toFixed(1)})`; break;
          }
        }
        check(`Estate h=${m.h} (${m.style}/${m.kind}) gatehouse arch open & piers solid`, !archHit && piersOk,
          `${archHit ? `arch blocked at lz=${archHit.lz.toFixed(2)} y=${archHit.py.toFixed(2)}` : ''} ${badPier}`);
      }

      // B) Perimeter walls solid & tall
      {
        let wallOk = true, badW = '';
        for (const w of m.walls) {
          const p = m.toWorld(w.x, w.z);
          if (!blockedByBuilding(p.x, p.z, 0) || (tallTopAt(p.x, p.z) ?? 0) < w.h) {
            wallOk = false; badW = `wall (${w.x.toFixed(1)},${w.z.toFixed(1)}) solid=${blockedByBuilding(p.x, p.z, 0)} tall=${tallTopAt(p.x, p.z)}`; break;
          }
        }
        check(`Estate h=${m.h} perimeter walls (${m.walls.length} segs)`, wallOk, badW);
      }

      // C) Pavilions (16 Biệt Phủ pavilions)
      for (const pv of L.pavs || []) {
        totalPavs++;
        const ph = m.style === 'nhatban' ? 0.38 : 0.50;
        // Moorish has central fountain at (0,0), modern kinh/toigian/nhietdoi have benches/daybeds near center -> pick open deck test point
        const deckOff = m.style === 'moorish' ? [1.3, 1.3] : m.style === 'nhietdoi' ? [0, 1.3] : m.style === 'kinh' ? [1.2, 0.5] : [0, 0];
        const pc = m.toWorld(pv.x + deckOff[0], pv.z + deckOff[1]);
        const pCenter = m.toWorld(pv.x, pv.z);
        const pvBoxes = solids.exact3.filter((o) => {
          const lc = MANSIONS.toLocal(m, o.x, o.z);
          return Math.abs(lc.x - pv.x) <= pv.w / 2 + 0.6 && Math.abs(lc.z - pv.z) <= pv.d / 2 + 0.6 && o.y0 >= ph - 0.05 && o.y1 > ph + 0.4;
        });
        const pvColsOk = pvBoxes.length >= 3 && pvBoxes.every((o) => blockedByBuilding(o.x, o.z, ph));
        const deckWalkable = Math.abs((platformTop(pc.x, pc.z, ph) ?? -1) - ph) < 0.05 && !blockedByBuilding(pc.x, pc.z, ph);
        const pvTall = (tallTopAt(pCenter.x, pCenter.z) ?? 0) >= 4.5;
        check(`Estate h=${m.h} (${m.style}) pavilion deck + ${pvBoxes.length} cols/walls + tall`,
          deckWalkable && pvColsOk && pvTall,
          `deck=${deckWalkable} cols=${pvColsOk}(n=${pvBoxes.length}) tall=${tallTopAt(pCenter.x, pCenter.z)}`);
      }

      // D) Garden accents: 256 lecterns, 576 lanterns, 544 urns
      {
        const lec = MANSIONS.estateLecternPos(m);
        const lp = m.toWorld(lec.x, lec.z);
        totalLecterns++;
        check(`Estate h=${m.h} lectern solid & tall`,
          blockedByBuilding(lp.x, lp.z, 0) && (tallTopAt(lp.x, lp.z) ?? 0) >= 1.2,
          `(${lp.x.toFixed(1)},${lp.z.toFixed(1)})`);

        for (let li = 0; li < (L.accents?.lanterns?.length || 0); li++) {
          const lt = L.accents.lanterns[li];
          const wp = m.toWorld(lt.x, lt.z);
          totalLanterns++;
          check(`Estate h=${m.h} lantern #${li + 1} solid & tall`,
            blockedByBuilding(wp.x, wp.z, 0) && (tallTopAt(wp.x, wp.z) ?? 0) >= 1.5,
            `(${wp.x.toFixed(1)},${wp.z.toFixed(1)})`);
        }
        for (let ui = 0; ui < (L.accents?.urns?.length || 0); ui++) {
          const urn = L.accents.urns[ui];
          const wp = m.toWorld(urn.x, urn.z);
          totalUrns++;
          check(`Estate h=${m.h} urn #${ui + 1} solid & tall`,
            blockedByBuilding(wp.x, wp.z, 0) && (tallTopAt(wp.x, wp.z) ?? 0) >= 0.85,
            `(${wp.x.toFixed(1)},${wp.z.toFixed(1)})`);
        }
      }

      // E) Pond bridge railings (every bridge in waterParts(m))
      for (const wp of MANSIONS.waterParts(m)) {
        if (!wp.bridge) continue;
        totalPondBridges++;
        const br = wp.bridge;
        const cz = (br.z0 + br.z1) / 2;
        const cDeck = m.toWorld(br.x, cz);
        const cRailL = m.toWorld(br.x - (br.w / 2 - 0.09), cz);
        const cRailR = m.toWorld(br.x + (br.w / 2 - 0.09), cz);
        check(`Estate h=${m.h} pond bridge deck walkable & L/R railings solid`,
          Math.abs((platformTop(cDeck.x, cDeck.z, 0.45) ?? -1) - 0.45) < 0.05 &&
          !blockedByBuilding(cDeck.x, cDeck.z, 0.45) &&
          blockedByBuilding(cRailL.x, cRailL.z, 0.45) && blockedByBuilding(cRailR.x, cRailR.z, 0.45) &&
          (tallTopAt(cRailL.x, cRailL.z) ?? 0) >= 1.1 && (tallTopAt(cRailR.x, cRailR.z) ?? 0) >= 1.1);
      }

      // F) Rear mound (247 non-tree mounds)
      if (L.mound && L.mound.kind !== 'trees') {
        totalMounds++;
        const mp = m.toWorld(L.mound.x, L.mound.z);
        const expTall = L.mound.kind === 'rock' ? 3.2 : (phu ? 2.0 : 1.4);
        check(`Estate h=${m.h} rear mound (${L.mound.kind}) solid & tall`,
          blockedByBuilding(mp.x, mp.z, 0) && (tallTopAt(mp.x, mp.z) ?? 0) >= expTall - 0.05,
          `solid=${blockedByBuilding(mp.x, mp.z, 0)} tall=${tallTopAt(mp.x, mp.z)} exp=${expTall}`);
      }

      // G) Multi-floor physics: registerEstateFloors(m) -> ground walls + 0 bleed + doorway >= 1.6m +
      //    4,042 furniture slots + ALL 16 towers (97 floors) + ALL 109 hall floors + ALL 630 villa floors sprint stair walk!
      const dispose = EST_PHYS.registerEstateFloors(m);
      try {
        for (const lv of L.levels || []) {
          const b = lv.b;
          const f0 = lv.floors[0];
          if (lv.tower) { totalTowers++; totalTowerFloors += lv.floors.length; }
          else if (phu) totalHallFloors += lv.floors.length;
          else totalVillaFloors += lv.floors.length;

          // G1) Ground walls solid at Floor 0, 0 vertical bleed at Floor 1+, doorway open >= 1.6 m
          const f0Walls = EST_PHYS.estateFloor0Walls(m, lv);
          let f0SolidOk = f0Walls.length >= 4, badF0 = '';
          for (const w of f0Walls) {
            // Skip upper transom above tower door (y0 = f0.y + 2.7) when testing at f0.y
            if (w.y0 >= f0.y + 1.75) continue;
            if (!blockedByBuilding(w.x, w.z, f0.y)) {
              f0SolidOk = false; badF0 = `f0 wall not solid at (${w.x.toFixed(1)},${w.z.toFixed(1)})`; break;
            }
          }
          // Vertical bleed check: no f0 wall overlaps Floor 1+ body [f.y + 0.3, f.y + 1.75]
          let bleedOk = true, badBleed = '';
          for (let fi = 1; fi < lv.floors.length; fi++) {
            const fy = lv.floors[fi].y;
            for (const w of f0Walls) {
              if (w.y0 < fy + 1.75 && w.y1 > fy + 0.3) {
                bleedOk = false; badBleed = `f0 wall [${w.y0.toFixed(2)},${w.y1.toFixed(2)}] bleeds into floor ${fi} y=${fy.toFixed(2)}`; break;
              }
            }
          }
          // Doorway open >= 1.6 m (test lx = -0.78, 0, +0.78 across front wall z = b.d/2)
          let doorOk = true, badDoor = '';
          for (const lx of [-0.78, 0, 0.78]) {
            const dA = EST_LV.levelPoint(m, lv, lx, b.d / 2 + 0.5);
            const dB = EST_LV.levelPoint(m, lv, lx, b.d / 2 - 0.5);
            const hit = march(dA.x, dA.z, dB.x, dB.z, f0.y, 0.15);
            if (hit) { doorOk = false; badDoor = `front door blocked at lx=${lx}`; break; }
          }
          if (b.back) {
            for (const lx of [-0.78, 0, 0.78]) {
              const dA = EST_LV.levelPoint(m, lv, lx, -b.d / 2 - 0.5);
              const dB = EST_LV.levelPoint(m, lv, lx, -b.d / 2 + 0.5);
              const hit = march(dA.x, dA.z, dB.x, dB.z, f0.y, 0.15);
              if (hit) { doorOk = false; badDoor = `back door blocked at lx=${lx}`; break; }
            }
          }
          check(`Estate h=${m.h}/${lv.id} ground walls solid, 0 bleed, doorway >= 1.6m`,
            f0SolidOk && bleedOk && doorOk, `${badF0} ${badBleed} ${badDoor}`.trim());

          // G2) ALL default interior furniture slots on every floor (solid at floor height, 0 doorway/stair/portal conflicts)
          for (const f of lv.floors) {
            const outgoing = lv.stairs[f.i];
            const incoming = f.i > 0 ? lv.stairs[f.i - 1] : null;
            for (const sl of f.slots || []) {
              totalSlots++;
              const dim = EST_PHYS.computeSlotCollider(sl, sl.kind);
              const wp = EST_LV.levelPoint(m, lv, sl.x, sl.z);
              const sy = Number.isFinite(sl.y) ? sl.y : f.y;
              const isSolid = blockedByBuilding(wp.x, wp.z, sy) && solid3At(wp.x, wp.z, sy);
              const shw = dim.w / 2, shd = dim.d / 2;
              const cS = Math.abs(Math.cos(sl.ry || 0)), sS = Math.abs(Math.sin(sl.ry || 0));
              const ehx = cS * shw + sS * shd, ehz = sS * shw + cS * shd;

              let conflict = '';
              // Doorway conflict (Floor 0)
              if (f.i === 0) {
                if (Math.abs(sl.x) < 1.15 + ehx && sl.z + ehz > b.d / 2 - 1.05) conflict = 'front-door';
                if (b.back && Math.abs(sl.x) < 1.15 + ehx && sl.z - ehz < -b.d / 2 + 1.05) conflict = 'back-door';
              }
              // Stairwell hole conflict
              if (!conflict && f.hole && Math.abs(sl.x - f.hole.x) < f.hole.w / 2 + ehx - 0.05 && Math.abs(sl.z - f.hole.z) < f.hole.d / 2 + ehz - 0.05) {
                conflict = 'floor-hole';
              }
              if (!conflict && outgoing?.hole && Math.abs(sl.x - outgoing.hole.x) < outgoing.hole.w / 2 + ehx - 0.05 && Math.abs(sl.z - outgoing.hole.z) < outgoing.hole.d / 2 + ehz - 0.05) {
                conflict = 'outgoing-hole';
              }
              // Stair route endpoint/waypoint conflict
              if (!conflict && outgoing?.route) {
                const wp0 = outgoing.route[0];
                if (Math.abs(sl.x - wp0.x) < ehx + 0.35 && Math.abs(sl.z - wp0.z) < ehz + 0.35) conflict = 'stair-start';
              }
              if (!conflict && incoming?.route) {
                const wpEnd = incoming.route[incoming.route.length - 1];
                if (Math.abs(sl.x - wpEnd.x) < ehx + 0.35 && Math.abs(sl.z - wpEnd.z) < ehz + 0.35) conflict = 'stair-end';
              }
              // Portal / portal spawn conflict
              if (!conflict && f.portal) {
                if (Math.abs(sl.x - f.portal.spawnX) < ehx + 0.3 && Math.abs(sl.z - f.portal.spawnZ) < ehz + 0.3) conflict = 'portal-spawn';
              }
              check(`Estate h=${m.h}/${lv.id} F${f.i} slot #${sl.index} (${sl.kind})`,
                isSolid && !conflict,
                `solid=${isSolid} conflict=${conflict || 'none'} at (${sl.x.toFixed(2)},${sl.z.toFixed(2)})`);
            }
          }

          // G3) Sprint stair walk UP & DOWN ALL flights via moveFree (sprint: true!)
          const entryZ = lv.tower ? b.d / 2 - 0.9 : b.d / 2 - 0.55;
          const start = EST_LV.levelPoint(m, lv, 0, entryZ);
          const ext = lv.exterior?.find((e) => e.sign === 1);
          const startOut = ext?.route?.[0]
            ? EST_LV.levelPoint(m, lv, ext.route[0].x, ext.route[0].z)
            : EST_LV.levelPoint(m, lv, 0, b.d / 2 + 2.2);
          const p = { x: startOut.x, z: startOut.z, y3: 0.05, vy: 0, air: false, stamina: 100 };
          if (ext?.route) {
            for (const wp of ext.route) {
              const q = EST_LV.levelPoint(m, lv, wp.x, wp.z);
              walkPhys(p, q.x, q.z, { maxSteps: 220, sprint: true });
            }
          }
          const entered = walkPhys(p, start.x, start.z, { maxSteps: 220, sprint: true }) && Math.abs(p.y3 - f0.y) < 0.35;

          const bfsWalkSprint = (fromLocal, toLocalPt, fl) => {
            const step = 0.65, hw = b.w / 2 - 0.52, hd = b.d / 2 - 0.52;
            const cols = Math.max(3, Math.floor((hw * 2) / step) + 1);
            const rows = Math.max(3, Math.floor((hd * 2) / step) + 1);
            const toCell = (pt) => [
              Math.max(0, Math.min(cols - 1, Math.round((pt.x + hw) / step))),
              Math.max(0, Math.min(rows - 1, Math.round((pt.z + hd) / step))),
            ];
            const cellPt = (c, r) => ({ x: -hw + c * step, z: -hd + r * step });
            const outgoing = lv.stairs[fl?.i];
            const blockedBoxes = [
              ...(fl?.hole ? [{ x: fl.hole.x, z: fl.hole.z, w: fl.hole.w + 0.8, d: fl.hole.d + 0.8 }] : []),
              ...(outgoing?.hole ? [{ x: outgoing.hole.x, z: outgoing.hole.z, w: outgoing.hole.w + 0.8, d: outgoing.hole.d + 0.8 }] : []),
              ...(fl?.portal ? [{ x: fl.portal.x, z: fl.portal.z, w: 2.4, d: 1.1 }] : []),
              ...(fl?.slots || []).map((sl) => {
                const dim = EST_PHYS.computeSlotCollider(sl, sl.kind);
                const cS = Math.abs(Math.cos(sl.ry || 0)), sS = Math.abs(Math.sin(sl.ry || 0));
                return { x: sl.x, z: sl.z, w: cS * dim.w + sS * dim.d + 0.72, d: sS * dim.w + cS * dim.d + 0.72 };
              }),
            ];
            const [sc, sr] = toCell(fromLocal), [gc, gr] = toCell(toLocalPt);
            const isFree = (c, r) => {
              if ((c === sc && r === sr) || (c === gc && r === gr)) return true;
              const pt = cellPt(c, r);
              return !blockedBoxes.some((bx) => Math.abs(pt.x - bx.x) < bx.w / 2 && Math.abs(pt.z - bx.z) < bx.d / 2);
            };
            const q = [[sc, sr]], seen = new Set([`${sc},${sr}`]), prev = new Map();
            let hit = false;
            while (q.length) {
              const [c, r] = q.shift();
              if (c === gc && r === gr) { hit = true; break; }
              for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
                const nc = c + dc, nr = r + dr, k = `${nc},${nr}`;
                if (nc < 0 || nc >= cols || nr < 0 || nr >= rows || seen.has(k) || !isFree(nc, nr)) continue;
                seen.add(k); prev.set(k, [c, r]); q.push([nc, nr]);
              }
            }
            const pathPts = [];
            if (hit) {
              let cur = [gc, gr];
              while (cur && !(cur[0] === sc && cur[1] === sr)) {
                pathPts.unshift(cellPt(cur[0], cur[1]));
                cur = prev.get(`${cur[0]},${cur[1]}`);
              }
            }
            pathPts.push(toLocalPt);
            for (const wp of pathPts) {
              const wq = EST_LV.levelPoint(m, lv, wp.x, wp.z);
              walkPhys(p, wq.x, wq.z, { maxSteps: 140, sprint: true });
            }
          };

          let climbOk = entered, climbDetail = entered ? '' : `entry failed y=${p.y3.toFixed(2)} vs ${f0.y}`;
          for (let fi = 0; fi < lv.stairs.length && climbOk; fi++) {
            const st = lv.stairs[fi];
            if (!lv.tower) {
              const fromPt = fi === 0 ? { x: 0, z: entryZ } : lv.stairs[fi - 1].route[lv.stairs[fi - 1].route.length - 1];
              bfsWalkSprint(fromPt, st.route[0], lv.floors[fi]);
            }
            for (const wp of st.route) {
              const q = EST_LV.levelPoint(m, lv, wp.x, wp.z);
              walkPhys(p, q.x, q.z, { maxSteps: 220, sprint: true });
            }
            const targetY = lv.floors[fi + 1].y;
            if (Math.abs(p.y3 - targetY) >= 0.35) {
              climbOk = false;
              climbDetail = `UP flight ${fi}->${fi + 1} failed: y=${p.y3.toFixed(2)} vs ${targetY.toFixed(2)}`;
            }
          }
          // Walk back DOWN every flight at sprint speed!
          for (let fi = lv.stairs.length - 1; fi >= 0 && climbOk; fi--) {
            const st = lv.stairs[fi];
            if (fi < lv.stairs.length - 1 && !lv.tower) {
              const prevSt = lv.stairs[fi + 1];
              bfsWalkSprint(prevSt.route[0], st.route[st.route.length - 1], lv.floors[fi + 1]);
            }
            for (const wp of [...st.route].reverse()) {
              const q = EST_LV.levelPoint(m, lv, wp.x, wp.z);
              walkPhys(p, q.x, q.z, { maxSteps: 220, sprint: true });
            }
            const targetY = lv.floors[fi].y;
            if (Math.abs(p.y3 - targetY) >= 0.35) {
              climbOk = false;
              climbDetail = `DOWN flight ${fi + 1}->${fi} failed: y=${p.y3.toFixed(2)} vs ${targetY.toFixed(2)}`;
            }
          }
          check(`Estate h=${m.h}/${lv.id} (${lv.floors.length}F) sprint stair walk UP & DOWN`, climbOk, climbDetail);
        }
      } finally {
        dispose();
      }
    }

    // Verify exact inventory counts match expected totals
    check('Estate totals: 16 towers (97F), 16 pavs, 109 hall floors, 630 villa floors',
      totalTowers === 16 && totalTowerFloors === 97 && totalPavs === 16 && totalHallFloors === 109 && totalVillaFloors === 630,
      `towers=${totalTowers}(${totalTowerFloors}F) pavs=${totalPavs} hallF=${totalHallFloors} villaF=${totalVillaFloors}`);
    check('Estate totals: 4,042 furniture slots, 1,376 garden accents (256/576/544), 247 mounds',
      totalSlots === 4042 && totalLecterns === 256 && totalLanterns === 576 && totalUrns === 544 && totalMounds === 247,
      `slots=${totalSlots} accents=${totalLecterns}/${totalLanterns}/${totalUrns} pondBridges=${totalPondBridges} mounds=${totalMounds}`);
  }
  endRegion();

  // ==========================================================================
  // REGION 9: CỬU TRỌNG THIÊN & ALL 9 TIÊN PHỦ (h = 283..291)
  // ==========================================================================
  beginRegion(9, 'Cửu Trọng Thiên & ALL 9 Tiên Phủ (h=283..291)');
  {
    const HL = HEAVEN.heavenLayout();
    const { THIEN_THE } = HEAVEN;

    // Thiên Thê paifang pillars solid + arch open
    for (const sx of [-1, 1]) {
      const px = THIEN_THE.x + sx * 3.0, pz = THIEN_THE.z + 1;
      check(`Thiên Thê paifang pillar (${sx < 0 ? 'W' : 'E'}) solid & tall`,
        blockedByBuilding(px, pz, 0) && (tallTopAt(px, pz) ?? 0) >= 3.5, `(${px},${pz})`);
    }
    {
      const hit = march(THIEN_THE.x, THIEN_THE.z - 2, THIEN_THE.x, THIEN_THE.z + 4, 0, 0.2);
      check('Thiên Thê paifang center arch open', !hit, hit ? `blocked at (${hit.x.toFixed(1)},${hit.z.toFixed(1)})` : '');
    }

    // Nam Thiên Môn pillars solid + arch open
    for (const sx of [-1, 1]) {
      const px = HL.gate.x + sx * 5.05, pz = HL.gate.z - 1.5;
      check(`Nam Thiên Môn pillar (${sx < 0 ? 'W' : 'E'}) solid & tall`,
        blockedByBuilding(px, pz, 0) && (tallTopAt(px, pz) ?? 0) >= 9.5, `(${px.toFixed(1)},${pz.toFixed(1)})`);
    }
    {
      const hit = march(HL.gate.x, HL.gate.z - 7, HL.gate.x, HL.gate.z + 4, 0, 0.25);
      check('Nam Thiên Môn center arch open', !hit, hit ? `blocked at (${hit.x.toFixed(1)},${hit.z.toFixed(1)})` : '');
    }

    // 4 plaza lanterns solid
    const pLans = HEAVEN.plazaLanterns(HL.gate);
    check('Plaza lanterns count === 4', pLans.length === 4, `got ${pLans.length}`);
    pLans.forEach((l, i) => {
      check(`Nam Thiên Môn plaza lantern #${i + 1} solid & tall`,
        blockedByBuilding(l.x, l.z, 0) && (tallTopAt(l.x, l.z) ?? 0) >= 2.2, `(${l.x.toFixed(1)},${l.z.toFixed(1)})`);
    });

    // 66 jade rails solid
    check('Jade rails count === 66', HL.rails.length === 66, `got ${HL.rails.length}`);
    HL.rails.forEach((r, i) => {
      const mx = (r.ax + r.bx) / 2, mz = (r.az + r.bz) / 2;
      check(`Jade rail #${i + 1} solid & tall`,
        blockedByBuilding(mx, mz, 0) && (tallTopAt(mx, mz) ?? 0) >= 1.1, `(${mx.toFixed(1)},${mz.toFixed(1)})`);
    });

    // ALL 9 Tiên Phủ (h=283..291): walls, pavilions tallTopAt, gates, statues + voxel test for trunghoa & nhatban!
    const heavens = MANSIONS.estates().filter((m) => m.heaven);
    check('Tiên Phủ count === 9 (h=283..291)', heavens.length === 9, `got ${heavens.length}`);
    for (const m of heavens) {
      const P = m.tp;
      // Walls solid + tallTopAt
      let wallsOk = true, badW = '';
      for (const w of P.walls) {
        const p = m.toWorld(w.x, w.z);
        if (!blockedByBuilding(p.x, p.z, 0) || (tallTopAt(p.x, p.z) ?? 0) < w.h) {
          wallsOk = false; badW = `wall (${w.x.toFixed(1)},${w.z.toFixed(1)}) solid=${blockedByBuilding(p.x, p.z, 0)} tall=${tallTopAt(p.x, p.z)}`; break;
        }
      }
      check(`Tiên Phủ h=${m.h} (${m.tien}) ${P.walls.length} walls solid & tallTopAt`, wallsOk, badW);

      // Buildings & Pavilions tallTopAt
      let pavsOk = true, badPav = '';
      for (const pv of P.pavs) {
        const fc = pv.arch ? { x: pv.x + Math.cos(pv.ry || 0) * (pv.cx || 0) + Math.sin(pv.ry || 0) * (pv.cz || 0), z: pv.z - Math.sin(pv.ry || 0) * (pv.cx || 0) + Math.cos(pv.ry || 0) * (pv.cz || 0) } : { x: pv.x, z: pv.z };
        const p = m.toWorld(fc.x, fc.z);
        if ((tallTopAt(p.x, p.z) ?? 0) < (pv.y || 0) + 4) {
          pavsOk = false; badPav = `pav ${pv.id} tall=${tallTopAt(p.x, p.z)}`; break;
        }
      }
      check(`Tiên Phủ h=${m.h} (${m.tien}) ${P.pavs.length} pavilions tallTopAt`, pavsOk, badPav);

      // Run full buildTienJob + voxelJob for trunghoa (4 bq_lion proxies) and nhatban (island lantern)
      if (m.tien === 'trunghoa' || m.tien === 'nhatban') {
        const job = TP_3D.buildTienJob(m, null, new Set());
        let res = job.next();
        while (!res.done) res = job.next();
        const out = res.value;
        out.g.updateWorldMatrix(true, true);
        const voxOut = {};
        const sp = P.tower.spec;
        const vJob = TP_VOX.voxelJob(out.solidRoots, voxOut, {
          budget: 1e9,
          skip2D: (x, z) => {
            const l = MANSIONS.toLocal(m, x, z);
            return Math.abs(l.x - P.tower.x) < sp.podium.a + 1 && Math.abs(l.z - P.tower.z) < sp.podium.a + sp.podium.run + 1;
          },
        });
        while (!vJob.next().done) {}
        setVoxelLayer(`audit:${m.h}`, voxOut.cells3, voxOut.cells2);
        try {
          if (m.tien === 'trunghoa') {
            check('trunghoa has 4 bq_lion statues', P.statues.length === 4, `got ${P.statues.length}`);
            P.statues.forEach((s, si) => {
              const p = m.toWorld(s.x, s.z);
              const k = cellKey(cellOf(p.x), cellOf(p.z));
              const inVox = voxOut.cells3.has(k);
              check(`trunghoa bq_lion proxy #${si + 1} solid & voxelized`,
                blockedByBuilding(p.x, p.z, 0) && inVox && (tallTopAt(p.x, p.z) ?? 0) >= s.s - 0.1,
                `(${p.x.toFixed(1)},${p.z.toFixed(1)}) solid=${blockedByBuilding(p.x, p.z, 0)} inVox=${inVox} tall=${tallTopAt(p.x, p.z)}`);
            });
          }
          if (m.tien === 'nhatban') {
            const lanternIsles = P.islands.filter((il) => il.lantern);
            check('nhatban has island lantern', lanternIsles.length >= 1);
            lanternIsles.forEach((il, ii) => {
              const p = m.toWorld(il.x, il.z);
              const k = cellKey(cellOf(p.x), cellOf(p.z));
              const inVox = voxOut.cells3.has(k);
              check(`nhatban island lantern #${ii + 1} solid & voxelized`,
                blockedByBuilding(p.x, p.z, 0) && inVox,
                `(${p.x.toFixed(1)},${p.z.toFixed(1)}) solid=${blockedByBuilding(p.x, p.z, 0)} inVox=${inVox}`);
            });
          }
        } finally {
          setVoxelLayer(`audit:${m.h}`, null, null);
        }
      }
    }
  }
  endRegion();

  // ==========================================================================
  // REGION 10: THIÊN LAO + KHOÁNG SƠN + CIVIL MINE
  // ==========================================================================
  beginRegion(10, 'Thiên Lao + Khoáng Sơn + Civil Mine');
  {
    const { JAIL, MINE, CELLS, ORES } = PRISON;
    const { CMINE, ORE_NODES, BOSS, CART } = JOBS;

    // 4 watchtowers
    for (const [i, [dx, dz]] of [[-1, -1], [1, -1], [-1, 1], [1, 1]].entries()) {
      const wx = JAIL.x + dx * (JAIL.w / 2 - 1.5), wz = JAIL.z + dz * (JAIL.d / 2 - 1.5);
      check(`Thiên Lao watchtower #${i + 1} solid & tall`,
        blockedByBuilding(wx, wz, 0) && (tallTopAt(wx, wz) ?? 0) >= 12.0, `(${wx},${wz})`);
    }
    // 4 cells: bars solid + doorway open + 4 beds solid
    CELLS.forEach((c, i) => {
      const barL = blockedByBuilding(c.x - 2.225, c.z + c.d / 2, 0);
      const barR = blockedByBuilding(c.x + 2.225, c.z + c.d / 2, 0);
      const doorHit = march(c.x, c.z + c.d / 2 - 1.0, c.x, c.z + c.d / 2 + 1.0, 0, 0.15);
      check(`Thiên Lao cell #${i + 1} bars solid & doorway open`, barL && barR && !doorHit,
        `barL=${barL} barR=${barR} doorHit=${!!doorHit}`);
      check(`Thiên Lao cell #${i + 1} bed solid`, blockedByBuilding(c.x - 2, c.z - 1.5, 0),
        `(${c.x - 2},${c.z - 1.5})`);
    });
    // Warden desk & law stele
    check('Thiên Lao warden desk solid', blockedByBuilding(JAIL.x, JAIL.z + JAIL.d / 2 - 5.2, 0));
    check('Thiên Lao law stele solid', blockedByBuilding(JAIL.x - 12, JAIL.z + JAIL.d / 2 - 5, 0));

    // Khoáng Sơn: overseer hut, minecart #1, 14 ore nodes (r=1.5)
    check('Khoáng Sơn overseer hut solid & tall',
      blockedByBuilding(MINE.x, MINE.z + MINE.d / 2 - 2.5, 0) && (tallTopAt(MINE.x, MINE.z + MINE.d / 2 - 2.5) ?? 0) >= 5.0);
    check('Khoáng Sơn minecart #1 solid',
      blockedByBuilding(MINE.x - 20, MINE.z + MINE.d / 2 - 12, 0));
    ORES.forEach((o, i) => {
      check(`Khoáng Sơn ore node #${i + 1} (r=1.5) solid & edge solid`,
        blockedByBuilding(o.x, o.z, 0) && blockedByBuilding(o.x + 1.25, o.z, 0) && (tallTopAt(o.x, o.z) ?? 0) >= 2.8,
        `(${o.x.toFixed(1)},${o.z.toFixed(1)})`);
    });

    // Civil Mine: boss hut, boss desk, pickaxe rack, ore pile, minecart #2, 10 ore nodes (r=1.54)
    check('Civil Mine boss hut solid & tall',
      blockedByBuilding(BOSS.x, BOSS.z + 1.2, 0) && (tallTopAt(BOSS.x, BOSS.z + 1.2) ?? 0) >= 4.8);
    check('Civil Mine boss desk solid', blockedByBuilding(BOSS.x - 3.8, BOSS.z - 0.4, 0));
    check('Civil Mine pickaxe rack solid', blockedByBuilding(BOSS.x + 4.6, BOSS.z, 0));
    check('Civil Mine ore pile solid', blockedByBuilding(BOSS.x - 7.2, BOSS.z + 2.25, 0));
    check('Civil Mine minecart #2 solid', blockedByBuilding(CART.x, CART.z, 0));
    ORE_NODES.forEach((o, i) => {
      check(`Civil Mine ore node #${i + 1} (r=1.54) solid & edge solid`,
        blockedByBuilding(o.x, o.z, 0) && blockedByBuilding(o.x + 1.28, o.z, 0) && (tallTopAt(o.x, o.z) ?? 0) >= 2.7,
        `(${o.x.toFixed(1)},${o.z.toFixed(1)})`);
    });
    check('Total ore nodes === 24 (14 prison + 10 civil)', ORES.length + ORE_NODES.length === 24);
    void CMINE;
  }
  endRegion();

  // ==========================================================================
  // REGION 11: ALL 10 FIXED ROOMS (interior.js) & ALL 15 SHOP TYPES + 'may' + HOMES + TEMPLES (interior-build.js)
  // ==========================================================================
  beginRegion(11, 'ALL 10 Fixed Rooms & ALL 15 Shop Types + may + Homes + Temples');
  {
    const check4WallsBlock = (label, r) => {
      const hw = r.w / 2, hd = r.d / 2, ox = r.origin.x, oz = r.origin.z;
      const hN = march(ox, oz - hd + 1.2, ox, oz - hd - 1.2, 0, 0.15);
      const hS = march(ox, oz + hd - 1.2, ox, oz + hd + 1.2, 0, 0.15);
      const hW = march(ox - hw + 1.2, oz, ox - hw - 1.2, oz, 0, 0.15);
      const hE = march(ox + hw - 1.2, oz, ox + hw + 1.2, oz, 0, 0.15);
      check(`${label}: ALL 4 perimeter walls block stepping outside`,
        !!hN && !!hS && !!hW && !!hE,
        `N=${!!hN} S=${!!hS} W=${!!hW} E=${!!hE}`);
    };

    // 1) ALL 10 Fixed Rooms (6 temples + 4 sky villas)
    check('Fixed rooms count === 10', WORLD.ROOMS.length === 10, `got ${WORLD.ROOMS.length}`);
    for (const r of WORLD.ROOMS) {
      check4WallsBlock(`Fixed room [${r.id}]`, r);
      const ox = r.origin.x, oz = r.origin.z, hd = r.d / 2;
      if (!String(r.kind || '').startsWith('villa')) {
        // Temple offering table full width solid (left / center / right!)
        const aw = Math.max(8, r.deities.length * 6.5 + 2), tw = aw * 0.55;
        const tz = oz - hd + 3.6 + 4.2;
        const lOk = blockedByBuilding(ox - tw / 2 + 0.3, tz, 0);
        const cOk = blockedByBuilding(ox, tz, 0);
        const rOk = blockedByBuilding(ox + tw / 2 - 0.3, tz, 0);
        check(`Temple [${r.id}] offering table full width solid (L/C/R, tw=${tw.toFixed(1)})`,
          lOk && cOk && rOk, `L=${lOk} C=${cOk} R=${rOk}`);
      } else if (r.kind === 'villa_daisanh') {
        const az = oz - hd + 3.4;
        const pOuter = platformTop(ox + 4.4, az, 0.5);
        const pInner = platformTop(ox + 2.5, az, 0.9);
        check('villa_daisanh 2-tier dais platform + screen & desk solid',
          Math.abs((pOuter ?? -1) - 0.4) < 0.05 && Math.abs((pInner ?? -1) - 0.8) < 0.05 &&
          blockedByBuilding(ox, az - 1.4, 0.8) && blockedByBuilding(ox, az + 0.2, 0.8),
          `pOuter=${pOuter} pInner=${pInner}`);
      } else if (r.kind === 'villa_thiendan') {
        const cz = oz - hd + 4.6;
        const pOuter = platformTop(ox + 2.1, cz, 0.4);
        const pInner = platformTop(ox + 1.2, cz, 0.7);
        check('villa_thiendan circular 2-tier dais platform & central burner solid',
          Math.abs((pOuter ?? -1) - 0.36) < 0.05 && Math.abs((pInner ?? -1) - 0.66) < 0.05 &&
          blockedByBuilding(ox, cz, 0.66),
          `pOuter=${pOuter} pInner=${pInner} center=${blockedByBuilding(ox, cz, 0.66)}`);
      }
    }

    // 2) ALL 15 Spawned Shop Types + 'may' (interior-build.js)
    const specs = ROOMS.roomSpecs();
    const shopsByType = new Map();
    for (const r of specs) {
      if (r.kind !== 'shop') continue;
      if (!shopsByType.has(r.type)) shopsByType.set(r.type, []);
      shopsByType.get(r.type).push(r);
    }
    check('Spawned shop types count === 15', shopsByType.size === 15, `got ${shopsByType.size}: ${[...shopsByType.keys()].join(',')}`);

    const seeded = (key) => {
      let h = 2166136261;
      for (let i = 0; i < key.length; i++) { h ^= key.charCodeAt(i); h = Math.imul(h, 16777619); }
      let a = h >>> 0;
      return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    };

    for (const [type, list] of shopsByType) {
      // Pick first room (for tuu, specifically find one with style < 2 so booth screens exist!)
      let chosen = list[0];
      if (type === 'tuu') {
        chosen = list.find((r) => {
          const rnd = seeded(`tuu|${r.key}`);
          const nj = 4 + Math.floor(rnd() * 3);
          for (let i = 0; i < nj; i++) { rnd(); rnd(); }
          for (let i = 0; i < 3; i++) { rnd(); rnd(); }
          // menuBoards consumes 2 + n rnds
          const n = Math.min(8, 5 + Math.floor(rnd() * 3));
          rnd();
          for (let k = 0; k < n; k++) rnd();
          return Math.floor(rnd() * 3) < 2;
        }) || list[0];
      }
      roomsB.prepare(chosen.key);
      check4WallsBlock(`Shop type [${type}] (${chosen.key})`, chosen);

      // Special per-shop structural collision audits
      const ox = chosen.origin.x, oz = chosen.origin.z, hw = chosen.w / 2, hd = chosen.d / 2;
      if (type === 'tuu') {
        // Booth screens solid along Z (NOT X!) + clay wine jars & porcelain jars solid
        const rnd = seeded(`tuu|${chosen.key}`);
        const nj = 4 + Math.floor(rnd() * 3);
        let jarsOk = true, badJar = '';
        for (let i = 0; i < nj; i++) {
          const jx = -hw + 1.0 + i * 0.78;
          rnd(); rnd();
          if (!blockedByBuilding(ox + jx, oz - hd + 1.25, 0)) { jarsOk = false; badJar = `clay jar #${i}`; }
        }
        for (let i = 0; i < 3; i++) {
          rnd(); rnd();
          const jx = hw - 1.0 - i * 0.85;
          if (!blockedByBuilding(ox + jx, oz - hd + 1.2, 0)) { jarsOk = false; badJar = `porcelain jar #${i}`; }
        }
        check(`Shop [tuu] (${chosen.key}) ${nj} clay jars + 3 porcelain jars solid`, jarsOk, badJar);
        // Check booth screens along Z (not X!)
        const zs = [-2.6, 0.9, 4.4].filter((z) => z < hd - 2.4);
        const scrZs = [...zs.map((z) => z - 1.75), zs[zs.length - 1] + 1.75];
        let scrOk = true, badScr = '';
        for (const sz of scrZs) {
          const alongZPlus = blockedByBuilding(ox - hw + 1.25, oz + sz + 0.75, 0);
          const alongZMinus = blockedByBuilding(ox - hw + 1.25, oz + sz - 0.75, 0);
          // Check outside screen along +X (0.85m east of screen x=-hw+1.25 -> should NOT be solid from screen rotated along Z!)
          const alongXOut = blockedByBuilding(ox - hw + 1.25 + 0.85, oz + sz, 0);
          if (!alongZPlus || !alongZMinus || alongXOut) {
            scrOk = false;
            badScr = `scr z=${sz.toFixed(2)}: z+=${alongZPlus} z-=${alongZMinus} x+0.85=${alongXOut}`;
            break;
          }
        }
        check(`Shop [tuu] (${chosen.key}) ${scrZs.length} booth screens solid along Z (not X!)`, scrOk, badScr);
      }
      if (type === 'loren') {
        // Minecart & signpost solid
        const z = hd - 2.9, sx = 2 * hw - 4.6;
        const cartOk = blockedByBuilding(ox - hw + 1.6 + sx, oz + z, 0);
        const postOk = blockedByBuilding(ox - hw + 2.8 + sx, oz + z + 1.2, 0);
        check(`Shop [loren] (${chosen.key}) minecart & signpost solid`, cartOk && postOk, `cart=${cartOk} signpost=${postOk}`);
      }
      if (type === 'tralau') {
        // Tea stove & porcelain water jar solid
        check(`Shop [tralau] (${chosen.key}) teaStove & jar solid`,
          blockedByBuilding(ox - 3.9, oz - hd + 2.4, 0) && blockedByBuilding(ox - 4.75, oz - hd + 2.4, 0));
      }
    }

    // 3) 'may' shop (5 fabric racks + rail solid + 4 walls) via real interior-build.js buildShop!
    {
      const sampleShop = specs.find((r) => r.kind === 'shop' && r.type === 'moc');
      const origType = sampleShop.type;
      sampleShop.type = 'may';
      roomsB.rebuild(sampleShop.key);
      if (!roomsB.isBuilt(sampleShop.key)) roomsB.prepare(sampleShop.key);
      try {
        check4WallsBlock(`Shop type [may] (${sampleShop.key})`, sampleShop);
        const ox = sampleShop.origin.x, oz = sampleShop.origin.z, hw = sampleShop.w / 2, hd = sampleShop.d / 2;
        let racksOk = true, badR = '';
        for (let k = 0; k < 5; k++) {
          const rx = ox - hw + 1.1, rz = oz - hd + 4 + k * 1.1;
          if (!blockedByBuilding(rx, rz, 0)) { racksOk = false; badR = `rack #${k + 1}`; break; }
        }
        const railStart = blockedByBuilding(ox - hw + 1.1, oz - hd + 3.4, 0);
        const railMid = blockedByBuilding(ox - hw + 1.1, oz - hd + 6.2, 0);
        const railEnd = blockedByBuilding(ox - hw + 1.1, oz - hd + 8.9, 0);
        check('Shop [may] 5 fabric racks + full rail solid', racksOk && railStart && railMid && railEnd,
          `racks=${racksOk}(${badR}) rail=${railStart}/${railMid}/${railEnd}`);
      } finally {
        sampleShop.type = origType;
        roomsB.rebuild(sampleShop.key);
      }
    }

    // 4) ALL 27 Homes (covering all 4 tiers: tieuxa, nhapho, tuhop, bietvien)
    const homeRooms = specs.filter((r) => r.kind === 'home');
    check('Dynamic homes count === 27', homeRooms.length === 27, `got ${homeRooms.length}`);
    for (const hr of homeRooms) {
      roomsB.prepare(hr.key);
      check4WallsBlock(`Home [${hr.key}] (${hr.listing.tier})`, hr);
      // Deed table solid
      check(`Home [${hr.key}] deed table solid`,
        blockedByBuilding(hr.origin.x + 2.4, hr.origin.z + hr.d / 2 - 1.0, 0));
    }

    // 5) ALL 21 Dynamic Temples
    const templeRooms = specs.filter((r) => r.kind === 'temple');
    check('Dynamic temples count === 21', templeRooms.length === 21, `got ${templeRooms.length}`);
    for (const tr of templeRooms) {
      roomsB.prepare(tr.key);
      check4WallsBlock(`Temple [${tr.key}]`, tr);
      const ox = tr.origin.x, oz = tr.origin.z, hd = tr.d / 2;
      check(`Temple [${tr.key}] altar & cauldron solid`,
        blockedByBuilding(ox, oz - hd + 2.2, 0) && blockedByBuilding(ox, oz - 3.5, 0));
    }
    void WORK;
  }
  endRegion();

  // ==========================================================================
  // FINAL SUMMARY REPORT
  // ==========================================================================
  const elapsed = ((performance.now() - tStart) / 1000).toFixed(2);
  console.log('\n============================================================================');
  console.log(`EXHAUSTIVE STATIC COLLISION AUDIT COMPLETE (${elapsed}s)`);
  console.log('============================================================================');
  console.log('Region | Name                                                         | Checked | Passed | Failed');
  console.log('-------+--------------------------------------------------------------+---------+--------+-------');
  let totC = 0, totP = 0, totF = 0;
  for (const r of REGIONS) {
    totC += r.checked; totP += r.passed; totF += r.failed;
    const nm = r.title.slice(0, 60).padEnd(60);
    console.log(`${String(r.num).padStart(6)} | ${nm} | ${String(r.checked).padStart(7)} | ${String(r.passed).padStart(6)} | ${String(r.failed).padStart(6)}`);
  }
  console.log('-------+--------------------------------------------------------------+---------+--------+-------');
  console.log(` TOTAL | ${'ALL 11 WORLD REGIONS'.padEnd(60)} | ${String(totC).padStart(7)} | ${String(totP).padStart(6)} | ${String(totF).padStart(6)}`);

  if (totF > 0) {
    console.log(`\nALL FAILING STRUCTURES (${totF}):`);
    for (const r of REGIONS) {
      if (!r.failures.length) continue;
      console.log(`\n--- Region ${r.num}: ${r.title} (${r.failures.length} failures) ---`);
      for (const f of r.failures) console.log(`  ✗ ${f}`);
    }
  } else {
    console.log('\nALL CHECKS PASSED WITH 0 FAILURES ACROSS ALL 11 WORLD REGIONS!');
  }
}

try {
  await main();
} catch (err) {
  failedCount++;
  console.error('\n[FATAL ERROR]', err?.stack || err);
} finally {
  process.exit(failedCount ? 1 : 0);
}
