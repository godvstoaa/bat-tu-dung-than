# -*- coding: utf-8 -*-
# ============================================================================
#  CÂY TÁN RỘNG THUNG LŨNG «lib_tree_broad3d» — thay makeLeafTree (trees.js:178)
#  near tier + thay recolor hoe/du/phong ở phố (khác biệt bằng seed scale/yaw
#  + SEASON_LOOK — phía game, asset này KHÔNG đụng code game).
#  LUẬT KÍCH THƯỚC: H 9–11 m (đích ~10,3) · tán Ø 6–7 m (đích ~6,5) ·
#  3-4 chùm tán · ≤2400 tam giác · gốc (0,0,0) ĐÁY · mét · mặt tiền +Z glTF.
#  MỖI MESH MỘT FILE (buildInstanced assets.js:271 nhân bản mọi mesh — như
#  gen_lib_house_a.py:4): 2 biến thể seed = 2 file tree_broad3d / tree_broad3d2.
#  THÂN NỨT DỌC XÁM «Wave + ColorRamp» #60583e→#8f887a, khe nứt #3a332a —
#  nướng numpy thành atlas 512 albedo+pháp tuyến (như atlas nhà phố): sóng
#  sin dọc V méo pha noise → ramp 2 màu, khe nứt nơi sóng vượt ngưỡng.
#  THÂN CHẺ 4 NHÁNH CẤP 1 (tube khung song hành) · mỗi nhánh 1 CHÙM TÁN
#  11-13 CARD LÁ ELIP 2 MẶT xếp BÁN CẦU (không phẳng như thông): tâm card
#  d=R·(0.55..1.0) quanh tâm chùm (lấp lõi tới 0.55R — hết rỗng nhìn 5 m),
#  PHÁP TUYẾN card = hướng ra từ tâm chùm, roll ngẫu nhiên quanh pháp tuyến;
#  grid 4×2 hơi cong. VẬT LIỆU lá alpha: texture RGBA elip (MASK 0.5) —
#  Blender blend ALPHA_HASH (surface_render_method DITHERED) → glTF alphaMode
#  MASK; vertex color PER-CARD lục→vàng ±15% (COLOR_0 three.js nhân màu).
#  Chạy: blender -b --python scripts/blender/gen_lib_tree_broad3d.py -- \
#           --variant 1|2 --out <file.glb>
# ============================================================================
import bpy, sys, math, json, random
import numpy as np
from mathutils import Vector

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
def aget(k, d=None): return argv[argv.index(k) + 1] if k in argv else d
OUT = aget('--out', 'tree_broad3d.glb')
VARIANT = aget('--variant', '1')
TRI_BUDGET = 2400
SEED = 20261116 if VARIANT == '1' else 20261117
LEAN = -1.0 if VARIANT == '1' else 1.0      # v1 tán lệch trái (-X), v2 phải
random.seed(SEED); rng = np.random.default_rng(SEED)

bpy.ops.wm.read_factory_settings(use_empty=True)
scn = bpy.context.scene
scn.unit_settings.system = 'METRIC'; scn.unit_settings.scale_length = 1.0

# ================================================================ ATLAS 512
# Vỏ: sóng dọc (trục V dọc thân) + ColorRamp + khe nứt; lá: elip RGBA
AT = 512
def hx(h): return np.array([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)], np.float32)

BARK_C, BARK_L, CRACK = hx('60583e'), hx('8f887a'), hx('3a332a')
yy, xx = np.mgrid[0:AT, 0:AT].astype(np.float32)   # yy=dọc thân, ngang=quanh
u, v = xx / AT, yy / AT
noise = rng.random((AT // 16, AT // 16)).astype(np.float32)
big = np.repeat(np.repeat(noise, 16, 0), 16, 1)[:AT, :AT]
fine = rng.random((AT, AT)).astype(np.float32)
# Wave texture: sóng sin theo U (vệt dọc chạy theo V) pha méo bởi noise tần thấp
w = np.sin((u * 7.0 + 0.34 * big + 0.05 * fine + v * 0.35) * 2 * math.pi)
t = 0.5 + 0.5 * w                                        # 0..1 → ColorRamp
COL = np.zeros((AT, AT, 3), np.float32)
HGT = np.zeros((AT, AT), np.float32)
ramp = (t - 0.5) * 2                                     # -1..1 : tối→sáng
for i in range(3):
    COL[..., i] = BARK_C[i] * (1 - np.clip(ramp, 0, 1)) + BARK_L[i] * np.clip(ramp, 0, 1)
COL *= (0.92 + 0.16 * big)[..., None]                    # loang ẩm tần thấp
crack = t < (0.16 + 0.06 * big)                          # khe nứt #3a33a → sâu
COL[crack] = CRACK * (0.92 + 0.16 * fine[crack])[..., None]
HGT[:] = np.where(crack, -2.6, 0.55 * ramp + 0.5 * (fine - 0.5))
HGT += 0.8 * (big - 0.5)                                 # gợn vỏ lớn
np.clip(COL, 0, 1, out=COL)
gy, gx = np.gradient(HGT)
ln = np.sqrt(gx * gx + gy * gy + 1.0)
NOR = np.dstack([0.5 + 0.5 * (-gx / ln), 0.5 + 0.5 * (-gy / ln), 0.5 + 0.5 / ln]).astype(np.float32)

# Lá: card UV 0..1, elip đặc (mask 0.5) gân giữa + đốm, kênh alpha lông 2 px
LEAF = np.zeros((AT, AT, 4), np.float32)
ecx, ecy, er = AT * 0.5, AT * 0.5, AT * 0.485
dd = ((xx - ecx) / er) ** 2 + ((yy - ecy) / er) ** 2
inside = dd < 1.0
edge = np.clip((1.0 - dd) * er / 2.4, 0, 1)              # feather ~2.4 px
LEAF[..., 3] = edge
LB, LL, LV, LD = hx('4f7023'), hx('7a9a3e'), hx('93b25a'), hx('3c5a1c')
LEAF[..., :3] = LB
mbl = (rng.random((AT, AT, 1)).astype(np.float32) > 0.55)
LEAF[..., :3] = LEAF[..., :3] * (1 - 0.55 * mbl) + LL * (0.55 * mbl)
dk = rng.random((AT, AT, 1)).astype(np.float32) > 0.86
LEAF[..., :3] = LEAF[..., :3] * (1 - 0.5 * dk) + LD * (0.5 * dk)
mid = np.abs(u - 0.5) < (0.012 + 0.01 * np.abs(v - 0.5)) # gân giữa + gân phụ chéo
vein = mid | (np.abs(np.abs(u - 0.5) * 4 % 1 - 0.5 + (v - 0.5) * 0.22) < 0.035)
LEAF[vein & inside, :3] = LV
LEAF[..., :3] *= (0.94 + 0.12 * rng.random((AT, AT, 1)).astype(np.float32))
LEAF[..., 3] *= inside
np.clip(LEAF, 0, 1, out=LEAF)

def mk_image(nm, arr, noncolor=False):
    im = bpy.data.images.new(nm, AT, AT, alpha=True, float_buffer=False)
    if arr.shape[2] == 3:                                # Blender pixel luôn RGBA
        arr = np.dstack([arr, np.ones((AT, AT), np.float32)])
    im.pixels.foreach_set(np.ascontiguousarray(arr.ravel(), np.float32))
    if noncolor: im.colorspace_settings.name = 'Non-Color'
    return im
IMG_BARK = mk_image('tb3d_bark_col', COL)
IMG_BARKN = mk_image('tb3d_bark_nor', NOR, noncolor=True)
IMG_LEAF = mk_image('tb3d_leaf_rgba', LEAF)

# ---------------------------------------------------------------- VẬT LIỆU
def set_alpha_hash(m):
    ok = []
    for attr, val in (('blend_method', 'HASHED'), ('surface_render_method', 'DITHERED')):
        try: setattr(m, attr, val); ok.append(attr)
        except Exception: pass
    return ok

def link_vc(ntree, color_out, bsdf):
    """BaseColor = texture × COLOR_0 («Col») — exporter chỉ giữ giá trị MÀU
    THẬT khi vật liệu tham chiếu attr màu trong node tree (primitive_extract
    .py:1315+ ép trắng COLOR cho material không dùng attr), three.js nhân
    COLOR_0 vào baseColor — hai đường nhất quán."""
    an = ntree.nodes.new('ShaderNodeAttribute'); an.attribute_name = 'Col'
    mx = ntree.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'
    mx.blend_type = 'MULTIPLY'                      # get_multiply_factors (search_node_tree.py:648)
    mx.inputs['Factor'].default_value = 1.0
    ntree.links.new(color_out, mx.inputs[6])            # A
    ntree.links.new(an.outputs['Color'], mx.inputs[7])  # B
    ntree.links.new(mx.outputs[2], bsdf.inputs['Base Color'])  # Result

m_bark = bpy.data.materials.new('tb3d_bark'); m_bark.use_nodes = True
nt = m_bark.node_tree; bs = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
tc = nt.nodes.new('ShaderNodeTexImage'); tc.image = IMG_BARK
tn = nt.nodes.new('ShaderNodeTexImage'); tn.image = IMG_BARKN
tn.image.colorspace_settings.name = 'Non-Color'
nm = nt.nodes.new('ShaderNodeNormalMap')
link_vc(nt, tc.outputs['Color'], bs)
nt.links.new(tn.outputs['Color'], nm.inputs['Color'])
nt.links.new(nm.outputs['Normal'], bs.inputs['Normal'])
bs.inputs['Roughness'].default_value = 0.88

m_leaf = bpy.data.materials.new('tb3d_leaf'); m_leaf.use_nodes = True
ntl = m_leaf.node_tree; bsl = next(n for n in ntl.nodes if n.type == 'BSDF_PRINCIPLED')
tl = ntl.nodes.new('ShaderNodeTexImage'); tl.image = IMG_LEAF
link_vc(ntl, tl.outputs['Color'], bsl)
# Blender 5.2 exporter luận alphaMode TỪ NODE TREE (search_node_tree.py:511+):
# MASK chỉ khi có node clip «alpha > cutoff» — blend_method không còn được dùng.
mth = ntl.nodes.new('ShaderNodeMath'); mth.operation = 'GREATER_THAN'
mth.inputs[1].default_value = 0.5                       # alphaCutoff 0.5
ntl.links.new(tl.outputs['Alpha'], mth.inputs[0])
ntl.links.new(mth.outputs[0], bsl.inputs['Alpha'])       # → glTF alphaMode MASK
bsl.inputs['Roughness'].default_value = 0.72
m_leaf.use_backface_culling = False                       # card 2 mặt (doubleSided)
ALPHA_SET = set_alpha_hash(m_leaf)
M_BARK, M_LEAF = 0, 1
MLIST = [m_bark, m_leaf]

# ---------------------------------------------------------------- BUCKET
class BKt:
    def __init__(self):
        self.verts, self.faces, self.fmat, self.fuv = [], [], [], []
        self.vcol = []                                    # trắng mặc định (thân)
    def v(self, pt, col=(1.0, 1.0, 1.0)):
        self.verts.append((pt[0], pt[1], pt[2])); self.vcol.append(col)
        return len(self.verts) - 1
    def quad(self, a, b, c, d, mat, uvs):
        self.faces.append((a, b, c, d)); self.fmat.append(mat); self.fuv.append(tuple(uvs))
B = BKt()

def ring_axis(tan):
    """2 trục vuông góc tiếp tuyến (khung song hành, chống xoắn)."""
    up = Vector((0, 0, 1.0))
    if abs(tan.dot(up)) > 0.94: up = Vector((1.0, 0, 0))
    a = up.cross(tan).normalized()
    return a, tan.cross(a).normalized()

def tube(pts, radii, sides, mat, v0=0.0, vscale=0.42, col=(1.0, 1.0, 1.0)):
    """Ống dọc polyline bán kính nội suy; UV: u=quanh chu vi, v=dọc chiều dài·vscale."""
    rings, prev_a = [], None
    for i, (p, r) in enumerate(zip(pts, radii)):
        p = Vector(p)
        tan = (Vector(pts[min(i + 1, len(pts) - 1)]) - Vector(pts[max(i - 1, 0)])).normalized()
        a, b = ring_axis(tan)
        if prev_a is not None and a.dot(prev_a) < 0: a = -a; b = -b   # giữ hướng liên tục
        prev_a = a
        rings.append([B.v((p + a * math.cos(2 * math.pi * k / sides) * r +
                           b * math.sin(2 * math.pi * k / sides) * r).to_tuple(), col)
                      for k in range(sides)])
    v = v0
    for i in range(len(rings) - 1):
        seg = (Vector(pts[i + 1]) - Vector(pts[i])).length
        for k in range(sides):
            n = (k + 1) % sides
            B.quad(rings[i][k], rings[i][n], rings[i + 1][n], rings[i + 1][k], mat,
                   ((k / sides, v), (n / sides, v), (n / sides, v + seg * vscale),
                    (k / sides, v + seg * vscale)))
        v += seg * vscale
    return rings

# ================================================================ CÂY
TRUNK_H, TOP_Z = 5.4, 5.4
trunk_pts, trunk_r = [], []
for i in range(10):
    t = i / 9
    trunk_pts.append((LEAN * (0.10 + 0.38 * t ** 1.7) + 0.03 * math.sin(t * 7.0),
                      0.10 * math.sin(t * 5.0), TOP_Z * t))
    trunk_r.append((0.23 + 0.26 * (1 - t) ** 1.4) * (1.38 if i == 0 else 1.0))  # loe gốc
tube(trunk_pts, trunk_r, 14, M_BARK, 0.0, 0.42)
top = trunk_pts[-1]

# 4 chùm tán: az chéo + lệch phía LEAN · tâm chùm CHỤM (rh nhỏ, R lớn) →
# các chùm chồng lấn nhau, không hở lõi giữa các chùm khi nhìn từ 5 m
CLUMP_R, clumps = 1.36, []
for i in range(4):
    az = math.radians(45 + 90 * i) + random.uniform(-0.22, 0.22)
    rh = 1.05 + random.uniform(0, 0.22)
    if math.cos(az) * LEAN > 0: rh += 0.22                # phía lệch vươn xa hơn
    elif math.cos(az) * LEAN < 0: rh -= 0.10
    z = 7.02 + (0.62 if i % 2 else 0.0) + random.uniform(0, 0.40)
    c = (top[0] + math.cos(az) * rh, top[1] + math.sin(az) * rh, z)
    clumps.append(dict(c=Vector(c), R=1.42 + random.uniform(0, 0.13),
                       az=az, w=1.18 if math.cos(az) * LEAN > 0 else 0.9 + random.uniform(0, 0.12)))
random.shuffle(clumps)

for cl in clumps:                                         # nhánh cấp 1 → tâm chùm
    d = (cl['c'] - Vector(top)); L = d.length
    mid = Vector(top).lerp(cl['c'], 0.52); mid.z -= 0.22  # võng nhẹ
    end = cl['c'] - Vector((0, 0, 0.42))                  # nhánh chui vào tán
    pts = [Vector(top).lerp(end, 0.02) + d.normalized() * 0.05, mid, end]
    tube(pts, [0.145 * cl['w'], 0.085 * cl['w'], 0.045], 8, M_BARK, 0.31, 0.55)

# CARD LÁ: bán cầu quanh tâm chùm — pháp tuyến hướng RA từ tâm, sâu tới 0.55R
NCOL, NCROW = 5, 2
NCARDS = []
for cl in clumps:
    n_card = 11 + int(random.random() * 3)                # 11-13 (luật 10-14)
    NCARDS.append(n_card)
    axis_pt = Vector((top[0], top[1], cl['c'].z))         # điểm trên trục thân
    for k in range(n_card):
        if k < 2:
            # 2 card LẤP LÕI mỗi chùm: pháp tuyến quay VÀO trục thân, sâu 0.55-0.75R
            nrm = (axis_pt - cl['c'] + Vector((random.uniform(-0.3, 0.3),
                                               random.uniform(-0.3, 0.3), 0.45))).normalized()
            d = cl['R'] * (0.55 + 0.20 * random.random())
        else:
            # hướng bán cầu (chủ yếu nửa trên, hờ xuống dưới phủ đáy tán)
            zu = random.uniform(-0.32, 1.0)
            th = random.random() * 2 * math.pi
            rr = math.sqrt(max(0.0, 1 - zu * zu))
            nrm = Vector((math.cos(th) * rr, math.sin(th) * rr, zu)).normalized()
            d = cl['R'] * (0.55 + 0.45 * (random.random() ** 0.8))
        c0 = cl['c'] + nrm * d
        # khung card: pháp tuyến nrm, trục dài ngẫu nhiên trong mặt phẳng
        up = Vector((0, 0, 1.0))
        if abs(nrm.dot(up)) > 0.93: up = Vector((1.0, 0, 0))
        t1 = up.cross(nrm).normalized()
        roll = random.random() * 2 * math.pi
        t1 = t1 * math.cos(roll) + nrm.cross(t1).normalized() * math.sin(roll)
        t2 = nrm.cross(t1).normalized()
        L = 1.5 + random.random() * 0.38
        W = 0.78 + random.random() * 0.26
        # vertex color PER-CARD: lục→vàng ±15% + sáng tối ±8%
        j = random.uniform(-1, 1); br = 0.92 + random.random() * 0.16
        col = (min(1.15, br * (1 + 0.15 * j)), br, max(0.7, br * (1 - 0.15 * j)))
        g = []
        for iy in range(NCROW + 1):
            fy = (iy / NCROW - 0.5) * W
            for ix in range(NCOL + 1):
                fx = (ix / NCOL - 0.5) * L
                cup = 0.16 * (1 - (2 * fy / W) ** 2) * 0.30   # úp nhẹ theo bề mặt cầu
                sag = 0.055 * (2 * fx / L) ** 2                # rũ 2 đầu
                g.append(B.v((c0 + t1 * fx + t2 * fy + nrm * (cup - sag)).to_tuple(), col))
        for iy in range(NCROW):
            for ix in range(NCOL):
                i0 = iy * (NCOL + 1) + ix; i1 = i0 + 1
                i2 = i0 + NCOL + 1; i3 = i2 + 1
                uu = lambda f: 0.02 + f * 0.96
                B.quad(g[i0], g[i2], g[i3], g[i1], M_LEAF,
                       ((uu(ix / NCOL), 0.02 + iy / NCROW * 0.96),
                        (uu(ix / NCOL), 0.02 + (iy + 1) / NCROW * 0.96),
                        (uu((ix + 1) / NCOL), 0.02 + (iy + 1) / NCROW * 0.96),
                        (uu((ix + 1) / NCOL), 0.02 + iy / NCROW * 0.96)))

# KHỚP Ø TÁN LUẬT 6-7 m: nở TỪNG TRỤC ngang quanh tâm bbox → dx=dy=6,45
CANOPY_D = 6.45
xs = [v[0] for v in B.verts]; ys = [v[1] for v in B.verts]
cx, cy = (min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2
fit_sx = CANOPY_D / (max(xs) - min(xs)); fit_sy = CANOPY_D / (max(ys) - min(ys))
if fit_sx > 1.001 or fit_sy > 1.001:
    B.verts = [(cx + (x - cx) * fit_sx, cy + (y - cy) * fit_sy, z) for x, y, z in B.verts]

# ================================================================ DỰNG & XUẤT
name = 'tree_broad3d' if VARIANT == '1' else 'tree_broad3d2'
me = bpy.data.meshes.new(name)
me.from_pydata(B.verts, [], B.faces)
vok = bool(me.validate()); me.update()
uvl = me.uv_layers.new(name='UVMap')
for m in MLIST: me.materials.append(m)
li = 0
for i, poly in enumerate(me.polygons):
    poly.material_index = B.fmat[i]; poly.use_smooth = True
    uvs = B.fuv[i]
    for j in range(len(poly.vertices)):
        uvl.data[li].uv = uvs[j]; li += 1
cattr = me.attributes.new('Col', 'FLOAT_COLOR', 'POINT')  # float: giữ ±15% (byte kẹp 0..1)
for i, c in enumerate(B.vcol): cattr.data[i].color = (c[0], c[1], c[2], 1.0)
try: me.attributes.active = cattr
except Exception: pass
try: me.attributes.active_color_index = next(i for i, a in enumerate(me.attributes) if a == cattr)
except Exception: pass
MESH_ATTRS = [f'{a.name}:{a.domain}' for a in me.attributes]

obj = bpy.data.objects.new(name, me)
scn.collection.objects.link(obj)

def tri_count(o): return sum(len(pp.vertices) - 2 for pp in o.data.polygons)
total = tri_count(obj)

decimated = False
if total > TRI_BUDGET:                                    # khống chế ngân sách
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True); bpy.context.view_layer.objects.active = obj
    dm = obj.modifiers.new('decimate_budget', 'DECIMATE')
    dm.ratio = max(0.05, 0.94 * TRI_BUDGET / total); dm.use_collapse_triangulate = True
    bpy.ops.object.modifier_apply(modifier='decimate_budget')
    total = tri_count(obj); decimated = True

bb = [obj.matrix_world @ Vector(c) for c in obj.bound_box]
mn = [min(v[i] for v in bb) for i in range(3)]
mx = [max(v[i] for v in bb) for i in range(3)]

# preview 2 góc (EEVEE alpha-hash; hỏng GPU thì Workbench)
prevs = []
import os
try:
    try:
        scn.render.engine = 'BLENDER_EEVEE_NEXT'
        scn.render.film_transparent = False
    except Exception: scn.render.engine = 'BLENDER_WORKBENCH'
    scn.render.resolution_x = 900; scn.render.resolution_y = 1100
    for tag, loc, lens, tgt in (('diag', (10.5, -10.5, 5.2), 50, (0, 0, 5.2)),
                                ('front', (0.0, -14.5, 5.6), 42, (0, 0, 5.4))):
        cam_d = bpy.data.cameras.new('cam'); cam = bpy.data.objects.new('cam', cam_d)
        cam.location = loc
        d = Vector(tgt) - Vector(loc)
        cam.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
        cam.data.lens = lens
        scn.collection.objects.link(cam); scn.camera = cam
        scn.render.filepath = os.path.join(os.path.dirname(os.path.abspath(OUT)),
                                           f'{name}_{tag}.png')
        bpy.ops.render.render(write_still=True)
        prevs.append(os.path.basename(scn.render.filepath))
        bpy.data.objects.remove(cam, do_unlink=True); bpy.data.cameras.remove(cam_d)
except Exception as e:
    prevs = [f'preview_error: {e}']

try:
    bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_yup=True,
                              export_all_vertex_colors=False)   # tránh COLOR_1 bản sao dư
except TypeError:
    try:
        bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_yup=True,
                                  export_all_vertex_colors=False)
    except TypeError:
        bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB')

print('TB3D_REPORT ' + json.dumps({
    'variant': VARIANT, 'seed': SEED, 'lean': LEAN, 'out': OUT,
    'tris_total': total, 'budget': TRI_BUDGET, 'decimated': decimated, 'vok': vok,
    'alpha_hash_set_via': ALPHA_SET, 'clumps': len(clumps),
    'cards_per_clump': NCARDS, 'canopy_fit_scale': [round(fit_sx, 4), round(fit_sy, 4)], 'mesh_attrs': MESH_ATTRS,
    'bbox': {'x': [round(mn[0], 3), round(mx[0], 3)], 'y': [round(mn[1], 3), round(mx[1], 3)],
             'z': [round(mn[2], 3), round(mx[3] if False else mx[2], 3)]},
    'dims': {'dx': round(mx[0] - mn[0], 3), 'dy': round(mx[1] - mn[1], 3), 'dz': round(mx[2] - mn[2], 3)},
    'preview': prevs,
}, ensure_ascii=False))
