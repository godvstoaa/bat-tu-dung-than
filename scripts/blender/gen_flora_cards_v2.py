# -*- coding: utf-8 -*-
# ============================================================================
#  FLORA CARDS v2 — «flora-cards.glb» + atlas «flora_cards_atlas» 1024×1024 RGBA
#  Việc «Cỏ giống thật» đợt 2 (26/11/2026): làm lại HÌNH DÁNG bụi trong 9 ô đứng + 9 ô ngửa
#  của atlas thẻ — atlas v1 chỉ có 3–7 % độ phủ, lá thẳng đều («hành non»).
#
#  THAM CHIẾU THẬT (mỗi loại: là gì ngoài đời · cỡ thật · 3 đặc điểm nhận dạng · đã trải qua gì)
#   · lawn  — một mảng cỏ sân 26 × 12 cm (cỏ sân mịn: lá gấp sống chữ V, nhọn ngọn; chồi dày
#             kề gốc có rơm mục; lác đác cỏ ba lá trắng + lá má lu răng cưa; lá non ngắn đứng,
#             lá già dài nghiêng; 1/10 lá gãy ngả, 6–12 % lá khô vàng). Lá 3,5–6 mm × 4–11 cm.
#   · meadow— bụi cỏ đồng cụm 42 × 48 cm (fescue / bent: dáng «đài phun» tỏa từ gốc, ngọn rủ;
#             2–5 thân mang bông đuôi chó hoặc chùm hạt tỏa; lá má lu riềng riều đứng; 8–10 % lá
#             khô rơm; lá gãy giữa thân). Lá 5–9 mm × 18–46 cm, thân 5 mm (đã vẽ dày hơn thật
#             để còn đọc được ở cỡ ô atlas).
#   · tall  — bụi cỏ cao / lác 60 × 110 cm (Miscanthus / reed canary: lá rộng có gân giữa rủ
#             ngọn; thân rỗng mang bông lông bạc hồng; thân gãy sau gió rũ xuống; lá khô rơm ở
#             chân bụi). Lá 8–14 mm × 40–100 cm.
#
#  HỢP ĐỒNG GLB giữ nguyên từng byte hình học (dùng lại builder của gen_flora_cards.py):
#    node flora_card_lawn / _meadow / _tall (3 thẻ đứng nghiêng 18° + 2 thẻ nằm = 20 đỉnh,
#    10 tam giác) · COLOR_0 = (đứng 0 / ngửa 1, tỉ lệ cao, 0, 1) · TEXCOORD_0 uv cục bộ 0..1 ·
#    extras { kind: 'card', species, cells, upright: [rộng, cao], flat } · vật liệu «flora_card»
#    MASK 0,45. Bố cục atlas: 1024², ô đứng 128×256 (cột = c % 8, dòng = c // 8), ô ngửa
#    128×128 từ y = 512; c = loài·3 + biến thể; nền trong suốt, flipY = false.
#  CHỈ đổi hình dung bụi trong 18 ô.
#
#  KỸ THUẬT: dựng bụi THẬT trong Blender (lá = dải 3 cột theo đường cong tích phân: nghiêng gốc
#  → cong dần → ngọn rủ; gãy = khúc gấp; chạm «tường» hộp thẻ thì uốn xuống — lá dài nằm gọn trong
#  thẻ, ngọn chạm đất) → nướng Cycles (nắng ấm 45° + trời mát, film trong suốt, ảnh vuông pixel
#    512 px cạnh dài → trung bình vùng về ô) → hệ số loài để trung bình (theo độ phủ) hình chiếu
#  đứng = albedo mục tiêu của loài (khớp LOD gần / nền) → lan màu 16 px dưới alpha (mip không
#    viền tối) → meshopt + quantize + WebP (pipeline đóng gói của repo).
#
#  Chạy (Blender 5.2 headless):
#    blender -b --python scripts/blender/gen_flora_cards_v2.py -- --out <flora-cards.glb> \
#        --work <thư mục tạm> [--look <thư mục> --round N] [--samples 256] [--quick] [--no-export]
# ============================================================================
import bpy, sys, os, math, json, time, argparse
import numpy as np
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
if HERE not in sys.path:
    sys.path.insert(0, HERE)
import gen_flora_blades as GB                      # noqa: E402
import gen_flora_cards as GC                       # noqa: E402

ROOT = GB.ROOT
DEFAULT_OUT = os.path.join(ROOT, 'public', 'models', 'flora-cards.glb')
SPECIES = ['lawn', 'meadow', 'tall']
AT = 1024
SIDE_CW, SIDE_CH, TOP_CW = 128, 256, 128
RS = 512                                           # cạnh dài ảnh render hình chiếu (px vuông)
Z_BOTTOM = GC.Z_BOTTOM
PAD = 0.0015                                       # đệm mép hộp thẻ
BUDGET = 450 * 1024
TARGET = dict(lawn=(90, 116, 52), meadow=(93, 117, 47), tall=(79, 105, 50))   # = GB.ALBEDO_TARGET
SEED = dict(lawn=7101, meadow=7202, tall=7303)

# bảng màu sRGB 0–255 (gốc sẫm → thân → ngọn sáng; lá khô rơm)
PAL = dict(
    lawn=dict(root=(66, 94, 48), mid=(86, 118, 54), tip=(112, 140, 60)),
    meadow=dict(root=(62, 90, 46), mid=(90, 118, 50), tip=(118, 140, 60)),
    tall=dict(root=(58, 86, 48), mid=(80, 110, 56), tip=(104, 130, 66)),
)
DRY = dict(root=(104, 96, 66), mid=(148, 140, 106), tip=(176, 168, 132))
THATCH = dict(root=(84, 76, 44), mid=(116, 106, 62), tip=(134, 122, 72))
STEM = dict(lawn=(96, 126, 60), meadow=(96, 128, 60), tall=(104, 128, 64), top=(132, 148, 78))
HERB = dict(clover=(92, 136, 58), clover_hi=(132, 168, 84), dandelion=(98, 140, 54), dandelion_mid=(152, 174, 98),
            plantain=(74, 116, 50), plantain_mid=(128, 152, 92), white=(240, 240, 232), white_lo=(222, 218, 208),
            yellow=(246, 214, 58), orange=(226, 160, 40), pink_lo=(228, 206, 206))


def abspath(p):
    return os.path.abspath(p).replace(os.sep, '/')


def lin(c):
    return GB.srgb_to_lin(np.array(c, np.float64))


def unit(v):
    return np.asarray(v, np.float64) / max(float(np.linalg.norm(v)), 1e-12)


# ---------------------------------------------------------------- mật độ dọc lá
def PROF_BLADE(t, rng):
    return max(0.0, 1.0 - t ** 1.9) ** 0.62


def PROF_STEM(t, rng):
    return 1.0 - 0.30 * t


def PROF_LANCE(t, rng, amp=0.30, nteeth=5.5):
    """Má lu: cuống hẹp, rộng nhất ~40 %, răng cưa đều hai bên."""
    teeth = 2.0 * abs((t * nteeth) % 1.0 - 0.5)
    return (math.sin(math.pi * t ** 0.85) ** 0.85) * (1.0 + amp * (teeth - 0.5) * 2.0) * float(GB.sstep(0.0, 0.14, t)) + 0.05


def PROF_OVAL(t, rng, ripple=0.04):
    return (math.sin(math.pi * t ** 1.1) ** 0.70) * (1.0 + ripple * math.sin(t * 31.0))


def PROF_HEART(t, rng):
    return math.sin(math.pi * t ** 0.90) ** 0.60


def frame_from(phi, th):
    T = np.array([math.sin(th) * math.cos(phi), math.sin(th) * math.sin(phi), math.cos(th)])
    N1 = np.array([-math.sin(phi), math.cos(phi), 0.0])
    return T, N1, np.cross(T, N1)


def grow(p, rng):
    """Đường giữa lá theo cung: nghiêng gốc → cong dần → ngọn rủ; gãy (khúc gấp `kink` tại `tk`);
    chạm «tường» hộp thẻ (ellipse rộng/đáy, trần cao) thì uốn xuống 22°/bước; ngọn chạm đất thì
    trườn trên mặt đất. Trả g = {P, S (vectơ ngang lá), T (tiếp tuyến), Wd (độ rộng), t}."""
    n = int(p.get('n', 10))
    L = float(p['L'])
    phi = float(p['phi'])
    th0 = math.radians(p['th0'])
    arch = math.radians(p.get('arch', 0.0))
    droop = math.radians(p.get('droop', 0.0))
    kink = math.radians(p.get('kink', 0.0))
    tk = float(p.get('tk', 0.5))
    roll0 = math.radians(p.get('roll0', rng.random() * 360.0))
    twist = math.radians(p.get('twist', rng.uniform(-35.0, 70.0)))
    prof = p.get('prof', PROF_BLADE)
    w0 = float(p['w0'])
    rlim = float(p.get('rlim', 9.0))
    zlim = float(p.get('zlim', 9.0))
    gnd = float(p.get('gnd', 0.004))
    ax, ay = p.get('wall', (9.0, 9.0))
    x, y, z = float(p.get('x0', 0.0)), float(p.get('y0', 0.0)), float(p.get('z0', -0.006))
    rlim = max(rlim, math.sqrt((x / ax) ** 2 + (y / ay) ** 2) + 0.08)   # gốc đã ở rìa → vẫn được vươn ra một chút
    ds = L / n
    P, S, T, Wd, TT = [], [], [], [], []
    wall, on_gnd = 0.0, False
    for i in range(n + 1):
        t = i / n
        base_th = th0 + arch * t ** 1.5 + droop * float(GB.sstep(0.35, 1.0, t)) + kink * float(GB.sstep(tk - 0.05, tk + 0.05, t))
        th = max(base_th + wall, math.radians(94.0)) if on_gnd else base_th + wall
        Tn, N1, N2 = frame_from(phi, th)
        rho = roll0 + twist * t
        P.append((x, y, z))
        S.append(math.cos(rho) * N1 + math.sin(rho) * N2)
        T.append(Tn)
        TT.append(t)
        w = w0 * prof(t, rng)
        if kink > 0.0:
            w *= 1.0 - 0.5 * float(GB.sstep(tk - 0.05, tk + 0.25, t))
        Wd.append(max(w, 0.0))
        if i == n:
            break
        q, ok = None, False
        for _try in range(8):
            q = np.array([x, y, z]) + ds * Tn
            e2 = (q[0] / ax) ** 2 + (q[1] / ay) ** 2
            ok = e2 <= rlim ** 2 and q[2] <= zlim
            if ok:
                break
            wall += math.radians(20.0)
            if e2 > rlim ** 2 and _try == 0 and (x * x + y * y) > 4e-6:
                phi = math.atan2(-y, -x) + rng.normal(0.0, 0.3)   # chạm «tường»: lá GẬP NGƯỢC vào trong rồi rũ xuống (không bám tường thành nét thẳng)
            th = math.radians(94.0) if on_gnd else base_th + wall
            Tn, N1, N2 = frame_from(phi, th)
        if not ok:                                             # vẫn ngoài: kẹp về mép (không bao giờ ló ra ngoài hộp thẻ)
            q = np.array([x, y, z]) + ds * Tn
            e = math.sqrt((q[0] / ax) ** 2 + (q[1] / ay) ** 2)
            if e > rlim:
                q[0], q[1] = q[0] * rlim / e, q[1] * rlim / e
            if q[2] > zlim:
                q[2] = zlim
        if q[2] < gnd:
            q[2], on_gnd = gnd, True
        x, y, z = float(q[0]), float(q[1]), float(q[2])
    return dict(P=np.array(P), S=np.array(S), T=np.array(T), Wd=np.array(Wd), t=np.array(TT, np.float64))


def ribbon(g, Col, keel=0.0, cols=3):
    """Dải lá từ đường giữa g: 3 cột (trái · gân giữa lún `keel` · phải) hoặc 2 cột; ngọn chụm 1 đỉnh.
    Col (n, 4): RGB TUYẾN TÍNH + hệ số sáng gân giữa. Trả (V, C, F)."""
    P, S, Wd = np.asarray(g['P'], np.float64), np.asarray(g['S'], np.float64), np.asarray(g['Wd'], np.float64)
    n = len(P)
    m = n - 1
    T = np.gradient(P, axis=0)
    T = T / np.maximum(np.linalg.norm(T, axis=1, keepdims=True), 1e-9)
    N = np.cross(T, S)
    half = (Wd * 0.5)[:, None]
    c = Col[:, :3]
    cg = c * (1.0 + Col[:, 3:4])
    L, R = P - half * S, P + half * S
    F = []
    if cols == 3:
        Cc = P - N * (Wd * keel)[:, None]
        V = np.stack([L[:m], Cc[:m], R[:m]], 1).reshape(-1, 3)
        C = np.stack([c[:m], cg[:m], c[:m]], 1).reshape(-1, 3)
        for i in range(m - 1):
            F += [(3 * i, 3 * i + 1, 3 * i + 4, 3 * i + 3), (3 * i + 1, 3 * i + 2, 3 * i + 5, 3 * i + 4)]
        k = 3 * (m - 1)
        F += [(k, k + 1, 3 * m), (k + 1, k + 2, 3 * m)]
    else:
        V = np.stack([L[:m], R[:m]], 1).reshape(-1, 3)
        C = np.stack([c[:m], c[:m]], 1).reshape(-1, 3)
        for i in range(m - 1):
            F.append((2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2))
        k = 2 * (m - 1)
        F += [(k, k + 1, 2 * m)]
    return np.concatenate([V, P[-1:]]), np.concatenate([C, c[-1:]]), F


def crossed(g, k=4, phase=0.0):
    """k dải bắt chéo quanh tiếp tuyến (thân / bông nhìn từ hướng nào cũng thấy)."""
    T = np.asarray(g['T'], np.float64) if g.get('T') is not None else np.gradient(np.asarray(g['P'], np.float64), axis=0)
    T = T / np.maximum(np.linalg.norm(T, axis=1, keepdims=True), 1e-9)
    a = np.cross(T, np.array([0.0, 0.0, 1.0]))
    bad = np.linalg.norm(a, axis=1) < 1e-6
    a[bad] = np.cross(T[bad], np.array([1.0, 0.0, 0.0]))
    a /= np.maximum(np.linalg.norm(a, axis=1, keepdims=True), 1e-9)
    b = np.cross(T, a)
    for j in range(k):
        ang = phase + math.pi * j / k
        yield dict(P=g['P'], S=math.cos(ang) * a + math.sin(ang) * b, T=T, Wd=g['Wd'], t=g['t'])


def curve(d0, axis, total, n, power=1.3):
    """(n, 3) hướng dọc đường: quay d0 quanh `axis` một góc tăng tới `total` (rad)."""
    return np.array([GB.rot_axis(np.asarray(d0, np.float64), unit(axis), total * (i / max(n - 1, 1)) ** power) for i in range(n)])


def path(p0, dirs, seg):
    """(n, 3) điểm từ p0 cộng dồn các hướng × seg (vectơ độ dài từng đoạn)."""
    return np.array(p0, np.float64) + np.cumsum(np.asarray(dirs) * np.asarray(seg)[:, None], axis=0) - np.asarray(dirs[0]) * np.asarray(seg[0])


def disc(centre, normal, radius, col_c, col_r, rng, n=10, wob=0.22, tilt=None):
    """Đĩa quạt (đầu hoa / tán hoa): tâm + n đỉnh vành bán kính nhấp nhô. Trả (V, C, F)."""
    nrm = unit(normal)
    ref = np.array([0.0, 0.0, 1.0]) if abs(nrm[2]) < 0.9 else np.array([1.0, 0.0, 0.0])
    e1 = unit(np.cross(nrm, ref))
    e2 = np.cross(nrm, e1)
    V = [np.asarray(centre, np.float64)]
    C = [np.asarray(col_c, np.float64)]
    for i in range(n):
        a = 2 * math.pi * i / n + rng.random() * 0.25
        r = radius * (1.0 + wob * (rng.random() * 2.0 - 1.0))
        V.append(np.asarray(centre, np.float64) + (math.cos(a) * e1 + math.sin(a) * e2) * r)
        C.append(np.asarray(col_r, np.float64))
    F = [(0, 1 + i, 1 + (i + 1) % n) for i in range(n)]
    return np.array(V), np.array(C), F


class Tuft:
    def __init__(self):
        self.V, self.C, self.F, self.n_blade, self.n_dry, self.n_kink = [], [], [], 0, 0, 0

    def add(self, V, C, F):
        b = sum(len(v) for v in self.V)
        self.V.append(np.asarray(V, np.float64))
        self.C.append(np.asarray(C, np.float64))
        self.F.extend(tuple(b + int(i) for i in f) for f in F)

    def arrays(self):
        return np.concatenate(self.V), np.concatenate(self.C), self.F


# ---------------------------------------------------------------- lá cỏ
def grad3(pal, t):
    a, b, c = (np.array(pal[k], np.float64) for k in ('root', 'mid', 'tip'))
    t = np.asarray(t, np.float64)
    lo = a + (b - a) * GB.sstep(0.0, 0.42, t)[:, None]
    hi = b + (c - b) * GB.sstep(0.42, 1.0, t)[:, None]
    return np.where((t < 0.42)[:, None], lo, hi)


def young_pal(pal):
    """Lá NON: sáng và tươi hơn (cành non nằm trên tầng lá già)."""
    return dict(root=tuple(int(v * 0.92) for v in pal['mid']), mid=tuple(min(255, int(v * 1.12)) for v in pal['mid']),
                tip=tuple(min(255, int(v * 1.10)) for v in pal['tip']))


def blade_col(pal, t, dry, rng, mid_gain, young=False):
    rgb = grad3(DRY if dry else (young_pal(pal) if young else pal), t)
    jit = 1.0 + rng.normal(0.0, 0.055, 3)
    hue = rng.normal(0.0, 0.02, 3)
    rgb = rgb * jit[None, :] * (1.0 + hue * np.array([1.0, 0.0, -1.0]))[None, :]
    return np.concatenate([lin(np.clip(rgb, 0, 255)), np.full((len(t), 1), mid_gain)], 1)


def box(card):
    return dict(wall=(card['w'] * 0.5 - PAD, card['flat'] * 0.5 - PAD), zlim=card['h'] + Z_BOTTOM - 0.0025)


def add_blade(T, rng, pal, card, base, phi, L, w0, th0, arch, droop, dry, kink=0.0, rows=9, mid_gain=None, rlim=None, young=False):
    b = box(card)
    p = dict(L=L, phi=phi, th0=th0, arch=arch, droop=droop, w0=w0, n=rows, prof=PROF_BLADE,
             x0=base[0], y0=base[1], kink=kink, tk=rng.uniform(0.35, 0.7), zlim=b['zlim'], wall=b['wall'],
             rlim=(rlim if rlim is not None else rng.uniform(0.55, 1.0)), gnd=rng.uniform(0.002, 0.010))
    g = grow(p, rng)
    T.add(*ribbon(g, blade_col(pal, g['t'], dry, rng, (0.11 if w0 > 0.006 else 0.07) if mid_gain is None else mid_gain, young), keel=0.22))
    T.n_blade += 1
    T.n_dry += int(dry)
    T.n_kink += int(kink > 0.0)


def sward(T, rng, pal, card, cfg):
    """Thảm lá: các cụm chồi rải trong đĩa (lệch theo `bias`); trong mỗi cụm lá NON ngắn đứng, lá GIÀ
    dài nghiêng + rủ tỏa ra ngoài; lá gãy; lá khô; rơm mục nằm ở gốc."""
    b = box(card)
    bx, by = cfg.get('bias', (0.0, 0.0))
    young = cfg['young']
    ax = card['w'] * 0.5 - PAD                                 # bán kính «tủi» nhỏ nhất của hộp thẻ (chiều rộng thẻ đứng)
    for k in range(cfg['till']):
        r = cfg['trad'] * math.sqrt(rng.random())
        a = rng.random() * 2 * math.pi
        cx, cy = r * math.cos(a) + bx * 0.03, r * math.sin(a) + by * 0.03
        r_b = math.hypot(cx, cy)
        nk = max(4, cfg['n'] // cfg['till'] + (1 if k < cfg['n'] % cfg['till'] else 0))
        for _ in range(nk):
            u = rng.random() ** cfg.get('lp', 1.25)
            L = cfg['L'][0] + (cfg['L'][1] - cfg['L'][0]) * u
            w0 = rng.uniform(*cfg['wm']) * (0.85 + 0.3 * u)
            is_young = rng.random() < young
            if is_young:                                        # lá non
                th0, arch, droop, L, w0 = rng.uniform(3.0, 16.0), rng.uniform(4.0, 16.0), 0.0, L * rng.uniform(0.45, 0.7), w0 * 0.66
            else:
                th0, arch, droop = rng.uniform(*cfg['th0']), rng.uniform(*cfg['arch']), rng.uniform(*cfg['droop'])
            # tầm với: lá già tỏa xa, lá non ở gần gốc; cụm ở rìa vẫn được vươn ra một chút (không bị uốn ngay từ gốc)
            rlim = min(1.0, max(rng.uniform(0.30, 0.62) if is_young else rng.uniform(0.66, 1.0), r_b / ax + 0.20))
            # lá càng ở rìa càng tỏa ra ngoài (dáng đài phun / mảng cỏ loe)
            out = math.atan2(cy, cx)
            dphi = (out - a + math.pi) % (2 * math.pi) - math.pi
            phi = a + dphi * cfg.get('out', 0.5) * min(1.0, r / max(cfg['trad'], 1e-6)) + rng.normal(0.0, cfg.get('spread', 0.8))
            kink = rng.uniform(62.0, 115.0) if rng.random() < cfg['kink'] else 0.0
            add_blade(T, rng, pal, card, (cx + rng.normal(0, 0.004), cy + rng.normal(0, 0.004)), phi, L, w0, th0, arch, droop,
                      rng.random() < cfg['dry'], kink=kink, rows=cfg.get('rows', 9), rlim=rlim, young=is_young)
    for _ in range(cfg.get('thatch', 0)):                       # rơm mục ngả gần đất (đậu ở cao độ ngẫu nhiên — không thành «mặt bàn»)
        r, a = cfg['trad'] * 0.8 * math.sqrt(rng.random()), rng.random() * 6.283
        L = cfg['L'][0] * rng.uniform(0.35, 0.8)
        g = grow(dict(L=L, phi=a, th0=rng.uniform(50, 85), arch=rng.uniform(20, 50), droop=25.0, w0=rng.uniform(*cfg['wm']) * 0.9, n=6,
                       x0=r * math.cos(a), y0=r * math.sin(a), zlim=b['zlim'], wall=b['wall'], prof=PROF_BLADE, rlim=1.0,
                       gnd=rng.uniform(0.003, 0.013)), rng)
        T.add(*ribbon(g, blade_col(THATCH, g['t'], False, rng, 0.0), keel=0.15))


# ---------------------------------------------------------------- thân + bông + hạt
def add_stem(T, rng, card, base, h, th0, phi, w0, lo, hi, arch=12.0, kink=0.0, tk=0.5, n=8):
    b = box(card)
    g = grow(dict(L=h, phi=phi, th0=th0, arch=arch, droop=0.0, kink=kink, tk=tk, w0=w0, n=n, prof=PROF_STEM,
                  x0=base[0], y0=base[1], roll0=0.0, twist=0.0, zlim=b['zlim'], wall=b['wall'], gnd=0.012, rlim=1.0), rng)
    Col = np.zeros((n + 1, 4))
    Col[:, :3] = lin(lo) + (lin(hi) - lin(lo)) * g['t'][:, None]
    for gj in crossed(g, 4):
        T.add(*ribbon(gj, Col, cols=2))
    return g


def add_spike(T, rng, card, g_stem, Lh, wmax):
    """Bông đuôi chó / bông lúa dại: trụ hạt dày đặc, 4 dải chéo răng cưa, đầu cúi."""
    b = box(card)
    d0 = g_stem['T'][-1]
    e1 = unit(np.cross(d0, np.array([0.0, 0.0, 1.0])))
    rows = 8
    dirs = curve(d0, e1, math.radians(rng.uniform(22.0, 48.0)), rows, 1.6)
    seg = np.full(rows, Lh / (rows - 1))
    P = path(g_stem['P'][-1], dirs, seg)
    P[:, 2] = np.minimum(P[:, 2], b['zlim'])
    s = np.linspace(0.0, 1.0, rows)
    rgb = np.array([112, 128, 58]) * (1 - s)[:, None] + np.array([198, 196, 142]) * s[:, None]
    rgb = rgb * (1.0 + rng.normal(0.0, 0.04, (rows, 1)))
    Col = np.concatenate([lin(np.clip(rgb, 0, 255)), np.zeros((rows, 1))], 1)
    Wd = wmax * np.sin(math.pi * (0.06 + 0.92 * s)) ** 0.42 * (1.0 + 0.24 * (rng.random(rows) * 2.0 - 1.0))
    for gj in crossed(dict(P=P, Wd=Wd, t=s), 4, phase=rng.random()):
        T.add(*ribbon(gj, Col, cols=2))
    return P[-1]


def add_panicle(T, rng, card, g_stem, La, nb, spike=(0.0085, 0.0028), bw=0.0026, col_a=(126, 128, 74), col_b=(186, 178, 118), fuzzy=None):
    """Chùm hạt tỏa (yến mạch / fescue): trục cong cũi + nhánh tỏa rồi rủ, mỗi nhánh mang hạt nhỏ.
    fuzzy = (độ rộng nhánh, hệ số răng cưa) → bông LÔNG (Miscanthus): nhánh là dải lông răng cưa bạc."""
    b = box(card)
    d0 = g_stem['T'][-1]
    e1 = unit(np.cross(d0, np.array([0.0, 0.0, 1.0])))
    rows = 7
    dirs = curve(d0, e1, math.radians(rng.uniform(18.0, 40.0)), rows, 1.4)
    P = path(g_stem['P'][-1], dirs, np.full(rows, La / (rows - 1)))
    P[:, 2] = np.minimum(P[:, 2], b['zlim'])
    e = np.sqrt((P[:, 0] / b['wall'][0]) ** 2 + (P[:, 1] / b['wall'][1]) ** 2)       # trục giữ trong hộp thẻ
    P[:, :2] = P[:, :2] * np.minimum(1.0, 0.94 / np.maximum(e, 1e-9))[:, None]
    s = np.linspace(0.0, 1.0, rows)
    Col = np.concatenate([lin(STEM['meadow']) * (1 - s)[:, None] + lin(STEM['top']) * s[:, None], np.zeros((rows, 1))], 1)
    for gj in crossed(dict(P=P, Wd=np.full(rows, 0.0022), t=s), 2):
        T.add(*ribbon(gj, Col, cols=2))
    ga = math.pi * (3.0 - math.sqrt(5.0))
    for j in range(nb):
        i0 = min(rows - 1, 1 + int(j * (rows - 3) / max(nb - 1, 1)))
        dj = unit(dirs[i0] + rng.normal(0.0, 0.05, 3))
        az = j * ga + rng.random()
        side = unit(math.cos(az) * e1 + math.sin(az) * np.cross(dj, e1))
        beta = math.radians(rng.uniform(30.0, 58.0))
        Lb = La * rng.uniform(0.30, 0.52) * (1.0 - 0.35 * i0 / rows)
        br = 5
        bd = curve(unit(GB.rot_axis(dj, side, beta)), side, math.radians(rng.uniform(55.0, 105.0)), br, 1.5)
        B = path(P[i0], bd, np.full(br, Lb / (br - 1)))
        B[:, 2] = np.maximum(B[:, 2], 0.006)
        e = np.sqrt((B[:, 0] / b['wall'][0]) ** 2 + (B[:, 1] / b['wall'][1]) ** 2)   # nhánh giữ trong hộp thẻ (không bị cắt ở mép ô)
        k = np.minimum(1.0, 0.96 / np.maximum(e, 1e-9))
        B[:, :2] = B[:, :2] * k[:, None]
        if fuzzy:
            fw, fz = fuzzy
            sb = np.linspace(0.0, 1.0, br)
            base = np.array(col_a) * (1 - sb)[:, None] + np.array(col_b) * sb[:, None]
            base = base * (1.0 + rng.normal(0.0, 0.035, (br, 1)) + rng.normal(0.0, 0.02, 3)[None, :] * np.array([1.0, -0.6, 0.6])[None, :] * rng.uniform(0, 1))
            CB = np.concatenate([lin(np.clip(base, 0, 255)), np.zeros((br, 1))], 1)
            WB = fw * (np.sin(math.pi * sb ** 0.8) ** 0.5) * (1.0 + fz * (rng.random(br) * 2.0 - 1.0))
            for gj in crossed(dict(P=B, Wd=WB, t=sb), 2, phase=rng.random()):
                T.add(*ribbon(gj, CB, cols=2))
            continue
        CB = np.concatenate([lin(col_a)[None, :].repeat(br, 0), np.zeros((br, 1))], 1)
        for gj in crossed(dict(P=B, Wd=np.full(br, bw), t=np.linspace(0, 1, br)), 2, phase=rng.random()):
            T.add(*ribbon(gj, CB, cols=2))
        for q in (0.42, 0.66, 0.90):
            k = min(br - 1, int(q * (br - 1)))
            sd = unit(bd[k] + rng.normal(0.0, 0.12, 3))
            sl = spike[0] * rng.uniform(0.8, 1.25)
            D = np.array([B[k] - sd * sl * 0.5, B[k] + sd * sl * 0.5])
            CS = np.concatenate([lin(col_a)[None, :], lin(col_b)[None, :]])
            for gj in crossed(dict(P=D, Wd=np.array([spike[1], spike[1] * 0.35]), t=np.array([0.0, 1.0])), 2, phase=rng.random()):
                T.add(*ribbon(gj, np.concatenate([CS, np.zeros((2, 1))], 1), cols=2))
    return P[-1]


# ---------------------------------------------------------------- cỏ ba lá / cỏ lá rộng
def add_leaf(T, rng, card, base, phi, L, w0, th0, arch, droop, c0, c1, c2, mid_gain, prof, n=10, twist=12.0, band=0.0, kink=0.0):
    b = box(card)
    g = grow(dict(L=L, phi=phi, th0=th0, arch=arch, droop=droop, w0=w0, n=n, prof=prof, x0=base[0], y0=base[1],
                  twist=twist, kink=kink, tk=0.5, zlim=b['zlim'], wall=b['wall'], rlim=1.0), rng)
    t = g['t']
    lo = lin(c0) + (lin(c1) - lin(c0)) * GB.sstep(0.0, 0.4, t)[:, None]
    hi = lin(c1) + (lin(c2) - lin(c1)) * GB.sstep(0.4, 1.0, t)[:, None]
    rgb = np.where((t < 0.4)[:, None], lo, hi) * (1.0 + rng.normal(0.0, 0.03, 3))[None, :]
    if band > 0.0:                                             # vệt chữ V nhạt của lá cỏ ba lá
        rgb = rgb * (1.0 + band * (GB.sstep(0.36, 0.44, t) * (1.0 - GB.sstep(0.56, 0.64, t))))[:, None]
    T.add(*ribbon(g, np.concatenate([rgb, np.full((len(t), 1), mid_gain)], 1), keel=0.10))
    return g


def add_pom(T, rng, card, centre, normal, r, c_c, c_r):
    nrm = unit(normal)
    e1 = unit(np.cross(nrm, np.array([0.0, 0.0, 1.0])))
    e2 = np.cross(nrm, e1)
    for ax in (nrm, e1, e2):                                   # 3 đĩa bắt chéo → quả cầu lông tơ
        T.add(*disc(centre, ax, r, lin(c_c), lin(c_r), rng, n=11, wob=0.26))


def add_clover(T, rng, card, cx, cy, flowers=2, zmax=None):
    H = HERB
    for _ in range(rng.integers(4, 7)):
        g = add_leaf(T, rng, card, (cx + rng.normal(0, 0.012), cy + rng.normal(0, 0.012)), rng.random() * 6.283, rng.uniform(0.030, 0.060), 0.0018,
                     rng.uniform(12.0, 34.0), rng.uniform(18.0, 40.0), 0.0, H['clover'], H['clover'], H['clover'], 0.0, PROF_STEM, n=5)
        psi0 = rng.random() * 6.283
        top = g['P'][-1]
        if zmax is not None and top[2] > zmax:
            continue
        for k in range(3):
            Ll = rng.uniform(0.012, 0.017)
            add_leaf(T, rng, card, top, psi0 + k * 2.094 + rng.normal(0, 0.15), Ll, 0.98 * Ll, rng.uniform(16.0, 34.0), rng.uniform(20.0, 45.0),
                     rng.uniform(10.0, 30.0), H['clover'], H['clover'], H['clover_hi'], 0.12, PROF_HEART, n=5, band=0.45)
    for _ in range(flowers):
        g = add_leaf(T, rng, card, (cx + rng.normal(0, 0.012), cy + rng.normal(0, 0.012)), rng.random() * 6.283, rng.uniform(0.040, 0.072), 0.0018,
                     rng.uniform(8.0, 28.0), rng.uniform(14.0, 36.0), 0.0, H['clover'], H['clover'], H['clover'], 0.0, PROF_STEM, n=5)
        add_pom(T, rng, card, g['P'][-1] + g['T'][-1] * 0.006, g['T'][-1], rng.uniform(0.0075, 0.0095), H['pink_lo'], H['white'])


def add_dandelion(T, rng, card, cx, cy, flower=True):
    H = HERB
    for k in range(int(rng.integers(5, 8))):
        add_leaf(T, rng, card, (cx + rng.normal(0, 0.008), cy + rng.normal(0, 0.008)), k * 1.05 + rng.normal(0, 0.2), rng.uniform(0.034, 0.056),
                 rng.uniform(0.012, 0.017), rng.uniform(56.0, 82.0), rng.uniform(8.0, 26.0), rng.uniform(6.0, 22.0),
                 H['dandelion'], H['dandelion'], H['dandelion'], 0.42, PROF_LANCE, n=16, twist=6.0)
    if flower:
        g = add_leaf(T, rng, card, (cx, cy), rng.random() * 6.283, rng.uniform(0.055, 0.075), 0.0026, rng.uniform(8.0, 24.0), rng.uniform(10.0, 26.0), 0.0,
                     STEM['lawn'], STEM['lawn'], STEM['top'], 0.0, PROF_STEM, n=5)
        add_pom(T, rng, card, g['P'][-1] + g['T'][-1] * 0.005, g['T'][-1], rng.uniform(0.0095, 0.0115), H['orange'], H['yellow'])


def add_plantain(T, rng, card, cx, cy):
    H = HERB
    for k in range(int(rng.integers(5, 7))):
        add_leaf(T, rng, card, (cx + rng.normal(0, 0.01), cy + rng.normal(0, 0.01)), k * 1.25 + rng.normal(0, 0.25), rng.uniform(0.085, 0.135),
                 rng.uniform(0.014, 0.020), rng.uniform(18.0, 36.0), rng.uniform(15.0, 35.0), rng.uniform(10.0, 25.0),
                 H['plantain'], H['plantain'], H['plantain'], 0.30, PROF_OVAL, n=9, twist=5.0)
    for _ in range(2):
        g = add_stem(T, rng, card, (cx, cy), rng.uniform(0.165, 0.245), rng.uniform(10.0, 28.0), rng.random() * 6.283, 0.0034, STEM['meadow'], STEM['top'], arch=rng.uniform(15.0, 30.0))
        add_spike(T, rng, card, g, rng.uniform(0.018, 0.024), 0.0062)


def add_yarrow(T, rng, card, cx, cy, flowers=True):
    H = HERB
    for k in range(3):
        add_leaf(T, rng, card, (cx + rng.normal(0, 0.01), cy + rng.normal(0, 0.01)), k * 2.1 + rng.normal(0, 0.3), rng.uniform(0.035, 0.050), 0.0085,
                 rng.uniform(40.0, 70.0), rng.uniform(15.0, 35.0), rng.uniform(10.0, 25.0), H['plantain'], H['plantain'], H['clover'], 0.35,
                 lambda t, r: PROF_LANCE(t, r, amp=0.85, nteeth=7.0), n=16, twist=4.0)
    for _ in range(2 if flowers else 0):
        g = add_stem(T, rng, card, (cx, cy), rng.uniform(0.165, 0.255), rng.uniform(8.0, 25.0), rng.random() * 6.283, 0.0032, STEM['meadow'], STEM['top'], arch=rng.uniform(10.0, 25.0))
        top, d = g['P'][-1], g['T'][-1]
        e1 = unit(np.cross(d, np.array([0.0, 0.0, 1.0])))
        e2 = np.cross(d, e1)
        T.add(*disc(top + d * 0.004, d, rng.uniform(0.0055, 0.0070), lin(H['yellow']), lin(H['white']), rng, n=8, wob=0.22))   # tán kép: tâm + vành
        for j in range(7):                                    # 7 tán nhỏ quanh — có khe hở, không thành «đốm trắng»
            a = j * 0.8976 + rng.normal(0, 0.12)
            T.add(*disc(top + d * 0.009 + (math.cos(a) * e1 + math.sin(a) * e2) * rng.uniform(0.010, 0.014), d, rng.uniform(0.0048, 0.0066),
                        lin(H['white']), lin(H['white_lo']), rng, n=7, wob=0.26))


# ---------------------------------------------------------------- 3 loài × 3 biến thể
def spot(rng, rad):
    r, a = rad * math.sqrt(rng.random()), rng.random() * 6.283
    return r * math.cos(a), r * math.sin(a)


def build_lawn(v, rng, card):
    cfg = [
        dict(till=6, trad=0.078, n=150, L=(0.055, 0.122), wm=(0.0028, 0.0046), th0=(8, 46), arch=(16, 48), droop=(4, 30), young=0.30, kink=0.10,
             dry=0.06, thatch=4, bias=(0.0, 0.0), spread=0.8, out=0.55),
        dict(till=5, trad=0.070, n=138, L=(0.048, 0.112), wm=(0.0029, 0.0049), th0=(12, 50), arch=(18, 50), droop=(8, 34), young=0.26, kink=0.16,
             dry=0.07, thatch=4, bias=(0.6, 0.2), spread=0.8, out=0.6),
        dict(till=7, trad=0.084, n=160, L=(0.060, 0.124), wm=(0.0027, 0.0044), th0=(6, 40), arch=(14, 44), droop=(2, 28), young=0.32, kink=0.12,
             dry=0.12, thatch=6, bias=(-0.4, 0.6), spread=0.8, out=0.5),
    ][v]
    T = Tuft()
    sward(T, rng, PAL['lawn'], card, cfg)
    cx, cy = spot(rng, cfg['trad'] * 0.6)
    if v == 0:
        add_clover(T, rng, card, cx, cy, flowers=0, zmax=box(card)['zlim'])   # chỉ LÁ cỏ ba lá — hoa đã do hệ thẻ hoa của engine đảm nhiệm (theo mùa)
    elif v == 1:
        add_dandelion(T, rng, card, cx, cy, flower=False)
        for _ in range(2):                                    # 2 thân bông nhỏ của cỏ sân (Poa)
            sx, sy = spot(rng, cfg['trad'] * 0.5)
            g = add_stem(T, rng, card, (sx, sy), rng.uniform(0.088, 0.106), rng.uniform(6.0, 20.0), rng.random() * 6.283, 0.0034, STEM['lawn'], STEM['top'], arch=rng.uniform(12.0, 26.0))
            add_panicle(T, rng, card, g, rng.uniform(0.012, 0.016), 3, spike=(0.0055, 0.0022), bw=0.0020)
    else:
        add_clover(T, rng, card, cx, cy, flowers=0)
    return T


def build_meadow(v, rng, card):
    cfg = [
        dict(till=3, trad=0.070, n=84, L=(0.17, 0.45), wm=(0.0050, 0.0086), th0=(4, 26), arch=(28, 74), droop=(14, 58), young=0.34, kink=0.10,
             dry=0.08, thatch=18, bias=(0.0, 0.0), spread=0.8, out=0.7, rows=10),
        dict(till=3, trad=0.075, n=68, L=(0.16, 0.44), wm=(0.0050, 0.0090), th0=(8, 40), arch=(34, 82), droop=(24, 70), young=0.28, kink=0.15,
             dry=0.10, thatch=16, bias=(0.7, 0.2), spread=0.8, out=0.75, rows=10),
        dict(till=4, trad=0.085, n=58, L=(0.15, 0.42), wm=(0.0052, 0.0092), th0=(10, 44), arch=(30, 78), droop=(20, 66), young=0.26, kink=0.14,
             dry=0.09, thatch=14, bias=(-0.5, 0.6), spread=0.85, out=0.7, rows=10),
    ][v]
    T = Tuft()
    sward(T, rng, PAL['meadow'], card, cfg)
    if v == 0:                                               # đài phun + 3 bông đuôi chó
        for _ in range(3):
            sx, sy = spot(rng, cfg['trad'] * 0.5)
            g = add_stem(T, rng, card, (sx, sy), rng.uniform(0.300, 0.438), rng.uniform(4.0, 20.0), rng.random() * 6.283, 0.0050, STEM['meadow'], STEM['top'], arch=rng.uniform(10.0, 26.0))
            add_spike(T, rng, card, g, rng.uniform(0.024, 0.034), rng.uniform(0.0062, 0.0078))
    elif v == 1:                                             # bụi nghiêng + 2 chùm hạt tỏa + má lu riềng
        for _ in range(2):
            sx, sy = spot(rng, cfg['trad'] * 0.5)
            g = add_stem(T, rng, card, (sx, sy), rng.uniform(0.300, 0.392), rng.uniform(6.0, 22.0), rng.random() * 6.283, 0.0046, STEM['meadow'], STEM['top'], arch=rng.uniform(12.0, 28.0))
            add_panicle(T, rng, card, g, rng.uniform(0.062, 0.082), 6)
        cx, cy = spot(rng, cfg['trad'] * 0.45)
        add_plantain(T, rng, card, cx, cy)
    else:                                                    # cỏ dại: 1 bông đuôi chó + 1 chùm hạt + cúc ngàn hoa trắng
        for _ in range(1):
            sx, sy = spot(rng, cfg['trad'] * 0.5)
            g = add_stem(T, rng, card, (sx, sy), rng.uniform(0.290, 0.420), rng.uniform(5.0, 20.0), rng.random() * 6.283, 0.0050, STEM['meadow'], STEM['top'], arch=rng.uniform(10.0, 26.0))
            add_spike(T, rng, card, g, rng.uniform(0.024, 0.032), rng.uniform(0.0062, 0.0076))
        for _ in range(1):
            sx, sy = spot(rng, cfg['trad'] * 0.5)
            g = add_stem(T, rng, card, (sx, sy), rng.uniform(0.300, 0.380), rng.uniform(6.0, 22.0), rng.random() * 6.283, 0.0046, STEM['meadow'], STEM['top'], arch=rng.uniform(12.0, 28.0))
            add_panicle(T, rng, card, g, rng.uniform(0.060, 0.078), 6)
        cx, cy = spot(rng, cfg['trad'] * 0.45)
        add_yarrow(T, rng, card, cx, cy, flowers=False)
    return T


def build_tall(v, rng, card):
    cfg = [
        dict(till=3, trad=0.130, n=48, L=(0.38, 1.00), wm=(0.0080, 0.0132), th0=(8, 42), arch=(26, 82), droop=(26, 72), young=0.28, kink=0.16,
             dry=0.10, thatch=16, bias=(0.0, 0.0), spread=0.8, out=0.7, rows=12),
        dict(till=3, trad=0.140, n=38, L=(0.34, 0.98), wm=(0.0080, 0.0136), th0=(12, 48), arch=(32, 88), droop=(34, 80), young=0.24, kink=0.20,
             dry=0.14, thatch=18, bias=(0.7, 0.0), spread=0.8, out=0.75, rows=12),
        dict(till=4, trad=0.150, n=56, L=(0.36, 1.02), wm=(0.0082, 0.0138), th0=(6, 40), arch=(24, 80), droop=(22, 70), young=0.30, kink=0.14,
             dry=0.08, thatch=14, bias=(0.6, -0.6), spread=0.85, out=0.65, rows=12),
    ][v]
    T = Tuft()
    sward(T, rng, PAL['tall'], card, cfg)
    plan = [(3, 0), (3, 1), (4, 1)][v]                        # (số thân mang bông lông, số thân gãy rũ)
    for _ in range(plan[0]):
        sx, sy = spot(rng, cfg['trad'] * 0.55)
        g = add_stem(T, rng, card, (sx, sy), rng.uniform(0.690, 0.862), rng.uniform(2.0, 14.0), rng.random() * 6.283, 0.0078, STEM['tall'], STEM['top'], arch=rng.uniform(6.0, 20.0), n=9)
        pink = rng.random() < 0.4                             # bông lông bạc: chỉ hơi hồng, KHÔNG trắng lóa
        add_panicle(T, rng, card, g, rng.uniform(0.140, 0.200), int(rng.integers(8, 12)), fuzzy=(rng.uniform(0.0030, 0.0040), 0.40),
                    col_a=(150, 140, 112) if pink else (158, 150, 124), col_b=(198, 180, 170) if pink else (204, 194, 170))
    for _ in range(plan[1]):
        sx, sy = spot(rng, cfg['trad'] * 0.55)
        tk = rng.uniform(0.45, 0.62)
        g = add_stem(T, rng, card, (sx, sy), rng.uniform(0.78, 0.90), rng.uniform(4.0, 12.0), rng.random() * 6.283, 0.0078, STEM['tall'], STEM['top'], arch=8.0,
                     kink=rng.uniform(74.0, 98.0), tk=tk, n=9)
        add_panicle(T, rng, card, g, rng.uniform(0.10, 0.14), 8, fuzzy=(0.0034, 0.40), col_a=(140, 130, 104), col_b=(190, 178, 154))
    return T


# ---------------------------------------------------------------- dựng / nướng
def make_tuft_mat():
    m = bpy.data.materials.new('flora2_tuft')
    m.use_nodes = True
    nt = m.node_tree
    bsdf = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    attr = nt.nodes.new('ShaderNodeAttribute')
    attr.attribute_type = 'GEOMETRY'
    attr.attribute_name = 'Col'
    nt.links.new(attr.outputs['Color'], bsdf.inputs['Base Color'])
    bsdf.inputs['Roughness'].default_value = 1.0
    bsdf.inputs['Specular IOR Level'].default_value = 0.0
    return m


def make_object(name, T, mat):
    V, C, F = T.arrays()
    me = bpy.data.meshes.new(name)
    me.from_pydata(V.astype(np.float32).tolist(), [], F)
    me.validate()
    me.update()
    for p in me.polygons:
        p.use_smooth = True
    me.materials.append(mat)
    ca = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
    ca.data.foreach_set('color', np.ascontiguousarray(np.concatenate([C, np.ones((len(C), 1))], 1), np.float32).ravel())
    me.color_attributes.active_color_index = 0
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    tris = sum(len(f) - 2 for f in F)
    print('TUFT %-28s tris=%5d lá=%3d khô=%2d gãy=%2d  hộp z=[%.3f, %.3f] r=%.3f' % (
        name, tris, T.n_blade, T.n_dry, T.n_kink, V[:, 2].min(), V[:, 2].max(), float(np.hypot(V[:, 0], V[:, 1]).max())))
    return ob, tris


def bake_cells(objs, work, samples):
    """Render 9 bụi × (đứng, ngửa) → dict c → {'side','top'} ô premultiplied linear + số đo."""
    scn = bpy.context.scene
    GB.cycles_setup(scn, samples=samples, denoise=False)
    scn.cycles.adaptive_threshold = 0.01
    scn.render.film_transparent = True
    scn.render.filter_size = 1.2
    scn.render.image_settings.file_format = 'OPEN_EXR'
    scn.render.image_settings.color_depth = '32'
    scn.render.image_settings.color_mode = 'RGBA'
    scn.cycles.transparent_max_bounces = 64
    GB.setup_daylight(scn, sun_elev=45.0, sun_azim=-135.0, sun_strength=2.4, sky=1.3,
                      sky_cols=((0.80, 0.88, 1.00), (0.50, 0.66, 1.00)))   # nắng ấm 45° + trời mát nhạt (như v1)
    cells = {}
    for sp in SPECIES:
        card = GB.SPEC[sp]['card']
        W, Hc, F = card['w'], card['h'], card['flat']
        big = max(W, Hc)
        for v in range(3):
            c = SPECIES.index(sp) * 3 + v
            for key, o in objs.items():
                o.hide_render = (key != (sp, v))
            cells[c] = dict(sp=sp, v=v)
            # ĐỨNG: ảnh phủ đúng [−W/2, W/2] × [Z_BOTTOM, Z_BOTTOM + Hc] (pixel vuông; sensor_fit VERTICAL → ortho_scale = chiều cao)
            ry = max(8, int(round(RS * Hc / big)))
            rx = max(8, int(round(RS * W / big)))
            cam = GB.add_camera(scn, 'cam_side_%d' % c, (0.0, -3.0, Z_BOTTOM + Hc / 2), (0.0, 0.0, Z_BOTTOM + Hc / 2), 45.0)
            cam.data.type = 'ORTHO'
            cam.data.ortho_scale = Hc                   # add_camera đặt sensor_fit VERTICAL → ortho_scale = chiều CAO ảnh
            scn.camera = cam
            pm, mode = GC.render_premul(scn, abspath(os.path.join(work, 'cell_%02d_side.exr' % c)), rx, ry)
            cells[c]['side'] = GC.box_resize(pm, SIDE_CH, SIDE_CW)
            cells[c]['side_full'] = (rx, ry, mode)
            # NGỬA: ảnh phủ [−F/2, F/2]²
            cam.location = (0.0, 0.0, 3.0)
            cam.rotation_euler = (0.0, 0.0, 0.0)
            cam.data.ortho_scale = F
            pm, mode = GC.render_premul(scn, abspath(os.path.join(work, 'cell_%02d_top.exr' % c)), RS, RS)
            cells[c]['top'] = GC.box_resize(pm, TOP_CW, TOP_CW)
            bpy.data.objects.remove(cam, do_unlink=True)
    for o in objs.values():
        o.hide_render = False
    return cells


def solve_gains(cells):
    """Hệ số loài cho mỗi kiểu hình chiếu (đứng / ngửa): trung bình (theo độ phủ, linear) = albedo mục tiêu của loài
    về ĐỘ SÁNG; sắc kéo về mục tiêu một phần (luỹ thừa 0,45 theo từng kênh — hoa / bông sáng vẫn giữ được sắc riêng,
    nhưng cả ô không bị ngả hồng / trắng). Trả hệ số vec-tơ để ghi vào manifest."""
    lum = lambda v: float(np.dot(v, [0.2126, 0.7152, 0.0722]))      # noqa: E731
    def mean_of(cs):
        return sum(c[..., :3].sum((0, 1)) for c in cs) / max(sum(float(c[..., 3].sum()) for c in cs), 1e-9)
    out = {}
    for sp in SPECIES:
        ids = [SPECIES.index(sp) * 3 + v for v in range(3)]
        alb_lin = GB.srgb_to_lin(np.array(TARGET[sp], np.float64))
        for key in ('side', 'top'):
            lit = mean_of([cells[i][key] for i in ids])
            g = (alb_lin / np.maximum(lit, 1e-9)) ** 0.45
            g = g * (lum(alb_lin) / max(lum(lit * g), 1e-9))
            g = np.clip(g, 0.45, 2.0)
            for i in ids:
                cells[i][key][..., :3] *= g[None, None, :]
                cells[i]['gain'] = 1.0
                cells[i]['topg'] = 1.0
            out[(sp, key)] = g
            print('GAIN %-7s %-4s lit/albedo(mục tiêu) R,G,B = %s → hệ số %s' % (
                sp, key, [round(float(a) / max(float(b), 1e-9), 3) for a, b in zip(lit, alb_lin)], [round(float(x), 3) for x in g]))
    return out


def look_render(objs, out_dir, tag, samples=96):
    """Bảng nhìn bụi THẬT (trước khi nướng): 9 bụi xếp hàng trên nền cỏ, góc 3/4 + góc ngang thấp."""
    scn = bpy.context.scene
    if scn.world is None:
        GB.setup_daylight(scn)
    bpy.ops.mesh.primitive_plane_add(size=40.0, location=(0.0, 0.0, -0.004))
    gnd = bpy.context.active_object
    gnd.name = 'flora2_ground'
    gm = bpy.data.materials.new('flora2_ground')
    gm.use_nodes = True
    gb = next(n for n in gm.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    gb.inputs['Base Color'].default_value = (*[float(x) for x in lin((92, 120, 58))], 1.0)
    gb.inputs['Roughness'].default_value = 1.0
    gnd.data.materials.append(gm)
    xs = [-1.38, -1.14, -0.90, -0.52, -0.22, 0.08, 0.52, 0.92, 1.32]
    for (sp, v), o in objs.items():
        o.location = (xs[SPECIES.index(sp) * 3 + v], 0.0, 0.0)
        o.hide_render = False
    GB.cycles_setup(scn, samples=samples, denoise=True)
    scn.render.film_transparent = False
    scn.render.image_settings.file_format = 'PNG'
    scn.render.image_settings.color_mode = 'RGB'
    scn.render.image_settings.color_depth = '8'
    outs = []
    for nm, loc, tgt, fov in (('row34', (0.0, -3.5, 1.95), (0.0, 0.0, 0.30), 38.0), ('rowlow', (0.0, -3.7, 0.52), (0.0, 0.0, 0.30), 34.0)):
        cam = GB.add_camera(scn, 'cam_' + nm, loc, tgt, fov)
        p = abspath(os.path.join(out_dir, 'tufts_%s_%s.png' % (nm, tag)))
        GB.render_still(scn, cam, p, res=(2000, 800), samples=samples)
        outs.append(p)
        bpy.data.objects.remove(cam, do_unlink=True)
    bpy.data.objects.remove(gnd, do_unlink=True)
    for o in objs.values():
        o.location = (0.0, 0.0, 0.0)
    return outs


# ===========================================================================
#  DỤNG CHUNG CHO LỚP PHỦ ĐẤT — gen_lib_shrub_under.py / gen_lib_flower_meadow.py / gen_lib_rock_pebble.py
#  import phần này (quy tắc sở hữu file của repo: không tạo module chung riêng — WORK_RULES §1).
#  Cách làm: bộ phận chi tiết (lá, bông, cuống) dựng THẬT trong mặt phẳng x–z → render_cell chụp ortho
#  (film trong suốt) vào ô atlas → Atlas đặt ô + tự cân sáng (trung bình theo độ phủ = màu đích) + lan màu
#  dưới alpha → lưới THẺ / THÂN / ỐNG của game (MB) ánh xạ UV vào ô → pack_glb (quantize + meshopt + WebP).
# ===========================================================================
UNUSED_RGB_LIB = np.array([90, 116, 52], np.float32)
LUM = np.array([0.2126, 0.7152, 0.0722])


def bake_setup(samples=192):
    """Cycles: film trong suốt, EXR 32 bit, nắng ấm 45° + trời mát (một bộ đèn cho mọi ô)."""
    scn = bpy.context.scene
    GB.cycles_setup(scn, samples=samples, denoise=False)
    scn.cycles.adaptive_threshold = 0.01
    scn.render.film_transparent = True
    scn.render.filter_size = 1.2
    scn.render.image_settings.file_format = 'OPEN_EXR'
    scn.render.image_settings.color_depth = '32'
    scn.render.image_settings.color_mode = 'RGBA'
    scn.cycles.transparent_max_bounces = 96
    if scn.world is None:
        GB.setup_daylight(scn, sun_elev=45.0, sun_azim=-135.0, sun_strength=2.4, sky=1.3,
                          sky_cols=((0.80, 0.88, 1.00), (0.50, 0.66, 1.00)))
    return scn


def render_cell(pool, show, path, w, h, fw, fh, cam_y=-2.0):
    """Chụp ortho (film trong suốt) các object `show` nằm trong khung [−fw/2, fw/2] × [0, fh] của mặt phẳng x–z,
    camera ở −y nhìn +y. Ảnh render 2w×2h (pixel vuông) rồi trung bình vùng → ô premultiplied linear (h, w, 4).
    Mọi object khác trong `pool` bị ẩn trong lần chụp này."""
    scn = bpy.context.scene
    for o in pool:
        o.hide_render = o not in show
    cam = GB.add_camera(scn, 'cam_cell', (0.0, cam_y, fh * 0.5), (0.0, 0.0, fh * 0.5), 45.0)
    cam.data.type = 'ORTHO'
    cam.data.ortho_scale = fh                     # sensor_fit VERTICAL → chiều cao ảnh
    scn.camera = cam
    pm, _ = GC.render_premul(scn, abspath(path), int(2 * w), int(2 * h))
    bpy.data.objects.remove(cam, do_unlink=True)
    return GC.box_resize(pm, int(h), int(w))


def side_of(d):
    """Vectơ ngang vuông góc với d (d gần thẳng đứng thì lấy trục x)."""
    s = np.cross([0.0, 0.0, 1.0], np.asarray(d, np.float64))
    return unit(s if np.linalg.norm(s) > 1e-5 else np.array([1.0, 0.0, 0.0]))


def grad(t, c0, c1, c2, mid_gain, jit=0.03, rng=None):
    """Màu dọc lá (LINEAR, cột 4 = hệ số sáng gân giữa): gốc → thân → ngọn (sRGB 0–255 vào) + nhiễu từng lá."""
    a, b, c = lin(c0), lin(c1), lin(c2)
    t = np.asarray(t, np.float64)
    rgb = np.where((t < 0.4)[:, None], a[None, :] + (b - a)[None, :] * GB.sstep(0.0, 0.4, t)[:, None],
                   b[None, :] + (c - b)[None, :] * GB.sstep(0.4, 1.0, t)[:, None])
    if rng is not None and jit > 0.0:
        rgb = rgb * (1.0 + rng.normal(0.0, jit, 3))[None, :]
    return np.concatenate([rgb, np.full((len(t), 1), mid_gain)], 1)


def proc_cell(w, h, fn):
    """Ô THỦ TỤC (không render): fn(U, V) → sRGB (h, w, 3) với U, V lưới 0..1 (hàng 0 = ĐÁY ô) → ô premultiplied linear (h, w, 4)."""
    U, V = np.meshgrid((np.arange(w) + 0.5) / w, (np.arange(h) + 0.5) / h)
    pm = np.ones((h, w, 4), np.float64)
    pm[..., :3] = GB.srgb_to_lin(np.clip(fn(U, V), 0, 255).astype(np.float64))
    return pm


def cell_uv(cell, u, v, S=1024.0):
    """uv Blender (v hướng LÊN) của điểm (u, v) trong ô rect (hệ 1024, gốc trên-trái):
    u 0 = trái → 1 phải · v 0 = GỐC (đáy ảnh) → 1 = NGỌN (đỉnh ảnh). Lùi nửa texel tránh tràn sang ô kề."""
    x, y, w, h = cell
    k = S / 1024.0
    ug = (x * k + 0.5 + u * (w * k - 1.0)) / S
    vg = (y * k + 0.5 + (1.0 - v) * (h * k - 1.0)) / S
    return (ug, 1.0 - vg)


class Atlas:
    """Atlas RGBA. Ô khai theo hệ 1024 (x, y gốc trên-trái, w, h); atlas cỡ S bất kỳ lấy mẫu lại từ bản 1024."""

    def __init__(self, size=1024):
        self.S = int(size)
        self.k = self.S / 1024.0
        self.rgb = np.tile(UNUSED_RGB_LIB, (self.S, self.S, 1)).astype(np.float32)
        self.a = np.zeros((self.S, self.S), np.float32)
        self.info = {}

    def put(self, pm, key, rect, target, alpha_gain=1.25):
        """Đặt ô premultiplied linear `pm` vào ô `rect`; hệ số sáng: trung bình THEO ĐỘ PHỦ (linear) = màu `target` (sRGB)."""
        lit = pm[..., :3].sum((0, 1)) / max(float(pm[..., 3].sum()), 1e-9)
        alb = GB.srgb_to_lin(np.array(target, np.float64))
        g = (alb / np.maximum(lit, 1e-9)) ** 0.6                  # sắc kéo về màu đích 60 % (trời mát làm lá ngả xanh lam)
        g = np.clip(g * (float(np.dot(alb, LUM)) / max(float(np.dot(lit * g, LUM)), 1e-9)), 0.35, 2.5)   # rồi đúng độ sáng đích
        pm = pm.copy()
        pm[..., :3] *= g[None, None, :]
        w, h = int(round(rect[2] * self.k)), int(round(rect[3] * self.k))
        if (w, h) != pm.shape[:2]:
            pm = GC.box_resize(pm, h, w)
        a0 = np.clip(pm[..., 3], 0.0, 1.0)
        a = np.clip(a0 * alpha_gain, 0.0, 1.0)
        a[a0 < 0.01] = 0.0
        col = GB.lin_to_srgb(np.clip(pm[..., :3] / np.maximum(a0, 1e-4)[:, :, None], 0, 1))
        x, y = int(round(rect[0] * self.k)), int(round(rect[1] * self.k))
        sl = (slice(self.S - (y + h), self.S - y), slice(x, x + w))
        self.rgb[sl], self.a[sl] = col, a
        self.info[key] = dict(rect_1024=[int(r) for r in rect], gain=[round(float(x), 4) for x in g], coverage=round(float((a >= 0.5).mean()), 4),
                              mean_srgb=[round(float(x), 1) for x in GB.lin_to_srgb(np.clip((pm[..., :3].sum((0, 1)) / max(float(pm[..., 3].sum()), 1e-9)), 0, 1))],
                              target=[int(t) for t in target])
        print('CELL %-14s ô %3dx%-3d hệ số %s phủ %.3f trung bình %s (đích %s)' % (
            key, w, h, [round(float(x), 3) for x in g], self.info[key]['coverage'], self.info[key]['mean_srgb'], list(target)))

    def finish(self):
        self.rgb = GC.dilate(self.rgb, self.a)
        return self

    def image(self, name):
        rgba = np.ones((self.S, self.S, 4), np.float32)
        rgba[..., :3] = np.round(np.clip(self.rgb, 0, 255)) / 255.0
        rgba[..., 3] = np.round(self.a * 255.0) / 255.0
        img = bpy.data.images.new(name, self.S, self.S, alpha=True, float_buffer=False)
        img.pixels.foreach_set(rgba.ravel())
        return img

    def png(self, path, on=(92, 120, 58)):
        """Ảnh bằng chứng: vùng trong suốt tô màu nền `on` để soi gốc sẫm không bị nền đen nuốt."""
        rgb = np.where((self.a > 0.02)[..., None], self.rgb, np.array(on, np.float32))
        GB.save_png(np.dstack([np.clip(rgb, 0, 255), np.full((self.S, self.S), 255.0)]), path)


class MB:
    """Lưới XUẤT: đỉnh · tam giác · uv từng góc · màu đỉnh (linear RGB, gần trắng 0,6–1,0 = gradient tự nhiên) ·
    chỉ số vật liệu / bóng mượt từng mặt."""

    def __init__(self):
        self.V, self.F, self.UV, self.C, self.M, self.SM = [], [], [], [], [], []

    def v(self, p, c):
        self.V.append((float(p[0]), float(p[1]), float(p[2])))
        self.C.append((float(c[0]), float(c[1]), float(c[2])))
        return len(self.V) - 1

    def tri(self, a, b, c, uv, mi=0, smooth=True):
        if a == b or b == c or a == c:
            return
        self.F.append((a, b, c))
        self.UV.extend((uv[0], uv[1], uv[2]))
        self.M.append(mi)
        self.SM.append(smooth)

    def strip(self, P, S, Wd, Col, cell, mi=0, v0=0.0, v1=1.0, u0=0.0, u1=1.0, smooth=True):
        """Thẻ 2 cột dọc đường P (n,3): u = u0 | u1 theo chiều rộng (S: vectơ ngang lá), v = v0 → v1 dọc lá. Col (n,3) linear."""
        P, S, Wd, Col = (np.asarray(x, np.float64) for x in (P, S, Wd, Col))
        n = len(P)
        t = np.linspace(v0, v1, n)
        ids = []
        for i in range(n):
            ids.append((self.v(P[i] - S[i] * Wd[i] * 0.5, Col[i]), self.v(P[i] + S[i] * Wd[i] * 0.5, Col[i])))
        for i in range(n - 1):
            (a, b), (c, d) = ids[i], ids[i + 1]
            self.tri(a, b, d, (cell_uv(cell, u0, t[i]), cell_uv(cell, u1, t[i]), cell_uv(cell, u1, t[i + 1])), mi, smooth)
            self.tri(a, d, c, (cell_uv(cell, u0, t[i]), cell_uv(cell, u1, t[i + 1]), cell_uv(cell, u0, t[i + 1])), mi, smooth)
        return ids

    def card(self, base, long_dir, side_dir, L, W, cell, col, mi=0, nx=1, ny=1, bend=0.0, nrm=None, v0=0.0, v1=1.0, col_tip=None, smooth=True):
        """Thẻ chữ nhật L × W từ `base` theo `long_dir` (dọc) × `side_dir` (ngang), lưới nx × ny ô; `bend` = độ cong
        (phần L) về phía `nrm`. uv: v0 (gốc) → v1 (ngọn)."""
        d, s = unit(long_dir), unit(side_dir)
        nn = unit(nrm) if nrm is not None else np.cross(d, s)
        col, col_tip = np.array(col, np.float64), (np.array(col, np.float64) if col_tip is None else np.array(col_tip, np.float64))
        ids = []
        for j in range(ny + 1):
            tj = j / ny
            row = []
            for i in range(nx + 1):
                ti = i / nx
                p = np.asarray(base, np.float64) + d * (L * tj) + s * (W * (ti - 0.5)) + nn * (bend * L * tj * tj)
                row.append(self.v(p, col * (1.0 - tj) + col_tip * tj))
            ids.append(row)
        uv = {(i, j): cell_uv(cell, i / nx, v0 + (v1 - v0) * j / ny) for j in range(ny + 1) for i in range(nx + 1)}
        for j in range(ny):
            for i in range(nx):
                a, b, c, e = ids[j][i], ids[j][i + 1], ids[j + 1][i + 1], ids[j + 1][i]
                self.tri(a, b, c, (uv[(i, j)], uv[(i + 1, j)], uv[(i + 1, j + 1)]), mi, smooth)
                self.tri(a, c, e, (uv[(i, j)], uv[(i + 1, j + 1)], uv[(i, j + 1)]), mi, smooth)
        return ids

    def tube(self, P, R, sides, col_lo, col_hi, cell=None, mi=0, twist=0.0, cap_top=True, smooth=True, uv=None):
        """Ống dọc đường P (n,3), bán kính R (n,) hoặc (n,2) elip, `sides` cạnh. uv: u quanh (0..1) · v dọc theo `uv` (n,)
        (mặc định 0 → 1); thiếu `cell` → uv giữ nguyên toạ độ 0..1 (vật liệu màu). Đáy hở (chạm đất)."""
        P, R = np.asarray(P, np.float64), np.asarray(R, np.float64)
        n = len(P)
        T = np.gradient(P, axis=0)
        T = T / np.maximum(np.linalg.norm(T, axis=1, keepdims=True), 1e-9)
        a = np.cross(T, np.array([0.0, 0.0, 1.0]))
        a[np.linalg.norm(a, axis=1) < 1e-6] = np.cross(T[np.linalg.norm(a, axis=1) < 1e-6], np.array([1.0, 0.0, 0.0]))
        a /= np.maximum(np.linalg.norm(a, axis=1, keepdims=True), 1e-9)
        b = np.cross(T, a)
        vv = np.linspace(0.0, 1.0, n) if uv is None else np.asarray(uv, np.float64)
        rings = []
        for i in range(n):
            c = np.array(col_lo, np.float64) * (1.0 - vv[i]) + np.array(col_hi, np.float64) * vv[i]
            ring = []
            for k in range(sides):
                ang = 2.0 * math.pi * k / sides + twist * i
                r = R[i] if R.ndim == 1 else math.hypot(R[i, 0] * math.cos(ang), R[i, 1] * math.sin(ang))
                ring.append((self.v(P[i] + (math.cos(ang) * a[i] + math.sin(ang) * b[i]) * r, c), k / sides))
            rings.append(ring)
        def UV(k, i):
            return cell_uv(cell, k, vv[i]) if cell else (k, vv[i])
        for i in range(n - 1):
            for k in range(sides):
                k2 = (k + 1) % sides
                (p0, _), (p1, _), (p2, _), (p3, _) = rings[i][k], rings[i][k2], rings[i + 1][k2], rings[i + 1][k]
                self.tri(p0, p1, p2, (UV(float(k) / sides, i), UV((k + 1.0) / sides, i), UV((k + 1.0) / sides, i + 1)), mi, smooth)
                self.tri(p0, p2, p3, (UV(float(k) / sides, i), UV((k + 1.0) / sides, i + 1), UV(float(k) / sides, i + 1)), mi, smooth)
        if cap_top:
            c = np.array(col_hi, np.float64)
            top = self.v(P[-1], c)
            for k in range(sides):
                self.tri(top, rings[-1][k][0], rings[-1][(k + 1) % sides][0], (UV(0.5, n - 1),) * 3, mi, smooth)
        return rings

    def raw(self, V, F, UV, C, mi=0, smooth=True):
        """Thêm lưới sẵn: V (n,3) · F (m,k) chỉ số · UV (m·k,2) · C (n,3)."""
        b = len(self.V)
        for p, c in zip(np.asarray(V, np.float64), np.asarray(C, np.float64)):
            self.v(p, c)
        UV = np.asarray(UV, np.float64).reshape(len(F), -1, 2)
        for f, uv in zip(np.asarray(F, np.int64), UV):
            self.F.append(tuple(int(b + i) for i in f))
            self.UV.extend(tuple(float(x) for x in q) for q in uv)
            self.M.append(mi)
            self.SM.append(smooth)

    def tris(self):
        return sum(len(f) - 2 for f in self.F)


def object_from_mb(name, mb, mats, extras=None):
    """MB → object (transform đơn vị, mét). COLOR_0 'Col' (POINT) · UVMap · vật liệu theo chỉ số mặt."""
    me = bpy.data.meshes.new(name)
    me.from_pydata(mb.V, [], mb.F)
    nv, nf = len(mb.V), len(mb.F)
    me.validate(verbose=False)
    assert len(me.polygons) == nf and len(me.vertices) == nv, '%s: lưới lỗi — validate() bỏ %d mặt / %d đỉnh' % (name, nf - len(me.polygons), nv - len(me.vertices))
    me.update()
    for m in mats:
        me.materials.append(m)
    for _k in range(max(mb.M + [0]) + 1 - len(mats)):              # đủ ô vật liệu → chỉ số mặt không bị Blender kẹp về 0
        me.materials.append(None)
    uvl = me.uv_layers.new(name='UVMap')
    uvl.data.foreach_set('uv', np.ascontiguousarray(np.array(mb.UV, np.float32).reshape(-1, 2)).ravel())
    ca = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
    ca.data.foreach_set('color', np.ascontiguousarray(np.concatenate([np.array(mb.C, np.float32), np.ones((nv, 1), np.float32)], 1)).ravel())
    me.color_attributes.active_color_index = 0
    try:
        me.color_attributes.render_color_index = 0
    except Exception:                                   # noqa: BLE001
        pass
    for i, p in enumerate(me.polygons):
        p.material_index = mb.M[i]
        p.use_smooth = mb.SM[i]
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    if extras:
        for k, val in extras.items():
            ob[k] = val
    V = np.array(mb.V)
    return ob, dict(min=[round(float(x), 4) for x in V.min(0)], max=[round(float(x), 4) for x in V.max(0)], tris=mb.tris(), verts=nv)


def bbox_of(ob):
    V = np.array([v.co[:] for v in ob.data.vertices], np.float64) + np.array(ob.location)
    return V.min(0), V.max(0)


def fit_ref(ob, ref, mode='H'):
    """Co giãn ĐỀU về `ref` (mét): 'H' = chiều cao khung bao · 'MAX' = cạnh lớn nhất; gốc đưa về TÂM ĐÁY khung bao."""
    mn, mx = bbox_of(ob)
    size = mx - mn
    k = ref / (size[2] if mode == 'H' else size.max())
    me = ob.data
    c = (mn + mx) * 0.5
    for v in me.vertices:
        v.co = ((v.co[0] - c[0]) * k, (v.co[1] - c[1]) * k, v.co[2] * k)
    me.update()
    return k


def set_mats(objs, mats):
    """Gán vật liệu vào các ô SẴN CÓ (không clear — clear() đưa chỉ số vật liệu của mọi mặt về 0)."""
    for ob in objs:
        me = ob.data
        while len(me.materials) < len(mats):
            me.materials.append(None)
        for i, m in enumerate(mats):
            me.materials[i] = m


def export_sets(sets, out, work, file_id, prefix, pairs, names, budget, aq=100):
    """Xuất các bản của một asset.
    sets   = [(tag, {tên node: object}, khoá cặp vật liệu, quality WebP, hậu tố tên file)]
    pairs  = {'sd': (vật liệu THẺ, vật liệu KÍN) 512², 'hd': (…) 1024²}  — file: <file_id><hậu tố>.glb
    names  = (tên vật liệu thẻ, tên vật liệu kín) ĐÚNG hợp đồng; budget = {tag: byte}.
    Mỗi lần xuất: node nhận đúng tên (object cùng tên trong cảnh bị Blender đánh số .001), cặp vật liệu đang xuất nhận
    đúng tên hợp đồng, các vật liệu khác nhường tên."""
    reports, allm = {}, [m for p in pairs.values() for m in p]
    for tag, objs, key, q, suffix in sets:
        for m in allm:
            m.name = (m['role'] if 'role' in m else m.name.split('.')[0]) + '_' + tag + '_idle'
        for i, m in enumerate(pairs[key]):
            m['role'] = names[i]
            m.name = names[i]
        for s in sets:                                  # mọi object của mọi bản → tên tạm, rồi bản đang xuất nhận đúng tên
            for ob in s[1].values():
                base = ob['node'] if 'node' in ob else ob.name.split('.')[0].split('__')[0]
                ob.name, ob.data.name = base + '__idle', base + '__idle_mesh'
        for name, ob in objs.items():
            ob['node'] = name
            ob.name, ob.data.name = name, name
        set_mats(objs.values(), pairs[key])
        _, rep = pack_glb(list(objs.values()), os.path.join(out, file_id + suffix + '.glb'), work, prefix + '_' + tag, q, aq)
        reports[tag] = rep
        ok = 'ĐẠT' if rep['bytes'] <= budget[tag] else 'VƯỢT NGÂN SÁCH'
        print('PACK %-5s %s%s.glb %7d B (%s ≤ %d B) · %s' % (tag, file_id, suffix, rep['bytes'], ok, budget[tag],
                                                             [(t['src'], t['webpBytes']) for t in rep['textures']]))
    return reports


def mat_card(name, img, cutoff=0.5, rough=0.78, look=False):
    """Vật liệu thẻ: atlas × alpha (Math GREATER_THAN → glTF alphaMode MASK). look=True: nhân thêm màu đỉnh (chỉ để render
    bằng chứng — game tự nhân COLOR_0)."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    N, L = nt.nodes, nt.links.new
    bsdf = next(n for n in N if n.type == 'BSDF_PRINCIPLED')
    tex = N.new('ShaderNodeTexImage')
    tex.image = img
    src = tex.outputs['Color']
    if look:
        at = N.new('ShaderNodeAttribute')
        at.attribute_type = 'GEOMETRY'
        at.attribute_name = 'Col'
        mx = N.new('ShaderNodeMix')
        mx.data_type = 'RGBA'
        mx.blend_type = 'MULTIPLY'
        mx.inputs[0].default_value = 1.0
        L(src, mx.inputs[6])
        L(at.outputs['Color'], mx.inputs[7])
        src = mx.outputs[2]
    L(src, bsdf.inputs['Base Color'])
    gt = N.new('ShaderNodeMath')
    gt.operation = 'GREATER_THAN'
    gt.inputs[1].default_value = cutoff
    L(tex.outputs['Alpha'], gt.inputs[0])
    L(gt.outputs[0], bsdf.inputs['Alpha'])
    bsdf.inputs['Roughness'].default_value = rough
    bsdf.inputs['Metallic'].default_value = 0.0
    m.use_backface_culling = False
    for attr, val in (('surface_render_method', 'DITHERED'), ('blend_method', 'HASH')):
        try:
            setattr(m, attr, val)
        except Exception:                               # noqa: BLE001
            pass
    return m


def mat_solid(name, img=None, srgb=(255, 255, 255), rough=0.8, nrm=None, nrm_scale=1.0, look=False):
    """Vật liệu kín: ảnh (hoặc màu phẳng `srgb`) ± normal map; alpha = 1 (OPAQUE)."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    N, L = nt.nodes, nt.links.new
    bsdf = next(n for n in N if n.type == 'BSDF_PRINCIPLED')
    src = None
    if img is not None:
        tex = N.new('ShaderNodeTexImage')
        tex.image = img
        src = tex.outputs['Color']                     # KHÔNG nối Alpha → glTF alphaMode OPAQUE (kể cả khi ảnh có kênh alpha)
    if look:
        at = N.new('ShaderNodeAttribute')
        at.attribute_type = 'GEOMETRY'
        at.attribute_name = 'Col'
        mx = N.new('ShaderNodeMix')
        mx.data_type = 'RGBA'
        mx.blend_type = 'MULTIPLY'
        mx.inputs[0].default_value = 1.0
        if src is not None:
            L(src, mx.inputs[6])
            L(at.outputs['Color'], mx.inputs[7])
            src = mx.outputs[2]
        else:
            src = at.outputs['Color']
    if src is not None:
        L(src, bsdf.inputs['Base Color'])
    else:
        bsdf.inputs['Base Color'].default_value = (*[float(x) for x in lin(srgb)], 1.0)
    if nrm is not None:
        nm = N.new('ShaderNodeNormalMap')
        nm.inputs['Strength'].default_value = float(nrm_scale)
        L(nm.outputs['Normal'], bsdf.inputs['Normal'])
        texn = N.new('ShaderNodeTexImage')
        texn.image = nrm
        L(texn.outputs['Color'], nm.inputs['Color'])
    bsdf.inputs['Roughness'].default_value = rough
    bsdf.inputs['Metallic'].default_value = 0.0
    m.use_backface_culling = False
    return m


def swap_mats(objs, mats_of):
    """Đổi vật liệu của mọi object theo tên object (dùng bản «look» để render bằng chứng sau khi đã export)."""
    for ob in objs:
        ob.data.materials.clear()
        for m in mats_of(ob.name):
            ob.data.materials.append(m)


def look_assets(objs, out_dir, tag, samples=96, res=(2000, 800), fov=38.0):
    """Bảng nhìn asset XUẤT trên nền cỏ (đúng cỡ mét): góc 3/4 cao + góc ngang thấp. objs = [(object, x)]."""
    scn = bpy.context.scene
    if scn.world is None:
        GB.setup_daylight(scn)
    bpy.ops.mesh.primitive_plane_add(size=60.0, location=(0.0, 0.0, -0.003))
    gnd = bpy.context.active_object
    gnd.name = 'look_ground'
    gm = bpy.data.materials.new('look_ground')
    gm.use_nodes = True
    gb = next(n for n in gm.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    gb.inputs['Base Color'].default_value = (*[float(x) for x in lin((92, 120, 58))], 1.0)
    gb.inputs['Roughness'].default_value = 1.0
    gnd.data.materials.append(gm)
    top = 0.0
    for ob, x in objs:
        ob.location = (x, 0.0, 0.0)
        ob.hide_render = False
        mn, mx = bbox_of(ob)
        top = max(top, float(mx[2]))
    xs = [x for _, x in objs]
    cx, span = 0.5 * (min(xs) + max(xs)), max(xs) - min(xs) + 1.4
    dist = 0.5 * span / (math.tan(math.radians(fov) * 0.5) * res[0] / res[1])
    GB.cycles_setup(scn, samples=samples, denoise=True)
    scn.render.film_transparent = False
    scn.render.image_settings.file_format = 'PNG'
    scn.render.image_settings.color_mode = 'RGB'
    scn.render.image_settings.color_depth = '8'
    outs = []
    for nm, loc, tgt in (('34', (cx, -dist, 0.55 * dist + 0.6 * top), (cx, 0.0, 0.45 * top)),
                         ('low', (cx, -dist * 1.08, 0.42 * top + 0.02), (cx, 0.0, 0.44 * top))):
        cam = GB.add_camera(scn, 'cam_look_' + nm, loc, tgt, fov)
        p = abspath(os.path.join(out_dir, '%s_look_%s_%s.png' % (tag, nm, tag)))
        GB.render_still(scn, cam, p, res=res, samples=samples)
        outs.append(p)
        bpy.data.objects.remove(cam, do_unlink=True)
    bpy.data.objects.remove(gnd, do_unlink=True)
    for ob, _x in objs:
        ob.location = (0.0, 0.0, 0.0)
    return outs


PACK2_JS = r"""
import { NodeIO } from '@gltf-transform/core';
import { PropertyType } from '@gltf-transform/core';
import { KHRMeshQuantization, EXTMeshoptCompression, EXTTextureWebP } from '@gltf-transform/extensions';
import { prune } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
import sharp from 'sharp';
const IN = process.env.FLORA_IN, OUT = process.env.FLORA_OUT;
const Q = +(process.env.FLORA_WEBP_Q || 88), AQ = +(process.env.FLORA_ALPHA_Q || 100);
await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions([KHRMeshQuantization, EXTMeshoptCompression, EXTTextureWebP])
  .registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const doc = await io.read(IN), root = doc.getRoot(), report = { textures: [], meshes: [] };
doc.createExtension(EXTTextureWebP).setRequired(true);
for (const tex of root.listTextures()) {
  const img = tex.getImage(), meta = await sharp(img).metadata();
  const opts = { quality: Q, effort: 6 };
  if ((meta.channels || 0) >= 4 || meta.hasAlpha) Object.assign(opts, { alphaQuality: AQ });
  const buf = await sharp(img).webp(opts).toBuffer();
  tex.setImage(buf).setMimeType('image/webp');
  report.textures.push({ name: tex.getName(), src: meta.format + ' ' + meta.width + 'x' + meta.height + 'x' + meta.channels, webpBytes: buf.length });
}
doc.createExtension(KHRMeshQuantization).setRequired(true);
function quant(attr, Ctor, full) {
  if (!attr) return null;
  const src = attr.getArray(), dst = new Ctor(src.length);
  for (let i = 0; i < src.length; i++) dst[i] = Math.round(Math.max(-1, Math.min(1, src[i])) * full);
  attr.setArray(dst).setNormalized(true);
  return Ctor.name;
}
for (const mesh of root.listMeshes()) for (const prim of mesh.listPrimitives()) {
  const pos = prim.getAttribute('POSITION'), idx = prim.getIndices();
  const col = prim.getAttribute('COLOR_0');
  if (col) {
    const ca = col.getArray(), f = new Float32Array(ca.length), full = ca instanceof Uint16Array ? 65535 : 255;
    for (let i = 0; i < ca.length; i++) f[i] = col.getNormalized() ? ca[i] / full : ca[i];
    col.setArray(f).setNormalized(false);
  }
  report.meshes.push({ mesh: mesh.getName(), material: prim.getMaterial()?.getName() || '', tris: (idx ? idx.getCount() : pos.getCount()) / 3, verts: pos.getCount(),
    attrs: prim.listSemantics().map((s) => { const a = prim.getAttribute(s); return s + '/' + a.getType() + '/' + a.getComponentType() + (a.getNormalized() ? 'n' : ''); }).join(' '),
    min: pos.getMin([]).map((v) => +v.toFixed(4)), max: pos.getMax([]).map((v) => +v.toFixed(4)) });
  quant(prim.getAttribute('NORMAL'), Int8Array, 127);
  quant(prim.getAttribute('TEXCOORD_0'), Uint16Array, 65535);
}
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
await doc.transform(prune({ propertyTypes: [PropertyType.ACCESSOR], keepAttributes: true }));
await io.write(OUT, doc);
const fs = await import('node:fs');
const d2 = await io.read(OUT), r2 = d2.getRoot();
report.nodes = r2.listNodes().map((n) => ({ name: n.getName(), mesh: n.getMesh()?.getName() || '', t: n.getTranslation(), r: n.getRotation(), s: n.getScale(), extras: n.getExtras() }));
report.materials = r2.listMaterials().map((m) => m.getName() + ' alpha=' + m.getAlphaMode() + '(' + (m.getAlphaCutoff() ?? '') + ') double=' + m.getDoubleSided() + ' tex=' + (m.getBaseColorTexture() ? 'yes' : 'no') + ' nrm=' + (m.getNormalTexture() ? 'yes' : 'no'));
report.extensions = r2.listExtensionsUsed().map((e) => e.extensionName);
report.bytes = fs.statSync(OUT).size;
console.log('PACK_JSON ' + JSON.stringify(report));
"""


def pack_glb(objs, out_path, work, name, q=88, aq=100):
    """Xuất các object đã chọn → GLB thô → node (quantize + meshopt + WebP). Trả báo cáo PACK2_JS."""
    out_path, work = abspath(out_path), abspath(work)
    os.makedirs(work, exist_ok=True)
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    raw = os.path.join(work, name + '.raw.glb')
    bpy.ops.object.select_all(action='DESELECT')
    for ob in objs:
        ob.select_set(True)
    kw = dict(filepath=raw, export_format='GLB', export_yup=True, export_extras=True, export_animations=False, export_apply=False,
              export_vertex_color='ACTIVE', export_all_vertex_colors=False, use_selection=True, export_image_format='AUTO',
              export_tangents=False, export_normals=True, export_texcoords=True, export_materials='EXPORT', export_cameras=False,
              export_lights=False)
    have = bpy.ops.export_scene.gltf.get_rna_type().properties.keys()
    bpy.ops.export_scene.gltf(**{k: v for k, v in kw.items() if k in have})
    res = GB.run_node(PACK2_JS, dict(FLORA_IN=raw, FLORA_OUT=out_path, FLORA_WEBP_Q=str(q), FLORA_ALPHA_Q=str(aq)))
    rep = None
    for line in (res.stdout or '').splitlines():
        if line.startswith('PACK_JSON '):
            rep = json.loads(line[len('PACK_JSON '):])
    if res.returncode != 0 or rep is None:
        print(res.stdout)
        print(res.stderr)
        raise RuntimeError('đóng gói %s thất bại (mã %s)' % (name, res.returncode))
    with open(os.path.join(work, name + '.pack.json'), 'w', encoding='utf-8') as f:
        json.dump(rep, f, ensure_ascii=False, indent=1)
    return raw, rep


def parse_cli(prog_doc):
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    ap = argparse.ArgumentParser(description=prog_doc)
    ap.add_argument('--out', default=None, help='thư mục ra (mặc định: public/models)')
    ap.add_argument('--work', default=os.path.join(GB.TEMP_DEFAULT, 'lib'), help='thư mục tạm')
    ap.add_argument('--look', default=None, help='thư mục ảnh bằng chứng')
    ap.add_argument('--round', default='r1')
    ap.add_argument('--samples', type=int, default=128)
    ap.add_argument('--q', type=int, default=88, help='quality WebP bản gốc / .lod')
    ap.add_argument('--qh', type=int, default=80, help='quality WebP bản .hd')
    ap.add_argument('--aq', type=int, default=100, help='alphaQuality WebP')
    ap.add_argument('--no-export', action='store_true')
    return ap.parse_args(argv)


def cli_paths(a):
    """Chuẩn hoá đường dẫn CLI: (thư mục ra, thư mục tạm, thư mục ảnh vòng này)."""
    out = abspath(a.out) if a.out else os.path.join(ROOT, 'public', 'models')
    work = abspath(a.work)
    look = os.path.join(abspath(a.look), a.round) if a.look else None
    for d in (work, look):
        if d:
            os.makedirs(d, exist_ok=True)
    return out, work, look


def parse_args():
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    ap = argparse.ArgumentParser(description='flora-cards.glb v2 — atlas thẻ bụi cỏ dáng tự nhiên')
    ap.add_argument('--out', default=DEFAULT_OUT)
    ap.add_argument('--work', default=os.path.join(GB.TEMP_DEFAULT, 'cards_v2'))
    ap.add_argument('--look', default=None, help='thư mục xuất ảnh bằng chứng')
    ap.add_argument('--round', default='0')
    ap.add_argument('--samples', type=int, default=256)
    ap.add_argument('--quick', action='store_true', help='chỉ dựng bụi + ảnh nhìn (không nướng, không export)')
    ap.add_argument('--no-export', action='store_true')
    ap.add_argument('--q', type=int, default=92, help='quality WebP đầu (tự hạ tới khi vừa ngân sách 450 KB)')
    return ap.parse_args(argv)


def main():
    a = parse_args()
    a.out, a.work, a.look = (abspath(x) if x else x for x in (a.out, a.work, a.look))
    t0 = time.time()
    os.makedirs(a.work, exist_ok=True)
    out_dir = os.path.join(a.look, 'r%s' % a.round) if a.look else None
    if out_dir:
        os.makedirs(out_dir, exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scn = bpy.context.scene
    scn.unit_settings.system = 'METRIC'
    scn.unit_settings.scale_length = 1.0
    mat = make_tuft_mat()
    build = dict(lawn=build_lawn, meadow=build_meadow, tall=build_tall)
    objs, tris = {}, {}
    for sp in SPECIES:
        card = GB.SPEC[sp]['card']
        for v in range(3):
            rng = np.random.default_rng(SEED[sp] * 10 + v)
            objs[(sp, v)], tris[(sp, v)] = make_object('flora2_%s_%d' % (sp, v), build[sp](v, rng, card), mat)
    GC.ALPHA_GAIN.update({('side', 'lawn'): 1.30, ('side', 'meadow'): 1.35, ('side', 'tall'): 1.45,
                          ('top', 'lawn'): 1.40, ('top', 'meadow'): 1.45, ('top', 'tall'): 1.50})
    cells = None
    if a.quick:
        rgb = np.tile(np.array([90, 116, 52], np.float32), (AT, AT, 1))
        alpha = np.zeros((AT, AT), np.float32)
        img = GC.atlas_to_image(rgb, alpha)
    else:
        cells = bake_cells(objs, a.work, a.samples)
        gvec = solve_gains(cells)
        rgb, alpha = GC.assemble_atlas(cells, {'per_species': {sp: {'look_srgb': list(TARGET[sp])} for sp in SPECIES}})
        img = GC.atlas_to_image(rgb, alpha)
        for c, d in cells.items():
            print('CELL c=%d %-7s v%d ngửa×%.3f side_mean=%s cov=%.3f mip[0..3]=%s | top_mean=%s cov=%.3f' % (
                c, d['sp'], d['v'], d['topg'], d['side_mean_srgb'], d['side_coverage'],
                [m['ratio'] for m in d['side_mips'][:4]], d['top_mean_srgb'], d['top_coverage']))
        with open(os.path.join(a.work, 'atlas_manifest_v2.json'), 'w', encoding='utf-8') as f:
            json.dump(dict(target=TARGET, tris={('%s_%d' % k): v for k, v in tris.items()},
                           gain_vec={('%s_%s' % k): [round(float(x), 4) for x in v] for k, v in gvec.items()},
                           alpha_gain={('%s_%s' % k): v for k, v in GC.ALPHA_GAIN.items()},
                           cells={c: dict(species=d['sp'], variant=d['v'], gain=round(d['gain'], 4), top_gain=round(d['topg'], 4),
                                          side_mean_srgb=d['side_mean_srgb'], top_mean_srgb=d['top_mean_srgb'],
                                          side_coverage=d['side_coverage'], top_coverage=d['top_coverage'], side_mips=d['side_mips'],
                                          top_mips=d['top_mips']) for c, d in cells.items()}), f, ensure_ascii=False, indent=1)
        if out_dir:
            GB.save_png(np.dstack([rgb, alpha * 255.0]), os.path.join(out_dir, 'flora_cards_atlas_v2_r%s.png' % a.round))
            # nền cỏ (alpha = 0 → màu nền, soi không bị nền đen che gốc sẫm)
            bgc = np.array([92, 120, 58], np.float32)
            GB.save_png(np.dstack([np.where((alpha > 0.02)[..., None], rgb, bgc), np.full((AT, AT), 255.0)]),
                        os.path.join(out_dir, 'atlas_on_turf_v2_r%s.png' % a.round))
    card_mat = GC.make_card_mat(img)
    col = bpy.data.collections.new('flora_cards')
    scn.collection.children.link(col)
    cards = []
    for sp in SPECIES:
        ob = GC.build_card_object(sp, card_mat, c=None)
        col.objects.link(ob)
        cards.append(ob)
    rep = None
    if not a.no_export and not a.quick:
        q = a.q
        for _try in range(4):
            _, rep = GC.export_cards(cards, a.out, a.work, webp_q=q)
            print('PACK q=%d → %s (%d B) %s' % (q, a.out, rep['bytes'], rep['textures']))
            if rep['bytes'] <= BUDGET:
                break
            q -= 6
        print('PACK kích thước cuối %d B (ngân sách %d B) · chất lượng WebP %d' % (rep['bytes'], BUDGET, q))
    if out_dir:
        look_render(objs, out_dir, 'r%s' % a.round, samples=max(64, a.samples // 3))
    print('FLORA_CARDS_V2_DONE %.1fs' % (time.time() - t0))


if __name__ == '__main__':
    main()
