// ============================================================================
//  char-arm-ikview.mjs — trình dựng khung three.js CHẠY TRONG TRÌNH DUYỆT (bundle bằng esbuild, nạp bởi scripts/char-arm-ikshots.mjs).
//  Nạp 1–3 mô hình (TRƯỚC = rig gốc + clip gốc · GIỮA = rig kéo dài + clip gốc · SAU = rig kéo dài + clip đã IK) đúng cách game
//  dựng nhân vật: bộ xương + clip của <rig>.lod.glb (clip của <rig>.anim.glb chạy trên CÙNG bộ xương theo tên node), lưới gần
//  <rig>.glb dựng lại thành SkinnedMesh gắn vào xương lod theo TÊN với inverse bind matrix của file gần (characters.js loadNear),
//  rồi đặt tư thế theo clip + thời điểm và vẽ bằng GPU thật (Chromium D3D11). Vật liệu PBR chuẩn của GLTFLoader (chỉ để soi
//  HÌNH DÁNG / tiếp xúc / khớp gập, không để soi màu).
// ============================================================================
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

const b64 = (s) => { const bin = atob(s), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u.buffer; };

export async function create(payload) {
  const canvas = document.createElement('canvas');
  canvas.width = 1280; canvas.height = 720;
  document.body.style.margin = '0'; document.body.style.background = '#000'; document.body.appendChild(canvas);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(1); renderer.setSize(canvas.width, canvas.height, false);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.80;
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0xa9b6c0);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x6f7a84, 1.0));
  const sun = new THREE.DirectionalLight(0xfff4e6, 1.9); sun.position.set(2.5, 6.5, 4.5); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  const sc = sun.shadow.camera; sc.left = -3.2; sc.right = 3.2; sc.top = 3; sc.bottom = -1.2; sc.near = 1; sc.far = 16; sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02;
  scene.add(sun); scene.add(sun.target);
  const rim = new THREE.DirectionalLight(0xbfd4ff, 0.7); rim.position.set(-3, 3, -4); scene.add(rim);
  const ground = new THREE.Mesh(new THREE.CircleGeometry(7, 72).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x7d8a78, roughness: 0.95, metalness: 0 }));
  ground.receiveShadow = true; scene.add(ground);

  const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
  const parse = (data) => new Promise((res, rej) => loader.parse(b64(data), '', res, (e) => rej(e instanceof Error ? e : new Error(String(e)))));
  const models = {}, out = { clips: [], meshes: {}, tags: Object.keys(payload.tags) };
  const hand = payload.hand || {}, tipK = payload.tipK ?? 0.85;
  for (const tag of Object.keys(payload.tags)) {
    const files = payload.tags[tag];
    // ĐÚNG CÁCH GAME DỰNG (characters.js createCharacter + loadNear): clip chạy trên bộ xương của <rig>.lod.glb; lưới gần <rig>.glb
    // dựng lại thành SkinnedMesh mới, gắn vào XƯƠNG CỦA LOD theo tên nhưng giữ inverse bind matrix của chính file gần.
    const near = await parse(files.near), lod = await parse(files.lod), anim = files.anim ? await parse(files.anim) : null;
    const root = new THREE.Group(); root.add(lod.scene); scene.add(root);
    const byName = {}; lod.scene.traverse((o) => { if (o.isBone) byName[o.name] = o; });
    const names = Object.keys(byName);
    lod.scene.traverse((o) => { if (o.isSkinnedMesh) o.visible = false; });
    const meshes = [];
    near.scene.traverse((src) => {
      if (!src.isSkinnedMesh) return;
      const bones = src.skeleton.bones.map((b) => byName[b.name]);
      if (bones.some((b) => !b)) throw new Error('lưới gần không khớp xương bậc xa');
      const m = new THREE.SkinnedMesh(src.geometry, src.material);
      m.position.copy(src.position); m.quaternion.copy(src.quaternion); m.scale.copy(src.scale);
      m.bind(new THREE.Skeleton(bones, src.skeleton.boneInverses), src.bindMatrix);
      m.morphTargetDictionary = src.morphTargetDictionary; m.name = src.name + '_near';
      m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false;
      lod.scene.add(m); meshes.push(m);
    });
    root.updateMatrixWorld(true);
    // hộp bao theo DA ở tư thế gắn da (Box3 precise gọi getVertexPosition) → đặt chân lên mặt đất y = 0, GIỮ tỉ lệ gốc (đơn vị mét)
    const box = new THREE.Box3(); let tris = 0;
    for (const m of meshes) { box.union(new THREE.Box3().setFromObject(m, true)); tris += m.geometry.index ? m.geometry.index.count / 3 : 0; }
    const H = Math.max(1e-9, box.max.y - box.min.y);
    root.scale.setScalar(1); root.position.y = -box.min.y; root.position.x = (payload.x && payload.x[tag]) || 0;
    root.rotation.y = payload.faceYaw || 0;
    const clipsAll = [...lod.animations.map((c) => [c, 'lod']), ...(anim ? anim.animations.map((c) => [c, 'anim']) : [])];
    const mixer = new THREE.AnimationMixer(lod.scene), actions = {};
    for (const [c, src] of clipsAll) { if (actions[c.name]) throw new Error('trùng tên clip trong lod + anim: ' + c.name); actions[c.name] = mixer.clipAction(c); }
    const rest = []; lod.scene.traverse((o) => rest.push([o, o.position.clone(), o.quaternion.clone(), o.scale.clone()]));
    models[tag] = { root, mixer, actions, bones: byName, rest, minY: box.min.y, H };
    out.meshes[tag] = { tris, bones: names.length, bindHeight: H, minY: box.min.y };
    if (!out.clips.length) out.clips = clipsAll.map(([c, src]) => ({ name: c.name, duration: c.duration, src }));
    if (!out.height) out.height = H;
  }

  // đánh dấu (cầu nhỏ + đoạn) để thấy cổ tay / chóp tay / khớp đang đo
  const markGroup = new THREE.Group(); scene.add(markGroup);
  const lineGroup = new THREE.Group(); scene.add(lineGroup);
  const sphereGeo = new THREE.SphereGeometry(1, 14, 10);
  const matCache = new Map();
  const matOf = (c) => { if (!matCache.has(c)) matCache.set(c, new THREE.MeshBasicMaterial({ color: c, depthTest: false, transparent: true, opacity: 0.95 })); return matCache.get(c); };
  const clearMarks = () => { for (const g of [markGroup, lineGroup]) for (const o of [...g.children]) { g.remove(o); if (o.geometry && o.geometry !== sphereGeo) o.geometry.dispose(); } };
  const marks = (list) => { for (const m of list) { const s = new THREE.Mesh(sphereGeo, matOf(m.c)); s.position.set(m.p[0], m.p[1], m.p[2]); s.scale.setScalar(m.r); s.renderOrder = 999; markGroup.add(s); } };
  const lines = (list) => { for (const l of list) { const g = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(...l.a), new THREE.Vector3(...l.b)]); const o = new THREE.Line(g, new THREE.LineBasicMaterial({ color: l.c, depthTest: false, transparent: true, opacity: 0.95 })); o.renderOrder = 998; lineGroup.add(o); } };

  const camera = new THREE.PerspectiveCamera(30, 16 / 9, 0.02, 60);
  const gl = renderer.getContext();
  out.gpu = (() => { const e = gl.getExtension('WEBGL_debug_renderer_info'); return e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER); })();

  const joints = (tag) => {
    const m = models[tag]; m.root.updateMatrixWorld(true);
    const wp = (n) => { const b = m.bones[n]; if (!b) return null; const p = new THREE.Vector3(); b.getWorldPosition(p); return [p.x, p.y, p.z]; };
    const one = (s) => {
      const r = { s: wp(s + 'Arm'), e: wp(s + 'ForeArm'), w: wp(s + 'Hand'), sh: wp(s + 'Shoulder') };
      const b = m.bones[s + 'Hand'];
      if (b && hand[s]) { const q = new THREE.Quaternion(); b.getWorldQuaternion(q); const d = new THREE.Vector3(...hand[s].axisLocal).applyQuaternion(q).normalize(); const L = (hand[s].len || 0) * (payload.tipK && payload.tipK[s] != null ? payload.tipK[s] : tipK); r.tip = [r.w[0] + d.x * L, r.w[1] + d.y * L, r.w[2] + d.z * L]; }
      return r;
    };
    return { L: one('Left'), R: one('Right'), hips: wp('Hips'), head: wp('Head'), chest: wp('Spine02') || wp('Spine01') || wp('Spine'), neck: wp('neck'), height: m.H };
  };
  const pose = (tag, clip, time) => {
    const m = models[tag], a = m.actions[clip];
    if (!a) throw new Error('không có clip ' + clip + ' ở ' + tag);
    m.mixer.stopAllAction(); a.reset().play(); a.setEffectiveTimeScale(1); a.setEffectiveWeight(1); m.mixer.setTime(time);
    m.root.updateMatrixWorld(true);
  };
  const restPose = (tag) => {
    const m = models[tag]; m.mixer.stopAllAction();
    for (const [o, p, q, s] of m.rest) { o.position.copy(p); o.quaternion.copy(q); o.scale.copy(s); }
    m.root.updateMatrixWorld(true);
  };
  const visible = (tag, on) => { models[tag].root.visible = on; };
  return {
    info: out, joints, pose, restPose, visible, marks, lines, clearMarks,
    /** vẽ 1 khung: pos / look theo toạ độ thế giới (m) · fov đứng (°) · w × h pixel → data URL JPEG */
    render({ pos, look, fov = 30, w = 1280, h = 720, q = 0.92 }) {
      renderer.setSize(w, h, false);
      camera.aspect = w / h; camera.fov = fov; camera.position.set(pos[0], pos[1], pos[2]); camera.up.set(0, 1, 0); camera.lookAt(look[0], look[1], look[2]); camera.updateProjectionMatrix();
      renderer.render(scene, camera);
      return canvas.toDataURL('image/jpeg', q);
    },
    stats() { return { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles }; },
  };
}
