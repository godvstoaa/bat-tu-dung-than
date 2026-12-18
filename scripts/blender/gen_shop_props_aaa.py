#!/usr/bin/env python3
"""
Huyen Quan Online — AAA Shop Architectural Framing, 16 Hero Trade Galleries & 10 Buyable Product Meshes
Blender 5.3+ Cycles GPU (OPTIX/CUDA RTX 4070) -> public/models/shop-props-aaa.glb

32 sculpted, richly detailed PBR assets sharing 1 baked 1024x1024 4x4 PBR atlas
(ShopProps_Atlas) + 1 warm emissive material (ShopProps_Glow) + BVH vertex Contact AO.
Lazily loaded ONLY when entering a shop (0 bytes added to world boot).

Usage:
  blender --background --factory-startup --python scripts/blender/gen_shop_props_aaa.py -- \
    --out public/models/shop-props-aaa.glb --work output/shop-aaa-v2-2026-11-27 --review
"""
import argparse
import json
import math
import os
import struct
import subprocess
import sys
import time
from pathlib import Path

import bmesh
import bpy
import numpy as np
from mathutils import Euler, Matrix, Vector
from mathutils.bvhtree import BVHTree

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
P = argparse.ArgumentParser()
P.add_argument('--out', default='public/models/shop-props-aaa.glb')
P.add_argument('--work', default='output/shop-aaa-v2-2026-11-27')
P.add_argument('--review', action='store_true')
P.add_argument('--reuse-bake', action='store_true')
P.add_argument('--skip-export', action='store_true')
A = P.parse_args(argv)

REPO = Path(__file__).resolve().parents[2]
OUT = (REPO / A.out).resolve()
WORK = (REPO / A.work).resolve()
OUT.parent.mkdir(parents=True, exist_ok=True)
WORK.mkdir(parents=True, exist_ok=True)

bpy.ops.wm.read_factory_settings(use_empty=True)
SCENE = bpy.context.scene
SCENE.render.engine = 'CYCLES'


def configure_cycles_gpu():
    prefs = bpy.context.preferences.addons.get('cycles')
    if prefs:
        cp = prefs.preferences
        for backend in ('OPTIX', 'CUDA'):
            try:
                cp.compute_device_type = backend
                cp.get_devices()
                gpu_devs = [d for d in cp.devices if d.type != 'CPU']
                if gpu_devs:
                    for d in cp.devices:
                        d.use = (d.type != 'CPU')
                    SCENE.cycles.device = 'GPU'
                    print(f'CYCLES_DEVICE: GPU ({backend}: {gpu_devs[0].name})', flush=True)
                    return
            except Exception:
                pass
    SCENE.cycles.device = 'CPU'
    print('CYCLES_DEVICE: CPU fallback', flush=True)


configure_cycles_gpu()
SCENE.cycles.use_adaptive_sampling = True
SCENE.cycles.use_denoising = False
SCENE.view_settings.view_transform = 'Standard'
SCENE.view_settings.look = 'None'

# 4x4 Seamless Procedural Material Swatch Atlas (1024x1024)
ATLAS_SIZE = 1024
GRID_COLS, GRID_ROWS = 4, 4

T_ROSEWOOD  = 0   # Rich carved rosewood
T_WALNUT    = 1   # Aged warm walnut / cedar
T_LACQUER   = 2   # Imperial cinnabar lacquer
T_GOLD      = 3   # Burnished temple gold leaf
T_BRASS     = 4   # Cast antique brass / bronze
T_IRON      = 5   # Hammered wrought iron / steel
T_STONE     = 6   # Carved dark bluestone / karst rock
T_CLAY      = 7   # Terracotta / raw kiln clay
T_PORCELAIN = 8   # Ming glazed porcelain white
T_CELADON   = 9   # Longquan celadon jade green
T_CRIMSON   = 10  # Embroidered crimson brocade
T_TEAL      = 11  # Indigo-teal brocade silk
T_PAPER     = 12  # Warm Xuan rice paper / parchment
T_BAMBOO    = 13  # Woven golden bamboo
T_FOLIAGE   = 14  # Deep pine / botanical green
T_GLOW      = 15  # Warm amber lantern & ember glow


def make_source_material(name, base_a, base_b, rough_a, rough_b, metal=0.0,
                         scale=18.0, stretch=(1.0, 1.0, 1.0), bump=0.14,
                         grain='noise', glow=0.0):
    m = bpy.data.materials.new(name)
    if bpy.app.version < (5, 0, 0):
        m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    out.name = 'Material Output'
    bs = nt.nodes.new('ShaderNodeBsdfPrincipled')
    bs.name = 'Principled BSDF'
    nt.links.new(bs.outputs[0], out.inputs['Surface'])

    tc = nt.nodes.new('ShaderNodeTexCoord')
    mp = nt.nodes.new('ShaderNodeMapping')
    mp.inputs['Scale'].default_value = stretch
    nt.links.new(tc.outputs['Object'], mp.inputs['Vector'])

    if grain == 'wood':
        tex = nt.nodes.new('ShaderNodeTexWave')
        tex.wave_type = 'BANDS'
        tex.bands_direction = 'X'
        tex.inputs['Scale'].default_value = scale * 0.45
        tex.inputs['Distortion'].default_value = 5.5
        tex.inputs['Detail'].default_value = 7.0
        nt.links.new(mp.outputs['Vector'], tex.inputs['Vector'])
        fac = tex.outputs['Fac']
    elif grain == 'weave':
        w1 = nt.nodes.new('ShaderNodeTexWave')
        w1.wave_type = 'BANDS'
        w1.bands_direction = 'X'
        w1.inputs['Scale'].default_value = scale
        nt.links.new(mp.outputs['Vector'], w1.inputs['Vector'])
        w2 = nt.nodes.new('ShaderNodeTexWave')
        w2.wave_type = 'BANDS'
        w2.bands_direction = 'Y'
        w2.inputs['Scale'].default_value = scale
        nt.links.new(mp.outputs['Vector'], w2.inputs['Vector'])
        mix_w = nt.nodes.new('ShaderNodeMath')
        mix_w.operation = 'MULTIPLY'
        nt.links.new(w1.outputs['Fac'], mix_w.inputs[0])
        nt.links.new(w2.outputs['Fac'], mix_w.inputs[1])
        fac = mix_w.outputs['Value']
    elif grain == 'stone':
        vor = nt.nodes.new('ShaderNodeTexVoronoi')
        vor.feature = 'DISTANCE_TO_EDGE'
        vor.inputs['Scale'].default_value = scale * 0.55
        nt.links.new(mp.outputs['Vector'], vor.inputs['Vector'])
        noi = nt.nodes.new('ShaderNodeTexNoise')
        noi.inputs['Scale'].default_value = scale
        noi.inputs['Detail'].default_value = 8.0
        nt.links.new(mp.outputs['Vector'], noi.inputs['Vector'])
        mix_s = nt.nodes.new('ShaderNodeMix')
        mix_s.data_type = 'FLOAT'
        mix_s.inputs['Factor'].default_value = 0.48
        nt.links.new(vor.outputs['Distance'], mix_s.inputs['A'])
        nt.links.new(noi.outputs['Fac'], mix_s.inputs['B'])
        fac = mix_s.outputs['Result']
    else:
        noi = nt.nodes.new('ShaderNodeTexNoise')
        noi.inputs['Scale'].default_value = scale
        noi.inputs['Detail'].default_value = 7.0
        noi.inputs['Roughness'].default_value = 0.62
        nt.links.new(mp.outputs['Vector'], noi.inputs['Vector'])
        fac = noi.outputs['Fac']

    col = nt.nodes.new('ShaderNodeMix')
    col.data_type = 'RGBA'
    col.inputs['A'].default_value = (*base_a, 1.0)
    col.inputs['B'].default_value = (*base_b, 1.0)
    nt.links.new(fac, col.inputs['Factor'])
    nt.links.new(col.outputs['Result'], bs.inputs['Base Color'])

    rgh = nt.nodes.new('ShaderNodeMapRange')
    rgh.inputs['To Min'].default_value = rough_a
    rgh.inputs['To Max'].default_value = rough_b
    nt.links.new(fac, rgh.inputs['Value'])
    nt.links.new(rgh.outputs['Result'], bs.inputs['Roughness'])
    bs.inputs['Metallic'].default_value = metal

    ao_n = nt.nodes.new('ShaderNodeMapRange')
    ao_n.name = 'MicroAO'
    ao_n.inputs['To Min'].default_value = 0.84
    ao_n.inputs['To Max'].default_value = 1.0
    nt.links.new(fac, ao_n.inputs['Value'])

    if bump > 0:
        bmp = nt.nodes.new('ShaderNodeBump')
        bmp.inputs['Strength'].default_value = bump
        bmp.inputs['Distance'].default_value = 0.012
        nt.links.new(fac, bmp.inputs['Height'])
        nt.links.new(bmp.outputs['Normal'], bs.inputs['Normal'])

    if glow > 0:
        bs.inputs['Emission Color'].default_value = (*base_a, 1.0)
        bs.inputs['Emission Strength'].default_value = glow
    return m


SOURCE_MATS = [
    make_source_material('sp_rosewood',  (0.22, 0.09, 0.05), (0.35, 0.16, 0.09), 0.34, 0.56, 0.0,  16, (1, 5, 1), 0.16, 'wood'),
    make_source_material('sp_walnut',    (0.34, 0.20, 0.11), (0.48, 0.31, 0.18), 0.50, 0.72, 0.0,  14, (1, 4, 1), 0.18, 'wood'),
    make_source_material('sp_lacquer',   (0.56, 0.11, 0.08), (0.72, 0.18, 0.12), 0.18, 0.34, 0.04, 18, (1, 1, 1), 0.06, 'noise'),
    make_source_material('sp_gold',      (0.84, 0.65, 0.24), (0.94, 0.78, 0.36), 0.20, 0.36, 0.88, 22, (1, 1, 1), 0.08, 'noise'),
    make_source_material('sp_brass',     (0.60, 0.45, 0.19), (0.76, 0.59, 0.27), 0.26, 0.46, 0.84, 24, (1, 1, 1), 0.11, 'noise'),
    make_source_material('sp_iron',      (0.18, 0.19, 0.21), (0.34, 0.36, 0.39), 0.30, 0.56, 0.88, 26, (1, 1, 1), 0.18, 'noise'),
    make_source_material('sp_stone',     (0.36, 0.35, 0.33), (0.50, 0.49, 0.46), 0.70, 0.88, 0.0,  16, (1, 1, 1), 0.24, 'stone'),
    make_source_material('sp_clay',      (0.54, 0.32, 0.20), (0.68, 0.44, 0.28), 0.64, 0.84, 0.0,  20, (1, 1, 1), 0.20, 'noise'),
    make_source_material('sp_porcelain', (0.86, 0.87, 0.88), (0.94, 0.94, 0.92), 0.12, 0.24, 0.02, 22, (1, 1, 1), 0.04, 'noise'),
    make_source_material('sp_celadon',   (0.45, 0.68, 0.61), (0.60, 0.80, 0.72), 0.14, 0.28, 0.02, 20, (1, 1, 1), 0.05, 'noise'),
    make_source_material('sp_crimson',   (0.62, 0.15, 0.14), (0.78, 0.24, 0.19), 0.72, 0.90, 0.0,  28, (1, 1, 1), 0.14, 'weave'),
    make_source_material('sp_teal',      (0.16, 0.39, 0.46), (0.26, 0.54, 0.60), 0.70, 0.88, 0.0,  28, (1, 1, 1), 0.14, 'weave'),
    make_source_material('sp_paper',     (0.84, 0.78, 0.66), (0.92, 0.87, 0.76), 0.78, 0.94, 0.0,  24, (1, 1, 1), 0.09, 'noise'),
    make_source_material('sp_bamboo',    (0.64, 0.54, 0.30), (0.78, 0.67, 0.41), 0.54, 0.76, 0.0,  26, (1, 6, 1), 0.20, 'weave'),
    make_source_material('sp_foliage',   (0.20, 0.39, 0.18), (0.34, 0.54, 0.25), 0.64, 0.86, 0.0,  22, (1, 1, 1), 0.16, 'noise'),
    make_source_material('sp_glow',      (1.00, 0.76, 0.38), (1.00, 0.90, 0.66), 0.34, 0.48, 0.0,  16, (1, 1, 1), 0.04, 'noise', glow=1.6),
]

ASSETS = []
PARTS = []


def activate(obs):
    bpy.ops.object.select_all(action='DESELECT')
    for ob in obs:
        ob.select_set(True)
    if obs:
        bpy.context.view_layer.objects.active = obs[0]


def tile_bounds(tile):
    c, r = tile % GRID_COLS, tile // GRID_COLS
    pad = 0.032 / GRID_COLS
    return (c / GRID_COLS + pad, r / GRID_ROWS + pad,
            (c + 1) / GRID_COLS - pad, (r + 1) / GRID_ROWS - pad)


def box_project_uv(me, tile):
    u0, v0, u1, v1 = tile_bounds(tile)
    du, dv = u1 - u0, v1 - v0
    uv = me.uv_layers.active or me.uv_layers.new(name='UVMap')
    for p in me.polygons:
        n = p.normal
        ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
        for li in p.loop_indices:
            co = me.vertices[me.loops[li].vertex_index].co
            if az >= ax and az >= ay:
                s, t = co.x, co.y
            elif ax >= ay:
                s, t = co.y, co.z
            else:
                s, t = co.x, co.z
            u = abs(((s * 0.55) % 2.0) - 1.0)
            v = abs(((t * 0.55) % 2.0) - 1.0)
            uv.data[li].uv = (u0 + u * du, v0 + v * dv)


def mesh_ob(name, verts, faces, tile, smooth=True, closed=True):
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    bm = bmesh.new()
    bm.from_mesh(me)
    if closed:
        bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    bm.to_mesh(me)
    bm.free()
    me.materials.append(SOURCE_MATS[tile])
    if smooth:
        me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    box_project_uv(me, tile)
    ob = bpy.data.objects.new(name, me)
    SCENE.collection.objects.link(ob)
    PARTS.append(ob)
    return ob


def cbox(name, size, loc, tile, bevel=0.012, rot=(0.0, 0.0, 0.0), smooth=False):
    sx, sy, sz = size
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=(sx, sy, sz), verts=bm.verts)
    b = min(bevel, min(sx, sy, sz) * 0.30)
    if b > 0.0012:
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=b, segments=1, affect='EDGES', clamp_overlap=True)
    m = Matrix.Translation(loc) @ Euler(rot, 'XYZ').to_matrix().to_4x4()
    bmesh.ops.transform(bm, matrix=m, verts=bm.verts)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    me.materials.append(SOURCE_MATS[tile])
    if smooth:
        me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    box_project_uv(me, tile)
    ob = bpy.data.objects.new(name, me)
    SCENE.collection.objects.link(ob)
    PARTS.append(ob)
    return ob


def lathe(name, profile, loc, tile, seg=12, rot=(0.0, 0.0, 0.0), cap_bot=True, cap_top=True, smooth=True):
    verts, faces = [], []
    m = Matrix.Translation(loc) @ Euler(rot, 'XYZ').to_matrix().to_4x4()
    for r, z in profile:
        rr = max(0.002, r)
        for i in range(seg):
            a = i * math.tau / seg
            verts.append(tuple(m @ Vector((rr * math.cos(a), rr * math.sin(a), z))))
    n = len(profile)
    for j in range(n - 1):
        for i in range(seg):
            faces.append((j * seg + i, j * seg + (i + 1) % seg, (j + 1) * seg + (i + 1) % seg, (j + 1) * seg + i))
    if cap_bot:
        faces.append(tuple(reversed(range(seg))))
    if cap_top:
        faces.append(tuple((n - 1) * seg + i for i in range(seg)))
    return mesh_ob(name, verts, faces, tile, smooth=smooth, closed=cap_bot and cap_top)


def tube(name, pts, radii, tile, seg=6, closed_caps=True, smooth=True):
    n = len(pts)
    r_list = [float(radii)] * n if isinstance(radii, (int, float)) else list(radii)
    pts_v = [Vector(p) for p in pts]
    verts, faces = [], []
    prev_n = None
    for idx, p in enumerate(pts_v):
        if idx == 0:
            tan = (pts_v[1] - pts_v[0]).normalized()
        elif idx == n - 1:
            tan = (pts_v[-1] - pts_v[-2]).normalized()
        else:
            tan = (pts_v[idx + 1] - pts_v[idx - 1]).normalized()
        ref = Vector((0, 0, 1)) if abs(tan.z) < 0.85 else Vector((1, 0, 0))
        if prev_n is None:
            norm = tan.cross(ref).normalized()
        else:
            norm = prev_n - tan * prev_n.dot(tan)
            norm = norm.normalized() if norm.length > 1e-5 else tan.cross(ref).normalized()
        prev_n = norm
        bino = tan.cross(norm).normalized()
        r = max(0.003, r_list[idx])
        for i in range(seg):
            a = i * math.tau / seg
            verts.append(tuple(p + norm * (r * math.cos(a)) + bino * (r * math.sin(a))))
    for j in range(n - 1):
        for i in range(seg):
            faces.append((j * seg + i, j * seg + (i + 1) % seg, (j + 1) * seg + (i + 1) % seg, (j + 1) * seg + i))
    if closed_caps:
        faces += [tuple(reversed(range(seg))), tuple((n - 1) * seg + i for i in range(seg))]
    return mesh_ob(name, verts, faces, tile, smooth=smooth, closed=closed_caps)


def finish_asset(name, ground=True):
    global PARTS
    assert PARTS, f'{name}: no parts built'
    activate(PARTS)
    if len(PARTS) > 1:
        bpy.ops.object.join()
    ob = bpy.context.view_layer.objects.active
    ob.name = name
    ob.data.name = name + '_mesh'
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bmesh.ops.triangulate(bm, faces=list(bm.faces))
    bm.to_mesh(ob.data)
    bm.free()
    vs = [v.co for v in ob.data.vertices]
    cx = 0.5 * (min(v.x for v in vs) + max(v.x for v in vs))
    cy = 0.5 * (min(v.y for v in vs) + max(v.y for v in vs))
    mz = min(v.z for v in vs) if ground else 0.0
    for v in ob.data.vertices:
        v.co.x -= cx
        v.co.y -= cy
        v.co.z -= mz
    ob.data.update()
    ASSETS.append(ob)
    PARTS = []
    return ob


# ============================================================================
#  A. ARCHITECTURAL FRAMING & AMBIENT SET DRESSING (6)
# ============================================================================
def build_moon_arch():
    """Carved rosewood Nguyet Mon partition archway with pierced circular arch & lattice spandrels."""
    W, D, H = 5.40, 0.34, 3.55
    # Left & right structural piers with stepped plinths (leaving 3.0m clear walk center!)
    for sx in (-1, 1):
        cbox('plinth', (1.18, D + 0.08, 0.14), (sx * 2.11, 0, 0.07), T_STONE, 0.015)
        cbox('outer_post', (0.16, D, H - 0.14), (sx * 2.62, 0, 0.14 + (H - 0.14) / 2), T_ROSEWOOD, 0.014)
        cbox('inner_post', (0.14, D - 0.04, 2.75), (sx * 1.56, 0, 0.14 + 2.75 / 2), T_ROSEWOOD, 0.012)
        cbox('dado', (0.96, 0.16, 0.72), (sx * 2.09, 0, 0.50), T_WALNUT, 0.010)
        cbox('dado_trim', (0.98, 0.20, 0.06), (sx * 2.09, 0, 0.88), T_LACQUER, 0.008)
        # Decorative lattice fretwork inside side wing panels (0.90..2.85)
        for kz in (1.28, 1.72, 2.16, 2.60):
            cbox('hlat', (0.94, 0.05, 0.045), (sx * 2.09, 0, kz), T_ROSEWOOD, 0.005)
        for kx in (-0.28, 0.0, 0.28):
            cbox('vlat', (0.045, 0.05, 1.92), (sx * 2.09 + kx, 0, 1.88), T_ROSEWOOD, 0.005)
        # Decorative gold diamond medallion at center of each lattice bay
        cbox('med', (0.28, 0.07, 0.28), (sx * 2.09, 0, 1.94), T_GOLD, 0.008, rot=(0, math.pi / 4, 0))
    # Upper header lintel + carved frieze + curved moon-arch ring across the 3.0m opening
    cbox('lintel_lo', (W, D, 0.14), (0, 0, 2.94), T_ROSEWOOD, 0.014)
    cbox('lintel_hi', (W + 0.18, D + 0.08, 0.16), (0, 0, H - 0.08), T_LACQUER, 0.016)
    for kx in (-1.8, -0.9, 0.0, 0.9, 1.8):
        cbox('frieze', (0.14, 0.14, 0.42), (kx, 0, 3.22), T_GOLD if kx == 0 else T_ROSEWOOD, 0.008)
    # Curved archway ring spanning x in [-1.56..+1.56], rising from z=1.95 to z=2.92
    pts = []
    for i in range(13):
        a = math.pi * (i / 12.0)
        pts.append((math.cos(a) * 1.54, 0.0, 1.96 + math.sin(a) * 0.96))
    tube('arch_ring', pts, 0.075, T_LACQUER, seg=8)
    tube('arch_gold', [(p[0] * 0.94, 0.0, 1.96 + (p[2] - 1.96) * 0.94) for p in pts], 0.030, T_GOLD, seg=6)
    return finish_asset('sp_moon_arch')


def build_wall_panel_bay():
    """Carved wooden architectural wall bay: dark wainscoting + carved frame + glowing window lattice."""
    W, D, H = 2.60, 0.16, 2.75
    cbox('base', (W, D, 0.12), (0, 0, 0.06), T_ROSEWOOD, 0.010)
    cbox('dado', (W - 0.08, 0.10, 0.78), (0, 0.02, 0.51), T_WALNUT, 0.008)
    cbox('chair_rail', (W + 0.04, D + 0.02, 0.08), (0, 0, 0.92), T_ROSEWOOD, 0.010)
    for sx in (-1.22, 0.0, 1.22):
        cbox('pilaster', (0.12, D, H - 0.12), (sx, 0, 0.12 + (H - 0.12) / 2), T_ROSEWOOD, 0.010)
        cbox('p_cap', (0.16, D + 0.04, 0.08), (sx, 0, H - 0.14), T_BRASS, 0.006)
    cbox('cornice', (W + 0.06, D + 0.04, 0.11), (0, 0, H - 0.055), T_ROSEWOOD, 0.012)
    # Recessed decorative wainscoting moldings (2 lower panels)
    for bx in (-0.61, 0.61):
        cbox('w_in', (0.94, 0.04, 0.54), (bx, -0.04, 0.52), T_ROSEWOOD, 0.006)
        cbox('w_boss', (0.20, 0.03, 0.12), (bx, -0.06, 0.52), T_BRASS, 0.004)
        # Upper carved lattice fretwork frame
        cbox('up_bg', (1.02, 0.03, 1.54), (bx, 0.04, 1.76), T_PAPER, 0.003)
        for kz in (1.28, 1.76, 2.24):
            cbox('uh', (1.04, 0.06, 0.045), (bx, -0.01, kz), T_ROSEWOOD, 0.004)
        for dx in (-0.32, 0.0, 0.32):
            cbox('uv', (0.045, 0.06, 1.54), (bx + dx, -0.01, 1.76), T_ROSEWOOD, 0.004)
    return finish_asset('sp_wall_panel_bay')


def build_ceiling_truss():
    """Carved timber roof tie-beam with stepped dougong corbel brackets & gilded medallions."""
    W = 3.80
    cbox('main_beam', (W, 0.26, 0.26), (0, 0, 0.44), T_ROSEWOOD, 0.016)
    cbox('top_purlin', (W - 0.4, 0.20, 0.16), (0, 0, 0.74), T_LACQUER, 0.012)
    cbox('center_king', (0.24, 0.22, 0.36), (0, 0, 0.62), T_ROSEWOOD, 0.010)
    cbox('gold_crest', (0.32, 0.28, 0.16), (0, 0, 0.44), T_GOLD, 0.008)
    for sx in (-1.55, -0.82, 0.82, 1.55):
        cbox('corbel1', (0.26, 0.34, 0.12), (sx, 0, 0.26), T_LACQUER, 0.008)
        cbox('corbel2', (0.18, 0.26, 0.12), (sx, 0, 0.14), T_GOLD, 0.008)
        lathe('drop', [(0.055, 0), (0.04, 0.08), (0.06, 0.14)], (sx, 0, 0.0), T_BRASS, seg=8)
    return finish_asset('sp_ceiling_truss')


def build_floor_brazier():
    """Ornate cast-bronze tripod floor brazier with cabriole legs, side rings & glowing coal mound."""
    # 3 curved bronze cabriole legs + lower ring brace
    for k in range(3):
        a = k * math.tau / 3.0
        cx, cy = math.cos(a), math.sin(a)
        tube('leg', [(cx * 0.28, cy * 0.28, 0.0), (cx * 0.22, cy * 0.22, 0.28), (cx * 0.26, cy * 0.26, 0.56)], [0.036, 0.028, 0.034], T_BRASS, seg=8)
        lathe('paw', [(0.05, 0), (0.04, 0.04)], (cx * 0.28, cy * 0.28, 0.0), T_GOLD, seg=8)
    lathe('brace', [(0.23, 0), (0.23, 0.035)], (0, 0, 0.24), T_IRON, seg=14)
    # Flared fluted bronze cauldron bowl + side lion rings
    lathe('bowl', [(0.16, 0), (0.28, 0.08), (0.33, 0.22), (0.31, 0.30), (0.35, 0.34)], (0, 0, 0.48), T_BRASS, seg=14)
    lathe('rim', [(0.36, 0), (0.36, 0.045)], (0, 0, 0.80), T_GOLD, seg=14)
    for sx in (-1, 1):
        lathe('ring', [(0.06, 0), (0.06, 0.02)], (sx * 0.35, 0, 0.68), T_GOLD, seg=10, rot=(0, math.pi / 2, 0))
    # Glowing charcoal mound inside bowl
    lathe('coals', [(0.26, 0), (0.24, 0.06), (0.16, 0.11), (0.05, 0.14)], (0, 0, 0.74), T_GLOW, seg=10)
    return finish_asset('sp_floor_brazier')


def build_wood_screen_tall():
    """3-panel hinged carved rosewood standing screen with painted silk panels & brass hinges."""
    H = 2.05
    panels = [(-0.72, 0.12, 0.32), (0.0, 0.0, 0.0), (0.72, 0.12, -0.32)]
    for px, py, rz in panels:
        m_r = (0.0, 0.0, rz)
        # Panel frame + painted Xuan paper insert + lower carved dado
        cbox('fr', (0.68, 0.055, H), (px, py, H / 2 + 0.04), T_ROSEWOOD, 0.008, rot=m_r)
        cbox('silk', (0.54, 0.062, 1.24), (px, py, 1.24), T_PAPER, 0.003, rot=m_r)
        cbox('dado', (0.54, 0.064, 0.42), (px, py, 0.34), T_LACQUER, 0.005, rot=m_r)
        cbox('gold_in', (0.32, 0.068, 0.18), (px, py, 0.34), T_GOLD, 0.004, rot=m_r)
        # Decorative mountain-and-blossom relief lines on silk
        cbox('art1', (0.38, 0.066, 0.16), (px, py, 0.92), T_TEAL, 0.003, rot=(0, 0.12, rz))
        cbox('art2', (0.28, 0.066, 0.14), (px, py, 1.06), T_CELADON, 0.003, rot=(0, -0.10, rz))
        cbox('art3', (0.10, 0.068, 0.10), (px, py, 1.56), T_CRIMSON, 0.004, rot=m_r)
    for hx in (-0.36, 0.36):
        for hz in (0.45, 1.65):
            cbox('hinge', (0.05, 0.07, 0.10), (hx, 0.04, hz), T_BRASS, 0.004)
    return finish_asset('sp_wood_screen_tall')


def build_hanging_sign_rack():
    """Carved timber crossbeam suspending 5 lacquered shop specialty plaques (thuy bai)."""
    W = 2.60
    cbox('beam', (W, 0.12, 0.12), (0, 0, 1.06), T_ROSEWOOD, 0.012)
    cbox('cap', (W + 0.16, 0.16, 0.07), (0, 0, 1.15), T_LACQUER, 0.010)
    for sx in (-1.24, 1.24):
        lathe('fin', [(0.05, 0), (0.07, 0.06), (0.03, 0.12)], (sx, 0, 1.16), T_GOLD, seg=8)
    for i in range(5):
        px = -0.96 + i * 0.48
        ph = 0.78 + (i % 2) * 0.12
        tile = T_LACQUER if i % 2 == 0 else T_ROSEWOOD
        tube('hook', [(px, 0, 1.02), (px, 0, 0.90)], 0.012, T_BRASS, seg=5)
        cbox('plq', (0.34, 0.045, ph), (px, 0, 0.90 - ph / 2), tile, 0.006)
        cbox('trm', (0.26, 0.052, ph - 0.10), (px, 0, 0.90 - ph / 2), T_GOLD, 0.004)
        cbox('inn', (0.22, 0.056, ph - 0.16), (px, 0, 0.90 - ph / 2), tile, 0.003)
    return finish_asset('sp_hanging_sign_rack')


# ============================================================================
#  B. 16 MONUMENTAL BESPOKE TRADE WALL GALLERIES & HERO INSTALLATIONS (16)
# ============================================================================
def build_loren_armory_wall():
    """Blacksmith grand armory wall rack: 2 halberds, 3 broadswords, bronze shield, helmet & tongs."""
    W, D, H = 2.38, 0.58, 2.36
    for sx in (-1.08, 1.08):
        cbox('foot', (0.16, D, 0.12), (sx, 0, 0.06), T_WALNUT, 0.012)
        cbox('post', (0.12, 0.12, H - 0.12), (sx, 0, 0.12 + (H - 0.12) / 2), T_WALNUT, 0.010)
    cbox('back', (W - 0.24, 0.06, H - 0.26), (0, 0.18, H / 2 + 0.04), T_WALNUT, 0.008)
    cbox('crown', (W + 0.12, 0.24, 0.14), (0, 0.12, H - 0.07), T_IRON, 0.012)
    cbox('shelf', (W - 0.16, D - 0.10, 0.07), (0, 0, 0.34), T_WALNUT, 0.008)
    for rz in (0.98, 1.56):
        cbox('rail', (W - 0.22, 0.06, 0.07), (0, 0.12, rz), T_IRON, 0.006)
    # 2 tall polearm halberds flanking outer bays
    for sx in (-0.82, 0.82):
        tube('shaft', [(sx, 0.04, 0.38), (sx, 0.04, 2.18)], 0.022, T_ROSEWOOD, seg=8)
        cbox('spear', (0.08, 0.024, 0.34), (sx, 0.04, 2.14), T_IRON, 0.005)
        cbox('cres', (0.18, 0.022, 0.22), (sx + (0.09 if sx < 0 else -0.09), 0.04, 1.98), T_IRON, 0.006, rot=(0, 0.3, 0))
        cbox('tas', (0.07, 0.07, 0.14), (sx, 0.04, 1.82), T_CRIMSON, 0.008)
    # Central embossed round bronze shield + 2 crossed swords behind it
    lathe('shield', [(0.34, 0), (0.36, 0.05), (0.28, 0.09), (0.10, 0.12)], (0, 0.05, 1.54), T_BRASS, seg=14, rot=(-math.pi / 2, 0, 0))
    lathe('boss', [(0.11, 0), (0.06, 0.06)], (0, -0.05, 1.54), T_GOLD, seg=10, rot=(-math.pi / 2, 0, 0))
    for sgn in (-1, 1):
        cbox('xsw', (0.06, 0.022, 1.18), (0, 0.11, 1.54), T_IRON, 0.004, rot=(0, sgn * 0.62, 0))
        cbox('xgrd', (0.18, 0.036, 0.045), (-sgn * 0.28, 0.11, 1.14), T_GOLD, 0.004, rot=(0, sgn * 0.62, 0))
    # Horizontal forged broadsword on lower rack + iron helmet & ingot stack on bottom shelf
    cbox('hsw', (1.18, 0.03, 0.065), (0, 0.04, 0.98), T_IRON, 0.004)
    cbox('hg', (0.05, 0.05, 0.20), (-0.42, 0.04, 0.98), T_GOLD, 0.004)
    lathe('helm', [(0.16, 0), (0.17, 0.10), (0.14, 0.22), (0.04, 0.28)], (-0.42, -0.02, 0.38), T_IRON, seg=12)
    for k in range(3):
        cbox('ingot', (0.30, 0.12, 0.08), (0.32 + (k % 2) * 0.14, -0.04, 0.42 + (k // 2) * 0.085), T_IRON, 0.010)
    return finish_asset('sp_loren_armory_wall')


def build_loren_grindstone():
    """Pedal-driven wet sandstone grinding wheel in timber trough + stacked iron ingots + bucket."""
    # Heavy oak A-frame trough
    for sx in (-0.44, 0.44):
        for sy in (-0.28, 0.28):
            cbox('leg', (0.09, 0.09, 0.68), (sx, sy, 0.34), T_WALNUT, 0.008)
    cbox('trough', (1.06, 0.62, 0.26), (0, 0, 0.68), T_WALNUT, 0.012)
    cbox('water', (0.90, 0.46, 0.04), (0, 0, 0.78), T_TEAL, 0.004)
    # Massive circular sandstone grinding wheel on iron axle + hand crank
    lathe('wheel', [(0.38, 0), (0.38, 0.16)], (-0.12, 0, 0.88), T_STONE, seg=18, rot=(math.pi / 2, 0, 0))
    tube('axle', [(-0.12, -0.36, 0.88), (-0.12, 0.36, 0.88)], 0.032, T_IRON, seg=8)
    tube('crank', [(-0.12, -0.36, 0.88), (0.04, -0.36, 0.74), (0.04, -0.50, 0.74)], 0.022, T_IRON, seg=6)
    # Glowing freshly ground blade resting on tool rest + side quenching pail
    cbox('rest', (0.28, 0.42, 0.05), (0.34, 0, 0.84), T_IRON, 0.005)
    cbox('blade', (0.54, 0.06, 0.024), (0.30, 0.02, 0.89), T_GLOW, 0.004, rot=(0, 0, 0.18))
    lathe('pail', [(0.16, 0), (0.20, 0.36)], (0.56, -0.22, 0), T_WALNUT, seg=12)
    lathe('phoop', [(0.202, 0), (0.202, 0.03)], (0.56, -0.22, 0.26), T_IRON, seg=12)
    return finish_asset('sp_loren_grindstone')


def build_duoc_drying_rack():
    """Tall apothecary drying rack hung with dried herb bundles, gourds & charcoal decocting pot."""
    W, D, H = 2.20, 0.64, 2.30
    for sx in (-0.98, 0.98):
        cbox('foot', (0.14, D, 0.10), (sx, 0, 0.05), T_ROSEWOOD, 0.010)
        cbox('post', (0.09, 0.09, H - 0.10), (sx, 0, 0.10 + (H - 0.10) / 2), T_ROSEWOOD, 0.008)
    cbox('eave', (W + 0.12, 0.30, 0.08), (0, 0, H - 0.04), T_ROSEWOOD, 0.010)
    cbox('mid_sh', (W - 0.16, 0.52, 0.06), (0, 0, 0.82), T_WALNUT, 0.008)
    cbox('low_sh', (W - 0.16, 0.52, 0.05), (0, 0, 0.24), T_WALNUT, 0.006)
    # 2 upper drying bars hung with 8 herb bundles & 2 medicinal gourds
    for rz in (2.06, 1.54):
        tube('rod', [(-0.94, 0, rz), (0.94, 0, rz)], 0.020, T_BAMBOO, seg=6)
    for k in range(6):
        hx = -0.75 + k * 0.30
        tile = T_FOLIAGE if k % 3 != 2 else T_BAMBOO
        lathe('hbun', [(0.025, 0), (0.085, 0.14), (0.065, 0.34), (0.025, 0.42)], (hx, -0.02, 1.62), tile, seg=8)
        cbox('tie', (0.05, 0.05, 0.03), (hx, -0.02, 2.00), T_CRIMSON, 0.003)
    for gx in (-0.56, 0.56):
        lathe('gourd', [(0.05, 0), (0.11, 0.09), (0.06, 0.18), (0.09, 0.27), (0.03, 0.34)], (gx, 0.04, 1.18), T_GOLD, seg=10)
    # Clay medicine decocting pot bubbling on glowing charcoal stove on mid shelf
    lathe('stove', [(0.16, 0), (0.19, 0.24)], (-0.42, -0.02, 0.85), T_CLAY, seg=12)
    cbox('glow', (0.12, 0.04, 0.10), (-0.42, -0.18, 0.94), T_GLOW, 0.005)
    lathe('dec_pot', [(0.12, 0), (0.16, 0.10), (0.14, 0.22), (0.10, 0.26)], (-0.42, -0.02, 1.09), T_CLAY, seg=12)
    tube('dec_sp', [(-0.28, -0.02, 1.19), (-0.16, -0.02, 1.28)], [0.024, 0.015], T_CLAY, seg=6)
    # Woven bamboo herb baskets + porcelain jars on shelves
    for bx in (0.15, 0.58):
        lathe('bsk', [(0.18, 0), (0.22, 0.14)], (bx, 0, 0.85), T_BAMBOO, seg=12)
        lathe('mnd', [(0.16, 0), (0.12, 0.08), (0.04, 0.11)], (bx, 0, 0.92), T_FOLIAGE, seg=8)
    for k in range(4):
        lathe('bjar', [(0.10, 0), (0.15, 0.16), (0.13, 0.34), (0.09, 0.42)], (-0.66 + k * 0.44, 0, 0.27), T_PORCELAIN if k % 2 else T_CELADON, seg=10)
    return finish_asset('sp_duoc_drying_rack')


def build_gom_kiln_shelf():
    """3-tier potter's display & curing gallery packed with 14 sculpted vases, amphorae, ewers & bowls."""
    W, D, H = 2.30, 0.58, 2.34
    for sx in (-1.06, 0.0, 1.06):
        cbox('post', (0.09, D - 0.06, H), (sx, 0, H / 2), T_WALNUT, 0.008)
    cbox('crown', (W + 0.10, D + 0.06, 0.10), (0, 0, H - 0.05), T_ROSEWOOD, 0.012)
    for sz in (0.18, 0.82, 1.44, 2.02):
        cbox('shf', (W - 0.08, D - 0.08, 0.055), (0, 0, sz), T_WALNUT, 0.006)
    # Bottom shelf: 4 large clay/porcelain amphorae
    for i, t in enumerate([T_CLAY, T_PORCELAIN, T_CELADON, T_CLAY]):
        px = -0.78 + i * 0.52
        lathe('amp', [(0.11, 0), (0.19, 0.20), (0.17, 0.40), (0.10, 0.50), (0.12, 0.55)], (px, 0, 0.21), t, seg=12)
    # Middle shelf: 5 vases & ewers (Ming plum vase, gourd, celadon bottles)
    for i, t in enumerate([T_CELADON, T_PORCELAIN, T_CRIMSON, T_PORCELAIN, T_CELADON]):
        px = -0.84 + i * 0.42
        h = 0.36 + (i % 2) * 0.12
        lathe('vas', [(0.07, 0), (0.13, h * 0.35), (0.11, h * 0.7), (0.055, h * 0.9), (0.075, h)], (px, 0, 0.85), t, seg=10)
    # Upper shelf: 5 stacked porcelain bowls & tea pots
    for i, t in enumerate([T_PORCELAIN, T_CELADON, T_CLAY, T_PORCELAIN, T_CELADON]):
        px = -0.82 + i * 0.41
        for k in range(3):
            lathe('bwl', [(0.08, 0), (0.13, 0.09)], (px, 0, 1.47 + k * 0.085), t, seg=10)
    return finish_asset('sp_gom_kiln_shelf')


def build_gom_dragon_urn():
    """Monumental glazed celadon & gold floor amphora on carved 4-legged lotus hardwood plinth."""
    # Carved hardwood stand (0..0.38)
    lathe('st_base', [(0.34, 0), (0.36, 0.07)], (0, 0, 0.0), T_ROSEWOOD, seg=12)
    for k in range(4):
        a = k * math.tau / 4 + math.pi / 4
        cbox('sleg', (0.09, 0.09, 0.30), (math.cos(a) * 0.24, math.sin(a) * 0.24, 0.20), T_ROSEWOOD, 0.010)
    lathe('st_top', [(0.36, 0), (0.38, 0.07)], (0, 0, 0.32), T_ROSEWOOD, seg=12)
    # Grand celadon dragon-ear amphora (0.38..1.30)
    lathe('urn', [(0.19, 0), (0.35, 0.22), (0.38, 0.48), (0.30, 0.70), (0.16, 0.82), (0.24, 0.92)], (0, 0, 0.38), T_CELADON, seg=16)
    lathe('band1', [(0.385, 0), (0.385, 0.045)], (0, 0, 0.84), T_GOLD, seg=16)
    lathe('band2', [(0.245, 0), (0.245, 0.035)], (0, 0, 1.26), T_GOLD, seg=16)
    for sx in (-1, 1):
        tube('ear', [(sx * 0.24, 0, 1.12), (sx * 0.38, 0, 1.06), (sx * 0.35, 0, 0.92)], [0.032, 0.038, 0.028], T_GOLD, seg=8)
    return finish_asset('sp_gom_dragon_urn')


def build_moc_tool_cabinet():
    """Master carpenter's wall toolboard (saws, chisels, squares, mallets) + stacked rosewood planks."""
    W, D, H = 2.24, 0.62, 2.26
    for sx in (-1.04, 1.04):
        cbox('post', (0.10, D - 0.08, H), (sx, 0, H / 2), T_WALNUT, 0.008)
    cbox('board', (W - 0.14, 0.06, 1.48), (0, 0.22, 1.48), T_WALNUT, 0.008)
    cbox('crown', (W + 0.10, 0.28, 0.10), (0, 0.14, H - 0.05), T_ROSEWOOD, 0.010)
    cbox('bench', (W - 0.10, D, 0.07), (0, 0, 0.74), T_ROSEWOOD, 0.010)
    cbox('low', (W - 0.14, D - 0.08, 0.05), (0, 0, 0.18), T_WALNUT, 0.006)
    # 2 framed bow-saws + 6 hanging chisels + carpenter square on toolboard
    for sx in (-0.64, 0.64):
        cbox('saw_t', (0.48, 0.04, 0.04), (sx, 0.14, 1.92), T_ROSEWOOD, 0.004)
        cbox('saw_b', (0.48, 0.02, 0.05), (sx, 0.14, 1.62), T_IRON, 0.003)
        for ex in (-0.22, 0.22):
            cbox('saw_h', (0.045, 0.045, 0.36), (sx + ex, 0.14, 1.78), T_ROSEWOOD, 0.004)
    for k in range(6):
        cx = -0.34 + k * 0.136
        cbox('ch_h', (0.036, 0.036, 0.16), (cx, 0.14, 1.88), T_ROSEWOOD, 0.004)
        cbox('ch_b', (0.028, 0.014, 0.20), (cx, 0.14, 1.70), T_IRON, 0.002)
    # Carved dragon wood-panel workpiece on bench + seasoned rosewood plank stack below
    cbox('panel', (1.10, 0.06, 0.44), (0, 0.06, 1.00), T_ROSEWOOD, 0.008)
    cbox('carve', (0.86, 0.08, 0.26), (0, 0.05, 1.00), T_GOLD, 0.006)
    for k in range(4):
        cbox('lumb', (1.92, 0.22, 0.06), (0, -0.06 + (k % 2) * 0.18, 0.24 + (k // 2) * 0.075), T_ROSEWOOD if k % 2 else T_BAMBOO, 0.005)
    return finish_asset('sp_moc_tool_cabinet')


def build_tratrang_tea_wall():
    """Grand tea-merchant lacquer wall gallery packed with 12 tea caddies & Pu-erh tea-cake towers."""
    W, D, H = 2.30, 0.56, 2.36
    cbox('plinth', (W + 0.06, D + 0.06, 0.10), (0, 0, 0.05), T_ROSEWOOD, 0.010)
    cbox('cab', (W, D, 0.68), (0, 0, 0.44), T_LACQUER, 0.010)
    cbox('ledge', (W + 0.08, D + 0.08, 0.06), (0, 0, 0.81), T_ROSEWOOD, 0.010)
    for sx in (-1.08, 0.0, 1.08):
        cbox('post', (0.09, D - 0.06, H - 0.82), (sx, 0, 0.82 + (H - 0.82) / 2), T_ROSEWOOD, 0.008)
    cbox('back', (W - 0.14, 0.04, H - 0.86), (0, D / 2 - 0.04, 0.82 + (H - 0.86) / 2), T_WALNUT, 0.004)
    cbox('crown', (W + 0.14, D + 0.08, 0.10), (0, 0, H - 0.05), T_LACQUER, 0.012)
    for sz in (1.34, 1.84):
        cbox('shf', (W - 0.16, D - 0.10, 0.048), (0, 0, sz), T_ROSEWOOD, 0.006)
    # 12 porcelain / celadon / brass tea caddies across upper 2 shelves
    for row_z in (1.37, 1.87):
        for i in range(6):
            tx = -0.85 + i * 0.34
            t = [T_CELADON, T_PORCELAIN, T_BRASS][(i + int(row_z)) % 3]
            lathe('cad', [(0.075, 0), (0.095, 0.12), (0.092, 0.28), (0.068, 0.34), (0.075, 0.37)], (tx, -0.02, row_z), t, seg=10)
    # Lower gallery shelf: 2 tall stacked towers of round paper-wrapped Pu-erh tea cakes + bamboo scoop
    for tx in (-0.54, 0.54):
        for k in range(5):
            lathe('cake', [(0.16, 0), (0.16, 0.052)], (tx, -0.02, 0.84 + k * 0.056), T_PAPER if k % 2 == 0 else T_BAMBOO, seg=12)
    lathe('center_jar', [(0.12, 0), (0.18, 0.18), (0.15, 0.36), (0.10, 0.42)], (0.0, -0.02, 0.84), T_CELADON, seg=12)
    return finish_asset('sp_tratrang_tea_wall')


def build_thuhoa_scroll_rack():
    """Tall scholar scroll-hanging display frame showing 3 mounted vertical paintings + classic books."""
    W, D, H = 2.24, 0.60, 2.34
    for sx in (-1.04, 1.04):
        cbox('foot', (0.14, D, 0.10), (sx, 0, 0.05), T_ROSEWOOD, 0.010)
        cbox('post', (0.09, 0.09, H - 0.10), (sx, 0, 0.10 + (H - 0.10) / 2), T_ROSEWOOD, 0.008)
    cbox('top_b', (W + 0.14, 0.14, 0.11), (0, 0, H - 0.06), T_ROSEWOOD, 0.012)
    cbox('low_sh', (W - 0.16, D - 0.12, 0.06), (0, 0, 0.42), T_WALNUT, 0.008)
    # 3 hanging vertical painted scrolls with jade bottom rollers & silk brocade borders
    for idx, sx in enumerate([-0.64, 0.0, 0.64]):
        cbox('broc', (0.50, 0.026, 1.44), (sx, 0.02, 1.46), [T_CELADON, T_GOLD, T_TEAL][idx], 0.004)
        cbox('pap', (0.40, 0.032, 1.08), (sx, 0.015, 1.48), T_PAPER, 0.003)
        # Ink mountain/bamboo relief strokes + red seal stamp
        cbox('ink1', (0.28, 0.036, 0.22), (sx, 0.01, 1.24), T_STONE, 0.003, rot=(0, 0.18 * (idx - 1), 0))
        cbox('seal', (0.06, 0.038, 0.06), (sx + 0.12, 0.01, 1.82), T_CRIMSON, 0.002)
        lathe('rol', [(0.024, 0), (0.024, 0.56)], (sx, 0.02, 0.74), T_ROSEWOOD, seg=8, rot=(0, math.pi / 2, 0))
    # Lower shelf: stacked classic thread-bound books & porcelain scroll pot
    for bx in (-0.64, 0.0):
        for k in range(4):
            cbox('bk', (0.36, 0.24, 0.048), (bx, 0, 0.47 + k * 0.052), T_TEAL if k % 2 else T_PAPER, 0.004, rot=(0, 0, 0.06 * k))
    lathe('spot', [(0.13, 0), (0.14, 0.34)], (0.64, 0, 0.45), T_PORCELAIN, seg=12)
    return finish_asset('sp_thuhoa_scroll_rack')


def build_den_chandelier():
    """Multi-tier palace lantern tree: central grand hexagonal lantern + 4 orbiting gourd lanterns."""
    # Central ornate column & crimson canopy ring (grounded pedestal stand OR hanging cluster at z=0)
    lathe('base', [(0.26, 0), (0.28, 0.08), (0.20, 0.14)], (0, 0, 0.0), T_ROSEWOOD, seg=10)
    tube('pole', [(0, 0, 0.12), (0, 0, 1.56)], [0.045, 0.032], T_LACQUER, seg=8)
    lathe('crown', [(0.16, 0), (0.24, 0.08), (0.06, 0.16)], (0, 0, 1.52), T_GOLD, seg=8)
    # Central hero glowing hexagonal lantern
    lathe('c_lan', [(0.14, 0), (0.24, 0.14), (0.24, 0.38), (0.15, 0.50)], (0, 0, 0.88), T_GLOW, seg=6, smooth=False)
    lathe('c_roof', [(0.32, 0), (0.18, 0.10), (0.08, 0.16)], (0, 0, 1.38), T_LACQUER, seg=6, smooth=False)
    # 4 curved lacquer dragon arms holding 4 orbiting glowing gourd lanterns
    for k in range(4):
        a = k * math.tau / 4 + math.pi / 4
        dx, dy = math.cos(a), math.sin(a)
        tube('arm', [(dx * 0.04, dy * 0.04, 1.46), (dx * 0.36, dy * 0.36, 1.52), (dx * 0.58, dy * 0.58, 1.36)], [0.022, 0.018, 0.016], T_LACQUER, seg=6)
        tube('cord', [(dx * 0.58, dy * 0.58, 1.36), (dx * 0.58, dy * 0.58, 1.16)], 0.008, T_GOLD, seg=5)
        lathe('olan', [(0.06, 0), (0.15, 0.10), (0.11, 0.22), (0.15, 0.34), (0.06, 0.42)], (dx * 0.58, dy * 0.58, 0.74), T_GLOW, seg=10)
        lathe('ocap', [(0.12, 0), (0.14, 0.05)], (dx * 0.58, dy * 0.58, 1.15), T_ROSEWOOD, seg=8)
        tube('otas', [(dx * 0.58, dy * 0.58, 0.74), (dx * 0.58, dy * 0.58, 0.54)], [0.016, 0.028], T_CRIMSON, seg=6)
    return finish_asset('sp_den_chandelier')


def build_hoavien_rockery():
    """Scholar's garden miniature karst mountain rockery (Hon Non Bo) in celadon water basin + pine."""
    # Carved hardwood stand + wide celadon water basin
    cbox('stand', (1.38, 0.94, 0.42), (0, 0, 0.21), T_ROSEWOOD, 0.016)
    cbox('basin_rim', (1.44, 0.98, 0.16), (0, 0, 0.49), T_CELADON, 0.022)
    cbox('water', (1.28, 0.82, 0.04), (0, 0, 0.55), T_TEAL, 0.004)
    # Sculpted jagged limestone mountain peaks (layered stepped crags, zero spheres!)
    peaks = [
        (-0.28, 0.06, 0.56, 0.44, 0.36, 0.64),
        (-0.14, -0.04, 0.56, 0.32, 0.28, 0.48),
        (0.32, 0.08, 0.56, 0.34, 0.30, 0.50),
        (0.18, -0.10, 0.56, 0.24, 0.22, 0.34),
    ]
    for px, py, pz, rx, ry, h in peaks:
        lathe('peak', [(rx, 0), (rx * 0.82, h * 0.35), (rx * 0.56, h * 0.72), (rx * 0.22, h)], (px, py, pz), T_STONE, seg=7, smooth=False)
    # Miniature curved red bridge + tiny lacquer cliff pavilion
    tube('bridge', [(-0.04, -0.10, 0.60), (0.08, -0.10, 0.70), (0.20, -0.10, 0.60)], 0.032, T_LACQUER, seg=6)
    cbox('pav_b', (0.14, 0.14, 0.12), (-0.28, 0.06, 1.24), T_LACQUER, 0.005)
    lathe('pav_r', [(0.14, 0), (0.04, 0.09)], (-0.28, 0.06, 1.30), T_GOLD, seg=6, smooth=False)
    # Gnarled miniature bonsai pine perched on right rockery peak
    tube('p_tr', [(0.32, 0.08, 1.02), (0.38, 0.06, 1.16), (0.46, 0.08, 1.24)], [0.022, 0.015, 0.009], T_WALNUT, seg=6)
    for cx, cy, cz, rx in [(0.46, 0.08, 1.25, 0.16), (0.34, 0.10, 1.17, 0.13)]:
        lathe('pad', [(rx * 0.7, 0), (rx, 0.035), (rx * 0.3, 0.06)], (cx, cy, cz), T_FOLIAGE, seg=7)
    return finish_asset('sp_hoavien_rockery')


def build_phongthuy_altar():
    """Octagonal rosewood Bagua compass table topped with brass armillary sphere & glowing crystals."""
    # Octagonal pedestal base + carved tabletop
    lathe('base', [(0.52, 0), (0.48, 0.10), (0.34, 0.18)], (0, 0, 0.0), T_ROSEWOOD, seg=8, smooth=False)
    lathe('col', [(0.22, 0), (0.26, 0.34), (0.22, 0.66)], (0, 0, 0.16), T_LACQUER, seg=8, smooth=False)
    lathe('top', [(0.68, 0), (0.72, 0.06), (0.70, 0.12)], (0, 0, 0.80), T_ROSEWOOD, seg=8, smooth=False)
    lathe('bagua', [(0.58, 0), (0.58, 0.025)], (0, 0, 0.92), T_GOLD, seg=8, smooth=False)
    # Multi-ring cast-brass celestial armillary sphere (Hon Thien Nghi)
    lathe('a_stand', [(0.16, 0), (0.10, 0.08)], (0, 0, 0.94), T_BRASS, seg=10)
    tube('a_axis', [(0, 0, 1.02), (0, 0, 1.66)], 0.016, T_BRASS, seg=6)
    for rot_r in [(0, 0, 0), (math.pi / 2, 0, 0), (math.pi / 2, 0, math.pi / 3), (math.pi / 2, 0, -math.pi / 3)]:
        m = Matrix.Translation((0, 0, 1.34)) @ Euler(rot_r, 'XYZ').to_matrix().to_4x4()
        pts = [tuple(m @ Vector((math.cos(i * math.tau / 16) * 0.30, math.sin(i * math.tau / 16) * 0.30, 0))) for i in range(17)]
        tube('aring', pts, 0.018, T_GOLD, seg=6, closed_caps=False)
    # Flanking glowing quartz crystal cluster & celadon jade bi
    for dx, h in [(-0.42, 0.24), (-0.36, 0.18), (-0.46, 0.15)]:
        lathe('crys', [(0.045, 0), (0.042, h * 0.72), (0.005, h)], (dx, -0.14, 0.94), T_GLOW, seg=6, smooth=False)
    lathe('bi', [(0.11, 0), (0.11, 0.03)], (0.42, -0.12, 1.04), T_CELADON, seg=12, rot=(math.pi / 2, 0, 0.3))
    return finish_asset('sp_phongthuy_altar')


def build_huong_drying_frame():
    """Tall aromatic cedar drying rack packed with crimson/golden incense fans & sandalwood logs."""
    W, D, H = 2.14, 0.62, 2.26
    for sx in (-0.98, 0.98):
        cbox('foot', (0.14, D, 0.10), (sx, 0, 0.05), T_ROSEWOOD, 0.010)
        cbox('post', (0.09, 0.09, H - 0.10), (sx, 0, 0.10 + (H - 0.10) / 2), T_ROSEWOOD, 0.008)
    cbox('crown', (W + 0.12, 0.24, 0.10), (0, 0, H - 0.05), T_LACQUER, 0.012)
    for sz in (0.34, 1.02, 1.64):
        cbox('shf', (W - 0.14, 0.46, 0.05), (0, 0, sz), T_WALNUT, 0.006)
    # Upper & middle tiers: 10 fanned incense stick bundles (crimson & gold)
    for row_z in (1.05, 1.67):
        for i in range(5):
            ix = -0.72 + i * 0.36
            t = T_CRIMSON if i % 2 == 0 else T_GOLD
            lathe('fan', [(0.06, 0), (0.05, 0.18), (0.14, 0.46), (0.15, 0.48)], (ix, 0, row_z), t, seg=10)
            cbox('wrap', (0.12, 0.12, 0.08), (ix, 0, row_z + 0.14), T_PAPER, 0.004)
    # Bottom tier: stacked aromatic agarwood/sandalwood billets + bronze coil censer
    for k in range(5):
        lathe('log', [(0.065, 0), (0.06, 0.48)], (-0.64 + (k % 3) * 0.15, -0.04, 0.42 + (k // 3) * 0.11), T_WALNUT, seg=8, rot=(math.pi / 2, 0, 0.12))
    lathe('coil_cen', [(0.16, 0), (0.22, 0.16), (0.20, 0.30)], (0.48, 0, 0.37), T_BRASS, seg=12)
    lathe('coil_lid', [(0.20, 0), (0.12, 0.12), (0.03, 0.22)], (0.48, 0, 0.67), T_GOLD, seg=10)
    return finish_asset('sp_huong_drying_frame')


def build_tientrang_grille():
    """Imperial Bank brass teller security grille screen + stacked silver sycee bullion & coin piles."""
    W, D, H = 2.52, 0.46, 2.24
    # Counter-top security frame with vertical gilded brass bars & central arched window
    cbox('base', (W, D, 0.78), (0, 0, 0.39), T_ROSEWOOD, 0.012)
    cbox('top', (W + 0.08, D + 0.06, 0.06), (0, 0, 0.81), T_LACQUER, 0.010)
    for sx in (-1.18, -0.44, 0.44, 1.18):
        cbox('col', (0.09, 0.10, H - 0.84), (sx, -0.08, 0.84 + (H - 0.84) / 2), T_ROSEWOOD, 0.008)
    cbox('hdr', (W + 0.10, 0.16, 0.14), (0, -0.08, H - 0.07), T_LACQUER, 0.012)
    cbox('hdr_g', (W - 0.14, 0.18, 0.05), (0, -0.08, H - 0.15), T_GOLD, 0.005)
    # Vertical iron/brass teller bars on left & right wings (center open pass-through window)
    for wing in (-0.81, 0.81):
        for k in range(5):
            bx = wing - 0.28 + k * 0.14
            tube('bar', [(bx, -0.08, 0.84), (bx, -0.08, H - 0.16)], 0.015, T_BRASS, seg=6)
        cbox('midbar', (0.72, 0.04, 0.04), (wing, -0.08, 1.48), T_GOLD, 0.004)
    # Gleaming silver sycee bullion pyramids + strung copper coin stacks behind the grille!
    for gx in (-0.72, 0.0, 0.72):
        for k in range(3):
            lathe('syc', [(0.08, 0), (0.11, 0.06), (0.06, 0.09)], (gx + (k - 1) * 0.14, 0.10, 0.84), T_PORCELAIN if gx <= 0 else T_GOLD, seg=8)
        lathe('syc_t', [(0.08, 0), (0.11, 0.06), (0.06, 0.09)], (gx, 0.10, 0.92), T_GOLD, seg=8)
    return finish_asset('sp_tientrang_grille')


def build_dichtram_cargo():
    """Courier depot cargo stack: iron-bound mail trunks, rope-tied silk bales & route signpost."""
    # Stacked iron-strapped courier mail trunks
    cbox('tr1', (0.98, 0.62, 0.56), (-0.42, 0.06, 0.28), T_WALNUT, 0.014)
    for sx in (-0.76, -0.42, -0.08):
        cbox('bnd1', (0.05, 0.65, 0.58), (sx, 0.06, 0.29), T_IRON, 0.005)
    cbox('tr2', (0.78, 0.52, 0.44), (-0.44, 0.06, 0.78), T_ROSEWOOD, 0.012, rot=(0, 0, 0.08))
    cbox('lock', (0.14, 0.04, 0.12), (-0.44, -0.21, 0.80), T_BRASS, 0.005)
    # Rope-tied cloth cargo bales & rolled courier scrolls
    cbox('bale1', (0.74, 0.54, 0.44), (0.48, 0.10, 0.22), T_PAPER, 0.036)
    cbox('bale2', (0.64, 0.48, 0.38), (0.46, 0.08, 0.62), T_CRIMSON, 0.032, rot=(0, 0, -0.14))
    for rx in (0.30, 0.62):
        cbox('rope', (0.035, 0.56, 0.46), (rx, 0.10, 0.22), T_BAMBOO, 0.004)
    # Tall wooden courier dispatch signpost with 3 directional arrows
    cbox('p_base', (0.34, 0.34, 0.10), (0.86, -0.22, 0.05), T_STONE, 0.010)
    tube('pole', [(0.86, -0.22, 0.08), (0.86, -0.22, 1.76)], 0.042, T_WALNUT, seg=8)
    for k, (rz, col) in enumerate([(0.35, T_LACQUER), (-0.45, T_ROSEWOOD), (0.10, T_LACQUER)]):
        cbox('sign', (0.56, 0.045, 0.15), (0.86, -0.22, 1.24 + k * 0.20), col, 0.006, rot=(0, 0, rz))
    return finish_asset('sp_dichtram_cargo')


def build_namon_archive():
    """Imperial land-registry archive packed with 24 ribboned deed scrolls & magistrate gavel lectern."""
    W, D, H = 2.28, 0.58, 2.34
    cbox('plinth', (W + 0.06, D + 0.06, 0.10), (0, 0, 0.05), T_ROSEWOOD, 0.010)
    cbox('body', (W, D, 2.18), (0, 0, 1.19), T_ROSEWOOD, 0.012)
    cbox('crown', (W + 0.14, D + 0.08, 0.12), (0, 0, H - 0.06), T_LACQUER, 0.012)
    cbox('gold_c', (W - 0.10, 0.06, 0.06), (0, -D / 2, H - 0.14), T_GOLD, 0.005)
    # 6 cols x 4 rows of deed pigeonholes stuffed with rolled Xuan-paper & red-ribboned scrolls
    for r in range(4):
        z = 0.42 + r * 0.44
        cbox('hr', (W - 0.14, D - 0.08, 0.04), (0, -0.01, z - 0.18), T_WALNUT, 0.004)
        for c in range(6):
            x = -0.88 + c * 0.35
            lathe('scr1', [(0.042, 0), (0.042, 0.34)], (x - 0.05, -0.10, z), T_PAPER, seg=8, rot=(math.pi / 2, 0, 0))
            lathe('scr2', [(0.040, 0), (0.040, 0.34)], (x + 0.05, -0.10, z + 0.03), T_CRIMSON if (r + c) % 3 == 0 else T_BAMBOO, seg=8, rot=(math.pi / 2, 0, 0))
    return finish_asset('sp_namon_archive')


def build_may_mannequin():
    """Tailor dress-form draped in layered embroidered silk robes + spool/thread showcase cabinet."""
    # Twin carved robe stands displaying crimson-gold & teal-jade court robes
    for sx, body_t, trim_t in [(-0.46, T_CRIMSON, T_GOLD), (0.46, T_TEAL, T_CELADON)]:
        lathe('m_base', [(0.24, 0), (0.26, 0.07)], (sx, 0, 0.0), T_ROSEWOOD, seg=10)
        tube('m_pole', [(sx, 0, 0.06), (sx, 0, 1.96)], 0.026, T_ROSEWOOD, seg=8)
        tube('m_arm', [(sx - 0.42, 0, 1.66), (sx + 0.42, 0, 1.66)], 0.024, T_GOLD, seg=8)
        # Sculpted layered robe skirt, bodice, waist sash & wide draped sleeves
        lathe('skirt', [(0.30, 0), (0.24, 0.48), (0.16, 0.94)], (sx, 0, 0.24), body_t, seg=12)
        cbox('bod', (0.36, 0.16, 0.56), (sx, 0, 1.40), body_t, 0.024)
        cbox('sash', (0.34, 0.19, 0.11), (sx, 0, 1.12), trim_t, 0.012)
        for ex in (-0.30, 0.30):
            cbox('slv', (0.22, 0.12, 0.44), (sx + ex, 0, 1.44), trim_t, 0.018)
        lathe('collar', [(0.11, 0), (0.09, 0.10)], (sx, 0, 1.68), trim_t, seg=10)
    # Central small thread-spool chest between the two stands
    cbox('sp_cab', (0.48, 0.40, 0.64), (0, 0.10, 0.32), T_WALNUT, 0.010)
    for i, t in enumerate([T_CRIMSON, T_GOLD, T_TEAL, T_CELADON]):
        lathe('sp', [(0.042, 0), (0.042, 0.14)], (-0.15 + i * 0.10, 0.08, 0.64), t, seg=8)
    return finish_asset('sp_may_mannequin')


# ============================================================================
#  C. 10 DISTINCT BUYABLE 3D PRODUCT MESHES (REPLACING REUSED GENERIC TRAY!)
# ============================================================================
def build_item_abacus_scale():
    """Carved rosewood 7-row abacus + brass mini balance scale + silver sycee."""
    cbox('tray', (0.68, 0.44, 0.04), (0, 0, 0.02), T_ROSEWOOD, 0.006)
    # Tilted carved abacus frame with 5 bead rods
    cbox('ab_f', (0.36, 0.24, 0.036), (-0.12, 0.02, 0.12), T_ROSEWOOD, 0.005, rot=(0.45, 0, 0))
    for k in range(5):
        bx = -0.24 + k * 0.06
        tube('rod', [(bx, -0.07, 0.08), (bx, 0.10, 0.16)], 0.008, T_BRASS, seg=5)
        lathe('bead', [(0.024, 0), (0.024, 0.028)], (bx, 0.0, 0.12), T_GOLD, seg=6)
    # Mini brass balance scale + silver sycee ingot
    tube('sp', [(0.20, 0, 0.04), (0.20, 0, 0.44)], 0.012, T_BRASS, seg=6)
    tube('sa', [(0.08, 0, 0.41), (0.32, 0, 0.41)], 0.009, T_GOLD, seg=6)
    for px in (0.08, 0.32):
        tube('sc', [(px, 0, 0.41), (px, 0, 0.22)], 0.004, T_BRASS, seg=4)
        lathe('pan', [(0.04, 0), (0.075, 0.025)], (px, 0, 0.20), T_GOLD, seg=10)
    lathe('ing', [(0.05, 0), (0.075, 0.04), (0.04, 0.065)], (0.20, -0.12, 0.04), T_PORCELAIN, seg=8)
    return finish_asset('sp_item_abacus_scale')


def build_item_bronze_bell():
    """Archaic cast-bronze temple bell suspended in carved dragon wooden frame + striker."""
    cbox('base', (0.66, 0.38, 0.07), (0, 0, 0.035), T_ROSEWOOD, 0.010)
    for sx in (-0.26, 0.26):
        cbox('p', (0.06, 0.06, 0.68), (sx, 0, 0.41), T_ROSEWOOD, 0.006)
    cbox('beam', (0.68, 0.09, 0.09), (0, 0, 0.76), T_LACQUER, 0.010)
    cbox('crest', (0.44, 0.11, 0.05), (0, 0, 0.82), T_GOLD, 0.006)
    # Suspended fluted bronze temple bell
    tube('hook', [(0, 0, 0.72), (0, 0, 0.56)], 0.018, T_GOLD, seg=6)
    lathe('bell', [(0.19, 0), (0.16, 0.10), (0.14, 0.28), (0.11, 0.38), (0.05, 0.42)], (0, 0, 0.16), T_BRASS, seg=14)
    lathe('b_band', [(0.165, 0), (0.165, 0.03)], (0, 0, 0.26), T_GOLD, seg=14)
    tube('stk', [(-0.22, -0.14, 0.085), (0.20, -0.14, 0.085)], 0.018, T_WALNUT, seg=6)
    return finish_asset('sp_item_bronze_bell')


def build_item_jade_seal():
    """Carved imperial lion-knob jade seal + porcelain vermilion paste box + deed coffer."""
    cbox('tray', (0.62, 0.44, 0.04), (0, 0, 0.02), T_LACQUER, 0.006)
    # Carved jade seal block + lion finial
    cbox('seal_b', (0.15, 0.15, 0.16), (-0.16, -0.04, 0.12), T_CELADON, 0.010)
    lathe('lion', [(0.06, 0), (0.075, 0.06), (0.055, 0.13), (0.03, 0.16)], (-0.16, -0.04, 0.20), T_GOLD, seg=10)
    # Porcelain cinnabar paste box + open silk-lined deed coffer
    lathe('cinn', [(0.08, 0), (0.095, 0.04), (0.085, 0.07)], (0.02, -0.10, 0.04), T_PORCELAIN, seg=12)
    lathe('redp', [(0.065, 0), (0.065, 0.015)], (0.02, -0.10, 0.105), T_CRIMSON, seg=10)
    cbox('coffer', (0.26, 0.22, 0.14), (0.16, 0.07, 0.11), T_ROSEWOOD, 0.008)
    cbox('lid', (0.26, 0.04, 0.20), (0.16, 0.18, 0.24), T_ROSEWOOD, 0.006, rot=(-0.25, 0, 0))
    cbox('gold_lk', (0.06, 0.03, 0.05), (0.16, -0.05, 0.13), T_GOLD, 0.003)
    return finish_asset('sp_item_jade_seal')


def build_item_tea_box():
    """Hexagonal lacquered gift chest with 3 celadon tea jars & wrapped Pu-erh cake."""
    lathe('hex', [(0.26, 0), (0.28, 0.14), (0.27, 0.18)], (-0.10, 0, 0.0), T_LACQUER, seg=6, smooth=False)
    lathe('h_tr', [(0.285, 0), (0.285, 0.025)], (-0.10, 0, 0.14), T_GOLD, seg=6, smooth=False)
    for k, (ox, oy, t) in enumerate([(-0.18, -0.06, T_CELADON), (-0.02, -0.06, T_PORCELAIN), (-0.10, 0.09, T_BRASS)]):
        lathe('tjar', [(0.055, 0), (0.072, 0.10), (0.068, 0.22), (0.050, 0.26)], (ox, oy, 0.16), t, seg=10)
    # Standing wrapped Pu-erh cake on wooden display easel
    lathe('cake', [(0.15, 0), (0.15, 0.04)], (0.22, 0.02, 0.18), T_PAPER, seg=12, rot=(math.pi / 2, 0, -0.35))
    cbox('easel', (0.12, 0.10, 0.08), (0.22, 0.04, 0.04), T_ROSEWOOD, 0.005)
    return finish_asset('sp_item_tea_box')


def build_item_elixir_gourd():
    """Gleaming brass-and-jade double-bulb elixir gourd + 3 corked medicine phials + prescription."""
    cbox('tray', (0.60, 0.42, 0.04), (0, 0, 0.02), T_ROSEWOOD, 0.006)
    # Hero double-bulb gourd resting on lotus pad
    lathe('gourd', [(0.09, 0), (0.15, 0.12), (0.075, 0.26), (0.12, 0.39), (0.05, 0.50), (0.06, 0.54)], (-0.12, 0.02, 0.04), T_GOLD, seg=14)
    cbox('sash', (0.16, 0.16, 0.04), (-0.12, 0.02, 0.30), T_CRIMSON, 0.006)
    # 3 small porcelain & celadon pill phials + tied bamboo scroll
    for i, t in enumerate([T_PORCELAIN, T_CELADON, T_PORCELAIN]):
        lathe('ph', [(0.04, 0), (0.055, 0.07), (0.05, 0.15), (0.032, 0.19)], (0.08 + i * 0.09, -0.06, 0.04), t, seg=10)
    lathe('sc', [(0.032, 0), (0.032, 0.24)], (0.16, 0.11, 0.072), T_PAPER, seg=8, rot=(0, math.pi / 2, 0.2))
    return finish_asset('sp_item_elixir_gourd')


def build_item_ceramic_set():
    """Tall celadon ewer, Ming plum vase & 4 nested lotus porcelain cups on carved tray."""
    cbox('tray', (0.76, 0.48, 0.045), (0, 0, 0.022), T_ROSEWOOD, 0.008)
    # Celadon wine/tea ewer with curved spout & handle
    lathe('ewer', [(0.08, 0), (0.14, 0.16), (0.12, 0.32), (0.06, 0.44), (0.08, 0.50)], (-0.20, 0.04, 0.045), T_CELADON, seg=12)
    tube('sp', [(-0.08, 0.04, 0.24), (0.02, 0.04, 0.38)], [0.024, 0.013], T_CELADON, seg=6)
    # Tall Ming plum vase
    lathe('plum', [(0.07, 0), (0.13, 0.24), (0.14, 0.40), (0.06, 0.48), (0.08, 0.53)], (0.18, 0.06, 0.045), T_PORCELAIN, seg=12)
    lathe('p_tr', [(0.142, 0), (0.142, 0.04)], (0.18, 0.06, 0.34), T_TEAL, seg=12)
    # 3 lotus porcelain cups in front
    for cx in (-0.12, 0.02, 0.16):
        lathe('cup', [(0.04, 0), (0.068, 0.085)], (cx, -0.14, 0.045), T_PORCELAIN, seg=10)
    return finish_asset('sp_item_ceramic_set')


def build_item_silk_cushion():
    """Embroidered brocade bolster cushion, folded teal silk stack & open painted silk fan."""
    cbox('tray', (0.74, 0.50, 0.04), (0, 0, 0.02), T_ROSEWOOD, 0.006)
    # Plump embroidered crimson & gold bolster cushion
    cbox('cush', (0.40, 0.28, 0.16), (-0.14, 0.02, 0.12), T_CRIMSON, 0.055)
    cbox('emb', (0.24, 0.16, 0.175), (-0.14, 0.02, 0.12), T_GOLD, 0.024)
    # Stacked folded silk lengths (teal + celadon + gold)
    for k, t in enumerate([T_TEAL, T_CELADON, T_GOLD]):
        cbox('silk', (0.24, 0.32, 0.055), (0.22, 0.02, 0.068 + k * 0.058), t, 0.012, rot=(0, 0, 0.06 * k))
    # Open circular painted palace silk fan standing behind cushion
    lathe('fan', [(0.16, 0), (0.16, 0.02)], (-0.02, 0.16, 0.28), T_PAPER, seg=14, rot=(math.pi / 2, 0, 0.2))
    tube('fh', [(-0.02, 0.16, 0.04), (-0.02, 0.16, 0.14)], 0.014, T_ROSEWOOD, seg=6)
    return finish_asset('sp_item_silk_cushion')


def build_item_wine_jar_set():
    """Twin red-paper-sealed clay wine amphorae + porcelain wine ewer + 4 goblets on tray."""
    cbox('tray', (0.82, 0.54, 0.045), (0, 0, 0.022), T_LACQUER, 0.008)
    for sx, h in [(-0.22, 0.54), (0.04, 0.44)]:
        lathe('wjar', [(0.10, 0), (0.16, h * 0.35), (0.15, h * 0.68), (0.09, h * 0.88), (0.10, h)], (sx, 0.06, 0.045), T_CLAY, seg=12)
        lathe('seal', [(0.105, 0), (0.115, 0.05)], (sx, 0.06, 0.045 + h - 0.02), T_CRIMSON, seg=12)
    # Porcelain wine ewer & 3 goblets
    lathe('wew', [(0.06, 0), (0.10, 0.14), (0.08, 0.28), (0.04, 0.36)], (0.27, 0.04, 0.045), T_PORCELAIN, seg=10)
    for gx in (-0.18, 0.0, 0.18):
        lathe('gob', [(0.032, 0), (0.02, 0.04), (0.052, 0.10)], (gx, -0.16, 0.045), T_GOLD, seg=8)
    return finish_asset('sp_item_wine_jar_set')


def build_item_travel_kit():
    """Brass storm lantern, stitched leather canteen, rolled Bagua silk map & tied ration bundle."""
    cbox('tray', (0.76, 0.48, 0.04), (0, 0, 0.02), T_WALNUT, 0.006)
    # Standing brass storm lantern with glowing glass chamber
    lathe('lb', [(0.11, 0), (0.10, 0.08)], (-0.22, 0, 0.04), T_BRASS, seg=10)
    lathe('lg', [(0.085, 0), (0.095, 0.16), (0.085, 0.28)], (-0.22, 0, 0.12), T_GLOW, seg=10)
    lathe('lt', [(0.13, 0), (0.09, 0.07), (0.03, 0.12)], (-0.22, 0, 0.40), T_BRASS, seg=10)
    # Round leather water canteen + rolled silk map + tied travel ration bundle
    lathe('cant', [(0.12, 0), (0.12, 0.06)], (0.04, 0.04, 0.17), T_WALNUT, seg=12, rot=(math.pi / 2, 0, 0.2))
    lathe('map', [(0.042, 0), (0.042, 0.36)], (0.06, -0.13, 0.082), T_PAPER, seg=8, rot=(0, math.pi / 2, 0.1))
    cbox('rat', (0.22, 0.20, 0.14), (0.24, 0.02, 0.11), T_BAMBOO, 0.022)
    cbox('strap', (0.24, 0.04, 0.16), (0.24, 0.02, 0.11), T_CRIMSON, 0.004)
    return finish_asset('sp_item_travel_kit')


def build_item_wood_carving():
    """Miniature carved 3-fold tabletop sandalwood screen + mother-of-pearl inlaid jewelry box."""
    cbox('tray', (0.74, 0.46, 0.04), (0, 0, 0.02), T_ROSEWOOD, 0.006)
    # Miniature 3-fold tabletop screen
    for px, py, rz in [(-0.22, 0.06, 0.35), (0.0, 0.10, 0.0), (0.22, 0.06, -0.35)]:
        cbox('msf', (0.21, 0.025, 0.46), (px, py, 0.27), T_ROSEWOOD, 0.004, rot=(0, 0, rz))
        cbox('msi', (0.15, 0.030, 0.36), (px, py, 0.28), T_GOLD, 0.003, rot=(0, 0, rz))
    # Mother-of-pearl inlaid keepsake chest in front
    cbox('box', (0.32, 0.18, 0.13), (0, -0.09, 0.105), T_LACQUER, 0.008)
    cbox('inlay', (0.24, 0.12, 0.02), (0, -0.09, 0.172), T_CELADON, 0.003)
    cbox('clasp', (0.05, 0.025, 0.05), (0, -0.185, 0.11), T_GOLD, 0.003)
    return finish_asset('sp_item_wood_carving')


# ============================================================================
#  BAKE 1024x1024 CYCLES PBR ATLAS + VERTEX CONTACT AO + COMPACT GLB
# ============================================================================
def bake_shared_atlas(reuse=False):
    paths = {k: WORK / f'props_atlas_{k}.png' for k in ('color', 'normal', 'orm')}
    if reuse and all(p.exists() for p in paths.values()):
        imgs = {}
        for k, p in paths.items():
            img = bpy.data.images.load(str(p), check_existing=True)
            img.colorspace_settings.name = 'sRGB' if k == 'color' else 'Non-Color'
            img.pack()
            imgs[k] = img
        return imgs

    me = bpy.data.meshes.new('BakePropsSwatches')
    verts, faces = [], []
    for idx in range(GRID_COLS * GRID_ROWS):
        c, r = idx % GRID_COLS, idx // GRID_COLS
        base = len(verts)
        verts += [(c, r, 0.0), (c + 1, r, 0.0), (c + 1, r + 1, 0.0), (c, r + 1, 0.0)]
        faces.append((base, base + 1, base + 2, base + 3))
    me.from_pydata(verts, [], faces)
    ob = bpy.data.objects.new('BakePropsSwatches', me)
    SCENE.collection.objects.link(ob)
    for m in SOURCE_MATS:
        me.materials.append(m)
    uv = me.uv_layers.new(name='UVMap')
    for p in me.polygons:
        p.material_index = p.index
        for li in p.loop_indices:
            co = me.vertices[me.loops[li].vertex_index].co
            uv.data[li].uv = (co.x / float(GRID_COLS), co.y / float(GRID_ROWS))

    activate([ob])
    for asset in ASSETS:
        asset.hide_render = True

    baked = {}
    for key, socket, pass_type in [('color', 'Base Color', 'EMIT'),
                                   ('rough', 'Roughness', 'EMIT'),
                                   ('metal', 'Metallic', 'EMIT'),
                                   ('ao', 'MicroAO', 'EMIT'),
                                   ('normal', None, 'NORMAL')]:
        img = bpy.data.images.new('shopprops_' + key, ATLAS_SIZE, ATLAS_SIZE, alpha=False)
        img.colorspace_settings.name = 'sRGB' if key == 'color' else 'Non-Color'
        restore = []
        for m in SOURCE_MATS:
            nt = m.node_tree
            node = nt.nodes.new('ShaderNodeTexImage')
            node.image = img
            nt.nodes.active = node
            for n in nt.nodes:
                n.select = (n == node)
            out = nt.nodes.get('Material Output')
            bs = nt.nodes.get('Principled BSDF')
            em = None
            if socket:
                em = nt.nodes.new('ShaderNodeEmission')
                if socket == 'MicroAO':
                    nt.links.new(nt.nodes.get('MicroAO').outputs['Result'], em.inputs['Color'])
                else:
                    inp = bs.inputs[socket]
                    if inp.is_linked:
                        nt.links.new(inp.links[0].from_socket, em.inputs['Color'])
                    else:
                        val = inp.default_value
                        em.inputs['Color'].default_value = (val, val, val, 1) if isinstance(val, float) else tuple(val)
                nt.links.new(em.outputs[0], out.inputs['Surface'])
            restore.append((nt, node, em, bs, out))
        SCENE.cycles.samples = 4 if pass_type == 'EMIT' else 10
        kwargs = dict(type=pass_type, use_clear=True, margin=0)
        if pass_type == 'NORMAL':
            kwargs['normal_space'] = 'TANGENT'
        bpy.ops.object.bake(**kwargs)
        for nt, node, em, bs, out in restore:
            nt.links.new(bs.outputs[0], out.inputs['Surface'])
            nt.nodes.remove(node)
            if em:
                nt.nodes.remove(em)
        baked[key] = img
        print(f'PROPS_ATLAS_BAKED {ATLAS_SIZE}px {key}', flush=True)

    def pixels(img):
        ar = np.empty(ATLAS_SIZE * ATLAS_SIZE * 4, np.float32)
        img.pixels.foreach_get(ar)
        return ar.reshape(-1, 4)

    ao = pixels(baked['ao'])
    rough = pixels(baked['rough'])
    metal = pixels(baked['metal'])
    orm = np.ones((ATLAS_SIZE * ATLAS_SIZE, 4), np.float32)
    orm[:, 0] = np.clip(ao[:, 0], 0.78, 1.0)
    orm[:, 1] = np.clip(rough[:, 0], 0.08, 1.0)
    orm[:, 2] = np.clip(metal[:, 0], 0.0, 1.0)
    oi = bpy.data.images.new('shopprops_orm', ATLAS_SIZE, ATLAS_SIZE, alpha=False)
    oi.colorspace_settings.name = 'Non-Color'
    oi.pixels.foreach_set(orm.ravel())

    imgs = {'color': baked['color'], 'normal': baked['normal'], 'orm': oi}
    for k, img in imgs.items():
        img.filepath_raw = str(paths[k])
        img.file_format = 'PNG'
        img.save()
        img.pack()
    bpy.data.objects.remove(ob, do_unlink=True)
    for asset in ASSETS:
        asset.hide_render = False
    return imgs


def make_gltf_ao_group():
    existing = bpy.data.node_groups.get('glTF Material Output')
    if existing:
        return existing
    group = bpy.data.node_groups.new('glTF Material Output', 'ShaderNodeTree')
    group.interface.new_socket(name='Occlusion', in_out='INPUT', socket_type='NodeSocketFloat')
    group.nodes.new('NodeGroupInput')
    return group


def build_final_materials(imgs):
    ao_group = make_gltf_ao_group()
    for k, img in imgs.items():
        img.colorspace_settings.name = 'sRGB' if k == 'color' else 'Non-Color'
        img.pack()
    mats = {}
    for key, mat_name, is_glow in (('atlas', 'ShopProps_Atlas', False), ('glow', 'ShopProps_Glow', True)):
        m = bpy.data.materials.new(mat_name)
        if bpy.app.version < (5, 0, 0):
            m.use_nodes = True
        m.use_backface_culling = True
        nt = m.node_tree
        bs = nt.nodes.get('Principled BSDF')
        image_nodes = {}
        for k, img in imgs.items():
            n = nt.nodes.new('ShaderNodeTexImage')
            n.image = img
            n.interpolation = 'Linear'
            n.extension = 'EXTEND'
            image_nodes[k] = n
        vc = nt.nodes.new('ShaderNodeVertexColor')
        vc.layer_name = 'Contact'
        mult = nt.nodes.new('ShaderNodeMixRGB')
        mult.blend_type = 'MULTIPLY'
        mult.inputs[0].default_value = 1.0
        nt.links.new(image_nodes['color'].outputs['Color'], mult.inputs[1])
        nt.links.new(vc.outputs['Color'], mult.inputs[2])
        nt.links.new(mult.outputs['Color'], bs.inputs['Base Color'])

        sep = nt.nodes.new('ShaderNodeSeparateColor')
        nt.links.new(image_nodes['orm'].outputs['Color'], sep.inputs['Color'])
        nt.links.new(sep.outputs['Green'], bs.inputs['Roughness'])
        nt.links.new(sep.outputs['Blue'], bs.inputs['Metallic'])

        gn = nt.nodes.new('ShaderNodeGroup')
        gn.node_tree = ao_group
        nt.links.new(sep.outputs['Red'], gn.inputs['Occlusion'])

        nm = nt.nodes.new('ShaderNodeNormalMap')
        nm.inputs['Strength'].default_value = 0.25 if is_glow else 0.78
        nt.links.new(image_nodes['normal'].outputs['Color'], nm.inputs['Color'])
        nt.links.new(nm.outputs['Normal'], bs.inputs['Normal'])
        if is_glow:
            nt.links.new(image_nodes['color'].outputs['Color'], bs.inputs['Emission Color'])
            bs.inputs['Emission Strength'].default_value = 1.25
        mats[key] = m
    return mats['atlas'], mats['glow']


def contact_bake_and_bind(ob, mat_atlas, mat_glow):
    me = ob.data
    glow_slots = {i for i, m in enumerate(me.materials) if m and m.name == 'sp_glow'}
    glow_flags = [p.material_index in glow_slots for p in me.polygons]
    has_glow = any(glow_flags)
    verts = [v.co.copy() for v in me.vertices]
    tris = [list(p.vertices) for p in me.polygons]
    bvh = BVHTree.FromPolygons(verts, tris, all_triangles=True, epsilon=0.00005)
    sums = np.zeros((len(verts), 3), np.float64)
    counts = np.zeros(len(verts), np.float64)
    dirs_2d = [(0.0, 0.0)]
    for i in range(5):
        a = i * math.tau / 5.0
        dirs_2d.append((0.48 * math.cos(a), 0.48 * math.sin(a)))
    n_rays = len(dirs_2d)
    for p, is_glow in zip(me.polygons, glow_flags):
        if is_glow:
            for vi in p.vertices:
                sums[vi] += (1.0, 0.99, 0.95)
                counts[vi] += 1.0
            continue
        center = p.center.copy()
        n = p.normal.normalized() if p.normal.length > 1e-6 else Vector((0, 0, 1))
        ref = Vector((0.23, 0.47, 0.93)) if abs(n.z) < 0.9 else Vector((0.93, 0.23, 0.17))
        tangent = n.cross(ref).normalized()
        bitangent = n.cross(tangent).normalized()
        blocked = 0.0
        origin = center + n * 0.002
        for dx, dy in dirs_2d:
            hit, _, _, dist = bvh.ray_cast(origin, (n + tangent * dx + bitangent * dy).normalized(), 0.22)
            if hit is not None:
                blocked += 0.85 * (1.0 - dist / 0.22)
        floor_ao = 0.10 * max(0.0, 1.0 - center.z / 0.14)
        shade = round(max(0.70, min(1.0, 1.0 - min(0.28, (blocked / n_rays) * 0.34 + floor_ao))) * 48.0) / 48.0
        for vi in p.vertices:
            sums[vi] += (shade, shade * 0.995, shade * 0.985)
            counts[vi] += 1.0
    avg = sums / np.maximum(counts[:, None], 1.0)
    attr = me.color_attributes.new(name='Contact', type='BYTE_COLOR', domain='POINT')
    values = np.ones((len(verts), 4), np.float32)
    values[:, :3] = avg
    attr.data.foreach_set('color', values.ravel())
    me.color_attributes.active_color = attr
    me.materials.clear()
    me.materials.append(mat_atlas)
    if has_glow:
        me.materials.append(mat_glow)
        for p, is_glow in zip(me.polygons, glow_flags):
            p.material_index = 1 if is_glow else 0
    else:
        for p in me.polygons:
            p.material_index = 0


EXPECTED_NAMES = {
    'sp_moon_arch', 'sp_wall_panel_bay', 'sp_ceiling_truss', 'sp_floor_brazier', 'sp_wood_screen_tall', 'sp_hanging_sign_rack',
    'sp_loren_armory_wall', 'sp_loren_grindstone', 'sp_duoc_drying_rack', 'sp_gom_kiln_shelf', 'sp_gom_dragon_urn',
    'sp_moc_tool_cabinet', 'sp_tratrang_tea_wall', 'sp_thuhoa_scroll_rack', 'sp_den_chandelier', 'sp_hoavien_rockery',
    'sp_phongthuy_altar', 'sp_huong_drying_frame', 'sp_tientrang_grille', 'sp_dichtram_cargo', 'sp_namon_archive', 'sp_may_mannequin',
    'sp_item_abacus_scale', 'sp_item_bronze_bell', 'sp_item_jade_seal', 'sp_item_tea_box', 'sp_item_elixir_gourd',
    'sp_item_ceramic_set', 'sp_item_silk_cushion', 'sp_item_wine_jar_set', 'sp_item_travel_kit', 'sp_item_wood_carving',
}


def glb_audit(path):
    raw = Path(path).read_bytes()
    magic, version, length = struct.unpack_from('<III', raw)
    assert magic == 0x46546C67 and version == 2 and length == len(raw)
    jl, jt = struct.unpack_from('<II', raw, 12)
    doc = json.loads(raw[20:20 + jl])
    assert jt == 0x4E4F534A
    nodes = []
    for n in doc.get('nodes', []):
        if 'mesh' not in n:
            continue
        mesh = doc['meshes'][n['mesh']]
        tris = sum(doc['accessors'][p['indices']]['count'] // 3 for p in mesh['primitives'])
        mins = [1e9, 1e9, 1e9]
        maxs = [-1e9, -1e9, -1e9]
        for p in mesh['primitives']:
            pos = doc['accessors'][p['attributes']['POSITION']]
            assert {'NORMAL', 'TEXCOORD_0', 'COLOR_0'} <= set(p['attributes']), (n['name'], p['attributes'])
            for k in range(3):
                mins[k] = min(mins[k], pos['min'][k])
                maxs[k] = max(maxs[k], pos['max'][k])
        assert abs(mins[1]) < 0.015, f"{n['name']} not grounded: y_min={mins[1]}"
        nodes.append({'name': n['name'], 'triangles': tris, 'y_min': round(mins[1], 4),
                      'dims_whd': [round(b - a, 3) for a, b in zip(mins, maxs)]})
    actual = {n['name'] for n in nodes}
    assert actual == EXPECTED_NAMES and len(nodes) == 32, (EXPECTED_NAMES - actual, actual - EXPECTED_NAMES)
    mat_names = {m['name'] for m in doc['materials']}
    assert mat_names <= {'ShopProps_Atlas', 'ShopProps_Glow'}, mat_names
    total_tris = sum(n['triangles'] for n in nodes)
    assert total_tris <= 55_000, f'Triangle budget exceeded: {total_tris}'
    assert len(raw) <= 950_000, f'Size budget exceeded: {len(raw)} bytes'
    return {
        'bytes': len(raw),
        'decimal_MB': round(len(raw) / 1e6, 4),
        'mesh_nodes': len(nodes),
        'materials': [m['name'] for m in doc['materials']],
        'images': len(doc['images']),
        'triangles': total_tris,
        'assets': nodes,
    }


def export_glb():
    activate(ASSETS)
    raw_glb = WORK / 'shop-props-raw.glb'
    props = bpy.ops.export_scene.gltf.get_rna_type().properties
    options = dict(
        filepath=str(raw_glb), export_format='GLB', use_selection=True,
        export_yup=True, export_apply=True, export_texcoords=True, export_normals=True,
        export_tangents=False, export_materials='EXPORT', export_extras=True,
        export_animations=False, export_cameras=False, export_lights=False,
        export_image_format='AUTO', export_meshopt_compression_enable=False,
        export_all_vertex_colors=True, export_vertex_color='ACTIVE',
    )
    options = {k: v for k, v in options.items() if k in props}
    bpy.ops.export_scene.gltf(**options)

    compact_script = WORK / 'compact-shop-props.mjs'
    compact_script.write_text(r"""import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
const [repo, input, output] = process.argv.slice(2);
const require = createRequire(path.join(repo, 'package.json'));
const { NodeIO } = require('@gltf-transform/core');
const { ALL_EXTENSIONS, EXTMeshoptCompression, KHRMeshQuantization, EXTTextureWebP } = require('@gltf-transform/extensions');
const { dedup, weld, reorder, quantize } = require('@gltf-transform/functions');
const { MeshoptEncoder, MeshoptDecoder } = await import(pathToFileURL(require.resolve('meshoptimizer')).href);
await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
  'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder,
});
const doc = await io.read(input);
const sharp = require('sharp');
doc.createExtension(EXTTextureWebP).setRequired(true);
await doc.transform(dedup());
for (const texture of doc.getRoot().listTextures()) {
  const image = texture.getImage();
  if (!image) continue;
  const name = (texture.getName() || '').toLowerCase();
  const isNormal = name.includes('normal');
  const isOrm = name.includes('orm');
  const opts = isNormal ? { quality: 82, smartSubsample: false, effort: 6 } : isOrm ? { quality: 84, smartSubsample: false, effort: 6 } : { quality: 86, effort: 6 };
  const webpBuf = await sharp(image).webp(opts).toBuffer();
  texture.setImage(new Uint8Array(webpBuf));
  texture.setMimeType('image/webp');
}
for (const mesh of doc.getRoot().listMeshes()) {
  for (const prim of mesh.listPrimitives()) {
    const pos = prim.getAttribute('POSITION');
    if (!pos) continue;
    const arr = pos.getArray();
    for (let i = 0; i < arr.length; i++) arr[i] = Math.round(arr[i] * 2048) / 2048;
    pos.setArray(arr);
  }
}
await doc.transform(
  dedup(), weld(), reorder({ encoder: MeshoptEncoder, target: 'size' }),
  quantize({ pattern: /^(NORMAL|TEXCOORD|COLOR)(_[0-9]+)?$/, quantizeNormal: 8, quantizeTexcoord: 10, quantizeColor: 8 })
);
doc.createExtension(KHRMeshQuantization).setRequired(true);
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });
await io.write(output, doc);
""", encoding='utf-8')
    packed = WORK / 'shop-props-packed.glb'
    subprocess.run(['node', str(compact_script), str(REPO), str(raw_glb), str(packed)], check=True)
    audit = glb_audit(packed)
    os.replace(packed, OUT)
    return audit


def render_sheets():
    """Render both TEXTURED and CLAY 8x4 angled showcase sheets for mandatory visual inspection."""
    for idx, ob in enumerate(ASSETS):
        ob.hide_render = False
        col, row = idx % 8, idx // 8
        dims = ob.dimensions
        m = max(dims.x, dims.y, dims.z, 0.001)
        sc = min(1.0, 2.2 / m)
        ob.scale = (sc, sc, sc)
        ob.location = ((col - 3.5) * 2.95, 0.0, (1.5 - row) * 2.95)
        ob.rotation_euler = (0.0, 0.0, 0.36)

    if not SCENE.world:
        SCENE.world = bpy.data.worlds.new('ReviewWorld')
    if bpy.app.version < (5, 0, 0):
        SCENE.world.use_nodes = True
    bg = SCENE.world.node_tree.nodes.get('Background') if SCENE.world.node_tree else None
    if bg:
        bg.inputs['Color'].default_value = (0.14, 0.12, 0.10, 1.0)
        bg.inputs['Strength'].default_value = 0.85

    key = bpy.data.objects.new('KeySun', bpy.data.lights.new('KeySun', 'SUN'))
    key.data.energy = 3.2
    key.rotation_euler = (0.78, 0.22, -0.58)
    SCENE.collection.objects.link(key)

    fill = bpy.data.objects.new('FillSun', bpy.data.lights.new('FillSun', 'SUN'))
    fill.data.energy = 1.2
    fill.rotation_euler = (1.1, -0.3, 2.4)
    SCENE.collection.objects.link(fill)

    cam_data = bpy.data.cameras.new('SheetCam')
    cam_data.type = 'ORTHO'
    cam_data.ortho_scale = 26.2
    cam = bpy.data.objects.new('SheetCam', cam_data)
    cam.location = (0.0, -21.0, 6.2)
    cam.rotation_euler = (Vector((0.0, 0.0, 0.85)) - cam.location).to_track_quat('-Z', 'Y').to_euler()
    SCENE.collection.objects.link(cam)
    SCENE.camera = cam

    SCENE.render.resolution_x = 1920
    SCENE.render.resolution_y = 1080
    SCENE.render.image_settings.file_format = 'PNG'
    SCENE.cycles.samples = 16

    tex_path = WORK / 'props_sheet_textured.png'
    SCENE.render.filepath = str(tex_path)
    bpy.ops.render.render(write_still=True)
    print('RENDERED_TEXTURED:', tex_path, flush=True)

    clay = bpy.data.materials.new('ClayOverride')
    if bpy.app.version < (5, 0, 0):
        clay.use_nodes = True
    bs = clay.node_tree.nodes.get('Principled BSDF')
    bs.inputs['Base Color'].default_value = (0.64, 0.62, 0.59, 1.0)
    bs.inputs['Roughness'].default_value = 0.62
    SCENE.view_layers[0].material_override = clay
    clay_path = WORK / 'props_sheet_clay.png'
    SCENE.render.filepath = str(clay_path)
    bpy.ops.render.render(write_still=True)
    SCENE.view_layers[0].material_override = None
    print('RENDERED_CLAY:', clay_path, flush=True)

    for ob in ASSETS:
        ob.location = (0.0, 0.0, 0.0)
        ob.scale = (1.0, 1.0, 1.0)
        ob.rotation_euler = (0.0, 0.0, 0.0)


def main():
    start = time.time()
    builders = [
        build_moon_arch, build_wall_panel_bay, build_ceiling_truss, build_floor_brazier,
        build_wood_screen_tall, build_hanging_sign_rack,
        build_loren_armory_wall, build_loren_grindstone, build_duoc_drying_rack, build_gom_kiln_shelf,
        build_gom_dragon_urn, build_moc_tool_cabinet, build_tratrang_tea_wall, build_thuhoa_scroll_rack,
        build_den_chandelier, build_hoavien_rockery, build_phongthuy_altar, build_huong_drying_frame,
        build_tientrang_grille, build_dichtram_cargo, build_namon_archive, build_may_mannequin,
        build_item_abacus_scale, build_item_bronze_bell, build_item_jade_seal, build_item_tea_box,
        build_item_elixir_gourd, build_item_ceramic_set, build_item_silk_cushion, build_item_wine_jar_set,
        build_item_travel_kit, build_item_wood_carving,
    ]
    for fn in builders:
        fn()
        ob = ASSETS[-1]
        print(f'BUILT {ob.name}: {len(ob.data.polygons)} tris  dims={[round(d, 2) for d in ob.dimensions]}', flush=True)

    imgs = bake_shared_atlas(A.reuse_bake)
    mat_atlas, mat_glow = build_final_materials(imgs)
    for ob in ASSETS:
        contact_bake_and_bind(ob, mat_atlas, mat_glow)

    if not A.skip_export:
        audit = export_glb()
        audit['production_seconds'] = round(time.time() - start, 2)
        (WORK / 'shop-props-audit.json').write_text(json.dumps(audit, indent=2), encoding='utf-8')
        print('SHOP_PROPS_GLB_AUDIT:', json.dumps({k: v for k, v in audit.items() if k != 'assets'}), flush=True)

    if A.review:
        render_sheets()

    print('SHOP_PROPS_DONE', str(OUT), 'seconds', round(time.time() - start, 2), flush=True)


if __name__ == '__main__':
    try:
        main()
    except Exception:
        import traceback
        traceback.print_exc()
        sys.exit(1)
