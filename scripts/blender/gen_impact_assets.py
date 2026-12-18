# -*- coding: utf-8 -*-
# ============================================================================
#  gen_impact_assets.py — BLENDER 5.2.4 HEADLESS · asset va chạm «Huyền Quán» (Đạo Diễn Va Chạm)
#  Việc «Cỏ giống thật + nhân vật Blender» (ZCode) · dòng §1 WORK_RULES.md · thiết kế impact-design §10.
#  Đây là phần DỰNG + NƯỚNG (bàn chạo = gen_impact_fields.py, đóng gói = scripts/impact-pack.mjs):
#   A. DECAL  — mỗi ô: dựng LƯỚI THẬT từ trường độ cao (512² đỉnh) + vật rời là khối lồi thật (cục đất /
#      sỏi / mảnh bong / lá cỏ) → nướng TRỰC GIAO bằng Cycles 2 lượt: «nắng» (đèn sun, trời tắt) và
#      «trời» (trời đều, sun tắt) → EXR → .npy. compose() lấy (nắng + trời) / mặt phẳng phẳng trắng
#      = hệ số sáng tương đối của nền (albedo × E/E_nền) = HỆ SỐ NHÂN của decal.
#      Kèm ảnh BẢNG NHÌN: thẳng đứng có màu · nghiêng đất nung · nghiêng có màu.
#   B. MẢNH VỠ — 12 biến thể (họ chip_stone · clod_earth · splinter_wood · leaf × 3) dựng bằng bmesh
#      (vỏ lồi → chia nhỏ → làm tròn cạnh → đáy phẳng → uốn), mỗi đỉnh quét 64 tia BVH lấy AO thật
#      (kể cả bóng tiếp xúc với đất), độ cong cạnh → màu + AO ghi vào COLOR_0; ≤ 60 tam giác / mảnh.
#      Ghi work/debris.json + ảnh nhìn (đất nung · có màu).
#  Chạy (thư mục gốc repo):
#    blender -b --python scripts/blender/gen_impact_assets.py -- [--cells=0,1,2] [--samples=64] [--no-look] [--no-debris] [--only=cells|debris|ref|all]
#    (tham số luôn viết dạng --khoá=giá_trị · chỉ định --cells thì không nướng lượt «mặt phẳng trắng» tham chiếu)
# ============================================================================
import bpy, bmesh, sys, os, math, json, time
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
if HERE not in sys.path:
    sys.path.insert(0, HERE)
import gen_impact_fields as GF                     # noqa: E402

WORK, BL, KIND = GF.WORK, GF.BL, GF.KIND
LOOK = os.path.join(BL, 'look')
T0 = time.time()


def log(*a):
    print('[%6.1fs]' % (time.time() - T0), *a, flush=True)


argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []


def arg(k, d=None):
    for a in argv:
        if a.startswith('--%s=' % k):
            return a[len(k) + 3:]
    return d


CELLS = set(int(x) for x in arg('cells', '').split(',') if x)
SAMPLES = int(arg('samples', 64))
NO_LOOK = '--no-look' in argv
NO_DEBRIS = '--no-debris' in argv
ONLY = arg('only', 'all')
SUN_E = math.radians(58.0)                         # nắng cao 58° từ trên-trái (bóng ngắn, không lệch hướng nắng trong game)
SUN_S = 0.62 * math.pi / math.sin(SUN_E)           # nền phẳng: nắng chiếm 62 %, trời 38 % (đo lại bằng lượt «mặt phẳng trắng»)
SKY_S = 0.38


# ---------------------------------------------------------------- cảnh / Cycles
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    return bpy.context.scene


def gpu(scn):
    try:
        prefs = bpy.context.preferences.addons['cycles'].preferences
        for t in ('OPTIX', 'CUDA'):
            try:
                prefs.compute_device_type = t
                for fn in ('refresh_devices', 'get_devices'):
                    try:
                        getattr(prefs, fn)()
                    except Exception:
                        pass
                n = 0
                for d in prefs.devices:
                    d.use = (d.type == t)
                    n += 1 if d.type == t else 0
                if n:
                    scn.cycles.device = 'GPU'
                    return t
            except Exception:
                pass
    except Exception as e:
        log('không dựng được GPU:', e)
    scn.cycles.device = 'CPU'
    return 'CPU'


def cyc(scn, res, samples, bounces, denoise):
    scn.render.engine = 'CYCLES'
    scn.render.resolution_x = scn.render.resolution_y = int(res)
    scn.render.resolution_percentage = 100
    c = scn.cycles
    c.samples = int(samples)
    c.use_adaptive_sampling = True
    c.adaptive_threshold = 0.01
    c.use_denoising = bool(denoise)
    c.max_bounces = int(bounces); c.diffuse_bounces = min(2, int(bounces)); c.glossy_bounces = 0
    c.transmission_bounces = 0; c.volume_bounces = 0; c.transparent_max_bounces = 0
    c.seed = 7; c.use_animated_seed = False
    scn.render.film_transparent = False


def out_exr(scn):
    im = scn.render.image_settings
    im.file_format = 'OPEN_EXR'; im.color_mode = 'RGB'; im.color_depth = '32'; im.exr_codec = 'ZIP'
    scn.view_settings.view_transform = 'Standard'


def out_png(scn):
    im = scn.render.image_settings
    im.file_format = 'PNG'; im.color_mode = 'RGB'; im.color_depth = '8'; im.compression = 60
    for vt in ('AgX', 'Filmic', 'Standard'):
        try:
            scn.view_settings.view_transform = vt
            break
        except Exception:
            pass
    try:
        scn.view_settings.look = 'None'
    except Exception:
        pass


def world(scn, strength, color=(1.0, 1.0, 1.0)):
    w = bpy.data.worlds.get('W')
    if w is None:
        w = bpy.data.worlds.new('W')
        try:
            w.use_nodes = True
        except Exception:
            pass
    scn.world = w
    if w.node_tree is None:
        try:
            w.use_nodes = True
        except Exception:
            pass
    nt = w.node_tree
    bg = next((n for n in nt.nodes if n.type == 'BACKGROUND'), None)
    out = next((n for n in nt.nodes if n.type == 'OUTPUT_WORLD'), None)
    if bg is None:
        bg = nt.nodes.new('ShaderNodeBackground')
    if out is None:
        out = nt.nodes.new('ShaderNodeOutputWorld')
    nt.links.new(bg.outputs[0], out.inputs[0])
    bg.inputs[0].default_value = (color[0], color[1], color[2], 1.0)
    bg.inputs[1].default_value = float(strength)


def add_sun(scn):
    lt = bpy.data.lights.new('sun', 'SUN')
    lt.energy = SUN_S; lt.angle = math.radians(2.0)
    ob = bpy.data.objects.new('sun', lt)
    scn.collection.objects.link(ob)
    L = Vector((-math.cos(SUN_E) * 0.55, math.cos(SUN_E) * 0.835, math.sin(SUN_E)))
    ob.rotation_mode = 'QUATERNION'
    ob.rotation_quaternion = L.to_track_quat('Z', 'Y')
    return ob


def add_cam(scn, name, ortho=None):
    cd = bpy.data.cameras.new(name)
    if ortho:
        cd.type = 'ORTHO'; cd.ortho_scale = ortho
    else:
        cd.type = 'PERSP'; cd.angle = math.radians(38)
    cd.clip_start = 0.005; cd.clip_end = 200
    ob = bpy.data.objects.new(name, cd)
    scn.collection.objects.link(ob)
    return ob


def aim(ob, pos, target):
    ob.location = Vector(pos)
    ob.rotation_mode = 'QUATERNION'
    ob.rotation_quaternion = (Vector(target) - Vector(pos)).to_track_quat('-Z', 'Y')


def render(scn, path):
    scn.render.filepath = path
    bpy.ops.render.render(write_still=True)


def read_exr(path):
    img = bpy.data.images.load(path, check_existing=False)
    w, h = img.size
    buf = np.empty(w * h * 4, np.float32)
    img.pixels.foreach_get(buf)
    bpy.data.images.remove(img)
    return buf.reshape(h, w, 4)[::-1, :, :3].astype(np.float32)     # hàng 0 = TRÊN ảnh


def clear(scn, keep=(), keep_data=()):
    """Dọn vật thể của ô vừa xong. Lưới trong keep_data (lumped cache dùng lại) không bị gỡ."""
    for ob in list(scn.objects):
        if ob.name in keep:
            continue
        data = ob.data
        bpy.data.objects.remove(ob, do_unlink=True)
        if data is None or data in keep_data or data.users != 0:
            continue
        for coll in (bpy.data.meshes, bpy.data.cameras, bpy.data.lights):
            try:
                coll.remove(data)
            except Exception:
                pass


# ---------------------------------------------------------------- vật liệu
def mat_vcol(name, base=(1, 1, 1), mode='diffuse', rough=0.9):
    m = bpy.data.materials.new(name)
    try:
        m.use_nodes = True
    except Exception:
        pass
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    try:
        at = nt.nodes.new('ShaderNodeVertexColor'); at.layer_name = 'Col'
    except Exception:
        at = nt.nodes.new('ShaderNodeAttribute'); at.attribute_type = 'GEOMETRY'; at.attribute_name = 'Col'
    if mode == 'emission':
        sh = nt.nodes.new('ShaderNodeEmission'); nt.links.new(at.outputs['Color'], sh.inputs['Color'])
    else:
        vm = nt.nodes.new('ShaderNodeVectorMath'); vm.operation = 'MULTIPLY'; vm.inputs[1].default_value = tuple(base)
        nt.links.new(at.outputs['Color'], vm.inputs[0])
        if mode == 'principled':
            sh = nt.nodes.new('ShaderNodeBsdfPrincipled'); nt.links.new(vm.outputs['Vector'], sh.inputs['Base Color'])
            sh.inputs['Roughness'].default_value = rough
        else:
            sh = nt.nodes.new('ShaderNodeBsdfDiffuse'); nt.links.new(vm.outputs['Vector'], sh.inputs['Color'])
    nt.links.new(sh.outputs[0], out.inputs['Surface'])
    return m


def mat_flat(name, color):
    m = bpy.data.materials.new(name)
    try:
        m.use_nodes = True
    except Exception:
        pass
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial'); sh = nt.nodes.new('ShaderNodeBsdfDiffuse')
    sh.inputs['Color'].default_value = (color[0], color[1], color[2], 1.0)
    nt.links.new(sh.outputs[0], out.inputs['Surface'])
    return m


# ---------------------------------------------------------------- bmesh: khối lồi → chia nhỏ → làm tròn
def laplace(bm, lam):
    old = {v: v.co.copy() for v in bm.verts}
    for v in bm.verts:
        nb = [old[e.other_vert(v)] for e in v.link_edges]
        if nb:
            c = Vector((sum(p.x for p in nb) / len(nb), sum(p.y for p in nb) / len(nb), sum(p.z for p in nb) / len(nb)))
            v.co = old[v] * (1.0 - lam) + c * lam


def hull_bm(pts):
    bm = bmesh.new()
    vs = [bm.verts.new(Vector((float(p[0]), float(p[1]), float(p[2])))) for p in pts]
    res = bmesh.ops.convex_hull(bm, input=vs)
    g = list(set(res.get('geom_interior', [])) | set(res.get('geom_unused', [])))       # hình học nằm trong hộp lồi → bỏ
    if g:
        bmesh.ops.delete(bm, geom=g, context='VERTS')
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    bm.verts.index_update(); bm.normal_update()
    return bm


def sphere_pts(rng, K, sq, rough):
    d = rng.normal(size=(K, 3))
    d /= np.linalg.norm(d, axis=1, keepdims=True)
    return d * (1 + rough * (rng.random(K) * 2 - 1))[:, None] * np.array(sq, float)


def mesh_from_bm(bm, name, smooth, col=None):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me); bm.free()
    n = len(me.vertices)
    me.polygons.foreach_set('use_smooth', np.full(len(me.polygons), bool(smooth)))
    c = np.ones((n, 4), np.float32) * 0.8 if col is None else np.concatenate([col, np.ones((n, 1), np.float32)], 1)
    ca = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
    ca.data.foreach_set('color', c.ravel())
    me.update()
    return me


def zflat_bm(bm, keep=0.76, jitter=0.0, rng=None):
    """Đáy phẳng (chạm đất): phần dưới nhất bị cắt phẳng ở mức keep × chiều cao."""
    zmin = min(v.co.z for v in bm.verts); zmax = max(v.co.z for v in bm.verts)
    if zmin >= 0:
        return
    zb = zmin * keep
    for v in bm.verts:
        if v.co.z < zb:
            v.co.z = zb + (float(rng.normal()) * jitter if rng is not None and jitter else 0.0)
    bm.normal_update()
    return zmax


def tidy(bm):
    """Dọn sau dựng: gộp đỉnh trùng, hoà tan cạnh / tam giác suy biến (sản phẩm phụ của bevel, mũi lá), pháp tuyến ra ngoài."""
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=1e-6)
    bmesh.ops.dissolve_degenerate(bm, dist=1e-6, edges=bm.edges[:])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    try:                                                        # vỏ mỏng cong: recalc có thể chọn ngược phía «ngoài» → thể tích có dấu quyết định
        if bm.calc_volume(signed=True) < 0:
            bmesh.ops.reverse_faces(bm, faces=bm.faces[:])
    except Exception:
        pass
    bm.verts.index_update(); bm.normal_update()


def bump_bm(bm, rng, amp):
    bm.normal_update()
    for v in bm.verts:
        v.co += v.normal * (amp * float(rng.normal()))


def bend_bm(bm, k):
    for v in bm.verts:
        v.co.z += k * v.co.x * v.co.x
    bm.normal_update()


# ---------------------------------------------------------------- A. DECAL
LUMP_CACHE = {}


def lump_mesh(kind, var):
    """Khối rời của decal (không xuất game): 0 cục vụn · 1 cục đất · 2 dăm · 3 mảnh bong · 4–6 lá cỏ. Trục Z = lên, bán kính 1."""
    key = (int(kind), int(var))
    if key in LUMP_CACHE:
        return LUMP_CACHE[key]
    rng = np.random.default_rng(7000 + kind * 10 + var)
    if kind <= 3:
        K = {0: 20, 1: 26, 2: 15, 3: 18}[kind]
        sq = {0: (1.0, 0.92, 0.80), 1: (1.0, 0.88, 0.74), 2: (1.0, 0.80, 0.64), 3: (1.0, 0.74, 0.17)}[kind]
        ro = {0: 0.16, 1: 0.22, 2: 0.12, 3: 0.24}[kind]
        bm = hull_bm(sphere_pts(rng, K, sq, ro))
        if kind <= 1:
            bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=1, use_grid_fill=False)
            laplace(bm, 0.5); laplace(bm, 0.35); bump_bm(bm, rng, 0.05)
            bmesh.ops.triangulate(bm, faces=bm.faces[:])
        else:
            laplace(bm, 0.2)
        zflat_bm(bm, 0.7, 0.015, rng)
    else:
        bm = blade_bm(rng, kind - 4)
    bm.verts.index_update(); bm.normal_update()
    n = len(bm.verts)
    col = 0.8 * (0.9 + 0.2 * rng.random((n, 1))) * np.ones((n, 3))
    me = mesh_from_bm(bm, 'lump_%d_%d' % key, kind <= 1 or kind >= 4, col)
    LUMP_CACHE[key] = me
    return me


def blade_bm(rng, var):
    """Lá cỏ: dải dọc trục X dài 1, gập gân giữa, ngọn cong lên."""
    bm = bmesh.new()
    nseg = 7
    rows = []
    tw = (rng.random() - 0.5) * 0.9
    for s in range(nseg + 1):
        t = s / nseg
        w = (0.075 if var != 1 else 0.11) * (1 - t) ** (0.55 if var != 2 else 0.9) * (0.6 + 0.8 * GF.sst(0.0, 0.25, t)) * float(0.9 + 0.2 * rng.random())
        c = 0.02 * (1 - t); z = 0.16 * t * t
        ca, sa = math.cos(tw * t), math.sin(tw * t)
        pts = [(t, -w * ca, z + w * sa), (t, 0.0, z + c), (t, w * ca, z - w * sa)]
        rows.append([bm.verts.new(Vector(p)) for p in pts])
    for s in range(nseg):
        a, b = rows[s], rows[s + 1]
        for k in range(2):
            bm.faces.new((a[k], a[k + 1], b[k + 1], b[k]))
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    bm.verts.index_update(); bm.normal_update()
    return bm


def make_patch(z):
    X, Y, H, V = z['X'], z['Y'], z['H'], z['V']
    n = X.shape[0]
    verts = np.stack([X.ravel(), Y.ravel(), H.ravel()], 1)
    j, i = np.mgrid[0:n - 1, 0:n - 1]
    k = (j * n + i).ravel()
    faces = np.stack([k, k + 1, k + n + 1, k + n], 1)
    me = bpy.data.meshes.new('patch')
    me.from_pydata(verts.tolist(), [], faces.tolist())
    me.update()
    me.polygons.foreach_set('use_smooth', np.ones(len(me.polygons), dtype=bool))
    v = (0.8 * V).ravel()
    ca = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
    ca.data.foreach_set('color', np.stack([v, v, v, np.ones_like(v)], 1).ravel())
    me.update()
    return me


def bake_cell(scn, i, sunob, camtop, oblique, mats, do_look):
    z = np.load(os.path.join(WORK, 'cell_%02d.npz' % i))
    meta = json.loads(str(z['meta']))
    Wq = float(meta['Wq'])
    me = make_patch(z)
    ob = bpy.data.objects.new('patch', me); scn.collection.objects.link(ob)
    rng = np.random.default_rng(500 + i)
    L = z['lumps']
    for (x, y, zz, r, kind, yaw, tilt, _) in L:
        k = int(kind)
        o = bpy.data.objects.new('lump', lump_mesh(k, int(rng.integers(3))))
        if k >= 4:
            o.matrix_world = Matrix.Translation((x, y, zz - 0.002)) @ Matrix.Rotation(float(yaw), 4, 'Z') @ Matrix.Rotation(-float(tilt), 4, 'Y') @ Matrix.Diagonal((r, r, r, 1.0))
        else:
            o.matrix_world = Matrix.Translation((x, y, zz)) @ Matrix.Rotation(float(yaw), 4, 'Z') @ Matrix.Rotation(float(tilt), 4, 'X') @ Matrix.Diagonal((r * (0.8 + 0.4 * rng.random()), r * (0.8 + 0.4 * rng.random()), r, 1.0))
        scn.collection.objects.link(o)
    for o in scn.objects:                                      # lượt nướng: Lambert thuần, màu = thuộc tính đỉnh
        if o.type == 'MESH':
            o.data.materials.clear(); o.data.materials.append(mats['pass'])
    camtop.data.ortho_scale = Wq
    scn.camera = camtop
    tmp = os.path.join(WORK, 'tmp_%d.exr' % i)
    # ---- lượt NẮNG (trời tắt) · lượt TRỜI (nắng tắt): chỉ sáng trực tiếp → nhanh, sạch
    out_exr(scn); cyc(scn, GF.R, SAMPLES, 0, False)
    world(scn, 0.0); sunob.data.energy = SUN_S
    render(scn, tmp); np.save(os.path.join(WORK, 'cell_%02d_sun.npy' % i), read_exr(tmp))
    world(scn, SKY_S); sunob.data.energy = 0.0
    render(scn, tmp); np.save(os.path.join(WORK, 'cell_%02d_sky.npy' % i), read_exr(tmp))
    try:
        os.remove(tmp)
    except OSError:
        pass
    files = []
    if do_look and KIND[i] != 'spare':
        for o in scn.objects:
            if o.type == 'MESH':
                o.data.materials.clear(); o.data.materials.append(mats['look'])
        world(scn, 0.42, (0.55, 0.70, 0.95)); sunob.data.energy = 1.9
        out_png(scn); cyc(scn, 640, 96, 3, True)
        scn.camera = camtop; camtop.data.ortho_scale = Wq * 1.0
        p = os.path.join(LOOK, 'cell_%02d_top.png' % i); render(scn, p); files.append(p)
        aim(oblique, (0.62 * Wq, -1.18 * Wq, 0.78 * Wq), (0.0, 0.0, -0.01 * Wq)); scn.camera = oblique
        scn.render.resolution_x = 800; scn.render.resolution_y = 520
        p = os.path.join(LOOK, 'cell_%02d_obl.png' % i); render(scn, p); files.append(p)
        for o in scn.objects:                                  # đất nung: xám, giữ biến thiên albedo
            if o.type == 'MESH':
                o.data.materials.clear(); o.data.materials.append(mats['clay'])
        p = os.path.join(LOOK, 'cell_%02d_clay.png' % i); render(scn, p); files.append(p)
    clear(scn, keep=('sun', 'top', 'obl'), keep_data=tuple(LUMP_CACHE.values()))
    log('ô %2d %-12s khung %.2f m · %d vật rời · %s' % (i, KIND[i], Wq, len(L), 'xong' if not files else '%d ảnh nhìn' % len(files)))


def bake_ref(scn, sunob, camtop):
    """Mặt phẳng trắng phẳng, cùng đèn / trời / camera → hằng số sáng của NỀN (albedo 1)."""
    me = bpy.data.meshes.new('plane'); s = 1.0
    me.from_pydata([(-s, -s, 0), (s, -s, 0), (s, s, 0), (-s, s, 0)], [], [(0, 1, 2, 3)]); me.update()
    me.materials.append(mat_flat('white', (1, 1, 1)))
    ob = bpy.data.objects.new('plane', me); scn.collection.objects.link(ob)
    camtop.data.ortho_scale = 0.5; scn.camera = camtop
    out_exr(scn); cyc(scn, 64, 16, 0, False)
    tmp = os.path.join(WORK, 'tmp_ref.exr')
    world(scn, 0.0); sunob.data.energy = SUN_S; render(scn, tmp); cs = float(read_exr(tmp).mean())
    world(scn, SKY_S); sunob.data.energy = 0.0; render(scn, tmp); ck = float(read_exr(tmp).mean())
    try:
        os.remove(tmp)
    except OSError:
        pass
    bpy.data.objects.remove(ob, do_unlink=True); bpy.data.meshes.remove(me)
    ref = dict(C_sun=cs, C_sky=ck, K=0.8 * (cs + ck), sun_elev_deg=58.0, sun_share=cs / (cs + ck), samples=SAMPLES)
    json.dump(ref, open(os.path.join(WORK, 'ref.json'), 'w'), indent=1)
    log('mặt phẳng trắng: nắng %.4f · trời %.4f · nắng chiếm %.0f%% · K = %.4f' % (cs, ck, 100 * ref['sun_share'], ref['K']))


# ---------------------------------------------------------------- B. MẢNH VỠ
def piece_hull(rng, K, sq, rough, subdiv=0, lam=0.0, flat=0.0, bend=0.0, small=0.0, bevel=0.0, max_tris=60):
    """Mảnh vỡ từ vỏ lồi. Hai kiểu làm tròn cạnh: (a) bevel 1 lớp mọi cạnh — K = 7 → 56 tam giác, mặt góc cạnh +
    vát cạnh; (b) nhiều điểm (K ≈ 22–30) → ≤ 56 mặt nhỏ, tròn tự nhiên. Thử lại với ít điểm hơn nếu vượt trần."""
    while True:
        bm = hull_bm(sphere_pts(rng, K, sq, rough))
        if bevel:
            bmesh.ops.bevel(bm, geom=bm.verts[:] + bm.edges[:], offset=bevel, offset_type='OFFSET', segments=1, profile=0.5, affect='EDGES', clamp_overlap=True)
            bmesh.ops.triangulate(bm, faces=bm.faces[:])
            bm.verts.index_update(); bm.normal_update()
        if len(bm.faces) <= max_tris:
            break
        bm.free(); K -= 1
        if K < 5:
            raise RuntimeError('không dựng được mảnh ≤ 60 tam giác')
    if subdiv:
        bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=1, use_grid_fill=False)
        for l in (lam if isinstance(lam, (list, tuple)) else (lam,)):
            laplace(bm, l)
        bmesh.ops.triangulate(bm, faces=bm.faces[:])
    if flat:
        zflat_bm(bm, flat, 0.01 if small else 0.0, rng)
    if bend:
        bend_bm(bm, bend)
    if small:
        bump_bm(bm, rng, small)
    tidy(bm)
    return bm


def piece_splinter(rng, K, sq, rough, bevel=0.0, flat=0.78):
    """Mảnh vót: vỏ lồi của các điểm kéo dài, một đầu vót nhọn (bán kính giảm theo trục X) + vát cạnh."""
    d = rng.normal(size=(K, 3)); d /= np.linalg.norm(d, axis=1, keepdims=True)
    pts = d * (1 + rough * (rng.random(K) * 2 - 1))[:, None] * np.array(sq, float)
    tx = np.clip(pts[:, 0], -1, 1)
    taper = 1.0 - 0.7 * tx                                                   # đầu +X vót nhọn, đầu −X to
    pts[:, 1] *= taper; pts[:, 2] *= taper
    bm = hull_bm(pts)
    if bevel:
        bmesh.ops.bevel(bm, geom=bm.verts[:] + bm.edges[:], offset=bevel, offset_type='OFFSET', segments=1, profile=0.5, affect='EDGES', clamp_overlap=True)
        bmesh.ops.triangulate(bm, faces=bm.faces[:])
    zflat_bm(bm, flat, 0.004, rng)
    tidy(bm)
    return bm


def ribbon_bm(rng, var):
    """Lá / cỏ (họ leaf): 0 lá cỏ gập gân · 1 lá thoi có gân giữa · 2 chùm 2 lá. Dài 1 theo trục X, rộng theo Y, gân nhô +Z."""
    def strip(nseg, wf, cf, zf, tw):
        bm = bmesh.new(); rows = []
        for s in range(nseg + 1):
            t = s / nseg
            w = wf(t) * float(0.92 + 0.16 * rng.random()); c = cf(t); zz = zf(t)
            ca, sa = math.cos(tw * t), math.sin(tw * t)
            pts = [(t, -w * ca, zz + w * sa), (t, 0.0, zz + c), (t, w * ca, zz - w * sa)]
            rows.append([bm.verts.new(Vector(p)) for p in pts])
        for s in range(nseg):
            a, b = rows[s], rows[s + 1]
            for k in range(2):
                bm.faces.new((a[k], a[k + 1], b[k + 1], b[k]))
        bmesh.ops.triangulate(bm, faces=bm.faces[:])
        return bm
    if var == 0:
        bm = strip(7, lambda t: 0.062 * (1 - t) ** 0.5 * (0.6 + 0.8 * GF.sst(0.0, 0.25, t)), lambda t: 0.016 * (1 - t), lambda t: 0.15 * t * t, (rng.random() - 0.5) * 1.0)
    elif var == 1:
        bm = strip(5, lambda t: 0.21 * math.sin(math.pi * t ** 0.85) * (1 - 0.1 * t), lambda t: 0.013 * math.sin(math.pi * t), lambda t: 0.09 * t * t, (rng.random() - 0.5) * 0.5)
    else:
        bm = strip(7, lambda t: 0.055 * (1 - t) ** 0.55, lambda t: 0.014 * (1 - t), lambda t: 0.13 * t * t, 0.3)
        b2 = strip(5, lambda t: 0.05 * (1 - t) ** 0.6, lambda t: 0.012 * (1 - t), lambda t: 0.08 * t * t, -0.2)
        a = math.radians(28)
        for v in b2.verts:
            v.co = Matrix.Rotation(a, 3, 'Z') @ v.co * 0.62 + Vector((0.0, 0.0, 0.0))
        tmp = bpy.data.meshes.new('t2'); b2.to_mesh(tmp); b2.free()
        bm.from_mesh(tmp); bpy.data.meshes.remove(tmp)
    tidy(bm)
    return bm


def ao_curv(P, T, nrays=64, ground=True, seed=1):
    """AO thật (quét tia cosine có màn chắn là chính khối + mặt đất ở đáy) + độ lồi cạnh, theo từng ĐỈNH đã hàn."""
    bm = bmesh.new()
    vs = [bm.verts.new(Vector(map(float, p))) for p in P]
    for a, b, c in T:
        try:
            bm.faces.new((vs[a], vs[b], vs[c]))
        except ValueError:
            pass
    zmin = float(P[:, 2].min())
    if ground:
        g = 6.0
        q = [bm.verts.new(Vector(p)) for p in ((-g, -g, zmin), (g, -g, zmin), (g, g, zmin), (-g, g, zmin))]
        bm.faces.new(q)
    bm.normal_update()
    bvh = BVHTree.FromBMesh(bm)
    rng = np.random.default_rng(seed)
    V = P.shape[0]
    ao = np.zeros(V); curv = np.zeros(V)
    eps = 1e-4
    for vi, v in enumerate(vs[:V]):
        n = v.normal.normalized()
        t = n.orthogonal().normalized(); b = n.cross(t)
        hit = 0
        for k in range(nrays):
            u1 = rng.random(); u2 = rng.random(); r = math.sqrt(u1); ph = 2 * math.pi * u2
            d = (t * (r * math.cos(ph)) + b * (r * math.sin(ph)) + n * math.sqrt(1 - u1)).normalized()
            if bvh.ray_cast(v.co + n * eps, d, 5.0)[0] is not None:
                hit += 1
        ao[vi] = 1.0 - hit / nrays
        acc = 0.0; m = 0
        for e in v.link_edges:
            o = e.other_vert(v); dp = o.co - v.co; L = dp.length
            if L > 1e-9:
                acc += dp.dot(n) / L; m += 1
        curv[vi] = -acc / m if m else 0.0            # > 0 = lồi (cạnh / góc), < 0 = lõm
    bm.free()
    return ao, curv


def crease_normals(P, T, fn, deg=60.0):
    """Pháp tuyến từng GÓC: trung bình theo diện tích các mặt kề đỉnh lệch nhau < deg so với mặt đang xét — mượt trên
    chỗ tròn, GÃY CỨNG ở nếp gấp / mép mảnh mỏng (mượt vô điều kiện làm mép mảnh bong / bào có normal hướng ngược)."""
    thr = math.cos(math.radians(deg))
    area = np.linalg.norm(np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]), axis=1)
    inc = [[] for _ in range(P.shape[0])]
    for fi, (a, b, c) in enumerate(T):
        inc[a].append(fi); inc[b].append(fi); inc[c].append(fi)
    NC = np.zeros((T.shape[0], 3, 3))
    for fi in range(T.shape[0]):
        for k in range(3):
            acc = np.zeros(3)
            for g in inc[T[fi, k]]:
                if float(np.dot(fn[g], fn[fi])) > thr:
                    acc += fn[g] * area[g]
            L = np.linalg.norm(acc)
            NC[fi, k] = acc / L if L > 1e-12 else fn[fi]
    return NC


def finish(name, bm, smooth, family, seed, ground=True):
    """bm → mảng góc không chỉ mục (khung glTF: Y lên) + màu đỉnh = AO × độ mòn × vân."""
    P = np.array([v.co for v in bm.verts], float)
    T = np.array([[v.index for v in f.verts] for f in bm.faces], np.int64)
    NV = np.array([v.normal for v in bm.verts], float)
    # thứ tự tam giác TẤT ĐỊNH theo tâm mặt: thứ tự lặp của bmesh đổi giữa các lần chạy (con trỏ → hash) làm file đổi byte
    ctr = P[T].mean(1)
    T = T[np.lexsort((ctr[:, 2], ctr[:, 1], ctr[:, 0], P[T[:, 0]][:, 2], P[T[:, 0]][:, 1], P[T[:, 0]][:, 0]))]
    fn = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]])
    fn /= np.maximum(np.linalg.norm(fn, axis=1, keepdims=True), 1e-12)
    ao, curv = ao_curv(P, T, 64, ground, seed)
    rng = np.random.default_rng(seed + 5)
    nv = P.shape[0]
    spk = 1 + 0.09 * (GF.vnoise(P[:, 0] * 19 + 3, P[:, 1] * 19 + P[:, 2] * 13, seed) * 2 - 1)
    col = 0.90 * (0.55 + 0.45 * ao) * spk * (1 + 0.16 * np.clip(curv, -0.6, 0.6))
    rgb = np.stack([col, col, col], 1)
    if family == 'wood':
        grain = GF.vnoise(P[:, 0] * 3 + P[:, 2] * 40, P[:, 1] * 40 + P[:, 0] * 2, seed + 3)       # thớ dọc trục dài
        rgb *= (0.86 + 0.30 * grain)[:, None]
        rgb[P[:, 2] < -0.02] *= 0.78                                                            # mặt vỏ (đáy) sẫm
    elif family == 'leaf':
        tip = np.clip((P[:, 0] + 0.5) / 1.0, 0, 1)
        rgb = rgb * np.stack([0.88 + 0.20 * tip, 0.96 + 0.10 * tip, 0.70 + 0.22 * tip], 1)
    elif family == 'clod':
        rgb *= (0.97 + 0.10 * (GF.vnoise(P[:, 0] * 31, P[:, 1] * 29 + P[:, 2] * 23, seed + 9) * 2 - 1))[:, None]
    rgb = np.clip(rgb, 0.2, 1.0)
    NC = crease_normals(P, T, fn, 60.0) if smooth else np.repeat(fn[:, None, :], 3, 1)
    cornerP = P[T].reshape(-1, 3); cornerC = rgb[T].reshape(-1, 3)
    if not smooth:                                                        # mặt phẳng: mỗi mặt lệch tông nhẹ (đá / đất vỡ tự nhiên) — băm theo TÂM mặt
        ctr = P[T].mean(1)                                                 # (thứ tự mặt của bmesh đổi giữa các lần chạy → không băm theo chỉ số)
        tone = 1 + 0.07 * (GF.hash01(np.round(ctr[:, 0] * 211).astype(np.int64) + np.round(ctr[:, 1] * 97).astype(np.int64), np.round(ctr[:, 2] * 173).astype(np.int64), seed + 77) * 2 - 1)
        cornerC = np.clip(cornerC.reshape(-1, 3, 3) * tone[:, None, None], 0.2, 1.0).reshape(-1, 3)
    out = np.stack([cornerP[:, 0], cornerP[:, 2], -cornerP[:, 1]], 1)                         # Blender Z lên → glTF Y lên
    NC = NC.reshape(-1, 3)
    outn = np.stack([NC[:, 0], NC[:, 2], -NC[:, 1]], 1)
    ext = (out.max(0) - out.min(0)) / 2
    wpos = np.stack([P[:, 0], P[:, 2], -P[:, 1]], 1)
    return dict(name=name, family=family, smooth=bool(smooth), tris=int(T.shape[0]), verts=int(cornerP.shape[0]),
                pos=np.round(out, 6).tolist(), nrm=np.round(outn, 5).tolist(), col=np.round(cornerC, 5).tolist(), ext=[round(float(x), 5) for x in ext],
                _w=dict(pos=wpos, tris=T, col=rgb, nrm=np.stack([outn[:, 0], -outn[:, 2], outn[:, 1]], 1).reshape(-1, 3, 3)))   # lưới đã hàn + normal góc — chỉ để render bảng nhìn


def build_debris():
    out = {}
    # --- chip_stone: 0 dăm đá góc cạnh (vỏ lồi 7 điểm + vát mọi cạnh) · 1 mảnh đá bong (dẹt, cong) · 2 sỏi tròn
    rng = np.random.default_rng(101)
    out['impact_chip_stone_0'] = finish('impact_chip_stone_0', piece_hull(rng, 7, (1.0, 0.72, 0.60), 0.10, bevel=0.11, flat=0.80, small=0.008), False, 'chip', 11)
    rng = np.random.default_rng(102)
    out['impact_chip_stone_1'] = finish('impact_chip_stone_1', piece_hull(rng, 30, (1.0, 0.70, 0.12), 0.26, bend=0.10), True, 'chip', 12)
    rng = np.random.default_rng(103)
    out['impact_chip_stone_2'] = finish('impact_chip_stone_2', piece_hull(rng, 30, (1.0, 0.78, 0.60), 0.06, flat=0.88), True, 'chip', 13)
    # --- clod_earth: 0 cục tròn xù xì · 1 cục góc cạnh (vát cạnh) · 2 mảnh đất cong (dẹt, cong lên)
    rng = np.random.default_rng(201)
    out['impact_clod_earth_0'] = finish('impact_clod_earth_0', piece_hull(rng, 30, (1.0, 0.88, 0.78), 0.20, flat=0.74, small=0.02), False, 'clod', 21)
    rng = np.random.default_rng(202)
    out['impact_clod_earth_1'] = finish('impact_clod_earth_1', piece_hull(rng, 7, (1.0, 0.78, 0.70), 0.14, bevel=0.12, flat=0.78), False, 'clod', 22)
    rng = np.random.default_rng(203)
    out['impact_clod_earth_2'] = finish('impact_clod_earth_2', piece_hull(rng, 22, (1.0, 0.76, 0.15), 0.26, bend=0.16), True, 'clod', 23)
    # --- splinter_wood: 0 mảnh vót dài (vát cạnh) · 1 khúc gãy (vát cạnh) · 2 mảnh bào cong (hai màu: vỏ / gỗ)
    rng = np.random.default_rng(301)
    out['impact_splinter_wood_0'] = finish('impact_splinter_wood_0', piece_splinter(rng, 7, (1.0, 0.13, 0.06), 0.10, bevel=0.05), False, 'wood', 31)
    rng = np.random.default_rng(302)
    out['impact_splinter_wood_1'] = finish('impact_splinter_wood_1', piece_hull(rng, 7, (1.0, 0.34, 0.16), 0.16, bevel=0.07, flat=0.8), False, 'wood', 32)
    rng = np.random.default_rng(303)
    out['impact_splinter_wood_2'] = finish('impact_splinter_wood_2', piece_hull(rng, 24, (1.0, 0.50, 0.09), 0.22, bend=0.22), True, 'wood', 33)
    # --- leaf: 0 lá cỏ gập gân · 1 lá thoi · 2 chùm 2 lá
    for k in range(3):
        rng = np.random.default_rng(401 + k)
        out['impact_leaf_%d' % k] = finish('impact_leaf_%d' % k, ribbon_bm(rng, k), True, 'leaf', 41 + k, ground=False)
    return out


def debris_look(scn, sunob, cam, pieces):
    """Ảnh nhìn mảnh vỡ: 4 hàng (họ) × 3 biến thể, cỡ thật (5–8 cm) trên đất; chụp đất nung + có màu, nghiêng gần."""
    fam_size = dict(chip=0.05, clod=0.06, wood=0.08, leaf=0.08)
    fam_base = dict(chip=(0.46, 0.46, 0.43), clod=(0.31, 0.23, 0.16), wood=(0.44, 0.29, 0.15), leaf=(0.27, 0.50, 0.16))
    rows = ['chip', 'clod', 'wood', 'leaf']
    gme = bpy.data.meshes.new('ground'); s = 1.2
    gme.from_pydata([(-s, -s, 0), (s, -s, 0), (s, s, 0), (-s, s, 0)], [], [(0, 1, 2, 3)]); gme.update()
    gmat = mat_flat('gnd', (0.20, 0.16, 0.11))
    gme.materials.append(gmat)
    gob = bpy.data.objects.new('ground', gme); scn.collection.objects.link(gob)
    zmin_row = {}
    for name, p in pieces.items():
        P0 = np.array(p['_w']['pos'], float) * fam_size[p['family']]              # khung glTF (Y lên) → khung Blender (Z lên): (x, y, z) → (x, −z, y)
        pos = np.stack([P0[:, 0], -P0[:, 2], P0[:, 1]], 1)
        N0 = np.asarray(p['_w']['nrm'], float).reshape(-1, 3)
        nrmB = np.stack([N0[:, 0], -N0[:, 2], N0[:, 1]], 1)                       # (trước đây board dựng ngang mảnh — mặt ĐÁY sẫm quay lên trên)
        n = len(pos)
        me = bpy.data.meshes.new(name)
        me.from_pydata(pos.tolist(), [], np.asarray(p['_w']['tris']).tolist()); me.update()
        me.polygons.foreach_set('use_smooth', np.ones(len(me.polygons), bool))
        me.update()
        try:
            me.normals_split_custom_set([tuple(map(float, q)) for q in nrmB])   # đúng normal góc game sẽ dùng (đã đổi khung)
        except Exception as e:
            log('normals_split_custom_set lỗi:', e)
        me.polygons.foreach_set('use_smooth', np.full(len(me.polygons), p['smooth']))
        col = np.array(p['_w']['col'], float) / 0.9
        ca = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
        ca.data.foreach_set('color', np.concatenate([col, np.ones((n, 1))], 1).ravel())
        me.materials.append(mat_vcol('m_' + name, fam_base[p['family']], 'principled', 0.75))
        k = int(name[-1]); r = rows.index(p['family'])
        lift = -float(pos[:, 2].min()) * 0.92                               # đáy chạm đất, lún 8 %
        me.transform(Matrix.Translation(((k - 1) * 0.13, 0.17 - r * 0.11, lift)))
        ob = bpy.data.objects.new(name, me); scn.collection.objects.link(ob)
    world(scn, 0.85, (0.6, 0.72, 0.95)); sunob.data.energy = 3.0
    out_png(scn); cyc(scn, 1280, 96, 3, True)
    scn.render.resolution_x = 1280; scn.render.resolution_y = 800
    cam.data.angle = math.radians(31)
    aim(cam, (0.0, -0.62, 0.52), (0.0, -0.005, 0.0)); scn.camera = cam
    mats_tex = {o.name: o.data.materials[0] for o in scn.objects if o.type == 'MESH' and o.name != 'ground'}
    p = os.path.join(LOOK, 'debris-textured.png'); render(scn, p)
    clay = mat_vcol('clay_all', (0.0, 0.0, 0.0), 'principled', 0.8)
    for nt_ in clay.node_tree.nodes:
        if nt_.type == 'VECT_MATH':
            nt_.inputs[1].default_value = (0.78, 0.78, 0.78)                     # đất nung sáng: thấy khối, không thành bóng đen
    for o in scn.objects:
        if o.type == 'MESH' and o.name != 'ground':
            o.data.materials.clear(); o.data.materials.append(clay)
    for nt_ in gmat.node_tree.nodes:
        if nt_.type == 'DIFFUSE':
            nt_.inputs['Color'].default_value = (0.30, 0.30, 0.30, 1)
    p2 = os.path.join(LOOK, 'debris-clay.png'); render(scn, p2)
    clear(scn, keep=())
    return [p, p2]


def run_debris(scn, sunob, do_look):
    pieces = build_debris()
    bad = [n for n, p in pieces.items() if p['tris'] > 60]
    thin = {n: {k: v for k, v in p.items() if k != '_w'} for n, p in pieces.items()}
    json.dump(dict(version=1, frame='gltf-y-up', unit='longest axis = 1 m (engine normalises)', pieces=thin), open(os.path.join(WORK, 'debris.json'), 'w'))
    for n, p in pieces.items():
        log('%-24s %2d tam giác · %4d đỉnh góc · kích thước %.2f × %.2f × %.2f (dài × cao × rộng)%s' % (
            n, p['tris'], p['verts'], p['ext'][0] * 2, p['ext'][1] * 2, p['ext'][2] * 2, '  ← VƯỢT 60' if p['tris'] > 60 else ''))
    if bad:
        log('CẢNH BÁO: vượt 60 tam giác:', bad)
    files = []
    if do_look:
        cam = add_cam(scn, 'dcam')
        files = debris_look(scn, sunob, cam, pieces)
    return files


def main():
    os.makedirs(LOOK, exist_ok=True); os.makedirs(WORK, exist_ok=True)
    scn = reset()
    dev = gpu(scn)
    log('Cycles · thiết bị', dev, '· mẫu', SAMPLES, '· ô', sorted(CELLS) if CELLS else 'tất cả', '· phần', ONLY)
    sunob = add_sun(scn)
    camtop = add_cam(scn, 'top', 1.0); camtop.location = (0, 0, 10)
    oblique = add_cam(scn, 'obl')
    mats = {}
    if ONLY in ('cells', 'all'):
        mats['pass'] = mat_vcol('pass', (1, 1, 1), 'diffuse')
        mats['look'] = mat_vcol('look', (1, 1, 1), 'principled', 0.92)
        mats['clay'] = mat_vcol('clay', (1, 1, 1), 'principled', 0.95)
        for i in range(16):
            if (CELLS and i not in CELLS) or KIND[i] == 'spare':
                continue
            base = GF.BASE[KIND[i]]
            for n in mats['clay'].node_tree.nodes:
                if n.type == 'VECT_MATH':
                    n.inputs[1].default_value = (0.42, 0.42, 0.42)
            for n in mats['look'].node_tree.nodes:
                if n.type == 'VECT_MATH':
                    n.inputs[1].default_value = (base[0] * 1.6, base[1] * 1.6, base[2] * 1.6)
            bake_cell(scn, i, sunob, camtop, oblique, mats, not NO_LOOK)
    if ONLY in ('ref', 'cells', 'all') and not CELLS:
        bake_ref(scn, sunob, camtop)
    if ONLY in ('debris', 'all') and not NO_DEBRIS:
        run_debris(scn, sunob, not NO_LOOK)
    json.dump(dict(device=dev, samples=SAMPLES, cells=sorted(CELLS) if CELLS else list(range(16))), open(os.path.join(WORK, 'blender-run.json'), 'w'), indent=1)
    log('XONG')


if __name__ == '__main__':
    main()
