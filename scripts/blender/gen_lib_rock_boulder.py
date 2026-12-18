# -*- coding: utf-8 -*-
# ============================================================================
#  TẢNG ĐÁ GRANIT ×2 BIẾN THỂ «lib_rock_boulder» — viền rêu, flat-shading.
#  Dựng thủ tục Blender 5.2 headless (bpy thuần), không texture ngoài, mét.
#  Trục Blender: X/Y = ngang, Z = LÊN (→ glTF +Y qua export_yup). Gốc (0,0,0)
#  = ĐÁY-tâm mỗi biến thể — cả 2 node mesh cùng nằm gốc để code chọn 1 biến thể.
#
#  2 BIẾN THỂ MESH CON (2 node gốc = mesh, khuôn lib_signage_kit — không empty cha):
#   · rock_boulder_a — TẢNG NẰM: ico-sphere subdiv 2 (320 tris) + Displace
#     CLOUDS strength 0,25, scale (1,4 · 0,8 · 1,0) X·Y·Z, cắt chôn đáy phẳng
#     tại z=-0,55 → nằm dài trên đất, đáy bít (fill holes) không thấy rỗng.
#   · rock_boulder_b — HỐC ĐÁ DỰNG: ico-sphere subdiv 2 + Displace CLOUDS
#     HARD 0,35 (mặt gãy gồ ghề hơn), scale (1,0 · 0,85 · 1,5), VAI VỆO =
#     trượt phi-tuyến đỉnh nghiêng +x theo (z/H)², cắt đáy phẳng z=-0,25.
#
#  SHADE FLAT toàn mặt (mặt gãy granit). MÀU = VERTEX COLOR COLOR_0 (không
#  texture, KHÔNG card alpha): xám granit #7d786e ± noise + VIỀN RÊU ⅓ dưới
#  trộn #5a6e42 theo world-Z (tính trực tiếp trên mesh sau khi định hình —
#  tương đương mix geometry-nodes trước bake màu), giá trị LINEAR (đúng glTF).
#  2 vật liệu rkb_rock_a/rock_b roughness khác nhau (0,88/0,92) để dedup/join
#  của meshy-pack KHÔNG gộp 2 mesh thành 1 (join không nhập primitive khác
#  vật liệu — khuôn lib_signage_kit).
#
#  dims đích (khớp ±5%): Ø 1,2–3,0 m · H 0,8–1,8 m — a 2,60×1,50×1,35 ·
#  b 1,35×1,15×1,70 → union bbox 2,60×1,50×1,70. ≤900 tris (a+b ≈ 660).
#
#  Chạy: blender -b --python scripts/blender/gen_lib_rock_boulder.py -- \
#           --out <file.glb> [--prev <thư_mục_png>] [--vc2 250]
#  --vc2 N: giản lược mỗi biến thể còn ~N/2 tam giác (bản rất xa .vc2).
# ============================================================================
import bpy, sys, math, json, os
import numpy as np

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
def aget(k, d=None): return argv[argv.index(k) + 1] if k in argv else d
OUT = aget('--out', 'lib_rock_boulder.glb')
PREV = aget('--prev')
VC2 = float(aget('--vc2', '0') or 0)
SEED = 20261116

bpy.ops.wm.read_factory_settings(use_empty=True)
scn = bpy.context.scene
scn.unit_settings.system = 'METRIC'; scn.unit_settings.scale_length = 1.0

# ---------------------------------------------------------------- màu & noise
def hx(h):  # hex sRGB → linear (COLOR_0 glTF là linear)
    def lin(c):
        c = min(max(c, 0.0), 1.0)
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    return np.array([lin(int(h[i:i + 2], 16) / 255.0) for i in (0, 2, 4)], np.float32)

GRANITE = hx('7d786e')
MOSS    = hx('5a6e42')

def vnoise(seed, res=8, freq=0.85):
    """Value-noise 3D trilinear (numpy) — đốm granit & viền rêu rách tự nhiên."""
    rng = np.random.default_rng(seed)
    g = rng.random((res, res, res)).astype(np.float32)
    def fn(x, y, z):
        u, v, w = x * freq, y * freq, z * freq
        xi, yi, zi = np.floor(u), np.floor(v), np.floor(w)
        fx, fy, fz = u - xi, v - yi, w - zi
        fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); fz = fz * fz * (3 - 2 * fz)
        i0, j0, k0 = (xi.astype(int) % res), (yi.astype(int) % res), (zi.astype(int) % res)
        i1, j1, k1 = ((xi.astype(int) + 1) % res), ((yi.astype(int) + 1) % res), ((zi.astype(int) + 1) % res)
        c00 = g[i0, j0, k0] * (1 - fx) + g[i1, j0, k0] * fx
        c01 = g[i0, j0, k1] * (1 - fx) + g[i1, j0, k1] * fx
        c10 = g[i0, j1, k0] * (1 - fx) + g[i1, j1, k0] * fx
        c11 = g[i0, j1, k1] * (1 - fx) + g[i1, j1, k1] * fx
        c0 = c00 * (1 - fy) + c10 * fy
        c1 = c01 * (1 - fy) + c11 * fy
        return c0 * (1 - fz) + c1 * fz
    return fn

# ---------------------------------------------------------------- dựng biến thể
def tri_count(o): return sum(len(p.vertices) - 2 for p in o.data.polygons)

def open_edges(o):
    """Số cạnh hở (không ghép 2 mặt) — đáy bít xong phải = 0."""
    cnt = {}
    for p in o.data.polygons:
        vs = list(p.vertices)
        for i in range(len(vs)):
            a, b = vs[i], vs[(i + 1) % len(vs)]
            k = (a, b) if a < b else (b, a)
            cnt[k] = cnt.get(k, 0) + 1
    return sum(1 for v in cnt.values() if v != 2)

def build_variant(name, radius, scale3, disp, noise_scale, noise_type, cut_z,
                  lean, jitter, target, seed):
    rng = np.random.default_rng(seed)
    # Blender 5.2: subdivisions=3 → 162 đỉnh/320 tam giác ≡ «ico-sphere subdiv 2»
    # quy ước three.js detail-2 (320 tris) — khớp ngân sách ≤900 cho 2 biến thể.
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=3, radius=radius,
                                          location=(0, 0, 0))
    ob = bpy.context.active_object
    ob.name = name; ob.data.name = name

    # 1) Displace noise (modifier texture CLOUDS — không seed, determinist)
    tex = bpy.data.textures.new(f'rkb_tex_{name}', 'CLOUDS')
    tex.noise_type = noise_type
    tex.noise_scale = noise_scale
    dm = ob.modifiers.new('rkb_disp', 'DISPLACE')
    dm.texture = tex; dm.strength = disp; dm.mid_level = 0.5
    dm.texture_coords = 'LOCAL'
    bpy.ops.object.modifier_apply(modifier='rkb_disp')

    # 2) scale + jitter silhouette (radial, seeded → 2 biến thể khác nhau)
    me = ob.data
    n = len(me.vertices)
    arr = np.zeros(n * 3, np.float32)
    me.vertices.foreach_get('co', arr)
    a3 = arr.reshape(n, 3)
    a3 *= np.array(scale3, np.float32)
    jit = 1.0 + (rng.random(n).astype(np.float32) - 0.5) * 2 * jitter
    a3 *= jit[:, None]                                 # jitter theo phương bán kính
    me.vertices.foreach_set('co', a3.ravel()); me.update()

    # 3) VAI VỆO (b): trượt đỉnh nghiêng +x theo (z/H)^2
    if lean > 0:
        zs = a3[:, 2]
        h = zs.max() - zs.min()
        t = np.clip((zs - zs.min()) / max(h, 1e-6), 0, 1)
        a3[:, 0] += lean * t * t
        me.vertices.foreach_set('co', a3.ravel()); me.update()

    # 4) cắt đáy phẳng tại cut_z + bít đáy (fill holes) + hướng pháp tuyến ra ngoài
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.mesh.bisect(plane_co=(0, 0, cut_z), plane_no=(0, 0, 1),
                        use_fill=False, clear_inner=True, clear_outer=False)
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.mesh.fill_holes(sides=0)
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.mesh.normals_make_consistent(inside=False)
    bpy.ops.object.mode_set(mode='OBJECT')

    # 5) normalize: đáy z=0, tâm X/Y, scale trục về ĐÚNG dims đích
    a3 = np.zeros(len(me.vertices) * 3, np.float32)
    me.vertices.foreach_get('co', a3); a3 = a3.reshape(-1, 3)
    mn = a3.min(axis=0); mx = a3.max(axis=0)
    a3 -= mn                                   # đáy về z=0 (và xy từ 0)
    sz = mx - mn
    a3 *= np.array([target[0] / sz[0], target[1] / sz[1], target[2] / sz[2]], np.float32)
    a3[:, 0] -= a3[:, 0].mean()                # tâm X/Y về gốc
    a3[:, 1] -= a3[:, 1].mean()
    me.vertices.foreach_set('co', a3.ravel()); me.update()

    # 6) SHADE FLAT — mặt gãy granit
    for p in me.polygons: p.use_smooth = False

    return ob, tex

def paint_vertex_colors(ob, seed):
    """xám #7d786e ± noise + viền rêu ⅓ dưới mix #5a6e42 theo world-Z."""
    me = ob.data
    n = len(me.vertices)
    co = np.zeros(n * 3, np.float32)
    me.vertices.foreach_get('co', co)
    co = co.reshape(n, 3)
    H = max(co[:, 2].max(), 1e-6)
    h = np.clip(co[:, 2] / H, 0, 1)
    n_base = vnoise(seed, freq=1.35)(co[:, 0], co[:, 1], co[:, 2])       # đốm granit
    n_moss = vnoise(seed + 7, freq=1.9)(co[:, 0], co[:, 1], co[:, 2])    # rách viền rêu
    shade = 0.80 + 0.40 * n_base                                          # ±20%
    m0 = np.clip((1.0 / 3.0 - h) / (1.0 / 3.0), 0, 1)
    m = (m0 * m0 * (3 - 2 * m0)) * (0.35 + 0.65 * n_moss)                 # smoothstep × noise
    base = GRANITE[None, :] * shade[:, None]
    moss = MOSS[None, :] * (0.85 + 0.30 * n_moss)[:, None]
    col = base * (1 - m[:, None]) + moss * m[:, None]
    np.clip(col, 0, 1, out=col)
    if 'Col' not in me.color_attributes:
        me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
    col4 = np.concatenate([col.astype(np.float32), np.ones((n, 1), np.float32)], axis=1)
    me.attributes['Col'].data.foreach_set('color', col4.ravel())
    me.update()

def make_mat(name, rough):
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree
    bs = next(nd for nd in nt.nodes if nd.type == 'BSDF_PRINCIPLED')
    try:
        ca = nt.nodes.new('ShaderNodeVertexColor')
    except TypeError:
        ca = nt.nodes.new('ShaderNodeColorAttribute')   # Blender đổi tên node
    ca.layer_name = 'Col'
    nt.links.new(ca.outputs['Color'], bs.inputs['Base Color'])
    bs.inputs['Roughness'].default_value = rough
    bs.inputs['Metallic'].default_value = 0.0
    return m

# a = TẢNG NẰM — displace 0,25 (spec), scale 1,4×0,8×1,0, chôn sâu 0,55
ob_a, tex_a = build_variant(
    'rock_boulder_a', radius=0.95, scale3=(1.4, 0.8, 1.0),
    disp=0.25, noise_scale=1.5, noise_type='SOFT_NOISE', cut_z=-0.55,
    lean=0.0, jitter=0.03, target=(2.60, 1.50, 1.35), seed=SEED)

# b = HỐC ĐÁ DỰNG — displace HARD 0,35, dựng đứng, vai vẹo nghiêng +x
ob_b, tex_b = build_variant(
    'rock_boulder_b', radius=0.65, scale3=(1.0, 0.85, 1.5),
    disp=0.35, noise_scale=0.9, noise_type='HARD_NOISE', cut_z=-0.25,
    lean=0.26, jitter=0.05, target=(1.35, 1.15, 1.70), seed=SEED + 101)

mat_a = make_mat('rkb_rock_a', 0.88)
mat_b = make_mat('rkb_rock_b', 0.92)
ob_a.data.materials.append(mat_a)
ob_b.data.materials.append(mat_b)
paint_vertex_colors(ob_a, SEED + 11)
paint_vertex_colors(ob_b, SEED + 211)

tris_a, tris_b = tri_count(ob_a), tri_count(ob_b)
total = tris_a + tris_b

# --vc2 N: giản lược mỗi biến thể còn ~N/2 tam giác (DECIMATE collapse)
vc2_mode = VC2 > 0
if vc2_mode:
    for ob in (ob_a, ob_b):
        cur = tri_count(ob)
        ratio = max(0.05, min(1.0, (VC2 / 2) / cur))
        bpy.ops.object.select_all(action='DESELECT')
        ob.select_set(True); bpy.context.view_layer.objects.active = ob
        dm = ob.modifiers.new('vc2_dec', 'DECIMATE')
        dm.ratio = ratio; dm.use_collapse_triangulate = True
        bpy.ops.object.modifier_apply(modifier='vc2_dec')
        for p in ob.data.polygons: p.use_smooth = False
    tris_a, tris_b = tri_count(ob_a), tri_count(ob_b)
    total = tris_a + tris_b

# ---------------------------------------------------------------- preview
# EEVEE (Workbench không đánh giá node vertex-color) — tạm dời a sang cạnh để
# 2 biến thể không chồng nhau trong ảnh; vị trí này CHỈ trong preview, không
# ảnh hưởng GLB (đưa về gốc trước khi xuất).
prevs = []
if PREV:
    try:
        ob_a.location = (3.2, 0, 0)
        try:
            scn.render.engine = 'BLENDER_EEVEE'
            scn.eevee.taa_render_samples = 16
        except TypeError:
            scn.render.engine = 'BLENDER_EEVEE_NEXT'   # Blender khác phiên bản
        scn.render.resolution_x = 1200; scn.render.resolution_y = 640
        scn.world = bpy.data.worlds.new('rkb_world')
        scn.world.use_nodes = True
        bg = next(nd for nd in scn.world.node_tree.nodes if nd.type == 'BACKGROUND')
        bg.inputs['Color'].default_value = (0.42, 0.46, 0.52, 1.0)
        bg.inputs['Strength'].default_value = 0.85
        sun_d = bpy.data.lights.new('rkb_sun', 'SUN'); sun_d.energy = 3.2
        sun_d.angle = math.radians(12)
        sun = bpy.data.objects.new('rkb_sun', sun_d)
        sun.rotation_euler = (math.radians(52), 0, math.radians(-32))
        scn.collection.objects.link(sun)
        os.makedirs(PREV, exist_ok=True)
        from mathutils import Vector
        for tag, loc, lens, tgt in (('pair', (1.6, -4.6, 2.2), 50, (1.6, 0, 0.6)),
                                    ('a', (3.2, -2.6, 1.4), 50, (3.2, 0, 0.5)),
                                    ('b', (1.5, -1.9, 1.4), 50, (0, 0, 0.6))):
            cam_d = bpy.data.cameras.new('cam'); cam = bpy.data.objects.new('cam', cam_d)
            cam.location = loc
            d = Vector(tgt) - Vector(loc)
            cam.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
            cam.data.lens = lens
            scn.collection.objects.link(cam); scn.camera = cam
            scn.render.filepath = os.path.join(PREV, f'rock_boulder_{tag}.png')
            bpy.ops.render.render(write_still=True)
            prevs.append(scn.render.filepath)
            bpy.data.objects.remove(cam, do_unlink=True); bpy.data.cameras.remove(cam_d)
        ob_a.location = (0, 0, 0)
    except Exception as e:
        ob_a.location = (0, 0, 0)
        prevs = [f'preview_error: {e}']

# ---------------------------------------------------------------- xuất GLB
bpy.ops.object.select_all(action='DESELECT')
ob_a.select_set(True); ob_b.select_set(True)
try:
    bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB',
                              export_yup=True, use_selection=True)
except TypeError:
    bpy.ops.export_scene.gltf(filepath=OUT, use_selection=True)

def dims_of(ob):
    a = np.zeros(len(ob.data.vertices) * 3, np.float32)
    ob.data.vertices.foreach_get('co', a); a = a.reshape(-1, 3)
    mn, mx = a.min(axis=0), a.max(axis=0)
    return [round(float(x), 3) for x in mn], [round(float(x), 3) for x in mx]

rep = {'out': OUT, 'seed': SEED, 'vc2_mode': vc2_mode, 'tris': total,
       'tris_a': tris_a, 'tris_b': tris_b, 'mats': [mat_a.name, mat_b.name],
       'colors_srgb': {'granite': '#7d786e', 'moss': '#5a6e42'},
       'variants': {}}
for tag, ob in (('a', ob_a), ('b', ob_b)):
    mn, mx = dims_of(ob)
    rep['variants'][tag] = {'name': ob.name, 'bbox_min': mn, 'bbox_max': mx,
                            'dims': [round(mx[i] - mn[i], 3) for i in range(3)],
                            'tris': tri_count(ob), 'open_edges': open_edges(ob)}
u_mn = [min(rep['variants'][t]['bbox_min'][i] for t in ('a', 'b')) for i in range(3)]
u_mx = [max(rep['variants'][t]['bbox_max'][i] for t in ('a', 'b')) for i in range(3)]
rep['union_bbox'] = {'min': u_mn, 'max': u_mx,
                     'dims': [round(u_mx[i] - u_mn[i], 3) for i in range(3)]}
rep['preview'] = prevs
print('RKB_REPORT ' + json.dumps(rep, ensure_ascii=False))
