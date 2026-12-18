# -*- coding: utf-8 -*-
# ============================================================================
#  BỤI DƯỚI TÁN «lib_lib_shrub_under» — 3 biến thể, mỗi biến thể 1 node (Blender 5.2 headless · Cycles)
#  Việc «Cỏ giống thật» đợt 2 (26/11/2026): làm lại asset cũ (thẻ phẳng vẽ 4 hình, 132 tam giác, màu đỉnh
#  0,17–0,38 làm bụi thành vệt đen trên nền cỏ mới). Dụng chung: gen_flora_cards_v2.py (phần «DỤNG CHUNG
#  CHO LỚP PHỦ ĐẤT»).
#
#  THAM CHIẾU THẬT (ngoài đời · cỡ thật · đặc điểm nhận dạng · đã trải qua gì)
#   · fern         — dương xỉ đất ẩm: 8–12 lá lông chim tỏa thành bình từ ngọn thân rễ, cuống dựng 16–34°
#                    rồi cong vòm, ngọn rủ; 16–21 cặp lá chét xẻ thuỳ; 2 lá non cuộn ốc (fiddlehead);
#                    1 lá già khô rũ xuống đất. Lá 40–56 cm, phiến 12–14 cm.
#   · weed         — bụi cỏ dại họ cúc ven đường: 6 thân dựng 40–54 cm, lá răng cưa so le (má hẹp / lá
#                    rộng xẻ thuỳ), hoa tán kép trắng / đầu vàng tim nâu / cúc tím; 2 lá rosette to cong xuống.
#   · bamboo_shoot — bụi trúc non: 3 thân 0,77–1,39 m, đốt 18–28 cm, vỏ xanh vàng có phấn trắng, sẹo đốt
#                    nâu; cành lá ở 2 đốt trên, chùm 2–3 lá mác 8,5–14 cm rủ; 1 măng non vảy nâu ở chân.
#
#  KỸ THUẬT: bộ phận chi tiết (lá chét, lá, hoa, cuống) dựng THẬT trong mặt phẳng x–z → render ortho
#  (film trong suốt, Cycles) vào ô atlas 1024² → hệ số sáng cho trung bình theo độ phủ = màu đích → lan màu
#  dưới alpha (alpha-test không viền tối) → lưới game: THẺ dọc đường cong (dương xỉ), THẺ cong 2–3 đoạn
#  (lá), đầu hoa 3 thẻ (2 chéo + 1 ngửa), THÂN ỐNG 6 cạnh có uv đốt (trúc), măng = côn vảy.
#
#  HỢP ĐỒNG GLB (giữ cho engine — world3d.js › libParts / createGroundCover, estate-gardens.js,
#  tienphu/props.js): node «fern», «weed», «bamboo_shoot» (transform đơn vị, mét, gốc tâm đáy) · vật liệu
#  «shrub_card» (MASK 0,5) + «shrub_stem» (OPAQUE) · refH (chiều cao khung bao từng node) KHÔNG ĐỔI:
#  0,5373 / 0,6866 / 1,3910 m. COLOR_0 gần trắng (0,62–1,0 = gradient gốc sẫm → ngọn).
#  Ra 3 file: lib_lib_shrub_under.glb (atlas 512², lưới đủ) · .hd.glb (atlas 1024²) · .lod.glb (512², lưới gọn).
#
#  Chạy: blender -b --python scripts/blender/gen_lib_shrub_under.py -- [--out public/models] [--look <thư mục>
#         --round r1] [--samples 128] [--q 88 --qh 80 --aq 100] [--no-export]
# ============================================================================
import bpy, sys, os, math, json, time
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
if HERE not in sys.path:
    sys.path.insert(0, HERE)
import gen_flora_blades as GB                      # noqa: E402
import gen_flora_cards_v2 as F2                    # noqa: E402
from gen_flora_cards_v2 import Tuft, grow, ribbon, disc, unit, lin, MB   # noqa: E402

ID = 'lib_lib_shrub_under'
REF = dict(fern=('H', 0.5373), weed=('H', 0.6866), bamboo_shoot=('H', 1.3910))   # khung bao THẾ GIỚI bản cũ → refH
KTEX = 5                                           # số đốt vẽ trong ô «culm»
BUDGET = dict(base=150 * 1024, hd=250 * 1024, lod=150 * 1024)

# ô atlas (hệ 1024, gốc trên-trái) · khung chụp (rộng, cao) mét · màu trung bình đích (sRGB) — tỉ lệ ô = tỉ lệ khung
CELL = dict(fern_a=(0, 0, 160, 640), fern_b=(160, 0, 160, 640), crozier=(320, 0, 200, 640),
            bamboo_leaf=(520, 0, 96, 640), weed_leaf_a=(616, 0, 192, 640), weed_leaf_b=(808, 0, 216, 640),
            umbel=(0, 640, 256, 256), composite=(256, 640, 256, 256), aster=(512, 640, 256, 256),
            culm=(768, 640, 64, 384), stem=(832, 640, 24, 384), sheath=(856, 640, 64, 384))
FRAME = dict(fern_a=(0.150, 0.600), fern_b=(0.150, 0.600), crozier=(0.1125, 0.360),
             bamboo_leaf=(0.036, 0.240), weed_leaf_a=(0.066, 0.220), weed_leaf_b=(0.0743, 0.220),
             umbel=(0.084, 0.084), composite=(0.064, 0.064), aster=(0.060, 0.060),
             culm=(0.040, 0.240), stem=(0.012, 0.192), sheath=(0.040, 0.240))
TARGET = dict(fern_a=(74, 112, 54), fern_b=(72, 112, 58), crozier=(92, 128, 60), bamboo_leaf=(86, 130, 58),
              weed_leaf_a=(82, 126, 52), weed_leaf_b=(74, 118, 48), umbel=(226, 226, 216), composite=(236, 196, 64),
              aster=(140, 122, 214), culm=(138, 172, 84), stem=(96, 134, 60), sheath=(108, 96, 58))
ALPHA_GAIN = dict(fern_a=1.30, fern_b=1.30, crozier=1.25, bamboo_leaf=1.30, weed_leaf_a=1.30, weed_leaf_b=1.30,
                  umbel=1.45, composite=1.40, aster=1.45)
HEADS = (('umbel', 0.080), ('composite', 0.060), ('aster', 0.052))   # (ô, đường kính thẻ hoa (m))


# ---------------------------------------------------------------- nguồn: dáng lá
def PROF_PINNA(t, rng, nlobe=5.5, amp=0.34):
    """Lá chét dương xỉ: thuôn, xẻ thuỳ đều hai bên (5–6 thuỳ), gốc hẹp."""
    lobe = 2.0 * abs((t * nlobe + 0.25) % 1.0 - 0.5)
    return (math.sin(math.pi * t ** 0.9) ** 0.72) * (1.0 + amp * (lobe - 0.5) * 2.0) * float(GB.sstep(0.0, 0.07, t)) + 0.03


def PROF_BAMBOO_LEAF(t, rng):
    """Lá trúc: mác dài, rộng nhất ở 1/3 dưới, ngọn nhọn kéo dài."""
    return (math.sin(math.pi * t ** 0.62) ** 0.85) * (1.0 - 0.55 * t) * float(GB.sstep(0.0, 0.05, t)) + 0.02


def PROF_WEED_B(t, rng):
    """Lá rộng xẻ thuỳ (họ cúc): hình trứng, 11 răng vừa."""
    lobe = 2.0 * abs((t * 11.0 + 0.15) % 1.0 - 0.5)
    return (math.sin(math.pi * t ** 0.55) ** 0.80) * (1.0 + 0.30 * (lobe - 0.5) * 2.0) * float(GB.sstep(0.0, 0.05, t)) + 0.03


def PROF_WEED_A(t, rng):
    return F2.PROF_LANCE(t, rng, amp=0.20, nteeth=14.0)


def FLAT(L, w0, prof, n, arch=2.0, z0=0.0):
    """Tham số cho grow() dựng một lá PHẲNG trong mặt phẳng x–z (mặt quay về camera −y), dọc +z."""
    return dict(L=L, phi=0.0, th0=0.4, arch=arch, droop=0.0, w0=w0, n=n, prof=prof, x0=0.0, y0=0.0, z0=z0,
                roll0=90.0, twist=0.0, gnd=-9.0, rlim=9.0, zlim=9.0)


def grad(t, c0, c1, c2, mid_gain, jit=0.03, rng=None):
    """Màu dọc lá (linear) gốc → thân → ngọn + hệ số sáng gân giữa."""
    a, b, c = lin(c0), lin(c1), lin(c2)
    rgb = np.where((t < 0.4)[:, None], a[None, :] + (b - a)[None, :] * GB.sstep(0.0, 0.4, t)[:, None],
                   b[None, :] + (c - b)[None, :] * GB.sstep(0.4, 1.0, t)[:, None])
    if rng is not None:
        rgb = rgb * (1.0 + rng.normal(0.0, jit, 3))[None, :]
    return np.concatenate([rgb, np.full((len(t), 1), mid_gain)], 1)


def src_leaf(T, rng, L, w0, prof, n, c0, c1, c2, mid_gain, arch=2.0, ybow=0.0, jit=0.03, fh=0.24):
    g = grow(FLAT(L, w0, prof, n, arch=arch, z0=max(0.0, (fh - L) * 0.5)), rng)
    g['P'][:, 1] -= ybow * g['t'] ** 2                 # ngọn hơi cong ra sau — có chiều sâu, bắt bóng
    T.add(*ribbon(g, grad(g['t'], c0, c1, c2, mid_gain, jit, rng), keel=0.12))
    return g


def side_of(d):
    """Vectơ ngang vuông góc với d (d gần thẳng đứng thì lấy trục x)."""
    s = np.cross([0.0, 0.0, 1.0], d)
    return unit(s if np.linalg.norm(s) > 1e-5 else np.array([1.0, 0.0, 0.0]))


# ---------------------------------------------------------------- nguồn: từng bộ phận
def src_fern(rng, n_pairs, plen, wide, c_root, c_tip):
    """Lá dương xỉ phẳng: cuống + gân giữa trần 14 % rồi 16–21 cặp lá chét xẻ thuỳ góc 64° → 38°, lá chét đỉnh."""
    T = Tuft()
    Lf = 0.50
    g = grow(dict(FLAT(Lf, 0.0044, lambda t, r: 1.0 - 0.80 * t, 16, z0=0.03), arch=1.0), rng)
    T.add(*ribbon(g, grad(g['t'], (100, 94, 52), (96, 116, 56), (92, 132, 62), 0.0, 0.0), keel=0.0))
    for i in range(n_pairs):
        s = 0.14 + 0.82 * i / max(n_pairs - 1, 1)
        base = np.array([0.0, 0.0, 0.03 + s * Lf])
        ell = plen * (math.sin(math.pi * (0.10 + 0.86 * s)) ** 0.55) * rng.uniform(0.9, 1.1)
        for side in (1.0, -1.0):
            gl = grow(dict(L=ell, phi=0.0 if side > 0 else math.pi, th0=64.0 - 26.0 * s + rng.normal(0, 3.0), arch=rng.uniform(6, 14),
                           droop=0.0, w0=ell * wide, n=5, prof=PROF_PINNA, x0=base[0], y0=base[1] - 0.0004 * side, z0=base[2],
                           roll0=90.0, twist=0.0, gnd=-9.0, rlim=9.0, zlim=9.0), rng)
            gl['P'][:, 1] -= 0.20 * ell * gl['t'] ** 2
            T.add(*ribbon(gl, grad(gl['t'], c_root, [(a + b) * 0.5 for a, b in zip(c_root, c_tip)], c_tip, 0.10, 0.06, rng), keel=0.10))
    gt = grow(dict(L=plen * 0.5, phi=0.0, th0=0.0, arch=2.0, droop=0.0, w0=plen * 0.5 * wide, n=4,
                   prof=lambda t, r: PROF_PINNA(t, r, nlobe=2.5), x0=0.0, y0=0.0, z0=0.03 + Lf * 0.985, roll0=90.0, twist=0.0,
                   gnd=-9.0, rlim=9.0, zlim=9.0), rng)
    T.add(*ribbon(gt, grad(gt['t'], c_root, c_tip, c_tip, 0.10, 0.03, rng), keel=0.10))
    return T


def crozier_path(Ls, n=40):
    """(P (n+1, 2) [x, z], u) : cuống THẲNG 60 % chiều dài rồi cuộn ốc ~1,7 vòng, bán kính co 22 → 6 mm (fiddlehead)."""
    ds = Ls / n
    p, psi, P, U = np.zeros(2), 0.0, [np.zeros(2)], [0.0]
    for i in range(n):
        u = i / n
        if u > 0.60:
            w = (u - 0.60) / 0.40
            psi += ds / (0.022 * (1.0 - w) + 0.006 * w)
        p = p + ds * np.array([-math.sin(psi), math.cos(psi)])
        P.append(p.copy())
        U.append((i + 1) / n)
    return np.array(P), np.array(U)


def src_crozier(rng):
    """Lá non cuộn ốc: gân cuộn (nâu vảy ở gốc → xanh), vài lá chét nhỏ ở đoạn thẳng trên."""
    T = Tuft()
    P2, U = crozier_path(0.33)
    P2[:, 1] += 0.02
    S2 = np.stack([P2[1:, 1] - P2[:-1, 1], -(P2[1:, 0] - P2[:-1, 0])], 1)
    S2 = np.concatenate([S2[:1], S2], 0)
    S2 /= np.maximum(np.linalg.norm(S2, axis=1, keepdims=True), 1e-9)
    g = dict(P=np.concatenate([P2[:, :1], np.zeros((len(P2), 1)), P2[:, 1:]], 1),
             S=np.concatenate([S2[:, :1], np.zeros((len(S2), 1)), S2[:, 1:]], 1),
             Wd=0.0036 * (1.0 - 0.58 * U), t=U)
    t = g['t']
    rgb = np.where((t < 0.3)[:, None], lin((110, 88, 52))[None, :] + (lin((84, 124, 56)) - lin((110, 88, 52)))[None, :] * (t / 0.3)[:, None],
                   lin((84, 124, 56))[None, :] + (lin((112, 150, 72)) - lin((84, 124, 56)))[None, :] * ((t - 0.3) / 0.7)[:, None])
    T.add(*ribbon(g, np.concatenate([rgb, np.zeros((len(t), 1))], 1), keel=0.0))
    for i in range(24, 40, 3):                          # lá chét nhỏ ở đoạn thẳng trên (u 0,58 → 0,97 tính theo chỉ số)
        if U[i] > 0.74:
            break
        for side in (1.0, -1.0):
            gl = grow(dict(L=0.006 + 0.010 * (U[i] - 0.55), phi=0.0 if side > 0 else math.pi, th0=66.0, arch=8.0, droop=0.0, w0=0.0035, n=3,
                           prof=lambda tt, r: PROF_PINNA(tt, r, nlobe=1.5, amp=0.2), x0=P2[i, 0], y0=0.0, z0=P2[i, 1], roll0=90.0, twist=0.0,
                           gnd=-9.0, rlim=9.0, zlim=9.0), rng)
            T.add(*ribbon(gl, grad(gl['t'], (70, 112, 52), (96, 140, 64), (120, 160, 80), 0.10, 0.04, rng), keel=0.10))
    return T


def src_bamboo_leaf(rng):
    T = Tuft()
    src_leaf(T, rng, 0.15, 0.022, PROF_BAMBOO_LEAF, 12, (96, 132, 62), (80, 124, 52), (110, 152, 66), 0.30, arch=3.0, ybow=0.012)
    return T


def src_weed_a(rng):
    T = Tuft()
    src_leaf(T, rng, 0.145, 0.046, PROF_WEED_A, 18, (92, 128, 60), (80, 126, 52), (108, 146, 66), 0.32, arch=4.0, ybow=0.010, fh=0.22)
    return T


def src_weed_b(rng):
    T = Tuft()
    src_leaf(T, rng, 0.145, 0.080, PROF_WEED_B, 18, (86, 120, 54), (72, 118, 48), (100, 140, 62), 0.30, arch=3.0, ybow=0.010, fh=0.22)
    return T


def src_umbel(rng):
    """Tán hoa kép (cúc ngàn hoa / ngò rải): tán giữa + 2 vành tán nhỏ, cuống nhỏ tỏa từ tâm — có khe hở."""
    T = Tuft()
    c = np.array([0.0, 0.0, 0.042])
    nrm = np.array([0.0, -1.0, 0.0])
    W, WL = (238, 238, 230), (208, 208, 196)
    T.add(*disc(c, nrm, 0.0105, lin((222, 222, 160)), lin(W), rng, n=12, wob=0.18))
    for ring, (rad, rr, nn) in enumerate(((0.0225, 0.0075, 8), (0.0365, 0.0046, 8))):
        for j in range(nn):
            a = j * 2.0 * math.pi / nn + ring * 0.39 + rng.normal(0, 0.08)
            q = c + np.array([math.cos(a) * rad, -0.002 - 0.002 * ring, math.sin(a) * rad])
            e = unit(q - c)
            s = np.array([-e[2], 0.0, e[0]])
            T.add(*ribbon(dict(P=np.array([c, q]), S=np.array([s, s]), Wd=np.array([0.0016, 0.0012]), t=np.array([0.0, 1.0])),
                         np.concatenate([np.tile(lin((196, 206, 160)), (2, 1)), np.zeros((2, 1))], 1), cols=2))
            T.add(*disc(q, nrm, rr, lin(WL if ring else (226, 226, 206)), lin(W), rng, n=9, wob=0.24))
    return T


def src_composite(rng):
    """Đầu hoa hình ống + 22 cánh lưỡi vàng 2 lớp, tim nâu cam chấm đậm (cúc / má lu / son tra)."""
    T = Tuft()
    c = np.array([0.0, 0.0, 0.032])
    for k in range(22):
        a = k * 2.0 * math.pi / 22 + 0.07 * (k % 2)
        e = np.array([math.cos(a), 0.0, math.sin(a)])
        s = np.array([-e[2], 0.0, e[0]])
        yo = -0.0012 if k % 2 else 0.0
        P = np.array([c + e * 0.006 + [0, yo, 0], c + e * 0.015 + [0, yo - 0.0008, 0], c + e * (0.0255 if k % 2 else 0.0240) + [0, yo - 0.0004, 0]])
        C2 = grad(np.array([0.0, 0.5, 1.0]), (236, 182, 44), (246, 206, 62), (252, 228, 118), 0.0, 0.02, rng)
        T.add(*ribbon(dict(P=P, S=np.array([s, s, s]), Wd=np.array([0.0022, 0.0048, 0.0032]), t=np.array([0.0, 0.5, 1.0])), C2, cols=2))
    T.add(*disc(c + [0, -0.0026, 0], [0, -1, 0], 0.0108, lin((122, 78, 32)), lin((170, 114, 46)), rng, n=16, wob=0.08))
    for k in range(16):
        a = k * 2.4
        rr = rng.uniform(0.003, 0.009)
        q = c + np.array([math.cos(a) * rr, -0.0030, math.sin(a) * rr])
        T.add(*disc(q, [0, -1, 0], 0.0012, lin((212, 156, 70)), lin((196, 140, 58)), rng, n=6, wob=0.1))
    return T


def src_aster(rng):
    """Cúc dại tím: 18 cánh lưỡi tím xanh, tâm vàng."""
    T = Tuft()
    c = np.array([0.0, 0.0, 0.030])
    for k in range(18):
        a = k * 2.0 * math.pi / 18
        e = np.array([math.cos(a), 0.0, math.sin(a)])
        s = np.array([-e[2], 0.0, e[0]])
        yo = -0.0010 if k % 2 else 0.0
        P = np.array([c + e * 0.0045 + [0, yo, 0], c + e * 0.011 + [0, yo - 0.0006, 0], c + e * 0.0195 + [0, yo, 0]])
        C2 = grad(np.array([0.0, 0.5, 1.0]), (112, 96, 204), (134, 116, 222), (186, 178, 244), 0.0, 0.02, rng)
        T.add(*ribbon(dict(P=P, S=np.array([s, s, s]), Wd=np.array([0.0016, 0.0040, 0.0024]), t=np.array([0.0, 0.5, 1.0])), C2, cols=2))
    T.add(*disc(c + [0, -0.0022, 0], [0, -1, 0], 0.0056, lin((238, 192, 72)), lin((208, 154, 52)), rng, n=12, wob=0.10))
    return T


SOURCES = [('fern_a', lambda r: src_fern(r, 16, 0.064, 0.24, (56, 98, 44), (94, 138, 60))),
           ('fern_b', lambda r: src_fern(r, 21, 0.058, 0.30, (54, 96, 52), (106, 148, 76))),
           ('crozier', src_crozier), ('bamboo_leaf', src_bamboo_leaf), ('weed_leaf_a', src_weed_a), ('weed_leaf_b', src_weed_b),
           ('umbel', src_umbel), ('composite', src_composite), ('aster', src_aster)]


# ---------------------------------------------------------------- nguồn: ô thủ tục (vỏ thân / cuống / vảy măng)
def culm_pat(U, V):
    """Vỏ trúc: xanh vàng vân dọc, loang phấn trắng, mỗi đốt có sẹo nâu + vòng phấn nhạt ở ĐỈNH ô con (KTEX đốt)."""
    r = np.random.default_rng(3)
    xs = np.linspace(0, 1, 24)
    prof = 1.0 + (np.cumsum(r.normal(0, 0.03, 24)) - np.mean(np.cumsum(r.normal(0, 0.03, 24)))) * 0.6
    stri = np.interp(U, xs, prof)
    bloom = np.clip((np.interp(U, np.linspace(0, 1, 9), r.uniform(0, 1, 9)) - 0.55) * 2.5, 0, 1) * 0.35
    col = np.array([138, 172, 84])[None, None, :] * stri[..., None]
    col = col * (1 - bloom[..., None]) + np.array([214, 222, 176])[None, None, :] * bloom[..., None]
    tv = (V * KTEX) % 1.0
    ring, scar = ((tv > 0.945) & (tv <= 0.972))[..., None], ((tv > 0.972) & (tv <= 0.992))[..., None]
    col = np.where(ring, np.array([206, 214, 158]), col)
    col = np.where(scar, np.array([92, 86, 48]), col)
    return col * (0.90 + 0.10 * V)[..., None]


def stem_pat(U, V):
    """Cuống cỏ dại: xanh, sáng ở giữa (gân), sẫm dần về gốc."""
    edge = np.abs(U - 0.5) * 2.0
    return np.array([118, 158, 76])[None, None, :] * (1.0 - 0.22 * edge ** 2)[..., None] * (0.86 + 0.14 * V)[..., None]


def sheath_pat(U, V):
    """Vảy măng non: 6 tầng vảy chồng mép chữ V so le, nâu ô-liu, mép sáng, lông tơ nhạt."""
    r = np.random.default_rng(5)
    rows = 6.0
    tv, row = (V * rows) % 1.0, np.floor(V * rows)
    edge = 0.10 * np.abs((U * 2.0) % 1.0 - 0.5) * 2.0 + 0.04 * (row % 2)
    col = np.array([106, 94, 56])[None, None, :] * (1 - tv[..., None]) + np.array([70, 92, 48])[None, None, :] * tv[..., None]
    col = np.where((tv < edge)[..., None], np.array([142, 126, 76]), col)
    hair = r.random(U.shape) > 0.965
    return np.where(hair[..., None], np.array([196, 186, 140]), col)


PROC = dict(culm=culm_pat, stem=stem_pat, sheath=sheath_pat)


# ---------------------------------------------------------------- lưới game
def lamina_w(t, plen):
    """Độ rộng phiến lá dương xỉ dọc cuống — khớp bao alpha của ô (14 % gốc là cuống trần)."""
    s = np.clip((t - 0.14) / 0.86, 0.0, 1.0)
    return 0.011 + 2.0 * plen * np.sin(math.pi * (0.10 + 0.86 * s)) ** 0.55


def crozier_card(mb, rng):
    """Thẻ lá non: cuống = dải hẹp lấy vệt giữa ô; phần cuộn = thẻ rộng cả ô (uv trùng khít hình nguồn)."""
    cell = CELL['crozier']
    fw, fh = FRAME['crozier']
    s = rng.uniform(0.85, 1.15)
    P2, U = crozier_path(0.33 * s)
    P2[:, 1] += 0.02 * s
    az = rng.random() * 6.2832
    th0 = math.radians(rng.uniform(6, 26))
    up = np.array([math.cos(az) * math.sin(th0), math.sin(az) * math.sin(th0), math.cos(th0)])
    side = side_of(up)
    base = np.array([math.cos(az) * 0.012, math.sin(az) * 0.012, -0.008])
    P3 = lambda x, z: base + side * x + up * z        # noqa: E731
    c0, c1 = np.array([0.70, 0.72, 0.64]), np.array([1.0, 1.0, 0.96])
    idx = [0, 8, 16, 24]                              # u = 0 → 0,6 (40 bước)
    Pst = np.array([P3(P2[i, 0], P2[i, 1]) for i in idx])
    mb.strip(Pst, np.array([side] * len(idx)), np.full(len(idx), 0.0070 * s), c0[None, :] + (c1 - c0)[None, :] * np.linspace(0, 0.6, len(idx))[:, None],
             cell, mi=0, v0=P2[0, 1] / (fh * s), v1=P2[24, 1] / (fh * s), u0=0.5 - 0.0035 / fw, u1=0.5 + 0.0035 / fw)
    za, zb = P2[24, 1], fh * s
    mb.card(P3(0.0, za), up, side, zb - za, fw * s, cell, c1, mi=0, ny=2, v0=za / (fh * s), v1=1.0)


def build_fern(lod, rng):
    """Dương xỉ: 8 (lod 5) lá tỏa bình + 2 (lod 1) lá non cuộn + 1 lá khô rũ."""
    mb = MB()
    n_f = 5 if lod else 8
    for k in range(n_f):
        az = k * 6.2832 / n_f + rng.normal(0, 0.22)
        dead = (k == 3 and not lod)
        L = rng.uniform(0.46, 0.56) * (1.0 if k % 2 == 0 else 0.92) * (0.66 if dead else 1.0)
        cell = CELL['fern_a'] if k % 2 == 0 else CELL['fern_b']
        g = grow(dict(L=L, phi=az, th0=rng.uniform(10, 22) + (54.0 if dead else 0.0), arch=rng.uniform(22, 38) + (36.0 if dead else 0.0),
                      droop=rng.uniform(6, 16) + (20.0 if dead else 0.0), w0=1.0, n=5 if lod else 6,
                      x0=math.cos(az) * 0.014, y0=math.sin(az) * 0.014, z0=-0.01, roll0=0.0, twist=rng.uniform(18, 46), gnd=0.006, zlim=9.0, rlim=9.0), rng)
        t = g['t']
        jit = rng.uniform(0.90, 1.10)
        c0 = np.array([0.62, 0.54, 0.38]) * jit if dead else np.array([0.62, 0.64, 0.58]) * jit
        c1 = np.array([0.94, 0.84, 0.64]) * jit if dead else np.array([1.0, 1.0, 0.96]) * jit
        mb.strip(g['P'], g['S'], lamina_w(t, 0.064 if k % 2 == 0 else 0.058), c0[None, :] * (1 - t)[:, None] + c1[None, :] * t[:, None], cell, mi=0)
    for _k in range(1 if lod else 2):
        crozier_card(mb, rng)
    return mb


def build_weed(lod, rng):
    """Bụi cỏ dại: 6 (lod 4) thân, lá so le 2 (1) + 2 (1) lá rosette, đầu hoa 3 thẻ."""
    mb = MB()
    n_s = 4 if lod else 6
    for k in range(n_s):
        az = k * 6.2832 / n_s + rng.normal(0, 0.35)
        g = grow(dict(L=rng.uniform(0.56, 0.70), phi=az, th0=rng.uniform(6, 24), arch=rng.uniform(12, 32), droop=0.0, w0=0.0050, n=4,
                      x0=math.cos(az) * 0.02, y0=math.sin(az) * 0.02, z0=-0.01, roll0=0.0, twist=0.0, gnd=-9.0, zlim=9.0, rlim=9.0), rng)
        t = g['t']
        jit = rng.uniform(0.92, 1.08)
        col = np.array([0.66, 0.70, 0.60])[None, :] * jit * (1 - t)[:, None] + np.array([1.0, 1.0, 0.96])[None, :] * jit * t[:, None]
        mb.strip(g['P'], g['S'], g['Wd'], col, CELL['stem'], mi=0)
        for j in range(2 if lod else 3):
            idx = 1 + j
            laz, tilt = az + rng.normal(0, 1.5) + j * 2.4, rng.uniform(24, 62)
            d = np.array([math.cos(laz) * math.sin(math.radians(tilt)), math.sin(laz) * math.sin(math.radians(tilt)), math.cos(math.radians(tilt))])
            s = side_of(d)
            ll = rng.uniform(0.105, 0.165) * (1.0 - 0.18 * j)
            wide = (k + j) % 2 == 1
            mb.card(g['P'][idx], d, s, ll, ll * (0.60 if wide else 0.36), CELL['weed_leaf_b' if wide else 'weed_leaf_a'], (0.70, 0.74, 0.64),
                    mi=0, ny=2, bend=-0.16, nrm=(0, 0, -1), col_tip=(1.0, 1.0, 0.96))
        key, dia = HEADS[k % 3]
        top, d = g['P'][-1], g['T'][-1]
        e1 = side_of(d)
        e2 = np.cross(d, e1)
        c = top + d * (dia * 0.42)
        colr = (1.0, 1.0, 1.0)
        mb.card(c - e2 * (dia * 0.5), e2, e1, dia, dia, CELL[key], colr, mi=0)            # thẻ NGỬA (vuông góc thân) — camera game nhìn từ trên
        for sd in (e1, e2):                                                            # 2 thẻ đứng bắt chéo
            mb.card(c - d * (dia * 0.5), d, sd, dia, dia, CELL[key], colr, mi=0)
    for j in range(2 if lod else 3):                       # lá rosette gốc to, cong xuống
        laz, tilt = rng.random() * 6.283, rng.uniform(52, 78)
        d = np.array([math.cos(laz) * math.sin(math.radians(tilt)), math.sin(laz) * math.sin(math.radians(tilt)), math.cos(math.radians(tilt))])
        s = side_of(d)
        ll = rng.uniform(0.10, 0.14)
        mb.card(np.array([math.cos(laz) * 0.015, math.sin(laz) * 0.015, -0.005]), d, s, ll, ll * 0.60, CELL['weed_leaf_b'], (0.66, 0.70, 0.60),
                mi=0, ny=3, bend=-0.22, nrm=(0, 0, -1), col_tip=(1.0, 1.0, 0.96))
    return mb


def build_bamboo(lod, rng):
    """Trúc non: 3 thân ống có đốt (uv theo ô culm) + cành lá 2 đốt trên + măng non."""
    mb = MB()
    sides = 4 if lod else 6
    culms = ((1.00, 5, 0.0105, 0.05, -0.07), (0.80, 4, 0.0090, -0.11, 0.03), (0.55, 3, 0.0075, 0.02, 0.10))
    for ci, (hf, kn, r0, bx, by) in enumerate(culms):
        H = 1.39 * hf
        zs = np.array([-0.01] + [j * H / kn for j in range(1, kn + 1)])   # vòng chỉ ở MỖI ĐỐT (thân thẳng giữa hai đốt — đúng thật)
        lx, ly = rng.uniform(-0.05, 0.05), rng.uniform(-0.05, 0.05)
        P = np.stack([bx + lx * zs ** 2, by + ly * zs ** 2, zs], 1)       # thân gãy khúc nhẹ ở đốt
        R = r0 * (1.0 - 0.45 * np.clip(zs / H, 0, 1))
        v = np.clip(zs, 0, None) / H * kn / KTEX
        mb.tube(P, R, sides, (0.62, 0.66, 0.58), (1.0, 1.0, 0.97), cell=CELL['culm'], mi=1, twist=0.35 * ci, uv=v)
        if hf >= 0.8:                                      # cành + lá ở 2 đốt trên của thân cao
            for j in range(kn - 2, kn):
                node = P[j + 1]
                for _b in range(1 if lod else 2):
                    baz = rng.random() * 6.283
                    gb = grow(dict(L=rng.uniform(0.10, 0.17), phi=baz, th0=rng.uniform(28, 48), arch=rng.uniform(40, 70), droop=10.0, w0=0.0034, n=3,
                                   x0=node[0], y0=node[1], z0=node[2], roll0=0.0, twist=0.0, gnd=-9.0, zlim=9.0, rlim=9.0), rng)
                    tb = gb['t']
                    mb.strip(gb['P'], gb['S'], gb['Wd'], np.array([0.72, 0.76, 0.66])[None, :] * (1 - tb)[:, None] + np.array([1.0, 1.0, 0.96])[None, :] * tb[:, None],
                             CELL['stem'], mi=0)
                    for li in range(3 if lod else 5):         # chùm 3–5 lá (lá tre thật mọc thành chùm ở ngọn cành)
                        laz, tilt = baz + rng.normal(0, 1.3), rng.uniform(30, 84)
                        d = np.array([math.cos(laz) * math.sin(math.radians(tilt)), math.sin(laz) * math.sin(math.radians(tilt)), math.cos(math.radians(tilt))])
                        s = side_of(d)
                        ll = rng.uniform(0.13, 0.19)
                        lb = gb['P'][-1] if li < 3 else gb['P'][1]
                        mb.card(lb, d, s, ll, ll * 0.155, CELL['bamboo_leaf'], (0.68, 0.74, 0.62), mi=0, ny=1, bend=-0.12, nrm=(0, 0, -1),
                                col_tip=(1.0, 1.0, 0.97))
    if not lod:                                           # măng non: côn 5 tầng vảy
        zs = np.linspace(0, 1, 6)
        P = np.stack([0.13 + 0.02 * zs ** 2, -0.09 - 0.012 * zs ** 2, -0.01 + 0.24 * zs], 1)
        mb.tube(P, 0.021 * (1 - zs) ** 0.75 + 0.003, 5, (0.62, 0.58, 0.48), (0.86, 0.92, 0.70), cell=CELL['sheath'], mi=1, twist=0.2)
    return mb


BUILD = dict(fern=build_fern, weed=build_weed, bamboo_shoot=build_bamboo)
SEED = dict(fern=4101, weed=4202, bamboo_shoot=4303)


def main():
    a = F2.parse_cli(ID + ' — bụi dương xỉ / cỏ dại / trúc non (Blender + atlas nướng)')
    out, work, look = F2.cli_paths(a)
    t0 = time.time()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scn = bpy.context.scene
    scn.unit_settings.system = 'METRIC'
    scn.unit_settings.scale_length = 1.0
    src_mat = F2.make_tuft_mat()
    src = {}
    for key, fn in SOURCES:
        src[key], _ = F2.make_object('src_' + key, fn(np.random.default_rng(9001 + sum(ord(c) for c in key))), src_mat)
    F2.bake_setup(a.samples)
    A = F2.Atlas(1024)
    pool = list(src.values())
    for key, _fn in SOURCES:
        x, y, w, h = CELL[key]
        pm = F2.render_cell(pool, [src[key]], os.path.join(work, 'cell_%s.exr' % key), w, h, FRAME[key][0], FRAME[key][1])
        A.put(pm, key, CELL[key], TARGET[key], ALPHA_GAIN.get(key, 1.25))
    for key, fn in PROC.items():
        A.put(F2.proc_cell(CELL[key][2], CELL[key][3], fn), key, CELL[key], TARGET[key])
    A.finish()
    A5 = F2.Atlas(512)
    A5.rgb, A5.a = F2.GC.box_resize(np.asarray(A.rgb, np.float64), 512, 512), F2.GC.box_resize(np.asarray(A.a, np.float64)[..., None], 512, 512)[..., 0]
    A5.finish()
    img_hd, img_sd = A.image('shrub_atlas_hd'), A5.image('shrub_atlas')
    if look:
        A.png(os.path.join(look, 'atlas_shrub_under_1024_%s.png' % a.round))
        A5.png(os.path.join(look, 'atlas_shrub_under_512_%s.png' % a.round))
    full, lod, info = {}, {}, {}
    for name, fn in BUILD.items():
        for flag, store in ((False, full), (True, lod)):
            ob, inf = F2.object_from_mb(name, fn(flag, np.random.default_rng(SEED[name] + (7 if flag else 0))), [])   # node .lod giữ ĐÚNG tên node
            mode, ref = REF[name]
            k = F2.fit_ref(ob, ref, mode)
            mn, mx = F2.bbox_of(ob)
            inf.update(scale=round(float(k), 4), size=[round(float(x), 4) for x in (mx - mn)], min=[round(float(x), 4) for x in mn])
            ob['refH'], ob['refMax'] = round(float(mx[2] - mn[2]), 4), round(float(max(mx - mn)), 4)
            info[name + ('_lod' if flag else '')] = inf
            print('NODE %-16s tris=%4d hệ số co %.3f → khung %s' % (name + ('_lod' if flag else ''), inf['tris'], k, inf['size']))
            store[name] = ob
    reports = {}
    if not a.no_export:
        pairs = dict(sd=(F2.mat_card('shrub_card', img_sd, 0.5), F2.mat_solid('shrub_stem', img=img_sd, rough=0.62)),
                     hd=(F2.mat_card('shrub_card', img_hd, 0.5), F2.mat_solid('shrub_stem', img=img_hd, rough=0.62)))
        reports = F2.export_sets([('base', full, 'sd', a.q, ''), ('hd', full, 'hd', a.qh, '.hd'), ('lod', lod, 'sd', a.q, '.lod')],
                                 out, work, ID, 'shrub', pairs, ('shrub_card', 'shrub_stem'), BUDGET, aq=a.aq)
    for o in pool + list(lod.values()):
        o.hide_render = True
    if look:
        ml = (F2.mat_card('shrub_card_look', img_hd, 0.5, look=True), F2.mat_solid('shrub_stem_look', img=img_hd, rough=0.62, look=True))
        F2.set_mats(list(full.values()), ml)
        for p in F2.look_assets([(full['fern'], -0.72), (full['weed'], 0.0), (full['bamboo_shoot'], 0.95)], look, 'shrub_under_' + a.round, samples=max(64, a.samples)):
            print('LOOK', p)
    with open(os.path.join(work, 'shrub_under.manifest.json'), 'w', encoding='utf-8') as f:
        json.dump(dict(id=ID, ref=REF, cells=A.info, nodes=info, tris_full={k: v['tris'] for k, v in info.items()},
                       pack={k: dict(bytes=v['bytes'], textures=v['textures'], materials=v['materials'], nodes=[(n['name'], n['t'], n['s']) for n in v['nodes']]) for k, v in reports.items()}),
                  f, ensure_ascii=False, indent=1)
    print('LIB_SHRUB_UNDER_DONE %.1fs' % (time.time() - t0))


if __name__ == '__main__':
    main()
