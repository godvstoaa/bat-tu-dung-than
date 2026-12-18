# -*- coding: utf-8 -*-
# ============================================================================
#  FLORA CARDS — «flora-cards.glb» + atlas «flora_cards_atlas» 1024×1024 RGBA
#  Thẻ LOD (7–22 m) nướng từ CHÍNH 9 khóm lá thật của gen_flora_blades.py.
#
#  Node (mesh, mét, gốc (0,0,0) = tâm đáy, transform đơn vị, 10 tam giác/khóm):
#    flora_card_lawn    3 thẻ đứng 0.26×0.12 m nghiêng 18° ra ngoài ở 0°/60°/120°
#                       + 2 thẻ nằm chữ thập 0.30×0.30 ở 0.45·H nghiêng 8°
#    flora_card_meadow  đứng 0.42×0.48 · nằm 0.50×0.50
#    flora_card_tall    đứng 0.60×1.10 · nằm 0.70×0.70
#  Thuộc tính đỉnh: POSITION · NORMAL (hầu như hướng lên) · TEXCOORD_0 = toạ độ TRONG Ô 0..1
#    (u = 0 trái → 1 phải, v = 0 mép TRÊN ô → 1 mép DƯỚI ô, qui ước glTF v hướng xuống)
#    · COLOR_0 VEC4 float = (R view 0 = đứng / 1 = nằm, G tỉ lệ cao trong khóm 0..1 = trọng số
#    gió, B 0, A 1).
#
#  ATLAS (origin ảnh = góc trên-trái; c = loài·3 + biến thể, cột = c % 8, dòng = c // 8):
#    nửa trên  (y 0–511)   : hình chiếu ĐỨNG, ô 128×256, 8 cột × 2 dòng (dòng 0 = trên cùng)
#                            uv_atlas = ((cột + u)/8, (dòng + v)/4)
#    nửa dưới  (y 512–1023): hình chiếu NGỬA, ô 128×128, 8 cột × 4 dòng
#                            uv_atlas = ((cột + u)/8, 0.5 + (dòng + v)/8)
#    ⚠ TEXCOORD_0 trong GLB là toạ độ trong ô: engine PHẢI ánh xạ sang ô theo công thức trên
#    (chọn biến thể mỗi instance). Nạp bằng loader thường sẽ thấy cả atlas bóp vào 1 thẻ.
#
#  Nướng: Cycles, film trong suốt, nắng ấm 45° + trời mát (GB.setup_daylight),render vuông
#    pixel 1024 px theo chiều cao rồi trung bình vùng (premultiplied) về ô → ô đứng có texel
#    "dẹt" đúng tỉ lệ thẻ. Màu nhân một hệ số_việc/loài để trung bình (theo độ phủ) của hình
#    chiếu đứng = albedo đo của khóm lá (khớp màu LOD gần/xa).
#  Alpha: độ phủ thật × hệ số đậm (giữ sắc, không blur); RGB được lan ra ≥ 16 px dưới phần
#    trong suốt để mip/alpha-test không viền tối.
#  Vật liệu «flora_card»: alphaMode MASK, alphaCutoff 0.45, doubleSided, atlas WebP nhúng.
#  Đóng gói: đúng pipeline của repo (xem gen_flora_blades.py): meshopt + quantize + WebP.
#
#  Chạy (Blender 5.2 headless):
#    blender -b --python scripts/blender/gen_flora_cards.py -- --out <flora-cards.glb> \
#        --work <thư mục tạm> [--look <thư mục> --context --audit --no-export]
# ============================================================================
import bpy, sys, os, math, json, random, time, argparse, runpy, contextlib, io
import numpy as np
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
if HERE not in sys.path:
    sys.path.insert(0, HERE)
import gen_flora_blades as GB                      # noqa: E402
from gen_flora_blades import SPEC, SPECIES          # noqa: E402

ROOT = GB.ROOT
DEFAULT_OUT = os.path.join(ROOT, 'public', 'models', 'flora-cards.glb')
AT = 1024
SIDE_CW, SIDE_CH = 128, 256
TOP_CW = 128
RY = 1024                                           # chiều cao render hình chiếu đứng (4× ô)
TOP_RES = 512                                       # render hình chiếu ngửa (4× ô)
MAT_CARD = 'flora_card'
COLLECTION = 'flora_cards'
Z_BOTTOM = -0.004                                   # mép dưới thẻ hơi lún vào đất
TILT_UP, TILT_FLAT = 18.0, 8.0
ALPHA_GAIN = {('side', 'lawn'): 1.30, ('side', 'meadow'): 1.25, ('side', 'tall'): 1.20,
              ('top', 'lawn'): 1.40, ('top', 'meadow'): 1.30, ('top', 'tall'): 1.25}
DILATE_PASSES = 16                                  # ≥ 8 px lan màu dưới alpha = 0
UNUSED_RGB = np.array([90, 116, 52], np.float32)    # màu lót ô không dùng (tránh viền tối khi bleed)


def abspath(p):
    return os.path.abspath(p).replace(os.sep, '/')


def cell_rect(view, c):
    """(x, y, w, h) ô trong ảnh, gốc trên-trái."""
    col, row = c % 8, c // 8
    if view == 0:
        return col * SIDE_CW, row * SIDE_CH, SIDE_CW, SIDE_CH
    return col * TOP_CW, AT // 2 + row * TOP_CW, TOP_CW, TOP_CW


# ---------------------------------------------------------------- ảnh & resize
def box_resize(img, h2, w2):
    """Trung bình vùng (area-average) img (h, w, c) → (h2, w2, c) bằng bảng tích lũy,
    nội suy song tuyến tại biên lẻ — chuẩn xác cho bộ lọc hộp với biên phân số."""
    h, w, c = img.shape
    sat = np.zeros((h + 1, w + 1, c), np.float64)
    sat[1:, 1:] = img.astype(np.float64).cumsum(0).cumsum(1)
    ys = np.arange(h2 + 1) * (h / h2)
    xs = np.arange(w2 + 1) * (w / w2)
    Y0f, Y1f = np.repeat(ys[:-1], w2), np.repeat(ys[1:], w2)
    X0f, X1f = np.tile(xs[:-1], h2), np.tile(xs[1:], h2)
    Y0, Y1 = np.floor(Y0f).astype(int), np.floor(Y1f).astype(int)
    X0, X1 = np.floor(X0f).astype(int), np.floor(X1f).astype(int)
    fy0, fx0 = (Y0f - Y0)[:, None], (X0f - X0)[:, None]
    fy1, fx1 = (Y1f - Y1)[:, None], (X1f - X1)[:, None]
    Y1 = np.minimum(Y1, h)
    X1 = np.minimum(X1, w)

    def at(Y, X, fy, fx):
        a = sat[Y, X]
        b = sat[Y, np.minimum(X + 1, w)]
        cc = sat[np.minimum(Y + 1, h), X]
        d = sat[np.minimum(Y + 1, h), np.minimum(X + 1, w)]
        return a * (1 - fy) * (1 - fx) + b * (1 - fy) * fx + cc * fy * (1 - fx) + d * fy * fx
    out = at(Y1, X1, fy1, fx1) - at(Y0, X1, fy0, fx1) - at(Y1, X0, fy1, fx0) + at(Y0, X0, fy0, fx0)
    return (out / ((h / h2) * (w / w2))).reshape(h2, w2, c).astype(np.float32)


def render_premul(scn, path, rx, ry):
    """Render EXR float RGBA (linear, premultiplied) → mảng (ry, rx, 4), hàng 0 = DƯỚI ảnh."""
    scn.render.resolution_x, scn.render.resolution_y = int(rx), int(ry)
    scn.render.filepath = path
    t0 = time.time()
    bpy.ops.render.render(write_still=True)
    img = bpy.data.images.load(path)
    arr = np.empty(rx * ry * 4, np.float32)
    img.pixels.foreach_get(arr)
    mode = img.alpha_mode
    bpy.data.images.remove(img)
    print('RENDER %-34s %5dx%-5d %.1fs (%s)' % (os.path.basename(path), rx, ry, time.time() - t0, GB.DEV[0]))
    return arr.reshape(ry, rx, 4), mode


def dilate(rgb, a, passes=DILATE_PASSES):
    """Lan màu từ pixel có độ phủ ra ngoài `passes` lớp 3×3 (màu gần nặng hơn) → dùng cho
    pixel alpha ≤ 0.015. Trả RGB sRGB 0–255 (H, W, 3)."""
    H, W = a.shape
    src = np.clip(a / 0.30, 0.0, 1.0)
    C = np.pad(rgb * src[..., None], ((1, 1), (1, 1), (0, 0)), mode='edge')
    Wt = np.pad(src, 1, mode='edge')
    for _ in range(passes):
        Cs = np.zeros_like(C)
        Ws = np.zeros_like(Wt)
        for dy in (-1, 0, 1):
            for dx in (-1, 0, 1):
                if dy == 0 and dx == 0:
                    continue
                Cs[1:-1, 1:-1] += C[1 + dy:H + 1 + dy, 1 + dx:W + 1 + dx]
                Ws[1:-1, 1:-1] += Wt[1 + dy:H + 1 + dy, 1 + dx:W + 1 + dx]
        fill = (Wt[1:-1, 1:-1] <= 1e-5) & (Ws[1:-1, 1:-1] > 1e-5)
        C[1:-1, 1:-1] = np.where(fill[..., None], Cs[1:-1, 1:-1], C[1:-1, 1:-1])
        Wt[1:-1, 1:-1] = np.where(fill, Ws[1:-1, 1:-1] * 0.75, Wt[1:-1, 1:-1])
    dil = C[1:-1, 1:-1] / np.maximum(Wt[1:-1, 1:-1], 1e-6)[..., None]
    far = (Wt[1:-1, 1:-1] <= 1e-5)[..., None]        # xa hơn `passes` px: không có màu lan tới
    dil = np.where(far, UNUSED_RGB, dil)             # → lấp màu xanh trung tính, KHÔNG để đen
    return np.where((a > 0.015)[..., None], rgb, dil)


def mip_stats(a):
    """Mô phỏng chuỗi mip (lọc hộp) của 1 ô: (mức, Σα, số texel α≥0.45, tỉ lệ khối giữ được)."""
    out, cur = [], a.astype(np.float64)
    for k in range(5):
        cnt = int((cur >= 0.45).sum())
        cov = float(cur.sum())
        out.append(dict(mip=k, coverage=round(cov, 1), kept=cnt, ratio=round(cnt / max(cov, 1e-6), 2)))
        h, w = cur.shape
        if h < 2 or w < 2:
            break
        cur = cur[:h // 2 * 2, :w // 2 * 2].reshape(h // 2, 2, w // 2, 2).mean((1, 3))
    return out


# ---------------------------------------------------------------- NƯỚNG 18 Ô
def bake_cells(built, work, samples=256):
    """Render 9 khóm × (đứng, ngửa) → dict c → {'side','top'} ô premultiplied linear + số đo."""
    scn = bpy.context.scene
    GB.cycles_setup(scn, samples=samples, denoise=False)
    scn.cycles.adaptive_threshold = 0.01
    scn.render.film_transparent = True
    scn.render.filter_size = 1.2
    scn.render.image_settings.file_format = 'OPEN_EXR'
    scn.render.image_settings.color_depth = '32'
    scn.render.image_settings.color_mode = 'RGBA'
    GB.setup_daylight(scn, sun_elev=45.0, sun_azim=-135.0, sun_strength=2.4, sky=1.3,
                      sky_cols=((0.80, 0.88, 1.00), (0.50, 0.66, 1.00)))   # nắng ấm 45° + trời mát nhạt
    GB.set_look_material(built, True)                 # giả lập tint/dry của engine khi nướng
    bsdf = next(n for n in built['mats'][GB.MAT_LOOK].node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    keep = (bsdf.inputs['Roughness'].default_value, bsdf.inputs['Specular IOR Level'].default_value)
    bsdf.inputs['Roughness'].default_value = 1.0      # nướng THẦN KINH: không phản chiếu — engine
    bsdf.inputs['Specular IOR Level'].default_value = 0.0   # sẽ cộng specular riêng; tránh xám/khét màu
    alb = GB.measure_albedo(built['atlas'], built)
    cells = {}
    for sp in SPECIES:
        card = SPEC[sp]['card']
        for var in SPEC[sp]['variants']:
            c = SPECIES.index(sp) * 3 + var['v']
            nm = 'flora_%s_%d' % (sp, var['v'])
            for o in built['objects'].values():
                o.hide_render = (o.name != nm)
            cells[c] = dict(sp=sp, v=var['v'])
            # ĐỨNG: ảnh phủ đúng [−W/2, W/2] × [Z_BOTTOM, Z_BOTTOM + Hc] (pixel vuông, cao RY)
            rx = int(round(RY * card['w'] / card['h']))
            cam = GB.add_camera(scn, 'cam_side_%d' % c, (0.0, -3.0, Z_BOTTOM + card['h'] / 2),
                                (0.0, 0.0, Z_BOTTOM + card['h'] / 2), 45.0)
            cam.data.type = 'ORTHO'
            cam.data.ortho_scale = card['h']
            scn.camera = cam
            pm, mode = render_premul(scn, abspath(os.path.join(work, 'cell_%02d_side.exr' % c)), rx, RY)
            cells[c]['side'] = box_resize(pm, SIDE_CH, SIDE_CW)
            cells[c]['side_full'] = (rx, RY, mode)
            # NGỬA: ảnh phủ [−F/2, F/2]²
            cam.location = (0.0, 0.0, 3.0)
            cam.rotation_euler = (0.0, 0.0, 0.0)
            cam.data.ortho_scale = card['flat']
            pm, mode = render_premul(scn, abspath(os.path.join(work, 'cell_%02d_top.exr' % c)), TOP_RES, TOP_RES)
            cells[c]['top'] = box_resize(pm, TOP_CW, TOP_CW)
            bpy.data.objects.remove(cam, do_unlink=True)
    for o in built['objects'].values():
        o.hide_render = False
    bsdf.inputs['Roughness'].default_value, bsdf.inputs['Specular IOR Level'].default_value = keep
    GB.set_look_material(built, False)
    # hệ số việc/loài: trung bình (theo độ phủ, linear) hình chiếu đứng = albedo linear của loài
    for sp in SPECIES:
        cs = [cells[SPECIES.index(sp) * 3 + v]['side'] for v in range(3)]
        lit = sum((c[..., :3].sum((0, 1)) for c in cs)) / max(sum(float(c[..., 3].sum()) for c in cs), 1e-9)
        alb_lin = GB.srgb_to_lin(alb['per_species'][sp]['look_srgb'])
        lum = lambda v: float(np.dot(v, [0.2126, 0.7152, 0.0722]))      # noqa: E731
        g = lum(alb_lin) / max(lum(np.array(lit)), 1e-9)
        g = float(np.clip(g, 0.80, 1.25))
        for v in range(3):
            cells[SPECIES.index(sp) * 3 + v]['gain'] = g
            cells[SPECIES.index(sp) * 3 + v]['lit_lin'] = [round(float(x), 4) for x in lit]
            print('GAIN %-7s lit/albedo theo kênh R,G,B = %s' % (sp, [round(float(a) / max(float(b), 1e-9), 3)
                                                                   for a, b in zip(lit, alb_lin)]))
        print('GAIN %-7s lit/albedo(lum) = %.3f → hệ số %.3f' % (sp, 1.0 / g, g))
    return cells, alb


def assemble_atlas(cells, albedo):
    """Ghép 18 ô vào atlas 1024²: RGB sRGB 0–255 (float), alpha 0–1; lan màu; lấp ô trống."""
    rgb = np.tile(UNUSED_RGB, (AT, AT, 1)).astype(np.float32)
    a_at = np.zeros((AT, AT), np.float32)
    stats = {}
    for c, d in cells.items():
        for view, key in ((0, 'side'), (1, 'top')):
            pm = d[key] * d['gain']
            x, y, w, h = cell_rect(view, c)
            sl = (slice(AT - (y + h), AT - y), slice(x, x + w))
            a = np.clip(pm[..., 3], 0.0, 1.0)
            col = pm[..., :3] / np.maximum(a, 1e-4)[..., None]
            rgb[sl] = GB.lin_to_srgb(np.clip(col, 0, 1))
            a_at[sl] = np.clip(a * ALPHA_GAIN[(key, d['sp'])], 0.0, 1.0)
            a_at[sl][a < 0.01] = 0.0
            col_mean = pm[..., :3].sum((0, 1)) / max(float(a.sum()), 1e-6)      # linear, theo độ phủ
            d[key + '_mean_srgb'] = [round(float(v), 1) for v in GB.lin_to_srgb(np.clip(col_mean, 0, 1))]
            d[key + '_mean_lum_ratio_vs_albedo'] = round(
                float(np.dot(col_mean, [0.2126, 0.7152, 0.0722])
                      / max(float(np.dot(GB.srgb_to_lin(albedo['per_species'][d['sp']]['look_srgb']), [0.2126, 0.7152, 0.0722])), 1e-9)), 3)
            d[key + '_coverage'] = round(float((a_at[sl] >= 0.45).mean()), 3)
            d[key + '_mips'] = mip_stats(a_at[sl])
    rgb = dilate(rgb, a_at)
    return np.clip(rgb, 0, 255), a_at


def atlas_to_image(rgb, a, name='flora_cards_atlas'):
    rgba = np.ones((AT, AT, 4), np.float32)
    rgba[..., :3] = np.round(rgb) / 255.0
    rgba[..., 3] = np.round(np.clip(a, 0, 1) * 255.0) / 255.0
    img = bpy.data.images.new(name, AT, AT, alpha=True, float_buffer=False)
    img.pixels.foreach_set(rgba.ravel())
    return img


# ---------------------------------------------------------------- VẬT LIỆU & THẺ
def make_card_mat(img):
    """Principled + Image; alpha qua node Math GREATER_THAN 0.45 → glTF alphaMode MASK 0.45."""
    m = bpy.data.materials.new(MAT_CARD)
    nt = GB._nt(m)
    N, L = nt.nodes, nt.links.new
    bsdf = next(n for n in N if n.type == 'BSDF_PRINCIPLED')
    tex = N.new('ShaderNodeTexImage')
    tex.image = img
    L(tex.outputs['Color'], bsdf.inputs['Base Color'])
    gt = N.new('ShaderNodeMath')
    gt.operation = 'GREATER_THAN'
    gt.inputs[1].default_value = 0.45
    L(tex.outputs['Alpha'], gt.inputs[0])
    L(gt.outputs[0], bsdf.inputs['Alpha'])
    bsdf.inputs['Roughness'].default_value = 0.7
    bsdf.inputs['Metallic'].default_value = 0.0
    m.use_backface_culling = False
    for attr, val in (('surface_render_method', 'DITHERED'), ('blend_method', 'HASH')):
        try:
            setattr(m, attr, val)
        except Exception:                               # noqa: BLE001
            pass
    return m


def build_card_object(sp, mat, c=None):
    """1 object thẻ của loài. c=None → TEXCOORD_0 trong ô (bản export);
    c = 0..8 → UV tuyệt đối ô c (chỉ để render kiểm tra)."""
    card = SPEC[sp]['card']
    W, Hc, F = card['w'], card['h'], card['flat']
    zb = Z_BOTTOM
    tu, tf = math.radians(TILT_UP), math.radians(TILT_FLAT)
    V, UVb, C, Nn, faces = [], [], [], [], []

    def quad(pts, uvs, view, nrm):
        b = len(V)
        for p, (u, vloc) in zip(pts, uvs):             # vloc: 0 = mép TRÊN ô, 1 = mép DƯỚI ô (glTF)
            V.append((p[0], p[1], p[2]))
            if c is None:
                UVb.append((u, 1.0 - vloc))
            else:
                col, row = c % 8, c // 8
                ug, vg = (col + u) / 8.0, ((row + vloc) / 4.0 if view == 0 else 0.5 + (row + vloc) / 8.0)
                UVb.append((ug, 1.0 - vg))             # Blender v hướng lên = 1 − v glTF
            C.append((float(view), float(min(max(p[2] / Hc, 0.0), 1.0)), 0.0, 1.0))
            Nn.append(nrm)
        faces.append((b, b + 1, b + 2, b + 3))

    for phi_deg in (0.0, 60.0, 120.0):                 # 3 thẻ đứng: nghiêng 18° ra ngoài
        phi = math.radians(phi_deg)
        e = Vector((math.cos(phi), math.sin(phi), 0.0))
        sv = Vector((math.sin(phi), -math.cos(phi), 0.0))
        bl = sv * (W / 2) + Vector((0.0, 0.0, zb))     # mép +sv = bên trái người đứng ngoài
        br = -sv * (W / 2) + Vector((0.0, 0.0, zb))
        up = e * (Hc * math.sin(tu)) + Vector((0.0, 0.0, Hc * math.cos(tu)))
        nrm = tuple((Vector((0.0, 0.0, 1.0)) + e * 0.22).normalized())       # "hầu như hướng lên"
        quad([bl + up, bl, br, br + up], [(0, 0), (0, 1), (1, 1), (1, 0)], 0, nrm)
    zf = 0.45 * Hc                                     # 2 thẻ nằm chữ thập, nghiêng 8°
    f2 = F / 2
    for k in (0, 1):
        pts, uvs = [], []
        for (lx, ly), (u, vloc) in zip(((f2, f2), (-f2, f2), (-f2, -f2), (f2, -f2)),
                                       ((1, 0), (0, 0), (0, 1), (1, 1))):
            if k == 0:                                 # A: nằm trong mặt phẳng xy, nghiêng 8° quanh x
                p = Vector((lx, ly, zf + ly * math.sin(tf)))
            else:                                      # B: quay 90° quanh z, nghiêng −8° quanh y
                p = Vector((-ly, lx, zf - lx * math.sin(tf)))
            pts.append(p)
            uvs.append((u, vloc))
        quad(pts, uvs, 1, (0.0, 0.0, 1.0))
    me = bpy.data.meshes.new('flora_card_%s' % sp if c is None else 'flora_card_%s_abs%d' % (sp, c))
    me.from_pydata(V, [], faces)
    me.validate()
    me.update()
    uvl = me.uv_layers.new(name='UVMap')
    li = 0
    for p in me.polygons:
        p.use_smooth = True
        for _ in range(p.loop_total):
            uvl.data[li].uv = UVb[li]
            li += 1
    me.materials.append(mat)
    ca = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
    ca.data.foreach_set('color', np.ascontiguousarray(np.array(C, np.float32)).ravel())
    me.color_attributes.active_color_index = 0
    try:
        me.color_attributes.render_color_index = 0
    except Exception:                                   # noqa: BLE001
        pass
    me.normals_split_custom_set_from_vertices(Nn)
    ob = bpy.data.objects.new(me.name, me)
    if c is None:
        ob['flora'] = {'kind': 'card', 'species': sp, 'cells': [SPECIES.index(sp) * 3 + v for v in range(3)],
                       'upright': [W, Hc], 'flat': F}
    return ob


def export_cards(objs, out_path, work, webp_q=92):
    work, out_path = abspath(work), abspath(out_path)
    os.makedirs(work, exist_ok=True)
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    raw = os.path.join(work, 'flora-cards.raw.glb')
    bpy.ops.object.select_all(action='DESELECT')
    for ob in objs:
        ob.select_set(True)
    kw = dict(filepath=raw, export_format='GLB', export_yup=True, export_extras=True, export_animations=False,
              export_apply=False, export_vertex_color='ACTIVE', export_all_vertex_colors=False, use_selection=True,
              export_image_format='AUTO', export_tangents=False, export_normals=True, export_texcoords=True,
              export_materials='EXPORT', export_cameras=False, export_lights=False)
    have = bpy.ops.export_scene.gltf.get_rna_type().properties.keys()
    bpy.ops.export_scene.gltf(**{k: v for k, v in kw.items() if k in have})
    exp = os.path.join(work, 'expect')
    os.makedirs(exp, exist_ok=True)
    for ob in objs:                                    # mảng gốc để đối chiếu sau khi nén (trục glTF)
        me = ob.data
        V = np.array([ob.matrix_world @ v.co for v in me.vertices], np.float32)
        np.ascontiguousarray(np.stack([V[:, 0], V[:, 2], -V[:, 1]], 1)).tofile(os.path.join(exp, ob.name + '.pos.f32'))
        ca = me.color_attributes['Col']
        col = np.empty(len(me.vertices) * 4, np.float32)
        ca.data.foreach_get('color', col)
        np.ascontiguousarray(col).tofile(os.path.join(exp, ob.name + '.col.f32'))
        uv = np.array([l.uv for l in me.uv_layers[0].data], np.float32)
        np.ascontiguousarray(uv * np.array([1, -1], np.float32) + np.array([0, 1], np.float32)).tofile(
            os.path.join(exp, ob.name + '.uv.f32'))
    res = GB.run_node(GB.PACK_JS, dict(FLORA_IN=raw, FLORA_OUT=out_path, FLORA_WEBP_Q=str(webp_q), FLORA_ALPHA='1'))
    rep = None
    for line in (res.stdout or '').splitlines():
        if line.startswith('PACK_JSON '):
            rep = json.loads(line[len('PACK_JSON '):])
    if res.returncode != 0 or rep is None:
        print(res.stdout)
        print(res.stderr)
        raise RuntimeError('đóng gói flora-cards.glb thất bại (mã %s)' % res.returncode)
    with open(os.path.join(work, 'pack_report.json'), 'w', encoding='utf-8') as f:
        json.dump(rep, f, ensure_ascii=False, indent=1)
    return raw, rep


# ---------------------------------------------------------------- LOOK & NGỮ CẢNH
def stage_look_cards(skill, out_dir, samples=96, tag='look'):
    """Bảng nhìn thẻ bằng đúng blender_look.py của skill (front, side, 3/4, top) + game 10 m."""
    out_dir = abspath(out_dir)
    os.makedirs(out_dir, exist_ok=True)
    GB.cycles_setup(bpy.context.scene, samples=samples)
    ref = GB.make_scale_ref(1.75)
    ref.location = (1.1, 0.0, 0.0)
    look = runpy.run_path(os.path.join(skill, 'scripts', 'blender_look.py'))['look']
    GB.patch_look_gpu(look)
    views = look.__globals__['VIEWS']
    sheets = []
    try:
        for sp in SPECIES:
            nm = 'flora_card_%s' % sp
            sheets.append(look(target=nm, out_dir=out_dir, views='front,side,three_quarter,top',
                               modes='textured,clay,silhouette', res=480, engine='cycles', samples=samples,
                               prefix='%s_card_%s' % (tag, sp))['sheet'])
            views['game'] = (30, 30)
            sheets.append(look(target=nm + ',' + GB.REF_NAME, out_dir=out_dir, views='game',
                               modes='textured,clay,silhouette', res=480, engine='cycles', samples=samples,
                               game_distance=10.0, prefix='%s_cardgame_%s' % (tag, sp))['sheet'])
    finally:
        bpy.data.objects.remove(ref, do_unlink=True)
    return sheets


def stage_context_cards(abs_objs, out_dir, tag='context_cards', res=(1600, 900), samples=192,
                        grounds=('turf', 'soil'), cams_wanted=None):
    """Cùng rải, cùng camera với cảnh ngữ cảnh của lá thật (cùng hạt giống) — chỉ thẻ."""
    scn = bpy.context.scene
    for o in bpy.data.objects:
        if o.name.startswith('flora_lawn_') or o.name.startswith('flora_meadow_') or o.name.startswith('flora_tall_'):
            o.hide_render = True                        # ẩn khóm lá thật trong cảnh thẻ
    instancer = lambda sp, v: abs_objs[(sp, v)]          # noqa: E731
    return GB.stage_context(None, out_dir, tag=tag, instancer=instancer, res=res, samples=samples,
                            grounds=grounds, cams_wanted=cams_wanted, lawn_prefix='flora_card_lawn')


# ---------------------------------------------------------------- CLI
def parse_args():
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    ap = argparse.ArgumentParser(description='flora-cards.glb — thẻ LOD nướng từ khóm lá thật')
    ap.add_argument('--out', default=DEFAULT_OUT)
    ap.add_argument('--work', default=os.path.join(GB.TEMP_DEFAULT, 'cards'))
    ap.add_argument('--look', default=None, help='thư mục xuất ảnh bằng chứng')
    ap.add_argument('--round', default='0')
    ap.add_argument('--context', action='store_true')
    ap.add_argument('--audit', action='store_true')
    ap.add_argument('--no-export', action='store_true')
    ap.add_argument('--reuse-atlas', default=None, help='PNG atlas đã nướng: bỏ bước nướng, chỉ dựng thẻ + ảnh')
    ap.add_argument('--context-only', action='store_true', help='bỏ bảng nhìn thẻ')
    ap.add_argument('--samples', type=int, default=256)
    ap.add_argument('--res', type=int, default=1600)
    ap.add_argument('--skill', default=GB.DEFAULT_SKILL)
    return ap.parse_args(argv)


def main():
    a = parse_args()
    a.out, a.work, a.look, a.skill = (abspath(x) if x else x for x in (a.out, a.work, a.look, a.skill))
    t0 = time.time()
    os.makedirs(a.work, exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scn = bpy.context.scene
    scn.unit_settings.system = 'METRIC'
    scn.unit_settings.scale_length = 1.0
    built = GB.build_all()                              # 9 khóm lá thật (đúng asset đã nghiệm thu)
    out_dir = os.path.join(a.look, 'r%s' % a.round) if a.look else None
    if a.reuse_atlas:                                   # dùng lại atlas đã nướng: chỉ dựng thẻ + ảnh
        a.reuse_atlas = abspath(a.reuse_atlas)
        img = bpy.data.images.load(a.reuse_atlas)
        img.name = 'flora_cards_atlas'
        with open(os.path.join(os.path.dirname(a.reuse_atlas), 'atlas_manifest.json'), encoding='utf-8') as f:
            manifest = json.load(f)
    else:
        cells, alb = bake_cells(built, a.work, samples=a.samples)
        rgb, alpha = assemble_atlas(cells, alb)
        img = atlas_to_image(rgb, alpha)
        manifest = dict(
            atlas=dict(size=AT, image='flora_cards_atlas (WebP RGBA, nhúng trong GLB)', origin='top-left',
                       side=dict(rect='y 0–511', cell=[SIDE_CW, SIDE_CH], cols=8, rows=2,
                                 uv='u = (col + u_local)/8 ; v = (row + v_local)/4'),
                       top=dict(rect='y 512–1023', cell=[TOP_CW, TOP_CW], cols=8, rows=4,
                                uv='u = (col + u_local)/8 ; v = 1/2 + (row + v_local)/8'),
                       cell='c = species*3 + variant (lawn 0–2, meadow 3–5, tall 6–8); col = c % 8; row = c // 8',
                       texcoord0='TRONG Ô 0..1: (0,0) = góc trên-trái ô, v tăng xuống',
                       alpha_gain={('%s_%s' % k): v for k, v in ALPHA_GAIN.items()}, dilate_px=DILATE_PASSES),
            albedo_blades=alb['per_species'], cells={})
        for c, d in cells.items():
            manifest['cells'][c] = dict(species=d['sp'], variant=d['v'], gain=round(d['gain'], 4), lit_lin=d['lit_lin'],
                                        side_rect=cell_rect(0, c), top_rect=cell_rect(1, c),
                                        side_mean_srgb=d['side_mean_srgb'], top_mean_srgb=d['top_mean_srgb'],
                                        side_lum_vs_albedo=d['side_mean_lum_ratio_vs_albedo'],
                                        top_lum_vs_albedo=d['top_mean_lum_ratio_vs_albedo'],
                                        side_coverage=d['side_coverage'], top_coverage=d['top_coverage'],
                                        side_mips=d['side_mips'], top_mips=d['top_mips'])
            print('CELL c=%d %-7s v%d gain=%.3f side_mean=%s cov=%.3f mip[0..3]=%s | top_mean=%s cov=%.3f' % (
                c, d['sp'], d['v'], d['gain'], d['side_mean_srgb'], d['side_coverage'],
                [(m['mip'], m['ratio']) for m in d['side_mips'][:4]], d['top_mean_srgb'], d['top_coverage']))
        with open(os.path.join(a.work, 'atlas_manifest.json'), 'w', encoding='utf-8') as f:
            json.dump(manifest, f, ensure_ascii=False, indent=1)
        if out_dir:
            os.makedirs(out_dir, exist_ok=True)
            GB.save_png(np.dstack([rgb, alpha * 255.0]), os.path.join(out_dir, 'flora_cards_atlas.png'))
            with open(os.path.join(out_dir, 'atlas_manifest.json'), 'w', encoding='utf-8') as f:
                json.dump(manifest, f, ensure_ascii=False, indent=1)
    mat = make_card_mat(img)
    col = bpy.data.collections.new(COLLECTION)
    scn.collection.children.link(col)
    objs = []
    for sp in SPECIES:
        ob = build_card_object(sp, mat, c=None)
        col.objects.link(ob)
        objs.append(ob)
    if not a.no_export:
        raw, rep = export_cards(objs, a.out, a.work)
        print('PACK → %s (%d B; raw %d B) | %s' % (a.out, rep['bytes'], os.path.getsize(raw), rep['extensions']))
        for d in rep['decode']:
            print('PACK node %-18s tris=%s attrs=%s' % (d['node'], [p['tris'] for p in d['prims']],
                                                        {k: v for k, v in d['prims'][0]['attrs'].items()}))
        print('PACK mats %s | textures %s' % (rep['materials'], rep['textures']))
    if a.look:
        os.makedirs(out_dir, exist_ok=True)
        abs_objs = {}
        for sp in SPECIES:
            for v in range(3):
                ob = build_card_object(sp, mat, c=SPECIES.index(sp) * 3 + v)
                scn.collection.objects.link(ob)
                ob.hide_render = True
                abs_objs[(sp, v)] = ob
        if not a.context_only:
            GB.cycles_setup(scn, samples=max(48, a.samples // 2))
            sheets = stage_look_cards(a.skill, out_dir, samples=max(48, a.samples // 2))
            print('LOOK %d bảng thẻ → %s' % (len(sheets), out_dir))
        if a.context:
            GB.setup_daylight(scn)
            GB.cycles_setup(scn, samples=a.samples)
            scn.cycles.transparent_max_bounces = 384   # nhiều thẻ chồng nhau: hết bước xuyên qua → Cycles trả ĐEN
            n, nr = stage_context_cards(abs_objs, out_dir, res=(a.res, int(a.res * 9 / 16)), samples=a.samples)
            print('CONTEXT(cards) %d object, %d ảnh' % (n, nr))
    if a.audit:
        buf = io.StringIO()
        with contextlib.redirect_stdout(buf):
            audit = runpy.run_path(os.path.join(a.skill, 'scripts', 'blender_audit.py'))['audit']
            rep = audit(target=COLLECTION)
        text = buf.getvalue()
        d = out_dir or a.work
        with open(os.path.join(d, 'blender_audit_cards.txt'), 'w', encoding='utf-8') as f:
            f.write(text)
        print('\n'.join(ln for ln in text.splitlines() if not ln.startswith('AUDIT_JSON')))
    print('FLORA_CARDS_DONE %.1fs' % (time.time() - t0))


if __name__ == '__main__':
    main()
