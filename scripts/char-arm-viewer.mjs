// ============================================================================
//  char-arm-viewer.mjs — trình dựng khung three.js CHẠY TRONG TRÌNH DUYỆT (bundle bằng esbuild, nạp bởi scripts/char-arm-shots.mjs).
//  Nạp 2 mô hình (TRƯỚC = thư mục gốc, SAU = ứng viên) đúng cách game dựng nhân vật: bộ xương + clip của <rig>.lod.glb, lưới gần
//  <rig>.glb gắn vào xương lod theo TÊN với inverse bind matrix của file gần (characters.js loadNear) → đặt tư thế theo clip + thời điểm,
//  rồi vẽ bằng GPU thật (Chromium D3D11). Vật liệu: PBR chuẩn của GLTFLoader (không dùng shader riêng hq-char-v2 của game → chỉ để soi
//  HÌNH DÁNG / đường seam / khớp gập, không để soi màu).
// ============================================================================
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

const b64 = (s) => { const bin = atob(s), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u.buffer; };
const v3 = (a) => new THREE.Vector3(a[0], a[1], a[2]);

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
  const models = {}, out = { clips: [], meshes: {} };
  for (const tag of ['before', 'after']) {
    // ĐÚNG CÁCH GAME DỰNG (characters.js createCharacter + loadNear): clip chạy trên bộ xương của <rig>.lod.glb (gốc Armature thu 0,01);
    // lưới gần <rig>.glb dựng lại thành SkinnedMesh mới, gắn vào CÁC XƯƠNG CỦA LOD theo tên nhưng giữ inverse bind matrix của chính file gần.
    // (Chạy clip trên bộ xương của file gần sẽ sai đơn vị kênh tịnh tiến Hips — file gần không có node Armature.)
    const near = await parse(payload[tag].near), lod = await parse(payload[tag].lod);
    const root = new THREE.Group(); root.add(lod.scene); scene.add(root);
    const byName = {}; lod.scene.traverse((o) => { if (o.isBone) byName[o.name] = o; });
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
    // hộp bao theo DA (Box3 precise gọi getVertexPosition — cách characters.js đo fit.h) ở tư thế gắn da, root tỉ lệ 1
    const box = new THREE.Box3(); let tris = 0, verts = 0;
    for (const m of meshes) { box.union(new THREE.Box3().setFromObject(m, true)); tris += m.geometry.index ? m.geometry.index.count / 3 : 0; verts += m.geometry.attributes.position.count; }
    const h = Math.max(1e-9, box.max.y - box.min.y), scale = payload.height / h;
    root.scale.setScalar(scale); root.position.y = -box.min.y * scale;
    root.rotation.y = payload.faceYaw || 0;
    const mixer = new THREE.AnimationMixer(lod.scene);
    const actions = {}; for (const c of lod.animations) actions[c.name] = mixer.clipAction(c);
    const rest = []; lod.scene.traverse((o) => rest.push([o, o.position.clone(), o.quaternion.clone(), o.scale.clone()]));
    models[tag] = { root, mixer, actions, bones: byName, clips: lod.animations, rest };
    out.meshes[tag] = { tris, verts, bindHeightWorld: h, scale, bones: Object.keys(byName).length };
    if (tag === 'before') out.clips = lod.animations.map((c) => ({ name: c.name, duration: c.duration }));
  }
  const camera = new THREE.PerspectiveCamera(30, 16 / 9, 0.02, 60);
  const place = (tag, x) => { models[tag].root.position.x = x; };
  place('before', payload.xBefore); place('after', payload.xAfter);
  const gl = renderer.getContext();
  out.gpu = (() => { const e = gl.getExtension('WEBGL_debug_renderer_info'); return e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER); })();

  const joints = (tag) => {
    const m = models[tag]; m.root.updateMatrixWorld(true);
    const wp = (n) => { const b = m.bones[n]; if (!b) return null; const p = new THREE.Vector3(); b.getWorldPosition(p); return [p.x, p.y, p.z]; };
    const one = (s) => {
      const w = wp(s + 'Hand'), r = {};
      r.s = wp(s + 'Arm'); r.e = wp(s + 'ForeArm'); r.w = w;
      if (w && m.bones[s + 'Hand']) { const q = new THREE.Quaternion(); m.bones[s + 'Hand'].getWorldQuaternion(q); const d = new THREE.Vector3(0, 1, 0).applyQuaternion(q).normalize(); r.tip = [w[0] + d.x * payload.handM, w[1] + d.y * payload.handM, w[2] + d.z * payload.handM]; r.dir = [d.x, d.y, d.z]; }
      return r;
    };
    return { L: one('Left'), R: one('Right'), hips: wp('Hips'), head: wp('Head'), chest: wp('Spine02') || wp('Spine01') || wp('Spine'), neck: wp('neck') };
  };
  const pose = (tag, clip, time) => {
    const m = models[tag], a = m.actions[clip];
    if (!a) throw new Error('không có clip ' + clip);
    m.mixer.stopAllAction(); a.reset().play(); a.setEffectiveTimeScale(1); a.setEffectiveWeight(1); m.mixer.setTime(time);
    m.root.updateMatrixWorld(true);
  };
  /** về tư thế nghỉ TRS ghi trong file (npc_nu: rest == bind ⇒ chữ T) */
  const restPose = (tag) => {
    const m = models[tag]; m.mixer.stopAllAction();
    for (const [o, p, q, s] of m.rest) { o.position.copy(p); o.quaternion.copy(q); o.scale.copy(s); }
    m.root.updateMatrixWorld(true);
  };
  return {
    info: out, joints, pose, restPose,
    visible(tag, on) { models[tag].root.visible = on; },
    /** vẽ 1 khung: pos / look theo toạ độ thế giới (m) · fov đứng (°) · w × h pixel → data URL JPEG */
    render({ pos, look, fov = 30, w = 1280, h = 720, q = 0.93 }) {
      renderer.setSize(w, h, false);
      camera.aspect = w / h; camera.fov = fov; camera.position.set(pos[0], pos[1], pos[2]); camera.up.set(0, 1, 0); camera.lookAt(look[0], look[1], look[2]); camera.updateProjectionMatrix();
      renderer.render(scene, camera);
      return canvas.toDataURL('image/jpeg', q);
    },
    stats() { return { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, programs: renderer.info.programs?.length ?? null }; },
    /** số đo để soi khi khung hình trống: hộp bao theo DA (Box3.setFromObject precise — cách game đo), ma trận, vật liệu, vị trí khớp. */
    debug() {
      const out = {};
      scene.updateMatrixWorld(true);
      for (const tag of ['before', 'after']) {
        const m = models[tag], b = new THREE.Box3().setFromObject(m.root, true), meshes = [];
        m.root.traverse((o) => {
          if (!o.isSkinnedMesh) return;
          let inScene = false; for (let p = o; p; p = p.parent) if (p === scene) inScene = true;
          const mats = [].concat(o.material); o.computeBoundingBox();
          meshes.push({ name: o.name, scale: o.scale.toArray(), mwScale: [o.matrixWorld.elements[0], o.matrixWorld.elements[5], o.matrixWorld.elements[10]], bindMode: o.bindMode, visible: o.visible, inScene,
            matType: mats.map((x) => x.type), map: mats.map((x) => (x.map ? [x.map.image?.width, x.map.image?.height, x.map.image?.constructor?.name] : null)), color: mats.map((x) => x.color?.getHexString()),
            alphaTest: mats.map((x) => x.alphaTest), transparent: mats.map((x) => x.transparent), opacity: mats.map((x) => x.opacity), side: mats.map((x) => x.side), depthWrite: mats.map((x) => x.depthWrite),
            skinnedBox: [o.boundingBox.min.toArray().map((x) => +x.toFixed(4)), o.boundingBox.max.toArray().map((x) => +x.toFixed(4))] });
        });
        out[tag] = { box: [b.min.toArray().map((x) => +x.toFixed(4)), b.max.toArray().map((x) => +x.toFixed(4))], meshes, rootScale: m.root.scale.toArray(), rootPos: m.root.position.toArray(), rootVisible: m.root.visible, bones: Object.keys(m.bones).length, joints: joints(tag) };
      }
      return out;
    },
  };
}
