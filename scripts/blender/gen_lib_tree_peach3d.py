# -*- coding: utf-8 -*-
# ============================================================================
#  LIB_TREE_PEACH3D — «Đào / anh đào hoa 5 cánh» (đào thế Tết) — tự dựng bpy thuần.
#    Thân: 2 ĐƯỜNG CONG CHÉO nhau (đào thế) — 2 ống bezier S-curve + cành cong
#    + ngọn nhỏ + củ chồi gốc; vỏ nâu đen NHÁNY (roughness 0.32, ít nứt → bề mặt
#    liền không rãnh). Gốc (0,0,0) = đáy chạm đất, mét.
#    HOA TÁCH MESH `foliage` khỏi `trunk`: mùa đông game giữ nguyên hoa vì
#    SEASON_LOOK.dong=[null,0,0] (citydress3d.js:211) — hoa nằm trọn mesh foliage,
#    màu đỉnh sáng (l>0.45) để leaf-mask của treeGeo (citydress3d.js:156) nhận là
#    TÁN; card lá non xanh nằm nhánh mask lá (s>0.25, 0.12<h<0.45, l>0.2).
#    Card hoa = quad 2 mặt (doubleSided) texture atlas 1K alpha-test:
#      - 5 cánh hồng phấn #F2B8C6 tim vàng #F6D23F + nụ — 3–5 hoa/chùm/card
#      - ~20% card lá non xanh (tile riêng) · 74 card/cây (60 hoa + 14 lá)
#      - mật độ THÍNH THOẢNG THƯA: 26 cụm anchor rải vỏ tán, mỗi cụm 2–3 card
#    Blender: blend_method='HASHED' (ALPHA_HASH) + rig Math GREATER_THAN 0.5 vào
#    socket Alpha → glTF exporter 5.2 xuất alphaMode MASK (exporter 5.2 đọc NODE
#    TREE, không đọc blend_method — đã thăm dò thực tế build 5.2.4).
#    LUẬT: H ≈ 4,5–4,8 m (4–5,5) · tán Ø ≈ 3,46 m (3,5 ±5%) · ≤ 1900 tris.
#  Chạy: blender -b --python gen_lib_tree_peach3d.py -- --out <file>.glb [--seed 3]
#  In 1 dòng JSON `GEN {...}` cho script Node đọc.
# ============================================================================
import bpy, sys, math, json, random, os, struct, zlib
import numpy as np
import mathutils

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUT = argv[argv.index('--out') + 1] if '--out' in argv else 'lib_tree_peach3d.glb'
SEED = int(argv[argv.index('--seed') + 1]) if '--seed' in argv else 3
RNG = random.Random(SEED)

TRI_BUDGET = 1900
CANOPY_D = 3.5          # luật tán Ø 3,5 m (±5% khi đo)
H_LAW = (4.0, 5.5)      # luật chiều cao
N_CARDS = 74            # 60 hoa + ~14 lá (60–80 card, ~20% lá)
TEX = 1024
V3 = mathutils.Vector

# ---------------------------------------------------------------- màu sRGB → linear
def lin(hexc):
    c = [int(hexc[i:i + 2], 16) / 255.0 for i in (0, 2, 4)]
    return [x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c]

C_PETAL, C_PETAL_EDGE, C_HEART = lin('f2b8c6'), lin('e795ab'), lin('f6d23f')
C_BUD = lin('dd6f92')
C_LEAF_A, C_LEAF_B = lin('7ea648'), lin('a9c468')
C_BARK = '34231a'               # nâu đen (baseColorFactor — meshy-vclod không texture lấy đúng màu)
CARD_COL_FLW = lin('fbdfe5')    # đỉnh sáng → leaf-mask nhận hoa
CARD_COL_LEAF = lin('6f9a3c')   # xanh non → mask nhận lá

# ============================================================================
#  TEXTURE ATLAS 1K — lưới 4×4 tile 256px: 12 tile chùm hoa + 4 tile lá non.
#  Vùng trong suốt vẫn nhuộm RGB màu cụm (meshy-vclod lấy mẫu đỉnh theo UV —
#  không để đen 0 làm cụm hoa hoá tối ở bản .vc/.vc2).
# ============================================================================
def draw_flower(a, fx, fy, R, rot):
    """1 hoa 5 cánh (ellipse) + tim vàng + nhị đốm; a là mảng tile (H,W,4)."""
    H, W = a.shape[:2]
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    dx, dy = xx - fx, yy - fy
    ca, sa = math.cos(rot), math.sin(rot)
    u0 = dx * ca + dy * sa                      # trục hoa
    v0 = -dx * sa + dy * ca
    pet_a = np.zeros((H, W), np.float32)
    pet_e = np.zeros((H, W), np.float32)        # 0=tim cánh → 1=viền
    for k in range(5):
        b = k * (2 * math.pi / 5)
        cb, sb = math.cos(b), math.sin(b)
        u = u0 * cb - v0 * sb - 0.40 * R        # trục cánh, tâm cánh cách tim
        v = u0 * sb + v0 * cb
        e = (u / (0.42 * R)) ** 2 + (v / (0.30 * R)) ** 2
        m = e < 1.0
        aa = np.where(m, np.clip(1.15 - e * 0.35, 0, 1), 0)
        pet_a = np.maximum(pet_a, aa)
        pet_e = np.where(m & (np.sqrt(e) > pet_e), np.sqrt(e), pet_e)
    d = np.hypot(dx, dy)
    disc = d < 0.16 * R                         # tim vàng
    ang = np.mod(np.arctan2(dy, dx) * 5 / (2 * math.pi), 1.0)
    stamen = (d > 0.20 * R) & (d < 0.30 * R) & (np.abs(ang - 0.5) < 0.09)
    base = np.array(C_PETAL)[None, None, :]
    edge = np.array(C_PETAL_EDGE)[None, None, :]
    t = (np.clip(pet_e, 0, 1) ** 1.4)[:, :, None]
    col = base * (1 - t) + edge * t
    new_a = np.maximum(pet_a, (disc | stamen).astype(np.float32))
    write = new_a > a[:, :, 3]
    a[:, :, :3] = np.where(write[:, :, None],
                           np.where((disc | stamen)[:, :, None], np.array(C_HEART)[None, None], col),
                           a[:, :, :3])
    a[:, :, 3] = np.maximum(a[:, :, 3], new_a)

def draw_bud(a, fx, fy, R):
    H, W = a.shape[:2]
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    d = np.hypot(xx - fx, yy - fy)
    m = d < R
    aa = np.where(m, np.clip(1.25 - d / R * 0.5, 0, 1), 0)
    write = m & (aa > a[:, :, 3])
    a[:, :, :3] = np.where(write[:, :, None], np.array(C_BUD)[None, None], a[:, :, :3])
    a[:, :, 3] = np.maximum(a[:, :, 3], aa)

def flower_tile():
    a = np.zeros((256, 256, 4), np.float32)
    a[:, :, :3] = np.array(lin('eec0cd'))       # nền trong suốt màu hồng phấn
    spots = [(128, 118, 62, RNG.uniform(0, 6.3))]
    for _ in range(RNG.randint(2, 4)):          # đủ 3–5 hoa/chùm
        for _try in range(40):
            fx, fy = RNG.uniform(38, 218), RNG.uniform(38, 218)
            if all((fx - sx) ** 2 + (fy - sy) ** 2 > (R + 42) ** 2 for sx, sy, R, _ in spots):
                spots.append((fx, fy, RNG.uniform(38, 54), RNG.uniform(0, 6.3)))
                break
        else:
            spots.append((RNG.uniform(60, 196), RNG.uniform(60, 196), RNG.uniform(34, 44), RNG.uniform(0, 6.3)))
    spots.sort(key=lambda s: -s[2])             # hoa to vẽ trước
    for fx, fy, R, rot in spots:
        draw_flower(a, fx, fy, R, rot)
    for _ in range(RNG.randint(1, 2)):          # nụ
        draw_bud(a, RNG.uniform(30, 226), RNG.uniform(30, 226), RNG.uniform(12, 17))
    return a

def leaf_tile():
    a = np.zeros((256, 256, 4), np.float32)
    a[:, :, :3] = np.array(lin('8fb45c'))       # nền trong suốt màu lá
    yy, xx = np.mgrid[0:256, 0:256].astype(np.float32)
    ang = RNG.uniform(-0.5, 0.5)
    ca, sa = math.cos(ang), math.sin(ang)
    u = (xx - 128) * ca + (yy - 138) * sa
    v = -(xx - 128) * sa + (yy - 138) * ca
    stem = (np.abs(v) < 3.2) & (u > -95) & (u < 88)
    a[:, :, 3] = np.maximum(a[:, :, 3], stem.astype(np.float32))
    a[:, :, :3] = np.where(stem[:, :, None], np.array(lin('6d8f42'))[None, None], a[:, :, :3])
    for k in range(6):                          # 6 lá non so le hai bên cuống
        side = 1 if k % 2 == 0 else -1
        su = -70 + k * 30
        L = RNG.uniform(52, 74)
        Wd = L * 0.30
        lu = u - su
        lv = v - side * (Wd + 7)
        e = (np.abs(lu) / L) ** 3.2 + (lv / (Wd * (1 - 0.45 * np.clip(lu / L, -1, 1)))) ** 2
        m = e < 1.0
        aa = np.where(m, np.clip(1.1 - e * 0.25, 0, 1), 0)
        t = np.clip((lu / L + 1) / 2, 0, 1)     # gốc đậm → ngọn sáng
        col = (np.array(C_LEAF_A)[None, None] * (1 - t[:, :, None] * 0.55)
               + np.array(C_LEAF_B)[None, None] * t[:, :, None] * 0.55)
        col = col * (1 - 0.22 * np.abs(np.clip(lv / Wd, -1, 1))[:, :, None])
        write = m & (aa > a[:, :, 3])
        a[:, :, :3] = np.where(write[:, :, None], col, a[:, :, :3])
        a[:, :, 3] = np.maximum(a[:, :, 3], aa)
    return a

def make_bloom_texture(png_path):
    """ghi atlas PNG bằng stdlib (zlib) rồi nạp lại — gán im.pixels cho ảnh
    generated bị encode ĐEN khi save/export (đã đo thực tế 5.2.4); PNG file thật
    thì exporter nhúng nguyên byte vào GLB."""
    tiles = [('flower', flower_tile()) for _ in range(12)] + [('leaf', leaf_tile()) for _ in range(4)]
    RNG.shuffle(tiles)
    atlas = np.zeros((TEX, TEX, 4), np.float32)
    for i, (_, t) in enumerate(tiles):
        tx, ty = i % 4, i // 4                  # ty đếm từ DƯỚI (glTF v=0 đáy)
        atlas[ty * 256:(ty + 1) * 256, tx * 256:(tx + 1) * 256] = t
    # linear -> sRGB 8-bit; hàng PNG từ TRÊN xuống (atlas y=0 là đáy) -> lật
    srgb = np.where(atlas[:, :, :3] <= 0.0031308, atlas[:, :, :3] * 12.92,
                    1.055 * np.clip(atlas[:, :, :3], 0, 1) ** (1 / 2.4) - 0.055)
    b8 = (np.clip(np.dstack([srgb, atlas[:, :, 3:4]]), 0, 1) * 255 + 0.5).astype(np.uint8)
    raw = bytearray()
    for y in range(TEX - 1, -1, -1):
        raw.append(0)                            # filter None mỗi hàng
        raw.extend(b8[y].tobytes())
    def chunk(tag, data):
        return (struct.pack('>I', len(data)) + tag + data
                + struct.pack('>I', zlib.crc32(tag + data) & 0xffffffff))
    sig = bytes((137, 80, 78, 71, 13, 10, 26, 10))   # PNG magic (tranh escape heredoc)
    png = (sig
           + chunk(b'IHDR', struct.pack('>IIBBBBB', TEX, TEX, 8, 6, 0, 0, 0))
           + chunk(b'IDAT', zlib.compress(bytes(raw), 6))
           + chunk(b'IEND', b''))
    with open(png_path, 'wb') as fh:
        fh.write(png)
    im = bpy.data.images.load(png_path)
    im.name = 'ltp_bloom_tex'
    im.colorspace_settings.name = 'sRGB'
    return im, tiles

# ============================================================================
#  VẬT LIỆU
# ============================================================================
def make_bark():
    m = bpy.data.materials.new('ltp_bark')
    m.use_nodes = True
    bsdf = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    bsdf.inputs['Base Color'].default_value = (*lin(C_BARK), 1.0)
    bsdf.inputs['Roughness'].default_value = 0.32      # nâu đen NHÁNY
    bsdf.inputs['Metallic'].default_value = 0.0
    return m

def make_bloom(im):
    m = bpy.data.materials.new('ltp_bloom')
    m.use_nodes = True
    nt = m.node_tree
    bsdf = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    tex = nt.nodes.new('ShaderNodeTexImage'); tex.image = im; tex.label = 'atlas_hoa_1K'
    # texture × màu đỉnh (COLOR_0 chỉ được export khi Color Attribute nằm trong tree)
    mix = nt.nodes.new('ShaderNodeMix'); mix.data_type = 'RGBA'; mix.blend_type = 'MULTIPLY'
    mix.inputs[0].default_value = 1.0
    attr = nt.nodes.new('ShaderNodeAttribute'); attr.attribute_type = 'GEOMETRY'; attr.attribute_name = 'Col'
    nt.links.new(tex.outputs['Color'], mix.inputs[6])       # A_Color
    nt.links.new(attr.outputs['Color'], mix.inputs[7])      # B_Color
    nt.links.new(mix.outputs[2], bsdf.inputs['Base Color']) # Result_Color
    # rig alpha-test: exporter glTF 5.2 nhận alphaMode MASK từ Math GREATER_THAN
    cut = nt.nodes.new('ShaderNodeMath'); cut.operation = 'GREATER_THAN'
    cut.inputs[1].default_value = 0.5
    nt.links.new(tex.outputs['Alpha'], cut.inputs[0])
    nt.links.new(cut.outputs[0], bsdf.inputs['Alpha'])
    bsdf.inputs['Roughness'].default_value = 0.55
    m.blend_method = 'HASHED'                   # ALPHA_HASH trong EEVEE
    m.alpha_threshold = 0.5
    m.use_backface_culling = False              # card 2 mặt → doubleSided
    return m

# ============================================================================
#  MESH BUILDER — from_pydata thuần
# ============================================================================
class MeshBuf:
    def __init__(self):
        self.v, self.f, self.c, self.uv = [], [], [], []
    def tube(self, path, r0, r1, sides, col_fn, cap=True):
        """ống theo đường cong; bán kính giảm dần r0→r1; ring ⊥ tiếp tuyến."""
        n = len(path)
        rings = []
        for i, p in enumerate(path):
            t = (path[min(i + 1, n - 1)] - path[max(i - 1, 0)]).normalized()
            nv = V3((0, 0, 1)).cross(t)
            if nv.length < 1e-4: nv = V3((1, 0, 0)).cross(t)
            nv.normalize(); b = t.cross(nv)
            r = r0 + (r1 - r0) * i / (n - 1)
            tw = i / (n - 1) * math.radians(70)     # vặn nhẹ vòng ring (dáng xoắn)
            ring = []
            for k in range(sides):
                a = k / sides * 2 * math.pi + tw
                self.v.append(p + (nv * math.cos(a) + b * math.sin(a)) * r)
                self.c.append(col_fn(i / (n - 1), k / sides))
                ring.append(len(self.v) - 1)
            rings.append(ring)
        for i in range(len(rings) - 1):
            for k in range(sides):
                k2 = (k + 1) % sides
                self.f.append((rings[i][k], rings[i + 1][k], rings[i + 1][k2], rings[i][k2]))
        if cap:
            tip = len(self.v)
            self.v.append(path[-1]); self.c.append(col_fn(1.0, 0))
            for k in range(sides):
                self.f.append((rings[-1][k], rings[-1][(k + 1) % sides], tip))
    def card(self, center, e1, e2, col_a, col_b, uv0, uv1):
        """quad 2 mặt (doubleSided) — 4 đỉnh, UV tile, màu 2 đầu card."""
        i = len(self.v)
        for s, t, col in ((-1, -1, col_a), (1, -1, col_a), (1, 1, col_b), (-1, 1, col_b)):
            self.v.append(center + e1 * s + e2 * t)
            self.c.append(col)
            self.uv.append((uv0[0] if s < 0 else uv1[0], uv0[1] if t < 0 else uv1[1]))
        self.f.append((i, i + 1, i + 2, i + 3))
    def build(self, name, mat):
        me = bpy.data.meshes.new(name)
        me.from_pydata([tuple(v) for v in self.v], [], [tuple(f) for f in self.f])
        col = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
        arr = np.zeros(len(self.v) * 4, np.float32)
        for i, c in enumerate(self.c):
            arr[i * 4:i * 4 + 3] = c; arr[i * 4 + 3] = 1.0
        col.data.foreach_set('color', arr.tolist())
        for p in me.polygons:
            p.use_smooth = (name == 'trunk')
        if self.uv:
            uv = me.uv_layers.new(name='UVMap')
            uv.data.foreach_set('uv', [x for pt in self.uv for x in pt])
        me.materials.append(mat)
        ob = bpy.data.objects.new(name, me)
        bpy.context.scene.collection.objects.link(ob)
        return ob

def bez(p0, p1, p2, n):
    """bezier bậc 2, n đoạn — đường cong S dáng đào thế."""
    return [p0 * (1 - t) ** 2 + p1 * 2 * t * (1 - t) + p2 * t * t for t in (i / n for i in range(n + 1))]

# ============================================================================
def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scn = bpy.context.scene
    scn.unit_settings.system = 'METRIC'; scn.unit_settings.scale_length = 1.0
    atlas_png = os.path.join(os.path.dirname(os.path.abspath(OUT)), 'ltp_bloom_atlas.png')
    im, tiles = make_bloom_texture(atlas_png)
    bark, bloom = make_bark(), make_bloom(im)

    # ---- 2 thân cong chéo (đào thế): A nghiêng +X, B nghiêng −X, giao nhau ~z1.3
    def bark_col(t, a):
        g = 0.72 + 0.33 * t                       # gốc tối → ngọn sáng ấm
        return (g * (1.0 + 0.05 * math.sin(a * 6.0 + t * 9.0)),
                g * 0.97 * (1.0 + 0.04 * math.cos(a * 6.0 + t * 7.0)),
                g * 0.92)
    trunk = MeshBuf()
    pA = bez(V3((0.14, -0.06, 0)), V3((0.62, 0.30, 1.55)), V3((0.92, -0.22, 3.15)), 10)
    trunk.tube(pA, 0.155, 0.052, 8, bark_col)
    pB = bez(V3((-0.17, 0.10, 0)), V3((-0.55, -0.28, 1.15)), V3((-0.78, 0.28, 2.55)), 9)
    trunk.tube(pB, 0.115, 0.038, 7, bark_col)
    for k in range(4):                            # 4 củ chồi gốc (flare)
        a = k * math.pi / 2 + 0.4
        d = V3((math.cos(a), math.sin(a), 0))
        g0 = V3((0.14, 0, 0.12)) + d * 0.10
        g1 = g0 + d * 0.34 - V3((0, 0, 0.105))    # đụt xuống ~z0.015
        trunk.tube([g0, (g0 + g1) / 2 - V3((0, 0, 0.04)), g1], 0.075, 0.015, 6, bark_col)

    # ---- tán: 26 anchor vỏ tán xoè phẳng (đào) — THƯA; 4 anchor viền trục
    #       đảm bảo bbox ngang chạm đủ Ø 3,5 (card vươn thêm ~0,3 m ra ngoài)
    anchors = [V3((r * math.cos(a), r * math.sin(a), 3.42 + 0.16 * RNG.random()))
               for r, a in ((1.40, 0.0), (1.40, math.pi / 2), (1.40, math.pi), (1.40, 3 * math.pi / 2))]
    while len(anchors) < 26:
        th = RNG.uniform(0, 6.283)
        rr = min(0.5 + 0.92 * RNG.random() ** 0.65, 1.42)
        z = 3.30 + 1.05 * RNG.random() ** 2 - (0.30 if rr > 1.15 else 0.12 * RNG.random())
        anchors.append(V3((rr * math.cos(th), rr * math.sin(th), z)))
    # ---- cành: 12 cành chính từ thân tới anchor + 6 ngọn nhỏ
    def branch_path(a, b, sag=0.22):
        return bez(a, (a + b) / 2 - V3((0, 0, -sag)), b, 5)
    order = list(range(26)); RNG.shuffle(order)
    tips = order[:12]; smalls = order[12:18]
    for i, ai in enumerate(tips):
        src = pA[min(6 + (i % 5), 10)] if i % 2 == 0 else pB[min(4 + (i % 4), 9)]
        trunk.tube(branch_path(src, anchors[ai]), 0.048, 0.014, 5, bark_col)
    for ai in smalls:
        src = pA[RNG.randint(7, 10)]
        trunk.tube(branch_path(src, anchors[ai], 0.14), 0.026, 0.008, 4, bark_col)

    # ---- foliage: 74 card (60 hoa + 14 lá), mỗi anchor 2–3 card + 6 card đỉnh
    fol = MeshBuf()
    flower_tiles = [i for i, (kind, _) in enumerate(tiles) if kind == 'flower']
    leaf_tiles = [i for i, (kind, _) in enumerate(tiles) if kind == 'leaf']
    slots = []
    for an in anchors:
        slots += [an] * RNG.randint(2, 3)
    while len(slots) < N_CARDS - 6:
        slots.append(RNG.choice(anchors))
    slots = slots[:N_CARDS - 6]
    slots += [V3((RNG.uniform(-0.5, 0.5), RNG.uniform(-0.5, 0.5), RNG.uniform(4.15, 4.45))) for _ in range(6)]
    n_leaf = 0
    for si, pos in enumerate(slots):
        is_leaf = si % 5 == 2                     # ~20% card lá non
        n_leaf += is_leaf
        tid = RNG.choice(leaf_tiles if is_leaf else flower_tiles)
        tx, ty = tid % 4, tid // 4
        inset = 0.055
        uv0 = ((tx + inset) / 4, (ty + inset) / 4)
        uv1 = ((tx + 1 - inset) / 4, (ty + 1 - inset) / 4)
        c = pos + V3((RNG.uniform(-0.22, 0.22), RNG.uniform(-0.22, 0.22), RNG.uniform(-0.16, 0.2)))
        w = RNG.uniform(0.38, 0.56); h = w * RNG.uniform(0.8, 1.0)
        out = V3((c.x, c.y, 0))
        n = (out.normalized() * 0.55 + V3((0, 0, 1)) * 0.75
             + V3((RNG.uniform(-.2, .2), RNG.uniform(-.2, .2), RNG.uniform(-.2, .2)))).normalized()
        e1 = n.cross(V3((0, 0, 1)))
        if e1.length < 1e-3: e1 = n.cross(V3((1, 0, 0)))
        e1 = e1.normalized() * w
        e2 = n.cross(e1).normalized() * h
        # chặn an toàn thẻ bay quá vành tán (chuẩn hoá trục cuối ở dưới sẽ chỉnh đúng)
        rxy = math.hypot(c.x, c.y) + max(abs(e1.x), abs(e1.y)) + max(abs(e2.x), abs(e2.y))
        if rxy > CANOPY_D / 2 + 0.06:
            k = (CANOPY_D / 2 + 0.06) / rxy
            c = V3((c.x * k, c.y * k, c.z)); e1 = e1 * k; e2 = e2 * k
        base_col = CARD_COL_LEAF if is_leaf else CARD_COL_FLW
        tip_col = [min(1.0, x * 1.06) for x in base_col]
        fol.card(c, e1, e2, base_col, tip_col, uv0, uv1)

    # ---- chuẩn hoá trục tán: kéo dãn nhẹ ĐỈNH CARD (không đụng thân) cho bbox
    #      ngang ĐÚNG Ø 3,44 m — bất kể jitter/hướng card (lệch card ≤ ~8 %, vô hình)
    TARGET_R = 1.72
    mx = max(abs(v.x) for v in fol.v) or 1.0
    my = max(abs(v.y) for v in fol.v) or 1.0
    kx, ky = TARGET_R / mx, TARGET_R / my
    for i, v in enumerate(fol.v):
        fol.v[i] = V3((v.x * kx, v.y * ky, v.z))

    ob_t = trunk.build('trunk', bark)
    ob_f = fol.build('foliage', bloom)

    # đáy về đúng z=0 (củ chồi hơi đụt xuống → nhấc cả cây lên chạm đất)
    pts = [ob.matrix_world @ V3(corner) for ob in (ob_t, ob_f) for corner in ob.bound_box]
    dz = -min(p.z for p in pts)
    if abs(dz) > 1e-6:
        for ob in (ob_t, ob_f):
            ob.location.z += dz
        bpy.context.view_layer.update()
        pts = [ob.matrix_world @ V3(corner) for ob in (ob_t, ob_f) for corner in ob.bound_box]

    # đo TRƯỚC export (exporter gọi mesh.validate() chỉnh lưới trong bộ nhớ)
    tris = lambda ob: sum(len(p.vertices) - 2 for p in ob.data.polygons)
    n_tri = tris(ob_t) + tris(ob_f)
    if n_tri > TRI_BUDGET:
        raise SystemExit(f'GEN_FAIL vuot ngan sach: {n_tri} > {TRI_BUDGET}')
    xs = [p.x for p in pts]; ys = [p.y for p in pts]; zs = [p.z for p in pts]
    dims = (max(xs) - min(xs), max(ys) - min(ys), max(zs) - min(zs))
    ok_h = H_LAW[0] <= dims[2] <= H_LAW[1]
    ok_d = all(abs(d - CANOPY_D) / CANOPY_D <= 0.05 for d in dims[:2])
    bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_yup=True)
    print('GEN ' + json.dumps({
        'out': OUT, 'seed': SEED, 'tris': n_tri, 'tris_trunk': tris(ob_t), 'tris_foliage': tris(ob_f),
        'cards': len(slots), 'cards_leaf': n_leaf, 'cards_flower': len(slots) - n_leaf,
        'dims_xyz_m': [round(x, 3) for x in dims], 'bottom_z': round(min(zs), 3),
        'ok_height': ok_h, 'ok_canopy': ok_d,
        'mats': [m.name for m in bpy.data.materials], 'atlas_png': atlas_png,
    }, ensure_ascii=False))

if __name__ == '__main__':
    build()
