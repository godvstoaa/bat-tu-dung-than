# -*- coding: utf-8 -*-
# ============================================================================
#  FLORA — BỤI LÁ CỎ THẬT «flora-grass.glb» (9 node, true thin-blade geometry)
#  Game "Huyền Quán" · three.js r170 · pipeline Blender-first (skill aaa-web-game).
#
#  Node (mesh, mét, gốc (0,0,0) = tâm đáy, transform đơn vị, không skin/anim):
#    flora_lawn_0..2    cỏ sân cắt      0.065–0.105 m · 16–20 lá · 3 đoạn (5 tris/lá) · 3.5–5 mm
#    flora_meadow_0..2  cỏ đồng cụm     0.26–0.46 m   · 10–13 lá · 4 đoạn (7 tris/lá) · 6–9 mm
#    flora_tall_0..2    cỏ cao chỗ ẩm   0.70–1.05 m   · 8–10 lá  · 4 đoạn (7 tris/lá) · 8–12 mm
#
#  Thuộc tính đỉnh
#    POSITION   lá dải mỏng thật: đường tâm cong (góc nghiêng tăng dần về ngọn, tích phân
#               theo chiều dài cung), thon gốc → vai (0.7) → ngọn, xoắn dọc chiều dài,
#               mép lệch ±4 %, một vài lá gãy/gập ở meadow & tall.
#    NORMAL     pháp tuyến mặt lá trộn về hướng lên: n = normalize(lerp(faceN, up, k)),
#               k = 0.55 lawn / 0.45 meadow / 0.35 tall (custom split normal).
#    TEXCOORD_0 v = 0 ở gốc → 1 ở ngọn; u = dải hẹp trong strip atlas của loài
#               (lá khô dùng strip rơm). Atlas albedo 1024×512 (8 strip × 128 px).
#    COLOR_0    VEC4 float = (R độ khô 0..1, G pha gió 0..1, B biến thiên màu 0..1,
#               A trọng số gió = h/H dọc chiều dài lá: 0 ở gốc → 1 ở ngọn).
#               ⚠ KHÔNG phải màu: engine phải tắt vertexColors (three.js nhân COLOR_0 vào
#               diffuse mặc định) và đọc kênh trong shader riêng.
#  Node extras: {"flora":{"species","variant","height"}}  (height = cao độ đỉnh khóm, m)
#  Vật liệu «flora_blade»: 1 PBR, atlas albedo nhúng (WebP), doubleSided, roughness 0.55.
#
#  Đóng gói = pipeline của repo: Blender raw GLB → node (@gltf-transform + sharp từ
#  node_modules của repo; script JS đưa qua stdin nên không ghi file ngoài phạm vi):
#  texture → WebP; POSITION giữ float32 (node đơn vị — quantize() mặc định của gltf-transform
#  dịch/co node; int16 normalized chỉ chứa được [−1,1]); NORMAL → int8 normalized VEC3;
#  TEXCOORD_0 → uint16 normalized; COLOR_0 giữ float32 VEC4; KHR_mesh_quantization +
#  EXT_meshopt_compression.
#  POSITION giữ float32: int16 normalized chuẩn chỉ chứa được [−1,1] (cỏ cao 1,05 m tràn), còn
#  quantize() mặc định thì dịch/co NODE → float32 giữ node đơn vị và mọi loader (three.js r170)
#  giải đúng kích thước — đã kiểm bằng three.js trong Chromium (xem LOOK_NOTES).
#
#  Chạy (Blender 5.2 headless):
#    blender -b --python scripts/blender/gen_flora_blades.py -- --out <flora-grass.glb>
#    blender -b --python scripts/blender/gen_flora_blades.py -- --no-export --look <thư mục> --round 1
#    (tùy chọn: --context --audit --albedo --work <thư mục tạm> --samples N --res N)
# ============================================================================
import bpy, sys, os, math, json, random, subprocess, shutil, runpy, time, io, contextlib, argparse
import numpy as np
from mathutils import Vector, Matrix, noise as mnoise

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
DEFAULT_OUT = os.path.join(ROOT, 'public', 'models', 'flora-grass.glb')
DEFAULT_SKILL = r'C:/Users/User/.claude/skills/aaa-web-game'
TEMP_DEFAULT = r'C:/Users/User/AppData/Local/Temp/hq-flora-b1'

ATLAS_W, ATLAS_H = 1024, 512
TRI_BUDGET = 2500
MAT_EXPORT, MAT_LOOK = 'flora_blade', 'flora_blade_preview'
COLLECTION = 'flora_grass'
REF_NAME = 'flora_scale_ref'
DRY_P = 0.08                       # ~8 % lá khô (R 0.5–1.0), còn lại R 0–0.15
BAND = (0.28, 0.72)                # tâm dải UV trong strip (tránh nhòe sang strip láng giềng ở mip xa)
MIDRIB_STRIPS = {4, 6}             # strip có gân giữa rõ → dải UV căn giữa lá
TINT_MUL = np.array([0.20, 0.05, -0.25])     # tint = 1 + (B − 0.5) · TINT_MUL   (công thức cho engine)
DRY_MUL = np.array([0.22, 0.10, -0.30])      # dry  = 1 + R · DRY_MUL
MACRO_D = dict(lawn=0.5, meadow=0.9, tall=1.6)
NORMALS_MODE = {}                  # node → 'custom' (đặt được custom split normal) hoặc lý do fallback

# ---------------------------------------------------------------- LOÀI & BIẾN THỂ
# Khóm = cụm CHỔI (tiller) trong đĩa gốc 1–3 cm; mỗi chồi ra nhiều lá. Lá NON: ngắn, đứng,
# hẹp, màu sáng; lá GIÀ: dài, nghiêng ra ngoài, ngọn rủ, màu sẫm. Mọi lá đứng gần thẳng ở
# phần bẹ (t < ts) rồi cong ra dần; LÁ DÀI thì đứng hơn lá ngắn và được fit_blade co góc
# tới nằm vừa bán kính thẻ `reach`.
# young: tỉ lệ lá non · young_h/young_lean: cao độ & nghiêng lá non · lean: nghiêng lá già
# (độ, tổng cộng) · droop_p/arch: tỉ lệ & góc ngọn rủ thêm · twist: tổng xoắn dọc lá (độ).
STATIONS = {3: (0.30, 0.58), 4: (0.22, 0.44, 0.66)}   # đốt theo chiều dài cung; ngọn = 1.0
SPEC = dict(
    lawn=dict(key='lawn', soft=0.55, keel=30.0, seg=3, sink=0.008, cap=78.0, th0=(7.0, 16.0), ts=(0.04, 0.14),
              width=(0.0035, 0.0050), w_nom=0.0050, strips=[0, 1, 2], strip_w=[0.40, 0.32, 0.28],
              dry_strip=7, reach=0.085, card=dict(w=0.26, h=0.12, flat=0.30),
              variants=[
                  dict(v=0, blades=20, top=0.065, young=0.50, young_h=(0.60, 0.85), young_lean=(8, 22),
                       lean=(32, 44), droop_p=0.25, arch=(6, 18), twist=(8, 40), roll_sd=18,
                       pw=(0.9, 1.15), hmean=0.86, hsd=0.07, tillers=7, root_r=(0.014, 0.024),
                       bias=(0.0, 0.0), broken=0, seed=1101),
                  dict(v=1, blades=18, top=0.085, young=0.40, young_h=(0.55, 0.80), young_lean=(8, 22),
                       lean=(34, 46), droop_p=0.30, arch=(8, 22), twist=(10, 50), roll_sd=20,
                       pw=(0.9, 1.2), hmean=0.84, hsd=0.10, tillers=6, root_r=(0.016, 0.026),
                       bias=(0.6, 0.2), broken=0, seed=1102),
                  dict(v=2, blades=16, top=0.105, young=0.32, young_h=(0.50, 0.80), young_lean=(8, 24),
                       lean=(34, 48), droop_p=0.40, arch=(10, 26), twist=(12, 55), roll_sd=22,
                       pw=(0.95, 1.2), hmean=0.82, hsd=0.12, tillers=5, root_r=(0.018, 0.028),
                       bias=(-0.4, 0.7), broken=0, seed=1103),
              ]),
    meadow=dict(key='meadow', soft=0.45, keel=24.0, seg=4, sink=0.012, cap=152.0,
                width=(0.006, 0.009), w_nom=0.0090, strips=[3, 4], strip_w=[0.5, 0.5],
                dry_strip=7, reach=0.195, card=dict(w=0.42, h=0.48, flat=0.50),
                variants=[
                    dict(v=0, blades=13, top=0.26, young=0.45, young_h=(0.45, 0.75), young_lean=(4, 14),
                         lean=(22, 55), droop_p=0.45, arch=(15, 55), twist=(25, 95), roll_sd=24,
                         pw=(1.25, 1.65), hmean=0.85, hsd=0.09, tillers=4, root_r=(0.015, 0.025),
                         bias=(0.5, -0.5), broken=0, seed=2201),
                    dict(v=1, blades=11, top=0.36, young=0.34, young_h=(0.45, 0.75), young_lean=(4, 14),
                         lean=(25, 60), droop_p=0.55, arch=(20, 65), twist=(25, 100), roll_sd=26,
                         pw=(1.25, 1.65), hmean=0.84, hsd=0.11, tillers=3, root_r=(0.018, 0.028),
                         bias=(0.7, 0.2), broken=1, seed=2202),
                    dict(v=2, blades=10, top=0.46, young=0.30, young_h=(0.45, 0.72), young_lean=(4, 14),
                         lean=(25, 60), droop_p=0.65, arch=(25, 75), twist=(25, 100), roll_sd=28,
                         pw=(1.25, 1.65), hmean=0.82, hsd=0.13, tillers=3, root_r=(0.018, 0.028),
                         bias=(0.7, 0.6), broken=2, seed=2203),
                ]),
    tall=dict(key='tall', soft=0.35, keel=22.0, seg=4, sink=0.015, cap=152.0,
              width=(0.008, 0.012), w_nom=0.0120, strips=[5, 6], strip_w=[0.45, 0.55],
              dry_strip=7, reach=0.285, card=dict(w=0.60, h=1.10, flat=0.70),
              variants=[
                  dict(v=0, blades=10, top=0.70, young=0.40, young_h=(0.50, 0.80), young_lean=(3, 12),
                       lean=(15, 45), droop_p=0.50, arch=(15, 60), twist=(30, 110), roll_sd=26,
                       pw=(1.25, 1.65), hmean=0.85, hsd=0.08, tillers=3, root_r=(0.020, 0.028),
                       bias=(0.0, 0.6), broken=0, seed=3301),
                  dict(v=1, blades=9, top=0.88, young=0.33, young_h=(0.50, 0.78), young_lean=(3, 12),
                       lean=(15, 50), droop_p=0.60, arch=(20, 65), twist=(30, 110), roll_sd=28,
                       pw=(1.25, 1.65), hmean=0.84, hsd=0.10, tillers=3, root_r=(0.020, 0.030),
                       bias=(0.7, 0.0), broken=1, seed=3302),
                  dict(v=2, blades=8, top=1.05, young=0.30, young_h=(0.50, 0.78), young_lean=(3, 12),
                       lean=(15, 50), droop_p=0.70, arch=(25, 70), twist=(30, 110), roll_sd=30,
                       pw=(1.25, 1.65), hmean=0.83, hsd=0.12, tillers=2, root_r=(0.022, 0.030),
                       bias=(0.6, -0.6), broken=1, seed=3303),
              ]),
)
SPECIES = ['lawn', 'meadow', 'tall']

# ---------------------------------------------------------------- ATLAS (sRGB 0–255)
# Mỗi strip = 1 cột 128 px × 512 px: v = 0 gốc (dưới) → 1 ngọn (trên). Cỏ thật TỐI và bão hoà
# thấp: gốc sẫm (bóng đất, mô già), thân màu chính, ngọn sáng & ngả vàng.
STRIPS = [
    dict(key='lawn_b', mid=(78, 110, 54), root=(66, 92, 50), tip=(90, 118, 56), mown=True,
         rust=0, spot=1, drytip=0.12, midrib=None, joint=False),
    dict(key='lawn_a', mid=(86, 116, 52), root=(74, 98, 50), tip=(98, 124, 54), mown=True,
         rust=1, spot=1, drytip=0.25, midrib=None, joint=False),
    dict(key='lawn_c', mid=(92, 120, 50), root=(80, 102, 50), tip=(104, 128, 54), mown=True,
         rust=2, spot=2, drytip=0.35, midrib=None, joint=False),
    dict(key='meadow_b', mid=(84, 112, 46), root=(72, 94, 46), tip=(96, 120, 52), mown=False,
         rust=2, spot=2, drytip=0.35, midrib='mult', joint=True),
    dict(key='meadow_a', mid=(96, 118, 46), root=(82, 98, 46), tip=(108, 124, 52), mown=False,
         rust=3, spot=2, drytip=0.45, midrib=None, joint=True),
    dict(key='tall_b', mid=(70, 100, 54), root=(60, 84, 50), tip=(84, 112, 58), mown=False,
         rust=0, spot=2, drytip=0.30, midrib=None, joint=True),
    dict(key='tall_a', mid=(76, 106, 48), root=(66, 88, 46), tip=(88, 114, 54), mown=False,
         rust=1, spot=3, drytip=0.40, midrib='pale', joint=True),
    dict(key='dry', mid=(150, 136, 92), root=(120, 104, 66), tip=(166, 152, 104), mown=False,
         rust=3, spot=1, drytip=0.0, midrib=None, joint=False),
]
DRY_TIP = np.array([158, 138, 76], np.float32)   # đầu lá úa vàng của strip xanh
RUST_C = np.array([176, 108, 48], np.float32)
SPOT_C = np.array([54, 42, 28], np.float32)
MOWN_C = np.array([150, 142, 92], np.float32)
JOINT_ADD = np.array([4, -12, -6], np.float32)   # đốt/cổ lá: sẫm, hơi tím


# ---------------------------------------------------------------- toán & nhiễu
def sstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def smooth1d(n, k, rng):
    """Hàm ngẫu nhiên trơn 1 chiều n mẫu từ k điểm kiểm soát."""
    cp = rng.random(k + 2).astype(np.float32)
    xs = np.linspace(0, k - 1e-6, n)
    i = xs.astype(np.int32)
    f = sstep(0.0, 1.0, xs - i)
    return cp[i] * (1 - f) + cp[i + 1] * f


def stamp(mask, cx, cy, rx, ry, soft=1.0):
    """Elip mềm vào mask (max)."""
    H, W = mask.shape
    x0, x1 = max(0, int(cx - rx - 1)), min(W, int(cx + rx + 2))
    y0, y1 = max(0, int(cy - ry - 1)), min(H, int(cy + ry + 2))
    if x1 <= x0 or y1 <= y0:
        return
    yy, xx = np.mgrid[y0:y1, x0:x1].astype(np.float32)
    d = ((xx - cx) / rx) ** 2 + ((yy - cy) / ry) ** 2
    np.maximum(mask[y0:y1, x0:x1], np.clip((1.0 - d) * soft, 0.0, 1.0), out=mask[y0:y1, x0:x1])


def srgb_to_lin(c):
    c = np.asarray(c, np.float64) / 255.0
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def lin_to_srgb(c):
    c = np.clip(np.asarray(c, np.float64), 0, 1)
    return np.where(c <= 0.0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - 0.055) * 255.0


def n1(x, y, z=0.0):
    """Perlin −1..1 (mathutils.noise)."""
    return mnoise.noise(Vector((x, y, z)))


def rot_axis(v, axis, ang):
    c, s = math.cos(ang), math.sin(ang)
    cr = np.cross(axis, v)
    d = float(np.dot(axis, v))
    return v * c + cr * s + axis * d * (1.0 - c)


# ---------------------------------------------------------------- ATLAS ALBEDO
def build_atlas(seed=7301):
    """Atlas albedo sRGB (H=512 hàng, W=1024 cột, 3 kênh 0–255). Hàng 0 = v 0 (gốc lá)."""
    W, H = ATLAS_W, ATLAS_H
    SW = W // len(STRIPS)
    yy, xx = np.mgrid[0:H, 0:SW].astype(np.float32)
    v = yy / (H - 1.0)
    x = xx / SW
    U = lambda r, a, b: float(r.uniform(a, b))      # noqa: E731
    atlas = np.zeros((H, W, 3), np.float32)
    for j, st in enumerate(STRIPS):
        r = np.random.default_rng(seed + 97 * j)
        mid = np.array(st['mid'], np.float32)
        root = np.array(st['root'], np.float32)
        tip = np.array(st['tip'], np.float32)
        tz = sstep(0.0, 0.17, v)[..., None]
        tz2 = sstep(0.70, 0.98, v)[..., None]
        col = root * (1.0 - tz) + mid * tz
        col = col * (1.0 - tz2) + tip * tz2
        # banding dọc thân (tần thấp — sinh trưởng theo đốt)
        p1, p2 = U(r, 0.10, 0.16), U(r, 0.22, 0.33)
        band = 1.0 + 0.045 * np.sin(v * 2 * np.pi / p1 + U(r, 0, 6.3)) \
                 + 0.030 * np.sin(v * 2 * np.pi / p2 + U(r, 0, 6.3))
        col = col * band[..., None]
        if st['joint']:
            vj = U(r, 0.20, 0.28)
            g1 = np.exp(-((v - vj) / 0.016) ** 2)[..., None]
            g2 = np.exp(-((v - vj) / 0.030) ** 2)[..., None]
            col = col * (1.0 - 0.10 * g1) + JOINT_ADD * g2
        # loang màu tần trung (đám xanh nhạt/vàng nhạt dọc thân) — blur hộp để trơn
        meso = r.random((H // 16 + 2, SW // 16 + 2, 1)).astype(np.float32)
        meso = np.repeat(np.repeat(meso, 16, 0), 16, 1)[:H, :SW]
        for _ in range(14):
            meso = (4 * meso + 2 * (np.roll(meso, 1, 0) + np.roll(meso, -1, 0) + np.roll(meso, 1, 1)
                                    + np.roll(meso, -1, 1)) + (np.roll(meso, (1, 1), (0, 1)) + np.roll(meso, (-1, 1), (0, 1))
                                    + np.roll(meso, (1, -1), (0, 1)) + np.roll(meso, (-1, -1), (0, 1)))) / 16.0
        meso = (meso - meso.mean()) / (meso.std() + 1e-6)
        col = col * (1.0 + 0.075 * meso)
        col[..., 2] *= (1.0 - 0.06 * meso[..., 0])
        # gân dọc song song, hơi lượn, biên độ thay đổi theo vị trí gân
        P1 = U(r, 6.0, 9.5)
        warp = 1.6 * np.sin(v * 2 * np.pi * U(r, 0.8, 1.6) + U(r, 0, 6.3)) \
             + 0.8 * np.sin(v * 2 * np.pi * U(r, 2.6, 4.2) + U(r, 0, 6.3))
        vpos = x * SW + warp + U(r, -1, 1) * 0.35 * v * SW
        amp = 0.7 + 0.6 * smooth1d(SW, 11, r)[np.clip((x * SW).astype(np.int32), 0, SW - 1)]
        vein = np.sin(2 * np.pi * vpos / P1 + U(r, 0, 6.3))
        vein2 = np.sin(2 * np.pi * vpos / U(r, 2.5, 3.2) + U(r, 0, 6.3))
        col = col * (1.0 + 0.050 * amp * vein + 0.018 * vein2)[..., None]
        if st['midrib']:
            mr = np.exp(-((x - 0.5) * SW / 4.5) ** 2)[..., None]
            if st['midrib'] == 'mult':
                col = col * (1.0 + 0.07 * mr)
            else:
                col = col + np.array([22, 22, 18], np.float32) * mr
        col = col * (1.0 - 0.05 * sstep(0.40, 0.5, np.abs(x - 0.5)))[..., None]
        # đầu lá úa vàng ở 2 dải dọc ngẫu nhiên, chỉ phần trên strip
        if st['drytip'] > 0:
            xa, xb = U(r, 0.15, 0.38), U(r, 0.62, 0.85)
            xl = np.exp(-((x - xa) / U(r, 0.10, 0.16)) ** 2) \
               + np.exp(-((x - xb) / U(r, 0.10, 0.16)) ** 2)
            m = np.clip(sstep(0.84, 0.99, v) * xl * st['drytip'] * 2.4, 0.0, 0.8)[..., None]
            col = col * (1.0 - m) + DRY_TIP * m
        if st['mown']:                                  # ngọn cắt: viền nhạt khô
            m = (sstep(0.955, 0.99, v) * 0.5)[..., None]
            col = col * (1.0 - m) + MOWN_C * m
        # rỉ sắt (cụm chấm nhỏ) + đốm bệnh (elip sẫm, quầng nhạt)
        rust = np.zeros((H, SW), np.float32)
        for _ in range(st['rust']):
            cx, cy = U(r, 0.15, 0.85) * SW, U(r, 0.25, 0.92) * H
            for _k in range(int(r.integers(7, 18))):
                stamp(rust, cx + float(r.normal(0, 5.5)), cy + float(r.normal(0, 7.0)),
                      U(r, 0.8, 1.8), U(r, 0.8, 1.8))
        spot = np.zeros((H, SW), np.float32)
        halo = np.zeros((H, SW), np.float32)
        for _ in range(st['spot']):
            for _k in range(int(r.integers(1, 3))):
                cx, cy = U(r, 0.15, 0.85) * SW, U(r, 0.30, 0.90) * H
                rx, ry = U(r, 3.5, 6.0), U(r, 6.0, 11.0)
                stamp(halo, cx, cy, rx * 1.9, ry * 1.7, 0.9)
                stamp(spot, cx, cy, rx, ry, 1.4)
        m = (0.85 * rust)[..., None]
        col = col * (1.0 - m) + RUST_C * m
        m = (0.80 * spot)[..., None]
        col = col * (1.0 - m) + SPOT_C * m
        col = col * (1.0 + 0.09 * halo * (1.0 - spot))[..., None]
        col = col * (1.0 + 0.030 * (r.random((H, SW, 1)).astype(np.float32) - 0.5))
        atlas[:, j * SW:(j + 1) * SW] = np.clip(col, 0, 255)
    return atlas


def atlas_to_image(atlas, name='flora_blade_albedo'):
    H, W, _ = atlas.shape
    rgba = np.ones((H, W, 4), np.float32)
    rgba[..., :3] = np.round(atlas) / 255.0
    img = bpy.data.images.new(name, W, H, alpha=False, float_buffer=False)
    img.pixels.foreach_set(rgba.ravel())
    return img


def save_png(arr, path, name='_tmp_save'):
    """arr sRGB 0–255 (H, W, 3|4), hàng 0 = DƯỚI (qui ước pixel Blender) → PNG."""
    H, W, c = arr.shape
    rgba = np.ones((H, W, 4), np.float32)
    rgba[..., :c] = np.round(arr[..., :c]).astype(np.float32) / 255.0
    img = bpy.data.images.new(name, W, H, alpha=(c == 4), float_buffer=False)
    img.pixels.foreach_set(rgba.ravel())
    os.makedirs(os.path.dirname(path), exist_ok=True)
    img.filepath_raw = path
    img.file_format = 'PNG'
    img.save()
    bpy.data.images.remove(img)


# ---------------------------------------------------------------- VẬT LIỆU
def _nt(mat):
    try:
        if mat.node_tree is None:
            mat.use_nodes = True
    except Exception:
        pass
    return mat.node_tree


def make_export_mat(img):
    """Vật liệu export: Principled + Image → Base Color (glTF: baseColorTexture)."""
    m = bpy.data.materials.new(MAT_EXPORT)
    nt = _nt(m)
    bsdf = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    tex = nt.nodes.new('ShaderNodeTexImage')
    tex.image = img
    nt.links.new(tex.outputs['Color'], bsdf.inputs['Base Color'])
    bsdf.inputs['Roughness'].default_value = 0.55
    bsdf.inputs['Metallic'].default_value = 0.0
    m.use_backface_culling = False                     # → doubleSided
    return m


def make_look_mat(img, name=MAT_LOOK):
    """Chỉ để NHÌN trong Blender (không export): giả lập shader engine
    albedo × tint(B) × dry(R) — cùng công thức khuyến nghị cho engine."""
    m = bpy.data.materials.new(name)
    nt = _nt(m)
    N, L = nt.nodes, nt.links.new
    bsdf = next(n for n in N if n.type == 'BSDF_PRINCIPLED')
    tex = N.new('ShaderNodeTexImage')
    tex.image = img
    attr = N.new('ShaderNodeAttribute')
    attr.attribute_name = 'Col'
    sep = N.new('ShaderNodeSeparateColor')
    L(attr.outputs['Color'], sep.inputs['Color'])
    b0 = N.new('ShaderNodeMath')
    b0.operation = 'SUBTRACT'
    b0.inputs[1].default_value = 0.5
    L(sep.outputs['Blue'], b0.inputs[0])
    tint = N.new('ShaderNodeCombineColor')
    for i, k in enumerate(TINT_MUL):
        mm = N.new('ShaderNodeMath')
        mm.operation = 'MULTIPLY_ADD'
        mm.inputs[1].default_value = float(k)
        mm.inputs[2].default_value = 1.0
        L(b0.outputs[0], mm.inputs[0])
        L(mm.outputs[0], tint.inputs[i])
    dry = N.new('ShaderNodeCombineColor')
    for i, k in enumerate(DRY_MUL):
        mm = N.new('ShaderNodeMath')
        mm.operation = 'MULTIPLY_ADD'
        mm.inputs[1].default_value = float(k)
        mm.inputs[2].default_value = 1.0
        L(sep.outputs['Red'], mm.inputs[0])
        L(mm.outputs[0], dry.inputs[i])
    mx1 = N.new('ShaderNodeMix')
    mx1.data_type = 'RGBA'
    mx1.blend_type = 'MULTIPLY'
    mx1.inputs['Factor'].default_value = 1.0
    L(tex.outputs['Color'], mx1.inputs[6])
    L(tint.outputs['Color'], mx1.inputs[7])
    mx2 = N.new('ShaderNodeMix')
    mx2.data_type = 'RGBA'
    mx2.blend_type = 'MULTIPLY'
    mx2.inputs['Factor'].default_value = 1.0
    L(mx1.outputs[2], mx2.inputs[6])
    L(dry.outputs['Color'], mx2.inputs[7])
    L(mx2.outputs[2], bsdf.inputs['Base Color'])
    bsdf.inputs['Roughness'].default_value = 0.55
    bsdf.inputs['Metallic'].default_value = 0.0
    m.use_backface_culling = False
    return m


# ---------------------------------------------------------------- LÁ CỎ
def stations_of(seg):
    """Vị trí đốt theo chiều dài cung (0 = gốc); ngọn = 1.0 là đỉnh tam giác ngọn."""
    return [0.0] + list(STATIONS[seg])


def width_profile(t, seg):
    """0.80 ở gốc (bẹ) → 1.0 tại ~0.35 → 0.92 ở vai → 0 ở ngọn: tam giác ngọn dài, thon nhọn."""
    shoulder = STATIONS[seg][-1]
    if t >= 1.0:
        return 0.0
    up = 0.80 + 0.20 * sstep(0.0, 0.35, t)
    return float(up * (1.0 - 0.08 * sstep(0.40, shoulder, t)))


def sample_blade(rng, sp, var, tiller, kind='normal', is_dry=False, is_young=False, hs=1.0):
    """Chọn tham số 1 lá (xác định theo rng của khóm)."""
    S = SPEC[sp]
    top = var['top'] * hs
    bx, by = var['bias']
    az = rng.uniform(0, 2 * math.pi)                  # phương nghiêng: đều tròn (khóm không dẹt)
    if is_young:                                      # lá non: ngắn, đứng, hẹp, màu sáng
        hf = rng.uniform(*var['young_h'])
        th1 = math.radians(rng.uniform(*var['young_lean']))
        wf = rng.uniform(0.62, 0.85)
        age = rng.uniform(0.75, 1.0)
        arch = 0.0
    else:                                             # lá già: dài, nghiêng, ngọn rủ
        hf = float(np.clip(var['hmean'] * math.exp(rng.gauss(0, var['hsd'])), 0.72, 1.06))
        th1 = math.radians(rng.uniform(*var['lean']))
        wf = rng.uniform(0.90, 1.10)
        age = rng.uniform(0.0, 0.30)
        arch = math.radians(rng.uniform(*var['arch']) * (0.4 + 0.6 * (1.0 - hf))) \
            if rng.random() < var['droop_p'] else 0.0
    if bx or by:                                      # nghiêng về một phía (gió/nắng)
        th1 *= 1.0 + 0.6 * math.hypot(bx, by) * max(0.0, math.cos(az - math.atan2(by, bx)))
    if is_dry:                                        # lá khô mềm: nghiêng & rủ hơn
        th1 += math.radians(rng.uniform(6, 18))
        arch += math.radians(rng.uniform(15, 40))
    h = top * hf
    th_tip = min(th1 + arch, math.radians(S['cap']))
    w_lo, w_hi = S['width']
    Wd = (w_lo + (w_hi - w_lo) * rng.random() ** 0.85) * wf
    if is_dry:                                        # lá khô cuộn lại nên hẹp hơn
        Wd *= rng.uniform(0.66, 0.80)
    strip = S['dry_strip'] if is_dry else rng.choices(S['strips'], weights=S['strip_w'])[0]
    dry = rng.uniform(0.5, 1.0) if is_dry else rng.uniform(0.0, 0.15)
    if kind != 'normal':
        dry = max(dry, rng.uniform(0.25, 0.50) if kind == 'bent' else rng.uniform(0.35, 0.65))
    jx, jy = rng.uniform(-0.0035, 0.0035), rng.uniform(-0.0035, 0.0035)
    b = dict(seg=S['seg'], base=(tiller[0] + jx, tiller[1] + jy, -S['sink']),
             th0=math.radians(rng.uniform(*S.get('th0', (2.0, 12.0)))), thA=th_tip, thB=th_tip, kappa=0.0,
             tb=1.0, ts=rng.uniform(*S.get('ts', (0.06, 0.26))), pw=rng.uniform(*var['pw']), pw2=1.5,
             phi0=az, drift=rng.uniform(-0.30, 0.30), wob=rng.uniform(-0.16, 0.16),
             wf=rng.uniform(0.6, 1.4), wph=rng.uniform(0, 6.3),
             roll=math.radians(rng.gauss(0, var['roll_sd'])),
             twist=math.radians(rng.uniform(*var['twist'])) * (1 if rng.random() < 0.5 else -1),
             W=Wd, h=h, strip=strip, dry=dry, phase=rng.random(),
             tint=float(np.clip(age + rng.uniform(-0.2, 0.2), 0.0, 1.0)), kind=kind)
    if kind != 'normal':                              # gãy/gập ở đốt vai: phần ngọn gập đột ngột
        b['tb'] = STATIONS[S['seg']][-1]
        s_ = (b['tb'] - b['ts']) / (1.0 - b['ts'])
        b['thA'] = b['th0'] + (th_tip - b['th0']) * s_ ** b['pw']
        b['kappa'] = math.radians(rng.uniform(60, 90) if kind == 'broken' else rng.uniform(30, 50))
        if kind == 'broken':                          # ngọn treo rũ xuống
            b['thB'] = math.radians(rng.uniform(145, 165))
        else:                                         # gập: ngọn cụp, không treo hẳn
            b['thB'] = min(b['thA'] + b['kappa'] + math.radians(rng.uniform(10, 30)), math.radians(150))
    n_st = len(STRIPS)
    hb = min(0.38, (Wd / S['w_nom']) * 0.40)
    if strip in MIDRIB_STRIPS:
        c = 0.5
    else:
        lo, hi = BAND[0] + hb, BAND[1] - hb
        c = 0.5 if lo >= hi else rng.uniform(lo, hi)
    b['u0'], b['u1'] = (strip + c - hb) / n_st, (strip + c + hb) / n_st
    return b


def theta_of(b, t):
    """Góc tiếp tuyến khỏi thẳng đứng tại tỉ lệ chiều dài cung t:
    bẹ (t<=ts) gần thẳng đứng → cong ra dần về ngọn (lũy thừa pw)."""
    if t <= b['ts']:
        return b['th0']
    if t < b['tb']:
        return b['th0'] + (b['thA'] - b['th0']) * ((t - b['ts']) / (1.0 - b['ts'])) ** b['pw']
    u = (t - b['tb']) / (1.0 - b['tb'])
    return b['thA'] + b['kappa'] + (b['thB'] - b['thA'] - b['kappa']) * u ** b['pw2']


M_STEPS = 100


def integrate(b, m=M_STEPS):
    """Đường tâm m bước (đơn vị) rồi co giãn để đỉnh cao nhất đạt h (tính từ mặt đất)."""
    t = (np.arange(m) + 0.5) / m
    th = np.array([theta_of(b, float(tt)) for tt in t])
    ph = b['phi0'] + b['drift'] * t + b['wob'] * np.sin(t * 2 * np.pi * b['wf'] + b['wph'])
    T = np.stack([np.sin(th) * np.cos(ph), np.sin(th) * np.sin(ph), np.cos(th)], 1)
    P = np.zeros((m + 1, 3))
    P[1:] = np.cumsum(T, axis=0) / m
    zmax = max(float(P[:, 2].max()), 1e-6)
    return P * ((b['h'] - b['base'][2]) / zmax)


def fit_blade(b, sp):
    """Lá dài thì đứng hơn: co góc nghiêng tới khi lá nằm trong bán kính thẻ (reach) và
    ngọn không rủ dưới 0.30·h (lá gãy: 0.15·h)."""
    S = SPEC[sp]
    limit = S['reach'] - 0.004
    zmin = 0.15 if b['kind'] != 'normal' else 0.30
    for _ in range(16):
        Q = integrate(b)[1:] + np.array(b['base'])
        reach = float(np.hypot(Q[:, 0], Q[:, 1]).max())
        z_tip = float(Q[int(0.7 * len(Q)):, 2].min())      # phần ngọn (bỏ gốc chìm dưới đất)
        if reach <= limit and z_tip >= zmin * b['h']:
            break
        k = 0.84
        th0 = b['th0']
        b['thA'] = th0 + (b['thA'] - th0) * k
        b['thB'] = th0 + (b['thB'] - th0) * k
        b['kappa'] *= k
    return b


def build_clump(sp, var):
    """1 khóm: cụm chồi × lá → đỉnh/pháp tuyến/UV/COLOR_0 + mặt. Trả dict mảng numpy."""
    S = SPEC[sp]
    seg, m = S['seg'], M_STEPS
    ts = stations_of(seg)                              # hàng đốt (2 đỉnh/hàng) + ngọn riêng
    n_b = var['blades']
    n_young = int(round(n_b * var['young']))
    n_dry = max(1, int(round(n_b * DRY_P)))
    hs = 1.0
    for it in range(2):                                # lượt 2: hiệu chỉnh để đỉnh khóm = cao độ danh nghĩa
        rng = random.Random(var['seed'])
        rmin, rmax = var['root_r']
        tillers = []
        for _ in range(var['tillers']):
            u = rng.random() ** 1.2
            rr = rmin * 0.35 + (rmax - rmin * 0.35) * u
            a = rng.uniform(0, 2 * math.pi)
            tillers.append((rr * math.cos(a), rr * math.sin(a), a))
        order = list(range(n_b))
        rng.shuffle(order)
        young = set(order[:n_young])
        rest = order[n_young:]
        drys = set(rest[:n_dry])
        kinds = ['normal'] * n_b
        for kk, i in enumerate(rest[n_dry:n_dry + var['broken']]):
            kinds[i] = 'bent' if (kk == 0 or rng.random() < 0.6) else 'broken'
        blades = [fit_blade(sample_blade(rng, sp, var, tillers[rng.randrange(len(tillers))], kinds[i],
                                         i in drys, i in young, hs), sp)
                  for i in range(n_b)]
        polys = [integrate(b, m) for b in blades]
        V, Nn, UV, C, faces, fuvs, recs = [], [], [], [], [], [], []
        up = np.array([0.0, 0.0, 1.0])
        k = S['soft']
        keel = math.radians(S['keel'])
        for P, b in zip(polys, blades):
            base = np.array(b['base'])
            P = P + base
            rows, S_prev, area = [], None, 0.0
            for i, t in enumerate(ts):
                kk = int(round(t * m))
                T = P[min(kk + 1, m)] - P[max(kk - 1, 0)]
                T = T / np.linalg.norm(T)
                if S_prev is None:
                    S0 = np.array([math.sin(b['phi0']), -math.cos(b['phi0']), 0.0])
                    S0 = S0 - T * np.dot(S0, T)
                    if np.linalg.norm(S0) < 1e-6:
                        S0 = np.array([1.0, 0.0, 0.0]) - T * T[0]
                    Sd = rot_axis(S0 / np.linalg.norm(S0), T, b['roll'])
                else:
                    Sd = S_prev - T * np.dot(S_prev, T)
                    nl = np.linalg.norm(Sd)
                    if nl < 1e-6:
                        Sd = np.cross(T, np.array([0.0, 1.0, 0.0]))
                        nl = np.linalg.norm(Sd)
                    tp = ts[i - 1]
                    Sd = rot_axis(Sd / nl, T, b['twist'] * (t ** 0.8 - tp ** 0.8))
                S_prev = Sd
                N = np.cross(T, Sd)
                N = N / np.linalg.norm(N)
                wshape = 1.0 if b['kind'] != 'normal' else width_profile(t, seg)   # lá gập/gãy: rộng nguyên tới nếp gập
                w = b['W'] * wshape * (1.0 + rng.uniform(-0.04, 0.04))
                rows.append((P[kk] - Sd * w * 0.5, P[kk] + Sd * w * 0.5, N, T, t, w))
            tip = P[m]
            for i in range(len(rows)):
                nxt = rows[i + 1][0:2] if i + 1 < len(rows) else (tip, tip)
                seglen = 0.5 * (float(np.linalg.norm(nxt[0] - rows[i][0])) + float(np.linalg.norm(nxt[1] - rows[i][1])))
                w2 = rows[i + 1][5] if i + 1 < len(rows) else 0.0
                area += 0.5 * (rows[i][5] + w2) * seglen
            recs.append((b['strip'], b['u0'], b['u1'], area, b['dry'], b['tint'], b['kind']))
            idx = []
            for (pl, pr, N, T, t, _w) in rows:
                # normal chia gân lưng: mép trái/phải nghiêng ±keel quanh tiếp tuyến rồi trộn về hướng lên
                nL = rot_axis(N, T, -keel) * (1.0 - k) + up * k
                nR = rot_axis(N, T, keel) * (1.0 - k) + up * k
                col = (b['dry'], b['phase'], b['tint'], t)
                idx.append(len(V))
                V += [pl, pr]
                Nn += [nL / np.linalg.norm(nL), nR / np.linalg.norm(nR)]
                UV += [(b['u0'], t), (b['u1'], t)]
                C += [col, col]
            T = P[m] - P[m - 1]
            T = T / np.linalg.norm(T)
            N = np.cross(T, S_prev)
            N = N / np.linalg.norm(N)
            ns = N * (1.0 - k) + up * k
            it_ = len(V)
            V.append(tip)
            Nn.append(ns / np.linalg.norm(ns))
            UV.append(((b['u0'] + b['u1']) * 0.5, 1.0))
            C.append((b['dry'], b['phase'], b['tint'], 1.0))
            for i in range(len(rows) - 1):
                a, a2 = idx[i], idx[i + 1]
                faces.append((a, a2, a2 + 1, a + 1))    # (L_i, L_i+1, R_i+1, R_i): pháp tuyến = N
                fuvs.append((UV[a], UV[a2], UV[a2 + 1], UV[a + 1]))
            a = idx[-1]
            faces.append((a, it_, a + 1))              # (L vai, ngọn, R vai) — tam giác ngọn dài
            fuvs.append((UV[a], UV[it_], UV[a + 1]))
        zs = max(float(v[2]) for v in V)
        if it == 0:
            hs *= var['top'] / max(zs, 1e-6)
    V = np.array(V)
    reach = float(np.hypot(V[:, 0], V[:, 1]).max())
    tris = sum(len(f) - 2 for f in faces)
    return dict(V=V, N=np.array(Nn), UV=np.array(UV), C=np.array(C), faces=faces, fuvs=fuvs,
                recs=recs, tris=tris, top=var['top'], fxy=min(1.0, S['reach'] / max(reach, 1e-6)),
                fit_scale=hs, reach=reach,
                dry=sum(1 for r in recs if r[4] >= 0.5),
                broken=sum(1 for r in recs if r[6] != 'normal'))


def make_mesh_object(name, cl, mat):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(p) for p in cl['V']], [], cl['faces'])
    me.validate()
    me.update()
    uvl = me.uv_layers.new(name='UVMap')
    li = 0
    for p, fuv in zip(me.polygons, cl['fuvs']):
        p.use_smooth = True
        for k in range(p.loop_total):
            uvl.data[li].uv = fuv[k]
            li += 1
    me.materials.append(mat)
    ca = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
    flat = np.ascontiguousarray(np.array(cl['C'], np.float32)).ravel()
    ca.data.foreach_set('color', flat)
    me.color_attributes.active_color_index = 0
    try:
        me.color_attributes.render_color_index = 0
    except Exception:
        pass
    nrm = [tuple(v) for v in cl['N']]
    ok = 'custom'
    try:
        me.normals_split_custom_set_from_vertices(nrm)
    except Exception as e:                               # noqa: BLE001
        ok = 'smooth-fallback:' + repr(e)[:60]
        for p in me.polygons:
            p.use_smooth = True
    ob = bpy.data.objects.new(name, me)
    NORMALS_MODE[name] = ok
    return ob


def build_all(calibrate=True):
    """Dựng 9 khóm + atlas (hiệu chỉnh về ALBEDO_TARGET) + 2 vật liệu trong collection «flora_grass»."""
    scn = bpy.context.scene
    atlas = build_atlas()
    clumps = {}
    for sp in SPECIES:
        for var in SPEC[sp]['variants']:
            clumps['flora_%s_%d' % (sp, var['v'])] = build_clump(sp, var)
    if calibrate:
        atlas = calibrate_atlas(atlas, clumps)
    img = atlas_to_image(atlas)
    mat_e = make_export_mat(img)
    mat_l = make_look_mat(img)
    rootcol = bpy.data.collections.new(COLLECTION)
    scn.collection.children.link(rootcol)
    out = dict(atlas=atlas, img=img, mats={MAT_EXPORT: mat_e, MAT_LOOK: mat_l},
               objects={}, clumps=clumps, cols={}, collection=rootcol)
    for sp in SPECIES:
        col = bpy.data.collections.new('flora_' + sp)
        rootcol.children.link(col)
        for var in SPEC[sp]['variants']:
            name = 'flora_%s_%d' % (sp, var['v'])
            ob = make_mesh_object(name, clumps[name], mat_e)
            ob['flora'] = {'species': sp, 'variant': var['v'], 'height': round(float(var['top']), 3)}
            col.objects.link(ob)
            out['objects'][name] = ob
    total = sum(c['tris'] for c in clumps.values())
    assert total <= TRI_BUDGET, 'vượt ngân sách tris: %d' % total
    out['tris_total'] = total
    return out


def set_look_material(built, on):
    for ob in built['objects'].values():
        ob.data.materials[0] = built['mats'][MAT_LOOK if on else MAT_EXPORT]


# ---------------------------------------------------------------- ĐO ALBEDO
def measure_albedo(atlas, built):
    """Albedo trung bình theo DIỆN TÍCH LÁ của từng khóm (từ đúng dải UV mỗi lá lấy mẫu):
    tex_srgb = atlas thuần; look_srgb = atlas × tint(B) × dry(R) (linear → sRGB)."""
    H, W, _ = atlas.shape
    res = {'per_clump': {}, 'per_species': {}}
    for name, cl in built['clumps'].items():
        acc, accl, accw, dry = np.zeros(3), np.zeros(3), 0.0, 0
        for (strip, u0, u1, area, dr, tint, _kind) in cl['recs']:
            x0 = int(round(u0 * W))
            x1 = max(x0 + 1, int(round(u1 * W)))
            mean = atlas[int(0.06 * H):, x0:x1].reshape(-1, 3).mean(0)
            acc += mean * area
            accl += srgb_to_lin(mean) * (1.0 + (tint - 0.5) * TINT_MUL) * (1.0 + dr * DRY_MUL) * area
            accw += area
            dry += int(dr >= 0.5)
        res['per_clump'][name] = dict(
            tex_srgb=[round(float(a), 1) for a in acc / accw],
            look_srgb=[round(float(a), 1) for a in lin_to_srgb(accl / accw)],
            blades=len(cl['recs']), dry=dry, broken=cl['broken'], tris=cl['tris'])
    for sp in SPECIES:
        names = ['flora_%s_%d' % (sp, v) for v in range(3)]
        for key in ('tex_srgb', 'look_srgb'):
            res['per_species'][sp] = res['per_species'].get(sp, {})
            res['per_species'][sp][key] = [round(sum(res['per_clump'][n][key][i] for n in names) / 3.0, 1)
                                           for i in range(3)]
        res['per_species'][sp]['dry_pct'] = round(100.0 * sum(res['per_clump'][n]['dry'] for n in names)
                                                  / sum(res['per_clump'][n]['blades'] for n in names), 1)
    return res


# ---------------------------------------------------------------- HIỆU CHỈNH ALBEDO
# Đích (sRGB, trung bình theo diện tích lá, đã gồm ~8 % lá khô và biến thiên màu) — nằm trong
# khoảng cỏ thật (60–100, 85–130, 35–60) và khớp màu tile cỏ nền của game.
ALBEDO_TARGET = dict(lawn=(90, 116, 52), meadow=(93, 117, 47), tall=(79, 105, 50))


def calibrate_atlas(atlas, clumps, iters=5):
    """Co giãn 3 kênh của các strip xanh theo loài để albedo đo được (theo đúng dải UV từng lá)
    trúng ALBEDO_TARGET. Strip rơm giữ nguyên."""
    SW = ATLAS_W // len(STRIPS)
    for _ in range(iters):
        alb = measure_albedo(atlas, {'clumps': clumps})
        for sp in SPECIES:
            cur = np.array(alb['per_species'][sp]['look_srgb'], np.float64)
            f = np.clip(np.array(ALBEDO_TARGET[sp], np.float64) / np.maximum(cur, 1.0), 0.92, 1.08)
            for j, st in enumerate(STRIPS):
                if st['key'].startswith(sp + '_'):
                    atlas[:, j * SW:(j + 1) * SW] *= f[None, None, :]
    return atlas


# ---------------------------------------------------------------- EXPORT + ĐÓNG GÓI
PACK_JS = r"""
import { NodeIO, PropertyType } from '@gltf-transform/core';
import { KHRMeshQuantization, EXTMeshoptCompression, EXTTextureWebP } from '@gltf-transform/extensions';
import { prune } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
import sharp from 'sharp';

const IN = process.env.FLORA_IN, OUT = process.env.FLORA_OUT;
const Q = +(process.env.FLORA_WEBP_Q || 92), HAS_ALPHA = process.env.FLORA_ALPHA === '1';
await MeshoptEncoder.ready;
const io = new NodeIO()
  .registerExtensions([KHRMeshQuantization, EXTMeshoptCompression, EXTTextureWebP])
  .registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const doc = await io.read(IN);
const root = doc.getRoot();
const report = { textures: [], meshes: [] };

// 1) texture -> WebP (sharp)
doc.createExtension(EXTTextureWebP).setRequired(true);
for (const tex of root.listTextures()) {
  const img = tex.getImage();
  const meta = await sharp(img).metadata();
  const opts = { quality: Q, effort: 6 };
  if (HAS_ALPHA) Object.assign(opts, { alphaQuality: 100 });
  const buf = await sharp(img).webp(opts).toBuffer();
  tex.setImage(buf).setMimeType('image/webp');
  report.textures.push({ name: tex.getName(), src: meta.format + ' ' + meta.width + 'x' + meta.height + 'x' + meta.channels,
    srcBytes: img.length, webpBytes: buf.length, quality: Q });
}

// 2) quantize (node giữ transform đơn vị — KHÔNG dịch/co node như quantize() mặc định):
//    POSITION: mặc định giữ float32 (chuẩn, mọi loader giải đúng, không cần scale ở node);
//              FLORA_POSMODE=i16 → int16 normalized với hệ số 1 (chỉ dùng khi mọi toạ độ ∈ [−1,1])
//    NORMAL → int8 normalized VEC3; TEXCOORD → uint16 normalized; COLOR_0 → float32 VEC4.
const POS_MODE = process.env.FLORA_POSMODE || 'f32';
doc.createExtension(KHRMeshQuantization).setRequired(true);
function quant(attr, Ctor, full, scale) {
  const src = attr.getArray();
  const dst = new Ctor(src.length);
  let maxErr = 0;
  for (let i = 0; i < src.length; i++) {
    const v = Math.max(-1, Math.min(1, src[i] / scale));
    dst[i] = Math.round(v * full);
    maxErr = Math.max(maxErr, Math.abs(dst[i] / full * scale - src[i]));
  }
  attr.setArray(dst).setNormalized(true);
  return maxErr;
}
for (const mesh of root.listMeshes()) {
  for (const prim of mesh.listPrimitives()) {
    const pos = prim.getAttribute('POSITION');
    const pa = pos.getArray();
    let ext = 0;
    for (let i = 0; i < pa.length; i++) ext = Math.max(ext, Math.abs(pa[i]));
    let posErr = 0;
    if (POS_MODE === 'i16') {
      if (ext > 0.9999) throw new Error('POSITION ngoai khoang [-1,1] cua int16 normalized (max ' + ext + ') o ' + mesh.getName());
      posErr = quant(pos, Int16Array, 32767, 1.0);
    }
    const r = { mesh: mesh.getName(), posMode: POS_MODE, posExt: +ext.toFixed(4), posErr,
      nrmErr: quant(prim.getAttribute('NORMAL'), Int8Array, 127, 1),
      uvErr: quant(prim.getAttribute('TEXCOORD_0'), Uint16Array, 65535, 1) };
    const col = prim.getAttribute('COLOR_0');
    if (col) {
      const ca = col.getArray();
      const f = new Float32Array(ca.length);
      if (col.getNormalized()) { const full = ca instanceof Uint16Array ? 65535 : 255; for (let i = 0; i < ca.length; i++) f[i] = ca[i] / full; }
      else f.set(ca);
      col.setArray(f).setNormalized(false);
      const mn = [1, 1, 1, 1].map(() => Infinity), mx = [-0, -0, -0, -0];
      for (let i = 0; i < f.length; i++) { const c = i % 4; mn[c] = Math.min(mn[c], f[i]); mx[c] = Math.max(mx[c], f[i]); }
      r.color0 = { componentType: 5126, type: 'VEC4', min: mn.map((v) => +v.toFixed(4)), max: mx.map((v) => +v.toFixed(4)) };
    }
    report.meshes.push(r);
  }
}

// 3) meshopt (EXT_meshopt_compression) — giữ nguyên thứ tự đỉnh, tên node, extras
doc.createExtension(EXTMeshoptCompression).setRequired(true)
  .setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
await doc.transform(prune({ propertyTypes: [PropertyType.ACCESSOR], keepAttributes: true }));
await io.write(OUT, doc);

// 4) đọc lại file đã nén (giải meshopt) và in bảng
const doc2 = await io.read(OUT);
const fs = await import('node:fs');
const CT = { 5120: 'i8', 5121: 'u8', 5122: 'i16', 5123: 'u16', 5125: 'u32', 5126: 'f32' };
const dec = [];
for (const node of doc2.getRoot().listNodes()) {
  const mesh = node.getMesh();
  if (!mesh) continue;
  const prims = [];
  for (const prim of mesh.listPrimitives()) {
    const attrs = {};
    for (const sem of prim.listSemantics()) {
      const a = prim.getAttribute(sem);
      attrs[sem] = a.getType() + '/' + CT[a.getComponentType()] + (a.getNormalized() ? 'n' : '') + '[' + a.getCount() + ']';
    }
    const idx = prim.getIndices();
    const pos = prim.getAttribute('POSITION');
    const mn = pos.getMin([]), mx = pos.getMax([]);
    prims.push({ attrs, tris: idx ? idx.getCount() / 3 : pos.getCount() / 3, verts: pos.getCount(),
      min: mn.map((v) => +v.toFixed(3)), max: mx.map((v) => +v.toFixed(3)) });
  }
  dec.push({ node: node.getName(), extras: node.getExtras(), t: node.getTranslation(), r: node.getRotation(), s: node.getScale(),
             prims });
}
report.decode = dec;
report.materials = doc2.getRoot().listMaterials().map((m) => m.getName() + ' alpha=' + m.getAlphaMode() + '(' + m.getAlphaCutoff() + ') double=' + m.getDoubleSided());
report.extensions = doc2.getRoot().listExtensionsUsed().map((e) => e.extensionName);
report.bytes = fs.statSync(OUT).size;
console.log('PACK_JSON ' + JSON.stringify(report));
"""


def run_node(js, env, cwd=ROOT):
    node = shutil.which('node') or shutil.which('node.exe')
    if not node:
        raise RuntimeError('không thấy node.exe để đóng gói GLB')
    res = subprocess.run([node, '--input-type=module', '-'], input=js, cwd=cwd, capture_output=True,
                         text=True, env=dict(os.environ, **env), encoding='utf-8')
    return res


def export_and_pack(built, out_path, work, webp_q=92, has_alpha=False):
    work, out_path = abspath(work), abspath(out_path)
    os.makedirs(work, exist_ok=True)
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    raw = os.path.join(work, 'flora-grass.raw.glb')
    bpy.ops.object.select_all(action='DESELECT')
    for ob in built['objects'].values():
        ob.select_set(True)
    kw = dict(filepath=raw, export_format='GLB', export_yup=True, export_extras=True, export_animations=False,
              export_apply=False, export_vertex_color='ACTIVE', export_all_vertex_colors=False, use_selection=True,
              export_image_format='AUTO', export_tangents=False, export_normals=True, export_texcoords=True,
              export_materials='EXPORT', export_cameras=False, export_lights=False)
    have = bpy.ops.export_scene.gltf.get_rna_type().properties.keys()
    bpy.ops.export_scene.gltf(**{k: v for k, v in kw.items() if k in have})
    # dump mảng gốc để đối chiếu sau khi nén
    exp_dir = os.path.join(work, 'expect')
    os.makedirs(exp_dir, exist_ok=True)
    for name, cl in built['clumps'].items():
        V = np.array(cl['V'], np.float32)            # Blender (x, y, z) → glTF (x, z, −y)
        np.ascontiguousarray(np.stack([V[:, 0], V[:, 2], -V[:, 1]], 1)).tofile(os.path.join(exp_dir, name + '.pos.f32'))
        np.ascontiguousarray(np.array(cl['C'], np.float32)).tofile(os.path.join(exp_dir, name + '.col.f32'))
        np.ascontiguousarray(np.array(cl['UV'], np.float32) * np.array([1, -1], np.float32) + np.array([0, 1], np.float32)).tofile(
            os.path.join(exp_dir, name + '.uv.f32'))
    res = run_node(PACK_JS, dict(FLORA_IN=raw, FLORA_OUT=out_path, FLORA_WEBP_Q=str(webp_q),
                                 FLORA_ALPHA='1' if has_alpha else '0'))
    rep = None
    for line in (res.stdout or '').splitlines():
        if line.startswith('PACK_JSON '):
            rep = json.loads(line[len('PACK_JSON '):])
    if res.returncode != 0 or rep is None:
        print(res.stdout)
        print(res.stderr)
        raise RuntimeError('đóng gói GLB thất bại (mã %s)' % res.returncode)
    with open(os.path.join(work, 'pack_report.json'), 'w', encoding='utf-8') as f:
        json.dump(rep, f, ensure_ascii=False, indent=1)
    return raw, rep


# ---------------------------------------------------------------- RENDER DÙNG CHUNG
DEV = ['CPU']


def cycles_setup(scn, samples=192, denoise=True, gpu=True):
    if os.environ.get('FLORA_CYCLES_CPU'):             # GPU đang bị tiến trình khác chiếm → chạy CPU
        gpu = False
    scn.render.engine = 'CYCLES'
    dev = 'CPU'
    if gpu:
        try:
            prefs = bpy.context.preferences.addons['cycles'].preferences
            for dt in ('OPTIX', 'CUDA'):
                try:
                    gpus = [d for d in prefs.get_devices_for_type(dt) if d.type == dt]
                except Exception:                       # noqa: BLE001
                    gpus = []
                if gpus:
                    prefs.compute_device_type = dt
                    for d in prefs.devices:
                        d.use = (d.type == dt)
                    dev = 'GPU'
                    break
        except Exception as e:                          # noqa: BLE001
            print('cycles prefs:', repr(e))
    DEV[0] = dev
    scn.cycles.device = dev
    scn.cycles.samples = int(samples)
    scn.cycles.use_adaptive_sampling = True
    scn.cycles.adaptive_threshold = 0.008
    scn.cycles.use_denoising = bool(denoise)
    try:
        scn.cycles.denoiser = 'OPENIMAGEDENOISE'
    except Exception:                                   # noqa: BLE001
        pass
    scn.cycles.max_bounces = 6
    scn.cycles.diffuse_bounces = 3
    scn.cycles.glossy_bounces = 2
    scn.cycles.transmission_bounces = 0
    scn.cycles.transparent_max_bounces = 16
    scn.cycles.caustics_reflective = False
    scn.cycles.caustics_refractive = False
    scn.cycles.sample_clamp_indirect = 4.0
    scn.render.film_transparent = False
    try:
        scn.view_settings.view_transform = 'Standard'
        scn.view_settings.look = 'None'
        scn.view_settings.exposure = 0.0
        scn.view_settings.gamma = 1.0
    except Exception:                                   # noqa: BLE001
        pass
    scn.render.image_settings.file_format = 'PNG'
    scn.render.image_settings.color_mode = 'RGB'
    scn.render.image_settings.color_depth = '8'
    return dev


def setup_daylight(scn, sun_elev=55.0, sun_azim=-140.0, sun_strength=4.5, sky=1.0,
                sky_cols=((0.70, 0.80, 0.95), (0.22, 0.42, 0.85))):
    """Nắng ấm #fff1d8 (ART_BIBLE) + trời xanh mát rọi xuống: ấm ở nắng, lạnh trong bóng."""
    w = bpy.data.worlds.new('flora_world')
    scn.world = w
    try:
        w.use_nodes = True
    except Exception:                                   # noqa: BLE001
        pass
    nt = w.node_tree
    bg = nt.nodes.get('Background')
    tc = nt.nodes.new('ShaderNodeTexCoord')
    sep = nt.nodes.new('ShaderNodeSeparateXYZ')
    nt.links.new(tc.outputs['Generated'], sep.inputs['Vector'])
    mx = nt.nodes.new('ShaderNodeMath')
    mx.operation = 'MAXIMUM'
    mx.inputs[1].default_value = 0.0
    nt.links.new(sep.outputs['Z'], mx.inputs[0])
    pw = nt.nodes.new('ShaderNodeMath')
    pw.operation = 'POWER'
    pw.inputs[1].default_value = 0.55
    nt.links.new(mx.outputs[0], pw.inputs[0])
    mr = nt.nodes.new('ShaderNodeMix')
    mr.data_type = 'RGBA'
    mr.inputs[6].default_value = (*sky_cols[0], 1.0)
    mr.inputs[7].default_value = (*sky_cols[1], 1.0)
    nt.links.new(pw.outputs[0], mr.inputs['Factor'])
    nt.links.new(mr.outputs[2], bg.inputs['Color'])
    bg.inputs['Strength'].default_value = sky
    sun_d = bpy.data.lights.new('flora_sun', 'SUN')
    sun_d.energy = sun_strength
    sun_d.color = (1.0, 0.945, 0.847)
    sun_d.angle = math.radians(0.8)
    sun = bpy.data.objects.new('flora_sun', sun_d)
    e, a = math.radians(sun_elev), math.radians(sun_azim)
    d = Vector((math.cos(e) * math.sin(a), math.cos(e) * math.cos(a), math.sin(e)))
    sun.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler()
    scn.collection.objects.link(sun)
    return sun


def make_soil_mat(name='flora_soil'):
    """Đất vườn chỉ để render bằng chứng (không export)."""
    m = bpy.data.materials.new(name)
    nt = _nt(m)
    N, L = nt.nodes, nt.links.new
    bsdf = next(n for n in N if n.type == 'BSDF_PRINCIPLED')
    tc = N.new('ShaderNodeTexCoord')
    n1_ = N.new('ShaderNodeTexNoise')
    n1_.inputs['Scale'].default_value = 2.6
    n1_.inputs['Detail'].default_value = 7.0
    n1_.inputs['Roughness'].default_value = 0.62
    L(tc.outputs['Object'], n1_.inputs['Vector'])
    ramp = N.new('ShaderNodeValToRGB')
    ramp.color_ramp.elements[0].position = 0.30
    ramp.color_ramp.elements[0].color = (0.040, 0.028, 0.018, 1)
    ramp.color_ramp.elements[1].position = 0.72
    ramp.color_ramp.elements[1].color = (0.165, 0.118, 0.074, 1)
    e = ramp.color_ramp.elements.new(0.55)
    e.color = (0.085, 0.058, 0.036, 1)
    L(n1_.outputs['Fac'], ramp.inputs['Fac'])
    n2 = N.new('ShaderNodeTexNoise')
    n2.inputs['Scale'].default_value = 48.0
    n2.inputs['Detail'].default_value = 4.0
    L(tc.outputs['Object'], n2.inputs['Vector'])
    grain = N.new('ShaderNodeMix')
    grain.data_type = 'RGBA'
    grain.blend_type = 'MULTIPLY'
    grain.inputs['Factor'].default_value = 0.55
    L(ramp.outputs['Color'], grain.inputs[6])
    g2 = N.new('ShaderNodeValToRGB')
    g2.color_ramp.elements[0].position = 0.35
    g2.color_ramp.elements[0].color = (0.55, 0.55, 0.55, 1)
    g2.color_ramp.elements[1].position = 0.70
    g2.color_ramp.elements[1].color = (1.45, 1.45, 1.45, 1)
    L(n2.outputs['Fac'], g2.inputs['Fac'])
    L(g2.outputs['Color'], grain.inputs[7])
    L(grain.outputs[2], bsdf.inputs['Base Color'])
    bsdf.inputs['Roughness'].default_value = 0.95
    bump = N.new('ShaderNodeBump')
    bump.inputs['Strength'].default_value = 0.35
    bump.inputs['Distance'].default_value = 0.01
    L(n2.outputs['Fac'], bump.inputs['Height'])
    L(bump.outputs['Normal'], bsdf.inputs['Normal'])
    return m


def make_flat_mat(name, rgb, rough=0.8):
    m = bpy.data.materials.new(name)
    nt = _nt(m)
    bsdf = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    bsdf.inputs['Base Color'].default_value = (rgb[0], rgb[1], rgb[2], 1.0)
    bsdf.inputs['Roughness'].default_value = rough
    return m


def ground_z(x, y):
    """Đất nhấp nhô nhẹ (±2–3 cm) — mọi khóm cỏ đặt đúng cao độ này."""
    return 0.022 * n1(x * 1.7 + 11.3, y * 1.7 - 4.1, 0.37) \
        + 0.007 * n1(x * 6.0 - 2.0, y * 6.0 + 9.0, 1.9) \
        + 0.0025 * n1(x * 21.0, y * 21.0, 5.2)


def build_ground(scn, size=3.0, mat=None, far=60.0):
    # lưới một mảnh: dày 5 cm giữa ô, thưa dần theo cấp số nhân ra tới `far` (không có đường nối)
    inner = size / 2 + 0.3
    k = 14
    g = np.unique(np.concatenate([-np.geomspace(far, inner, k)[::-1], np.arange(-inner, inner + 1e-6, 0.05),
                                  np.geomspace(inner, far, k)]))       # unique: bỏ đỉnh trùng (mặt suy biến)
    X, Y = np.meshgrid(g, g)
    Z = np.vectorize(ground_z)(X, Y) * (1.0 - sstep(far * 0.12, far * 0.7, np.maximum(np.abs(X), np.abs(Y))))
    V = np.stack([X.ravel(), Y.ravel(), Z.ravel()], 1)
    n = len(g)
    F = []
    for j in range(n - 1):
        base = j * n
        for i in range(n - 1):
            a = base + i
            F.append((a, a + 1, a + n + 1, a + n))
    me = bpy.data.meshes.new('flora_ground')
    me.from_pydata([(float(p[0]), float(p[1]), float(p[2])) for p in V], [], F)
    me.validate()
    me.update()
    for p in me.polygons:
        p.use_smooth = True
    ob = bpy.data.objects.new('flora_ground', me)
    scn.collection.objects.link(ob)
    me.materials.append(mat)
    return ob


def make_scale_ref(height=1.75, scn=None):
    """Mốc tỉ lệ 1,75 m: hình người xám trung tính (chỉ dùng render, không export)."""
    import bmesh
    s = height / 1.75
    bm = bmesh.new()
    parts = [((0, 0.005, 1.640), (0.078, 0.095, 0.110)), ((0, 0, 1.505), (0.052, 0.052, 0.07)),
             ((0, 0, 1.245), (0.185, 0.105, 0.245)), ((0, 0, 0.965), (0.155, 0.10, 0.125))]
    for sx in (-1, 1):
        parts += [((sx * 0.09, 0, 0.50), (0.075, 0.075, 0.47)), ((sx * 0.245, 0, 1.13), (0.05, 0.05, 0.30)),
                  ((sx * 0.09, 0.05, 0.045), (0.06, 0.13, 0.045))]
    for c, r in parts:
        tmp = bmesh.new()
        bmesh.ops.create_uvsphere(tmp, u_segments=20, v_segments=14, radius=1.0)
        bmesh.ops.transform(tmp, matrix=Matrix.Translation(Vector(c)) @ Matrix.Diagonal((r[0], r[1], r[2], 1.0)),
                            verts=tmp.verts)
        mt = bpy.data.meshes.new('_ref_part')
        tmp.to_mesh(mt)
        tmp.free()
        bm.from_mesh(mt)
        bpy.data.meshes.remove(mt)
    bmesh.ops.scale(bm, vec=(s, s, s), verts=bm.verts)
    me = bpy.data.meshes.new(REF_NAME)
    bm.to_mesh(me)
    bm.free()
    me.validate()
    me.update()
    for p in me.polygons:
        p.use_smooth = True
    mat = bpy.data.materials.get('flora_ref_grey') or make_flat_mat('flora_ref_grey', (0.30, 0.30, 0.31))
    me.materials.append(mat)
    ob = bpy.data.objects.new(REF_NAME, me)
    (scn or bpy.context.scene).collection.objects.link(ob)
    return ob


def add_camera(scn, name, loc, target, fov_v=45.0):
    cd = bpy.data.cameras.new(name)
    cd.sensor_fit = 'VERTICAL'
    cd.angle_y = math.radians(fov_v)
    cd.clip_start = 0.01
    cd.clip_end = 400.0
    cam = bpy.data.objects.new(name, cd)
    scn.collection.objects.link(cam)
    cam.location = loc
    cam.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    return cam


def render_still(scn, cam, path, res=(1600, 900), samples=192):
    scn.camera = cam
    scn.render.resolution_x, scn.render.resolution_y = int(res[0]), int(res[1])
    scn.render.resolution_percentage = 100
    scn.render.filepath = path
    t0 = time.time()
    bpy.ops.render.render(write_still=True)
    print('RENDER %-52s %.1fs (%s)' % (os.path.basename(path), time.time() - t0, DEV[0]))


# ---------------------------------------------------------------- CẢNH NGỮ CẢNH 3×3 m
def scatter(rng, n, size, weight_fn):
    """Lưới jitter + trọng số cụm (không đều tăm tắp, có vùng thưa)."""
    step = 0.09
    g = np.arange(-size / 2, size / 2, step)
    cands = [(float(x + rng.uniform(-0.45, 0.45) * step), float(y + rng.uniform(-0.45, 0.45) * step))
             for y in g for x in g]
    w = [int(1e6 * max(1e-6, weight_fn(x, y))) for x, y in cands]
    idx = rng.sample(range(len(cands)), n, counts=w)
    return [cands[i] for i in idx]


def place(scn, instancer, species, variant, x, y, rng, scale=(0.78, 1.28), yaw=True):
    ob = instancer(species, variant)
    if ob is None:
        return None
    o = bpy.data.objects.new('%s_i' % ob.name, ob.data)
    scn.collection.objects.link(o)
    s = rng.uniform(*scale)
    o.scale = (s * rng.uniform(0.9, 1.1), s * rng.uniform(0.9, 1.1), s * rng.uniform(0.86, 1.16))
    o.rotation_euler = (math.radians(rng.uniform(-4, 4)), math.radians(rng.uniform(-4, 4)),
                        rng.uniform(0, 2 * math.pi) if yaw else 0.0)
    o.location = (x, y, ground_z(x, y))
    o.visible_shadow = False                           # engine: cỏ không đổ bóng (bóng giả ở gốc lá)
    return o


def build_patch(scn, instancer, seed=5, size=3.0, n_lawn=200, n_meadow=40, n_tall=0,
                lawn_w=None, meadow_w=None):
    """Rải ~n khóm trên ô size×size (m). instancer(species, variant) → object gốc (dùng chung data)."""
    rng = random.Random(seed)
    lw = lawn_w or (lambda x, y: 0.35 + 0.65 * (0.5 + 0.5 * n1(x * 1.3 + 3.1, y * 1.3 - 8.7, 0.5)))
    mw = meadow_w or (lambda x, y: 0.05 + 0.95 * float(sstep(0.52, 0.78, 0.5 + 0.5 * n1(x * 0.9 + 7.0, y * 0.9 - 3.0, 2.2))))
    out = []
    for i, (x, y) in enumerate(scatter(rng, n_lawn, size, lw)):
        out.append(place(scn, instancer, 'lawn', rng.randrange(3), x, y, rng))
    for i, (x, y) in enumerate(scatter(rng, n_meadow, size, mw)):
        out.append(place(scn, instancer, 'meadow', rng.randrange(3), x, y, rng))
    for i, (x, y) in enumerate(scatter(rng, n_tall, size, lambda x, y: 1.0)):
        out.append(place(scn, instancer, 'tall', rng.randrange(3), x, y, rng))
    return [o for o in out if o is not None]


def make_turfbase_mat(name='flora_turfbase'):
    """Nền MÀU CỎ ĐỨNG VỊ (stand-in cho tile cỏ do người khác làm — không export):
    albedo trung bình ≈ sRGB (92,120,58) (thiết kế §4.4), loang theo mảng + vệt sợi."""
    m = bpy.data.materials.new(name)
    nt = _nt(m)
    N, L = nt.nodes, nt.links.new
    bsdf = next(n for n in N if n.type == 'BSDF_PRINCIPLED')
    base = srgb_to_lin((92, 120, 58))
    tc = N.new('ShaderNodeTexCoord')
    mp = N.new('ShaderNodeMapping')
    mp.inputs['Scale'].default_value = (1.0, 0.35, 1.0)      # kéo dãn theo Y: vệt như nét lá nhìn từ trên
    L(tc.outputs['Object'], mp.inputs['Vector'])
    n1_ = N.new('ShaderNodeTexNoise')
    n1_.inputs['Scale'].default_value = 9.0
    n1_.inputs['Detail'].default_value = 8.0
    n1_.inputs['Roughness'].default_value = 0.68
    L(mp.outputs['Vector'], n1_.inputs['Vector'])
    ramp = N.new('ShaderNodeValToRGB')
    el = ramp.color_ramp.elements
    el[0].position = 0.36
    el[0].color = (base[0] * 0.52, base[1] * 0.62, base[2] * 0.58, 1)
    el[1].position = 0.66
    el[1].color = (base[0] * 1.26, base[1] * 1.22, base[2] * 1.10, 1)
    e = el.new(0.51)
    e.color = (base[0], base[1], base[2], 1)
    L(n1_.outputs['Fac'], ramp.inputs['Fac'])
    n2 = N.new('ShaderNodeTexNoise')
    n2.inputs['Scale'].default_value = 1.6
    n2.inputs['Detail'].default_value = 3.0
    L(tc.outputs['Object'], n2.inputs['Vector'])
    macro = N.new('ShaderNodeMix')
    macro.data_type = 'RGBA'
    macro.blend_type = 'MULTIPLY'
    macro.inputs['Factor'].default_value = 0.35
    L(ramp.outputs['Color'], macro.inputs[6])
    g2 = N.new('ShaderNodeValToRGB')
    g2.color_ramp.elements[0].position = 0.38
    g2.color_ramp.elements[0].color = (0.70, 0.70, 0.70, 1)
    g2.color_ramp.elements[1].position = 0.68
    g2.color_ramp.elements[1].color = (1.25, 1.25, 1.25, 1)
    L(n2.outputs['Fac'], g2.inputs['Fac'])
    L(g2.outputs['Color'], macro.inputs[7])
    L(macro.outputs[2], bsdf.inputs['Base Color'])
    bsdf.inputs['Roughness'].default_value = 0.9
    bump = N.new('ShaderNodeBump')
    bump.inputs['Strength'].default_value = 0.5
    bump.inputs['Distance'].default_value = 0.006
    L(n1_.outputs['Fac'], bump.inputs['Height'])
    L(bump.outputs['Normal'], bsdf.inputs['Normal'])
    return m


def make_ruler(scn, xy, length=0.10, seg=0.01):
    """Thước 10 cm (ô xám tối xen kẽ 1 cm) đặt trên đất: mốc tỉ lệ cho ảnh macro (chỉ render)."""
    verts, faces, mats = [], [], []
    w, hgt = 0.016, 0.004
    n = int(round(length / seg))
    for i in range(n):
        x0, z0 = xy[0] + i * seg, ground_z(xy[0], xy[1]) + 0.0005
        b = len(verts)
        for dz in (0.0, hgt):
            for dy in (-w / 2, w / 2):
                for dx in (0.0, seg):
                    verts.append((x0 + dx, xy[1] + dy, z0 + dz))
        for f in ((0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (1, 5, 7, 3), (3, 7, 6, 2), (2, 6, 4, 0)):
            faces.append(tuple(b + k for k in f))
            mats.append(i % 2)
    me = bpy.data.meshes.new('flora_ruler')
    me.from_pydata(verts, [], faces)
    me.validate()
    me.update()
    for nm, rgb in (('flora_ruler_a', (0.62, 0.62, 0.60)), ('flora_ruler_b', (0.03, 0.03, 0.03))):
        me.materials.append(bpy.data.materials.get(nm) or make_flat_mat(nm, rgb))
    for p, mi in zip(me.polygons, mats):
        p.material_index = mi
    ob = bpy.data.objects.new('flora_ruler', me)
    scn.collection.objects.link(ob)
    return ob


def stage_context(built, out_dir, tag='context', instancer=None, res=(1600, 900), samples=192,
                  n_lawn=200, n_meadow=40, n_tall=0, grounds=('soil', 'turf'), cams_wanted=None,
                  lawn_prefix='flora_lawn_'):
    """Mảnh đất 3×3 m + rải khóm. Camera: rig game thật (11 m, pitch 0.4 rad, FOV 45), gần (3.5 m),
    macro 0.5 m (không hình người, có thước 10 cm). instancer tùy biến (lá thật hoặc thẻ).
    grounds: 'soil' = đất trần; 'turf' = nền màu cỏ đứng vị cho tile cỏ."""
    scn = bpy.context.scene
    out_dir = abspath(out_dir)
    os.makedirs(out_dir, exist_ok=True)
    if instancer is None:
        src = built['objects']
        instancer = lambda sp, v: src['flora_%s_%d' % (sp, v)]      # noqa: E731
    sources = {instancer(sp, v) for sp in SPECIES for v in range(3)}     # object gốc đứng ở (0,0,0):
    for o in sources:                                                     # ẩn khi render (chỉ instance được rải)
        if o is not None:
            o.hide_render = True
    objs = build_patch(scn, instancer, n_lawn=n_lawn, n_meadow=n_meadow, n_tall=n_tall)
    rng = random.Random(77)
    for (x, y) in ((0.52, 0.50), (-0.42, 0.75), (0.05, 1.05)):   # khóm meadow chủ ý trong khung macro
        objs.append(place(scn, instancer, 'meadow', 1, x, y, rng, scale=(0.95, 1.1)))
    rig = Vector((0.0, 0.55, 0.0))
    ref = make_scale_ref(1.75, scn)
    ref.location = rig
    objs.append(ref)
    ruler = None
    tgt = Vector((rig.x, rig.y, ground_z(rig.x, rig.y) + 1.3))
    # macro: nhắm khóm lawn thật gần điểm mong muốn; dọn khóm trong bán kính 0.24 m quanh ống kính
    lawns = [o for o in objs if o.name.startswith(lawn_prefix)]
    pick = lawns[len(lawns) // 2] if lawns else None
    if lawns:
        pick = min(lawns, key=lambda o: (o.location.x - 0.12) ** 2 + (o.location.y - 0.24) ** 2)
        for c in ((-0.12, -0.46), (-0.286, -0.41)):
            cx, cy = pick.location.x + c[0], pick.location.y + c[1]
            for o in list(objs):
                if o is ref or o is ruler or o is pick:
                    continue
                r_clear = 0.20 if o.name.startswith(lawn_prefix) else 0.52   # lá dài vư tới ống kính
                if math.hypot(o.location.x - cx, o.location.y - cy) < r_clear:
                    bpy.data.objects.remove(o, do_unlink=True)
                    objs.remove(o)
    mt = Vector((pick.location.x, pick.location.y, ground_z(pick.location.x, pick.location.y) + 0.06)) \
        if lawns else Vector((0.10, 0.22, 0.07))
    ruler = make_ruler(scn, (mt.x - 0.21, mt.y - 0.17))          # thước 10 cm cạnh khóm ngắm
    cams = [
        ('game', tgt + Vector((0.0, -math.cos(0.4) * 11.0, math.sin(0.4) * 11.0)), tgt, 45.0, False),
        ('near', tgt + Vector((0.0, -math.cos(0.25) * 3.5, math.sin(0.25) * 3.5)), tgt, 45.0, False),
        ('macro', mt + Vector((-0.12, -0.46, 0.15)), mt, 45.0, True),
        ('macro_low', mt + Vector((-0.286, -0.41, 0.015)), mt, 45.0, True),
    ]
    if cams_wanted:
        cams = [c for c in cams if c[0] in cams_wanted]
    n = 0
    for gnd in grounds:
        ground = build_ground(scn, size=3.0, mat=make_soil_mat() if gnd == 'soil' else make_turfbase_mat())
        for nm, loc, target, fov, macro in cams:
            ref.hide_render = macro
            ruler.hide_render = not macro
            cam = add_camera(scn, 'cam_%s_%s' % (gnd, nm), loc, target, fov)
            render_still(scn, cam, os.path.join(out_dir, '%s_%s_%s.png' % (tag, gnd, nm)), res=res, samples=samples)
            n += 1
        bpy.data.objects.remove(ground, do_unlink=True)
    # ảnh "chỉ trời chiếu" (thế giới trắng đều 1.0, không nắng): nền ra đúng albedo của nó,
    # lá ra albedo × phần trời nhìn thấy → so màu cỏ gần với nền bằng số, không phụ thuộc nắng
    if 'turf' in grounds:
        flat = bpy.data.worlds.new('flora_world_flat')
        try:
            flat.use_nodes = True
        except Exception:                               # noqa: BLE001
            pass
        bg = flat.node_tree.nodes.get('Background')
        bg.inputs['Color'].default_value = (1.0, 1.0, 1.0, 1.0)
        bg.inputs['Strength'].default_value = 1.0
        sun = bpy.data.objects.get('flora_sun')
        build_ground(scn, size=3.0, mat=make_turfbase_mat())
        keep_w, keep_s = scn.world, (sun.hide_render if sun else False)
        scn.world, sun.hide_render = flat, True
        ref.hide_render, ruler.hide_render = True, True
        for nm, loc, target, fov, macro in cams:
            if not macro:
                continue
            cam = add_camera(scn, 'cam_skyonly_%s' % nm, loc, target, fov)
            render_still(scn, cam, os.path.join(out_dir, '%s_skyonly_%s.png' % (tag, nm)), res=res, samples=samples)
            n += 1
        scn.world, sun.hide_render = keep_w, keep_s
    ref.hide_render = False
    ruler.hide_render = True
    return len(objs), n


# ---------------------------------------------------------------- LOOK (skill blender_look.py)
def patch_look_gpu(look):
    """Vẫn dùng đúng blender_look.py của skill; chỉ chuyển render sang GPU + denoise
    (lá mỏng 3 px cần sampler sạch) bằng proxy bpy.ops.render."""
    class _RenderProxy:
        def __init__(self, real):
            self._real = real

        def render(self, *a, **kw):
            scn = bpy.data.scenes.get(kw.get('scene')) if kw.get('scene') else bpy.context.scene
            if scn is not None and scn.render.engine == 'CYCLES':
                try:
                    scn.cycles.device = DEV[0]
                    scn.cycles.use_denoising = True
                except Exception:                           # noqa: BLE001
                    pass
            return self._real.render(*a, **kw)

    class _OpsProxy:
        def __getattr__(self, name):
            real = getattr(bpy.ops, name)
            return _RenderProxy(real) if name == 'render' else real

    class _BpyProxy:
        def __getattr__(self, name):
            return _OpsProxy() if name == 'ops' else getattr(bpy, name)

    look.__globals__['bpy'] = _BpyProxy()


def stage_look(built, skill, out_dir, samples=96):
    os.makedirs(out_dir, exist_ok=True)
    ref = make_scale_ref(1.75)
    ref.location = (0.9, 0.0, 0.0)                       # đứng cạnh khóm, cùng mặt đất z=0
    look = runpy.run_path(os.path.join(skill, 'scripts', 'blender_look.py'))['look']
    patch_look_gpu(look)
    views = look.__globals__['VIEWS']
    set_look_material(built, True)
    sheets = []
    try:
        for sp in SPECIES:
            cname = 'flora_' + sp
            sheets.append(look(target=cname, out_dir=out_dir, views='front,side,three_quarter,top',
                               modes='textured,clay,silhouette', res=480, engine='cycles', samples=samples,
                               prefix='look_' + sp)['sheet'])
            views['game'] = (30, 30)                     # game: 10 m, nhìn xuống 30°, có mốc 1,75 m
            sheets.append(look(target=cname + ',' + REF_NAME, out_dir=out_dir, views='game',
                               modes='textured,clay,silhouette', res=480, engine='cycles', samples=samples,
                               game_distance=10.0, prefix='game_' + sp)['sheet'])
            views['game'] = (30, 14)                     # macro từng biến thể (cùng script, đổi khoảng cách)
            for var in SPEC[sp]['variants']:
                nm = 'flora_%s_%d' % (sp, var['v'])
                sheets.append(look(target=nm, out_dir=out_dir, views='game', modes='textured,clay,silhouette',
                                   res=480, engine='cycles', samples=samples, game_distance=MACRO_D[sp],
                                   prefix='macro_%s_%d' % (sp, var['v']))['sheet'])
    finally:
        set_look_material(built, False)
        bpy.data.objects.remove(ref, do_unlink=True)      # cảnh ngữ cảnh tự dựng mốc riêng
    return sheets


def stage_audit(target, out_dir, skill, max_tris_scene=None):
    buf = io.StringIO()
    with contextlib.redirect_stdout(buf):
        audit = runpy.run_path(os.path.join(skill, 'scripts', 'blender_audit.py'))['audit']
        rep = audit(target=target, max_tris_scene=max_tris_scene)
    text = buf.getvalue()
    os.makedirs(out_dir, exist_ok=True)
    with open(os.path.join(out_dir, 'blender_audit.txt'), 'w', encoding='utf-8') as f:
        f.write(text)
    return rep, text


# ---------------------------------------------------------------- CLI
def parse_args():
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    ap = argparse.ArgumentParser(description='flora-grass.glb — bụi lá cỏ thật')
    ap.add_argument('--out', default=DEFAULT_OUT)
    ap.add_argument('--work', default=os.path.join(TEMP_DEFAULT, 'blades'))
    ap.add_argument('--look', default=None, help='thư mục xuất bảng nhìn')
    ap.add_argument('--round', default='0')
    ap.add_argument('--context', action='store_true')
    ap.add_argument('--context-only', action='store_true', help='chỉ render ảnh ngữ cảnh (bỏ bảng nhìn)')
    ap.add_argument('--audit', action='store_true')
    ap.add_argument('--albedo', action='store_true')
    ap.add_argument('--no-export', action='store_true')
    ap.add_argument('--samples', type=int, default=160)
    ap.add_argument('--res', type=int, default=1600)
    ap.add_argument('--skill', default=DEFAULT_SKILL)
    return ap.parse_args(argv)


def abspath(p):
    """Blender ghi filepath render TƯƠNG ĐỐI vào GỐC Ổ ĐĨA (C:/output/...), không theo cwd
    → mọi đường dẫn xuất phải tuyệt đối."""
    return os.path.abspath(p).replace(os.sep, '/')


def main():
    a = parse_args()
    a.out, a.work, a.look, a.skill = (abspath(x) if x else x for x in (a.out, a.work, a.look, a.skill))
    t0 = time.time()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scn = bpy.context.scene
    scn.unit_settings.system = 'METRIC'
    scn.unit_settings.scale_length = 1.0
    built = build_all()
    info = {}
    for name, cl in built['clumps'].items():
        V = cl['V']
        info[name] = dict(tris=cl['tris'], blades=len(cl['recs']), dry=cl['dry'], broken=cl['broken'],
                          bbox=[[round(float(V[:, i].min()), 4), round(float(V[:, i].max()), 4)] for i in range(3)],
                          normals=NORMALS_MODE.get(name), fxy=round(cl['fxy'], 3), fit=round(cl['fit_scale'], 4))
        print('CLUMP %-16s tris=%3d lá=%2d khô=%d gãy=%d  x[%+.3f,%+.3f] y[%+.3f,%+.3f] z[%+.3f,%+.3f] fxy=%.3f fit=%.3f reach=%.3f normals=%s' % (
            name, cl['tris'], len(cl['recs']), cl['dry'], cl['broken'],
            V[:, 0].min(), V[:, 0].max(), V[:, 1].min(), V[:, 1].max(), V[:, 2].min(), V[:, 2].max(),
            cl['fxy'], cl['fit_scale'], cl['reach'], NORMALS_MODE.get(name)))
    print('TRIS_TOTAL %d / %d' % (built['tris_total'], TRI_BUDGET))
    alb = measure_albedo(built['atlas'], built)
    for sp in SPECIES:
        s = alb['per_species'][sp]
        print('ALBEDO %-7s tex_srgb=%s look_srgb=%s dry=%.1f%%' % (sp, s['tex_srgb'], s['look_srgb'], s['dry_pct']))
    if not a.no_export:
        raw, rep = export_and_pack(built, a.out, a.work)
        print('PACK → %s (%d B; raw %d B) | %s' % (a.out, rep['bytes'], os.path.getsize(raw), rep['extensions']))
        for d in rep['decode']:
            print('PACK node %-16s prims=%d tris=%s attrs=%s' % (
                d['node'], len(d['prims']), [p['tris'] for p in d['prims']],
                {k: v for k, v in d['prims'][0]['attrs'].items()}))
        print('PACK mats %s | textures %s' % (rep['materials'], rep['textures']))
    os.makedirs(a.work, exist_ok=True)
    with open(os.path.join(a.work, 'albedo.json'), 'w', encoding='utf-8') as f:
        json.dump(alb, f, ensure_ascii=False, indent=1)
    save_png(built['atlas'], os.path.join(a.work, 'flora_blade_albedo.png'))
    if a.look:
        cycles_setup(scn, samples=a.samples, gpu=True)
        out_dir = os.path.join(a.look, 'r%s' % a.round)
        os.makedirs(out_dir, exist_ok=True)
        t1 = time.time()
        if not a.context_only:
            sheets = stage_look(built, a.skill, out_dir, samples=max(48, a.samples // 2))
            print('LOOK %d bảng trong %.0fs → %s' % (len(sheets), time.time() - t1, out_dir))
        with open(os.path.join(out_dir, 'albedo.json'), 'w', encoding='utf-8') as f:   # số đo đi kèm ảnh
            json.dump(alb, f, ensure_ascii=False, indent=1)
        save_png(built['atlas'], os.path.join(out_dir, 'flora_blade_albedo.png'))
        if a.context:
            setup_daylight(scn)
            set_look_material(built, True)
            try:
                n, nr = stage_context(built, out_dir, tag='context', res=(a.res, int(a.res * 9 / 16)),
                                      samples=a.samples, grounds=('soil', 'turf'))
                print('CONTEXT %d object, %d ảnh' % (n, nr))
            finally:
                set_look_material(built, False)
    if a.audit:
        rep, text = stage_audit(COLLECTION, a.look and os.path.join(a.look, 'r%s' % a.round) or a.work, a.skill,
                                max_tris_scene=TRI_BUDGET)
        lines = [ln for ln in text.splitlines() if not ln.startswith('AUDIT_JSON')]
        print('\n'.join(lines))
    print('FLORA_BLADES_DONE %.1fs' % (time.time() - t0))


if __name__ == '__main__':
    main()
