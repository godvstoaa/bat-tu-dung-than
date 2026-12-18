// ============================================================================
//  KHUÔN VIÊN 3D — 16 biệt phủ mở rộng + 240 biệt thự (mansions.js) ở vành phủ Ngoại Thành + 9 tiên phủ Cửu Trọng Thiên.
//   · Va chạm nền đăng ký ngay; va chạm sàn/thang/lan can nhiều tầng đăng ký động qua registerEstateFloors(m) khi vào phủ.
//   · Bản xa gộp 1 mesh; bản chi tiết dựng lười chia khung theo khoảng cách.
//   · Vào trong Chính Đường / Đông-Tây Sương / Nhà Khách / Vọng Lâu (Tháp) / Biệt Thự:
//     ẩn vỏ ngoài tòa đang đứng, hiện nội thất đa tầng chuẩn kiến trúc (estate-interior.js: cắt vách phía camera,
//     cầu thang bộ đi lên được, Cổng dịch chuyển tầng Blender) + 36 món nội thất tương tác/thay thế (estate-props.js).
//   · Tương tác ngoài trời theo cao độ thật (floorY + floorTol): cổng, bàn bản vẽ kiến trúc, cổng dịch chuyển mọi tầng,
//     tất cả đồ đạc nội thất 12 chủng loại, đình thưởng trà, mặt nước Minh Đường và đèn sân vườn bật/tắt.
// ============================================================================
import * as THREE from 'three';
import { tx, registerCanvasRedraw } from './i18n.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import * as MD from './models.js';
import * as AK from './archkit.js';
import * as AS from './archkit-style.js';
import { estates, mansionSolids, toLocal, hallAtLocal, mansionNpcs, waterParts, mansionAt, estateLecternPos } from './mansions.js';
import { estateLevelAt, levelPoint, SLOT_TYPES } from './estate-levels.js';
import { registerEstateFloors, registerEstatePropsPhysics } from './estate-level-physics.js';
import { ESTATE_PROP_ACTIONS, ESTATE_REMOVED, estateSlotChoice, resolveSlotKind } from './estate-decor.js';
import { addSolidOBB, addPlatform, setRoomSolids, clearRoomSolids, addTall, setRoomSolids3, clearRoomSolids3, setVoxelLayer } from './obstacles.js';
import { registerTien } from './tienphu/register.js';
import { buildTienJob, evictArchCache } from './tienphu/estate3d.js';
import { evictBigTrees } from './tienphu/bigtrees.js';
import { voxelJob } from './tienphu/voxel.js';
import { FH, LEVELS } from './tienphu/tower.js';
import { FLOOR_THEMES } from './tienphu/styles.js';
import { decodeOpts } from './tienphu/custom.js';
import { addLight, LIGHTS } from './lights.js';
import { placeModel, loadModel, dropInstances, warmObject } from './assets.js';
import { setOpenSpots } from './rooms.js';
import { makeZoneCtx, furnishZone } from './interior-build.js';
import { estatePiece, NEAR_LOD, releasePieces } from './archcity/estatekit.js';
import { makeEstateInterior } from './archcity/estate-interior.js';
import { makeEstateProps } from './archcity/estate-props.js';
import { IOS } from './lean.js';
import { startTexIdle, texIdleTick } from './tex-idle.js';
import { hotCrumb, crumb } from './crashlog.js';
import { addEstateGrounds } from './archcity/estate-gardens.js';
import { estateFence, estateTrees, hedgeRow, rockery as ekRockery, prefetchTrees } from './archcity/estate-dress.js';
import { registerSeatGroup, registerBench, clearScope } from './seating.js';

const VAR = (m) => (m.k ?? m.h) % 3;
const NEAR = IOS ? { phu: 170, villa: 75 } : { phu: 240, villa: 110 };
const FAR = IOS ? { phu: 230, villa: 105 } : { phu: 330, villa: 150 };
const MAX = IOS ? { phu: 1, villa: 3 } : { phu: 3, villa: 8 };
const T_NEAR = IOS ? 470 : 640, T_FAR = IOS ? 600 : 780, T_MAX = IOS ? 1 : 2;
const nearOf = (m) => (m.heaven ? T_NEAR : NEAR[m.kind]);
const farOf = (m) => (m.heaven ? T_FAR : FAR[m.kind]);
const maxOf = (m) => (m.heaven ? T_MAX : MAX[m.kind]);

let sharedFixtures = null;
let fixturesPromise = null;
function ensureFixtures() {
  if (sharedFixtures) return Promise.resolve(sharedFixtures);
  if (!fixturesPromise) {
    fixturesPromise = loadModel('estate-fixtures')
      .then((gltf) => { sharedFixtures = gltf?.scene || null; return sharedFixtures; })
      .catch(() => null);
  }
  return fixturesPromise;
}

function registerPavilionBenches(m) {
  const pavs = m.layout?.pavs;
  if (!pavs?.length) return;
  const scope = `estate:${m.h}`;
  const ryM = m.ry || 0;
  let bi = 0;
  const addB = (pv, bx, bz, localFacing, w, cy = 0.5, standOffset = 0.75) => {
    const width = Math.min(3.4, Math.max(1.36, w));
    const capacity = Math.max(2, Math.min(4, Math.floor(width / 0.68)));
    const p = m.toWorld(pv.x + bx, pv.z + bz);
    registerBench({
      id: `est:${m.h}:pav_${bi++}`,
      label: 'Ghế đình',
      pose: 'bench',
      scope,
      cx: p.x,
      cy,
      cz: p.z,
      facing: localFacing + ryM,
      width,
      capacity,
      seatY: 0.46,
      standOffset,
    });
  };
  for (const pv of pavs) {
    const st = m.style;
    if (st === 'cungdinh' || st === 'giangnam' || st === 'hanok') {
      const n = pv.octa ? 8 : 4;
      const a0 = Math.min(2.7, Math.min(pv.w, pv.d) / 2 - 0.8);
      const R = a0 / Math.cos(Math.PI / n);
      const vert = (k) => [Math.cos((2 * Math.PI * k) / n + Math.PI / n) * R, Math.sin((2 * Math.PI * k) / n + Math.PI / n) * R];
      for (let k = 0; k < n; k++) {
        const [ax, az] = vert((k + n - 1) % n), [cx, cz] = vert(k);
        const mx = (ax + cx) / 2, mz = (az + cz) / 2;
        if (mz > a0 * 0.7 && Math.abs(mx) < a0 * 0.75) continue;
        const L = Math.hypot(cx - ax, cz - az);
        addB(pv, mx, mz, Math.atan2(-mx, -mz), L - 0.55, 0.5, 0.75);
      }
    } else if (st === 'nhatban') {
      const a = Math.min(pv.w, pv.d) / 2 - 1.05;
      const L = a * 1.35, lx0 = a - L / 2 - 0.15, lz0 = a - 0.32;
      for (let k = 0; k < 4; k++) {
        const rot = (k * Math.PI) / 2, c = Math.cos(rot), s = Math.sin(rot);
        addB(pv, c * lx0 + s * lz0, -s * lx0 + c * lz0, Math.PI + rot, L - 0.4, 0.5, 0.75);
      }
    } else if (st === 'bali') {
      const a = Math.min(pv.w, pv.d) / 2 - 0.95;
      for (const s of [-1, 1]) addB(pv, s * (a - 0.35), 0, -s * Math.PI / 2, 2 * a - 1.1, 0.5, 0.80);
    } else if (st === 'kinh') {
      addB(pv, -0.7, pv.w / 2 - 2.3, 0, 2.2, 0.5, 0.80);
    } else if (st === 'toigian') {
      addB(pv, 0.4, -pv.w / 2 + 0.7, 0, 2.8, 0.5, 0.80);
    } else if (st === 'nhietdoi') {
      addB(pv, 0, -0.6, 0, 2.1, 0.5, 1.25);
    } else if (st === 'mughal') {
      const ba = Math.min(pv.w, pv.d) / 2 - 0.15;
      const a = Math.max(3.2, ba - 0.15), ap = a * 0.74, r = ap / Math.cos(Math.PI / 8);
      const vs = Array.from({ length: 8 }, (_, k) => [Math.cos(Math.PI / 2 + Math.PI / 8 + (2 * Math.PI * k) / 8) * r, Math.sin(Math.PI / 2 + Math.PI / 8 + (2 * Math.PI * k) / 8) * r]).reverse();
      for (let i = 0; i < 8; i++) {
        const [ax, az] = vs[i], [cx, cz] = vs[(i + 1) % 8];
        const mx = (ax + cx) / 2, mz = (az + cz) / 2;
        if (mz > ap * 0.9) continue;
        const L = Math.hypot(cx - ax, cz - az);
        addB(pv, mx, mz, Math.atan2(-mx, -mz), L - 0.45, 0.8, 0.75);
      }
    }
  }
}

/** Dựng hệ khuôn viên vào group (gọi một lần lúc nạp). provider(key) → { mode, owner, items, couplet, opts, slotKinds } (main.js) */
export function createMansions(grp, { provider = () => null, citizens = null } = {}) {
  const list = estates();
  for (const m of list) {
    if (m.heaven) { registerTien(m); continue; }
    const { outdoorObbs, plats, exact3, talls } = mansionSolids(m);
    for (const o of outdoorObbs) addSolidOBB(o.x, o.z, o.hw, o.hd, o.ry);
    for (const p of plats) addPlatform(p.x, p.z, p.w, p.d, p.ry, p.top);
    setRoomSolids3(`est_base_${m.h}`, exact3, true);
    for (const t of talls) addTall(t.x, t.z, t.hw, t.hd, t.ry, t.top);
  }
  const towerBox = (m) => { if (!m.tp) return []; const sp = m.tp.tower.spec; return [{ x: m.tp.tower.x, z: m.tp.tower.z, w: sp.floors[0].a * 2, d: sp.floors[0].a * 2, ry: 0, plinth: sp.podium.y, h: sp.height - sp.podium.y - 6 }]; };
  const geos = AK.farProxyGeometry(list.map((m) => ({ x: m.x, z: m.z, ry: m.ry, walls: m.walls, halls: [...m.layout.buildings.map((b) => ({ ...b, h: b.h })), ...m.layout.pavs.map((p) => ({ ...p, ry: 0, plinth: 0.5 })), ...(m.layout.towers || []).map((t) => ({ ...t, w: t.w * 0.48, d: t.d * 0.48, ry: 0, plinth: 0.54, h: t.h - 6 })), ...towerBox(m)], body: m.S.wall, roofCol: m.S.roofCol, fenceCol: m.S.fence === 'hedge' ? '#3f6b3a' : m.S.fence === 'redwall' || m.S.fence === 'redstone' ? '#9a3b2a' : '#ddd5c4' })));
  const hideTex = new THREE.DataTexture(new Uint8Array(Math.max(1, list.length) * 4), Math.max(1, list.length), 1); hideTex.needsUpdate = true;
  const farMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, flatShading: true });
  farMat.onBeforeCompile = (sh) => {
    sh.uniforms.uHide = { value: hideTex }; sh.uniforms.uN = { value: Math.max(1, list.length) };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
attribute float aEst; uniform sampler2D uHide; uniform float uN;`)
      .replace('#include <project_vertex>', `#include <project_vertex>
if (texture2D(uHide, vec2((aEst + 0.5) / uN, 0.5)).r > 0.5) gl_Position = vec4(0.0, 0.0, 2.0, 1.0);`);
  };
  farMat.customProgramCacheKey = () => 'estate-far-hide';
  const setHidden = (m, on) => { const i = list.indexOf(m); if (i < 0) return; hideTex.image.data[i * 4] = on ? 255 : 0; hideTex.needsUpdate = true; };
  const far = new THREE.Mesh(mergeGeometries(geos, false), farMat);
  geos.forEach((g) => g.dispose());
  far.receiveShadow = true; grp.add(far);
  const gateSpot = (m) => ({ id: 'gate', kind: 'home', name: `Cổng ${m.name}`, verb: `${m.name} · xem giấy tờ`, x: m.gate.x, z: m.gate.z, r: m.kind === 'phu' ? 2.2 : 1.6, floorY: 0, floorTol: 2.4 });
  for (const m of list) setOpenSpots(`est:${m.h}`, [gateSpot(m)]);

  const built = new Map(); // h → rec
  const byH = new Map(list.map((m) => [m.h, m]));
  let activePhysH = -1;
  let activePhysDispose = null;
  let tienCooldownFrames = 0;

  function computeSuppressedSlots(m, items) {
    const suppressed = new Set();
    if (!m?.layout?.levels || !items?.length) return suppressed;
    for (const lv of m.layout.levels) {
      for (const f of lv.floors) {
        const placed = items.filter((it) => (it.k || 0) === f.k);
        if (!placed.length) continue;
        for (const sl of f.slots) {
          if (placed.some((it) => Math.hypot((it.x || 0) - sl.x, (it.z || 0) - sl.z) < 0.95)) suppressed.add(sl.index);
        }
      }
    }
    return suppressed;
  }
  function propOptsOf(m, infoOverride = null, suppressedOverride = null) {
    const info = infoOverride || provider(`est:${m.h}`) || { opts: '', slotKinds: null, items: [] };
    return {
      opts: info.opts || '',
      slotKinds: info.slotKinds || null,
      suppressed: suppressedOverride || computeSuppressedSlots(m, info.items || []),
    };
  }
  function syncEstatePhysics(here) {
    const wantH = here && !here.heaven && here.layout?.levels ? here.h : -1;
    if (activePhysH !== wantH) {
      if (activePhysDispose) { activePhysDispose(); activePhysDispose = null; }
      activePhysH = wantH;
      if (wantH >= 0) activePhysDispose = registerEstateFloors(here, propOptsOf(here));
    }
  }

  function buildTien(m) {
    const info = provider(`est:${m.h}`) || { mode: 'sale', items: [] };
    const opts = info.opts ? decodeOpts(info.opts) : null;
    const used = new Set((info.items || []).map((it) => it.k || 0)), empty = new Set(m.zones.filter((z) => z.kind === 'hall' && !z.tower && !used.has(z.k)).map((z) => z.k));
    const rec = { m, g: null, halls: [], lights: [], furn: null, tien: true, job: buildTienJob(m, opts, empty), vox: null, optsKey: info.opts || '', zoneSig: [...empty].join(','), floorK: -1 };
    built.set(m.h, rec);
    return rec;
  }
  function lazyProps(ps) {
    let v = false;
    Object.defineProperty(ps.group, 'visible', { configurable: true, get: () => v, set: (x) => { v = x; if (x && !ps.lazyBuilt) { ps.lazyBuilt = true; crumb(`nạp đồ ${ps.group.name}: ${ps.size} món`, true); ps.build(grp); } } });
  }
  function voxBatches(roots, n) {
    const parts = []; for (const r of roots) { r.updateWorldMatrix(true, false); for (const c of r.children) { let t = 0; c.traverse((o) => { if (o.geometry) t += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position?.count || 0) * (o.isInstancedMesh ? o.count : 1); }); parts.push([c, t]); } }
    parts.sort((a, b) => b[1] - a[1]);
    const bins = Array.from({ length: Math.min(n, parts.length) || 1 }, () => ({ list: [], t: 0 }));
    for (const [c, t] of parts) { const b = bins.reduce((x, y) => (y.t < x.t ? y : x)); b.list.push(c); b.t += t; }
    return bins.map((b) => b.list).filter((l) => l.length);
  }
  let tienTick = 0;
  function stepTien(rec, budgetMs) {
    const t0 = performance.now();
    while (rec.job && performance.now() - t0 < budgetMs) {
      const r = rec.job.next();
      if (r.done) {
        rec.job = null; const out = r.value; crumb(`tiên phủ ${rec.m.h}: khung xong`, true);
        rec.g = out.g; rec.halls = out.halls; rec.tower = out.tower; rec.hallsWhole = out.hallsWhole;
        rec.flora = out.flora; rec.props = out.props;
        if (rec.props) { rec.props.outdoor.build(grp); for (const ps of rec.props.halls) { ps.group.visible = false; if (IOS) lazyProps(ps); else ps.build(grp); } rec.props.floors.forEach((ps) => { if (!ps) return; ps.group.visible = false; if (IOS) lazyProps(ps); else ps.build(grp); }); }
        if (IOS) { const show = () => { if (built.get(rec.m.h) !== rec) return; setHidden(rec.m, true); grp.add(rec.g); crumb(`tiên phủ ${rec.m.h}: vào cảnh`, true); }; setTimeout(() => { if (built.get(rec.m.h) !== rec) return; crumb(`tiên phủ ${rec.m.h}: làm nóng`, true); warmObject(rec.g).then(show, show); }, 1500); } else { setHidden(rec.m, true); grp.add(rec.g); }
        const m = rec.m, main = m.layout.buildings[0];
        for (const [x, y, z] of [[-6, 5, m.D / 2 + 3], [6, 5, m.D / 2 + 3], [main.x + Math.sin(main.ry || 0) * (main.d / 2 + 6), 4, main.z + Math.cos(main.ry || 0) * (main.d / 2 + 6)], [m.tp.tower.x, m.tp.tower.spec.podium.y + 4, m.tp.tower.z + m.tp.tower.spec.podium.a + 2]]) { const p = m.toWorld(x, z); rec.lights.push(addLight(p.x, y, p.z, { color: '#ffb35c', power: 1 })); }
        const sign = signMesh(m.name, false); sign.position.set(0, 8.5, m.D / 2 + 1.2); rec.g.add(sign);
        crumb(`tiên phủ ${rec.m.h}: đồ GLB + gắn cảnh`, true); furnish(rec); crumb(`tiên phủ ${rec.m.h}: bày nội thất xong`, true);
        const sp = m.tp.tower.spec, tx = m.tp.tower.x, tz = m.tp.tower.z;
        rec.vox = { out: {}, job: null, at: performance.now() + (IOS ? 3000 : 0) };
        rec.vox.opts = { skip2D: (x, z) => { const l = toLocal(m, x, z); return Math.abs(l.x - tx) < sp.podium.a + 1 && Math.abs(l.z - tz) < sp.podium.a + sp.podium.run + 1; } };
        rec.vox.batches = IOS ? voxBatches(out.solidRoots, 6) : [out.solidRoots]; rec.vox.bi = 0; rec.vox.keys = [];
        rec.vox.job = voxelJob(rec.vox.batches[0], rec.vox.out, rec.vox.opts);
      }
    }
    while (!rec.job && rec.vox?.job && performance.now() >= rec.vox.at && performance.now() - t0 < budgetMs) {
      const r = rec.vox.job.next();
      if (r.done && rec.vox.bi < rec.vox.batches.length - 1) {
        const key = `vox:${rec.m.h}:${rec.vox.bi}`; rec.vox.keys.push(key); setVoxelLayer(key, rec.vox.out.cells3, rec.vox.out.cells2);
        crumb(`tiên phủ ${rec.m.h}: khối va chạm lượt ${rec.vox.bi + 1}/${rec.vox.batches.length}`, true);
        rec.vox.bi++; rec.vox.out = {}; rec.vox.job = voxelJob(rec.vox.batches[rec.vox.bi], rec.vox.out, rec.vox.opts); rec.vox.at = performance.now() + 500; break;
      }
      if (r.done) { crumb(`tiên phủ ${rec.m.h}: khối va chạm xong`, true); rec.vox.job = null; rec.vox.stats = setVoxelLayer(`vox:${rec.m.h}`, rec.vox.out.cells3, rec.vox.out.cells2); rec.vox.dbg = globalThis.__voxDebug ? rec.vox.out : null; rec.vox.out = null; }
    }
  }

  function build(m) {
    crumb(`dựng ${m.kind} ${m.h} (${m.style})`, true);
    if (m.heaven) return buildTien(m);
    ensureFixtures();
    const g = new THREE.Group(); g.name = `est:${m.h}`;
    const rec = {
      m, g, halls: [], lights: [], furn: null, lods: [], trees: null, lodNear: null,
      job: null, pieces: [], shells: new Map(), levelViews: new Map(),
      activeHit: null, suppressedSlots: new Set(),
    };
    rec.job = buildGen(m, rec);
    built.set(m.h, rec);
    return rec;
  }
  function stepJob(rec, budgetMs) {
    const t0 = performance.now();
    while (rec.job && performance.now() - t0 < budgetMs) { const r = rec.job.next(); if (r.done) rec.job = null; }
  }
  function* buildGen(m, rec) {
    const g = rec.g;
    g.position.set(m.x, 0, m.z); g.rotation.y = m.ry;
    const S = m.S, L = m.layout, villa = m.kind === 'villa';
    const base = new THREE.Group(); g.add(base);
    const halls = rec.halls, lods = rec.lods;
    const EK = !globalThis.__noEstateKit;
    const ekPut = (pc, x, z, ry = 0, z0 = 0, trackId = null) => {
      rec.pieces.push(pc.key);
      const bg = new THREE.Group(); bg.userData.dynamic = true; bg.position.set(x, 0, z + z0); bg.rotation.y = ry; bg.add(pc.base);
      const sg = new THREE.Group(); sg.userData.dynamic = true; sg.position.copy(bg.position); sg.rotation.y = ry; sg.add(pc.shell);
      if (pc.shellMid) { pc.shellMid.visible = false; sg.add(pc.shellMid); lods.push({ near: pc.shell, mid: pc.shellMid, x, z: z + z0, nd: villa ? 35 : NEAR_LOD, id: trackId }); }
      g.add(bg, sg);
      if (trackId) rec.shells.set(trackId, { bg, sg });
      return sg;
    };
    for (let i = 0; i < L.buildings.length; i++) {
      const b = L.buildings[i];
      const pc = EK && estatePiece(m.style, S, 'hall', { id: b.id, w: b.w, d: b.d, h: b.h, floors: b.floors, plinth: b.plinth, back: !!b.back }, { villa, variant: villa ? VAR(m) : 0 });
      if (pc) {
        const sg = ekPut(pc, b.x, b.z, b.ry, 0, b.id);
        MD.ownMaterials(sg); for (const mt of sg.userData.fadeMats) mt.transparent = false;
        halls.push({ zone: m.zones[i], id: b.id, g: sg, mats: sg.userData.fadeMats, op: 1 });
        yield; continue;
      }
      const { base: bb, shell } = AS.styledBuilding(S, b, { villa });
      bb.position.set(b.x, 0, b.z); bb.rotation.y = b.ry; base.add(bb);
      const sg = new THREE.Group(); sg.position.set(b.x, 0, b.z); sg.rotation.y = b.ry; sg.add(shell);
      MD.mergeStatic(sg); MD.ownMaterials(sg); g.add(sg);
      rec.shells.set(b.id, { bg: bb, sg });
      halls.push({ zone: m.zones[i], id: b.id, g: sg, mats: sg.userData.fadeMats, op: 1 });
      yield;
    }
    for (const pv of L.pavs) {
      const pc = EK && estatePiece(m.style, S, 'pav', { w: pv.w, d: pv.d, h: pv.h, octa: !!pv.octa });
      if (pc) { ekPut(pc, pv.x, pv.z); yield; continue; }
      const { base: b, shell } = AS.styledPavilion(S, pv); for (const o of [b, shell]) { o.position.set(pv.x, 0, pv.z); base.add(o); }
      yield;
    }
    for (const tw of L.towers || []) {
      const pc = EK && estatePiece(m.style, S, 'tower', { w: tw.w, d: tw.d, h: tw.h });
      if (pc) { ekPut(pc, tw.x, tw.z, 0, 0, tw.id); yield; continue; }
      const sg = new THREE.Group(); sg.position.set(tw.x, 0, tw.z); sg.add(AS.styledTower(S, tw)); g.add(sg);
      rec.shells.set(tw.id, { bg: sg, sg });
      yield;
    }
    if (EK && S.fence !== 'hedge') base.add(estateFence(S, m.walls, { villa })); else if (!EK) base.add(AS.styledFence(S, m.walls));
    yield;
    { const pc = EK && estatePiece(m.style, S, 'gate', { w: L.gate.w, villa, d: 0 }, { villa, variant: villa ? VAR(m) : 0 });
      if (pc) ekPut(pc, 0, m.D / 2); else base.add(AS.styledGate(S, { w: L.gate.w, villa, d: m.D / 2 })); }
    yield;
    const main = L.buildings[0];
    rec.grounds = addEstateGrounds(g, m, { waterParts, apron: false });
    yield;
    const hedgeMound = [];
    if (!EK) base.add(AS.mound(L.mound, L.mound.kind));
    else if (L.mound.kind === 'rock') g.add(ekRockery(L.mound, m.h + 3));
    else if (L.mound.kind === 'hedge') for (let x = -L.mound.w / 2 + 0.9; x <= L.mound.w / 2 - 0.9; x += 1.6) hedgeMound.push({ kind: 'hedge', x: L.mound.x + x, z: L.mound.z });
    yield;
    let trees = null;
    if (EK) trees = estateTrees(g, [...L.trees, ...hedgeMound, ...(S.fence === 'hedge' ? hedgeRow(m.walls) : [])], { villa });
    else { let seed = m.h * 31 + 7; for (const t of L.trees) { const o = AS.styledTree(t.kind, seed++, villa ? 0.8 : 1); o.position.set(t.x, 0, t.z); o.rotation.y = seed; base.add(o); } }
    yield;
    MD.mergeStatic(base);
    yield;
    if (!villa && S.fam === 'asian') for (const sx of [-1, 1]) placeModel(g, 'bq_lion', { fit: { height: 2.4 }, at: { x: sx * (L.gate.w / 2 + 2.4), y: 0, z: m.D / 2 + 2.4, ry: 0 } }).catch(() => null);
    const sign = signMesh(m.name, villa); sign.position.set(0, villa ? 2.6 : S.fam === 'asian' ? 5.3 : 5.4, m.D / 2 + (villa ? 0.3 : S.fam === 'asian' ? 0.15 : 0.4)); g.add(sign);
    const lights = rec.lights;
    const lp = villa ? [[0, 2.6, m.D / 2]] : [[-L.gate.w / 2, 4, m.D / 2 + 1], [L.gate.w / 2, 4, m.D / 2 + 1], [0, 3.5, main.z + main.d / 2 + 4]];
    for (const [x, y, z] of lp) { const p = m.toWorld(x, z); lights.push(addLight(p.x, y, p.z, { color: '#ffa04a', power: villa ? 0.7 : 1 })); }
    rec.trees = trees;
    yield;
    furnish(rec, true);
    const show = () => { if (built.get(m.h)?.g !== g) return; grp.add(g); setHidden(m, true); };
    warmObject(g).then(show, show);
  }

  function ensureLevelView(rec, lv) {
    let view = rec.levelViews.get(lv.id);
    if (!view) {
      view = {
        lv,
        hasFixtures: !!sharedFixtures,
        interior: makeEstateInterior(rec.g, rec.m, lv, sharedFixtures),
        props: makeEstateProps(rec.g, rec.m, lv),
      };
      rec.levelViews.set(lv.id, view);
    } else if (!view.hasFixtures && sharedFixtures) {
      view.interior?.dispose?.();
      view.interior = makeEstateInterior(rec.g, rec.m, lv, sharedFixtures);
      view.hasFixtures = true;
    }
    return view;
  }

  function disposeLevelViews(rec) {
    if (!rec.levelViews) return;
    for (const view of rec.levelViews.values()) {
      view.interior?.dispose?.();
      view.props?.dispose?.();
    }
    rec.levelViews.clear();
  }

  function dispose(h) {
    const rec = built.get(h); if (!rec) return;
    if (IOS && rec.tien) tienCooldownFrames = Math.max(tienCooldownFrames, 30);
    setHidden(rec.m, false);
    disposeLevelViews(rec);
    clearScope(rec.tien ? `tienphu:${h}` : `estate:${h}`);
    if (rec.tien) clearScope(`tienphu_furn:${h}`);
    if (rec.tien) { setVoxelLayer(`vox:${h}`, new Map(), new Set()); for (const k of rec.vox?.keys || []) setVoxelLayer(k, new Map(), new Set()); if (!rec.g) { built.delete(h); return; } }
    unfurnish(rec);
    rec.grounds?.dispose();
    setOpenSpots(`est:${h}`, [gateSpot(rec.m)]);
    if (rec.props) for (const ps of [rec.props.outdoor, ...rec.props.halls, ...rec.props.floors]) if (ps) { dropInstances(ps.group); grp.remove(ps.group); }
    grp.remove(rec.g);
    if (rec.pieces?.length) { releasePieces(rec.pieces); rec.pieces = []; }
    rec.g.traverse((o) => { if (!o.isMesh || o.userData.ek) return; for (let p = o.parent; p; p = p.parent) if (p.userData.shared) return; if (o.isInstancedMesh) o.dispose(); else o.geometry?.dispose?.(); });
    for (const hl of rec.halls) for (const mt of hl.mats || []) mt.dispose();
    for (const L of rec.lights) { const i = LIGHTS.indexOf(L); if (i >= 0) LIGHTS.splice(i, 1); }
    if (IOS) freeTienGpu(rec.g, rec.tien); // §24: biệt phủ / biệt thự phố cũng giải phóng GPU khi gỡ (trước chỉ tiên phủ)
    built.delete(h);
  }
  // iOS (docs/IOS-DICH-CHUYEN-MANIFEST.md §18): nhật ký 2026-11-23 19:34 — phủ 285 → phủ 287 thì chết; texture GPU 242 → 285 → 319 → 345 không
  // bao giờ giảm vì vật liệu canvas (tienphu/mats.js) và khuôn cây cổ thụ (tienphu/bigtrees.js: 1024² + impostor 1536×512) nằm trong bộ nhớ đệm
  // mô-đun → rời phủ không ai gọi texture.dispose(). Gỡ phủ: giải phóng GPU mọi texture / hình của phủ mà cảnh còn lại không dùng. Bộ nhớ đệm
  // vẫn giữ đối tượng → quay lại phủ, three tự đẩy lên GPU lại (không đổi hình, chỉ tốn một lần nạp).
  function freeTienGpu(g, tien = true) {
    let root = grp; while (root.parent) root = root.parent;
    const live = new Set();
    root.traverse((o) => { if (o.geometry) live.add(o.geometry); for (const m of [].concat(o.material || [])) { live.add(m); for (const k in m) { const t = m[k]; if (t && t.isTexture) live.add(t); } } });
    const tex = new Set(), geo = new Set();
    g.traverse((o) => { if (o.geometry && !live.has(o.geometry)) geo.add(o.geometry); for (const m of [].concat(o.material || [])) if (!live.has(m)) for (const k in m) { const t = m[k]; if (t && t.isTexture && !live.has(t)) tex.add(t); } });
    if (!tien) {
      // §24: biệt phủ / biệt thự PHỐ — chỉ texture còn nạp lại được (canvas, KTX2 giữ dữ liệu nén). Texture GLB đã nhả ảnh CPU (assets.freeCpu)
      // và hình học (lean.js đọc ngược từ bộ đệm GPU) dựng lại sau dispose sẽ ra đen / rỗng → không đụng; kit dùng chung vẫn giữ.
      let n = 0; for (const t of tex) if (!t.userData?.cpuFreed && (t.image || t.mipmaps?.length)) { t.dispose(); n++; }
      crumb(`gỡ biệt phủ: giải phóng ${n} texture`); return;
    }
    for (const t of tex) t.dispose();
    for (const ge of geo) ge.dispose();
    // §20: bộ nhớ đệm CPU theo phong cách (công trình kiến trúc, khuôn cây cổ thụ) — 3 phủ khác phong cách giữ thêm ~160 MB heap mãi
    const na = evictArchCache(live), nb = evictBigTrees(live);
    crumb(`gỡ phủ: giải phóng ${tex.size} texture, ${geo.size} hình, đuổi ${na} công trình, ${nb} khuôn cây`, true);
  }
  function unfurnish(rec) {
    clearScope(rec.tien ? `tienphu_furn:${rec.m.h}` : `estate:${rec.m.h}`);
    const f = rec.furn; if (!f) return;
    for (const c of f.ctxs) { rec.g.remove(c.g); for (const o of c.own) o.dispose?.(); for (const L of c.lightRefs || []) { const i = LIGHTS.indexOf(L); if (i >= 0) LIGHTS.splice(i, 1); } }
    clearRoomSolids(`estdo:${rec.m.h}`); clearRoomSolids3(`estdo3:${rec.m.h}`);
    for (const n of f.npcs || []) citizens?.remove?.(n.id);
    rec.furn = null;
  }
  function furnish(rec, fromJob = false) {
    if (rec.job && !fromJob) return;
    unfurnish(rec);
    const { m } = rec, info = provider(`est:${m.h}`) || { mode: 'sale', items: [] };
    const items = info.items || [];
    if (rec.tien && !rec.g) return;
    const ctxs = [], solids = [], solids3 = [], useSpots = [];
    for (const z of m.zones) {
      const mine = items.filter((it) => (it.k || 0) === z.k);
      if (!mine.length && !(z.main && info.mode === 'own')) continue;
      const c = m.toWorld(z.x, z.z);
      const ctx = makeZoneCtx(rec.g, { key: `est:${m.h}`, zoneIdx: z.k, seatScope: m.heaven ? `tienphu_furn:${m.h}` : `estate:${m.h}`, local: { x: z.x, z: z.z, ry: z.ry }, world: { x: c.x, z: c.z, ry: z.ry + m.ry }, y: z.kind === 'hall' ? z.plinth : 0, w: z.w, d: z.d, h: z.h || 4, yard: z.kind === 'yard' });
      furnishZone(ctx, mine, { mode: info.mode, couplet: info.couplet || 0, deed: z.main });
      for (const sp of ctx.spots) {
        if (z.kind === 'hall') { sp.floorY = z.plinth ?? 0; sp.floorTol = 1.55; }
      }
      ctxs.push(ctx); useSpots.push(...ctx.spots);
      if (z.kind === 'hall' || z.tower || z.level > 0) {
        const y0 = z.plinth ?? 0;
        for (const o of ctx.solids) solids3.push({ ...o, y0, y1: y0 + 2.2 });
      } else solids.push(...ctx.solids);
    }
    setRoomSolids(`estdo:${m.h}`, solids);
    setRoomSolids3(`estdo3:${m.h}`, solids3, true);
    const extra = [];
    if (m.tp) {
      const sp = m.tp.tower.spec, p = m.toWorld(m.tp.tower.x + sp.pad.x, m.tp.tower.z + sp.pad.z);
      extra.push({ id: 'lift', kind: 'lift', name: 'Thang phép', verb: 'Thang phép · chọn tầng', x: p.x, z: p.z, r: 1.6, h: m.h, floorY: 0, floorTol: 70 });
      if (info.mode === 'own') { const main = m.layout.buildings[0], q = m.toWorld(main.x + Math.sin(main.ry || 0) * (main.d / 2 + 6) - 8 * Math.cos(main.ry || 0), main.z + Math.cos(main.ry || 0) * (main.d / 2 + 6) + 8 * Math.sin(main.ry || 0)); extra.push({ id: 'custom', kind: 'tpcustom', name: 'Sổ tuỳ biến phủ', verb: 'Tuỳ biến tiên phủ', x: q.x, z: q.z, r: 2, h: m.h }); }
    } else if (m.layout.levels) {
      // Nhường vị trí đồ chuẩn nếu trùng với món bài trí tự mua của chủ nhà trong cùng tầng
      const suppressed = computeSuppressedSlots(m, items);
      rec.suppressedSlots = suppressed;
      if (activePhysH === m.h) registerEstatePropsPhysics(m, propOptsOf(m, info, suppressed));

      // 1. Bàn Bản Vẽ Kiến Trúc trong tiền sân
      const lec = rec.grounds?.lectern || estateLecternPos(m);
      const lecW = m.toWorld(lec.x, lec.z);
      extra.push({ id: 'est_plan', kind: 'est_plan', name: 'Bản Thiết Kế Kiến Trúc', verb: `📐 Xem bản vẽ · ${m.name}`, x: lecW.x, z: lecW.z, r: 2.1, h: m.h, floorY: 0, floorTol: 2.2 });

      // 2. Cổng dịch chuyển tầng (MỌI tầng của Chính Đường, Sương Điện, Nhà Khách, Tháp & Biệt Thự) + MỌI món nội thất 12 loại
      const opts = info.opts || '';
      const slotKinds = info.slotKinds || null;
      for (const lv of m.layout.levels) {
        for (const f of lv.floors) {
          if (lv.floors.length > 1 && f.portal) {
            const pPortal = levelPoint(m, lv, f.portal.x, f.portal.z);
            extra.push({
              id: `lift:${lv.id}:${f.i}`, kind: 'est_lift',
              name: `Cổng dịch chuyển · ${lv.b.name}`,
              verb: `✦ Cổng tầng · ${f.name} (${lv.floors.length} tầng)`,
              x: pPortal.x, z: pPortal.z, r: 2.1,
              h: m.h, buildingId: lv.id, floorI: f.i, floorY: f.y, floorTol: 1.55,
            });
          }
          for (const sl of f.slots) {
            if (suppressed.has(sl.index)) continue;
            const kind = resolveSlotKind(sl, slotKinds);
            const choice = estateSlotChoice(opts, sl.index);
            const removed = choice === ESTATE_REMOVED;
            const meta = SLOT_TYPES[kind] || sl;
            const actMeta = ESTATE_PROP_ACTIONS[kind] || { label: 'Tương tác' };
            const pSlot = levelPoint(m, lv, sl.x, sl.z);
            extra.push({
              id: `prop:${sl.index}`, kind: 'est_prop',
              name: meta.name || sl.name,
              verb: removed ? `📦 Đặt lại · ${meta.name}` : `${actMeta.label} · ${meta.name}`,
              x: pSlot.x, z: pSlot.z,
              r: Math.max(1.5, Math.min(2.3, Math.max(meta.w || 1, meta.d || 1) * 0.72 + 0.65)),
              h: m.h, buildingId: lv.id, floorI: f.i, slotIndex: sl.index,
              floorY: f.y, floorTol: 1.55,
            });
            if (!removed && kind === 'seat') {
              const pUse = sl.use ? levelPoint(m, lv, sl.use.x, sl.use.z) : null;
              const facing = (sl.ry || 0) + (lv.b?.ry || 0) + (m.ry || 0);
              registerSeatGroup({
                id: `est:${m.h}:seat_${sl.index}`,
                label: 'Ghế gỗ',
                pose: 'chair',
                scope: `estate:${m.h}`,
                slots: [{
                  x: pSlot.x,
                  y: f.y,
                  z: pSlot.z,
                  facing,
                  seatY: 0.45,
                  standX: pUse ? pUse.x : pSlot.x + Math.sin(facing) * 0.85,
                  standZ: pUse ? pUse.z : pSlot.z + Math.cos(facing) * 0.85,
                }],
              });
            }
          }
        }
      }

      // 3. Đình / Thủy Tạ / Sala / Qubba thưởng trà
      for (const pv of m.layout.pavs || []) {
        const pPav = m.toWorld(pv.x, pv.z);
        extra.push({ id: `pav:${pv.id}`, kind: 'est_pav', name: pv.name, verb: `🍵 Thưởng trà · ${pv.name}`, x: pPav.x, z: pPav.z, r: 3.4, h: m.h, floorY: 0.5, floorTol: 2.0 });
      }
      registerPavilionBenches(m);

      // 4. Mặt nước Minh Đường / đài phun (tương tác tạo gợn sóng & xem phong thủy nước)
      const w0 = m.layout.water?.[0];
      if (w0) {
        const edgeZ = Math.min(m.D / 2 - 2.5, w0.z + w0.d / 2 + 1.2);
        const pWat = m.toWorld(w0.x, edgeZ);
        extra.push({ id: 'water:0', kind: 'est_water', name: 'Minh Đường Tụ Thủy', verb: '💧 Ngắm nước Minh Đường', x: pWat.x, z: pWat.z, r: 2.8, h: m.h, wx: pWat.x, wz: pWat.z, floorY: 0, floorTol: 1.8 });
      }

      // 5. Đèn sân vườn tương tác (bật / tắt từng cây đèn thật)
      (m.layout.accents?.lanterns || []).forEach((lt, li) => {
        if (!Number.isFinite(lt?.x) || !Number.isFinite(lt?.z)) return;
        const pLt = m.toWorld(lt.x, lt.z);
        extra.push({ id: `lantern:${li}`, kind: 'est_lantern', name: lt.tag || 'Đèn sân vườn', verb: `🏮 Bật/tắt · ${lt.tag || 'Đèn sân vườn'}`, x: pLt.x, z: pLt.z, r: 1.9, h: m.h, lanternIndex: li, floorY: 0, floorTol: 1.8 });
      });
    }
    setOpenSpots(`est:${m.h}`, [gateSpot(m), ...useSpots, ...extra]);
    const npcs = mansionNpcs(m, info);
    for (const n of npcs) citizens?.add?.({ ...n, outdoor: true });
    rec.furn = { ctxs, npcs };

    // Cập nhật tức thì nội thất 3D của tầng đang hiển thị (nếu người chơi đang đứng trong nhà lúc đổi đồ!)
    if (rec.activeHit) {
      const view = rec.levelViews?.get(rec.activeHit.building.id);
      view?.props?.show(rec.activeHit.floor, info.opts || '', { slotKinds: info.slotKinds || null, suppressed: rec.suppressedSlots });
    }
  }

  let tick = 0;
  const count = (kind, heaven = false) => [...built.values()].filter((r) => r.m.kind === kind && !!r.m.heaven === !!heaven).length;

  return {
    far,
    /** mỗi khung: dựng / nhả theo khoảng cách; khi vào nhà/tháp bật nội thất nhiều tầng + cắt vách phía camera. */
    update(px, pz, dt = 0.016, py = null, camYaw = null) {
      // iOS (docs/IOS-DICH-CHUYEN-MANIFEST.md §25): nhả khỏi GPU texture của vật liệu không được vẽ ≥ 30 s (Sơn Môn lúc đang ở phủ xa) — vẽ lại thì three tự đẩy lên
      if (IOS) { let r = grp; while (r.parent) r = r.parent; if (r.isScene) startTexIdle(r); texIdleTick(); }
      if (tienCooldownFrames > 0 && --tienCooldownFrames === 0) tick = 0;
      const here = mansionAt(px, pz, 2.5);
      // Gắn vật lý tầng/thang/nội thất ĐỒNG BỘ ngay khi bước vào / dịch chuyển vào khuôn viên (không chờ rec.job)
      syncEstatePhysics(here);
      if (here && !here.heaven && !built.has(here.h)) {
        if (count(here.kind, false) >= maxOf(here)) {
          const farRec = [...built.values()].filter((r) => !r.tien && r.m.kind === here.kind).sort((a, b) => Math.hypot(b.m.x - px, b.m.z - pz) - Math.hypot(a.m.x - px, a.m.z - pz))[0];
          if (farRec) dispose(farRec.m.h);
        }
        build(here);
      }
      // iOS (docs/IOS-DICH-CHUYEN-MANIFEST.md §16): nhật ký máy chủ — tab chết trong giây «khung xong» (job tienphu sinh ~200 MB rác trong
      // ~1 s). iOS: 3 ms, cách một khung → job kéo dài vài giây, bộ dọn rác của Safari kịp chạy giữa chừng.
      for (const rec of built.values()) if (rec.tien && (rec.job || rec.vox?.job)) { if (!IOS || (tienTick ^= 1)) stepTien(rec, IOS ? 3 : 6); break; }
      for (const rec of built.values()) if (!rec.tien && rec.job) { stepJob(rec, 6); break; }
      for (const rec of built.values()) if (rec.tower) towerView(rec, px, pz, py, dt);
      for (const rec of built.values()) if (rec.lods?.length || rec.trees) {
        const l = toLocal(rec.m, px, pz);
        for (const L2 of rec.lods) {
          if (rec.activeHit && L2.id === rec.activeHit.building.id) continue;
          const near = Math.hypot(l.x - L2.x, l.z - L2.z) < L2.nd;
          if (L2.near.visible !== near) { L2.near.visible = near; L2.mid.visible = !near; }
        }
        rec.trees?.update(l.x, l.z);
      }
      for (const rec of built.values()) if (rec.flora || rec.props) {
        const l = toLocal(rec.m, px, pz);
        rec.flora?.update(l.x, l.z);
        if (rec.props) for (const ps of rec.props.halls) ps.group.visible = Math.hypot(l.x - ps.at.x, l.z - ps.at.z) < ps.at.r * 0.6 + 6;
      }
      tick -= dt;
      if (tick <= 0) {
        tick = 0.4;
        for (const rec of [...built.values()]) if (Math.hypot(rec.m.x - px, rec.m.z - pz) > farOf(rec.m)) dispose(rec.m.h);
        let best = null, bd = Infinity;
        for (const m of list) {
          if (built.has(m.h)) continue;
          if (m.heaven && IOS && tienCooldownFrames > 0) continue;
          const d = Math.hypot(m.x - px, m.z - pz);
          if (d < nearOf(m) && d < bd && count(m.kind, m.heaven) < maxOf(m)) { bd = d; best = m; }
        }
        if (best) build(best);
        else for (const [kind, heaven] of [['phu', true], ['phu', false], ['villa', false]]) {
          if (heaven && IOS && tienCooldownFrames > 0) continue;
          const near = list.filter((m) => m.kind === kind && !!m.heaven === heaven && !built.has(m.h) && Math.hypot(m.x - px, m.z - pz) < nearOf(m)).sort((a, b) => Math.hypot(a.x - px, a.z - pz) - Math.hypot(b.x - px, b.z - pz))[0];
          if (!near) continue;
          const farRec = [...built.values()].filter((r) => r.m.kind === kind && !!r.m.heaven === heaven).sort((a, b) => Math.hypot(b.m.x - px, b.m.z - pz) - Math.hypot(a.m.x - px, a.m.z - pz))[0];
          if (farRec && Math.hypot(farRec.m.x - px, farRec.m.z - pz) > Math.hypot(near.x - px, near.z - pz) + 20) {
            dispose(farRec.m.h);
            if (!(heaven && IOS && tienCooldownFrames > 0)) build(near);
            break;
          }
        }
      }

      let inHall = null;
      for (const rec of built.values()) {
        if (rec.tien) {
          const l = rec.m === here ? toLocal(rec.m, px, pz) : null;
          const hz = l ? hallAtLocal(rec.m, l.x, l.z, py) : null;
          for (const h of rec.halls) {
            const goal = hz === h.zone ? 0.3 : 1;
            if (Math.abs(h.op - goal) < 0.01) continue;
            h.op += (goal - h.op) * Math.min(1, dt * 7);
            for (const mt of h.mats) { mt.opacity = h.op; mt.depthWrite = h.op > 0.95; mt.transparent = h.op < 0.99; }
          }
          if (rec.hallsWhole) { const inside = !!hz; rec.hallsWhole.visible = !inside; for (const h of rec.halls) h.g.visible = inside; }
          if ((hz || null) !== (rec.hzLog ?? null)) { rec.hzLog = hz || null; crumb(`tiên phủ ${rec.m.h}: ${hz ? 'vào sảnh ' + rec.halls.findIndex((h) => h.zone === hz) : 'ra khỏi sảnh'}`, true); } // §17: lần sập im lặng khi đi trong phủ
          if (hz) inHall = { m: rec.m, zone: hz };
          continue;
        }
        if (rec.job || !rec.m.layout.levels) continue;
        if (rec.m === here) {
          const l = toLocal(rec.m, px, pz);
          const hit = estateLevelAt(rec.m.layout, l.x, l.z, py);
          const info = hit ? (provider(`est:${rec.m.h}`) || { opts: '', slotKinds: null }) : null;
          for (const lv of rec.m.layout.levels) {
            const shell = rec.shells.get(lv.id);
            const active = hit && hit.building === lv;
            if (active) {
              if (shell) {
                shell.sg.visible = false;
                if (shell.bg && shell.bg !== shell.sg) shell.bg.visible = false;
              }
              const view = ensureLevelView(rec, lv);
              const tot = rec.m.ry + (lv.b.ry || 0);
              const facing = camYaw != null ? { x: Math.sin(camYaw - tot), z: Math.cos(camYaw - tot) } : 'front';
              view.interior.show(hit.floor.i, facing);
              view.props.show(hit.floor, info.opts || '', { slotKinds: info.slotKinds || null, suppressed: rec.suppressedSlots });
            } else {
              if (shell) {
                shell.sg.visible = true;
                if (shell.bg && shell.bg !== shell.sg) shell.bg.visible = true;
              }
              const view = rec.levelViews.get(lv.id);
              if (view) { view.interior.show(null); view.props.show(null); }
            }
          }
          rec.activeHit = hit || null;
          if (hit) inHall = { m: rec.m, zone: rec.m.zones[hit.floor.k], level: hit };
        } else {
          if (rec.activeHit) {
            for (const lv of rec.m.layout.levels) {
              const shell = rec.shells.get(lv.id);
              if (shell) { shell.sg.visible = true; if (shell.bg) shell.bg.visible = true; }
              const view = rec.levelViews.get(lv.id);
              if (view) { view.interior.show(null); view.props.show(null); }
            }
            rec.activeHit = null;
          }
        }
      }
      return inHall;
    },
    /** nhà/tầng chứa điểm thế giới (cho camera): { cx, cz, ry, hw, hd, top, minY, cutaway } | null */
    hallAt(x, z, y = null) {
      const m = mansionAt(x, z, 2); if (!m) return null;
      if (m.tp && y != null) { const f = towerFloorAt(m, x, z, y); if (f) return f.hall; }
      const l = toLocal(m, x, z);
      if (m.layout.levels) {
        const hit = estateLevelAt(m.layout, l.x, l.z, y);
        if (!hit) return null;
        const b = hit.building.b, f = hit.floor, c = m.toWorld(b.x, b.z);
        return { cx: c.x, cz: c.z, ry: (b.ry || 0) + m.ry, hw: b.w / 2, hd: b.d / 2, top: f.y + f.h - 0.35, minY: f.y + 0.55, cutaway: true };
      }
      const h = hallAtLocal(m, l.x, l.z, y); if (!h) return null;
      const c = m.toWorld(h.x, h.z);
      return { cx: c.x, cz: c.z, ry: h.ry + m.ry, hw: h.w / 2, hd: h.d / 2, top: h.plinth + Math.max(3.4, h.h) };
    },
    refurnish(h) {
      if (activePhysH === h) {
        const m0 = byH.get(h);
        if (m0 && !m0.heaven && m0.layout?.levels) registerEstatePropsPhysics(m0, propOptsOf(m0));
      }
      const rec = built.get(h); if (!rec) return;
      if (rec.tien) {
        const info = provider(`est:${h}`) || {}, used = new Set((info.items || []).map((it) => it.k || 0));
        const sig = rec.m.zones.filter((z) => z.kind === 'hall' && !z.tower && !used.has(z.k)).map((z) => z.k).join(',');
        if ((info.opts || '') !== rec.optsKey || sig !== rec.zoneSig) { dispose(h); buildTien(rec.m); return; }
      }
      furnish(rec);
    },
    actEstateProp(h, buildingId, slotIndex) {
      const rec = built.get(h);
      const view = rec?.levelViews?.get(buildingId);
      return view?.props?.act(slotIndex) || null;
    },
    toggleGardenLantern(h, lanternIndex) {
      const rec = built.get(h);
      return rec?.grounds?.toggleLantern?.(lanternIndex) || null;
    },
    activeFloorOf(h) {
      const rec = built.get(h);
      if (!rec?.activeHit) return null;
      return { buildingId: rec.activeHit.building.id, buildingName: rec.activeHit.building.b.name, floorI: rec.activeHit.floor.i, floorName: rec.activeHit.floor.name, y: rec.activeHit.floor.y };
    },
    towerFloor: (x, z, y) => { const m = mansionAt(x, z, 1); return m?.tp ? towerFloorAt(m, x, z, y) : null; },
    builtRec: (h) => built.get(h) || null,
    isBuilt: (h) => built.has(h),
    builtCount: () => built.size,
    get tienCooldownFrames() { return tienCooldownFrames; },
    evictOtherTien(keepH = -1) {
      let dropped = 0;
      for (const rec of [...built.values()]) {
        if (rec.tien && rec.m.h !== keepH) { dispose(rec.m.h); dropped++; }
      }
      return dropped;
    },
    prefetch(x, z) {
      if (IOS || globalThis.__noEstateKit || globalThis.__noPrefetch) return Promise.resolve(0);
      ensureFixtures();
      const near = list.filter((m) => !m.heaven && Math.hypot(m.x - x, m.z - z) < nearOf(m)).sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z));
      const pick = [...near.filter((m) => m.kind === 'phu').slice(0, MAX.phu), ...near.filter((m) => m.kind === 'villa').slice(0, MAX.villa)];
      const jobs = [];
      for (const m of pick) {
        const L = m.layout, villa = m.kind === 'villa', v = villa ? VAR(m) : 0;
        for (const b of L.buildings) jobs.push(() => estatePiece(m.style, m.S, 'hall', { id: b.id, w: b.w, d: b.d, h: b.h, floors: b.floors, plinth: b.plinth, back: !!b.back }, { villa, variant: v, hold: false }));
        for (const pv of L.pavs) jobs.push(() => estatePiece(m.style, m.S, 'pav', { w: pv.w, d: pv.d, h: pv.h, octa: !!pv.octa }, { hold: false }));
        for (const tw of L.towers || []) jobs.push(() => estatePiece(m.style, m.S, 'tower', { w: tw.w, d: tw.d, h: tw.h }, { hold: false }));
        jobs.push(() => estatePiece(m.style, m.S, 'gate', { w: L.gate.w, villa, d: 0 }, { villa, variant: v, hold: false }));
      }
      const trees = prefetchTrees(pick.flatMap((m) => m.layout.trees.map((t) => t.kind)).concat(['hedge']));
      return new Promise((res) => { let i = 0; const run = () => { const t0 = performance.now(); while (i < jobs.length && performance.now() - t0 < 12) jobs[i++](); if (i < jobs.length) setTimeout(run, 0); else trees.then(() => res(jobs.length)); }; run(); });
    },
  };
}

function towerFloorAt(m, x, z, y) {
  const sp = m.tp.tower.spec, l = toLocal(m, x, z), lx = l.x - m.tp.tower.x, lz = l.z - m.tp.tower.z;
  const a0 = sp.floors[0].slabA + 0.5;
  if (Math.abs(lx) > a0 || Math.abs(lz) > a0 || y < sp.podium.y - 0.6) return null;
  const k = Math.max(0, Math.min(LEVELS, Math.floor((y - sp.podium.y + 0.6) / FH)));
  const f = k < LEVELS ? sp.floors[k] : { y: sp.deck.y, a: sp.deck.a };
  if (Math.abs(lx) > f.a + 0.2 || Math.abs(lz) > f.a + 0.2) return { m, k, y: f.y, outside: true, name: k < LEVELS ? `Tầng ${k + 1}` : 'Vọng Đài', hall: null };
  const c = m.toWorld(m.tp.tower.x, m.tp.tower.z);
  return { m, k, y: f.y, name: k < LEVELS ? `Tầng ${k + 1} · ${FLOOR_THEMES[k].name}` : 'Vọng Đài', hall: k < LEVELS ? { cx: c.x, cz: c.z, ry: m.ry, hw: f.a - 0.4, hd: f.a - 0.4, top: f.y + FH - 2.3 } : null };
}
function towerView(rec, px, pz, py, dt) {
  const f = py == null ? null : towerFloorAt(rec.m, px, pz, py);
  const k = f && !f.outside ? f.k : -1;
  if (k !== rec.floorK) crumb(`tiên phủ ${rec.m.h}: ${k < 0 ? 'ra khỏi lầu' : 'lầu tầng ' + (k + 1)}`, true);
  rec.tower.whole.visible = k < 0;
  rec.tower.floors.forEach((fl, i) => {
    fl.g.visible = k >= 0 && i <= k;
    const goal = i === k && k < LEVELS ? 0.22 : 1;
    for (const o of fl.shell.children) { const mt = o.material; if (Math.abs(mt.opacity - goal) < 0.01) continue; mt.opacity += (goal - mt.opacity) * Math.min(1, dt * 7); mt.depthWrite = mt.opacity > 0.95; }
  });
  rec.props?.floors.forEach((ps, i) => { if (ps) ps.group.visible = k >= 0 && (i === k || i === k - 1); });
  rec.floorK = k;
}

function signMesh(text, small = false) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 160;
  const g = c.getContext('2d');
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  registerCanvasRedraw(t, (lang) => {
    const label = tx(text, lang);
    g.fillStyle = '#1e120c'; g.fillRect(0, 0, 512, 160); g.strokeStyle = '#d9a441'; g.lineWidth = 12; g.strokeRect(8, 8, 496, 144);
    g.fillStyle = '#f0cf6a'; g.textAlign = 'center'; g.textBaseline = 'middle';
    let s = 84; g.font = `bold ${s}px serif`; while (g.measureText(label).width > 470 && s > 26) { s -= 4; g.font = `bold ${s}px serif`; }
    g.fillText(label, 256, 84, 470);
  });
  return new THREE.Mesh(new THREE.PlaneGeometry(small ? 1.8 : 4.6, small ? 0.56 : 1.44), new THREE.MeshStandardMaterial({ map: t, roughness: 0.6 }));
}
