# -*- coding: utf-8 -*-
# ============================================================================
#  SEN + BÈO MẶT NƯỚC «lib_lotus3d» — thay lá khum phẳng + hoa sphere xé của
#  src/game/lotus.js:18-38 bằng asset 5 mesh con (buildInstanced assets.js nhân
#  bản từng mesh, giữ vị trí tương đối qua matrixWorld):
#    lotus_leaf       — lá sen ÚP MÉP THẬT: đa giác 14 cạnh, viêng nhấc 2,5 cm
#                       PARABOL z(r)=0,025·(r/R)² (thay khum dĩa 0,055 phẳng),
#                       khuyết 1 rẻo 55° hướng 45° (hoa/bèo mọc trong rẻo),
#                       GÂN 9 TIA dải geometry nổi 1,8 mm + vertex color ×0,8
#                       (đậm hơn 20%), mặt trên #3a6e34 roughness 0,35, mặt
#                       dưới tím nhạt; đáy lá z=0 = MẶT NƯỚC
#    lotus_leaf_young — cone tẹt cuộn 7 cạnh chóp lệch (lá non)
#    lotus_flower     — cuống + đài vàng 6 cạnh nắp hột + 2 VÒNG CÁNH CARD
#                       2 MẶT CONG SẴN HÌNH HỌC (Bezier 12°→35°, thay
#                       SphereGeometry xé lotus.js:30-38): ngoài 8 cánh nhọn
#                       0,14 m cong lên 35°, trong 6 cánh ngắn dựng 56°;
#                       vật liệu alpha MASK (Blender blend HASHED +
#                       Alpha←Math>0,5 → glTF alphaMode MASK)
#    lotus_bud        — nụ chùy hồng (cuống + thân 2 vòng + đỉnh lệch)
#    lotus_duckweed   — bèo 5 đĩa Ø 0,022–0,040 m trong rẻo nước hở
#  Dims (gốc y=0 mặt nước, mét): lá Ø 0,42 · hoa H 0,35 · bèo Ø 0,02–0,05.
#  Atlas 1024 bake albedo + ROUGHNESS MAP RIÊNG (mặt lá 0,35 + 8 đốm giọt
#  nước bóng 0,06) — sinh numpy thuần, không ảnh ngoài. Ngân sách ≤300 tris.
#  Chạy: blender -b --python scripts/blender/gen_lib_lotus3d.py -- --out <f>.glb
# ============================================================================
import bpy, sys, math, json, random
import numpy as np

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUT = argv[argv.index('--out') + 1] if '--out' in argv else 'lib_lotus3d.glb'
TRI_BUDGET = 300
SEED = 20261116
random.seed(SEED); rng = np.random.default_rng(SEED)

bpy.ops.wm.read_factory_settings(use_empty=True)
scn = bpy.context.scene
scn.unit_settings.system = 'METRIC'; scn.unit_settings.scale_length = 1.0

R_LEAF, H_RIM = 0.21, 0.025          # Ø0,42 · viêng úp mép 2,5 cm parabol
LEAF_C = (-0.02, -0.02)              # tâm lá; hoa/bèo lệch vào rẻo khuyết
F_STEM = (0.009, 0.027)              # cuống hoa — trong wedge hở 17,5..72,5°
BUD_C = (-0.115, 0.055)
YOUNG_C = (0.091, 0.073)
DUCK = [((0.0314, 0.0109), 0.026), ((0.0246, 0.0639), 0.030),
        ((0.0675, 0.1316), 0.040), ((0.1491, 0.0553), 0.034),
        ((0.1054, 0.1294), 0.022)]   # (tâm, Ø) — 5/9 đĩa, để dành ngân sách tris

# ---------------------------------------------------------------- atlas 1024
AT = 1024
REG = {  # (u0, v0, u1, v1) — v tính từ đáy ảnh
    'leaf_top': (0.00, 0.50, 0.50, 1.00), 'leaf_bot': (0.50, 0.50, 1.00, 1.00),
    'petal':    (0.00, 0.00, 0.50, 0.50), 'bud':      (0.50, 0.00, 0.75, 0.25),
    'calyx':    (0.75, 0.00, 1.00, 0.25), 'young':    (0.50, 0.25, 0.75, 0.4375),
    'stem':     (0.50, 0.4375, 0.75, 0.50), 'duck':    (0.75, 0.25, 1.00, 0.50),
}
def uv_in(key, fu, fv):
    u0, v0, u1, v1 = REG[key]
    return (u0 + min(max(fu, 0), 1) * (u1 - u0), v0 + min(max(fv, 0), 1) * (v1 - v0))

COL = np.zeros((AT, AT, 4), np.float32)      # albedo sRGB (alpha: silhouette cánh)
COL[..., 3] = 1.0
RGH = np.full((AT, AT, 3), 0.5, np.float32)  # roughness Non-Color (G → glTF)
def hx(h): return np.array([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)], np.float32)
def cell(key):
    u0, v0, u1, v1 = REG[key]
    return COL[int(v0 * AT):int(v1 * AT), int(u0 * AT):int(u1 * AT)], \
           RGH[int(v0 * AT):int(v1 * AT), int(u0 * AT):int(u1 * AT)]

def paint_leaf_top():
    C, Rf = cell('leaf_top'); H, W = C.shape[:2]
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    u = (xx / W - .5) * 2; v = (yy / H - .5) * 2; r = np.hypot(u, v)
    C[..., :3] = hx('3a6e34')                                # mặt trên #3a6e34
    C[..., :3] *= (0.9 + 0.2 * (1 - np.clip(r, 0, 1)))[..., None]  # giữa sáng hơn
    C[..., :3] *= (1 + 0.05 * np.sin(9 * np.arctan2(v, u))[..., None])  # ám 9 gân
    C[..., :3] *= (0.96 + 0.08 * rng.random((H, W, 1)).astype(np.float32))
    Rf[:] = (0.35 * (0.97 + 0.06 * rng.random((H, W, 1)).astype(np.float32)))  # 0,35
    for _ in range(8):                        # 8 đốm giọt nước bóng 0,06
        x, y = int(rng.integers(30, W - 30)), int(rng.integers(30, H - 30))
        rad = int(rng.integers(6, 17))
        d = np.hypot(xx - x, yy - y)
        Rf[:] = np.minimum(Rf, (0.06 + 0.29 * np.clip(d / rad, 0, 1))[..., None])
def paint_leaf_bot():
    C, Rf = cell('leaf_bot'); H, W = C.shape[:2]
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    u = (xx / W - .5) * 2; v = (yy / H - .5) * 2
    C[..., :3] = hx('a295b1')                                 # mặt dưới tím nhạt
    C[..., :3] *= (1 + 0.06 * np.sin(9 * np.arctan2(v, u))[..., None])
    C[..., :3] *= (0.95 + 0.1 * rng.random((H, W, 1)).astype(np.float32))
    Rf[:] = 0.55
def paint_petal():
    C, Rf = cell('petal'); H, W = C.shape[:2]
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    s = xx / W; t = yy / H                      # t=0 gốc cánh → 1 đỉnh nhọn
    k = t[..., None]
    C[..., :3] = hx('f2b6c8') * (1 - k) + hx('fdf1f5') * k     # hồng → trắng đỉnh
    C[..., :3] *= (1 + 0.05 * np.sin(s * 24 * np.pi)[..., None] * (1 - k))
    C[..., :3] *= (0.97 + 0.06 * rng.random((H, W, 1)).astype(np.float32))
    hw = 0.46 * (1 - 0.72 * t ** 1.5) * (0.55 + 0.45 * np.clip(t / 0.12, 0, 1))
    C[..., 3] = np.clip((hw - np.abs(s - 0.5)) * W * 0.25, 0, 1)  # silhouette + AA
    Rf[:] = 0.45                                                  # cánh sáp
def paint_bud():
    C, Rf = cell('bud'); H, W = C.shape[:2]
    yy = (np.arange(H, dtype=np.float32) / H)[:, None, None]
    C[..., :3] = hx('e58aa9') * (1 - yy) + hx('f6c3d6') * yy
    C[..., :3] *= (0.96 + 0.08 * rng.random((H, W, 1)).astype(np.float32))
    Rf[:] = 0.42
def paint_calyx():
    C, Rf = cell('calyx'); H, W = C.shape[:2]
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    u = (xx / W - .5) * 2; v = (yy / H - .5) * 2; r = np.hypot(u, v)
    C[..., :3] = hx('e2b84a')                                  # đài vàng
    C[..., :3] *= (0.96 + 0.08 * rng.random((H, W, 1)).astype(np.float32))
    C[r < 0.34, :3] = hx('d9a83e')                             # chỏm trên
    for a in range(7):                                         # 7 hột sen
        ax, ay = 0.18 * math.cos(a * 2 * math.pi / 7), 0.18 * math.sin(a * 2 * math.pi / 7)
        C[np.hypot(u - ax, v - ay) < 0.055, :3] = hx('8a6a28')
    C[r < 0.045, :3] = hx('8a6a28')
    Rf[:] = 0.5
def paint_young():
    C, Rf = cell('young'); H, W = C.shape[:2]
    yy = (np.arange(H, dtype=np.float32) / H)[:, None, None]
    C[..., :3] = hx('557d43') * (1 - yy) + hx('8aa06b') * yy    # xanh non → chóp hé
    C[..., :3] *= (0.95 + 0.1 * rng.random((H, W, 1)).astype(np.float32))
    for k in range(7):
        C[:, int(k * W / 7):int(k * W / 7) + 2, :3] *= 0.9      # vết cuộn
    Rf[:] = 0.48
def paint_stem():
    C, Rf = cell('stem'); H, W = C.shape[:2]
    C[..., :3] = hx('4f7a37')
    C[..., :3] *= (0.94 + 0.12 * rng.random((H, W, 1)).astype(np.float32))
    Rg = (np.arange(H, dtype=np.float32) / H)[:, None, None]
    Rf[:] = 0.6 - 0.12 * Rg                                    # gốc ướt bóng hơn
def paint_duck():
    C, Rf = cell('duck'); H, W = C.shape[:2]
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    r = np.hypot((xx / W - .5) * 2, (yy / H - .5) * 2)
    C[..., :3] = hx('74b04a')
    C[..., :3] *= (0.95 + 0.1 * rng.random((H, W, 1)).astype(np.float32))
    C[r < 0.09, :3] = hx('5a9138')                             # chấm giữa đĩa
    Rf[:] = 0.38
for fn in (paint_leaf_top, paint_leaf_bot, paint_petal, paint_bud,
           paint_calyx, paint_young, paint_stem, paint_duck):
    fn()
np.clip(COL, 0, 1, out=COL)
np.clip(RGH, 0, 1, out=RGH)

def mk_image(nm, arr, noncolor=False):
    if arr.shape[2] == 3:                          # ảnh Blender luôn RGBA
        arr = np.dstack([arr, np.ones(arr.shape[:2], np.float32)])
    im = bpy.data.images.new(nm, AT, AT, alpha=True, float_buffer=False)
    im.pixels.foreach_set(np.ascontiguousarray(arr, np.float32).ravel())
    if noncolor: im.colorspace_settings.name = 'Non-Color'
    return im
IMG_C = mk_image('lt_atlas_col', COL)
IMG_R = mk_image('lt_atlas_rgh', RGH, noncolor=True)

# ---------------------------------------------------------------- vật liệu
def make_mat(name, alpha_mask=False):
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; bs = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    tc = nt.nodes.new('ShaderNodeTexImage'); tc.image = IMG_C
    tr = nt.nodes.new('ShaderNodeTexImage'); tr.image = IMG_R
    tr.image.colorspace_settings.name = 'Non-Color'
    ca = nt.nodes.new('ShaderNodeAttribute'); ca.attribute_name = 'Col'
    mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'
    mx.inputs[0].default_value = 1.0                     # Factor (data_type RGBA)
    nt.links.new(tc.outputs['Color'], mx.inputs[6])      # A (RGBA)
    nt.links.new(ca.outputs['Color'], mx.inputs[7])      # B (RGBA) = vertex color
    nt.links.new(mx.outputs[2], bs.inputs['Base Color']) # Result (RGBA)
    nt.links.new(tr.outputs['Color'], bs.inputs['Roughness'])   # kênh G → glTF
    bs.inputs['Metallic'].default_value = 0.0
    m.use_backface_culling = True
    if alpha_mask:                              # glTF alphaMode MASK (cutoff 0,5)
        gt = nt.nodes.new('ShaderNodeMath'); gt.operation = 'GREATER_THAN'
        gt.inputs[1].default_value = 0.5
        nt.links.new(tc.outputs['Alpha'], gt.inputs[0])
        nt.links.new(gt.outputs['Value'], bs.inputs['Alpha'])
        for attr, val in (('blend_method', 'HASHED'),   # «ALPHA_HASH» EEVEE
                          ('surface_render_method', 'DITHERED')):
            try: setattr(m, attr, val)
            except Exception: pass
    return m
MLIST = [make_mat('lt_leaf'), make_mat('lt_plant'), make_mat('lt_petal', alpha_mask=True)]

# ---------------------------------------------------------------- bucket dựng
class BKt:
    def __init__(self):
        self.verts, self.cols, self.faces, self.fmat, self.fuv = [], [], [], [], []
    def v(self, p, c=(1, 1, 1)):
        self.verts.append((p[0], p[1], p[2]))
        self.cols.append((c[0], c[1], c[2], 1.0))
        return len(self.verts) - 1
    def face(self, ids, mat, uvs):
        self.faces.append(tuple(ids)); self.fmat.append(mat); self.fuv.append(tuple(uvs))
    def build(self, name):
        me = bpy.data.meshes.new(name)
        me.from_pydata(self.verts, [], self.faces)
        me.validate(); me.update()
        for m in MLIST: me.materials.append(m)   # fmat là chỉ số toàn cục 0..2
        at = me.attributes.new('Col', 'BYTE_COLOR', 'POINT')
        at.data.foreach_set('color', np.ascontiguousarray(
            np.array(self.cols, np.float32)).ravel())
        uvl = me.uv_layers.new(name='UVMap')
        li = 0
        for i, poly in enumerate(me.polygons):
            poly.material_index = self.fmat[i]
            uvs = self.fuv[i]
            for j in range(len(poly.vertices)):
                uvl.data[li].uv = uvs[j]; li += 1
        ob = bpy.data.objects.new(name, me)
        scn.collection.objects.link(ob)
        return ob

def tri_count(o): return sum(len(pp.vertices) - 2 for pp in o.data.polygons)

# ================================================================ LÁ SEN ÚP MÉP
B = BKt(); M_LEAF = 0
# 14 cạnh: đỉnh 12,857°+k·25,714° (có đỉnh đúng 90°/270° → bbox Y tròn 0,42);
# khuyết 55° hướng 45°: bỏ 2 đỉnh trong khoảng (17,5°..72,5°), thêm 2 mép rẻo.
kept = [12.857 + k * (360 / 14) for k in range(14)]
angles = [17.5] + [a for a in kept if a > 72.5] + [a for a in kept if a < 17.5] + [72.5]
def rim_pt(a_deg, rr, zz):
    a = math.radians(a_deg)
    return (LEAF_C[0] + rr * math.cos(a), LEAF_C[1] + rr * math.sin(a), zz)
rim = [B.v(rim_pt(a, R_LEAF, H_RIM), (0.92, 0.98, 0.92)) for a in angles]
mid = [B.v(rim_pt(a, R_LEAF * 0.5, H_RIM * 0.25), (0.97, 1.0, 0.97)) for a in angles]
c_top = B.v((LEAF_C[0], LEAF_C[1], 0.0015), (1, 1, 1))
n = len(angles)
def uv_top(p):
    return uv_in('leaf_top', 0.5 + (p[0] - LEAF_C[0]) / (2.3 * R_LEAF),
                 0.5 + (p[1] - LEAF_C[1]) / (2.3 * R_LEAF))
for k in range(n):                     # mặt trên: quạt tâm + vành (profil parabol)
    k2 = (k + 1) % n
    B.face((c_top, mid[k], mid[k2]), M_LEAF,
           (uv_top(B.verts[c_top]), uv_top(B.verts[mid[k]]), uv_top(B.verts[mid[k2]])))
    B.face((mid[k], rim[k], rim[k2], mid[k2]), M_LEAF,
           (uv_top(B.verts[mid[k]]), uv_top(B.verts[rim[k]]),
            uv_top(B.verts[rim[k2]]), uv_top(B.verts[mid[k2]])))
rim_bot = [B.v((B.verts[i][0], B.verts[i][1], 0.0), (1.0, 0.96, 1.0)) for i in rim]
c_bot = B.v((LEAF_C[0], LEAF_C[1], 0.0), (1, 1, 1))
for k in range(1, n - 1):              # mặt dưới: quạt từ rim[0], pháp tuyến xuống
    B.face((rim_bot[0], rim_bot[k + 1], rim_bot[k]), M_LEAF,
           (uv_in('leaf_bot', .5, .5), uv_in('leaf_bot', .5, .5), uv_in('leaf_bot', .5, .5)))
for k in range(n):                     # viêng mép úp kín chu vi (pháp tuyến ra ngoài)
    k2 = (k + 1) % n
    B.face((rim[k], rim[k2], rim_bot[k2], rim_bot[k]), M_LEAF,
           (uv_top(B.verts[rim[k]]), uv_top(B.verts[rim[k2]]),
            uv_top(B.verts[rim_bot[k2]]), uv_top(B.verts[rim_bot[k]])))
B.face((c_top, c_bot, rim_bot[0], rim[0]), M_LEAF,          # vách rẻo 17,5° quay +45°
       (uv_top(B.verts[c_top]), uv_in('leaf_bot', .5, .5),
        uv_top(B.verts[rim_bot[0]]), uv_top(B.verts[rim[0]])))
B.face((c_top, rim[13], rim_bot[13], c_bot), M_LEAF,        # vách rẻo 72,5° quay +45°
       (uv_top(B.verts[c_top]), uv_top(B.verts[rim[13]]),
        uv_top(B.verts[rim_bot[13]]), uv_in('leaf_bot', .5, .5)))
for j in range(9):                     # GÂN 9 TIA dải nổi 1,8 mm, vertex color 0,8
    phi = math.radians(72.5 + 305 * (j + 0.5) / 9)
    dark = (0.8, 0.8, 0.8)
    def vein_pt(rr, hw):
        z = H_RIM * (rr / R_LEAF) ** 2 + 0.0018
        return (LEAF_C[0] + rr * math.cos(phi) - hw * math.sin(phi),
                LEAF_C[1] + rr * math.sin(phi) + hw * math.cos(phi), z)
    a0 = B.v(vein_pt(0.03, 0.0), dark)
    a1 = B.v(vein_pt(0.03, 0.0075), dark)
    b0 = B.v(vein_pt(0.115, -0.0056), dark)
    b1 = B.v(vein_pt(0.115, 0.0056), dark)
    c1 = B.v(vein_pt(0.2065, 0.0), dark)
    uvs = [uv_top(B.verts[i]) for i in (a0, a1, b1, b0)]
    B.face((a0, a1, b1, b0), M_LEAF, uvs)
    B.face((b0, b1, c1), M_LEAF, (uvs[3], uvs[2], uv_top(B.verts[c1])))
leaf = B.build('lotus_leaf')

# ================================================================ LÁ NON CUỘN
B = BKt()
YW_R, SEG = 0.04, 7
base = []
for k in range(SEG):
    a = 2 * math.pi * k / SEG
    base.append(B.v((YOUNG_C[0] + YW_R * math.cos(a), YOUNG_C[1] + YW_R * math.sin(a), 0.003),
                    (0.9, 1.0, 0.9)))
apex = B.v((YOUNG_C[0] + 0.014, YOUNG_C[1] + 0.005, 0.058), (1.0, 1.0, 0.88))  # chóp cuộn lệch
for k in range(SEG):
    k2 = (k + 1) % SEG
    B.face((base[k], base[k2], apex), M_LEAF,
           (uv_in('young', k / SEG, 0), uv_in('young', (k + 1) / SEG, 0), uv_in('young', .5, 1)))
    if 0 < k < SEG - 1:                 # đáy: quạt từ base[0] (nhìn xuống, kín mép nước)
        B.face((base[0], base[k + 1], base[k]), M_LEAF,
               (uv_in('young', .1, .05), uv_in('young', (k + 1) / SEG, .1), uv_in('young', k / SEG, .1)))
young = B.build('lotus_leaf_young')

# ================================================================ HOA 2 VÒNG CÁNH
B = BKt(); M_PLANT, M_PETAL = 1, 2
SZ, SR = 4, 0.0075                      # cuống từ z=0 (mặt nước) lên gốc đài
s0 = [B.v((F_STEM[0] + SR * math.cos(2 * math.pi * k / SZ),
           F_STEM[1] + SR * math.sin(2 * math.pi * k / SZ), 0.0)) for k in range(SZ)]
s1 = [B.v((F_STEM[0] + SR * 0.86 * math.cos(2 * math.pi * k / SZ),
           F_STEM[1] + SR * 0.86 * math.sin(2 * math.pi * k / SZ), 0.252)) for k in range(SZ)]
for k in range(SZ):
    k2 = (k + 1) % SZ
    B.face((s0[k], s0[k2], s1[k2], s1[k]), M_PLANT,
           (uv_in('stem', k / SZ, 0), uv_in('stem', (k + 1) / SZ, 0),
            uv_in('stem', (k + 1) / SZ, 1), uv_in('stem', k / SZ, 1)))
PSEG, PZ0, PZ1, PR0, PR1 = 6, 0.252, 0.318, 0.02, 0.026   # đài vàng + nắp hột
p0 = [B.v((F_STEM[0] + PR0 * math.cos(2 * math.pi * k / PSEG),
           F_STEM[1] + PR0 * math.sin(2 * math.pi * k / PSEG), PZ0)) for k in range(PSEG)]
p1 = [B.v((F_STEM[0] + PR1 * math.cos(2 * math.pi * k / PSEG),
           F_STEM[1] + PR1 * math.sin(2 * math.pi * k / PSEG), PZ1)) for k in range(PSEG)]
pc = B.v((F_STEM[0], F_STEM[1], PZ1 + 0.004))
for k in range(PSEG):
    k2 = (k + 1) % PSEG
    B.face((p0[k], p0[k2], p1[k2], p1[k]), M_PLANT,
           (uv_in('calyx', k / PSEG, 0.92), uv_in('calyx', (k + 1) / PSEG, 0.92),
            uv_in('calyx', (k + 1) / PSEG, 0.98), uv_in('calyx', k / PSEG, 0.98)))
    B.face((pc, p1[k], p1[k2]), M_PLANT,
           (uv_in('calyx', .5, .5),
            uv_in('calyx', .5 + .4 * math.cos(2 * math.pi * k / PSEG),
                  .5 + .4 * math.sin(2 * math.pi * k / PSEG)),
            uv_in('calyx', .5 + .4 * math.cos(2 * math.pi * (k + 1) / PSEG),
                  .5 + .4 * math.sin(2 * math.pi * (k + 1) / PSEG))))

def petal(theta_deg, r0, z0, L, a0, a1, hw0, tint):
    """Cánh CARD 2 MẶT cong sẵn hình học: đường giữa Bezier bậc 2 (góc a0→a1),
    dải 2 đoạn (quad gốc + tam giác đỉnh nhọn), nhân đôi trước/sau."""
    th = math.radians(theta_deg)
    er = (math.cos(th), math.sin(th)); et = (-er[1], er[0])
    P0 = np.array([r0, z0])
    P2 = P0 + L * np.array([math.cos(math.radians(a1)), math.sin(math.radians(a1))])
    P1 = P0 + 0.55 * L * np.array([math.cos(math.radians(a0)), math.sin(math.radians(a0))])
    P5 = 0.25 * P0 + 0.5 * P1 + 0.25 * P2
    def HW(v): return hw0 * (1 - 0.55 * v ** 1.4)
    def world(r, z, u):
        return (F_STEM[0] + r * er[0] - u * et[0],
                F_STEM[1] + r * er[1] - u * et[1], z)
    for side in (0, 1):                  # 0 mặt này, 1 mặt kia (winding đảo)
        rL = B.v(world(P0[0], P0[1], -HW(0)), tint); rR = B.v(world(P0[0], P0[1], HW(0)), tint)
        mL = B.v(world(P5[0], P5[1], -HW(0.5)), tint); mR = B.v(world(P5[0], P5[1], HW(0.5)), tint)
        tp = B.v(world(P2[0], P2[1], 0.0), tint)
        q = (rL, rR, mR, mL) if side == 0 else (rR, rL, mL, mR)
        t = (mL, mR, tp) if side == 0 else (mR, mL, tp)
        B.face(q, M_PETAL, (uv_in('petal', 0, 0), uv_in('petal', 1, 0),
                            uv_in('petal', 1, 0.5), uv_in('petal', 0, 0.5)))
        B.face(t, M_PETAL, (uv_in('petal', 0, 0.5), uv_in('petal', 1, 0.5), uv_in('petal', 0.5, 1)))
for j in range(8):                      # VÒNG NGOÀI: 8 cánh nhọn 0,14 m cong lên 35°
    petal(22.5 + j * 45, 0.016, 0.262, 0.14, 12, 35, 0.027, (1.0, 0.99, 1.0))
for j in range(6):                      # VÒNG TRONG: 6 cánh ngắn dựng 56°
    petal(j * 60, 0.012, 0.289, 0.0733, 30, 56, 0.017, (0.97, 0.85, 0.90))
flower = B.build('lotus_flower')

# ================================================================ NỤ CHÙI HỒNG
B = BKt()
b0 = [B.v((BUD_C[0] + SR * math.cos(2 * math.pi * k / SZ),
           BUD_C[1] + SR * math.sin(2 * math.pi * k / SZ), 0.0)) for k in range(SZ)]
b1 = [B.v((BUD_C[0] + 0.0075 * math.cos(2 * math.pi * k / SZ),
           BUD_C[1] + 0.0075 * math.sin(2 * math.pi * k / SZ), 0.155)) for k in range(SZ)]
for k in range(SZ):
    k2 = (k + 1) % SZ
    B.face((b0[k], b0[k2], b1[k2], b1[k]), M_PLANT,
           (uv_in('stem', k / SZ, 0), uv_in('stem', (k + 1) / SZ, 0),
            uv_in('stem', (k + 1) / SZ, 1), uv_in('stem', k / SZ, 1)))
r0v = [B.v((BUD_C[0] + 0.017 * math.cos(2 * math.pi * k / PSEG),
            BUD_C[1] + 0.017 * math.sin(2 * math.pi * k / PSEG), 0.155), (0.9, 0.78, 0.85))
       for k in range(PSEG)]
r1v = [B.v((BUD_C[0] + 0.026 * math.cos(2 * math.pi * k / PSEG),
            BUD_C[1] + 0.026 * math.sin(2 * math.pi * k / PSEG), 0.203), (0.98, 0.9, 0.95))
       for k in range(PSEG)]
apb = B.v((BUD_C[0] + 0.004, BUD_C[1] + 0.002, 0.246), (1.0, 0.95, 0.97))
for k in range(PSEG):
    k2 = (k + 1) % PSEG
    if 0 < k < PSEG - 1:                   # nắp đáy chùy (quạt từ r0v[0], nhìn xuống)
        B.face((r0v[0], r0v[k + 1], r0v[k]), M_PLANT,
               (uv_in('bud', .1, .02), uv_in('bud', (k + 1) / PSEG, .02), uv_in('bud', k / PSEG, .02)))
    B.face((r0v[k], r0v[k2], r1v[k2], r1v[k]), M_PLANT,     # thân chùy
           (uv_in('bud', k / PSEG, 0.02), uv_in('bud', (k + 1) / PSEG, 0.02),
            uv_in('bud', (k + 1) / PSEG, 0.45), uv_in('bud', k / PSEG, 0.45)))
    B.face((r1v[k], r1v[k2], apb), M_PLANT,                 # đỉnh nhọn lệch
           (uv_in('bud', k / PSEG, 0.45), uv_in('bud', (k + 1) / PSEG, 0.45), uv_in('bud', .5, 1)))
bud = B.build('lotus_bud')

# ================================================================ BÈO 5 ĐĨA
B = BKt()
for (cx, cy), dia in DUCK:
    rr = dia / 2
    ang = [2 * math.pi * k / 5 + 0.35 for k in range(5)]
    ring = [B.v((cx + rr * math.cos(a), cy + rr * math.sin(a), 0.006)) for a in ang]
    cc = B.v((cx, cy, 0.006))
    for k in range(5):
        k2 = (k + 1) % 5
        B.face((cc, ring[k], ring[k2]), M_LEAF,
               (uv_in('duck', .5, .5),
                uv_in('duck', .5 + .48 * math.cos(ang[k]), .5 + .48 * math.sin(ang[k])),
                uv_in('duck', .5 + .48 * math.cos(ang[k2]), .5 + .48 * math.sin(ang[k2]))))
duckweed = B.build('lotus_duckweed')

# ================================================================ XUẤT & BÁO CÁO
objs = [leaf, young, flower, bud, duckweed]
total = sum(tri_count(o) for o in objs)
mns = [1e9] * 3; mxs = [-1e9] * 3
for o in objs:
    for v in o.data.vertices:
        for a in range(3):
            mns[a] = min(mns[a], v.co[a]); mxs[a] = max(mxs[a], v.co[a])
dims = [mxs[a] - mns[a] for a in range(3)]

prevs = []
try:
    import os
    from mathutils import Vector
    scn.render.engine = 'BLENDER_WORKBENCH'
    scn.display.shading.color_type = 'MATERIAL'
    try: scn.display.shading.show_backface_culling = True
    except Exception: pass
    scn.render.resolution_x = 900; scn.render.resolution_y = 900
    for tag, loc, lens in (('top', (0.02, -0.05, 0.75), 50), ('side', (0.55, -0.45, 0.22), 60)):
        cam_d = bpy.data.cameras.new('cam'); cam = bpy.data.objects.new('cam', cam_d)
        cam.location = loc
        d = Vector((0, 0, 0.05)) - Vector(loc)
        cam.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
        cam.data.lens = lens
        scn.collection.objects.link(cam); scn.camera = cam
        scn.render.filepath = os.path.join(os.path.dirname(os.path.abspath(OUT)),
                                           f'lotus3d_{tag}.png')
        bpy.ops.render.render(write_still=True)
        prevs.append(scn.render.filepath)
        bpy.data.objects.remove(cam, do_unlink=True); bpy.data.cameras.remove(cam_d)
except Exception as e:
    prevs = [f'preview_error: {e}']

try:
    bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_yup=True)
except TypeError:
    bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB')

ok_dim = (abs(dims[0] - 0.42) <= 0.42 * 0.05 and abs(dims[1] - 0.42) <= 0.42 * 0.05
          and abs(dims[2] - 0.35) <= 0.35 * 0.05)
print('LOTUS3D_REPORT ' + json.dumps({
    'out': OUT, 'tris_total': total, 'budget': TRI_BUDGET, 'tris_ok': total <= TRI_BUDGET,
    'meshes': {o.name: tri_count(o) for o in objs},
    'bbox_min': [round(v, 4) for v in mns], 'bbox_max': [round(v, 4) for v in mxs],
    'dims_xyz': [round(v, 4) for v in dims], 'target': [0.42, 0.42, 0.35],
    'dims_ok_pm5': ok_dim, 'water_y0_min_z': round(mns[2], 4),
    'mats': [m.name for m in MLIST], 'duckweed_dias': [d for _, d in DUCK],
    'preview': prevs,
}, ensure_ascii=False))
