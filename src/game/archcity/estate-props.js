import * as THREE from 'three';
import { loadModel } from '../assets.js';
import { estateSlotChoice, resolveSlotKind, ESTATE_PROP_ACTIONS, ESTATE_PROP_KINDS } from '../estate-decor.js';
import { estatePropFamily, SLOT_TYPES } from '../estate-levels.js';
import { addLight, LIGHTS } from '../lights.js';

const MODEL_ID = 'estate-furnishings';
const KINDS = new Set(ESTATE_PROP_KINDS);
const MAX_PROPS_PER_FLOOR = 12;
const MAX_LANTERN_LIGHTS_PER_FLOOR = 4;
const EPS = 1e-5;
let sharedLibraryPromise = null;
let sharedLibraryRetryAt = 0;

const finite = (value, fallback = 0) => Number.isFinite(Number(value)) ? Number(value) : fallback;
const positive = (value, fallback = 0) => Math.max(EPS, finite(value, fallback));
const now = () => globalThis.performance?.now?.() ?? Date.now();
const axisKey = (axis) => String(axis || 'Y').toLowerCase();

function libraryIndex(gltf) {
  if (!gltf?.scene) return null;
  const byKind = new Map();
  gltf.scene.traverse((node) => {
    if (!node.isObject3D) return;
    const extras = node.userData || {};
    const match = String(node.name || '').match(/^estate_(seat|desk|cabinet|bed|lantern|vase|screen|planter|chime|teatable|altar|bookshelf)_(\d+)$/i);
    const kind = String(extras.kind || match?.[1] || '').toLowerCase();
    const variant = Number.isInteger(Number(extras.variant)) ? Number(extras.variant) : Number(match?.[2]);
    if (!KINDS.has(kind) || !Number.isInteger(variant) || variant < 0 || variant > 2) return;
    if (!byKind.has(kind)) byKind.set(kind, new Map());
    byKind.get(kind).set(variant, { root: node, extras, name: node.name || `estate_${kind}_${variant}` });
  });
  return byKind.size ? byKind : null;
}

function sharedLibrary() {
  const time = now();
  if (sharedLibraryPromise) return sharedLibraryPromise;
  if (time < sharedLibraryRetryAt) return Promise.resolve(null);
  const pending = loadModel(MODEL_ID).then(libraryIndex).catch(() => null);
  sharedLibraryPromise = pending;
  pending.then((loaded) => {
    if (sharedLibraryPromise !== pending) return;
    sharedLibraryRetryAt = loaded ? 0 : now() + 30000;
    sharedLibraryPromise = null;
  }, () => {
    if (sharedLibraryPromise !== pending) return;
    sharedLibraryRetryAt = now() + 30000;
    sharedLibraryPromise = null;
  });
  return pending;
}

function localBounds(template) {
  const root = template.root;
  root.updateWorldMatrix(true, true);
  const inverseRoot = root.matrixWorld.clone().invert();
  const box = new THREE.Box3().makeEmpty();
  root.traverse((node) => {
    if (!node.isMesh || !node.geometry) return;
    const geometry = node.geometry;
    if (!geometry.boundingBox) geometry.computeBoundingBox();
    if (!geometry.boundingBox) return;
    const meshToRoot = inverseRoot.clone().multiply(node.matrixWorld);
    box.union(geometry.boundingBox.clone().applyMatrix4(meshToRoot));
  });

  const authored = template.extras?.dimensionsWHD;
  if (box.isEmpty()) {
    const w = positive(authored?.[0], 1), h = positive(authored?.[1], 1), d = positive(authored?.[2], 1);
    box.min.set(-w / 2, 0, -d / 2);
    box.max.set(w / 2, h, d / 2);
  }
  const measured = box.getSize(new THREE.Vector3());
  const fitSize = new THREE.Vector3(
    positive(authored?.[0], measured.x),
    positive(authored?.[1], measured.y),
    positive(authored?.[2], measured.z),
  );
  return { box, fitSize };
}

function optionString(opts) {
  if (typeof opts === 'string') return opts;
  if (!opts || typeof opts !== 'object') return '';
  for (const key of ['estateSlotChoice', 'opts', 'o']) if (typeof opts[key] === 'string') return opts[key];
  return '';
}

function familyVariant(m) {
  return Math.max(0, Math.min(2, estatePropFamily(m?.S || m?.layout?.S || m?.styleData || {})));
}

function makeSlotIndexMap(m) {
  const map = new Map();
  for (const [fallback, slot] of (m?.layout?.flatSlots || []).entries()) {
    const index = Number.isSafeInteger(slot?.index) ? slot.index : fallback;
    if (slot?.id != null && !map.has(String(slot.id))) map.set(String(slot.id), index);
  }
  return map;
}

function slotIndexOf(slot, fallback, indices) {
  if (Number.isSafeInteger(slot?.index) && slot.index >= 0) return slot.index;
  if (slot?.id != null && indices.has(String(slot.id))) return indices.get(String(slot.id));
  return fallback;
}

function floorSlotState(floor) {
  const slots = Array.isArray(floor?.slots) ? floor.slots : [];
  return slots.map((slot) => [slot?.id, slot?.index, slot?.kind, slot?.x, slot?.y, slot?.z, slot?.w, slot?.h, slot?.d, slot?.ry,
    !!slot?.hidden, !!slot?.suppressed, slot?.render, slot?.visible]);
}

function floorRequestKey(floor) {
  return JSON.stringify([floor?.i, finite(floor?.y), floorSlotState(floor)]);
}

function makeSpecs(floor, opts, defaultVariant, indices, slotKinds = null, suppressed = null) {
  const slots = Array.isArray(floor?.slots) ? floor.slots : [];
  const saved = optionString(opts);
  const specs = [];
  for (let i = 0; i < slots.length && specs.length < MAX_PROPS_PER_FLOOR; i++) {
    const slot = slots[i];
    if (!slot || slot.hidden || slot.suppressed || slot.render === false || slot.visible === false) continue;
    const index = slotIndexOf(slot, i, indices);
    if (suppressed && suppressed.has(index)) continue;
    const kind = resolveSlotKind({ ...slot, index }, slotKinds);
    if (!KINDS.has(kind)) continue;
    const choice = estateSlotChoice(saved, index);
    if (choice === 4) continue;
    const variant = choice > 0 ? choice - 1 : defaultVariant;
    const meta = SLOT_TYPES[kind] || slot;
    const x = finite(slot.x), z = finite(slot.z), y = finite(slot.y, finite(floor.y));
    const w = positive(Math.min(positive(slot.w, meta.w), meta.w * 1.15), meta.w || 1);
    const h = positive(meta.h || slot.h, 1);
    const d = positive(Math.min(positive(slot.d, meta.d), meta.d * 1.15), meta.d || 1);
    const ry = finite(slot.ry);
    const signature = [index, kind, variant, x, y, z, w, h, d, ry].join('|');
    specs.push({ index, kind, variant, slot, x, y, z, w, h, d, ry, signature });
  }
  return specs;
}

function glowMaterialInstances(model, ownedMaterials) {
  const glowMeshes = [];
  model.traverse((node) => {
    if (!node.isMesh || !node.material) return;
    const names = `${node.name || ''} ${[].concat(node.material).map((material) => material?.name || '').join(' ')}`;
    if (!/glow|diffuser|ember|flame|silk/i.test(names)) return;
    const originals = [].concat(node.material);
    const copies = originals.map((material) => {
      const copy = material.clone();
      ownedMaterials.add(copy);
      return copy;
    });
    node.material = Array.isArray(node.material) ? copies : copies[0];
    glowMeshes.push(...copies);
  });
  return glowMeshes;
}

function setLanternGlow(entry, on) {
  for (const material of entry.glowMaterials) {
    const base = entry.glowBase.get(material);
    if (!base) continue;
    if (material.emissive) material.emissive.copy(on ? entry.warmGlow : base.emissive);
    if ('emissiveIntensity' in material) material.emissiveIntensity = on ? Math.max(1.05, base.intensity) : 0.06;
    material.needsUpdate = true;
  }
  if (entry.lightRef) entry.lightRef.power = on ? 0.95 : 0;
  entry.lanternOn = on;
}

function setAxisRotation(object, axis, angle) {
  const key = axisKey(axis);
  if (key === 'x' || key === 'y' || key === 'z') object.rotation[key] = angle;
}

function applyPose(entry) {
  const pose = entry.pose;
  entry.motion.position.y = pose.lift;
  entry.motion.scale.y = pose.scaleY;
  entry.motion.rotation.set(pose.rx, pose.yaw, pose.rz);
}

function beginReaction(entry, { lift = 0, rx = 0, rz = 0, scaleY = 0, duration = 0.9 } = {}, scheduleFrame = null) {
  entry.reaction = { started: now(), lift, rx, rz, scaleY, duration };
  applyReaction(entry, entry.reaction.started);
  scheduleFrame?.();
}

function applyReaction(entry, time) {
  const reaction = entry.reaction;
  if (!reaction) return false;
  const elapsed = Math.max(0, (time - reaction.started) / 1000);
  if (elapsed >= reaction.duration) {
    entry.reaction = null;
    applyPose(entry);
    return false;
  }
  const wave = Math.cos(elapsed * 16) * Math.exp(-4.8 * elapsed);
  entry.motion.position.y = entry.pose.lift + reaction.lift * wave;
  entry.motion.scale.y = Math.max(0.7, entry.pose.scaleY + reaction.scaleY * wave);
  entry.motion.rotation.set(entry.pose.rx + reaction.rx * wave, entry.pose.yaw, entry.pose.rz + reaction.rz * wave);
  return true;
}

function worldPosFor(m, b, spec) {
  if (typeof m?.toWorld !== 'function') return null;
  const c = Math.cos(finite(b.ry)), s = Math.sin(finite(b.ry));
  const lx = finite(b.x) + c * spec.x + s * spec.z;
  const lz = finite(b.z) - s * spec.x + c * spec.z;
  const w = m.toWorld(lx, lz);
  return { x: w.x, y: spec.y + spec.h * 0.68, z: w.z };
}

function makeEntry(parent, spec, library, floor, m, b, allowLight = true) {
  const template = library.get(spec.kind)?.get(spec.variant) || library.get(spec.kind)?.get(0);
  if (!template) return null;
  const { box, fitSize } = localBounds(template);
  const scale = Math.min(spec.w / fitSize.x, spec.h / fitSize.y, spec.d / fitSize.z);
  if (!Number.isFinite(scale) || scale <= 0) return null;

  const group = new THREE.Group();
  group.name = `estate-prop:${template.name}:${spec.index}`;
  group.position.set(spec.x, spec.y, spec.z);
  group.rotation.y = spec.ry;
  group.userData.estateProp = true;
  group.userData.kind = spec.kind;
  group.userData.slotIndex = spec.index;
  group.userData.variant = spec.variant;
  group.userData.assetName = template.name;
  group.userData.floorIndex = floor?.i ?? null;

  const motion = new THREE.Group();
  motion.name = `${group.name}:motion`;
  group.add(motion);
  const model = template.root.clone(true);
  model.name = template.name;
  model.scale.setScalar(scale);
  const center = box.getCenter(new THREE.Vector3());
  model.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
  motion.add(model);
  parent.add(group);

  let toggle = null;
  model.traverse((node) => {
    if (!toggle && (node.userData?.estateRole === 'Toggle' || node.name === 'Toggle')) toggle = node;
  });
  const axis = String(toggle?.userData?.actionAxis || 'Y').toUpperCase();
  const toggleAngle = toggle ? finite(toggle.userData?.openRadians) : 0;
  const toggleClosed = toggle ? finite(toggle.userData?.closedRadians) : 0;
  const toggleBase = toggle ? finite(toggle.rotation[axisKey(axis)]) : 0;
  const ownedMaterials = new Set();
  const isGlowingKind = spec.kind === 'lantern' || spec.kind === 'altar';
  const glowMaterials = isGlowingKind ? glowMaterialInstances(model, ownedMaterials) : [];
  const glowBase = new Map(glowMaterials.map((material) => [material, {
    emissive: material.emissive?.clone?.() || null,
    intensity: finite(material.emissiveIntensity, 0),
  }]));
  // Dùng bể ánh sáng lights.js (zero shader recompile stutter — không tạo THREE.PointLight động!)
  let lightRef = null;
  if (isGlowingKind && allowLight) {
    const wp = worldPosFor(m, b, spec);
    if (wp) lightRef = addLight(wp.x, wp.y, wp.z, { color: spec.kind === 'altar' ? '#ffb35c' : '#ffd38a', power: 0 });
  }
  const entry = {
    ...spec, group, motion, model, template, toggle, axis, toggleAngle, toggleClosed, toggleBase,
    toggleOpen: false, toggleTween: null, swing: null, reaction: null,
    pose: { lift: 0, rx: 0, rz: 0, yaw: 0, scaleY: 1 },
    lightRef, lanternOn: false, glowMaterials, glowBase,
    warmGlow: new THREE.Color(spec.kind === 'altar' ? 0xff9e44 : 0xffc76b),
    ownedMaterials, signature: spec.signature,
  };
  return entry;
}

function ease(t) { return t * t * (3 - 2 * t); }

/**
 * Dựng toàn bộ nội thất 12 chủng loại (36 biến thể Blender AAA) cho tầng đang hiện của một tòa nhà/tháp.
 * Hỗ trợ đổi mẫu (1–3), đổi loại đồ (slotKinds), cất vào kho (4), và nhường chỗ tự động cho đồ mua tự bày.
 */
export function makeEstateProps(parent, m, levelBuilding) {
  const building = levelBuilding?.b || levelBuilding || {};
  const b = building;
  const root = new THREE.Group();
  root.name = `estate-props:${building.id ?? 'building'}`;
  root.position.set(finite(b.x), 0, finite(b.z));
  root.rotation.y = finite(b.ry);
  root.visible = false;
  root.userData.estateProps = true;
  root.userData.dynamic = true;
  root.userData.shared = true;
  root.userData.buildingId = building.id;
  parent?.add(root);

  const slotIndices = makeSlotIndexMap(m);
  const defaultVariant = familyVariant(m);
  let disposed = false;
  let activeFloor = null;
  let activeFloorKey = '';
  let activeOpts = '';
  let activeKinds = null;
  let activeSuppressed = null;
  let library = null;
  let libraryLoad = null;
  let floorGroup = null;
  let entries = new Map();
  let frameHandle = null;

  const releaseEntry = (entry) => {
    entry.group.parent?.remove(entry.group);
    for (const material of entry.ownedMaterials) material.dispose();
    entry.ownedMaterials.clear();
    if (entry.lightRef) {
      const idx = LIGHTS.indexOf(entry.lightRef);
      if (idx >= 0) LIGHTS.splice(idx, 1);
      entry.lightRef = null;
    }
  };

  const clearFloor = () => {
    for (const entry of entries.values()) releaseEntry(entry);
    entries.clear();
    if (floorGroup) {
      floorGroup.parent?.remove(floorGroup);
      floorGroup = null;
    }
  };

  const stopFrame = () => {
    if (frameHandle == null) return;
    globalThis.cancelAnimationFrame?.(frameHandle);
    frameHandle = null;
  };

  const tick = (time) => {
    frameHandle = null;
    if (disposed) return;
    const t = Number.isFinite(time) ? time : now();
    let pending = false;
    for (const entry of entries.values()) {
      if (entry.reaction && applyReaction(entry, t)) pending = true;
      if (entry.toggleTween) {
        const tween = entry.toggleTween;
        const p = Math.min(1, Math.max(0, (t - tween.started) / tween.duration));
        setAxisRotation(entry.toggle, entry.axis, tween.from + (tween.to - tween.from) * ease(p));
        if (p >= 1) entry.toggleTween = null;
        else pending = true;
      }
      if (entry.swing) {
        const swing = entry.swing;
        const elapsed = Math.max(0, (t - swing.started) / 1000);
        if (elapsed >= 1.4) {
          setAxisRotation(entry.toggle, entry.axis, entry.toggleBase);
          entry.swing = null;
        } else {
          const angle = entry.toggleBase + swing.sign * swing.amplitude * Math.cos(elapsed * 15) * Math.exp(-3.3 * elapsed);
          setAxisRotation(entry.toggle, entry.axis, angle);
          pending = true;
        }
      }
    }
    if (pending) scheduleFrame();
  };

  function scheduleFrame() {
    if (frameHandle != null || typeof globalThis.requestAnimationFrame !== 'function' || disposed) return;
    frameHandle = globalThis.requestAnimationFrame(tick);
  }

  const hasMotion = () => [...entries.values()].some((entry) => entry.reaction || entry.toggleTween || entry.swing);

  const reconcile = () => {
    if (!library || !activeFloor || disposed) return;
    if (!floorGroup) {
      floorGroup = new THREE.Group();
      floorGroup.name = `estate-props-floor:${activeFloor.i ?? 'active'}`;
      floorGroup.userData.floorIndex = activeFloor.i ?? null;
      root.add(floorGroup);
    }
    const specs = makeSpecs(activeFloor, activeOpts, defaultVariant, slotIndices, activeKinds, activeSuppressed);
    const wanted = new Map(specs.map((spec) => [spec.index, spec]));
    const litSlots = new Set(specs.filter((spec) => spec.kind === 'lantern' || spec.kind === 'altar')
      .slice(0, MAX_LANTERN_LIGHTS_PER_FLOOR).map((spec) => spec.index));
    for (const [index, entry] of entries) {
      const next = wanted.get(index);
      if (!next || next.signature !== entry.signature) {
        releaseEntry(entry);
        entries.delete(index);
      }
    }
    for (const spec of specs) {
      if (entries.has(spec.index)) continue;
      const allowLight = litSlots.has(spec.index);
      const entry = makeEntry(floorGroup, spec, library, activeFloor, m, b, allowLight);
      if (entry) entries.set(spec.index, entry);
    }
    if (!hasMotion()) stopFrame();
    else scheduleFrame();
  };

  function show(floorOrNull, opts, extra) {
    if (disposed) return null;
    const nextOpts = optionString(opts);
    const nextKinds = extra && !Array.isArray(extra) && typeof extra === 'object' ? (extra.slotKinds || null) : (opts?.slotKinds || null);
    const nextSuppressed = extra && !Array.isArray(extra) && typeof extra === 'object' && extra.suppressed instanceof Set ? extra.suppressed : null;
    const nextFloorKey = floorOrNull ? floorRequestKey(floorOrNull) : '';
    if (!activeFloor || nextFloorKey !== activeFloorKey) {
      clearFloor();
      stopFrame();
    }
    activeFloor = floorOrNull || null;
    activeFloorKey = nextFloorKey;
    activeOpts = nextOpts;
    activeKinds = nextKinds;
    activeSuppressed = nextSuppressed;
    root.visible = !!activeFloor;
    if (!activeFloor) {
      clearFloor();
      stopFrame();
      return null;
    }
    if (library) reconcile();
    else if (!libraryLoad) {
      const request = sharedLibrary();
      libraryLoad = request;
      request.then((loaded) => {
        if (libraryLoad === request) libraryLoad = null;
        if (disposed || !loaded) return;
        library = loaded;
        if (activeFloor) reconcile();
      }, () => {
        if (libraryLoad === request) libraryLoad = null;
      });
    }
    return activeFloor;
  }

  function act(index) {
    if (disposed || !library) return null;
    const key = Number(index);
    if (!Number.isSafeInteger(key) || key < 0) return null;
    const entry = entries.get(key);
    if (!entry) return null;

    switch (entry.kind) {
      case 'seat':
        beginReaction(entry, { lift: 0.035, rx: 0.065, rz: 0.035, duration: 0.95 }, scheduleFrame);
        return { status: 'Ngồi nghỉ trên ghế êm ái, tinh thần thư thái hẳn ra.', label: ESTATE_PROP_ACTIONS.seat.label, tone: 'good', rest: 10 };
      case 'desk':
        beginReaction(entry, { lift: 0.012, rx: 0.018, rz: 0.026, duration: 0.65 }, scheduleFrame);
        return { status: 'Mài mực thảo vài dòng trên án thư, mặt gỗ ấm tay.', label: ESTATE_PROP_ACTIONS.desk.label, tone: 'good' };
      case 'cabinet': {
        if (entry.toggle) {
          entry.toggleOpen = !entry.toggleOpen;
          const from = finite(entry.toggle.rotation[axisKey(entry.axis)], entry.toggleBase);
          const to = entry.toggleOpen ? entry.toggleBase + entry.toggleAngle : entry.toggleBase + entry.toggleClosed;
          const kicked = from + (to - from) * 0.18;
          setAxisRotation(entry.toggle, entry.axis, kicked);
          entry.toggleTween = { from: kicked, to, started: now(), duration: 340 };
          scheduleFrame();
        } else {
          beginReaction(entry, { lift: 0.012, rz: 0.02, duration: 0.6 }, scheduleFrame);
        }
        return {
          status: entry.toggleOpen ? 'Cánh tủ mở quanh bản lề gỗ thật, bên trong gọn gàng ngăn nắp.' : 'Cánh tủ khép nhẹ lại ngay ngắn.',
          label: entry.toggleOpen ? 'Đóng tủ' : ESTATE_PROP_ACTIONS.cabinet.label,
          tone: 'good', sound: 'knock',
        };
      }
      case 'bed':
        beginReaction(entry, { scaleY: -0.035, rz: 0.008, duration: 1.05 }, scheduleFrame);
        return { status: 'Ngả lưng nghỉ ngơi trên giường êm, thể lực hồi phục dồi dào.', label: ESTATE_PROP_ACTIONS.bed.label, tone: 'good', rest: 25 };
      case 'lantern': {
        setLanternGlow(entry, !entry.lanternOn);
        beginReaction(entry, { lift: entry.lanternOn ? 0.018 : -0.012, rz: 0.018, duration: 0.6 }, scheduleFrame);
        return {
          status: entry.lanternOn ? 'Đèn thắp sáng rực rỡ, ánh vàng ấm tỏa khắp góc phòng.' : 'Đèn đã khép lửa, gian phòng dịu xuống.',
          label: entry.lanternOn ? 'Tắt đèn' : ESTATE_PROP_ACTIONS.lantern.label,
          tone: 'good', sound: 'plip',
        };
      }
      case 'vase':
        entry.pose.yaw = (entry.pose.yaw + Math.PI / 2) % (Math.PI * 2);
        applyPose(entry);
        beginReaction(entry, { lift: 0.01, rz: 0.022, duration: 0.55 }, scheduleFrame);
        return { status: 'Xoay bình sang góc men mới, hoa văn ánh lên dưới ánh sáng.', label: ESTATE_PROP_ACTIONS.vase.label, tone: 'good' };
      case 'screen':
        entry.pose.yaw = entry.pose.yaw > 0 ? -0.14 : 0.14;
        applyPose(entry);
        beginReaction(entry, { rz: 0.025, duration: 0.8 }, scheduleFrame);
        return { status: 'Các cánh bình phong khẽ chuyển góc tụ khí, tạo thế kín gió ấm áp.', label: ESTATE_PROP_ACTIONS.screen.label, tone: 'good' };
      case 'planter':
        beginReaction(entry, { rz: 0.055, duration: 1.0 }, scheduleFrame);
        return { status: 'Tưới làn nước mát cho chậu cây, tán lá rung nhẹ xanh tươi.', label: ESTATE_PROP_ACTIONS.planter.label, tone: 'good', sound: 'plip' };
      case 'chime': {
        if (entry.toggle) {
          const sign = entry.swing ? -entry.swing.sign : 1;
          const amplitude = Math.max(0.10, Math.abs(entry.toggleAngle));
          entry.swing = { started: now(), amplitude, sign };
          setAxisRotation(entry.toggle, entry.axis, entry.toggleBase + sign * amplitude);
          scheduleFrame();
        } else {
          beginReaction(entry, { rz: 0.06, duration: 1.1 }, scheduleFrame);
        }
        return { status: 'Tiếng khánh ngân vang thanh thoát, vang vọng khắp gian sảnh.', label: ESTATE_PROP_ACTIONS.chime.label, tone: 'good', sound: 'bell' };
      }
      case 'teatable':
        beginReaction(entry, { lift: 0.016, rx: 0.02, rz: 0.018, duration: 0.85 }, scheduleFrame);
        return { status: 'Châm nước pha ấm trà nóng, hương trà thanh nhã lan tỏa gian phòng.', label: ESTATE_PROP_ACTIONS.teatable.label, tone: 'good', rest: 15, sound: 'plip' };
      case 'altar': {
        setLanternGlow(entry, !entry.lanternOn);
        beginReaction(entry, { lift: 0.01, rx: 0.012, duration: 0.7 }, scheduleFrame);
        return {
          status: entry.lanternOn ? 'Thắp nén hương trầm lên hương án, khói thơm thanh tịnh, ánh nến lung linh.' : 'Hương trầm dịu xuống, hương án trở về trang nghiêm tĩnh tại.',
          label: entry.lanternOn ? 'Hạ hương' : ESTATE_PROP_ACTIONS.altar.label,
          tone: 'good', sound: 'bell',
        };
      }
      case 'bookshelf':
        beginReaction(entry, { rx: 0.024, rz: 0.016, duration: 0.75 }, scheduleFrame);
        return { status: 'Rút một cuốn cổ thư trên giá, hương giấy cũ thoang thoảng.', label: ESTATE_PROP_ACTIONS.bookshelf.label, tone: 'good', openBook: true };
      default:
        return null;
    }
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    root.visible = false;
    clearFloor();
    stopFrame();
    root.parent?.remove(root);
    activeFloor = null;
    library = null;
  }

  return { show, act, dispose };
}
