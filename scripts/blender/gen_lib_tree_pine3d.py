# -*- coding: utf-8 -*-
# ============================================================================
#  THÔNG HOÀNG SƠN TẦNG MÂY «lib_tree_pine3d» — 2 biến thể trong 1 file:
#    variant_a thẳng · variant_b nghiêng 6° (quay về +Y Blender → +Z glTF) + 1 cành khô gãy.
#  Gốc (0,0,0) = đáy, +Z Blender (+Y glTF) lên, mét. Trunk + foliage TÁCH MESH THEO TẦNG
#  (mùa/nhuộm đúng tầng): pine3d_<v>_trunk, pine3d_<v>_leaf_L0..L7, pine3d_b_snag.
#  Thân: Bezier bậc-4 5 điểm cong nhẹ, bán kính thuôn 0.42→0.08, 8 cạnh, nhiễu
#  displace ±0.04 cho vỏ gồ ghề. Vảy vỏ đỏ-nâu #5c4636→#8a6a4a (noise + colorramp)
#  nướng thành albedo 1K + normal 1K (thay canvas 128×256 trees.js:22-39).
#  Tán 8 tầng mây (7-9): mỗi tầng 4-6 card 2 mặt (plane 2 tam giác) gần phẳng,
#  alpha-test chùm kim 1K (45 kim toả tâm, gốc tối ngọn sáng, mép alpha radial mượt),
#  yaw random, bán kính giảm dần lên đỉnh. Vertex color COLOR_0: thân tối dần xuống
#  chân, tầng nào sáng dần lên đỉnh (nhuộm mùa nhân theo tầng).
#  Alpha glTF: Alpha→Math GREATER_THAN 0.5→Principled.Alpha → export alphaMode MASK
#  (Blender 5.2 exporter đọc NODE TREE, không đọc blend_method — search_node_tree.py:507;
#  gán blend_method='CLIP' bị 5.2 ép thành 'HASHED' + alpha_threshold 0.5).
#  Chạy: blender -b --python scripts/blender/gen_lib_tree_pine3d.py -- --out <file.glb>
# ============================================================================
import bpy, sys, math, json, random
import numpy as np
from mathutils import Vector, Matrix

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUT = argv[argv.index('--out') + 1] if '--out' in argv else 'lib_tree_pine3d.glb'
SEED_A, SEED_B = 20261116, 20261117
H_TREE = 13.15          # đỉnh thân (dims H 12-14)
R_BASE, R_TOP = 0.42, 0.08
SIDES, SEGS = 8, 44     # thân 8 cạnh (mesh 8 cạnh), 44 đoạn
NLAYER = 8              # tầng mây (7-9)
CANOPY_R = 2.70         # tầng rộng nhất → tán Ø 5,4 m (dims 5-6)
Z0, Z1 = 4.80, 12.55    # tầng dưới → tầng đỉnh
DISP = 0.04             # Displace noise vỏ
TEX = 1024
LEAN = math.radians(6.0)
LEAN_PIVOT = 7.5        # xoay biến thể b quanh z=7,5 để union bbox 2 biến thể vẫn Ø ≤ 6,3

bpy.ops.wm.read_factory_settings(use_empty=True)
scn = bpy.context.scene
scn.unit_settings.system = 'METRIC'; scn.unit_settings.scale_length = 1.0

# ---------------------------------------------------------------- noise numpy
def _bilerp(g, H, W):
    n, m = g.shape
    ys = np.linspace(0, n - 1, H, dtype=np.float32)
    xs = np.linspace(0, m - 1, W, dtype=np.float32)
    y0 = np.clip(ys.astype(np.int32), 0, n - 2); x0 = np.clip(xs.astype(np.int32), 0, m - 2)
    fy = (ys - y0)[:, None]; fx = (xs - x0)[None, :]
    a = g[np.ix_(y0, x0)]; b = g[np.ix_(y0, x0 + 1)]
    c = g[np.ix_(y0 + 1, x0)]; d = g[np.ix_(y0 + 1, x0 + 1)]
    return (a * (1 - fy) + c * fy) * (1 - fx) + (b * (1 - fy) + d * fy) * fx

def fbm(seed, H, W, octs=(4, 8, 16, 32), amp=0.5, aniso=1.0):
    """fBm; aniso>1: kéo dọc trục dọc (W) — vân vỏ chạy dọc thân."""
    rng = np.random.default_rng(seed)
    out = np.zeros((H, W), np.float32); tot = 0.0
    for k, n in enumerate(octs):
        g = rng.random((max(2, int(n / aniso)) + 1, n + 1), dtype=np.float32)
        out += (amp ** k) * _bilerp(g, H, W); tot += amp ** k
    return out / tot

def hx(h): return np.array([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)], np.float32)

# ---------------------------------------------------------------- KẾT CẤU 1K
# Vảy vỏ đỏ-nâu: noise dọc (rãnh chạy dọc thân) + vảy mảnh + colorramp #5c4636→#8a6a4a
BARK_D, BARK_L = hx('5c4636'), hx('8a6a4a')
furrow = fbm(101, TEX, TEX, (6, 12, 24), 0.5, aniso=3.2)      # dọc trục v (W) kéo dài
flake = fbm(102, TEX, TEX, (16, 32, 64), 0.5)
grain = fbm(103, TEX, TEX, (48,), 0.5, aniso=2.0)
ramp = np.clip((furrow - 0.32) / 0.46, 0, 1)
ramp = ramp * ramp * (3 - 2 * ramp)                            # smoothstep = ColorRamp
col = BARK_D[None, None, :] * (1 - ramp[..., None]) + BARK_L[None, None, :] * ramp[..., None]
col += (grain[..., None] - 0.5) * 0.16                         # hạt nhỏ
dark = flake > 0.62                                            # vảy mảnh sẫm
col[dark] = col[dark] * 0.72 + hx('453327')[None, :] * 0.28
lit = (furrow > 0.78) & (flake < 0.45)                         # sống vỏ hắt sáng
col[lit] = col[lit] * 0.9 + hx('9c7a56')[None, :] * 0.1
col *= (0.9 + 0.1 * _bilerp(np.array([[0.], [1.]], np.float32), TEX, 1))[:, :, None]  # ẩm chân thân
np.clip(col, 0, 1, out=col)

# normal 1K từ độ cao rãnh (furrow làm cao độ, dốc dọc → gờ dọc thân)
hgt = (furrow * 0.75 + flake * 0.25)
gy, gx = np.gradient(hgt * 26.0)
ln = np.sqrt(gx * gx + gy * gy + 1.0)
nor = np.dstack([0.5 + 0.5 * (-gx / ln), 0.5 + 0.5 * (-gy / ln), 0.5 + 0.5 / ln]).astype(np.float32)

def mk_image(nm, rgb, alpha=None, noncolor=False):
    a = np.ones((TEX, TEX), np.float32) if alpha is None else alpha
    im = bpy.data.images.new(nm, TEX, TEX, alpha=True, float_buffer=False)
    im.pixels.foreach_set(np.ascontiguousarray(np.dstack([rgb, a[..., None]]).ravel(), np.float32))
    if noncolor: im.colorspace_settings.name = 'Non-Color'
    return im
IMG_BARK = mk_image('pine3d_bark_col', col)
IMG_BNOR = mk_image('pine3d_bark_nor', nor, noncolor=True)

# chùm kim 1K: 45 kim (9 cụm × 5) toả tâm, gốc tối ngọn sáng, alpha radial mượt
NG = 45
S = TEX
needle = np.zeros((S, S, 4), np.float32)
rngn = np.random.default_rng(71)
cy = cx = S / 2
N_DARK = np.array([0.055, 0.115, 0.052], np.float32)   # gốc tối (họ trees.js 18,34,16 đậm hơn)
N_LIT = np.array([0.26, 0.40, 0.19], np.float32)       # ngọn sáng (58,92,44 giàu hơn)
yy, xx = np.mgrid[0:S, 0:S].astype(np.float32)
stamp_mask = np.zeros((S, S), np.float32); stamp_col = np.zeros((S, S, 3), np.float32)
for c in range(9):
    base_a = 2 * math.pi * c / 9 + float(rngn.normal(0, 0.12))
    for k in range(5):
        a = base_a + (k - 2) * 0.16 + float(rngn.normal(0, 0.05))
        L = S * float(rngn.uniform(0.30, 0.46))
        w0 = 4.0 + float(rngn.uniform(0, 2.6))
        curl = float(rngn.normal(0, 0.10))
        tint = float(rngn.uniform(0.85, 1.18))
        for t in np.linspace(0.02, 1.0, max(90, int(L / 2))):
            px = cx + math.cos(a) * L * t - math.sin(a) * curl * L * t * t
            py = cy + math.sin(a) * L * t * math.cos(a * 0.0 + 0.8) * 0.9
            r = (w0 * (1.0 - 0.55 * t) + 0.9) / 2
            m = ((xx - px) ** 2 + (yy - py) ** 2) <= r * r
            ccc = (N_DARK * (1 - t) + N_LIT * t) * tint
            newer = m & (stamp_col[..., 0] == 0)          # kim sau không đè kim trước đã sáng
            stamp_col[newer] = ccc
            stamp_mask[newer] = 1.0
rr = np.sqrt((xx - cx) ** 2 + (yy - cy) ** 2) / (S * 0.5)
radial = np.clip((0.97 - rr) / 0.22, 0, 1)               # mượt: đặc trong 0,75R → 0 tại mép
radial = radial * radial * (3 - 2 * radial)
core = np.clip(1.0 - rr / 0.10, 0, 1)                    # chum gốc sẫm (mềm)
alpha = np.clip(stamp_mask * radial + core * 0.55, 0, 1)
rgb = stamp_col.copy()
rgb[core > 0] = rgb[core > 0] * (1 - 0.35 * core[core > 0][..., None]) + N_DARK * 0.35  # túm gốc tối
IMG_NEEDLE = mk_image('pine3d_needle', np.clip(rgb, 0, 1), alpha)

# ---------------------------------------------------------------- VẬT LIỆU
mat_bark = bpy.data.materials.new('pine3d_bark'); mat_bark.use_nodes = True
nt = mat_bark.node_tree; bs = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
tc = nt.nodes.new('ShaderNodeTexImage'); tc.image = IMG_BARK
tn = nt.nodes.new('ShaderNodeTexImage'); tn.image = IMG_BNOR
nm_ = nt.nodes.new('ShaderNodeNormalMap')
ca_ = nt.nodes.new('ShaderNodeAttribute'); ca_.attribute_name = 'Col'
vm_ = nt.nodes.new('ShaderNodeVectorMath'); vm_.operation = 'MULTIPLY'
nt.links.new(tc.outputs['Color'], vm_.inputs[0])
nt.links.new(ca_.outputs[0], vm_.inputs[1])
nt.links.new(vm_.outputs['Vector'], bs.inputs['Base Color'])
nt.links.new(tn.outputs['Color'], nm_.inputs['Color'])
nt.links.new(nm_.outputs['Normal'], bs.inputs['Normal'])
bs.inputs['Roughness'].default_value = 0.86; bs.inputs['Metallic'].default_value = 0.0

mat_leaf = bpy.data.materials.new('pine3d_leaf'); mat_leaf.use_nodes = True
ntl = mat_leaf.node_tree; bsl = next(n for n in ntl.nodes if n.type == 'BSDF_PRINCIPLED')
tl = ntl.nodes.new('ShaderNodeTexImage'); tl.image = IMG_NEEDLE
clip = ntl.nodes.new('ShaderNodeMath'); clip.operation = 'GREATER_THAN'; clip.inputs[1].default_value = 0.5
cal = ntl.nodes.new('ShaderNodeAttribute'); cal.attribute_name = 'Col'
vml = ntl.nodes.new('ShaderNodeVectorMath'); vml.operation = 'MULTIPLY'
ntl.links.new(tl.outputs['Color'], vml.inputs[0])
ntl.links.new(cal.outputs[0], vml.inputs[1])
ntl.links.new(vml.outputs['Vector'], bsl.inputs['Base Color'])
ntl.links.new(tl.outputs['Alpha'], clip.inputs[0])
ntl.links.new(clip.outputs['Value'], bsl.inputs['Alpha'])   # → glTF alphaMode MASK, alphaCutoff 0,5
bsl.inputs['Roughness'].default_value = 0.8; bsl.inputs['Metallic'].default_value = 0.0
try:
    mat_leaf.blend_method = 'CLIP'                          # 5.2 ép về HASHED — giữ ý CLIP
except Exception:
    pass
if hasattr(mat_leaf, 'alpha_threshold'): mat_leaf.alpha_threshold = 0.5

# ---------------------------------------------------------------- DỰNG
def bezier5(pts, t):
    """Bezier bậc 4, 5 điểm điều khiển."""
    u = 1 - t
    return (u ** 4 * pts[0] + 4 * u ** 3 * t * pts[1] + 6 * u * u * t * t * pts[2]
            + 4 * u * t ** 3 * pts[3] + t ** 4 * pts[4])

def bez_tan(pts, t):
    u = 1 - t
    d = (4 * u ** 3 * (pts[1] - pts[0]) + 12 * u * u * t * (pts[2] - pts[1])
         + 12 * u * t * t * (pts[3] - pts[2]) + 4 * t ** 3 * (pts[4] - pts[3]))
    return d.normalized()

class BKt:
    def __init__(self):
        self.verts, self.faces, self.fuv, self.fsm = [], [], [], []
    def v(self, p): self.verts.append((p[0], p[1], p[2])); return len(self.verts) - 1
    def quad(self, a, b, c, d, uvs, sm=True):
        self.faces.append((a, b, c, d)); self.fuv.append(tuple(uvs)); self.fsm.append(sm)
    def tri(self, a, b, c, uv, sm=True):
        self.faces.append((a, b, c)); self.fuv.append(tuple(uv)); self.fsm.append(sm)

_dsp_grid = np.random.default_rng(2026).random((64, 64), dtype=np.float32)
def displace(sid, ang, t):
    """Nhiễu 2D (góc quanh, dọc thân) — ±DISP mét."""
    u = (ang / (2 * math.pi)) % 1.0
    v = t % 1.0
    return DISP * (float(_dsp_grid[int(u * 63.999), int(v * 63.999)]) - 0.5) * 2.0

def build_trunk(B, ctrl, seed, r0=R_BASE, r1=R_TOP, up=(0, 0, 1)):
    """Ống 8 cạnh dọc Bezier, thuôn r0→r1, displace ±0.04. UV u×3 quanh, v×4 dọc."""
    ref = Vector((1.0, 0.0, 0.0))
    rings = []
    for i in range(SEGS + 1):
        t = i / SEGS
        p = bezier5(ctrl, t); tan = bez_tan(ctrl, t)
        n1 = ref.cross(tan)
        if n1.length < 1e-4: n1 = Vector((0, 1, 0)).cross(tan)
        n1.normalize(); n2 = tan.cross(n1).normalized()
        rad = r0 + (r1 - r0) * (t ** 0.92)
        ring = []
        for k in range(SIDES):
            a = 2 * math.pi * k / SIDES
            rr = rad + displace(seed, a, t * 2.2)
            ring.append(B.v(p + n1 * math.cos(a) * rr + n2 * math.sin(a) * rr))
        rings.append(ring)
    for i in range(SEGS):
        t0, t1 = i / SEGS, (i + 1) / SEGS
        for k in range(SIDES):
            n = (k + 1) % SIDES
            u0, u1 = k / SIDES * 3.0, (k + 1) / SIDES * 3.0
            B.quad(rings[i][k], rings[i][n], rings[i + 1][n], rings[i + 1][k],
                   ((u0, t0 * 4), (u1, t0 * 4), (u1, t1 * 4), (u0, t1 * 4)))
    top = rings[-1]; bot = rings[0]
    for k in range(1, SIDES - 1):
        B.tri(top[0], top[k], top[k + 1], ((1.5, 3.9),) * 3)
        B.tri(bot[0], bot[k + 1], bot[k], ((1.5, 0.1),) * 3)

def build_layer(B, rng, zc, rlay, ncard):
    """Một tầng mây: 4-6 card phẳng gần ngang, yaw random quanh tâm."""
    for j in range(ncard):
        yaw = rng.uniform(0, 2 * math.pi)
        rho = rlay * rng.uniform(0.38, 0.62)
        w = max(1.05, min(2.15, rlay * rng.uniform(0.75, 0.95)))
        dep = w * rng.uniform(0.55, 0.72)
        cx, cy = math.cos(yaw) * rho, math.sin(yaw) * rho
        cz = zc + rng.uniform(-0.14, 0.14)
        pt = rng.uniform(-0.13, 0.13); rl = rng.uniform(-0.13, 0.13)   # gần phẳng
        ex, ey = w / 2, dep / 2
        cs = [Vector((-ex, -ey, 0)), Vector((ex, -ey, 0)), Vector((ex, ey, 0)), Vector((-ex, ey, 0))]
        m = (Matrix.Rotation(rl, 4, 'X') @ Matrix.Rotation(pt, 4, 'Y') @ Matrix.Rotation(yaw, 4, 'Z'))
        ids = [B.v(m @ c + Vector((cx, cy, cz))) for c in cs]
        B.quad(ids[0], ids[1], ids[2], ids[3],
               ((0, 0), (1, 0), (1, 1), (0, 1)), sm=False)

def build_snag(B, rng, ctrl, zatt):
    """Cành khô gãy: đọt cụt 6 cạnh, vòng đỉnh lệch so le làm mặt vỡ."""
    t0 = zatt / H_TREE
    base = bezier5(ctrl, t0); tan = bez_tan(ctrl, t0)
    a = rng.uniform(0, 2 * math.pi)
    side = Vector((math.cos(a) * 0.9, math.sin(a) * 0.9, -0.28)).normalized()
    L, SEG, SIDESN = 1.55, 3, 6
    n1 = Vector((0, 0, 1)).cross(side)
    if n1.length < 1e-4: n1 = Vector((1, 0, 0))
    n1 = n1.normalized(); n2 = side.cross(n1).normalized()
    rings = []
    for i in range(SEG + 1):
        t = i / SEG
        rr = 0.095 + (0.05 - 0.095) * t
        jag = [0.0, 0.0, 0.0] if i < SEG else [rng.uniform(-0.03, 0.03) for _ in range(3)]
        ring = []
        for k in range(SIDESN):
            aa = 2 * math.pi * k / SIDESN
            ring.append(B.v(base + side * (L * t) + n1 * math.cos(aa) * rr + n2 * math.sin(aa) * rr
                            + Vector(jag) * (1 if i == SEG else 0)))
        rings.append(ring)
    for i in range(SEG):
        for k in range(SIDESN):
            n = (k + 1) % SIDESN
            B.quad(rings[i][k], rings[i][n], rings[i + 1][n], rings[i + 1][k],
                   ((k / SIDESN, i / SEG * 0.5), ((k + 1) / SIDESN, i / SEG * 0.5),
                    ((k + 1) / SIDESN, (i + 1) / SEG * 0.5), (k / SIDESN, (i + 1) / SEG * 0.5)))
    top = rings[-1]
    for k in range(1, SIDESN - 1):
        B.tri(top[0], top[k], top[k + 1], ((0.5, 0.5),) * 3)

def finish_mesh(name, B, mat, tint):
    me = bpy.data.meshes.new(name)
    me.from_pydata(B.verts, [], B.faces)
    me.validate(); me.update()
    uvl = me.uv_layers.new(name='UVMap')
    li = 0
    for i, poly in enumerate(me.polygons):
        uvs = B.fuv[i]
        for j in range(len(poly.vertices)):
            uvl.data[li].uv = uvs[j]; li += 1
    me.materials.append(mat)
    ca = me.color_attributes.new('Col', 'BYTE_COLOR', 'POINT')
    for i in range(len(B.verts)):
        c = tint(i, B.verts[i])
        ca.data[i].color = (min(1, c[0]), min(1, c[1]), min(1, c[2]), 1.0)
    obj = bpy.data.objects.new(name, me)
    scn.collection.objects.link(obj)
    return obj, sum(len(p.vertices) - 2 for p in me.polygons)

def build_variant(tag, seed, lean):
    rng = random.Random(seed)
    if lean == 0.0:
        ctrl = [Vector((0, 0, 0)), Vector((0.10, 0.04, 0.25 * H_TREE)),
                Vector((-0.11, -0.05, 0.55 * H_TREE)), Vector((0.15, 0.06, 0.80 * H_TREE)),
                Vector((0.02, 0.0, H_TREE))]
    else:
        ctrl = [Vector((0, 0, 0)), Vector((-0.07, 0.05, 0.25 * H_TREE)),
                Vector((0.09, -0.04, 0.52 * H_TREE)), Vector((0.20, 0.08, 0.79 * H_TREE)),
                Vector((0.26, 0.06, H_TREE))]
    Bt = BKt(); build_trunk(Bt, ctrl, seed)
    _, tri_t = finish_mesh(f'pine3d_{tag}_trunk', Bt, mat_bark,
                           lambda i, v: (0.78 + 0.22 * min(1.0, v[2] / H_TREE),) * 3)
    tris = {'trunk': tri_t}; layers = []
    for iL in range(NLAYER):
        f = iL / (NLAYER - 1)
        rlay = CANOPY_R * (1.0 - 0.82 * (f ** 1.15))
        zc = Z0 + (Z1 - Z0) * f
        ncard = rng.randint(4, 6)
        Bl = BKt(); build_layer(Bl, rng, zc, rlay, ncard)
        g = 0.82 + 0.30 * f                                     # tầng cao sáng dần
        tintc = (min(1, g + 0.04), g, min(1, g * 0.94))
        _, tl = finish_mesh(f'pine3d_{tag}_leaf_L{iL}', Bl, mat_leaf,
                            lambda i, v, tt=tintc: tt)
        tris[f'L{iL}'] = tl; layers.append({'z': round(zc, 2), 'r': round(rlay, 2), 'cards': ncard})
    if tag == 'b':
        Bs = BKt(); build_snag(Bs, rng, ctrl, 6.3)
        _, ts = finish_mesh('pine3d_b_snag', Bs, mat_bark,
                            lambda i, v: (0.58, 0.54, 0.50))    # gỗ chết xám
        tris['snag'] = ts
    objs = [o for o in scn.objects if o.name.startswith(f'pine3d_{tag}')]
    if lean:
        m = Matrix.Rotation(-lean, 4, 'X')                      # đỉnh nghiêng về +Y Blender (+Z glTF)
        piv = Vector((0, 0, LEAN_PIVOT))
        base_z = (piv + m @ Vector((0, 0, -piv.z)))[2]          # đáy sau xoay
        M = (Matrix.Translation((0, 0, -base_z)) @ Matrix.Translation(piv) @ m
             @ Matrix.Translation(-piv))                        # nướng thẳng vào đỉnh
        for o in objs:
            for v in o.data.vertices: v.co = M @ v.co
    root = bpy.data.objects.new(f'pine3d_variant_{tag}', None)
    scn.collection.objects.link(root)
    for o in objs: o.parent = root
    return tris, layers

tris_a, layers_a = build_variant('a', SEED_A, 0.0)
tris_b, layers_b = build_variant('b', SEED_B, LEAN)

# đáy đúng z=0 (displace + nghiêng làm vài đỉnh chạm dưới đất) — nướng vào đỉnh,
# mọi object giữ matrix đơn vị để exporter không cộng kiteo transform cha
mnz = min(v.co.z for o in scn.objects if o.type == 'MESH' for v in o.data.vertices)
if mnz < 0:
    for o in scn.objects:
        if o.type == 'MESH':
            for v in o.data.vertices: v.co.z -= mnz

# ---------------------------------------------------------------- bbox + xuất
bb = []
for o in scn.objects:
    if o.type == 'MESH':
        o.data.validate()
        for c in o.bound_box:
            bb.append(o.matrix_world @ Vector(c))
mn = [min(v[i] for v in bb) for i in range(3)]; mx = [max(v[i] for v in bb) for i in range(3)]
total = sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in scn.objects if o.type == 'MESH')

prevs = []
try:
    scn.render.engine = 'BLENDER_WORKBENCH'
    scn.display.shading.color_type = 'MATERIAL'
    scn.render.resolution_x = 960; scn.render.resolution_y = 640
    import os
    cam_d = bpy.data.cameras.new('c'); cam = bpy.data.objects.new('c', cam_d)
    scn.collection.objects.link(cam); scn.camera = cam
    for tag2, loc, lens in (('a', (10.5, -12.5, 6.5), 42), ('b', (-1.5, -15.5, 7.5), 40)):
        cam.location = loc
        d = Vector((0, 0, 6.5)) - Vector(loc)
        cam.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
        cam.data.lens = lens
        scn.render.filepath = os.path.join(os.path.dirname(os.path.abspath(OUT)),
                                           f'pine3d_prev_{tag2}.png')
        bpy.ops.render.render(write_still=True)
        prevs.append(os.path.basename(scn.render.filepath))
except Exception as e:
    prevs = [f'preview_error: {e}']

try:
    bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_yup=True)
except TypeError:
    bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB')

print('PINE3D ' + json.dumps({
    'out': OUT, 'tris_total': total, 'budget': 2600,
    'tris_a': tris_a, 'tris_b': tris_b,
    'layers_a': layers_a, 'layers_b': layers_b,
    'bbox_min': [round(v, 2) for v in mn], 'bbox_max': [round(v, 2) for v in mx],
    'dims': {'w': round(mx[0] - mn[0], 2), 'd': round(mx[1] - mn[1], 2), 'h': round(mx[2] - mn[2], 2)},
    'blend_readback': mat_leaf.blend_method, 'alpha_threshold': getattr(mat_leaf, 'alpha_threshold', None),
    'tex': TEX, 'needles': NG, 'preview': prevs,
}, ensure_ascii=False))
