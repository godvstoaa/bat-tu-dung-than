# -*- coding: utf-8 -*-
# ============================================================================
#  CHIM ÉN / SẺ / BỒ CÂU «lib_bird_swallow» — thân thoi 12 cm + 2 CÁNH MESH
#  RỜI, mỗi cánh ORIGIN (0,0,0) ĐÚNG KHỚP VAI (node translation = điểm vai,
#  mesh local dựng quanh gốc) — game xoay node X ±40° quanh origin để vỗ,
#  hoặc flap trong shader: transformed.y += sin(uT*9+aPh)*abs(position.x)*0.55
#  (aPh InstancedBufferAttribute — phần code game, CPU chỉ compose N ma trận
#  như đèn trời render3d.js:1330-1337 MT4.compose→setMatrixAt; hạc Thiên Bàn
#  tương tự heaven3d.js:192 sc.set(1.6, 1.6+fl, 1.6) — KHÔNG asset mới).
#  Cấu trúc (mỗi mesh một node, buildInstanced assets.js:316-345 nhân từng
#  mesh kèm matrixWorld nên 3 node giữ đúng tương quan vị trí):
#    bird_body   52 tri = thoi 6 cạnh × 5 vòng = 48 tri (đầu+mỏ tí hon cones
#                đầu trước) + đuôi én chạc 6 cm 2 tri + mắt chấm đen 2 tri
#    bird_wing_l / bird_wing_r  12 tri/con = lưới 4 trạm sải × 3 dải dây
#                cung, dài 14 cm, cong lườn buồm (dân LE vồng, TE hạ nhẹ)
#  Sải cánh 0,30 m = 2 × (điểm vai 0,010 + cánh 0,140) · thân dài 0,12 m,
#  đuôi nhô tới 0,118 → chiều sâu 0,178 m. Gốc (0,0,0) ĐÁY-tâm, mét,
#  mũi hướng -Y Blender → +Z glTF (yup). Kích thước NamedShape của flock.
#  3 BIẾN THỂ MÀU = 3 material slot tên plumage* (alpha MASK kiểu card 2 mặt
#  cho cánh — Blender surface_render_method DITHERED):
#    plumage      #2a2622 én xám-thẫm — lưng/đầu/đuôi/mặt trên cánh (mặc định)
#    plumage.001  #8a5a3a sẻ nâu đỏ — HỌNG/ngực trước (én họng hạt dẻ)
#    plumage.002  #d8d5cc bồ câu trắng đục — BỤNG/dưới đuôi (én bụng sáng)
#    eye          #0a0a0a mắt chấm đen 2 tri
#  Vertex color COLOR_0 nhân lên base (lưng tối 0,86 · bụng 1,0 · mỏ ấm).
#  Chạy: blender -b --python scripts/blender/gen_lib_bird_swallow.py -- \
#           --out <file.glb>
# ============================================================================
import bpy, sys, math, json

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
def aget(k, d=None): return argv[argv.index(k) + 1] if k in argv else d
OUT = aget('--out', 'lib_bird_swallow.glb')

bpy.ops.wm.read_factory_settings(use_empty=True)
scn = bpy.context.scene
scn.unit_settings.system = 'METRIC'; scn.unit_settings.scale_length = 1.0

# ---------------------------------------------------------------- kích thước
AXIS_Z = 0.0245          # trục thân cao 2,45 cm → đáy bụng chạm z=0
RX = 0.82                # thân dẹt ngang (chim bé hẹp)
RINGS = [(-0.060, 0.0015),   # mỏ tí hon (nón hội tụ)
         (-0.044, 0.0165),   # đầu (mắt quanh vòng này)
         (-0.018, 0.0245),   # ngực/vai rộng nhất
         (+0.016, 0.0235),   # bụng
         (+0.060, 0.0020)]   # hâu môn thon vào đuôi
HEX = [k * math.radians(60) for k in range(6)]
SHOULDER = (0.010, 0.002, 0.034)   # điểm vai thế giới (cánh phải)
WING_L = 0.140                      # dài cánh 14 cm — sải 2*(0.010+0.140)=0.30 m
WING_X = [0.0, 0.0467, 0.0933, 0.140]

def srgb(h): return tuple(
    (lambda c: c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4)
    (min(max(int(h[i:i + 2], 16) / 255.0, 0.0), 1.0)) for i in (0, 2, 4))

def mk_mat(name, hexcol, rough=0.85, metal=0.0, mask=False, double=True):
    m = bpy.data.materials.new(name); m.use_nodes = True
    m.use_backface_culling = not double          # False → glTF doubleSided
    nt = m.node_tree
    bs = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    # Base Color = RGB × COLOR_0 ('Col') — Blender 5.2 exporter chỉ xuất
    # vertex color khi nó nằm trong node tree; pattern Multiply này được
    # exporter nhận diện → baseColorFactor = hex + COLOR_0 nhân lên.
    rgb = nt.nodes.new('ShaderNodeRGB')
    rgb.outputs[0].default_value = (*srgb(hexcol), 1.0)
    vc = nt.nodes.new('ShaderNodeVertexColor'); vc.layer_name = 'Col'
    mul = nt.nodes.new('ShaderNodeMix')            # node Mix mới (4.x+)
    mul.data_type = 'RGBA'; mul.blend_type = 'MULTIPLY'
    mul.inputs['Factor'].default_value = 1.0
    ins = [s for s in mul.inputs if s.type == 'RGBA']   # [A, B]
    outs = [s for s in mul.outputs if s.type == 'RGBA'] # [Result]
    nt.links.new(vc.outputs['Color'], ins[0])
    nt.links.new(rgb.outputs[0], ins[1])
    nt.links.new(outs[0], bs.inputs['Base Color'])
    bs.inputs['Roughness'].default_value = rough
    bs.inputs['Metallic'].default_value = metal
    if mask:                                     # card cánh: alphaMode MASK
        # Blender 5.2 exporter KHÔNG đọc blend_method — MASK đến từ node-setup
        # «Alpha Clip» (search_node_tree.py:585 detect_alpha_clip). Chuỗi hằng
        # số bị get_constant fold thành 1 → OPAQUE, nên.inputs[0] phải PHI hằng
        # số: lấy kênh R của vertex color 'Col' (bảng màu cánh 0,82..1,0 luôn
        # > cutoff 0,5 → card vẽ đặc) → Math GREATER_THAN(vc.R, 0,5) → Alpha.
        gt = nt.nodes.new('ShaderNodeMath')
        gt.operation = 'GREATER_THAN'
        sep = nt.nodes.new('ShaderNodeSeparateColor'); sep.mode = 'RGB'
        nt.links.new(vc.outputs['Color'], sep.inputs['Color'])
        nt.links.new(sep.outputs[0], gt.inputs[0])  # Red
        gt.inputs[1].default_value = 0.5            # ngưỡng cắt
        nt.links.new(gt.outputs[0], bs.inputs['Alpha'])
        try: m.surface_render_method = 'DITHERED'   # xem trước EEVEE kiểu hash
        except Exception:
            try: m.blend_method = 'HASHED'
            except Exception: pass
    return m

# 3 slot plumage = 3 biến thể màu (đặt tên trùng "plumage", Blender tự đuôi .001/.002)
M_PLUM = mk_mat('plumage',      '2a2622', rough=0.85, mask=True)
M_SPAR = mk_mat('plumage',      '8a5a3a', rough=0.85, mask=True)   # → plumage.001
M_PIGE = mk_mat('plumage',      'd8d5cc', rough=0.80, mask=True)   # → plumage.002
M_EYE  = mk_mat('eye',          '0a0a0a', rough=0.30, mask=False, double=True)

# ---------------------------------------------------------------- THÂN (1 mesh)
V, F, FM, FS = [], [], [], []          # đỉnh / mặt / material_index / smooth
def v(p): V.append(p); return len(V) - 1

def ring_pts(y, r):
    return [(r * RX * math.cos(a), y, AXIS_Z + r * math.sin(a)) for a in HEX]

tube = [ [v(p) for p in ring_pts(y, r)] for y, r in RINGS ]
# 4 dải × 6 cạnh = 24 quad = 48 tri; slot: mặt trên → plumage, dưới-y<0 → họng
# #8a5a3a, dưới-y≥0 → bụng #d8d5cc
for i in range(4):
    y0, y1 = RINGS[i][0], RINGS[i + 1][0]
    cy = (y0 + y1) / 2
    for k in range(6):
        n = (k + 1) % 6
        up = math.sin(math.radians(k * 60 + 30)) > 0
        slot = 0 if up else (1 if cy < 0 else 2)
        a, b, c, d = tube[i][k], tube[i][n], tube[i + 1][n], tube[i + 1][k]
        F.append((a, b, c, d)); FM.append(slot); FS.append(True)

# đuôi én chạc 6 cm — 2 tam giác dài nhọn from hậu môn y0,0565 → 0,118
for sx in (-1, 1):
    a = v((sx * 0.0005, 0.0565, 0.0285))
    b = v((sx * 0.0058, 0.0585, 0.0255))
    c = v((sx * 0.0235, 0.1180, 0.0280))
    F.append((a, b, c)); FM.append(0); FS.append(False)

# mắt chấm đen 2 tri — nổi 6% bán kính khỏi mặt đầu, quanh vòng y=-0,044
for sx in (-1, 1):
    cx, cy, cz = sx * 0.0118, -0.0435, 0.0349
    F.append((v((cx - sx * 0.0018, cy - 0.0011, cz - 0.0007)),
              v((cx + sx * 0.0018, cy - 0.0011, cz - 0.0007)),
              v((cx,            cy + 0.0019, cz + 0.0012))))
    FM.append(3); FS.append(False)

def build_mesh(name, verts, faces, fmat, fsm, mats, colors):
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    me.validate(); me.update()
    for m in mats: me.materials.append(m)
    for i, p in enumerate(me.polygons):
        p.material_index = fmat[i]; p.use_smooth = fsm[i]
    attr = me.attributes.new('Col', 'FLOAT_COLOR', 'POINT')
    attr.data.foreach_set('color', [c for vert in colors for c in vert])
    try: me.attributes.active_color_name = 'Col'
    except Exception: pass
    me.update()
    obj = bpy.data.objects.new(name, me)
    scn.collection.objects.link(obj)
    return obj, me

# vertex color thân: lưng tối · họng ấm · bụng sáng · mỏ nâu ấm · đuôi/mắt tối
# (thứ tự đỉnh: 30 ống thân → 6 đuôi chạc → 6 mắt — khớp thứ tự v() phía trên)
body_col = []
for p in V[:30]:
    y, z = p[1], p[2]
    if y <= -0.052:   body_col.append((0.92, 0.74, 0.52, 1.0))   # mỏ
    elif y > 0.050:   body_col.append((0.70, 0.68, 0.66, 1.0))   # đuôi/hậu môn
    elif z < AXIS_Z - 0.006:
        body_col.append((1.00, 0.97, 0.90, 1.0) if y < 0
                        else (1.00, 1.00, 1.00, 1.0))            # họng/bụng
    elif z > AXIS_Z + 0.006:
        body_col.append((0.86, 0.84, 0.82, 1.0))                 # lưng/đầu
    else:
        body_col.append((0.94, 0.93, 0.90, 1.0))                 # hông
for _ in range(6): body_col.append((0.55, 0.52, 0.50, 1.0))      # đuôi chạc
for _ in range(6): body_col.append((0.0, 0.0, 0.0, 1.0))         # mắt
assert len(body_col) == len(V) == 42, f'mismatch colors {len(body_col)} vs verts {len(V)}'

body_obj, body_me = build_mesh('bird_body', V, F, FM, FS,
                               [M_PLUM, M_SPAR, M_PIGE, M_EYE], body_col)

# ------------------------------------------------------- CÁNH (2 mesh rời)
def wing_geo():
    """Lưới 4 trạm × 3 dải (LE/MID/TE) = 6 quad = 12 tri, local quanh (0,0,0)
    = GỐC ĐÚNG ĐIỂM VAI. LE vồng buồm + ve về đuôi, TE hạ nhẹ, đầu cánh nhọn."""
    rows = []
    for x in WING_X:
        t = x / WING_L
        y_le = -0.030 + 0.050 * t * t
        y_te = +0.028 + 0.016 * t
        z_le = +0.0042 * math.sin(0.9 * math.pi * t)
        z_te = -0.0020 * math.sin(math.pi * t)
        rows.append([(x, y_le, z_le),
                     (x, (y_le + y_te) / 2, (z_le + z_te) / 2 + 0.0008),
                     (x, y_te, z_te)])
    vv, ff = [], []
    for r in rows:
        vv.extend([v2 for v2 in r])
    W = 3
    for i in range(3):                        # 3 trạm khoảng
        for j in range(2):                    # LE-MID, MID-TE
            a = i * W + j; b = i * W + j + 1
            c = (i + 1) * W + j + 1; d = (i + 1) * W + j
            ff.append((a, b, c, d))
    return vv, ff

for nm, sx in (('bird_wing_r', 1), ('bird_wing_l', -1)):
    V, F = [], []
    vv, ff = wing_geo()
    for p in vv: V.append((sx * p[0], p[1], p[2]))   # cánh trái = đối xứng x
    for f in ff: F.append(f)
    cols = []
    for p in V:
        t = min(max(p[0] / WING_L, 0.0), 1.0)
        cols.append((1.0 - 0.18 * t, 0.98 - 0.18 * t, 0.95 - 0.17 * t, 1.0))
    o, m = build_mesh(nm, V, F, [0] * len(F), [True] * len(F), [M_PLUM], cols)
    o.location = (sx * SHOULDER[0], SHOULDER[1], SHOULDER[2])  # node = điểm vai

# đáy bbox = 0 ('gốc (0,0,0) ĐÁY'): lục giác có min z = AXIS − r·sin60 = 0,0033
# → hạ thân & điểm treo cánh xuống đúng chạm 0 (mesh cánh giữ nguyên quanh gốc)
dz = min(vv.co.z for vv in body_me.vertices)
for vv in body_me.vertices: vv.co.z -= dz
for o in scn.collection.objects:
    if o.name.startswith('bird_wing'): o.location.z -= dz

# ------------------------------------------------------------- report + xuất
def tri_of(o): return sum(len(p.vertices) - 2 for p in o.data.polygons)
report = {'out': OUT, 'tris': {}, 'origin_local_bbox': {}, 'world': {}}
for o in (body_obj,) + tuple(scn.collection.objects):
    if o.name not in ('bird_body', 'bird_wing_l', 'bird_wing_r'): continue
    report['tris'][o.name] = tri_of(o)
    vs = [v3.co for v3 in o.data.vertices]
    report['origin_local_bbox'][o.name] = [
        [round(min(c[i] for c in vs), 4) for i in range(3)],
        [round(max(c[i] for c in vs), 4) for i in range(3)]]
    report['world'][o.name] = [round(c, 4) for c in o.location]
report['tris_total'] = sum(report['tris'].values())

# preview 2 góc soi winding/màu (workbench, bật backface culling màu)
prevs = []
try:
    scn.render.engine = 'BLENDER_WORKBENCH'
    scn.display.shading.color_type = 'MATERIAL'
    try: scn.display.shading.show_backface_culling = True
    except Exception: pass
    scn.render.resolution_x = 900; scn.render.resolution_y = 600
    from mathutils import Vector
    import os
    for tag, loc, lens, tgt in (('prev45', (0.34, -0.38, 0.26), 62, (0, 0, 0.03)),
                                ('prevtop', (0.05, -0.30, 0.55), 50, (0, 0.01, 0.02))):
        cd = bpy.data.cameras.new('c'); cam = bpy.data.objects.new('c', cd)
        cam.location = loc
        d = Vector(tgt) - Vector(loc)
        cam.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
        cam.data.lens = lens
        scn.collection.objects.link(cam); scn.camera = cam
        scn.render.filepath = os.path.join(
            os.path.dirname(os.path.abspath(OUT)), f'lib_bird_swallow_{tag}.png')
        bpy.ops.render.render(write_still=True)
        prevs.append(scn.render.filepath)
        bpy.data.objects.remove(cam, do_unlink=True); bpy.data.cameras.remove(cd)
except Exception as e:
    prevs = [f'preview_error: {e}']
report['preview'] = prevs

try:
    bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_yup=True)
except TypeError:
    bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB')

report['mats'] = [m.name for m in (M_PLUM, M_SPAR, M_PIGE, M_EYE)]
report['dims'] = {'span_x_m': 0.300, 'body_len_m': 0.120, 'depth_m': 0.178,
                  'wing_local_len_m': WING_L}
print('BIRD_REPORT ' + json.dumps(report, ensure_ascii=False))
