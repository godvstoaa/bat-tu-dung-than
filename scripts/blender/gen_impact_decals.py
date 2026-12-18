# -*- coding: utf-8 -*-
# ============================================================================
#  gen_impact_decals.py — ATLAS DECAL VA CHẠM «Huyền Quán» (Đạo Diễn Va Chạm)
#  Việc «CỎ GIỐNG THẬT toàn game + …» (ZCode) · dòng §1 WORK_RULES.md · thiết kế:
#  output/flora-char-2026-11-25/design/impact/impact-design.md §10.
#
#  Ra MỘT atlas 1024² RGBA (4×4 ô 256²) + public/models/impact-decals-cells.json:
#    0–2 nứt đất (nhẹ / vừa / nặng)      3–5 nứt đá lát (3 mức)        6–8 hố lõm (nhỏ / vừa / to)
#    9–10 dấu giày vải trái / phải      11 dấu móng ngựa               12 vòng cỏ dập
#    13 vệt bụi                          14 dấu giày trên tuyết         15 dự phòng (trống)
#
#  CÁCH LÀM (luật 3D: dựng Blender trước, mọi thứ từ hình khối thật):
#   1. Sinh MẢNH NỀN 3D THẬT bằng numpy: trường độ cao H (mét) + mặt nạ (khe / môi / nén / cục)
#      từ lưới nứt MOC (mỏng dần, nhánh con mảnh hơn mẹ, nối ngang thành mảng, mép vụn), hố,
#      dấu chân (đa giác + trường khoảng cách), cục đất / sỏi là lưới riêng.
#   2. Nướng top-down TRỰC GIAO bằng Cycles (GPU): vật liệu phát xạ albedo × AO quét tia thật
#      2 cự ly (bóng trong khe, hố, chân cục) → EXR float; alpha = độ phủ hình học.
#   3. Hậu kỳ: xuống mẫu 4×4 (không nhân alpha), alpha thiết kế theo mặt nạ (mép vỡ bởi nhiễu,
#      lề trong ≥ 10 px), loang RGB ≥ 8 px dưới pixel trong suốt → không viền tối → WebP.
#   4. Bảng nhìn blender_look.py (textured / clay / silhouette) + ảnh TRONG BỐI CẢNH Cycles
#      (decal trên nền khớp: đất, đá lát, lối mòn, cỏ, tuyết; camera game 10 m / 30° và 1,5 m).
#
#  Chạy (Blender 5.2.4 headless):
#    blender -b --python scripts/blender/gen_impact_decals.py -- [--round r1] [--only 0,1,2]
#             [--quick] [--no-look] [--no-ctx] [--stage all|fields|render|post|look|ctx|sheet]
#  Ra: public/models/impact-decals-atlas.webp, impact-decals-cells.json ;
#      output/flora-char-2026-11-25/impact-assets/<round>/ (atlas PNG, bảng nhìn, bối cảnh, contact sheet, stats)
# ============================================================================
import bpy, sys, os, math, json, time, random, shutil, subprocess, hashlib, argparse
import numpy as np
from mathutils import Vector, Matrix

T0 = time.time()
SKILL_SCRIPTS = r'C:/Users/User/.claude/skills/aaa-web-game/scripts'
AT, CELL = 1024, 256                      # atlas 1024² = 4×4 ô 256²
COLS, ROWS = 4, 4


def parse_args():
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    p = argparse.ArgumentParser()
    p.add_argument('--out', default=None, help='thư mục ra (mặc định output/flora-char-2026-11-25/impact-assets)')
    p.add_argument('--models', default=None, help='thư mục model (mặc định public/models) — nơi ghi atlas + json')
    p.add_argument('--work', default=None, help='thư mục tạm (mặc định %TEMP%/hq-impact-assets/decals)')
    p.add_argument('--round', default='r1')
    p.add_argument('--only', default='', help='chỉ nướng lại các ô này (vd 0,1,2); ô khác dùng EXR đã nướng')
    p.add_argument('--cells', default='', help='CHỈ LÀM các ô này, ô khác để trống (chỉ để thử / gỡ lỗi)')
    p.add_argument('--res', type=int, default=0, help='độ phân giải nướng mỗi ô (mặc định 1024)')
    p.add_argument('--samples', type=int, default=0, help='mẫu Cycles mỗi ô (mặc định 256)')
    p.add_argument('--quick', action='store_true', help='thử nhanh: 512² · 64 mẫu')
    p.add_argument('--no-look', action='store_true')
    p.add_argument('--no-ctx', action='store_true')
    p.add_argument('--no-sheet', action='store_true')
    p.add_argument('--stage', default='all')
    p.add_argument('--webp-q', type=int, default=92)
    return p.parse_args(argv)


A = parse_args()
REPO = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.abspath(A.out or os.path.join(REPO, 'output/flora-char-2026-11-25/impact-assets'))
MODELS = os.path.abspath(A.models or os.path.join(REPO, 'public/models'))
WORK = os.path.abspath(A.work or os.path.join(os.environ.get('TEMP', 'C:/Users/User/AppData/Local/Temp'), 'hq-impact-assets/decals'))
RND = A.round
RES = A.res or (512 if A.quick else 1024)
SAMPLES = A.samples or (64 if A.quick else 256)
NQ = 0.5 if A.quick else 1.0                 # hệ số độ phân giải lưới khi thử nhanh
for d in (OUT, os.path.join(OUT, RND), os.path.join(OUT, RND, 'look'), os.path.join(OUT, RND, 'ctx'), WORK):
    os.makedirs(d, exist_ok=True)


def log(*a):
    print('[impact-decal %6.1fs]' % (time.time() - T0), *a, flush=True)


def stage(k):
    return A.stage in ('all', k)


# ------------------------------------------------------------------ màu / toán
def hx(h):
    h = h.lstrip('#')
    return tuple(int(h[i:i + 2], 16) / 255.0 for i in (0, 2, 4))


def lin(c):
    f = lambda x: x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4
    return tuple(f(x) for x in c)


def L(h):
    return lin(hx(h)) + (1.0,)


def np_lin_to_srgb(a):
    a = np.clip(np.asarray(a, np.float32), 0.0, 1.0)
    return np.where(a <= 0.0031308, a * 12.92, 1.055 * np.power(np.maximum(a, 1e-8), 1 / 2.4) - 0.055).astype(np.float32)


def sstep(a, b, x):
    """smoothstep 0→1 từ a đến b (a > b được: đảo chiều)."""
    t = np.clip((np.asarray(x, np.float32) - a) / (b - a) if b != a else (x >= b), 0.0, 1.0)
    return (t * t * (3 - 2 * t)).astype(np.float32)


def ss(a, b, x):
    t = min(1.0, max(0.0, (x - a) / (b - a))) if b != a else (1.0 if x >= b else 0.0)
    return t * t * (3 - 2 * t)


def fs(m, ppm):
    """Tần số (chu kỳ / mẫu) của một kích thước tính bằng mét."""
    return 1.0 / (m * ppm)


# ------------------------------------------------------------------ nhiễu / làm mờ
def fnoise(shape, rng, beta=1.8, lo=0.0, hi=0.0, aniso=(1.0, 1.0)):
    """Trường ngẫu nhiên đẳng hướng, phổ liều lượng ∝ f^-beta (FFT), chuẩn hoá mean 0 · std 1.
    lo = cắt thông cao (bỏ vật lớn hơn 1/lo) · hi = cắt thông thấp (bỏ chi tiết nhỏ hơn 1/hi)."""
    H, W = int(shape[0]), int(shape[1])
    w = rng.standard_normal((H, W)).astype(np.float32)
    F = np.fft.rfft2(w)
    fy = (np.fft.fftfreq(H) * aniso[1]).astype(np.float32)[:, None]
    fx = (np.fft.rfftfreq(W) * aniso[0]).astype(np.float32)[None, :]
    f = np.sqrt(fx * fx + fy * fy)
    f[0, 0] = 1.0
    filt = np.power(f, -beta / 2.0, dtype=np.float32)
    if hi > 0:
        filt *= np.exp(-2.0 * (f / hi) ** 2)
    if lo > 0:
        filt *= (1.0 - np.exp(-2.0 * (f / lo) ** 2)).astype(np.float32)
    out = np.fft.irfft2(F * filt, s=(H, W)).astype(np.float32)
    out -= out.mean()
    out /= float(out.std()) + 1e-9
    return out


def _blur_axis(a, r, ax):
    a = np.moveaxis(a, ax, 0)
    p = np.pad(a, ((r + 1, r),) + ((0, 0),) * (a.ndim - 1), mode='edge')
    c = np.cumsum(p, axis=0, dtype=np.float64)
    out = ((c[2 * r + 1:] - c[:-2 * r - 1]) / (2 * r + 1)).astype(np.float32)
    return np.moveaxis(out, 0, ax)


def box_blur(a, r):
    a = np.asarray(a, np.float32)
    r = int(r)
    if r <= 0:
        return a
    return _blur_axis(_blur_axis(a, r, 0), r, 1)


def gauss(a, sigma_px):
    """Gauss xấp xỉ bằng 3 lần lọc hộp (boxesForGauss)."""
    a = np.asarray(a, np.float32)
    if sigma_px < 0.6:
        return a
    w = math.sqrt(12.0 * sigma_px ** 2 / 3.0 + 1.0)
    wl = int(math.floor(w))
    if wl % 2 == 0:
        wl -= 1
    wu = wl + 2
    for r in ((wl - 1) // 2, (wl - 1) // 2, (wu - 1) // 2):
        a = _blur_axis(_blur_axis(a, int(r), 0), int(r), 1)
    return a


def polar_sample(P, arr):
    """Lấy mẫu trường cực (nr × nth, kín theo θ) tại mỗi điểm của mảnh → (N, N)."""
    nr, nth = arr.shape
    X, Y = P.grid()
    r = np.hypot(X, Y)
    th = np.arctan2(Y, X)
    ir = np.clip((r / P.ext * (nr - 1)).astype(np.int64), 0, nr - 1)
    it = np.clip(((th + math.pi) / (2 * math.pi) * nth).astype(np.int64), 0, nth - 1)
    return arr[ir, it]


# ------------------------------------------------------------------ mảnh nền 3D (trường numpy)
class Patch:
    """Mảnh nền 3D: trường độ cao H (mét) + mặt nạ R khe / G môi / B nén / A cục-đáy trên lưới N×N,
    phủ [-ext, ext]² mét. DÒNG 0 = +y, CỘT 0 = -x → cùng chiều ảnh atlas chụp từ trên xuống."""

    def __init__(self, ext, N):
        self.N, self.ext = int(N), float(ext)
        self.ppm = (self.N / 2.0) / self.ext
        self.x0, self.y0 = -self.ext, self.ext
        t = (np.arange(self.N, dtype=np.float32) + 0.5) / self.N
        self.xs = self.x0 + t * 2 * self.ext
        self.ys = self.y0 - t * 2 * self.ext
        self.H = self.zeros()
        self.R, self.G, self.B, self.A = self.zeros(), self.zeros(), self.zeros(), self.zeros()

    def zeros(self):
        return np.zeros((self.N, self.N), np.float32)

    def grid(self):
        return np.meshgrid(self.xs, self.ys)

    def rng_of(self, seed):
        return np.random.default_rng(seed)

    def noise(self, rng, metres, width=1.0, beta=1.8, aniso=(1.0, 1.0)):
        """Nhiễu quanh kích thước `metres` (dải tần [1/(metres·width) … 1/(metres/width)])."""
        hi = fs(metres / math.sqrt(width), self.ppm)
        lo = fs(metres * math.sqrt(width), self.ppm)
        return fnoise((self.N, self.N), rng, beta=beta, lo=lo, hi=hi, aniso=aniso)

    def seg_windows(self, p, margin):
        """(cắt cửa sổ, toạ độ mét lưới 2D) cho từng đoạn của polyline p (n,2) mét."""
        p = np.asarray(p, np.float64)
        lo = np.minimum(p[:-1], p[1:]) - margin
        hi = np.maximum(p[:-1], p[1:]) + margin
        for k in range(len(p) - 1):
            j0 = int(max(0, math.floor((lo[k, 0] - self.x0) * self.ppm)))
            j1 = int(min(self.N, math.ceil((hi[k, 0] - self.x0) * self.ppm)))
            i0 = int(max(0, math.floor((self.y0 - hi[k, 1]) * self.ppm)))
            i1 = int(min(self.N, math.ceil((self.y0 - lo[k, 1]) * self.ppm)))
            if j1 <= j0 or i1 <= i0:
                continue
            xs = self.x0 + (np.arange(j0, j1, dtype=np.float64) + 0.5) / self.ppm
            ys = self.y0 - (np.arange(i0, i1, dtype=np.float64) + 0.5) / self.ppm
            yield k, (slice(i0, i1), slice(j0, j1)), np.meshgrid(xs, ys)

    def edge_fade(self, S, frac=0.045):
        """1 trong ô, → 0 tại khung ô (cách mép frac·S) — để alpha không chạm mép ô atlas."""
        X, Y = self.grid()
        d = np.minimum(S * 0.5 - np.abs(X), S * 0.5 - np.abs(Y))
        return sstep(0.0, frac * S, d)


def poly_fill(P, poly):
    """Tô đa giác (chẵn lẻ theo hàng) → mặt nạ bool N×N."""
    N, ppm = P.N, P.ppm
    cross = np.zeros((N, N + 1), np.int32)
    p = np.asarray(poly, np.float64)
    q = np.roll(p, -1, axis=0)
    for (ax, ay), (bx, by) in zip(p, q):
        if ay == by:
            continue
        ylo, yhi = (ay, by) if ay < by else (by, ay)
        i0 = max(0, int(math.floor((P.y0 - yhi) * ppm)))
        i1 = min(N - 1, int(math.ceil((P.y0 - ylo) * ppm)))
        if i1 < i0:
            continue
        ii = np.arange(i0, i1 + 1)
        yy = P.y0 - (ii + 0.5) / ppm
        t = (yy - ay) / (by - ay)
        ok = (t >= 0.0) & (t <= 1.0)
        xx = ax + (bx - ax) * t
        jj = np.clip(np.floor((xx - P.x0) * ppm).astype(np.int64) + 1, 1, N)
        np.add.at(cross, (ii[ok], jj[ok]), 1)
    return (np.cumsum(cross, axis=1)[:, 1:] % 2) == 1


def poly_sdf(P, poly, maxd, closed=True, fn=None):
    """Trường khoảng cách tới polyline (mét, kẹp maxd) → N×N. fn(dist, xs, ys, t, k, sl) ghi thêm."""
    D = np.full((P.N, P.N), float(maxd), np.float32)
    p = np.asarray(poly, np.float64)
    if closed:
        p = np.vstack([p, p[:1]])
    for k, sl, (xs, ys) in P.seg_windows(p, maxd):
        ax, ay = p[k]
        bx, by = p[k + 1]
        dx, dy = bx - ax, by - ay
        L2 = dx * dx + dy * dy
        t = np.clip(((xs - ax) * dx + (ys - ay) * dy) / L2, 0.0, 1.0) if L2 > 1e-12 else np.zeros_like(xs)
        d = np.hypot(xs - (ax + t * dx), ys - (ay + t * dy)).astype(np.float32)
        np.minimum(D[sl], d, out=D[sl])
        if fn is not None:
            fn(d, xs, ys, t, k, sl)
    return D


# ------------------------------------------------------------------ lưới nứt: MOC + ghi trường
def grow_net(rng, n_prim, r_core, L_range, w0, dep0, n_lev=2, p_br=9.0, curv=9.0, ds=0.003,
             w_tip=0.0005, start_out=0.0, ang_jit=0.14):
    """Sinh lưới nứt bằng MOC (random walk có độ cong tương quan) → list dict(p (n,2) m, hw (n,) m, dep (n,) m).
    · mảnh mẹ mọc từ vùng tâm (bán kính ≤ r_core), hướng tỏa ra nhưng góc LECH không đều;
    · rộng / sâu THON DẦN về ngọn, phồng-gầy dọc đường (pinch & swell);
    · nhánh con TẠO ĐỘNG tại góc 25–60°, mảnh hơn mẹ (0,5–0,72), ngắn hơn phần mẹ còn lại;
    · đường CONG MƯỢT (độ cong AR(1)), KHÔNG gãy zíc-zác."""
    out = []
    gap = 2 * math.pi / n_prim
    angs = []
    for _ in range(200):
        cand = np.sort(rng.uniform(0, 2 * math.pi, n_prim))
        d = np.diff(np.concatenate([cand, cand[:1] + 2 * math.pi]))
        if d.min() > gap * 0.5:
            angs = cand
            break
    else:
        angs = np.sort(rng.uniform(0, 2 * math.pi, n_prim))

    def grow(x, y, th, L, w_0, d_0, lev):
        n = max(6, int(L / ds))
        pts = np.empty((n + 1, 2))
        hw = np.empty(n + 1)
        dep = np.empty(n + 1)
        c = rng.normal(0, 0.3)
        phase = rng.uniform(0, 6.283)
        lam = rng.uniform(0.05, 0.15)
        s = 0.0
        for k in range(n + 1):
            pts[k] = (x, y)
            f = s / L
            taper = (1.0 - f) ** 0.62
            swell = 1.0 + 0.28 * math.sin(2 * math.pi * s / lam + phase) + 0.14 * math.sin(2 * math.pi * s / (lam * 0.37) + phase * 1.7)
            w = max(w_tip, w_0 * taper * max(0.45, swell))
            hw[k] = w
            dep[k] = max(0.0015, d_0 * (w / w_0) ** 0.75)
            if k == n:
                break
            c = c * 0.80 + rng.normal(0, 1) * 0.45
            th += c * curv * ds
            x += math.cos(th) * ds
            y += math.sin(th) * ds
            s += ds
            if lev < n_lev and 0.14 * L < s < 0.86 * L and rng.random() < p_br * ds:
                side = 1.0 if rng.random() < 0.5 else -1.0
                bl = (L - s) * rng.uniform(0.35, 0.78)
                grow(x, y, th + side * math.radians(rng.uniform(25, 60)), bl, w * rng.uniform(0.5, 0.72), dep[k] * 0.62, lev + 1)
        out.append(dict(p=pts, hw=hw, dep=dep, lev=lev))

    for a in angs:
        r0 = r_core * math.sqrt(rng.uniform(0.0, 1.0))
        if start_out > 0 and rng.random() < start_out:
            r0 = r_core * rng.uniform(1.2, 2.4)
        aa = a + rng.normal(0, ang_jit)
        L = rng.uniform(*L_range)
        grow(r0 * math.cos(aa), r0 * math.sin(aa), a + rng.normal(0, ang_jit), L, w0 * rng.uniform(0.8, 1.15), dep0 * rng.uniform(0.85, 1.1), 0)
    return out


def link_cracks(rng, prim, n_link_max=2, wfac=0.42):
    """Nối ngang giữa hai mảnh tỏa kề nhau → mảnh đất đa giác (góc T / Y), cong nhẹ phình ra ngoài."""
    out = []
    prim = sorted(prim, key=lambda c: math.atan2(c['p'].mean(0)[1], c['p'].mean(0)[0]))
    n = len(prim)
    for i in range(n):
        a, b = prim[i], prim[(i + 1) % n]
        for _ in range(int(rng.integers(0, n_link_max + 1))):
            u = rng.uniform(0.3, 0.95)
            ka = int(u * (len(a['p']) - 1))
            pa = a['p'][ka]
            ra = float(np.hypot(*pa))
            dd = np.abs(np.hypot(b['p'][:, 0], b['p'][:, 1]) - ra)
            kb = int(np.argmin(dd))
            if dd[kb] > 0.12:
                continue
            pb = b['p'][kb]
            if np.hypot(*(pb - pa)) < 0.05:
                continue
            m = (pa + pb) * 0.5
            mr = np.hypot(*m)
            ctrl = m * (1.0 + (0.18 + rng.uniform(-0.06, 0.08)) * (np.hypot(*(pb - pa)) * 0.5) / max(mr, 1e-6))
            t = np.linspace(0, 1, 14)[:, None]
            pts = (1 - t) ** 2 * pa + 2 * (1 - t) * t * ctrl + t ** 2 * pb
            wm = wfac * rng.uniform(0.8, 1.2) * min(a['hw'][ka], b['hw'][kb])
            s = np.linspace(0, 1, 14)
            hw = np.maximum(0.0005, wm * (0.5 + 0.5 * np.sin(math.pi * s) ** 0.5))
            dep = np.maximum(0.0015, min(a['dep'][ka], b['dep'][kb]) * 0.55 * (0.5 + 0.5 * np.sin(math.pi * s) ** 0.5))
            out.append(dict(p=pts, hw=hw, dep=dep, lev=3))
    return out


def stamp_cracks(P, cracks, rag=None, rag_amt=0.55, halo=None, lip_mult=2.4, lip_h=0.25, patchy=None, cut=None, raise_=None, core=None):
    """Ghi lưới nứt vào trường: khe (R), môi (G), đáy (cut), gờ môi (raise_), vùng lõi alpha (core)."""
    cut = cut if cut is not None else P.zeros()
    raise_ = raise_ if raise_ is not None else P.zeros()
    core = core if core is not None else P.zeros()
    ppm = P.ppm
    for cr in cracks:
        p, hw, dep = cr['p'], cr['hw'], cr['dep']
        lw_max = float(np.max(hw)) * lip_mult + 0.03
        for k, sl, (xs, ys) in P.seg_windows(p, lw_max + 0.012):
            ax, ay = p[k]
            bx, by = p[k + 1]
            dx, dy = bx - ax, by - ay
            L2 = dx * dx + dy * dy
            t = np.clip(((xs - ax) * dx + (ys - ay) * dy) / L2, 0.0, 1.0) if L2 > 1e-12 else np.zeros_like(xs)
            dist = np.hypot(xs - (ax + t * dx), ys - (ay + t * dy))
            hwt = np.maximum(1e-5, hw[k] + (hw[k + 1] - hw[k]) * t)
            dept = dep[k] + (dep[k + 1] - dep[k]) * t
            if rag is not None:
                dist = dist + rag[sl] * rag_amt * (hwt + 0.0025)
            rel = dist / hwt
            inside = np.clip(1.0 - rel * rel, 0.0, 1.0) ** 0.7
            np.maximum(cut[sl], (dept * inside).astype(np.float32), out=cut[sl])
            fis = np.clip((1.0 - rel) * hwt * ppm * 1.5, 0.0, 1.0)
            np.maximum(P.R[sl], fis.astype(np.float32), out=P.R[sl])
            u = dist - hwt
            pt = 1.0 if patchy is None else patchy[sl]
            lw = np.clip(hwt * lip_mult, 0.004, 0.032) * (0.65 + 0.7 * pt)
            lm = np.exp(-((u - 0.28 * lw) / (0.42 * lw)) ** 2) * (u >= 0.0) * np.clip(pt * 1.6, 0.0, 1.0)
            np.maximum(P.G[sl], lm.astype(np.float32), out=P.G[sl])
            np.maximum(raise_[sl], (np.minimum(lip_h * dept + 0.0008, 0.0075) * lm).astype(np.float32), out=raise_[sl])
            hw_ = halo if halo is not None else float(np.clip(3.2 * hwt.max(), 0.012, 0.05))
            cm = sstep(hw_, 0.0, np.maximum(u, 0.0))
            np.maximum(core[sl], cm.astype(np.float32), out=core[sl])
    return cut, raise_, core


def along_cracks(rng, cracks, n, off_range=(0.3, 2.6), ref=0.012):
    """Chọn n điểm dọc mép khe (cx, cy, kích thước ~ bề rộng khe) để rải vụn / cục đất."""
    lens = np.array([np.sum(np.hypot(*np.diff(c['p'], axis=0).T)) for c in cracks])
    wsum = np.array([np.mean(c['hw']) for c in cracks])
    wts = lens * (0.35 + wsum / 0.01)
    wts /= wts.sum()
    out = []
    for _ in range(n):
        ci = int(rng.choice(len(cracks), p=wts))
        c = cracks[ci]
        k = int(rng.integers(0, len(c['p']) - 1))
        t = rng.random()
        a, b = c['p'][k], c['p'][k + 1]
        px, py = a + (b - a) * t
        d = b - a
        nl = np.array([-d[1], d[0]]) / (np.hypot(*d) + 1e-9)
        side = 1.0 if rng.random() < 0.5 else -1.0
        o = c['hw'][k] + rng.uniform(*off_range) * ref
        out.append((px + nl[0] * o * side, py + nl[1] * o * side, float(c['hw'][k])))
    return out


# ------------------------------------------------------------------ lưới: mảnh nền, cục đất
def grid_mesh(name, Hc, Rc, Gc, Bc, Ac, ext, mat, smooth=True):
    """Lưới mảnh nền từ trường ở ĐỈNH (N+1)²: (x_j, y_i, z) — pháp tuyến +Z; màu đỉnh Col = mặt nạ."""
    n1 = Hc.shape[0]
    N = n1 - 1
    t = np.linspace(-ext, ext, n1, dtype=np.float32)
    X, Y = np.meshgrid(t, t)                      # dòng 0 = +y
    V = np.stack([X.ravel(), Y.ravel(), Hc.ravel()], 1).astype(np.float32)
    i, j = np.meshgrid(np.arange(N, dtype=np.int64), np.arange(N, dtype=np.int64), indexing='ij')
    base = (i * n1 + j).ravel()
    Q = np.stack([base, base + n1, base + n1 + 1, base + 1], 1).astype(np.int32)
    C = np.stack([Rc.ravel(), Gc.ravel(), Bc.ravel(), Ac.ravel()], 1).astype(np.float32)
    return make_mesh(name, V, Q, C, mat, smooth)


def make_mesh(name, V, Q, C, mat, smooth=True):
    """Tạo lưới nhanh bằng foreach_set. Q (m, k) chỉ số đỉnh (quad / tam giác lẫn nhau KHÔNG được: k cố định)."""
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
    if smooth:
        me.shade_smooth()
    if C is not None:
        at = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
        at.data.foreach_set('color', np.ascontiguousarray(C, np.float32).ravel())
    if mat is not None:
        me.materials.append(mat)
    return me


def corner(F):
    """Trường ở tâm mẫu (N×N) → ở đỉnh lưới (N+1)² (nhân hàng / cột cuối)."""
    return np.pad(F, ((0, 1), (0, 1)), mode='edge')


def sphere_dirs(S, R):
    """Hướng đơn vị lưới kinh-vĩ (2 cực + R vành) + mặt (quạt + quad)."""
    lats = [-90.0] + [-90 + 180 * (k + 1) / (R + 1) for k in range(R)] + [90.0]
    dirs = [(0.0, 0.0, -1.0)]
    rings = []
    for j in range(1, len(lats) - 1):
        rings.append(len(dirs))
        la = math.radians(lats[j])
        cl, sl_ = math.cos(la), math.sin(la)
        for i in range(S):
            lo = 2 * math.pi * i / S + 0.11 * j
            dirs.append((cl * math.cos(lo), cl * math.sin(lo), sl_))
    dirs.append((0.0, 0.0, 1.0))
    top = len(dirs) - 1
    faces = []
    r0 = rings[0]
    for i in range(S):
        faces.append((0, r0 + (i + 1) % S, r0 + i))
    for a, b in zip(rings, rings[1:]):
        for i in range(S):
            faces.append((a + i, a + (i + 1) % S, b + (i + 1) % S, b + i))
    rl = rings[-1]
    for i in range(S):
        faces.append((top, rl + i, rl + (i + 1) % S))
    F = []
    for f in faces:
        if len(f) == 3:
            F.append(f)
        else:
            F.append((f[0], f[1], f[2]))
            F.append((f[0], f[2], f[3]))
    return np.array(dirs, np.float32), np.array(F, np.int32)


def lump_geo(centres, radii, rng, S=10, R=5, rough=0.16, tilt=0.5):
    """Cục đất / sỏi / mảnh đá: ellipsoid gợn sóng 3 tầng (không phải cầu trơn), nghiêng ngẫu nhiên.
    centres (n,3) = TÂM; radii (n,3) bán trục. Trả dict(P (n,đỉnh,3) toạ độ thế giới, F (m,3) tam giác)."""
    n = len(centres)
    D, F = sphere_dirs(S, R)
    nd = len(D)
    N3 = D[None, :, :]
    rad = np.ones((n, nd), np.float32)
    for a, f in zip((0.11, 0.07, 0.045), (0.30, 0.52, 0.86)):
        d = rng.normal(size=(n, 3))
        d /= np.linalg.norm(d, axis=1, keepdims=True) + 1e-9
        ph = rng.uniform(0, 6.283, n)
        rad += (a * rough / 0.16 * np.sin(2 * math.pi * f * np.einsum('nk,njk->nj', d, N3) * 2.2 + ph[:, None])).astype(np.float32)
    P = N3 * rad[:, :, None] * np.asarray(radii, np.float32)[:, None, :]
    out = np.empty_like(P)
    for i in range(n):
        yaw, tx, ty = rng.uniform(0, 6.283), rng.normal(0, tilt * 0.35), rng.normal(0, tilt * 0.35)
        M = Matrix.Rotation(yaw, 3, 'Z') @ Matrix.Rotation(tx, 3, 'X') @ Matrix.Rotation(ty, 3, 'Y')
        out[i] = P[i] @ np.array(M, np.float32).T
    return dict(P=out + np.asarray(centres, np.float32)[:, None, :], F=F)


def lump_mesh(name, geo, idx, colour, mat):
    """Lưới từ một tập cục (idx) của lump_geo; colour (n,4) mặt nạ đỉnh theo TỪNG cục."""
    idx = np.asarray(idx, dtype=np.int64)
    nd, F = geo['P'].shape[1], geo['F']
    V = geo['P'][idx].reshape(-1, 3)
    Q = (np.arange(len(idx), dtype=np.int64)[:, None, None] * nd + F[None, :, :]).reshape(-1, 3).astype(np.int32)
    C = np.repeat(np.asarray(colour, np.float32)[idx], nd, axis=0)
    return make_mesh(name, V, Q, C, mat)


def strips_mesh(name, V, Q, C, mat):
    return make_mesh(name, np.asarray(V, np.float32).reshape(-1, 3), Q, np.asarray(C, np.float32).reshape(-1, 4), mat)


# ------------------------------------------------------------------ node (vật liệu)
class NT:
    """Trợ lý dựng node: mọi socket nhận giá trị constant hoặc socket khác."""

    def __init__(self, nt):
        self.nt = nt

    def node(self, t, loc=(0, 0), **kw):
        n = self.nt.nodes.new(t)
        n.location = loc
        for k, v in kw.items():
            setattr(n, k, v)
        return n

    def _sock(self, s):
        return s if hasattr(s, 'is_linked') or hasattr(s, 'node') else s

    def link(self, a, b):
        self.nt.links.new(a, b)

    def set(self, sock, v):
        if hasattr(v, 'bl_idname'):
            self.nt.links.new(v, sock)
        else:
            sock.default_value = v

    def math(self, op, a, b=None, c=None, clamp=False, loc=(0, 0)):
        n = self.node('ShaderNodeMath', loc, operation=op)
        n.use_clamp = clamp
        self.set(n.inputs[0], a)
        if b is not None:
            self.set(n.inputs[1], b)
        if c is not None:
            self.set(n.inputs[2], c)
        return n.outputs[0]

    def mix(self, a, b, fac, blend='MIX', loc=(0, 0)):
        m = self.node('ShaderNodeMix', loc, data_type='RGBA')
        m.blend_type = blend
        m.inputs['Factor'].default_value = 1.0
        self.set(m.inputs['Factor'], fac)
        ia = [i for i in m.inputs if i.name == 'A' and i.bl_idname == 'NodeSocketColor'][0]
        ib = [i for i in m.inputs if i.name == 'B' and i.bl_idname == 'NodeSocketColor'][0]
        self.set(ia, a)
        self.set(ib, b)
        return [o for o in m.outputs if o.name == 'Result' and o.bl_idname == 'NodeSocketColor'][0]

    def ramp(self, fac, a, b, loc=(0, 0)):
        """Thang tuyến tính kẹp 0..1: 0 tại a → 1 tại b (a > b = đảo)."""
        n = self.node('ShaderNodeMapRange', loc)
        n.clamp = True
        n.inputs['From Min'].default_value = float(a)
        n.inputs['From Max'].default_value = float(b)
        self.set(n.inputs['Value'], fac)
        return n.outputs['Result']

    def noise(self, vec, scale, detail=2.0, rough=0.5, loc=(0, 0)):
        n = self.node('ShaderNodeTexNoise', loc)
        n.inputs['Scale'].default_value = scale
        n.inputs['Detail'].default_value = detail
        n.inputs['Roughness'].default_value = rough
        self.set(n.inputs['Vector'], vec)
        return n.outputs['Fac']

    def voronoi(self, vec, scale, feature='F1', loc=(0, 0)):
        n = self.node('ShaderNodeTexVoronoi', loc, feature=feature)
        n.inputs['Scale'].default_value = scale
        self.set(n.inputs['Vector'], vec)
        return n

    def sep(self, col, loc=(0, 0)):
        n = self.node('ShaderNodeSeparateColor', loc)
        self.set(n.inputs['Color'], col)
        return n.outputs

    def attr(self, name='Col', loc=(-1500, 0)):
        a = self.node('ShaderNodeAttribute', loc, attribute_name=name)
        return a


def new_mat(name):
    old = bpy.data.materials.get(name)
    if old is not None:
        bpy.data.materials.remove(old)
    m = bpy.data.materials.new(name)
    nt = m.node_tree
    for n in list(nt.nodes):
        if n.type != 'OUTPUT_MATERIAL':
            nt.nodes.remove(n)
    out = next(n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL' and n.is_active_output)
    return m, NT(nt), out


# ------------------------------------------------------------------ bảng màu (sRGB hex → linear)
SOIL = dict(dark='#3c3022', mid='#524330', light='#68563e', crumb='#76644a', fiss='#261d15', lip='#706046',
            grain_l='#9c8b6e', grain_d='#2e261d', peb='#7d7568')
DIRT = dict(dark='#6a5740', mid='#806b4f', light='#967d5d', crumb='#a08a68', fiss='#2e241b', lip='#9a8664',
            grain_l='#c4b292', grain_d='#4a3d2e', peb='#8a8275')
STONE = dict(dark='#6f6960', mid='#948d80', light='#a89f8f', warm='#9a8a76', crumb='#b3a997', fiss='#2d2a26',
             lip='#aaa294', grain_l='#d2cab8', grain_d='#3a3631', peb='#8c8477')
SNOW = dict(dark='#c9d5de', mid='#e2eaf0', light='#eef3f6', crumb='#f4f7f9', fiss='#aebcc8', lip='#f6f9fb',
            grain_l='#ffffff', grain_d='#b9c6d0', peb='#d5dee5')


def pal_lin(pal):
    return {k: L(v) for k, v in pal.items()}


def albedo_soil(nt, P, M, pal):
    """Albedo đất (linear): loang lớn → vân vừa → cục nhỏ (Voronoi) → hạt cát sáng / khoáng tối;
    mặt nạ: R khe (đất dưới sẫm) · G môi (vụn khô sáng) · B nén (sẫm, mất hạt) · A cục / sỏi."""
    big = nt.noise(P, 5.5, 2.0, 0.5, (-900, 900))
    mid = nt.noise(P, 36.0, 3.0, 0.55, (-900, 650))
    lf = nt.noise(P, 1.5, 1.0, 0.5, (-900, 1150))
    vor = nt.voronoi(P, 170.0, 'SMOOTH_F1', (-900, 400)).outputs['Distance']
    spk = nt.noise(P, 640.0, 1.6, 0.6, (-900, 150))
    R, G, B, Ac = (nt.sep(M.outputs['Color'], (-1300, -300))[i] for i in range(3))
    A = M.outputs['Alpha']
    col = nt.mix(pal['dark'], pal['mid'], nt.ramp(big, 0.36, 0.64, (-650, 900)), loc=(-450, 900))
    col = nt.mix(col, pal['light'], nt.math('MULTIPLY', nt.ramp(mid, 0.55, 0.80, (-650, 650)), 0.5), loc=(-250, 900))
    col = nt.mix(col, pal['dark'], nt.math('MULTIPLY', nt.ramp(lf, 0.56, 0.80, (-650, 1150)), 0.45), loc=(-50, 900))
    col = nt.mix(col, pal['crumb'], nt.math('MULTIPLY', nt.ramp(vor, 0.34, 0.0, (-650, 400)), 0.30), loc=(150, 900))
    gl = nt.math('MULTIPLY', nt.ramp(spk, 0.585, 0.72, (-650, 150)), 0.55)
    gd = nt.math('MULTIPLY', nt.ramp(spk, 0.41, 0.29, (-650, -50)), 0.42)
    col = nt.mix(col, pal['grain_l'], gl, loc=(350, 900))
    col = nt.mix(col, pal['grain_d'], gd, loc=(550, 900))
    # nén: sẫm + bớt hạt
    press = nt.math('POWER', B, 0.85, loc=(-1300, -600))
    col = nt.mix(col, nt.mix(col, pal['dark'], 0.62, loc=(550, 1100)), press, loc=(750, 900))
    # khe: đất dưới / bóng
    col = nt.mix(col, pal['fiss'], nt.math('POWER', R, 0.75, loc=(-1300, -450)), loc=(950, 900))
    # môi: vụn khô
    col = nt.mix(col, pal['lip'], nt.math('MULTIPLY', G, 0.80, loc=(-1300, -750)), loc=(1150, 900))
    # cục đất (A=1, B<0.5): sáng khô; sỏi (A=1, B>0.5): xám đá
    peb = nt.math('MULTIPLY', A, nt.ramp(B, 0.45, 0.55, (-1300, -950)), loc=(-1100, -950))
    col = nt.mix(col, pal['crumb'], nt.math('MULTIPLY', nt.math('SUBTRACT', A, peb, loc=(-900, -900)), 0.42), loc=(1350, 900))
    col = nt.mix(col, pal['peb'], peb, loc=(1550, 900))
    return col, spk, vor


def albedo_stone(nt, P, M, pal):
    """Albedo đá hoa cương xám-be: loang, đốm khoáng tối / sáng theo ô Voronoi, bụi đất ở chỗ trũng;
    mặt nạ: R khe · G môi · B đá dập nát (tâm) · A mảnh văng (đá mới gãy, sáng)."""
    big = nt.noise(P, 3.2, 2.0, 0.5, (-900, 900))
    mid = nt.noise(P, 27.0, 3.0, 0.55, (-900, 650))
    lf = nt.noise(P, 1.2, 1.0, 0.5, (-900, 1150))
    dirt = nt.noise(P, 8.0, 2.0, 0.5, (-900, -1100))
    vc = nt.voronoi(P, 520.0, 'F1', (-900, 400))
    vd = vc.outputs['Distance']
    rnd = nt.sep(vc.outputs['Color'], (-650, 400))[0]
    R, G, B = (nt.sep(M.outputs['Color'], (-1300, -300))[i] for i in range(3))
    A = M.outputs['Alpha']
    col = nt.mix(pal['dark'], pal['mid'], nt.ramp(big, 0.36, 0.64, (-650, 900)), loc=(-450, 900))
    col = nt.mix(col, pal['light'], nt.math('MULTIPLY', nt.ramp(mid, 0.54, 0.80, (-650, 650)), 0.5), loc=(-250, 900))
    col = nt.mix(col, pal['warm'], nt.math('MULTIPLY', nt.ramp(lf, 0.55, 0.78, (-650, 1150)), 0.45), loc=(-50, 900))
    fall = nt.math('SUBTRACT', 1.0, nt.ramp(vd, 0.24, 0.46, (-650, 250)), loc=(-450, 250))
    dk = nt.math('MULTIPLY', fall, nt.math('SUBTRACT', 1.0, nt.ramp(rnd, 0.085, 0.135, (-650, 400)), loc=(-450, 400)), loc=(-250, 400))
    lt = nt.math('MULTIPLY', fall, nt.ramp(rnd, 0.80, 0.88, (-650, 550)), loc=(-250, 550))
    col = nt.mix(col, pal['grain_d'], nt.math('MULTIPLY', dk, 0.85), loc=(150, 900))
    col = nt.mix(col, pal['grain_l'], nt.math('MULTIPLY', lt, 0.70), loc=(350, 900))
    col = nt.mix(col, pal['grain_d'], nt.math('MULTIPLY', nt.ramp(dirt, 0.58, 0.80, (-650, -1100)), 0.38), loc=(550, 900))
    col = nt.mix(col, pal['dark'], nt.math('MULTIPLY', B, 0.35), loc=(750, 900))
    col = nt.mix(col, pal['fiss'], nt.math('POWER', R, 0.8, loc=(-1300, -450)), loc=(950, 900))
    col = nt.mix(col, pal['lip'], nt.math('MULTIPLY', G, 0.55), loc=(1150, 900))
    col = nt.mix(col, pal['crumb'], nt.math('MULTIPLY', A, 0.72), loc=(1350, 900))
    return col, vc


def albedo_snow(nt, P, M, pal):
    """Albedo tuyết: trắng xanh nhạt, hạt nhỏ; R = đáy dấu (tuyết nén: sẫm, xanh hơn);
    G = mép văng (tuyết rời: trắng nhất); A = cục tuyết; B = hạt sáng lấp lánh (không đổi màu)."""
    big = nt.noise(P, 9.0, 2.0, 0.5, (-900, 900))
    mid = nt.noise(P, 90.0, 3.0, 0.55, (-900, 650))
    spk = nt.noise(P, 700.0, 1.6, 0.6, (-900, 150))
    R, G, B, A = (nt.sep(M.outputs['Color'], (-1300, -300))[i] for i in range(3)) + (M.outputs['Alpha'],)
    col = nt.mix(pal['dark'], pal['mid'], nt.ramp(big, 0.30, 0.62, (-650, 900)), loc=(-450, 900))
    col = nt.mix(col, pal['light'], nt.ramp(mid, 0.50, 0.80, (-650, 650)), loc=(-250, 900))
    col = nt.mix(col, pal['grain_l'], nt.math('MULTIPLY', nt.ramp(spk, 0.62, 0.78, (-650, 150)), 0.5, clamp=True), loc=(350, 900))
    col = nt.mix(col, pal['lip'], nt.math('MULTIPLY', G, 0.85), loc=(950, 900))
    col = nt.mix(col, pal['fiss'], nt.math('MULTIPLY', nt.math('POWER', R, 0.9), 0.62), loc=(1150, 900))
    col = nt.mix(col, pal['crumb'], nt.math('MULTIPLY', A, 0.8), loc=(1350, 900))
    return col, spk, None


def mat_data(name, albedo_fn, ao, tint_ao=None):
    """Vật liệu NƯỚNG: phát xạ albedo × AO^p (2–3 cự ly quét tia thật). tint_ao = (r,g,b) nhân theo (1−AO) (bóng lạnh)."""
    m, nt, out = new_mat(name)
    geo = nt.node('ShaderNodeNewGeometry', (-1700, 600))
    at = nt.attr('Col', (-1700, -300))
    col, spk, vor = albedo_fn(nt, geo.outputs['Position'], at)
    last = None
    for i, (dist, pw, smp) in enumerate(ao):
        n = nt.node('ShaderNodeAmbientOcclusion', (-200, -1500 - 300 * i))
        n.inputs['Distance'].default_value = float(dist)
        try:
            n.samples = int(smp)
        except Exception:
            pass
        f = nt.math('POWER', n.outputs['AO'], pw, loc=(50, -1500 - 300 * i))
        if tint_ao is not None and i == 0:
            sh = nt.mix((1.0, 1.0, 1.0, 1.0), tuple(tint_ao) + (1.0,), nt.math('SUBTRACT', 1.0, n.outputs['AO'], loc=(50, -1750)), loc=(300, -1650))
            f = nt.mix(f, sh, 1.0, 'MULTIPLY', loc=(500, -1600))
        col = nt.mix(col, f, 1.0, 'MULTIPLY', loc=(1000 + 250 * i, 900))
    em = nt.node('ShaderNodeEmission', (1900, 600))
    em.inputs['Strength'].default_value = 1.0
    nt.link(col, em.inputs['Color'])
    nt.link(em.outputs['Emission'], out.inputs['Surface'])
    return m


def mat_lit(name, albedo_fn, rough=0.92, spec=0.25, bump=0.45, bdist=0.0025):
    """Vật liệu chiếu sáng (bảng nhìn textured / ảnh bối cảnh): Principled + bump hạt."""
    m, nt, out = new_mat(name)
    geo = nt.node('ShaderNodeNewGeometry', (-1700, 600))
    at = nt.attr('Col', (-1700, -300))
    col, spk, vor = albedo_fn(nt, geo.outputs['Position'], at)
    b = nt.node('ShaderNodeBsdfPrincipled', (1900, 600))
    b.inputs['Roughness'].default_value = rough
    b.inputs['Specular IOR Level'].default_value = spec
    b.inputs['Metallic'].default_value = 0.0
    nt.link(col, b.inputs['Base Color'])
    if spk is not None:
        bn = nt.node('ShaderNodeBump', (1500, -500))
        bn.inputs['Strength'].default_value = bump
        bn.inputs['Distance'].default_value = bdist
        h = spk
        if vor is not None:
            h = nt.math('MULTIPLY_ADD', spk, 0.6, nt.math('MULTIPLY', vor if not hasattr(vor, 'outputs') else vor.outputs['Distance'], 1.6, loc=(1100, -700)), loc=(1300, -600))
        nt.link(h, bn.inputs['Height'])
        nt.link(bn.outputs['Normal'], b.inputs['Normal'])
    nt.link(b.outputs['BSDF'], out.inputs['Surface'])
    return m


# ------------------------------------------------------------------ mạng đa giác Voronoi (khe nứt khô)
def vor_edge(P, cell, rng, warp=None, warp_amt=0.3, jitter=0.92):
    """Khoảng cách (mét) tới mép đa giác Voronoi gần nhất (ô lưới lệch ngẫu nhiên, mỗi mẫu chỉ cần 9 ô quanh).
    warp = (wy, wx) trường nhiễu → mép CONG (domain warp) thay vì đoạn thẳng. Ô `cell` mét."""
    N, ppm = P.N, P.ppm
    c = max(4.0, cell * ppm)
    nc = int(N / c) + 4
    ox = (rng.random((nc, nc)) * jitter).astype(np.float32)
    oy = (rng.random((nc, nc)) * jitter).astype(np.float32)
    ii, jj = np.meshgrid(np.arange(N, dtype=np.float32), np.arange(N, dtype=np.float32), indexing='ij')
    gx, gy = jj / c, ii / c
    del ii, jj
    if warp is not None:
        gx = gx + warp[0] * warp_amt
        gy = gy + warp[1] * warp_amt
    cx = np.floor(gx).astype(np.int32)
    cy = np.floor(gy).astype(np.int32)
    fx, fy = gx - cx, gy - cy
    d1 = np.full((N, N), 1e9, np.float32)
    d2 = d1.copy()
    for dy in (-1, 0, 1):
        for dx in (-1, 0, 1):
            cx2 = np.clip(cx + dx, 0, nc - 1)
            cy2 = np.clip(cy + dy, 0, nc - 1)
            sx = dx + ox[cy2, cx2] - fx
            sy = dy + oy[cy2, cx2] - fy
            d = sx * sx + sy * sy
            closer = d < d1
            d2 = np.where(closer, d1, np.minimum(d2, d))
            d1 = np.where(closer, d, d1)
    return (np.sqrt(d2) - np.sqrt(d1)) * 0.5 * c / ppm


def stamp_net(P, edge, hw, dep, rag, cut, raise_, core, lip_mult=2.2, lip_h=0.25, core_w=0.010, core_k=1.0):
    """Ghi mạng khe đa giác: hw / dep là TRƯỜNG (mét) — rộng không đều theo từng cạnh, mở rộng gần tâm va chạm."""
    e = edge + rag * (hw * 0.5 + 0.0006)
    rel = e / np.maximum(hw, 1e-5)
    ins = np.clip(1.0 - rel * rel, 0.0, 1.0) ** 0.7
    np.maximum(cut, (dep * ins).astype(np.float32), out=cut)
    np.maximum(P.R, np.clip((1.0 - rel) * hw * P.ppm * 1.5, 0.0, 1.0).astype(np.float32), out=P.R)
    u = np.maximum(e - hw, 0.0)
    lw = np.clip(hw * lip_mult, 0.0025, 0.022)
    lm = np.exp(-((u - 0.28 * lw) / (0.42 * lw)) ** 2)
    np.maximum(P.G, lm.astype(np.float32), out=P.G)
    np.maximum(raise_, (np.minimum(lip_h * dep + 0.0006, 0.006) * lm).astype(np.float32), out=raise_)
    cm = sstep(core_w, 0.0, u).astype(np.float32) * core_k
    np.maximum(core, cm, out=core)
    return cut, raise_, core


def sample_at(P, F, x, y):
    j = np.clip(((np.asarray(x) + P.ext) * P.ppm - 0.5).astype(np.int64), 0, P.N - 1)
    i = np.clip(((P.y0 - np.asarray(y)) * P.ppm - 0.5).astype(np.int64), 0, P.N - 1)
    return F[i, j]


def hf_to_cell(F, P, S, out=CELL, k=4):
    """Trường HF (N×N, phủ [-ext, ext]²) → ô out×out của khung [-S/2, S/2]²: trung bình k×k mẫu song tuyến."""
    t = (np.arange(out * k, dtype=np.float64) + 0.5) / (out * k)
    u = -S * 0.5 + t * S
    j = (u + P.ext) * P.ppm - 0.5
    i = (P.y0 - u) * P.ppm - 0.5
    j0 = np.clip(np.floor(j).astype(np.int64), 0, P.N - 1)
    i0 = np.clip(np.floor(i).astype(np.int64), 0, P.N - 1)
    tj = (j - j0).astype(np.float32)
    ti = (i - i0).astype(np.float32)
    a = F[np.ix_(i0, j0)]
    b = F[np.ix_(i0, np.clip(j0 + 1, 0, P.N - 1))]
    c = F[np.ix_(np.clip(i0 + 1, 0, P.N - 1), j0)]
    d = F[np.ix_(np.clip(i0 + 1, 0, P.N - 1), np.clip(j0 + 1, 0, P.N - 1))]
    top = a + (b - a) * tj[None, :]
    bot = c + (d - c) * tj[None, :]
    g = top + (bot - top) * ti[:, None]
    return g.reshape(out, k, out, k).mean(axis=(1, 3)).astype(np.float32)


# ------------------------------------------------------------------ đặc tả 16 ô
CELLS = [
    dict(i=0, name='soil_crack_light', kind='soil_crack', size=1.6, tier='T1', seed=1101, sev=0, N=1536, crop=0.24),
    dict(i=1, name='soil_crack_medium', kind='soil_crack', size=2.1, tier='T2', seed=1102, sev=1, N=1792, crop=0.26),
    dict(i=2, name='soil_crack_heavy', kind='soil_crack', size=2.6, tier='T3', seed=1103, sev=2, N=2048, crop=0.28),
    dict(i=3, name='paving_crack_light', kind='paving_crack', size=1.4, tier='T2', seed=1201, sev=0, N=1536, crop=0.20),
    dict(i=4, name='paving_crack_medium', kind='paving_crack', size=1.9, tier='T3', seed=1202, sev=1, N=1792, crop=0.22),
    dict(i=5, name='paving_crack_heavy', kind='paving_crack', size=2.4, tier='T3', seed=1203, sev=2, N=2048, crop=0.24),
    dict(i=6, name='crater_small', kind='crater', size=0.4, tier='T1', seed=1301, sev=0, N=1024, crop=0.19),
    dict(i=7, name='crater_medium', kind='crater', size=0.9, tier='T2', seed=1302, sev=1, N=1536, crop=0.40),
    dict(i=8, name='crater_large', kind='crater', size=1.5, tier='T3', seed=1303, sev=2, N=2048, crop=0.62),
    dict(i=9, name='boot_print_left', kind='boot', size=0.36, tier='T0', seed=1401, foot='L', N=1024, crop=0.14),
    dict(i=10, name='boot_print_right', kind='boot', size=0.36, tier='T0', seed=1402, foot='R', N=1024, crop=0.14),
    dict(i=11, name='hoof_print', kind='hoof', size=0.2, tier='T0', seed=1501, N=1024, crop=0.078),
    dict(i=12, name='grass_ring', kind='grass_ring', size=1.1, tier='T1', seed=1601, N=768, crop=0.0),
    dict(i=13, name='dust_stain', kind='dust', size=0.9, tier='T0', seed=1701, N=512, crop=0.0),
    dict(i=14, name='snow_print_left', kind='snow_boot', size=0.36, tier='T0', seed=1801, foot='L', N=1024, crop=0.14),
    dict(i=15, name='spare', kind='spare', size=1.0, tier='T0', seed=1901, N=64, crop=0.0),
]
CELL_BY_NAME = {c['name']: c['i'] for c in CELLS}

SOIL_CRACK_PRM = [
    dict(n_prim=4, L=(0.26, 0.60), w0=0.0046, dep=0.010, dish_R=0.10, dish_d=0.010, n_lev=1, p_br=7.0, links=1, crumbs=45, clods=8, peb=16, zone_R=0.31, base_a=0.55),
    dict(n_prim=6, L=(0.36, 0.88), w0=0.0082, dep=0.017, dish_R=0.15, dish_d=0.017, n_lev=2, p_br=9.0, links=2, crumbs=120, clods=20, peb=22, zone_R=0.36, base_a=0.60),
    dict(n_prim=8, L=(0.48, 1.12), w0=0.0128, dep=0.026, dish_R=0.22, dish_d=0.026, n_lev=2, p_br=11.0, links=3, crumbs=240, clods=44, peb=26, zone_R=0.42, base_a=0.66),
]
PAVING_PRM = [
    dict(n_prim=3, L=(0.20, 0.52), w0=0.0023, dep=0.0055, pit_R=0.032, pit_d=0.0045, n_lev=1, p_br=6.0, step=(0.0010, 0.030), hairs=10, chips=14, zone_R=0.20, base_a=0.34),
    dict(n_prim=4, L=(0.30, 0.78), w0=0.0036, dep=0.0085, pit_R=0.048, pit_d=0.0075, n_lev=2, p_br=7.5, step=(0.0022, 0.040), hairs=22, chips=30, zone_R=0.25, base_a=0.36),
    dict(n_prim=5, L=(0.42, 1.05), w0=0.0050, dep=0.0125, pit_R=0.062, pit_d=0.0105, n_lev=2, p_br=9.5, step=(0.0035, 0.050), hairs=40, chips=52, zone_R=0.29, base_a=0.38),
]
CRATER_PRM = [dict(R=0.150, depth=0.030, n_clod=46, cracks=0), dict(R=0.350, depth=0.062, n_clod=130, cracks=4), dict(R=0.600, depth=0.100, n_clod=250, cracks=7)]
THATCH = dict(dark='#3a351f', mid='#514a2b', light='#665d35', crumb='#7c7045', fiss='#221e12', lip='#8c8152',
              grain_l='#a3965e', grain_d='#282414', peb='#6f6850')
STRAW = [(150, 134, 86), (132, 116, 72), (162, 146, 92), (116, 100, 60), (140, 122, 66), (108, 92, 54)]
DUST_TAN = '#b29a76'


# ------------------------------------------------------------------ dựng từng loại ô
def add_obj(name, me, coll):
    ob = bpy.data.objects.new(name, me)
    coll.objects.link(ob)
    return ob


def crop_tile(name, P, H, geo, lcol, ext_c, mat):
    """Ô nhìn cận (bảng nhìn textured / clay / silhouette): lát giữa mảnh nền full-res + cục nằm trong."""
    n1 = int(round(ext_c * 2 * P.ppm))
    c0 = (P.N - n1) // 2
    sl = slice(c0, c0 + n1 + 1)
    cc = lambda F: corner(F)[sl, sl]
    me = grid_mesh(name + '_tile', cc(H), cc(P.R), cc(P.G), cc(P.B), cc(P.A), ext_c, mat)
    obs = [add_obj(name + '_tile', me, lcol)]
    if geo is not None and len(geo['P']):
        cxs = geo['P'][:, :, 0].mean(1)
        cys = geo['P'][:, :, 1].mean(1)
        keep = np.where((np.abs(cxs) < ext_c - 0.004) & (np.abs(cys) < ext_c - 0.004))[0]
        if len(keep):
            obs.append(add_obj(name + '_lumps', lump_mesh(name + '_lumps', geo, keep, geo['col'], mat), lcol))
    return obs


def build_soil_crack(spec, mats, coll, lcoll):
    S, sev = spec['size'], spec['sev']
    pr = SOIL_CRACK_PRM[sev]
    N = max(256, int(spec['N'] * NQ) // 2 * 2)
    P = Patch(0.78 * S, N)
    rng = np.random.default_rng(spec['seed'])
    X, Y = P.grid()
    r = np.hypot(X, Y)
    ppm = P.ppm
    cut, raise_, core = P.zeros(), P.zeros(), P.zeros()
    # 1) nền: đất nén có cục, hơi gợn
    H = (0.0036 * P.noise(rng, 0.065, 6.0, 1.5) + 0.0013 * P.noise(rng, 0.009, 4.0, 1.2) + 0.00045 * P.noise(rng, 0.0016, 2.5, 1.0)).astype(np.float32)
    # 2) lòng chảo nén ở tâm va chạm
    rn = r * (1.0 + 0.14 * P.noise(rng, 0.05, 3.0) * (r < pr['dish_R'] * 2.2))
    dish = (1.0 - sstep(0.0, pr['dish_R'], rn)) ** 1.25
    H -= pr['dish_d'] * dish
    P.B = np.clip(dish * (0.80 + 0.30 * np.clip(0.5 + 0.25 * P.noise(rng, 0.05, 3.0), 0.0, 1.0)), 0.0, 1.0)
    # 3) mạng khe KHÔ CÓ SẴN (đa giác Voronoi mép cong) — mở rộng gần tâm
    w1, w2 = P.noise(rng, 0.20, 2.0), P.noise(rng, 0.20, 2.0)
    edge = vor_edge(P, 0.115 + 0.02 * sev, rng, warp=(w1, w2), warp_amt=0.32)
    rag = P.noise(rng, 0.0045, 3.0)
    n_mid = np.clip(0.5 + 0.30 * P.noise(rng, 0.075, 3.0), 0.0, 1.0)
    hw_n = (0.0013 + 0.0016 * n_mid) * (0.35 + 0.65 * sstep(0.62 * S, 0.0, r)) * (1.0 + 2.4 * dish) * (0.8 + 0.4 * n_mid)
    dep_n = (0.0045 + 0.005 * n_mid) * (1.0 + 1.6 * dish) * (0.4 + 0.6 * sstep(0.62 * S, 0.0, r))
    stamp_net(P, edge, hw_n.astype(np.float32), dep_n.astype(np.float32), rag, cut, raise_, core, core_w=0.0085, core_k=0.85)
    # 4) khe TỎA do va chạm (MOC: mảnh mẹ + nhánh + nối ngang)
    cracks = grow_net(rng, pr['n_prim'], pr['dish_R'] * 0.9, pr['L'], pr['w0'], pr['dep'], n_lev=pr['n_lev'], p_br=pr['p_br'], curv=8.5, start_out=0.22)
    cracks += link_cracks(rng, [c for c in cracks if c['lev'] == 0], pr['links'])
    if sev == 2:
        cracks += grow_net(rng, 6, pr['dish_R'] * 0.55, (0.05, 0.12), pr['w0'] * 0.42, pr['dep'] * 0.45, n_lev=0, curv=13.0, ang_jit=0.3)
    patchy = np.clip(0.5 + 0.30 * P.noise(rng, 0.055, 4.0), 0.0, 1.0)
    stamp_cracks(P, cracks, rag=rag, rag_amt=0.6, patchy=patchy, lip_mult=2.4, lip_h=0.28, cut=cut, raise_=raise_, core=core)
    H += raise_ - cut
    P.H = H
    # 5) vụn dọc mép khe + cục đất + sỏi (lưới thật)
    cr = along_cracks(rng, cracks, pr['crumbs'], off_range=(0.2, 2.2), ref=0.010)
    n = len(cr)
    cx = np.array([c[0] for c in cr]); cy = np.array([c[1] for c in cr]); hw = np.array([c[2] for c in cr])
    rr = np.maximum(0.0009, 0.16 * hw) * rng.uniform(0.6, 1.5, n)
    radii = np.stack([rr * rng.uniform(0.8, 1.3, n), rr * rng.uniform(0.8, 1.3, n), rr * rng.uniform(0.55, 0.9, n)], 1)
    for _ in range(pr['clods']):
        a, q = rng.uniform(0, 6.283), rng.uniform(0.25, 1.25) * pr['dish_R'] * (1.6 if sev else 1.3)
        cx = np.append(cx, q * math.cos(a)); cy = np.append(cy, q * math.sin(a))
        rr = rng.uniform(0.005, 0.013) * (0.7 + 0.5 * (1.0 - q / (pr['dish_R'] * 1.6)))
        radii = np.vstack([radii, [rr * rng.uniform(0.8, 1.25), rr * rng.uniform(0.8, 1.25), rr * rng.uniform(0.6, 0.95)]])
    for _ in range(pr['peb']):
        a, q = rng.uniform(0, 6.283), rng.uniform(0.0, 0.34) * S
        cx = np.append(cx, q * math.cos(a)); cy = np.append(cy, q * math.sin(a))
        rr = rng.uniform(0.0016, 0.0042)
        radii = np.vstack([radii, [rr, rr * rng.uniform(0.7, 1.0), rr * rng.uniform(0.45, 0.7)]])
    n_all = len(cx)
    col = np.zeros((n_all, 4), np.float32)
    col[:n, 1] = 0.9
    col[n:n + pr['clods'], 1] = 0.8
    col[n_all - pr['peb']:, 1] = 0.3
    col[:, 3] = 1.0
    col[n_all - pr['peb']:, 2] = 1.0
    z = sample_at(P, H, cx, cy) - radii[:, 2] * rng.uniform(0.22, 0.45, n_all)
    geo = lump_geo(np.stack([cx, cy, z], 1), radii, rng, S=10, R=5, rough=0.17, tilt=0.6)
    geo['col'] = col
    g = add_obj('%s_ground' % spec['name'], grid_mesh(spec['name'] + '_g', corner(H), corner(P.R), corner(P.G), corner(P.B), corner(P.A), P.ext, mats['data']), coll)
    l = add_obj('%s_lumps' % spec['name'], lump_mesh(spec['name'] + '_l', geo, np.arange(n_all), col, mats['data']), coll)
    # 6) alpha: lõi khe + vùng đất disturbo
    zone = sstep(pr['zone_R'] * S, pr['zone_R'] * S * 0.45, r * (1.0 + 0.20 * P.noise(rng, 0.16, 2.0)))
    zone = np.clip(zone * (0.55 + 0.75 * dish) + 0.45 * dish, 0.0, 1.0)
    look = crop_tile(spec['name'], P, H, geo, lcoll, min(spec['crop'], P.ext * 0.98), mats['lit'])
    meta = dict(zone_R=round(pr['zone_R'] * S, 3), crack_len_m=[round(float(len(c['p']) * 0.003), 3) for c in cracks if c['lev'] == 0],
                crack_w0_mm=round(2000 * pr['w0'], 1), n_cracks=len(cracks), dish_R=pr['dish_R'])
    return dict(spec=spec, objs=[g, l], look=look, msk=dict(core=core, zone=zone, base_a=pr['base_a']), P=P, meta=meta)


def build_paving_crack(spec, mats, coll, lcoll):
    S, sev = spec['size'], spec['sev']
    pr = PAVING_PRM[sev]
    N = max(256, int(spec['N'] * NQ) // 2 * 2)
    P = Patch(0.78 * S, N)
    rng = np.random.default_rng(spec['seed'])
    X, Y = P.grid()
    r = np.hypot(X, Y)
    cut, raise_, core = P.zeros(), P.zeros(), P.zeros()
    # nền: đá lát mòn — gợn nhẹ tần thấp + hạt mịn
    H = (0.0014 * P.noise(rng, 0.26, 5.0, 1.4) + 0.00028 * P.noise(rng, 0.007, 4.0, 1.0) + 0.00007 * P.noise(rng, 0.0012, 2.0, 0.8)).astype(np.float32)
    # hố dập (tâm va chạm): đá nát
    rn = r * (1.0 + 0.08 * P.noise(rng, pr['pit_R'] * 0.5, 3.0))
    pit = (1.0 - sstep(0.0, pr['pit_R'], rn)) ** 1.6
    H -= pr['pit_d'] * pit * (0.85 + 0.3 * np.clip(0.5 + 0.3 * P.noise(rng, 0.006, 3.0), 0.0, 1.0))
    P.B = np.clip(pit * 1.6, 0.0, 1.0) * (0.6 + 0.4 * np.clip(0.5 + 0.3 * P.noise(rng, 0.004, 2.0), 0.0, 1.0))
    rag = P.noise(rng, 0.0016, 3.0)
    patchy = np.clip(0.5 + 0.34 * P.noise(rng, 0.035, 4.0), 0.0, 1.0)
    # khe tỏa (thẳng hơn đất), một bên sụt
    cracks = grow_net(rng, pr['n_prim'], pr['pit_R'] * 0.9, pr['L'], pr['w0'], pr['dep'], n_lev=pr['n_lev'], p_br=pr['p_br'], curv=4.2,
                      start_out=0.0, ang_jit=0.10, w_tip=0.00035)
    for c in cracks:
        c['side'] = 1.0 if rng.random() < 0.5 else -1.0
    # vết nứt vòng quanh hố dập
    th = np.linspace(0, 2 * math.pi, 49)
    ring_r = pr['pit_R'] * 1.22 * (1.0 + 0.10 * rng.uniform(-1, 1, 49))
    cracks.append(dict(p=np.stack([ring_r * np.cos(th), ring_r * np.sin(th)], 1), hw=np.full(49, pr['w0'] * 0.55), dep=np.full(49, pr['dep'] * 0.55), lev=3, side=1.0))
    # khe tóc mảnh xung quanh
    hairs = grow_net(rng, pr['hairs'], pr['pit_R'] * 1.4, (0.05, 0.20), 0.00075, 0.0022, n_lev=0, p_br=0.0, curv=7.0, w_tip=0.00025, start_out=0.5, ang_jit=0.5)
    for c in hairs:
        c['side'] = 0.0
    allc = cracks + hairs
    # đáy khe + môi + lõi alpha
    cut, raise_, core = stamp_cracks(P, allc, rag=rag, rag_amt=0.45, patchy=patchy, lip_mult=1.9, lip_h=0.12, cut=cut, raise_=raise_, core=core, halo=0.016)
    # mảnh vỡ hai bên khe + sụt một bên (mảnh đá này thấp hơn mảnh kia): ghi theo từng đoạn
    step_h, step_w = pr['step']
    sink, spall = P.zeros(), P.zeros()
    for cr in allc:
        p, hw = cr['p'], cr['hw']
        for k, sl, (xs, ys) in P.seg_windows(p, step_w + 0.014):
            ax, ay = p[k]
            bx, by = p[k + 1]
            dx, dy = bx - ax, by - ay
            L2 = dx * dx + dy * dy
            t = np.clip(((xs - ax) * dx + (ys - ay) * dy) / L2, 0.0, 1.0)
            dist = np.hypot(xs - (ax + t * dx), ys - (ay + t * dy))
            hwt = np.maximum(1e-5, hw[k] + (hw[k + 1] - hw[k]) * t)
            cross = dx * (ys - ay) - dy * (xs - ax)
            sgn = np.sign(cross) * cr['side']
            u = dist - hwt
            # sụt: bên `side` của khe, giảm dần trong step_w
            if cr['side'] != 0.0:
                v = -step_h * (sgn > 0) * (1.0 - sstep(0.0, step_w, u)) * (0.7 + 0.6 * patchy[sl]) * (cr['lev'] < 3)
                np.minimum(sink[sl], v.astype(np.float32), out=sink[sl])
            # mảnh văng: dải vụn dọc mép, không liên tục
            sw = 0.004 + 0.009 * patchy[sl]
            sv = (u > 0) & (u < sw) & (patchy[sl] > 0.56)
            np.maximum(spall[sl], sv.astype(np.float32) * np.clip(1.0 - u / sw, 0.0, 1.0), out=spall[sl])
    H += raise_ - cut + sink - 0.0011 * spall
    P.H = H
    np.maximum(P.A, spall * 0.85, out=P.A)
    # mảnh đá vụn (lưới thật) dọc khe + quanh hố
    cr = along_cracks(rng, allc, pr['chips'], off_range=(0.4, 3.2), ref=0.006)
    n = len(cr)
    cx = np.array([c[0] for c in cr]); cy = np.array([c[1] for c in cr])
    rr = rng.uniform(0.0012, 0.0034, n)
    for _ in range(pr['chips'] // 2):
        a, q = rng.uniform(0, 6.283), pr['pit_R'] * rng.uniform(1.0, 1.9)
        cx = np.append(cx, q * math.cos(a)); cy = np.append(cy, q * math.sin(a)); rr = np.append(rr, rng.uniform(0.0010, 0.0026))
    n_all = len(cx)
    radii = np.stack([rr * rng.uniform(0.8, 1.4, n_all), rr * rng.uniform(0.8, 1.4, n_all), rr * rng.uniform(0.35, 0.7, n_all)], 1)
    col = np.zeros((n_all, 4), np.float32)
    col[:, 3] = 1.0
    z = sample_at(P, H, cx, cy) - radii[:, 2] * rng.uniform(0.15, 0.4, n_all)
    geo = lump_geo(np.stack([cx, cy, z], 1), radii, rng, S=8, R=3, rough=0.30, tilt=0.8)
    geo['col'] = col
    g = add_obj('%s_ground' % spec['name'], grid_mesh(spec['name'] + '_g', corner(H), corner(P.R), corner(P.G), corner(P.B), corner(P.A), P.ext, mats['data']), coll)
    l = add_obj('%s_lumps' % spec['name'], lump_mesh(spec['name'] + '_l', geo, np.arange(n_all), col, mats['data']), coll)
    zone = sstep(pr['zone_R'] * S, pr['zone_R'] * S * 0.3, r * (1.0 + 0.16 * P.noise(rng, 0.09, 2.0))) * (0.4 + 0.6 * pit)
    look = crop_tile(spec['name'], P, H, geo, lcoll, min(spec['crop'], P.ext * 0.98), mats['lit'])
    return dict(spec=spec, objs=[g, l], look=look, msk=dict(core=core, zone=zone, base_a=pr['base_a']), P=P,
                meta=dict(pit_R=pr['pit_R'], n_cracks=len(allc), crack_w0_mm=round(2000 * pr['w0'], 1)))


def build_crater(spec, mats, coll, lcoll):
    S, sev = spec['size'], spec['sev']
    pr = CRATER_PRM[sev]
    R, depth = pr['R'], pr['depth']
    N = max(256, int(spec['N'] * NQ) // 2 * 2)
    P = Patch(0.78 * S, N)
    rng = np.random.default_rng(spec['seed'])
    X, Y = P.grid()
    r = np.hypot(X, Y)
    # nền: đất
    H = (0.0034 * P.noise(rng, R * 0.45, 6.0, 1.5) + 0.0012 * P.noise(rng, R * 0.06, 4.0, 1.2) + 0.0004 * P.noise(rng, R * 0.012, 2.5, 1.0)).astype(np.float32)
    # hố: mép gồ ghề, lòng có vệt xói tỏa
    rn = r * (1.0 + 0.065 * P.noise(rng, R * 0.55, 3.0) + 0.025 * P.noise(rng, R * 0.14, 3.0))
    u = rn / R
    bowl = (1.0 - sstep(0.0, 1.0, u)) ** 1.08
    stri = polar_sample(P, fnoise((max(12, 10 * N // 512), max(64, 64 * N // 512)), rng, beta=1.0, aniso=(1.0, 0.22)))
    stri = np.clip(stri * (r > 0.06 * R), -3, 3) / 3.0
    H -= depth * bowl * (0.88 + 0.12 * np.clip(0.5 + 0.3 * P.noise(rng, R * 0.22, 3.0), 0.0, 1.0))
    H += 0.030 * depth * stri * bowl * sstep(0.15, 0.5, u)
    # vành nhô, gãy thành cục; ngoài: đất văng
    rim = np.exp(-((u - 1.035) / 0.165) ** 2) * np.clip(0.62 + 0.55 * P.noise(rng, R * 0.28, 3.0), 0.15, 1.4)
    H += 0.27 * depth * rim
    H += 0.045 * depth * P.noise(rng, R * 0.16, 3.0) * sstep(1.95, 1.05, u)
    P.H = H
    P.B = np.clip((1.0 - sstep(0.30, 1.0, u)) * (0.78 + 0.30 * np.clip(0.5 + 0.3 * P.noise(rng, R * 0.25, 3.0), 0.0, 1.0)), 0.0, 1.0)
    P.G = np.clip(rim * 1.1, 0.0, 1.0) * 0.9
    core = sstep(1.26, 0.97, u).astype(np.float32) * np.clip(0.80 + 0.35 * P.noise(rng, R * 0.2, 2.0), 0.0, 1.0)
    # khe nứt kéo ngoài vành (hố vừa / to): tỏa từ mép vành ra ngoài, ngắn, mảnh
    if pr['cracks']:
        cut, raise_ = P.zeros(), P.zeros()
        cc = []
        for i in range(pr['cracks']):
            a = 2 * math.pi * (i + rng.uniform(0.1, 0.9)) / pr['cracks']
            L = R * rng.uniform(0.35, 0.85)
            r0 = R * rng.uniform(0.92, 1.05)
            w0 = R * rng.uniform(0.018, 0.030)
            cc += grow_net(rng, 1, 0.0, (L, L), w0, depth * 0.14, n_lev=0, p_br=0.0, curv=9.0, w_tip=0.0005)
            d = cc[-1]
            bend = rng.uniform(-0.35, 0.35)
            tt = np.linspace(0, 1, len(d['p']))
            ang = a + bend * tt ** 1.5
            d['p'] = np.stack([np.cos(ang), np.sin(ang)], 1) * (r0 + L * tt)[:, None]
        stamp_cracks(P, cc, rag=P.noise(rng, R * 0.03, 3.0), rag_amt=0.6, patchy=np.clip(0.5 + 0.3 * P.noise(rng, R * 0.12, 3.0), 0, 1), lip_mult=2.2, lip_h=0.25, cut=cut, raise_=raise_, core=core)
        P.H = P.H + raise_ - cut
    # cục đất: dày ở vành, văng ra ngoài
    n = int(pr['n_clod'] * (0.25 if A.quick else 1.0))
    a = rng.uniform(0, 6.283, n)
    q = R * np.clip(1.02 + np.abs(rng.normal(0, 0.30, n)), 0.25, 1.9)
    cx, cy = q * np.cos(a), q * np.sin(a)
    rr = R * rng.uniform(0.028, 0.115, n) * (1.25 - 0.45 * np.clip(q / R - 0.8, 0, 1))
    radii = np.stack([rr * rng.uniform(0.8, 1.3, n), rr * rng.uniform(0.8, 1.3, n), rr * rng.uniform(0.55, 0.85, n)], 1)
    z = sample_at(P, P.H, cx, cy) - radii[:, 2] * rng.uniform(0.25, 0.5, n)
    geo = lump_geo(np.stack([cx, cy, z], 1), radii, rng, S=10, R=5, rough=0.17, tilt=0.6)
    col = np.zeros((n, 4), np.float32)
    col[:, 1] = rng.uniform(0.55, 0.95, n)
    col[:, 3] = 1.0
    geo['col'] = col
    g = add_obj('%s_ground' % spec['name'], grid_mesh(spec['name'] + '_g', corner(P.H), corner(P.R), corner(P.G), corner(P.B), corner(P.A), P.ext, mats['data']), coll)
    l = add_obj('%s_lumps' % spec['name'], lump_mesh(spec['name'] + '_l', geo, np.arange(n), col, mats['data']), coll)
    # alpha: lõi = hố + vành + quầng cục văng (mỗi cục một cửa sổ quanh nó)
    discs = np.zeros_like(core)
    ppm = P.ppm
    for i in range(n):
        rad = float(radii[i][0]) * 2.6
        i0 = max(0, int((P.y0 - cy[i] - rad) * ppm)); i1 = min(P.N, int((P.y0 - cy[i] + rad) * ppm) + 1)
        j0 = max(0, int((cx[i] - rad + P.ext) * ppm)); j1 = min(P.N, int((cx[i] + rad + P.ext) * ppm) + 1)
        if i1 <= i0 or j1 <= j0:
            continue
        sl = (slice(i0, i1), slice(j0, j1))
        dd = np.hypot(X[sl] - cx[i], Y[sl] - cy[i])
        np.maximum(discs[sl], sstep(rad, float(radii[i][0]) * 0.9, dd).astype(np.float32) * 0.92, out=discs[sl])
    zone = sstep(1.45, 0.85, u).astype(np.float32)
    look = crop_tile(spec['name'], P, P.H, geo, lcoll, min(spec['crop'], P.ext * 0.98), mats['lit'])
    return dict(spec=spec, objs=[g, l], look=look, msk=dict(core=np.maximum(core, discs), zone=zone, base_a=0.22), P=P,
                meta=dict(R=R, depth=depth, n_clods=n))


# ---- dấu chân
MED = [(0.00, 0.000), (0.02, 0.012), (0.05, 0.019), (0.09, 0.023), (0.14, 0.026), (0.20, 0.029), (0.27, 0.030), (0.34, 0.028), (0.41, 0.0235),
       (0.47, 0.0205), (0.52, 0.020), (0.58, 0.027), (0.65, 0.039), (0.72, 0.048), (0.79, 0.052), (0.85, 0.0525), (0.90, 0.051), (0.94, 0.0455),
       (0.97, 0.034), (0.99, 0.018), (1.00, 0.000)]
LAT = [(0.00, 0.000), (0.02, 0.012), (0.05, 0.019), (0.09, 0.0235), (0.14, 0.027), (0.20, 0.0295), (0.27, 0.0305), (0.34, 0.0305), (0.41, 0.030),
       (0.47, 0.0295), (0.52, 0.0295), (0.58, 0.0335), (0.65, 0.040), (0.72, 0.044), (0.79, 0.0445), (0.85, 0.042), (0.90, 0.037), (0.94, 0.0295),
       (0.97, 0.020), (0.99, 0.010), (1.00, 0.000)]


def smooth1(a, k=5):
    w = np.hanning(k + 2)[1:-1]
    w /= w.sum()
    return np.convolve(np.pad(a, (k // 2, k // 2), mode='edge'), w, mode='valid')


def foot_poly(foot='L', Lm=0.26, yaw_deg=7.0, var=0.0):
    """Đa giác gót giày vải (người 1,75 m, dài 26 cm): gót tròn, eo hẹp phía trong (vòm), ngón cái nhô,
    mũi xiên; ngón chỉ +y; chân TRÁI: cạnh trong (ngón cái) ở +x. Cài sẵn nghiêng ngón ra ngoài 7°."""
    s = np.linspace(0, 1, 121)
    k = np.array([p[0] for p in MED])
    med = smooth1(np.interp(s, k, np.array([p[1] for p in MED]) * (1 + var)), 7)
    lat = smooth1(np.interp(s, k, np.array([p[1] for p in LAT]) * (1 - var * 0.6)), 7)
    xc = -0.010 * s ** 2
    ym = (s - 0.5) * Lm
    poly = np.vstack([np.stack([xc + med, ym], 1), np.stack([xc - lat, ym], 1)[::-1]])
    if foot == 'R':
        poly[:, 0] *= -1.0
    a = math.radians(-yaw_deg if foot == 'L' else yaw_deg)
    c, sn = math.cos(a), math.sin(a)
    return np.stack([poly[:, 0] * c - poly[:, 1] * sn, poly[:, 0] * sn + poly[:, 1] * c], 1)


def hoof_poly(R=0.057, yaw_deg=0.0):
    """Dấu móng ngựa (~12 cm): tròn phía mũi, hai gót phồng, khấc giữa gót."""
    th = np.linspace(0, 2 * math.pi, 121)
    toe = np.cos(th - math.pi / 2)                      # 1 ở mũi
    heel = np.exp(-((np.mod(th + math.pi / 2 + math.pi, 2 * math.pi) - math.pi) / 0.42) ** 2)   # 1 ở gót (−y)
    rr = R * (0.935 + 0.065 * toe - 0.22 * heel)
    x, y = rr * np.cos(th) * 0.99, rr * np.sin(th) * 1.04
    a = math.radians(yaw_deg)
    return np.stack([x * math.cos(a) - y * math.sin(a), x * math.sin(a) + y * math.cos(a)], 1)


def print_fields(P, poly, wall_w=0.0045):
    """Trường dấu: khoảng cách có dấu (âm = trong), tường, mặt nạ trong."""
    inside = poly_fill(P, poly)
    D = poly_sdf(P, poly, 0.05)
    return np.where(inside, -D, D).astype(np.float32), inside


def build_print(spec, mats, coll, lcoll):
    kind, S = spec['kind'], spec['size']
    snow = kind == 'snow_boot'
    N = max(256, int(spec['N'] * NQ) // 2 * 2)
    P = Patch(0.78 * S, N)
    rng = np.random.default_rng(spec['seed'])
    X, Y = P.grid()
    snow_amp = 1.6 if snow else 1.0
    # nền: đất mềm (tuyết: mềm hơn, gợn to hơn)
    if snow:
        H = (0.0022 * P.noise(rng, 0.07, 5.0, 1.3) + 0.0007 * P.noise(rng, 0.008, 4.0, 1.0)).astype(np.float32)
    else:
        H = (0.0022 * P.noise(rng, 0.045, 5.0, 1.5) + 0.0009 * P.noise(rng, 0.007, 4.0, 1.2) + 0.0003 * P.noise(rng, 0.0014, 2.5, 1.0)).astype(np.float32)
    rag = P.noise(rng, 0.0018 if not snow else 0.0032, 3.0)
    if kind == 'hoof':
        poly = hoof_poly()
        sdf, inside = print_fields(P, poly)
        sdf = sdf + rag * (0.0010 + 0.0014 * np.clip(0.5 + 0.3 * P.noise(rng, 0.02, 3.0), 0.0, 1.0))
        r = np.hypot(X, Y)
        D = np.where(inside, 0.011, 0.0) + 0.016 * np.exp(-((sdf + 0.0065) / 0.0055) ** 2) * inside   # vành móng sâu, lòng nông
        frog = poly_fill(P, np.array([[0.0, 0.014], [0.017, -0.036], [-0.017, -0.036]]))
        wall = sstep(0.0030, -0.0025, sdf)
        Dm = D * (0.90 + 0.16 * np.clip(0.5 + 0.3 * P.noise(rng, 0.012, 3.0), 0.0, 1.0))
        frogm = gauss(frog.astype(np.float32), max(1.0, 0.0025 * P.ppm))     # nếp cổ ngựa: sống tam giác NGẮN trong lòng dấu
    else:
        poly = foot_poly(spec['foot'], yaw_deg=7.0 + rng.uniform(-1.5, 1.5), var=rng.uniform(-0.03, 0.03))
        sdf, inside = print_fields(P, poly)
        sdf = sdf + rag * 0.0009
        # toạ độ theo trục bàn chân (bỏ xoay ngón)
        a = math.radians(7.0 if spec['foot'] == 'L' else -7.0)
        xl = X * math.cos(a) - Y * math.sin(a)
        yl = X * math.sin(a) + Y * math.cos(a)
        s_ = yl / 0.26 + 0.5
        g = lambda amp, cs, ss, cx, sx: amp * np.exp(-((s_ - cs) / ss) ** 2 - ((xl - cx) / sx) ** 2)
        D = 0.0042 + g(0.0205, 0.085, 0.070, 0.000, 0.026) + g(0.0185, 0.770, 0.055, 0.030, 0.020) \
            + g(0.0135, 0.710, 0.055, -0.031, 0.019) + g(0.0085, 0.925, 0.045, 0.008, 0.028)
        D = D * (0.92 + 0.14 * np.clip(0.5 + 0.3 * P.noise(rng, 0.03, 3.0), 0.0, 1.0))
        # ngón cái đấy vải lên: nông hơn chút
        D -= 0.0045 * g(1.0, 0.955, 0.040, 0.030, 0.014)
        D = np.maximum(D, 0.002)
        wall = sstep(0.0035 * snow_amp, -0.0025 * snow_amp, sdf)
        Dm = D
        frogm = np.zeros_like(D)
    # sườn lún: lòng dấu phẳng hơn nền, có vân ngang lót giày (đất: rất mờ)
    fine = P.noise(rng, 0.0032 if not snow else 0.0045, 3.0)
    if kind != 'hoof':
        ridg = 0.00022 * np.sin(2 * math.pi * yl / 0.0046) * (0.4 + 0.6 * sstep(0.25, 0.6, s_))
    else:
        ridg = np.zeros_like(D)
    floor = -Dm + (0.30 if not snow else 0.55) * (H - H.mean()) * 0.9 + 0.00035 * fine + ridg + 0.0085 * frogm
    Hs = wall * floor + (1.0 - wall) * H
    # vành đất / tuyết đẩy lên quanh dấu (bảo toàn thể tích: cao ~ độ sâu liền kề làm mờ)
    rim_src = gauss(Dm * wall, max(1.0, 0.0085 * P.ppm))
    rim = np.exp(-((sdf - 0.0062 * snow_amp) / (0.0068 * snow_amp)) ** 2) * (sdf > -0.002)
    rim_h = (0.24 if not snow else 0.42) * rim_src * (0.65 + 0.6 * np.clip(0.5 + 0.3 * P.noise(rng, 0.02, 3.0), 0.0, 1.0)) * (1.25 if kind == 'hoof' else 1.0)
    Hs = Hs + rim_h * rim
    # vân nhăn bóp mép ngoài vành (nhỏ, mờ dần)
    Hs += (0.06 * rim_h * np.sin(2 * math.pi * sdf / 0.0055) * sstep(0.032, 0.012, sdf) * (sdf > 0.003)).astype(np.float32)
    P.H = Hs.astype(np.float32)
    P.R = (wall * (0.18 if not snow else 0.55) * np.clip(Dm / 0.016, 0.0, 1.0) ** 0.5).astype(np.float32)
    P.B = (wall * 0.12 * np.clip(Dm / 0.016, 0.0, 1.0)).astype(np.float32)
    P.G = np.clip(rim * (0.55 if not snow else 0.95) * (0.6 + 0.6 * rim_src * 6.0), 0.0, 1.0).astype(np.float32)
    # vụn quanh mép (lưới thật)
    n = int((34 if not snow else 60) * (0.25 if A.quick else 1.0))
    k = int(rng.integers(0, len(poly) - 1, n))
    t = rng.random(n)
    a_ = poly[k]; b_ = poly[(k + 1) % len(poly)]
    px = a_[:, 0] + (b_[:, 0] - a_[:, 0]) * t
    py = a_[:, 1] + (b_[:, 1] - a_[:, 1]) * t
    d_ = b_ - a_
    nl = np.stack([-d_[:, 1], d_[:, 0]], 1) / (np.hypot(d_[:, 0], d_[:, 1])[:, None] + 1e-9)
    # hướng ra ngoài: theo dấu khoảng cách
    side = np.sign(sample_at(P, np.where(inside, -1.0, 1.0), px + nl[:, 0] * 0.002, py + nl[:, 1] * 0.002))
    off = rng.uniform(0.004, 0.016, n) * snow_amp
    cx, cy = px + nl[:, 0] * off * side, py + nl[:, 1] * off * side
    rr = rng.uniform(0.0007, 0.0022 if not snow else 0.0032, n)
    radii = np.stack([rr * rng.uniform(0.8, 1.4, n), rr * rng.uniform(0.8, 1.4, n), rr * rng.uniform(0.5, 0.9, n)], 1)
    z = sample_at(P, P.H, cx, cy) - radii[:, 2] * rng.uniform(0.2, 0.45, n)
    geo = lump_geo(np.stack([cx, cy, z], 1), radii, rng, S=8, R=3, rough=0.2, tilt=0.7)
    col = np.zeros((n, 4), np.float32)
    col[:, 1] = 0.7
    col[:, 3] = 1.0
    geo['col'] = col
    g = add_obj('%s_ground' % spec['name'], grid_mesh(spec['name'] + '_g', corner(P.H), corner(P.R), corner(P.G), corner(P.B), corner(P.A), P.ext, mats['data']), coll)
    l = add_obj('%s_lumps' % spec['name'], lump_mesh(spec['name'] + '_l', geo, np.arange(n), col, mats['data']), coll)
    core = sstep(0.011 * snow_amp, 0.0015, sdf).astype(np.float32)
    for i in range(n):
        dd = np.hypot(X - cx[i], Y - cy[i])
        np.maximum(core, sstep(radii[i][0] * 2.4, radii[i][0] * 0.8, dd).astype(np.float32) * 0.9, out=core)
    zone = np.zeros_like(core)
    look = crop_tile(spec['name'], P, P.H, geo, lcoll, min(spec['crop'], P.ext * 0.98), mats['lit'])
    meta = dict(length_m=0.26 if kind != 'hoof' else 0.12, width_m=0.097 if kind != 'hoof' else 0.117, depth_mm=round(1000 * float(Dm.max()), 1),
                rim_mm=round(1000 * float(rim_h.max()), 1), yaw_deg=7.0 if kind != 'hoof' else 0.0)
    return dict(spec=spec, objs=[g, l], look=look, msk=dict(core=core, zone=zone, base_a=0.0), P=P, meta=meta)


# ---- vòng cỏ dập
def _strip_faces(n, rows):
    base = (np.arange(n)[:, None, None] * (rows * 3) + np.arange(rows - 1)[None, :, None] * 3).reshape(n, rows - 1, 1)
    return np.concatenate([np.concatenate([base, base + 1, base + 4, base + 3], 2),
                           np.concatenate([base + 1, base + 2, base + 5, base + 4], 2)], 1).reshape(-1, 4)


def grass_strips(x0, y0, L, w0, phi, th0, th1, k, wob, zfloor, root_c, tip_c, STEPS=18, ROWS=7, roll=0.5):
    """Lá cỏ dải có gân giữa: cong mượt, góc với phương đứng th0 → th1 (dập nằm: th1 ≈ 90°), vặn ngẫu nhiên.
    Trả V (đỉnh), Q (quad), C (màu linear RGBA theo đỉnh: gốc sẫm → ngọn sáng)."""
    n = L.shape[0]
    s = np.arange(STEPS + 1) / STEPS
    ang = np.minimum(th0[:, None] + (th1 - th0)[:, None] * s[None, :] ** k[:, None], 1.75)
    step = L[:, None] / STEPS
    dx, dz = np.sin(ang) * step, np.cos(ang) * step
    Xl = np.concatenate([np.zeros((n, 1)), np.cumsum(dx[:, :-1], axis=1)], axis=1)
    Zl = np.concatenate([np.zeros((n, 1)), np.cumsum(dz[:, :-1], axis=1)], axis=1)
    ph = np.mod(phi * 3.1, 6.283)[:, None]
    wl = wob[:, None] * np.sin(2 * math.pi * s[None, :] + ph) * s[None, :]
    ri = np.linspace(0, STEPS, ROWS).round().astype(int)
    cph, sph = np.cos(phi)[:, None], np.sin(phi)[:, None]
    Px = x0[:, None] + Xl[:, ri] * cph - wl[:, ri] * sph
    Py = y0[:, None] + Xl[:, ri] * sph + wl[:, ri] * cph
    Pz = Zl[:, ri]
    Pz = np.maximum(Pz, zfloor[:, None])
    tt = (ri / STEPS)[None, :]
    roll0 = phi + math.pi / 2 + roll * np.sin(ph[:, 0] * 1.7)
    psi = roll0[:, None] + 0.5 * roll[:, None] * tt          # hướng rộng: nằm ngang ⟂ lá, vặn nhẹ dọc lá
    Wx, Wy = -np.sin(psi), np.cos(psi)
    ut = np.clip((tt - 0.55) / 0.45, 0.0, 1.0)
    hw = (w0[:, None] * (1.0 - 0.10 * tt) * (1.0 - ut ** 1.5) * 0.5)[..., None]
    P = np.stack([Px, Py, Pz], -1)
    keel = np.stack([np.zeros_like(Wx), np.zeros_like(Wy), -0.35 * np.ones_like(Wx)], -1) * hw
    V = np.stack([P - np.stack([Wx, Wy, np.zeros_like(Wx)], -1) * hw, P + keel, P + np.stack([Wx, Wy, np.zeros_like(Wx)], -1) * hw], 2).reshape(n * ROWS * 3, 3)
    col = root_c[:, None, :] * (1 - tt[..., None]) + tip_c[:, None, :] * tt[..., None]
    C = np.stack([col, col * 1.05, col], 2).reshape(n * ROWS * 3, 3)
    C = np.concatenate([C, np.ones((len(C), 1), np.float32)], 1)
    return V, _strip_faces(n, ROWS), C


def lying_strips(x0, y0, z0, L, w0, psi, kappa, arch, col_a, col_b):
    """Lá khô / rơm NẰM: cong nhẹ trong mặt phẳng, nhô vài mm. Trả V, Q, C."""
    n, rows = L.shape[0], 4
    tt = np.linspace(0, 1, rows)[None, :]
    xl = L[:, None] * tt
    yl = kappa[:, None] * L[:, None] ** 2 * (tt ** 2 - tt) * 0.5
    th = psi[:, None] + kappa[:, None] * L[:, None] * (tt - 0.5)
    P = np.stack([x0[:, None] + xl * np.cos(psi)[:, None] - yl * np.sin(psi)[:, None],
                  y0[:, None] + xl * np.sin(psi)[:, None] + yl * np.cos(psi)[:, None],
                  z0[:, None] + arch[:, None] * np.sin(np.pi * tt)], axis=-1)
    Wv = np.stack([np.sin(th), -np.cos(th), np.zeros_like(th)], -1)
    hw = (w0[:, None] * (1 - 0.15 * tt) * 0.5)[..., None]
    V = np.stack([P - Wv * hw, P + Wv * hw], 2).reshape(n * rows * 2, 3)
    col = col_a[:, None, :] * (1 - tt[..., None]) + col_b[:, None, :] * tt[..., None]
    C = np.concatenate([col.reshape(-1, 3), np.ones((n * rows * 2, 1), np.float32)], 1)
    base = (np.arange(n)[:, None, None] * (rows * 2) + np.arange(rows - 1)[None, :, None] * 2).reshape(n, rows - 1, 1)
    Q = np.concatenate([base, base + 1, base + 3, base + 2], 2).reshape(-1, 4)
    return V, Q, C


def tinted(palette, n, rng, sig=0.08):
    base = np.asarray(palette, float)[rng.integers(0, len(palette), n)]
    g = np.exp(rng.normal(0, sig, (n, 1)))
    return lin_of(base) * g * np.stack([np.exp(rng.normal(0, sig * 0.7, n)), np.ones(n), np.exp(rng.normal(0, sig, n))], 1)


def lin_of(a):
    a = np.asarray(a, float) / 255.0
    return np.where(a <= 0.04045, a / 12.92, ((a + 0.055) / 1.055) ** 2.4)


def build_ring(spec, mats, coll, lcoll):
    S = spec['size']
    N = 64
    P = Patch(0.78 * S, N)                  # chỉ để lấy khung
    rng = np.random.default_rng(spec['seed'])
    r_in, r_out = 0.16 * S / 1.1, 0.50 * S / 1.1
    QK = 0.25 if A.quick else 1.0
    # lớp nền: đất + rơm mục (mặt phẳng) — cỏ đứng đã bị dập nên lộ nền
    ext = P.ext
    V = np.array([[-ext, -ext, 0.0], [ext, -ext, 0.0], [ext, ext, 0.0], [-ext, ext, 0.0]], np.float32)
    Qq = np.array([[0, 1, 2, 3]], np.int32)
    Cm = np.zeros((4, 4), np.float32)
    Cm[:, 3] = 1.0
    ground = add_obj('ring_ground', strips_mesh('ring_ground', V, Qq, Cm, mats['data_ground']), coll)
    # rơm mục nằm
    n_st = int(2600 * QK)
    rr = ext * 0.98 * np.sqrt(rng.random(n_st))
    aa = rng.uniform(0, 6.283, n_st)
    xs, ys = rr * np.cos(aa), rr * np.sin(aa)
    L = rng.uniform(0.018, 0.055, n_st)
    w = rng.uniform(0.0007, 0.0014, n_st)
    psi = aa + rng.normal(0, 0.7, n_st)
    ca = tinted(STRAW, n_st, rng, 0.09)
    cb = ca * rng.uniform(0.8, 1.15, (n_st, 1))
    Vs, Qs, Cs = lying_strips(xs, ys, np.full(n_st, 0.0006), L, w, psi, rng.uniform(-6, 6, n_st), rng.uniform(0.0002, 0.0012, n_st), ca, cb)
    straw = add_obj('ring_straw', strips_mesh('ring_straw', Vs, Qs, Cs, mats['data_blade']), coll)
    # lá dập nằm tỏa ra ngoài (vành khuyên)
    n_b = int(11000 * QK)
    rb = np.sqrt(rng.uniform(r_in ** 2, r_out ** 2 * 0.985, n_b))
    ab = rng.uniform(0, 6.283, n_b)
    wgt = 1.0 - 0.65 * sstep(0.72 * r_out, r_out, rb)
    keep = rng.random(n_b) < wgt
    rb, ab = rb[keep], ab[keep]
    n_b = len(rb)
    L = rng.uniform(0.050, 0.115, n_b)
    w = rng.uniform(0.0016, 0.0030, n_b)
    phi = ab + rng.normal(0, 0.28, n_b)
    th0 = rng.uniform(0.75, 1.30, n_b)
    th1 = rng.uniform(1.50, 1.78, n_b)
    k = rng.uniform(0.6, 1.4, n_b)
    wob = rng.uniform(0.0, 0.012, n_b)
    zf = rng.uniform(0.0006, 0.0060, n_b)
    root = np.stack([np.full(n_b, 0.030), np.full(n_b, 0.052), np.full(n_b, 0.020)], 1)
    tip = tinted([(128, 134, 64), (112, 122, 58), (146, 142, 72), (98, 112, 52), (160, 150, 80)], n_b, rng, 0.07)
    Vb, Qb, Cb = grass_strips(rb * np.cos(ab), rb * np.sin(ab), L, w, phi, th0, th1, k, wob, zf, root, tip)
    blades = add_obj('ring_blades', strips_mesh('ring_blades', Vb, Qb, Cb, mats['data_blade']), coll)
    # tâm: cỏ bị nghiền nát, nằm đủ hướng, sẫm
    n_c = int(1800 * QK)
    rc = r_in * 1.05 * np.sqrt(rng.random(n_c))
    ac = rng.uniform(0, 6.283, n_c)
    Lc = rng.uniform(0.025, 0.060, n_c)
    wc = rng.uniform(0.0012, 0.0024, n_c)
    Vc, Qc, Cc = grass_strips(rc * np.cos(ac), rc * np.sin(ac), Lc, wc, ac, np.full(n_c, 1.2), np.full(n_c, 1.7), np.ones(n_c), np.zeros(n_c), np.full(n_c, 0.0008),
                              np.stack([np.full(n_c, 0.026), np.full(n_c, 0.040), np.full(n_c, 0.016)], 1),
                              tinted([(92, 96, 46), (104, 100, 50), (84, 92, 44), (120, 112, 56)], n_c, rng, 0.07))
    crushed = add_obj('ring_crushed', strips_mesh('ring_crushed', Vc, Qc, Cc, mats['data_blade']), coll)
    # vài cây còn đứng vụn (5 %)
    n_s = int(420 * QK)
    rs = np.sqrt(rng.uniform(r_in ** 2, r_out ** 2 * 0.9, n_s))
    as_ = rng.uniform(0, 6.283, n_s)
    Vs2, Qs2, Cs2 = grass_strips(rs * np.cos(as_), rs * np.sin(as_), rng.uniform(0.03, 0.08, n_s), rng.uniform(0.0014, 0.0026, n_s), as_,
                                 rng.uniform(0.15, 0.55, n_s), rng.uniform(0.35, 0.75, n_s), np.ones(n_s), rng.uniform(0.0, 0.01, n_s), np.zeros(n_s),
                                 np.stack([np.full(n_s, 0.028), np.full(n_s, 0.050), np.full(n_s, 0.020)], 1),
                                 tinted([(88, 120, 50), (100, 128, 54), (80, 110, 46)], n_s, rng, 0.07))
    stub = add_obj('ring_stubble', strips_mesh('ring_stubble', Vs2, Qs2, Cs2, mats['data_blade']), coll)
    # alpha: vành dập (0,94) + tâm nghiền (0,82) + mép vỡ nhiễu
    g = np.linspace(-S / 2, S / 2, CELL, dtype=np.float32)
    GX, GY = np.meshgrid(g, g[::-1])
    gr = np.hypot(GX, GY)
    nz = fnoise((CELL, CELL), rng, beta=1.6, lo=fs(0.5, CELL / S), hi=fs(0.07, CELL / S))
    ring = sstep(r_out * 0.995, r_out * 0.80, gr * (1.0 + 0.05 * nz)).astype(np.float32) * 0.94
    centre = sstep(r_in * 1.25, r_in * 0.55, gr * (1.0 + 0.10 * nz)).astype(np.float32) * 0.82
    core = np.maximum(ring, centre)
    zone = np.zeros_like(core)
    for ob in (ground, straw, blades, crushed, stub):
        ob['__impact_keep'] = 1
    return dict(spec=spec, objs=[ground, straw, blades, crushed, stub], look=[ground, straw, blades, crushed, stub], keep=True,
                msk=dict(core=core, zone=zone, base_a=0.0), P=None, meta=dict(r_in=r_in, r_out=r_out, n_blades=n_b))


def build_dust(spec, mats, coll, lcoll):
    """Vệt bụi: lớp bụi mỏng lắng thật (mảnh nền 3D nhấp nhô mm) — alpha mềm theo độ dày, tương phản thấp."""
    S = spec['size']
    N = max(128, int(spec['N'] * NQ) // 2 * 2)
    P = Patch(0.78 * S, N)
    rng = np.random.default_rng(spec['seed'])
    H = (0.00050 * P.noise(rng, 0.016, 4.0, 1.3) + 0.00016 * P.noise(rng, 0.0016, 3.0, 1.0) + 0.00005 * P.noise(rng, 0.0005, 2.0, 0.8)).astype(np.float32)
    P.H = H
    g = add_obj('%s_ground' % spec['name'], grid_mesh(spec['name'] + '_g', corner(H), corner(P.R), corner(P.G), corner(P.B), corner(P.A), P.ext, mats['data']), coll)
    # độ dày bụi (alpha): vũng không đều, mảnh dần ra rìa
    g_ = np.linspace(-S / 2, S / 2, CELL, dtype=np.float32)
    GX, GY = np.meshgrid(g_, g_[::-1])
    r = np.hypot(GX, GY)
    n1 = fnoise((CELL, CELL), rng, beta=1.8, lo=fs(0.42, CELL / S), hi=fs(0.05, CELL / S))
    n2 = fnoise((CELL, CELL), rng, beta=1.4, lo=fs(0.12, CELL / S), hi=fs(0.012, CELL / S))
    fall = sstep(0.46 * S, 0.16 * S, r * (1.0 + 0.16 * n1))
    th = np.clip(fall * (0.62 + 0.30 * n1 + 0.14 * n2), 0.0, 1.0)
    return dict(spec=spec, objs=[g], look=[], msk=dict(core=th, zone=np.zeros_like(th), base_a=0.0, scale=0.62), P=P,
                meta=dict(alpha_max=round(float(th.max() * 0.62), 3)))


def build_spare(spec, mats, coll, lcoll):
    z = np.zeros((CELL, CELL), np.float32)
    return dict(spec=spec, objs=[], look=[], msk=dict(core=z, zone=z, base_a=0.0), P=None, direct=dict(kind='spare'))


# ------------------------------------------------------------------ nướng (Cycles) + hậu kỳ
BUILDER_END = '# ------------------------------------------------------------------ nướng (Cycles) + hậu kỳ'
DUST_PAL = dict(dark='#8f7a5c', mid='#a8926f', light='#bda886', crumb='#c9b693', fiss='#6f5d45', lip='#c2ae8a',
                grain_l='#dccbaa', grain_d='#7a6650', peb='#9a8a70')
BUILDERS = dict(soil_crack=build_soil_crack, paving_crack=build_paving_crack, crater=build_crater, boot=build_print, hoof=build_print,
                snow_boot=build_print, grass_ring=build_ring, dust=build_dust)
LOOK_COLL = dict(soil_crack='lk_soil_crack', paving_crack='lk_paving', crater='lk_crater', boot='lk_print', hoof='lk_print', snow_boot='lk_print')


def builder_hash():
    """Dấu vân của phần DỰNG (trước phần nướng) → cache EXR / mặt nạ tự vô hiệu khi đổi cách dựng."""
    with open(os.path.abspath(__file__), encoding='utf-8') as f:
        src = f.read()
    return hashlib.md5(src[:src.index(BUILDER_END)].encode('utf-8')).hexdigest()[:10]


def make_materials():
    soil, dirt, stone, snow, thatch, dust = (pal_lin(p) for p in (SOIL, DIRT, STONE, SNOW, THATCH, DUST_PAL))
    M = {}
    M['soil_data'] = mat_data('imp_soil_data', lambda nt, P, Mx: albedo_soil(nt, P, Mx, soil), ao=((0.018, 0.85, 8), (0.070, 0.40, 8)))
    M['soil_lit'] = mat_lit('imp_soil_lit', lambda nt, P, Mx: albedo_soil(nt, P, Mx, soil))
    M['dirt_data'] = mat_data('imp_dirt_data', lambda nt, P, Mx: albedo_soil(nt, P, Mx, dirt), ao=((0.022, 0.85, 8), (0.060, 0.35, 8)))
    M['dirt_lit'] = mat_lit('imp_dirt_lit', lambda nt, P, Mx: albedo_soil(nt, P, Mx, dirt))
    M['crater_data'] = mat_data('imp_crater_data', lambda nt, P, Mx: albedo_soil(nt, P, Mx, dirt), ao=((0.022, 0.80, 8), (0.17, 0.70, 8)))
    M['stone_data'] = mat_data('imp_stone_data', lambda nt, P, Mx: albedo_stone(nt, P, Mx, stone), ao=((0.010, 0.90, 8), (0.045, 0.35, 8)))
    M['stone_lit'] = mat_lit('imp_stone_lit', lambda nt, P, Mx: albedo_stone(nt, P, Mx, stone), rough=0.78, spec=0.4, bump=0.25, bdist=0.0008)
    M['snow_data'] = mat_data('imp_snow_data', lambda nt, P, Mx: albedo_snow(nt, P, Mx, snow), ao=((0.030, 1.0, 8), (0.070, 0.45, 8)), tint_ao=(0.84, 0.92, 1.06))
    M['snow_lit'] = mat_lit('imp_snow_lit', lambda nt, P, Mx: albedo_snow(nt, P, Mx, snow), rough=0.62, spec=0.5, bump=0.3, bdist=0.0015)
    M['dust_data'] = mat_data('imp_dust_data', lambda nt, P, Mx: albedo_soil(nt, P, Mx, dust), ao=((0.006, 0.8, 8),))
    M['ring_ground_data'] = mat_data('imp_ring_ground', lambda nt, P, Mx: albedo_soil(nt, P, Mx, thatch), ao=((0.014, 0.85, 8),))
    M['ring_ground_lit'] = mat_lit('imp_ring_ground_lit', lambda nt, P, Mx: albedo_soil(nt, P, Mx, thatch))
    M['blade_data'] = mat_emit_col('imp_blade_data', 0.014, 0.9)
    M['blade_lit'] = mat_attr_lit('imp_blade_lit', rough=0.6, trans=0.3)
    # nền cho ảnh trong bối cảnh (mặt nạ = 0 → chỉ albedo nền)
    path_pal = dict(DIRT)
    path_pal.update(mid='#8a7456', light='#9c8464')
    M['ctx_soil'] = mat_lit('ctx_soil', lambda nt, P, Mx: albedo_soil(nt, P, Mx, dirt), rough=0.94, spec=0.2, bump=0.55, bdist=0.005)
    M['ctx_path'] = mat_lit('ctx_path', lambda nt, P, Mx: albedo_soil(nt, P, Mx, pal_lin(path_pal)), rough=0.9, spec=0.28, bump=0.3, bdist=0.002)
    M['ctx_snow'] = mat_lit('ctx_snow', lambda nt, P, Mx: albedo_snow(nt, P, Mx, snow), rough=0.6, spec=0.5, bump=0.3, bdist=0.002)
    M['ctx_grout'] = mat_noise_flat('ctx_grout', '#4a453e', '#635c51')
    M['ctx_paving'] = mat_ctx_paving(stone)
    M['ctx_turf'] = mat_ctx_turf(False)
    M['ctx_turf_alt'] = mat_ctx_turf(True)
    return M


def mat_emit_col(name, dist, pw):
    """Lá cỏ (nướng): phát xạ màu đỉnh × AO vi mô thật."""
    m, nt, out = new_mat(name)
    at = nt.attr('Col', (-900, 300))
    ao = nt.node('ShaderNodeAmbientOcclusion', (-500, -400))
    ao.inputs['Distance'].default_value = float(dist)
    ao.samples = 8
    f = nt.math('POWER', ao.outputs['AO'], pw, loc=(-250, -400))
    col = nt.mix(at.outputs['Color'], f, 1.0, 'MULTIPLY', loc=(0, 300))
    em = nt.node('ShaderNodeEmission', (400, 300))
    nt.link(col, em.inputs['Color'])
    nt.link(em.outputs['Emission'], out.inputs['Surface'])
    return m


def mat_attr_lit(name, rough=0.6, trans=0.3):
    """Lá cỏ (chiếu sáng): Principled(Col) + xuyên sáng nhẹ."""
    m, nt, out = new_mat(name)
    at = nt.attr('Col', (-900, 300))
    b = nt.node('ShaderNodeBsdfPrincipled', (0, 300))
    b.inputs['Roughness'].default_value = rough
    b.inputs['Specular IOR Level'].default_value = 0.35
    nt.link(at.outputs['Color'], b.inputs['Base Color'])
    if trans > 0:
        tr = nt.node('ShaderNodeBsdfTranslucent', (0, 0))
        nt.link(nt.mix(at.outputs['Color'], (1.25, 1.25, 1.15, 1.0), 1.0, 'MULTIPLY', loc=(-250, 0)), tr.inputs['Color'])
        mx = nt.node('ShaderNodeMixShader', (400, 200))
        mx.inputs['Fac'].default_value = trans
        nt.link(b.outputs['BSDF'], mx.inputs[1])
        nt.link(tr.outputs['BSDF'], mx.inputs[2])
        nt.link(mx.outputs['Shader'], out.inputs['Surface'])
    else:
        nt.link(b.outputs['BSDF'], out.inputs['Surface'])
    return m


def get_coll(name):
    c = bpy.data.collections.get(name)
    if c is None:
        c = bpy.data.collections.new(name)
        bpy.context.scene.collection.children.link(c)
    return c


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scn = bpy.context.scene
    scn.unit_settings.system = 'METRIC'
    scn.unit_settings.scale_length = 1.0
    return scn


def setup_cycles(scn):
    scn.render.engine = 'CYCLES'
    dev = 'CPU'
    try:
        prefs = bpy.context.preferences.addons['cycles'].preferences
        for kind in ('OPTIX', 'CUDA'):
            prefs.compute_device_type = kind
            prefs.get_devices()
            cnt = 0
            for d in prefs.devices:
                d.use = (d.type == kind)
                cnt += 1 if d.use else 0
            if cnt:
                dev = kind
                break
    except Exception as e:
        log('GPU không dùng được → CPU:', e)
    scn.cycles.device = 'GPU' if dev != 'CPU' else 'CPU'
    if dev == 'CPU':
        scn.render.threads_mode = 'FIXED'
        scn.render.threads = min(16, os.cpu_count() or 4)
    scn.cycles.use_denoising = False
    scn.cycles.use_adaptive_sampling = False
    scn.cycles.max_bounces = 2
    scn.cycles.transparent_max_bounces = 8
    scn.cycles.caustics_reflective = scn.cycles.caustics_refractive = False
    return dev


def setup_data_scene(scn, dev):
    w = bpy.data.worlds.new('imp_data_world')
    w.node_tree.nodes['Background'].inputs['Strength'].default_value = 0.0
    scn.world = w
    r = scn.render
    r.resolution_x = r.resolution_y = RES
    r.resolution_percentage = 100
    r.film_transparent = True
    r.use_persistent_data = True
    r.image_settings.file_format = 'OPEN_EXR'
    r.image_settings.color_depth = '32'
    r.image_settings.color_mode = 'RGBA'
    scn.cycles.samples = int(SAMPLES)
    cd = bpy.data.cameras.new('imp_data_cam')
    cd.type = 'ORTHO'
    cd.clip_start, cd.clip_end = 0.05, 20.0
    cam = bpy.data.objects.new('imp_data_cam', cd)
    cam.location = (0.0, 0.0, 2.0)
    scn.collection.objects.link(cam)
    scn.camera = cam
    return cam


def load_exr(path):
    img = bpy.data.images.load(path, check_existing=False)
    w, h, ch = img.size[0], img.size[1], img.channels
    a = np.empty(w * h * ch, np.float32)
    img.pixels.foreach_get(a)
    bpy.data.images.remove(img)
    return np.ascontiguousarray(a.reshape(h, w, ch)[::-1, :, :4])


def render_cell(scn, cam, spec, path):
    cam.data.ortho_scale = float(spec['size'])
    scn.render.filepath = path
    t = time.time()
    bpy.ops.render.render(write_still=True)
    dt = time.time() - t
    return load_exr(path), dt


def free_objs(objs):
    for ob in objs:
        me = ob.data
        bpy.data.objects.remove(ob, do_unlink=True)
        if me is not None and me.name in bpy.data.meshes and me.users == 0:
            bpy.data.meshes.remove(me)
    bpy.context.view_layer.update()


KMATS = dict(soil_crack=('soil_data', 'soil_lit'), paving_crack=('stone_data', 'stone_lit'), crater=('crater_data', 'dirt_lit'),
             boot=('dirt_data', 'dirt_lit'), hoof=('dirt_data', 'dirt_lit'), snow_boot=('snow_data', 'snow_lit'), dust=('dust_data', 'dirt_lit'))


def run_cells(scn, cam, M, BH):
    """Dựng từng ô (lưới 3D thật) rồi nướng Cycles; nếu phần dựng không đổi và chỉ cần ảnh nhìn → dùng EXR đã nướng."""
    only = set(int(x) for x in A.only.split(',') if x.strip())
    later = A.stage in ('look', 'ctx', 'sheet')          # chỉ làm ảnh nhìn → không nướng lại
    data_coll = get_coll('IMPACT_DATA')
    out, slots = {}, {}
    for spec in CELLS:
        i, kind = spec['i'], spec['kind']
        if kind == 'spare' or (A.cells and i not in set(int(x) for x in A.cells.split(',') if x.strip())):
            out[i] = build_spare(spec, None, None, None)
            continue
        exr_p = os.path.join(WORK, '%s.%s.exr' % (spec['name'], BH))
        npz_p = os.path.join(WORK, '%s.%s.npz' % (spec['name'], BH))
        lc = get_coll(LOOK_COLL.get(kind, 'lk_other'))
        if kind == 'grass_ring':
            mats = dict(data_ground=M['ring_ground_data'], data_blade=M['blade_data'])
        else:
            mats = dict(data=M[KMATS[kind][0]], lit=M[KMATS[kind][1]])
        t = time.time()
        cell = BUILDERS[kind](spec, mats, data_coll, lc)
        tb = time.time() - t
        if os.path.exists(exr_p) and (later or (only and i not in only)):
            exr, dt = load_exr(exr_p), 0.0
            tag = 'cache'
        else:
            exr, dt = render_cell(scn, cam, spec, exr_p)
            tag = 'nướng'
        msk = cell['msk']
        np.savez(npz_p, core=msk['core'].astype(np.float32), zone=msk['zone'].astype(np.float32),
                 base_a=np.float32(msk.get('base_a', 0.0)), scale=np.float32(msk.get('scale', 1.0)), meta=np.array(json.dumps(cell['meta'])))
        cell['exr'] = exr
        out[i] = cell
        for ob in cell['look']:
            ob.hide_render = True                       # lát nhìn: ẩn khi nướng ô khác / chụp bối cảnh
        # lát cận cho bảng nhìn: xếp cạnh nhau theo thứ tự trong nhóm
        k = slots.get(kind, 0)
        slots[kind] = k + 1
        ce = min(spec['crop'], 0.78 * spec['size'] * 0.98)
        if kind != 'grass_ring':
            for ob in cell['look']:
                ob.location = (k * (2 * ce + 0.10), 0.0, 0.0)
        ntri = sum(int(sum(len(p.vertices) - 2 for p in o.data.polygons)) for o in cell['objs']) if cell['objs'] else 0
        if not cell.get('keep'):
            free_objs(cell['objs'])
        log(tag, spec['name'], 'dựng %.1fs · render %.1fs · %d tam giác' % (tb, dt, ntri))
    return out


def block_mean(a, k):
    h, w, c = a.shape
    return a.reshape(h // k, k, w // k, k, c).mean(axis=(1, 3))


def dilate_rgb(rgb, known):
    """Loang màu từ pixel đã biết sang pixel trong suốt (8 láng giềng / vòng) tới khi đầy ô → không viền tối."""
    out = rgb.copy()
    kn = known.copy()
    H, W = kn.shape
    for _ in range(600):
        if kn.all():
            break
        acc = np.zeros_like(out)
        cnt = np.zeros((H, W), np.float32)
        for dy in (-1, 0, 1):
            for dx in (-1, 0, 1):
                if dy == 0 and dx == 0:
                    continue
                ys = slice(max(0, dy), H + min(0, dy))
                yd = slice(max(0, -dy), H + min(0, -dy))
                xs = slice(max(0, dx), W + min(0, dx))
                xd = slice(max(0, -dx), W + min(0, -dx))
                acc[yd, xd] += out[ys, xs]
                cnt[yd, xd] += kn[ys, xs]
        fill = (~kn) & (cnt > 0.5)
        if not fill.any():
            break
        out[fill] = acc[fill] / cnt[fill][:, None]
        kn |= fill
    return out, kn


def cell_edge():
    g = (np.arange(CELL, dtype=np.float32) + 0.5) / CELL - 0.5
    GX, GY = np.meshgrid(g, g[::-1])
    return sstep(0.0, 0.045, 0.5 - np.maximum(np.abs(GX), np.abs(GY)))


def post_cell(cell, edge):
    """EXR 1024² (albedo × AO, nhân alpha) → ô 256² RGBA 8-bit: xuống mẫu 4×4, alpha thiết kế, loang RGB."""
    exr = cell['exr']
    k = RES // CELL
    cov = np.clip(exr[..., 3], 0.0, 1.0)
    pm = np.concatenate([exr[..., :3] * cov[..., None], cov[..., None]], 2)
    ds = block_mean(pm.astype(np.float64), k)
    cov_ds = ds[..., 3].astype(np.float32)
    rgb = (ds[..., :3] / np.maximum(cov_ds, 1e-5)[..., None]).astype(np.float32)
    msk = cell['msk']
    core, zone = np.clip(msk['core'], 0, 1), np.clip(msk['zone'], 0, 1)
    a = core + cell.get('base_a', msk.get('base_a', 0.0)) * zone * (1.0 - core)
    a = np.clip(a, 0.0, 1.0) * float(cell.get('scale', msk.get('scale', 1.0)))
    if cov_ds.min() < 0.999:
        a = a * np.clip(cov_ds, 0.0, 1.0)
    a = (a * edge).astype(np.float32)
    a8 = np.clip(np.rint(a * 255.0), 0, 255).astype(np.uint8)
    s = np_lin_to_srgb(np.clip(rgb, 0.0, 1.0))
    s8 = np.clip(np.rint(s * 255.0), 0, 255).astype(np.float32)
    s8, kn = dilate_rgb(s8, a8 > 0)
    st = dict(alpha_cov=float((a8 >= 128).mean()), alpha_max=float(a8.max()) / 255.0,
              border_alpha_max=int(max(a8[0].max(), a8[-1].max(), a8[:, 0].max(), a8[:, -1].max())),
              dilated_px=int((~kn).sum() == 0 and -1 or int(np.sum(~kn))))
    m_in = a8 >= 242
    m_mid = (a8 > 12) & (a8 < 242)
    if m_in.any():
        st['mean_srgb_a95'] = [round(float(v), 1) for v in s8[m_in].mean(0)]
    if m_mid.any():
        st['mean_srgb_edge'] = [round(float(v), 1) for v in s8[m_mid].mean(0)]
    st['cov_min'] = round(float(cov_ds.min()), 4)
    return np.concatenate([s8, a8[..., None]], 2).astype(np.uint8), st, a


NODE_JS = r"""
import sharp from 'sharp';
import { readFileSync, writeFileSync, statSync } from 'node:fs';
const job = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const res = [];
const esc = (x) => String(x).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
for (const t of job.tasks) {
  if (t.webp) {
    // atlas RGBA thẳng (8-bit) → WebP (alpha nén không mất: alphaQuality 100) + PNG gốc; đọc lại để đo sai số
    const w = t.webp.w, h = t.webp.h, raw = readFileSync(t.webp.raw);
    const src = () => sharp(raw, { raw: { width: w, height: h, channels: 4 } });
    const buf = await src().webp({ quality: t.webp.q ?? 92, alphaQuality: 100, smartSubsample: true, effort: 6 }).toBuffer();
    writeFileSync(t.webp.out, buf);
    if (t.webp.png) await src().png({ compressionLevel: 9 }).toFile(t.webp.png);
    const d = await sharp(buf).ensureAlpha().raw().toBuffer();
    let aMax = 0, rSum = 0, rMax = 0, n = 0;
    const errs = [];
    for (let i = 0; i < raw.length; i += 4) {
      aMax = Math.max(aMax, Math.abs(raw[i + 3] - d[i + 3]));
      if (raw[i + 3] === 255) {
        const e = Math.max(Math.abs(raw[i] - d[i]), Math.abs(raw[i + 1] - d[i + 1]), Math.abs(raw[i + 2] - d[i + 2]));
        rSum += e; rMax = Math.max(rMax, e); errs.push(e); n++;
      }
    }
    errs.sort((a, b) => a - b);
    res.push({ webp: t.webp.out, bytes: statSync(t.webp.out).size, pngBytes: t.webp.png ? statSync(t.webp.png).size : 0, alphaMaxDiff: aMax,
      rgbMeanAbsDiff: +(rSum / Math.max(1, n)).toFixed(3), rgbP99: errs.length ? errs[Math.floor(errs.length * 0.99)] : 0, rgbMax: rMax });
  }
  if (t.prep) {
    // từ atlas PNG: ảnh trộn nền xám (như nhìn decal trên nền trung tính), kênh alpha, RGB phẳng (đã loang)
    if (t.prep.grey) await sharp(t.prep.in).flatten({ background: t.prep.bg ?? '#6f6b62' }).png().toFile(t.prep.grey);
    if (t.prep.alpha) await sharp(t.prep.in).extractChannel(3).toColourspace('b-w').png().toFile(t.prep.alpha);
    if (t.prep.flat) await sharp(t.prep.in).removeAlpha().png().toFile(t.prep.flat);
    res.push({ prep: t.prep.in });
  }
  if (t.sheet) {
    const s = t.sheet, gap = s.gap ?? 8, head = s.title ? 58 : 0, sub = 24;
    const cols = s.cols, tiles = s.tiles, rows = Math.ceil(tiles.length / cols);
    const tw = Math.floor((s.width - gap * (cols + 1)) / cols);
    const metas = await Promise.all(tiles.map((ti) => sharp(ti.file).metadata()));
    const thOf = (k) => {
      const ti = tiles[k], m = metas[k];
      if (ti.extract) return ti.th ?? Math.round(tw * ti.extract.height / ti.extract.width);
      return ti.th ?? Math.round(tw * m.height / m.width);
    };
    const rowsH = [];
    for (let r = 0; r < rows; r++) {
      let rowH = 0;
      for (let c = 0; c < cols; c++) { const k = r * cols + c; if (k >= tiles.length) break; rowH = Math.max(rowH, thOf(k) + (tiles[k].label === false ? 0 : sub)); }
      rowsH.push(rowH);
    }
    const H = head + gap + rowsH.reduce((a, b) => a + b + gap, 0);
    const comp = [], lab = [];
    let y = head + gap;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const k = r * cols + c;
        if (k >= tiles.length) break;
        const ti = tiles[k], th = thOf(k), x = gap + c * (tw + gap);
        let img = sharp(ti.file);
        if (ti.extract) img = img.extract(ti.extract);
        const buf = await img.resize(tw, th, { fit: 'cover', position: ti.pos ?? 'centre', kernel: 'lanczos3' }).png().toBuffer();
        comp.push({ input: buf, left: x, top: y });
        if (ti.label !== false) lab.push(`<rect x="${x}" y="${y + th}" width="${tw}" height="${sub}" fill="#14171c"/><text x="${x + 6}" y="${y + th + 17}" font-family="Arial, Helvetica, sans-serif" font-size="15" fill="#e8ecf2">${esc(ti.label ?? '')}</text>`);
      }
      y += rowsH[r] + gap;
    }
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${s.width}" height="${H}">` + (s.title ? `<rect width="100%" height="${head}" fill="#0b0d10"/><text x="16" y="36" font-family="Arial, Helvetica, sans-serif" font-size="24" fill="#ffffff">${esc(s.title)}</text>` : '') + lab.join('') + `</svg>`;
    comp.push({ input: Buffer.from(svg), left: 0, top: 0 });
    await sharp({ create: { width: s.width, height: H, channels: 3, background: s.bg ?? '#1b1f25' } }).composite(comp).png({ compressionLevel: 6 }).toFile(s.out);
    res.push({ sheet: s.out, width: s.width, height: H });
  }
}
console.log('NODE_JSON ' + JSON.stringify(res));
"""


def run_node(tasks):
    """Chạy sharp (từ node_modules của repo) qua stdin — không tạo file .mjs mới ngoài phạm vi sở hữu."""
    job_p = os.path.join(WORK, 'node_job.json')
    with open(job_p, 'w', encoding='utf-8') as f:
        json.dump(dict(tasks=tasks), f, ensure_ascii=False)
    node = shutil.which('node') or shutil.which('node.exe')
    res = subprocess.run([node, '--input-type=module', '-', job_p], input=NODE_JS, cwd=REPO, capture_output=True, text=True, encoding='utf-8')
    rep = None
    for line in (res.stdout or '').splitlines():
        if line.startswith('NODE_JSON '):
            rep = json.loads(line[len('NODE_JSON '):])
    if res.returncode != 0 or rep is None:
        print(res.stdout)
        print(res.stderr)
        raise RuntimeError('node/sharp thất bại (mã %s)' % res.returncode)
    return rep


# ------------------------------------------------------------------ atlas + json
def assemble(cells):
    edge = cell_edge()
    atlas = np.zeros((AT, AT, 4), np.uint8)
    stats, alphas = {}, {}
    for i in sorted(cells):
        cell = cells[i]
        if cell['spec']['kind'] == 'spare':
            rgba = np.zeros((CELL, CELL, 4), np.uint8)
            st, a = dict(alpha_cov=0.0, alpha_max=0.0, border_alpha_max=0, spare=True), np.zeros((CELL, CELL), np.float32)
        else:
            rgba, st, a = post_cell(cell, edge)
            st.update(cell.get('meta', {}))
        r, c = i // COLS, i % COLS
        atlas[r * CELL:(r + 1) * CELL, c * CELL:(c + 1) * CELL] = rgba
        ys, xs = np.where(a >= 0.5)                      # phạm vi thật của vết (alpha ≥ 0,5) theo mét
        if len(xs):
            st['feature_m'] = [round(float(xs.max() - xs.min() + 1) / CELL * cell['spec']['size'], 3), round(float(ys.max() - ys.min() + 1) / CELL * cell['spec']['size'], 3)]
        stats[i], alphas[i] = st, a
    raw_p = os.path.join(WORK, 'atlas.%s.rgba8' % RND)
    np.ascontiguousarray(atlas).tofile(raw_p)
    return atlas, raw_p, stats, alphas


def uv_of(i):
    r, c = i // COLS, i % COLS
    return [round(c / COLS, 4), round(1.0 - (r + 1) / ROWS, 4), round((c + 1) / COLS, 4), round(1.0 - r / ROWS, 4)]      # three.js (flipY = true)


def uv_tl_of(i):
    r, c = i // COLS, i % COLS
    return [round(c / COLS, 4), round(r / ROWS, 4), round((c + 1) / COLS, 4), round((r + 1) / ROWS, 4)]                  # gốc trên-trái


SURFACE = dict(soil_crack=['soil', 'sand'], paving_crack=['paving', 'rock'], crater=['soil', 'sand'], boot=['soil', 'sand', 'dirt_path'],
               hoof=['soil', 'sand', 'dirt_path'], grass_ring=['grass'], dust=['paving', 'soil', 'wood'], snow_boot=['snow'])
VI = dict(soil_crack='nứt đất', paving_crack='nứt đá lát', crater='hố lõm', boot='dấu giày vải', hoof='dấu móng ngựa', grass_ring='vòng cỏ dập',
          dust='vệt bụi', snow_boot='dấu giày trên tuyết', spare='dự phòng (trống)')
TIERS = dict(soil_crack=['T1', 'T2', 'T3'], paving_crack=['T2', 'T3', 'T3+'], crater=['T1', 'T2', 'T3'], boot=['T0+'], hoof=['T0+'],
             grass_ring=['T0–T3 (co theo sizeM)'], dust=['T0+'], snow_boot=['T0+'], spare=[])
META_KEYS = ('R', 'depth', 'r_in', 'r_out', 'length_m', 'width_m', 'depth_mm', 'rim_mm', 'yaw_deg', 'zone_R', 'dish_R', 'crack_w0_mm',
             'n_cracks', 'pit_R', 'n_clods', 'n_blades', 'alpha_max')


def cells_json(stats, webp_name):
    cells = []
    for spec in CELLS:
        i, st = spec['i'], stats.get(spec['i'], {})
        cells.append(dict(index=i, name=spec['name'], kind=spec['kind'], labelVi=VI[spec['kind']], tier=spec['tier'], tiers=TIERS[spec['kind']],
                          sizeM=spec['size'], uv=uv_of(i), uvTopLeft=uv_tl_of(i), surface=SURFACE.get(spec['kind'], []),
                          alphaMax=st.get('alpha_max'), alphaCov=st.get('alpha_cov'), meanSrgb=st.get('mean_srgb_a95'), featureM=st.get('feature_m'),
                          meta={k: v for k, v in st.items() if k in META_KEYS}))
    by = {}
    for c in cells:
        by.setdefault(c['kind'], []).append(c['index'])
    doc = dict(
        image=webp_name, colorSpace='srgb', alpha='straight (không nhân trước)', width=AT, height=AT, cell=CELL, cols=COLS, rows=ROWS,
        generator='scripts/blender/gen_impact_decals.py', round=RND,
        uvSpace='uv = [u0, v0, u1, v1] theo three.js (texture.flipY = true mặc định: v đếm từ dưới ảnh). uvTopLeft = cùng ô theo gốc trên-trái.',
        forward='+y của ảnh (mũi giày hướng lên) = -z địa phương của mặt phẳng nằm (PlaneGeometry xoay -90° quanh X) → xoay theo hướng đi.',
        alphaRule='0 = trong suốt. Lề trong ≥ 10 px mỗi ô luôn alpha 0 → không chảy sang ô kia khi lọc song tuyến / mip ≤ 3.',
        rgbRule='RGB đã loang đầy dưới pixel trong suốt (không viền tối) → blend thường SrcAlpha / OneMinusSrcAlpha, KHÔNG premultiplied.',
        render=dict(blend='NormalBlending (SrcAlpha, OneMinusSrcAlpha)', transparent=True, depthWrite=False, polygonOffset=True, polygonOffsetFactor=-4,
                    polygonOffsetUnits=-4, lift=0.03, tilt='theo pháp tuyến địa hình', slopeMaxDeg=45, mipmaps=True, anisotropy=4,
                    note='albedo đã nướng AO vi mô → vật liệu NHẬN SÁNG như nền (MeshStandardMaterial / Lambert), không dùng unlit.'),
        sets=by,
        scaleByTier=dict(grass_ring={'T0': 0.6, 'T1': 1.1, 'T2': 1.7, 'T3': 2.4}, crater={'T1': 0.4, 'T2': 0.9, 'T3': 1.5}),
        cells=cells)
    return doc


def write_outputs(atlas, raw_p, stats):
    q = '.quick' if A.quick else ''
    png_p = os.path.join(OUT, RND, 'impact-decals-atlas%s.png' % q)
    webp_p = os.path.join(MODELS, 'impact-decals-atlas.webp') if not A.quick else os.path.join(OUT, RND, 'impact-decals-atlas.quick.webp')
    rep = run_node([dict(webp=dict(raw=raw_p, w=AT, h=AT, q=A.webp_q, out=webp_p, png=png_p))])[0]
    doc = cells_json(stats, os.path.basename(webp_p))
    js_p = os.path.join(MODELS, 'impact-decals-cells.json') if not A.quick else os.path.join(OUT, RND, 'impact-decals-cells.quick.json')
    with open(js_p, 'w', encoding='utf-8') as f:
        json.dump(doc, f, ensure_ascii=False, indent=1)
    return png_p, webp_p, js_p, rep


# ------------------------------------------------------------------ bảng nhìn (blender_look.py của skill)
def run_look(target, out_dir, views, modes, res, samples, prefix, game_distance=10.0, scale_ref=False):
    """blender_look.py: bảng nhiều góc × (textured / clay / silhouette). Giữ GPU + denoise (trả 'CYCLES_GPU' để look() không ghi đè)."""
    import runpy
    ns = runpy.run_path(os.path.join(SKILL_SCRIPTS, 'blender_look.py'))
    orig = ns['_set_engine']

    def _gpu(scene, want):
        used = orig(scene, want)
        try:
            prefs = bpy.context.preferences.addons['cycles'].preferences
            prefs.compute_device_type = 'OPTIX'
            prefs.get_devices()
            n = 0
            for d in prefs.devices:
                d.use = (d.type == 'OPTIX')
                n += 1 if d.use else 0
            scene.cycles.device = 'GPU' if n else 'CPU'
            scene.cycles.samples = int(samples)
            scene.cycles.use_denoising = bool(n)
            try:
                scene.cycles.denoiser = 'OPTIX'
            except Exception:
                pass
            scene.cycles.max_bounces = 4
            return 'CYCLES_GPU'
        except Exception:
            return used

    ns['_set_engine'] = _gpu
    return ns['look'](target=target, out_dir=out_dir, views=views, modes=modes, res=res, engine='cycles', samples=samples,
                      scale_ref=scale_ref, game_distance=game_distance, prefix=prefix)


def make_mesh_uv(name, V, Q, UV, mat):
    me = make_mesh(name, V, Q, None, mat, smooth=False)
    uvl = me.uv_layers.new(name='UVMap')
    uvl.data.foreach_set('uv', np.ascontiguousarray(UV, np.float32).ravel())
    return me


def decal_quad(name, idx, size, alpha=None, sub=1, thr=0.2, mat=None, coll=None, loc=(0.0, 0.0, 0.0), yaw=0.0, mirror=False):
    """Mặt phẳng decal nằm ngang (+y ảnh = +y Blender = -z three.js). Có alpha (256²) + sub → cắt mặt theo alpha (stencil)."""
    u0, v0, u1, v1 = uv_of(idx)
    V, Q, UV = [], [], []
    st = CELL // sub
    corner = np.array([[0, 0], [0, 1], [1, 1], [1, 0]], np.float64)          # TL, BL, BR, TR trong ô con
    for r in range(sub):
        for c in range(sub):
            if alpha is not None and alpha[r * st:(r + 1) * st, c * st:(c + 1) * st].mean() < thr:
                continue
            xs = (c + corner[:, 0]) / sub * size - size * 0.5
            ys = size * 0.5 - (r + corner[:, 1]) / sub * size
            us = u0 + (c + corner[:, 0]) / sub * (u1 - u0)
            vs = v1 - (r + corner[:, 1]) / sub * (v1 - v0)
            b = len(V)
            V += list(zip(xs, ys))
            Q.append((b, b + 1, b + 2, b + 3))
            UV += list(zip(us, vs))
    if mirror:                                   # lật trái ↔ phải: đổi dấu x và đảo chiều quai để pháp tuyến vẫn +Z
        V = [(-x, y) for (x, y) in V]
        Q2, UV2 = [], []
        for q in Q:
            Q2.append((q[0], q[3], q[2], q[1]))
            UV2 += [UV[q[0]], UV[q[3]], UV[q[2]], UV[q[1]]]
        Q, UV = Q2, UV2
    ob = add_obj(name, make_mesh_uv(name, V, Q, UV, mat), coll)
    ob.location = loc
    ob.rotation_euler = (0.0, 0.0, yaw)
    return ob


def mat_decal(name, img):
    """Vật liệu decal như game: albedo atlas × alpha, NHẬN SÁNG (Principled nhám), blend thường."""
    m, nt, out = new_mat(name)
    uv = nt.node('ShaderNodeTexCoord', (-900, 0))
    tx = nt.node('ShaderNodeTexImage', (-650, 0))
    tx.image = img
    tx.extension = 'CLIP'
    nt.link(uv.outputs['UV'], tx.inputs['Vector'])
    b = nt.node('ShaderNodeBsdfPrincipled', (-200, 0))
    b.inputs['Roughness'].default_value = 1.0
    b.inputs['Specular IOR Level'].default_value = 0.1
    b.inputs['Metallic'].default_value = 0.0
    nt.link(tx.outputs['Color'], b.inputs['Base Color'])
    nt.link(tx.outputs['Alpha'], b.inputs['Alpha'])
    nt.link(b.outputs['BSDF'], out.inputs['Surface'])
    return m


def hide_look(hide):
    for c in bpy.data.collections:
        if c.name.startswith('lk_') or c.name.startswith('dk_'):
            for ob in c.all_objects:
                ob.hide_render = bool(hide)


def look_stage(png_p, alphas, M):
    ld = os.path.join(OUT, RND, 'look')
    smp = 40 if A.quick else 96
    boards = []
    hide_look(False)
    for coll, tag, views in (('lk_soil_crack', 'soil-cracks', 'top,three_quarter,low'), ('lk_paving', 'paving-cracks', 'top,three_quarter,low'),
                             ('lk_crater', 'craters', 'top,three_quarter,low'), ('lk_print', 'prints', 'top,three_quarter,low'),
                             ('lk_grass_ring', 'grass-ring', 'top,three_quarter,low,game')):
        c = bpy.data.collections.get(coll)
        if c is None or not len(c.all_objects):
            continue
        if coll == 'lk_grass_ring':                      # cỏ: đổi vật liệu nướng → vật liệu chiếu sáng
            for ob in c.all_objects:
                ob.data.materials.clear()
                ob.data.materials.append(M['ring_ground_lit'] if ob.name == 'ring_ground' else M['blade_lit'])
        r = run_look(coll, ld, views, 'textured,clay,silhouette', 560, smp, 'look-%s-%s' % (tag, RND), game_distance=10.0)
        if r.get('sheet'):
            boards.append(r['sheet'])
        log('LOOK (địa hình 3D)', tag, r.get('sheet'))
    img = bpy.data.images.load(png_p, check_existing=False)
    dm = mat_decal('imp_decal_look', img)
    for tag, idxs in (('soil-cracks', [0, 1, 2]), ('paving-cracks', [3, 4, 5]), ('craters', [6, 7, 8]), ('prints', [9, 10, 11, 14]), ('grass-dust', [12, 13])):
        coll = get_coll('dk_' + tag)
        x = 0.0
        for i in idxs:
            S = CELLS[i]['size']
            decal_quad('decal_%02d' % i, i, S, alphas.get(i), sub=16, mat=dm, coll=coll, loc=(x + S * 0.5, 0.0, 0.0))
            x += S + 0.22
        r = run_look('dk_' + tag, ld, 'top,game', 'textured,silhouette', 560, smp, 'look-decal-%s-%s' % (tag, RND), game_distance=10.0)
        if r.get('sheet'):
            boards.append(r['sheet'])
        log('LOOK (decal)', tag, r.get('sheet'))
    hide_look(True)
    return boards


# ------------------------------------------------------------------ ảnh trong bối cảnh (Cycles, camera game + 1,5 m)
def ctx_world(scn, sun_elev=52.0, sun_azim=215.0, sun_strength=4.0, sky_strength=0.12):
    """Nắng ấm #fff1d8 10h30 + trời vật lý (đĩa mặt trời tắt — đèn sun riêng đổ bóng)."""
    w = bpy.data.worlds.new('imp_ctx_world')
    scn.world = w
    nt = w.node_tree
    bg = nt.nodes['Background']
    sky = None
    for st in ('MULTIPLE_SCATTERING', 'NISHITA'):
        try:
            sky = nt.nodes.new('ShaderNodeTexSky')
            sky.sky_type = st
            break
        except Exception:
            sky = None
    if sky is not None:
        for k, v in (('sun_elevation', math.radians(sun_elev)), ('sun_rotation', math.radians(sun_azim - 90.0)), ('altitude', 40.0),
                     ('air_density', 1.0), ('sun_disc', False), ('sun_size', math.radians(1.0))):
            try:
                setattr(sky, k, v)
            except Exception:
                pass
        nt.links.new(sky.outputs['Color'], bg.inputs['Color'])
        bg.inputs['Strength'].default_value = sky_strength
    else:
        bg.inputs['Color'].default_value = (0.45, 0.60, 0.85, 1.0)
        bg.inputs['Strength'].default_value = 0.6
    ld = bpy.data.lights.new('imp_ctx_sun', 'SUN')
    ld.energy = sun_strength
    ld.angle = math.radians(0.9)
    ld.color = (1.0, 0.945, 0.847)
    sun = bpy.data.objects.new('imp_ctx_sun', ld)
    e, a = math.radians(sun_elev), math.radians(sun_azim)
    d = Vector((math.cos(e) * math.sin(a), math.cos(e) * math.cos(a), math.sin(e)))
    sun.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler()
    scn.collection.objects.link(sun)
    return sun, w


def ctx_camera(scn, pos, look, fov_v=45.0):
    """MỘT camera dùng lại suốt giai đoạn bối cảnh (FOV dọc 45° như game — camera.aspect ≥ 0,8)."""
    cam = bpy.data.objects.get('imp_ctx_cam')
    if cam is None:
        cd = bpy.data.cameras.new('imp_ctx_cam')
        cd.sensor_fit = 'VERTICAL'
        cd.sensor_height = 24.0
        cd.clip_start, cd.clip_end = 0.05, 200.0
        cam = bpy.data.objects.new('imp_ctx_cam', cd)
        scn.collection.objects.link(cam)
    cam.data.lens = 12.0 / math.tan(math.radians(fov_v * 0.5))
    cam.location = pos
    cam.rotation_euler = (Vector(look) - Vector(pos)).to_track_quat('-Z', 'Y').to_euler()
    scn.camera = cam
    return cam


def project_px(pos, look, fov_v, res, p):
    """Điểm thế giới → điểm ảnh (để cắt crop quanh từng decal trong ảnh camera game)."""
    pos, look, p = Vector(pos), Vector(look), Vector(p)
    f = (look - pos).normalized()
    r = f.cross(Vector((0.0, 0.0, 1.0))).normalized()
    u = r.cross(f)
    d = p - pos
    z = d.dot(f)
    if z <= 0.01:
        return None
    ty = math.tan(math.radians(fov_v * 0.5))
    nx, ny = d.dot(r) / (z * ty * res[0] / res[1]), d.dot(u) / (z * ty)
    return int(res[0] * 0.5 * (1 + nx)), int(res[1] * 0.5 * (1 - ny))


def ctx_render(scn, path, pos, look, res=(1600, 900), samples=160):
    ctx_camera(scn, pos, look)
    scn.cycles.samples = int(samples)
    scn.cycles.use_denoising = (scn.cycles.device == 'GPU')
    try:
        scn.cycles.denoiser = 'OPTIX'
    except Exception:
        pass
    scn.cycles.max_bounces = 6
    scn.cycles.diffuse_bounces = 3
    scn.cycles.glossy_bounces = 2
    scn.cycles.transparent_max_bounces = 16
    scn.render.film_transparent = False
    scn.render.resolution_x, scn.render.resolution_y = res
    scn.render.resolution_percentage = 100
    for vt in ('Khronos PBR Neutral', 'AgX', 'Filmic', 'Standard'):
        try:
            scn.view_settings.view_transform = vt
            break
        except Exception:
            continue
    scn.view_settings.exposure = 0.0
    scn.render.image_settings.file_format = 'PNG'
    scn.render.image_settings.color_mode = 'RGB'
    scn.render.image_settings.color_depth = '8'
    scn.render.image_settings.compression = 40
    scn.render.filepath = path
    t = time.time()
    bpy.ops.render.render(write_still=True)
    return time.time() - t


def ctx_grid(name, size, n, zfun, mat, coll):
    t = np.linspace(-size / 2, size / 2, n + 1, dtype=np.float32)
    X, Y = np.meshgrid(t, t)
    Z = zfun(X, Y)
    V = np.stack([X.ravel(), Y.ravel(), Z.ravel()], 1).astype(np.float32)
    i, j = np.meshgrid(np.arange(n, dtype=np.int64), np.arange(n, dtype=np.int64), indexing='ij')
    base = (i * (n + 1) + j).ravel()
    Q = np.stack([base, base + 1, base + n + 2, base + n + 1], 1).astype(np.int32)
    C = np.zeros((len(V), 4), np.float32)
    return add_obj(name, make_mesh(name, V, Q, C, mat), coll)


def ctx_ground_soil(coll, M, seed=77, path=False):
    rng = np.random.default_rng(seed)
    amp = 0.0025 if path else 0.0045

    def zf(X, Y):
        r = np.hypot(X, Y)
        far = 0.35 * sstep(4.2, 7.4, r) * (0.55 + 0.45 * np.sin(X * 0.55 + 1.0) * np.cos(Y * 0.42 - 0.4))
        return (far + amp * np.sin(X * 9.1 + 0.3) * np.cos(Y * 7.7) + amp * 0.6 * np.sin(X * 21.0 - Y * 13.0)).astype(np.float32)

    obs = [ctx_grid('ctx_soil_ground', 15.0, 150, zf, M['ctx_path' if path else 'ctx_soil'], coll)]
    n = 26 if path else 110
    a, q = rng.uniform(0, 6.283, n), 4.2 * np.sqrt(rng.random(n))
    cx, cy = q * np.cos(a), q * np.sin(a)
    rr = rng.uniform(0.004, 0.016, n)
    radii = np.stack([rr * rng.uniform(0.8, 1.3, n), rr * rng.uniform(0.8, 1.3, n), rr * rng.uniform(0.45, 0.75, n)], 1)
    z = zf(cx, cy) - radii[:, 2] * rng.uniform(0.3, 0.6, n)
    col = np.zeros((n, 4), np.float32)
    peb = rng.random(n) < (0.7 if path else 0.45)
    col[:, 1] = np.where(peb, 0.3, 0.8)
    col[:, 2] = peb.astype(np.float32)
    col[:, 3] = 1.0
    geo = lump_geo(np.stack([cx, cy, z], 1), radii, rng, S=10, R=5, rough=0.16 if not path else 0.08, tilt=0.6)
    obs.append(add_obj('ctx_soil_lumps', lump_mesh('ctx_soil_lumps', geo, np.arange(n), col, M['ctx_path' if path else 'ctx_soil']), coll))
    return obs


def round_rect(cx, cy, hx, hy, rc, k=2, m=3):
    """Đa giác chữ nhật bo góc, CCW (nhìn từ +z): m điểm cung mỗi góc + k điểm giữa mỗi cạnh."""
    cs = ((1, 1, 0.0), (-1, 1, 90.0), (-1, -1, 180.0), (1, -1, 270.0))
    arcs = []
    for (sx, sy, a0) in cs:
        ax, ay = cx + sx * (hx - rc), cy + sy * (hy - rc)
        arcs.append([(ax + rc * math.cos(math.radians(a0 + 90.0 * j / (m - 1))), ay + rc * math.sin(math.radians(a0 + 90.0 * j / (m - 1)))) for j in range(m)])
    pts = []
    for ci in range(4):
        pts += arcs[ci]
        p0, p1 = arcs[ci][-1], arcs[(ci + 1) % 4][0]
        for j in range(1, k + 1):
            t = j / (k + 1.0)
            pts.append((p0[0] + (p1[0] - p0[0]) * t, p0[1] + (p1[1] - p0[1]) * t))
    return pts


def mat_noise_flat(name, c0, c1, rough=0.95, spec=0.2):
    """Nền một tông + vân nhiễu (mạch vữa, tuyết nền)."""
    m, nt, out = new_mat(name)
    geo = nt.node('ShaderNodeNewGeometry', (-1100, 0))
    P = geo.outputs['Position']
    n1 = nt.noise(P, 26.0, 3.0, 0.55, (-800, 300))
    n2 = nt.noise(P, 420.0, 2.0, 0.6, (-800, 0))
    col = nt.mix(L(c0), L(c1), nt.ramp(n1, 0.35, 0.7, (-550, 300)), loc=(-300, 300))
    col = nt.mix(col, nt.mix(col, (1.0, 1.0, 1.0, 1.0), 0.22, 'MIX', loc=(-550, 0)), nt.ramp(n2, 0.6, 0.75, (-550, -200)), loc=(-100, 300))
    b = nt.node('ShaderNodeBsdfPrincipled', (300, 300))
    b.inputs['Roughness'].default_value = rough
    b.inputs['Specular IOR Level'].default_value = spec
    nt.link(col, b.inputs['Base Color'])
    bn = nt.node('ShaderNodeBump', (0, -300))
    bn.inputs['Strength'].default_value = 0.4
    bn.inputs['Distance'].default_value = 0.003
    nt.link(n2, bn.inputs['Height'])
    nt.link(bn.outputs['Normal'], b.inputs['Normal'])
    nt.link(b.outputs['BSDF'], out.inputs['Surface'])
    return m


def mat_ctx_paving(stone):
    """Đá lát: mỗi slabs một tông (Col.R ngẫu nhiên) + đốm khoáng + bụi đất; bo mép 8 mm trong lưới."""
    m, nt, out = new_mat('ctx_paving')
    geo = nt.node('ShaderNodeNewGeometry', (-1500, 500))
    P = geo.outputs['Position']
    at = nt.attr('Col', (-1500, -300))
    R = nt.sep(at.outputs['Color'], (-1300, -300))[0]
    big = nt.noise(P, 3.0, 2.0, 0.5, (-900, 900))
    dirt = nt.noise(P, 7.0, 2.0, 0.5, (-900, -1100))
    vc = nt.voronoi(P, 520.0, 'F1', (-900, 400))
    vd = vc.outputs['Distance']
    rnd = nt.sep(vc.outputs['Color'], (-650, 400))[0]
    col = nt.mix(stone['dark'], stone['mid'], nt.ramp(R, 0.0, 0.55, (-1100, -300)), loc=(-900, 300))
    col = nt.mix(col, stone['light'], nt.ramp(R, 0.55, 1.0, (-1100, -450)), loc=(-700, 300))
    col = nt.mix(col, stone['warm'], nt.math('MULTIPLY', nt.ramp(big, 0.5, 0.8, (-650, 900)), 0.45), loc=(-500, 300))
    fall = nt.math('SUBTRACT', 1.0, nt.ramp(vd, 0.24, 0.46, (-650, 250)), loc=(-450, 250))
    dk = nt.math('MULTIPLY', fall, nt.math('SUBTRACT', 1.0, nt.ramp(rnd, 0.085, 0.135, (-650, 400)), loc=(-450, 400)), loc=(-250, 400))
    lt = nt.math('MULTIPLY', fall, nt.ramp(rnd, 0.80, 0.88, (-650, 550)), loc=(-250, 550))
    col = nt.mix(col, stone['grain_d'], nt.math('MULTIPLY', dk, 0.85), loc=(-250, 300))
    col = nt.mix(col, stone['grain_l'], nt.math('MULTIPLY', lt, 0.70), loc=(-50, 300))
    col = nt.mix(col, stone['grain_d'], nt.math('MULTIPLY', nt.ramp(dirt, 0.58, 0.80, (-650, -1100)), 0.38), loc=(150, 300))
    b = nt.node('ShaderNodeBsdfPrincipled', (900, 300))
    b.inputs['Roughness'].default_value = 0.8
    b.inputs['Specular IOR Level'].default_value = 0.35
    nt.link(col, b.inputs['Base Color'])
    bn = nt.node('ShaderNodeBump', (600, -300))
    bn.inputs['Strength'].default_value = 0.25
    bn.inputs['Distance'].default_value = 0.0008
    nt.link(vd, bn.inputs['Height'])
    nt.link(bn.outputs['Normal'], b.inputs['Normal'])
    nt.link(b.outputs['BSDF'], out.inputs['Surface'])
    return m


def mat_ctx_turf(alt):
    """Nền cỏ: ĐÚNG ảnh tile cỏ của game (flora-turf-alb.webp 512², 3,2 m) + bump từ flora-turf-h.png.
    alt = True: bản master 2048 (trung bình 92·120·58) — kiểm vòng cỏ khớp cả hai."""
    m, nt, out = new_mat('ctx_turf_alt' if alt else 'ctx_turf')
    src = (os.path.join(REPO, 'output/flora-char-2026-11-25/turf/turf-alb-2048.png') if alt
           else os.path.join(REPO, 'public/models/flora-turf-alb.webp'))
    alb = bpy.data.images.load(src, check_existing=True)
    alb.colorspace_settings.name = 'sRGB'
    geo = nt.node('ShaderNodeNewGeometry', (-1100, 0))
    mp = nt.node('ShaderNodeMapping', (-900, 0))
    mp.inputs['Scale'].default_value = (1.0 / 3.2, 1.0 / 3.2, 1.0 / 3.2)
    nt.link(geo.outputs['Position'], mp.inputs['Vector'])
    ta = nt.node('ShaderNodeTexImage', (-650, 200))
    ta.image = alb
    nt.link(mp.outputs['Vector'], ta.inputs['Vector'])
    b = nt.node('ShaderNodeBsdfPrincipled', (300, 300))
    b.inputs['Roughness'].default_value = 0.88
    b.inputs['Specular IOR Level'].default_value = 0.2
    nt.link(ta.outputs['Color'], b.inputs['Base Color'])
    try:
        hg = bpy.data.images.load(os.path.join(REPO, 'public/models/flora-turf-h.png'), check_existing=True)
        hg.colorspace_settings.name = 'Non-Color'
        th = nt.node('ShaderNodeTexImage', (-650, -200))
        th.image = hg
        nt.link(mp.outputs['Vector'], th.inputs['Vector'])
        bn = nt.node('ShaderNodeBump', (0, -300))
        bn.inputs['Strength'].default_value = 0.45
        bn.inputs['Distance'].default_value = 0.02
        nt.link(th.outputs['Color'], bn.inputs['Height'])
        nt.link(bn.outputs['Normal'], b.inputs['Normal'])
    except Exception as e:
        log('không nạp được ảnh độ cao cỏ:', e)
    nt.link(b.outputs['BSDF'], out.inputs['Surface'])
    return m


def ctx_ground_paving(coll, M, seed=78):
    rng = np.random.default_rng(seed)
    obs = [ctx_grid('ctx_grout', 15.0, 2, lambda X, Y: np.full(X.shape, -0.014, np.float32), M['ctx_grout'], coll)]
    V, F, C = [], [], []
    y = -7.5
    row = 0
    while y < 7.5:
        d = rng.uniform(0.50, 0.72)
        x = -7.5 - (0.3 if row % 2 else 0.0)
        while x < 7.5:
            w = rng.uniform(0.42, 0.98)
            x0, x1, y0, y1 = x + 0.007, x + w - 0.007, y + 0.007, y + d - 0.007
            h = rng.uniform(-0.003, 0.0025)
            cxm, cym, hx, hy = (x0 + x1) / 2, (y0 + y1) / 2, (x1 - x0) / 2, (y1 - y0) / 2
            rc = min(0.025, hx * 0.4, hy * 0.4)
            pts = round_rect(cxm, cym, hx, hy, rc, k=2, m=3)
            pts = [(px + rng.normal(0, 0.0012), py + rng.normal(0, 0.0012)) for (px, py) in pts]
            m = len(pts)
            base = len(V)
            top = [(cxm + (px - cxm) * (1 - 0.008 / hx), cym + (py - cym) * (1 - 0.008 / hy), h) for (px, py) in pts]
            mid = [(px, py, h - 0.008) for (px, py) in pts]
            bot = [(px, py, -0.014) for (px, py) in pts]
            V += top + mid + bot
            F.append(tuple(base + k for k in range(m)))
            for k in range(m):
                k2 = (k + 1) % m
                F.append((base + k, base + m + k, base + m + k2, base + k2))
                F.append((base + m + k, base + 2 * m + k, base + 2 * m + k2, base + m + k2))
            C += [(rng.random(), 0.0, 0.0, 0.0)] * (3 * m)
            x += w
        y += d
        row += 1
    me = bpy.data.meshes.new('ctx_slabs')
    me.from_pydata(V, [], F)
    me.update()
    at = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
    at.data.foreach_set('color', np.ascontiguousarray(np.array(C, np.float32)).ravel())
    me.materials.append(M['ctx_paving'])
    obs.append(add_obj('ctx_slabs', me, coll))
    return obs


def ctx_ground_turf(coll, M, seed=79, blades=True, alt=False):
    rng = np.random.default_rng(seed)

    def zf(X, Y):
        r = np.hypot(X, Y)
        return (0.25 * sstep(4.5, 7.5, r) * (0.6 + 0.4 * np.sin(X * 0.5) * np.cos(Y * 0.45)) + 0.004 * np.sin(X * 7.0) * np.cos(Y * 6.0)).astype(np.float32)

    obs = [ctx_grid('ctx_turf_ground', 15.0, 120, zf, M['ctx_turf_alt' if alt else 'ctx_turf'], coll)]
    if blades and not A.quick:
        S = 1.1
        r_in, r_out = 0.16 * S / 1.1, 0.50 * S / 1.1
        n = 52000
        rb = 1.75 * np.sqrt(rng.random(n))
        ab = rng.uniform(0, 6.283, n)
        keep = rb > r_out * 1.02
        rb, ab = rb[keep], ab[keep]
        n = len(rb)
        L = rng.uniform(0.055, 0.125, n)
        w = rng.uniform(0.0018, 0.0032, n)
        th0 = rng.uniform(0.05, 0.5, n)
        root = np.stack([np.full(n, 0.020), np.full(n, 0.050), np.full(n, 0.016)], 1)
        tip = tinted([(76, 112, 48), (66, 100, 42), (90, 120, 52), (104, 128, 60), (60, 92, 38), (120, 138, 66)], n, rng, 0.08)
        Vb, Qb, Cb = grass_strips(rb * np.cos(ab), rb * np.sin(ab), L, w, ab, th0, th0 + rng.uniform(0.25, 0.7, n), np.ones(n), rng.uniform(0.0, 0.012, n), np.zeros(n), root, tip)
        obs.append(add_obj('ctx_turf_blades', strips_mesh('ctx_turf_blades', Vb, Qb, Cb, M['blade_lit']), coll))
    return obs


def ctx_ground_snow(coll, M, seed=80):
    def zf(X, Y):
        r = np.hypot(X, Y)
        return (0.35 * sstep(4.2, 7.4, r) * (0.6 + 0.4 * np.sin(X * 0.5) * np.cos(Y * 0.42)) + 0.003 * np.sin(X * 8.0 + 1.0) * np.cos(Y * 6.5) + 0.0012 * np.sin(X * 23.0 - Y * 17.0)).astype(np.float32)
    return [ctx_grid('ctx_snow_ground', 15.0, 150, zf, M['ctx_snow'], coll)]


def ctx_stage(scn, png_p, M):
    cdir = os.path.join(OUT, RND, 'ctx')
    img = bpy.data.images.load(png_p, check_existing=False)
    dm = mat_decal('imp_decal_ctx', img)
    hide_look(True)
    coll = get_coll('IMPACT_CTX')
    sun, wld = ctx_world(scn)
    made = [sun, wld]
    shots = []                                        # (nhãn, file, nhóm, cỡ ô, camera)
    smp = 40 if A.quick else 160
    res = (800, 450) if A.quick else (1600, 900)
    Z = 0.012

    def game(tx, ty):
        return (tx, ty - 10.0 * math.cos(math.radians(30)), 10.0 * math.sin(math.radians(30)) + 0.05), (tx, ty, 0.18)

    def near(tx, ty, S):
        d = min(2.4, max(0.75, 1.9 * S))
        return (tx + 0.28 * S, ty - d, 1.5), (tx, ty, 0.02)

    def run(tag, title, ground_fn, decals, near_ks=None):
        obs = ground_fn(coll, M)
        dec = []
        for k, (i, x, y, yaw, mir) in enumerate(decals):
            S = CELLS[i]['size']
            dec.append(decal_quad('ctxd_%s_%d' % (tag, k), i, S, sub=1, mat=dm, coll=coll, loc=(x, y, Z), yaw=yaw, mirror=mir))
        dt = 0.0
        pos, look = game(0.0, 0.0)
        f = os.path.join(cdir, '%s_game.png' % tag)
        dt += ctx_render(scn, f, pos, look, res, smp)
        crops = []
        cw = int(res[0] * 0.35)
        ch = int(cw * 9 / 16)
        for k, (i, x, y, yaw, mir) in enumerate(decals[:10]):
            px = project_px(pos, look, 45.0, res, (x, y, 0.0))
            if px is None:
                continue
            left = int(min(max(0, px[0] - cw // 2), res[0] - cw))
            top = int(min(max(0, px[1] - ch // 2), res[1] - ch))
            crops.append(dict(file=f, extract=dict(left=left, top=top, width=cw, height=ch),
                              label='%s · [%d] %s — crop ×%.1f' % (title, i, CELLS[i]['name'], res[0] / cw)))
        shots.append(dict(label='%s — camera game 10 m / 30°' % title, file=f, group='game', crops=crops))
        # camera TRUNG: nhìn nghiêng 30° như game nhưng gần hơn — decal to ra, vẫn đúng dáng phối cảnh
        cx = float(np.mean([d[1] for d in decals]))
        cy = float(np.mean([d[2] for d in decals]))
        ext = float(max(max(abs(d[1] - cx), abs(d[2] - cy)) for d in decals))
        dist = min(9.5, max(3.0, 1.3 * ext + 1.5))
        f1 = os.path.join(cdir, '%s_mid.png' % tag)
        dt += ctx_render(scn, f1, (cx, cy - dist * math.cos(math.radians(30)), dist * math.sin(math.radians(30)) + 0.05), (cx, cy, 0.1), res, smp)
        shots.append(dict(label='%s — camera %.0f m / 30°' % (title, dist), file=f1, group='mid'))
        for k in (near_ks if near_ks is not None else range(min(4, len(decals)))):
            i, x, y, yaw, mir = decals[k]
            S = CELLS[i]['size']
            pos, look = near(x, y, S)
            f2 = os.path.join(cdir, '%s_near_%02d_%s.png' % (tag, k, CELLS[i]['name']))
            dt += ctx_render(scn, f2, pos, look, res, smp)
            shots.append(dict(label='%s · [%d] %s — 1,5 m' % (title, i, CELLS[i]['name']), file=f2, group='near', idx=i))
        log('CTX', tag, '%.1fs' % dt, len(decals), 'decal')
        free_objs(obs + dec)

    D2R = math.radians
    run('soil', 'đất khô: nứt đất + hố lõm', lambda c, m: ctx_ground_soil(c, m, 77),
        [(0, -3.3, 1.15, D2R(20), False), (1, 0.0, 1.15, D2R(-35), False), (2, 3.3, 1.15, D2R(65), False),
         (6, -3.0, -1.7, 0.0, False), (7, 0.0, -1.7, D2R(10), False), (8, 3.2, -1.7, D2R(-15), False)])
    run('paving', 'đá lát: nứt đá', lambda c, m: ctx_ground_paving(c, m),
        [(3, -2.9, 0.0, D2R(12), False), (4, 0.0, 0.0, D2R(-28), False), (5, 3.1, 0.0, D2R(40), False)])
    trail = [(9 if k % 2 == 0 else 10, -0.11 if k % 2 == 0 else 0.11, -3.0 + 0.74 * k, 0.0, False) for k in range(9)]
    trail += [(11, 0.66, -3.0 + 0.8 * k, D2R(4 * (-1) ** k), False) for k in range(9)]
    run('path', 'lối mòn: dấu giày + dấu móng ngựa', lambda c, m: ctx_ground_soil(c, m, 81, path=True), trail, near_ks=(3, 4, 13))
    run('turf', 'cỏ: vòng cỏ dập (tile đã ship)', lambda c, m: ctx_ground_turf(c, m), [(12, 0.0, 0.0, 0.0, False)])
    run('turf_alt', 'cỏ: vòng cỏ dập (tile 92·120·58)', lambda c, m: ctx_ground_turf(c, m, alt=True), [(12, 0.0, 0.0, D2R(90), False)])
    run('snow', 'tuyết: dấu giày', lambda c, m: ctx_ground_snow(c, m),
        [(14, -0.11 if k % 2 == 0 else 0.11, -2.6 + 0.74 * k, 0.0, k % 2 == 1) for k in range(8)], near_ks=(3, 4))
    run('dust_soil', 'vệt bụi trên đất', lambda c, m: ctx_ground_soil(c, m, 82),
        [(13, -1.6, 0.0, D2R(30), False), (13, 0.0, 0.3, D2R(-50), False), (13, 1.7, -0.2, D2R(100), False)], near_ks=(1,))
    run('dust_paving', 'vệt bụi trên đá lát', lambda c, m: ctx_ground_paving(c, m, 78),
        [(13, -1.5, 0.0, D2R(30), False), (13, 0.2, 0.2, D2R(-50), False), (13, 1.9, -0.1, D2R(100), False)], near_ks=(1,))
    scn.cycles.samples = int(SAMPLES)
    scn.cycles.use_denoising = False
    scn.render.film_transparent = True
    scn.render.resolution_x = scn.render.resolution_y = RES
    for im in (img,):
        bpy.data.images.remove(im)
    return shots


# ------------------------------------------------------------------ contact sheet (sharp)
def sheet_stage(png_p, boards, shots):
    q = '.quick' if A.quick else ''
    W = 2400
    grey = os.path.join(WORK, 'atlas_grey%s.png' % q)
    alph = os.path.join(WORK, 'atlas_alpha%s.png' % q)
    flat = os.path.join(WORK, 'atlas_flat%s.png' % q)
    tasks = [dict(prep=dict({'in': png_p}, grey=grey, alpha=alph, flat=flat))]
    tiles = []
    for spec in CELLS:
        r, c = divmod(spec['i'], COLS)
        tiles.append(dict(file=grey, extract=dict(left=c * CELL, top=r * CELL, width=CELL, height=CELL),
                          label='[%d] %s · %.2f m · %s' % (spec['i'], spec['name'], spec['size'], VI[spec['kind']])))
    s1 = os.path.join(OUT, 'contact-%s-atlas.png' % RND)
    s2 = os.path.join(OUT, 'contact-%s-alpha.png' % RND)
    tasks.append(dict(sheet=dict(out=s1, width=W, cols=4, tiles=tiles, title='impact-decals-atlas %s — 15 ô, albedo trộn trên nền xám (2,3×)' % RND)))
    tasks.append(dict(sheet=dict(out=s2, width=W, cols=4, tiles=[dict(t, file=alph) for t in tiles], bg='#101216',
                                 title='impact-decals-atlas %s — KÊNH ALPHA (trắng = đục): mép, lề trong ≥ 10 px, ô 15 trống' % RND)))
    outs = [s1, s2]
    g = [s for s in shots if s['group'] in ('game', 'mid')]
    if g:
        s3 = os.path.join(OUT, 'contact-%s-context-game.png' % RND)
        tasks.append(dict(sheet=dict(out=s3, width=W, cols=3, tiles=[dict(file=s['file'], label=s['label']) for s in g],
                                     title='TRONG BỐI CẢNH %s — camera game 10 m / 30° rồi camera gần hơn (cùng góc nghiêng)' % RND)))
        outs.append(s3)
    crops = [c for s in shots if s['group'] == 'game' for c in s.get('crops', [])]
    if crops:
        s6 = os.path.join(OUT, 'contact-%s-context-crops.png' % RND)
        tasks.append(dict(sheet=dict(out=s6, width=W, cols=4, tiles=crops, title='TRONG BỐI CẢNH %s — CROP quanh từng decal trong ảnh camera game (10 m)' % RND)))
        outs.append(s6)
    n = [s for s in shots if s['group'] == 'near']
    if n:
        s4 = os.path.join(OUT, 'contact-%s-context-near.png' % RND)
        tasks.append(dict(sheet=dict(out=s4, width=W, cols=3, tiles=[dict(file=s['file'], label=s['label']) for s in n], title='TRONG BỐI CẢNH %s — camera 1,5 m' % RND)))
        outs.append(s4)
    if boards:
        s5 = os.path.join(OUT, 'contact-%s-look.png' % RND)
        tasks.append(dict(sheet=dict(out=s5, width=W, cols=min(4, len(boards)), tiles=[dict(file=b, label=os.path.basename(b)) for b in boards],
                                     title='BẢNG NHÌN blender_look.py %s — địa hình 3D (textured / clay / silhouette) + decal (textured / silhouette)' % RND)))
        outs.append(s5)
    rep = run_node(tasks)
    return outs, [dict(sheet=r.get('sheet'), width=r.get('width'), height=r.get('height')) for r in rep if r.get('sheet')]


# ------------------------------------------------------------------ main
def main():
    scn = reset_scene()
    dev = setup_cycles(scn)
    cam = setup_data_scene(scn, dev)
    M = make_materials()
    BH = builder_hash() + ('q' if A.quick else 'f')
    log('device', dev, '· builder', BH, '· round', RND, '· stage', A.stage)
    cells = run_cells(scn, cam, M, BH)
    atlas, raw_p, stats, alphas = assemble(cells)
    for i in sorted(stats):
        log('ô %2d %-22s alpha %.2f (phủ %.0f%%) · mép %d · màu %s · %s' % (
            i, CELLS[i]['name'], stats[i].get('alpha_max', 0), 100 * stats[i].get('alpha_cov', 0), stats[i].get('border_alpha_max', 0),
            stats[i].get('mean_srgb_a95'), stats[i].get('feature_m')))
    png_p, webp_p, js_p, rep = write_outputs(atlas, raw_p, stats)
    log('WEBP', rep)
    boards, shots = [], []
    if not A.no_look:
        boards = look_stage(png_p, alphas, M)
    if not A.no_ctx:
        shots = ctx_stage(scn, png_p, M)
    sheets = []
    if not A.no_sheet:
        sheets, _ = sheet_stage(png_p, boards, shots)
        log('CONTACT', sheets)
    report = dict(round=RND, device=dev, builder=BH, res=RES, samples=SAMPLES, webp=rep, atlasPng=png_p, cellsJson=js_p, sheets=sheets,
                  look=boards, ctx=[s['file'] for s in shots], stats={str(k): v for k, v in stats.items()})
    with open(os.path.join(OUT, RND, 'impact-decals-report.json'), 'w', encoding='utf-8') as f:
        json.dump(report, f, ensure_ascii=False, indent=1)
    print('IMPACT_DECALS_REPORT ' + json.dumps(dict(webp=rep, atlasPng=png_p, cellsJson=js_p, sheets=sheets), ensure_ascii=False))


if __name__ == '__main__':
    main()
