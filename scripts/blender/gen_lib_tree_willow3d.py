# -*- coding: utf-8 -*-
# gen_lib_tree_willow3d.py — «Liễu rủ thật» lib_tree_willow3d (docs/GAME-SIEU-THUC-THIET-KE.md §1 asset #3).
#   · Thân nghiêng nhẹ 1 curve (top lệch ~1 m / 5,75 m), 7 cạnh, taper 0,34→0,06 + phình gốc.
#   · 6 cành cấp 1 vươn ngang rồi rủ (dài cung ~2,5-3 m, đỉnh bán kính ≤ 2,05 m → tán Ø ~4 m).
#   · Mỗi cành 8–12 DẢI LÁ RỦ: card dọc 1,8–3 m × 0,25 m, 4 tam giác/dải (2 tầng · 6 đỉnh),
#     uốn cong sẵn trong hình học — HÀNG GIỮA THỤT VÀO thân + lắc ngang chữ S.
#   · Texture lá 1K procedural: 32 ô «dải rủ» × 9–13 lá hẹp dài nghiêng so le (~350 lá, vẽ DỌC,
#     aspect ~7-9:1), gradient gốc tối #55703a → ngọn #7a9a4a ±12% mỗi lá, alpha-test.
#   · Vỏ 512: nứt dọc nâu-xám. Vertex color nướng sẵn (đỉnh tán #7a9a4a, gốc tối) cho bậc .vc/.vc2.
#   · 2 mesh đặt tên `trunk` + `foliage` (quy ước §1 — treeGeo/buildInstanced tách tầng);
#     vật liệu `lieu_trunk` + `lieu_leaf` (tên chứa «lieu» để wind.js bắt uAmp 1,6× riêng).
#   · Gốc (0,0,0) = ĐÁY, mét, Blender +Z lên → export glTF +Y lên. Ngân sách ≤ 2200 tam giác.
# Chạy: blender -b --python gen_lib_tree_willow3d.py -- --out <file.glb>
import bpy, math, random, sys, os, json
import numpy as np

def _argv_after_dashdash():
    a = sys.argv
    return a[a.index('--') + 1:] if '--' in a else []

OUT = None
_aa = _argv_after_dashdash()
if '--out' in _aa:
    OUT = _aa[_aa.index('--out') + 1]
if not OUT:
    OUT = os.path.join(os.environ.get('TEMP', '/tmp'), 'lib_tree_willow3d.glb')
os.makedirs(os.path.dirname(os.path.abspath(OUT)), exist_ok=True)

SEED = 20261116
rng = random.Random(SEED)

# ------------------------------------------------------------------ màu sRGB hex → linear
def hx(h):
    r, g, b = int(h[1:3], 16) / 255.0, int(h[3:5], 16) / 255.0, int(h[5:7], 16) / 255.0
    f = lambda c: c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    return (f(r), f(g), f(b))

def mixc(a, b, t):
    t = 0.0 if t < 0.0 else (1.0 if t > 1.0 else t)
    return (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t)

LEAF_TOP = hx('#7a9a4a')   # màu đỉnh tán (spec ±12%)
LEAF_DK  = hx('#55703a')   # gradient gốc tối
BARK_MID = hx('#6f5d47')

# ------------------------------------------------------------------ texture LÁ 1024² (alpha-test)
AT = 1024
CELLS_U, CELLS_V = 8, 4                     # 32 ô dải rủ, mỗi ô 128×256
CW, CH = AT // CELLS_U, AT // CELLS_V
BG = np.array([63, 92, 48], np.float32)     # nền xanh tối (RGB giữ cho .vc lấy mẫu, alpha 0)
LEAF_REF = (0x7a, 0x9a, 0x4a)

def build_leaf_atlas():
    col = np.zeros((AT, AT, 4), np.float32)
    col[..., :3] = BG[None, None, :]
    n_leaf = 0
    top_leaf = []
    for cy in range(CELLS_V):
        for cx in range(CELLS_U):
            x0, y0 = cx * CW, cy * CH
            mx = x0 + CW * 0.5 + rng.uniform(-14, 14)      # sống dải (rachis)
            pts = []
            for k in range(CH):
                t = k / float(CH)
                pts.append((mx + math.sin(t * 2.4 + cx) * 5.0 + rng.uniform(-1.2, 1.2), y0 + k))
            for (px, py) in pts:
                ix, iy = int(round(px)), int(round(py))
                col[iy, ix, :3] = np.array([96, 122, 66], np.float32); col[iy, ix, 3] = 1.0
            n_lf = rng.randint(9, 13)
            for j in range(n_lf):
                t = (j + 1) / float(n_lf + 1)               # t=0 ĐỈNH ô → t=1 ĐÁY ô
                py = y0 + (1.0 - t) * (CH - 8) + 4
                bx = pts[int((1.0 - t) * (CH - 1))][0]
                side = -1 if j % 2 == 0 else 1
                ln = rng.uniform(30, 46)                    # lá hẹp dài 30-46 px
                wd = rng.uniform(3.4, 4.8)                  # rộng 3,5-5 px → aspect ~7-9:1
                ang = math.radians(rng.uniform(28, 55)) * side
                dx, dy = math.sin(ang), -math.cos(ang)      # chĩa XUỐNG-RA như lá liễu rủ
                gpos = (cy + (1.0 - t)) / float(CELLS_V)    # xuống dưới → TỐI (gradient gốc tối)
                jit = rng.uniform(0.88, 1.12)               # ±12% mỗi lá
                lr = mixc(LEAF_DK, LEAF_TOP, gpos)
                srgb = [min(255.0, max(0.0, (c * jit) ** (1.0 / 2.4) * 255.0)) for c in lr]
                cbase = np.array(srgb, np.float32)
                for k in range(int(ln)):
                    f = k / ln
                    hw = (wd / 2.0) * math.sin(math.pi * min(1.0, f * 1.15)) ** 0.7
                    ix = int(round(bx + dx * k)); iy = int(round(py + dy * k))
                    if not (x0 + 2 <= ix < x0 + CW - 2 and y0 + 1 <= iy < y0 + CH - 1):
                        continue
                    fade = 1.0 if hw >= 1.0 else max(0.0, hw)
                    cpx = cbase * (0.94 + 0.10 * math.sin(f * math.pi))
                    for ox in ((0,) if hw < 0.5 else (-1, 0, 1)):
                        w = 1.0 if ox == 0 else max(0.0, hw - 1.0)
                        xx = ix + ox
                        if x0 + 1 <= xx < x0 + CW - 1 and 0 <= iy < AT:
                            col[iy, xx, :3] = cpx
                            col[iy, xx, 3] = max(col[iy, xx, 3], fade * w)
                n_leaf += 1
                if cy == CELLS_V - 1:
                    top_leaf.append(srgb)
    return col, n_leaf, top_leaf

LEAF_AT, N_LEAF, TOP_LEAF = build_leaf_atlas()
_top = np.mean(np.array(TOP_LEAF, np.float32), axis=0)
TOP_HEX = '#%02x%02x%02x' % tuple(int(round(min(255, max(0, c)))) for c in _top)
TOP_DEV = max(abs(float(_top[k]) - LEAF_REF[k]) / LEAF_REF[k] for k in range(3))

# ------------------------------------------------------------------ texture VỎ 512²
BT = 512
def build_bark():
    yy, xx = np.mgrid[0:BT, 0:BT].astype(np.float32)
    base = np.array([111, 93, 71], np.float32)                     # #6f5d47
    furrow = 0.72 + 0.30 * np.abs(np.sin(xx * 0.55 + 2.2 * np.sin(yy * 0.021) + 1.3 * np.sin((xx + yy * 0.22) * 0.17)))
    bark = base[None, None, :] * furrow[..., None]
    r2 = np.random.RandomState(SEED + 7)
    fine = 0.90 + 0.20 * r2.rand(BT, BT).astype(np.float32)
    for _ in range(60):                                            # vết nứt dọc tối
        x = int(r2.randint(0, BT)); y0 = int(r2.randint(0, BT - 90)); ln = int(r2.randint(50, 120))
        drift = 0.0
        for k in range(ln):
            drift += r2.normal(0, 0.5)
            xi = int(x + drift) % BT; yi = (y0 + k) % BT
            bark[yi, xi] *= 0.62
            if r2.rand() < 0.4: bark[yi, (xi + 1) % BT] *= 0.74
    for _ in range(90):                                            # đốm rêu nhạt
        x, y = int(r2.randint(0, BT)), int(r2.randint(0, BT))
        bark[y, x] = bark[y, x] * 0.8 + np.array([96, 118, 72], np.float32) * 0.2
    return np.clip(bark * fine[..., None], 0, 255)

BARK_AT = build_bark()

# ------------------------------------------------------------------ builder
class MeshB:
    def __init__(self):
        self.v = []; self.cols = []; self.uvs = []; self.faces = []
    def vert(self, p, col, uv):
        self.v.append((p[0], p[1], p[2])); self.cols.append(col); self.uvs.append(uv)
        return len(self.v) - 1
    def face(self, idxs):
        if len(idxs) >= 3:
            self.faces.append(list(idxs))

TRK = MeshB()   # thân + cành (vỏ)
FOL = MeshB()   # dải lá rủ

# ------------------------------------------------------------------ thân nghiêng 1 curve
TRUNK_H = 6.30
LEAN_X, LEAN_Y = 0.36, 0.14
def trunk_pt(t):
    return (LEAN_X * t * t, LEAN_Y * t * t, TRUNK_H * t)
def trunk_r(t):
    return 0.055 + 0.285 * (1.0 - t) ** 1.4 + (0.10 * (1.0 - t) ** 6)   # phình gốc

SEGS, SIDES = 5, 7
rings = []
for i in range(SEGS + 1):
    t = i / float(SEGS)
    cx, cy, cz = trunk_pt(t); r = trunk_r(t)
    ring = []
    for k in range(SIDES):
        a = k / float(SIDES) * 2.0 * math.pi
        ring.append(TRK.vert((cx + math.cos(a) * r, cy + math.sin(a) * r, cz),
                              mixc(hx('#4e3f2c'), BARK_MID, 0.35 + 0.5 * t), (k / float(SIDES), t * 2.6)))
    rings.append(ring)
for i in range(SEGS):
    for k in range(SIDES):
        n = (k + 1) % SIDES
        TRK.face((rings[i][k], rings[i][n], rings[i + 1][n], rings[i + 1][k]))
cb = TRK.vert((trunk_pt(0)[0], trunk_pt(0)[1], 0.0), hx('#3a2f22'), (0.5, 0.0))
for k in range(SIDES):
    TRK.face((cb, rings[0][k], rings[0][(k + 1) % SIDES]))                 # đáy
ct = TRK.vert(trunk_pt(1.0), mixc(hx('#4e3f2c'), BARK_MID, 0.85), (0.5, 1.0))
for k in range(SIDES):
    TRK.face((ct, rings[SEGS][(k + 1) % SIDES], rings[SEGS][k]))           # nắp ngọn

# ------------------------------------------------------------------ 6 cành cấp 1 vươn ngang rồi rủ
NB = 6
BS = 6                        # đoạn/cành
BSIDES = 5
def branch_path(z_att, yaw, reach, arch, droop, t_att):
    bx, by = trunk_pt(t_att)[0], trunk_pt(t_att)[1]
    dx, dy = math.cos(yaw), math.sin(yaw)
    px, py = -dy, dx
    pts = []
    for i in range(BS + 1):
        s = i / float(BS)
        r = 0.14 + (reach - 0.14) * s ** 1.22
        z = z_att + arch * math.sin(math.pi * s * 0.88) - droop * s ** 2.3
        lat = 0.10 * math.sin(math.pi * s)
        pts.append((bx + dx * r + px * lat, by + dy * r + py * lat, z, s))
    return pts, (dx, dy)

branch_info = []
for i in range(NB):
    t_att = 0.58 + 0.075 * i + rng.uniform(-0.012, 0.012)
    z_att = TRUNK_H * t_att + 0.05
    yaw = i * (2.0 * math.pi / NB) + rng.uniform(-0.24, 0.24)
    reach = (1.94 + rng.uniform(0.0, 0.14)) * (1.0 + 0.16 * abs(math.sin(yaw)))  # trục Y cũng đủ Ø ~4 m
    arch = 0.55 + rng.uniform(0.0, 0.30)
    droop = min(2.6, max(1.25, (z_att + 0.3 * arch) - (2.9 + rng.uniform(0.0, 1.0))))  # arc cành ~3-4,5 m
    pts, hd = branch_path(z_att, yaw, reach, arch, droop, t_att)
    r0, r1 = 0.085, 0.026
    ringsb = []
    for (x, y, z, s) in pts:
        r = r0 + (r1 - r0) * s
        ring = []
        for k in range(BSIDES):
            a = k / float(BSIDES) * 2.0 * math.pi
            ring.append(TRK.vert((x + math.cos(a) * r, y + math.sin(a) * r, z),
                                  mixc(hx('#503f2b'), BARK_MID, 0.3 + 0.5 * s), (k / float(BSIDES), s * 2.3)))
        ringsb.append(ring)
    for ii in range(BS):
        for k in range(BSIDES):
            n = (k + 1) % BSIDES
            TRK.face((ringsb[ii][k], ringsb[ii][n], ringsb[ii + 1][n], ringsb[ii + 1][k]))
    ct2 = TRK.vert((pts[-1][0], pts[-1][1], pts[-1][2]), hx('#4e3f2c'), (0.5, 1.0))
    for k in range(BSIDES):
        TRK.face((ct2, ringsb[BS][(k + 1) % BSIDES], ringsb[BS][k]))
    branch_info.append((pts, hd))

# ------------------------------------------------------------------ DẢI LÁ RỦ — card 4 tam giác, cong sẵn
def strip(top_xy, top_z, L, face_dir, swing, cell, flip, tint):
    """card dọc 2 tầng × 2 cột = 6 đỉnh / 4 tam giác; hàng GIỮA thụt vào thân, đáy thụt thêm, lắc chữ S."""
    fx, fy = face_dir
    ux, uy = -fy, fx                                   # chiều rộng card (ngang)
    cx0, cy0 = top_xy
    cn = max(0.001, math.hypot(cx0, cy0))
    inx, iny = -cx0 / cn, -cy0 / cn                    # thụt VÀO tâm thân
    k_mid, k_bot = 0.16 + swing * 0.5, 0.30 + swing
    lat = swing * 0.35
    mid = (cx0 + inx * k_mid + ux * lat, cy0 + iny * k_mid + uy * lat, top_z - L * 0.55)
    bot = (cx0 + inx * k_bot - ux * lat * 0.8, cy0 + iny * k_bot - uy * lat * 0.8, top_z - L)
    eu = 1.0 / AT
    u0 = cell[0] / CELLS_U + eu; u1 = (cell[0] + 1) / CELLS_U - eu
    vc0 = cell[1] / CELLS_V + eu; vc1 = (cell[1] + 1) / CELLS_V - eu
    vh = (vc1 - vc0)
    if flip: u0, u1 = u1, u0
    c_top = tuple(min(1.0, c * tint) for c in LEAF_TOP)
    c_mid = tuple(min(1.0, c * 0.86 * tint) for c in LEAF_TOP)
    c_bot = tuple(min(1.0, c * 0.76 * tint) for c in LEAF_TOP)
    w = (0.125, 0.11, 0.065)
    a = FOL.vert((cx0 - ux * w[0], cy0 - uy * w[0], top_z), c_top, (u0, vc1))
    b = FOL.vert((cx0 + ux * w[0], cy0 + uy * w[0], top_z), c_top, (u1, vc1))
    c = FOL.vert((mid[0] - ux * w[1], mid[1] - uy * w[1], mid[2]), c_mid, (u0, vc1 - vh * 0.48))
    d = FOL.vert((mid[0] + ux * w[1], mid[1] + uy * w[1], mid[2]), c_mid, (u1, vc1 - vh * 0.48))
    e = FOL.vert((bot[0] - ux * w[2], bot[1] - uy * w[2], bot[2]), c_bot, (u0, vc1 - vh * 0.98))
    f = FOL.vert((bot[0] + ux * w[2], bot[1] + uy * w[2], bot[2]), c_bot, (u1, vc1 - vh * 0.98))
    FOL.face((a, b, d, c))
    FOL.face((c, d, f, e))

n_strips = 0
arcs = [sum(math.dist(pts[i][:3], pts[i + 1][:3]) for i in range(BS)) for (pts, _) in branch_info]
droop_spans = []          # mỗi cành: (apex cành) − (đáy dải thấp nhất của cành đó)
for bi, (pts, (dx, dy)) in enumerate(branch_info):
    ns = rng.randint(8, 12)
    apex_z = max(p[2] for p in pts)
    low_bot = apex_z
    for j in range(ns):
        s = 0.24 + (0.98 - 0.24) * (j + rng.uniform(0.0, 0.6)) / float(ns)
        idx = s * BS
        i0 = min(BS - 1, int(idx)); f = idx - i0
        p0, p1 = pts[i0], pts[i0 + 1]
        x = p0[0] + (p1[0] - p0[0]) * f; y = p0[1] + (p1[1] - p0[1]) * f
        z = p0[2] + (p1[2] - p0[2]) * f - 0.05
        L = min(3.0, 1.55 + 1.15 * s + rng.uniform(0.0, 0.35))
        L = min(L, z - 1.85)                                     # đáy dải ≥ 1,85 m → «tán rủ» ≤ 4,5 m
        if L < 1.2:
            continue
        if L < 1.2:
            continue
        yaw = math.atan2(dy, dx) + rng.uniform(-0.45, 0.45) + (math.pi / 2 if rng.random() < 0.5 else -math.pi / 2)
        strip((x, y), z, L, (math.cos(yaw), math.sin(yaw)), rng.uniform(0.04, 0.16),
              (rng.randrange(CELLS_U), rng.randrange(CELLS_V)), rng.random() < 0.5, rng.uniform(0.90, 1.08))
        n_strips += 1
        low_bot = min(low_bot, z - L)
    droop_spans.append(round(apex_z - low_bot, 2))
# chỏm ngọn thân: 6 dải ngắn phủ màu đỉnh
for k in range(6):
    a = k / 6.0 * 2.0 * math.pi + rng.uniform(-0.3, 0.3)
    rr = 0.22 + rng.uniform(0.0, 0.18)
    strip((trunk_pt(1.0)[0] + math.cos(a) * rr, trunk_pt(1.0)[1] + math.sin(a) * rr),
          TRUNK_H - 0.15, 1.25 + rng.uniform(0.0, 0.4), (math.cos(a), math.sin(a)),
          rng.uniform(0.04, 0.10), (rng.randrange(CELLS_U), 3), rng.random() < 0.5, rng.uniform(0.96, 1.06))
    n_strips += 1

# ------------------------------------------------------------------ object + vật liệu + export
bpy.ops.wm.read_factory_settings(use_empty=True)

def mk_img(name, arr4, noncolor=False):
    # ĐÚNG CHUỖI BẮT BUỘC với alpha: ảnh generated mặc định ĐEN và pack() của Blender 5.2
    # LỘI MẤT KÊNH ALPHA khi encode PNG. Save PNG thật ra file rồi load lại → source FILE:
    # exporter glTF dùng nguyên bytes file (nhanh path) — màu + alpha chuẩn 100%.
    tmp = os.path.join(os.environ.get('TEMP', '/tmp'), name + '.png')
    im = bpy.data.images.new(name + '_gen', arr4.shape[1], arr4.shape[0], alpha=True, float_buffer=False)
    im.pixels.foreach_set(np.ascontiguousarray(np.clip(arr4, 0, 1), np.float32).ravel())
    im.update()
    im.filepath_raw = tmp.replace('\\', '/')
    im.file_format = 'PNG'
    im.save()
    bpy.data.images.remove(im)
    im = bpy.data.images.load(tmp.replace('\\', '/'))
    try: im.colorspace_settings.name = 'Non-Color' if noncolor else 'sRGB'
    except Exception: pass
    return im

IMG_LEAF = mk_img('lieu_leaf_atlas', np.dstack([LEAF_AT[..., :3] / 255.0, LEAF_AT[..., 3:4]]))  # alpha đã 0-1, KHÔNG chia 255
IMG_BARK = mk_img('lieu_bark', np.dstack([BARK_AT / 255.0, np.ones((BT, BT), np.float32)]))

def set_input(bs, name, val):
    for kk in bs.inputs:
        if kk.name == name:
            kk.default_value = val
            return

def use_vc_but_texture(nt, bs, img):
    """COLOR_0 = albedo thật cho .vc/mặt nạ tán treeGeo — nhưng render vẫn bằng TEXTURE:
    Mix(Fac=0, A=texture, B=Color attribute) → Base Color (Fac 0 → ra A nguyên vẹn)."""
    tx = nt.nodes.new('ShaderNodeTexImage'); tx.image = img
    ca = nt.nodes.new('ShaderNodeAttribute'); ca.attribute_name = 'Color'
    try:
        mx = nt.nodes.new('ShaderNodeMix')
        mx.data_type = 'RGBA'
        mx.inputs['Factor'].default_value = 0.0
        nt.links.new(tx.outputs['Color'], mx.inputs['A'])
        nt.links.new(ca.outputs['Color'], mx.inputs['B'])
        nt.links.new(mx.outputs['Result'], bs.inputs['Base Color'])
    except Exception:
        nt.links.new(tx.outputs['Color'], bs.inputs['Base Color'])
    return tx

def principled_leaf(name, img):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    bs = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    tx = use_vc_but_texture(nt, bs, img)
    # alpha-test: Alpha > 0.5 → 1/0 — exporter glTF 5.x dò đúng pattern này → alphaMode MASK, cutoff 0,5
    gt = nt.nodes.new('ShaderNodeMath')
    gt.operation = 'GREATER_THAN'
    gt.inputs[1].default_value = 0.5
    nt.links.new(tx.outputs['Alpha'], gt.inputs[0])
    nt.links.new(gt.outputs['Value'], bs.inputs['Alpha'])
    set_input(bs, 'Roughness', 0.62)
    set_input(bs, 'Specular IOR Level', 0.35)
    m.use_backface_culling = False                               # card 2 mặt
    try: m.surface_render_method = 'DITHERED'                    # Blender ≥4.2 ≈ ALPHA_HASH (viewport)
    except Exception: pass
    return m

def principled_bark(name, img):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    bs = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    use_vc_but_texture(nt, bs, img)
    set_input(bs, 'Roughness', 0.92)
    return m

MAT_LEAF = principled_leaf('lieu_leaf', IMG_LEAF)
MAT_BARK = principled_bark('lieu_trunk', IMG_BARK)

def build(name, mb, mat, smooth):
    me = bpy.data.meshes.new(name)
    me.from_pydata(mb.v, [], mb.faces)
    me.validate()
    me.materials.append(mat)
    me.update()
    uvl = me.uv_layers.new(name='UVMap')
    if uvl:
        for fi, idxs in enumerate(mb.faces):
            for kk, li in enumerate(me.polygons[fi].loop_indices):
                uvl.data[li].uv = mb.uvs[idxs[kk]]
    try:
        attr = me.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT')
        for vi, c in enumerate(mb.cols):
            attr.data[vi].color = (c[0], c[1], c[2], 1.0)
        me.color_attributes.active_index = 0
    except Exception as e:
        print('COLOR_ATTR_FAIL', name, e)
    if smooth:
        for p in me.polygons:
            p.use_smooth = True
    me.update()
    ob = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(ob)
    return ob

ob_trk = build('trunk', TRK, MAT_BARK, True)
ob_fol = build('foliage', FOL, MAT_LEAF, False)

def tri_of(mb):
    return sum(max(len(f) - 2, 1) for f in mb.faces)

counts = {'trunk': tri_of(TRK), 'foliage': tri_of(FOL)}
total = sum(counts.values())

try:
    bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_yup=True,
                              export_texcoords=True, export_normals=True, export_colors=True)
except TypeError:
    bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_yup=True)

allv = TRK.v + FOL.v
bbox = {'w': round(max(p[0] for p in allv) - min(p[0] for p in allv), 3),
        'd': round(max(p[1] for p in allv) - min(p[1] for p in allv), 3),
        'h': round(max(p[2] for p in allv) - min(p[2] for p in allv), 3),
        'zmin': round(min(p[2] for p in allv), 3)}
print('WILLOW_RESULT ' + json.dumps({'file': OUT, 'tris': counts, 'total': total,
      'strips': n_strips, 'leaves_on_tex': N_LEAF, 'top_hex': TOP_HEX, 'top_dev': round(TOP_DEV, 4), 'bbox': bbox,
      'branch_arc': [round(a, 2) for a in arcs], 'droop_span': droop_spans}))
