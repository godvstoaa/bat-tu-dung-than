import * as THREE from 'three';

const STAGE_Y = 0.335;
const withoutAssist = (effect) => String(effect || '').replace(/^assist:/, '');

function performed(state, quest) {
  const active = state?.active?.questId === 'q07' ? state.active : null;
  const record = state?.completed?.q07;
  const histories = [...(active?.history || []), ...(record?.history || [])];
  if (histories.some((entry) => ['rehearsal_adapted', 'stage_performed'].includes(withoutAssist(entry?.effect)))) return true;
  if (record) return true;
  if (!active || !quest?.routes) return false;
  const route = quest.routes.find((item) => item.id === active.routeId);
  const current = route?.steps?.[active.stepIndex]?.id;
  return typeof current === 'string' && /q07[ab]-(rehearse|perform)/.test(current);
}

function actor(index, low) {
  const group = new THREE.Group();
  group.name = `career-finale:performer-${index + 1}`;
  const resources = [];
  const material = (name, color) => {
    const value = new THREE.MeshStandardMaterial({ color, roughness: 0.88 });
    resources.push(value); return value;
  };
  const geo = (value) => { resources.push(value); return value; };
  const robe = material('robe', index ? 0x7e5143 : 0x316760);
  const trim = material('trim', 0xb38a56);
  const skin = material('skin', 0xd5a17e);
  const dark = material('hair', 0x293431);
  const mesh = (geometry, mat, at) => {
    const item = new THREE.Mesh(geometry, mat);
    item.position.set(...at); item.castShadow = true; item.receiveShadow = true;
    item.userData.careerCosmetic = true; item.raycast = () => {};
    group.add(item); return item;
  };
  const sides = low ? 7 : 10;
  mesh(geo(new THREE.ConeGeometry(0.27, 0.88, sides)), robe, [0, 0.48, 0]);
  mesh(geo(new THREE.CylinderGeometry(0.19, 0.23, 0.075, sides)), trim, [0, 0.89, 0]);
  mesh(geo(new THREE.SphereGeometry(0.14, sides, 7)), skin, [0, 1.08, 0]);
  mesh(geo(new THREE.SphereGeometry(0.155, sides, 5)), dark, [0, 1.18, -0.018]);
  const arms = [-1, 1].map((side) => {
    const pivot = new THREE.Group(); pivot.position.set(side * 0.19, 0.78, 0.02);
    pivot.userData.careerCosmetic = true; group.add(pivot);
    const sleeve = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.06, 0.085, 0.37, sides)), robe);
    sleeve.position.set(side * 0.06, -0.12, 0.015); sleeve.rotation.z = side * 0.45;
    sleeve.castShadow = true; sleeve.userData.careerCosmetic = true; sleeve.raycast = () => {}; pivot.add(sleeve);
    const hand = new THREE.Mesh(geo(new THREE.SphereGeometry(0.052, sides, 5)), skin);
    hand.position.set(side * 0.12, -0.31, 0.07); hand.userData.careerCosmetic = true; hand.raycast = () => {}; pivot.add(hand);
    return pivot;
  });
  const prop = new THREE.Group(); prop.name = index ? 'career-prop:sleeve' : 'career-prop:fan';
  prop.userData.careerCosmetic = true; arms[1].add(prop);
  const propMat = material('prop', index ? 0xa95e4d : 0xd2a35f);
  if (index) {
    const cuff = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.075, 0.095, 0.25, sides)), propMat);
    cuff.position.set(0, -0.12, 0.02); cuff.rotation.z = 0.25; cuff.userData.careerCosmetic = true; cuff.raycast = () => {}; prop.add(cuff);
  } else {
    const fan = new THREE.Mesh(geo(new THREE.ConeGeometry(0.13, 0.035, 7)), propMat);
    fan.position.set(0, 0.015, 0); fan.rotation.x = Math.PI / 2; fan.userData.careerCosmetic = true; fan.raycast = () => {}; prop.add(fan);
    for (let i = -2; i <= 2; i++) {
      const rib = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.006, 0.006, 0.2, 5)), propMat);
      rib.position.set(i * 0.04, 0.045, 0); rib.rotation.z = i * 0.16;
      rib.userData.careerCosmetic = true; rib.raycast = () => {}; prop.add(rib);
    }
  }
  return { group, arms, resources, index };
}

/** Cosmetic Q07 stage performers. This module never registers targets or changes quest state. */
export function createCareerFinale({ scene, quality = 'mid', reduced = false } = {}) {
  const root = new THREE.Group(); root.name = 'career-finale';
  const low = quality === 'low';
  const performers = [actor(0, low), actor(1, low)];
  performers.forEach((performer, i) => {
    performer.group.position.set(i ? 0.68 : -0.68, STAGE_Y, -1.62 - i * 0.35);
    performer.group.rotation.y = i ? -0.12 : 0.12;
    root.add(performer.group);
  });
  let active = false, disposed = false, key = '';
  function sync(state, quest, location) {
    if (disposed || !scene) return;
    const ready = quest?.id === 'q07' && performed(state, quest);
    const nextKey = ready && location ? `${location.x}:${location.y || 0}:${location.z}:${location.ry || 0}` : '';
    if (nextKey === key) return;
    key = nextKey; active = !!nextKey; root.visible = active;
    if (!active) { root.removeFromParent(); return; }
    root.position.set(location.x, Number.isFinite(location.y) ? location.y : 0, location.z);
    root.rotation.y = Number.isFinite(location.ry) ? location.ry : 0;
    if (!root.parent) scene.add(root);
  }
  function update(dt = 0, time = 0, playerWorld) {
    if (disposed || !active || reduced) return;
    const t = Number.isFinite(time) ? time : 0;
    const delta = Number.isFinite(dt) ? Math.max(0, Math.min(0.1, dt)) : 0;
    performers.forEach(({ group, arms, index }) => {
      const phase = (t + index * 2.6) % 6;
      const bow = phase >= 3.5 && phase < 4.5;
      const wave = phase < 2.2;
      group.rotation.x = bow ? -0.14 * Math.sin((phase - 3.5) / 1) * Math.PI : 0;
      arms[1].rotation.z = wave ? -0.58 + Math.sin(t * 7 + index) * 0.16 : 0;
      arms[0].rotation.z = bow ? 0.18 : 0;
      group.position.y = STAGE_Y + (reduced ? 0 : Math.sin(t * 1.8 + index) * 0.012);
    });
    void delta; void playerWorld;
  }
  function dispose() {
    if (disposed) return;
    disposed = true; active = false; root.removeFromParent(); root.clear();
    performers.forEach(({ resources }) => resources.forEach((resource) => resource.dispose()));
  }
  return { sync, update, dispose };
}
