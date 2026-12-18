import * as THREE from 'three';
import { getLang, tx, registerCanvasRedraw } from '../i18n.js';

const CHAPTER_QUESTS = new Set(['q11', 'q12', 'q13']);
const NO_RAYCAST = () => {};
const NAME = 'AN · HỌC VIỆC';
const OFFSET = [2.7, 0, 1.1]; // Workbench-local; the player's +Z approach stays clear.
const LEARN_YAW = Math.atan2(-OFFSET[0], 4 - OFFSET[2]);
const CHECK_YAW = -Math.PI / 2;

function shortLine(value) {
  const text = String(value ?? '').normalize('NFC').replace(/\s+/gu, ' ').trim();
  const chars = Array.from(text);
  if (chars.length <= 60) return text;
  const prefix = chars.slice(0, 60).join('');
  const end = prefix.lastIndexOf(' ');
  return (end > 30 ? prefix.slice(0, end) : prefix).trimEnd();
}

/** Read-only projection: assisted completion never manufactures a learned lesson. */
export function helperProjection(state, journal) {
  const lessons = Array.isArray(journal?.npc?.lessons) ? journal.npc.lessons : [];
  const lessonCount = new Set(lessons.map((lesson) => typeof lesson === 'string' ? lesson : lesson?.id)
    .filter((id) => typeof id === 'string' && id.length > 0)).size;
  const trained = lessonCount > 0;
  const chapterComplete = !!state?.completed?.q13;
  const assisted = !!state?.completed?.q11 && !trained;
  const mode = chapterComplete ? (trained ? 'checking' : 'practice') : trained ? 'trained' : assisted ? 'assisted' : 'learning';
  const status = chapterComplete
    ? trained ? 'ĐANG ĐỐI CHIẾU · CÙNG NGHIỆM THU' : 'BÀN LUYỆN · KIỂM CÙNG NGƯỜI HƯỚNG DẪN'
    : trained ? `ĐÃ TỰ KIỂM · ${lessonCount} PHÉP KIỂM` : assisted ? 'ĐÃ CÙNG LÀM · CÒN KHÂU CẦN LUYỆN' : 'HỌC TỪNG KHÂU · KIỂM TRƯỚC KHI GIAO';
  const source = Array.isArray(journal?.npc?.lines) ? journal.npc.lines : [];
  const lines = source.filter((line) => typeof line === 'string' && line.trim()).slice(0, 2).map(shortLine);
  return { lessonCount, trained, chapterComplete, assisted, mode, status, lines };
}

function positionOf(location) {
  if (!Number.isFinite(location?.x) || !Number.isFinite(location?.z)) return null;
  return {
    x: location.x, y: Number.isFinite(location.y) ? location.y : 0,
    z: location.z, ry: Number.isFinite(location.ry) ? location.ry : 0,
    id: location.id, roomKey: location.roomKey,
  };
}

function belongsTo(location, family) {
  return !!location && (!location.id || !family || location.id === family || location.id.startsWith(`${family}-`));
}

// Match scene.js ownership: only the mixer and per-clone skeletons are ours.
function releaseRig(rig) {
  if (!rig) return;
  rig.obj.removeFromParent();
  try { rig.dispose(); }
  finally {
    const skeletons = new Set();
    rig.obj.traverse((object) => { if (object.isSkinnedMesh && object.skeleton) skeletons.add(object.skeleton); });
    skeletons.forEach((skeleton) => skeleton.dispose());
  }
}

/** One cosmetic apprentice, driven exclusively by the controller's sync/update. */
export function createChapterScene({ scene, quality = 'mid', reduced = false } = {}) {
  const root = new THREE.Group(); root.name = 'career-chapter'; root.visible = false;
  const helper = new THREE.Group(); helper.name = 'career-helper:an'; helper.position.fromArray(OFFSET); root.add(helper);
  const actor = new THREE.Group(); actor.name = 'career-helper:rig-socket'; helper.add(actor);
  const resources = new Set();
  let disposed = false, active = false, generation = 0, rig = null, loading = false;
  let stageLocation = null, stageRequest = null, projection = helperProjection();
  let label = null, labelKey = '', gestureKey = '', elapsed = 0;
  const own = (resource) => { resources.add(resource); return resource; };
  const unit = own(new THREE.BoxGeometry(1, 1, 1));
  const material = (color) => own(new THREE.MeshStandardMaterial({ color, roughness: 0.9 }));
  const wood = material(0x63412d), paper = material(0xf3e8c8), cover = material(0x316760), ink = material(0x655c49);
  function cosmetic(object) {
    object.userData.careerCosmetic = true;
    object.raycast = NO_RAYCAST;
    return object;
  }
  function box(parent, name, size, at, mat) {
    const mesh = cosmetic(new THREE.Mesh(unit, mat)); mesh.name = `career-helper:${name}`;
    mesh.scale.fromArray(size); mesh.position.fromArray(at); mesh.receiveShadow = true;
    parent.add(mesh); return mesh;
  }
  // A named wooden sign and reading rest, never a geometric stand-in for a person.
  const stand = new THREE.Group(); stand.name = 'career-helper:nameplate-stand'; stand.position.set(0.64, 0, 0.08); helper.add(stand);
  box(stand, 'sign-foot', [0.47, 0.035, 0.31], [0, 0.018, 0], wood);
  box(stand, 'sign-post', [0.045, 0.68, 0.045], [0, 0.36, 0], wood);
  box(stand, 'reading-rest', [0.57, 0.035, 0.42], [0, 0.72, 0], wood);
  const work = new THREE.Group(); work.name = 'career-helper:checking-work'; helper.add(work);
  const book = new THREE.Group(); book.name = 'career-helper:lesson-book'; work.add(book);
  box(book, 'book-cover', [0.39, 0.025, 0.26], [0, 0, 0], cover);
  box(book, 'book-left-page', [0.178, 0.012, 0.23], [-0.094, 0.019, 0], paper);
  box(book, 'book-right-page', [0.178, 0.012, 0.23], [0.094, 0.019, 0], paper);
  const receipt = new THREE.Group(); receipt.name = 'career-helper:check-receipt'; work.add(receipt);
  box(receipt, 'receipt-paper', [0.15, 0.006, 0.23], [0, 0, 0], paper);
  for (let i = 0; i < 3; i++) box(receipt, `receipt-line-${i}`, [0.1, 0.003, 0.007], [0, 0.005, -0.06 + i * 0.045], ink);
  const checkPose = {
    lean: 0.1,
    bones: [
      ['LeftArm', 'LeftForeArm', [0.22, -0.67, 0.71]],
      ['LeftForeArm', 'LeftHand', [-0.26, 0.25, 0.93]],
      ['RightArm', 'RightForeArm', [0.2, -0.63, 0.75]],
      ['RightForeArm', 'RightHand', [-0.23, 0.32, 0.91]],
    ],
  };
  const handPoint = new THREE.Vector3();

  function ensureLabel() {
    if (label || typeof document === 'undefined') return;
    const canvas = document.createElement('canvas'); canvas.width = 1024; canvas.height = 320;
    const context = canvas.getContext('2d');
    if (!context) return;
    const texture = own(new THREE.CanvasTexture(canvas)); texture.colorSpace = THREE.SRGBColorSpace;
    const mat = own(new THREE.SpriteMaterial({ map: texture, depthWrite: false, toneMapped: false }));
    const sprite = cosmetic(new THREE.Sprite(mat)); sprite.name = 'career-helper:nameplate';
    sprite.scale.set(1.75, 0.55, 1); helper.add(sprite);
    label = { canvas, context, texture, sprite };
  }

  function paintLabel(forceLang = null) {
    ensureLabel();
    const lg = forceLang || getLang();
    const key = JSON.stringify([lg, projection.status, projection.lines]);
    if (!label || key === labelKey) return;
    labelKey = key;
    const { context: c, canvas, texture } = label;
    if (!texture._hqLangBound) {
      texture._hqLangBound = true;
      registerCanvasRedraw(texture, (lang) => { labelKey = ''; paintLabel(lang); });
    }
    c.clearRect(0, 0, canvas.width, canvas.height);
    c.fillStyle = '#eee0be'; c.fillRect(0, 0, canvas.width, canvas.height);
    c.fillStyle = projection.trained ? '#386d62' : '#94683c'; c.fillRect(0, 0, 14, canvas.height);
    c.strokeStyle = '#b59a65'; c.lineWidth = 3; c.strokeRect(24, 12, 976, 296);
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillStyle = '#2c3530'; c.font = '600 48px "Segoe UI", sans-serif'; c.fillText(tx(NAME, lg), 512, 58, 950);
    c.fillStyle = '#285247'; c.font = '600 36px "Segoe UI", sans-serif'; c.fillText(tx(projection.status, lg), 512, 145, 950);
    c.fillStyle = '#343b32'; c.font = '34px "Segoe UI", sans-serif';
    c.fillText(tx(projection.trained ? 'Đối chiếu trước khi bàn giao' : 'Làm mẫu · cùng kiểm · tự làm lại', lg), 512, 228, 950);
    texture.needsUpdate = true;
  }

  function setGesture() {
    if (!rig) return;
    rig.setBase?.('idle');
    const key = `${projection.mode}:${projection.lessonCount}`;
    if (key === gestureKey) return;
    const previous = gestureKey; gestureKey = key;
    if (reduced) return;
    const gesture = projection.trained && previous ? 'bow' : 'wave';
    if (rig.has(gesture)) rig.play(gesture);
    else if (rig.has('idle')) rig.play('idle');
  }

  async function attachRig(token) {
    try {
      const { createCharacter } = await import('../characters.js');
      if (disposed || !active || generation !== token) return;
      const result = await createCharacter('npc_villager', { height: 1.45 });
      if (disposed || !active || generation !== token) { releaseRig(result); return; }
      if (!result) return;
      result.obj.traverse(cosmetic);
      actor.add(result.obj); rig = result; gestureKey = '';
      setGesture(); publish(); poseWork(0);
    } catch { /* The named sign and book remain; never synthesize a person. */ }
    finally { if (generation === token) loading = false; }
  }

  function publish() {
    const state = { lessonCount: projection.lessonCount, trained: projection.trained, chapterComplete: projection.chapterComplete };
    root.userData.careerHelperState = state;
    helper.userData.careerHelperState = { ...state };
    if (rig) rig.obj.userData.careerHelperState = { ...state };
    root.userData.careerHelperMode = projection.mode;
    root.userData.careerHelperLines = projection.lines.slice();
  }

  function poseWork(time) {
    const checking = projection.mode === 'checking' || projection.mode === 'practice';
    const holding = !!rig && (projection.trained || checking);
    actor.rotation.y = checking ? CHECK_YAW : LEARN_YAW;
    stand.visible = !rig || !holding;
    work.rotation.set(0, holding ? actor.rotation.y : 0, 0);
    work.position.set(0.64, 0.77, 0.08);
    if (holding) {
      work.position.set(0, 0.92, 0.28).applyAxisAngle(THREE.Object3D.DEFAULT_UP, actor.rotation.y);
      const hand = rig.hand?.(false);
      if (hand) {
        helper.updateWorldMatrix(true, true); hand.getWorldPosition(handPoint);
        helper.worldToLocal(handPoint); work.position.copy(handPoint); work.position.y += 0.035;
      }
      checkPose.bones[3][2][0] = -0.23 + (checking && !reduced ? Math.sin(time * 1.8) * 0.075 : 0);
      if (rig.pose) rig.pose(checkPose, reduced ? 0 : time);
      else rig.hold?.(reduced ? 0 : time);
    }
    book.visible = projection.trained || checking;
    book.rotation.z = holding ? -0.08 : 0;
    receipt.position.set(book.visible ? 0.07 : 0, 0.045, 0.01);
    receipt.rotation.y = projection.trained ? -0.15 : 0.13;
    // Visibly compare the slip against an open book, also on the low-quality rest.
    if (checking && !reduced) {
      receipt.position.x += Math.sin(time * 1.8) * 0.055;
      receipt.position.y += (1 - Math.cos(time * 1.8)) * 0.018;
    }
    if (label) label.sprite.position.set(rig ? 0 : 0.64, rig ? 1.98 : 1.38, 0.08);
  }

  function hide() {
    if (active || loading) { generation++; loading = false; }
    active = false; root.visible = false; root.removeFromParent();
  }

  function mount(location) {
    if (disposed || !scene || !location) { hide(); return; }
    active = true; root.visible = true;
    root.position.set(location.x, location.y, location.z); root.rotation.y = location.ry;
    root.userData.careerLocation = location.id;
    if (root.parent !== scene) scene.add(root);
    paintLabel(); setGesture(); publish(); poseWork(reduced ? 0 : elapsed);
    if (!rig && !loading && quality !== 'low' && typeof document !== 'undefined') {
      loading = true; void attachRig(generation);
    }
  }

  function resolveStage() {
    if (stageRequest) return;
    const token = generation;
    // Usually cached from Q13's workbench. Resolve the existing location cache on
    // restored saves that open another family first; never anchor An to that bench.
    const request = import('./locations.js').then(({ workbenchLocation }) => {
      if (disposed || generation !== token || !projection.chapterComplete) return;
      stageLocation = positionOf(workbenchLocation({ family: 'stage' }));
      if (stageLocation) mount(stageLocation);
    }).catch(() => { /* An unavailable stage must not put a finale in another family. */ })
      .finally(() => { if (stageRequest === request) stageRequest = null; });
    stageRequest = request;
  }

  function sync(state, quest, location, journal) {
    if (disposed) return;
    projection = helperProjection(state, journal);
    const point = positionOf(location);
    if ((quest?.family === 'stage' || quest?.id === 'q13') && belongsTo(point, 'stage')) stageLocation = point;
    if (projection.chapterComplete) {
      if (stageLocation) mount(stageLocation);
      else { hide(); resolveStage(); }
      return;
    }
    const relevant = CHAPTER_QUESTS.has(quest?.id)
      && (state?.active?.questId === quest.id || !!state?.completed?.[quest.id]);
    if (!relevant || !belongsTo(point, quest?.family)) { hide(); return; }
    mount(point);
  }

  function update(dt = 0, time) {
    if (disposed || !active) return;
    const delta = Number.isFinite(dt) ? Math.max(0, Math.min(dt, 0.1)) : 0;
    elapsed = Number.isFinite(time) ? time : elapsed + delta;
    if (!reduced) rig?.update(delta);
    poseWork(reduced ? 0 : elapsed);
  }

  function dispose() {
    if (disposed) return;
    disposed = true; generation++; active = loading = false;
    root.visible = false; root.removeFromParent();
    const oldRig = rig; rig = null;
    try { releaseRig(oldRig); }
    finally {
      root.clear(); resources.forEach((resource) => resource.dispose()); resources.clear();
      label = null; stageLocation = stageRequest = null;
    }
  }

  function pause() {
    if (disposed) return;
    hide(); generation++; // Also invalidate a stage-location request while keeping the rig.
  }

  root.traverse(cosmetic); publish();
  return { sync, update, pause, dispose, get group() { return active && !disposed ? root : null; } };
}
