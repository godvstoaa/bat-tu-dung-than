# Áp FBX Text-to-Motion của Meshy (xương SMPL-H) lên rig MeshyRig KHÔNG tốn 3 credit «animations» và không cần rig_task_id còn hạn.
#   blender -b --python scripts/blender/motion-to-rig.py -- <id>      (đọc assets-meshy/raw-2026-12/<id>.motion.fbx → <id>.anim.glb)
#   … -- <id> --check     so với <id>.anim.glb Meshy trả (không ghi)
# Độ lệch cố định mỗi xương (C = S⁻¹·D) học từ cặp mẫu m_fan + m_hands_behind; đo 22/12 trên 3 cặp KHÔNG học: thân / đầu / tay 0,0°,
# vai 1,5–1,8°, chân 3,5–6,7° (Meshy chỉnh thêm IK chân). Vị trí hông: tỉ lệ + bù học cùng cặp mẫu.
import bpy, sys, os, numpy as np
from mathutils import Quaternion, Matrix, Vector
RAW = 'assets-meshy/raw-2026-12/'
args = sys.argv[sys.argv.index('--') + 1:]; ID = args[0]; CHECK = '--check' in args
MAP = dict(Hips='Pelvis', Spine02='Spine1', Spine01='Spine2', Spine='Spine3', neck='Neck', Head='Head', head_end='Head', headfront='Head',
  LeftShoulder='L_Collar', LeftArm='L_Shoulder', LeftForeArm='L_Elbow', LeftHand='L_Elbow', LeftUpLeg='L_Hip', LeftLeg='L_Knee', LeftFoot='L_Ankle', LeftToeBase='L_Foot')
MAP.update({k.replace('Left', 'Right'): v.replace('L_', 'R_', 1) for k, v in list(MAP.items()) if k.startswith('Left')})
def load(f):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    (bpy.ops.import_scene.fbx if f.endswith('fbx') else bpy.ops.import_scene.gltf)(filepath=os.path.abspath(f))
    arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE'); sc = bpy.context.scene; fps = sc.render.fps / sc.render.fps_base
    f0, f1 = arm.animation_data.action.frame_range; out = {b.name: [] for b in arm.pose.bones}; pos = {b.name: [] for b in arm.pose.bones}
    for t in np.arange(0, (f1 - f0) / fps + 1e-6, 1 / 30):
        x = f0 + t * fps; sc.frame_set(int(x), subframe=x - int(x))
        for b in arm.pose.bones: M = arm.matrix_world @ b.matrix; out[b.name].append(M.to_quaternion()); pos[b.name].append(M.translation[:])
    return arm, out, {k: np.array(v) for k, v in pos.items()}
def qmean(qs): A = np.array([q[:] for q in qs]); w, v = np.linalg.eigh(A.T @ A); return Quaternion(v[:, -1])
rel = {k: [] for k in MAP}; hs, hd = [], []
for s in ('m_fan', 'm_hands_behind'):
    _, qs, ps = load(RAW + s + '.motion.fbx'); _, qd, pd = load(RAW + s + '.anim.glb'); n = min(len(ps['Pelvis']), len(pd['Hips']))
    for g, m in MAP.items(): rel[g] += [qs[m][i].inverted() @ qd[g][i] for i in range(n)]
    hs.append(ps['Pelvis'][:n]); hd.append(pd['Hips'][:n])
C = {g: qmean(v) for g, v in rel.items()}
hs, hd = np.concatenate(hs), np.concatenate(hd); K = hd[:, 2].mean() / hs[:, 2].mean(); print('tỉ lệ hông', round(K, 4), 'sai số (m)', np.abs(hs * K - hd).mean(0).round(3))
_, qs, ps = load(RAW + ID + '.motion.fbx'); n = len(ps['Pelvis'])
arm, qref, pref = load(RAW + (ID if CHECK else 'm_fan') + '.anim.glb')
if CHECK:
    n = min(n, len(pref['Hips']))
    for g, m in MAP.items(): print(g, round(float(np.degrees(np.mean([(qs[m][i] @ C[g]).rotation_difference(qref[g][i]).angle % (2 * np.pi) for i in range(n)]))), 2))
    print('hông lệch (m)', np.abs(ps['Pelvis'][:n] * K - pref['Hips'][:n]).mean(0).round(3)); sys.exit()
sc = bpy.context.scene; sc.render.fps = 30; sc.render.fps_base = 1
for a in list(bpy.data.actions): bpy.data.actions.remove(a)
arm.animation_data_clear(); arm.animation_data_create(); act = bpy.data.actions.new('retarget_clip'); arm.animation_data.action = act
order = []; stack = [b for b in arm.pose.bones if not b.parent]
while stack: b = stack.pop(0); order.append(b); stack += list(b.children)
W = arm.matrix_world; Wi = W.inverted(); hip0 = ps['Pelvis'][0] * K; prev = {}
for b in order: b.rotation_mode = 'QUATERNION'
feet = {'LeftFoot': [], 'RightFoot': [], 'LeftToeBase': [], 'RightToeBase': []}
Wrot = W.to_quaternion()
for i in range(n):
    M = {}
    for b in order:
        q = Wrot.inverted() @ (qs[MAP[b.name]][i] @ C[b.name])  # hướng trong không gian armature
        rest = b.bone.matrix_local
        if b.parent: base = M[b.parent.name] @ (b.parent.bone.matrix_local.inverted() @ rest); loc = base.translation
        else: base = rest; p = ps['Pelvis'][i] * K; loc = Wi @ Vector((p[0] - hip0[0], p[1] - hip0[1], p[2]))
        M[b.name] = Matrix.LocRotScale(loc, q, None); basis = base.inverted() @ M[b.name]; r = basis.to_quaternion()
        if b.name in prev and prev[b.name].dot(r) < 0: r.negate()
        prev[b.name] = r.copy(); b.rotation_quaternion = r; b.keyframe_insert('rotation_quaternion', frame=i)
        if not b.parent: b.location = basis.translation; b.keyframe_insert('location', frame=i)
    for f in feet: feet[f].append((W @ M[f].translation)[:])
sc.frame_start, sc.frame_end = 0, n - 1
z = np.array([[p[2] for p in feet[f]] for f in feet]); print('chân thấp nhất / khung (m): min %.3f max %.3f' % (z.min(0).min(), z.min(0).max()))
bpy.ops.export_scene.gltf(filepath=os.path.abspath(RAW + ID + '.anim.glb'), export_format='GLB', export_animations=True, export_animation_mode='ACTIVE_ACTIONS', export_force_sampling=True, export_yup=True)
print('OK', ID, n, 'khung')
