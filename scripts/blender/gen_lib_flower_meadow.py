# -*- coding: utf-8 -*-
# ============================================================================
#  CỤM HOA ĐỒNG CỎ «lib_lib_flower_meadow» — 1 node «flower_meadow» (Blender 5.2 headless · Cycles)
#  Việc «Cỏ giống thật» đợt 2 (26/11/2026): làm lại asset cũ (108 tam giác: cánh hoa = 2 thẻ chéo cắt
#  hình ảnh vẽ 128 px, thân dải phẳng) bằng Blender: hoa dựng THẬT 3 tầng cánh có múng, chụp ortho vào
#  atlas → thẻ; thân / lá / nút / cỏ xung quanh đúng tỉ lệ.
#
#  THAM CHIỆU THẬT: một cụm hoa vườn đồng cỏ thân thấp Ø ~35 cm, cao 25–48 cm — 3 bông hồng kép
#  (5–6 cm, 3 tầng cánh, nhụy vàng), 3 cúc vàng tim nâu (4–5 cm), 2 chùm cúc tím (3 đầu × 3 cm),
#  3 nút hoa xanh hồng, lá lông chim / lá xẻ thùy so le, 3 lá gốc cong xuống, 5 lá cỏ vây chân.
#  Đã trải qua: đầu hoa nghiêng theo hướng thân, ngọn cỏ gãy / ngả, sắc mỗi bông lệch nhau.
#
#  HỢP ĐỒNG GLB (giữ cho engine — world3d.js › createGroundCover, archcity/estate-gardens.js › populate,
#  tienphu/estate3d.js): node «flower_meadow» (transform đơn vị, mét, gốc tâm đáy) · refH = 0,4757 m
#  KHÔNG ĐỔI (libParts lấy chiều cao khung bao). VẬT LIỆU ĐỔI TÊN — BÁO RÕ: 3 vật liệu thẻ cũ
#  «lfm_peony» / «lfm_daisy» / «lfm_wild» gộp thành MỘT «lfm_bloom» (cùng một atlas → 1 lệnh vẽ thay 3);
#  «lfm_stem» giữ tên. Không consumer nào đọc tên vật liệu (đã rà: world3d.js, estate-gardens.js,
#  tienphu/props.js, estate3d.js, landmarks.js chỉ đọc TÊN NODE + id model).
#  Ra 3 file: lib_lib_flower_meadow.glb (atlas 512², lưới đủ) · .hd.glb (atlas 1024²) · .lod.glb (512², lưới gọn).
#
#  Chạy: blender -b --python scripts/blender/gen_lib_flower_meadow.py -- [--out public/models] [--look <thư mục>
#         --round f1] [--samples 128] [--q 88 --qh 80 --aq 100] [--no-export]
# ============================================================================
import bpy, sys, os, math, json, time
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
if HERE not in sys.path:
    sys.path.insert(0, HERE)
import gen_flora_blades as GB                      # noqa: E402
import gen_flora_cards_v2 as F2                    # noqa: E402
from gen_flora_cards_v2 import Tuft, grow, ribbon, disc, unit, lin, MB, side_of, grad   # noqa: E402

ID = 'lib_lib_flower_meadow'
REF = dict(flower_meadow=('H', 0.4757))
BUDGET = dict(base=150 * 1024, hd=250 * 1024, lod=150 * 1024)

# ô atlas (hệ 1024, gốc trên-trái) · khung chụp (rộng, cao) mét · màu trung bình đích (sRGB)
CELL = dict(peony=(0, 0, 256, 256), daisy=(256, 0, 256, 256), aster=(512, 0, 192, 192), bud=(704, 0, 96, 256),
            leaf_pinnate=(800, 0, 224, 512), leaf_lobed=(0, 256, 192, 384), blade=(192, 256, 96, 512), stem=(288, 256, 24, 384))
FRAME = dict(peony=(0.072, 0.072), daisy=(0.064, 0.064), aster=(0.048, 0.048), bud=(0.018, 0.048),
             leaf_pinnate=(0.100, 0.2286), leaf_lobed=(0.085, 0.170), blade=(0.036, 0.192), stem=(0.0107, 0.171))
TARGET = dict(peony=(232, 138, 164), daisy=(240, 196, 70), aster=(150, 132, 226), bud=(170, 160, 124),
              leaf_pinnate=(80, 126, 52), leaf_lobed=(76, 122, 50), blade=(94, 130, 58), stem=(98, 138, 62))
ALPHA_GAIN = dict(peony=1.35, daisy=1.45, aster=1.50, bud=1.30, leaf_pinnate=1.30, leaf_lobed=1.30, blade=1.30)
HEADS = dict(peony=0.066, daisy=0.056, aster=0.042, bud=0.024)   # đường kính thẻ (m) — hơn hoa thật một chút để mép không bị cắt


# ---------------------------------------------------------------- nguồn: hoa / lá
def FLAT(L, w0, prof, n, arch=2.0, z0=0.0):
    """Tham số cho grow() dựng một bộ phận PHẲNG trong mặt phẳng x–z (mặt quay về camera −y), dọc +z."""
    return dict(L=L, phi=0.0, th0=0.4, arch=arch, droop=0.0, w0=w0, n=n, prof=prof, x0=0.0, y0=0.0, z0=z0,
                roll0=90.0, twist=0.0, gnd=-9.0, rlim=9.0, zlim=9.0)


def petal_whorl(T, rng, c, n, L, W, c0, c1, phase=0.0, cup=0.14):
    """Một vòng cánh hoa tỏa quanh tâm c; đầu cánh ưng về camera (`cup`) → có múng, bắt bóng."""
    for k in range(n):
        a = phase + k * 6.2832 / n + rng.normal(0, 0.05)
        e = np.array([math.cos(a), 0.0, math.sin(a)])
        s = np.array([-e[2], 0.0, e[0]])
        P = np.array([c + e * (L * 0.12), c + e * (L * 0.55) + [0.0, -cup * W * 0.4, 0.0], c + e * L + [0.0, -cup * W, 0.0]])
        tt = np.array([0.0, 0.55, 1.0])
        T.add(*ribbon(dict(P=P, S=np.array([s, s, s]), Wd=np.array([W * 0.35, W, W * 0.55]), t=tt),
                      grad(tt, c0, [(x + y) * 0.5 for x, y in zip(c0, c1)], c1, 0.06, 0.02, rng), keel=0.10))


def ray_flower(T, rng, c, n, L, W, c0, c1, disc_r, dc0, dc1, dots=14):
    """Đầu hoa tia: n cánh lưỡi 2 lớp so le + tâm tròn gắn chấm (cúc)."""
    for k in range(n):
        a = k * 6.2832 / n + 0.09 * (k % 2)
        e = np.array([math.cos(a), 0.0, math.sin(a)])
        s = np.array([-e[2], 0.0, e[0]])
        yo = -0.0009 if k % 2 else 0.0
        P = np.array([c + e * (disc_r * 0.62) + [0.0, yo, 0.0], c + e * (L * 0.6) + [0.0, yo - 0.0005, 0.0], c + e * L + [0.0, yo, 0.0]])
        tt = np.array([0.0, 0.6, 1.0])
        T.add(*ribbon(dict(P=P, S=np.array([s, s, s]), Wd=np.array([W * 0.38, W, W * 0.52]), t=tt), grad(tt, c0, c0, c1, 0.0, 0.02, rng), cols=2))
    T.add(*disc(c + [0.0, -0.0022, 0.0], [0, -1, 0], disc_r, lin(dc0), lin(dc1), rng, n=16, wob=0.07))
    for k in range(dots):
        a, rr = k * 2.4, rng.uniform(0.18, 0.82) * disc_r
        T.add(*disc(c + np.array([math.cos(a) * rr, -0.0028, math.sin(a) * rr]), [0, -1, 0], disc_r * 0.11,
                    lin(tuple(min(255, int(v * 1.25)) for v in dc1)), lin(tuple(min(255, int(v * 1.05)) for v in dc0)), rng, n=6, wob=0.1))


def src_peony(rng):
    """Bông hồng kép: 3 tầng cánh (7 · 7 · 5) màu hồng đào, lớp trong sáng hơn, nhụy vàng ở giữa."""
    T = Tuft()
    c = np.array([0.0, 0.0, 0.036])
    petal_whorl(T, rng, c + [0.0, 0.0035, 0.0], 7, 0.027, 0.0145, (212, 88, 126), (244, 166, 192), phase=0.0, cup=0.10)
    petal_whorl(T, rng, c + [0.0, -0.0030, 0.0], 7, 0.021, 0.0125, (222, 104, 140), (248, 184, 206), phase=0.45, cup=0.16)
    petal_whorl(T, rng, c + [0.0, -0.0090, 0.0], 5, 0.0135, 0.0095, (232, 126, 158), (252, 202, 218), phase=0.9, cup=0.22)
    for k in range(12):
        a, rr = k * 2.4, rng.uniform(0.0018, 0.0046)
        T.add(*disc(c + np.array([math.cos(a) * rr, -0.0130, math.sin(a) * rr]), [0, -1, 0], 0.0013, lin((250, 216, 100)), lin((236, 184, 68)), rng, n=6, wob=0.1))
    return T


def src_daisy(rng):
    """Cúc vàng tim nâu: 16 cánh lưỡi vàng 2 lớp, tâm nâu cam chấm đậm."""
    T = Tuft()
    ray_flower(T, rng, np.array([0.0, 0.0, 0.032]), 16, 0.0225, 0.0060, (238, 190, 48), (252, 228, 124), 0.0105, (146, 92, 38), (176, 120, 48))
    return T


def src_aster(rng):
    """Cúc dại tím: 15 cánh lưỡi tím xanh, tâm vàng nhỏ."""
    T = Tuft()
    ray_flower(T, rng, np.array([0.0, 0.0, 0.024]), 15, 0.0150, 0.0030, (116, 98, 208), (186, 176, 244), 0.0048, (240, 194, 74), (212, 158, 56), dots=8)
    return T


def src_bud(rng):
    """Nút hoa: giọt thuôn, đài xanh ôm lấy nhụy hồng hé."""
    T = Tuft()
    g = grow(FLAT(0.024, 0.0115, lambda t, r: (math.sin(math.pi * t ** 0.70) ** 0.80) * (1.0 - 0.30 * t) * float(GB.sstep(0.0, 0.08, t)) + 0.03, 7, z0=0.012), rng)
    T.add(*ribbon(g, grad(g['t'], (88, 124, 60), (128, 150, 96), (232, 162, 182), 0.10, 0.02, rng), keel=0.10))
    for side in (1.0, -1.0):                            # 2 lá đài bám hai bên
        gs = grow(dict(L=0.014, phi=0.0 if side > 0 else math.pi, th0=13.0, arch=9.0, droop=0.0, w0=0.0036, n=3,
                       prof=lambda t, r: F2.PROF_LANCE(t, r, amp=0.0, nteeth=1.0), x0=0.0, y0=-0.0006, z0=0.0115,
                       roll0=90.0, twist=0.0, gnd=-9.0, rlim=9.0, zlim=9.0), rng)
        T.add(*ribbon(gs, grad(gs['t'], (70, 106, 50), (84, 124, 58), (104, 146, 74), 0.05, 0.02, rng), keel=0.08))
    return T


def src_leaf_pinnate(rng):
    """Lá lông chim: cuống + 6 cặp lá chét răng cưa to dần rồi nhỏ dần, lá chét đỉnh."""
    T = Tuft()
    Lf, base_z = 0.145, 0.012
    g = grow(dict(FLAT(Lf, 0.0026, lambda t, r: 1.0 - 0.7 * t, 12, z0=base_z), arch=1.5), rng)
    T.add(*ribbon(g, grad(g['t'], (96, 124, 60), (92, 130, 56), (104, 142, 66), 0.0, 0.0), keel=0.0))
    for i in range(6):
        s = 0.16 + 0.70 * i / 5.0
        b = np.array([0.0, 0.0, base_z + s * Lf])
        ell = 0.024 * (math.sin(math.pi * (0.22 + 0.72 * s)) ** 0.6) * rng.uniform(0.9, 1.1)
        for side in (1.0, -1.0):
            gl = grow(dict(L=ell, phi=0.0 if side > 0 else math.pi, th0=62.0 - 14.0 * s + rng.normal(0, 3.0), arch=rng.uniform(6, 12), droop=0.0,
                           w0=ell * 0.36, n=6, prof=lambda t, r: F2.PROF_LANCE(t, r, amp=0.30, nteeth=3.5), x0=b[0], y0=b[1] - 0.0004 * side, z0=b[2],
                           roll0=90.0, twist=0.0, gnd=-9.0, rlim=9.0, zlim=9.0), rng)
            gl['P'][:, 1] -= 0.14 * ell * gl['t'] ** 2
            T.add(*ribbon(gl, grad(gl['t'], (72, 116, 48), (82, 128, 54), (106, 146, 64), 0.14, 0.05, rng), keel=0.10))
    gt = grow(dict(L=0.014, phi=0.0, th0=0.0, arch=2.0, droop=0.0, w0=0.0050, n=5, prof=lambda t, r: F2.PROF_LANCE(t, r, amp=0.30, nteeth=3.5),
                   x0=0.0, y0=0.0, z0=base_z + Lf * 0.985, roll0=90.0, twist=0.0, gnd=-9.0, rlim=9.0, zlim=9.0), rng)
    T.add(*ribbon(gt, grad(gt['t'], (78, 120, 50), (88, 132, 56), (108, 148, 66), 0.14, 0.04, rng), keel=0.10))
    return T


def src_leaf_lobed(rng):
    """Lá xẻ thùy (mẫu đơn / hoàng cầm): hình trứng, 6 thùy lớn mỗi bên."""
    T = Tuft()

    def prof(t, r):
        lobe = 2.0 * abs((t * 6.5 + 0.2) % 1.0 - 0.5)
        return (math.sin(math.pi * t ** 0.6) ** 0.80) * (1.0 + 0.55 * (lobe - 0.5) * 2.0) * float(GB.sstep(0.0, 0.06, t)) + 0.03

    g = grow(dict(FLAT(0.140, 0.074, prof, 18, arch=3.0, z0=0.015)), rng)
    g['P'][:, 1] -= 0.010 * g['t'] ** 2
    T.add(*ribbon(g, grad(g['t'], (86, 122, 54), (72, 118, 48), (100, 140, 62), 0.30, 0.03, rng), keel=0.10))
    return T


def src_blade(rng):
    """Lá cỏ: dải gấp sống, ngọn thon, gân giữa sáng."""
    T = Tuft()
    g = grow(dict(FLAT(0.17, 0.0080, F2.PROF_BLADE, 12, arch=5.0, z0=0.006)), rng)
    T.add(*ribbon(g, grad(g['t'], (72, 104, 46), (94, 130, 58), (126, 158, 76), 0.22, 0.03, rng), keel=0.22))
    return T


SOURCES = [('peony', src_peony), ('daisy', src_daisy), ('aster', src_aster), ('bud', src_bud),
           ('leaf_pinnate', src_leaf_pinnate), ('leaf_lobed', src_leaf_lobed), ('blade', src_blade)]


def stem_pat(U, V):
    """Thân hoa: xanh, gân sáng ở giữa, sẫm về gốc."""
    edge = np.abs(U - 0.5) * 2.0
    return np.array([122, 160, 78])[None, None, :] * (1.0 - 0.24 * edge ** 2)[..., None] * (0.86 + 0.14 * V)[..., None]


PROC = dict(stem=stem_pat)


# ---------------------------------------------------------------- lưới game
def stem(mb, rng, L, az, th0, arch, n=3, w0=0.0034):
    g = grow(dict(L=L, phi=az, th0=th0, arch=arch, droop=0.0, w0=w0, n=n, x0=math.cos(az) * 0.014, y0=math.sin(az) * 0.014, z0=-0.01,
                  roll0=0.0, twist=0.0, gnd=-9.0, zlim=9.0, rlim=9.0), rng)
    t = g['t']
    jit = rng.uniform(0.92, 1.08)
    mb.strip(g['P'], g['S'], g['Wd'], np.array([0.66, 0.70, 0.60])[None, :] * jit * (1 - t)[:, None] + np.array([1.0, 1.0, 0.96])[None, :] * jit * t[:, None],
             CELL['stem'], mi=1)
    return g


def head(mb, base_pt, d, key, dia, top=True, mi=0):
    """Đầu hoa = thẻ NGỬA (vuông góc hướng thân — camera game nhìn từ trên) + 2 thẻ đứng bắt chéo."""
    d = unit(d)
    e1 = side_of(d)
    e2 = np.cross(d, e1)
    c = np.asarray(base_pt, np.float64) + d * (dia * 0.42)
    colr = (1.0, 1.0, 1.0)
    if top:
        mb.card(c - e2 * (dia * 0.5), e2, e1, dia, dia, CELL[key], colr, mi=mi)
    for sd in (e1, e2):
        mb.card(c - d * (dia * 0.5), d, sd, dia, dia, CELL[key], colr, mi=mi)
    return c


def leaf(mb, base_pt, laz, tilt, ll, key, wr, ny=2, bend=-0.14, col=(0.70, 0.74, 0.64)):
    d = np.array([math.cos(laz) * math.sin(math.radians(tilt)), math.sin(laz) * math.sin(math.radians(tilt)), math.cos(math.radians(tilt))])
    mb.card(np.asarray(base_pt, np.float64), d, side_of(d), ll, ll * wr, CELL[key], col, mi=0, ny=ny, bend=bend, nrm=(0, 0, -1), col_tip=(1.0, 1.0, 0.96))


def build(lod, rng):
    mb = MB()
    az0 = rng.random() * 6.283
    for k in range(2 if lod else 3):                   # bông hồng kép
        az = az0 + k * 2.094 + rng.normal(0, 0.25)
        g = stem(mb, rng, rng.uniform(0.330, 0.420) if k == 0 else rng.uniform(0.270, 0.380), az, rng.uniform(8, 24), rng.uniform(12, 34))
        head(mb, g['P'][-1], g['T'][-1], 'peony', HEADS['peony'] * rng.uniform(0.92, 1.08))
        if not lod or k == 0:
            leaf(mb, g['P'][1], az + rng.normal(0, 1.4), rng.uniform(30, 62), rng.uniform(0.085, 0.115), 'leaf_lobed' if k % 2 else 'leaf_pinnate', 0.50)
    for k in range(2 if lod else 3):                   # cúc vàng
        az = az0 + 1.05 + k * 2.094 + rng.normal(0, 0.25)
        g = stem(mb, rng, rng.uniform(0.235, 0.345), az, rng.uniform(10, 28), rng.uniform(12, 34))
        head(mb, g['P'][-1], g['T'][-1], 'daisy', HEADS['daisy'] * rng.uniform(0.92, 1.08))
        if not lod:
            leaf(mb, g['P'][1], az + rng.normal(0, 1.4), rng.uniform(34, 66), rng.uniform(0.080, 0.105), 'leaf_pinnate' if k % 2 else 'leaf_lobed', 0.46)
    for k in range(1 if lod else 2):                   # chùm cúc tím: thân + 3 cuống nhỏ
        az = az0 + 2.1 + k * 3.14 + rng.normal(0, 0.3)
        g = stem(mb, rng, rng.uniform(0.270, 0.350), az, rng.uniform(10, 26), rng.uniform(14, 32))
        top, d = g['P'][-1], g['T'][-1]
        e1 = side_of(d)
        e2 = np.cross(d, e1)
        for j in range(2 if lod else 3):
            a = j * 2.094 + rng.normal(0, 0.2)
            dd = unit(d + (math.cos(a) * e1 + math.sin(a) * e2) * rng.uniform(0.35, 0.6))
            ped = np.array([top, top + dd * rng.uniform(0.022, 0.036)])
            mb.strip(ped, np.array([e1, e1]), np.array([0.0022, 0.0018]), np.array([[0.80, 0.84, 0.74], [1.0, 1.0, 0.96]]), CELL['stem'], mi=1)
            head(mb, ped[-1], dd, 'aster', HEADS['aster'] * rng.uniform(0.9, 1.1), top=(j == 0))
        if not lod:
            leaf(mb, g['P'][1], az + rng.normal(0, 1.4), rng.uniform(36, 64), rng.uniform(0.075, 0.10), 'leaf_pinnate', 0.46)
    for k in range(1 if lod else 3):                   # nút hoa
        az = az0 + 0.5 + k * 2.0 + rng.normal(0, 0.3)
        g = stem(mb, rng, rng.uniform(0.190, 0.300), az, rng.uniform(8, 24), rng.uniform(10, 28), w0=0.0030)
        d = g['T'][-1]
        for sd in (side_of(d), np.cross(d, side_of(d))):
            mb.card(g['P'][-1], d, sd, HEADS['bud'], HEADS['bud'] * 0.5, CELL['bud'], (1.0, 1.0, 1.0), mi=0)
    for k in range(2 if lod else 4):                   # lá gốc cong xuống
        leaf(mb, (math.cos(az0 + k * 2.1) * 0.02, math.sin(az0 + k * 2.1) * 0.02, -0.005), az0 + k * 2.1 + rng.normal(0, 0.3),
             rng.uniform(50, 74), rng.uniform(0.10, 0.14), 'leaf_lobed' if k % 2 else 'leaf_pinnate', 0.52, ny=3, bend=-0.24, col=(0.64, 0.68, 0.58))
    for k in range(3 if lod else 5):                   # lá cỏ vây chân (1 lá gãy ngả)
        az = az0 + k * 1.256 + rng.normal(0, 0.25)
        g = grow(dict(L=rng.uniform(0.13, 0.19), phi=az, th0=rng.uniform(18, 50), arch=rng.uniform(30, 66), droop=rng.uniform(10, 28), w0=0.0090, n=4,
                      kink=(70.0 if (k == 1 and not lod) else 0.0), tk=0.55, x0=math.cos(az) * 0.03, y0=math.sin(az) * 0.03, z0=-0.008,
                      roll0=0.0, twist=rng.uniform(-35, 35), gnd=0.004, zlim=9.0, rlim=9.0), rng)
        t = g['t']
        mb.strip(g['P'], g['S'], g['Wd'], np.array([0.70, 0.74, 0.62])[None, :] * (1 - t)[:, None] + np.array([1.0, 1.0, 0.95])[None, :] * t[:, None], CELL['blade'], mi=0)
    return mb


def main():
    a = F2.parse_cli(ID + ' — cụm hoa đồng cỏ (Blender + atlas nướng)')
    out, work, look = F2.cli_paths(a)
    t0 = time.time()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scn = bpy.context.scene
    scn.unit_settings.system = 'METRIC'
    scn.unit_settings.scale_length = 1.0
    src_mat = F2.make_tuft_mat()
    src = {}
    for key, fn in SOURCES:
        src[key], _ = F2.make_object('src_' + key, fn(np.random.default_rng(7001 + sum(ord(c) for c in key))), src_mat)
    F2.bake_setup(a.samples)
    A = F2.Atlas(1024)
    pool = list(src.values())
    for key, _fn in SOURCES:
        pm = F2.render_cell(pool, [src[key]], os.path.join(work, 'cell_%s.exr' % key), CELL[key][2], CELL[key][3], FRAME[key][0], FRAME[key][1])
        A.put(pm, key, CELL[key], TARGET[key], ALPHA_GAIN.get(key, 1.25))
    for key, fn in PROC.items():
        A.put(F2.proc_cell(CELL[key][2], CELL[key][3], fn), key, CELL[key], TARGET[key])
    A.finish()
    A5 = F2.Atlas(512)
    A5.rgb, A5.a = F2.GC.box_resize(np.asarray(A.rgb, np.float64), 512, 512), F2.GC.box_resize(np.asarray(A.a, np.float64)[..., None], 512, 512)[..., 0]
    A5.finish()
    img_hd, img_sd = A.image('lfm_atlas_hd'), A5.image('lfm_atlas')
    if look:
        A.png(os.path.join(look, 'atlas_flower_meadow_1024_%s.png' % a.round))
        A5.png(os.path.join(look, 'atlas_flower_meadow_512_%s.png' % a.round))
    full, lod, info = {}, {}, {}
    for flag, store in ((False, full), (True, lod)):
        ob, inf = F2.object_from_mb('flower_meadow', build(flag, np.random.default_rng(5101 + (7 if flag else 0))), [])
        k = F2.fit_ref(ob, REF['flower_meadow'][1], 'H')
        mn, mx = F2.bbox_of(ob)
        inf.update(scale=round(float(k), 4), size=[round(float(x), 4) for x in (mx - mn)], min=[round(float(x), 4) for x in mn])
        ob['refH'], ob['refMax'] = round(float(mx[2] - mn[2]), 4), round(float(max(mx - mn)), 4)
        info['flower_meadow' + ('_lod' if flag else '')] = inf
        print('NODE %-16s tris=%4d hệ số co %.3f → khung %s' % ('flower_meadow' + ('_lod' if flag else ''), inf['tris'], k, inf['size']))
        store['flower_meadow'] = ob
    reports = {}
    if not a.no_export:
        pairs = dict(sd=(F2.mat_card('lfm_bloom', img_sd, 0.5), F2.mat_solid('lfm_stem', img=img_sd, rough=0.62)),
                     hd=(F2.mat_card('lfm_bloom', img_hd, 0.5), F2.mat_solid('lfm_stem', img=img_hd, rough=0.62)))
        reports = F2.export_sets([('base', full, 'sd', a.q, ''), ('hd', full, 'hd', a.qh, '.hd'), ('lod', lod, 'sd', a.q, '.lod')],
                                 out, work, ID, 'lfm', pairs, ('lfm_bloom', 'lfm_stem'), BUDGET, aq=a.aq)
    for o in pool + list(lod.values()):
        o.hide_render = True
    if look:
        F2.set_mats(list(full.values()), (F2.mat_card('lfm_bloom_look', img_hd, 0.5, look=True), F2.mat_solid('lfm_stem_look', img=img_hd, rough=0.62, look=True)))
        for p in F2.look_assets([(full['flower_meadow'], 0.0)], look, 'flower_meadow_' + a.round, samples=max(64, a.samples), res=(1400, 900)):
            print('LOOK', p)
    with open(os.path.join(work, 'flower_meadow.manifest.json'), 'w', encoding='utf-8') as f:
        json.dump(dict(id=ID, ref=REF, cells=A.info, nodes=info, materials_note='lfm_peony + lfm_daisy + lfm_wild → lfm_bloom (một atlas)',
                       pack={k: dict(bytes=v['bytes'], textures=v['textures'], materials=v['materials']) for k, v in reports.items()}),
                  f, ensure_ascii=False, indent=1)
    print('LIB_FLOWER_MEADOW_DONE %.1fs' % (time.time() - t0))


if __name__ == '__main__':
    main()
