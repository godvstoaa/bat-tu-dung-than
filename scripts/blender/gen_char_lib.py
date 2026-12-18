# -*- coding: utf-8 -*-
"""
gen_char_lib.py — phần dùng chung của pipeline SỬA LƯỚI nhân vật bằng Blender (5.2, headless).
Đọc `public/models/<rig>.glb` (chỉ đọc), giữ mảng toạ độ, đọc texture màu từ chính GLB, tìm mảng da trống
trong atlas, xuất file lưới `.charmesh` cho `scripts/char-inject.mjs`, render ảnh nhanh.
Xương / IBM / clip KHÔNG đi qua file này. Thiết kế: docs/designs/NHAN-VAT-SUA-BLENDER-2026-11-25.md.

Khung toạ độ (đo trên hero_m, sai số khớp nhất quán 2e-6):
  · importer Blender đặt lưới `<rig>.glb` vào khung GỐC bằng cm (Z lên, mặt về −Y, gót chân z ≈ −98, hông z ≈ 0),
    ma trận vật thể = đơn vị. Mọi phép dựng ở đây dùng cm trong khung đó.
  · GLB cuối lưu toạ độ chuẩn hoá v' = (W − c) / s, c = tâm khung bao lưới gốc, s = nửa bề lớn nhất (hero_m 86 cm).
    Đỉnh cũ chưa bị dịch giữ nguyên v' gốc (chính xác tới bit sau khi lượng tử hoá lại), đỉnh mới qua phép affine.
"""
import bpy, sys, os, math, json, struct, tempfile
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import gen_char_look as gcl  # import_glb · glb_json · EYES_RAW · fix_materials · Look (render)

MORPHS = ['mq_face_long', 'mq_jaw_wide', 'mq_chin_taper', 'mq_chin_round', 'mq_cheek_high', 'mq_cheek_full',
          'mq_brow_bone', 'mq_eye_wide', 'mq_eye_narrow', 'mq_nose_bridge', 'mq_nose_round', 'mq_lip_full']
# Tâm mắt + trục trong atlas màu — chép NGUYÊN VĂN `EYES_RAW` (src/game/characters.js): mỗi mắt [cx, cy, ax, ay, bx, by, (lift, sc)]:
# c = tâm, a = tới góc ngoài, b = tới mí trên (uv glTF). Dùng cho mốc 3D của mắt và dải mí.
EYES_RAW = {
    "hero_m": [[0.4359, 0.55654, 0.00327, -0.00606, 0.00166, 0.00088], [0.50752, 0.423, 0.00299, 0.00697, 0.00181, -0.00072]],
    "hero_f": [[0.40042, 0.64151, -0.00657, -0.00094, 0.00077, -0.0022, 0.3, 1.2], [0.42748, 0.65014, 0.00591, 0.00268, 0.00059, -0.00174, 0.3, 1.2]],
    "master": [[0.98384, 0.21472, 0.0042, 0.00194, -0.00069, 0.00092], [0.4856, 0.21085, -0.00147, 0.0051, 0.00113, 0.00002]],
    "npc_villager": [[0.69948, 0.75958, 0.00578, 0.00435, -0.00079, 0.00142], [0.7704, 0.35589, 0.0098, -0.01104, -0.00183, -0.002]],
    "npc_merchant": [[0.78218, 0.53464, 0.00445, -0.00778, 0.00165, 0.0009], [0.28489, 0.60899, -0.00914, 0.00398, 0.0007, 0.00218]],
    "npc_lao": [[0.17217, 0.38112, -0.00337, 0.00391, -0.00112, -0.00067], [0.39426, 0.08917, 0.00298, -0.0046, -0.00096, -0.00085]],
    "npc_ba": [[0.25871, 0.50498, -0.00145, 0.0047, -0.0013, -0.00018, 0.4], [0.23111, 0.23193, -0.0014, 0.00513, 0.00184, 0.00062, 0.4]],
    "npc_nu": [[0.75891, 0.483, 0.0036, 0.00428, -0.0013, 0.00116, 0.8, 1.15], [0.74126, 0.46533, -0.00434, -0.0038, -0.00115, 0.00119, 0.8, 1.15]],
}

HARD_DEG = 60.0       # cạnh gãy hơn góc này giữ sắc khi tính lại pháp tuyến
KEEP_OLD_DEG = 15.0   # pháp tuyến mới lệch pháp tuyến gốc dưới góc này → giữ pháp tuyến gốc


# ------------------------------------------------------------------ toán
def unit(v):
    v = np.asarray(v, dtype=np.float64)
    n = np.linalg.norm(v, axis=-1, keepdims=True)
    return v / np.maximum(n, 1e-12)


def weld(P, q=1e-4):
    """id nhóm đỉnh trùng vị trí (làm tròn 1e-4 cm = 1 µm). Lưới Meshy tách đỉnh dọc đường nối UV → phải hàn để tính pháp tuyến."""
    key = np.round(np.asarray(P) / q).astype(np.int64)
    _, inv = np.unique(key, axis=0, return_inverse=True)
    return np.asarray(inv).reshape(-1)


def group_rep(w, nw, N):
    """Chỉ số đỉnh nhỏ nhất của mỗi nhóm hàn (đại diện toạ độ / pháp tuyến của nhóm). Giá trị khởi đầu phải LỚN."""
    rep = np.full(nw, N, np.int64)
    np.minimum.at(rep, w, np.arange(N))
    rep[rep >= N] = 0
    return rep


def tri_norm(P, T):
    return np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]])


def geo_normals(P, T, hard_deg=HARD_DEG):
    """Pháp tuyến đỉnh: trung bình có trọng số góc trên các đỉnh trùng vị trí; mặt lệch hơn `hard_deg` so với
    hướng trung bình của đỉnh ấy bị loại khỏi trung bình (cạnh sắc giữ sắc, đường nối UV hết vệt)."""
    N = len(P)
    w = weld(P)
    nw = int(w.max()) + 1 if N else 0
    fn = unit(tri_norm(P, T))
    A, B, C = P[T[:, 0]], P[T[:, 1]], P[T[:, 2]]

    def ang(u, v):
        d = np.einsum('ij,ij->i', u, v) / (np.linalg.norm(u, axis=1) * np.linalg.norm(v, axis=1) + 1e-12)
        return np.arccos(np.clip(d, -1, 1))
    cw = np.stack([ang(B - A, C - A), ang(C - B, A - B), ang(A - C, B - C)], axis=1)
    rep = group_rep(w, nw, N)
    acc = np.zeros((nw, 3))
    for c in range(3):
        np.add.at(acc, w[T[:, c]], fn * cw[:, c:c + 1])
    S = unit(acc[w])
    out = np.zeros((N, 3))
    cosh = math.cos(math.radians(hard_deg))
    for c in range(3):
        okc = np.einsum('fj,fj->f', fn, S[T[:, c]]) >= cosh
        np.add.at(out, T[okc, c], fn[okc] * cw[okc, c:c + 1])
    empty = np.linalg.norm(out, axis=1) < 1e-9
    out[empty] = S[empty]
    return unit(out)


def orient(tris, P, centers):
    """Đảo chiều quấn sao cho pháp tuyến tam giác chỉ ra khỏi trục (`centers`: một điểm trên trục của từng tam giác)."""
    tris = np.asarray(tris, np.int64).reshape(-1, 3)
    n = tri_norm(P, tris)
    cen = (P[tris[:, 0]] + P[tris[:, 1]] + P[tris[:, 2]]) / 3.0
    flip = np.einsum('ij,ij->i', n, cen - np.asarray(centers)) < 0
    out = tris.copy()
    out[flip, 1], out[flip, 2] = tris[flip, 2], tris[flip, 1]
    return out


def smoothstep(a, b, x):
    t = np.clip((np.asarray(x, dtype=np.float64) - a) / (b - a), 0.0, 1.0)
    return t * t * (3 - 2 * t)


def g2(x, z, sx, sz):
    return np.exp(-((np.asarray(x) / sx) ** 2) - ((np.asarray(z) / sz) ** 2))


def rgb_to_hsv(c):
    """RGB 0–1 → (h, s, v) 0–1."""
    r, g, b = c[..., 0], c[..., 1], c[..., 2]
    mx = c.max(-1)
    mn = c.min(-1)
    d = mx - mn
    h = np.zeros_like(mx)
    m = d > 1e-9
    rm = m & (mx == r)
    gm = m & (mx == g) & ~rm
    bm = m & ~rm & ~gm
    h[rm] = ((g - b)[rm] / d[rm]) % 6
    h[gm] = (b - r)[gm] / d[gm] + 2
    h[bm] = (r - g)[bm] / d[bm] + 4
    s = np.where(mx > 1e-9, d / np.maximum(mx, 1e-9), 0)
    return h / 6.0, s, mx


def is_skin(col255):
    """Màu da theo đúng ngưỡng hue/sat/val của shader game (characters.js hq_skin_hue)."""
    h, s, v = rgb_to_hsv(np.asarray(col255) / 255.0)
    return (h >= 0.025) & (h <= 0.096) & (s >= 0.135) & (s <= 0.68) & (v >= 0.36)


def rectsum(I, h, w):
    return I[h:, w:] - I[:-h, w:] - I[h:, :-w] + I[:-h, :-w]


def find_skin_rect(tex, tone255, margin=6, sizes=((96, 64), (80, 48), (64, 56), (64, 48), (64, 40), (56, 48), (56, 40), (48, 56), (48, 48), (48, 40), (40, 40), (40, 32), (36, 28), (32, 24), (28, 22), (24, 20)), test=None, tol=18):
    """Tìm hình chữ nhật TO, đồng màu, cách mọi điểm không-phải-da ≥ `margin` px (an toàn cho mip).
    `tex`: (H, W, 3) sRGB 0–255, hàng tính từ dưới lên theo v của glTF. Trả (u0, v0, u1, v1) uv glTF + màu trung bình."""
    if tex is None:
        return None, np.asarray(tone255)
    non = (~(test(tex) if test is not None else is_skin(tex))).astype(np.float64)     # `test`: phép thử da theo tông của rig

    def integ(x):
        return np.pad(x.cumsum(0).cumsum(1), ((1, 0), (1, 0)))
    I_non = integ(non)
    I1 = [integ(tex[..., k]) for k in range(3)]
    I2 = [integ(tex[..., k] ** 2) for k in range(3)]
    best = None
    for (w, h) in sizes:
        W2, H2 = w + 2 * margin, h + 2 * margin
        if W2 > tex.shape[1] or H2 > tex.shape[0]:
            continue
        yy, xx = np.nonzero(rectsum(I_non, H2, W2) == 0)
        if not len(yy):
            continue
        y0, x0 = yy + margin, xx + margin
        n = float(w * h)
        cost = np.zeros(len(yy))
        mean = np.zeros((len(yy), 3))
        for k in range(3):
            s1 = I1[k][y0 + h, x0 + w] - I1[k][y0, x0 + w] - I1[k][y0 + h, x0] + I1[k][y0, x0]
            s2 = I2[k][y0 + h, x0 + w] - I2[k][y0, x0 + w] - I2[k][y0 + h, x0] + I2[k][y0, x0]
            mu = s1 / n
            mean[:, k] = mu
            cost += np.sqrt(np.maximum(s2 / n - mu ** 2, 0)) / 3.0 + 0.6 * np.abs(mu - tone255[k]) / 3.0
        k = int(np.argmin(cost))
        if best is None or cost[k] < best[0]:
            H, Wd = tex.shape[:2]
            if np.abs(mean[k] - np.asarray(tone255, np.float64)).max() > tol:
                continue                                              # mảng lệch tông (vd trắng áo) → không dùng làm da
            best = (float(cost[k]), (x0[k] / Wd, 1.0 - (y0[k] + h) / H, (x0[k] + w) / Wd, 1.0 - y0[k] / H), mean[k].copy(), (w, h))   # v glTF: 0 = hàng trên
    if best is None:
        return None, np.asarray(tone255)
    return best[1], best[2]


def vertex_uv(UVc, T, n):
    """uv glTF đại diện của mỗi đỉnh (góc đầu tiên xuất hiện)."""
    uv = np.zeros((n, 2))
    seen = np.zeros(n, bool)
    for c in range(3):
        vid = T[:, c]
        m = ~seen[vid]
        uv[vid[m]] = UVc[m, c]
        seen[vid[m]] = True
    return uv


# ------------------------------------------------------------------ đọc rig
def glb_image_bytes(path, image_index=0):
    with open(path, 'rb') as f:
        raw = f.read()
    jlen = struct.unpack('<I', raw[12:16])[0]
    j = json.loads(raw[20:20 + jlen].decode('utf8'))
    bv = j['bufferViews'][j['images'][image_index]['bufferView']]
    off = 20 + jlen + 8 + bv.get('byteOffset', 0)
    return raw[off:off + bv['byteLength']], j


class Rig:
    """Lưới gần + xương của `<rig>.glb` trong khung cm; mảng numpy + texture màu."""

    def __init__(self, models, rig):
        self.rig = rig
        self.path = os.path.join(models, rig + '.glb')
        img_bytes, self.gj = glb_image_bytes(self.path)
        # ảnh MÀU (baseColor): rig có 3 ảnh (master, hero_f: metallicRoughness / baseColor / normal) — ảnh 0 KHÔNG phải màu
        try:
            _t = self.gj['materials'][0]['pbrMetallicRoughness']['baseColorTexture']['index']
            _tx = self.gj['textures'][_t]
            _i = _tx.get('source')                      # ảnh nằm trong phần mở rộng EXT_texture_webp (không phải trường source)
            if _i is None:
                _i = (_tx.get('extensions') or {}).get('EXT_texture_webp', {}).get('source')
            if _i:
                img_bytes, _ = glb_image_bytes(self.path, _i)
        except Exception as _e:
            print('WARN không xác định được ảnh baseColor, dùng ảnh 0:', _e)
        self.joints = [self.gj['nodes'][i]['name'] for i in self.gj['skins'][0]['joints']]
        gcl.wipe()
        arms, meshes, _ = gcl.import_glb(self.path)
        self.arm, self.ob = arms[0], meshes[0]
        me = self.ob.data
        self.N0 = len(me.vertices)
        co = np.empty(self.N0 * 3, np.float32); me.vertices.foreach_get('co', co)
        self.V0 = co.reshape(-1, 3).astype(np.float64)
        lv = np.empty(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', lv)
        self.T0 = lv.reshape(-1, 3).astype(np.int64)
        uvl = me.uv_layers.active or me.uv_layers[0]
        uvc = np.empty(len(me.loops) * 2, np.float32); uvl.data.foreach_get('uv', uvc)
        uvs = uvc.reshape(-1, 2).astype(np.float64)
        uvs[:, 1] = 1.0 - uvs[:, 1]                      # glTF v = 1 − v_blender
        self.UVc0 = uvs.reshape(-1, 3, 2)
        no = np.empty(self.N0 * 3, np.float32); me.vertex_normals.foreach_get('vector', no)
        self.Nrm0 = unit(no.reshape(-1, 3).astype(np.float64))
        names = {g.index: g.name for g in self.ob.vertex_groups}
        J = np.zeros((self.N0, 4), np.int64)
        W = np.zeros((self.N0, 4))
        for v in me.vertices:
            gs = sorted([(ge.weight, names[ge.group]) for ge in v.groups if ge.weight > 0], key=lambda x: -x[0])[:4]
            for k, (w, n) in enumerate(gs):
                W[v.index, k] = w
                J[v.index, k] = self.joints.index(n) if n in self.joints else 0
        s = W.sum(1, keepdims=True)
        self.W0 = np.where(s > 0, W / np.maximum(s, 1e-9), 0)
        self.J0 = J
        self.UVv0 = vertex_uv(self.UVc0, self.T0, self.N0)
        lo, hi = self.V0.min(0), self.V0.max(0)
        # ĐƠN VỊ: lưới gốc tính bằng mét (hero_f, bề rộng < 5 đơn vị) → nhân 100 để MỌI phép tính trong pipeline theo cm;
        # c và s cũng nhân theo nên toạ độ chuẩn hoá q = (P − c)/s của file gốc không đổi (IBM không phải đổi).
        self.k = 100.0 if float((hi - lo).max()) < 5.0 else 1.0
        self.V0 = self.V0 * self.k
        lo, hi = lo * self.k, hi * self.k
        self.c = (lo + hi) / 2.0
        self.s = float((hi - lo).max() / 2.0)
        self.tex = None                                  # (H, W, 3) sRGB 0–255, hàng 0 = DƯỚI ảnh (Blender)
        try:
            fd, tmp = tempfile.mkstemp(suffix='.webp'); os.close(fd)
            with open(tmp, 'wb') as f:
                f.write(img_bytes)
            img = bpy.data.images.load(tmp, check_existing=False)
            w, h = img.size
            px = np.empty(w * h * 4, np.float32); img.pixels.foreach_get(px)
            lin = px.reshape(h, w, 4)[..., :3].astype(np.float64)
            srgb = np.where(lin <= 0.0031308, lin * 12.92, 1.055 * np.power(np.maximum(lin, 1e-9), 1 / 2.4) - 0.055)
            self.tex = np.clip(srgb, 0, 1) * 255.0
            bpy.data.images.remove(img)
            os.remove(tmp)
        except Exception as e:
            print('WARN không đọc được texture màu:', e)

    def joint(self, name):
        b = self.arm.data.bones.get(name)
        return np.array(b.head_local, dtype=np.float64) * self.k if b else None

    def to_gltf(self, P):
        """Blender (cm) → toạ độ lưới GLB (chuẩn hoá; trục glTF x, y = lên, z = trước)."""
        q = (np.asarray(P) - self.c) / self.s
        return np.stack([q[:, 0], q[:, 2], -q[:, 1]], axis=1)

    def dir_to_gltf(self, D):
        """Vector / độ dịch (cm, khung Blender) → đơn vị chuẩn hoá, trục glTF (không trừ tâm)."""
        q = np.asarray(D) / self.s
        return np.stack([q[..., 0], q[..., 2], -q[..., 1]], axis=-1)

    def tex_at(self, uv):
        if self.tex is None:
            return np.zeros((len(uv), 3))
        h, w = self.tex.shape[:2]
        i = np.clip(np.floor(np.asarray(uv)[:, 0] * w).astype(int), 0, w - 1)
        j = np.clip(np.floor((1.0 - np.asarray(uv)[:, 1]) * h).astype(int), 0, h - 1)   # hàng tính từ dưới
        return self.tex[j, i]


# ------------------------------------------------------------------ xuất + render
def write_charmesh(path, meta, arrays):
    """`.charmesh`: magic 'HQCM' | uint32 jsonLen | JSON | các buffer (thứ tự trong meta['buffers'])."""
    jb = json.dumps(meta, ensure_ascii=False).encode('utf8')
    jb += b' ' * (-len(jb) % 4)                                           # đầu file bội số của 4 byte → buffer thẳng hàng (Float32Array ở node)
    os.makedirs(os.path.dirname(os.path.abspath(path)), exist_ok=True)
    with open(path, 'wb') as f:
        f.write(b'HQCM'); f.write(struct.pack('<I', len(jb))); f.write(jb)
        for a in arrays:
            f.write(np.ascontiguousarray(a).tobytes())
    return os.path.getsize(path)


def quick_render(outdir, rig, V, T, UVc, NrmBlender, mat, shots, samples=16, size=560):
    """Ảnh nhanh (cm): dựng lại lưới trong Blender rồi render textured / clay qua gen_char_look.Look.
    `shots`: danh sách dict(name, mode, target, dir, radius, lens, up)."""
    from mathutils import Vector
    from types import SimpleNamespace
    me = bpy.data.meshes.new('HQ_repair')
    me.from_pydata([tuple(map(float, p)) for p in V], [], [tuple(map(int, t)) for t in T])
    me.update()
    me.polygons.foreach_set('use_smooth', np.ones(len(me.polygons), bool))
    uvl = me.uv_layers.new(name='UVMap')
    flat = np.empty(len(me.loops) * 2, np.float32)
    flat[0::2] = UVc[:, :, 0].reshape(-1)
    flat[1::2] = 1.0 - UVc[:, :, 1].reshape(-1)
    uvl.data.foreach_set('uv', flat)
    me.materials.append(mat)
    ob = bpy.data.objects.new('HQ_repair', me)
    bpy.context.scene.collection.objects.link(ob)
    me.normals_split_custom_set_from_vertices([tuple(map(float, n)) for n in NrmBlender])
    for o in bpy.data.objects:
        if o.type == 'MESH' and o is not ob:
            o.hide_render = True
    a = SimpleNamespace(threads=0, samples=samples, out=outdir, res=size, small=size // 2)
    L = gcl.Look(SimpleNamespace(rig=rig), a)
    L.floor.hide_render = True
    for s in shots:
        L.shot(s['name'], s.get('mode', 'textured'), s.get('size', size), Vector(s['target']), Vector(s['dir']), s['radius'],
               lens=s.get('lens', 85.0), up=tuple(s.get('up', (0, 0, 1))), floor_z=s.get('floor_z'))
    return [os.path.join(outdir, rig, s['name'] + '.png') for s in shots]
