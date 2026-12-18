import * as THREE from 'three';
import { buildCareerWorkbench, CAREER_FAMILIES } from './props.js';
import { projectWorld } from './content.js';

const OWNER = 'career-scene';
const ACCEPTED = new Set(['step', 'assist', 'complete']);
// Explicit visual mappings for authored outcomes. Inspection does not change an
// assembly or pack a crate; assists make the same physical change with a separate cue.
const CUES = {
  portions_balanced: ['prepared'], sample_portion: ['prepared'], two_work_zones: ['prepared', 'twoLots'], lots_portioned: ['prepared', 'twoLots'],
  recipes_placed: ['prepared'], sample_batch: ['cooked'], four_batches: ['cooked'], self_batches: ['cooked'], tofu_first: ['cooked'], rice_batches: ['cooked'],
  pots_tested: ['testedPots'], sample_observed: ['sampleNoted'], right_pot_selected: ['rightPot'], heat_adjusted: ['cooked'], vent_cleared: ['vented'], clean_sample: ['cooked'],
  two_groups: ['packed'], label_repaired: ['packed'], labels_repaired: ['relabeled'], two_deliveries: ['packed'],
  chair_brace: ['frame', 'braced'], chair_joint: ['frame'], chair_part: ['frame', 'seat', 'braced'], chair_adjusted: ['frame', 'seat', 'braced'],
  cargo_packed: ['loaded', 'covered'], cargo_handed_over: ['handedOver'],
  evidence_attached: ['sealed'], evidence_layout: ['sealed'], annotated_copy: ['written'], two_column_copy: ['written'],
  light_placed: ['arranged'], cast_costume: ['arranged'], rehearsal_adapted: ['arranged', 'rehearsed'],
  dockets_paired: ['reconciled'], ink_evidence: ['reconciled', 'inked'], record_written: ['reconciled', 'written'], signatures_saved: ['sealed'],
};

// Replay facts, not elapsed time or a hard-coded number of steps. Route steps are
// the authority for object/effect; a history entry can supply the recorded outcome.
export function projectProgress(state, quest, step) {
  const run = state?.active?.questId === quest?.id ? state.active : null;
  const record = !run && quest?.id ? state?.completed?.[quest.id] : null;
  const last = record && state?.last?.questId === quest.id ? state.last : null;
  const routeId = run?.routeId ?? last?.routeId ?? record?.routeId;
  const route = quest?.routes?.find((r) => r.id === routeId) ?? (record ? quest?.routes?.[0] : null);
  const steps = route?.steps ?? [];
  const prefix = steps.slice(0, run ? run.stepIndex : record ? steps.length : 0);
  const history = run?.history ?? last?.history ?? record?.history ?? [];
  const entries = prefix.map((s) => {
    const played = history.find((h) => (typeof h === 'string' ? h : h?.stepId ?? h?.id) === s.id);
    return { ...s, effect: played?.effect ?? s.effect };
  });
  for (const h of history) {
    if (!h || typeof h !== 'object') continue;
    const id = h.stepId ?? h.id;
    if (!entries.some((s) => s.id === id) && h.object) entries.push(h);
  }
  // Completed work keeps its actual route history, including assisted physical work.
  // Family defaults would erase the difference between inspecting, repairing and replacing.
  const flags = {};
  const set = (...keys) => keys.forEach((key) => { flags[key] = true; });
  for (const s of entries) {
    const tag = String(s.effect ?? '').replace(/^assist:/, '');
    if (Object.hasOwn(CUES, tag)) set(...CUES[tag]);
  }
  const boxQuest = quest?.id === 'q09' || quest?.id === 'q12';
  const mealQuest = quest?.id === 'q10';
  flags.boxWork = boxQuest;
  flags.mealRun = mealQuest;
  flags.boxClosed = boxQuest && (record || entries.some((entry) => ['heat_box_built', 'vent_box_built', 'box_tested', 'pin_repaired', 'slat_repaired'].includes(String(entry.effect).replace(/^assist:/, ''))));
  flags.repairPin = quest?.id === 'q12' && entries.some((entry) => String(entry.effect).replace(/^assist:/, '') === 'pin_repaired');
  flags.repairSlat = quest?.id === 'q12' && entries.some((entry) => String(entry.effect).replace(/^assist:/, '') === 'slat_repaired');
  flags.boxVented = (boxQuest && routeId === 'b') || (mealQuest && routeId !== 'a');
  flags.boxReady = !!record || flags.boxClosed;
  flags.halfDelivered = mealQuest && entries.some((entry) => String(entry.effect).replace(/^assist:/, '') === 'half_delivered');
  flags.mealsDone = mealQuest && !!record;
  flags.stageStory = quest?.id === 'q13';
  const returnedBox = flags.stageStory ? state?.completed?.q12 : null;
  flags.stageRepair = returnedBox?.history?.some((entry) => entry.effect === 'slat_repaired' || entry.effect === 'assist:slat_repaired') ? 'slat'
    : returnedBox?.history?.some((entry) => entry.effect === 'pin_repaired' || entry.effect === 'assist:pin_repaired') ? 'pin' : null;
  flags.stageSolo = flags.stageStory && routeId === 'c';
  flags.stageSamples = quest?.id === 'q13' && routeId === 'b';
  flags.stageLabels = flags.stageStory && routeId === 'a';
  if (flags.stageStory) {
    const layout = steps.find((item) => item.savePlan === true && item.kind === 'layout');
    const placed = history.find((item) => item.stepId === layout?.id);
    const preview = !!layout && !!run && !placed && step?.id === layout.id;
    const plan = preview ? run.selection : placed?.plan ?? (placed && layout.solution.slice(0, -1));
    if (layout && plan) {
      flags.stagePlan = {};
      for (const slot of layout.layout.slots) {
        const options = layout.options.filter((item) => item.slot === slot.id);
        const index = options.findIndex((item) => plan.includes(item.id));
        if (index >= 0) flags.stagePlan[slot.id] = { index, label: options[index].label };
      }
    }
    flags.stagePlanPreview = preview;
  }
  return {
    flags, questId: quest?.id, routeId, complete: !!record, assisted: !!(last?.assisted ?? record?.assisted),
    stepTitle: step?.title, object: step?.object, runKey: run?.id ?? (record ? `${quest.id}:complete` : null),
  };
}

const RIG = {
  kitchen: 'npc_merchant', joinery: 'npc_villager', delivery: 'npc_merchant',
  scribe: 'master', stage: 'npc_villager', ledger: 'npc_merchant',
};

function releaseRig(rig) {
  if (!rig) return;
  rig.obj.removeFromParent();
  rig.dispose(); // owns the mixer; GLB geometry and tinted materials belong to the cache
  const skeletons = new Set();
  rig.obj.traverse((o) => { if (o.isSkinnedMesh && o.skeleton) skeletons.add(o.skeleton); });
  skeletons.forEach((s) => s.dispose()); // each cloned skeleton owns its GPU bone texture
}

function boundsInWorld(box, root) {
  const b = new THREE.Box3(new THREE.Vector3(box.min.x, box.min.y, box.min.z), new THREE.Vector3(box.max.x, box.max.y, box.max.z)).applyMatrix4(root.matrixWorld);
  const min = { x: b.min.x, y: b.min.y, z: b.min.z }, max = { x: b.max.x, y: b.max.y, z: b.max.z };
  // min/max are world AABBs. x/z/hw/hd/ry also work with the world's room-solid API.
  return { id: box.id, min, max, local: box, x: (min.x + max.x) / 2, z: (min.z + max.z) / 2, hw: (max.x - min.x) / 2, hd: (max.z - min.z) / 2, ry: 0 };
}

// A Vite build without the art kit still works. Read only names published by its
// manifest and only models belonging to the mounted family's representative quest.
function manifestLoader() {
  try { return Object.values(import.meta.glob('../../../assets-career-quests/manifest.json', { import: 'default' }))[0]; }
  catch { return null; } // plain Node / a build with no bundled kit
}
const KIT_QUEST = { kitchen: 'q01', joinery: 'q04', delivery: 'q05', scribe: 'q06', stage: 'q07', ledger: 'q08' };

/** One disposable 3D cluster. The controller owns positioning, collision and input. */
export function createCareerScene({ scene, quality = 'mid', reduced = false, groundY, registerPickables, unregisterPickables }) {
  let kit = null, rig = null, mountKey = null, generation = 0, disposed = false;
  let targets = [], solids = [], stepObject = null, selected = null, lastStep = null, runKey = null, synced = false;
  let artifactKey = null, excludedTarget = 'box';
  let observationObjects = new Set();
  let flashObject = null, flash = 0, flashColor = 0x9fdfb4;
  const worldPoint = new THREE.Vector3();

  function refreshTargets() {
    if (!kit) return;
    kit.group.updateWorldMatrix(true, true);
    kit.interactions.forEach((item) => {
      const target = targets.find((entry) => entry.id === item.id);
      if (!target) return;
      item.anchor.getWorldPosition(worldPoint);
      target.label = item.label;
      target.position.x = worldPoint.x; target.position.y = worldPoint.y; target.position.z = worldPoint.z;
    });
  }

  function highlight(t = 0) {
    if (!kit) return;
    for (const { id, cue, cueMaterial } of kit.interactions) {
      const signal = flash > 0 && id === flashObject, picked = id === selected, current = id === stepObject || observationObjects.has(id);
      cue.visible = signal || picked || current;
      if (!cue.visible) continue;
      const color = signal ? flashColor : picked ? 0x8de6d0 : 0xffd382;
      cueMaterial.color.setHex(color); cueMaterial.emissive.setHex(color);
      cueMaterial.opacity = signal || picked || reduced ? 0.96 : 0.78 + 0.18 * Math.sin(t * 3.2);
      cueMaterial.emissiveIntensity = signal ? 1.05 : 0.65;
    }
  }

  function unmount() {
    generation++;
    if (!kit) return;
    const old = kit; kit = null; mountKey = null; artifactKey = null;
    const oldRig = rig; rig = null;
    targets = []; solids = []; stepObject = selected = lastStep = runKey = flashObject = null; synced = false; flash = 0;
    try { unregisterPickables?.(OWNER); }
    finally {
      releaseRig(oldRig);
      old.dispose();
    }
  }

  async function attachRig(activeKit, family, token) {
    if (quality === 'low' || typeof document === 'undefined') return;
    try {
      const { createCharacter } = await import('../characters.js');
      if (generation !== token) return;
      const result = await createCharacter(RIG[family], { height: 1.61 });
      if (generation !== token || kit !== activeKit) { releaseRig(result); return; }
      if (!result) return;
      result.obj.traverse((o) => { if (o.isMesh) o.userData.careerObject = 'customer'; });
      result.obj.rotation.y = 0.17;
      activeKit.workerSocket.add(result.obj);
      activeKit.fallback.removeFromParent();
      rig = result;
    } catch { /* Art is optional; the procedural worker remains a pickable. */ }
  }

  async function attachArt(activeKit, family, token) {
    if (quality === 'low' || typeof document === 'undefined') return;
    const readManifest = manifestLoader();
    if (!readManifest) return;
    try {
      const manifest = await readManifest();
      if (generation !== token || !Array.isArray(manifest?.assets)) return;
      const { loadModel } = await import('../assets.js');
      if (generation !== token) return;
      const known = new Map(manifest.assets.map((spec) => [spec.file, spec]));
      const models = new Set(manifest.quest_kits?.[KIT_QUEST[family]] ?? []);
      if (family === 'joinery' || family === 'delivery' || family === 'stage') models.add('cq_prep');
      await Promise.all([...models].map(async (id) => {
        if (!/^cq_[a-z0-9_]+$/.test(id)) return;
        const spec = known.get(`${id}.glb`);
        if (!spec || !Array.isArray(spec.semantic_nodes)) return;
        const model = await loadModel(id);
        if (!model || generation !== token || kit !== activeKit) return;
        activeKit.attachArt(id, model.scene, spec.semantic_nodes);
      }));
    } catch { /* A missing/unavailable art piece leaves its playable fallback intact. */ }
  }

  function mount(location, family) {
    if (disposed || !location || !CAREER_FAMILIES.includes(family) || !Number.isFinite(location.x) || !Number.isFinite(location.z)) return null;
    const { x, z } = location;
    const y = Number.isFinite(location.y) ? location.y : groundY?.(x, z);
    const ry = Number.isFinite(location.ry) ? location.ry : 0;
    const key = JSON.stringify([location.id, location.roomKey, family, x, y, z, ry]);
    if (kit && key === mountKey) return kit.group;
    unmount();
    const activeKit = buildCareerWorkbench(family, { quality });
    kit = activeKit; mountKey = key;
    const root = kit.group;
    root.position.set(x, Number.isFinite(y) ? y : 0, z); root.rotation.y = ry;
    root.userData.careerLocation = location.id;
    // Establish neutral poses immediately; ready does not depend on the rig/GLB.
    kit.sync({ flags: {} }, { immediate: true });
    scene.add(root);
    targets = kit.interactions.map(({ id, object, label }) => ({ id, object, label, position: { x: 0, y: 0, z: 0 } }));
    refreshTargets();
    solids = kit.solids.map((box) => boundsInWorld(box, root));
    try { registerPickables?.(OWNER, root); }
    catch (error) { unmount(); throw error; }
    const token = generation;
    void attachRig(activeKit, family, token);
    void attachArt(activeKit, family, token);
    return root;
  }

  function setWorldArchive(world, family) {
    const entries = world.outcomes.filter((outcome) => outcome.family === family)
      .map((outcome) => ({ key: outcome.key, title: outcome.title, detail: `${outcome.questId.toUpperCase()} · ${outcome.objectives[0]}` }));
    for (const echo of world.echoes) {
      if (echo.toFamily !== family) continue;
      entries.push({ key: `echo:${echo.key}`, title: `Gợi từ ${echo.fromQuestId.toUpperCase()}`, detail: echo.text });
    }
    const nextKey = entries.map((item) => item.key).join('|');
    if (nextKey !== artifactKey) {
      kit.setArchive(entries);
      artifactKey = nextKey;
    }
  }

  function sync(state, quest, step, world = projectWorld(state?.completed), journal = null) {
    if (!kit) return;
    const progress = projectProgress(state, quest, step);
    const stepKey = step ? `${quest?.id}:${step.id}` : null;
    if (stepKey !== lastStep || (progress.runKey !== runKey && !progress.complete)) selected = null;
    lastStep = stepKey; stepObject = targets.some((target) => target.id === progress.object) ? progress.object : null;
    observationObjects = new Set(step?.kind === 'evidence' ? step.options.filter((option) => step.observations.required.includes(option.id)).map((option) => option.object) : []);
    const immediate = reduced || !synced || (runKey !== progress.runKey && !progress.complete);
    runKey = progress.runKey; synced = true;
    kit.setNpcLabel(typeof quest?.npc === 'string' ? quest.npc : quest?.npc?.name, quest?.chapter && journal?.npc?.lessons?.length ? 'An có phép kiểm tự làm · cùng nghiệm thu' : 'Xác nhận yêu cầu · bàn giao');
    setWorldArchive(world, quest?.family);
    kit.sync(progress, { immediate });
    excludedTarget = quest?.id === 'q09' || quest?.id === 'q12' ? 'chair' : 'box';
    targets = kit.interactions.filter((item) => item.id !== excludedTarget)
      .map(({ id, object, label }) => ({ id, object, label, position: { x: 0, y: 0, z: 0 } }));
    refreshTargets(); highlight();
  }

  function selectObject(id) {
    if (id == null) { selected = null; highlight(); return false; }
    if (!targets.some((target) => target.id === id)) return false;
    selected = id; highlight(); return true;
  }

  function effect(event) {
    if (!kit || reduced || !event || !ACCEPTED.has(event.type)) return;
    // Main sends only events for successful store commits. Persistent transforms
    // still come from sync, so playback and resume converge on the same layout.
    flashObject = event.object ?? (event.type === 'complete' ? 'customer' : stepObject);
    flashColor = event.type === 'assist' ? 0xf6c484 : 0xa3e6b9;
    flash = 1.05;
    kit.effect({ ...event, object: flashObject });
    if (rig && (event.type === 'complete' || flashObject === 'customer')) {
      if (rig.has('bow')) rig.play('bow'); else if (rig.has('wave')) rig.play('wave');
    }
    highlight();
  }

  function update(dt, t) {
    if (!kit || reduced) return;
    const delta = Number.isFinite(dt) ? Math.max(0, Math.min(dt, 0.1)) : 0;
    const time = Number.isFinite(t) ? t : 0;
    flash = Math.max(0, flash - delta);
    kit.update(delta, time);
    rig?.update(delta);
    highlight(time);
  }

  return {
    mount, sync, selectObject, effect, update, unmount,
    dispose() { if (disposed) return; disposed = true; unmount(); },
    get group() { return kit?.group ?? null; },
    get targets() { if (kit) refreshTargets(); return targets; },
    get ready() { return !!kit; },
    get solids() { return solids; },
  };
}
