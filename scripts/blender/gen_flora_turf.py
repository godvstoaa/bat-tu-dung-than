# -*- coding: utf-8 -*-
# ============================================================================
#  HUYEN_QUAN · FLORA TURF TILE — tile cỏ liền mép nhìn thẳng từ trên (Blender 5.2 · Cycles)
#  Việc «Cỏ giống thật» (FEEDBACK_LOG 25/11/2026) — lớp nền đất chỗ có cỏ cho Three.js r170.
#
#  Kích thước 3,2 × 3,2 m dựng THẬT: đất mùn nâu sẫm + rác/thatch nằm trên đất + ~200.000
#  lá cỏ mảnh (dải thon 6–8 mm, 6 đoạn/7 hàng dọc cho đường cong mượt, gân giữa kênh chữ V), cỏ ba lá,
#  má lu, cục đất, sỏi vụn. Phân bố THEO CỤM bằng nhiễu tuần hoàn 0,4–1,2 m (mật độ · cao · màu).
#  Liền mép: mọi nhiễu tuần hoàn theo chu kỳ 3,2 m + ô tâm + 8 bản sao linked quanh nó (3×3) nên
#  lá vươn qua mép tiếp tục ở mép đối diện; máy quay chỉ thấy ô tâm.
#
#  Render (Cycles, ortho thẳng xuống, ortho_scale = 3,2, 2048²):
#    base  = Emission(Col)                        → màu nền thật của bề mặt nhìn thấy
#    ao    = node AO (quét tia thật) giới hạn 3 cm = AO vi mô: chỉ khe/gốc lá tối, mặt trên tán giữ màu
#    z     = Emission(Position.z)                 → độ cao (0 = mặt đất, 1 = ngọn cao nhất)
#    id    = Emission(màu object)                 → thống kê diện tích phủ (chẩn đoán)
#    albedo = base × (0,55 + 0,45·AO) × hệ số kênh (tự giải để mean sRGB = (92, 120, 58); bảng màu đã nướng
#              sẵn nên hệ số ≈ 1,00 — là phép kiểm tra bảng màu và mean đích còn khớp nhau)
#
#  Chạy (headless):
#    C:/tools/blender/blender-5.2.4-windows-x64/blender.exe -b --factory-startup
#      --python scripts/blender/gen_flora_turf.py -- [--res 2048] [--blades N] [--round N]
#      [--stage all|cover] [--device GPU|CPU] [--quick] [--no-look] [--set key=value ...]
#  Ra: output/flora-char-2026-11-25/turf/  (turf-alb/height/ao/lit-2048.png, turf-tiled-2x2.png,
#      turf-preview-oblique.png, turf-stats.json, diag/**)
#  File tạm (EXR, helper node): %TEMP%/hq-flora-b2/turf/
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
T = 3.2                      # cạnh tile (m)
ROWS, STEPS = 7, 18          # 7 hàng dọc (6 đoạn) cho mượt ở 640 px/m; 18 bước tích phân đường cong
TARGET_SRGB = (92.0, 120.0, 58.0)
AO_LO, AO_HI = 0.55, 0.45
SKILL = Path('C:/Users/User/.claude/skills/aaa-web-game/scripts')

CFG = dict(
    blades=200000,           # lá cỏ xanh / tile. Spec ghi 10–15k nhưng đo thực tế chỉ phủ 17,8 % đất (diag/coverage-table.json)
                             # → ~13k lá/m² = mật độ cỏ thật; lấy 200k để thảm đọc là cỏ dày
    straw=0.08,              # tỉ lệ lá khô đứng
    thatch=7000,             # lá khô nằm
    leaves=330,              # lá rụng nằm
    clover=480,              # cây cỏ ba lá (cỏ dày che một phần → tăng để ~3 % diện tích nhìn thấy)
    plantain=70,             # má lu tán
    clods=560, pebbles=130,
    ao_samples=96, lit_samples=256,
    ao_dist=0.03,           # AO vi mô giới hạn 3 cm: chỉ tối ở khe/gốc lá, mặt trên tán giữ màu
    lit_exposure=0.8,       # EV cho ảnh beauty/preview (pass dữ liệu ghi EXR nên không ảnh hưởng)
    sun_strength=4.0, sky_strength=0.040, exposure=0.0,
    dm_a=0.16, dm_b=1.44, dm_p=0.85,   # hệ số mật độ theo cụm: dm_a (thưa) → dm_a+dm_b (dày)
)

# bảng màu sRGB 0–255 (cỏ thật: sẫm, bão hoà thấp)
LUSH = np.array([70, 106, 45], float)      # màu lá TRƯỚC AO vi mô (× 0,55 + 0,45·AO ≈ 0,83 → mean canopy = đích)
DRYG = np.array([120, 140, 68], float)
STRAW = np.array([[146, 130, 84], [130, 114, 72], [158, 142, 96], [118, 102, 62], [138, 120, 66]], float)
THATCH = np.array([[150, 128, 74], [124, 102, 58], [166, 144, 88], [104, 84, 48], [138, 112, 60], [112, 92, 54]], float)
LITTER = np.array([[120, 82, 48], [98, 66, 40], [140, 100, 56], [88, 60, 36], [132, 96, 50]], float)
SOIL_DARK, SOIL_MID, SOIL_CRUMB = (50, 39, 27), (76, 59, 41), (96, 76, 54)
CLASSES = ['soil', 'grass', 'straw', 'thatch', 'litter', 'clover', 'plantain', 'clods']
ID_COL = dict(soil=(0, 0, 1), grass=(1, 0, 0), straw=(1, 1, 0), thatch=(1, 0.5, 0), litter=(0.5, 0.25, 0),
              clover=(0, 1, 0), plantain=(0, 1, 1), clods=(1, 1, 1))


def parse_args():
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    p = argparse.ArgumentParser()
    p.add_argument('--out', default=None)
    p.add_argument('--work', default=None)
    p.add_argument('--res', type=int, default=2048)
    p.add_argument('--blades', type=int, default=0)
    p.add_argument('--seed', type=int, default=20261125)
    p.add_argument('--round', type=int, default=0)
    p.add_argument('--stage', default='all')
    p.add_argument('--device', default='GPU')
    p.add_argument('--quick', action='store_true')
    p.add_argument('--no-look', action='store_true')
    p.add_argument('--counts', default='14000,30000,50000,70000,90000,110000')
    p.add_argument('--set', action='append', default=[], dest='overrides')
    return p.parse_args(argv)


A = parse_args()
REPO = Path(__file__).resolve().parents[2]
OUT = Path(A.out) if A.out else REPO / 'output/flora-char-2026-11-25/turf'
WORK = Path(A.work) if A.work else Path(os.environ.get('TEMP', 'C:/Users/User/AppData/Local/Temp')) / 'hq-flora-b2/turf'
OUT, WORK = OUT.resolve(), WORK.resolve()
for d in (OUT, OUT / 'diag', WORK):
    d.mkdir(parents=True, exist_ok=True)
if A.blades:
    CFG['blades'] = A.blades
for kv in A.overrides:
    k, v = kv.split('=', 1)
    if k not in CFG:
        raise SystemExit('--set không biết khoá: %s' % k)
    CFG[k] = type(CFG[k])(v)
if A.quick:
    CFG['ao_samples'], CFG['lit_samples'] = max(32, CFG['ao_samples'] // 4), max(48, CFG['lit_samples'] // 4)
T0 = time.time()


def log(*a):
    print('[turf %6.1fs]' % (time.time() - T0), *a, flush=True)


# ------------------------------------------------------------------ màu / PNG
def s2l(c):
    """sRGB (0–255 hoặc 0–1) → linear."""
    c = np.asarray(c, dtype=np.float64)
    if c.max() > 1.0:
        c = c / 255.0
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


# Hệ số kênh nướng vào BẢNG MÀU (đo vòng 3: cùng hình học, cùng AO → auto-gain còn lại ≈ 1,00 = phép kiểm tra
# bảng màu và mean đích còn khớp nhau). Màu lá trước AO vi mô sáng hơn màu thảm cuối ≈ 1/(0,55 + 0,45·AO).
PAL_GAIN = np.array([1.24, 1.53, 1.61])


def pal(c):
    """Màu trong bảng (sRGB) → linear, đã nhân PAL_GAIN."""
    return s2l(c) * PAL_GAIN


def l2s(c):
    c = np.clip(np.asarray(c, dtype=np.float64), 0.0, None)
    return np.where(c <= 0.0031308, c * 12.92, 1.055 * np.power(c, 1 / 2.4) - 0.055)


def write_png(path, arr):
    """PNG 8/16-bit tự viết (không qua colour-management): arr (h, w, c) uint8|uint16, hàng trên trước."""
    arr = np.ascontiguousarray(arr)
    h, w, c = arr.shape
    dt = arr.dtype
    if dt not in (np.uint8, np.uint16) or c not in (1, 3, 4):
        raise ValueError('write_png: %s %s' % (dt, arr.shape))
    bpc = 2 if dt == np.uint16 else 1
    be = np.ascontiguousarray(arr.astype('>u2')) if bpc == 2 else arr            # PNG: mẫu 16-bit big-endian
    body = np.ascontiguousarray(be).view(np.uint8).reshape(h, w * c * bpc)        # → (h, w·c·số-byte)
    raw = np.concatenate([np.zeros((h, 1), np.uint8), body], axis=1)               # byte lọc = 0 cho MỖI hàng

    def chunk(tag, data):
        return struct.pack('>I', len(data)) + tag + data + struct.pack('>I', zlib.crc32(tag + data) & 0xffffffff)

    png = (b'\x89PNG\r\n\x1a\n'
           + chunk(b'IHDR', struct.pack('>IIBBBBB', w, h, 8 if dt == np.uint8 else 16, {1: 0, 3: 2, 4: 6}[c], 0, 0, 0))
           + chunk(b'IDAT', zlib.compress(raw.tobytes(), 6)) + chunk(b'IEND', b''))
    Path(path).write_bytes(png)
    i0 = png.index(b'IDAT') + 4                                                  # chunk = [dài 4B][loại 4B][dữ liệu][CRC 4B]
    assert len(zlib.decompress(png[i0:png.index(b'IEND', i0) - 4])) == h * (1 + w * c * bpc), 'PNG tự kiểm: sai cỡ dữ liệu'
    return len(png)


def box_down(img, k):
    """Co khối k×k (trung bình diện tích). Chấp nhận ảnh (h, w) hoặc (h, w, c)."""
    if img.ndim == 2:
        return box_down(img[..., None], k)[..., 0]
    h, w, c = img.shape
    return img.reshape(h // k, k, w // k, k, c).mean((1, 3))


# ------------------------------------------------------------------ nhiễu tuần hoàn (Perlin, lưới tuần hoàn)
class Fields:
    """Mỗi trường = fbm Perlin có chu kỳ ĐÚNG bằng tile (tần số nguyên) → tile liền mép.
    Giá trị chuẩn hoá về phân vị đều [0,1] (fit trên lưới 257²)."""

    SPEC = {'lush': ((3, 6), (0.7, 0.3)),      # rậm/cao · bước sóng 1,07 m + 0,53 m
            'dry': ((3, 7), (0.65, 0.35)),     # vàng/khô
            'fine': ((8, 16), (0.6, 0.4)),     # biến thiên màu cỡ 0,4 / 0,2 m
            'weed': ((5, 9), (0.75, 0.25))}    # mảng cỏ ba lá

    def __init__(self, rng):
        self.rng, self.grad, self.ref = rng, {}, {}
        g = np.linspace(0, 1, 257, endpoint=False)
        U, V = np.meshgrid(g, g)
        for k in self.SPEC:
            self.ref[k] = np.sort(self.raw(k, U, V).ravel())

    def perlin(self, key, N, u, v):
        gk = self.grad.get((key, N))
        if gk is None:
            gk = self.rng.normal(size=(N, N, 2))
            gk /= np.linalg.norm(gk, axis=2, keepdims=True) + 1e-9
            self.grad[(key, N)] = gk
        x, y = u * N, v * N
        ix, iy = np.floor(x), np.floor(y)
        fx, fy = x - ix, y - iy
        wx = fx * fx * fx * (fx * (fx * 6 - 15) + 10)
        wy = fy * fy * fy * (fy * (fy * 6 - 15) + 10)
        ix, iy = ix.astype(np.int64), iy.astype(np.int64)
        i0, i1, j0, j1 = ix % N, (ix + 1) % N, iy % N, (iy + 1) % N

        def d(i, j, dx, dy):
            return gk[i, j, 0] * dx + gk[i, j, 1] * dy

        n00, n10 = d(i0, j0, fx, fy), d(i1, j0, fx - 1, fy)
        n01, n11 = d(i0, j1, fx, fy - 1), d(i1, j1, fx - 1, fy - 1)
        a = n00 + wx * (n10 - n00)
        b = n01 + wx * (n11 - n01)
        return (a + wy * (b - a)) * 1.6

    def raw(self, name, u, v):
        (f1, f2), (w1, w2) = self.SPEC[name]
        return w1 * self.perlin(name, f1, u, v) + w2 * self.perlin(name, f2, u, v)

    def __call__(self, name, u, v):
        r = self.raw(name, u, v).ravel()
        return (np.searchsorted(self.ref[name], r) + 0.5) / self.ref[name].size


def dm_of(c):
    """Hệ số mật độ theo cụm: dm_a (thưa, trơ đất) → dm_a + dm_b (dày)."""
    return CFG['dm_a'] + CFG['dm_b'] * c ** CFG['dm_p']


DM_MAX = float(dm_of(1.0))


def sample(F, rng, n, wfun, wmax):
    """Lấy n điểm theo trọng số w(u,v) (rejection sampling) → dict các trường tại điểm."""
    cols = {k: [] for k in ('u', 'v', 'c', 'y', 'f', 'w')}
    acc, got = 0.3, 0
    while got < n:
        m = int((n - got) * 1.3 / max(acc, 0.05)) + 512
        u, v = rng.random(m), rng.random(m)
        c, y, f, w = F('lush', u, v), F('dry', u, v), F('fine', u, v), F('weed', u, v)
        keep = rng.random(m) * wmax < wfun(c, y, w)
        acc = 0.5 * acc + 0.5 * (keep.mean() + 1e-6)
        got += int(keep.sum())
        for k, val in (('u', u), ('v', v), ('c', c), ('y', y), ('f', f), ('w', w)):
            cols[k].append(val[keep])
    return {k: np.concatenate(x)[:n] for k, x in cols.items()}


# ------------------------------------------------------------------ sinh hình học (numpy)
def _strip_faces(n, rows):
    """Chỉ số quad cho dải 3 đỉnh/hàng (L, C, R xen kẽ): mỗi đoạn 2 quad."""
    base = (np.arange(n)[:, None, None] * (rows * 3) + np.arange(rows - 1)[None, :, None] * 3).reshape(n, rows - 1, 1)
    return np.concatenate([np.concatenate([base, base + 1, base + 4, base + 3], 2),
                           np.concatenate([base + 1, base + 2, base + 5, base + 4], 2)], 1).reshape(-1, 4)


def _strip_verts(L, C, R):
    n, rows = L.shape[:2]
    return np.stack([L, C, R], axis=2).reshape(n * rows * 3, 3)


def _strip_cols(root_c, tip_c, tt, mid_gain):
    """Màu theo hàng: gốc → ngọn; đỉnh gân giữa nhạt hơn chút."""
    col = root_c[:, None, :] * (1 - tt[..., None]) + tip_c[:, None, :] * tt[..., None]
    return np.stack([col, col * mid_gain, col], axis=2).reshape(-1, 3)


def blade_strips(x0, y0, z0, h, th0, dth, k, phi, psi0, tw, w0, wob_a, wob_m, wob_p, fold, root_c, tip_c):
    """Lá cỏ ĐỨNG: dải thon có gân giữa, cong mượt, nghiêng 5–45°, vặn ngẫu nhiên."""
    n = h.shape[0]
    s = np.arange(STEPS + 1, dtype=np.float64) / STEPS
    ang = np.minimum(th0[:, None] + dth[:, None] * s[None, :] ** k[:, None], 1.72)        # góc tiếp tuyến với phương đứng
    step = h[:, None] / STEPS
    dx, dz = np.sin(ang) * step, np.cos(ang) * step
    X = np.concatenate([np.zeros((n, 1)), np.cumsum(dx[:, :-1], axis=1)], axis=1)
    Z = np.concatenate([np.zeros((n, 1)), np.cumsum(dz[:, :-1], axis=1)], axis=1)
    wob = wob_a[:, None] * np.sin(wob_m[:, None] * np.pi * s[None, :] + wob_p[:, None]) * s[None, :]
    cph, sph = np.cos(phi)[:, None], np.sin(phi)[:, None]
    ri = np.linspace(0, STEPS, ROWS).round().astype(int)
    P = np.stack([x0[:, None] + X[:, ri] * cph - wob[:, ri] * sph,
                  y0[:, None] + X[:, ri] * sph + wob[:, ri] * cph,
                  z0[:, None] + Z[:, ri]], axis=-1)                                           # (n, R, 3)
    a = ang[:, ri]
    Tv = np.stack([np.sin(a) * cph, np.sin(a) * sph, np.cos(a)], axis=-1)
    tt = (ri / STEPS)[None, :]
    psi = (phi + psi0)[:, None] + tw[:, None] * tt                                           # vặn dọc lá
    N0 = np.stack([np.cos(psi), np.sin(psi), np.zeros_like(psi)], axis=-1)
    N0 = N0 - np.sum(N0 * Tv, axis=-1, keepdims=True) * Tv                                   # vuông góc tiếp tuyến
    N0 /= np.linalg.norm(N0, axis=-1, keepdims=True) + 1e-9
    Wv = np.cross(Tv, N0)
    ut = np.clip((tt - 0.55) / 0.45, 0, 1)
    hw = (w0[:, None] * (1.0 - 0.10 * tt) * (1.0 - ut ** 1.5) * 0.5)[..., None]             # gần đều, thon ở ngọn
    V = _strip_verts(P - Wv * hw, P - N0 * (fold[:, None, None] * hw), P + Wv * hw)          # gân giữa thấp hơn mép (chữ V)
    return V, _strip_faces(n, ROWS), _strip_cols(root_c, tip_c, tt, 1.05)


def lying_strips(x0, y0, z0, L, w0, psi, kappa, arch, curl, tau0, tau1, root_c, tip_c):
    """Lá khô NẰM trên đất: cong nhẹ trong mặt phẳng, nhô/cuốn vài mm, vặn ngẫu nhiên."""
    n, rows = L.shape[0], 5
    tt = np.linspace(0, 1, rows)[None, :]
    xl = L[:, None] * tt
    yl = kappa[:, None] * L[:, None] ** 2 * (tt ** 2 - tt) * 0.5
    th = psi[:, None] + kappa[:, None] * L[:, None] * (tt - 0.5)
    cth, sth = np.cos(th), np.sin(th)
    P = np.stack([x0[:, None] + xl * np.cos(psi)[:, None] - yl * np.sin(psi)[:, None],
                  y0[:, None] + xl * np.sin(psi)[:, None] + yl * np.cos(psi)[:, None],
                  z0[:, None] + arch[:, None] * np.sin(np.pi * tt) + curl[:, None] * tt ** 3], axis=-1)
    tau = tau0[:, None] + tau1[:, None] * tt
    Tv = np.stack([cth, sth, np.zeros_like(th)], axis=-1)
    tx = np.stack([sth, -cth, np.zeros_like(th)], axis=-1)                                   # T × up
    N0 = np.cos(tau)[..., None] * np.array([0, 0, 1.0]) + np.sin(tau)[..., None] * tx
    Wv = np.cross(Tv, N0)
    ut = np.clip((tt - 0.7) / 0.3, 0, 1)
    hw = (w0[:, None] * (1 - 0.1 * tt) * (1 - ut ** 1.4) * 0.5)[..., None]
    V = _strip_verts(P - Wv * hw, P - N0 * (0.10 * hw), P + Wv * hw)
    return V, _strip_faces(n, rows), _strip_cols(root_c, tip_c, tt, 0.86)


def leaf_grid(x0, y0, z0, yaw, L, W, kappa, lift, droop, curl, prof, nL, nW):
    """Lá bản rộng: lưới nL × nW trên tham số s (dọc 0→1) và q (ngang −1→1)."""
    n = L.shape[0]
    s = np.linspace(0.0, 1.0, nL)[None, :]
    q = np.linspace(-1.0, 1.0, nW)[None, :]
    hwq = ((W[:, None] * 0.5) * prof(s))[:, :, None] * q[None, None, :]
    xl = L[:, None] * s
    yl = kappa[:, None] * L[:, None] ** 2 * (s ** 2 - s) * 0.5
    z = z0[:, None] + lift[:, None] * s - droop[:, None] * s ** 2
    cy_, sy_ = np.cos(yaw)[:, None], np.sin(yaw)[:, None]
    cx = x0[:, None] + xl * cy_ - yl * sy_
    cy = y0[:, None] + xl * sy_ + yl * cy_
    X = cx[:, :, None] - sy_[:, :, None] * hwq
    Y = cy[:, :, None] + cy_[:, :, None] * hwq
    Z = z[:, :, None] + curl[:, None, None] * L[:, None, None] * 0.06 * q[None, None, :] ** 2
    V = np.stack([X, Y, Z], -1).reshape(n * nL * nW, 3)
    base = (np.arange(n)[:, None, None] * (nL * nW) + np.arange(nL - 1)[None, :, None] * nW + np.arange(nW - 1)[None, None, :]).reshape(-1, 1)
    Q = np.concatenate([base, base + 1, base + nW + 1, base + nW], axis=1)
    return V, Q, np.broadcast_to(s[..., None], (n, nL, nW)), np.broadcast_to(q[None, ...], (n, nL, nW))


def tubes(a, b, r0, r1, sides=4):
    """Cột mảnh (cuống lá), không nắp."""
    n = a.shape[0]
    axis = b - a
    axis /= np.linalg.norm(axis, axis=1, keepdims=True) + 1e-9
    ref = np.where(np.abs(axis[:, 2:3]) < 0.9, np.array([0, 0, 1.0]), np.array([1.0, 0, 0]))
    u = np.cross(axis, ref)
    u /= np.linalg.norm(u, axis=1, keepdims=True) + 1e-9
    v = np.cross(axis, u)
    ang = np.arange(sides)[None, :] * (2 * np.pi / sides)
    rad = np.cos(ang)[..., None] * u[:, None, :] + np.sin(ang)[..., None] * v[:, None, :]
    V = np.concatenate([a[:, None, :] + rad * r0[:, None, None], b[:, None, :] + rad * r1[:, None, None]], axis=1).reshape(-1, 3)
    i = np.arange(sides)
    base = (np.arange(n)[:, None] * (2 * sides) + i[None, :])[:, :, None]
    bn = (np.arange(n)[:, None] * (2 * sides) + np.roll(i, -1)[None, :])[:, :, None]
    return V, np.concatenate([base, bn, bn + sides, base + sides], axis=2).reshape(-1, 4)


def ellipsoids(centres, radii, rotz, nlat=5, nlon=7):
    """Ellipsoid thấp (cục đất / sỏi)."""
    lat = np.linspace(0, np.pi, nlat)
    lon = np.arange(nlon) * (2 * np.pi / nlon)
    sx = np.sin(lat)[:, None] * np.cos(lon)[None, :]
    sy = np.sin(lat)[:, None] * np.sin(lon)[None, :]
    loc = np.stack([sx, sy, np.broadcast_to(np.cos(lat)[:, None], sx.shape)], -1).reshape(-1, 3) * radii[:, None, :]
    cz, sz = np.cos(rotz)[:, None], np.sin(rotz)[:, None]
    V = np.stack([loc[..., 0] * cz - loc[..., 1] * sz, loc[..., 0] * sz + loc[..., 1] * cz, loc[..., 2]], -1) + centres[:, None, :]
    n = centres.shape[0]
    b = (np.arange(n)[:, None, None] * (nlat * nlon) + np.arange(nlat - 1)[None, :, None] * nlon + np.arange(nlon)[None, None, :]).reshape(-1, 1)
    bn = b - (b % nlon) + (b + 1) % nlon
    return V.reshape(-1, 3), np.concatenate([b, bn, bn + nlon, b + nlon], axis=1)


def tinted(palette, n, rng, sig=0.08):
    """Chọn màu trong bảng + lệch sáng/hue từng cá thể → linear (n,3)."""
    base = np.asarray(palette, float)[rng.integers(0, len(palette), n)]
    g = np.exp(rng.normal(0, sig, (n, 1)))
    return pal(base) * g * np.stack([np.exp(rng.normal(0, sig * 0.7, n)), np.ones(n), np.exp(rng.normal(0, sig, n))], 1)


def build_grass(P, rng, straw):
    """Lá cỏ đứng (xanh hoặc khô). Trả V, Q, C và chiều cao lớn nhất."""
    c, y, f, n = P['c'], P['y'], P['f'], len(P['u'])
    r = rng.random(n)
    h = np.where(r < 0.66, rng.uniform(0.060, 0.120, n),                 # đa số 6–12 cm
                 np.where(r < 0.80, rng.uniform(0.040, 0.060, n),        # thấp
                          np.where(r < 0.90, rng.uniform(0.035, 0.046, n), rng.uniform(0.120, 0.150, n))))   # ~4 cm / ~15 cm
    if straw:
        h = rng.uniform(0.050, 0.130, n)
    h = np.maximum(h * (0.70 + 0.40 * c) * (1.0 - 0.10 * y), 0.028)      # cụm rậm cao hơn, chỗ khô thấp hơn
    if straw:
        th0, dth = np.radians(rng.uniform(10, 55, n)), np.radians(rng.uniform(10, 65, n))
    else:
        th0 = np.radians(rng.uniform(5, 45, n)) * (0.80 + 0.45 * y)      # nghiêng 5–45°
        dth = np.radians(rng.uniform(-6, 46, n)) * (0.75 + 0.55 * y)     # cong thêm dọc lá
    pr = dict(h=h, th0=th0, dth=dth, k=rng.uniform(1.2, 2.4, n), phi=rng.uniform(0, 2 * np.pi, n),
              psi0=np.radians(rng.normal(0.0, 36.0, n)), tw=rng.normal(0.0, 1.0, n),
              w0=rng.uniform(0.0060, 0.0080, n), wob_a=rng.uniform(0.0, 0.006, n), wob_m=rng.uniform(0.6, 1.4, n),
              wob_p=rng.uniform(0, 2 * np.pi, n), fold=rng.uniform(0.10, 0.26, n))
    if straw:                                                             # lá khô: rơm vàng
        base = tinted(STRAW, n, rng, 0.07)
        root, tip = base * [0.60 * 1.06, 0.60 * 0.96, 0.60 * 0.84], base * 1.08
    else:                                                                 # xanh: đậm ở cụm rậm, ngả vàng chỗ khô; gốc sẫm, ngọn sáng
        t = np.clip(0.20 + 0.95 * y - 0.50 * c + 0.40 * (f - 0.5), 0, 1)
        base = pal(LUSH) * (1 - t)[:, None] + pal(DRYG) * t[:, None]
        gain = np.exp(rng.normal(0, 0.10, n)) * (1 + 0.22 * (f - 0.5)) * (1.05 - 0.13 * c)
        base = base * np.stack([gain * np.exp(rng.normal(0, 0.07, n)), gain, gain * np.exp(rng.normal(0, 0.12, n))], 1)
        root, tip = base * [0.52 * 1.12, 0.52, 0.52 * 0.86], base * [1.20, 1.20 * 1.03, 1.20 * 0.90]
    V, Q, C = blade_strips(P['u'] * T, P['v'] * T, np.full(n, -0.004), root_c=root, tip_c=tip, **pr)
    return V, Q, C, float(h.max())


def build_thatch(P, rng):
    n = len(P['u'])
    base = tinted(THATCH, n, rng, 0.09)
    return lying_strips(P['u'] * T, P['v'] * T, rng.uniform(0.0004, 0.0016, n), rng.uniform(0.03, 0.09, n), rng.uniform(0.003, 0.006, n),
                        rng.uniform(0, 2 * np.pi, n), rng.normal(0, 9, n), rng.uniform(0.0, 0.004, n), rng.uniform(0.0, 0.006, n),
                        rng.normal(0, 0.35, n), rng.normal(0, 1.0, n), base * 0.80, base * 1.06)


def build_litter(P, rng):
    """Lá chết bản rộng nằm phẳng trên đất, nâu vàng, gân giữa sẫm."""
    n = len(P['u'])
    L = rng.uniform(0.015, 0.035, n)
    base = tinted(LITTER, n, rng, 0.09)

    def prof(s):
        return np.sin(np.pi * s ** 0.85) ** 0.85

    V, Q, S, Qq = leaf_grid(P['u'] * T, P['v'] * T, rng.uniform(0.0003, 0.0016, n), rng.uniform(0, 2 * np.pi, n), L,
                            L * rng.uniform(0.45, 0.68, n), rng.normal(0, 0.12, n), rng.uniform(0.0, 0.0015, n),
                            rng.uniform(0.0, 0.0015, n), rng.uniform(0.3, 1.2, n), prof, 7, 5)
    blot = 1 + 0.12 * np.sin(9 * np.pi * S + rng.uniform(0, 6.28, (n, 1, 1)))
    C = base[:, None, None, :] * (blot * (1 - 0.22 * np.exp(-(Qq / 0.14) ** 2)) * (1 - 0.10 * Qq ** 2) * (0.82 + 0.30 * S))[..., None]
    return V, Q, C.reshape(-1, 3)


def build_clover(P, rng):
    """Cỏ ba lá Trifolium: cây 4–8 lá, mỗi lá 3 lá chét + cuống; ~65 % có vệt chữ V trắng."""
    n = len(P['u'])
    x0, y0 = P['u'] * T, P['v'] * T
    stol, sdir = rng.uniform(0.0, 0.045, n), rng.uniform(0, 2 * np.pi, n)
    idx = np.repeat(np.arange(n), rng.integers(4, 9, n))
    m = idx.shape[0]
    ang, rad = rng.uniform(0, 2 * np.pi, m), rng.uniform(0.0, 0.028, m)
    bx = x0[idx] + stol[idx] * np.cos(sdir[idx]) + rad * np.cos(ang)
    by = y0[idx] + stol[idx] * np.sin(sdir[idx]) + rad * np.sin(ang)
    top = np.stack([bx, by, np.maximum(rng.normal(0.046, 0.014, m), 0.018)], 1)
    Vp, Qp = tubes(np.stack([bx, by, np.full(m, 0.0006)], 1), top, np.full(m, 0.00055), np.full(m, 0.00045))
    li = np.repeat(np.arange(m), 3)
    k = li.shape[0]
    yaw = rng.uniform(0, 2 * np.pi, m)[li] + np.tile([0.0, 2.094, 4.189], m) + rng.normal(0, 0.18, k)
    L = rng.uniform(0.0095, 0.0155, m)[li] * rng.uniform(0.9, 1.1, k)
    lift = L * np.sin(np.radians(rng.uniform(12, 34, m))[li])

    def prof(s):
        return np.sin(np.pi * np.clip(s, 0, 1) ** 0.75) ** 0.55            # lá chét hình trứng ngược

    V, Q, S, Qq = leaf_grid(top[li, 0] + 0.0007 * np.cos(yaw), top[li, 1] + 0.0007 * np.sin(yaw), top[li, 2], yaw, L,
                            L * rng.uniform(0.82, 1.05, k), rng.normal(0, 0.08, k), lift, lift * rng.uniform(0.9, 1.7, k),
                            rng.uniform(0.5, 1.2, k), prof, 7, 5)
    base = pal([60, 112, 50]) * np.exp(rng.normal(0, 0.07, (k, 1, 1, 1)))
    band = np.exp(-((S - (0.50 + 0.16 * np.abs(Qq))) / 0.075) ** 2) * (rng.random(k) < 0.65)[:, None, None] * 0.55
    col = base * ((0.86 + 0.30 * S) * (1 + 0.06 * Qq ** 2) * (1 + 0.10 * np.exp(-(Qq / 0.10) ** 2)))[..., None]
    C = col * (1 - band[..., None]) + pal([168, 188, 134]) * band[..., None]
    pc = np.broadcast_to(pal([70, 104, 56]), (len(Vp), 3)) * np.exp(rng.normal(0, 0.05, (len(Vp), 1)))
    return np.concatenate([Vp, V]), np.concatenate([Qp, Q + len(Vp)]), np.concatenate([pc, C.reshape(-1, 3)])


def build_plantain(P, rng):
    """Má lu tán Plantago: 6–9 lá bầu dục gân song song toả nằm, lá trong dựng hơn."""
    n = len(P['u'])
    nleaf = rng.integers(6, 10, n)
    idx = np.repeat(np.arange(n), nleaf)
    m = idx.shape[0]
    order = np.arange(m) - np.repeat(np.cumsum(nleaf) - nleaf, nleaf)
    yaw = rng.uniform(0, 2 * np.pi, n)[idx] + order * (2 * np.pi / np.repeat(nleaf, nleaf)) + rng.normal(0, 0.22, m)
    L = rng.uniform(0.030, 0.062, m)
    pitch = np.radians(np.where(rng.random(m) < 0.3, rng.uniform(22, 46, m), rng.uniform(-4, 12, m)))

    def prof(s):
        petiole = 0.055 * np.clip((0.20 - s) / 0.04, 0, 1)
        return np.maximum(petiole, np.sin(np.pi * np.clip((s - 0.12) / 0.88, 0, 1)) ** 0.62)

    V, Q, S, Qq = leaf_grid(P['u'][idx] * T + rng.normal(0, 0.002, m), P['v'][idx] * T + rng.normal(0, 0.002, m),
                            rng.uniform(0.002, 0.006, m), yaw, L, L * rng.uniform(0.38, 0.52, m), rng.normal(0, 0.10, m),
                            L * np.sin(pitch), L * np.sin(pitch) * rng.uniform(0.6, 1.1, m), rng.uniform(0.8, 1.6, m), prof, 11, 7)
    base = pal([54, 98, 44]) * np.exp(rng.normal(0, 0.06, (m, 1, 1, 1)))
    rib = np.cos(Qq * np.pi * 3.0) ** 6                                                         # 7 gân
    brown = (rng.random((m, 1, 1)) < 0.22) * np.clip((S - 0.80) / 0.2, 0, 1) * 0.7            # ~22 % lá héo ngọn
    C = base * ((0.84 + 0.26 * S) * (1 + 0.11 * rib - 0.05 * (1 - rib)))[..., None]
    return V, Q, (C * (1 - brown[..., None]) + pal([122, 92, 50]) * brown[..., None]).reshape(-1, 3)


def build_clods(P, rng, pebble=False):
    n = len(P['u'])
    r = rng.uniform(0.0022, 0.0045, n) if pebble else rng.uniform(0.0018, 0.0050, n)
    radii = np.stack([r, r * rng.uniform(0.7, 1.0, n), r * rng.uniform(0.45, 0.75, n)], 1)
    centres = np.stack([P['u'] * T, P['v'] * T, radii[:, 2] * rng.uniform(0.15, 0.5, n)], 1)     # lún 50–85 %
    pal = [[128, 120, 108], [104, 96, 84], [142, 134, 120], [88, 80, 70]] if pebble else [[70, 55, 38], [58, 45, 31], [84, 68, 48], [48, 38, 27]]
    V, Q = ellipsoids(centres, radii, rng.uniform(0, 6.28, n))
    return V, Q, np.repeat(tinted(pal, n, rng, 0.08), V.shape[0] // n, axis=0)


# ------------------------------------------------------------------ Blender: lưới / vật liệu
def make_mesh(name, V, Q, C, mat, uv=False):
    """Tạo lưới nhanh bằng foreach_set (hàng triệu đỉnh trong ~1 s). C = màu đỉnh linear (n,3) hoặc None."""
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
    if C is not None:
        at = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
        at.data.foreach_set('color', np.ascontiguousarray(np.concatenate([C, np.ones((len(C), 1))], 1), np.float32).ravel())
    if uv:
        me.uv_layers.new(name='UVMap').data.foreach_set('uv', np.array([0, 0, 1, 0, 1, 1, 0, 1], np.float32))
    me.materials.append(mat)
    return me


def sock_mix(m):
    """Node Mix (RGBA) 5.x: chọn đúng socket màu A/B/Result."""
    ia = [i for i in m.inputs if i.name == 'A' and i.bl_idname == 'NodeSocketColor'][0]
    ib = [i for i in m.inputs if i.name == 'B' and i.bl_idname == 'NodeSocketColor'][0]
    return ia, ib, [o for o in m.outputs if o.name == 'Result' and o.bl_idname == 'NodeSocketColor'][0]


def set_in(nt, sock, val):
    if hasattr(val, 'is_linked'):
        nt.links.new(val, sock)
    else:
        sock.default_value = val


def mix_rgb(nt, fac, a, b, blend='MIX'):
    m = nt.nodes.new('ShaderNodeMix')
    m.data_type, m.blend_type = 'RGBA', blend
    ia, ib, out = sock_mix(m)
    set_in(nt, m.inputs['Factor'], fac)
    set_in(nt, ia, a)
    set_in(nt, ib, b)
    return out


def math_node(nt, op, a, b=None, c=None):
    m = nt.nodes.new('ShaderNodeMath')
    m.operation = op
    set_in(nt, m.inputs[0], a)
    if b is not None:
        set_in(nt, m.inputs[1], b)
    if c is not None:
        set_in(nt, m.inputs[2], c)
    return m.outputs[0]


def fresh_mat(name):
    """Vật liệu mới đã bỏ Principled mặc định → (mat, node_tree, output)."""
    m = bpy.data.materials.new(name)
    nt = m.node_tree
    for nd in list(nt.nodes):
        if nd.type == 'BSDF_PRINCIPLED':
            nt.nodes.remove(nd)
    return m, nt, next(n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL')


def emit_from(nt, out, col_socket):
    e = nt.nodes.new('ShaderNodeEmission')
    e.inputs['Strength'].default_value = 1.0
    nt.links.new(col_socket, e.inputs['Color'])
    nt.links.new(e.outputs[0], out.inputs['Surface'])


def mat_emit_col(name):
    m, nt, out = fresh_mat(name)
    a = nt.nodes.new('ShaderNodeAttribute')
    a.attribute_name = 'Col'
    emit_from(nt, out, a.outputs['Color'])
    return m


def mat_emit_kind(name, kind):
    m, nt, out = fresh_mat(name)
    if kind == 'z':
        g, sp = nt.nodes.new('ShaderNodeNewGeometry'), nt.nodes.new('ShaderNodeSeparateXYZ')
        nt.links.new(g.outputs['Position'], sp.inputs[0])
        emit_from(nt, out, sp.outputs['Z'])
    else:
        emit_from(nt, out, nt.nodes.new('ShaderNodeObjectInfo').outputs['Color'])
    return m


def mat_ao_node(name, dist, samples=8):
    """AO vi mô quét tia thật, giới hạn khoảng cách `dist` (m) — chỉ khe/gốc lá bị tối."""
    m, nt, out = fresh_mat(name)
    ao = nt.nodes.new('ShaderNodeAmbientOcclusion')
    ao.samples = samples
    ao.inputs['Distance'].default_value = dist
    emit_from(nt, out, ao.outputs['AO'])
    return m


def mat_attr(name, rough=0.6, trans=0.0, spec=0.4):
    """Beauty: Principled(Col) [+ Translucent(Col) cho lá mỏng xuyên sáng]."""
    m, nt, out = fresh_mat(name)
    a = nt.nodes.new('ShaderNodeAttribute')
    a.attribute_name = 'Col'
    b = nt.nodes.new('ShaderNodeBsdfPrincipled')
    b.inputs['Roughness'].default_value = rough
    b.inputs['Specular IOR Level'].default_value = spec
    nt.links.new(a.outputs['Color'], b.inputs['Base Color'])
    if trans > 0:
        g = nt.nodes.new('ShaderNodeGamma')
        g.inputs['Gamma'].default_value = 1 / 1.12
        nt.links.new(a.outputs['Color'], g.inputs['Color'])
        tr = nt.nodes.new('ShaderNodeBsdfTranslucent')
        nt.links.new(mix_rgb(nt, 1.0, g.outputs['Color'], (1.25, 1.25, 1.15, 1), 'MULTIPLY'), tr.inputs['Color'])
        mx = nt.nodes.new('ShaderNodeMixShader')
        mx.inputs['Fac'].default_value = trans
        nt.links.new(b.outputs[0], mx.inputs[1])
        nt.links.new(tr.outputs[0], mx.inputs[2])
        nt.links.new(mx.outputs[0], out.inputs['Surface'])
    else:
        nt.links.new(b.outputs[0], out.inputs['Surface'])
    return m


def soil_colour(nt, img):
    """Màu đất mùn từ ảnh nhiễu tuần hoàn (UV) → (socket màu, socket độ cao cho bump)."""
    tc, tx = nt.nodes.new('ShaderNodeTexCoord'), nt.nodes.new('ShaderNodeTexImage')
    tx.image = img
    nt.links.new(tc.outputs['UV'], tx.inputs['Vector'])
    sp = nt.nodes.new('ShaderNodeSeparateColor')
    nt.links.new(tx.outputs['Color'], sp.inputs[0])
    c1 = mix_rgb(nt, sp.outputs['Blue'], (*pal(SOIL_DARK), 1), (*pal(SOIL_MID), 1))
    c2 = mix_rgb(nt, math_node(nt, 'MULTIPLY', sp.outputs['Red'], 0.85), c1, (*pal(SOIL_CRUMB), 1))
    grain = nt.nodes.new('ShaderNodeMapRange')
    nt.links.new(sp.outputs['Green'], grain.inputs['Value'])
    grain.inputs['From Min'].default_value, grain.inputs['From Max'].default_value = 0.0, 1.0
    grain.inputs['To Min'].default_value, grain.inputs['To Max'].default_value = 0.84, 1.16
    height = math_node(nt, 'MULTIPLY_ADD', sp.outputs['Red'], 0.65, math_node(nt, 'MULTIPLY', sp.outputs['Green'], 0.35))
    return mix_rgb(nt, 1.0, c2, grain.outputs['Result'], 'MULTIPLY'), height


def mat_soil(name, img, emit=False):
    m, nt, out = fresh_mat(name)
    col, hgt = soil_colour(nt, img)
    if emit:
        emit_from(nt, out, col)
        return m
    b = nt.nodes.new('ShaderNodeBsdfPrincipled')
    b.inputs['Roughness'].default_value = 0.93
    b.inputs['Specular IOR Level'].default_value = 0.25
    nt.links.new(col, b.inputs['Base Color'])
    bump = nt.nodes.new('ShaderNodeBump')
    bump.inputs['Strength'].default_value = 0.55
    bump.inputs['Distance'].default_value = 0.0035
    nt.links.new(hgt, bump.inputs['Height'])
    nt.links.new(bump.outputs['Normal'], b.inputs['Normal'])
    nt.links.new(b.outputs[0], out.inputs['Surface'])
    return m


def soil_image(F, n=1024):
    """Ảnh nhiễu tuần hoàn 1024² RGBA (mùn: cục → hạt mịn → loang → thô) cho màu + bump của đất."""
    g = (np.arange(n) + 0.5) / n
    U, V = np.meshgrid(g, g)

    def nz(a, b):
        x = F.perlin('soil', a, U, V) * 0.6 + F.perlin('soil', b, U, V) * 0.4
        return (x - x.min()) / (x.max() - x.min() + 1e-9)

    arr = np.stack([nz(16, 40), nz(128, 256), nz(6, 14), nz(3, 5)], -1).astype(np.float32)
    im = bpy.data.images.new('turf_soil_noise', n, n, alpha=True)
    im.colorspace_settings.name = 'Non-Color'                        # PHẢI đặt trước khi ghi pixel (5.2: đổi sau = xoá ảnh)
    im.pixels.foreach_set(arr.ravel())                               # arr đã là RGBA (4 kênh)
    im.pack()
    return im


def setup_device(device):
    """GPU OptiX/CUDA nếu có, không thì CPU (tối đa 12 luồng — máy dùng chung với phiên khác)."""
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


# ------------------------------------------------------------------ dựng cảnh
class Turf:
    pass


def build_scene(F, rng, cfg, scn, with_ring=True):
    """Dựng ô 3,2 × 3,2 m (collection TurfCentre) + 8 bản sao linked quanh nó (TurfRing)."""
    S = Turf()
    S.objs, S.mats = {}, {}
    img = soil_image(F)
    S.mats['soil'] = mat_soil('turf_soil', img)
    S.mats['soil_emit'] = mat_soil('turf_soil_emit', img, emit=True)
    S.mats['blade'] = mat_attr('turf_blade', rough=0.55, trans=0.34, spec=0.35)
    S.mats['leaf'] = mat_attr('turf_broadleaf', rough=0.48, trans=0.26, spec=0.45)
    S.mats['dead'] = mat_attr('turf_dead', rough=0.80, trans=0.12, spec=0.3)
    S.mats['clod'] = mat_attr('turf_clod', rough=0.92, spec=0.25)
    S.mats['ov_col'] = mat_emit_col('turf_ov_col')
    S.mats['ov_z'] = mat_emit_kind('turf_ov_z', 'z')
    S.mats['ov_id'] = mat_emit_kind('turf_ov_id', 'id')
    S.mats['ov_ao'] = mat_ao_node('turf_ov_ao', cfg.get('ao_dist', 0.03))

    def uni(n):
        return sample(F, rng, n, lambda c, y, w: np.ones_like(c), 1.0)

    n_g = int(cfg['blades'])
    n_s = int(round(n_g * cfg['straw'] / max(1 - cfg['straw'], 1e-3)))
    Pg = sample(F, rng, n_g, lambda c, y, w: dm_of(c), DM_MAX)
    Ps = sample(F, rng, n_s, lambda c, y, w: dm_of(c), DM_MAX)
    Pt = sample(F, rng, int(cfg['thatch']), lambda c, y, w: (1.35 - c) * (0.7 + 0.6 * y), 1.35 * 1.3)
    Pl = sample(F, rng, int(cfg['leaves']), lambda c, y, w: 1.5 - c, 1.5)
    Pc = sample(F, rng, int(cfg['clover']), lambda c, y, w: 0.05 + w ** 3, 1.05)
    Pp = sample(F, rng, int(cfg['plantain']), lambda c, y, w: 0.08 + w ** 4, 1.08)

    t = time.time()
    Vg, Qg, Cg, hg = build_grass(Pg, rng, False)
    Vs, Qs, Cs, hs = build_grass(Ps, rng, True)
    parts = {
        'grass': (Vg, Qg, Cg, S.mats['blade']),
        'straw': (Vs, Qs, Cs, S.mats['blade']),
        'thatch': (*build_thatch(Pt, rng), S.mats['dead']),
        'litter': (*build_litter(Pl, rng), S.mats['dead']),
        'clover': (*build_clover(Pc, rng), S.mats['leaf']),
        'plantain': (*build_plantain(Pp, rng), S.mats['leaf']),
        'clods': (*build_clods(uni(int(cfg['clods'])), rng), S.mats['clod']),
        'pebbles': (*build_clods(uni(int(cfg['pebbles'])), rng, pebble=True), S.mats['clod']),
    }
    S.Hmax = max(hg, hs)
    log('sinh hình học %.1fs · cỏ xanh %d · khô %d · thatch %d · lá rụng %d · cỏ ba lá %d cây · má lu %d tán' % (
        time.time() - t, n_g, n_s, len(Pt['u']), len(Pl['u']), len(Pc['u']), len(Pp['u'])))

    cen, ring = bpy.data.collections.new('TurfCentre'), bpy.data.collections.new('TurfRing')
    scn.collection.children.link(cen)
    scn.collection.children.link(ring)
    soil_me = make_mesh('turf_soil', np.array([[0, 0, 0], [T, 0, 0], [T, T, 0], [0, T, 0]], np.float32),
                        np.array([[0, 1, 2, 3]], np.int32), None, S.mats['soil'], uv=True)
    soil = bpy.data.objects.new('turf_soil', soil_me)
    cen.objects.link(soil)
    S.objs['soil'] = soil
    for kind, (V, Q, C, mat) in parts.items():
        ob = bpy.data.objects.new('turf_' + kind, make_mesh('turf_' + kind, V, Q, C, mat))
        cen.objects.link(ob)
        S.objs[kind] = ob
    S.kind_of = {ob.data.name: k for k, ob in S.objs.items()}
    for kind, ob in S.objs.items():
        ob.color = (*ID_COL['clods' if kind == 'pebbles' else kind], 1.0)
        if with_ring:                                                   # 8 bản sao linked → liền qua mép
            for i in (-1, 0, 1):
                for j in (-1, 0, 1):
                    if i or j:
                        cp = bpy.data.objects.new('%s_%d%d' % (ob.name, i + 1, j + 1), ob.data)
                        cp.location, cp.color = (i * T, j * T, 0), ob.color
                        ring.objects.link(cp)
    S.tris = sum(len(Q) * (Q.shape[1] - 2) for (V, Q, C, m) in parts.values()) + 2
    S.verts = sum(len(V) for (V, Q, C, m) in parts.values()) + 4
    return S


def all_objects(S):
    return list(S.objs.values()) + list(bpy.data.collections['TurfRing'].objects)


BEAUTY = {'soil': 'soil', 'grass': 'blade', 'straw': 'blade', 'thatch': 'dead', 'litter': 'dead',
          'clover': 'leaf', 'plantain': 'leaf', 'clods': 'clod', 'pebbles': 'clod'}


def set_pass(S, name):
    """Đổi vật liệu của MỌI object (8 bản sao linked dùng chung mesh nên đổi theo)."""
    for ob in all_objects(S):
        kind = S.kind_of[ob.data.name]
        if name == 'base':
            ob.data.materials[0] = S.mats['soil_emit'] if kind == 'soil' else S.mats['ov_col']
        elif name == 'ao':
            ob.data.materials[0] = S.mats['ov_ao']
        elif name == 'z':
            ob.data.materials[0] = S.mats['ov_z']
        elif name == 'id':
            ob.data.materials[0] = S.mats['ov_id']
        else:
            ob.data.materials[0] = S.mats[BEAUTY[kind]]



MASKS = [{'grass': 0, 'straw': 0, 'thatch': 1, 'litter': 2},      # mỗi lần render: kênh R/G/B = tỉ lệ phủ của lớp
         {'clover': 0, 'plantain': 1, 'clods': 2, 'pebbles': 2},
         {'soil': 0}]


def coverage_maps(S, scn, tag, samples=12):
    """Đo diện tích phủ CHÍNH XÁC: 3 lần render emission, mỗi kênh = trung bình chống-răng-cưa của chỉ-báo lớp
    (không bị nhầm ở pixel trộn mép). Trả dict lớp → ảnh tỉ lệ phủ [0,1] và tổng giây render."""
    set_pass(S, 'id')
    fr, total = {}, 0.0
    for i, masks in enumerate(MASKS):
        for ob in all_objects(S):
            kind = S.kind_of[ob.data.name]
            col = [0.0, 0.0, 0.0]
            if kind in masks:
                col[masks[kind]] = 1.0
            ob.color = (*col, 1.0)
        img, dt = render_float(scn, WORK / ('mask_%s_%d.exr' % (tag, i)), samples, False)
        total += dt
        for kind, ch in masks.items():
            fr['clods' if kind == 'pebbles' else kind] = np.clip(img[..., ch], 0, 1)
    return fr, total

# ------------------------------------------------------------------ render
def setup_render(scn, res):
    r = scn.render
    r.resolution_x = r.resolution_y = res
    r.resolution_percentage = 100
    r.film_transparent = False
    r.use_persistent_data = True
    c = scn.cycles
    c.use_adaptive_sampling, c.adaptive_threshold = True, 0.01
    c.diffuse_bounces, c.glossy_bounces, c.transmission_bounces, c.transparent_max_bounces = 3, 2, 2, 4
    c.sample_clamp_indirect = 8.0
    c.caustics_reflective = c.caustics_refractive = False
    try:
        c.denoiser = 'OPENIMAGEDENOISE'
        c.denoising_input_passes = 'RGB_ALBEDO_NORMAL'
        c.denoising_prefilter = 'ACCURATE'
        c.denoising_use_gpu = (c.device == 'GPU')
    except Exception as e:
        log('denoise cfg:', e)
    try:
        scn.view_settings.view_transform = 'AgX'
        scn.view_settings.look = 'None'
    except Exception as e:
        log('view transform:', e)
    scn.view_settings.exposure = CFG['exposure']
    cd = bpy.data.cameras.new('TurfCam')
    cd.type = 'ORTHO'
    cd.ortho_scale = T                        # đúng 3,2 m · ảnh vuông → pixel vuông, không phối cảnh
    cd.clip_start, cd.clip_end = 0.5, 6.0
    cam = bpy.data.objects.new('TurfCam', cd)
    cam.location, cam.rotation_euler = (T / 2, T / 2, 2.0), (0.0, 0.0, 0.0)
    scn.collection.objects.link(cam)
    scn.camera = cam
    return cam


def setup_light(scn, elev_deg=45.0, azi_deg=130.0):
    """2 thế giới: đen (pass dữ liệu) · trời vật lý (beauty) + đèn sun ấm 45°."""
    w_black, w_sky = (bpy.data.worlds.new(n) for n in ('turf_w_black', 'turf_w_sky'))
    for w, col, st in ((w_black, (0, 0, 0, 1), 0.0), (w_sky, (0, 0, 0, 1), 0.0)):
        bg = w.node_tree.nodes['Background']
        bg.inputs['Color'].default_value = col
        bg.inputs['Strength'].default_value = st
    nt = w_sky.node_tree
    bg = nt.nodes['Background']
    sky = nt.nodes.new('ShaderNodeTexSky')
    sky.sky_type = 'MULTIPLE_SCATTERING'
    sky.sun_disc = False
    sky.sun_elevation = math.radians(elev_deg)
    sky.sun_rotation = math.radians(90.0 - azi_deg)       # đo thực nghiệm: sun_rotation 0 → mặt trời ở phương +Y
    sky.altitude, sky.air_density, sky.aerosol_density, sky.ozone_density = 0.0, 1.0, 0.5, 1.0
    nt.links.new(sky.outputs[0], bg.inputs['Color'])
    bg.inputs['Strength'].default_value = CFG['sky_strength']
    ld = bpy.data.lights.new('TurfSun', 'SUN')
    ld.energy = CFG['sun_strength']
    ld.angle = math.radians(1.2)
    ld.color = (1.0, 0.94, 0.85)
    sun = bpy.data.objects.new('TurfSun', ld)
    a, e = math.radians(azi_deg), math.radians(elev_deg)
    sun.rotation_euler = (math.pi / 2 - e, 0.0, a - 1.5 * math.pi)
    scn.collection.objects.link(sun)
    scn.world = w_black
    return dict(black=w_black, sky=w_sky, sun=sun)


def render_float(scn, path, samples, denoise, bounces=0):
    """Render EXR float 32 (không qua view transform) → mảng (h, w, 3) DÒNG TRÊN TRƯỚC."""
    scn.cycles.samples = samples
    scn.cycles.use_denoising = denoise
    scn.cycles.max_bounces = bounces
    scn.render.image_settings.file_format = 'OPEN_EXR'
    scn.render.image_settings.color_depth = '32'
    scn.render.image_settings.color_mode = 'RGBA'
    scn.render.filepath = str(path)
    t = time.time()
    bpy.ops.render.render(write_still=True)
    dt = time.time() - t
    img = bpy.data.images.load(str(path))
    w, h, ch = img.size[0], img.size[1], img.channels
    arr = np.empty(w * h * ch, np.float32)
    img.pixels.foreach_get(arr)
    bpy.data.images.remove(img)
    return arr.reshape(h, w, ch)[::-1, :, :3], dt


def render_png(scn, path, w, h, samples):
    """Render beauty ra PNG qua colour-management của Blender (AgX), phơi sáng CFG['lit_exposure']."""
    scn.view_settings.exposure = CFG['lit_exposure']
    scn.cycles.samples = samples
    scn.cycles.use_denoising = True
    scn.cycles.max_bounces = 6
    scn.render.resolution_x, scn.render.resolution_y = w, h
    scn.render.image_settings.file_format = 'PNG'
    scn.render.image_settings.color_mode = 'RGB'
    scn.render.image_settings.color_depth = '8'
    scn.render.image_settings.compression = 45
    scn.render.filepath = str(path)
    t = time.time()
    bpy.ops.render.render(write_still=True)
    return time.time() - t


# ------------------------------------------------------------------ helper node (sharp): ghép ảnh / cắt / thống kê
TOOLS_JS = r"""
import { createRequire } from 'node:module';
import path from 'node:path';
import fs from 'node:fs';
const [repo, cmd, ...rest] = process.argv.slice(2);
const require = createRequire(path.join(repo, 'package.json'));
const sharp = require('sharp');
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
if (cmd === 'compose') {
  const spec = JSON.parse(fs.readFileSync(rest[0], 'utf8'));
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
} else if (cmd === 'stats') {
  const out = {};
  for (const f of rest) {
    const st = await sharp(f).stats();
    const { data, info } = await sharp(f).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    const ch = info.channels, n = info.width * info.height;
    const lum = new Float64Array(n);
    for (let i = 0; i < n; i++) { const o = i * ch; lum[i] = 0.2126 * data[o] + 0.7152 * data[o + 1] + 0.0722 * data[o + 2]; }
    lum.sort();
    out[path.basename(f)] = { w: info.width, h: info.height, depth: info.depth, mean: st.channels.slice(0, 3).map((c) => +c.mean.toFixed(2)),
      p10: +lum[Math.floor(n * 0.10)].toFixed(1), p50: +lum[Math.floor(n * 0.50)].toFixed(1), p90: +lum[Math.floor(n * 0.90)].toFixed(1), bytes: fs.statSync(f).size };
  }
  console.log('STATS ' + JSON.stringify(out));
} else if (cmd === 'verify') {
  const out = {};
  for (const f of rest) {
    try {
      const md = await sharp(f).metadata();
      const st = await sharp(f).stats();
      out[path.basename(f)] = { ok: true, w: md.width, h: md.height, ch: md.channels, depth: md.depth, space: md.space,
        min: st.channels.map((c) => c.min), max: st.channels.map((c) => c.max) };
    } catch (e) { out[path.basename(f)] = { ok: false, error: String(e.message).split(String.fromCharCode(10))[0] }; }
  }
  console.log('VERIFY ' + JSON.stringify(out));
} else if (cmd === 'extract') {
  const [input, output, left, top, width, height] = rest;
  await sharp(input).extract({ left: +left, top: +top, width: +width, height: +height }).png({ compressionLevel: 9 }).toFile(output);
  console.log('EXTRACT_OK', output);
}
"""


def node_tool(*args):
    js = WORK / 'hq_flora_tools.mjs'
    js.write_text(TOOLS_JS, encoding='utf-8')
    node = shutil.which('node.exe') or shutil.which('node') or 'node'
    res = subprocess.run([node, str(js), str(REPO), *[str(a) for a in args]], capture_output=True, text=True, encoding='utf-8', errors='replace')
    if res.returncode != 0:
        raise RuntimeError('node helper lỗi: %s %s' % (res.stdout[-2000:], res.stderr[-2000:]))
    return res.stdout


def node_verify(*files):
    """Giải mã độc lập bằng sharp/libpng: bắt file PNG hỏng (từng có lỗi byte lọc ở bản 16-bit)."""
    out = node_tool('verify', *[str(f) for f in files])
    res = json.loads(next(ln for ln in out.splitlines() if ln.startswith('VERIFY '))[7:])
    bad = [k for k, v in res.items() if not v.get('ok')]
    if bad:
        raise RuntimeError('PNG không giải mã được bằng libpng: %s' % bad)
    return res


def node_stats(*files):
    out = node_tool('stats', *[str(f) for f in files])
    return json.loads(next(ln for ln in out.splitlines() if ln.startswith('STATS '))[6:])


# ------------------------------------------------------------------ preview + look
def make_image(name, arr_bottom_up, srgb=True):
    """Ảnh byte trong Blender từ mảng (h, w, 3|4) float 0..1, DÒNG DƯỚI TRƯỚC (giá trị đã mã hoá)."""
    h, w, c = arr_bottom_up.shape
    im = bpy.data.images.new(name, w, h, alpha=False)
    im.colorspace_settings.name = 'sRGB' if srgb else 'Non-Color'    # PHẢI đặt trước khi ghi pixel (5.2: đổi sau = xoá ảnh)
    a = arr_bottom_up if c == 4 else np.concatenate([arr_bottom_up, np.ones((h, w, 1), np.float32)], -1)
    im.pixels.foreach_set(np.ascontiguousarray(a, np.float32).ravel())
    im.pack()
    return im


def mat_proxy(name, alb, nrm, tiles):
    """Mặt phẳng xa = chính tile albedo + normal suy từ height, LẶP mỗi 3,2 m (giả lập thứ máy game sẽ vẽ).
    UV của mặt phẳng đi 0→1 trên cả mặt phẳng → nhân `tiles` = số tile để đúng chu kỳ 3,2 m."""
    m, nt, out = fresh_mat(name)
    tc = nt.nodes.new('ShaderNodeTexCoord')
    mp = nt.nodes.new('ShaderNodeMapping')
    mp.inputs['Scale'].default_value = (tiles, tiles, 1.0)
    nt.links.new(tc.outputs['UV'], mp.inputs['Vector'])
    ta, tn = nt.nodes.new('ShaderNodeTexImage'), nt.nodes.new('ShaderNodeTexImage')
    ta.image, tn.image = alb, nrm
    for tx in (ta, tn):
        nt.links.new(mp.outputs['Vector'], tx.inputs['Vector'])
    b = nt.nodes.new('ShaderNodeBsdfPrincipled')
    b.inputs['Roughness'].default_value = 0.9
    b.inputs['Specular IOR Level'].default_value = 0.25
    nt.links.new(ta.outputs['Color'], b.inputs['Base Color'])
    nm = nt.nodes.new('ShaderNodeNormalMap')
    nm.inputs['Strength'].default_value = 1.0
    nt.links.new(tn.outputs['Color'], nm.inputs['Color'])
    nt.links.new(nm.outputs['Normal'], b.inputs['Normal'])
    nt.links.new(b.outputs[0], out.inputs['Surface'])
    return m


def preview_sheet(scn, S, L, alb512_up, hgt512_up, out_png):
    """4 khung: camera game · thấp 1 m · macro 0,5 m · CHỈ tile phẳng (proxy in-game) từ camera game."""
    cam = scn.camera
    cam.data.type, cam.data.clip_start, cam.data.clip_end = 'PERSP', 0.02, 400.0
    cam.data.sensor_fit, cam.data.sensor_width = 'HORIZONTAL', 36.0
    set_pass(S, 'beauty')
    scn.world, L['sun'].hide_render = L['sky'], False
    # big = 6,4 × (k + 0,5) để mép mặt phẳng rơi đúng vào lưới tile (không lệch pha so với mảnh 3D)
    big, cx, cy = 2998.4, T / 2, T / 2                   # đủ rộng để mép xa trùng chân trời (không dải đen)
    me = bpy.data.meshes.new('turf_proxy_plane')
    me.from_pydata([(cx - big / 2, cy - big / 2, -0.003), (cx + big / 2, cy - big / 2, -0.003),
                    (cx + big / 2, cy + big / 2, -0.003), (cx - big / 2, cy + big / 2, -0.003)], [], [(0, 1, 2, 3)])
    me.uv_layers.new(name='UVMap').data.foreach_set('uv', np.array([0, 0, 1, 0, 1, 1, 0, 1], np.float32))
    hgt = hgt512_up[::-1] * S.Hmax                                    # dòng dưới trước: chỉ số hàng tăng theo +v
    p = T / hgt.shape[0]
    dhx = (np.roll(hgt, -1, 1) - np.roll(hgt, 1, 1)) / (2 * p)
    dhy = (np.roll(hgt, -1, 0) - np.roll(hgt, 1, 0)) / (2 * p)
    nv = np.stack([-dhx * 0.10, -dhy * 0.10, np.ones_like(hgt)], -1)
    nv /= np.linalg.norm(nv, axis=-1, keepdims=True)
    me.materials.append(mat_proxy('turf_proxy', make_image('turf_alb_proxy', alb512_up[::-1] / 255.0),
                                  make_image('turf_normal_proxy', nv * 0.5 + 0.5, srgb=False), big / T))
    plane = bpy.data.objects.new('turf_proxy_plane', me)
    scn.collection.objects.link(plane)
    views = [  # tên · lens mm · vị trí · nhìn tới · chỉ thấy mặt phẳng proxy
        ('game', 35.0, (cx, cy - 10.0, 4.66), (cx, cy, 0.0), False),
        ('low', 35.0, (cx, cy - 4.2, 1.0), (cx, cy + 0.3, 0.05), False),
        ('macro', 60.0, (cx - 0.33, cy - 0.62, 0.5), (cx + 0.03, cy - 0.08, 0.03), False),
        ('proxy', 35.0, (cx, cy - 10.0, 4.66), (cx, cy, 0.0), True),
    ]
    # panel "chỉ tile phẳng" phơi sáng 0 EV: mặt đất phẳng dưới nắng + trời ≈ ×1,0 → màu ra ≈ albedo
    # (các panel 3D cần +EV vì tán cỏ tự bóng)
    PW, PH, files, times = 960, 540, [], {}
    for name, lens, pos, tgt, only in views:
        for ob in all_objects(S):
            ob.hide_render = only
        cam.data.lens = lens
        cam.location = pos
        cam.rotation_euler = (Vector(tgt) - Vector(pos)).to_track_quat('-Z', 'Y').to_euler()
        f = WORK / ('preview_%s.png' % name)
        scn.view_settings.exposure = 0.0 if only else CFG['lit_exposure']
        times[name] = round(render_png(scn, f, PW, PH, CFG['lit_samples']), 1)
        scn.view_settings.exposure = CFG['lit_exposure']
        files.append(str(f))
    for ob in all_objects(S):
        ob.hide_render = False
    bpy.data.objects.remove(plane, do_unlink=True)
    labels = ['GAME CAMERA - 10 m back, 4.66 m up, 25 deg down (3D patch, flat tile beyond)',
              'LOW - 1.0 m eye height', 'MACRO - 0.5 m high, 0.6 m away',
              'FLAT TILE ONLY (tiled 3.2 m) - albedo 512 + height normal, game camera, 0 EV: display ~ albedo']
    spec = dict(out=str(WORK / 'turf-preview-oblique.png'), width=PW * 2, height=PH * 2, background='#404040',
                tiles=[dict(file=files[i], left=(i % 2) * PW, top=(i // 2) * PH) for i in range(4)],
                texts=[dict(text=txt, left=(i % 2) * PW + 10, top=(i // 2) * PH + 6, w=PW - 20, h=30, size=17) for i, txt in enumerate(labels)])
    (WORK / 'preview_spec.json').write_text(json.dumps(spec), encoding='utf-8')
    node_tool('compose', str(WORK / 'preview_spec.json'))
    shutil.copyfile(WORK / 'turf-preview-oblique.png', out_png)
    return times


def run_look(target, out_dir, views, modes, res, samples, prefix, gpu):
    """blender_look.py của skill (bảng nhiều góc × textured/clay/silhouette). Có GPU thì giữ GPU + denoise."""
    ns = runpy.run_path(str(SKILL / 'blender_look.py'))
    fn = ns['look']
    if gpu:
        def patched(scene, want):
            scene.render.engine = 'CYCLES'
            scene.cycles.device = 'GPU'
            scene.cycles.samples = samples
            scene.cycles.use_denoising = True
            return 'CYCLES_GPU'                      # ≠ 'CYCLES' để look() không ghi đè về CPU / tắt denoise
        fn.__globals__['_set_engine'] = patched
    return fn(target=target, out_dir=str(out_dir), views=views, modes=modes, res=res, engine='cycles', samples=samples, prefix=prefix)


# ------------------------------------------------------------------ thống kê
def class_map(fr):
    """Từ các ảnh tỉ lệ phủ → % diện tích từng lớp + bản đồ lớp (pixel về lớp phủ lớn nhất)."""
    cls = np.argmax(np.stack([fr[k] for k in CLASSES], -1), -1)
    return {n: float(fr[n].mean()) for n in CLASSES}, cls


def local_stats(fr_grass, block=32):
    """Phân bố phủ cỏ theo khối `block` px: phần diện tích dày (>0,8) và thưa (<0,4)."""
    h, w = fr_grass.shape
    m = fr_grass[:h // block * block, :w // block * block].reshape(h // block, block, w // block, block).mean((1, 3))
    return dict(dense_frac=round(float((m > 0.8).mean()), 3), sparse_frac=round(float((m < 0.4).mean()), 3), p10=round(float(np.percentile(m, 10)), 3), p90=round(float(np.percentile(m, 90)), 3))


def seam_metrics(alb):
    """Lệch qua mép (cột cuối↔đầu, hàng cuối↔đầu) so với phân bố lệch của MỌI cặp cột/hàng kề nhau trong lòng ảnh.
    rank = phân vị của độ lệch qua mép trong phân bố đó (≈ 0,1–0,9 → không có mép; ≈ 1,0 → mép lộ)."""
    a = alb.astype(np.float64)
    res = {}
    for ax, nm in ((1, 'x'), (0, 'y')):
        pair = np.abs(np.diff(a, axis=ax)).mean(2)                 # (h, w-1) hoặc (h-1, w)
        inner = pair.mean(0 if ax == 1 else 1)
        seam = float((np.abs(a[:, -1] - a[:, 0]) if ax == 1 else np.abs(a[-1] - a[0])).mean())
        res[nm] = dict(seam=round(seam, 3), inner_mean=round(float(inner.mean()), 3), ratio=round(seam / (inner.mean() + 1e-9), 3), rank=round(float((inner < seam).mean()), 3))
    return res


def solve_gain(lin, target):
    """Hệ số từng kênh (linear) để mean sRGB của albedo trúng đích."""
    sub = lin.reshape(-1, 3)[::7].astype(np.float64)
    out = []
    for c in range(3):
        lo, hi = 0.2, 4.0
        for _ in range(40):
            g = 0.5 * (lo + hi)
            if l2s(sub[:, c] * g).mean() < target[c] / 255.0:
                lo = g
            else:
                hi = g
        out.append(0.5 * (lo + hi))
    return out


def png_header(path):
    b = Path(path).read_bytes()[:33]
    w, h, depth, ctype = struct.unpack('>IIBB', b[16:26])
    return dict(w=w, h=h, bit_depth=depth, color_type={0: 'gray', 2: 'RGB', 6: 'RGBA'}[ctype])


def purge_scene():
    for ob in list(bpy.data.objects):
        bpy.data.objects.remove(ob, do_unlink=True)
    for col in list(bpy.data.collections):
        bpy.data.collections.remove(col)
    for pool in (bpy.data.meshes, bpy.data.materials, bpy.data.images, bpy.data.worlds, bpy.data.cameras, bpy.data.lights):
        for idb in list(pool):
            if idb.users == 0 and not idb.name.startswith(('Render Result', 'Viewer')):
                pool.remove(idb)


def coverage_stage(scn):
    """Bảng phủ theo số lá: chỉ đổi số lá cỏ xanh, đo phủ chính xác ở 1024² nhìn thẳng xuống."""
    rows = []
    for n in [int(x) for x in A.counts.split(',') if x]:
        rng = np.random.default_rng(A.seed)
        S = build_scene(Fields(rng), rng, dict(CFG, blades=n), scn, with_ring=False)
        setup_render(scn, 1024)
        L = setup_light(scn)
        L['sun'].hide_render = True
        fr, dt = coverage_maps(S, scn, 'cover_%d' % n)
        cov, _ = class_map(fr)
        rows.append(dict(blades=n, **{k: round(v, 4) for k, v in cov.items()}, render_sec=round(dt, 1), grass_local=local_stats(fr['grass'])))
        log('COVER', json.dumps(rows[-1]))
        purge_scene()
    (OUT / 'diag' / 'coverage-table.json').write_text(json.dumps(
        dict(note='% dien tich nhin thay thang xuong theo lop (do chinh xac qua 3 pass emission); chi doi so la co xanh, tham so khac nhu CFG', rows=rows), indent=1), encoding='utf-8')


# ------------------------------------------------------------------ chính
def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scn = bpy.context.scene
    scn.unit_settings.system = 'METRIC'
    scn.unit_settings.scale_length = 1.0
    dev = setup_device(A.device)
    log('thiết bị %s · res %d · %s' % (dev, A.res, json.dumps(CFG)))
    if A.stage == 'cover':
        coverage_stage(scn)
        return
    res = A.res
    rng = np.random.default_rng(A.seed)
    S = build_scene(Fields(rng), rng, CFG, scn)
    setup_render(scn, res)
    L = setup_light(scn)

    # ---------------- pass dữ liệu (EXR float, không view transform)
    times = {}
    L['sun'].hide_render = True
    scn.world = L['black']
    set_pass(S, 'base')
    base, times['base'] = render_float(scn, WORK / 'turf_base.exr', 24, False)
    set_pass(S, 'z')
    zf, times['z'] = render_float(scn, WORK / 'turf_z.exr', 24, False)
    fr, times['id'] = coverage_maps(S, scn, 'full')
    set_pass(S, 'ao')
    ao, times['ao'] = render_float(scn, WORK / 'turf_ao.exr', CFG['ao_samples'], True)
    times = {k: round(v, 1) for k, v in times.items()}
    log('pass dữ liệu (s):', times)

    # ---------------- albedo = base × (0,55 + 0,45·AO), hiệu chỉnh kênh về mean đích
    ao1 = np.clip(ao.mean(2), 0, 1)
    alb_lin = base * (AO_LO + AO_HI * ao1)[..., None]
    pre = (l2s(alb_lin) * 255).reshape(-1, 3).mean(0)
    gains = np.array(solve_gain(alb_lin, TARGET_SRGB))
    enc = l2s(alb_lin * gains)
    alb8 = np.clip(np.round(enc * 255), 0, 255).astype(np.uint8)
    mean8 = alb8.reshape(-1, 3).mean(0)
    lum = (alb8[..., 0] * 0.2126 + alb8[..., 1] * 0.7152 + alb8[..., 2] * 0.0722).ravel()
    pct = np.percentile(lum, [10, 50, 90])
    cov, cls = class_map(fr)
    clipped = float((enc >= 1.0).mean())
    log('albedo: mean trước gain %s · gains %s · mean 8-bit %s · clip %.5f' % (
        pre.round(1), gains.round(3), mean8.round(2), clipped))
    log('phủ:', {k: round(v, 4) for k, v in cov.items()})
    log('AO: mean %.3f · p10/50/90 %s' % (ao1.mean(), np.percentile(ao1, [10, 50, 90]).round(3)))
    # ảnh chẩn đoán: màu nền thô (chưa AO), bản đồ lớp, height 8-bit (để mắt xem — bản gốc là 16-bit)
    hgt_preview = np.clip(zf[..., 0] / S.Hmax, 0, 1)
    write_png(OUT / 'diag' / 'turf-base-raw.png', np.clip(np.round(l2s(base) * 255), 0, 255).astype(np.uint8))
    write_png(OUT / 'diag' / 'turf-id.png', (np.stack([fr[k] for k in CLASSES], -1) @ np.array([ID_COL[k] for k in CLASSES]) * 255).round().clip(0, 255).astype(np.uint8))
    write_png(OUT / 'diag' / 'turf-height-8bit.png', np.clip(np.round(hgt_preview * 255), 0, 255).astype(np.uint8)[..., None])
    # ---------------- masters
    sizes = {}
    f_alb, f_lit = OUT / ('turf-alb-%d.png' % res), OUT / ('turf-lit-%d.png' % res)
    f_hgt, f_ao = OUT / ('turf-height-%d.png' % res), OUT / ('turf-ao-%d.png' % res)
    sizes['alb'] = write_png(f_alb, alb8)
    hgt = np.clip(zf[..., 0] / S.Hmax, 0, 1)
    sizes['height'] = write_png(f_hgt, np.round(hgt * 65535).astype(np.uint16)[..., None])
    sizes['ao'] = write_png(f_ao, np.clip(np.round(ao1 * 255), 0, 255).astype(np.uint8)[..., None])
    log('ghi alb/height/ao (byte):', sizes, '· Hmax %.3f m · z đỉnh nhìn thấy %.3f m' % (S.Hmax, zf[..., 0].max()))

    k = max(1, res // 512)
    alb512 = box_down(alb8.astype(np.float64), k)
    hgt512 = box_down(hgt, k)
    write_png(OUT / 'diag' / 'turf-alb-512.png', np.round(alb512).astype(np.uint8))
    one = box_down(alb8.astype(np.float64), max(1, res // 1024))
    row = np.concatenate([one, one], 1)
    two = np.concatenate([row, row], 0)
    sizes['tiled2x2'] = write_png(OUT / 'turf-tiled-2x2.png', np.round(two).astype(np.uint8))
    r = res // 2
    wrap = np.arange(-r, r) % res                               # cửa sổ 100% quanh góc 4 tile gặp nhau
    write_png(OUT / 'diag' / 'turf-seam-cross-100pct.png', alb8[np.ix_(wrap, wrap)])
    cw = min(1024, res)
    x0, y0 = int(res * 0.31), int(res * 0.21)                   # crop 100% đại diện (cụm dày lẫn thưa)
    x0, y0 = min(x0, res - cw), min(y0, res - cw)
    write_png(OUT / 'diag' / 'turf-alb-100pct-crop.png', alb8[y0:y0 + cw, x0:x0 + cw])
    seam = seam_metrics(alb8.astype(np.float64))
    log('seam:', seam)
    byclass = {}
    for i, nm in enumerate(CLASSES):
        m = cls == i
        if m.sum():
            byclass[nm] = dict(frac=round(float(m.mean()), 4), mean_srgb=[round(float(v), 1) for v in alb8[m].astype(np.float64).mean(0)])
    log('mean sRGB theo lớp:', byclass)

    # ---------------- beauty (AgX) + preview + look
    set_pass(S, 'beauty')
    scn.world, L['sun'].hide_render = L['sky'], False
    times['lit'] = round(render_png(scn, f_lit, res, res, CFG['lit_samples']), 1)
    times.update({'pv_' + k2: v for k2, v in preview_sheet(scn, S, L, alb512, hgt512, OUT / 'turf-preview-oblique.png').items()})
    log('beauty + preview (s):', {k2: times[k2] for k2 in times if k2.startswith(('lit', 'pv_'))})
    if not A.no_look and not A.quick:
        try:
            run_look('TurfCentre', OUT / 'diag' / 'look', 'three_quarter,front,game', 'textured,clay,silhouette', 420, 32, 'turf', dev != 'CPU')
        except Exception as e:
            log('look lỗi:', repr(e))
        try:
            rep = runpy.run_path(str(SKILL / 'blender_audit.py'))['audit'](target='TurfCentre', quiet=False)
            (OUT / 'diag' / 'audit.json').write_text(json.dumps(rep, ensure_ascii=False, indent=1, default=list), encoding='utf-8')
        except Exception as e:
            log('audit lỗi:', repr(e))

    # ---------------- bằng chứng vòng + số đo
    rd = OUT / 'diag' / ('round-%d' % A.round if A.round else 'final')
    rd.mkdir(parents=True, exist_ok=True)
    for f in ('turf-alb-100pct-crop.png', 'turf-seam-cross-100pct.png', 'turf-alb-512.png'):
        shutil.copyfile(OUT / 'diag' / f, rd / f)
    node_tool('extract', str(f_lit), str(rd / 'turf-lit-100pct-crop.png'), x0, y0, cw, cw)
    spec = dict(out=str(WORK / 'scales.png'), width=512 * 3 + 16, height=512 + 34, background='#404040',
                tiles=[dict(file=str(OUT / 'diag' / 'turf-alb-512.png'), left=0, top=34),
                       dict(file=str(OUT / 'diag' / 'turf-alb-512.png'), left=520, top=34, mid=128, width=512, height=512, kernel='nearest'),
                       dict(file=str(f_lit), left=1040, top=34, width=512, height=512)],
                texts=[dict(text='ALBEDO 512 (engine res, 160 px/m)', left=0, top=6, w=512, h=28, size=17),
                       dict(text='MINIFIED x4 (13 m tile: only blotches survive)', left=520, top=6, w=512, h=28, size=17),
                       dict(text='LIT 512 (Cycles beauty)', left=1040, top=6, w=512, h=28, size=17)])
    (WORK / 'scales_spec.json').write_text(json.dumps(spec), encoding='utf-8')
    node_tool('compose', str(WORK / 'scales_spec.json'))
    shutil.copyfile(WORK / 'scales.png', rd / 'scales.png')
    if not A.round:
        shutil.copyfile(WORK / 'scales.png', OUT / 'diag' / 'scales.png')
    sharp = node_stats(f_alb, f_ao, f_lit, OUT / 'turf-tiled-2x2.png')
    verify = node_verify(f_alb, f_hgt, f_ao, f_lit, OUT / 'turf-tiled-2x2.png', OUT / 'turf-preview-oblique.png')
    log('giải mã độc lập (sharp):', {k: 'OK %dx%d %s %s min/max %s/%s' % (v['w'], v['h'], v['depth'], v['space'], v['min'][0], v['max'][0]) for k, v in verify.items()})
    diag = dict(round=A.round, cfg=CFG, device=dev, res=res, blades=int(CFG['blades']),
                straw_blades=int(round(CFG['blades'] * CFG['straw'] / (1 - CFG['straw']))),
                verts_per_tile=S.verts, tris_per_tile=S.tris, Hmax_m=round(S.Hmax, 4), render_sec=times,
                albedo_mean_srgb=[round(float(v), 2) for v in mean8],
                albedo_mean_before_gain=[round(float(v), 2) for v in pre], channel_gains=[round(float(g), 4) for g in gains],
                luminance_p10_p50_p90=[round(float(v), 1) for v in pct], clipped_frac=round(clipped, 6),
                coverage=cov, mean_srgb_by_class=byclass, AO_mean=round(float(ao1.mean()), 4),
                AO_p10_p50_p90=[round(float(v), 3) for v in np.percentile(ao1, [10, 50, 90])], seam=seam,
                height_png=png_header(f_hgt), file_bytes=sizes, sharp_independent_stats=sharp, png_decode_verify=verify)
    (rd / 'stats.json').write_text(json.dumps(diag, indent=1), encoding='utf-8')
    if A.round:
        path = OUT / 'diag' / 'rounds.json'
        hist = json.loads(path.read_text(encoding='utf-8')) if path.exists() else []
        hist.append(diag)
        path.write_text(json.dumps(hist, indent=1), encoding='utf-8')
    (OUT / 'turf-stats.json').write_text(json.dumps(diag, indent=1), encoding='utf-8')
    log('TURF_DONE', str(OUT), 'tổng %.1fs' % (time.time() - T0))


if __name__ == '__main__':
    try:
        main()
    except Exception:
        import traceback
        traceback.print_exc()
        sys.exit(1)
