# -*- coding: utf-8 -*-
# ============================================================================
#  CỤM SỎI BỜ «lib_lib_rock_pebble» — 1 node «rock_pebble» (Blender 5.2 headless)
#  Việc «Cỏ giống thật» đợt 2 (26/11/2026): làm lại asset cũ (24–120 tam giác, 4 khối góc, chỉ có màu đỉnh)
#  bằng sỏi suối đúng hình + texture đá nướng từ nhiễu tuần hoàn (albedo + normal).
#
#  THAM CHIỆU THẬT: một cụm sỏi cuội bờ suối 0,80 × 0,61 m — 3 hòn to (5,5–7 cm), 4 vừa (3,5–5 cm),
#  4 nhỏ (1,5–2,5 cm): hình elip tròn trịa do nước mài (dẹt 45–75 %), mặt nhẵn có vệt loang, chấm
#  fenspat sáng, hốc rỗ nhỏ; màu xám ấm / be / trắng thạch anh / xám bazan / nâu limonit; chân lún
#  15–25 % vào đất, gốc sẫm (bóng tiếp xúc), vài hòn có màng tảo xanh ở mặt dưới.
#
#  KỸ THUẬT: lưới vĩ tuyến elip + nhiễu thấp tần số (mỗi hòn một dáng) · texture đá 256² (albedo +
#  normal) sinh từ nhiễu tuần hoàn (liền mép) — node procedural được «nướng» ra ảnh trước khi export ·
#  uv chiếu theo trục pháp tuyến chính · màu đỉnh = sắc từng hòn × AO chân × màng tảo (COLOR_0 gần trắng).
#
#  HỢP ĐỒNG GLB (giữ cho engine — world3d.js › createGroundCover (ref 'refMax'), landmarks.js › libParts
#  + instanceLib (ref 'refMax'), archcity/estate-gardens.js › populate — bên này tự thay vật liệu bằng đá
#  lát sân + boxUV): node «rock_pebble» (transform đơn vị, mét) · vật liệu «rock_pebble» · refMax =
#  0,7969 m KHÔNG ĐỔI; đáy cụm dưới «mặt đất» 5 cm (bản cũ y ∈ [−0,05 ; 0,136]) — libParts đưa đáy
#  khung bao về gốc rồi consumer đặt y = mặt đất − 0,05.
#  Ra: lib_lib_rock_pebble.glb = .hd.glb = .lod.glb (cùng lưới — như bản cũ) · .vc2.glb (60 tam giác,
#  màu nướng đỉnh — bản rất xa).
#
#  Chạy: blender -b --python scripts/blender/gen_lib_rock_pebble.py -- [--out public/models] [--look <thư mục>
#         --round p1] [--q 82] [--no-export]
# ============================================================================
import bpy, sys, os, math, json, time, shutil
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
if HERE not in sys.path:
    sys.path.insert(0, HERE)
import gen_flora_cards_v2 as F2                    # noqa: E402
from gen_flora_cards_v2 import MB, unit            # noqa: E402

ID = 'lib_lib_rock_pebble'
REF = dict(rock_pebble=('MAX', 0.7969))
BURY = 0.05                                         # đáy cụm dưới mặt đất 5 cm (như bản cũ)
TEX, TILE = 256, 0.16                               # texture 256² phủ 16 cm
BUDGET = dict(base=150 * 1024, vc2=60 * 1024)


# ---------------------------------------------------------------- texture đá (nhiễu tuần hoàn → ảnh)
def pnoise(res, cells, rng):
    """Value noise tuần hoàn `cells` ô trên ảnh res² (liền mép)."""
    g = rng.random((cells, cells))
    xs = np.arange(res) * cells / res
    i0 = np.floor(xs).astype(int) % cells
    i1 = (i0 + 1) % cells
    f = xs - np.floor(xs)
    f = f * f * (3.0 - 2.0 * f)
    a, b = g[np.ix_(i0, i0)], g[np.ix_(i0, i1)]
    c, d = g[np.ix_(i1, i0)], g[np.ix_(i1, i1)]
    return (a * (1 - f)[None, :] + b * f[None, :]) * (1 - f)[:, None] + (c * (1 - f)[None, :] + d * f[None, :]) * f[:, None]


def stone_maps(res=TEX):
    """(albedo sRGB 0..1, normal map 0..1, height) — đá cuội: loang thấp tần, chấm fenspat sáng, chấm sẫm, hốc rỗ nhỏ."""
    rng = np.random.default_rng(6601)
    low = 0.5 * pnoise(res, 4, rng) + 0.3 * pnoise(res, 12, rng) + 0.2 * pnoise(res, 40, rng)
    spk = pnoise(res, 64, rng) * 0.6 + pnoise(res, 128, rng) * 0.4
    grain = rng.random((res, res))
    alb = np.array([150, 146, 136], np.float64)[None, None, :] * (0.84 + 0.32 * low)[..., None]
    alb = alb * (1.0 + (grain[..., None] - 0.5) * 0.08)
    light = spk > 0.80                                  # chấm fenspat / thạch anh sáng
    dark = spk < 0.17                                   # chấm sẫm (horneblenda / biotit)
    alb = np.where(light[..., None], alb * 0.35 + np.array([214, 208, 194])[None, None, :] * 0.65, alb)
    alb = np.where(dark[..., None], alb * 0.60, alb)
    h = 0.55 * low + 0.22 * light.astype(np.float64) - 0.16 * dark.astype(np.float64)
    for _k in range(18):                                # hốc rỗ
        cx, cy, rr = rng.random() * res, rng.random() * res, rng.uniform(1.5, 4.0)
        yy, xx = np.mgrid[0:res, 0:res].astype(np.float64)
        dx = np.minimum(np.abs(xx - cx), res - np.abs(xx - cx))
        dy = np.minimum(np.abs(yy - cy), res - np.abs(yy - cy))
        h -= 0.35 * np.exp(-(dx * dx + dy * dy) / (rr * rr))
        alb = alb * (1.0 - 0.28 * np.exp(-(dx * dx + dy * dy) / (rr * rr)))[..., None]
    gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * 3.2
    gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * 3.2
    nrm = np.stack([-gx, gy, np.ones_like(h)], -1)
    nrm /= np.linalg.norm(nrm, axis=-1, keepdims=True)
    return np.clip(alb / 255.0, 0, 1), nrm * 0.5 + 0.5, h


def img_from(name, arr, non_color=False):
    """Ảnh Blender từ mảng (hàng 0 = DƯỚI, qui ước pixel Blender) 0..1."""
    arr = np.asarray(arr, np.float32)
    h, w, c = arr.shape
    rgba = np.ones((h, w, 4), np.float32)
    rgba[..., :c] = arr
    im = bpy.data.images.new(name, w, h, alpha=False, float_buffer=False)
    if non_color:
        im.colorspace_settings.name = 'Non-Color'      # đặt TRƯỚC khi ghi pixel — đặt sau làm buffer bị nạp lại thành đen
    im.pixels.foreach_set(rgba.ravel())
    return im


# ---------------------------------------------------------------- sỏi
def pebble(mb, centre, axes, rot, tint, sides, bands, seed, zbot, ztop, algae=0.0):
    """Một hòn sỏi (trục Blender: z hướng lên): elip tròn bán trục `axes` = (dài, cao, ngắn) + nhiễu thấp tần số,
    lưới vĩ tuyến (không nắp đáy — chìm trong đất). Màu đỉnh = sắc hòn × AO chân × màng tảo."""
    rng = np.random.default_rng(seed)
    ph = rng.uniform(0.0, 6.283, 4)
    cen = np.asarray(centre, np.float64)

    def rad(theta, phi):
        return (1.0 + 0.050 * math.sin(2 * phi + ph[0]) * math.sin(theta) + 0.040 * math.sin(3 * phi + ph[1]) * math.sin(theta) ** 2
                + 0.030 * math.cos(2 * theta + ph[2]) + 0.018 * math.sin(5 * phi + ph[3]) * math.sin(theta) ** 3)

    def local(theta, phi):
        r = rad(theta, phi)
        p = np.array([math.sin(theta) * math.cos(phi) * axes[0], math.sin(theta) * math.sin(phi) * axes[2], math.cos(theta) * axes[1]]) * r
        n = unit(np.array([p[0] / axes[0] ** 2, p[1] / axes[2] ** 2, p[2] / axes[1] ** 2]))
        return p, n

    cr, sr = math.cos(rot), math.sin(rot)

    def world(p):
        return cen + np.array([p[0] * cr - p[1] * sr, p[0] * sr + p[1] * cr, p[2]])

    def colour(p, n):
        yr = float(np.clip((p[2] - zbot) / max(ztop - zbot, 1e-6), 0.0, 1.0))
        ao = 0.58 + 0.42 * yr ** 0.7                      # gốc sẫm (bóng tiếp xúc) → ngọn sáng
        c = np.asarray(tint, np.float64) * ao * (1.0 + 0.05 * (rng.random() - 0.5))
        alg = algae * max(0.0, 1.0 - yr * 2.2) * max(0.0, 1.0 - abs(n[0]))      # tảo ở mặt dưới, hở về một bên
        return c * (1.0 - alg) + np.array([0.78, 0.90, 0.66]) * alg

    def uv_of(p, n):                                      # chiếu theo trục pháp tuyến chính (texture nằm gọn 0..1 — không cần lặp)
        if abs(n[2]) >= 0.6:
            return (0.5 + p[0] / TILE, 0.5 + p[1] / TILE)
        return (0.5 + p[1] / TILE, 0.5 + p[2] / TILE) if abs(n[0]) >= abs(n[1]) else (0.5 + p[0] / TILE, 0.5 + p[2] / TILE)

    V, UV, C, F = [], [], [], []
    p0, n0 = local(0.0, 0.0)
    V.append(world(p0))
    UV.append(uv_of(p0, n0))
    C.append(colour(p0, n0))
    rings = []
    for j in range(1, bands):
        theta = math.pi * j / bands
        ring = []
        for k in range(sides):
            phi = 2.0 * math.pi * k / sides + 0.3 * (j % 2)
            p, n = local(theta, phi)
            ring.append(len(V))
            V.append(world(p))
            UV.append(uv_of(p, n))
            C.append(colour(p, n))
        rings.append(ring)
    for k in range(sides):
        F.append((0, rings[0][k], rings[0][(k + 1) % sides]))
    for j in range(len(rings) - 1):
        for k in range(sides):
            k2 = (k + 1) % sides
            F.append((rings[j][k], rings[j + 1][k], rings[j + 1][k2]))
            F.append((rings[j][k], rings[j + 1][k2], rings[j][k2]))
    mb.raw(np.array(V), np.array(F), np.array([UV[i] for f in F for i in f]), np.array(C), mi=0, smooth=True)


def layout(rng):
    """(tâm, bán trục, sắc) của 11 hòn — rải trong elip 0,72 × 0,54, giữ khoảng cách ≥ 0,8 × tổng bán kính."""
    out = []
    spec = [(3, (0.056, 0.078)), (4, (0.036, 0.052)), (4, (0.014, 0.024))]
    tints = [(0.98, 0.96, 0.92), (0.80, 0.80, 0.82), (0.92, 0.86, 0.76), (0.70, 0.70, 0.72), (1.0, 0.99, 0.96), (0.88, 0.86, 0.80),
             (0.76, 0.74, 0.70), (0.94, 0.90, 0.82), (0.84, 0.84, 0.86), (0.97, 0.94, 0.88), (0.72, 0.72, 0.74)]
    i = 0
    for count, (lo, hi) in spec:
        for _k in range(count):
            a = rng.uniform(lo, hi)
            axes = (a, a * rng.uniform(0.62, 0.88), a * rng.uniform(0.72, 0.95))
            for _try in range(200):
                r, ang = math.sqrt(rng.random()), rng.random() * 6.283
                c = np.array([0.34 * r * math.cos(ang), 0.25 * r * math.sin(ang), 0.0])
                if all(float(np.linalg.norm(c - o[0])) >= 0.80 * (a + o[1][0]) for o in out):
                    break
            out.append((c, axes, tints[i]))
            i += 1
    return out


def build(seed=5201):
    """Cụm sỏi (trục Blender: z hướng lên): mỗi hòn lún 15–28 % vào «mặt đất» z = 0, đáy không thấp hơn −BURY;
    3 hòn có màng tảo. Tâm các hòn giãn cho khung bao ngang ≈ 0,80 × 0,61 m (như bản cũ) — cỡ hòn giữ tỉ lệ thật."""
    rng = np.random.default_rng(seed)
    mb = MB()
    stones = layout(rng)
    ex = max(abs(o[0][0]) + o[1][0] for o in stones)
    ey = max(abs(o[0][1]) + o[1][0] * 0.9 for o in stones)
    for o in stones:
        o[0][0] *= 0.398 / ex
        o[0][1] *= 0.305 / ey
    algae_idx = set(rng.choice(len(stones), 3, replace=False).tolist())
    for i, (c, axes, tint) in enumerate(stones):
        sink = rng.uniform(0.15, 0.28)
        cz = max(axes[1] * (1.0 - sink), axes[1] - BURY)    # đáy ≥ −BURY
        bands = 4 if axes[0] > 0.05 else (3 if axes[0] > 0.03 else 2)
        sides = 9 if axes[0] > 0.05 else (8 if axes[0] > 0.03 else 6)
        c2 = (c[0] + rng.normal(0, 0.01), c[1] + rng.normal(0, 0.01), cz)
        pebble(mb, c2, axes, rng.random() * 6.283, tint, sides, bands, seed + 17 * i, cz - axes[1], cz + axes[1], algae=(0.55 if i in algae_idx else 0.0))
    return mb


def build_vc2(stones_seed=5201):
    """Bản rất xa: 3 hòn to × 20 tam giác (khối 20 mặt), màu trung bình nướng vào đỉnh."""
    rng = np.random.default_rng(stones_seed)
    mb = MB()
    t = (1.0 + 5 ** 0.5) / 2.0
    ico = unit(np.array([[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]]))
    faces = [(0, 11, 5), (0, 5, 1), (0, 1, 7), (0, 7, 10), (0, 10, 11), (1, 5, 9), (5, 11, 4), (11, 10, 2), (10, 7, 6), (7, 1, 8),
             (3, 9, 4), (3, 4, 2), (3, 2, 6), (3, 6, 8), (3, 8, 9), (4, 9, 5), (2, 4, 11), (6, 2, 10), (8, 6, 7), (9, 8, 1)]
    for c, axes, tint in layout(rng)[:3]:
        V = ico * np.array(axes)[None, :] + np.array([c[0], c[1], axes[1] * 0.68])[None, :]
        C = np.array(tint)[None, :] * (0.62 + 0.38 * np.clip((V[:, 2] + axes[1]) / (2 * axes[1]), 0, 1))[:, None]
        mb.raw(V, faces, np.zeros((len(faces), 3, 2)), np.clip(C, 0, 1), mi=0, smooth=True)
    return mb


def main():
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    a = F2.parse_cli(ID + ' — cụm sỏi bờ (Blender + texture đá nướng)')
    out, work, look = F2.cli_paths(a)
    t0 = time.time()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scn = bpy.context.scene
    scn.unit_settings.system = 'METRIC'
    scn.unit_settings.scale_length = 1.0
    alb, nrm, _h = stone_maps()
    img_a, img_n = img_from('pebble_albedo', alb), img_from('pebble_normal', nrm, non_color=True)
    if look:
        F2.GB.save_png(alb * 255.0, os.path.join(look, 'pebble_albedo_%s.png' % a.round))
        F2.GB.save_png(nrm * 255.0, os.path.join(look, 'pebble_normal_%s.png' % a.round))
    ob, inf = F2.object_from_mb('rock_pebble', build(), [])
    k = F2.fit_ref(ob, REF['rock_pebble'][1], 'MAX')
    mn, mx = F2.bbox_of(ob)
    for v in ob.data.vertices:                           # đáy khung bao về −BURY
        v.co.z += -BURY - mn[2]
    ob.data.update()
    mn, mx = F2.bbox_of(ob)
    inf.update(scale=round(float(k), 4), size=[round(float(x), 4) for x in (mx - mn)], min=[round(float(x), 4) for x in mn])
    ob['refH'], ob['refMax'] = round(float(mx[2] - mn[2]), 4), round(float(max(mx - mn)), 4)
    print('NODE rock_pebble tris=%d hệ số co %.4f → khung %s' % (inf['tris'], k, inf['size']))
    ob2, inf2 = F2.object_from_mb('rock_pebble', build_vc2(), [])
    k2 = F2.fit_ref(ob2, REF['rock_pebble'][1], 'MAX')
    mn2, _mx2 = F2.bbox_of(ob2)
    for v in ob2.data.vertices:
        v.co.z += -BURY - mn2[2]
    ob2.data.update()
    print('NODE rock_pebble (vc2) tris=%d hệ số co %.4f' % (inf2['tris'], k2))
    reports = {}
    if not a.no_export:
        ob2.name, ob2.data.name = 'rock_pebble_far_idle', 'rock_pebble_far_idle_mesh'
        mat = F2.mat_solid('rock_pebble', img=img_a, rough=0.72, nrm=img_n, nrm_scale=1.0)
        F2.set_mats([ob], [mat])
        _, rep = F2.pack_glb([ob], os.path.join(out, ID + '.glb'), work, 'pebble_base', a.q, 100)
        reports['base'] = rep
        for suffix in ('.hd', '.lod'):                   # cùng lưới — y như bản cũ
            shutil.copyfile(os.path.join(out, ID + '.glb'), os.path.join(out, ID + suffix + '.glb'))
        print('PACK base  %s.glb %7d B (%s ≤ %d B) · .hd / .lod = bản sao · %s' % (
            ID, rep['bytes'], 'ĐẠT' if rep['bytes'] <= BUDGET['base'] else 'VƯỢT NGÂN SÁCH', BUDGET['base'], [(t['src'], t['webpBytes']) for t in rep['textures']]))
        ob.name, ob.data.name = 'rock_pebble_idle', 'rock_pebble_idle_mesh'
        mat.name = 'rock_pebble_tex_idle'
        ob2.name, ob2.data.name = 'rock_pebble', 'rock_pebble'
        matv = F2.mat_solid('rock_pebble', rough=0.85)
        F2.set_mats([ob2], [matv])
        _, rep2 = F2.pack_glb([ob2], os.path.join(out, ID + '.vc2.glb'), work, 'pebble_vc2', a.q, 100)
        reports['vc2'] = rep2
        print('PACK vc2   %s.vc2.glb %7d B (%s ≤ %d B)' % (ID, rep2['bytes'], 'ĐẠT' if rep2['bytes'] <= BUDGET['vc2'] else 'VƯỢT NGÂN SÁCH', BUDGET['vc2']))
    if look:
        F2.set_mats([ob], [F2.mat_solid('rock_pebble_look', img=img_a, rough=0.72, nrm=img_n, nrm_scale=1.0, look=True)])
        F2.set_mats([ob2], [F2.mat_solid('rock_pebble_vc_look', rough=0.85, look=True)])
        for p in F2.look_assets([(ob, -0.55), (ob2, 0.75)], look, 'rock_pebble_' + a.round, samples=max(64, a.samples), res=(1600, 700)):
            print('LOOK', p)
    with open(os.path.join(work, 'rock_pebble.manifest.json'), 'w', encoding='utf-8') as f:
        json.dump(dict(id=ID, ref=REF, bury=BURY, nodes=dict(rock_pebble=inf, rock_pebble_vc2=inf2), tex=dict(size=TEX, tile_m=TILE),
                       pack={k2_: dict(bytes=v['bytes'], textures=v['textures'], materials=v['materials']) for k2_, v in reports.items()}),
                  f, ensure_ascii=False, indent=1)
    print('LIB_ROCK_PEBBLE_DONE %.1fs' % (time.time() - t0))


if __name__ == '__main__':
    main()
