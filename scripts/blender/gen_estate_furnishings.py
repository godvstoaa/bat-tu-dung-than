# -*- coding: utf-8 -*-
"""AAA Blender-origin estate furnishings (12 kinds x 3 style families = 36 props).

Run from the repository root (Blender 5.2+):
  blender.exe -b --factory-startup --python scripts/blender/gen_estate_furnishings.py -- --render

36 identity-transform roots; Blender -Y front becomes glTF +Z, meters, Y-up.
Static parts are consolidated to one shared PBR atlas draw (1024x1024 Color,
512x512 ORM, 512x512 tangent Normal -> 8.0 MB GPU VRAM with mipmaps).
Lanterns and altars add one Estate_GlowSilk draw; cabinets and chimes add one
independently hinged Toggle pivot draw.
Final GLB is optimized with KHR_mesh_quantization + EXT_meshopt_compression +
EXT_texture_webp (supported natively by src/game/assets.js).
"""
from __future__ import annotations

import argparse
import json
import math
from pathlib import Path
import runpy
import shutil
import struct
import subprocess
import sys

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Quaternion, Vector

ROOT = Path(__file__).resolve().parents[2]
DEFAULT_OUT = ROOT / 'public/models/estate-furnishings.glb'
DEFAULT_WORK = ROOT / 'output/estate-aaa/furnishings'
ALLOWED_WORK_ROOTS = (
    (ROOT / 'output/estate-aaa/furnishings').resolve(),
    (ROOT / 'output/estate-upgrade/furnish-blender').resolve(),
)
KINDS = (
    'seat', 'desk', 'cabinet', 'bed', 'lantern', 'vase',
    'screen', 'planter', 'chime', 'teatable', 'altar', 'bookshelf',
)
STYLES = ('traditional East Asian', 'heritage West', 'modern')
TAU = 2.0 * math.pi
MATS = {}
PROPS = []
CURRENT = None
PARTS = {}
WORK = None

BRIEFS = {
    'seat': (
        'Ming horseshoe armchair (quanyi): continuous smooth bent crest and swept scroll arms, S-curved splat with brass medallion, stepped mortised stretchers, rosewood and sculpted jade silk cushion.',
        'Windsor reading chair: high fan of tapered turned spindles, steam-bent arched hoop crest, splayed turned legs, shaped walnut saddle seat and sculpted burgundy velvet cushion.',
        'Bauhaus cantilever lounge chair: smooth continuous blackened-steel sled frame, pale ash shell and bracketed armrests, plump sculpted indigo wool bolsters.'),
    'desk': (
        'Ming scholar desk (hua-an): mitered floating-panel rosewood top, scalloped cloud apron, horse-hoof trestle legs, grounded inkstone, brush rack with brushes and unrolled calligraphy scroll.',
        'Heritage writing desk: molded walnut top, leather blotter, twin 3-drawer pedestals on 8 turned feet, brass pulls, grounded brass inkwell with quill and stacked bound books.',
        'Modern asymmetric writing console: smooth kidney pale ash desktop with travertine inset, fluted drum pedestal, angled blade leg, bracketed rear tray, stoneware mug and art monograph.'),
    'cabinet': (
        'East Asian tea cabinet (yuanjiaogui): rosewood carcass, recessed jade-lacquer doors with circular brass lockplate, corner straps, interior shelves with tea caddy, hinged left Toggle door.',
        'Heritage arched armoire: walnut carcass on turned bun feet, full-depth molded cornice and arched pediment crown with finial, recessed damask panels, hinged left Toggle door.',
        'Modern tambour credenza: pale ash carcass, honed travertine overhanging top, recessed blackened-steel base, crisp vertical ash flutes, hinged left Toggle door.'),
    'bed': (
        'East Asian timber daybed (luohanchuang): mortised corner posts, grounded lattice head and foot frames, side gallery rails, sculpted jade silk pillows and draped quilt with amber turn-down cuff.',
        'Heritage four-poster tester bed: full-height turned walnut columns, molded overhead tester, scrolled tufted damask headboard, sculpted pillows and draped wine quilt with cream cuff.',
        'Modern low architectural platform bed: stepped pale ash plinth deck with bedside ledge and stoneware cup, broad channel-tufted indigo headboard, plump pillows and folded duvet.'),
    'lantern': (
        'Andon table lantern: stepped rosewood base on bracket feet, fine kumiko timber cage, warm glowing mulberry paper diffuser, flared pagoda cap and brass lotus finial.',
        'Heritage coach lantern: turned blackened-iron foot, hexagonal glowing amber diffuser, brass corner mullions, flared pitched copper roof and smooth arched carry loop.',
        'Modern portable lamp: weighted blackened-iron circular base with brass dimmer, glowing ribbed diffuser with metal louvers and bent pale ash carry arch.'),
    'vase': (
        'Song celadon meiping: refined classic S-curve shoulder, rolled lip, raised foot ring, gilded brass shoulder band and glossy crackle celadon glaze.',
        'Heritage terracotta amphora: classical wheel-thrown silhouette, silky Catmull-Rom swept handles, incised gilded brass bands and fine mineral terracotta finish.',
        'Modern sculptural stoneware: honed travertine oval base, smooth twist-free asymmetric porcelain loop and offset hollow ceramic mouth.'),
    'screen': (
        'Folded shoji triptych: rosewood frames, beveled kick panels, warm mulberry rice-paper center leaf, jade-silk side leaves with crisp kumiko lattice and brass fold hinges.',
        'Heritage arched dressing triptych: walnut arched frames, recessed burgundy damask leaves, turned brass barrel hinges, finial crests and carved outward feet.',
        'Modern acoustic triptych: three staggered-height rounded pale ash frames wrapping terracotta, celadon and indigo acoustic fabric, blackened-steel hinge plates and splayed feet.'),
    'planter': (
        'Celadon bonsai vessel: oval glazed pot on sculpted cloud feet, mossy soil bed, tapered gnarled trunk with exposed roots and 7 dense tiered bonsai cloud-foliage pads.',
        'Heritage garden urn: refined fluted terracotta urn with smooth S-scrolled acanthus handles, turned pedestal and lush overflowing plum-lavender flower clusters.',
        'Modern trough planter: rounded honed travertine vessel with recessed soil rim, vertical ash slats and three lush arching clusters of broad tropical leaves.'),
    'chime': (
        'East Asian furin display stand: rosewood torii frame with curved kasagi beam, brass node rings, rooted feet, hinged Toggle bronze temple bell and mulberry wind-catcher.',
        'Heritage tubular chime: wrought-iron tripod and shepherd-crook stand, hinged Toggle walnut canopy with 5 graduated brass tone tubes, clapper disc and copper wind sail.',
        'Modern mobile chime: honed travertine weighted foot, curved blackened-steel sculptural arc, hinged Toggle balance bar with three hammered metal discs.'),
    'teatable': (
        'Ming low rosewood tea table (kangzhuo): waisted mitered top, scalloped cloud apron, horse-hoof legs, grounded slatted tea tray, celadon teapot, tea caddy and four tasting cups.',
        'Heritage carved walnut salon tea table: oval molded top with brass inlay, lower shelf, turned legs, gilded oval salver with porcelain teapot, creamer, sugar bowl and cups.',
        'Modern travertine and ash coffee table: thick honed travertine slab on sculptural fluted ash drums, blackened-steel tray with minimalist stoneware teapot, cups and monograph.'),
    'altar': (
        'Ming crimson-lacquer and rosewood incense altar (qiaotou-an): upturned scroll flanges, lattice trestle legs, bronze tripod censer with glowing incense embers, twin glowing candlesticks and ancestral tablet.',
        'Heritage classical limestone and walnut mantel console: fluted pilasters, molded entablature, central lidded classical urn and twin three-branch brass candelabras with glowing flames.',
        'Modern Zen travertine meditation plinth: cantilevered stone slab on slatted ash-and-steel base, blackened-bronze censer with glowing ember, sculpted stone stele with brass inlay and glowing votive.'),
    'bookshelf': (
        'East Asian asymmetric bogu curio and scroll rack: lower paneled rosewood cabinet, staggered open display compartments, thread-stitched books, rolled silk scrolls, celadon vase and brass censer.',
        'Heritage arched walnut library bookcase: molded plinth, fluted pilasters, arched pediment crown, five deep shelves with brass gallery rail, varied leather-bound volumes and classical accents.',
        'Modern cantilevered ash and blackened-steel shelving: architectural ladder uprights, five pale ash shelves with stone dividers, stacked art monographs and gallery ceramic sculptures.'),
}

# Compact 5x7 uppercase bitmap font for clean contact-sheet labels.
FONT_5X7 = {
    'A': ('01110', '10001', '10001', '11111', '10001', '10001', '10001'),
    'B': ('11110', '10001', '10001', '11110', '10001', '10001', '11110'),
    'C': ('01111', '10000', '10000', '10000', '10000', '10000', '01111'),
    'D': ('11110', '10001', '10001', '10001', '10001', '10001', '11110'),
    'E': ('11111', '10000', '10000', '11110', '10000', '10000', '11111'),
    'F': ('11111', '10000', '10000', '11110', '10000', '10000', '10000'),
    'G': ('01111', '10000', '10000', '10111', '10001', '10001', '01110'),
    'H': ('10001', '10001', '10001', '11111', '10001', '10001', '10001'),
    'I': ('11111', '00100', '00100', '00100', '00100', '00100', '11111'),
    'J': ('00111', '00010', '00010', '00010', '10010', '10010', '01100'),
    'K': ('10001', '10010', '10100', '11000', '10100', '10010', '10001'),
    'L': ('10000', '10000', '10000', '10000', '10000', '10000', '11111'),
    'M': ('10001', '11011', '10101', '10101', '10001', '10001', '10001'),
    'N': ('10001', '11001', '10101', '10011', '10001', '10001', '10001'),
    'O': ('01110', '10001', '10001', '10001', '10001', '10001', '01110'),
    'P': ('11110', '10001', '10001', '11110', '10000', '10000', '10000'),
    'Q': ('01110', '10001', '10001', '10001', '10101', '10010', '01101'),
    'R': ('11110', '10001', '10001', '11110', '10100', '10010', '10001'),
    'S': ('01111', '10000', '10000', '01110', '00001', '00001', '11110'),
    'T': ('11111', '00100', '00100', '00100', '00100', '00100', '00100'),
    'U': ('10001', '10001', '10001', '10001', '10001', '10001', '01110'),
    'V': ('10001', '10001', '10001', '10001', '01010', '01010', '00100'),
    'W': ('10001', '10001', '10001', '10101', '10101', '11011', '10001'),
    'X': ('10001', '01010', '00100', '00100', '00100', '01010', '10001'),
    'Y': ('10001', '01010', '00100', '00100', '00100', '00100', '00100'),
    'Z': ('11111', '00001', '00010', '00100', '01000', '10000', '11111'),
    '0': ('01110', '10011', '10101', '10101', '11001', '10001', '01110'),
    '1': ('00100', '01100', '00100', '00100', '00100', '00100', '01110'),
    '2': ('01110', '10001', '00001', '00110', '01000', '10000', '11111'),
    '3': ('11110', '00001', '00001', '01110', '00001', '00001', '11110'),
    '4': ('00010', '00110', '01010', '10010', '11111', '00010', '00010'),
    '5': ('11111', '10000', '11110', '00001', '00001', '10001', '01110'),
    '6': ('01110', '10000', '11110', '10001', '10001', '10001', '01110'),
    '7': ('11111', '00001', '00010', '00100', '01000', '01000', '01000'),
    '8': ('01110', '10001', '10001', '01110', '10001', '10001', '01110'),
    '9': ('01110', '10001', '10001', '01111', '00001', '00010', '01100'),
    '_': ('00000', '00000', '00000', '00000', '00000', '00000', '11111'),
    '-': ('00000', '00000', '00000', '11111', '00000', '00000', '00000'),
    ' ': ('00000', '00000', '00000', '00000', '00000', '00000', '00000'),
}


def args():
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--out', default=str(DEFAULT_OUT))
    p.add_argument('--work', default=str(DEFAULT_WORK))
    p.add_argument('--render', action='store_true', help='Render all 36 props, contact sheet, and close-ups.')
    p.add_argument('--look', action='store_true', help='Run Blender look tool on representative props.')
    p.add_argument('--render-only', action='store_true', help='Render a previously generated library .blend.')
    p.add_argument('--resolution', type=int, default=320)
    p.add_argument('--closeup-res', type=int, default=512)
    return p.parse_args(argv)


# ---------------------------------------------------------------------------
# Procedural Tileable PBR Atlas Generator (Zero sine-wave blotches!)
# ---------------------------------------------------------------------------

def tileable_noise(n, freq_u, freq_v, seed=0):
    rng = np.random.default_rng(seed)
    fu, fv = max(1, int(freq_u)), max(1, int(freq_v))
    grid = rng.uniform(0.0, 1.0, (fv, fu)).astype(np.float32)
    v, u = np.mgrid[0:n, 0:n].astype(np.float32) / n
    gu = u * fu
    gv = v * fv
    iu = np.floor(gu).astype(np.int32) % fu
    iv = np.floor(gv).astype(np.int32) % fv
    iu1 = (iu + 1) % fu
    iv1 = (iv + 1) % fv
    fu_f = gu - np.floor(gu)
    fv_f = gv - np.floor(gv)
    su = fu_f * fu_f * fu_f * (fu_f * (fu_f * 6.0 - 15.0) + 10.0)
    sv = fv_f * fv_f * fv_f * (fv_f * (fv_f * 6.0 - 15.0) + 10.0)
    c00 = grid[iv, iu]
    c10 = grid[iv, iu1]
    c01 = grid[iv1, iu]
    c11 = grid[iv1, iu1]
    c0 = c00 + (c10 - c00) * su
    c1 = c01 + (c11 - c01) * su
    return (c0 + (c1 - c0) * sv) * 2.0 - 1.0


def fbm(n, freq_u, freq_v, octaves=4, seed=0, persistence=0.5):
    total = np.zeros((n, n), dtype=np.float32)
    amp, norm = 1.0, 0.0
    for k in range(octaves):
        total += amp * tileable_noise(n, freq_u * (1 << k), freq_v * (1 << k), seed + k * 97)
        norm += amp
        amp *= persistence
    return total / norm


def periodic_voronoi_crackle(n, count=26, seed=808):
    rng = np.random.default_rng(seed)
    pts = rng.uniform(0.0, 1.0, (count, 2)).astype(np.float32)
    v, u = np.mgrid[0:n, 0:n].astype(np.float32) / n
    d1 = np.full((n, n), 10.0, dtype=np.float32)
    d2 = np.full((n, n), 10.0, dtype=np.float32)
    for px, py in pts:
        du = np.abs(u - px)
        du = np.minimum(du, 1.0 - du)
        dv = np.abs(v - py)
        dv = np.minimum(dv, 1.0 - dv)
        dist = np.sqrt(du * du + dv * dv)
        mask1 = dist < d1
        d2 = np.where(mask1, d1, np.minimum(d2, dist))
        d1 = np.where(mask1, dist, d1)
    edge = d2 - d1
    return np.exp(-edge * 95.0).astype(np.float32)


def downsample2(arr):
    h, w = arr.shape[:2]
    return arr.reshape(h // 2, 2, w // 2, 2, -1).mean(axis=(1, 3))


def image_from_array(name, arr, path, data=False, jpeg=False):
    h, w = arr.shape[:2]
    im = bpy.data.images.new(name, width=w, height=h, alpha=False, float_buffer=False)
    im.colorspace_settings.name = 'Non-Color' if data else 'sRGB'
    rgba = np.ones((h, w, 4), dtype=np.float32)
    rgba[:, :, :3] = np.clip(arr, 0.0, 1.0)
    im.pixels.foreach_set(rgba.ravel())
    im.filepath_raw = str(path)
    im.file_format = 'JPEG' if jpeg else 'PNG'
    if jpeg:
        bpy.context.scene.render.image_settings.quality = 90
    im.save()
    bpy.data.images.remove(im)
    return bpy.data.images.load(str(path), check_existing=True)


def bake_atlas(work):
    # 4x4 grid, 256x256 px per tile -> 1024x1024 Color, 512x512 ORM & Normal (8.0 MB VRAM w/ mips).
    palettes = [
        ('Rosewood', '#542e22', 0.36, 0.00),
        ('Walnut', '#6c4933', 0.42, 0.00),
        ('PaleAsh', '#c0a67e', 0.50, 0.00),
        ('SpringJade', '#4b7a6d', 0.66, 0.00),
        ('AutumnDamask', '#802d36', 0.68, 0.00),
        ('WinterIndigo', '#3c4d6f', 0.76, 0.00),
        ('AgedBrass', '#c7a456', 0.27, 0.88),
        ('ChalkStone', '#d0cab8', 0.60, 0.00),
        ('CeladonGlaze', '#70a496', 0.19, 0.00),
        ('Terracotta', '#b26549', 0.78, 0.00),
        ('Porcelain', '#deddd7', 0.24, 0.00),
        ('Foliage', '#346644', 0.54, 0.00),
        ('PlumBlossom', '#ce7d91', 0.58, 0.00),
        ('AmberSilk', '#f0d69b', 0.66, 0.00),
        ('BlackenedIron', '#2d3338', 0.36, 0.80),
        ('DampSoil', '#3a2e25', 0.92, 0.00),
    ]

    def make_tile(i, n=256):
        v, u = np.mgrid[0:n, 0:n].astype(np.float32) / n
        hx = palettes[i][1].lstrip('#')
        base_rgb = np.array([int(hx[j:j + 2], 16) / 255.0 for j in (0, 2, 4)], dtype=np.float32)
        base_rough = palettes[i][2]
        base_metal = palettes[i][3]

        albedo_mod = np.zeros((n, n), dtype=np.float32)
        tint = np.zeros((n, n, 3), dtype=np.float32)
        rough_mod = np.zeros((n, n), dtype=np.float32)
        ao = np.full((n, n), 0.98, dtype=np.float32)
        height = np.zeros((n, n), dtype=np.float32)
        norm_scale = 0.08

        if i in (0, 1, 2):
            # Authentic directional multi-octave wood grain along U + crisp fine pores.
            warp = fbm(n, 2, 4, octaves=3, seed=100 + i * 31)
            ring_freq = (7.0, 8.5, 10.0)[i]
            rings = np.sin(TAU * (v * ring_freq + warp * (0.95, 1.15, 0.65)[i]))
            rings = np.sign(rings) * (np.abs(rings) ** 0.75)
            fibers = fbm(n, 4, 40, octaves=3, seed=200 + i * 37)
            fine_fib = fbm(n, 8, 80, octaves=2, seed=300 + i * 41)
            pores = np.minimum(0.0, fbm(n, 10, 64, octaves=2, seed=400 + i * 43) + 0.42)
            heart = fbm(n, 1, 3, octaves=2, seed=500 + i * 19)
            strength = (0.11, 0.12, 0.075)[i]
            albedo_mod = strength * (0.45 * rings + 0.40 * fibers + 0.15 * fine_fib) + 0.04 * heart + 0.14 * pores
            rough_mod = -0.035 * rings - 0.14 * pores + 0.025 * fibers
            ao = np.clip(0.98 + 0.16 * pores, 0.80, 1.0)
            height = 0.0012 * fibers + 0.0007 * fine_fib + 0.0038 * pores
            norm_scale = 0.11

        elif i == 3:
            # East Asian woven celadon-jade silk brocade: fine twill + subtle cloud-fret sheen.
            warp = np.sin(u * TAU * 44.0)
            weft = np.sin(v * TAU * 44.0)
            twill = np.sin((u + v) * TAU * 44.0) * 0.5 + 0.5 * warp * weft
            slub = fbm(n, 4, 28, octaves=2, seed=311) * 0.5 + fbm(n, 28, 4, octaves=2, seed=313) * 0.5
            # Delicate traditional diamond-cloud jacquard (subtle roughness + luminance sheen).
            jacq = np.cos(u * TAU * 8.0) * np.cos(v * TAU * 8.0)
            jacq = np.clip(jacq * 1.4, -0.5, 0.5)
            albedo_mod = 0.032 * twill + 0.022 * slub + 0.035 * jacq
            rough_mod = -0.065 * jacq + 0.03 * twill
            ao = np.clip(0.97 - 0.03 * np.abs(twill), 0.88, 1.0)
            height = 0.0014 * twill + 0.0008 * jacq + 0.0005 * slub
            norm_scale = 0.10

        elif i == 4:
            # Heritage crimson velvet / baroque damask.
            weave = np.sin(u * TAU * 48.0) * np.sin(v * TAU * 48.0)
            nap = fbm(n, 24, 24, octaves=3, seed=419)
            filigree = (np.cos(u * TAU * 6.0) * np.cos(v * TAU * 6.0))
            filigree = np.maximum(0.0, filigree) ** 2.2 - 0.22
            albedo_mod = 0.028 * nap + 0.020 * weave + 0.055 * filigree
            rough_mod = -0.08 * filigree + 0.035 * nap
            ao = np.clip(0.97 - 0.04 * np.abs(nap), 0.88, 1.0)
            height = 0.0012 * weave + 0.0014 * filigree + 0.0006 * nap
            norm_scale = 0.10

        elif i == 5:
            # Modern architectural indigo wool / linen boucle.
            w_slub = fbm(n, 4, 36, octaves=2, seed=521)
            h_slub = fbm(n, 36, 4, octaves=2, seed=523)
            basket = np.sin(u * TAU * 40.0) * 0.5 + np.sin(v * TAU * 40.0) * 0.5
            micro = fbm(n, 32, 32, octaves=2, seed=527)
            albedo_mod = 0.036 * (w_slub + h_slub) * 0.5 + 0.026 * basket + 0.020 * micro
            rough_mod = 0.035 * micro + 0.025 * basket
            ao = np.clip(0.96 - 0.04 * np.abs(basket), 0.86, 1.0)
            height = 0.0018 * basket + 0.0010 * (w_slub + h_slub) * 0.5
            norm_scale = 0.12

        elif i == 6:
            # Brushed aged gilded brass.
            brush = fbm(n, 4, 56, octaves=3, seed=617)
            patina = fbm(n, 4, 4, octaves=3, seed=619)
            albedo_mod = 0.045 * brush + 0.055 * patina
            rough_mod = -0.045 * patina + 0.030 * brush
            height = 0.0007 * brush
            norm_scale = 0.06

        elif i == 7:
            # Honed Roman travertine / warm architectural limestone.
            warp = fbm(n, 3, 3, octaves=3, seed=709)
            strata = fbm(n, 2, 12, octaves=4, seed=713)
            vein_field = np.sin((v * 5.0 + warp * 0.55) * TAU)
            vein = np.exp(-np.abs(vein_field) * 26.0)
            pits = np.minimum(0.0, fbm(n, 22, 48, octaves=2, seed=719) + 0.54)
            albedo_mod = 0.045 * strata - 0.055 * vein + 0.14 * pits
            rough_mod = 0.04 * strata - 0.15 * pits
            ao = np.clip(0.98 + 0.18 * pits, 0.82, 1.0)
            height = 0.0008 * strata + 0.0032 * pits
            norm_scale = 0.09

        elif i == 8:
            # Song Longquan celadon glaze: glassy smooth with ultra-delicate ge-ware crackle.
            pool = fbm(n, 3, 3, octaves=3, seed=811)
            crackle = periodic_voronoi_crackle(n, count=28, seed=821)
            albedo_mod = 0.042 * pool - 0.055 * crackle
            tint[:, :, 0] = 0.015 * crackle
            rough_mod = 0.03 * pool + 0.06 * crackle
            height = -0.0006 * crackle + 0.0002 * pool
            norm_scale = 0.04

        elif i == 9:
            # Authentic wheel-thrown unglazed terracotta (fine mineral grit, NO lumpy bands!).
            grit = fbm(n, 28, 28, octaves=3, seed=911)
            fine = fbm(n, 64, 64, octaves=2, seed=919)
            blush = fbm(n, 2, 2, octaves=2, seed=929)
            wheel = np.sin(v * TAU * 32.0) * 0.006
            albedo_mod = 0.042 * blush + 0.032 * grit + 0.018 * fine + wheel
            rough_mod = 0.045 * grit + 0.025 * fine
            height = 0.0011 * grit + 0.0007 * fine
            norm_scale = 0.08

        elif i == 10:
            # Clean gallery chalk-white porcelain / matte stoneware (ZERO gray blobs!).
            cloud = fbm(n, 3, 3, octaves=3, seed=1013)
            speck = (tileable_noise(n, 64, 64, seed=1021) > 0.90).astype(np.float32)
            albedo_mod = 0.022 * cloud - 0.045 * speck
            rough_mod = 0.025 * cloud + 0.04 * speck
            height = 0.0003 * cloud
            norm_scale = 0.03

        elif i == 11:
            # Botanical deep leaf with crisp midrib, lateral veins, sunlit tip gradient.
            midrib = np.exp(-np.abs(u - 0.5) * 48.0)
            lat_phase = np.sin((v * 7.0 - np.abs(u - 0.5) * 5.0) * TAU)
            lat_vein = np.exp(-np.abs(lat_phase) * 14.0) * (1.0 - np.abs(u - 0.5) * 1.4).clip(0.0, 1.0)
            cell = fbm(n, 16, 16, octaves=2, seed=1109)
            albedo_mod = 0.14 * midrib + 0.055 * lat_vein + 0.085 * (v - 0.5) + 0.035 * cell
            tint[:, :, 1] = 0.035 * v
            rough_mod = -0.05 * midrib + 0.035 * cell
            height = 0.0032 * midrib + 0.0014 * lat_vein
            norm_scale = 0.10

        elif i == 12:
            # Rich blossom petal with delicate radial striations and rose-base shading.
            stri = fbm(n, 24, 4, octaves=2, seed=1207)
            albedo_mod = 0.10 * (v - 0.45) + 0.035 * stri
            tint[:, :, 0] = 0.05 * (1.0 - v)
            rough_mod = 0.03 * stri
            height = 0.0010 * stri
            norm_scale = 0.05

        elif i == 13:
            # Handcrafted mulberry washi rice paper & luminous warm lantern silk.
            fib1 = fbm(n, 18, 4, octaves=2, seed=1301)
            fib2 = fbm(n, 4, 18, octaves=2, seed=1307)
            cloud = fbm(n, 4, 4, octaves=2, seed=1319)
            albedo_mod = 0.025 * (fib1 + fib2) * 0.5 + 0.022 * cloud
            rough_mod = 0.03 * (fib1 - fib2)
            height = 0.0007 * (fib1 + fib2) * 0.5
            norm_scale = 0.05

        elif i == 14:
            # Architectural blackened steel / dark forged bronze.
            brush = fbm(n, 6, 48, octaves=3, seed=1409)
            forge = fbm(n, 10, 10, octaves=3, seed=1423)
            albedo_mod = 0.055 * brush + 0.045 * forge
            rough_mod = 0.05 * forge - 0.03 * brush
            height = 0.0008 * brush + 0.0006 * forge
            norm_scale = 0.06

        else:
            # Rich crumbly organic potting soil & dark inkstone humus.
            crumb = fbm(n, 16, 16, octaves=4, seed=1511)
            pebble = fbm(n, 44, 44, octaves=2, seed=1523)
            albedo_mod = 0.12 * crumb + 0.07 * pebble
            rough_mod = 0.04 * crumb + 0.02 * pebble
            ao = np.clip(0.92 + 0.08 * crumb, 0.78, 1.0)
            height = 0.0035 * crumb + 0.0018 * pebble
            norm_scale = 0.14

        color = np.clip(base_rgb[None, None, :] * (1.0 + albedo_mod[:, :, None]) + tint, 0.0, 1.0)
        rough = np.clip(base_rough + rough_mod, 0.12, 0.98)
        orm = np.stack((ao, rough, np.full((n, n), base_metal, dtype=np.float32)), axis=2)

        # Wrap-safe gradient for clean tangent normal map (no border seam spike).
        dx = (np.roll(height, -1, axis=1) - np.roll(height, 1, axis=1)) * (0.5 * n * norm_scale)
        dy = (np.roll(height, -1, axis=0) - np.roll(height, 1, axis=0)) * (0.5 * n * norm_scale)
        normal = np.stack((-dx, -dy, np.ones_like(dx)), axis=2)
        normal /= np.linalg.norm(normal, axis=2, keepdims=True)
        return color, orm, normal

    color = np.zeros((1024, 1024, 3), dtype=np.float32)
    orm = np.zeros((512, 512, 3), dtype=np.float32)
    norm = np.zeros((512, 512, 3), dtype=np.float32)
    for i in range(16):
        c, o, n_vec = make_tile(i, 256)
        o_ds = downsample2(o)
        n_ds = downsample2(n_vec)
        n_ds /= np.maximum(1e-6, np.linalg.norm(n_ds, axis=2, keepdims=True))
        n_enc = n_ds * 0.5 + 0.5
        tx, ty = i % 4, i // 4
        color[ty * 256:(ty + 1) * 256, tx * 256:(tx + 1) * 256] = c
        orm[ty * 128:(ty + 1) * 128, tx * 128:(tx + 1) * 128] = o_ds
        norm[ty * 128:(ty + 1) * 128, tx * 128:(tx + 1) * 128] = n_enc

    texdir = work / 'textures'
    texdir.mkdir(parents=True, exist_ok=True)
    ims = [
        image_from_array('Estate_Authored_Color', color, texdir / 'estate-color.png', data=False, jpeg=False),
        image_from_array('Estate_Authored_ORM', orm, texdir / 'estate-orm.png', data=True, jpeg=False),
        image_from_array('Estate_Authored_Normal', norm, texdir / 'estate-normal.png', data=True, jpeg=False),
    ]
    ims[1].colorspace_settings.name = 'Non-Color'
    ims[2].colorspace_settings.name = 'Non-Color'

    for glow in (False, True):
        m = bpy.data.materials.new('Estate_GlowSilk' if glow else 'Estate_SeasonalCraft_PBR')
        bs = m.node_tree.nodes.get('Principled BSDF')
        nt = m.node_tree
        textures = []
        for im in ims:
            t = nt.nodes.new('ShaderNodeTexImage')
            t.image = im
            t.interpolation = 'Linear'
            t.extension = 'EXTEND'
            textures.append(t)
        nt.links.new(textures[0].outputs['Color'], bs.inputs['Base Color'])
        sep = nt.nodes.new('ShaderNodeSeparateColor')
        nt.links.new(textures[1].outputs['Color'], sep.inputs['Color'])
        nt.links.new(sep.outputs['Green'], bs.inputs['Roughness'])
        nt.links.new(sep.outputs['Blue'], bs.inputs['Metallic'])
        nm = nt.nodes.new('ShaderNodeNormalMap')
        nm.inputs['Strength'].default_value = 0.42
        nt.links.new(textures[2].outputs['Color'], nm.inputs['Color'])
        nt.links.new(nm.outputs['Normal'], bs.inputs['Normal'])
        if glow:
            nt.links.new(textures[0].outputs['Color'], bs.inputs['Emission Color'])
            bs.inputs['Emission Strength'].default_value = 0.95
        m['source'] = 'Python-authored multi-octave PBR wood grain, woven textiles, celadon crackle, honed travertine, terracotta and brushed metals'
        m.use_backface_culling = False
        MATS['glow' if glow else 'main'] = m
    return [p[0] for p in palettes]


# ---------------------------------------------------------------------------
# Core Scene & Geometry Primitives (Outward Normals + Parallel-Transport Tubes)
# ---------------------------------------------------------------------------

def empty(name, parent=None, pos=(0, 0, 0)):
    o = bpy.data.objects.new(name, None)
    bpy.context.scene.collection.objects.link(o)
    o.parent = parent
    o.location = pos
    o.empty_display_size = 0.12
    return o


def prop(kind, v):
    global CURRENT
    CURRENT = empty(f'estate_{kind}_{v}')
    CURRENT['kind'] = kind
    CURRENT['variant'] = v
    CURRENT['style'] = STYLES[v]
    CURRENT['front'] = '+Z in glTF; -Y in Blender'
    CURRENT['units'] = 'meters'
    CURRENT['referenceBrief'] = BRIEFS[kind][v]
    PROPS.append(CURRENT)
    PARTS[CURRENT.name] = []
    return CURRENT


def toggle(pos, axis, angle):
    o = empty('Toggle__' + CURRENT.name, CURRENT, pos)
    o['estateRole'] = 'Toggle'
    o['actionAxis'] = axis
    o['openRadians'] = angle
    o['closedRadians'] = 0.0
    o['pivotPositionGLTF'] = [pos[0], pos[2], -pos[1]]
    o['action'] = (
        'left-hinged door, negative Y rotation opens toward +Z'
        if axis == 'Y' else 'pendulum assembly; oscillate +/- openRadians'
    )
    return o


def smooth_curve(points, subdiv=3, closed=False):
    """Centripetal Catmull-Rom spline interpolation for silky curved geometry."""
    pts = [Vector(p) for p in points]
    n = len(pts)
    if n < 3 or subdiv <= 1:
        return pts
    out = []
    count = n if closed else n - 1
    for i in range(count):
        if closed:
            p0, p1, p2, p3 = pts[(i - 1) % n], pts[i], pts[(i + 1) % n], pts[(i + 2) % n]
        else:
            p1, p2 = pts[i], pts[i + 1]
            p0 = pts[i - 1] if i > 0 else p1 + (p1 - p2)
            p3 = pts[i + 2] if i + 2 < n else p2 + (p2 - p1)
        steps = subdiv if (closed or i < count - 1) else subdiv
        for s in range(steps):
            t = s / float(subdiv)
            t2, t3 = t * t, t * t * t
            p = 0.5 * (
                (2.0 * p1)
                + (-p0 + p2) * t
                + (2.0 * p0 - 5.0 * p1 + 4.0 * p2 - p3) * t2
                + (-p0 + 3.0 * p1 - 3.0 * p2 + p3) * t3
            )
            out.append(p)
    if not closed:
        out.append(pts[-1])
    return out


def apply_atlas_uv(me, tile, uv_per_vert=None):
    uv = me.uv_layers.new(name='UVMap')
    tx, ty = tile % 4, tile // 4
    pad = 0.018
    if uv_per_vert is not None:
        for poly in me.polygons:
            for li in poly.loop_indices:
                u, v = uv_per_vert[me.loops[li].vertex_index]
                u = min(1.0, max(0.0, u))
                v = min(1.0, max(0.0, v))
                uv.data[li].uv = (
                    (tx + pad + u * (1.0 - 2.0 * pad)) / 4.0,
                    (ty + pad + v * (1.0 - 2.0 * pad)) / 4.0,
                )
        return

    verts = np.array([v.co[:] for v in me.vertices], dtype=np.float32)
    lo, hi = verts.min(0), verts.max(0)
    span = np.maximum(hi - lo, 0.0001)
    is_wood = tile in (0, 1, 2)
    for poly in me.polygons:
        n = poly.normal
        ax = max(range(3), key=lambda k: abs(n[k]))
        aa, bb = ((1, 2), (0, 2), (0, 1))[ax]
        # Orient wood grain along the longest span of each plank, stile, or leg.
        swap_wood = is_wood and (span[bb] > span[aa] * 1.15)
        for li in poly.loop_indices:
            co = me.vertices[me.loops[li].vertex_index].co
            u = (co[aa] - lo[aa]) / span[aa]
            v = (co[bb] - lo[bb]) / span[bb]
            if swap_wood:
                u, v = v, u
            uv.data[li].uv = (
                (tx + pad + u * (1.0 - 2.0 * pad)) / 4.0,
                (ty + pad + v * (1.0 - 2.0 * pad)) / 4.0,
            )


def recalc_normals(me):
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    me.update()


def mesh(name, verts, faces, tile=0, bevel=0, smooth=False, parent=None, glow=False,
         bevel_segments=1, custom_uvs=None):
    parent = parent or CURRENT
    full = f'{CURRENT.name}__{name}'
    me = bpy.data.meshes.new(full)
    me.from_pydata(verts, [], faces)
    me.update()

    # Deduplicate coplanar doubled back faces (leaves / blades / thin sheets).
    signatures = set()
    unique = []
    doubled = False
    for poly in me.polygons:
        key = tuple(sorted(poly.vertices))
        if key in signatures:
            doubled = True
        else:
            signatures.add(key)
            unique.append(tuple(poly.vertices))
    if doubled:
        me.clear_geometry()
        me.from_pydata(verts, [], unique)
        me.update()
        smooth = True
    else:
        recalc_normals(me)

    o = bpy.data.objects.new(full, me)
    bpy.context.scene.collection.objects.link(o)
    bpy.context.view_layer.objects.active = o

    if bevel and not doubled:
        be = o.modifiers.new('Crafted_edge_bevel', 'BEVEL')
        be.width = bevel
        be.segments = bevel_segments
        be.limit_method = 'ANGLE'
        be.angle_limit = 0.5
        bpy.ops.object.modifier_apply(modifier=be.name)
        recalc_normals(o.data)

    if smooth:
        for p in o.data.polygons:
            p.use_smooth = True
    elif bevel:
        for p in o.data.polygons:
            p.use_smooth = True
        no = o.modifiers.new('Weighted_craft_normals', 'WEIGHTED_NORMAL')
        no.keep_sharp = True
        no.weight = 40
        bpy.context.view_layer.objects.active = o
        bpy.ops.object.modifier_apply(modifier=no.name)

    if custom_uvs is not None and len(custom_uvs) == len(o.data.vertices):
        apply_atlas_uv(o.data, tile, custom_uvs)
    else:
        apply_atlas_uv(o.data, tile, None)

    me = o.data
    me.materials.append(MATS['glow' if glow else 'main'])
    vg = o.vertex_groups.new(name=name)
    vg.add(list(range(len(me.vertices))), 1.0, 'REPLACE')
    PARTS[CURRENT.name].append(name)
    if parent != CURRENT:
        inv = parent.matrix_basis.inverted()
        me.transform(inv)
    o.parent = parent
    return o


def box(name, pos, size, tile=0, bevel=0.006, parent=None, rot=None, glow=False, soft=False):
    x, y, z = size
    verts = [
        Vector((sx * x / 2.0, sy * y / 2.0, sz * z / 2.0))
        for sx, sy, sz in (
            (-1, -1, -1), (1, -1, -1), (1, 1, -1), (-1, 1, -1),
            (-1, -1, 1), (1, -1, 1), (1, 1, 1), (-1, 1, 1),
        )
    ]
    if rot is not None:
        r = rot.to_matrix() if hasattr(rot, 'to_matrix') else Matrix.Rotation(rot, 4, 'Z').to_3x3()
        verts = [r @ p for p in verts]
    verts = [Vector(pos) + p for p in verts]
    return mesh(
        name, verts,
        [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)],
        tile, min(bevel, min(size) * (0.46 if soft else 0.24)),
        parent=parent, glow=glow, bevel_segments=3 if soft else 1,
    )


def beam(name, a, b, width=0.045, depth=None, tile=0, parent=None, bevel=0.005):
    a, b = Vector(a), Vector(b)
    d = b - a
    if d.length < 1e-6:
        return None
    z = d.normalized()
    ref = Vector((0, 1, 0)) if abs(z.y) < 0.9 else Vector((1, 0, 0))
    x = ref.cross(z).normalized()
    y = z.cross(x).normalized()
    q = Matrix((x, y, z)).transposed().to_quaternion()
    return box(name, (a + b) * 0.5, (width, depth or width, d.length), tile, bevel, parent, q)


def lathe(name, profile, pos=(0, 0, 0), tile=0, seg=20, parent=None, glow=False, squash=(1.0, 1.0)):
    verts, faces, uvs = [], [], []
    # Arc-length V coordinate along the lathe profile.
    arc_lens = [0.0]
    for j in range(1, len(profile)):
        dr = profile[j][0] - profile[j - 1][0]
        dz = profile[j][1] - profile[j - 1][1]
        arc_lens.append(arc_lens[-1] + math.hypot(dr, dz))
    total_len = max(arc_lens[-1], 1e-5)
    is_wood = tile in (0, 1, 2)

    for j, (r, z) in enumerate(profile):
        rr = max(r, 0.0004)
        vt = arc_lens[j] / total_len
        for i in range(seg):
            a = i / seg * TAU
            verts.append((
                pos[0] + rr * math.cos(a) * squash[0],
                pos[1] + rr * math.sin(a) * squash[1],
                pos[2] + z,
            ))
            ut = 1.0 - abs(2.0 * (i / seg) - 1.0)
            uvs.append((vt, ut) if is_wood else (ut, vt))

    for j in range(len(profile) - 1):
        for i in range(seg):
            a, b = j * seg + i, j * seg + (i + 1) % seg
            faces.append((a, b, b + seg, a + seg))
    faces.append(tuple(reversed(range(seg))))
    faces.append(tuple((len(profile) - 1) * seg + i for i in range(seg)))
    return mesh(name, verts, faces, tile, smooth=True, parent=parent, glow=glow, custom_uvs=uvs)


def tube(name, points, r=0.012, tile=0, seg=8, parent=None, closed=False, glow=False, subdiv=1):
    """Parallel-transport (Bishop frame) tube: ZERO twisting or pinching on 3D curves."""
    pts = [Vector(p) for p in points]
    if subdiv > 1:
        pts = smooth_curve(pts, subdiv=subdiv, closed=closed)
    n = len(pts)
    if n < 2:
        return None

    # Allow scalar radius OR per-point radius sequence (resampled if subdivided).
    if isinstance(r, (list, tuple, np.ndarray)):
        r_src = [float(x) for x in r]
        if len(r_src) != n:
            idx = np.linspace(0, len(r_src) - 1, n)
            radii = [float(np.interp(k, np.arange(len(r_src)), r_src)) for k in idx]
        else:
            radii = r_src
    else:
        radii = [float(r)] * n

    tangents = []
    for i in range(n):
        if closed:
            t = pts[(i + 1) % n] - pts[(i - 1) % n]
        elif i == 0:
            t = pts[1] - pts[0]
        elif i == n - 1:
            t = pts[-1] - pts[-2]
        else:
            t = pts[i + 1] - pts[i - 1]
        if t.length < 1e-7:
            t = tangents[-1] if tangents else Vector((0, 0, 1))
        tangents.append(t.normalized())

    # Initial frame perpendicular to tangents[0].
    t0 = tangents[0]
    ref = Vector((0, 0, 1)) if abs(t0.z) < 0.85 else Vector((1, 0, 0))
    u = t0.cross(ref).normalized()
    v = t0.cross(u).normalized()
    frames = [(u, v)]

    for i in range(1, n):
        q = tangents[i - 1].rotation_difference(tangents[i])
        u = q @ u
        u = u - tangents[i] * u.dot(tangents[i])
        if u.length < 1e-6:
            ref = Vector((0, 0, 1)) if abs(tangents[i].z) < 0.85 else Vector((1, 0, 0))
            u = tangents[i].cross(ref)
        u.normalize()
        v = tangents[i].cross(u).normalized()
        frames.append((u, v))

    # Eliminate closure seam twist on closed loops.
    if closed and n > 2:
        q_close = tangents[-1].rotation_difference(tangents[0])
        u_end = q_close @ frames[-1][0]
        u_end = (u_end - tangents[0] * u_end.dot(tangents[0])).normalized()
        cos_a = max(-1.0, min(1.0, u_end.dot(frames[0][0])))
        sin_a = u_end.dot(frames[0][1])
        twist = math.atan2(sin_a, cos_a)
        if abs(twist) > 1e-5:
            fixed = []
            for i, (ui, vi) in enumerate(frames):
                ang = -twist * (i / float(n))
                ca, sa = math.cos(ang), math.sin(ang)
                fixed.append((ui * ca + vi * sa, -ui * sa + vi * ca))
            frames = fixed

    # Compute arc-length for clean seamless UVs.
    arc_lens = [0.0]
    for i in range(1, n):
        arc_lens.append(arc_lens[-1] + (pts[i] - pts[i - 1]).length)
    total_len = max(arc_lens[-1], 1e-5)

    verts, faces, uvs = [], [], []
    for i, p in enumerate(pts):
        ui, vi = frames[i]
        ri = max(radii[i], 0.0005)
        at = arc_lens[i] / total_len
        for k in range(seg):
            a = k / seg * TAU
            verts.append(p + ri * (ui * math.cos(a) + vi * math.sin(a)))
            vt = 1.0 - abs(2.0 * (k / seg) - 1.0)
            uvs.append((at, vt))

    ring_count = n if closed else n - 1
    for j in range(ring_count):
        jn = (j + 1) % n
        for k in range(seg):
            kn = (k + 1) % seg
            faces.append((j * seg + k, j * seg + kn, jn * seg + kn, jn * seg + k))
    if not closed:
        faces.append(tuple(reversed(range(seg))))
        faces.append(tuple((n - 1) * seg + k for k in range(seg)))
    return mesh(name, verts, faces, tile, smooth=True, parent=parent, glow=glow, custom_uvs=uvs)


def slab(name, outline, z, thickness, tile=0, bevel=0.006, parent=None):
    verts = [(x, y, z) for x, y in outline] + [(x, y, z + thickness) for x, y in outline]
    n = len(outline)
    faces = [tuple(reversed(range(n))), tuple(n + i for i in range(n))]
    faces += [(i, (i + 1) % n, (i + 1) % n + n, i + n) for i in range(n)]
    return mesh(name, verts, faces, tile, bevel, parent=parent)


def front_panel(name, outline, y, thickness, tile=0, bevel=0.005, parent=None):
    verts = [(x, y, z) for x, z in outline] + [(x, y + thickness, z) for x, z in outline]
    n = len(outline)
    faces = [tuple(range(n)), tuple(reversed(tuple(n + i for i in range(n))))]
    faces += [(i, i + n, (i + 1) % n + n, (i + 1) % n) for i in range(n)]
    return mesh(name, verts, faces, tile, bevel, parent=parent)


def rounded_outline(w, d, r, segments=5):
    out = []
    r = min(r, w * 0.48, d * 0.48)
    for cx, cy, start in (
        (w / 2 - r, d / 2 - r, 0),
        (-w / 2 + r, d / 2 - r, 90),
        (-w / 2 + r, -d / 2 + r, 180),
        (w / 2 - r, -d / 2 + r, 270),
    ):
        for a in np.linspace(start, start + 90, segments):
            rad = math.radians(a)
            out.append((cx + r * math.cos(rad), cy + r * math.sin(rad)))
    return out


def turned_leg(name, pos, h, tile=1, radius=0.044, parent=None):
    return lathe(
        name,
        [
            (radius * 0.68, 0.0), (radius * 0.96, 0.016), (radius * 0.98, 0.044),
            (radius * 0.62, 0.072), (radius * 0.56, h * 0.36), (radius * 0.92, h * 0.45),
            (radius * 0.96, h * 0.52), (radius * 0.68, h * 0.62),
            (radius * 0.80, h * 0.88), (radius, h),
        ],
        pos, tile, 14, parent,
    )


def ring(name, center, radius, thickness=0.012, tile=6, plane='XY', parent=None, seg=20):
    pts = []
    for a in np.linspace(0, TAU, seg, endpoint=False):
        if plane == 'XY':
            p = (radius * math.cos(a), radius * math.sin(a), 0.0)
        elif plane == 'XZ':
            p = (radius * math.cos(a), 0.0, radius * math.sin(a))
        else:
            p = (0.0, radius * math.cos(a), radius * math.sin(a))
        pts.append(Vector(center) + Vector(p))
    return tube(name, pts, thickness, tile, 8, parent, closed=True)


def foot4(w, d, h, tile=0, turned=False):
    for i, (x, y) in enumerate(((-w / 2, -d / 2), (w / 2, -d / 2), (-w / 2, d / 2), (w / 2, d / 2))):
        if turned:
            turned_leg('Turned_contact_foot_' + str(i), (x, y, 0.0), h, tile)
        else:
            box('Attached_bracket_contact_foot_' + str(i), (x, y, h / 2.0), (0.085, 0.085, h), tile, 0.008)


def pillow(name, pos, size, tile=3, rot=None, parent=None, seg_u=10, seg_v=8):
    """Plump sculpted cushion/pillow with softly rounded perimeter seams and natural loft."""
    sx, sy, sz = size
    verts, faces, uvs = [], [], []
    grid_u = np.linspace(-1.0, 1.0, seg_u + 1)
    grid_v = np.linspace(-1.0, 1.0, seg_v + 1)
    r_mat = None
    if rot is not None:
        r_mat = rot.to_matrix() if hasattr(rot, 'to_matrix') else Matrix.Rotation(rot, 4, 'Z').to_3x3()
    origin = Vector(pos)

    def make_pt(u, v, sign_z):
        # Softly rounded pillow corners (no sharp pinched corner tabs!).
        corner_soft = 1.0 - 0.055 * (u * u * v * v)
        px = u * (sx * 0.5) * corner_soft
        py = v * (sy * 0.5) * corner_soft
        cu = math.cos(u * math.pi * 0.5)
        cv = math.cos(v * math.pi * 0.5)
        dome = (max(0.0, cu * cv) ** 0.48)
        center_dimple = 1.0 - 0.05 * math.exp(-3.2 * (u * u + v * v))
        pz = sign_z * (sz * 0.5) * dome * center_dimple
        pt = Vector((px, py, pz))
        if r_mat is not None:
            pt = r_mat @ pt
        return origin + pt

    nu, nv = seg_u + 1, seg_v + 1
    # Top shell: indices 0 .. nu*nv - 1
    for j, vv in enumerate(grid_v):
        for i, uu in enumerate(grid_u):
            verts.append(make_pt(uu, vv, 1.0))
            uvs.append(((uu + 1.0) * 0.5, (vv + 1.0) * 0.5))
    # Bottom shell: interior points reuse boundary indices so the seam is watertight!
    bot_idx = {}
    for j, vv in enumerate(grid_v):
        for i, uu in enumerate(grid_u):
            if i == 0 or i == seg_u or j == 0 or j == seg_v:
                bot_idx[(i, j)] = j * nu + i
            else:
                bot_idx[(i, j)] = len(verts)
                verts.append(make_pt(uu, vv, -1.0))
                uvs.append(((uu + 1.0) * 0.5, (vv + 1.0) * 0.5))

    for j in range(seg_v):
        for i in range(seg_u):
            a = j * nu + i
            b = a + 1
            c = a + nu + 1
            d = a + nu
            faces.append((a, b, c, d))
            ba = bot_idx[(i, j)]
            bb = bot_idx[(i + 1, j)]
            bc = bot_idx[(i + 1, j + 1)]
            bd = bot_idx[(i, j + 1)]
            faces.append((ba, bd, bc, bb))

    return mesh(name, verts, faces, tile, smooth=True, parent=parent, custom_uvs=uvs)


def quilt_drape(name, center_x, y_foot, y_head, z_mat_top, width, drape_drop=0.10,
                thickness=0.042, tile=3, cuff_tile=13, parent=None):
    """Sculpted layered bed quilt with gentle cloth ripples, draped side skirts and turn-down cuff."""
    nu, nv = 12, 10
    us = np.linspace(-1.0, 1.0, nu + 1)
    vs = np.linspace(0.0, 1.0, nv + 1)  # 0 = foot (-Y), 1 = head (+Y)
    verts, faces, uvs = [], [], []
    half_w = width * 0.5
    bed_d = y_head - y_foot

    def surface_pt(u, v, top=True):
        # Side overhang curves smoothly downward past |u| > 0.84.
        au = abs(u)
        if au <= 0.84:
            x = center_x + (u / 0.84) * (half_w - 0.015)
            drop_side = 0.0
        else:
            t = (au - 0.84) / 0.16
            ang = t * (math.pi * 0.5)
            x = center_x + math.copysign((half_w - 0.015) + 0.032 * math.sin(ang), u)
            drop_side = drape_drop * (1.0 - math.cos(ang))
        # Foot overhang curves smoothly downward near v < 0.10.
        if v >= 0.10:
            y = y_foot + ((v - 0.10) / 0.90) * bed_d
            drop_foot = 0.0
        else:
            t = (0.10 - v) / 0.10
            ang = t * (math.pi * 0.5)
            y = y_foot - 0.030 * math.sin(ang)
            drop_foot = drape_drop * 0.85 * (1.0 - math.cos(ang))
        ripple = 0.008 * math.sin(u * math.pi * 2.5) * math.sin(v * math.pi * 2.0) * (1.0 - max(0.0, au - 0.7))
        puff = 0.016 * math.sin(v * math.pi) * (1.0 - 0.3 * u * u)
        z_base = z_mat_top - max(drop_side, drop_foot)
        z = z_base + (thickness + puff + ripple if top else 0.004)
        if not top:
            # Slight inward pull on underside edges to close cleanly.
            x = center_x + (x - center_x) * 0.985
        return (x, y, z)

    cols = nu + 1
    for j, vv in enumerate(vs):
        for i, uu in enumerate(us):
            verts.append(surface_pt(uu, vv, True))
            uvs.append(((uu + 1.0) * 0.5, vv))
    offset = len(verts)
    for j, vv in enumerate(vs):
        for i, uu in enumerate(us):
            verts.append(surface_pt(uu, vv, False))
            uvs.append(((uu + 1.0) * 0.5, vv))

    for j in range(nv):
        for i in range(nu):
            a = j * cols + i
            faces.append((a, a + 1, a + cols + 1, a + cols))
            ba = offset + a
            faces.append((ba, ba + cols, ba + cols + 1, ba + 1))
    # Stitch perimeter edges cleanly.
    for i in range(nu):
        faces.append((i, offset + i, offset + i + 1, i + 1))
        top_r = nv * cols + i
        faces.append((top_r, top_r + 1, offset + top_r + 1, offset + top_r))
    for j in range(nv):
        l0 = j * cols
        l1 = (j + 1) * cols
        faces.append((l0, l1, offset + l1, offset + l0))
        r0 = j * cols + nu
        r1 = (j + 1) * cols + nu
        faces.append((r0, offset + r0, offset + r1, r1))

    mesh(name, verts, faces, tile, smooth=True, parent=parent, custom_uvs=uvs)

    if cuff_tile is not None:
        # Softly folded turn-down top cuff across the upper edge of the quilt.
        pillow(
            name + '_turndown_cuff',
            (center_x, y_head - 0.11, z_mat_top + thickness + 0.022),
            (width * 0.96, 0.25, 0.056),
            cuff_tile, parent=parent, seg_u=14, seg_v=6,
        )


def book(name, pos, size, cover_tile=4, page_tile=7, rot=0.0, parent=None):
    """Bound hardcover book with protruding boards, spine, and recessed page block."""
    w, d, h = size
    q = rot if hasattr(rot, 'to_matrix') else Matrix.Rotation(rot, 4, 'Z').to_quaternion()
    rm = q.to_matrix()
    p = Vector(pos)
    box(name + '_pages', p + rm @ Vector((0.004, 0.0, 0.0)), (w - 0.012, d - 0.014, h * 0.78), page_tile, 0.0, parent=parent, rot=q)
    box(name + '_bot', p + rm @ Vector((0.0, 0.0, -h * 0.44)), (w, d, h * 0.14), cover_tile, 0.0, parent=parent, rot=q)
    box(name + '_top', p + rm @ Vector((0.0, 0.0, h * 0.44)), (w, d, h * 0.14), cover_tile, 0.0, parent=parent, rot=q)
    box(name + '_spine', p + rm @ Vector((-w * 0.47, 0.0, 0.0)), (w * 0.08, d, h), cover_tile, 0.002, parent=parent, rot=q)


def leaf(name, a, b, width, tile=11, parent=None, arch=0.18):
    a, b = Vector(a), Vector(b)
    d = b - a
    if d.length < 1e-5:
        return None
    side = d.cross(Vector((0, 0, 1)))
    if side.length < 0.001:
        side = d.cross(Vector((0, 1, 0)))
    side.normalize()
    up = side.cross(d).normalized()
    if up.z < 0:
        up = -up
    mid = a + d * 0.48 + up * (width * arch)
    verts = [
        a,
        a + d * 0.24 + side * (width * 0.56) + up * (width * 0.06),
        mid + side * (width * 0.46),
        b,
        mid - side * (width * 0.46),
        a + d * 0.24 - side * (width * 0.56) + up * (width * 0.06),
        mid + up * (width * 0.18),
    ]
    uvs = [
        (0.5, 0.0), (0.95, 0.28), (0.88, 0.58), (0.5, 1.0),
        (0.12, 0.58), (0.05, 0.28), (0.5, 0.52),
    ]
    front = [(0, 1, 6), (1, 2, 6), (2, 3, 6), (3, 4, 6), (4, 5, 6), (5, 0, 6)]
    return mesh(name, verts, front + [tuple(reversed(f)) for f in front], tile, smooth=True, parent=parent, custom_uvs=uvs)


def bonsai_cloud_pad(name, center, rx, ry, rz, tile=11, count=18, seed=0, parent=None):
    """Dense tiered bonsai cloud-foliage pad made of layered arched leaf sprays."""
    c = Vector(center)
    verts, faces, uvs = [], [], []
    rng = np.random.default_rng(seed)
    for k in range(count):
        ang = k * 2.39996 + rng.uniform(-0.18, 0.18)
        tier = (k / float(max(count - 1, 1)))
        rad_frac = 0.22 + 0.68 * math.sqrt(tier)
        # Dome profile: upper center leaves slightly higher, outer skirts gently drooping.
        lz = (1.0 - rad_frac * rad_frac) * rz - 0.15 * rz + rng.uniform(-0.012, 0.012)
        root = c + Vector((math.cos(ang) * rx * rad_frac * 0.55, math.sin(ang) * ry * rad_frac * 0.55, lz))
        out_dir = Vector((math.cos(ang) * rx, math.sin(ang) * ry, (0.35 - 0.55 * rad_frac) * rz))
        if out_dir.length < 1e-4:
            out_dir = Vector((1, 0, 0.2))
        leaf_len = (0.075 + 0.045 * (1.0 - 0.35 * tier)) * (rx / 0.14)
        tip = root + out_dir.normalized() * leaf_len
        side = Vector((-math.sin(ang), math.cos(ang), 0.0))
        w = leaf_len * 0.44
        mid = root.lerp(tip, 0.48) + Vector((0, 0, w * 0.22))
        base = len(verts)
        verts.extend([
            root,
            root.lerp(tip, 0.26) + side * (w * 0.55) + Vector((0, 0, w * 0.06)),
            mid + side * (w * 0.45),
            tip,
            mid - side * (w * 0.45),
            root.lerp(tip, 0.26) - side * (w * 0.55) + Vector((0, 0, w * 0.06)),
            mid + Vector((0, 0, w * 0.16)),
        ])
        uvs.extend([
            (0.5, 0.0), (0.94, 0.28), (0.86, 0.58), (0.5, 1.0),
            (0.14, 0.58), (0.06, 0.28), (0.5, 0.52),
        ])
        for f in ((0, 1, 6), (1, 2, 6), (2, 3, 6), (3, 4, 6), (4, 5, 6), (5, 0, 6)):
            tri = (base + f[0], base + f[1], base + f[2])
            faces.append(tri)
            faces.append((tri[0], tri[2], tri[1]))
    mesh(name, verts, faces, tile, smooth=True, parent=parent, custom_uvs=uvs)


# ---------------------------------------------------------------------------
# 1. SEAT (0: Ming Horseshoe, 1: Windsor, 2: Bauhaus Cantilever)
# ---------------------------------------------------------------------------

def make_seat(v):
    prop('seat', v)
    if v == 0:
        # Splayed rosewood legs with brass foot sabots grounded cleanly at z=0.
        for i, (x, y) in enumerate(((-0.29, -0.255), (0.29, -0.255), (-0.29, 0.255), (0.29, 0.255))):
            beam(f'Splayed_horsehoof_leg_{i}', (x * 1.07, y * 1.07, 0.014), (x, y, 0.435), 0.052, 0.050, 0)
            box(f'Brass_foot_sabot_{i}', (x * 1.07, y * 1.07, 0.018), (0.062, 0.060, 0.036), 6, 0.005)
        # Stepped Ming budigao mortised stretchers (front low, sides mid, rear high).
        beam('Front_low_stretcher', (-0.30, -0.265, 0.145), (0.30, -0.265, 0.145), 0.032, 0.028, 0)
        for s_i, x in enumerate((-0.30, 0.30)):
            beam(f'Side_mid_stretcher_{s_i}', (x, -0.26, 0.198), (x, 0.26, 0.198), 0.030, 0.028, 0)
        beam('Rear_high_stretcher', (-0.30, 0.26, 0.245), (0.30, 0.26, 0.245), 0.030, 0.028, 0)
        # Beaded seat apron beneath mitered seat frame.
        box('Front_carved_apron', (0.0, -0.275, 0.375), (0.58, 0.028, 0.052), 0, 0.005)
        for s_i, x in enumerate((-0.305, 0.305)):
            box(f'Side_carved_apron_{s_i}', (x, 0.0, 0.375), (0.028, 0.52, 0.052), 0, 0.005)
        # Mitered rosewood seat frame & plump sculpted jade-silk cushion.
        box('Framed_seat', (0.0, 0.0, 0.436), (0.74, 0.66, 0.072), 0, 0.011)
        pillow('Spring_woven_cushion', (0.0, -0.015, 0.506), (0.61, 0.54, 0.088), 3, seg_u=14, seg_v=10)
        # Continuous smooth parallel-transport horseshoe crest + swept out-turned arms (ZERO twist!).
        crest_ctrl = [
            (-0.382, -0.355, 0.716),
            (-0.355, -0.245, 0.742),
            (-0.352, -0.040, 0.788),
            (-0.335, 0.185, 0.842),
            (-0.240, 0.298, 0.888),
            (-0.115, 0.336, 0.910),
            (0.000, 0.346, 0.916),
            (0.115, 0.336, 0.910),
            (0.240, 0.298, 0.888),
            (0.335, 0.185, 0.842),
            (0.352, -0.040, 0.788),
            (0.355, -0.245, 0.742),
            (0.382, -0.355, 0.716),
        ]
        crest_radii = [0.029, 0.025, 0.026, 0.028, 0.030, 0.032, 0.033, 0.032, 0.030, 0.028, 0.026, 0.025, 0.029]
        tube('Continuous_horseshoe_crest', crest_ctrl, crest_radii, tile=0, seg=12, subdiv=4)
        # Cleanly joined curved front goose-neck posts, mid arm spindles, and rear stiles (terminate inside rail).
        for s_i, s in enumerate((-1.0, 1.0)):
            tube(
                f'Arm_front_gooseneck_{s_i}',
                [(s * 0.305, -0.245, 0.455), (s * 0.328, -0.245, 0.600), (s * 0.354, -0.245, 0.735)],
                [0.022, 0.019, 0.020], tile=0, seg=10, subdiv=3,
            )
            tube(
                f'Arm_mid_spindle_{s_i}',
                [(s * 0.312, 0.010, 0.455), (s * 0.335, 0.005, 0.620), (s * 0.351, -0.015, 0.785)],
                [0.018, 0.015, 0.016], tile=0, seg=8, subdiv=3,
            )
            tube(
                f'Back_stile_support_{s_i}',
                [(s * 0.292, 0.248, 0.455), (s * 0.314, 0.236, 0.660), (s * 0.332, 0.195, 0.836)],
                [0.024, 0.021, 0.022], tile=0, seg=10, subdiv=3,
            )
        # Authentic S-curved Ming center splat rising smoothly from seat into crest underside.
        splat_profile = [
            (0.240, 0.460, 0.088),
            (0.268, 0.560, 0.095),
            (0.292, 0.680, 0.098),
            (0.316, 0.800, 0.088),
            (0.338, 0.905, 0.076),
        ]
        s_verts, s_faces = [], []
        th = 0.014
        for y, z, hw in splat_profile:
            s_verts.extend([(-hw, y - th, z), (hw, y - th, z), (hw, y + th, z), (-hw, y + th, z)])
        for j in range(len(splat_profile) - 1):
            a = j * 4
            b = (j + 1) * 4
            for k in range(4):
                kn = (k + 1) % 4
                s_faces.append((a + k, a + kn, b + kn, b + k))
        s_faces.append((0, 3, 2, 1))
        s_faces.append((len(s_verts) - 4, len(s_verts) - 3, len(s_verts) - 2, len(s_verts) - 1))
        mesh('Curved_center_splat', s_verts, s_faces, tile=0, bevel=0.005)
        # Carved brass ruyi cloud medallion inlay flush on splat front.
        box('Splat_brass_inlay', (0.0, 0.278, 0.700), (0.085, 0.016, 0.145), 6, 0.006, rot=Matrix.Rotation(math.radians(-11), 3, 'X').to_quaternion())

    elif v == 1:
        for i, (x, y) in enumerate(((-0.28, -0.25), (0.28, -0.25), (-0.26, 0.24), (0.26, 0.24))):
            turned_leg(f'Turned_splayed_leg_{i}', (x, y, 0.0), 0.435, 1, 0.038)
        slab('Sculpted_Windsor_seat', rounded_outline(0.75, 0.68, 0.18, 6), 0.408, 0.074, 1, 0.012)
        pillow('Wine_velvet_seat', (0.0, -0.025, 0.512), (0.60, 0.53, 0.078), 4, seg_u=14, seg_v=10)
        for i, x in enumerate(np.linspace(-0.25, 0.25, 7)):
            z = 0.90 + 0.185 * (1.0 - (x / 0.32) ** 2)
            tube(f'Fan_spindle_{i}', [(x * 0.78, 0.235, 0.475), (x * 0.90, 0.262, 0.72), (x, 0.285, z)], [0.012, 0.011, 0.009], tile=1, seg=8, subdiv=2)
        hoop = [
            (-0.335, 0.245, 0.715), (-0.325, 0.275, 0.905), (-0.225, 0.290, 1.035),
            (0.0, 0.295, 1.095), (0.225, 0.290, 1.035), (0.325, 0.275, 0.905), (0.335, 0.245, 0.715),
        ]
        tube('Arched_Windsor_crest', hoop, 0.029, tile=1, seg=12, subdiv=4)
        for s_i, s in enumerate((-1.0, 1.0)):
            tube(
                f'Swept_Windsor_arm_{s_i}',
                [(s * 0.34, -0.28, 0.69), (s * 0.335, -0.10, 0.715), (s * 0.33, 0.12, 0.73), (s * 0.31, 0.255, 0.815)],
                [0.025, 0.022, 0.022, 0.024], tile=1, seg=10, subdiv=3,
            )
            turned_leg(f'Arm_turned_support_{s_i}', (s * 0.315, -0.195, 0.475), 0.235, 1, 0.021)
        beam('H_stretcher', (-0.27, 0.0, 0.18), (0.27, 0.0, 0.18), 0.024, tile=1)
        for s_i, x in enumerate((-0.27, 0.27)):
            beam(f'Long_stretcher_{s_i}', (x, -0.245, 0.18), (x, 0.235, 0.18), 0.025, tile=1)

    else:
        # Crisp Bauhaus cantilever sled runners with true circular-arc 90-degree bends (zero wiggle!).
        for s_i, x in enumerate((-0.37, 0.37)):
            r_bend = 0.042
            runner = [(x, 0.38, 0.022), (x, -0.35 + r_bend, 0.022)]
            # Bottom-front 90-deg bend: center (-0.35 + r, 0.022 + r), angle -pi/2 -> pi
            for a in np.linspace(-math.pi * 0.5, -math.pi, 5):
                runner.append((x, -0.35 + r_bend + r_bend * math.cos(a), 0.022 + r_bend + r_bend * math.sin(a)))
            # Straight front vertical rising to top-front 90-deg bend:
            for a in np.linspace(math.pi, math.pi * 0.5, 5):
                runner.append((x, -0.35 + r_bend + r_bend * math.cos(a), 0.392 - r_bend + r_bend * math.sin(a)))
            runner.extend([(x, 0.25, 0.408), (x, 0.31, 0.435), (x, 0.39, 0.84)])
            tube(f'Cantilever_continuous_runner_{s_i}', runner, 0.021, tile=14, seg=10, subdiv=1)
            box(f'Rubber_contact_pad_{s_i}', (x, 0.02, 0.010), (0.054, 0.56, 0.020), 14, 0.005)
            # Crisp Bauhaus curved steel armrest brackets joining front & rear frame cleanly.
            arm_b = [(x, -0.25, 0.405), (x, -0.27, 0.620), (x, -0.24, 0.645), (x, 0.24, 0.645), (x, 0.28, 0.620), (x, 0.31, 0.435)]
            tube(f'Arm_steel_loop_{s_i}', arm_b, 0.015, tile=14, seg=8, subdiv=1)
            box(f'Ash_armrest_{s_i}', (x, -0.02, 0.658), (0.068, 0.54, 0.036), 2, 0.010)
        box('Tilted_ash_seat_shell', (0.0, 0.0, 0.406), (0.80, 0.74, 0.052), 2, 0.012)
        # Tailored modern Bauhaus architectural wool bolsters (crisp soft bevel, NO football oval!).
        box('Indigo_seat_bolster', (0.0, -0.02, 0.486), (0.71, 0.65, 0.112), 5, 0.036, soft=True)
        q = Matrix.Rotation(math.radians(-12), 3, 'X').to_quaternion()
        box('Reclined_ash_back', (0.0, 0.345, 0.725), (0.80, 0.056, 0.53), 2, 0.012, rot=q)
        box('Reclined_indigo_back', (0.0, 0.280, 0.735), (0.71, 0.112, 0.46), 5, 0.036, rot=q, soft=True)


# ---------------------------------------------------------------------------
# 2. DESK (with grounded scholar / heritage / modern tabletop details)
# ---------------------------------------------------------------------------

def make_desk(v):
    prop('desk', v)
    if v == 0:
        # Traditional Ming mitered floating-panel top (z_top = 0.782).
        z_top = 0.782
        box('Mitered_top_frame_front', (0.0, -0.350, 0.754), (1.58, 0.095, 0.056), 0, 0.008)
        box('Mitered_top_frame_back', (0.0, 0.350, 0.754), (1.58, 0.095, 0.056), 0, 0.008)
        box('Mitered_top_frame_left', (-0.742, 0.0, 0.754), (0.096, 0.608, 0.056), 0, 0.008)
        box('Mitered_top_frame_right', (0.742, 0.0, 0.754), (0.096, 0.608, 0.056), 0, 0.008)
        box('Floating_rosewood_panel', (0.0, 0.0, 0.752), (1.388, 0.604, 0.052), 0, 0.004)
        box('Brass_writing_edge', (0.0, -0.402, 0.752), (1.54, 0.014, 0.016), 6, 0.003)
        for s_i, x in enumerate((-0.60, 0.60)):
            for y_i, y in enumerate((-0.25, 0.25)):
                beam(f'Trestle_upright_{s_i}_{y_i}', (x, y, 0.015), (x * 0.95, y, 0.728), 0.068, 0.060, 0)
                box(f'Horsehoof_contact_{s_i}_{y_i}', (x, y, 0.024), (0.104, 0.096, 0.048), 0, 0.009)
            beam(f'Trestle_low_cross_{s_i}', (x, -0.25, 0.175), (x, 0.25, 0.175), 0.044, 0.036, 0)
            beam(f'Trestle_upper_cross_{s_i}', (x * 0.96, -0.25, 0.625), (x * 0.96, 0.25, 0.625), 0.040, 0.032, 0)
            front_panel(f'Cloud_corner_{s_i}', [(x - 0.11, 0.725), (x + 0.11, 0.725), (x + 0.08, 0.61), (x, 0.64), (x - 0.08, 0.61)], -0.31, 0.036, 0, 0.005)
        front_panel('Scalloped_cloud_apron', [(-0.68, 0.726), (0.68, 0.726), (0.68, 0.625), (0.50, 0.658), (0.38, 0.665), (0.30, 0.630), (0.18, 0.650), (-0.18, 0.650), (-0.30, 0.630), (-0.38, 0.665), (-0.50, 0.658), (-0.68, 0.625)], -0.32, 0.042, 0, 0.006)
        beam('Long_low_stretcher', (-0.60, 0.23, 0.22), (0.60, 0.23, 0.22), 0.040, 0.034, 0)

        # Grounded Ming Scholar Tabletop Details (all resting cleanly on z_top = 0.782).
        # 1. Partially unrolled calligraphy scroll with wooden rollers & brass paperweight.
        box('Calligraphy_scroll_paper', (-0.18, -0.02, z_top + 0.003), (0.66, 0.34, 0.006), 13, 0.001)
        box('Calligraphy_scroll_border', (-0.18, -0.02, z_top + 0.0015), (0.72, 0.39, 0.003), 3, 0.001)
        for r_i, rx in enumerate((-0.54, 0.19)):
            tube(f'Scroll_roller_{r_i}', [(rx, -0.225, z_top + 0.016), (rx, 0.185, z_top + 0.016)], 0.016 if r_i == 0 else 0.022, tile=0, seg=12)
            for e_i, ey in enumerate((-0.235, 0.195)):
                lathe(f'Scroll_jade_cap_{r_i}_{e_i}', [(0.012, 0.0), (0.015, 0.015), (0.011, 0.025)], (rx, ey, z_top + 0.006), tile=8, seg=10)
        box('Brass_scroll_weight', (-0.42, 0.08, z_top + 0.012), (0.032, 0.19, 0.014), 6, 0.003)
        # 2. Carved dark stone inkstone (yantai) + inkstick.
        box('Carved_inkstone_base', (0.44, -0.08, z_top + 0.012), (0.16, 0.22, 0.024), 15, 0.005)
        box('Inkstone_rim_top', (0.44, -0.15, z_top + 0.025), (0.145, 0.045, 0.008), 14, 0.002)
        box('Inkstone_pool', (0.44, -0.04, z_top + 0.023), (0.115, 0.12, 0.004), 14, 0.001)
        box('Inkstick_bar', (0.47, -0.02, z_top + 0.030), (0.026, 0.11, 0.014), 15, 0.002, rot=0.35)
        # 3. Rosewood calligraphy brush rack (bijia) with 3 suspended brushes.
        for bx in (0.34, 0.62):
            box(f'Brush_rack_foot_{bx:.2f}', (bx, 0.19, z_top + 0.012), (0.040, 0.11, 0.024), 0, 0.004)
            beam(f'Brush_rack_post_{bx:.2f}', (bx, 0.19, z_top + 0.020), (bx, 0.19, z_top + 0.305), 0.018, 0.018, 0, bevel=0.003)
        tube('Brush_rack_crossbar', [(0.30, 0.19, z_top + 0.312), (0.34, 0.19, z_top + 0.298), (0.62, 0.19, z_top + 0.298), (0.66, 0.19, z_top + 0.312)], 0.011, tile=0, seg=8, subdiv=2)
        for bi, bx in enumerate((0.41, 0.48, 0.55)):
            lathe(f'Calligraphy_brush_{bi}', [(0.0015, 0.0), (0.008, 0.035), (0.007, 0.055), (0.006, 0.215), (0.005, 0.23)], (bx, 0.19, z_top + 0.065), tile=13 if bi == 1 else 2, seg=8)

    elif v == 1:
        z_top = 0.785
        box('Molded_walnut_top', (0.0, 0.0, 0.750), (1.60, 0.80, 0.070), 1, 0.012)
        box('Inset_wine_writing_pad', (0.0, -0.02, z_top + 0.004), (0.86, 0.54, 0.010), 4, 0.003)
        for s_i, x in enumerate((-0.56, 0.56)):
            # Full 4 grounded turned feet per pedestal (8 feet total!).
            for fi, (fx, fy) in enumerate(((x - 0.125, -0.225), (x + 0.125, -0.225), (x - 0.125, 0.235), (x + 0.125, 0.235))):
                turned_leg(f'Turned_desk_foot_{s_i}_{fi}', (fx, fy, 0.0), 0.195, 1, 0.038)
            box(f'Pedestal_plinth_{s_i}', (x, 0.005, 0.205), (0.41, 0.66, 0.040), 1, 0.008)
            box(f'Raised_drawer_pedestal_{s_i}', (x, 0.005, 0.470), (0.38, 0.63, 0.490), 1, 0.010)
            for k in range(3):
                z = 0.305 + k * 0.155
                box(f'Recessed_drawer_face_{s_i}_{k}', (x, -0.320, z), (0.31, 0.024, 0.130), 1, 0.006)
                box(f'Brass_drawer_pull_{s_i}_{k}', (x, -0.342, z), (0.105, 0.024, 0.018), 6, 0.004)
            for pi, xx in enumerate((x - 0.178, x + 0.178)):
                box(f'Fluted_corner_pilaster_{s_i}_{pi}', (xx, -0.318, 0.472), (0.026, 0.024, 0.48), 6, 0.004)
        box('Center_pencil_drawer', (0.0, -0.20, 0.668), (0.64, 0.29, 0.102), 1, 0.007)
        box('Pencil_drawer_pull', (0.0, -0.354, 0.668), (0.12, 0.022, 0.016), 6, 0.004)

        # Grounded Heritage Tabletop Details (leather blotter, brass inkwell & quill, stacked books).
        box('Brass_inkwell_tray', (0.58, 0.14, z_top + 0.006), (0.21, 0.14, 0.012), 6, 0.004)
        lathe('Brass_inkwell_pot', [(0.028, 0.0), (0.036, 0.012), (0.036, 0.044), (0.024, 0.056), (0.026, 0.068), (0.012, 0.075)], (0.61, 0.15, z_top + 0.011), tile=6, seg=14)
        tube('Brass_quill_pen', [(0.61, 0.15, z_top + 0.055), (0.67, 0.17, z_top + 0.155), (0.72, 0.19, z_top + 0.235)], [0.003, 0.005, 0.002], tile=13, seg=6, subdiv=2)
        book('Desk_book_0', (-0.57, 0.15, z_top + 0.021), (0.25, 0.18, 0.042), cover_tile=4, rot=0.14)
        book('Desk_book_1', (-0.56, 0.14, z_top + 0.058), (0.22, 0.16, 0.034), cover_tile=5, rot=-0.09)
        book('Desk_book_2', (-0.57, 0.15, z_top + 0.088), (0.19, 0.14, 0.028), cover_tile=3, rot=0.22)

    else:
        z_top = 0.780
        outline = []
        for a in np.linspace(0, TAU, 36, endpoint=False):
            x = 0.81 * math.cos(a)
            y = 0.39 * math.sin(a) + 0.09 * math.cos(a * 2.0)
            outline.append((x, y))
        slab('Kidney_ash_desktop', outline, 0.724, 0.056, 2, 0.010)
        box('Recessed_stone_writing_inset', (-0.06, -0.03, z_top + 0.004), (0.72, 0.38, 0.010), 7, 0.004)
        lathe('Offset_ribbed_pedestal', [(0.205, 0.0), (0.22, 0.024), (0.18, 0.075), (0.18, 0.655), (0.22, 0.726)], (0.48, 0.03, 0.0), 14, 20)
        for i, a in enumerate(np.linspace(0, TAU, 16, endpoint=False)):
            x = 0.48 + 0.186 * math.cos(a)
            y = 0.03 + 0.186 * math.sin(a)
            beam(f'Ash_pedestal_flute_{i}', (x, y, 0.08), (x, y, 0.655), 0.022, tile=2, bevel=0.004)
        beam('Angled_blade_leg', (-0.65, 0.10, 0.015), (-0.52, 0.10, 0.73), 0.078, 0.38, 14, bevel=0.008)
        box('Blade_contact_sole', (-0.65, 0.10, 0.014), (0.11, 0.42, 0.028), 14, 0.005)
        box('Raised_cable_tray', (0.12, 0.35, 0.812), (0.54, 0.095, 0.036), 14, 0.007)
        for bi, x in enumerate((-0.07, 0.31)):
            box(f'Attached_tray_bracket_{bi}', (x, 0.35, 0.784), (0.028, 0.070, 0.052), 14, 0.004)

        # Grounded Modern Tabletop Details (celadon ceramic cup on travertine coaster + monograph book).
        lathe('Travertine_coaster', [(0.058, 0.0), (0.060, 0.008), (0.056, 0.010)], (0.48, -0.09, z_top), tile=7, seg=16)
        lathe('Stoneware_cup', [(0.036, 0.0), (0.044, 0.012), (0.045, 0.088), (0.042, 0.098), (0.035, 0.098), (0.034, 0.025)], (0.48, -0.09, z_top + 0.009), tile=8, seg=16)
        tube('Stoneware_cup_handle', [(0.522, -0.09, z_top + 0.082), (0.556, -0.09, z_top + 0.076), (0.558, -0.09, z_top + 0.040), (0.522, -0.09, z_top + 0.034)], 0.007, tile=8, seg=8, subdiv=2)
        book('Modern_monograph', (-0.54, 0.04, z_top + 0.018), (0.27, 0.21, 0.036), cover_tile=5, rot=-0.16)


# ---------------------------------------------------------------------------
# 3. CABINET (Fixed zero-overlap carcass + outward normals + Toggle door)
# ---------------------------------------------------------------------------

def make_cabinet(v):
    prop('cabinet', v)
    if v == 0:
        w, d, bottom, top = 1.08, 0.50, 0.15, 1.26
        wood = 0
    elif v == 1:
        w, d, bottom, top = 1.16, 0.55, 0.18, 1.66
        wood = 1
    else:
        w, d, bottom, top = 1.36, 0.48, 0.17, 0.97
        wood = 2

    foot4(w - 0.20, d - 0.16, bottom, 14 if v == 2 else wood, turned=(v == 1))

    # Clean non-overlapping joinery: bottom slab -> vertical sides -> inset back -> top slab.
    bot_h = 0.066
    top_h = 0.068
    z_bot_top = bottom + bot_h
    z_top_bot = top - top_h * 0.5
    side_h = z_top_bot - z_bot_top
    side_cz = (z_bot_top + z_top_bot) * 0.5

    plinth_extra = 0.04 if v == 1 else 0.015
    box('Carcass_bottom', (0.0, 0.0, bottom + bot_h * 0.5), (w + plinth_extra, d + plinth_extra * 0.8, bot_h), wood, 0.008)
    for si, x in enumerate((-w / 2.0 + 0.027, w / 2.0 - 0.027)):
        box(f'Carcass_side_{si}', (x, 0.0, side_cz), (0.054, d, side_h), wood, 0.006)
    box('Carcass_back', (0.0, d / 2.0 - 0.024, side_cz), (w - 0.112, 0.044, side_h - 0.004), wood, 0.004)
    box('Molded_top', (0.0, 0.0, top), (w + 0.08, d + 0.055, top_h), 7 if v == 2 else wood, 0.010)

    # Interior shelves cleanly recessed inside the carcass (visible when Toggle door opens).
    shelf_zs = (z_bot_top + 0.30, z_bot_top + 0.64)
    for idx, z in enumerate(shelf_zs):
        if z < z_top_bot - 0.12:
            box(f'Interior_shelf_{idx}', (0.0, 0.012, z), (w - 0.114, d - 0.09, 0.032), wood, 0.004)
    if v == 0:
        # Small celadon tea caddy seated inside on lower shelf!
        lathe('Interior_tea_caddy', [(0.055, 0.0), (0.072, 0.03), (0.074, 0.11), (0.050, 0.14), (0.052, 0.155), (0.024, 0.17)], (-0.18, 0.02, z_bot_top + 0.316), tile=8, seg=14)

    # Left hinged Toggle door + right fixed door cleanly spanning [z_bot_top + 0.006, z_top_bot - 0.006].
    hinge = (-w / 2.0 + 0.060, -d / 2.0 - 0.010, z_bot_top)
    t = toggle(hinge, 'Y', -1.18)
    doorw = (w - 0.145) * 0.5
    dh = side_h - 0.014
    doorx = hinge[0] + doorw * 0.5
    doorz = z_bot_top + 0.007 + dh * 0.5
    box('Left_hinged_door', (doorx, -d / 2.0 - 0.018, doorz), (doorw, 0.046, dh), wood, 0.007, t)
    rx = w * 0.25 - 0.022
    box('Right_fixed_door', (rx, -d / 2.0 - 0.016, doorz), (doorw, 0.044, dh), wood, 0.007)

    for moving, x in ((True, doorx), (False, rx)):
        parent = t if moving else CURRENT
        if v == 0:
            box('Recessed_lacquer_field', (x, -d / 2.0 - 0.044, doorz), (doorw - 0.085, 0.014, dh - 0.13), 3, 0.005, parent)
            for zz in (doorz - dh * 0.29, doorz + dh * 0.29):
                box('Door_horizontal_rail', (x, -d / 2.0 - 0.054, zz), (doorw - 0.055, 0.020, 0.030), wood, 0.004, parent)
            ring('Round_brass_escutcheon', (x + (0.12 if moving else -0.12), -d / 2.0 - 0.060, doorz), 0.048, 0.007, 6, 'XZ', parent, 16)
        elif v == 1:
            for pi, (zz, hh) in enumerate(((doorz - dh * 0.24, dh * 0.37), (doorz + dh * 0.25, dh * 0.39))):
                box(f'Raised_door_panel_{pi}', (x, -d / 2.0 - 0.046, zz), (doorw - 0.082, 0.026, hh), wood, 0.008, parent)
                box(f'Panel_damask_boss_{pi}', (x, -d / 2.0 - 0.064, zz), (doorw - 0.132, 0.014, hh - 0.065), 4, 0.004, parent)
        else:
            for i in range(8):
                xx = x - doorw * 0.5 + 0.036 + i * (doorw - 0.072) / 7.0
                box(f'Rounded_tambour_flute_{i}', (xx, -d / 2.0 - 0.048, doorz), (0.030, 0.026, dh - 0.055), 2, 0.008, parent)
        knobx = x + doorw * 0.32 if moving else x - doorw * 0.32
        beam('Door_brass_handle', (knobx, -d / 2.0 - 0.088, doorz - 0.046), (knobx, -d / 2.0 - 0.088, doorz + 0.046), 0.018, tile=6, parent=parent, bevel=0.004)

    for hi, z in enumerate((z_bot_top + 0.14, z_top_bot - 0.20)):
        lathe(f'Visible_brass_hinge_{hi}', [(0.013, 0.0), (0.017, 0.01), (0.017, 0.068), (0.013, 0.078)], (hinge[0], hinge[1] - 0.024, z), 6, 12)

    if v == 1:
        # Full-depth sculpted arched armoire pediment crown (no hollow front-only slab!).
        crown_z0 = top + top_h * 0.5 - 0.004
        crown = [
            (-w * 0.52, crown_z0), (-w * 0.52, crown_z0 + 0.075),
            (-w * 0.38, crown_z0 + 0.165), (-w * 0.18, crown_z0 + 0.230),
            (0.0, crown_z0 + 0.260),
            (w * 0.18, crown_z0 + 0.230), (w * 0.38, crown_z0 + 0.165),
            (w * 0.52, crown_z0 + 0.075), (w * 0.52, crown_z0),
        ]
        front_panel('Shaped_armoire_crown', crown, -d * 0.5 - 0.022, d + 0.032, 1, 0.010)
        tube('Crown_brass_bead', [(x, -d * 0.5 - 0.030, z - 0.022) for x, z in crown[1:-1]], 0.009, 6, 8, subdiv=3)
        lathe('Crown_center_finial', [(0.030, 0.0), (0.038, 0.028), (0.024, 0.068), (0.032, 0.095), (0.010, 0.125)], (0.0, -d * 0.5 + 0.02, crown_z0 + 0.248), 6, 14)
    elif v == 0:
        for xi, x in enumerate((-w / 2.0 + 0.048, w / 2.0 - 0.048)):
            for zi, z in enumerate((z_bot_top + 0.08, z_top_bot - 0.08)):
                box(f'Engraved_corner_strap_{xi}_{zi}', (x, -d / 2.0 - 0.034, z), (0.068, 0.014, 0.095), 6, 0.003)


# ---------------------------------------------------------------------------
# 4. BED (Mortised grounded frames, plump sculpted pillows, draped quilts)
# ---------------------------------------------------------------------------

def make_bed(v):
    prop('bed', v)
    w = 1.72 if v == 0 else 1.82
    d = 2.15
    wood = (0, 1, 2)[v]
    quilt_tile = (3, 4, 5)[v]

    if v == 0:
        # Corner legs rising seamlessly into mortised head & foot posts (ZERO air gaps!).
        for i, (x, y, ph) in enumerate((
            (-w / 2 + 0.05, -d / 2 + 0.05, 0.68), (w / 2 - 0.05, -d / 2 + 0.05, 0.68),
            (-w / 2 + 0.05, d / 2 - 0.05, 1.12), (w / 2 - 0.05, d / 2 - 0.05, 1.12),
        )):
            box(f'Corner_post_{i}', (x, y, ph * 0.5), (0.088, 0.088, ph), 0, 0.009)
            box(f'Leg_brass_sabot_{i}', (x, y, 0.018), (0.094, 0.094, 0.036), 6, 0.004)
        box('Raised_timber_bed_rail', (0.0, 0.0, 0.30), (w - 0.04, d - 0.04, 0.145), 0, 0.010)
        # Headboard & footboard cleanly seated from z=0.36 right into bed rail & corner posts.
        box('Daybed_head_frame', (0.0, d / 2 - 0.05, 0.72), (w - 0.12, 0.065, 0.72), 0, 0.009)
        box('Head_jade_inset', (0.0, d / 2 - 0.084, 0.80), (w - 0.26, 0.018, 0.42), 3, 0.005)
        for fi, x in enumerate((-w / 2 + 0.05, w / 2 - 0.05)):
            lathe(f'Tall_head_finial_{fi}', [(0.036, 0.0), (0.048, 0.032), (0.038, 0.068), (0.018, 0.10)], (x, d / 2 - 0.05, 1.115), 6, 14)
        box('Low_foot_rail', (0.0, -d / 2 + 0.05, 0.50), (w - 0.12, 0.060, 0.28), 0, 0.008)
        box('Foot_fret_inset', (0.0, -d / 2 + 0.018, 0.53), (w - 0.26, 0.016, 0.15), 3, 0.004)
        # Mortised side gallery rails running continuously from foot posts to head posts!
        for si, x in enumerate((-w / 2 + 0.05, w / 2 - 0.05)):
            beam(f'Open_daybed_side_rail_{si}', (x, -d / 2 + 0.05, 0.65), (x, d / 2 - 0.05, 0.65), 0.038, 0.038, 0)
            for yi, y in enumerate((-0.68, -0.22, 0.24, 0.68)):
                beam(f'Side_rail_spindle_{si}_{yi}', (x, y, 0.36), (x, y, 0.65), 0.024, 0.024, 0)

    elif v == 1:
        # Four full-height turned walnut columns from floor z=0 through bed rail up to tester!
        for i, (x, y) in enumerate((
            (-w / 2 + 0.06, -1.01), (w / 2 - 0.06, -1.01),
            (-w / 2 + 0.06, 1.01), (w / 2 - 0.06, 1.01),
        )):
            lathe(
                f'Turned_tester_post_{i}',
                [
                    (0.042, 0.0), (0.054, 0.025), (0.056, 0.08), (0.040, 0.15),
                    (0.048, 0.24), (0.052, 0.38), (0.038, 0.48), (0.035, 1.65),
                    (0.054, 1.74), (0.040, 1.80), (0.040, 1.94), (0.058, 1.99),
                    (0.034, 2.06), (0.012, 2.10),
                ],
                (x, y, 0.0), 1, 14,
            )
        box('Raised_timber_bed_rail', (0.0, 0.0, 0.30), (w - 0.04, d - 0.06, 0.15), 1, 0.010)
        for yi, y in enumerate((-1.01, 1.01)):
            beam(f'Overhead_tester_cross_{yi}', (-w / 2 + 0.06, y, 1.98), (w / 2 - 0.06, y, 1.98), 0.052, 0.058, 1)
        for xi, x in enumerate((-w / 2 + 0.06, w / 2 - 0.06)):
            beam(f'Overhead_tester_side_{xi}', (x, -1.01, 1.98), (x, 1.01, 1.98), 0.050, 0.055, 1)
        front_panel(
            'Shaped_heritage_headboard',
            [(-0.82, 0.34), (0.82, 0.34), (0.82, 0.96), (0.55, 1.09), (0.24, 1.15), (0.0, 1.24), (-0.24, 1.15), (-0.55, 1.09), (-0.82, 0.96)],
            0.975, 0.068, 1, 0.011,
        )
        box('Wine_headboard_field', (0.0, 0.952, 0.78), (1.34, 0.044, 0.56), 4, 0.018)
        box('Molded_foot_board', (0.0, -1.01, 0.52), (w - 0.14, 0.072, 0.38), 1, 0.011)

    else:
        # Recessed shadow plinth + stepped pale ash platform deck + bedside ledge.
        box('Recessed_plinth_base', (0.0, 0.0, 0.085), (w - 0.24, d - 0.24, 0.17), 14, 0.008)
        box('Stepped_platform_edge', (0.0, 0.0, 0.215), (w + 0.12, d + 0.12, 0.090), 2, 0.014)
        box('Raised_timber_bed_rail', (0.0, 0.0, 0.295), (w, d, 0.11), 2, 0.010)
        box('Broad_indigo_headboard', (0.0, 1.055, 0.675), (w + 0.10, 0.115, 0.84), 5, 0.032)
        box('Ash_headboard_trim', (0.0, 1.125, 0.680), (w + 0.20, 0.048, 0.91), 2, 0.012)
        box('Headboard_center_seam', (0.0, 0.992, 0.75), (0.014, 0.012, 0.54), 7, 0.003)
        box('Offset_bedside_ledge', (1.03, 0.64, 0.32), (0.34, 0.58, 0.062), 2, 0.012)
        # Small ceramic bedside cup + book seated on the ledge.
        book('Bedside_book', (1.04, 0.52, 0.365), (0.20, 0.15, 0.028), cover_tile=7, rot=0.12)
        lathe('Bedside_cup', [(0.028, 0.0), (0.036, 0.015), (0.036, 0.075), (0.032, 0.082), (0.026, 0.080)], (1.04, 0.76, 0.351), tile=10, seg=14)

    # Mattress + sculpted draped quilt with turn-down cuff + plump leaning pillows (all 3 styles!).
    mat_w = w - 0.16
    mat_d = d - 0.16
    box('Bound_mattress', (0.0, -0.01, 0.435), (mat_w, mat_d, 0.175), 7, 0.036, soft=True)
    z_mat_top = 0.520
    cuff = (13, 7, 7)[v]
    y_foot_drape = -mat_d * 0.515 if v == 2 else -mat_d * 0.485
    quilt_drape('Seasonal_quilt', 0.0, y_foot_drape, 0.34, z_mat_top, mat_w + 0.04, drape_drop=0.105 if v == 2 else 0.095, thickness=0.046, tile=quilt_tile, cuff_tile=cuff)

    # Plump gently tilted back pillows + accent front bolster.
    tilt = Matrix.Rotation(math.radians(18), 3, 'X').to_quaternion()
    for i, x in enumerate((-0.38, 0.38)):
        pillow(f'Sculpted_pillow_{i}', (x, 0.72, z_mat_top + 0.095), (0.64, 0.42, 0.165), 13 if v == 0 else cuff, rot=tilt, seg_u=10, seg_v=8)
    pillow('Accent_lumbar_bolster', (0.0, 0.53, z_mat_top + 0.072), (0.76, 0.24, 0.135), quilt_tile, rot=Matrix.Rotation(math.radians(8), 3, 'X').to_quaternion(), seg_u=10, seg_v=7)


# ---------------------------------------------------------------------------
# 5. LANTERN (GlowShade with Estate_GlowSilk)
# ---------------------------------------------------------------------------

def make_lantern(v):
    prop('lantern', v)
    if v == 0:
        foot4(0.30, 0.30, 0.095, 0)
        box('Andon_molded_base', (0.0, 0.0, 0.120), (0.46, 0.46, 0.062), 0, 0.010)
        box('Glowing_paper_diffuser', (0.0, 0.0, 0.420), (0.340, 0.340, 0.51), 13, 0.008, glow=True)
        for xi, x in enumerate((-0.19, 0.19)):
            for yi, y in enumerate((-0.19, 0.19)):
                beam(f'Square_cage_corner_{xi}_{yi}', (x, y, 0.14), (x, y, 0.70), 0.026, tile=0)
        for zi, z in enumerate((0.24, 0.45, 0.68)):
            for yi, y in enumerate((-0.192, 0.192)):
                beam(f'Horizontal_glazing_bar_{zi}_{yi}', (-0.19, y, z), (0.19, y, z), 0.015, tile=0)
            for xi, x in enumerate((-0.192, 0.192)):
                beam(f'Side_glazing_bar_{zi}_{xi}', (x, -0.19, z), (x, 0.19, z), 0.015, tile=0)
        for xi, x in enumerate((-0.065, 0.065)):
            beam(f'Fine_front_lattice_{xi}', (x, -0.194, 0.15), (x, -0.194, 0.68), 0.011, tile=0, bevel=0.002)
            beam(f'Fine_back_lattice_{xi}', (x, 0.194, 0.15), (x, 0.194, 0.68), 0.011, tile=0, bevel=0.002)
        box('Andon_cap_lower', (0.0, 0.0, 0.715), (0.45, 0.45, 0.036), 0, 0.007)
        box('Andon_cap', (0.0, 0.0, 0.745), (0.50, 0.50, 0.036), 0, 0.008)
        lathe('Cap_turned_finial', [(0.055, 0.0), (0.044, 0.024), (0.032, 0.050), (0.014, 0.075)], (0.0, 0.0, 0.762), 6, 16)
    elif v == 1:
        lathe('Coach_stepped_foot', [(0.17, 0.0), (0.195, 0.025), (0.19, 0.058), (0.12, 0.095), (0.105, 0.16), (0.165, 0.205)], tile=14, seg=18)
        lathe('Hexagonal_glowing_glazing', [(0.18, 0.21), (0.205, 0.25), (0.205, 0.67), (0.18, 0.70)], tile=13, seg=6, glow=True)
        for i, a in enumerate(np.linspace(0, TAU, 6, endpoint=False)):
            x, y = 0.212 * math.cos(a), 0.212 * math.sin(a)
            beam(f'Coach_corner_mullion_{i}', (x, y, 0.215), (x, y, 0.71), 0.020, tile=6, bevel=0.004)
        lathe('Pitched_copper_roof', [(0.26, 0.70), (0.255, 0.735), (0.18, 0.79), (0.08, 0.875), (0.035, 0.915)], tile=6, seg=6)
        ring('Carry_loop', (0.0, 0.0, 0.968), 0.068, 0.011, 14, 'XZ', seg=18)
        ring('Glazing_lower_bead', (0.0, 0.0, 0.242), 0.208, 0.010, 6, seg=18)
        ring('Glazing_upper_bead', (0.0, 0.0, 0.672), 0.208, 0.010, 6, seg=18)
    else:
        lathe('Modern_weighted_foot', [(0.19, 0.0), (0.21, 0.018), (0.21, 0.052), (0.18, 0.078)], tile=14, seg=24)
        lathe('Ribbed_Glow_diffuser', [(0.115, 0.085), (0.14, 0.115), (0.14, 0.465), (0.115, 0.495)], tile=13, seg=24, glow=True)
        for i, a in enumerate(np.linspace(0, TAU, 16, endpoint=False)):
            x, y = 0.145 * math.cos(a), 0.145 * math.sin(a)
            beam(f'Diffuser_metal_rib_{i}', (x, y, 0.12), (x, y, 0.46), 0.007, tile=14, bevel=0.001)
        pts = [(-0.185, 0.0, 0.055), (-0.185, 0.0, 0.48), (-0.16, 0.0, 0.59), (-0.085, 0.0, 0.65), (0.0, 0.0, 0.668), (0.085, 0.0, 0.65), (0.16, 0.0, 0.59), (0.185, 0.0, 0.48), (0.185, 0.0, 0.055)]
        tube('Arched_portable_handle', pts, 0.017, tile=2, seg=10, subdiv=3)
        lathe('Recessed_push_switch', [(0.024, 0.0), (0.026, 0.010), (0.024, 0.017)], (0.12, -0.10, 0.068), 6, 14)


# ---------------------------------------------------------------------------
# 6. VASE (Smooth cylindrical UVs, refined curves, ZERO lumpy ribs or spots!)
# ---------------------------------------------------------------------------

def make_vase(v):
    prop('vase', v)
    if v == 0:
        prof = [
            (0.095, 0.0), (0.122, 0.012), (0.126, 0.036), (0.118, 0.058),
            (0.155, 0.13), (0.195, 0.24), (0.214, 0.36), (0.205, 0.46),
            (0.172, 0.54), (0.112, 0.595), (0.068, 0.625), (0.066, 0.675),
            (0.088, 0.695), (0.088, 0.714), (0.066, 0.722), (0.055, 0.700), (0.054, 0.655),
        ]
        lathe('Celadon_meiping_body', prof, tile=8, seg=32)
        ring('Meiping_incised_shoulder', (0.0, 0.0, 0.50), 0.192, 0.005, 6, seg=32)
        ring('Celadon_foot_ring', (0.0, 0.0, 0.026), 0.123, 0.007, 8, seg=28)
    elif v == 1:
        prof = [
            (0.108, 0.0), (0.145, 0.018), (0.142, 0.048), (0.084, 0.092),
            (0.075, 0.145), (0.148, 0.215), (0.208, 0.32), (0.220, 0.415),
            (0.188, 0.515), (0.118, 0.585), (0.078, 0.615), (0.078, 0.700),
            (0.106, 0.718), (0.108, 0.742), (0.078, 0.750), (0.064, 0.730), (0.062, 0.680),
        ]
        lathe('Amphora_turned_body', prof, tile=9, seg=32)
        for s_i, s in enumerate((-1.0, 1.0)):
            h_pts = [
                (s * 0.080, 0.0, 0.676), (s * 0.155, 0.0, 0.692), (s * 0.235, 0.0, 0.648),
                (s * 0.276, 0.0, 0.545), (s * 0.262, 0.0, 0.435), (s * 0.205, 0.0, 0.380),
            ]
            tube(f'Swept_amphora_handle_{s_i}', h_pts, [0.024, 0.021, 0.020, 0.020, 0.022, 0.026], tile=9, seg=12, subdiv=4)
        for zi, (z, r) in enumerate(((0.210, 0.146), (0.515, 0.189), (0.704, 0.084))):
            ring(f'Incised_amphora_band_{zi}', (0.0, 0.0, z), r, 0.006, 6, seg=32)
    else:
        lathe('Stoneware_weighted_foot', [(0.14, 0.0), (0.185, 0.018), (0.192, 0.055), (0.175, 0.095), (0.115, 0.115)], tile=7, seg=28, squash=(1.20, 0.74))
        pts = [
            (0.020 + 0.165 * math.cos(a) + 0.028 * math.sin(a * 2.0), 0.0, 0.355 + 0.245 * math.sin(a))
            for a in np.linspace(0, TAU, 44, endpoint=False)
        ]
        tube('Asymmetric_open_stoneware_loop', pts, 0.068, tile=10, seg=16, closed=True)
        lathe('Offset_vase_mouth', [(0.058, 0.0), (0.058, 0.095), (0.068, 0.115), (0.056, 0.132), (0.042, 0.125), (0.042, 0.088)], (0.062, 0.0, 0.578), tile=10, seg=20)


# ---------------------------------------------------------------------------
# 7. SCREEN (3-panel hinged triptychs)
# ---------------------------------------------------------------------------

def screen_panel(name, x, y, w, h, angle, tile, wood, arched=False):
    before = set(bpy.data.objects)
    if arched:
        shape = [(-w / 2, 0.10), (w / 2, 0.10), (w / 2, h - 0.22)]
        shape += [(w / 2 * math.cos(a), h - 0.22 + 0.22 * math.sin(a)) for a in np.linspace(0, math.pi, 14)]
        shape.append((-w / 2, 0.10))
        front_panel(name + '_arched_frame', shape, -0.035, 0.070, wood, 0.007)
        inner = [(-w / 2 + 0.065, 0.19), (w / 2 - 0.065, 0.19), (w / 2 - 0.065, h - 0.24)]
        inner += [((w / 2 - 0.065) * math.cos(a), h - 0.24 + 0.17 * math.sin(a)) for a in np.linspace(0, math.pi, 14)]
        front_panel(name + '_damask_inset', inner, -0.045, 0.022, tile, 0.005)
    else:
        box(name + '_textile_field', (0.0, 0.0, h * 0.5 + 0.05), (w - 0.08, 0.038, h - 0.12), tile, 0.005)
        for si, xx in enumerate((-w / 2, w / 2)):
            box(f'{name}_timber_stile_{si}', (xx, 0.0, h * 0.5), (0.045, 0.070, h), wood, 0.006)
        for zi, z in enumerate((0.12, 0.47, h - 0.035)):
            box(f'{name}_timber_crossrail_{zi}', (0.0, -0.008, z), (w, 0.072, 0.042), wood, 0.005)
        for i, xx in enumerate(np.linspace(-w / 2 + 0.10, w / 2 - 0.10, 5)):
            box(f'{name}_lattice_{i}', (xx, -0.036, (h + 0.49) * 0.5), (0.012, 0.014, h - 0.55), wood, 0.002)
        for zi, z in enumerate(np.linspace(0.70, h - 0.22, 4)):
            box(f'{name}_lattice_cross_{zi}', (0.0, -0.042, z), (w - 0.08, 0.014, 0.012), wood, 0.002)
        box(name + '_kick_panel', (0.0, -0.015, 0.295), (w - 0.07, 0.056, 0.29), wood, 0.006)
    tr = Matrix.Translation((x, y, 0.0)) @ Matrix.Rotation(angle, 4, 'Z')
    for o in set(bpy.data.objects) - before:
        if o.type == 'MESH':
            o.data.transform(tr)


def make_screen(v):
    prop('screen', v)
    if v == 0:
        screen_panel('Center_shoji', 0.0, 0.03, 0.68, 1.83, 0.0, 13, 0)
        screen_panel('Left_shoji', -0.61, -0.08, 0.62, 1.73, math.radians(-19), 3, 0)
        screen_panel('Right_shoji', 0.61, -0.08, 0.62, 1.73, math.radians(19), 3, 0)
        for xi, x in enumerate((-0.60, 0.60)):
            box(f'Splayed_screen_contact_foot_{xi}', (x, -0.03, 0.035), (0.16, 0.47, 0.070), 0, 0.009)
        for xi, x in enumerate((-0.338, 0.338)):
            for zi, z in enumerate((0.42, 1.38)):
                box(f'Brass_fold_hinge_{xi}_{zi}', (x, -0.025, z), (0.048, 0.078, 0.092), 6, 0.005)
    elif v == 1:
        screen_panel('Center_heraldic', 0.0, 0.04, 0.72, 1.91, 0.0, 4, 1, True)
        screen_panel('Left_heraldic', -0.64, -0.04, 0.61, 1.72, math.radians(-17), 4, 1, True)
        screen_panel('Right_heraldic', 0.64, -0.04, 0.61, 1.72, math.radians(17), 4, 1, True)
        for xi, x in enumerate((-0.64, 0.64)):
            box(f'Carved_splay_foot_{xi}', (x, -0.035, 0.05), (0.17, 0.48, 0.10), 1, 0.012)
        for xi, x in enumerate((-0.37, 0.37)):
            for zi, z in enumerate((0.40, 1.35)):
                lathe(f'Turned_screen_hinge_{xi}_{zi}', [(0.022, 0.0), (0.027, 0.015), (0.027, 0.070), (0.022, 0.085)], (x, -0.016, z), 6, 12)
    else:
        for i, (cx, cy, w, h, ang, tile) in enumerate((
            (-0.645, -0.075, 0.63, 1.64, math.radians(-19), 9),
            (0.0, 0.03, 0.68, 1.86, 0.0, 3),
            (0.645, -0.075, 0.63, 1.72, math.radians(19), 5),
        )):
            before = set(bpy.data.objects)
            box(f'Acoustic_leaf_{i}_padded_core', (0.0, 0.0, (h + 0.16) * 0.5), (w - 0.075, 0.064, h - 0.16), tile, 0.028, soft=True)
            for si, xx in enumerate((-w / 2, w / 2)):
                box(f'Acoustic_leaf_{i}_round_stile_{si}', (xx, 0.0, (h + 0.08) * 0.5), (0.052, 0.108, h - 0.08), 2, 0.018, soft=True)
            for zi, z in enumerate((0.12, h - 0.025)):
                box(f'Acoustic_leaf_{i}_crossrail_{zi}', (0.0, 0.0, z), (w + 0.045, 0.108, 0.054), 2, 0.018, soft=True)
            tr = Matrix.Translation((cx, cy, 0.0)) @ Matrix.Rotation(ang, 4, 'Z')
            for ob in set(bpy.data.objects) - before:
                if ob.type == 'MESH':
                    ob.data.transform(tr)
        for xi, x in enumerate((-0.352, 0.352)):
            for zi, z in enumerate((0.39, 1.27)):
                box(f'Acoustic_joining_hinge_plate_{xi}_{zi}', (x, -0.010, z), (0.068, 0.098, 0.068), 14, 0.007)
                lathe(f'Acoustic_visible_hinge_barrel_{xi}_{zi}', [(0.016, 0.0), (0.020, 0.01), (0.020, 0.065), (0.016, 0.075)], (x, -0.062, z - 0.037), 6, 12)
        for xi, x in enumerate((-0.65, 0.65)):
            box(f'Acoustic_splayed_metal_foot_{xi}', (x, -0.045, 0.025), (0.15, 0.48, 0.050), 14, 0.012)


# ---------------------------------------------------------------------------
# 8. PLANTER (Lush sculpted bonsai cloud pads, floral urn, recessed tropical trough)
# ---------------------------------------------------------------------------

def make_planter(v):
    prop('planter', v)
    if v == 0:
        # Sculpted low cloud-scroll feet tucked cleanly under oval celadon vessel.
        for fi, (x, y) in enumerate(((-0.22, -0.14), (0.22, -0.14), (-0.22, 0.14), (0.22, 0.14))):
            lathe(f'Bonsai_cloud_foot_{fi}', [(0.044, 0.0), (0.052, 0.014), (0.048, 0.036), (0.036, 0.056)], (x, y, 0.0), tile=8, seg=12, squash=(1.35, 0.88))
        lathe(
            'Oval_celadon_bonsai_vessel',
            [(0.22, 0.042), (0.265, 0.065), (0.305, 0.155), (0.312, 0.240), (0.335, 0.254), (0.335, 0.284), (0.292, 0.296), (0.282, 0.252), (0.268, 0.222)],
            tile=8, seg=28, squash=(1.28, 0.92),
        )
        lathe('Visible_bonsai_soil', [(0.268, 0.225), (0.266, 0.244), (0.22, 0.256), (0.04, 0.264)], tile=15, seg=24, squash=(1.26, 0.90))
        pillow('Bonsai_accent_rock', (0.16, -0.05, 0.268), (0.12, 0.085, 0.065), 7, rot=0.4, seg_u=8, seg_v=6)
        trunk_pts = [
            (-0.08, 0.01, 0.24), (-0.075, 0.00, 0.36), (-0.155, 0.025, 0.54),
            (-0.075, 0.045, 0.72), (0.075, 0.020, 0.88), (0.125, 0.015, 1.04), (0.065, 0.025, 1.17),
        ]
        trunk_r = [0.052, 0.042, 0.036, 0.030, 0.024, 0.017, 0.010]
        tube('Twisted_bonsai_trunk', trunk_pts, trunk_r, tile=0, seg=9, subdiv=3)
        for i, a in enumerate((0.2, 1.45, 2.75, 4.05, 5.25)):
            tube(
                f'Exposed_bonsai_root_{i}',
                [(-0.08, 0.01, 0.32), (-0.08 + 0.065 * math.cos(a), 0.01 + 0.055 * math.sin(a), 0.272), (-0.08 + 0.165 * math.cos(a), 0.01 + 0.135 * math.sin(a), 0.244)],
                [0.020, 0.014, 0.007], tile=0, seg=6, subdiv=2,
            )
        # 7 asymmetric tapered boughs supporting lush dense sculpted cloud-foliage pads!
        boughs = [
            ((-0.12, 0.01, 0.48), (-0.33, -0.03, 0.64), 0.175, 0.145, 0.072),
            ((-0.11, 0.03, 0.62), (0.19, -0.08, 0.75), 0.170, 0.140, 0.068),
            ((-0.04, 0.04, 0.77), (-0.28, 0.09, 0.90), 0.165, 0.135, 0.066),
            ((0.05, 0.03, 0.88), (0.31, 0.04, 0.99), 0.180, 0.145, 0.072),
            ((0.10, 0.02, 0.99), (-0.12, -0.06, 1.07), 0.155, 0.128, 0.064),
            ((0.10, 0.02, 1.07), (0.20, 0.09, 1.15), 0.145, 0.120, 0.060),
            ((0.07, 0.02, 1.15), (0.02, 0.01, 1.24), 0.195, 0.155, 0.078),
        ]
        for bi, (s, e, rx, ry, rz) in enumerate(boughs):
            a_v, b_v = Vector(s), Vector(e)
            mid_v = a_v.lerp(b_v, 0.55) + Vector((0.0, 0.0, 0.035))
            tube(f'Asymmetric_bonsai_branch_{bi}', [a_v, mid_v, b_v], [0.017, 0.012, 0.007], tile=0, seg=6, subdiv=2)
            # Soft sculpted foliage core inside each pad + 22 outer sculpted leaf sprays for rich volume!
            pillow(f'Bonsai_canopy_core_{bi}', b_v + Vector((0, 0, 0.022)), (rx * 1.45, ry * 1.45, rz * 1.25), tile=11, seg_u=8, seg_v=6)
            bonsai_cloud_pad(f'Bonsai_foliage_pad_{bi}', b_v + Vector((0, 0, 0.025)), rx, ry, rz, tile=11, count=22, seed=100 + bi * 17)

    elif v == 1:
        lathe(
            'Heritage_fluted_urn',
            [
                (0.195, 0.0), (0.220, 0.024), (0.212, 0.062), (0.128, 0.102),
                (0.108, 0.205), (0.148, 0.268), (0.232, 0.345), (0.292, 0.475),
                (0.312, 0.562), (0.326, 0.584), (0.324, 0.622), (0.285, 0.640),
                (0.264, 0.592), (0.258, 0.555),
            ],
            tile=9, seg=28,
        )
        lathe('Urn_recessed_soil', [(0.256, 0.558), (0.255, 0.576), (0.04, 0.592)], tile=15, seg=20)
        for s_i, s in enumerate((-1.0, 1.0)):
            scroll_pts = [
                (s * 0.285, 0.0, 0.545), (s * 0.355, 0.0, 0.565), (s * 0.398, 0.0, 0.505),
                (s * 0.382, 0.0, 0.420), (s * 0.320, 0.0, 0.375), (s * 0.242, 0.0, 0.372),
            ]
            tube(f'Urn_acanthus_handle_{s_i}', scroll_pts, [0.022, 0.019, 0.018, 0.018, 0.020, 0.024], tile=9, seg=9, subdiv=3)
        for i, a in enumerate(np.linspace(0, TAU, 14, endpoint=False)):
            tube(
                f'Carved_urn_flute_{i}',
                [(0.155 * math.cos(a), 0.155 * math.sin(a), 0.282), (0.235 * math.cos(a), 0.235 * math.sin(a), 0.375), (0.292 * math.cos(a), 0.292 * math.sin(a), 0.545)],
                0.008, tile=9, seg=5, subdiv=2,
            )
        bonsai_cloud_pad('Urn_basal_foliage_collar', (0.0, 0.0, 0.635), 0.26, 0.26, 0.095, tile=11, count=24, seed=303)
        for i in range(13):
            a = i * 2.39996
            rad = 0.04 + 0.14 * math.sqrt((i + 0.5) / 13.0)
            bx, by = rad * math.cos(a), rad * math.sin(a)
            lean = 1.42 + 0.24 * ((i * 3) % 4) / 3.0
            h = 0.88 + 0.28 * (1.0 - rad / 0.20)
            tip = Vector((bx * lean, by * lean, h))
            tube(f'Flowering_herb_stem_{i}', [(bx * 0.65, by * 0.65, 0.57), (bx * 1.05, by * 1.05, (0.57 + h) * 0.52), tip], [0.007, 0.006, 0.004], tile=11, seg=5, subdiv=1)
            for j in range(3):
                lz = 0.64 + j * 0.085
                end = (bx * 1.05 + math.cos(a + j * 1.4) * 0.14, by * 1.05 + math.sin(a + j * 1.4) * 0.14, lz + 0.045)
                leaf(f'Herb_lanceolate_leaf_{i}_{j}', (bx * 0.9, by * 0.9, lz), end, 0.036, tile=11)
            # Fuller richer multi-tier blossom head!
            for j in range(3):
                cz = h - 0.048 + j * 0.034
                sc = 1.15 - j * 0.18
                for k in range(5):
                    aa = k * TAU / 5.0 + j * 0.65 + i
                    leaf(
                        f'Blossom_petal_{i}_{j}_{k}',
                        (tip.x, tip.y, cz),
                        (tip.x + 0.056 * sc * math.cos(aa), tip.y + 0.056 * sc * math.sin(aa), cz + 0.024 * sc),
                        0.036 * sc, tile=12, arch=0.30,
                    )

    else:
        # Modern travertine trough with seamless continuous rounded hollowed rim (ZERO corner notches!).
        outer = rounded_outline(0.86, 0.52, 0.10, 6)
        inner = rounded_outline(0.74, 0.40, 0.055, 6)
        slab('Rounded_stone_trough_body', outer, 0.0, 0.295, 7, 0.012)
        # Continuous closed ring extrusion for the upper hollowed rim wall [z=0.285 .. 0.355]!
        nr = len(outer)
        r_verts = (
            [(x, y, 0.285) for x, y in outer]
            + [(x, y, 0.355) for x, y in outer]
            + [(x, y, 0.355) for x, y in inner]
            + [(x, y, 0.285) for x, y in inner]
        )
        r_faces = []
        for k in range(nr):
            kn = (k + 1) % nr
            # Outer wall, top lip, inner wall, bottom seam.
            r_faces.append((k, kn, nr + kn, nr + k))
            r_faces.append((nr + k, nr + kn, 2 * nr + kn, 2 * nr + k))
            r_faces.append((2 * nr + k, 2 * nr + kn, 3 * nr + kn, 3 * nr + k))
            r_faces.append((3 * nr + k, 3 * nr + kn, kn, k))
        mesh('Trough_continuous_rim', r_verts, r_faces, tile=7, bevel=0.008)
        slab('Recessed_trough_soil', inner, 0.288, 0.028, 15, 0.003)
        for i in range(9):
            box(f'Ash_trough_front_slat_{i}', ((i - 4) * 0.080, -0.264, 0.17), (0.034, 0.024, 0.24), 2, 0.006)
            box(f'Ash_trough_back_slat_{i}', ((i - 4) * 0.080, 0.264, 0.17), (0.034, 0.024, 0.24), 2, 0.006)
        # 3 lush full arching rosettes of broad curved architectural tropical leaves!
        for cluster, (cx, cy) in enumerate(((-0.24, 0.04), (0.0, -0.05), (0.24, 0.05))):
            blade_count = 11 + cluster * 2
            for j in range(blade_count):
                a = j * 2.39996 + cluster * 0.9
                rad_off = 0.025 + 0.045 * ((j % 4) / 3.0)
                sx = cx + math.cos(a) * rad_off
                sy = cy + math.sin(a) * rad_off
                h = 0.36 + 0.38 * (((j * 5 + cluster * 3) % 11) / 10.0) + (0.04, 0.10, 0.0)[cluster]
                reach = 0.18 + 0.22 * (((j * 3 + cluster) % 6) / 5.0)
                pts = []
                n_pts = 9
                for t in np.linspace(0.0, 1.0, n_pts):
                    sway = 0.020 * math.sin(t * math.pi * 1.4 + j)
                    pts.append((
                        sx + math.cos(a) * reach * (t ** 1.65) + sway * (-math.sin(a)),
                        sy + math.sin(a) * reach * (t ** 1.65) + sway * math.cos(a),
                        0.312 + h * (1.42 * t - 0.48 * t * t),
                    ))
                verts, faces, uvs = [], [], []
                side = Vector((-math.sin(a), math.cos(a), 0.0))
                for k, p in enumerate(pts):
                    tt = k / float(n_pts - 1)
                    ww = 0.042 * (math.sin(math.pi * tt) * 0.82 + 0.12) * (1.0 - 0.35 * tt)
                    verts.extend([Vector(p) - side * ww, Vector(p) + Vector((0, 0, 0.009)), Vector(p) + side * ww])
                    uvs.extend([(0.05, tt), (0.5, tt), (0.95, tt)])
                for k in range(n_pts - 1):
                    for s in range(2):
                        f = (k * 3 + s, (k + 1) * 3 + s, (k + 1) * 3 + s + 1, k * 3 + s + 1)
                        faces.extend((f, tuple(reversed(f))))
                mesh(f'Curved_tropical_blade_{cluster}_{j}', verts, faces, 11, smooth=True, custom_uvs=uvs)


# ---------------------------------------------------------------------------
# 9. CHIME (Toggle pendulum)
# ---------------------------------------------------------------------------

def make_chime(v):
    prop('chime', v)
    if v == 0:
        for xi, x in enumerate((-0.235, 0.235)):
            box(f'Torii_rooted_contact_{xi}', (x, 0.0, 0.028), (0.15, 0.43, 0.056), 0, 0.010)
            beam(f'Torii_upright_{xi}', (x, 0.0, 0.045), (x, 0.0, 1.40), 0.036, tile=0)
            for zi, z in enumerate((0.22, 0.86, 1.25)):
                ring(f'Bamboo_node_{xi}_{zi}', (x, 0.0, z), 0.022, 0.005, 6, seg=12)
        tube('Swept_torii_crown', [(-0.35, 0.0, 1.49), (-0.25, 0.0, 1.43), (0.0, 0.0, 1.412), (0.25, 0.0, 1.43), (0.35, 0.0, 1.49)], 0.024, tile=0, seg=10, subdiv=3)
        beam('Torii_crossbar', (-0.27, 0.0, 1.30), (0.27, 0.0, 1.30), 0.024, tile=0)
        t = toggle((0.0, 0.0, 1.40), 'X', 0.16)
        beam('Furin_suspension_cord', (0.0, 0.0, 1.40), (0.0, 0.0, 1.24), 0.006, tile=14, parent=t, bevel=0.001)
        lathe('Bronze_furin_bell', [(0.105, 0.0), (0.112, 0.014), (0.102, 0.032), (0.084, 0.09), (0.070, 0.14), (0.045, 0.18), (0.020, 0.192)], (0.0, 0.0, 1.04), 6, 22, t)
        ring('Bell_rolled_lip', (0.0, 0.0, 1.054), 0.106, 0.009, 6, parent=t, seg=22)
        beam('Clapper_cord', (0.0, 0.0, 1.11), (0.0, 0.0, 0.86), 0.005, tile=14, parent=t, bevel=0.001)
        box('Textured_tanzaku_windcatcher', (0.0, 0.0, 0.73), (0.105, 0.012, 0.27), 13, 0.003, t)
        box('Jade_tanzaku_mark', (0.0, -0.008, 0.74), (0.038, 0.006, 0.14), 3, 0.002, t)
    elif v == 1:
        for i, a in enumerate((math.pi / 2, math.pi / 2 + TAU / 3, math.pi / 2 + 2 * TAU / 3)):
            tube(f'Wrought_tripod_leg_{i}', [(0.0, 0.12, 0.22), (0.11 * math.cos(a), 0.12 + 0.11 * math.sin(a), 0.09), (0.27 * math.cos(a), 0.12 + 0.27 * math.sin(a), 0.015)], 0.018, 14, 10, subdiv=2)
        tube('Wrought_curved_suspension_stand', [(0.0, 0.12, 0.10), (0.0, 0.15, 0.70), (0.0, 0.15, 1.34), (0.0, 0.12, 1.48), (0.0, 0.04, 1.57), (0.0, -0.08, 1.58), (0.0, -0.15, 1.52), (0.0, -0.15, 1.47)], 0.021, 14, 10, subdiv=3)
        t = toggle((0.0, -0.15, 1.47), 'X', 0.14)
        lathe('Walnut_chime_canopy', [(0.13, 0.0), (0.145, 0.016), (0.14, 0.042), (0.11, 0.056)], (0.0, -0.15, 1.36), 1, 18, t)
        for i, a in enumerate(np.linspace(0, TAU, 5, endpoint=False)):
            x = 0.103 * math.cos(a)
            y = -0.15 + 0.103 * math.sin(a)
            length = 0.42 + 0.045 * ((i * 3) % 5)
            beam(f'Tubular_chime_suspension_{i}', (x, y, 1.36), (x, y, 1.26), 0.004, tile=14, parent=t, bevel=0.0006)
            lathe(f'Open_brass_tone_tube_{i}', [(0.020, 0.0), (0.022, 0.012), (0.022, length - 0.012), (0.020, length), (0.013, length), (0.013, length - 0.020)], (x, y, 1.26 - length), 6, 12, t)
        beam('Center_clapper_string', (0.0, -0.15, 1.37), (0.0, -0.15, 0.75), 0.004, tile=14, parent=t, bevel=0.0006)
        lathe('Walnut_clapper_disc', [(0.062, 0.0), (0.066, 0.016), (0.062, 0.035)], (0.0, -0.15, 0.99), 1, 16, t)
        leaf('Copper_wind_sail', (-0.035, -0.15, 0.75), (0.035, -0.15, 0.54), 0.068, 6, t)
    else:
        slab('Mobile_weighted_stone_foot', rounded_outline(0.58, 0.44, 0.14, 6), 0.0, 0.070, 7, 0.015)
        tube('Open_sculptural_mobile_arc', [(-0.23, 0.055, 0.06), (-0.24, 0.055, 0.75), (-0.23, 0.055, 1.17), (-0.17, 0.055, 1.34), (-0.04, 0.055, 1.42), (0.12, 0.055, 1.40), (0.23, 0.055, 1.30), (0.24, 0.055, 1.20)], 0.018, 14, 10, subdiv=3)
        t = toggle((0.13, 0.0, 1.35), 'X', 0.18)
        beam('Mobile_fixed_suspension_hook', (0.13, 0.055, 1.39), (0.13, 0.0, 1.35), 0.009, tile=6, bevel=0.002)
        beam('Mobile_center_hanger', (0.13, 0.0, 1.35), (0.13, 0.0, 1.25), 0.005, tile=14, parent=t, bevel=0.001)
        beam('Mobile_crossbar', (-0.17, 0.0, 1.25), (0.25, 0.0, 1.25), 0.012, tile=6, parent=t, bevel=0.002)
        for i, (x, z, r) in enumerate(((-0.16, 1.00, 0.092), (0.04, 0.77, 0.117), (0.23, 1.03, 0.070))):
            beam(f'Mobile_suspension_{i}', (x, 0.0, 1.25), (x, 0.0, z + r), 0.004, tile=14, parent=t, bevel=0.0006)
            verts = [(x, -0.012, z)]
            verts += [(x + r * math.cos(a), 0.0, z + r * math.sin(a)) for a in np.linspace(0, TAU, 20, endpoint=False)]
            faces = [(0, 1 + k, 1 + (k + 1) % 20) for k in range(20)]
            faces += [tuple(reversed(f)) for f in faces]
            mesh(f'Hammered_mobile_disc_{i}', verts, faces, (6, 9, 6)[i], smooth=True, parent=t)
            ring(f'Disc_rolled_rim_{i}', (x, 0.0, z), r, 0.005, 6, 'XZ', t, 20)


# ---------------------------------------------------------------------------
# 10. TEATABLE (NEW: Ming Kang Tea Table, Heritage Salon Table, Modern Travertine)
# ---------------------------------------------------------------------------

def make_teapot(prefix, pos, scale=1.0, body_tile=8, lid_tile=8, handle_tile=None, side_handle=False):
    x, y, z = pos
    ht = body_tile if handle_tile is None else handle_tile
    prof = [
        (0.044 * scale, 0.0), (0.056 * scale, 0.008 * scale), (0.088 * scale, 0.048 * scale),
        (0.092 * scale, 0.082 * scale), (0.072 * scale, 0.116 * scale), (0.048 * scale, 0.128 * scale),
        (0.042 * scale, 0.136 * scale),
    ]
    lathe(prefix + '_body', prof, (x, y, z), tile=body_tile, seg=20)
    lathe(
        prefix + '_lid',
        [(0.044 * scale, 0.0), (0.040 * scale, 0.016 * scale), (0.018 * scale, 0.025 * scale), (0.014 * scale, 0.040 * scale), (0.008 * scale, 0.046 * scale)],
        (x, y, z + 0.126 * scale), tile=lid_tile, seg=16,
    )
    # Curved spout along +X.
    tube(
        prefix + '_spout',
        [
            (x + 0.078 * scale, y, z + 0.055 * scale),
            (x + 0.120 * scale, y, z + 0.072 * scale),
            (x + 0.146 * scale, y, z + 0.118 * scale),
            (x + 0.162 * scale, y, z + 0.134 * scale),
        ],
        [0.020 * scale, 0.015 * scale, 0.012 * scale, 0.010 * scale], tile=body_tile, seg=10, subdiv=3,
    )
    if side_handle:
        # Japanese kyusu straight wooden side handle along +Y.
        tube(
            prefix + '_side_handle',
            [(x, y + 0.075 * scale, z + 0.082 * scale), (x, y + 0.175 * scale, z + 0.096 * scale)],
            [0.013 * scale, 0.015 * scale], tile=ht, seg=10,
        )
    else:
        # Classic curved ear handle along -X.
        tube(
            prefix + '_handle',
            [
                (x - 0.068 * scale, y, z + 0.112 * scale),
                (x - 0.132 * scale, y, z + 0.118 * scale),
                (x - 0.144 * scale, y, z + 0.074 * scale),
                (x - 0.124 * scale, y, z + 0.036 * scale),
                (x - 0.074 * scale, y, z + 0.034 * scale),
            ],
            0.011 * scale, tile=ht, seg=9, subdiv=3,
        )


def make_teacup(name, pos, scale=1.0, tile=8, saucer_tile=None):
    x, y, z = pos
    z_cup = z
    if saucer_tile is not None:
        lathe(
            name + '_saucer',
            [(0.032 * scale, 0.0), (0.058 * scale, 0.008 * scale), (0.066 * scale, 0.016 * scale), (0.052 * scale, 0.015 * scale), (0.028 * scale, 0.007 * scale)],
            (x, y, z), tile=saucer_tile, seg=16,
        )
        z_cup += 0.007 * scale
    lathe(
        name,
        [
            (0.020 * scale, 0.0), (0.024 * scale, 0.008 * scale), (0.036 * scale, 0.028 * scale),
            (0.040 * scale, 0.052 * scale), (0.034 * scale, 0.052 * scale), (0.026 * scale, 0.018 * scale),
        ],
        (x, y, z_cup), tile=tile, seg=16,
    )


def make_teatable(v):
    prop('teatable', v)
    if v == 0:
        # Ming low carved rosewood kang tea table (~1.26 x 0.80 x 0.46 m).
        z_top = 0.445
        box('Kang_top_front_rail', (0.0, -0.355, 0.420), (1.26, 0.090, 0.050), 0, 0.009)
        box('Kang_top_back_rail', (0.0, 0.355, 0.420), (1.26, 0.090, 0.050), 0, 0.009)
        box('Kang_top_left_rail', (-0.585, 0.0, 0.420), (0.090, 0.620, 0.050), 0, 0.009)
        box('Kang_top_right_rail', (0.585, 0.0, 0.420), (0.090, 0.620, 0.050), 0, 0.009)
        box('Kang_floating_panel', (0.0, 0.0, 0.418), (1.080, 0.618, 0.046), 0, 0.004)
        # Recessed Ming waist (shuyao) + scalloped cloud aprons on all 4 sides.
        box('Kang_recessed_waist', (0.0, 0.0, 0.378), (1.16, 0.70, 0.036), 0, 0.005)
        front_panel('Kang_front_cloud_apron', [(-0.56, 0.365), (0.56, 0.365), (0.56, 0.285), (0.40, 0.312), (0.22, 0.295), (0.0, 0.315), (-0.22, 0.295), (-0.40, 0.312), (-0.56, 0.285)], -0.368, 0.034, 0, 0.005)
        front_panel('Kang_back_cloud_apron', [(-0.56, 0.365), (0.56, 0.365), (0.56, 0.285), (0.40, 0.312), (0.22, 0.295), (0.0, 0.315), (-0.22, 0.295), (-0.40, 0.312), (-0.56, 0.285)], 0.334, 0.034, 0, 0.005)
        # Sculpted curved inward-scrolling Ming cabriole horse-hoof legs grounded at z=0!
        for i, (sx, sy) in enumerate(((-1, -1), (1, -1), (-1, 1), (1, 1))):
            pts = [
                (sx * 0.555, sy * 0.335, 0.370),
                (sx * 0.585, sy * 0.355, 0.275),
                (sx * 0.555, sy * 0.335, 0.145),
                (sx * 0.525, sy * 0.315, 0.048),
                (sx * 0.545, sy * 0.328, 0.015),
            ]
            tube(f'Cabriole_kang_leg_{i}', pts, [0.042, 0.044, 0.036, 0.034, 0.040], tile=0, seg=10, subdiv=3)
            box(f'Kang_foot_pad_{i}', (sx * 0.545, sy * 0.328, 0.015), (0.088, 0.082, 0.030), 6, 0.006)
        # Grounded Kung-Fu Tea Tray + Celadon Teapot + 4 Cups + Tea Caddy.
        box('Tea_drain_tray_base', (-0.06, -0.02, z_top + 0.018), (0.64, 0.42, 0.036), 2, 0.006)
        for sx in (-0.37, 0.25):
            box(f'Tray_rim_side_{sx:.2f}', (sx, -0.02, z_top + 0.042), (0.026, 0.42, 0.022), 0, 0.004)
        for sy in (-0.22, 0.18):
            box(f'Tray_rim_fb_{sy:.2f}', (-0.06, sy, z_top + 0.042), (0.64, 0.026, 0.022), 0, 0.004)
        for si in range(7):
            box(f'Tray_bamboo_slat_{si}', (-0.06, -0.17 + si * 0.050, z_top + 0.039), (0.58, 0.028, 0.008), 2, 0.002)
        z_tray = z_top + 0.043
        make_teapot('Celadon_teapot', (-0.18, 0.02, z_tray), scale=0.95, body_tile=8, lid_tile=8)
        for ci, (cx, cy) in enumerate(((0.06, -0.09), (0.16, -0.08), (0.08, 0.07), (0.18, 0.06))):
            make_teacup(f'Celadon_cup_{ci}', (cx, cy, z_tray), scale=0.90, tile=8)
        lathe('Celadon_tea_caddy', [(0.045, 0.0), (0.060, 0.025), (0.062, 0.095), (0.042, 0.118), (0.044, 0.132), (0.018, 0.145)], (0.40, 0.10, z_top), tile=8, seg=18)
        ring('Tea_caddy_brass_collar', (0.40, 0.10, z_top + 0.120), 0.044, 0.005, 6, seg=16)

    elif v == 1:
        # Heritage carved walnut oval salon tea table (~1.26 x 0.80 x 0.52 m).
        z_top = 0.515
        oval_top = [(0.63 * math.cos(a), 0.40 * math.sin(a)) for a in np.linspace(0, TAU, 36, endpoint=False)]
        slab('Oval_walnut_tabletop', oval_top, 0.468, 0.047, 1, 0.011)
        # Subtle brass inlay oval rim.
        ring_pts = [(0.59 * math.cos(a), 0.36 * math.sin(a), z_top + 0.001) for a in np.linspace(0, TAU, 36, endpoint=False)]
        tube('Tabletop_brass_inlay', ring_pts, 0.004, tile=6, seg=6, closed=True)
        oval_apron = [(0.54 * math.cos(a), 0.33 * math.sin(a)) for a in np.linspace(0, TAU, 28, endpoint=False)]
        slab('Walnut_oval_apron', oval_apron, 0.415, 0.056, 1, 0.006)
        oval_shelf = [(0.45 * math.cos(a), 0.26 * math.sin(a)) for a in np.linspace(0, TAU, 28, endpoint=False)]
        slab('Walnut_lower_shelf', oval_shelf, 0.145, 0.032, 1, 0.008)
        for i, (x, y) in enumerate(((-0.42, -0.23), (0.42, -0.23), (-0.42, 0.23), (0.42, 0.23))):
            turned_leg(f'Salon_turned_leg_{i}', (x, y, 0.016), 0.455, 1, 0.036)
            lathe(f'Brass_caster_foot_{i}', [(0.022, 0.0), (0.028, 0.012), (0.025, 0.026)], (x, y, 0.0), 6, 12)
        # Gilded brass-rimmed serving salver + porcelain tea service!
        salver = [(0.34 * math.cos(a), 0.22 * math.sin(a)) for a in np.linspace(0, TAU, 28, endpoint=False)]
        slab('Gilded_salver_tray', salver, z_top, 0.012, 6, 0.004)
        for s_i, s in enumerate((-1.0, 1.0)):
            tube(f'Salver_handle_{s_i}', [(s * 0.33, -0.06, z_top + 0.010), (s * 0.37, -0.05, z_top + 0.030), (s * 0.37, 0.05, z_top + 0.030), (s * 0.33, 0.06, z_top + 0.010)], 0.006, 6, 6, subdiv=2)
        z_t = z_top + 0.012
        make_teapot('Porcelain_teapot', (-0.11, 0.02, z_t), scale=1.02, body_tile=10, lid_tile=6, handle_tile=6)
        ring('Porcelain_pot_gilt_band', (-0.11, 0.02, z_t + 0.088), 0.092, 0.004, 6, seg=20)
        lathe('Porcelain_sugar_bowl', [(0.032, 0.0), (0.048, 0.026), (0.046, 0.058), (0.034, 0.072), (0.014, 0.088)], (0.08, 0.09, z_t), tile=10, seg=16)
        lathe('Porcelain_creamer', [(0.024, 0.0), (0.036, 0.024), (0.030, 0.065), (0.036, 0.076), (0.026, 0.074)], (0.19, 0.04, z_t), tile=10, seg=16)
        make_teacup('Salon_cup_0', (0.07, -0.08, z_t), scale=0.95, tile=10, saucer_tile=10)
        make_teacup('Salon_cup_1', (0.20, -0.07, z_t), scale=0.95, tile=10, saucer_tile=10)

    else:
        # Modern travertine & fluted pale ash low architectural coffee table (~1.26 x 0.80 x 0.44 m).
        z_top = 0.440
        slab('Travertine_coffee_slab', rounded_outline(1.26, 0.80, 0.16, 7), 0.382, 0.058, 7, 0.012)
        # Sculptural fluted pale ash drum plinth (left) + blackened-steel architectural leg blade (right).
        lathe('Ash_drum_plinth', [(0.23, 0.0), (0.24, 0.02), (0.215, 0.05), (0.215, 0.36), (0.24, 0.385)], (-0.32, 0.0, 0.0), 2, 24)
        for i, a in enumerate(np.linspace(0, TAU, 18, endpoint=False)):
            fx, fy = -0.32 + 0.220 * math.cos(a), 0.220 * math.sin(a)
            beam(f'Drum_flute_{i}', (fx, fy, 0.045), (fx, fy, 0.365), 0.022, tile=2, bevel=0.004)
        slab('Modern_right_plinth', [(x + 0.42, y) for x, y in rounded_outline(0.14, 0.56, 0.055, 5)], 0.0, 0.385, 14, 0.010)
        box('Architectural_bridge_rail', (0.06, 0.0, 0.12), (0.76, 0.11, 0.042), 14, 0.008)
        # Grounded minimalist tray + kyusu stoneware teapot + 2 cups + art book & celadon bowl.
        slab('Blackened_tea_tray', [(x - 0.18, y) for x, y in rounded_outline(0.46, 0.34, 0.04, 4)], z_top, 0.016, 14, 0.004)
        z_tr = z_top + 0.016
        make_teapot('Kyusu_stoneware_pot', (-0.28, -0.02, z_tr), scale=0.88, body_tile=10, lid_tile=10, handle_tile=2, side_handle=True)
        make_teacup('Stoneware_cup_0', (-0.06, -0.07, z_tr), scale=0.92, tile=10)
        make_teacup('Stoneware_cup_1', (-0.04, 0.06, z_tr), scale=0.92, tile=10)
        book('Coffee_monograph_0', (0.31, 0.03, z_top + 0.018), (0.32, 0.25, 0.036), cover_tile=5, rot=-0.08)
        lathe('Sculptural_celadon_bowl', [(0.048, 0.0), (0.082, 0.024), (0.095, 0.056), (0.084, 0.058), (0.058, 0.018)], (0.32, 0.04, z_top + 0.036), tile=8, seg=20)


# ---------------------------------------------------------------------------
# 11. ALTAR (NEW: Ming Qiaotou-an, Heritage Mantel Console, Zen Plinth — WITH GLOW!)
# ---------------------------------------------------------------------------

def make_altar(v):
    prop('altar', v)
    if v == 0:
        # Ming crimson-lacquer & rosewood incense altar (qiaotou-an) ~1.70 x 0.68 x 1.22 m.
        z_top = 0.925
        # Main tabletop with crimson-lacquer center field and upturned qiaotou scroll flanges!
        box('Altar_top_plank', (0.0, 0.0, 0.892), (1.52, 0.62, 0.066), 0, 0.010)
        box('Altar_crimson_inlay', (0.0, 0.0, 0.924), (1.36, 0.48, 0.008), 4, 0.003)
        for s_i, s in enumerate((-1.0, 1.0)):
            # Upturned Ming scroll ends (qiaotou) curving gracefully upward on left & right!
            q_prof = [(s * 0.74, 0.860), (s * 0.80, 0.875), (s * 0.84, 0.925), (s * 0.86, 0.995), (s * 0.825, 1.005), (s * 0.79, 0.942), (s * 0.74, 0.925)]
            if s < 0:
                q_prof = list(reversed(q_prof))
            front_panel(f'Qiaotou_flange_{s_i}', q_prof, -0.31, 0.62, 0, 0.008)
            box(f'Qiaotou_brass_cap_{s_i}', (s * 0.842, 0.0, 0.998), (0.042, 0.628, 0.016), 6, 0.004)
            # Paired trestle legs on solid floor-contact runner feet (tuoni) + lattice side panel!
            box(f'Altar_runner_foot_{s_i}', (s * 0.56, 0.0, 0.032), (0.14, 0.58, 0.064), 0, 0.010)
            for yi, y in enumerate((-0.21, 0.21)):
                beam(f'Altar_trestle_leg_{s_i}_{yi}', (s * 0.56, y, 0.055), (s * 0.54, y, 0.865), 0.064, 0.058, 0)
            box(f'Altar_side_fret_{s_i}', (s * 0.55, 0.0, 0.48), (0.036, 0.36, 0.62), 4, 0.006)
            box(f'Altar_side_cross_low_{s_i}', (s * 0.56, 0.0, 0.16), (0.065, 0.44, 0.045), 0, 0.006)
            box(f'Altar_side_cross_high_{s_i}', (s * 0.55, 0.0, 0.78), (0.065, 0.44, 0.045), 0, 0.006)
        front_panel('Altar_carved_apron', [(-0.56, 0.862), (0.56, 0.862), (0.56, 0.755), (0.38, 0.790), (0.18, 0.768), (0.0, 0.792), (-0.18, 0.768), (-0.38, 0.790), (-0.56, 0.755)], -0.27, 0.045, 0, 0.006)
        box('Altar_apron_brass_medallion', (0.0, -0.278, 0.818), (0.14, 0.016, 0.065), 6, 0.004)
        box('Altar_lower_shelf', (0.0, 0.0, 0.22), (1.06, 0.46, 0.038), 0, 0.007)

        # Grounded Ceremonial Offerings on z_top = 0.928:
        # 1. Bronze tripod incense censer (ding) with 3 incense sticks + GLOWING ember tips!
        zc = z_top + 0.002
        for li, a in enumerate((math.pi / 2, math.pi / 2 + TAU / 3, math.pi / 2 + 2 * TAU / 3)):
            tube(f'Censer_tripod_leg_{li}', [(0.072 * math.cos(a), -0.05 + 0.072 * math.sin(a), zc + 0.085), (0.088 * math.cos(a), -0.05 + 0.088 * math.sin(a), zc + 0.035), (0.080 * math.cos(a), -0.05 + 0.080 * math.sin(a), zc + 0.005)], [0.017, 0.014, 0.012], 6, 8, subdiv=2)
        lathe('Bronze_censer_bowl', [(0.060, 0.052), (0.108, 0.085), (0.114, 0.132), (0.095, 0.162), (0.104, 0.175), (0.085, 0.178), (0.082, 0.150)], (0.0, -0.05, zc), tile=6, seg=22)
        lathe('Censer_ash_bed', [(0.080, 0.152), (0.045, 0.168), (0.004, 0.172)], (0.0, -0.05, zc), tile=7, seg=16)
        for s_i, s in enumerate((-1.0, 1.0)):
            tube(f'Censer_ear_{s_i}', [(s * 0.096, -0.05, zc + 0.162), (s * 0.125, -0.05, zc + 0.195), (s * 0.105, -0.05, zc + 0.222), (s * 0.085, -0.05, zc + 0.175)], 0.010, 6, 8, subdiv=2)
        for ii, ix in enumerate((-0.026, 0.0, 0.026)):
            beam(f'Incense_stick_{ii}', (ix, -0.05, zc + 0.160), (ix * 1.15, -0.05, zc + 0.278), 0.0045, tile=0, bevel=0.0008)
            lathe(f'Glowing_incense_ember_{ii}', [(0.005, 0.0), (0.009, 0.010), (0.004, 0.022)], (ix * 1.15, -0.05, zc + 0.274), tile=13, seg=10, glow=True)

        # 2. Carved rosewood & gilded ancestral tablet (lingwei) behind censer.
        box('Tablet_stepped_plinth_0', (0.0, 0.165, zc + 0.018), (0.24, 0.12, 0.036), 0, 0.006)
        box('Tablet_stepped_plinth_1', (0.0, 0.165, zc + 0.048), (0.19, 0.095, 0.028), 6, 0.005)
        box('Ancestral_tablet_body', (0.0, 0.165, zc + 0.195), (0.145, 0.042, 0.275), 0, 0.007)
        box('Ancestral_tablet_face', (0.0, 0.142, zc + 0.195), (0.105, 0.012, 0.225), 4, 0.003)
        box('Ancestral_tablet_gold_strip', (0.0, 0.135, zc + 0.195), (0.032, 0.008, 0.175), 6, 0.002)

        # 3. Flanking paired brass altar candlesticks with wax tapers & GLOWING flames!
        for ci, cx in enumerate((-0.44, 0.44)):
            lathe(f'Altar_candlestick_{ci}', [(0.068, 0.0), (0.072, 0.015), (0.042, 0.045), (0.022, 0.120), (0.048, 0.145), (0.052, 0.158), (0.024, 0.160)], (cx, 0.02, zc), tile=6, seg=16)
            lathe(f'Altar_candle_wax_{ci}', [(0.017, 0.0), (0.017, 0.115), (0.014, 0.120)], (cx, 0.02, zc + 0.155), tile=4, seg=12)
            lathe(f'Altar_candle_flame_{ci}', [(0.004, 0.0), (0.015, 0.018), (0.012, 0.038), (0.002, 0.056)], (cx, 0.02, zc + 0.274), tile=13, seg=12, glow=True)

    elif v == 1:
        # Heritage classical carved limestone & walnut mantel console (~1.70 x 0.70 x 1.28 m).
        z_top = 0.945
        # Stepped limestone base plinths & fluted classical pilasters.
        for s_i, x in enumerate((-0.66, 0.66)):
            box(f'Console_stone_plinth_{s_i}', (x, 0.0, 0.045), (0.34, 0.62, 0.090), 7, 0.010)
            box(f'Console_pilaster_core_{s_i}', (x, 0.0, 0.455), (0.26, 0.52, 0.730), 7, 0.009)
            for fi, fx in enumerate((x - 0.08, x, x + 0.08)):
                beam(f'Pilaster_flute_{s_i}_{fi}', (fx, -0.262, 0.12), (fx, -0.262, 0.79), 0.022, 0.018, 7, bevel=0.004)
            box(f'Pilaster_capital_{s_i}', (x, 0.0, 0.835), (0.31, 0.58, 0.052), 7, 0.008)
        # Carved walnut & limestone entablature frieze + deep molded mantel top.
        box('Console_walnut_frieze', (0.0, 0.0, 0.840), (1.12, 0.50, 0.125), 1, 0.008)
        box('Console_brass_frieze_plaque', (0.0, -0.256, 0.840), (0.34, 0.018, 0.068), 6, 0.005)
        box('Console_back_panel', (0.0, 0.215, 0.455), (0.98, 0.048, 0.72), 1, 0.006)
        box('Console_lower_hearth_slab', (0.0, 0.0, 0.036), (0.976, 0.54, 0.072), 7, 0.008)
        box('Console_mantel_top', (0.0, 0.0, 0.914), (1.70, 0.70, 0.062), 1, 0.012)
        box('Console_stone_inset_top', (0.0, 0.0, 0.944), (1.56, 0.56, 0.010), 7, 0.004)

        # Grounded Central Classical Pedestal Urn + Twin 3-Branch Brass Candelabras (GLOW!).
        zc = z_top + 0.004
        lathe(
            'Classical_mantel_urn',
            [
                (0.085, 0.0), (0.095, 0.018), (0.054, 0.048), (0.048, 0.085),
                (0.112, 0.155), (0.124, 0.215), (0.095, 0.268), (0.066, 0.288),
                (0.084, 0.304), (0.062, 0.315), (0.042, 0.338), (0.012, 0.368),
            ],
            (0.0, 0.03, zc), tile=10, seg=24,
        )
        ring('Urn_gilded_band', (0.0, 0.03, zc + 0.218), 0.125, 0.006, 6, seg=24)
        for s_i, s in enumerate((-1.0, 1.0)):
            tube(f'Mantel_urn_handle_{s_i}', [(s * 0.088, 0.03, zc + 0.268), (s * 0.145, 0.03, zc + 0.265), (s * 0.155, 0.03, zc + 0.195), (s * 0.112, 0.03, zc + 0.160)], 0.010, 6, 8, subdiv=3)

        # Twin 3-branch gilded brass candelabras flanking the urn.
        for ci, cx in enumerate((-0.52, 0.52)):
            lathe(f'Candelabra_base_{ci}', [(0.075, 0.0), (0.080, 0.016), (0.046, 0.052), (0.022, 0.14), (0.036, 0.175), (0.018, 0.225)], (cx, -0.02, zc), tile=6, seg=16)
            for s_i, s in enumerate((-1.0, 1.0)):
                tube(f'Candelabra_arm_{ci}_{s_i}', [(cx, -0.02, zc + 0.145), (cx + s * 0.065, -0.02, zc + 0.125), (cx + s * 0.115, -0.02, zc + 0.165), (cx + s * 0.118, -0.02, zc + 0.215)], 0.008, tile=6, seg=8, subdiv=3)
            for bi, (bx, bz) in enumerate(((cx - 0.118, zc + 0.210), (cx, zc + 0.225), (cx + 0.118, zc + 0.210))):
                lathe(f'Bobeche_{ci}_{bi}', [(0.012, 0.0), (0.028, 0.012), (0.025, 0.020)], (bx, -0.02, bz), tile=6, seg=12)
                lathe(f'Candelabra_taper_{ci}_{bi}', [(0.012, 0.0), (0.012, 0.088), (0.010, 0.092)], (bx, -0.02, bz + 0.014), tile=10, seg=10)
                lathe(f'Candelabra_flame_{ci}_{bi}', [(0.003, 0.0), (0.012, 0.015), (0.009, 0.034), (0.002, 0.048)], (bx, -0.02, bz + 0.105), tile=13, seg=10, glow=True)

    else:
        # Contemporary Zen travertine meditation plinth (~1.68 x 0.68 x 1.24 m).
        z_top = 0.870
        # Thick cantilevered honed travertine slab on asymmetric slatted ash & blackened-steel supports.
        slab('Zen_travertine_slab', rounded_outline(1.68, 0.68, 0.06, 5), 0.790, 0.080, 7, 0.012)
        box('Zen_steel_left_leg', (-0.64, 0.0, 0.395), (0.14, 0.56, 0.790), 14, 0.010)
        box('Zen_ash_right_block', (0.58, 0.0, 0.395), (0.30, 0.56, 0.790), 2, 0.010)
        for i in range(6):
            box(f'Zen_ash_front_slat_{i}', (0.455 + i * 0.050, -0.285, 0.395), (0.024, 0.018, 0.74), 2, 0.004)
        box('Zen_low_hearth_shelf', (-0.07, 0.0, 0.145), (0.99, 0.50, 0.048), 7, 0.009)
        box('Zen_hearth_steel_foot', (-0.07, 0.0, 0.060), (0.86, 0.42, 0.120), 14, 0.008)

        # Grounded Zen Ensemble on z_top = 0.870:
        # 1. Sculpted monolithic travertine stele with brushed-brass vertical channel!
        box('Zen_stele_plinth', (0.42, 0.06, z_top + 0.018), (0.38, 0.18, 0.036), 14, 0.006)
        box('Zen_stone_stele', (0.42, 0.06, z_top + 0.215), (0.28, 0.088, 0.365), 7, 0.012)
        box('Zen_stele_brass_inlay', (0.42, 0.012, z_top + 0.215), (0.026, 0.012, 0.295), 6, 0.003)
        # 2. Low blackened-bronze minimalist censer bowl + glowing incense ember!
        for li, a in enumerate((0.0, TAU / 3, 2 * TAU / 3)):
            lathe(f'Zen_censer_foot_{li}', [(0.018, 0.0), (0.015, 0.036)], (-0.20 + 0.096 * math.cos(a), -0.02 + 0.096 * math.sin(a), z_top), 14, 10)
        lathe('Zen_bronze_censer', [(0.092, 0.030), (0.155, 0.068), (0.162, 0.118), (0.140, 0.148), (0.124, 0.148), (0.116, 0.108)], (-0.20, -0.02, z_top), tile=14, seg=22)
        lathe('Zen_censer_ash', [(0.116, 0.110), (0.064, 0.128), (0.004, 0.132)], (-0.20, -0.02, z_top), tile=7, seg=14)
        ring('Zen_glowing_incense_coil', (-0.20, -0.02, z_top + 0.138), 0.048, 0.009, tile=13, seg=16)
        lathe('Zen_glowing_ember_core', [(0.014, 0.0), (0.026, 0.016), (0.016, 0.034), (0.004, 0.044)], (-0.20, -0.02, z_top + 0.130), tile=13, seg=12, glow=True)
        # 3. Minimalist warm glowing votive tea-light bowl + balanced 3-stone Zen cairn.
        lathe('Zen_votive_cup', [(0.042, 0.0), (0.056, 0.022), (0.054, 0.078), (0.044, 0.080), (0.042, 0.035)], (0.11, -0.07, z_top), tile=10, seg=16)
        lathe('Zen_votive_glow', [(0.032, 0.0), (0.034, 0.045), (0.020, 0.068), (0.004, 0.078)], (0.11, -0.07, z_top + 0.036), tile=13, seg=12, glow=True)
        pillow('Zen_river_stone_0', (-0.58, 0.03, z_top + 0.040), (0.19, 0.14, 0.080), 14, rot=0.25, seg_u=8, seg_v=6)
        pillow('Zen_river_stone_1', (-0.57, 0.04, z_top + 0.098), (0.13, 0.10, 0.056), 7, rot=-0.35, seg_u=8, seg_v=6)
        pillow('Zen_river_stone_2', (-0.58, 0.03, z_top + 0.140), (0.08, 0.065, 0.038), 14, rot=0.15, seg_u=8, seg_v=6)


# ---------------------------------------------------------------------------
# 12. BOOKSHELF (NEW: East Asian Bogu Rack, Heritage Arched Bookcase, Modern Shelving)
# ---------------------------------------------------------------------------

def populate_book_row(prefix, x_start, x_end, y_center, z_shelf, max_h=0.26, seed=0, palette=(4, 5, 3, 1, 0)):
    rng = np.random.default_rng(seed)
    x = x_start
    idx = 0
    while x < x_end - 0.032:
        thick = float(rng.uniform(0.028, 0.048))
        if x + thick > x_end:
            break
        bh = float(rng.uniform(max_h * 0.72, max_h))
        bd = float(rng.uniform(0.19, 0.24))
        tile = palette[idx % len(palette)]
        bx = x + thick * 0.5
        by = y_center + (0.24 - bd) * 0.35
        box(f'{prefix}_b{idx}', (bx, by, z_shelf + bh * 0.5), (thick - 0.003, bd, bh), tile, 0.0)
        if idx % 2 == 0:
            box(f'{prefix}_band{idx}', (bx, by - bd * 0.5 - 0.001, z_shelf + bh * 0.76), (thick - 0.006, 0.004, 0.012), 6, 0.0)
        x += thick + 0.002
        idx += 1


def make_bookshelf(v):
    prop('bookshelf', v)
    if v == 0:
        # East Asian asymmetric bogu curio & scroll rack (~1.48 x 0.48 x 1.96 m).
        w, d, h = 1.48, 0.48, 1.96
        foot4(w - 0.16, d - 0.14, 0.12, 0)
        # Lower base cabinet (z = 0.12 .. 0.62) with twin carved doors & brass lockplate.
        box('Bogu_base_bottom', (0.0, 0.0, 0.145), (w, d, 0.050), 0, 0.008)
        for si, x in enumerate((-w / 2 + 0.026, w / 2 - 0.026)):
            box(f'Bogu_base_side_{si}', (x, 0.0, 0.380), (0.052, d, 0.420), 0, 0.006)
        box('Bogu_base_back', (0.0, d / 2 - 0.022, 0.380), (w - 0.108, 0.040, 0.416), 0, 0.004)
        box('Bogu_mid_deck', (0.0, 0.0, 0.610), (w + 0.03, d + 0.02, 0.044), 0, 0.008)
        for di, dx in enumerate((-0.34, 0.34)):
            box(f'Bogu_base_door_{di}', (dx, -d / 2 - 0.014, 0.380), (0.64, 0.036, 0.39), 0, 0.006)
            box(f'Bogu_door_inset_{di}', (dx, -d / 2 - 0.034, 0.380), (0.54, 0.012, 0.30), 3, 0.004)
        ring('Bogu_brass_lockplate', (0.0, -d / 2 - 0.042, 0.380), 0.052, 0.007, 6, 'XZ', seg=16)

        # Upper asymmetric open bogu frame (z = 0.632 .. 1.96).
        for si, x in enumerate((-w / 2 + 0.024, w / 2 - 0.024)):
            beam(f'Bogu_outer_post_{si}', (x, -d / 2 + 0.03, 0.632), (x, -d / 2 + 0.03, h - 0.02), 0.046, 0.046, 0)
            beam(f'Bogu_outer_post_back_{si}', (x, d / 2 - 0.03, 0.632), (x, d / 2 - 0.03, h - 0.02), 0.046, 0.046, 0)
            box(f'Bogu_side_panel_{si}', (x, 0.0, 1.29), (0.028, d - 0.09, 1.31), 0, 0.004)
        box('Bogu_crown_beam', (0.0, 0.0, h - 0.024), (w + 0.06, d + 0.03, 0.048), 0, 0.009)
        # Asymmetric staggered shelves & vertical dividers (mortised cleanly inside side panels, ZERO coplanar poke-through!).
        shelves = [
            ('Bogu_shelf_L1', -0.262, 0.98, 0.884),
            ('Bogu_shelf_R1', 0.442, 1.12, 0.524),
            ('Bogu_shelf_L2', -0.442, 1.34, 0.524),
            ('Bogu_shelf_R2', 0.262, 1.50, 0.884),
            ('Bogu_shelf_C3', -0.262, 1.66, 0.884),
        ]
        for sname, sx, sz, sw in shelves:
            box(sname, (sx, 0.0, sz), (sw, d - 0.04, 0.034), 0, 0.005)
        dividers = [
            ('Bogu_div_1', 0.18, 0.632, 1.66),
            ('Bogu_div_2', -0.18, 0.995, 1.66),
            ('Bogu_div_3', 0.44, 1.515, h - 0.045),
        ]
        for dname, dx, z0, z1 in dividers:
            box(dname, (dx, 0.0, (z0 + z1) * 0.5), (0.034, d - 0.06, z1 - z0), 0, 0.005)
        # Delicate fretwork corner spandrels under crown.
        for si, s in enumerate((-1.0, 1.0)):
            box(f'Bogu_spandrel_{si}', (s * (w / 2 - 0.11), -d / 2 + 0.04, h - 0.10), (0.14, 0.028, 0.10), 6, 0.004)

        # Rich grounded curios: thread-stitched books, rolled silk scrolls, celadon vase, brass censer!
        # Deck (z_top = 0.632): celadon scroll jar with upright silk scrolls + stacked thread-stitched books.
        lathe('Scroll_jar', [(0.075, 0.0), (0.088, 0.04), (0.085, 0.26), (0.092, 0.28), (0.074, 0.28), (0.072, 0.08)], (0.48, 0.0, 0.632), tile=8, seg=18)
        for ri, (rx, ry, rz) in enumerate(((0.46, -0.02, 0.98), (0.50, 0.02, 1.02), (0.48, 0.04, 0.95))):
            tube(f'Upright_scroll_{ri}', [(0.48, 0.0, 0.68), (rx, ry, rz)], 0.018, tile=13 if ri != 1 else 3, seg=10)
        for bi in range(4):
            book(f'Thread_book_deck_{bi}', (-0.42, 0.0, 0.632 + 0.015 + bi * 0.030), (0.28, 0.20, 0.028), cover_tile=5 if bi % 2 == 0 else 4, rot=0.04 * (bi - 1.5))
        # Stacked horizontal rolled scrolls on shelf L1 (z_top = 0.997).
        for si, (sx, sz) in enumerate(((-0.56, 1.020), (-0.50, 1.020), (-0.44, 1.020), (-0.53, 1.062), (-0.47, 1.062))):
            tube(f'Rolled_scroll_{si}', [(sx, -0.17, sz), (sx, 0.17, sz)], 0.023, tile=13 if si % 2 == 0 else 3, seg=10)
        # Small brass censer on shelf L1 right side.
        lathe('Bogu_mini_censer', [(0.048, 0.0), (0.072, 0.035), (0.074, 0.082), (0.056, 0.105), (0.062, 0.116), (0.045, 0.116)], (-0.02, 0.0, 0.997), tile=6, seg=18)
        # Celadon meiping vase on shelf R1 (z_top = 1.137).
        lathe('Bogu_celadon_vase', [(0.048, 0.0), (0.078, 0.08), (0.095, 0.18), (0.078, 0.25), (0.038, 0.29), (0.046, 0.32), (0.034, 0.32)], (0.46, 0.0, 1.137), tile=8, seg=20)
        # Upright stitched volumes on shelf L2 (z_top = 1.357).
        populate_book_row('Bogu_L2', -0.66, -0.24, 0.0, 1.357, max_h=0.24, seed=71, palette=(5, 4, 3, 5))
        # Porcelain bowl & stoneware jar on shelf R2 (z_top = 1.517).
        lathe('Bogu_porcelain_bowl', [(0.045, 0.0), (0.088, 0.032), (0.098, 0.072), (0.086, 0.074)], (0.06, 0.0, 1.517), tile=10, seg=18)
        lathe('Bogu_terracotta_jar', [(0.052, 0.0), (0.082, 0.06), (0.078, 0.16), (0.045, 0.21), (0.056, 0.23)], (0.58, 0.0, 1.517), tile=9, seg=18)
        # Curio stack on upper shelf C3 (z_top = 1.677).
        for bi in range(3):
            book(f'Bogu_top_book_{bi}', (-0.28, 0.0, 1.677 + 0.015 + bi * 0.030), (0.24, 0.18, 0.028), cover_tile=4 if bi != 1 else 5, rot=-0.05 * bi)

    elif v == 1:
        # Heritage arched walnut library bookcase (~1.50 x 0.50 x 1.98 m).
        w, d, h = 1.50, 0.50, 1.82
        # Stepped molded plinth base (z = 0..0.14).
        box('Bookcase_plinth_base', (0.0, 0.0, 0.070), (w + 0.04, d + 0.03, 0.140), 1, 0.009)
        # Non-overlapping side panels, inset back panel, and top cornice.
        for si, x in enumerate((-w / 2 + 0.030, w / 2 - 0.030)):
            box(f'Bookcase_side_{si}', (x, 0.0, (0.140 + h - 0.035) * 0.5), (0.060, d, h - 0.175), 1, 0.007)
            box(f'Bookcase_pilaster_{si}', (x, -d / 2 - 0.012, (0.140 + h - 0.035) * 0.5), (0.070, 0.028, h - 0.20), 1, 0.006)
            beam(f'Pilaster_brass_trim_{si}', (x, -d / 2 - 0.028, 0.22), (x, -d / 2 - 0.028, h - 0.10), 0.014, 0.010, 6, bevel=0.002)
        box('Bookcase_back', (0.0, d / 2 - 0.022, (0.140 + h - 0.035) * 0.5), (w - 0.124, 0.040, h - 0.179), 1, 0.004)
        box('Bookcase_cornice_top', (0.0, 0.0, h), (w + 0.09, d + 0.06, 0.070), 1, 0.010)
        # Full-depth sculpted arched heritage pediment crown + brass arch bead!
        cz0 = h + 0.031
        crown = [
            (-w * 0.50, cz0), (-w * 0.50, cz0 + 0.055), (-w * 0.35, cz0 + 0.120),
            (-w * 0.16, cz0 + 0.165), (0.0, cz0 + 0.185),
            (w * 0.16, cz0 + 0.165), (w * 0.35, cz0 + 0.120), (w * 0.50, cz0 + 0.055), (w * 0.50, cz0),
        ]
        front_panel('Bookcase_arched_crown', crown, -d * 0.5 - 0.018, d + 0.024, 1, 0.009)
        tube('Bookcase_crown_brass_bead', [(x, -d * 0.5 - 0.026, z - 0.018) for x, z in crown[1:-1]], 0.008, 6, 8, subdiv=3)

        # 4 interior walnut shelves (5 tiers total) + brass library ladder rail across upper tier!
        shelf_zs = (0.48, 0.82, 1.16, 1.48)
        for idx, sz in enumerate(shelf_zs):
            box(f'Library_shelf_{idx}', (0.0, 0.0, sz), (w - 0.124, d - 0.06, 0.036), 1, 0.005)
        # Sleek brass horizontal library rail mounted cleanly across front pilasters.
        tube('Brass_library_rail', [(-w / 2 + 0.02, -d / 2 - 0.068, 1.56), (w / 2 - 0.02, -d / 2 - 0.068, 1.56)], 0.012, 6, 10)
        for bi, x in enumerate((-w / 2 + 0.03, w / 2 - 0.03)):
            beam(f'Rail_bracket_{bi}', (x, -d / 2 - 0.02, 1.56), (x, -d / 2 - 0.068, 1.56), 0.014, 0.014, 6, bevel=0.002)

        # Populated grounded leather-bound volumes + horizontal stacks + brass sphere & classical urn!
        populate_book_row('Lib_T0', -0.64, 0.34, 0.02, 0.140, max_h=0.28, seed=11, palette=(4, 1, 5, 3, 4))
        for bi in range(3):
            book(f'Lib_T0_stack_{bi}', (0.50, 0.02, 0.140 + 0.019 + bi * 0.038), (0.24, 0.18, 0.036), cover_tile=(4, 5, 3)[bi], rot=0.06 * (bi - 1))
        populate_book_row('Lib_T1_L', -0.64, -0.08, 0.02, 0.498, max_h=0.26, seed=22, palette=(5, 4, 3, 1, 4))
        populate_book_row('Lib_T1_R', 0.12, 0.64, 0.02, 0.498, max_h=0.26, seed=23, palette=(3, 4, 5, 1))
        # Center tier focal display: terracotta classical urn flanked by book rows!
        populate_book_row('Lib_T2_L', -0.64, -0.22, 0.02, 0.838, max_h=0.25, seed=33, palette=(4, 5, 1, 3))
        lathe('Library_focal_urn', [(0.055, 0.0), (0.068, 0.02), (0.040, 0.05), (0.088, 0.13), (0.092, 0.19), (0.056, 0.24), (0.068, 0.26), (0.050, 0.26)], (0.0, 0.01, 0.838), tile=9, seg=20)
        populate_book_row('Lib_T2_R', 0.22, 0.64, 0.02, 0.838, max_h=0.25, seed=34, palette=(5, 3, 4, 1))
        populate_book_row('Lib_T3', -0.64, 0.22, 0.02, 1.178, max_h=0.24, seed=44, palette=(4, 3, 5, 1, 4))
        # Brass armillary sphere accent on shelf 3 right side.
        lathe('Armillary_stand', [(0.050, 0.0), (0.052, 0.014), (0.018, 0.04), (0.016, 0.085)], (0.46, 0.0, 1.178), tile=6, seg=14)
        ring('Armillary_ring_a', (0.46, 0.0, 1.325), 0.075, 0.006, 6, 'XZ', seg=20)
        ring('Armillary_ring_b', (0.46, 0.0, 1.325), 0.075, 0.006, 6, 'YZ', seg=20)
        ring('Armillary_ring_c', (0.46, 0.0, 1.325), 0.072, 0.005, 6, 'XY', seg=20)
        populate_book_row('Lib_T4', -0.64, 0.62, 0.02, 1.498, max_h=0.24, seed=55, palette=(5, 4, 1, 3, 4))

    else:
        # Modern cantilevered pale ash & blackened-steel architectural shelving (~1.50 x 0.48 x 1.86 m).
        w, d, h = 1.50, 0.48, 1.82
        # 3 pairs of slim blackened-steel ladder uprights capped cleanly beneath the top shelf!
        for xi, x in enumerate((-0.64, 0.0, 0.64)):
            for yi, y in enumerate((-0.18, 0.18)):
                beam(f'Steel_upright_{xi}_{yi}', (x, y, 0.014), (x, y, 1.805), 0.026, 0.026, 14, bevel=0.003)
                lathe(f'Leveling_foot_{xi}_{yi}', [(0.024, 0.0), (0.026, 0.014), (0.020, 0.020)], (x, y, 0.0), 14, 12)
            # Horizontal ladder rungs linking front & back uprights at shelf heights.
            for sz in (0.14, 0.56, 0.98, 1.40, 1.82):
                beam(f'Steel_rung_{xi}_{sz:.2f}', (x, -0.18, sz - 0.024), (x, 0.18, sz - 0.024), 0.020, 0.020, 14, bevel=0.002)
        # Sleek diagonal rear tension cross-bracing.
        beam('Rear_brace_a', (-0.64, 0.19, 0.14), (0.0, 0.19, 0.98), 0.012, 0.012, 14, bevel=0.001)
        beam('Rear_brace_b', (0.0, 0.19, 0.14), (-0.64, 0.19, 0.98), 0.012, 0.012, 14, bevel=0.001)
        beam('Rear_brace_c', (0.0, 0.19, 0.98), (0.64, 0.19, 1.82), 0.012, 0.012, 14, bevel=0.001)
        beam('Rear_brace_d', (0.64, 0.19, 0.98), (0.0, 0.19, 1.82), 0.012, 0.012, 14, bevel=0.001)

        # 5 thick cantilevered pale ash shelves (z = 0.14, 0.56, 0.98, 1.40, 1.82; thickness = 0.038).
        shelf_zs = (0.14, 0.56, 0.98, 1.40, 1.82)
        for idx, sz in enumerate(shelf_zs):
            box(f'Modern_ash_shelf_{idx}', (0.0, 0.0, sz), (w, d - 0.04, 0.038), 2, 0.007)
        # Asymmetric architectural travertine vertical divider fins!
        box('Stone_divider_0', (-0.28, 0.0, 0.35), (0.036, 0.36, 0.382), 7, 0.005)
        box('Stone_divider_1', (0.32, 0.0, 0.77), (0.036, 0.36, 0.382), 7, 0.005)
        box('Stone_divider_2', (-0.24, 0.0, 1.19), (0.036, 0.36, 0.382), 7, 0.005)

        # Curated gallery monographs & minimalist ceramic sculptures (balanced negative space!).
        # Tier 0 (z_top = 0.159): oversized horizontal art monographs + travertine cube.
        for bi in range(3):
            book(f'Mod_mono_0_{bi}', (-0.50, 0.0, 0.159 + 0.019 + bi * 0.038), (0.30, 0.24, 0.036), cover_tile=(5, 7, 14)[bi], rot=0.03 * (bi - 1))
        populate_book_row('Mod_row_0', 0.08, 0.58, 0.0, 0.159, max_h=0.29, seed=81, palette=(5, 7, 9, 14, 3))
        # Tier 1 (z_top = 0.579): upright monographs + celadon cylinder vase.
        populate_book_row('Mod_row_1', -0.60, -0.08, 0.0, 0.579, max_h=0.27, seed=82, palette=(7, 5, 14, 9, 3))
        lathe('Mod_celadon_cylinder', [(0.056, 0.0), (0.062, 0.02), (0.060, 0.24), (0.056, 0.255), (0.046, 0.255)], (0.50, 0.0, 0.579), tile=8, seg=20)
        # Tier 2 (z_top = 0.999): gallery stoneware loop sculpture + stacked monographs!
        loop_pts = [(0.34 + 0.095 * math.cos(a), 0.0, 1.145 + 0.115 * math.sin(a)) for a in np.linspace(0, TAU, 24, endpoint=False)]
        tube('Mod_shelf_sculpture', loop_pts, 0.034, tile=10, seg=10, closed=True)
        box('Mod_sculpture_plinth', (0.34, 0.0, 1.015), (0.16, 0.10, 0.032), 7, 0.005)
        for bi in range(3):
            book(f'Mod_mono_2_{bi}', (-0.48, 0.0, 0.999 + 0.018 + bi * 0.036), (0.28, 0.22, 0.034), cover_tile=(9, 5, 7)[bi], rot=-0.04 * bi)
        # Tier 3 (z_top = 1.419): curated books + terracotta bowl + blackened-steel bookend.
        populate_book_row('Mod_row_3', -0.60, -0.06, 0.0, 1.419, max_h=0.26, seed=83, palette=(5, 7, 3, 14, 9))
        lathe('Mod_terracotta_bowl', [(0.052, 0.0), (0.095, 0.036), (0.105, 0.082), (0.092, 0.084)], (0.36, 0.0, 1.419), tile=9, seg=20)
        # Top tier (z_top = 1.839): minimalist horizontal book stack + small celadon vessel.
        for bi in range(2):
            book(f'Mod_mono_top_{bi}', (-0.34, 0.0, 1.839 + 0.017 + bi * 0.034), (0.26, 0.21, 0.032), cover_tile=(5, 7)[bi], rot=0.05 * bi)
        lathe('Mod_top_vessel', [(0.040, 0.0), (0.068, 0.055), (0.064, 0.135), (0.034, 0.175), (0.042, 0.188)], (0.44, 0.0, 1.839), tile=10, seg=18)


# ---------------------------------------------------------------------------
# Consolidation, Grounding, Optimization (Meshopt + Quantize + WebP), & Audit
# ---------------------------------------------------------------------------

def consolidate():
    for root in PROPS:
        inventory = PARTS[root.name]
        root['components'] = inventory
        parents = [root] + [o for o in root.children if o.type == 'EMPTY']
        for parent in parents:
            for key, mat in MATS.items():
                objects = [o for o in parent.children if o.type == 'MESH' and o.data.materials and o.data.materials[0] == mat]
                if not objects:
                    continue
                bpy.ops.object.select_all(action='DESELECT')
                for o in objects:
                    o.select_set(True)
                bpy.context.view_layer.objects.active = objects[0]
                if len(objects) > 1:
                    bpy.ops.object.join()
                joined = bpy.context.object
                suffix = 'GlowShade' if key == 'glow' else ('MovingCraft' if parent != root else 'BodyCraft')
                joined.name = root.name + '__' + suffix
                joined.data.name = joined.name + '_Mesh'
                joined['components'] = [g.name for g in joined.vertex_groups]
                joined['atlas'] = 'Estate authored 4x4 PBR surface atlas (1024 color, 512 ORM/Normal)'
                tri = joined.modifiers.new('Export_triangles', 'TRIANGULATE')
                tri.quad_method = 'BEAUTY'
                bpy.ops.object.modifier_apply(modifier=tri.name)

        bpy.context.view_layer.update()
        points = [o.matrix_world @ v.co for o in root.children_recursive if o.type == 'MESH' for v in o.data.vertices]
        lo = Vector(tuple(min(p[i] for p in points) for i in range(3)))
        hi = Vector(tuple(max(p[i] for p in points) for i in range(3)))

        # Ground every prop at exact Y=0 in glTF, retaining identity root transform.
        if abs(lo.z) > 1e-7:
            ground_shift = -lo.z
            for child in root.children:
                if child.type == 'MESH':
                    child.data.transform(Matrix.Translation((0.0, 0.0, ground_shift)))
                else:
                    child.location.z += ground_shift
                    child['pivotPositionGLTF'] = [child.location.x, child.location.z, -child.location.y]
            hi.z += ground_shift
            lo.z = 0.0

        # Center the ground-contact footprint at X=0, Y=0.
        contact = [
            o.matrix_world @ v.co for o in root.children_recursive if o.type == 'MESH'
            for v in o.data.vertices if (o.matrix_world @ v.co).z < 0.08
        ]
        if contact:
            center_x = (min(p.x for p in contact) + max(p.x for p in contact)) * 0.5
            center_y = (min(p.y for p in contact) + max(p.y for p in contact)) * 0.5
            for child in root.children:
                if child.type == 'MESH':
                    child.data.transform(Matrix.Translation((-center_x, -center_y, 0.0)))
                else:
                    child.location.x -= center_x
                    child.location.y -= center_y
                    child['pivotPositionGLTF'] = [child.location.x, child.location.z, -child.location.y]
        root['dimensionsWHD'] = [round(hi.x - lo.x, 4), round(hi.z - lo.z, 4), round(hi.y - lo.y, 4)]
        root['origin'] = 'ground center; root identity; front +Z'


def patch_raw_glb(path):
    """Patch Toggle names, ORM occlusionTexture wiring, and copyright BEFORE meshopt."""
    b = path.read_bytes()
    assert b[:4] == b'glTF'
    jl = struct.unpack_from('<I', b, 12)[0]
    g = json.loads(b[20:20 + jl])
    binchunk = b[20 + jl:]
    for node in g['nodes']:
        if node.get('extras', {}).get('estateRole') == 'Toggle':
            node['name'] = 'Toggle'
    for mat in g.get('materials', []):
        pbr = mat.get('pbrMetallicRoughness', {})
        if 'metallicRoughnessTexture' in pbr:
            mat['occlusionTexture'] = {'index': pbr['metallicRoughnessTexture']['index'], 'strength': 0.8}
    g['asset']['copyright'] = 'Original AAA estate furniture geometry and procedural PBR atlas; generated locally in Blender 5.2, no third-party assets.'
    j = json.dumps(g, separators=(',', ':'), ensure_ascii=False).encode('utf-8')
    j += b' ' * ((-len(j)) % 4)
    path.write_bytes(
        struct.pack('<III', 0x46546c67, 2, 20 + len(j) + len(binchunk))
        + struct.pack('<II', len(j), 0x4e4f534a)
        + j + binchunk
    )


def optimize_glb_meshopt(path):
    """Compress geometry with KHR_mesh_quantization + EXT_meshopt_compression and textures with WebP.
    Preserves ALL 36 identity root nodes, Toggle pivots, extras/userData, and Estate_GlowSilk!
    """
    helper = WORK / 'optimize-estate.mjs'
    helper.write_text("""import sharp from 'sharp';
import { NodeIO, PropertyType } from '@gltf-transform/core';
import { KHRMeshQuantization, EXTMeshoptCompression, EXTTextureWebP } from '@gltf-transform/extensions';
import { dedup, weld, quantize, meshopt, prune } from '@gltf-transform/functions';
import { MeshoptEncoder } from 'meshoptimizer';

const [input, output] = process.argv.slice(2);
await MeshoptEncoder.ready;

const io = new NodeIO()
  .registerExtensions([KHRMeshQuantization, EXTMeshoptCompression, EXTTextureWebP])
  .registerDependencies({ 'meshopt.encoder': MeshoptEncoder });

const doc = await io.read(input);

// Optimize textures with crisp WebP (no 128-color normal banding!).
doc.createExtension(EXTTextureWebP).setRequired(true);
for (const tex of doc.getRoot().listTextures()) {
  const name = (tex.getName() || '').toLowerCase();
  const img = tex.getImage();
  if (!img) continue;
  let buf;
  if (name.includes('color')) {
    buf = await sharp(img).webp({ quality: 90, effort: 6 }).toBuffer();
  } else if (name.includes('normal')) {
    buf = await sharp(img).webp({ nearLossless: true, quality: 92, effort: 6 }).toBuffer();
  } else {
    buf = await sharp(img).webp({ nearLossless: true, quality: 90, effort: 6 }).toBuffer();
  }
  tex.setImage(buf).setMimeType('image/webp');
}

// Quantize & meshopt-compress mesh primitives while keeping root empties and Toggle pivots untouched.
await doc.transform(
  dedup(),
  weld(),
  quantize({
    quantizePosition: 14,
    quantizeNormal: 8,
    quantizeTexcoord: 12,
    cleanup: false,
  }),
  meshopt({ encoder: MeshoptEncoder, level: 'high' }),
  prune({
    propertyTypes: [PropertyType.ACCESSOR, PropertyType.BUFFER_VIEW, PropertyType.TEXTURE],
    keepAttributes: true,
    keepLeaves: true,
  }),
);

await io.write(output, doc);
console.log('OPTIMIZE_OK', output);
""", encoding='utf-8')
    raw = WORK / 'estate-furnishings.raw.glb'
    raw.write_bytes(path.read_bytes())
    node = shutil.which('node.exe') or shutil.which('node')
    if not node:
        raise RuntimeError('Local node.exe is required for gltf-transform meshopt compression.')
    res = subprocess.run([node, str(helper), str(raw), str(path)], cwd=str(ROOT), check=True, capture_output=True, text=True)
    if res.stdout:
        print(res.stdout.strip())
    if res.stderr:
        print(res.stderr.strip())


def audit_glb(path):
    b = path.read_bytes()
    assert b[:4] == b'glTF'
    jl = struct.unpack_from('<I', b, 12)[0]
    g = json.loads(b[20:20 + jl])

    roots = g['scenes'][g.get('scene', 0)]['nodes']
    expected = {f'estate_{kind}_{v}' for kind in KINDS for v in range(3)}
    actual = {g['nodes'][i]['name'] for i in roots}
    assert actual == expected, f'Root mismatch: missing={expected - actual}, extra={actual - expected}'

    def walk(i):
        n = g['nodes'][i]
        yield n
        for c in n.get('children', []):
            yield from walk(c)

    props = []
    for i in roots:
        root = g['nodes'][i]
        assert root.get('translation', [0, 0, 0]) == [0, 0, 0], f"{root['name']} translation={root.get('translation')}"
        assert root.get('scale', [1, 1, 1]) == [1, 1, 1], f"{root['name']} scale={root.get('scale')}"
        assert root.get('rotation', [0, 0, 0, 1]) == [0, 0, 0, 1], f"{root['name']} rotation={root.get('rotation')}"
        descendants = list(walk(i))
        meshes = [n for n in descendants if 'mesh' in n]
        primitives = [p for n in meshes for p in g['meshes'][n['mesh']]['primitives']]
        draws = len(primitives)
        tris = sum(g['accessors'][p['indices']]['count'] // 3 for p in primitives)
        assert 1 <= draws <= 4, (root['name'], draws)
        for p in primitives:
            assert {'POSITION', 'NORMAL', 'TEXCOORD_0'} <= p['attributes'].keys()
        toggles = [n for n in descendants if n.get('name') == 'Toggle']
        kind = root['extras']['kind']
        assert len(toggles) == (1 if kind in ('cabinet', 'chime') else 0), (root['name'], len(toggles))
        if toggles:
            te = toggles[0].get('extras', {})
            assert te.get('estateRole') == 'Toggle', (root['name'], te)
            assert 'actionAxis' in te and 'openRadians' in te and 'closedRadians' in te
        if kind in ('lantern', 'altar'):
            assert any('Glow' in g['materials'][p['material']]['name'] for p in primitives), f"{root['name']} missing Glow material"
        props.append({
            'name': root['name'],
            'kind': kind,
            'variant': root['extras']['variant'],
            'dimensionsWHD': root['extras']['dimensionsWHD'],
            'triangles': tris,
            'drawCalls': draws,
            'action': toggles[0].get('extras') if toggles else None,
            'hasGlow': any('Glow' in g['materials'][p['material']]['name'] for p in primitives),
            'referenceBrief': root['extras']['referenceBrief'],
            'components': root['extras']['components'],
        })

    # Verify extensions & materials.
    mats = g.get('materials', [])
    mat_names = [m['name'] for m in mats]
    assert 'Estate_SeasonalCraft_PBR' in mat_names and 'Estate_GlowSilk' in mat_names, mat_names
    for m in mats:
        pbr = m['pbrMetallicRoughness']
        assert 'baseColorTexture' in pbr and 'metallicRoughnessTexture' in pbr and 'normalTexture' in m and 'occlusionTexture' in m

    report = {
        'generator': 'Blender ' + bpy.app.version_string,
        'file': str(path),
        'bytes': path.stat().st_size,
        'megabytes': round(path.stat().st_size / 1048576.0, 3),
        'triangles': sum(p['triangles'] for p in props),
        'maxDrawCallsPerProp': max(p['drawCalls'] for p in props),
        'rootCount': len(roots),
        'extensionsUsed': g.get('extensionsUsed', []),
        'units': 'meters',
        'up': '+Y',
        'front': '+Z',
        'rootTransform': 'identity at ground',
        'materialNames': mat_names,
        'images': g.get('images', []),
        'props': sorted(props, key=lambda p: (KINDS.index(p['kind']), p['variant'])),
    }
    (WORK / 'asset-metrics.json').write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding='utf-8')
    print('ESTATE_METRICS:' + json.dumps({k: v for k, v in report.items() if k not in ('props', 'images')}))
    for p in report['props']:
        print('PROP_METRICS:' + json.dumps({k: v for k, v in p.items() if k not in ('referenceBrief', 'components')}))
    return report


# ---------------------------------------------------------------------------
# Labeled 3x12 Contact Sheet & High-Res Close-Up Studio Renderer
# ---------------------------------------------------------------------------

def draw_label(arr, text, x0=8, y0=8, scale=2):
    """Burn a crisp white-on-dark-pill label into the top-left of a rendered tile (y=0 is bottom in Blender)."""
    h, w = arr.shape[:2]
    text = text.upper()
    tw = len(text) * (6 * scale) + 8
    th = 7 * scale + 8
    top = h - y0
    bot = max(0, top - th)
    left = x0
    right = min(w, x0 + tw)
    # Translucent dark pill background.
    arr[bot:top, left:right, :3] *= 0.25
    cur_x = x0 + 4
    for ch in text:
        glyph = FONT_5X7.get(ch, FONT_5X7[' '])
        for row_i, row_str in enumerate(glyph):
            for col_i, bit in enumerate(row_str):
                if bit == '1':
                    py_top = top - 4 - row_i * scale
                    py_bot = py_top - scale
                    px_l = cur_x + col_i * scale
                    px_r = px_l + scale
                    if py_bot >= 0 and py_top <= h and px_l >= 0 and px_r <= w:
                        arr[py_bot:py_top, px_l:px_r, :3] = 0.96
        cur_x += 6 * scale


def compose_grid(paths, labels, cols, rows, res, out_path, pad=10, label_scale=2):
    sheet = np.ones((rows * (res + pad) + pad, cols * (res + pad) + pad, 4), dtype=np.float32) * 0.16
    sheet[:, :, 3] = 1.0
    for i, (path, label) in enumerate(zip(paths, labels)):
        im = bpy.data.images.load(str(path))
        arr = np.empty(res * res * 4, dtype=np.float32)
        im.pixels.foreach_get(arr)
        arr = arr.reshape(res, res, 4)
        draw_label(arr, label, x0=8, y0=8, scale=label_scale)
        col = i % cols
        row = (rows - 1) - (i // cols)
        x = pad + col * (res + pad)
        y = pad + row * (res + pad)
        sheet[y:y + res, x:x + res] = arr
        bpy.data.images.remove(im)
    im = bpy.data.images.new(out_path.stem, width=sheet.shape[1], height=sheet.shape[0], alpha=False)
    im.pixels.foreach_set(sheet.ravel())
    im.file_format = 'PNG'
    im.filepath_raw = str(out_path)
    im.save()
    bpy.data.images.remove(im)


def studio_render(work, res=320, closeup_res=512):
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'CPU'
    scene.cycles.samples = 24
    scene.cycles.use_denoising = True
    scene.cycles.max_bounces = 4
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = 'PNG'
    scene.render.image_settings.color_mode = 'RGB'
    scene.render.film_transparent = False
    scene.view_settings.view_transform = 'AgX'
    scene.render.threads_mode = 'FIXED'
    scene.render.threads = 8

    world = bpy.data.worlds.new('Estate_Studio_World')
    world.node_tree.nodes['Background'].inputs['Color'].default_value = (0.26, 0.29, 0.34, 1.0)
    world.node_tree.nodes['Background'].inputs['Strength'].default_value = 0.50
    scene.world = world

    me = bpy.data.meshes.new('_inspection_ground')
    me.from_pydata([(-200, -200, -0.002), (200, -200, -0.002), (200, 200, -0.002), (-200, 200, -0.002)], [], [(0, 1, 2, 3)])
    ground = bpy.data.objects.new('_inspection_ground', me)
    scene.collection.objects.link(ground)
    m = bpy.data.materials.new('_inspection_sand')
    bs = m.node_tree.nodes.get('Principled BSDF')
    bs.inputs['Base Color'].default_value = (0.20, 0.21, 0.225, 1.0)
    bs.inputs['Roughness'].default_value = 0.84
    me.materials.append(m)

    camdata = bpy.data.cameras.new('_inspection_camera')
    cam = bpy.data.objects.new('_inspection_camera', camdata)
    scene.collection.objects.link(cam)
    scene.camera = cam
    camdata.type = 'ORTHO'

    lights = []
    for name, pos, power, size, color in (
        ('key', (-3.2, -4.2, 5.2), 680, 4.0, (1.0, 0.88, 0.72)),
        ('fill', (4.2, -1.2, 3.2), 420, 3.2, (0.74, 0.84, 1.0)),
        ('rim', (0.0, 4.2, 4.2), 720, 3.0, (1.0, 0.89, 0.75)),
    ):
        ld = bpy.data.lights.new('_inspection_' + name, 'AREA')
        ld.energy = power
        ld.shape = 'DISK'
        ld.size = size
        ld.color = color
        lob = bpy.data.objects.new('_inspection_' + name, ld)
        scene.collection.objects.link(lob)
        lob.location = pos
        lob.rotation_euler = (Vector((0, 0, 0.65)) - lob.location).to_track_quat('-Z', 'Y').to_euler()
        lights.append(lob)

    renderdir = work / 'renders'
    closeupdir = work / 'closeups'
    renderdir.mkdir(parents=True, exist_ok=True)
    closeupdir.mkdir(parents=True, exist_ok=True)

    roots = [bpy.data.objects.get(f'estate_{k}_{v}') for v in range(3) for k in KINDS]

    def render_one(root, out_file, resolution, view_dir=Vector((2.9, -4.2, 2.5)), pad_mul=1.18):
        scene.render.resolution_x = scene.render.resolution_y = resolution
        for rr in roots:
            for ob in [rr] + list(rr.children_recursive):
                ob.hide_render = (rr != root)
        bpy.context.view_layer.update()
        pts = [ob.matrix_world @ Vector(c) for ob in root.children_recursive if ob.type == 'MESH' for c in ob.bound_box]
        lo = Vector(tuple(min(p[i] for p in pts) for i in range(3)))
        hi = Vector(tuple(max(p[i] for p in pts) for i in range(3)))
        center = (lo + hi) * 0.5
        size = hi - lo
        cam.location = center + view_dir.normalized() * 5.5
        cam.rotation_euler = (center - cam.location).to_track_quat('-Z', 'Y').to_euler()
        camdata.ortho_scale = max(size.z * 1.12, (size.x + size.y * 0.52) * 1.08, 0.78) * pad_mul
        scene.render.filepath = str(out_file)
        bpy.ops.render.render(write_still=True)

    # 1. Render all 36 props for the labeled 3x12 contact sheet.
    tiles = []
    labels = []
    for root in roots:
        out_p = renderdir / (root.name + '.png')
        render_one(root, out_p, res)
        tiles.append(out_p)
        labels.append(root.name.replace('estate_', ''))
    contact_path = work / 'furniture-contact.png'
    compose_grid(tiles, labels, cols=len(KINDS), rows=3, res=res, out_path=contact_path, pad=8, label_scale=2)
    print('ESTATE_CONTACT:' + str(contact_path))

    # 2. High-res 512px close-ups of fixed hero props + all 9 new props!
    scene.cycles.samples = 36
    fixed_names = [
        'estate_seat_0', 'estate_seat_2', 'estate_cabinet_1', 'estate_desk_0', 'estate_bed_0',
        'estate_vase_1', 'estate_vase_2', 'estate_planter_0', 'estate_planter_1', 'estate_planter_2',
    ]
    new_names = [f'estate_{k}_{v}' for v in range(3) for k in ('teatable', 'altar', 'bookshelf')]

    fixed_paths, fixed_labels = [], []
    for name in fixed_names:
        r_obj = bpy.data.objects[name]
        p_out = closeupdir / f'{name}.png'
        render_one(r_obj, p_out, closeup_res, view_dir=Vector((2.6, -4.4, 2.2)), pad_mul=1.12)
        fixed_paths.append(p_out)
        fixed_labels.append(name.replace('estate_', ''))
    compose_grid(fixed_paths, fixed_labels, cols=5, rows=2, res=closeup_res, out_path=work / 'fixed-props-closeups.png', pad=10, label_scale=3)

    new_paths, new_labels = [], []
    for name in new_names:
        r_obj = bpy.data.objects[name]
        p_out = closeupdir / f'{name}.png'
        render_one(r_obj, p_out, closeup_res, view_dir=Vector((2.6, -4.4, 2.1)), pad_mul=1.12)
        new_paths.append(p_out)
        new_labels.append(name.replace('estate_', ''))
    compose_grid(new_paths, new_labels, cols=3, rows=3, res=closeup_res, out_path=work / 'new-props-closeups.png', pad=10, label_scale=3)
    print('ESTATE_CLOSEUPS:' + str(work / 'fixed-props-closeups.png') + ',' + str(work / 'new-props-closeups.png'))

    for rr in roots:
        for ob in [rr] + list(rr.children_recursive):
            ob.hide_render = False
    for ob in [ground, cam] + lights:
        bpy.data.objects.remove(ob, do_unlink=True)


def run_look(work):
    helper = Path('C:/Users/User/.claude/skills/aaa-web-game/scripts/blender_look.py')
    look = runpy.run_path(str(helper))['look']
    for name in ('estate_seat_0', 'estate_cabinet_1', 'estate_teatable_0', 'estate_altar_0', 'estate_bookshelf_0'):
        look(
            target=name, out_dir=str(work / 'look' / name),
            views='three_quarter,side,game', modes='textured,clay,silhouette',
            res=256, engine='cycles', samples=8, prefix=name,
        )


def main():
    global WORK, PROPS
    a = args()
    WORK = Path(a.work).resolve()
    out = Path(a.out).resolve()
    if out != DEFAULT_OUT.resolve() or not any(WORK.is_relative_to(r) for r in ALLOWED_WORK_ROOTS):
        raise ValueError(f'Output must remain in assigned GLB/work directories. Got out={out}, work={WORK}')
    WORK.mkdir(parents=True, exist_ok=True)
    blend = WORK / 'estate-furnishings.blend'

    if a.render_only:
        bpy.ops.wm.open_mainfile(filepath=str(blend))
        PROPS = [bpy.data.objects[f'estate_{k}_{v}'] for k in KINDS for v in range(3)]
    else:
        bpy.ops.wm.read_factory_settings(use_empty=True)
        bpy.context.scene.unit_settings.system = 'METRIC'
        bpy.context.scene.unit_settings.scale_length = 1.0
        palette = bake_atlas(WORK)
        makers = (
            make_seat, make_desk, make_cabinet, make_bed, make_lantern, make_vase,
            make_screen, make_planter, make_chime, make_teatable, make_altar, make_bookshelf,
        )
        for maker in makers:
            for v in range(3):
                maker(v)
        consolidate()
        bpy.ops.object.select_all(action='DESELECT')
        for im in bpy.data.images:
            if im.source == 'FILE':
                im.pack()
        bpy.ops.wm.save_as_mainfile(filepath=str(blend))

        kwargs = {
            'filepath': str(out), 'export_format': 'GLB', 'export_yup': True,
            'export_extras': True, 'export_animations': False, 'export_cameras': False,
            'export_lights': False, 'export_apply': True, 'export_texcoords': True,
            'export_normals': True, 'export_materials': 'EXPORT', 'export_image_format': 'AUTO',
            'export_tangents': False, 'export_colors': False, 'export_keep_originals': False,
        }
        supported = bpy.ops.export_scene.gltf.get_rna_type().properties.keys()
        kwargs = {k: v for k, v in kwargs.items() if k in supported}
        bpy.ops.export_scene.gltf(**kwargs)

        patch_raw_glb(out)
        optimize_glb_meshopt(out)
        audit_glb(out)
        (WORK / 'atlas-palette.json').write_text(
            json.dumps({'layout': '4x4, bottom to top in Blender UV', 'tiles': palette}, indent=2),
            encoding='utf-8',
        )

    if a.render:
        studio_render(WORK, a.resolution, a.closeup_res)
    if a.look:
        run_look(WORK)


if __name__ == '__main__':
    main()
