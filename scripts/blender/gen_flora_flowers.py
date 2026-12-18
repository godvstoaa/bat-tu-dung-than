# -*- coding: utf-8 -*-
# ============================================================================
#  HUYEN_QUAN · FLORA FLOWERS — cụm hoa dại dựng 3D trong Blender 5.2 (Cycles) → thẻ cho Three.js r170
#  Việc «Cỏ giống thật» (FEEDBACK_LOG 25/11/2026) — lớp phủ hoa dại, GLB public/models/flora-flowers.glb
#
#  3 loài × 3 biến thể, mỗi cụm dựng THẬT: thân cong thon có nhánh, lá thuỳ dọc thân, đầu hoa gồm
#  đế vòm + hoa lưỡi (cánh) xếp 1–2 vòng + hoa ống xếp xoắn 137,5° + lá bắc hai hàng; có nụ.
#    (a) cúc trắng   — đầu 2,5–4 cm, tim vàng, thân 25–40 cm
#    (b) cúc vàng    — coreopsis, 8 cánh vàng đầu 3 răng, đốm nâu gốc cánh, thân 20–35 cm
#    (c) cúc tím hồng — aster, 20–28 cánh hẹp, thân 25–43 cm
#
#  Atlas 1152×640 RGBA (WebP nhúng) = đúng FLOWER_ATLAS của engine (flora-core.js): 9 cột × 128 px,
#    c = loài·3 + biến thể.  Ô NGANG (side) 128×256 ở hàng 0; ô NGỬA (top) 128×128 bắt đầu y = 512.
#    (Đề bài ghi "1024×1024" nhưng 9 × 128 = 1152 > 1024 và engine + stand-in đều dùng 1152 → theo engine.)
#    TEXCOORD_0 trong GLB là toạ độ CỤC BỘ 0..1 của ô; engine đổi qua gCellUV(theo uAtlas, uCellSide, uCellTop).
#  Mỗi ô render ortho siêu mẫu 4× (nền trong suốt), co khối tích phân chính xác về cỡ ô; alpha = độ phủ
#  thật, cấu trúc mảnh (thân, cánh nhìn nghiêng) được giữ ≥ 0,9 để qua alphaCutoff 0,45; RGB được
#  nở (dilate) ≥ 8 px dưới pixel trong suốt để không có viền tối.
#
#  Node «flora_card_flower» (mét, gốc = tâm chạm đất): 2 quad đứng chéo 0,50 × 0,45 m + 1 quad nằm
#  0,40 × 0,40 ở 0,8·H.  POSITION, NORMAL = hướng lên, TEXCOORD_0, COLOR_0 = (R 0=side/1=top,
#  G = tỉ lệ cao, B 0, A 1).  Vật liệu «flora_flower»: MASK 0,45, hai mặt.  Đóng gói theo quy trình
#  của repo: gltf-transform (quantize NORMAL/TEXCOORD/COLOR + EXT_meshopt_compression + EXT_texture_webp).
#
#  Chạy (headless):
#    C:/tools/blender/blender-5.2.4-windows-x64/blender.exe -b --factory-startup
#      --python scripts/blender/gen_flora_flowers.py -- [--out <thư mục>] [--glb <file>] [--round N] [--quick]
#  Ra: public/models/flora-flowers.glb · output/flora-char-2026-11-25/flowers/ (contact sheet, render
#      camera game, card round-trip, look, audit, flowers-decode.json, atlas PNG)
#  File tạm (EXR, GLB thô, helper node): %TEMP%/hq-flora-b2/flowers/
# ============================================================================
from __future__ import annotations

import argparse
import json
import math
import os
import runpy
import shutil
import struct
import subprocess
import sys
import time
import zlib
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector

# ------------------------------------------------------------------ tham số
ATLAS_W, ATLAS_H = 1152, 640           # = FLOWER_ATLAS trong src/game/flora/flora-core.js (9 ô × 128 px)
N_COLS = 9                              # 3 loài × 3 biến thể → bước ô 128 px
SIDE_H, TOP_H, TOP_Y = 256, 128, 512    # ô NGANG: hàng 0, cao 256 · ô ĐỨNG-BÚNG: y = 512, cao 128
CARD_W, CARD_H = 0.50, 0.45             # quad đứng
TOP_W, TOP_M, TOP_Z = 0.40, 0.40, 0.45 * 0.8   # quad nằm
SUP = 4                                 # siêu mẫu: 1 texel ô = SUP × SUP pixel render
DILATE_PX, THIN_ALPHA, THIN_FRAC = 12, 0.9, 0.2
SPECIES = ['daisy_white', 'coreopsis_yellow', 'aster_pink']
SPECIES_VN = ['white daisy', 'yellow coreopsis', 'pink-violet aster']
SKILL = Path('C:/Users/User/.claude/skills/aaa-web-game/scripts')
# ánh sáng "cùng ban ngày" với tile cỏ: nắng ấm 45° + trời mát; cường độ chọn để cánh trắng không cháy
SUN = dict(elev=45.0, azi=-55.0, strength=2.9, color=(1.0, 0.94, 0.85))
SKY_STRENGTH, EXPOSURE = 0.035, 0.8

SP = {   # tham số loài (mét · sRGB 0–255)
    'daisy_white': dict(h=(0.25, 0.40), head=(0.025, 0.040), rays=(18, 24), whorls=(1, 2), ray_w=(0.0020, 0.0030),
                        ray_tip=(247, 244, 236), ray_base=(238, 230, 186), disc=(238, 196, 48), disc_core=(198, 142, 28),
                        stems=(3, 6), branches=(0, 2), leaf='spatulate', leaf_n=(2, 4), tilt=(6, 38)),
    'coreopsis_yellow': dict(h=(0.20, 0.35), head=(0.025, 0.038), rays=(8, 8), whorls=(1, 1), ray_w=(0.0042, 0.0058),
                             ray_tip=(246, 198, 34), ray_base=(134, 56, 30), disc=(196, 128, 34), disc_core=(112, 58, 22),
                             stems=(4, 7), branches=(1, 3), leaf='lanceolate', leaf_n=(3, 5), tilt=(8, 42)),
    'aster_pink': dict(h=(0.25, 0.43), head=(0.025, 0.040), rays=(20, 28), whorls=(1, 2), ray_w=(0.0014, 0.0020),
                       ray_tip=(216, 142, 206), ray_base=(170, 88, 158), disc=(236, 190, 52), disc_core=(168, 104, 36),
                       stems=(4, 7), branches=(1, 3), leaf='lanceolate', leaf_n=(4, 7), tilt=(6, 40)),
}
LEAF_COL, STEM_COL = (72, 116, 58), (108, 146, 82)      # thân non xanh sáng (trụ mảnh nhìn nghiêng có viền tối tự nhiên)


def parse_args():
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    p = argparse.ArgumentParser()
    p.add_argument('--out', default=None)
    p.add_argument('--glb', default=None)
    p.add_argument('--work', default=None)
    p.add_argument('--round', type=int, default=0)
    p.add_argument('--quick', action='store_true')
    p.add_argument('--no-look', action='store_true')
    p.add_argument('--device', default='GPU')
    return p.parse_args(argv)


A = parse_args()
REPO = Path(__file__).resolve().parents[2]
OUT = Path(A.out) if A.out else REPO / 'output/flora-char-2026-11-25/flowers'
GLB = Path(A.glb) if A.glb else REPO / 'public/models/flora-flowers.glb'
WORK = Path(A.work) if A.work else Path(os.environ.get('TEMP', 'C:/Users/User/AppData/Local/Temp')) / 'hq-flora-b2/flowers'
TURF_ALB = REPO / 'output/flora-char-2026-11-25/turf/diag/turf-alb-512.png'
OUT, WORK, GLB = OUT.resolve(), WORK.resolve(), GLB.resolve()
for d in (OUT, WORK):
    d.mkdir(parents=True, exist_ok=True)
GLB.parent.mkdir(parents=True, exist_ok=True)
T0 = time.time()


def log(*a):
    print('[flowers %6.1fs]' % (time.time() - T0), *a, flush=True)


def cell_x(c):
    """Cột ô c → [x0, x1) nguyên, đủ 9 ô đúng bằng 1024 px."""
    return (c * ATLAS_W) // N_COLS, ((c + 1) * ATLAS_W) // N_COLS


# ------------------------------------------------------------------ màu / PNG / lấy mẫu
def s2l(c):
    c = np.asarray(c, dtype=np.float64)
    if c.max() > 1.0:
        c = c / 255.0
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def l2s(c):
    c = np.clip(np.asarray(c, dtype=np.float64), 0.0, None)
    return np.where(c <= 0.0031308, c * 12.92, 1.055 * np.power(c, 1 / 2.4) - 0.055)


def write_png(path, arr):
    """PNG 8/16-bit tự viết: arr (h, w, c) uint8|uint16, hàng trên trước. Tự kiểm cỡ dữ liệu nén."""
    arr = np.ascontiguousarray(arr)
    h, w, c = arr.shape
    dt = arr.dtype
    if dt not in (np.uint8, np.uint16) or c not in (1, 3, 4):
        raise ValueError('write_png: %s %s' % (dt, arr.shape))
    bpc = 2 if dt == np.uint16 else 1
    be = np.ascontiguousarray(arr.astype('>u2')) if bpc == 2 else arr
    body = np.ascontiguousarray(be).view(np.uint8).reshape(h, w * c * bpc)
    raw = np.concatenate([np.zeros((h, 1), np.uint8), body], axis=1)
    comp = zlib.compress(raw.tobytes(), 6)

    def chunk(tag, data):
        return struct.pack('>I', len(data)) + tag + data + struct.pack('>I', zlib.crc32(tag + data) & 0xffffffff)

    png = (b'\x89PNG\r\n\x1a\n'
           + chunk(b'IHDR', struct.pack('>IIBBBBB', w, h, 8 if bpc == 1 else 16, {1: 0, 3: 2, 4: 6}[c], 0, 0, 0))
           + chunk(b'IDAT', comp) + chunk(b'IEND', b''))
    i0 = png.index(b'IDAT') + 4                                         # chunk = [dài 4B][loại 4B][dữ liệu][CRC 4B]
    assert len(zlib.decompress(png[i0:png.index(b'IEND', i0) - 4])) == h * (1 + w * c * bpc), 'PNG tự kiểm: sai cỡ dữ liệu'
    Path(path).write_bytes(png)
    return len(png)


def resample_area(img, oh, ow):
    """Co/giãn theo diện tích CHÍNH XÁC (ảnh tích phân, hộp có biên phân số) cho (h, w, c) float → (oh, ow, c)."""

    def axis(a, n, ax):
        L = a.shape[ax]
        e = np.linspace(0.0, L, n + 1)                                 # biên các hộp đầu ra (toạ độ pixel đầu vào)
        xi = np.clip(np.floor(e).astype(int), 0, L - 1)
        pad = [1 if i == ax else a.shape[i] for i in range(a.ndim)]
        cs = np.concatenate([np.zeros(pad, a.dtype), np.cumsum(a, axis=ax)], axis=ax)   # ảnh tích phân: cs[k] = Σ a[0:k]
        col = [-1 if i == ax else 1 for i in range(a.ndim)]
        I = np.take(cs, xi, axis=ax) + (e - xi).reshape(col) * np.take(a, xi, axis=ax)  # tích phân đến toạ độ thực e
        shp = [n if i == ax else 1 for i in range(a.ndim)]
        sl = lambda k0, k1: tuple(slice(k0, k1) if i == ax else slice(None) for i in range(a.ndim))
        return (I[sl(1, None)] - I[sl(None, -1)]) / (e[1:] - e[:-1]).reshape(shp)

    return axis(axis(img, oh, 0), ow, 1)


def disc_offsets(r):
    q = np.arange(-r, r + 1)
    X, Y = np.meshgrid(q, q)
    return [(int(x), int(y)) for x, y in zip(X.ravel(), Y.ravel()) if x * x + y * y <= r * r]


def shift_or(m, offs, pad):
    """OR dịch từng offsets (pad: giá trị đệm ở mép)."""
    out = np.zeros_like(m)
    h, w = m.shape
    for dx, dy in offs:
        src = np.full_like(m, pad)
        ys0, ys1, yd0, yd1 = max(0, -dy), min(h, h - dy), max(0, dy), min(h, h + dy)
        xs0, xs1, xd0, xd1 = max(0, -dx), min(w, w - dx), max(0, dx), min(w, w + dx)
        src[ys0:ys1, xs0:xs1] = m[yd0:yd1, xd0:xd1]
        out |= src
    return out


def morph_open(mask, r):
    """Mở nhị phân bằng đĩa bán kính r: erode (AND, pad = True) rồi dilate (OR, pad = False)."""
    offs = disc_offsets(r)
    er = ~shift_or(~mask, offs, True)
    return shift_or(er, offs, False)


# ------------------------------------------------------------------ hình học (numpy, theo lô)
class Part:
    """Gom nhiều bộ phận thành một lưới toàn quad: V (n,3) · Q (m,4) · C (n,3) linear."""

    def __init__(self):
        self._V, self._Q, self._C, self.n = [], [], [], 0

    def add(self, V, Q, C):
        V = np.asarray(V, np.float64).reshape(-1, 3)
        self._V.append(V)
        self._Q.append(np.asarray(Q, np.int64).reshape(-1, 4) + self.n)
        self._C.append(np.broadcast_to(np.asarray(C, np.float64).reshape(-1, 3), (len(V), 3)))
        self.n += len(V)

    def arrays(self):
        return np.concatenate(self._V), np.concatenate(self._Q), np.concatenate(self._C)


def unit(v):
    return v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-12)


def frame(d):
    """Trục d (n,3) → (a1, a2) vuông góc đôi một."""
    ref = np.where(np.abs(d[..., :1]) < 0.9, np.array([1.0, 0, 0]), np.array([0, 1.0, 0]))
    return unit(np.cross(d, ref)), np.cross(d, unit(np.cross(d, ref)))


def tubes(P, R, C, sides=6, cap_end=False):
    """Ống dọc polyline: P (n,k,3) · bán kính R (n,k) · màu vành C (n,k,3). Khép đầu bằng vành nhỏ (nếu cap_end)."""
    if cap_end:
        T = P[:, -1] - P[:, -2]
        P = np.concatenate([P, P[:, -1:] + unit(T)[:, None] * (R[:, -1:] * 0.35)[..., None]], axis=1)
        R = np.concatenate([R, R[:, -1:] * 0.10], axis=1)
        C = np.concatenate([C, C[:, -1:]], axis=1)
    n, k = P.shape[:2]
    T = np.empty_like(P)
    T[:, 0], T[:, -1] = P[:, 1] - P[:, 0], P[:, -1] - P[:, -2]
    T[:, 1:-1] = P[:, 2:] - P[:, :-2]
    T = unit(T)
    N = np.empty_like(P)
    N[:, 0] = frame(T[:, 0])[0]
    for i in range(1, k):                                                  # vận chuyển song song
        N[:, i] = unit(N[:, i - 1] - T[:, i] * np.sum(N[:, i - 1] * T[:, i], axis=1, keepdims=True))
    B = np.cross(T, N)
    ang = np.arange(sides) * (2 * np.pi / sides)
    V = (P[:, :, None, :] + R[:, :, None, None] * (np.cos(ang)[None, None, :, None] * N[:, :, None, :] + np.sin(ang)[None, None, :, None] * B[:, :, None, :]))
    i = np.arange(sides)
    nx = (i + 1) % sides
    b0 = (np.arange(n)[:, None, None] * (k * sides) + np.arange(k - 1)[None, :, None] * sides + i[None, None, :])
    b1 = (np.arange(n)[:, None, None] * (k * sides) + np.arange(k - 1)[None, :, None] * sides + nx[None, None, :])
    Q = np.concatenate([b0[..., None], b1[..., None], b1[..., None] + sides, b0[..., None] + sides], axis=3).reshape(-1, 4)   # mỗi quad = 1 ô giữa 2 vành
    return V.reshape(-1, 3), Q, np.repeat(C.reshape(-1, 3), sides, axis=0)


def straps(O, F, U, L, W, prof, cup, bend2, notch, nL, nW, col_fn):
    """Dải/cánh/lá: O gốc (n,3) · F hướng dài · U tham chiếu "lên" · L dài · W rộng · prof(s) nửa-rộng · cup rãnh dọc ·
    bend2 cong rũ dọc · notch(q) khía/răng ở đầu · col_fn(S, Qq) → màu (n, nL, nW, 3). Toàn quad."""
    n = L.shape[0]
    f = unit(F)
    u = U - f * np.sum(U * f, axis=1, keepdims=True)
    u = unit(u)
    sd = np.cross(f, u)
    S, Qq = np.meshgrid(np.linspace(0, 1, nL), np.linspace(-1, 1, nW), indexing='ij')
    half = W[:, None, None] * 0.5 * prof(S)[None]
    along = L[:, None, None] * S[None] * (1 - notch(Qq)[None] * S[None] ** 6)
    lat = half * Qq[None]
    nrm = cup[:, None, None] * half * Qq[None] ** 2 + bend2[:, None, None] * S[None] ** 2
    V = (O[:, None, None, :] + along[..., None] * f[:, None, None, :] + lat[..., None] * sd[:, None, None, :] + nrm[..., None] * u[:, None, None, :])
    b = (np.arange(n)[:, None, None] * (nL * nW) + np.arange(nL - 1)[None, :, None] * nW + np.arange(nW - 1)[None, None, :]).reshape(-1, 1)
    Q = np.concatenate([b, b + 1, b + nW + 1, b + nW], axis=1)
    return V.reshape(-1, 3), Q, col_fn(np.broadcast_to(S[None], (n, nL, nW)), np.broadcast_to(Qq[None], (n, nL, nW))).reshape(-1, 3)


def lathe(O, D, prof, seg, col_fn):
    """Mặt quay tròn: O tâm (n,3) · D trục · prof (n,m,2) = [bán kính, dọc trục] · col_fn(phi, t) → màu (n,m,seg,3)."""
    O = O[None] if O.ndim == 1 else O
    D = D[None] if D.ndim == 1 else D
    n, m = prof.shape[:2]
    a1, a2 = frame(unit(D))
    phi = np.arange(seg) * (2 * np.pi / seg)
    rad = np.cos(phi)[None, None, :, None] * a1[:, None, None, :] + np.sin(phi)[None, None, :, None] * a2[:, None, None, :]
    V = O[:, None, None, :] + prof[..., 1][:, :, None, None] * unit(D)[:, None, None, :] + prof[..., 0][:, :, None, None] * rad
    i = np.arange(seg)
    nx = (i + 1) % seg
    b = (np.arange(n)[:, None, None] * (m * seg) + np.arange(m - 1)[None, :, None] * seg + i[None, None, :])
    bn = (np.arange(n)[:, None, None] * (m * seg) + np.arange(m - 1)[None, :, None] * seg + nx[None, None, :])
    Q = np.concatenate([b[..., None], bn[..., None], bn[..., None] + seg, b[..., None] + seg], axis=3).reshape(-1, 4)
    PH = np.broadcast_to(phi[None, None, :], (n, m, seg))
    TT = np.broadcast_to(prof[..., 1][:, :, None], (n, m, seg))
    return V.reshape(-1, 3), Q, col_fn(PH, TT).reshape(-1, 3)


# ---- dạng cánh / lá (hàm nửa-rộng theo s, đầu s = 1 thon về 0)
def prof_daisy(s):
    return (0.55 + 0.45 * np.sin(np.pi * s) ** 0.7) * (1 - s ** 14) ** 0.35


def prof_coreopsis(s):
    return (0.50 + 0.50 * np.sin(np.pi * s ** 0.9) ** 0.6) * (1 - s ** 16) ** 0.30


def prof_aster(s):
    return (0.35 + 0.65 * np.sin(np.pi * s) ** 0.8) * (1 - s ** 6) ** 0.5


def prof_lanceolate(s):
    return np.sin(np.pi * s ** 0.8) ** 0.9 * (1 - s ** 10) ** 0.4


def prof_spatulate(s):
    return np.clip(0.16 + 0.95 * np.sin(np.pi * s ** 0.7) ** 0.8 * (0.55 + 0.45 * s), 0, None) * (1 - s ** 10) ** 0.5


def prof_ovoid(s):
    return np.sin(np.pi * np.clip(s, 0, 1)) ** 0.8


def notch_daisy(q):
    return 0.045 * np.exp(-(q / 0.16) ** 2)


def notch_coreopsis(q):
    return 0.16 * np.exp(-((np.abs(q) - 0.33) / 0.11) ** 2)                    # 3 răng đầu cánh


RAY = {'daisy_white': (prof_daisy, notch_daisy), 'coreopsis_yellow': (prof_coreopsis, notch_coreopsis), 'aster_pink': (prof_aster, lambda q: 0 * q)}
LEAF_PROF = {'spatulate': prof_spatulate, 'lanceolate': prof_lanceolate}
UP = np.array([0, 0, 1.0])


def ray_colours(P, S, Qq, rng):
    """Màu hoa lưỡi: gốc cánh (gần đế) → đầu cánh; cúc vàng có đốm nâu gốc; aster có gân đậm."""
    tip, base = s2l(P['ray_tip']), s2l(P['ray_base'])
    t = np.clip(S * 2.4, 0, 1)[..., None]
    if 'coreopsis' in P['ray_tip'] and False:
        t = np.clip((S - 0.12) / 0.20, 0, 1)[..., None]                      # (không dùng — giữ nhánh đơn giản)
    col = base * (1 - t) + tip * t
    if P['ray_w'][0] >= 0.004:                                               # coreopsis: đốm nâu rõ ở 1/4 gốc cánh
        t = np.clip((S - 0.10) / 0.22, 0, 1)[..., None]
        col = base * (1 - t) + tip * t
    if P['ray_w'][1] <= 0.0021:                                              # aster: gân giữa đậm gần gốc, mép nhạt hơn
        vein = np.exp(-(Qq / 0.14) ** 2) * (1 - S) * 0.22
        col = col * (1 - vein[..., None]) * (1 + 0.06 * Qq[..., None] ** 2)
    return col * np.exp(rng.normal(0, 0.025, S.shape + (1,)))


def add_head(part, O, D, R, sp, rng, reflex=0.0):
    """Đầu hoa: đế vòm + hoa lưỡi 1–2 vòng + hoa ống xoắn 137,5° (vòng ngoài loe) + chén lá bắc 2 hàng."""
    P = SP[sp]
    O = O[None] if O.ndim == 1 else O
    d = unit(D)[None] if D.ndim == 1 else unit(D)
    a1, a2 = frame(d)
    disc, core = s2l(P['disc']), s2l(P['disc_core'])
    rd = R * rng.uniform(0.30, 0.37)                                          # bán kính đế
    hd = rd * 0.30                                                            # độ vòm
    rr = np.linspace(0, 1, 6)
    part.add(*lathe(O, d, np.stack([rr * rd, hd * (1 - rr ** 2)], -1)[None], 20,
                    lambda ph, t: np.broadcast_to(disc * 0.92, ph.shape + (3,))))
    # hoa lưỡi
    prof, notch = RAY[sp]
    nr, nw = int(rng.integers(P['rays'][0], P['rays'][1] + 1)), int(rng.integers(P['whorls'][0], P['whorls'][1] + 1))     # kể cả hai đầu
    for w in range(nw):
        ang = (np.arange(nr) + 0.5 * w) * 2 * np.pi / nr + rng.normal(0, 0.03, nr)
        rad = np.cos(ang)[:, None] * a1 + np.sin(ang)[:, None] * a2
        base = O + rad * (rd * (0.93 - 0.08 * w)) + d * (hd * (0.62 - 0.30 * w))
        tilt = np.radians(rng.uniform(10, 30, nr) - 13 * w) - reflex * rng.uniform(0.0, 0.9, nr)
        F = rad * np.cos(tilt)[:, None] + d * np.sin(tilt)[:, None]
        Lp = np.maximum((R - rd * 0.80) * rng.uniform(0.93, 1.12, nr), 0.004)
        Wp = rng.uniform(*P['ray_w'], nr)
        b2 = -Lp * (rng.uniform(0.06, 0.22, nr) + 0.55 * reflex)
        part.add(*straps(base, F, np.broadcast_to(d, base.shape), Lp, Wp, prof, rng.uniform(0.22, 0.45, nr), b2, notch, 9, 5,
                         lambda S, Qq: ray_colours(P, S, Qq, rng)))
    # hoa ống
    ndf = int(np.clip(rng.integers(80, 150) * (R / 0.032) ** 2, 45, 190))
    k = np.arange(ndf)
    ri = rd * 0.96 * np.sqrt((k + 0.5) / ndf)
    ph = k * 2.399963 + rng.uniform(0, 6.28)
    pos = O + (np.cos(ph)[:, None] * a1 + np.sin(ph)[:, None] * a2) * ri[:, None] + d * (hd * (1 - (ri / rd) ** 2))[:, None]
    outer = ri / rd
    hg = (0.0009 + 0.0009 * outer) * (1 - 0.5 * reflex)
    rt = 0.00042 * (1 + 1.0 * np.clip((outer - 0.55) / 0.45, 0, 1))
    Pp = np.stack([pos, pos + d * hg[:, None], pos + d * (hg + 0.00016)[:, None]], axis=1)
    Rr = np.stack([np.full(ndf, 0.00036), rt, rt * 0.12], axis=1)
    cc = core * (1 - np.clip((outer - 0.30) / 0.25, 0, 1))[:, None] + disc * np.clip((outer - 0.30) / 0.25, 0, 1)[:, None]
    Cc = np.stack([cc * 0.80, cc * 1.06, np.broadcast_to(core * 0.55, cc.shape)], axis=1)
    part.add(*tubes(Pp, Rr, Cc, sides=5, cap_end=False))
    # chén lá bắc
    hcup = rd * 0.50 + 0.0016
    cp = np.array([[0.0011, -hcup], [rd * 0.50, -hcup * 0.86], [rd * 0.86, -hcup * 0.38], [rd * 1.04, hd * 0.42]])
    part.add(*lathe(O, d, cp[None], 24, lambda p_, t_: np.broadcast_to(s2l(STEM_COL) * 0.80, p_.shape + (3,))))
    nb = int(rng.integers(12, 17))
    green = s2l([84, 132, 66])
    for row in range(2):
        ang = (np.arange(nb) + 0.5 * row) * 2 * np.pi / nb + rng.normal(0, 0.05, nb)
        rad = np.cos(ang)[:, None] * a1 + np.sin(ang)[:, None] * a2
        beta = np.radians(rng.uniform(30, 46, nb) + 10 * row)
        O_b = O + rad * (rd * 0.14) + d * (-hcup * (1.0 - 0.06 * row))
        F_b = rad * np.cos(beta)[:, None] + d * np.sin(beta)[:, None]
        Lb = np.sqrt(rd ** 2 + (hcup + hd * 0.4) ** 2) * rng.uniform(0.96, 1.06, nb) * (1.0 - 0.16 * row)
        Wb = rng.uniform(0.0018, 0.0028, nb)

        def bract_col(S, Qq, row=row):
            g = green * np.exp(rng.normal(0, 0.05, S.shape + (1,)))
            return g * (0.80 + 0.30 * S[..., None]) * (1 + 0.14 * Qq[..., None] ** 2) * (1 - 0.18 * np.exp(-(Qq / 0.16) ** 2)[..., None]) * (1 - 0.22 * row * S[..., None])
        part.add(*straps(O_b, F_b, np.broadcast_to(-d, O_b.shape), Lb, Wb, prof_lanceolate, rng.uniform(0.25, 0.5, nb),
                         -Lb * rng.uniform(0.10, 0.22, nb), lambda q: 0 * q, 7, 5, bract_col))


def add_bud(part, O, D, size, sp, rng):
    """Nụ: bầu dục xanh (lá đài khép), đầu hé màu cánh, lá bắc ôm."""
    P = SP[sp]
    t = np.linspace(0, 1, 7)
    prof = np.stack([size * 0.42 * np.sin(np.pi * t) ** 0.8, size * (t - 0.12)], -1)[None]
    tip = s2l(P['ray_tip'])

    def bcol(ph, tt):
        mix = np.clip((tt / size + 0.12 - 0.62) / 0.30, 0, 1)
        g = s2l(STEM_COL) * 0.9
        return g * (1 - mix[..., None]) + tip * 0.8 * mix[..., None]
    part.add(*lathe(O[None], D, prof, 12, bcol))
    a1, a2 = frame(unit(D)[None])
    ang = np.arange(6) * (np.pi / 3) + rng.uniform(0, 1)
    rad = np.cos(ang)[:, None] * a1 + np.sin(ang)[:, None] * a2
    d = unit(D)[None]
    Ob = O[None] + rad * (size * 0.12) + d * (-size * 0.14)
    Fb = rad * 0.22 + d * 0.975
    Lb = size * rng.uniform(0.80, 0.95, 6)
    part.add(*straps(Ob, Fb, np.broadcast_to(-d, Ob.shape), Lb, np.full(6, size * 0.34), prof_lanceolate, np.full(6, 0.55), -Lb * 0.10, lambda q: 0 * q, 6, 5,
                     lambda S, Qq: s2l([86, 134, 68]) * (0.82 + 0.26 * S[..., None]) * np.exp(rng.normal(0, 0.04, S.shape + (1,)))))


# ------------------------------------------------------------------ thân · lá · cụm
def dirv(lean, azi):
    """Đơn vị hướng nghiêng lean (rad) so với phương đứng, theo phương azi."""
    return unit(np.array([np.sin(lean) * np.cos(azi), np.sin(lean) * np.sin(azi), np.cos(lean)]))


def horiz(a):
    return np.array([np.cos(a), np.sin(a), 0.0])


def grow_path(base, d0, d1, h, k=14):
    """Đường thân cong mượt: hướng quay dần từ d0 (gốc) sang d1 (ngọn) theo độ dài h."""
    t = np.linspace(0, 1, k)
    d = unit(d0[None] * (1 - t)[:, None] + d1[None] * t[:, None])
    return base + (h / (k - 1)) * (np.cumsum(d, axis=0) - d[0]), d


def leaf_colour(S, Qq, rng, base_rgb=LEAF_COL):
    g = s2l(base_rgb) * np.exp(rng.normal(0, 0.05, S.shape + (1,)))
    return g * (0.80 + 0.34 * S[..., None]) * (1 + 0.13 * np.exp(-(Qq / 0.13) ** 2)[..., None]) * (1 - 0.10 * Qq[..., None] ** 2)


def add_stem(part, path, rng, sp, radius0=0.0016, n_leaf=None, t_leaf=(0.12, 0.66), azi=None):
    """Thân + lá dọc thân. Trả (đỉnh, tiếp tuyến ở đỉnh)."""
    P = SP[sp]
    k = len(path)
    t = np.linspace(0, 1, k)
    R = radius0 * (1 - 0.46 * t) ** 0.6
    col = s2l(STEM_COL)[None] * (0.86 + 0.28 * t)[:, None] * np.exp(rng.normal(0, 0.04, (k, 1)))     # gốc sẫm hơn, ngọn xanh non
    part.add(*tubes(path[None], R[None], col[None], sides=6))
    n_leaf = int(rng.integers(P['leaf_n'][0], P['leaf_n'][1] + 1)) if n_leaf is None else n_leaf
    azi = rng.uniform(0, 2 * np.pi) if azi is None else azi
    for i in range(n_leaf):
        tt = rng.uniform(*t_leaf)
        x = tt * (k - 1)
        j = int(min(k - 2, np.floor(x)))
        pos = path[j] * (1 - (x - j)) + path[j + 1] * (x - j)
        la = azi + (-1) ** i * rng.uniform(1.0, 2.3) + i * 0.6                      # lá so le
        up = rng.uniform(22, 58)
        F = horiz(la) * np.cos(np.radians(up)) + UP * np.sin(np.radians(up))
        L = rng.uniform(0.018, 0.046) * (1.30 - tt) * (1.25 if P['leaf'] == 'spatulate' else 1.0)
        W = L * {'spatulate': 0.44, 'lanceolate': 0.21}[P['leaf']]
        part.add(*straps(pos[None], F[None], UP[None], np.array([L]), np.array([W]), LEAF_PROF[P['leaf']], np.array([rng.uniform(0.2, 0.45)]),
                         np.array([-L * rng.uniform(0.12, 0.38)]), (lambda q: 0 * q), 9, 5, lambda S, Qq: leaf_colour(S, Qq, rng)))
    return path[-1], unit((path[-1] - path[-2])[None])[0]


def build_clump(sp, var):
    """Một cụm hoa: nhiều thân từ gốc (thân cao nhất giữa), nhánh trên ngọn mang hoa/nụ, lá gốc. Trả V, Q, C + số liệu."""
    P = SP[sp]
    rng = np.random.default_rng(7919 * SPECIES.index(sp) + 101 * var + 7)
    part = Part()
    n_st = int(rng.integers(P['stems'][0], P['stems'][1] + 1))
    hs = np.sort(rng.uniform(*P['h'], n_st))[::-1] * (0.98, 1.0, 0.94)[var]
    azis = rng.uniform(0, 2 * np.pi) + np.arange(n_st) * (2 * np.pi / n_st) + rng.normal(0, 0.45, n_st)
    heads, buds = 0, 0
    for i in range(n_st):
        base = np.array([rng.normal(0, 0.022), rng.normal(0, 0.022), -0.003])
        h = hs[i]
        lean = np.radians(rng.uniform(3, 8) + (13 if h < 0.85 * hs[0] else 0) + 4.0 * i / n_st)      # thân thấp/ngoài nghiêng ra hơn
        path, _ = grow_path(base, dirv(lean * 0.4, azis[i]), dirv(lean, azis[i] + rng.normal(0, 0.22)), h)
        tip, tan = add_stem(part, path, rng, sp, radius0=0.0016, azi=azis[i])
        out = unit((np.array([tip[0], tip[1], 0.0]) + 0.02 * horiz(azis[i]))[None])[0]
        tilt = np.radians(rng.uniform(*P['tilt']))
        D = unit((UP + out * np.tan(tilt) + tan * 0.15)[None])[0]
        add_head(part, tip + D * 0.0012, D, rng.uniform(*P['head']) / 2, sp, rng, reflex=rng.uniform(0.0, 0.25))
        heads += 1
        nb = int(rng.integers(P['branches'][0], P['branches'][1] + 1)) if i < max(2, n_st - 1) else 0
        for _ in range(nb):
            tt = rng.uniform(0.50, 0.78)
            x = tt * (len(path) - 1)
            j = int(min(len(path) - 2, np.floor(x)))
            origin = path[j] * (1 - (x - j)) + path[j + 1] * (x - j)
            side = azis[i] + rng.choice([-1.0, 1.0]) * rng.uniform(0.9, 2.1)
            d0 = unit(unit((path[j + 1] - path[j - 1])[None])[0] + horiz(side) * rng.uniform(0.55, 0.95))
            d1 = unit(UP + horiz(side) * np.tan(np.radians(rng.uniform(10, 32))))
            bp, _ = grow_path(origin, d0, d1, h * (1 - tt) * rng.uniform(0.70, 1.00), k=10)
            tipb, tanb = add_stem(part, bp, rng, sp, radius0=0.00105, n_leaf=int(rng.integers(0, 3)), t_leaf=(0.1, 0.45), azi=side)
            Db = unit((UP + horiz(side) * np.tan(np.radians(rng.uniform(12, 40))) + tanb * 0.1)[None])[0]
            if rng.random() < 0.72:
                add_head(part, tipb + Db * 0.0012, Db, rng.uniform(*P['head']) / 2 * rng.uniform(0.62, 0.86), sp, rng, reflex=rng.uniform(0.0, 0.5))
                heads += 1
            else:
                add_bud(part, tipb + Db * 0.001, Db, rng.uniform(0.006, 0.009), sp, rng)
                buds += 1
        if rng.random() < 0.35:                                                  # nụ bên trên thân
            add_bud(part, tip + D * 0.004 + horiz(azis[i]) * 0.012, unit((UP * 0.6 + horiz(azis[i]))[None])[0], rng.uniform(0.005, 0.008), sp, rng)
            buds += 1
    for i in range(int(rng.integers(3, 6))):                                     # lá gốc toả sát đất
        la = rng.uniform(0, 2 * np.pi)
        up = rng.uniform(24, 58)
        F = horiz(la) * np.cos(np.radians(up)) + UP * np.sin(np.radians(up))
        L = rng.uniform(0.035, 0.070)
        W = L * {'spatulate': 0.40, 'lanceolate': 0.20}[P['leaf']]
        part.add(*straps(np.array([[0, 0, 0.003]]), F[None], UP[None], np.array([L]), np.array([W]), LEAF_PROF[P['leaf']], np.array([rng.uniform(0.25, 0.5)]),
                         np.array([-L * rng.uniform(0.10, 0.30)]), (lambda q: 0 * q), 9, 5, lambda S, Qq: leaf_colour(S, Qq, rng)))
    V, Q, C = part.arrays()
    r = np.hypot(V[:, 0], V[:, 1])
    sxy = min(1.0, 0.185 / (r.max() + 1e-9))                                   # giữ trong khung: ngang ≤ 0,37 m (ô top 0,40)
    sz = min(1.0, 0.432 / (V[:, 2].max() + 1e-9))                               # cao ≤ 0,432 m (chừa ≥ 8 px phía trên ô side)
    V = V * np.array([sxy, sxy, sz])
    return V, Q, C, dict(stems=n_st, heads=heads, buds=buds, verts=int(len(V)), quads=int(len(Q)),
                        height_m=round(float(V[:, 2].max()), 4), radius_m=round(float(np.hypot(V[:, 0], V[:, 1]).max()), 4), scale_xy=round(float(sxy), 4), scale_z=round(float(sz), 4))


# ------------------------------------------------------------------ Blender: lưới / vật liệu
def make_mesh(name, V, Q, C, mat):
    me = bpy.data.meshes.new(name)
    me.vertices.add(len(V))
    me.vertices.foreach_set('co', np.ascontiguousarray(V, np.float32).ravel())
    nl = Q.size
    me.loops.add(nl)
    me.loops.foreach_set('vertex_index', np.ascontiguousarray(Q, np.int32).ravel())
    me.polygons.add(len(Q))
    me.polygons.foreach_set('loop_start', np.arange(0, nl, Q.shape[1], dtype=np.int32))
    me.polygons.foreach_set('loop_total', np.full(len(Q), Q.shape[1], np.int32))
    me.update(calc_edges=True)
    me.shade_smooth()
    at = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
    at.data.foreach_set('color', np.ascontiguousarray(np.concatenate([C, np.ones((len(C), 1))], 1), np.float32).ravel())
    me.materials.append(mat)
    return me


def fresh_mat(name):
    m = bpy.data.materials.new(name)
    nt = m.node_tree
    for nd in list(nt.nodes):
        if nd.type == 'BSDF_PRINCIPLED':
            nt.nodes.remove(nd)
    return m, nt, next(n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL')


def mix_sockets(m):
    ins = [i for i in m.inputs if i.name == 'A' and i.bl_idname == 'NodeSocketColor'][0]
    inb = [i for i in m.inputs if i.name == 'B' and i.bl_idname == 'NodeSocketColor'][0]
    return ins, inb, [o for o in m.outputs if o.name == 'Result' and o.bl_idname == 'NodeSocketColor'][0]


def mat_source(name):
    """Vật liệu nguồn cho render: Principled(Col) + Translucent (cánh mỏng xuyên sáng)."""
    m, nt, out = fresh_mat(name)
    a = nt.nodes.new('ShaderNodeAttribute')
    a.attribute_name = 'Col'
    b = nt.nodes.new('ShaderNodeBsdfPrincipled')
    b.inputs['Roughness'].default_value = 0.52
    b.inputs['Specular IOR Level'].default_value = 0.35
    nt.links.new(a.outputs['Color'], b.inputs['Base Color'])
    tr = nt.nodes.new('ShaderNodeBsdfTranslucent')
    g = nt.nodes.new('ShaderNodeGamma')
    g.inputs['Gamma'].default_value = 1 / 1.06
    nt.links.new(a.outputs['Color'], g.inputs['Color'])
    mx = nt.nodes.new('ShaderNodeMix')
    mx.data_type, mx.blend_type = 'RGBA', 'MULTIPLY'
    mx.inputs['Factor'].default_value = 1.0
    ia, ib, res = mix_sockets(mx)
    nt.links.new(g.outputs['Color'], ia)
    ib.default_value = (1.08, 1.08, 1.02, 1)
    nt.links.new(res, tr.inputs['Color'])
    mix = nt.nodes.new('ShaderNodeMixShader')
    mix.inputs['Fac'].default_value = 0.30
    nt.links.new(b.outputs[0], mix.inputs[1])
    nt.links.new(tr.outputs[0], mix.inputs[2])
    nt.links.new(mix.outputs[0], out.inputs['Surface'])
    return m


def setup_device(device):
    scn = bpy.context.scene
    scn.render.engine = 'CYCLES'
    used = 'CPU'
    if device == 'GPU':
        for kind in ('OPTIX', 'CUDA'):
            try:
                prefs = bpy.context.preferences.addons['cycles'].preferences
                prefs.compute_device_type = kind
                prefs.get_devices()
                cnt = 0
                for d in prefs.devices:
                    d.use = (d.type == kind)
                    cnt += int(d.use)
                if cnt:
                    scn.cycles.device = 'GPU'
                    used = kind
                    break
            except Exception as e:
                log('GPU', kind, 'không dùng được:', e)
    if used == 'CPU':
        scn.cycles.device = 'CPU'
        scn.render.threads_mode = 'FIXED'
        scn.render.threads = min(12, os.cpu_count() or 4)
    return used


def setup_world(scn):
    """Nắng ấm 45° + trời vật lý mát — cùng ban ngày với tile cỏ; không đổi hướng giữa các ô."""
    w = bpy.data.worlds.new('flower_sky')
    nt, bg = w.node_tree, w.node_tree.nodes['Background']
    sky = nt.nodes.new('ShaderNodeTexSky')
    sky.sky_type = 'MULTIPLE_SCATTERING'
    sky.sun_disc = False
    sky.sun_elevation = math.radians(SUN['elev'])
    sky.sun_rotation = math.radians(90.0 - SUN['azi'])
    sky.altitude, sky.air_density, sky.aerosol_density, sky.ozone_density = 0.0, 1.0, 0.5, 1.0
    nt.links.new(sky.outputs[0], bg.inputs['Color'])
    bg.inputs['Strength'].default_value = SKY_STRENGTH
    scn.world = w
    ld = bpy.data.lights.new('FlowerSun', 'SUN')
    ld.energy = SUN['strength']
    ld.angle = math.radians(1.6)
    ld.color = SUN['color']
    sun = bpy.data.objects.new('FlowerSun', ld)
    a, e = math.radians(SUN['azi']), math.radians(SUN['elev'])
    sun.rotation_euler = (math.pi / 2 - e, 0.0, a - 1.5 * math.pi)
    scn.collection.objects.link(sun)
    return sun


# ------------------------------------------------------------------ render ô → atlas
COMPOSE_JS = r"""
import { createRequire } from 'node:module';
import path from 'node:path';
import fs from 'node:fs';
const [repo, specPath] = process.argv.slice(2);
const require = createRequire(path.join(repo, 'package.json'));
const sharp = require('sharp');
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const spec = JSON.parse(fs.readFileSync(specPath, 'utf8'));
const layers = [];
for (const t of spec.tiles) {
  let img = sharp(t.file);
  if (t.mid) img = sharp(await img.resize({ width: t.mid, height: t.mid, kernel: 'lanczos3' }).png().toBuffer());
  if (t.width) img = sharp(await img.resize({ width: t.width, height: t.height, kernel: t.kernel || 'lanczos3' }).png().toBuffer());
  layers.push({ input: await img.ensureAlpha().png().toBuffer(), left: t.left, top: t.top });
}
for (const l of spec.texts || []) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${l.w}" height="${l.h}"><text x="0" y="${Math.round(l.size * 0.86)}" font-family="Segoe UI, Arial, sans-serif" font-size="${l.size}" font-weight="600" fill="${l.color || '#ffffff'}">${esc(l.text)}</text></svg>`;
  layers.push({ input: Buffer.from(svg), left: l.left, top: l.top });
}
await sharp({ create: { width: spec.width, height: spec.height, channels: 4, background: spec.background || '#808080' } })
  .composite(layers).png({ compressionLevel: 9 }).toFile(spec.out);
console.log('COMPOSE_OK', spec.out);
"""


def node_run(js_text, js_name, *args):
    js = WORK / js_name
    js.write_text(js_text, encoding='utf-8')
    node = shutil.which('node.exe') or shutil.which('node') or 'node'
    res = subprocess.run([node, str(js), str(REPO), *[str(a) for a in args]], capture_output=True, text=True, encoding='utf-8', errors='replace')
    if res.returncode != 0:
        raise RuntimeError('node %s lỗi: %s %s' % (js_name, res.stdout[-2500:], res.stderr[-2500:]))
    return res.stdout


def compose(spec, tmp_name):
    (WORK / (tmp_name + '.json')).write_text(json.dumps(spec), encoding='utf-8')
    out = WORK / (tmp_name + '.png')
    spec['out'] = str(out)
    (WORK / (tmp_name + '.json')).write_text(json.dumps(spec), encoding='utf-8')
    node_run(COMPOSE_JS, 'hq_flora_compose.mjs', WORK / (tmp_name + '.json'))
    return out


def ortho_camera(scn, name, loc, rot, extent_x, w, h):
    cd = bpy.data.cameras.new(name)
    cd.type = 'ORTHO'
    cd.sensor_fit = 'HORIZONTAL'
    cd.ortho_scale = extent_x
    cd.clip_start, cd.clip_end = 0.05, 20.0
    cam = bpy.data.objects.new(name, cd)
    cam.location, cam.rotation_euler = loc, rot
    scn.collection.objects.link(cam)
    return cam


def render_rgba(scn, path, w, h, samples):
    """Render EXR float RGBA, film trong suốt (RGB nhân alpha) → mảng (h, w, 4) DÒNG TRÊN TRƯỚC, ánh sáng chuẩn (không tone map)."""
    r = scn.render
    r.resolution_x, r.resolution_y, r.resolution_percentage = w, h, 100
    r.pixel_aspect_x = r.pixel_aspect_y = 1.0
    r.film_transparent = True
    scn.cycles.samples = samples
    scn.cycles.use_denoising = True
    scn.cycles.max_bounces = 6
    scn.cycles.transparent_max_bounces = 16
    scn.view_settings.view_transform = 'Standard'
    scn.view_settings.look = 'None'
    scn.view_settings.exposure = 0.0
    r.image_settings.file_format = 'OPEN_EXR'
    r.image_settings.color_depth = '32'
    r.image_settings.color_mode = 'RGBA'
    r.filepath = str(path)
    t = time.time()
    bpy.ops.render.render(write_still=True)
    dt = time.time() - t
    img = bpy.data.images.load(str(path))
    arr = np.empty(w * h * img.channels, np.float32)
    img.pixels.foreach_get(arr)
    bpy.data.images.remove(img)
    return arr.reshape(h, w, 4)[::-1].astype(np.float64), dt


def render_png(scn, path, w, h, samples):
    """Render beauty (AgX, phơi sáng EXPOSURE) ra PNG."""
    r = scn.render
    r.resolution_x, r.resolution_y, r.resolution_percentage = w, h, 100
    r.pixel_aspect_x = r.pixel_aspect_y = 1.0
    r.film_transparent = False
    scn.cycles.samples = samples
    scn.cycles.use_denoising = True
    scn.cycles.max_bounces = 6
    scn.cycles.transparent_max_bounces = 16
    scn.view_settings.view_transform = 'AgX'
    scn.view_settings.look = 'None'
    scn.view_settings.exposure = EXPOSURE
    r.image_settings.file_format = 'PNG'
    r.image_settings.color_mode = 'RGB'
    r.image_settings.color_depth = '8'
    r.image_settings.compression = 45
    r.filepath = str(path)
    t = time.time()
    bpy.ops.render.render(write_still=True)
    return time.time() - t


def render_cells(scn, objs, samples):
    """Mỗi biến thể: ô NGANG (0,50 × 0,45 m) + ô ĐỨNG-BÚNG nhìn từ trên (0,40 × 0,40 m), siêu mẫu SUP×."""
    p_side = (CARD_H / SIDE_H) / SUP                       # cỡ pixel render = texel mảnh nhất / SUP (pixel vuông)
    p_top = (TOP_M / TOP_H) / SUP
    ws, hs = int(round(CARD_W / p_side)), SIDE_H * SUP
    wt, ht = int(round(TOP_W / p_top)), TOP_H * SUP
    cam_s = ortho_camera(scn, 'CellSide', (0.0, -2.0, CARD_H / 2), (math.radians(90), 0, 0), ws * p_side, ws, hs)
    cam_t = ortho_camera(scn, 'CellTop', (0.0, 0.0, 2.0), (0.0, 0.0, 0.0), wt * p_top, wt, ht)
    atlas = np.zeros((ATLAS_H, ATLAS_W, 4), np.float64)             # RGB linear (thẳng alpha) + alpha
    cells, times = {}, {}
    for c in range(N_COLS):
        sp, var = SPECIES[c // 3], c % 3
        x0, x1 = cell_x(c)
        for ob in objs:
            ob.hide_render = ob is not objs[c]
        for view, cam, W, H, r_thin, y0, y1 in (('side', cam_s, ws, hs, 5, 0, SIDE_H), ('top', cam_t, wt, ht, 4, TOP_Y, TOP_Y + TOP_H)):
            scn.camera = cam
            img, dt = render_rgba(scn, WORK / ('cell_%s_%d.exr' % (view, c)), W, H, samples)
            times['%s_%d' % (view, c)] = round(dt, 1)
            cover = img[..., 3] > 0.5
            thin = (cover & ~morph_open(cover, r_thin)).astype(np.float64)   # thân / cánh nhìn nghiêng / lá hẹp
            st = np.concatenate([img, thin[..., None]], axis=2)
            cell = resample_area(st, y1 - y0, x1 - x0)
            a = np.clip(cell[..., 3], 0, 1)
            rgb = cell[..., :3] / np.maximum(a, 1e-6)[..., None]
            alpha = np.where(cell[..., 4] >= THIN_FRAC, np.maximum(a, THIN_ALPHA), a)
            alpha[alpha < 0.04] = 0.0
            rgb[alpha <= 0] = 0.0
            atlas[y0:y1, x0:x1, :3] = rgb
            atlas[y0:y1, x0:x1, 3] = alpha
            cells[(view, c)] = dict(rgb=rgb.copy(), alpha=alpha.copy(), peak=float(img[..., :3].max()))
    for ob in objs:
        ob.hide_render = False
    return atlas, cells, times


def dilate_rgb(atlas, iters=DILATE_PX):
    """Nở màu ≥ `iters` px dưới pixel trong suốt, trong phạm vi từng ô (không tràn sang ô kề). Trả atlas RGB đã nở (sRGB)."""
    srgb = l2s(atlas[..., :3])
    known = atlas[..., 3] > 0
    out = srgb.copy()
    out[~known] = 0.0
    for c in range(N_COLS):
        x0, x1 = cell_x(c)
        for y0, y1 in ((0, SIDE_H), (TOP_Y, TOP_Y + TOP_H)):
            pad = 20
            col = np.zeros((y1 - y0 + 2 * pad, x1 - x0 + 2 * pad, 3))
            kn = np.zeros(col.shape[:2], bool)
            col[pad:-pad, pad:-pad], kn[pad:-pad, pad:-pad] = srgb[y0:y1, x0:x1], known[y0:y1, x0:x1]
            for _ in range(iters):
                acc = np.zeros_like(col)
                cnt = np.zeros(col.shape[:2])
                for dy in (-1, 0, 1):
                    for dx in (-1, 0, 1):
                        if dx or dy:
                            acc += np.roll(np.roll(col * kn[..., None], dy, 0), dx, 1)
                            cnt += np.roll(np.roll(kn.astype(float), dy, 0), dx, 1)
                fill = (~kn) & (cnt > 0)
                col[fill] = acc[fill] / cnt[fill][:, None]
                kn |= fill
            out[y0:y1, x0:x1] = col[pad:-pad, pad:-pad]
    return out


def dilation_check(atlas_d):
    """Mọi pixel alpha = 0 cách mép nội dung ≤ 8 px (trong cùng ô) phải đã có màu (không viền tối)."""
    bad = tot = 0
    for c in range(N_COLS):
        x0, x1 = cell_x(c)
        for y0, y1 in ((0, SIDE_H), (TOP_Y, TOP_Y + TOP_H)):
            a = atlas_d[y0:y1, x0:x1, 3] > 0
            near = shift_or(a, disc_offsets(8), False)
            chk = near & ~a
            tot += int(chk.sum())
            bad += int((chk & (atlas_d[y0:y1, x0:x1, :3].max(-1) == 0)).sum())
    return dict(pixels_checked=tot, without_colour=bad, ok_frac=round(1.0 - bad / max(tot, 1), 5))


# ------------------------------------------------------------------ GLB: card + atlas → đóng gói theo quy trình repo
PACK_JS = r"""
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';
const [repo, input, output, atlasPng, reportPath, unpackedPath, atlasOut] = process.argv.slice(2);
const require = createRequire(path.join(repo, 'package.json'));
const { NodeIO } = require('@gltf-transform/core');
const { KHRMeshQuantization, EXTMeshoptCompression, EXTTextureWebP } = require('@gltf-transform/extensions');
const { dedup, weld, reorder, quantize, dequantize, textureCompress } = require('@gltf-transform/functions');
const { MeshoptEncoder, MeshoptDecoder } = await import(pathToFileURL(require.resolve('meshoptimizer')).href);
const sharp = require('sharp');
await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready]);
const exts = [KHRMeshQuantization, EXTMeshoptCompression, EXTTextureWebP];
const deps = { 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder, sharp };
const io = new NodeIO().registerExtensions(exts).registerDependencies(deps);
const doc = await io.read(input);
// 1) atlas: đúng byte PNG do script Blender ghi (alpha thẳng, đã nở RGB) -> WebP nhúng
const pngBytes = fs.statSync(atlasPng).size;
const webp = await sharp(fs.readFileSync(atlasPng)).webp({ quality: 90, alphaQuality: 100, effort: 6, subsampling: '4:4:4' }).toBuffer();   // 4:4:4: giữ màu nét trên thân 1 px
for (const tex of doc.getRoot().listTextures()) tex.setImage(new Uint8Array(webp)).setMimeType('image/webp').setName('flora_flowers_atlas');
doc.createExtension(EXTTextureWebP).setRequired(true);
for (const m of doc.getRoot().listMaterials()) m.setName('flora_flower').setAlphaMode('MASK').setAlphaCutoff(0.45).setDoubleSided(true);
// 2) quantize NORMAL / TEXCOORD / COLOR; POSITION giữ float32 -> node identity, đơn vị mét (quy trình npc-gear của repo)
await doc.transform(dedup(), weld(), reorder({ encoder: MeshoptEncoder, target: 'size' }),
  quantize({ pattern: /^(NORMAL|TEXCOORD|COLOR)(_[0-9]+)?$/, quantizeNormal: 8, quantizeTexcoord: 12, quantizeColor: 8 }));
doc.createExtension(KHRMeshQuantization).setRequired(true);
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });
await io.write(output, doc);
// 3) giải mã lại file đã nén → bảng đối chiếu
const io2 = new NodeIO().registerExtensions(exts).registerDependencies(deps);
const doc2 = await io2.read(output);
const root = doc2.getRoot();
const CT = { 5120: 'byte', 5121: 'ubyte', 5122: 'short', 5123: 'ushort', 5125: 'uint', 5126: 'float' };
const MAXV = { byte: 127, ubyte: 255, short: 32767, ushort: 65535 };
const uniq = (at) => {
  const a = at.getArray(), n = at.getElementSize(), mx = MAXV[CT[at.getComponentType()]] || 1, nm = at.getNormalized();
  const rows = new Set();
  for (let i = 0; i < a.length; i += n) rows.add(Array.from(a.slice(i, i + n)).map((v) => +(nm ? v / mx : v).toFixed(4)).join(','));
  return [...rows].slice(0, 20);
};
const report = { file: output, bytes: fs.statSync(output).size, generator: root.getAsset().generator,
  extensionsUsed: root.listExtensionsUsed().map((e) => e.extensionName), extensionsRequired: root.listExtensionsRequired().map((e) => e.extensionName),
  sourcePngBytes: pngBytes, nodes: [], materials: [], textures: [] };
for (const node of root.listNodes()) {
  const mesh = node.getMesh();
  if (!mesh) continue;
  report.nodes.push({ name: node.getName(), translation: node.getTranslation(), rotation: node.getRotation(), scale: node.getScale(), mesh: mesh.getName(),
    primitives: mesh.listPrimitives().map((p) => { const idx = p.getIndices(); return { mode: p.getMode(), indices: idx ? idx.getCount() : null, tris: idx ? idx.getCount() / 3 : null,
      material: p.getMaterial() ? p.getMaterial().getName() : null,
      attributes: p.listSemantics().map((s) => { const at = p.getAttribute(s); return { semantic: s, type: at.getType(), component: CT[at.getComponentType()], normalized: at.getNormalized(),
        count: at.getCount(), min: at.getMin([]).map((v) => +v.toFixed(4)), max: at.getMax([]).map((v) => +v.toFixed(4)),
        unique: (s === 'COLOR_0' || s === 'TEXCOORD_0' || s === 'NORMAL') ? uniq(at) : undefined }; }) } }) });
}
for (const m of root.listMaterials()) report.materials.push({ name: m.getName(), alphaMode: m.getAlphaMode(), alphaCutoff: m.getAlphaCutoff(), doubleSided: m.getDoubleSided(),
  baseColorTexture: m.getBaseColorTexture() ? m.getBaseColorTexture().getName() : null, baseColorFactor: m.getBaseColorFactor() });
for (const t of root.listTextures()) {
  const img = t.getImage();
  const md = await sharp(Buffer.from(img)).metadata();
  const { data, info } = await sharp(Buffer.from(img)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  let op = 0, sol = 0;
  for (let i = 3; i < data.length; i += 4) { if (data[i] > 0) op++; if (data[i] === 255) sol++; }
  report.textures.push({ name: t.getName(), mimeType: t.getMimeType(), bytes: img.length, width: md.width, height: md.height, hasAlpha: md.hasAlpha,
    alpha_opaque_frac: +(sol / (info.width * info.height)).toFixed(5), alpha_nonzero_frac: +(op / (info.width * info.height)).toFixed(5) });
  fs.writeFileSync(atlasOut, await sharp(Buffer.from(img)).png().toBuffer());
}
// 4) bản giải nén (gỡ meshopt + quantize, WebP -> PNG) để nạp lại vào Blender kiểm tra vòng quay
try {
  const doc3 = await io2.read(output);
  await doc3.transform(dequantize(), textureCompress({ encoder: sharp, targetFormat: 'png' }));
  for (const e of doc3.getRoot().listExtensionsUsed()) if (e.extensionName === 'EXT_meshopt_compression') e.dispose();
  const io3 = new NodeIO().registerExtensions([KHRMeshQuantization, EXTTextureWebP]).registerDependencies({ sharp });
  await io3.write(unpackedPath, doc3);
  report.unpacked = unpackedPath;
} catch (e) { report.unpacked_error = String(e.message); }
fs.writeFileSync(reportPath, JSON.stringify(report, null, 1));
console.log('PACK_OK', output, report.bytes);
"""


def atlas_image(atlas8):
    """Ảnh atlas (sRGB, alpha thẳng) nạp vào Blender để exporter nối vật liệu — đặt colorspace TRƯỚC khi ghi pixel."""
    im = bpy.data.images.new('flora_flowers_atlas', ATLAS_W, ATLAS_H, alpha=True)
    im.colorspace_settings.name = 'sRGB'
    im.pixels.foreach_set((atlas8[::-1].astype(np.float32) / 255.0).ravel())
    im.pack()
    return im


def mat_card(img):
    """Vật liệu xuất: Principled + atlas; Alpha qua Math GREATER_THAN 0,45 → exporter ghi alphaMode MASK; hai mặt."""
    m = bpy.data.materials.new('flora_flower')
    nt = m.node_tree
    bsdf = nt.nodes['Principled BSDF']
    bsdf.inputs['Roughness'].default_value = 0.70
    bsdf.inputs['Metallic'].default_value = 0.0
    m.use_backface_culling = False
    tex = nt.nodes.new('ShaderNodeTexImage')
    tex.image = img
    tex.interpolation = 'Linear'
    nt.links.new(tex.outputs['Color'], bsdf.inputs['Base Color'])
    clip = nt.nodes.new('ShaderNodeMath')
    clip.operation = 'GREATER_THAN'
    clip.inputs[1].default_value = 0.45
    nt.links.new(tex.outputs['Alpha'], clip.inputs[0])
    nt.links.new(clip.outputs['Value'], bsdf.inputs['Alpha'])
    return m


def export_card(mat):
    """Node flora_card_flower: 2 quad đứng chéo + 1 quad nằm. UV = toạ độ cục bộ ô 0..1 (Blender v = 1 − v_gltf)."""
    x, h, t = CARD_W / 2, CARD_H, TOP_W / 2
    verts = [(-x, 0, 0), (x, 0, 0), (x, 0, h), (-x, 0, h),                 # quad 0°: mặt phẳng XZ, ảnh nhìn từ −Y (phải = +X)
             (0, -x, 0), (0, x, 0), (0, x, h), (0, -x, h),                 # quad 90°: mặt phẳng YZ, ảnh nhìn từ +X (phải = +Y)
             (-t, -t, TOP_Z), (t, -t, TOP_Z), (t, t, TOP_Z), (-t, t, TOP_Z)]   # quad nằm: ảnh nhìn từ trên (phải = +X, lên = +Y)
    me = bpy.data.meshes.new('flora_card_flower')
    me.from_pydata(verts, [], [(0, 1, 2, 3), (4, 5, 6, 7), (8, 9, 10, 11)])
    me.update()
    uvl = me.uv_layers.new(name='UVMap')
    uvq = [(0.0, 0.0), (1.0, 0.0), (1.0, 1.0), (0.0, 1.0)]
    for p in me.polygons:
        for k, li in enumerate(p.loop_indices):
            uvl.data[li].uv = uvq[k]
    col = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
    for i, v in enumerate(me.vertices):
        col.data[i].color = (1.0, TOP_Z / h, 0.0, 1.0) if i >= 8 else (0.0, v.co.z / h, 0.0, 1.0)     # R: 0 = side, 1 = top · G: tỉ lệ cao
    me.normals_split_custom_set([(0.0, 0.0, 1.0)] * len(me.loops))                                      # NORMAL = hướng lên (mọi quad)
    me.materials.append(mat)
    ob = bpy.data.objects.new('flora_card_flower', me)
    bpy.context.scene.collection.objects.link(ob)
    for o in bpy.context.view_layer.objects:
        o.select_set(False)
    ob.select_set(True)
    bpy.context.view_layer.objects.active = ob
    raw = WORK / 'flora-flowers-raw.glb'
    kwargs = dict(filepath=str(raw), export_format='GLB', use_selection=True, export_yup=True, export_apply=False,
                  export_texcoords=True, export_normals=True, export_tangents=False, export_materials='EXPORT', export_extras=True,
                  export_animations=False, export_cameras=False, export_lights=False, export_image_format='AUTO',
                  export_all_vertex_colors=False, export_vertex_color='ACTIVE')
    props = bpy.ops.export_scene.gltf.get_rna_type().properties.keys()
    bpy.ops.export_scene.gltf(**{k: v for k, v in kwargs.items() if k in props})
    return ob, raw


def pack_and_decode(raw, atlas_png):
    """Đóng gói (meshopt + quantize + WebP), giải mã lại, ghi bảng; chép kết quả ra GLB đích. Trả dict bảng."""
    report = WORK / 'flowers-decode.json'
    packed = WORK / 'flora-flowers-packed.glb'
    node_run(PACK_JS, 'hq_flora_pack.mjs', raw, packed, atlas_png, report, WORK / 'flora-flowers-unpacked.glb', WORK / 'flora-flowers-atlas-from-glb.png')
    dec = json.loads(report.read_text(encoding='utf-8'))
    shutil.copyfile(packed, GLB)
    return dec


def check_decode(dec):
    """Khoá hợp đồng GLB bằng assertion — sai là dừng, không im lặng trả asset hỏng."""
    n = dec['nodes'][0]
    p = n['primitives'][0]
    at = {a['semantic']: a for a in p['attributes']}
    assert len(dec['nodes']) == 1 and n['name'] == 'flora_card_flower', dec['nodes']
    assert set(at) == {'POSITION', 'NORMAL', 'TEXCOORD_0', 'COLOR_0'}, list(at)
    assert p['tris'] == 6, p['tris']
    assert n['translation'] == [0, 0, 0] and n['rotation'] == [0, 0, 0, 1] and n['scale'] == [1, 1, 1], (n['translation'], n['rotation'], n['scale'])
    assert at['POSITION']['min'] == [-0.25, 0.0, -0.25] and at['POSITION']['max'] == [0.25, 0.45, 0.25], (at['POSITION']['min'], at['POSITION']['max'])
    assert at['NORMAL']['unique'] == ['0,1,0'], at['NORMAL']['unique']
    assert set(at['COLOR_0']['unique']) == {'0,0,0,1', '0,1,0,1', '1,0.8,0,1'}, at['COLOR_0']['unique']
    assert set(at['TEXCOORD_0']['unique']) == {'0,0', '1,0', '1,1', '0,1'}, at['TEXCOORD_0']['unique']
    m = dec['materials'][0]
    assert m['name'] == 'flora_flower' and m['alphaMode'] == 'MASK' and m['alphaCutoff'] == 0.45 and m['doubleSided'] is True, m
    t = dec['textures'][0]
    assert t['name'] == 'flora_flowers_atlas' and t['mimeType'] == 'image/webp' and t['width'] == ATLAS_W and t['height'] == ATLAS_H and t['hasAlpha'], t
    assert set(dec['extensionsUsed']) <= {'KHR_mesh_quantization', 'EXT_meshopt_compression', 'EXT_texture_webp'}, dec['extensionsUsed']
    return True


# ------------------------------------------------------------------ bằng chứng: cảnh, camera, rải
def ground(scn):
    """Mặt cỏ cho render bằng chứng: tile albedo cỏ của cùng bộ (nếu có) lặp 3,2 m, không thì màu cỏ phẳng."""
    me = bpy.data.meshes.new('flower_ground')
    big = 2998.4                                                   # rộng tới chân trời: camera game không thấy dải đen dưới chân trời
    h_ = big / 2 - 1.6                                              # (mép rơi đúng lưới tile 3,2 m)
    me.from_pydata([(-h_, -h_, -0.002), (h_, -h_, -0.002), (h_, h_, -0.002), (-h_, h_, -0.002)], [], [(0, 1, 2, 3)])
    me.uv_layers.new(name='UVMap').data.foreach_set('uv', np.array([0, 0, 1, 0, 1, 1, 0, 1], np.float32))
    m = bpy.data.materials.new('flower_ground')
    nt = m.node_tree
    bsdf = nt.nodes['Principled BSDF']
    bsdf.inputs['Roughness'].default_value = 0.9
    used_tile = TURF_ALB.exists()
    if used_tile:
        img = bpy.data.images.load(str(TURF_ALB))
        tc, mp = nt.nodes.new('ShaderNodeTexCoord'), nt.nodes.new('ShaderNodeMapping')
        mp.inputs['Scale'].default_value = (big / 3.2, big / 3.2, 1.0)          # LẶP mỗi 3,2 m (bắt buộc có Mapping)
        tx = nt.nodes.new('ShaderNodeTexImage')
        tx.image = img
        nt.links.new(tc.outputs['UV'], mp.inputs['Vector'])
        nt.links.new(mp.outputs['Vector'], tx.inputs['Vector'])
        nt.links.new(tx.outputs['Color'], bsdf.inputs['Base Color'])
    else:
        bsdf.inputs['Base Color'].default_value = (*s2l([92, 120, 58]), 1)
    me.materials.append(m)
    ob = bpy.data.objects.new('flower_ground', me)
    scn.collection.objects.link(ob)
    return ob, used_tile


def persp(scn, name, loc, tgt, lens):
    cd = bpy.data.cameras.new(name)
    cd.lens, cd.sensor_fit, cd.sensor_width = lens, 'HORIZONTAL', 36.0
    cd.clip_start, cd.clip_end = 0.02, 400.0
    cam = bpy.data.objects.new(name, cd)
    cam.location = loc
    cam.rotation_euler = (Vector(tgt) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    scn.collection.objects.link(cam)
    return cam


HEROES = [(0, 0.00, 0.15), (3, 0.42, -0.02), (6, -0.40, 0.22)]          # 3 cụm gần camera macro: mỗi loài biến thể 0


def placements(seed=11, n=26):
    """Vị trí ~26 cá thể trước camera game (cách nhau ≥ 0,62 m), bắt đầu bằng 3 cụm hero."""
    rng = np.random.default_rng(seed)
    pl = list(HEROES)
    tries = 0
    while len(pl) < n and tries < 6000:
        tries += 1
        x, y = float(rng.uniform(-4.4, 4.4)), float(rng.uniform(-1.0, 7.2))
        if all(math.hypot(x - px, y - py) > 0.62 for _, px, py in pl):
            pl.append((int(rng.integers(0, 9)), x, y))
    out = []
    for c, x, y in pl:
        s = float(rng.uniform(0.86, 1.14))
        out.append(dict(c=c, loc=(x, y, 0.0), rot=(0.0, 0.0, float(rng.uniform(0, 2 * np.pi))),
                        scale=(s * float(rng.uniform(0.95, 1.05)), s * float(rng.uniform(0.95, 1.05)), s * float(rng.uniform(0.92, 1.08)))))
    return out


def place(src_list, pls):
    """Rải bản sao linked (dùng chung mesh) theo placements(); src_list = object hoặc mesh, đánh chỉ số theo biến thể."""
    out = []
    for i, p in enumerate(pls):
        src = src_list[p['c'] % len(src_list)]
        data = getattr(src, 'data', src)
        ob = bpy.data.objects.new('inst_%s_%02d' % (data.name, i), data)
        ob.location, ob.rotation_euler, ob.scale = p['loc'], p['rot'], p['scale']
        bpy.context.scene.collection.objects.link(ob)
        out.append(ob)
    return out


def card_emu_meshes(card, atlas_png):
    """Mô phỏng đúng shader engine cho render kiểm tra: TEXCOORD_0 là toạ độ CỤC BỘ của ô → atlas qua
    u = (c + u)/9 · v_side = v/4 · v_top = 0,5 + v/8, chọn theo COLOR_0.R. Ảnh = atlas giải mã từ GLB đã nén.
    Trả 9 mesh (mỗi biến thể một vật liệu với c = loài·3 + biến thể)."""
    img = bpy.data.images.load(str(atlas_png))
    out = []
    for c in range(N_COLS):
        me = card.data.copy()
        cname = me.color_attributes[0].name
        m = bpy.data.materials.new('card_emu_c%d' % c)
        nt = m.node_tree
        bsdf = nt.nodes['Principled BSDF']
        bsdf.inputs['Roughness'].default_value = 0.75
        bsdf.inputs['Specular IOR Level'].default_value = 0.2
        tc, sep = nt.nodes.new('ShaderNodeTexCoord'), nt.nodes.new('ShaderNodeSeparateXYZ')
        nt.links.new(tc.outputs['UV'], sep.inputs[0])
        at, sc = nt.nodes.new('ShaderNodeAttribute'), nt.nodes.new('ShaderNodeSeparateColor')
        at.attribute_name = cname
        nt.links.new(at.outputs['Color'], sc.inputs[0])

        def mth(op, *vals):
            n = nt.nodes.new('ShaderNodeMath')
            n.operation = op
            for k, v in enumerate(vals):
                if hasattr(v, 'is_output'):
                    nt.links.new(v, n.inputs[k])
                else:
                    n.inputs[k].default_value = v
            return n.outputs[0]
        # y hệt gCellUV() của engine: (org + 0.5 + luv·(sz − 1)) / cỡ atlas ; org.x = cột·sz.x ; org.y = 0 (side) | topY (top)
        cw = ATLAS_W / N_COLS
        u_at = mth('DIVIDE', mth('MULTIPLY_ADD', sep.outputs['X'], cw - 1.0, c * cw + 0.5), float(ATLAS_W))
        vloc = mth('SUBTRACT', 1.0, sep.outputs['Y'])                        # importer Blender: v_blender = 1 − v_gltf
        v_side = mth('DIVIDE', mth('MULTIPLY_ADD', vloc, SIDE_H - 1.0, 0.5), float(ATLAS_H))
        v_top = mth('DIVIDE', mth('MULTIPLY_ADD', vloc, TOP_H - 1.0, TOP_Y + 0.5), float(ATLAS_H))
        v_at = mth('MULTIPLY_ADD', sc.outputs['Red'], mth('SUBTRACT', v_top, v_side), v_side)   # R: 0 = side, 1 = top
        comb = nt.nodes.new('ShaderNodeCombineXYZ')
        nt.links.new(u_at, comb.inputs['X'])
        nt.links.new(mth('SUBTRACT', 1.0, v_at), comb.inputs['Y'])         # lấy mẫu theo UV Blender = (u, 1 − v_gltf)
        tx = nt.nodes.new('ShaderNodeTexImage')
        tx.image = img
        tx.interpolation = 'Linear'
        nt.links.new(comb.outputs[0], tx.inputs['Vector'])
        nt.links.new(tx.outputs['Color'], bsdf.inputs['Base Color'])
        tr = nt.nodes.new('ShaderNodeBsdfTransparent')
        mix = nt.nodes.new('ShaderNodeMixShader')
        nt.links.new(mth('GREATER_THAN', tx.outputs['Alpha'], 0.45), mix.inputs['Fac'])     # alphaCutoff 0,45
        nt.links.new(tr.outputs[0], mix.inputs[1])
        nt.links.new(bsdf.outputs[0], mix.inputs[2])
        nt.links.new(mix.outputs[0], nt.nodes['Material Output'].inputs['Surface'])
        me.materials.clear()
        me.materials.append(m)
        out.append(me)
    return out


VIEWS = [('game', (0.0, -10.0, 4.66), (0.0, 0.9, 0.0), 35.0, 'GAME CAMERA - 10 m back, 4.66 m up, 25 deg down'),
         ('close', (1.55, -2.35, 1.30), (0.18, 0.30, 0.26), 50.0, 'CLOSE - 2.5 m'),
         ('macro', (0.50, -0.62, 0.56), (0.02, 0.12, 0.32), 60.0, 'MACRO - 0.6 m')]


def evidence_sheet(scn, tag, src_list, samples, kind):
    """4 khung trên nền cỏ: camera game · gần · macro · (kind '3d': dãy 9 biến thể nhìn chính diện | kind 'card': nhìn thẳng xuống 3 card hero).
    src_list: object gốc (3D) hoặc 9 mesh card — rải bản sao linked theo cùng placements() để 3D và card so được với nhau."""
    PW, PH, files, times = 960, 540, [], {}
    inst = place(src_list, placements())
    for name, loc, tgt, lens, _ in VIEWS:
        scn.camera = persp(scn, 'cam_%s_%s' % (tag, name), loc, tgt, lens)
        f = WORK / ('%s_%s.png' % (tag, name))
        times[name] = round(render_png(scn, f, PW, PH, samples), 1)
        files.append(str(f))
    if kind == '3d':
        for ob in inst:
            ob.hide_render = True
        cd = bpy.data.cameras.new('cam_lineup')
        cd.type, cd.sensor_fit, cd.ortho_scale = 'ORTHO', 'HORIZONTAL', 3.95
        cam = bpy.data.objects.new('cam_lineup', cd)
        cam.location, cam.rotation_euler = (0.0, -3.0, 0.225), (math.radians(90), 0, 0)
        scn.collection.objects.link(cam)
        keep = [(ob, ob.location[:]) for ob in src_list]
        for c, ob in enumerate(src_list):
            ob.location, ob.hide_render = ((c - 4) * 0.43, 0.0, 0.0), False
        label4 = 'LINE-UP - 9 variants (species x v0 v1 v2), ortho front'
    else:
        for ob in inst[3:]:
            ob.hide_render = True                                      # chỉ giữ 3 card hero (mỗi loài 1)
        cd = bpy.data.cameras.new('cam_topdown')
        cd.type, cd.sensor_fit, cd.ortho_scale = 'ORTHO', 'HORIZONTAL', 1.90
        cam = bpy.data.objects.new('cam_topdown', cd)
        cam.location, cam.rotation_euler = (0.0, 0.10, 1.3), (0.0, 0.0, 0.0)
        scn.collection.objects.link(cam)
        keep = []
        label4 = 'CARDS (decoded GLB + engine gCellUV emulated) - top-down ortho, 3 hero cards'
    scn.camera = cam
    f = WORK / ('%s_%s.png' % (tag, 'lineup' if kind == '3d' else 'topdown'))
    times['panel4'] = round(render_png(scn, f, 1440, 540, samples), 1)
    files.append(str(f))
    for ob, loc in keep:
        ob.location = loc
    for ob in inst:
        ob.hide_render = True
    labels = [v[4] for v in VIEWS] + [label4]
    spec = dict(width=PW * 2, height=PH * 2, background='#404040',
                tiles=[dict(file=files[i], left=(i % 2) * PW, top=(i // 2) * PH, width=PW, height=PH) for i in range(4)],
                texts=[dict(text=txt, left=(i % 2) * PW + 10, top=(i // 2) * PH + 6, w=PW - 20, h=30, size=17) for i, txt in enumerate(labels)])
    return compose(spec, tag + '_sheet'), times


def run_look(target, out_dir, views, modes, res, samples, prefix, gpu):
    ns = runpy.run_path(str(SKILL / 'blender_look.py'))
    fn = ns['look']
    if gpu:
        def patched(scene, want):
            scene.render.engine = 'CYCLES'
            scene.cycles.device = 'GPU'
            scene.cycles.samples = samples
            scene.cycles.use_denoising = True
            return 'CYCLES_GPU'
        fn.__globals__['_set_engine'] = patched
    return fn(target=target, out_dir=str(out_dir), views=views, modes=modes, res=res, engine='cycles', samples=samples, prefix=prefix, game_distance=2.5)


def contact_sheets(atlas8, tag):
    """Ảnh bằng chứng atlas: tổng quan (×2) + 3 tờ chi tiết theo loài (×4, nearest = đúng texel) trên nền xám giữa."""
    side, top = atlas8[0:SIDE_H], atlas8[TOP_Y:TOP_Y + TOP_H]
    write_png(WORK / 'atlas_side.png', side)
    write_png(WORK / 'atlas_top.png', top)
    files = {}
    spec = dict(width=ATLAS_W * 2, height=512 + 256 + 118, background='#808080',
                tiles=[dict(file=str(WORK / 'atlas_side.png'), left=0, top=40, width=ATLAS_W * 2, height=512),
                       dict(file=str(WORK / 'atlas_top.png'), left=0, top=40 + 512 + 38, width=ATLAS_W * 2, height=256)],
                texts=[dict(text='flora_flowers_atlas 1152x640 - SIDE cells (row 0, 128x256 px) x2 on mid-grey - columns c = species*3 + variant', left=8, top=8, w=ATLAS_W * 2 - 16, h=30, size=17, color='#202020'),
                       dict(text='TOP cells (y = 512, 128x128 px) x2', left=8, top=40 + 512 + 6, w=ATLAS_W * 2 - 16, h=30, size=17, color='#202020')])
    files['contact'] = compose(spec, 'contact_overview')
    for s_, sp in enumerate(SPECIES):
        x0, x1 = cell_x(3 * s_)[0], cell_x(3 * s_ + 2)[1]
        w = x1 - x0
        write_png(WORK / ('cs_side_%d.png' % s_), atlas8[0:SIDE_H, x0:x1])
        write_png(WORK / ('cs_top_%d.png' % s_), atlas8[TOP_Y:TOP_Y + TOP_H, x0:x1])
        k = 4
        spec = dict(width=w * k, height=SIDE_H * k + TOP_H * k + 132, background='#808080',
                    tiles=[dict(file=str(WORK / ('cs_side_%d.png' % s_)), left=0, top=66, width=w * k, height=SIDE_H * k, kernel='nearest'),
                           dict(file=str(WORK / ('cs_top_%d.png' % s_)), left=0, top=66 + SIDE_H * k + 36, width=w * k, height=TOP_H * k, kernel='nearest')],
                    texts=[dict(text='%s - SIDE cells v0 v1 v2 (x4 nearest, cell-local uv: u right, v top->bottom)' % sp, left=8, top=34, w=w * k - 16, h=30, size=17, color='#202020'),
                           dict(text='%s - TOP cells v0 v1 v2 (x4 nearest)' % sp, left=8, top=66 + SIDE_H * k + 2, w=w * k - 16, h=30, size=17, color='#202020')])
        files[sp] = compose(spec, 'contact_%d' % s_)
    return files


def cell_stats(atlas, cells):
    out = {}
    for (view, c), d in cells.items():
        a = d['alpha']
        x0, x1 = cell_x(c)
        w = x1 - x0
        ys, xs = np.where(a > 0)
        out['%s_%d' % (view, c)] = dict(cell_px=[int(w), int(a.shape[0])], opaque_frac=round(float((a >= 0.5).mean()), 4),
                                        content_px=round(float(a.sum()), 1), peak_linear=round(d['peak'], 3),
                                        bbox_margin_px=dict(left=int(xs.min()) if len(xs) else None, right=int(w - 1 - xs.max()) if len(xs) else None,
                                                            top=int(ys.min()) if len(ys) else None))
    return out


# ------------------------------------------------------------------ chính
def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scn = bpy.context.scene
    scn.unit_settings.system = 'METRIC'
    scn.unit_settings.scale_length = 1.0
    scn.render.use_persistent_data = True
    dev = setup_device(A.device)
    samples = 24 if A.quick else 128
    log('thiết bị %s · SUPERsamp %d · samples %d' % (dev, SUP, samples))
    setup_world(scn)
    mat = mat_source('flower_src')
    col3d = bpy.data.collections.new('Flowers3D')
    scn.collection.children.link(col3d)
    objs, info = [], {}
    t = time.time()
    for c in range(N_COLS):
        sp, var = SPECIES[c // 3], c % 3
        V, Q, C, inf = build_clump(sp, var)
        ob = bpy.data.objects.new('flower_%s_%d' % (sp, var), make_mesh('flower_%s_%d' % (sp, var), V, Q, C, mat))
        col3d.objects.link(ob)
        objs.append(ob)
        info[ob.name] = inf
    log('dựng 9 cụm %.1fs ·' % (time.time() - t), {k: (v['stems'], v['heads'], v['height_m']) for k, v in info.items()})

    atlas, cells, times = render_cells(scn, objs, samples)
    log('render 18 ô (s):', times)
    peak = max(d['peak'] for d in cells.values())
    op = atlas[..., 3] > 0
    clip = float((atlas[..., :3][op] >= 0.998).mean())
    cstats = cell_stats(atlas, cells)
    log('peak linear %.3f · tỉ lệ kênh ≥ 0,998 ở pixel có nội dung: %.5f' % (peak, clip))

    atlas_d = dilate_rgb(atlas)                                       # RGB đã nở (sRGB 0..1), alpha giữ nguyên
    chk = dilation_check(np.concatenate([atlas_d, atlas[..., 3:4]], axis=2))
    atlas8 = np.clip(np.round(np.concatenate([atlas_d, atlas[..., 3:4]], axis=2) * 255), 0, 255).astype(np.uint8)
    atlas_png = OUT / 'flora_flowers_atlas.png'
    alb_bytes = write_png(atlas_png, atlas8)
    log('atlas PNG %d byte · nở RGB: %s' % (alb_bytes, chk))

    card_ob, raw = export_card(mat_card(atlas_image(atlas8)))
    dec = pack_and_decode(raw, atlas_png)
    check_decode(dec)
    log('GLB %d byte · %s' % (dec['bytes'], json.dumps(dec['textures'])))
    bpy.data.objects.remove(card_ob, do_unlink=True)

    gnd, used_tile = ground(scn)
    for ob in objs:
        ob.hide_render = True                                           # bản gốc ở tâm: chỉ dùng làm dữ liệu lưới
    sheet3d, t3 = evidence_sheet(scn, 'clumps3d', objs, samples, '3d')
    log('render bằng chứng 3D (s):', t3)

    unpacked = Path(dec['unpacked']) if dec.get('unpacked') else None
    src_glb = unpacked or raw
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(src_glb))
    imported = [o for o in bpy.data.objects if o not in before and o.type == 'MESH']
    assert len(imported) == 1, [o.name for o in imported]
    card = imported[0]
    for ob in objs:
        ob.hide_render = True
    card.hide_render = True
    sheetcard, tc = evidence_sheet(scn, 'cards', card_emu_meshes(card, WORK / 'flora-flowers-atlas-from-glb.png'), samples, 'card')
    log('render bằng chứng CARD từ GLB %s (s):' % ('đã nén → giải mã' if unpacked else 'THÔ (chưa nén)'), tc)

    look_note = ''
    if not A.no_look and not A.quick:
        try:
            tgt = objs[7]
            tgt.hide_render = False
            run_look(tgt.name, OUT / 'look', 'front,three_quarter,top,game', 'textured,clay,silhouette', 420, 32, 'flower', dev != 'CPU')
            tgt.hide_render = True
        except Exception as e:
            look_note = repr(e)
            log('look lỗi:', look_note)
        try:
            audit = runpy.run_path(str(SKILL / 'blender_audit.py'))['audit']
            a1 = audit(target='Flowers3D', quiet=True)
            a2 = audit(target=card.name, quiet=True)
            (OUT / 'flowers-audit.json').write_text(json.dumps(dict(clumps3d_bake_only=a1, exported_card=a2), ensure_ascii=False, indent=1, default=list), encoding='utf-8')
            log('audit: cụm 3D ERROR=%d WARN=%d (nguồn bake, không xuất) · card xuất ERROR=%d WARN=%d' % (a1['counts'].get('ERROR', 0), a1['counts'].get('WARN', 0), a2['counts'].get('ERROR', 0), a2['counts'].get('WARN', 0)))
        except Exception as e:
            log('audit lỗi:', repr(e))

    sheets = contact_sheets(atlas8, 'contact')
    rd = OUT / ('round-%d' % A.round if A.round else 'final')
    rd.mkdir(parents=True, exist_ok=True)
    final = {}
    for key, f in (('contact', 'flowers-contact-sheet.png'), ('sheet3d', 'flowers-3d-game-camera.png'), ('sheetcard', 'flowers-cards-roundtrip.png')):
        shutil.copyfile({'contact': sheets['contact'], 'sheet3d': sheet3d, 'sheetcard': sheetcard}[key], OUT / f)
        shutil.copyfile({'contact': sheets['contact'], 'sheet3d': sheet3d, 'sheetcard': sheetcard}[key], rd / f)
        final[key] = str(OUT / f)
    for sp in SPECIES:
        f = 'flowers-contact-%s.png' % sp
        shutil.copyfile(sheets[sp], OUT / f)
        shutil.copyfile(sheets[sp], rd / f)
        final[sp] = str(OUT / f)
    shutil.copyfile(WORK / 'flora-flowers-atlas-from-glb.png', OUT / 'flora-flowers-atlas-decoded-from-glb.png')
    stats = dict(round=A.round, device=dev, supersample=SUP, samples=samples, clumps=info, render_sec=dict(cells=times, evidence3d=t3, cards=tc),
                 atlas=dict(size=[ATLAS_W, ATLAS_H], cell_pitch_px=ATLAS_W / N_COLS, layout='side: row 0, 128x256; top: y 512, 128x128; 9 columns c = species*3 + variant (= engine FLOWER_ATLAS)',
                            u_formula='engine gCellUV: (org + 0.5 + luv*(sz-1)) / atlas ; org.x = c*128 ; org.y = 0 (side) | 512 (top)',
                            peak_linear=round(peak, 4), clipped_frac=round(clip, 6), cells=cstats, dilation=chk, png_bytes=alb_bytes),
                 glb=dec, card=dict(node='flora_card_flower', upright_quads=[[CARD_W, CARD_H], [CARD_W, CARD_H]], flat_quad=[TOP_W, TOP_M], flat_z=TOP_Z,
                                    color0='(R: 0 side / 1 top, G: height/0.45, B 0, A 1)', material='flora_flower MASK 0.45 doubleSided'),
                 ground_uses_turf_tile=used_tile, card_render_source=('packed->unpacked' if unpacked else 'raw'), look_error=look_note, files=final)
    (rd / 'stats.json').write_text(json.dumps(stats, indent=1), encoding='utf-8')
    (OUT / 'flowers-stats.json').write_text(json.dumps(stats, indent=1), encoding='utf-8')
    log('FLOWERS_DONE', str(GLB), str(OUT), 'tổng %.1fs' % (time.time() - T0))


if __name__ == '__main__':
    try:
        main()
    except Exception:
        import traceback
        traceback.print_exc()
        sys.exit(1)
