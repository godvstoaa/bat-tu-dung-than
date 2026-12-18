# ============================================================================
#  BLENDER: model Meshy nặng (~80k tam giác) → bản nhẹ nướng lại (docs/DOHOA-MANIFEST.md §3)
#    giảm lưới (decimate) → trải UV mới → nướng MÀU + PHÁP TUYẾN từ bản gốc sang bản nhẹ
#    (selected-to-active) → nướng AO lên chính bản nhẹ, nhân vào màu → xuất GLB.
#  Chạy:  blender -b -P scripts/blender/bake-lod.py -- <src.glb> <out.glb> <số tam giác> [texture px] [ao 0..1]
#  In một dòng JSON kết quả (BAKE {...}) để script Node đọc.
# ============================================================================
import bpy, sys, json, time, math
import numpy as np
from mathutils import Vector

argv = sys.argv[sys.argv.index('--') + 1:]
SRC, OUT, TARGET = argv[0], argv[1], int(argv[2])
TEX = int(argv[3]) if len(argv) > 3 else 1024
AO_K = float(argv[4]) if len(argv) > 4 else 0.55
VOX = float(argv[5]) if len(argv) > 5 else 0.0035  # cỡ voxel / cỡ model
MODE = argv[6] if len(argv) > 6 else 'auto'  # auto | voxel | collapse
FORCE_VOX = MODE == 'voxel'  # bỏ qua nhánh collapse (lưới bị xé thành mảnh vụn — bq_apothecary, bq_yamen)
t0 = time.time()

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SRC)
sc = bpy.context.scene
meshes = [o for o in sc.objects if o.type == 'MESH']
# bỏ cha (giữ biến đổi) rồi áp biến đổi → mọi lưới ở toạ độ thế giới, gộp làm một
for o in sc.objects: o.select_set(o.type == 'MESH')
bpy.context.view_layer.objects.active = meshes[0]
bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM')
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
if len(meshes) > 1: bpy.ops.object.join()
hi = bpy.context.view_layer.objects.active; hi.name = 'hi'
for o in list(sc.objects):
    if o.type != 'MESH': bpy.data.objects.remove(o)
tri_hi = sum(len(p.vertices) - 2 for p in hi.data.polygons)
bb = [hi.matrix_world @ Vector(c) for c in hi.bound_box]
size = max((max(v[i] for v in bb) - min(v[i] for v in bb)) for i in range(3))

# --- VÁ ALPHA (cánh hoa card alpha-test, vd lib_flower_meadow): nướng GIỮ kênh alpha.
#    Phát hiện vật liệu alpha-test theo đúng cách exporter 5.2 đọc: texture alpha nối
#    qua node Math GREATER_THAN vào socket Alpha (hoặc thẳng texture alpha). Không có
#    alpha → mọi thứ chạy y như cũ (JPEG, không kênh alpha).
def _alpha_tex(ms):
    if not ms or not ms.use_nodes: return None
    b2 = ms.node_tree.nodes.get('Principled BSDF')
    if b2 is None: return None
    inp = b2.inputs['Alpha']
    if not inp.is_linked: return None

    def walk(node, depth):
        """xuyên ngược chuỗi MATH (clip GREATER_THAN · 1−(α<k)) VÀ node MIX
        (Mix Alphas vertex color mà importer dựng lại khi GLB có COLOR_0)
        tới node TEX_IMAGE đầu tiên."""
        if depth > 8 or node is None: return None
        if node.type == 'TEX_IMAGE': return node.image
        if node.type == 'MATH':
            for s in node.inputs:
                if s.is_linked:
                    im = walk(s.links[0].from_node, depth + 1)
                    if im is not None: return im
        if node.type == 'MIX':  # importer Blender 5.x: alpha chain qua ShaderNodeMix (vertex color)
            for nm in ('A', 'B', 'Color1', 'Color2'):
                s = node.inputs.get(nm)
                if s is not None and s.is_linked:
                    im = walk(s.links[0].from_node, depth + 1)
                    if im is not None: return im
        return None
    return walk(inp.links[0].from_node, 0)
ALPHA_OF = {ms: t for ms in hi.data.materials if (t := _alpha_tex(ms))}   # map TRƯỚC khi cắt link Alpha
ALPHA_TEXS = list(ALPHA_OF.values())
HAS_ALPHA = len(ALPHA_TEXS) > 0

# --- bản nhẹ
lo = hi.copy(); lo.data = hi.data.copy(); lo.name = 'lo'; sc.collection.objects.link(lo)
for o in sc.objects: o.select_set(False)
lo.select_set(True); bpy.context.view_layer.objects.active = lo
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.mesh.remove_doubles(threshold=size * 0.0004)  # Meshy hay tách đỉnh theo UV → nối lại cho decimate gọn
bpy.ops.object.mode_set(mode='OBJECT')
tri_m = sum(len(p.vertices) - 2 for p in lo.data.polygons)
# UV / pháp tuyến tuỳ chỉnh cũ ghìm cạnh (collapse không gộp qua đường nối UV) → xoá trước, sẽ trải UV mới
for uv in list(lo.data.uv_layers): lo.data.uv_layers.remove(uv)
try: bpy.ops.mesh.customdata_custom_splitnormals_clear()
except Exception: pass
for a in [a.name for a in lo.data.color_attributes]: lo.data.color_attributes.remove(lo.data.color_attributes[a])
if tri_m > TARGET:
    # bước 1: gộp mặt phẳng (tường / sàn phẳng không cần nhiều tam giác), bước 2: collapse tới đích
    if MODE != 'collapse':  # collapse: bỏ gộp mặt phẳng (xé lưới bq_apothecary / bq_yamen thành mảnh)
        m = lo.modifiers.new('pl', 'DECIMATE'); m.decimate_type = 'DISSOLVE'; m.angle_limit = math.radians(2.5)
        bpy.ops.object.modifier_apply(modifier='pl')
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.quads_convert_to_tris(); bpy.ops.object.mode_set(mode='OBJECT')
    t1 = len(lo.data.polygons); print('STEP after dissolve+tri', tri_m, '->', t1)
    if t1 > TARGET:
        for it in range(3):
            n = len(lo.data.polygons)
            if n <= TARGET * 1.05: break
            m = lo.modifiers.new('dc', 'DECIMATE'); m.ratio = TARGET / n; m.use_collapse_triangulate = True
            bpy.ops.object.modifier_apply(modifier='dc'); print('STEP collapse', it, n, '->', len(lo.data.polygons))
if FORCE_VOX or (MODE != 'collapse' and len(lo.data.polygons) > TARGET * 1.3):
    # lưới AI nhiều cạnh lỗi đa tạp (mặt gập chồng) → collapse kẹt. Dựng lại lưới kín bằng voxel rồi giảm;
    # chi tiết bề mặt lấy lại nhờ nướng màu + pháp tuyến từ bản gốc.
    print('STEP voxel fallback', len(lo.data.polygons))
    lo.data = hi.data.copy()
    for uv in list(lo.data.uv_layers): lo.data.uv_layers.remove(uv)
    m = lo.modifiers.new('rm', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = size * VOX; m.use_smooth_shade = False
    bpy.ops.object.modifier_apply(modifier='rm'); print('STEP voxel', len(lo.data.polygons))
    for it in range(4):
        n = len(lo.data.polygons)
        if n <= TARGET * 1.05: break
        m = lo.modifiers.new('dc', 'DECIMATE'); m.ratio = TARGET / n; m.use_collapse_triangulate = True
        bpy.ops.object.modifier_apply(modifier='dc'); print('STEP vcollapse', it, n, '->', len(lo.data.polygons))
tri_lo = sum(len(p.vertices) - 2 for p in lo.data.polygons)
lo.data.uv_layers.new(name='UVMap')
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=0.004, area_weight=0.0, scale_to_bounds=True)
bpy.ops.uv.pack_islands(margin=0.003, rotate=True)
bpy.ops.object.mode_set(mode='OBJECT')
bpy.ops.object.shade_smooth()  # pháp tuyến chi tiết nằm ở normal map nướng

# kim loại: lượt nướng DIFFUSE coi kim loại là đen (chóp đồng đèn lồng thành đen) → tắt kim loại trên bản gốc trước khi nướng
for ms in hi.data.materials:
    if not ms or not ms.use_nodes: continue
    for n in ms.node_tree.nodes:
        if n.type == 'BSDF_PRINCIPLED':
            inp = n.inputs['Metallic']
            for l in list(inp.links): ms.node_tree.links.remove(l)
            inp.default_value = 0.0
            # ALPHA-hash làm lượt DIFFUSE trộn ~50% xuyên (tán nướng ra xám-đen):
            # nướng MÀU với alpha=1 — lỗ vẫn xuyên vì KHÔNG có geometry ở đó,
            # màu nền card là RGB nền; kênh alpha lấy riêng bằng lượt EMIT dưới.
            if HAS_ALPHA:
                ial = n.inputs['Alpha']
                for l in list(ial.links): ms.node_tree.links.remove(l)
                ial.default_value = 1.0
# --- vật liệu nướng
def img(name, color, noncolor=False, alpha=False):
    im = bpy.data.images.new(name, TEX, TEX, alpha=alpha, float_buffer=False)
    im.generated_color = color
    if noncolor: im.colorspace_settings.name = 'Non-Color'
    return im
I_COL, I_NOR, I_AO = img('col', (0.5, 0.5, 0.5, 1), alpha=HAS_ALPHA), img('nor', (0.5, 0.5, 1, 1), True), img('ao', (1, 1, 1, 1), True)
mat = bpy.data.materials.new('baked'); mat.use_nodes = True
nt = mat.node_tree; bsdf = nt.nodes['Principled BSDF']
tex_nodes = {}
for k, im in (('col', I_COL), ('nor', I_NOR), ('ao', I_AO)):
    n = nt.nodes.new('ShaderNodeTexImage'); n.image = im; tex_nodes[k] = n
lo.data.materials.clear(); lo.data.materials.append(mat)

sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 16; sc.cycles.use_denoising = False
bk = sc.render.bake; bk.margin = 6; bk.use_clear = True
ext = size * 0.012
def bake(kind, node, sel2act=True, **kw):
    for n in nt.nodes: n.select = False
    node.select = True; nt.nodes.active = node
    for o in sc.objects: o.select_set(False)
    if sel2act: hi.select_set(True)
    lo.select_set(True); bpy.context.view_layer.objects.active = lo
    bpy.ops.object.bake(type=kind, use_selected_to_active=sel2act, cage_extrusion=ext if sel2act else 0, max_ray_distance=ext * 4 if sel2act else 0, **kw)
bake('DIFFUSE', tex_nodes['col'], pass_filter={'COLOR'})
bake('NORMAL', tex_nodes['nor'], normal_space='TANGENT')

# --- VÁ ALPHA (tiếp): pass DIFFUSE chỉ ghi RGB, kênh alpha mặc định = 1 → nướng
#    riêng bằng EMIT: tạm nối Emission Color = Alpha texture của TỪNG vật liệu
#    (vật liệu đặc → trắng 1,0). hi bị vứt ngay sau nên không cần phục hồi nối.
if HAS_ALPHA:
    I_ALP = img('alp', (0, 0, 0, 1), noncolor=True)
    node_alp = nt.nodes.new('ShaderNodeTexImage'); node_alp.image = I_ALP
    for ms in hi.data.materials:
        if not ms or not ms.use_nodes: continue
        b2 = ms.node_tree.nodes.get('Principled BSDF')
        if b2 is None: continue
        ecol, estr = b2.inputs['Emission Color'], b2.inputs['Emission Strength']
        for l in list(ecol.links) + list(estr.links): ms.node_tree.links.remove(l)
        t2 = ALPHA_OF.get(ms)   # đã tính trước — link Alpha vừa bị cắt cho lượt DIFFUSE
        if t2 is not None:
            tn = ms.node_tree.nodes.new('ShaderNodeTexImage'); tn.image = t2
            ms.node_tree.links.new(tn.outputs['Alpha'], ecol)
        else:
            ecol.default_value = (1.0, 1.0, 1.0, 1.0)   # vật liệu đặc → alpha 1
        estr.default_value = 1.0
    sc.cycles.samples = 32
    bake('EMIT', node_alp, sel2act=True)
    ca = np.array(I_COL.pixels[:]).reshape(-1, 4)
    ca[:, 3] = np.clip(np.array(I_ALP.pixels[:]).reshape(-1, 4)[:, 0], 0.0, 1.0)
    ca[:, 3] = (ca[:, 3] >= 0.5).astype(np.float32)  # MASK 0,5 → nhị phân hoá cho PNG nén gọn
    ca[:, :3] *= ca[:, 3][:, None]                   # lỗ (α=0) → RGB đen: PNG nén nhỏ hơn nhiều
    I_COL.pixels[:] = ca.ravel()
    print('STEP alpha baked from', len(ALPHA_TEXS), 'texture(s)')
# AO trên chính bản nhẹ (hi ẩn khỏi render để không che), khoảng tia theo cỡ model
hi.hide_render = True
if sc.world is None: sc.world = bpy.data.worlds.new('w')
sc.world.light_settings.distance = size * 0.12
sc.cycles.samples = 64
bake('AO', tex_nodes['ao'], sel2act=False)
hi.hide_render = False

# --- nhân AO vào màu (AO_K: độ đậm), ghi ảnh → nối nút cho xuất GLB
c = np.array(I_COL.pixels[:]).reshape(-1, 4); a = np.array(I_AO.pixels[:]).reshape(-1, 4)[:, :1]
c[:, :3] *= (1 - AO_K) + AO_K * a
I_COL.pixels[:] = c.ravel()
FMT = 'PNG' if HAS_ALPHA else 'JPEG'   # VÁ ALPHA: JPEG giết kênh alpha → PNG
if not HAS_ALPHA:
    for im, fmt in ((I_COL, FMT), (I_NOR, 'JPEG')):   # đường cũ giữ nguyên từng byte
        im.filepath_raw = f'//{im.name}.{fmt.lower()}'; im.file_format = fmt
else:
    for im, fmt in ((I_NOR, 'JPEG'),):
        im.filepath_raw = f'//{im.name}.{fmt.lower()}'; im.file_format = fmt
    # VÁ ALPHA (bổ túc, asset #2 lib_tree_peach3d): pixel ghi bằng PYTHON (I_COL.pixels[:])
    # chỉ vào float buffer — PNG encode đọc byte buffer → kênh alpha mất trắng 255
    # (đã đo: in-memory 0.438 → PNG 1.0). Bake engine ghi được byte buffer; phần
    # alpha gán tay thì phải tự encode PNG stdlib rồi nạp file thật thay ảnh gốc.
    import struct, zlib
    cc = np.array(I_COL.pixels[:]).reshape(-1, 4)
    lin8 = np.where(cc[:, :3] <= 0.0031308, cc[:, :3] * 12.92,
                    1.055 * np.clip(cc[:, :3], 0, 1) ** (1 / 2.4) - 0.055)
    b8 = (np.clip(np.column_stack([lin8, cc[:, 3:4]]), 0, 1) * 255 + 0.5).astype(np.uint8).reshape(TEX, TEX, 4)
    rawpng = bytearray()
    for y in range(TEX - 1, -1, -1):          # PNG hàng từ trên, pixels[0] = đáy
        rawpng.append(0); rawpng.extend(b8[y].tobytes())
    def _chunk(tag, data):
        return (struct.pack('>I', len(data)) + tag + data
                + struct.pack('>I', zlib.crc32(tag + data) & 0xffffffff))
    col_png = OUT + '.col.png'
    with open(col_png, 'wb') as fh:
        fh.write(bytes((137, 80, 78, 71, 13, 10, 26, 10))
                 + _chunk(b'IHDR', struct.pack('>IIBBBBB', TEX, TEX, 8, 6, 0, 0, 0))
                 + _chunk(b'IDAT', zlib.compress(bytes(rawpng), 6))
                 + _chunk(b'IEND', b''))
    I_COL2 = bpy.data.images.load(col_png); I_COL2.name = 'col_alpha'
    I_COL2.colorspace_settings.name = 'sRGB'
    tex_nodes['col'].image = I_COL2          # exporter nhúng nguyên byte file PNG
    I_COL = I_COL2
EXPORT_FMT = 'AUTO' if HAS_ALPHA else 'JPEG'   # enum exporter 5.2: AUTO giữ PNG
nt.links.new(tex_nodes['col'].outputs['Color'], bsdf.inputs['Base Color'])
if HAS_ALPHA:   # VÁ ALPHA: gắn lại alpha-test → glTF alphaMode MASK trên bản nướng
    clip = nt.nodes.new('ShaderNodeMath'); clip.operation = 'GREATER_THAN'; clip.inputs[1].default_value = 0.5
    nt.links.new(tex_nodes['col'].outputs['Alpha'], clip.inputs[0])
    nt.links.new(clip.outputs['Value'], bsdf.inputs['Alpha'])
    mat.use_backface_culling = False
nm = nt.nodes.new('ShaderNodeNormalMap'); nt.links.new(tex_nodes['nor'].outputs['Color'], nm.inputs['Color']); nt.links.new(nm.outputs['Normal'], bsdf.inputs['Normal'])
nt.nodes.remove(tex_nodes['ao'])
bsdf.inputs['Roughness'].default_value = 0.82; bsdf.inputs['Metallic'].default_value = 0.0

bpy.data.objects.remove(hi)
for o in sc.objects: o.select_set(o == lo)
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', use_selection=True, export_image_format=EXPORT_FMT, export_jpeg_quality=88,
                          export_apply=True, export_yup=True, export_texcoords=True, export_normals=True, export_tangents=False)
print('BAKE ' + json.dumps({'src': SRC, 'out': OUT, 'tri_hi': tri_hi, 'tri_lo': tri_lo, 'size': round(size, 2), 'tex': TEX, 'alpha': HAS_ALPHA, 'sec': round(time.time() - t0, 1)}))
