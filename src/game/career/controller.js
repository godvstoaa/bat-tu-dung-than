import { QUESTS, projectWorld, questById, routeSteps } from './content.js';
import { startQuest, startPractice, chooseAction, assistQuest, cancelQuest, currentStep } from './core.js';
import { EVIDENCE_CONFIRM } from './interactions.js';
import { careerJournal } from './story.js';
import { createCareerStore } from './store.js';
import { careerProfile } from './profile.js';
import { createCareerUI } from './ui.js';
import { createCareerScene } from './scene.js';
import { createCareerFinale } from './finale.js';
import { createChapterScene } from './chapter-scene.js';
import { careerLocations, locationFor, workbenchLocation } from './locations.js';
import { setOpenSpots, clearOpenSpots, setRoomExtraSpots, clearRoomExtraSpots } from '../rooms.js';
import { setRoomSolids, clearRoomSolids } from '../obstacles.js';
import { bell, knock, paddle } from '../audio.js';

const OWNER = 'career-workbench';
const THRESHOLD = 5.8;

/** Local story controller. No economic, cloud or date-of-birth payload is written. */
export function createCareerController({ root, storage, getGameState, renderer, getPosition, navigate, stopMovement, lockInput, toast, reduced = false, onStateChange = null, onChange = null }) {
  let profile = careerProfile(getGameState()), store = null, state = null, pending = null;
  let world = projectWorld();
  let selectedQuest = 'q01', selectedObject = null, view = null, sceneKey = null, focused = false, paused = false, destroyed = false;
  let nearBefore = null, poll = 0, sourceRef = getGameState().player, incarnationRef = getGameState().incarnation;
  const knownRooms = new Set();
  const quality = renderer.lowQuality || renderer.info?.()?.quality === 'low' ? 'low' : 'mid';
  const scene = createCareerScene({ scene: renderer.scene, quality, reduced, groundY: renderer.groundY, registerPickables: renderer.registerPickables, unregisterPickables: renderer.unregisterPickables });
  const finale = createCareerFinale({ scene: renderer.scene, quality, reduced });
  const apprentice = createChapterScene({ scene: renderer.scene, quality, reduced });
  const ui = createCareerUI({
    root,
    onChooseQuest(id) { open(id); },
    onBoard() { board(); },
    onChooseRoute(id) { begin(id); },
    onSelectObject(id) { selectObject(id); },
    onOption(id) { act(id); },
    onGo() { go(); },
    onClose() { close(); },
    onAssist() { if (canAct()) apply(assistQuest(state)); },
    onCancel() { apply(cancelQuest(state)); },
    onRetry() { retry(); },
    onExport() { exportSave(); },
    onReplay() { view = 'board'; unfocus(); board(selectedQuest); },
    onPractice(questId, routeId, stepId) {
      if (!state || paused || pending || store.status.blocked || store.status.failed) return;
      if (apply(startPractice(state, questId, routeId, stepId))) go();
    },
  });
  const openButton = document.createElement('button');
  openButton.type = 'button'; openButton.id = 'hq-career'; openButton.className = 'hq-dbtn';
  openButton.setAttribute('aria-label', 'Chân Nghề · Sổ nhiệm vụ 3D');
  const icon = document.createElement('b'); icon.setAttribute('aria-hidden', 'true'); icon.textContent = '⚒';
  const label = document.createElement('span'); label.textContent = 'Chân Nghề'; openButton.append(icon, label);
  openButton.onclick = () => open();
  (root.querySelector('.hq-dock') || root).append(openButton);

  function getSummary() {
    // Deterministic read-only projection: strictly omits mutable selectedQuest/view state.
    const jr = careerJournal(state);
    const projected = projectWorld(state?.completed);
    const completedMap = {};
    for (const qId of Object.keys(state?.completed || {}).sort()) {
      const rec = state.completed[qId];
      if (!rec) continue;
      completedMap[qId] = Object.freeze({
        questId: rec.questId,
        routeId: rec.routeId,
        assisted: Boolean(rec.assisted),
      });
    }
    const completedQuestIds = Object.freeze(Object.keys(completedMap));
    const outcomeKeys = Object.freeze((projected.outcomes || []).map((item) => item.key));
    return Object.freeze({
      active: state?.active
        ? Object.freeze({
            questId: state.active.questId,
            routeId: state.active.routeId,
            stepIndex: state.active.stepIndex,
            practice: Boolean(state.active.practice),
          })
        : null,
      carrying: Boolean(state?.active && questById(state.active.questId)?.family === 'delivery' && state.active.stepIndex >= 2),
      chapters: jr.chapters,
      completed: Object.freeze(completedMap),
      completedCount: completedQuestIds.length,
      completedQuestIds,
      earned: jr.earned,
      echoes: projected.echoes || [],
      journal: jr,
      lessons: jr.npc?.lessons || [],
      memories: jr.memories,
      methods: Object.freeze([...(state?.methods || [])]),
      next: jr.next,
      npc: jr.npc,
      npcLines: jr.npc?.lines || [],
      outcomeKeys,
      outcomes: projected.outcomes || [],
      practice: jr.practice,
      totalCompleted: completedQuestIds.length,
      totalQuests: QUESTS.length,
    });
  }
  function emitStateChange(event = null) {
    if (!onStateChange && !onChange) return;
    const summary = getSummary();
    onStateChange?.(summary, event);
    onChange?.(summary, event);
  }
  function practiceStep(questId, routeId, stepId) {
    if (destroyed || paused || !state || pending || store.status.blocked || store.status.failed) return false;
    if (!apply(startPractice(state, questId, routeId, stepId))) return false;
    go();
    return true;
  }
  function readCheckpoint(checkpoint) {
    state = checkpoint;
    world = projectWorld(checkpoint?.completed);
  }
  function bindStore() {
    store?.dispose(); pending = null;
    store = createCareerStore({ storage, profileId: profile.profileId });
    readCheckpoint(store.load());
    selectedQuest = state?.active?.questId || state?.last?.questId || 'q01';
  }
  function currentQuest() { return questById(state?.active?.questId || selectedQuest); }
  function refreshHud() {
    const q = questById(state?.active?.questId);
    ui.updateHud({ state, quest: q, step: state ? currentStep(state) : null, visible: !paused && !!state?.active, journal: careerJournal(state, q?.id) });
    openButton.dataset.failed = String(!!store?.status.failed || !!store?.status.blocked);
    openButton.title = store?.status.failed || store?.status.blocked ? 'Chưa lưu được tiến trình nghề — mở để xem cách khôi phục' : 'Mở sổ nhiệm vụ nghề';
  }
  function destination() {
    const q = currentQuest(), run = state?.active;
    let step = run ? currentStep(state) : null;
    if (q?.family === 'delivery' && run && !step?.location) {
      const previous = routeSteps(run.questId, run.routeId).slice(0, run.stepIndex + 1).reverse().find((s) => s.location);
      if (previous) step = { ...step, location: previous.location };
    }
    const location = locationFor(q, step);
    if (q?.id === 'q10' && location.id === 'delivery-end') return { ...location, label: 'Trạm cơm xa · Đổi ca' };
    if (q?.id === 'q10' && location.id === 'delivery-checkpoint') return { ...location, label: 'Trạm cơm gần · Đội đường' };
    return location;
  }
  function nearLocation(location = destination()) {
    const p = getPosition();
    return !!location && Math.hypot(p.x - location.standing.x, p.z - location.standing.z) <= (state?.active && currentStep(state)?.location ? 2 : THRESHOLD) && Math.abs((p.y || 0) - location.y) < 3.5;
  }
  function unregister() {
    clearOpenSpots(OWNER); clearRoomSolids(OWNER);
    for (const key of knownRooms) clearRoomExtraSpots(key, OWNER);
    knownRooms.clear();
  }
  function syncScene() {
    if (!state || paused || destroyed) return;
    const q = currentQuest(); if (!q) return;
    const step = state.active ? currentStep(state) : null;
    const dest = destination();
    // A delivery has a real leg between work areas. Other families use one fixed workshop.
    const location = q.family === 'delivery' ? dest : workbenchLocation(q);
    const key = `${location.id}:${q.family}`;
    if (sceneKey !== key) {
      unfocus(); unregister(); scene.mount(location, q.family); sceneKey = key;
      setRoomSolids(OWNER, scene.solids || []);
      const spot = { id: 'workbench', kind: 'career', name: location.label, verb: 'Chân Nghề · mở công việc', x: location.standing.x, z: location.standing.z, floorY: location.y, r: 2.5 };
      if (location.roomKey) { setRoomExtraSpots(location.roomKey, OWNER, [spot]); knownRooms.add(location.roomKey); }
      else setOpenSpots(OWNER, [spot]);
    }
    const journal = careerJournal(state, q.id);
    scene.sync(state, q, step, world, journal);
    apprentice.sync(state, q, workbenchLocation(q), journal);
    finale.sync(state, q, workbenchLocation(q));
  }
  function focus() {
    if (focused || !nearLocation()) return;
    const q = currentQuest(), location = q.family === 'delivery' ? destination() : workbenchLocation(q);
    stopMovement(); lockInput(true); focused = true;
    const atRear = q.family === 'stage' && destination().id === 'stage-rear';
    renderer.focusWorkbench({ x: location.x, y: location.y + (atRear ? 0.28 : 0.95), z: location.z - 0.25, yaw: location.ry || 0, pitch: atRear ? 0.25 : 0.74, dist: atRear ? 7.85 : q.family === 'stage' ? 11 : 9 });
    root.classList.add('hq-career-working');
  }
  function unfocus() {
    if (focused) { renderer.restoreWorkbench(); lockInput(false); }
    focused = false; root.classList.remove('hq-career-working');
  }
  function board(id = selectedQuest) {
    if (id) selectedQuest = id;
    view = 'board'; unfocus();
    ui.showBoard({ state, profile, quests: QUESTS, selectedQuest, world, journal: careerJournal(state, selectedQuest) }); refreshHud();
  }
  function showRun(message = '') {
    if (!state?.active) return;
    const q = questById(state.active.questId), step = currentStep(state), near = nearLocation();
    view = 'run'; selectedQuest = q.id;
    if (near) focus(); else unfocus();
    ui.showRun({ state, quest: q, step, near, selectedObject, targets: scene.targets, message, world, journal: careerJournal(state, q.id) });
    refreshHud();
  }
  function recovery(message = '') {
    view = 'recovery'; unfocus();
    ui.showRecovery({ status: { ...store.status, message } }); refreshHud();
  }
  function open(id = null) {
    if (destroyed || paused) return;
    if (!state || store.status.blocked || store.status.failed || pending) { recovery(); return; }
    if (state.active && (!id || id === state.active.questId)) { selectedQuest = state.active.questId; syncScene(); showRun(); return; }
    if (state.active && id !== state.active.questId) { toast('Đang có một đơn dở. Tiếp tục hoặc trả đơn ấy trước khi nhận việc khác.'); showRun(); return; }
    selectedObject = null; if (id) selectedQuest = id;
    syncScene(); board();
  }
  function begin(routeId) {
    if (!state || pending || store.status.blocked) return;
    if (apply(startQuest(state, selectedQuest, routeId))) go();
  }
  function canAct(object = null) {
    if (!state?.active || pending || paused || store.status.blocked || store.status.failed) return false;
    if (!nearLocation()) { toast('Hãy tới đúng bàn hoặc điểm giao trước khi xác nhận.'); showRun(); return false; }
    const step = currentStep(state);
    const evidenceObjects = step?.kind === 'evidence' ? step.options.map((option) => option.object).filter(Boolean) : [];
    if (object && object !== step?.object && !evidenceObjects.includes(object)) { toast(selectedObject ? 'Đạo cụ đang chọn thuộc khâu khác. Chọn vật được đánh dấu trên bàn.' : 'Chọn đạo cụ có khung sáng trong cảnh, hoặc nút tên đạo cụ ở bảng.'); return false; }
    return true;
  }
  function selectObject(id) {
    if (!state?.active || !nearLocation() || !scene.selectObject(id)) return false;
    selectedObject = id; showRun(); return true;
  }
  function observeObject(id) {
    if (!selectObject(id)) return false;
    const step = currentStep(state);
    if (step?.kind !== 'evidence') return true;
    const observation = step.options.find((option) => option.object === id && option.id !== EVIDENCE_CONFIRM);
    if (observation && !step.observations.reject.includes(observation.id)) return act(observation.id);
    if (observation) toast('Vật này chưa chứng minh được suy đoán trên thẻ. Hãy đọc dấu hiệu và chọn căn cứ muốn giữ.');
    return true;
  }
  function act(id) {
    const step = state?.active && currentStep(state);
    const option = step?.options.find((item) => item.id === id);
    if (step?.kind === 'evidence') {
      if (!canAct()) return false;
      if (id !== EVIDENCE_CONFIRM && (!option || option.object !== selectedObject)) {
        toast('Chọn đúng vật mang dấu hiệu trước khi ghi căn cứ.'); return false;
      }
    } else if (!canAct(selectedObject || '__none__')) return false;
    return apply(chooseAction(state, id));
  }
  function apply(result) {
    if (!result?.ok) { if (result?.message) toast(result.message); return false; }
    if (!store.commit(result.state)) {
      pending = result; recovery('Chưa ghi được mốc nghề. Cảnh và tiến trình trước đó vẫn được giữ.'); return false;
    }
    accepted(result); return true;
  }
  function accepted(result) {
    readCheckpoint(store.read()); pending = null;
    const event = result.event;
    if (event?.questId) selectedQuest = event.questId;
    const prior = selectedObject;
    if (['step', 'complete', 'assist', 'start', 'cancel'].includes(event?.type)) selectedObject = null;
    syncScene();
    if (selectedObject) scene.selectObject(selectedObject);
    if (event && ['step', 'complete', 'assist'].includes(event.type)) {
      scene.effect(event);
      if (!reduced) renderer.playWorkAction(event.object, (workbenchLocation(currentQuest()).ry || 0) + Math.PI);
      if (event.object === 'pot') paddle(0.045); else knock(event.object === 'chair' ? 650 : 1100, 0.07);
    }
    if (event?.type === 'complete') {
      unfocus(); bell(440, 0.08); view = 'result';
      const quest = currentQuest();
      ui.showResult({ state, quest, world, journal: careerJournal(state, quest.id), practice: event.practice, message: result.message });
      toast(result.message || 'Đã lưu dấu ấn nghề.');
    } else if (event?.type === 'cancel') { board(); }
    else if (state.active) { if (prior && event?.type === 'select') selectedObject = prior; showRun(result.message); }
    refreshHud();
    emitStateChange(event);
  }
  function close() { view = null; selectedObject = null; scene.selectObject(null); ui.close(); unfocus(); refreshHud(); }
  function go() {
    if (!state) return;
    const location = destination(), p = getPosition(), q = currentQuest();
    close(); syncScene();
    if (nearLocation(location)) { showRun(); return; }
    const carrying = !!state.active && q.family === 'delivery' && state.active.stepIndex >= 2;
    navigate(location, { walk: carrying || (!location.roomKey && Math.hypot(p.x - location.standing.x, p.z - location.standing.z) < 150), carrying, onArrive: () => { if (!paused && state?.active) showRun(); }, onRefused: () => showRun() });
  }
  function retry() {
    if (!store.retry()) { recovery(); return; }
    if (pending) {
      const result = pending;
      if (store.commit(result.state)) { accepted(result); return; }
      recovery(); return;
    }
    readCheckpoint(store.read());
    if (!state) { recovery(); return; }
    syncScene(); open();
  }
  function exportSave() {
    const blob = new Blob([store.exportText()], { type: 'application/json' });
    const url = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = url; a.download = 'huyenquan-chan-nghe-backup.json'; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  function update(dt, time) {
    if (paused || destroyed) return;
    scene.update(reduced ? 0 : dt, time);
    finale.update(dt, time, getPosition());
    apprentice.update(dt, time);
    poll -= dt; if (poll > 0) return; poll = 0.2;
    const g = getGameState();
    if (g.player !== sourceRef || g.incarnation !== incarnationRef) {
      sourceRef = g.player; incarnationRef = g.incarnation;
      const next = careerProfile(g);
      if (next.profileId !== profile.profileId) { close(); unregister(); scene.unmount(); sceneKey = null; profile = next; bindStore(); syncScene(); emitStateChange({ type: 'profile' }); }
      else profile = next;
    }
    if (!state) return;
    const near = nearLocation();
    if (near !== nearBefore) { nearBefore = near; if (view === 'run') showRun(); }
    if (sceneKey && scene.group && !near && !view && Math.hypot(getPosition().x - destination().x, getPosition().z - destination().z) > 100) scene.group.visible = false;
    else if (scene.group) scene.group.visible = true;
    refreshHud();
  }
  function pause() { if (paused) return; close(); paused = true; unregister(); scene.unmount(); apprentice.pause(); finale.sync(null, null, null); sceneKey = null; refreshHud(); }
  function resume() { if (destroyed) return; paused = false; syncScene(); refreshHud(); }
  bindStore(); careerLocations(); syncScene(); refreshHud();
  return {
    open, close, go, update, pause, resume, selectObject, observeObject, getSummary, practiceStep,
    handleStation(st) { if (st?.data?.kind !== 'career') return false; open(); return true; },
    get isOpen() { return ui.isOpen; }, get working() { return focused; },
    get state() { return state; }, get step() { return state ? currentStep(state) : null; }, get targets() { return scene.targets; }, get status() { return store.status; },
    get location() { return destination(); },
    get carrying() { return !!state?.active && currentQuest()?.family === 'delivery' && state.active.stepIndex >= 2; },
    dispose() { if (destroyed) return; pause(); destroyed = true; unregister(); scene.dispose(); apprentice.dispose(); finale.dispose(); ui.destroy(); store.dispose(); openButton.remove(); },
  };
}
