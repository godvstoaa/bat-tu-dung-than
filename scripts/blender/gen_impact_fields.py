# -*- coding: utf-8 -*-
# ============================================================================
#  gen_impact_fields.py — SCULPT ĐẤT / ĐÁ VỠ + GHÉP ATLAS DECAL (numpy · Python thường, KHÔNG cần Blender)
#  Việc «Cỏ giống thật + nhân vật Blender» (ZCode) · dòng §1 WORK_RULES.md · thiết kế impact-design §10.
#  Đây là bàn chạo: sinh TRƯỜNG độ cao (m) + albedo tương đối + mặt nạ phủ + vị trí vật rời (cục / sỏi /
#  mảnh bong / lá cỏ) cho 16 ô decal. gen_impact_assets.py (Blender) dựng lưới thật từ các trường này rồi
#  nướng Cycles; compose() ở đây ghép kết quả nướng thành atlas.
#
#  HỢP ĐỒNG VỚI ENGINE (src/game/impact — KHÔNG được đổi):
#   · atlas 4×4 ô 256² = 1024², đúng THỨ TỰ ô của impact-recipes.js › PROC_CELLS:
#     0–2 nứt đất (nhẹ / vừa / nặng) · 3–5 nứt đá lát · 6–8 hố (nhỏ / vừa / to) · 9–10 dấu giày trái / phải
#     11 vết xước · 12 vòng cỏ dập · 13 vệt bụi · 14 vết cháy · 15 dự phòng (trống)
#   · HÌNH CHIẾM 2·fill của bề rộng ô (impact-standin.js › ATLAS_FILL): hình vuông decal rộng gấp 1/(2·fill)
#     so với «cỡ vết» — nứt / vòng cỏ: đường kính hình = cỡ vết; hố: bán kính lòng = 0,345 · ô.
#   · HỆ SỐ NHÂN (MULTIPLIER): decal chỉ LÀM TỐI nền bên dưới → RGB = F (tuyến tính, mã hoá sRGB),
#     A = độ phủ; kết quả trong game = màu nền × mix(1, F, A). F không vượt 1 (không sáng hơn nền được).
#   · Hướng ảnh: hàng 0 = TRÊN = v = 1 = −z địa phương của decal (mũi giày chỉ lên trên ảnh).
#
#  Chạy:  python scripts/blender/gen_impact_fields.py sculpt     sculpt 16 ô → work/cell_XX.npz + ảnh xem nhanh
#         python scripts/blender/gen_impact_fields.py compose    ghép atlas → work/atlas-mult.png (sau khi Blender nướng)
#         tuỳ chọn: --cells 0,1,2 · --res 512
# ============================================================================
import os, sys, json, math, argparse, time
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(os.path.dirname(HERE))
BL = os.path.join(REPO, 'output', 'flora-char-2026-11-25', 'impact-blender')
WORK = os.path.join(BL, 'work')
R = 512                      # mẫu / cạnh của trường sculpt = lưới = độ phân giải nướng (ô ra = 256)
PAD = 1.06                   # lưới rộng hơn khung 6 % để mép ảnh không hở nền
CELL = 256
FLOOR = 0.38                 # hệ số tối nhất (tuyến tính) — không bao giờ đen kịt
FILL = dict(soil_crack=0.42, paving_crack=0.42, crater=0.33, boot=0.40, scratch=0.38, grass_ring=0.42, dust=0.44, scorch=0.42)
# ô: loại · cỡ hình danh định (m) · mức nặng. Cỡ thật trong game = công thức × (1 + 0,15·k).
CELLS = [
    dict(kind='soil_crack', size=1.20, sev=0), dict(kind='soil_crack', size=1.70, sev=1), dict(kind='soil_crack', size=2.50, sev=2),
    dict(kind='paving_crack', size=1.30, sev=0), dict(kind='paving_crack', size=1.80, sev=1), dict(kind='paving_crack', size=2.30, sev=2),
    dict(kind='crater', size=0.35, sev=0), dict(kind='crater', size=0.80, sev=1), dict(kind='crater', size=1.30, sev=2),
    dict(kind='boot', size=0.32, side=-1), dict(kind='boot', size=0.32, side=1),
    dict(kind='scratch', size=0.80), dict(kind='grass_ring', size=1.70), dict(kind='dust', size=1.00), dict(kind='scorch', size=1.30), dict(kind='spare', size=0.0)]
KIND = [c['kind'] for c in CELLS]
# màu nền tuyết tuyến (chỉ để Blender render BẢNG NHÌN có màu — không vào game)
BASE = dict(soil_crack=(0.17, 0.125, 0.085), paving_crack=(0.50, 0.52, 0.47), crater=(0.20, 0.15, 0.10), boot=(0.17, 0.125, 0.085),
            scratch=(0.50, 0.52, 0.47), grass_ring=(0.10, 0.20, 0.06), dust=(0.17, 0.125, 0.085), scorch=(0.20, 0.15, 0.10), spare=(0.3, 0.3, 0.3))
LUMP = dict(crumb=0, clod=1, chip=2, flake=3, blade0=4, blade1=5, blade2=6)
T0 = time.time()


def log(*a):
    print('[%6.1fs]' % (time.time() - T0), *a, flush=True)


# ---------------------------------------------------------------- nhiễu tất định (thuần numpy)
def hash01(ix, iy, seed):
    ix = np.asarray(ix, np.int64); iy = np.asarray(iy, np.int64)
    h = (ix * 374761393 + iy * 668265263 + np.int64(seed) * 2246822519) & 0xffffffff
    h = ((h ^ (h >> 13)) * 1274126177) & 0xffffffff
    h = h ^ (h >> 16)
    return (h & 0xffffffff).astype(np.float64) / 4294967296.0


def vnoise(x, y, seed):
    """value-noise 2D (lưới đơn vị, nội suy ngũ thức) → 0..1."""
    ix = np.floor(x); iy = np.floor(y)
    fx = x - ix; fy = y - iy
    u = fx * fx * fx * (fx * (fx * 6 - 15) + 10); v = fy * fy * fy * (fy * (fy * 6 - 15) + 10)
    a = hash01(ix, iy, seed); b = hash01(ix + 1, iy, seed); c = hash01(ix, iy + 1, seed); d = hash01(ix + 1, iy + 1, seed)
    ab = a + (b - a) * u
    return ab + ((c + (d - c) * u) - ab) * v


def fbm(x, y, seed, oct_=3, lac=2.03, gain=0.5):
    s = 0.0; amp = 1.0; norm = 0.0
    for o in range(oct_):
        s = s + amp * (vnoise(x, y, seed + o * 17) * 2 - 1)
        norm += amp; x = x * lac + 7.1; y = y * lac - 3.7; amp *= gain
    return s / norm


def sst(a, b, x):
    """smoothstep a → b (đảo chiều cũng đúng)."""
    t = np.clip((x - a) / (b - a), 0.0, 1.0)
    return t * t * (3 - 2 * t)


def wrap(a):
    return (a + np.pi) % (2 * np.pi) - np.pi


def clean(*arrs):
    for a in arrs:
        a[...] = np.nan_to_num(a[...], nan=0.0, posinf=0.0, neginf=0.0)


# ================================================================ 0–2 · NỨT ĐẤT
# Tham chiếu: đất nén khô bị nứt sau cú sập — các MẢNH đất đa giác tách nhau bằng khe 9–30 mm, mép mảnh
# CONG LÊN (đất ven khe bị đẩy bật), mỗi mảnh nghiêng lệch chút cho nhau; trong khe là đất tươi tối hơn;
# ven khe vụn đất rơi. Ba đặc điểm nhận dạng: (1) mạng khe đa giác + khe toả gần tâm, (2) mép mảnh cong
# lên cao hơn mặt đất 1–2 cm, (3) vụn / cục nhỏ nằm dọc khe.
def p_soil(c, seed):
    sev = c['sev']; Wq = c['size'] / (2 * FILL['soil_crack']); Rf = 0.42 * Wq
    s = (0.27, 0.24, 0.215)[sev]
    rng = np.random.default_rng(seed)
    sites = []
    row = 0; gy = -1.6 * Rf
    while gy <= 1.6 * Rf:
        gx = -1.6 * Rf + (0.5 * s if row % 2 else 0.0)
        while gx <= 1.6 * Rf:
            sites.append((gx + s * 0.45 * (rng.random() * 2 - 1), gy + s * 0.45 * (rng.random() * 2 - 1))); gx += s
        gy += s * 0.866; row += 1
    M = 4 + sev
    rays = [(2 * math.pi * k / M + 0.4 * (rng.random() - 0.5), 0.5 + 0.5 * rng.random()) for k in range(M)]
    return dict(kind='soil', Wq=Wq, Rf=Rf, s=s, S=np.array(sites), rays=rays, seed=seed,
                w0=(0.0065, 0.009, 0.012)[sev], D=(0.035, 0.05, 0.065)[sev], curl=(0.010, 0.013, 0.016)[sev])


def f_soil(p, X, Y):
    Rf, s, sd = p['Rf'], p['s'], p['seed']
    r = np.hypot(X, Y)
    wx = 0.11 * s * fbm(X / s * 1.7 + 3.1, Y / s * 1.7 - 1.7, sd + 1, 3)
    wy = 0.11 * s * fbm(X / s * 1.7 - 5.3, Y / s * 1.7 + 2.9, sd + 2, 3)
    Xw, Yw = X + wx, Y + wy
    d1 = np.full(r.shape, 9.0); d2 = np.full(r.shape, 9.0); i1 = np.zeros(r.shape, np.int64)
    for k in range(len(p['S'])):                                  # 2 tâm gần nhất → khoảng cách tới ranh mảnh
        d = np.hypot(Xw - p['S'][k, 0], Yw - p['S'][k, 1]); m = d < d1
        d2 = np.where(m, d1, np.minimum(d2, d)); i1 = np.where(m, k, i1); d1 = np.where(m, d, d1)
    e = 0.5 * (d2 - d1)
    taper = sst(1.0, 0.72, r / Rf)
    n1 = vnoise(X / 0.03, Y / 0.03, sd + 5)
    w = p['w0'] * (0.5 + 1.1 * np.exp(-(r / (0.5 * Rf)) ** 2)) * (0.7 + 0.6 * n1)          # nửa bề rộng khe (m)
    ew = e + 0.3 * w * fbm(X / 0.012, Y / 0.012, sd + 6, 2)
    f = sst(1.0, 0.55, ew / np.maximum(w, 1e-5)) * taper                                  # khe đa giác
    th = np.arctan2(Y, X)
    for k, (a, u) in enumerate(p['rays']):                                                # khe toả gần tâm
        da = wrap(th - a + 0.09 * fbm(r / s * 3.0 + 11 * k, 3.3 * k, sd + 30 + k, 3))
        fr = sst(1.0, 0.5, np.abs(r * np.sin(da)) / (p['w0'] * (0.5 + 0.5 * u))) * sst(0.5 * Rf, 0.3 * Rf, r)
        f = np.maximum(f, fr)
    f = f * sst(0.42, 0.58, r / Rf)                                                       # vùng tâm để trống: hố (decals riêng) đặt đè lên — không cộng tối 2 lớp
    h1 = hash01(i1, 0, sd + 11) - 0.5; h2 = hash01(i1, 1, sd + 12) - 0.5; h3 = hash01(i1, 2, sd + 13)
    dome = -0.002 * (1 - np.clip(e / (0.5 * s), 0, 1) ** 2)                               # lòng mảnh hơi lõm
    tilt = (h1 * (Xw - p['S'][i1, 0]) + h2 * (Yw - p['S'][i1, 1])) * 0.016                # mỗi mảnh nghiêng lệch
    curlh = p['curl'] * (0.3 + 0.7 * h3)                                                   # mép mảnh cong lên
    curl = curlh * (0.7 + 0.6 * vnoise(X / 0.05, Y / 0.05, sd + 4)) * sst(0.46 * s, 0.0, e) ** 1.3
    n4 = vnoise(X / 0.02, Y / 0.02, sd + 7)
    H = (dome + tilt + curl) * (1 - f) - p['D'] * (0.7 + 0.3 * n4) * f + 0.0006 * fbm(X / 0.006, Y / 0.006, sd + 8, 3)
    V = 1 + 0.07 * fbm(X / 0.05, Y / 0.05, sd + 9, 3) - 0.22 * f * (0.7 + 0.3 * n4) + 0.05 * curl / p['curl']
    A = sst(1.0, 0.9, (r / Rf) * (1 + 0.12 * fbm(X / 0.2, Y / 0.2, sd + 10, 3)))
    clean(H, V, A)
    return dict(H=H, V=V, A=A, e=e, w=w, r=r)


def lumps_soil(p):
    rng = np.random.default_rng(p['seed'] + 99)
    n = (60, 90, 130)[int(p['sev'])]
    c = (rng.random((6000, 2)) - 0.5) * 2 * p['Rf'] * 1.02
    q = f_soil(p, c[:, 0], c[:, 1])
    edge = (q['e'] > 0.8 * q['w']) & (q['e'] < 0.8 * q['w'] + 0.028) & (q['r'] < 0.98 * p['Rf'])
    out = []
    for i in np.nonzero(edge)[0][:n]:
        big = rng.random() < 0.07
        r = (0.008 + 0.008 * rng.random()) if big else (0.0022 + 0.0055 * rng.random() ** 1.6)
        out.append((c[i, 0], c[i, 1], q['H'][i] - 0.25 * r, r, LUMP['clod' if big else 'crumb'], rng.random() * 6.283, 0.0, 0.0))
    return out


# ================================================================ 3–5 · NỨT ĐÁ LÁT
# Tham chiếu: đá lát nằm trên lớp đệm cát — cú sập gây (1) khe gãy GÓC chạy thẳng từng đoạn, gấp khúc
# đột ngột, rộng 1–14 mm (rộng nhất ở tâm), (2) cạnh khe BONGỐC: lớp đá mặt bong thành mảnh mỏng còn
# dính một bên (nâng 10–30°) hoặc rời nằm xung quanh, (3) hai bên khe lún / nghiêng ngược nhau vài mm,
# vụn đá dăm rải ven. Không nét khe mảnh nào thẳng hoàn toàn.
def p_paving(c, seed):
    sev = c['sev']; Wq = c['size'] / (2 * FILL['paving_crack']); Rf = 0.42 * Wq
    rng = np.random.default_rng(seed)
    segs, nodes = [], [(0.0, 0.0)]
    wmax = (0.019, 0.024, 0.029)[sev]

    def add_path(x, y, a, n, Ltot, w0, w1, turn_max, zig=True):
        sg = 1.0 if rng.random() < 0.5 else -1.0
        for i in range(n):
            t0, t1 = i / n, (i + 1) / n
            sg = -sg if zig else 1.0
            a += sg * turn_max * (0.7 + 0.3 * rng.random())               # gấp khúc đột ngột, so le hai bên
            L = Ltot / n * (0.7 + 0.6 * rng.random())
            x1, y1 = x + math.cos(a) * L, y + math.sin(a) * L
            segs.append((x, y, x1, y1, w0 + (w1 - w0) * t0 ** 1.2, w0 + (w1 - w0) * t1 ** 1.2))
            nodes.append((x1, y1)); x, y = x1, y1
    a0 = rng.random() * math.pi
    for sgn in (1, -1):
        a = a0 + (0.0 if sgn > 0 else math.pi + 0.3 * (rng.random() - 0.5))
        add_path(0.0, 0.0, a, 3 + sev, Rf * 1.0, wmax, 0.0018, (0.75, 0.9, 1.0)[sev])
    inner = [n for n in nodes[1:] if math.hypot(*n) < 0.75 * Rf]
    for k in range(2 + sev):
        x, y = inner[rng.integers(len(inner))] if inner else (0.0, 0.0)
        add_path(x, y, rng.random() * 2 * math.pi, 1 + (1 if sev > 0 else 0), Rf * (0.22 + 0.22 * rng.random()), wmax * 0.45, 0.0012, 0.6)
    return dict(kind='paving', Wq=Wq, Rf=Rf, seed=seed, segs=np.array(segs), a0=a0, wmax=wmax, D=(0.018, 0.026, 0.035)[sev], sev=sev)


def f_paving(p, X, Y):
    sd = p['seed']; r = np.hypot(X, Y)
    d = np.full(r.shape, 9.0); w = np.full(r.shape, 1e-3)
    for x0, y0, x1, y1, w0, w1 in p['segs']:
        dx, dy = x1 - x0, y1 - y0; L2 = dx * dx + dy * dy
        t = np.clip(((X - x0) * dx + (Y - y0) * dy) / L2, 0, 1)
        dd = np.hypot(X - (x0 + dx * t), Y - (y0 + dy * t))
        m = dd < d; w = np.where(m, w0 + (w1 - w0) * t, w); d = np.where(m, dd, d)
    dq = d + 0.26 * w * fbm(X / 0.004, Y / 0.004, sd + 3, 2)
    edge = sst(1.0, 0.9, r / p['Rf'])
    fiss = sst(1.15, 0.75, dq / w) * edge
    chip = sst(1.25, 0.85, (d + 0.0045 * fbm(X / 0.006, Y / 0.006, sd + 11, 2)) / (w * 1.15 + 0.0022)) * edge   # mép khe bị bong óc
    hair = sst(1.0, 0.2, d / (w * 1.5)) * edge                                               # khe tóc: chỉ ổn trên albedo
    nl = vnoise(X / 0.035, Y / 0.035, sd + 4)
    sp = sst(1.05, 0.92, d / (w * (2.0 + 5.0 * nl)) + 0.14 * fbm(X / 0.025, Y / 0.025, sd + 5, 2)) * sst(1.0, 0.85, r / p['Rf'])
    step = sst(0.42, 0.58, vnoise(X / 0.014, Y / 0.014, sd + 6))
    a0 = p['a0']; sdist = -math.sin(a0) * X + math.cos(a0) * Y
    tilt = 0.018 * sdist * np.exp(-(d / (0.2 * p['Rf'])) ** 2)                               # hai bên khe nghiêng ngược nhau
    n7 = vnoise(X / 0.008, Y / 0.008, sd + 7)
    H = -p['D'] * fiss * (0.75 + 0.25 * n7) - 0.0045 * chip * (0.5 + 0.5 * n7) - sp * (0.0022 + 0.0034 * step) + tilt + 0.0002 * fbm(X / 0.004, Y / 0.004, sd + 8, 2)
    V = 1 + 0.05 * fbm(X / 0.08, Y / 0.08, sd + 9, 3) - 0.45 * fiss - 0.24 * chip - 0.45 * hair * (1 - fiss) - 0.15 * sp
    A = sst(1.0, 0.9, (r / p['Rf']) * (1 + 0.12 * fbm(X / 0.2, Y / 0.2, sd + 10, 3)))
    clean(H, V, A)
    return dict(H=H, V=V, A=A, d=d, w=w, r=r)


def lumps_paving(p):
    sev = p['sev']; rng = np.random.default_rng(p['seed'] + 99)
    n_chip, n_att, n_loose = (60, 90, 120)[sev], (4, 6, 9)[sev], (6, 9, 13)[sev]
    c = (rng.random((9000, 2)) - 0.5) * 2 * p['Rf'] * 1.02
    q = f_paving(p, c[:, 0], c[:, 1])
    qn = q['d'] / q['w']; ok = q['r'] < 0.98 * p['Rf']
    pick = rng.random(len(c))
    out = []
    m = ok & (qn > 1.6) & (qn < 45) & (pick < np.exp(-np.maximum(qn - 1.6, 0) / 12)) & (pick > 0.02)
    for i in np.nonzero(m)[0][:n_chip]:
        r = 0.0020 + 0.0050 * rng.random() ** 1.5
        out.append((c[i, 0], c[i, 1], q['H'][i] - 0.3 * r, r, LUMP['chip'], rng.random() * 6.283, 0.0, 0.0))
    m = ok & (qn > 1.8) & (qn < 4.5) & (pick > 0.5)
    for i in np.nonzero(m)[0][:n_att]:                                                          # mảnh còn dính — nâng một bên
        r = 0.014 + 0.020 * rng.random(); tl = math.radians(14 + 22 * rng.random())
        out.append((c[i, 0], c[i, 1], q['H'][i] + r * math.sin(tl) - 0.25 * 0.16 * r, r, LUMP['flake'], rng.random() * 6.283, tl, 0.0))
    m = ok & (qn >= 4.5) & (qn < 30) & (pick > 0.5)
    for i in np.nonzero(m)[0][:n_loose]:                                                        # mảnh rời — nằm gần phẳng
        r = 0.010 + 0.016 * rng.random(); tl = math.radians(10 * rng.random())
        out.append((c[i, 0], c[i, 1], q['H'][i] + r * math.sin(tl) - 0.25 * 0.16 * r, r, LUMP['flake'], rng.random() * 6.283, tl, 0.0))
    return out


# ================================================================ 6–8 · HỐ LÕM
# Tham chiếu: hố do cú sập đè xuống đất nén — (1) lòng chảo bị nén, trơn và tối hơn, có vệt cạp toả;
# (2) GỜ nhô quanh miệng bằng đất mới đào, vụn, cao lệch một phía; (3) vài khe nứt toả từ gờ, cục đất
# văng nằm rải ven, vài cục rơi lại vào lòng. Độ sâu / đường kính theo cỡ vết (5,5 → 16 cm).
def p_crater(c, seed, soot=False):
    sev = c['sev']; Wq = c['size'] / (2 * FILL['crater']); Rb = 0.345 * Wq
    rng = np.random.default_rng(seed)
    rays = [(rng.random() * 6.283, 0.90 + 0.14 * rng.random(), 0.22 + 0.22 * rng.random()) for _ in range((1, 4, 7)[sev])]   # góc · bắt đầu (×Rb) · dài (×Rb)
    return dict(kind='crater', Wq=Wq, Rb=Rb, seed=seed, th0=rng.random() * 6.283, rays=rays, D=(0.065, 0.12, 0.18)[sev], sev=sev, soot=soot)


def f_crater(p, X, Y):
    Rb, sd, D = p['Rb'], p['seed'], p['D']
    th = np.arctan2(Y, X); rr = np.hypot(X, Y)
    wob = 1 + 0.045 * fbm(np.cos(th) * 2.2 + 5, np.sin(th) * 2.2 + 7, sd + 1, 3)
    rho = rr / (Rb * wob)
    bowl = -D * np.clip(1 - rho ** 2, 0, 1) ** 0.85
    n2 = vnoise(X / (0.05 * Rb), Y / (0.05 * Rb), sd + 2)
    rim = 0.24 * D * np.exp(-((rho - 1.13) / 0.16) ** 2) * (1.05 + 0.55 * np.cos(th - p['th0'])) * (0.75 + 0.5 * n2)
    rough = (0.0005 + 0.0045 * np.exp(-((rho - 1.15) / 0.42) ** 2)) * fbm(X / (0.06 * Rb), Y / (0.06 * Rb), sd + 3, 4)
    gouge = 0.05 * D * sst(1.0, 0.2, rho) * fbm(np.cos(th) * 6 + 1, np.sin(th) * 6 + 2, sd + 4, 2) * rho ** 1.5
    f = np.zeros_like(rr)
    for k, (a, r0, ln) in enumerate(p['rays']):                                              # khe toả từ gờ
        da = wrap(th - a + 0.07 * fbm(rr / (0.06 * Rb) + 13 * k, 2.1 * k, sd + 20 + k, 3))
        u = (rho - r0) / ln
        f = np.maximum(f, sst(1.0, 0.6, np.abs(rr * np.sin(da)) / (0.0045 + 0.003 * math.sin(k + 1))) * sst(1.0, 0.85, u) * sst(-0.1, 0.08, u))
    H = bowl + rim + rough + gouge - 0.22 * D * f
    V = (1 + 0.07 * fbm(X / (0.05 * Rb), Y / (0.05 * Rb), sd + 5, 3) - 0.30 * sst(1.0, 0.2, rho)                  # lòng tối dần vào tâm
         - 0.22 * sst(0.70, 0.97, rho) * (1 - sst(0.97, 1.07, rho)) - 0.25 * f)                                   # bóng tiếp xúc chân thành · khe
    if p.get('soot'):
        s = sst(1.3, 0.25, rho) * (0.75 + 0.25 * vnoise(X / (0.03 * Rb), Y / (0.03 * Rb), sd + 8))
        V = V * (1 - 0.82 * s)
    A = np.maximum(sst(1.5, 1.28, rho * (1 + 0.08 * fbm(np.cos(th) * 3, np.sin(th) * 3, sd + 6, 2))), f)
    clean(H, V, A)
    return dict(H=H, V=V, A=A, rho=rho, rr=rr, f=f)


def lumps_crater(p):
    sev = p['sev']; rng = np.random.default_rng(p['seed'] + 99)
    n_rim, n_out, n_in, n_clod = (40, 80, 130)[sev], (14, 30, 55)[sev], (3, 5, 8)[sev], (2, 4, 6)[sev]
    k = 0.5 + 0.5 * p['Rb'] / 0.68
    c = (rng.random((9000, 2)) - 0.5) * 4.0 * p['Rb']
    q = f_crater(p, c[:, 0], c[:, 1]); rho = q['rho']; pick = rng.random(len(c))
    out = []
    m = (rho > 0.98) & (rho < 1.36)
    for i in np.nonzero(m)[0][:n_rim]:
        r = (0.003 + 0.008 * rng.random() ** 2) * k
        out.append((c[i, 0], c[i, 1], q['H'][i] - 0.25 * r, r, LUMP['crumb'], rng.random() * 6.283, 0.0, 0.0))
    m = (rho >= 1.36) & (rho < 2.0) & (pick < np.exp(-(rho - 1.36) / 0.3))
    for i in np.nonzero(m)[0][:n_out]:
        r = (0.0025 + 0.006 * rng.random() ** 2) * k
        out.append((c[i, 0], c[i, 1], q['H'][i] - 0.25 * r, r, LUMP['crumb'], rng.random() * 6.283, 0.0, 0.0))
    m = rho < 0.9
    for i in np.nonzero(m)[0][:n_in]:
        r = (0.004 + 0.005 * rng.random()) * k
        out.append((c[i, 0], c[i, 1], q['H'][i] - 0.25 * r, r, LUMP['crumb'], rng.random() * 6.283, 0.0, 0.0))
    m = (rho > 1.05) & (rho < 1.3)
    for i in np.nonzero(m)[0][:n_clod]:
        r = (0.014 + 0.020 * rng.random()) * k
        out.append((c[i, 0], c[i, 1], q['H'][i] - 0.25 * r, r, LUMP['clod'], rng.random() * 6.283, 0.0, 0.0))
    return out


# ================================================================ 9–10 · DẤU GIÀY VẢI
# Tham chiếu: đạp lên đất mềm — lòng dấu lõm 0,6–1,1 cm (sâu ở gót và mu chân, cạn ở lõm bàn chân),
# quanh mép có GỜ đất đẩy ra cao 4–5 mm gãy khúc; mép đế giày vải có 2 bậc lớp vải; ngang mu chân có
# nếp gập. Dáng đế: mũi tròn rộng 0,21 · ngón 0,234 · eo 0,079 · gót 0,076 (theo tỉ lệ ô của bản thủ tục).
def p_boot(c, seed):
    Wq = c['size'] / (2 * FILL['boot'])
    return dict(kind='boot', Wq=Wq, side=c['side'], seed=seed)


def f_boot(p, X, Y):
    Wq, sd = p['Wq'], p['seed']
    u = 0.5 + X / Wq; vr = 0.5 - Y / Wq                      # vr = tỉ lệ hàng ảnh (0 = TRÊN = mũi giày)
    L = 0.68; tt = (vr - 0.16) / L                           # 0 = mũi … 1 = gót
    tc = np.clip(tt, 0, 1)
    toe, heel = 0.105, 0.076
    xc = 0.5 + p['side'] * 0.012 * np.sin(np.pi * tc) * (1 - tc)
    hw = np.where(tt < 0.1, np.sqrt(np.maximum(0, toe ** 2 - ((0.1 - np.clip(tt, -1, 1)) * L) ** 2)),
        np.where(tt < 0.3, toe + (0.117 - toe) * sst(0.1, 0.3, tt),
        np.where(tt < 0.62, 0.117 - 0.038 * sst(0.3, 0.62, tt),
        np.where(tt < 0.92, 0.079 - 0.003 * sst(0.62, 0.92, tt),
                 np.sqrt(np.maximum(0, heel ** 2 - ((np.clip(tt, 0, 2) - 0.92) * L) ** 2))))))
    nz = vnoise(u * 31, vr * 31, sd + 5)
    inside = hw - np.abs(u - xc) + 0.0035 * (nz - 0.5)       # > 0 = trong lòng dấu (đơn vị ô)
    px = inside * Wq
    gate = sst(-0.03, 0.0, tt) * sst(1.03, 1.0, tt)           # ngoài mũi / gót: không có gì
    wall = sst(-0.0015, 0.0025, px) * gate
    pad = sst(0.30, 0.42, tt) * (1 - sst(0.62, 0.74, tt))       # 1 = eo chân (cạn)
    depth = 0.011 * (1 - 0.5 * pad)
    ledges = 0.0006 * (sst(0.014, 0.017, inside) + sst(0.026, 0.029, inside))              # 2 bậc lớp vải ở mép đế
    crease = sum(np.exp(-((tt - tk) / 0.014) ** 2) for tk in (0.2, 0.245, 0.29)) * 0.0007 * (tt < 0.34)
    floor = -(depth + ledges) * wall - crease * wall
    ridge = 0.0045 * (0.6 + 0.6 * vnoise(u * 23, vr * 23, sd + 6)) * np.exp(-((inside + 0.022) / 0.012) ** 2) * (0.6 + 0.4 * sst(-0.3, 0.3, tt)) * gate
    H = floor + ridge + 0.0004 * fbm(u * 60, vr * 60, sd + 7, 3)
    V = 1 + 0.06 * fbm(u * 9, vr * 9, sd + 8, 3) - 0.46 * wall                                        # lòng dấu: đất nén ẩm sẫm (trên đường đất tối vẫn thấy)
    A = np.clip(0.92 * sst(-0.012, 0.004, inside) * gate + 0.30 * sst(0.0, 0.5, ridge / 0.0045), 0, 1)
    clean(H, V, A)
    return dict(H=H, V=V, A=A, inside=inside, tt=tt)


def lumps_boot(p):
    rng = np.random.default_rng(p['seed'] + 99)
    c = (rng.random((4000, 2)) - 0.5) * 2 * 0.21 * p['Wq']
    q = f_boot(p, c[:, 0], c[:, 1])
    m = (q['inside'] < -0.016) & (q['inside'] > -0.034) & (q['tt'] > 0.0) & (q['tt'] < 1.0)
    out = []
    for i in np.nonzero(m)[0][:14]:
        r = 0.0014 + 0.0016 * rng.random()
        out.append((c[i, 0], c[i, 1], q['H'][i] - 0.25 * r, r, LUMP['crumb'], rng.random() * 6.283, 0.0, 0.0))
    return out


# ================================================================ 11 · VẾT XƯỚC
# Tham chiếu: vật cứng kéo trên đá / gỗ — 4–5 rãnh gần song song, hơi cong, rộng 4–7 mm sâu 2 mm,
# hai đầu vót mọn, hai bên rãnh có gờ vật liệu dồn lên; đá mới bộc lộ ở rãnh.
def p_scratch(c, seed):
    Wq = c['size'] / (2 * FILL['scratch'])
    rng = np.random.default_rng(seed)
    n = 4 + int(rng.integers(2))
    return dict(kind='scratch', Wq=Wq, seed=seed, a=1.05 + 0.3 * (rng.random() - 0.5), offs=sorted(((rng.random(n) - 0.5) * 0.11).tolist()),
                cv=(rng.random(n) - 0.5) * 0.5, ln=0.75 + 0.25 * rng.random(n))


def f_scratch(p, X, Y):
    sd = p['seed']; ca, sa = math.cos(p['a']), math.sin(p['a'])
    along = ca * X + sa * Y; across = -sa * X + ca * Y
    Lh = 0.40 * p['Wq']; g = 0.0; lip = 0.0; dq = np.full(X.shape, 9.0)
    for o, cv, ln in zip(p['offs'], p['cv'], p['ln']):
        q = across - o * p['Wq'] - cv * (along / Lh) ** 2 * 0.02 * p['Wq']
        w = 0.0026 + 0.0014 * vnoise(along / 0.02, 0.0, sd + 3)
        end = sst(-0.95, -0.6, along / (Lh * ln)) * sst(0.95, 0.6, along / (Lh * ln))
        g = np.maximum(g, np.clip(1 - (q / w) ** 2, 0, 1) * end)
        lip = np.maximum(lip, np.exp(-((np.abs(q) - 1.35 * w) / (0.45 * w)) ** 2) * end)
        dq = np.minimum(dq, np.abs(q) / end.clip(1e-3))
    H = -0.0028 * g + 0.0007 * lip + 0.0003 * fbm(X / 0.01, Y / 0.01, sd + 4, 3)
    V = 1 + 0.05 * fbm(X / 0.05, Y / 0.05, sd + 5, 3) - 0.22 * g
    A = sst(0.012, 0.005, dq)
    clean(H, V, A)
    return dict(H=H, V=V, A=A)


# ================================================================ 12 · VÒNG CỎ DẬP
# Tham chiếu: thân đè xuống thảm cỏ — cỏ trong vành bị ĐÈ NẰM toả ra ngoài (lá cong, ngọn hếch
# 5–30°), tâm hơi lõm lộ đất; bóng và khoảng hở giữa các lá tạo vệt sẫm toả.
def p_grass(c, seed):
    Wq = c['size'] / (2 * FILL['grass_ring']); Rf = 0.42 * Wq
    rng = np.random.default_rng(seed)
    n = 1100
    rho = 0.18 + 0.84 * np.sqrt(rng.random(n)); ang = rng.random(n) * 6.283
    return dict(kind='grass', Wq=Wq, Rf=Rf, seed=seed,
                bx=rho * Rf * np.cos(ang), by=rho * Rf * np.sin(ang), pitch=np.radians(10 + 36 * rng.random(n) ** 1.2),
                yaw=ang + (rng.random(n) - 0.5) * 1.2, L=(0.055 + 0.060 * rng.random(n)) * (Wq / 2.02), bk=rng.integers(0, 3, n))


def f_grass(p, X, Y):
    rho = np.hypot(X, Y) / p['Rf']; th = np.arctan2(Y, X); sd = p['seed']
    H = -0.012 * sst(0.9, 0.15, rho) + 0.003 * fbm(X / 0.03, Y / 0.03, sd + 1, 4)
    V = 1 - 0.34 * sst(0.95, 0.2, rho) + 0.08 * fbm(X / 0.04, Y / 0.04, sd + 2, 3)
    A = 1.0 * sst(1.06, 0.92, rho * (1 + 0.1 * fbm(np.cos(th) * 4, np.sin(th) * 4, sd + 3, 2)))
    clean(H, V, A)
    return dict(H=H, V=V, A=A)


# ================================================================ 13 · VỆT BỤI · 14 · VẾT CHÁY · 15 · DỰ PHÒNG
def f_dust(p, X, Y):
    rho = np.hypot(X, Y) / (0.44 * p['Wq']); sd = p['seed']
    m = sst(0.1, 0.7, (1 - rho) * 0.7 + 0.5 * fbm(X / 0.08, Y / 0.08, sd + 1, 3))
    return dict(H=np.zeros_like(X), V=1 - 0.12 * m, A=np.clip(0.4 * m, 0, 1))


def f_spare(p, X, Y):
    z = np.zeros_like(X)
    return dict(H=z.copy(), V=np.ones_like(X), A=z.copy())


# ================================================================ SCULPT
PARAM = dict(soil_crack=p_soil, paving_crack=p_paving, crater=p_crater, boot=p_boot, scratch=p_scratch, grass_ring=p_grass, dust=None, scorch=None, spare=None)
FIELD = dict(soil_crack=f_soil, paving_crack=f_paving, crater=f_crater, boot=f_boot, scratch=f_scratch, grass_ring=f_grass, dust=f_dust, scorch=f_crater, spare=f_spare)
LUMPS = dict(soil_crack=lumps_soil, paving_crack=lumps_paving, crater=lumps_crater, boot=lumps_boot)


def params(i):
    c = CELLS[i]; k = c['kind']; seed = 1000 + i * 37
    if k == 'scorch':
        p = p_crater(dict(sev=2, size=c['size']), seed, soot=True)
    elif k == 'dust':
        p = dict(kind='dust', Wq=c['size'] / (2 * FILL['dust']), seed=seed)
    else:
        p = dict(kind=k, Wq=0.0, seed=seed) if k == 'spare' else PARAM[k](c, seed)
    p['sev'] = c.get('sev', 0); p['idx'] = i
    return p


def sculpt(i, res=R, pad=PAD):
    """Trả dict: X, Y (m) · H (m) · V (albedo tương đối) · A (độ phủ) · lumps [(x, y, z, r, kind, yaw, tilt, 0)] · p."""
    p = params(i); k = KIND[i]
    if k == 'spare':
        p['Wq'] = 1.0
    Wq = p['Wq']
    g = (np.arange(res) + 0.5) / res - 0.5
    X, Y = np.meshgrid(g * Wq * pad, -(g * Wq * pad))        # hàng 0 = TRÊN = +Y
    q = FIELD[k](p, X, Y)
    q['A'] = q['A'] * sst(0.5, 0.462, np.maximum(np.abs(X), np.abs(Y)) / Wq)     # lề trong suốt ≥ 3,8 % mép ô (≥ 9 px)
    lu = []
    if k == 'grass_ring':
        f = f_grass(p, p['bx'], p['by'])
        lu = [(p['bx'][j], p['by'][j], f['H'][j], float(p['L'][j]), 4 + int(p['bk'][j]), float(p['yaw'][j]), float(p['pitch'][j]), 0.0) for j in range(len(p['bx']))]
    elif k in LUMPS:
        lu = LUMPS[k](p)
    return dict(X=X, Y=Y, H=q['H'], V=q['V'], A=q['A'], lumps=np.array(lu, dtype=np.float64).reshape(-1, 8), p=p)


def preview(res=256):
    """Ảnh xem nhanh (không Blender): đất nung xám theo bóng + độ phủ — để soi dáng trước khi nướng."""
    from PIL import Image
    sheet = np.zeros((1024, 2048, 3), np.uint8)
    for i in range(16):
        if KIND[i] == 'spare':
            continue
        s = sculpt(i, res, pad=1.0); H = s['H']
        gy, gx = np.gradient(H, s['X'][0, 1] - s['X'][0, 0])
        n = np.stack([-gx, gy, np.ones_like(H)], -1); n /= np.linalg.norm(n, axis=-1, keepdims=True)   # dH/dY = −dH/d hàng
        L = np.array([-0.5, 0.62, 0.6]); L = L / np.linalg.norm(L)
        sh = np.clip((n * L).sum(-1) * 0.85 + 0.3, 0, 1) * (0.55 + 0.45 * s['V'])
        sh = np.clip(sh / (sh.max() + 1e-6), 0, 1)
        tile = (sh * 255).astype(np.uint8)
        a = (s['A'] * 255).astype(np.uint8)
        r0, c0 = (i // 4) * 256, (i % 4) * 256
        sheet[r0:r0 + 256, c0:c0 + 256] = np.stack([tile] * 3, -1)
        sheet[r0:r0 + 256, 1024 + c0:1024 + c0 + 256] = np.stack([a] * 3, -1)
        hmin, hmax = float(H.min()), float(H.max())
        log('ô %2d %-12s cao %+.3f..%+.3f m · phủ %.0f%% · %d vật rời' % (i, KIND[i], hmin, hmax, 100 * float((s['A'] > 0.5).mean()), len(s['lumps'])))
    os.makedirs(WORK, exist_ok=True)
    Image.fromarray(sheet).save(os.path.join(WORK, 'preview-sculpt.png'))
    log('ảnh', os.path.join(WORK, 'preview-sculpt.png'))


def run_sculpt(only):
    os.makedirs(WORK, exist_ok=True)
    for i in range(16):
        if only and i not in only:
            continue
        s = sculpt(i, R)
        p = s['p']
        meta = dict(index=i, kind=KIND[i], size=CELLS[i]['size'], Wq=p['Wq'], Rf=p.get('Rf', 0.42 * p['Wq']), Rb=p.get('Rb', 0.0), base=BASE[KIND[i]], pad=PAD, res=R,
                    lumo=dict(w0=p.get('w0', 0), D=p.get('D', 0), wmax=p.get('wmax', 0)))
        np.savez_compressed(os.path.join(WORK, 'cell_%02d.npz' % i), X=s['X'].astype(np.float32), Y=s['Y'].astype(np.float32), H=s['H'].astype(np.float32),
                            V=s['V'].astype(np.float32), A=s['A'].astype(np.float32), lumps=s['lumps'].astype(np.float32), meta=json.dumps(meta))
        log('sculpt ô %2d %-12s khung %.2f m · cao %+.3f..%+.3f m · phủ %.0f%% · %d vật rời' % (
            i, KIND[i], p['Wq'], float(s['H'].min()), float(s['H'].max()), 100 * float((s['A'] > 0.5).mean()), len(s['lumps'])))


# ================================================================ GHÉP ATLAS (sau khi Blender nướng)
def srgb(x):
    x = np.clip(x, 0, 1)
    return np.where(x <= 0.0031308, x * 12.92, 1.055 * np.power(x, 1 / 2.4) - 0.055)


def down2(a):
    """512 → 256: trung bình 2×2 (cuối trục là kênh)."""
    h = a.shape[0]
    return a.reshape(h // 2, 2, h // 2, 2, -1).mean(axis=(1, 3))


def dilate(atlas, passes=10):
    """Loang RGB ra vùng trong suốt (≥ 8 px) — không viền tối khi lọc song tuyến / tạo mip."""
    for _ in range(passes):
        a = atlas[..., 3]
        hole = a < (10 / 255)
        if not hole.any():
            break
        rgb = atlas[..., :3].copy(); w = (~hole).astype(np.float32)
        acc = np.zeros_like(rgb); wa = np.zeros_like(w)
        for dy in (-1, 0, 1):
            for dx in (-1, 0, 1):
                if dx == 0 and dy == 0:
                    continue
                sw = np.roll(np.roll(w, dy, 0), dx, 1); sr = np.roll(np.roll(rgb, dy, 0), dx, 1)
                acc += sr * sw[..., None]; wa += sw
        fill = hole & (wa > 0)                                   # mọi ô đều để lề trong suốt ≥ 8 px → loang 10 lần không sang ô kia
        atlas[..., :3] = np.where(fill[..., None], acc / np.maximum(wa, 1e-6)[..., None], atlas[..., :3])


def compose(out_name='atlas-mult.png', floor=FLOOR):
    refp = os.path.join(WORK, 'ref.json')
    if not os.path.exists(refp):
        raise SystemExit('chưa có work/ref.json — chạy Blender (gen_impact_assets.py) trước')
    ref = json.load(open(refp, encoding='utf-8'))
    K = ref['K']
    from PIL import Image
    atlas = np.ones((1024, 1024, 4), np.float32)
    stats = {}
    for i in range(16):
        r0, c0 = (i // 4) * 256, (i % 4) * 256
        if KIND[i] == 'spare':
            atlas[r0:r0 + 256, c0:c0 + 256, :3] = 1.0; atlas[r0:r0 + 256, c0:c0 + 256, 3] = 0.0
            stats[i] = dict(kind='spare', empty=True); continue
        sun = np.load(os.path.join(WORK, 'cell_%02d_sun.npy' % i))
        sky = np.load(os.path.join(WORK, 'cell_%02d_sky.npy' % i))
        z = np.load(os.path.join(WORK, 'cell_%02d.npz' % i))
        F = (sun + sky) / K                                                     # rel_albedo × E/E_nền (đã gồm cả albedo tương đối)
        A = z['A']
        Fd = down2(F.astype(np.float32)).mean(-1); Ad = down2(A.astype(np.float32)[..., None])[..., 0]
        # chuẩn hoá: vùng «nguyên vẹn» của ô = 1.0 (bề mặt gồ ghề nhân màu luôn bị âm bias vì nửa số mặt nghiêng hướng nắng bị kẹp ở 1).
        # Dấu giày: nền so sánh là đất NGOÀI dấu → không chuẩn hoá (lòng dấu phải tối hơn hẳn nền).
        base = 1.0 if KIND[i] == 'boot' else (max(0.6, float(np.percentile(Fd[Ad > 0.5], 80))) if (Ad > 0.5).any() else 1.0)
        F = F / base
        F = np.clip(F, floor, 1.0)
        Fc = down2(F.astype(np.float32)); Ac = np.clip(down2(A.astype(np.float32)[..., None])[..., 0], 0, 1)
        raw = down2((sun + sky).astype(np.float32)).mean(-1) / K / base
        vis = Ac > 0.5
        stats[i] = dict(kind=KIND[i], base=round(base, 4), meanF=float(Fc.mean(-1)[vis].mean()) if vis.any() else 1.0, minF=float(Fc.min()),
                        p05F=float(np.percentile(Fc.mean(-1)[vis], 5)) if vis.any() else 1.0, meanRaw=float(raw[vis].mean()) if vis.any() else 1.0,
                        floorHit=float(((raw < floor) & vis).mean() / max(1e-6, float(vis.mean()))), cover=float((Ac > 0.5).mean()),
                        borderA=float(max(Ac[0].max(), Ac[-1].max(), Ac[:, 0].max(), Ac[:, -1].max())), meanA=float(Ac.mean()))
        rgb = srgb(Fc)
        atlas[r0:r0 + 256, c0:c0 + 256, :3] = rgb; atlas[r0:r0 + 256, c0:c0 + 256, 3] = Ac
        log('ô %2d %-12s F trung bình %.3f · thấp nhất %.3f · 5%% %.3f · chạm sàn %.1f%% · phủ %.0f%% · A mép ô %.3f' % (
            i, KIND[i], stats[i]['meanF'], stats[i]['minF'], stats[i]['p05F'], 100 * stats[i]['floorHit'], 100 * stats[i]['cover'], stats[i]['borderA']))
    a = atlas[..., 3]
    atlas[..., 3] = np.where(a < 0.012, 0.0, a)
    atlas[..., :3] = np.where((atlas[..., 3] < 0.012)[..., None], 1.0, atlas[..., :3])
    dilate(atlas, 10)
    img = (np.clip(atlas, 0, 1) * 255 + 0.5).astype(np.uint8)
    os.makedirs(WORK, exist_ok=True)
    Image.fromarray(img, 'RGBA').save(os.path.join(WORK, out_name))
    # ảnh xem: atlas trên nền bàn cờ
    chk = (((np.arange(1024)[None, :] // 32 + np.arange(1024)[:, None] // 32) % 2) * 40 + 150)[..., None].astype(np.float32)
    pv = img[..., :3] * atlas[..., 3:4] + chk * (1 - atlas[..., 3:4])
    Image.fromarray(pv.astype(np.uint8)).save(os.path.join(WORK, out_name.replace('.png', '-preview.png')))
    json.dump(dict(cells={str(k): v for k, v in stats.items()}, floor=floor, K=K), open(os.path.join(WORK, 'compose-stats.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    log('atlas', os.path.join(WORK, out_name))


if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('cmd', nargs='?', default='sculpt')
    ap.add_argument('--cells', default='')
    ap.add_argument('--res', type=int, default=R)
    A = ap.parse_args()
    only = set(int(x) for x in A.cells.split(',') if x) if A.cells else None
    if A.cmd == 'sculpt':
        run_sculpt(only); preview()
    elif A.cmd == 'preview':
        preview()
    elif A.cmd == 'compose':
        compose()
    else:
        raise SystemExit('lệnh: sculpt | preview | compose')

