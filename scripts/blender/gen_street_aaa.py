# -*- coding: utf-8 -*-
"""AAA Street Furniture & Props Pack for Huyen Quan (Blender 5.2, meters, native glTF +Z fronts).

Production export (all 15 named street props):
  Blender --background --python scripts/blender/gen_street_aaa.py --
    --out public/models/street-aaa.glb
    --work output/street-aaa [--reuse-bake] [--review]

Named meshes exported (15 total, <= 40,000 tris, <= 1.0 MB):
  1. Carved Street Benches (3 seats each, seat top y=0.45 m, W=2.00 m, D=0.56 m, front +Z):
     - street_bench_0: Ming carved timber park bench (curved slatted backrest, mortised armrests,
       cloud-scroll aprons, chamfered legs on stone foot pads)
     - street_bench_1: Classical granite & carved limestone garden bench (thick bevelled slab,
       twin carved ruyi/cloud pedestals, recessed relief panel)
     - street_bench_2: Riverside imperial timber-and-stone bench (stone base plinths, sculpted
       lotus-bud post finials, curved horizontal backrest rail, slatted seat planks)
  2. Carved Street Stools (single-person, seat top y=0.45 m, footprint ~0.44x0.44 m):
     - street_stool_0: Ming square waisted wooden stool (humpback stretchers, horse-hoof feet,
       framed seat panel)
     - street_stool_1: Carved granite drum stool (embossed stud bands, pierced side medallions,
       bevelled rim)
     - street_stool_2: Celadon glazed octagonal garden stool (lotus-petal molding, recessed
       quatrefoil side cutouts)
  3. Carved Street Lantern Posts (height 3.60 m, carved stone plinth, Street_GlowSilk panes):
     - street_lamp_0: Square granite plinth + tapered cinnabar post + cloud bracket (+0.55 m
       overhang) + hexagonal palace lantern with upturned eaves, bronze finial, tassel
     - street_lamp_1: Courtyard/bridge carved stone pedestal lamp (octagonal lotus base,
       fluted stone pillar, pierced stone firebox, pagoda stone roof cap)
     - street_lamp_2: Dark iron-and-timber market lantern stand (stepped stone curb plinth,
       dual symmetrical bracket arms, bronze scrolls, twin drum silk lanterns)
  4. Street Planters & Bollards:
     - street_planter_0: Octagonal carved granite planter (1.15x1.15x0.62 m, corner pillars,
       bevelled lip, textured soil mound)
     - street_planter_1: Glazed celadon ceramic drum planter (D 0.88 x 0.68 m, stone ring
       plinth, bronze lion-ring bosses, soil mound)
     - street_planter_2: Carved granite lotus-cap street bollard (0.38x0.38x0.92 m, bevelled
       shaft, engraved collar band, carved lotus bud top)
  5. Hollow Courtyard Wells (GENUINE hollow ring with recessed dark-teal water inside):
     - street_well_0: Octagonal carved stone wellhead (D 1.35 m, curb 0.78 m) + twin timber
       posts + windlass pulley + pitched grey-tile roof
     - street_well_1: Round weathered granite wellhead with rope-worn rim grooves, stepped
       stone apron (D 1.90 m), recessed water, wrought-iron bucket hook arch
     - street_well_2: Square imperial limestone courtyard well with corner lotus pillars,
       stone apron, hollow water cavity, and stone canopy lintel

Shared Materials (2 total, referencing 1 shared Cycles-baked 1024x1024 4x4 PBR swatch atlas):
  - Street_Atlas: sRGB Base Color + Tangent Normal + Packed ORM (micro-AO R, rough G, metal B)
    + per-vertex 12-ray BVH contact occlusion in COLOR_0
  - Street_GlowSilk: Emissive warm lantern silk reusing the same baked atlas images
"""
from __future__ import annotations

import argparse
import json
import math
import os
from pathlib import Path
import runpy
import struct
import subprocess
import sys
import time

import bmesh
import bpy
import numpy as np
from mathutils import Euler, Matrix, Vector
from mathutils.bvhtree import BVHTree


def arguments():
    p = argparse.ArgumentParser()
    p.add_argument('--out', default='public/models/street-aaa.glb')
    p.add_argument('--work', default='output/street-aaa')
    p.add_argument('--reuse-bake', action='store_true')
    p.add_argument('--review', action='store_true')
    p.add_argument('--skip-export', action='store_true')
    p.add_argument('--look-script', default=r'C:\Users\User\.claude\skills\aaa-web-game\scripts\blender_look.py')
    return p.parse_args(sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else [])


A = arguments()
REPO = Path(__file__).resolve().parents[2]
WORK = (Path(A.work) if Path(A.work).is_absolute() else REPO / A.work).resolve()
WORK.mkdir(parents=True, exist_ok=True)
OUT = (Path(A.out) if Path(A.out).is_absolute() else REPO / A.out).resolve()
OUT.parent.mkdir(parents=True, exist_ok=True)

bpy.ops.wm.read_factory_settings(use_empty=True)
SCENE = bpy.context.scene
SCENE.unit_settings.system = 'METRIC'
SCENE.unit_settings.scale_length = 1.0
SCENE.render.engine = 'CYCLES'
SCENE.cycles.device = 'CPU'
SCENE.cycles.samples = 8
SCENE.render.threads_mode = 'FIXED'
SCENE.render.threads = min(12, os.cpu_count() or 4)
SCENE.cycles.use_denoising = False

ATLAS_SIZE = 1024
GRID_COLS = 4
GRID_ROWS = 4
ATLAS_PAD = 8.0 / ATLAS_SIZE  # 8 px seamless toroidal guard band per 256x256 tile

# 4x4 = 16 seamless Cycles-baked PBR swatches shared by all 15 street assets.
# (name, dark_hex, light_hex, base_rough, metallic, kind)
SWATCHES = [
    ('lacquer',      '6b241c', 'a83c2d', .33, .02, 'lacquer'),  # 0: cinnabar lacquer timber
    ('limestone',    'c4b395', 'e8dcc4', .74, .00, 'stone'),    # 1: dressed imperial limestone
    ('granite',      '6d746f', 'a4aa9f', .84, .00, 'granite'),  # 2: weathered bluestone/granite
    ('dark_granite', '494f4c', '737973', .86, .00, 'granite'),  # 3: wet/grounded dark granite
    ('rosewood',     '432419', '744330', .42, .00, 'wood'),     # 4: Ming carved rosewood
    ('walnut',       '69452a', 'a4744a', .52, .00, 'wood'),     # 5: warm aged walnut planks
    ('brass',        '8f682d', 'd7b368', .28, .88, 'brushed'),  # 6: brushed antique bronze/brass
    ('iron',         '212529', '434b51', .44, .78, 'brushed'),  # 7: forged blackened wrought iron
    ('celadon',      '2d6153', '6fa28f', .21, .04, 'glaze'),    # 8: Longquan celadon jade glaze
    ('roof_tile',    '444b52', '707a83', .72, .00, 'tile'),     # 9: grey-slate yin-yang roof tile
    ('soil',         '332419', '5e4632', .94, .00, 'soil'),     # 10: rich crumbly garden soil
    ('water',        '143842', '2a6370', .14, .06, 'water'),    # 11: serene dark-teal well water
    ('glow_silk',    'efc568', 'ffefc2', .62, .00, 'silk'),     # 12: warm glowing lantern silk
    ('crimson_silk', '7c1e1b', 'b83b32', .66, .00, 'silk'),     # 13: crimson tassel & lantern trim
    ('pale_stone',   'baa88b', 'e1d4bb', .67, .00, 'vein'),     # 14: carved cream relief stone
    ('moss_stone',   '53614f', '839179', .88, .00, 'granite'),  # 15: moss-kissed weathered granite
]

T_LACQUER      = 0
T_LIMESTONE    = 1
T_GRANITE      = 2
T_DARK_GRANITE = 3
T_ROSEWOOD     = 4
T_WALNUT       = 5
T_BRASS        = 6
T_IRON         = 7
T_CELADON      = 8
T_TILE         = 9
T_SOIL         = 10
T_WATER        = 11
T_GLOW         = 12
T_CRIMSON      = 13
T_PALE_STONE   = 14
T_MOSS_STONE   = 15

SOURCE_MATS = []
ASSETS = []
PARTS = []


def linear(h):
    rgb = [int(h[i:i + 2], 16) / 255.0 for i in (0, 2, 4)]
    return tuple(c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4 for c in rgb)


def activate(objects):
    bpy.ops.object.select_all(action='DESELECT')
    for ob in objects:
        ob.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]


def source_material(spec):
    """Multi-layer 4D toroidal seamless PBR shader for crisp 1024px Cycles baking (4x4 grid)."""
    name, c0, c1, rough, metal, kind = spec
    m = bpy.data.materials.new('source_' + name)
    if bpy.app.version < (5, 0, 0):
        m.use_nodes = True
    nt = m.node_tree
    bs = nt.nodes.get('Principled BSDF')

    uv = nt.nodes.new('ShaderNodeTexCoord')
    scale = nt.nodes.new('ShaderNodeVectorMath')
    scale.operation = 'MULTIPLY'
    scale.inputs[1].default_value = (float(GRID_COLS), float(GRID_ROWS), 1.0)
    nt.links.new(uv.outputs['UV'], scale.inputs[0])

    tile = next(i for i, s in enumerate(SWATCHES) if s[0] == name)
    u_pad = GRID_COLS * ATLAS_PAD
    v_pad = GRID_ROWS * ATLAS_PAD
    u_span = 1.0 - 2.0 * u_pad
    v_span = 1.0 - 2.0 * v_pad

    local = nt.nodes.new('ShaderNodeVectorMath')
    local.operation = 'ADD'
    local.inputs[1].default_value = (-(tile % GRID_COLS) - u_pad, -(tile // GRID_COLS) - v_pad, 0.0)
    nt.links.new(scale.outputs['Vector'], local.inputs[0])

    turn = nt.nodes.new('ShaderNodeVectorMath')
    turn.operation = 'MULTIPLY'
    turn.inputs[1].default_value = (math.tau / u_span, math.tau / v_span, 1.0)
    nt.links.new(local.outputs['Vector'], turn.inputs[0])

    xy = nt.nodes.new('ShaderNodeSeparateXYZ')
    nt.links.new(turn.outputs['Vector'], xy.inputs['Vector'])
    circular = []
    for src_axis, op in (('X', 'COSINE'), ('X', 'SINE'), ('Y', 'COSINE'), ('Y', 'SINE')):
        n = nt.nodes.new('ShaderNodeMath')
        n.operation = op
        nt.links.new(xy.outputs[src_axis], n.inputs[0])
        circular.append(n)

    base_vec = nt.nodes.new('ShaderNodeCombineXYZ')
    for i, axis in enumerate(('X', 'Y', 'Z')):
        nt.links.new(circular[i].outputs[0], base_vec.inputs[axis])

    # Anisotropic directional stretch per material class (square 256x256 tiles).
    if kind in ('wood', 'lacquer'):
        su, sv = 3.0, 0.42
    elif kind == 'vein':
        su, sv = 0.55, 2.4
    elif kind == 'brushed':
        su, sv = 3.8, 0.50
    elif kind == 'tile':
        su, sv = 2.8, 0.65
    elif kind == 'silk':
        su, sv = 2.0, 2.0
    elif kind == 'water':
        su, sv = 1.35, 1.35
    else:  # stone, granite, glaze, soil
        su, sv = 1.4, 1.4

    stretch = nt.nodes.new('ShaderNodeVectorMath')
    stretch.operation = 'MULTIPLY'
    stretch.inputs[1].default_value = (su, su, sv)
    nt.links.new(base_vec.outputs['Vector'], stretch.inputs[0])

    wscale = nt.nodes.new('ShaderNodeMath')
    wscale.operation = 'MULTIPLY'
    wscale.inputs[1].default_value = sv
    nt.links.new(circular[3].outputs[0], wscale.inputs[0])

    iso_stretch = nt.nodes.new('ShaderNodeVectorMath')
    iso_stretch.operation = 'MULTIPLY'
    iso_stretch.inputs[1].default_value = (1.4, 1.4, 1.4)
    nt.links.new(base_vec.outputs['Vector'], iso_stretch.inputs[0])

    iso_w = nt.nodes.new('ShaderNodeMath')
    iso_w.operation = 'MULTIPLY'
    iso_w.inputs[1].default_value = 1.4
    nt.links.new(circular[3].outputs[0], iso_w.inputs[0])

    # Layer 1: Broad organic tonal variation (macro).
    macro = nt.nodes.new('ShaderNodeTexNoise')
    macro.noise_dimensions = '4D'
    macro.inputs['Scale'].default_value = {
        'lacquer': 3.4, 'wood': 4.0, 'stone': 3.2, 'granite': 3.6,
        'vein': 3.4, 'brushed': 3.0, 'glaze': 2.6, 'tile': 3.6,
        'soil': 4.8, 'water': 2.8, 'silk': 3.2,
    }[kind]
    macro.inputs['Detail'].default_value = 5.0
    macro.inputs['Roughness'].default_value = 0.58
    nt.links.new(stretch.outputs['Vector'], macro.inputs['Vector'])
    nt.links.new(wscale.outputs[0], macro.inputs['W'])

    # Layer 2: Mid-scale directional fibers / veins / stone grain / ripples.
    mid = nt.nodes.new('ShaderNodeTexNoise')
    mid.noise_dimensions = '4D'
    mid.inputs['Scale'].default_value = {
        'lacquer': 12.0, 'wood': 14.5, 'stone': 10.5, 'granite': 13.5,
        'vein': 10.0, 'brushed': 17.0, 'glaze': 8.0, 'tile': 12.5,
        'soil': 16.0, 'water': 7.5, 'silk': 15.0,
    }[kind]
    mid.inputs['Detail'].default_value = 6.0
    mid.inputs['Roughness'].default_value = 0.64
    nt.links.new(stretch.outputs['Vector'], mid.inputs['Vector'])
    nt.links.new(wscale.outputs[0], mid.inputs['W'])

    # Layer 3: Crisp micro grain / mineral pores / crackle / soil crumb.
    if kind in ('stone', 'granite', 'vein', 'soil'):
        micro = nt.nodes.new('ShaderNodeTexVoronoi')
        micro.voronoi_dimensions = '4D'
        micro.feature = 'F1'
        micro.inputs['Scale'].default_value = {'granite': 24.0, 'stone': 20.0, 'vein': 22.0, 'soil': 28.0}[kind]
        nt.links.new(iso_stretch.outputs['Vector'], micro.inputs['Vector'])
        nt.links.new(iso_w.outputs[0], micro.inputs['W'])
        micro_out = micro.outputs['Distance']
    elif kind == 'glaze':
        micro = nt.nodes.new('ShaderNodeTexVoronoi')
        micro.voronoi_dimensions = '4D'
        micro.feature = 'DISTANCE_TO_EDGE'
        micro.inputs['Scale'].default_value = 8.5
        nt.links.new(iso_stretch.outputs['Vector'], micro.inputs['Vector'])
        nt.links.new(iso_w.outputs[0], micro.inputs['W'])
        crackle = nt.nodes.new('ShaderNodeMapRange')
        crackle.inputs['From Min'].default_value = 0.0
        crackle.inputs['From Max'].default_value = 0.068
        crackle.inputs['To Min'].default_value = 0.16
        crackle.inputs['To Max'].default_value = 1.0
        nt.links.new(micro.outputs['Distance'], crackle.inputs['Value'])
        micro_out = crackle.outputs['Result']
    elif kind == 'water':
        micro = nt.nodes.new('ShaderNodeTexNoise')
        micro.noise_dimensions = '4D'
        micro.inputs['Scale'].default_value = 18.0
        micro.inputs['Detail'].default_value = 3.0
        micro.inputs['Roughness'].default_value = 0.45
        nt.links.new(iso_stretch.outputs['Vector'], micro.inputs['Vector'])
        nt.links.new(iso_w.outputs[0], micro.inputs['W'])
        micro_out = micro.outputs['Fac']
    else:
        micro = nt.nodes.new('ShaderNodeTexNoise')
        micro.noise_dimensions = '4D'
        micro.inputs['Scale'].default_value = 32.0 if kind in ('brushed', 'silk') else 26.0
        micro.inputs['Detail'].default_value = 4.0
        micro.inputs['Roughness'].default_value = 0.55
        nt.links.new(stretch.outputs['Vector'], micro.inputs['Vector'])
        nt.links.new(wscale.outputs[0], micro.inputs['W'])
        micro_out = micro.outputs['Fac']

    albedo_fac = nt.nodes.new('ShaderNodeMixRGB')
    albedo_fac.blend_type = 'MIX'
    albedo_fac.inputs[0].default_value = 0.34 if kind in ('wood', 'vein', 'granite', 'soil') else 0.25
    nt.links.new(macro.outputs['Fac'], albedo_fac.inputs[1])
    nt.links.new(mid.outputs['Fac'], albedo_fac.inputs[2])

    albedo_fac2 = nt.nodes.new('ShaderNodeMixRGB')
    albedo_fac2.blend_type = 'MIX'
    albedo_fac2.inputs[0].default_value = {
        'granite': 0.22, 'stone': 0.15, 'vein': 0.16, 'glaze': 0.16,
        'wood': 0.11, 'lacquer': 0.09, 'brushed': 0.12, 'tile': 0.18,
        'soil': 0.30, 'water': 0.16, 'silk': 0.14,
    }[kind]
    nt.links.new(albedo_fac.outputs['Color'], albedo_fac2.inputs[1])
    nt.links.new(micro_out, albedo_fac2.inputs[2])

    contrast = nt.nodes.new('ShaderNodeMapRange')
    contrast.inputs['From Min'].default_value = 0.22
    contrast.inputs['From Max'].default_value = 0.78
    contrast.inputs['To Min'].default_value = 0.0
    contrast.inputs['To Max'].default_value = 1.0
    nt.links.new(albedo_fac2.outputs['Color'], contrast.inputs['Value'])

    mix = nt.nodes.new('ShaderNodeMixRGB')
    mix.blend_type = 'MIX'
    mix.inputs[1].default_value = (*linear(c0), 1.0)
    mix.inputs[2].default_value = (*linear(c1), 1.0)
    nt.links.new(contrast.outputs['Result'], mix.inputs[0])
    nt.links.new(mix.outputs['Color'], bs.inputs['Base Color'])

    rough_spread = {
        'lacquer': 0.08, 'wood': 0.11, 'stone': 0.10, 'granite': 0.10,
        'vein': 0.13, 'brushed': 0.10, 'glaze': 0.07, 'tile': 0.11,
        'soil': 0.05, 'water': 0.05, 'silk': 0.07,
    }[kind]
    rough_map = nt.nodes.new('ShaderNodeMapRange')
    rough_map.inputs['From Min'].default_value = 0.15
    rough_map.inputs['From Max'].default_value = 0.85
    rough_map.inputs['To Min'].default_value = max(0.08, rough - rough_spread)
    rough_map.inputs['To Max'].default_value = min(0.98, rough + rough_spread)
    nt.links.new(albedo_fac2.outputs['Color'], rough_map.inputs['Value'])
    nt.links.new(rough_map.outputs['Result'], bs.inputs['Roughness'])
    bs.inputs['Metallic'].default_value = metal

    height_mix = nt.nodes.new('ShaderNodeMixRGB')
    height_mix.blend_type = 'MIX'
    height_mix.inputs[0].default_value = {
        'granite': 0.45, 'stone': 0.40, 'vein': 0.34, 'glaze': 0.35,
        'wood': 0.32, 'lacquer': 0.25, 'brushed': 0.42, 'tile': 0.38,
        'soil': 0.55, 'water': 0.30, 'silk': 0.40,
    }[kind]
    nt.links.new(mid.outputs['Fac'], height_mix.inputs[1])
    nt.links.new(micro_out, height_mix.inputs[2])

    bump = nt.nodes.new('ShaderNodeBump')
    bump_cfg = {
        'stone':   (0.42, 0.010),
        'granite': (0.48, 0.011),
        'vein':    (0.44, 0.010),
        'wood':    (0.44, 0.0085),
        'lacquer': (0.28, 0.006),
        'brushed': (0.34, 0.0055),
        'glaze':   (0.22, 0.005),
        'tile':    (0.42, 0.009),
        'soil':    (0.62, 0.016),
        'water':   (0.24, 0.005),
        'silk':    (0.26, 0.004),
    }[kind]
    bump.inputs['Strength'].default_value = bump_cfg[0]
    bump.inputs['Distance'].default_value = bump_cfg[1]
    nt.links.new(height_mix.outputs['Color'], bump.inputs['Height'])
    nt.links.new(bump.outputs['Normal'], bs.inputs['Normal'])

    ao_map = nt.nodes.new('ShaderNodeMapRange')
    ao_map.name = 'MicroAO'
    ao_map.inputs['From Min'].default_value = 0.15
    ao_map.inputs['From Max'].default_value = 0.85
    ao_map.inputs['To Min'].default_value = (
        0.78 if kind == 'soil' else (0.85 if kind in ('stone', 'granite', 'vein', 'tile') else 0.92)
    )
    ao_map.inputs['To Max'].default_value = 1.00
    nt.links.new(height_mix.outputs['Color'], ao_map.inputs['Value'])

    m.diffuse_color = (*linear(c1), 1.0)
    return m


SOURCE_MATS = [source_material(s) for s in SWATCHES]


# ============================================================================
#  UV PROJECTION & WATERTIGHT GEOMETRY BUILDERS
# ============================================================================

def tile_bounds(index):
    col, row = index % GRID_COLS, index // GRID_COLS
    w = 1.0 / GRID_COLS
    h = 1.0 / GRID_ROWS
    return col * w + ATLAS_PAD, row * h + ATLAS_PAD, w - 2.0 * ATLAS_PAD, h - 2.0 * ATLAS_PAD


def assign_tile_uv(ob, tile, smooth=False, scale_m=0.82):
    """Project each face into its guarded 256x256 tile in the 1024px atlas (~295 px/m)."""
    uv = ob.data.uv_layers.get('UVMap') or ob.data.uv_layers.new(name='UVMap')
    ob.data.uv_layers.active = uv
    tiles = [tile] * len(ob.data.polygons) if isinstance(tile, int) else tile
    assert len(tiles) == len(ob.data.polygons), (ob.name, len(tiles), len(ob.data.polygons))
    ob.data.materials.clear()
    slots = {}
    for index in dict.fromkeys(tiles):
        slots[index] = len(slots)
        ob.data.materials.append(SOURCE_MATS[index])
    all_vs = [v.co for v in ob.data.vertices]
    obj_mn = Vector((min(v.x for v in all_vs), min(v.y for v in all_vs), min(v.z for v in all_vs)))
    obj_mx = Vector((max(v.x for v in all_vs), max(v.y for v in all_vs), max(v.z for v in all_vs)))
    obj_center = (obj_mn + obj_mx) * 0.5
    obj_span = obj_mx - obj_mn
    for p, index in zip(ob.data.polygons, tiles):
        u0, v0, uw, vh = tile_bounds(index)
        p.material_index = slots[index]
        no = p.normal
        axis = max(range(3), key=lambda a: abs(no[a]))
        axes = (0, 2) if axis == 1 else ((1, 2) if axis == 0 else (0, 1))
        coords = [ob.data.vertices[vi].co for vi in p.vertices]
        if obj_span[axes[0]] <= scale_m and obj_span[axes[1]] <= scale_m:
            # Share consistent object-space UV projection across coplanar/bevel faces so weld() merges vertices!
            center = obj_center
            ax_u, ax_v = axes
        else:
            center = sum(coords, Vector()) / len(coords)
            spreads = [max(c[a] for c in coords) - min(c[a] for c in coords) for a in axes]
            ax_u, ax_v = (axes[1], axes[0]) if spreads[0] > spreads[1] else axes
        for li, co in zip(p.loop_indices, coords):
            u = 0.5 + (co[ax_u] - center[ax_u]) / scale_m
            v = 0.5 + (co[ax_v] - center[ax_v]) / scale_m
            uv.data[li].uv = (u0 + max(0.0, min(1.0, u)) * uw,
                              v0 + max(0.0, min(1.0, v)) * vh)
        p.use_smooth = smooth
    return ob


def assign_cylindrical_tile_uv(ob, tiles, seg, rings, closed_loop=False, smooth_sides=True):
    """Assign seamless continuous cylindrical UVs to revolved side rings (supports per-strip tiles)."""
    uv = ob.data.uv_layers.get('UVMap') or ob.data.uv_layers.new(name='UVMap')
    ob.data.uv_layers.active = uv
    n_strips = rings if closed_loop else (rings - 1)
    strip_tiles = [tiles] * n_strips if isinstance(tiles, int) else list(tiles)
    assert len(strip_tiles) == n_strips, (ob.name, len(strip_tiles), n_strips)
    ob.data.materials.clear()
    slots = {}
    for idx in dict.fromkeys(strip_tiles):
        slots[idx] = len(slots)
        ob.data.materials.append(SOURCE_MATS[idx])

    period = seg // 3 if seg % 3 == 0 else (seg // 2 if seg % 2 == 0 else seg)
    me = ob.data
    v_acc = 0.0
    prev_tile = None
    for j in range(n_strips):
        t_idx = strip_tiles[j]
        u0_tile, v0_tile, u_w, v_h = tile_bounds(t_idx)
        v_a = me.vertices[j * seg].co
        v_b = me.vertices[((j + 1) % rings) * seg].co
        ds = (v_b - v_a).length
        dv = min(0.95, max(0.01, ds / 0.52))
        if t_idx != prev_tile or v_acc + dv > 1.0:
            v_acc = 0.0
        va, vb = v_acc, v_acc + dv
        v_acc = vb
        prev_tile = t_idx
        slot = slots[t_idx]
        for i in range(seg):
            p = me.polygons[j * seg + i]
            p.material_index = slot
            k = i % period
            ua, ub = k / period, (k + 1) / period
            uvs = [(ua, va), (ub, va), (ub, vb), (ua, vb)]
            if not smooth_sides or abs(p.normal.z) > 0.85:
                p.use_smooth = False
            else:
                p.use_smooth = True
            for li, (u, v) in zip(p.loop_indices, uvs):
                uv.data[li].uv = (u0_tile + u * u_w, v0_tile + v * v_h)

    cap_start = n_strips * seg
    cap_tile = strip_tiles[0]
    u0_tile, v0_tile, u_w, v_h = tile_bounds(cap_tile)
    for k_cap, p in enumerate(me.polygons[cap_start:]):
        t_c = strip_tiles[-1] if k_cap > 0 else strip_tiles[0]
        u0_c, v0_c, uw_c, vh_c = tile_bounds(t_c)
        p.material_index = slots[t_c]
        p.use_smooth = False
        coords = [me.vertices[vi].co for vi in p.vertices]
        center = sum(coords, Vector()) / len(coords)
        for li, co in zip(p.loop_indices, coords):
            u = 0.5 + (co.x - center.x) / 0.52
            v = 0.5 + (co.y - center.y) / 0.52
            uv.data[li].uv = (u0_c + max(0.0, min(1.0, u)) * uw_c,
                              v0_c + max(0.0, min(1.0, v)) * vh_c)
    return ob


def recalculate_normals(me, require_closed=False):
    bm = bmesh.new()
    try:
        bm.from_mesh(me)
        bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
        if require_closed:
            non_manifold = [e.index for e in bm.edges if not (e.is_manifold and e.is_contiguous)]
            assert not non_manifold, f'{me.name}: non-manifold edges {non_manifold[:10]}'
            vol = bm.calc_volume(signed=True)
            if vol < 0:
                bmesh.ops.reverse_faces(bm, faces=list(bm.faces))
                vol = bm.calc_volume(signed=True)
            assert vol > 0, f'{me.name}: non-positive volume {vol}'
        bm.to_mesh(me)
    finally:
        bm.free()
    me.update()


def mesh_object(name, verts, faces, tile, smooth=False, *, require_closed=False, skip_uv=False, scale_m=0.96):
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    recalculate_normals(me, require_closed=require_closed)
    ob = bpy.data.objects.new(name, me)
    SCENE.collection.objects.link(ob)
    if not skip_uv:
        assign_tile_uv(ob, tile, smooth, scale_m=scale_m)
    PARTS.append(ob)
    return ob


def rotate_verts_about(verts, center, rot):
    if rot is None:
        return verts
    mat = Euler(rot, 'XYZ').to_matrix()
    c = Vector(center)
    return [tuple(c + mat @ (Vector(v) - c)) for v in verts]


def box(name, dims, loc, tile, bevel=.006, axis=None, rot=None):
    """Watertight rectangular/chamfered extrusion: chamfers large hero slabs while keeping thin bars lean."""
    dims, loc = list(dims), Vector(loc)
    axis = max(range(3), key=lambda k: dims[k]) if axis is None else axis
    cross = [k for k in range(3) if k != axis]
    w, d, length = dims[cross[0]], dims[cross[1]], dims[axis]
    n = max(1, math.ceil(length / 0.96))
    use_chamfer = (bevel >= 0.0085 and max(w, d) >= 0.40)

    if use_chamfer:
        b = min(bevel, w * .19, d * .19, length * .19)
        hw, hd = w / 2.0, d / 2.0
        c = max(.0001, b)
        ring_pts = [(-hw + c, -hd), (hw - c, -hd), (hw, -hd + c),
                    (hw, hd - c), (hw - c, hd), (-hw + c, hd),
                    (-hw, hd - c), (-hw, -hd + c)]
        k_ring = 8
    else:
        hw, hd = w / 2.0, d / 2.0
        ring_pts = [(-hw, -hd), (hw, -hd), (hw, hd), (-hw, hd)]
        k_ring = 4

    stations = [-length / 2.0 + length * i / n for i in range(n + 1)]
    verts = []
    for z in stations:
        for x, y in ring_pts:
            p = [0.0, 0.0, 0.0]
            p[axis], p[cross[0]], p[cross[1]] = z, x, y
            verts.append(tuple(Vector(p) + loc))
    verts = rotate_verts_about(verts, loc, rot)
    faces = [tuple(reversed(range(k_ring)))]
    for j in range(n):
        for i in range(k_ring):
            faces.append((j * k_ring + i, j * k_ring + (i + 1) % k_ring,
                          (j + 1) * k_ring + (i + 1) % k_ring, (j + 1) * k_ring + i))
    faces.append(tuple(n * k_ring + i for i in range(k_ring)))
    ob = mesh_object(name, verts, faces, tile, require_closed=True)
    if use_chamfer:
        for j in range(n):
            for i in (1, 3, 5, 7):
                ob.data.polygons[1 + j * 8 + i].use_smooth = True
    return ob


def trim_box(name, dims, loc, tile, axis=None, rot=None):
    """Crisp watertight rectangular strip/molding segmented for >=250 px/m texels."""
    dims, loc = list(dims), Vector(loc)
    axis = max(range(3), key=lambda k: dims[k]) if axis is None else axis
    cross = [k for k in range(3) if k != axis]
    hw, hd, length = dims[cross[0]] / 2.0, dims[cross[1]] / 2.0, dims[axis]
    n = max(1, math.ceil(length / 0.96))
    stations = [-length / 2.0 + length * i / n for i in range(n + 1)]
    ring = [(-hw, -hd), (hw, -hd), (hw, hd), (-hw, hd)]
    verts = []
    for z in stations:
        for x, y in ring:
            p = [0.0, 0.0, 0.0]
            p[axis], p[cross[0]], p[cross[1]] = z, x, y
            verts.append(tuple(Vector(p) + loc))
    verts = rotate_verts_about(verts, loc, rot)
    faces = [(3, 2, 1, 0)]
    for j in range(n):
        for i in range(4):
            faces.append((j * 4 + i, j * 4 + (i + 1) % 4,
                          (j + 1) * 4 + (i + 1) % 4, (j + 1) * 4 + i))
    faces.append(tuple(n * 4 + i for i in range(4)))
    return mesh_object(name, verts, faces, tile, require_closed=True)


def lathe(name, profile, center, tile, seg=20, flutes=0, amplitude=0.0,
          flute_z_range=None, rot_z=0.0, smooth_sides=True):
    """Watertight revolved solid (or faceted prism if smooth_sides=False) with cylindrical UVs."""
    verts, faces = [], []
    cx, cy, cz = center
    for radius, height in profile:
        amp = amplitude
        if flutes and flute_z_range is not None:
            z0, z1 = flute_z_range
            fade = 0.03
            if height <= z0 or height >= z1:
                amp = 0.0
            else:
                w = min(min(1.0, (height - z0) / fade), min(1.0, (z1 - height) / fade))
                amp = amplitude * (0.5 - 0.5 * math.cos(math.pi * w))
        for i in range(seg):
            a = rot_z + i * math.tau / seg
            r = radius * (1.0 + amp * math.cos((a - rot_z) * flutes)) if (flutes and amp > 0) else radius
            verts.append((cx + r * math.cos(a), cy + r * math.sin(a), cz + height))
    for j in range(len(profile) - 1):
        for i in range(seg):
            faces.append((j * seg + i, j * seg + (i + 1) % seg,
                          (j + 1) * seg + (i + 1) % seg, (j + 1) * seg + i))
    faces += [tuple(reversed(range(seg))), tuple((len(profile) - 1) * seg + i for i in range(seg))]
    ob = mesh_object(name, verts, faces, tile, require_closed=True, skip_uv=True)
    assign_cylindrical_tile_uv(ob, tile, seg, len(profile), closed_loop=False, smooth_sides=smooth_sides)
    return ob


def lathe_ring(name, profile, center, tiles, seg=24, flutes=0, amplitude=0.0,
               rot_z=0.0, smooth_sides=True, rope_grooves=None):
    """Watertight GENUINE HOLLOW ring/torus (wells, planters, collars) — NEVER seals the center!
    profile: closed loop of (radius, z) points going around the wall cross-section.
    tiles: single int or list of len(profile) tile indices (one per strip j -> j+1).
    rope_grooves: optional list of (azimuth_rad, half_width_rad, depth_m, z_min_for_groove).
    """
    verts, faces = [], []
    n_rings = len(profile)
    cx, cy, cz = center
    for radius, height in profile:
        for i in range(seg):
            a = rot_z + i * math.tau / seg
            r = radius * (1.0 + amplitude * math.cos((a - rot_z) * flutes)) if flutes else radius
            hz = height
            if rope_grooves:
                for g_az, g_hw, g_depth, g_zmin in rope_grooves:
                    if height >= g_zmin:
                        da = abs(((a - g_az + math.pi) % math.tau) - math.pi)
                        if da < g_hw:
                            w = 0.5 * (1.0 + math.cos(math.pi * da / g_hw))
                            hz -= g_depth * w
            verts.append((cx + r * math.cos(a), cy + r * math.sin(a), cz + hz))
    for j in range(n_rings):
        jn = (j + 1) % n_rings
        for i in range(seg):
            faces.append((j * seg + i, j * seg + (i + 1) % seg,
                          jn * seg + (i + 1) % seg, jn * seg + i))
    first_tile = tiles if isinstance(tiles, int) else tiles[0]
    ob = mesh_object(name, verts, faces, first_tile, require_closed=True, skip_uv=True)
    assign_cylindrical_tile_uv(ob, tiles, seg, n_rings, closed_loop=True, smooth_sides=smooth_sides)
    return ob


def swept_tube(name, points, rx, ry, tile, seg=10, closed=False, end_boost=1.0, smooth=True):
    """Twist-free parallel-transport 3D swept elliptical tube along any 3D polyline."""
    pts = [Vector(p) for p in points]
    n_pts = len(pts)
    assert n_pts >= 2
    tangents = []
    for k in range(n_pts):
        if closed:
            t = (pts[(k + 1) % n_pts] - pts[(k - 1) % n_pts]).normalized()
        elif k == 0:
            t = (pts[1] - pts[0]).normalized()
        elif k == n_pts - 1:
            t = (pts[-1] - pts[-2]).normalized()
        else:
            t = ((pts[k] - pts[k - 1]).normalized() + (pts[k + 1] - pts[k]).normalized())
            t = t.normalized() if t.length > 1e-6 else (pts[k + 1] - pts[k]).normalized()
        tangents.append(t)

    # Initial frame
    t0 = tangents[0]
    ref = Vector((0, 0, 1)) if abs(t0.z) < 0.9 else Vector((1, 0, 0))
    n_vec = t0.cross(ref).normalized()
    b_vec = t0.cross(n_vec).normalized()
    frames = [(n_vec, b_vec)]
    for k in range(1, n_pts):
        t_prev, t_cur = tangents[k - 1], tangents[k]
        axis = t_prev.cross(t_cur)
        if axis.length > 1e-6:
            ang = math.acos(max(-1.0, min(1.0, t_prev.dot(t_cur))))
            q = Matrix.Rotation(ang, 3, axis.normalized())
            n_vec = (q @ n_vec).normalized()
            b_vec = t_cur.cross(n_vec).normalized()
        frames.append((n_vec, b_vec))

    verts, faces = [], []
    for k, (p, (nv, bv)) in enumerate(zip(pts, frames)):
        eb = end_boost if (not closed and k in (0, n_pts - 1)) else 1.0
        for i in range(seg):
            a = i * math.tau / seg
            co = p + nv * (rx * eb * math.cos(a)) + bv * (ry * eb * math.sin(a))
            verts.append(tuple(co))

    n_strips = n_pts if closed else n_pts - 1
    for k in range(n_strips):
        kn = (k + 1) % n_pts
        for i in range(seg):
            faces.append((k * seg + i, k * seg + (i + 1) % seg,
                          kn * seg + (i + 1) % seg, kn * seg + i))
    if not closed:
        faces.append(tuple(reversed(range(seg))))
        faces.append(tuple((n_pts - 1) * seg + i for i in range(seg)))
    ob = mesh_object(name, verts, faces, tile, require_closed=True, skip_uv=True)
    assign_cylindrical_tile_uv(ob, tile, seg, n_pts, closed_loop=closed, smooth_sides=smooth)
    return ob


def relief(name, outline, depth, y, tile, bevel=0.0, rot_z=0.0, center_xy=(0.0, 0.0)):
    """Watertight carved silhouette in the X/Z plane; optionally rotated about Z."""
    n = len(outline)
    verts = [(x, y + d, z) for d in (-depth / 2.0, depth / 2.0) for x, z in outline]
    if rot_z != 0.0:
        cx, cy = center_xy
        ca, sa = math.cos(rot_z), math.sin(rot_z)
        verts = [(cx + (x - cx) * ca - (yy - cy) * sa,
                  cy + (x - cx) * sa + (yy - cy) * ca, z) for x, yy, z in verts]
    faces = [tuple(reversed(range(n))), tuple(n + i for i in range(n))]
    faces += [(i, (i + 1) % n, (i + 1) % n + n, i + n) for i in range(n)]
    return mesh_object(name, verts, faces, tile, require_closed=True)


def relief_yz(name, outline_yz, width_x, x, tile, bevel=0.0):
    """Watertight carved silhouette in the Y/Z plane (e.g. bench side scroll / lamp bracket)."""
    n = len(outline_yz)
    verts = [(x + d, y, z) for d in (-width_x / 2.0, width_x / 2.0) for y, z in outline_yz]
    faces = [tuple(reversed(range(n))), tuple(n + i for i in range(n))]
    faces += [(i, (i + 1) % n, (i + 1) % n + n, i + n) for i in range(n)]
    return mesh_object(name, verts, faces, tile, require_closed=True)


def ribbon_relief(name, points, width, depth, y, tile, bevel=.0014, rot_z=0.0):
    """Continuous watertight mitered carved scroll/volute ribbon in X/Z plane."""
    m = len(points)
    assert m >= 2
    half = width / 2.0
    left_pts, right_pts = [], []
    for i in range(m):
        if i == 0:
            dx, dz = points[1][0] - points[0][0], points[1][1] - points[0][1]
            ll = max(1e-6, math.hypot(dx, dz))
            nx, nz, sc = -dz / ll, dx / ll, 1.0
        elif i == m - 1:
            dx, dz = points[-1][0] - points[-2][0], points[-1][1] - points[-2][1]
            ll = max(1e-6, math.hypot(dx, dz))
            nx, nz, sc = -dz / ll, dx / ll, 1.0
        else:
            dx0, dz0 = points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]
            dx1, dz1 = points[i + 1][0] - points[i][0], points[i + 1][1] - points[i][1]
            l0, l1 = max(1e-6, math.hypot(dx0, dz0)), max(1e-6, math.hypot(dx1, dz1))
            n0x, n0z = -dz0 / l0, dx0 / l0
            n1x, n1z = -dz1 / l1, dx1 / l1
            mx, mz = n0x + n1x, n0z + n1z
            ml = math.hypot(mx, mz)
            if ml < 1e-5:
                nx, nz, sc = n0x, n0z, 1.0
            else:
                nx, nz = mx / ml, mz / ml
                sc = min(1.35, 1.0 / max(0.55, nx * n0x + nz * n0z))
        px, pz = points[i]
        left_pts.append((px + nx * half * sc, pz + nz * half * sc))
        right_pts.append((px - nx * half * sc, pz - nz * half * sc))

    yf, yb = y - depth / 2.0, y + depth / 2.0
    verts = ([(x, yf, z) for x, z in left_pts]
             + [(x, yf, z) for x, z in right_pts]
             + [(x, yb, z) for x, z in left_pts]
             + [(x, yb, z) for x, z in right_pts])
    if rot_z != 0.0:
        ca, sa = math.cos(rot_z), math.sin(rot_z)
        verts = [(x * ca - yy * sa, x * sa + yy * ca, z) for x, yy, z in verts]
    faces = []
    for i in range(m - 1):
        lf0, lf1 = i, i + 1
        rf0, rf1 = m + i, m + i + 1
        lb0, lb1 = 2 * m + i, 2 * m + i + 1
        rb0, rb1 = 3 * m + i, 3 * m + i + 1
        faces.append((lf0, lf1, rf1, rf0))
        faces.append((rb0, rb1, lb1, lb0))
        faces.append((lf1, lf0, lb0, lb1))
        faces.append((rf0, rf1, rb1, rb0))
    faces.append((0, m, 3 * m, 2 * m))
    faces.append((2 * m - 1, m - 1, 3 * m - 1, 4 * m - 1))
    ob = mesh_object(name, verts, faces, tile, require_closed=True)
    if bevel:
        activate([ob])
        mod = ob.modifiers.new('Ribbon bevel', 'BEVEL')
        mod.width, mod.segments = bevel, 1
        mod.affect = 'EDGES'
        mod.use_clamp_overlap = True
        bpy.ops.object.modifier_apply(modifier=mod.name)
        recalculate_normals(ob.data, require_closed=True)
        assign_tile_uv(ob, tile, smooth=False)
    return ob


def rosette(x, z, radius, y, tile, petals=6, facing=None, rot_z=0.0):
    """Crisp carved lotus medallion boss (20–28 tris, single watertight relief)."""
    if radius >= 0.055:
        outline = []
        for i in range(8):
            a = math.tau * i / 8.0
            r = radius if i % 2 == 0 else radius * 0.56
            outline.append((x + r * math.cos(a), z + r * math.sin(a)))
    else:
        outline = [(x + radius * math.cos(i * math.tau / 6.0),
                    z + radius * math.sin(i * math.tau / 6.0)) for i in range(6)]
    relief('carved_rosette', outline, .020, y, tile, bevel=0.0, rot_z=rot_z)


def water_surface(name, radius, z, center, tile=T_WATER, shape='circle', seg=8):
    """Watertight recessed rippled dark-teal water disc inside a hollow well."""
    cx, cy, cz = center
    thickness = 0.045
    verts, faces = [], []
    if shape == 'square':
        for z_off in (-thickness, 0.0):
            for u, v in ((-radius, -radius), (radius, -radius), (radius, radius), (-radius, radius)):
                verts.append((cx + u, cy + v, cz + z + z_off))
        faces = [
            (0, 3, 2, 1), (4, 5, 6, 7),
            (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7),
        ]
        return mesh_object(name, verts, faces, tile, smooth=False, require_closed=True)

    rot_z = math.pi / seg if seg <= 8 else 0.0
    verts.append((cx, cy, cz + z - thickness))
    verts.append((cx, cy, cz + z + 0.003))
    bot0 = len(verts)
    for i in range(seg):
        a = rot_z + i * math.tau / seg
        verts.append((cx + radius * math.cos(a), cy + radius * math.sin(a), cz + z - thickness))
    top0 = len(verts)
    for i in range(seg):
        a = rot_z + i * math.tau / seg
        verts.append((cx + radius * math.cos(a), cy + radius * math.sin(a), cz + z))
    for i in range(seg):
        inext = (i + 1) % seg
        faces.append((0, bot0 + inext, bot0 + i))
        faces.append((1, top0 + i, top0 + inext))
        faces.append((bot0 + i, bot0 + inext, top0 + inext, top0 + i))
    return mesh_object(name, verts, faces, tile, smooth=True, require_closed=True)


def soil_mound(name, radius, z_edge, z_peak, center, tile=T_SOIL, seg=10, rot_z=0.0):
    """Organic undulating textured soil mound recessed inside a hollow street planter."""
    cx, cy, cz = center
    z_bot = z_edge - 0.10
    verts, faces = [], []
    verts.append((cx, cy, cz + z_bot))
    verts.append((cx, cy, cz + z_peak))
    rings = [0.55, 1.00]
    bot_starts, top_starts = [], []
    for r_frac in rings:
        bot_starts.append(len(verts))
        for i in range(seg):
            a = rot_z + i * math.tau / seg
            r = radius * r_frac
            verts.append((cx + r * math.cos(a), cy + r * math.sin(a), cz + z_bot))
    for r_frac in rings:
        top_starts.append(len(verts))
        dome = (1.0 - r_frac * r_frac) * (z_peak - z_edge)
        for i in range(seg):
            a = rot_z + i * math.tau / seg
            r = radius * r_frac
            bump = (1.0 - r_frac) * 0.015 * (math.sin(a * 3.0 + r_frac * 5.0) * 0.6
                                             + math.cos(a * 5.0 - 1.2) * 0.4)
            verts.append((cx + r * math.cos(a), cy + r * math.sin(a), cz + z_edge + dome + bump))
    for i in range(seg):
        inext = (i + 1) % seg
        faces.append((0, bot_starts[0] + inext, bot_starts[0] + i))
        faces.append((1, top_starts[0] + i, top_starts[0] + inext))
    for k in range(len(rings) - 1):
        for i in range(seg):
            inext = (i + 1) % seg
            faces.append((bot_starts[k] + i, bot_starts[k] + inext,
                          bot_starts[k + 1] + inext, bot_starts[k + 1] + i))
            faces.append((top_starts[k] + i, top_starts[k + 1] + i,
                          top_starts[k + 1] + inext, top_starts[k] + inext))
    b_out, t_out = bot_starts[-1], top_starts[-1]
    for i in range(seg):
        inext = (i + 1) % seg
        faces.append((b_out + i, b_out + inext, t_out + inext, t_out + i))
    ob = mesh_object(name, verts, faces, tile, smooth=True, require_closed=True)
    return ob


def lotus_finial(prefix, cx, cy, z_base, height, r_max, tile_body, tile_collar=T_BRASS, seg=6, petals=False):
    """Sculpted turned lotus-bud finial with integrated collar band (single watertight lathe)."""
    h = height
    lathe(prefix + '_bud', [
        (r_max * 0.68, 0.00 * h),
        (r_max * 0.88, 0.24 * h),
        (r_max * 1.00, 0.54 * h),
        (r_max * 0.60, 0.82 * h),
        (0.004, 1.00 * h),
    ], (cx, cy, z_base), [tile_collar, tile_body, tile_body, tile_body], seg=seg)
    if petals:
        for i in range(4):
            a = i * math.tau / 4.0 + math.pi * 0.25
            ob = relief(prefix + '_petal', [
                (-r_max * 0.42, z_base + 0.34 * h),
                (0.0, z_base + 0.74 * h),
                (r_max * 0.42, z_base + 0.34 * h),
                (0.0, z_base + 0.26 * h),
            ], r_max * 0.26, -r_max * 0.86, tile_body, bevel=0.0)
            ca, sa = math.cos(a), math.sin(a)
            for v in ob.data.vertices:
                x, y = v.co.x, v.co.y
                v.co.x = cx + x * ca - y * sa
                v.co.y = cy + x * sa + y * ca
            ob.data.update()


# ============================================================================
#  CONNECTIVITY, NORMAL INTEGRITY & FINISH PIPELINE
# ============================================================================

def verify_parts_connected(name, parts):
    """BFS connectivity check from grounded parts (min_z <= 0.025) — ZERO floating parts!"""
    if len(parts) <= 1:
        return
    boxes = []
    for ob in parts:
        vs = [v.co for v in ob.data.vertices]
        mn = Vector((min(v.x for v in vs), min(v.y for v in vs), min(v.z for v in vs)))
        mx = Vector((max(v.x for v in vs), max(v.y for v in vs), max(v.z for v in vs)))
        boxes.append((ob.name, mn, mx))

    def overlaps(a, b, eps=0.0005):
        _, a0, a1 = a
        _, b0, b1 = b
        return (a0.x <= b1.x + eps and a1.x >= b0.x - eps
                and a0.y <= b1.y + eps and a1.y >= b0.y - eps
                and a0.z <= b1.z + eps and a1.z >= b0.z - eps)

    visited = {i for i, (_, mn, _) in enumerate(boxes) if mn.z <= 0.025}
    assert visited, f'{name}: no grounded base part!'
    queue = list(visited)
    while queue:
        cur = queue.pop()
        for j in range(len(boxes)):
            if j not in visited and overlaps(boxes[cur], boxes[j]):
                visited.add(j)
                queue.append(j)
    floating = [(boxes[i][0], tuple(round(x, 4) for x in boxes[i][1]),
                 tuple(round(x, 4) for x in boxes[i][2]))
                for i in range(len(boxes)) if i not in visited]
    assert not floating, f'{name}: FLOATING PARTS DETECTED: {floating[:10]}'


def verify_joined_mesh_normals(ob):
    """Verify every connected shell has positive signed volume and valid unit normals."""
    me = ob.data
    bm = bmesh.new()
    try:
        bm.from_mesh(me)
        bm.faces.ensure_lookup_table()
        seen = set()
        for f in bm.faces:
            if f.index in seen:
                continue
            comp = []
            stack = [f]
            seen.add(f.index)
            while stack:
                cur = stack.pop()
                comp.append(cur)
                for e in cur.edges:
                    for nf in e.link_faces:
                        if nf.index not in seen:
                            seen.add(nf.index)
                            stack.append(nf)
            vol6 = 0.0
            for cf in comp:
                vs = [v.co for v in cf.verts]
                if len(vs) == 3:
                    vol6 += vs[0].dot(vs[1].cross(vs[2]))
            if vol6 < 0:
                bmesh.ops.reverse_faces(bm, faces=comp)
        bm.normal_update()
        bad = [f.index for f in bm.faces if f.calc_area() < 1e-11 or f.normal.length < 0.99]
        if bad:
            bmesh.ops.delete(bm, geom=[bm.faces[i] for i in bad], context='FACES')
            bm.normal_update()
        bm.to_mesh(me)
    finally:
        bm.free()
    me.update()


def finish(name, brief, *, target_height=None, center_mode='bbox', seat_z=None, well_hollow=False):
    global PARTS
    verify_parts_connected(name, PARTS)
    activate(PARTS)
    bpy.ops.object.join()
    ob = bpy.context.object
    ob.name = name
    ob.data.name = name

    mn = Vector(tuple(min(v.co[k] for v in ob.data.vertices) for k in range(3)))
    mx = Vector(tuple(max(v.co[k] for v in ob.data.vertices) for k in range(3)))
    if center_mode == 'plinth':
        # Keep plinth centered at Y=0 for overhanging lamp arms; center X & ground Z=0.
        shift = Vector(((mn.x + mx.x) / 2.0, 0.0, mn.z))
    else:
        shift = Vector(((mn.x + mx.x) / 2.0, (mn.y + mx.y) / 2.0, mn.z))
    for v in ob.data.vertices:
        v.co -= shift
    ob.location = (0.0, 0.0, 0.0)

    actual = mx.z - mn.z
    if target_height is not None:
        if abs(actual - target_height) > 0.008:
            raise ValueError(f'{name}: height {actual:.6f} != {target_height:.6f}')
        if abs(actual - target_height) > 1e-7:
            kz = target_height / actual
            for v in ob.data.vertices:
                v.co.z *= kz

    ob['asset_role'] = name.split('_')[1]
    ob['style_variant'] = int(name.rsplit('_', 1)[-1])
    ob['units'] = 'meters'
    ob['origin'] = 'ground-center'
    ob['front'] = '+Z glTF'
    ob['reference_brief'] = brief
    if seat_z is not None:
        ob['seat_height_m'] = float(seat_z)

    activate([ob])
    tri = ob.modifiers.new('Export triangles', 'TRIANGULATE')
    tri.quad_method = 'FIXED'
    tri.ngon_method = 'BEAUTY'
    bpy.ops.object.modifier_apply(modifier=tri.name)
    verify_joined_mesh_normals(ob)

    # Verify seat height & well hollowness immediately via exact BVH vertical ray-cast!
    if seat_z is not None:
        me = ob.data
        verts = [v.co.copy() for v in me.vertices]
        tris = [list(p.vertices) for p in me.polygons]
        bvh = BVHTree.FromPolygons(verts, tris, all_triangles=True, epsilon=1e-5)
        probes = [(-0.55, -0.02), (0.0, -0.02), (0.55, -0.02)] if 'bench' in name else [(0.0, 0.0)]
        hits = []
        for px, py in probes:
            # Cast downward from just above seat_z (avoiding backrest overhead)
            hit, _, _, _ = bvh.ray_cast(Vector((px, py, seat_z + 0.04)), Vector((0.0, 0.0, -1.0)), 0.10)
            if hit is not None:
                hits.append(hit.z)
        assert len(hits) == len(probes), f'{name}: seat probes missed! hits={hits}'
        avg_seat = sum(hits) / len(hits)
        assert max(abs(hz - seat_z) for hz in hits) < 0.002, f'{name}: seat_z hits={hits} != {seat_z}'
        ob['verified_seat_z'] = round(avg_seat, 5)

    if well_hollow:
        me = ob.data
        verts = [v.co.copy() for v in me.vertices]
        tris = [list(p.vertices) for p in me.polygons]
        bvh = BVHTree.FromPolygons(verts, tris, all_triangles=True, epsilon=1e-5)
        hit, _, _, dist = bvh.ray_cast(Vector((0.05, 0.03, 0.72)), Vector((0.0, 0.0, -1.0)), 1.0)
        assert hit is not None, f'{name}: no water surface inside hollow well!'
        assert 0.15 <= hit.z <= 0.38, f'{name}: well center NOT hollow! hit.z={hit.z:.4f}'
        ob['verified_water_z'] = round(hit.z, 4)

    ASSETS.append(ob)
    PARTS = []
    return ob


# ============================================================================
#  GROUP 1: CARVED STREET BENCHES (3 seats, seat_z = 0.45 m, 2.00 x 0.56 m)
# ============================================================================

def build_bench_0():
    """street_bench_0: Ming carved timber park bench (slatted backrest, mortised armrests,
    cloud-scroll aprons, chamfered square legs on stone foot pads).
    Exact: W=2.00 m, D=0.56 m, seat_z=0.450 m, H=0.90 m, front -Y (glTF +Z).
    """
    leg_xs = (-0.92, 0.0, 0.92)
    y_front, y_rear = -0.225, 0.205
    for lx in leg_xs:
        for ly in (y_front, y_rear):
            box('stone_foot_pad', (0.096, 0.096, 0.080), (lx, ly, 0.040), T_DARK_GRANITE, 0.005)

    for lx in (-0.92, 0.92):
        box('front_arm_leg', (0.062, 0.062, 0.585), (lx, y_front, 0.365), T_ROSEWOOD, 0.006)
        box('rear_lower_leg', (0.062, 0.062, 0.395), (lx, y_rear, 0.268), T_ROSEWOOD, 0.006)
        box('rear_back_stile', (0.058, 0.056, 0.476), (lx, 0.232, 0.666), T_ROSEWOOD, 0.006,
            rot=(math.radians(-6.5), 0.0, 0.0))
    box('mid_front_leg', (0.058, 0.058, 0.375), (0.0, y_front, 0.258), T_ROSEWOOD, 0.005)
    box('mid_rear_leg', (0.058, 0.058, 0.375), (0.0, y_rear, 0.258), T_ROSEWOOD, 0.005)

    for ly in (y_front, y_rear):
        box('long_stretcher', (1.84, 0.034, 0.038), (0.0, ly, 0.145), T_ROSEWOOD, 0.004)
    for lx in leg_xs:
        box('side_stretcher', (0.036, 0.43, 0.042), (lx, -0.01, 0.175), T_ROSEWOOD, 0.004)
        box('cross_bearer', (0.048, 0.45, 0.052), (lx, -0.01, 0.402), T_ROSEWOOD, 0.004)

    for fy, ly in ((-1, -0.244), (1, 0.224)):
        box('apron_rail', (1.86, 0.030, 0.046), (0.0, ly, 0.392), T_ROSEWOOD, 0.004)
        apron_pts = [
            (-0.89, 0.382), (-0.89, 0.320), (-0.68, 0.350), (0.0, 0.334),
            (0.68, 0.350), (0.89, 0.320), (0.89, 0.382),
        ]
        relief('cloud_apron', apron_pts, 0.022, ly, T_ROSEWOOD, bevel=0.0)
    for s in (-1, 1):
        relief_yz('side_cloud_apron', [
            (-0.22, 0.395), (-0.22, 0.325), (-0.10, 0.355),
            (0.08, 0.355), (0.20, 0.325), (0.20, 0.395),
        ], 0.026, s * 0.92, T_ROSEWOOD, bevel=0.0)

    box('seat_front_rail', (1.96, 0.064, 0.042), (0.0, -0.248, 0.429), T_ROSEWOOD, 0.006)
    box('seat_rear_rail', (1.96, 0.054, 0.042), (0.0, 0.205, 0.429), T_ROSEWOOD, 0.005)
    for s in (-1, 1):
        box('seat_end_rail', (0.066, 0.394, 0.042), (s * 0.947, -0.019, 0.429), T_ROSEWOOD, 0.006)

    # 4 wide bevelled warm-walnut longitudinal seat slats (exact top z = 0.450 m, covers y=-0.02 probe!)
    for idx, sy in enumerate((-0.160, -0.058, 0.044, 0.146)):
        box(f'seat_slat_{idx}', (1.84, 0.092, 0.032), (0.0, sy, 0.434), T_WALNUT, 0.004)

    for s in (-1, 1):
        arm_pts = [
            (s * 0.952, 0.222, 0.652),
            (s * 0.956, -0.215, 0.654),
            (s * 0.956, -0.244, 0.625),
            (s * 0.956, -0.228, 0.592),
        ]
        swept_tube('armrest_scroll', arm_pts, 0.044, 0.024, T_ROSEWOOD, seg=4, end_boost=1.0, smooth=False)
        for ay in (-0.095, 0.075):
            trim_box('arm_spindle', (0.028, 0.028, 0.215), (s * 0.935, ay, 0.542), T_WALNUT)
        trim_box('arm_lower_rail', (0.032, 0.38, 0.028), (s * 0.935, -0.015, 0.505), T_ROSEWOOD)

    box('back_lower_rail', (1.84, 0.036, 0.044), (0.0, 0.212, 0.532), T_ROSEWOOD, 0.004,
        rot=(math.radians(-5.5), 0.0, 0.0))
    crest_pts = []
    for i in range(5):
        t = -1.0 + 2.0 * i / 4.0
        x = t * 0.996
        arch = 0.028 * math.cos(t * math.pi * 0.5)
        upturn = 0.016 * max(0.0, abs(t) - 0.78) / 0.22
        y = 0.248 - 0.012 * (1.0 - t * t)
        z = 0.858 + arch + upturn
        crest_pts.append((x, y, z))
    swept_tube('back_crest_rail', crest_pts, 0.024, 0.026, T_ROSEWOOD, seg=4, end_boost=1.0, smooth=False)

    for mx in (-0.31, 0.31):
        box('back_mullion', (0.044, 0.040, 0.355), (mx, 0.228, 0.695), T_ROSEWOOD, 0.004,
            rot=(math.radians(-5.5), 0.0, 0.0))

    slat_xs = (-0.75, -0.54, -0.16, 0.0, 0.16, 0.54, 0.75)
    for idx, sx in enumerate(slat_xs):
        w_s = 0.095 if sx == 0.0 else 0.060
        y_bow = 0.232 - 0.012 * (1.0 - (sx / 0.92) ** 2)
        trim_box(f'back_slat_{idx}', (w_s, 0.020, 0.335), (sx, y_bow, 0.695), T_WALNUT,
                 rot=(math.radians(-5.5), 0.0, 0.0))
    rosette(0.0, 0.705, 0.046, 0.210, T_BRASS, petals=6, facing=-1)

    finish('street_bench_0',
           'Ming carved timber park bench: rosewood mortised frame, 4 walnut seat slats at exact 0.45 m, carved cloud-scroll aprons, scrolled armrests, raked slatted curved backrest, stone foot pads.',
           seat_z=0.450)


def build_bench_1():
    """street_bench_1: Classical granite & carved limestone garden bench.
    Thick bevelled stone slab (exact top z=0.450 m, W=2.00 m, D=0.56 m),
    twin carved ruyi/cloud stone leg pedestals, recessed relief panel.
    """
    for s in (-1, 1):
        px = s * 0.66
        box('stone_ped_base', (0.32, 0.52, 0.046), (px, 0.0, 0.023), T_DARK_GRANITE, 0.007)
        box('stone_ped_step', (0.27, 0.46, 0.036), (px, 0.0, 0.060), T_GRANITE, 0.006)
        ped_yz = [
            (-0.20, 0.072), (-0.23, 0.115), (-0.175, 0.180), (-0.165, 0.250),
            (-0.235, 0.320), (-0.215, 0.368), (0.215, 0.368), (0.235, 0.320),
            (0.165, 0.250), (0.175, 0.180), (0.23, 0.115), (0.20, 0.072),
        ]
        relief_yz('ruyi_pedestal_body', ped_yz, 0.215, px, T_GRANITE, bevel=0.0)
        for fy in (-1, 1):
            box('ped_front_panel', (0.145, 0.034, 0.145), (px, fy * 0.172, 0.215), T_PALE_STONE, 0.004)
            rosette(px, 0.215, 0.046, fy * 0.190, T_LIMESTONE, petals=6, facing=fy)
        box('ped_capital', (0.30, 0.50, 0.042), (px, 0.0, 0.354), T_GRANITE, 0.006)

    box('stone_lower_beam', (1.16, 0.15, 0.068), (0.0, 0.0, 0.162), T_GRANITE, 0.006)
    box('upper_apron_core', (1.28, 0.34, 0.095), (0.0, 0.0, 0.325), T_GRANITE, 0.006)
    for fy in (-1, 1):
        box('apron_relief_frame', (1.02, 0.028, 0.076), (0.0, fy * 0.172, 0.322), T_PALE_STONE, 0.004)
        rosette(0.0, 0.322, 0.032, fy * 0.190, T_LIMESTONE, petals=6, facing=fy)

    box('slab_lower_lip', (1.92, 0.50, 0.026), (0.0, 0.0, 0.378), T_PALE_STONE, 0.005)
    box('slab_main_body', (2.00, 0.56, 0.060), (0.0, 0.0, 0.413), T_LIMESTONE, 0.009)
    box('slab_top_crown', (1.94, 0.50, 0.014), (0.0, 0.0, 0.443), T_LIMESTONE, 0.004)

    finish('street_bench_1',
           'Classical granite & carved limestone garden bench: monolithic bevelled 2.00x0.56 m limestone slab at 0.45 m, twin sculpted ruyi/cloud stone leg pedestals, recessed relief apron.',
           target_height=0.450, seat_z=0.450)


def build_bench_2():
    """street_bench_2: Riverside imperial timber-and-stone bench.
    Stone base plinths, sculpted lotus-bud post finials, curved horizontal backrest rail,
    slatted seat planks. Exact: W=2.00 m, D=0.56 m, seat_z=0.450 m, H=0.94 m.
    """
    for px in (-0.88, 0.0, 0.88):
        w_pl = 0.24 if px != 0.0 else 0.18
        box('stone_base_plinth', (w_pl, 0.56, 0.080), (px, 0.0, 0.040), T_DARK_GRANITE, 0.007)
        box('stone_plinth_mid', (w_pl - 0.036, 0.50, 0.160), (px, 0.0, 0.155), T_GRANITE, 0.006)
        box('stone_seat_cradle', (w_pl - 0.040, 0.48, 0.155), (px, 0.0, 0.305), T_LIMESTONE, 0.005)
        if px != 0.0:
            rosette(px, 0.155, 0.040, -0.252, T_PALE_STONE, petals=6, facing=-1)

    box('riverside_lower_tie', (1.76, 0.095, 0.056), (0.0, 0.0, 0.135), T_GRANITE, 0.005)

    y_fp, y_rp = -0.215, 0.215
    for s in (-1, 1):
        px = s * 0.88
        box('front_lacquer_post', (0.078, 0.078, 0.390), (px, y_fp, 0.435), T_LACQUER, 0.006)
        lotus_finial(f'front_lotus_{s}', px, y_fp, 0.620, 0.105, 0.044, T_LIMESTONE, T_BRASS, seg=6)
        box('rear_lacquer_post', (0.078, 0.078, 0.590), (px, y_rp, 0.535), T_LACQUER, 0.006)
        lotus_finial(f'rear_lotus_{s}', px, y_rp, 0.822, 0.118, 0.048, T_LIMESTONE, T_BRASS, seg=6)
        box('side_arm_rail', (0.056, 0.42, 0.046), (px, 0.0, 0.578), T_LACQUER, 0.005)

    for ly in (-0.195, 0.195):
        box('seat_stringer', (1.92, 0.052, 0.054), (0.0, ly, 0.390), T_LACQUER, 0.005)
    for sx in (-0.88, 0.0, 0.88):
        trim_box('seat_joist', (0.046, 0.44, 0.042), (sx, 0.0, 0.396), T_LACQUER)

    # 4 wide bevelled warm-walnut slatted seat planks (exact top z = 0.450 m, covers y=-0.02 probe!)
    for idx, py in enumerate((-0.164, -0.060, 0.044, 0.148)):
        box(f'imperial_plank_{idx}', (1.94, 0.094, 0.036), (0.0, py, 0.432), T_WALNUT, 0.004)

    for rz, r_name in ((0.618, 'back_low_rail'), (0.798, 'back_top_rail')):
        pts = []
        for i in range(5):
            t = -1.0 + 2.0 * i / 4.0
            x = t * 0.88
            y = 0.215 + 0.034 * math.cos(t * math.pi * 0.5)
            z = rz + 0.022 * math.cos(t * math.pi * 0.5)
            pts.append((x, y, z))
        swept_tube(r_name, pts, 0.022, 0.028, T_LACQUER, seg=4, smooth=False)

    lumbar_pts = []
    for i in range(5):
        t = -1.0 + 2.0 * i / 4.0
        x = t * 0.86
        y = 0.215 + 0.034 * math.cos(t * math.pi * 0.5)
        z = 0.708 + 0.022 * math.cos(t * math.pi * 0.5)
        lumbar_pts.append((x, y, z))
    swept_tube('back_lumbar_plank', lumbar_pts, 0.016, 0.054, T_WALNUT, seg=4, smooth=False)

    for mx in (-0.46, 0.0, 0.46):
        t = mx / 0.88
        y = 0.215 + 0.034 * math.cos(t * math.pi * 0.5)
        z_top = 0.800 + 0.022 * math.cos(t * math.pi * 0.5)
        h_m = z_top - 0.405
        trim_box('back_pillar_mullion', (0.036, 0.036, h_m), (mx, y, 0.405 + h_m * 0.5), T_LACQUER)

    finish('street_bench_2',
           'Riverside imperial timber-and-stone bench: 3 carved granite plinths, cinnabar posts with sculpted limestone lotus-bud finials, 4 walnut planks at exact 0.45 m, curved horizontal backrest.',
           seat_z=0.450)


# ============================================================================
#  GROUP 2: CARVED STREET STOOLS (exact seat height 0.450 m, ~0.44x0.44 m)
# ============================================================================

def build_stool_0():
    """street_stool_0: Ming square waisted wooden stool (0.44x0.44x0.450 m).
    Humpback stretchers, horse-hoof feet, recessed waist, bevelled framed seat panel.
    """
    for sx in (-1, 1):
        for sy in (-1, 1):
            box('hoof_pad', (0.058, 0.058, 0.036), (sx * 0.172, sy * 0.172, 0.018), T_ROSEWOOD, 0.005)
            leg_pts = [
                (sx * 0.172, sy * 0.172, 0.025),
                (sx * 0.184, sy * 0.184, 0.060),
                (sx * 0.176, sy * 0.176, 0.155),
                (sx * 0.184, sy * 0.184, 0.340),
                (sx * 0.180, sy * 0.180, 0.415),
            ]
            swept_tube('horse_hoof_leg', leg_pts, 0.022, 0.022, T_ROSEWOOD, seg=4, smooth=False)

    for side in (-1, 1):
        s_pts = [(-0.178, side * 0.178, 0.145), (-0.09, side * 0.178, 0.168),
                 (0.0, side * 0.178, 0.176), (0.09, side * 0.178, 0.168),
                 (0.178, side * 0.178, 0.145)]
        swept_tube('humpback_x', s_pts, 0.013, 0.015, T_ROSEWOOD, seg=4, smooth=False)
        s_pts_y = [(side * 0.178, -0.178, 0.145), (side * 0.178, -0.09, 0.168),
                   (side * 0.178, 0.0, 0.176), (side * 0.178, 0.09, 0.168),
                   (side * 0.178, 0.178, 0.145)]
        swept_tube('humpback_y', s_pts_y, 0.013, 0.015, T_ROSEWOOD, seg=4, smooth=False)
        box('stretcher_strut_x', (0.020, 0.020, 0.185), (0.0, side * 0.178, 0.258), T_ROSEWOOD, 0.002)
        box('stretcher_strut_y', (0.020, 0.020, 0.185), (side * 0.178, 0.0, 0.258), T_ROSEWOOD, 0.002)

    box('carved_apron', (0.396, 0.396, 0.048), (0.0, 0.0, 0.360), T_ROSEWOOD, 0.005)
    box('recessed_waist', (0.360, 0.360, 0.048), (0.0, 0.0, 0.404), T_LACQUER, 0.004)
    for rot_k in range(4):
        a = rot_k * math.pi * 0.5
        relief('apron_scallop', [
            (-0.155, 0.355), (-0.155, 0.312), (-0.075, 0.334),
            (0.075, 0.334), (0.155, 0.312), (0.155, 0.355),
        ], 0.020, -0.186, T_ROSEWOOD, bevel=0.0, rot_z=a)

    for s in (-1, 1):
        box('seat_rail_fb', (0.440, 0.056, 0.028), (0.0, s * 0.192, 0.436), T_ROSEWOOD, 0.005)
        box('seat_rail_lr', (0.056, 0.326, 0.028), (s * 0.192, 0.0, 0.436), T_ROSEWOOD, 0.005)
    box('seat_inner_panel', (0.322, 0.322, 0.026), (0.0, 0.0, 0.437), T_WALNUT, 0.003)

    finish('street_stool_0',
           'Ming square waisted rosewood stool: horse-hoof legs, arched humpback stretchers with vertical struts, recessed lacquer waist, scalloped apron, framed walnut seat at 0.45 m.',
           target_height=0.450, seat_z=0.450)


def build_stool_1():
    """street_stool_1: Carved granite drum stool (thạch cổ đôn, Ø 0.44 x 0.450 m).
    Embossed stud bands, pierced/carved side medallions, bevelled top rim.
    """
    lathe('drum_foot', [
        (0.176, 0.000), (0.180, 0.024), (0.160, 0.048),
    ], (0, 0, 0), T_DARK_GRANITE, seg=10)

    # Single watertight drum body with integrated pale-stone embossed stud bands!
    lathe('drum_body', [
        (0.160, 0.040), (0.182, 0.075), (0.196, 0.088), (0.187, 0.102),
        (0.210, 0.225),
        (0.187, 0.348), (0.196, 0.362), (0.182, 0.376),
        (0.172, 0.408), (0.194, 0.434), (0.180, 0.444),
    ], (0, 0, 0), [
        T_GRANITE, T_PALE_STONE, T_PALE_STONE, T_GRANITE,
        T_GRANITE, T_PALE_STONE, T_PALE_STONE, T_GRANITE,
        T_GRANITE, T_GRANITE,
    ], seg=10)

    for z_band, r_band in ((0.088, 0.194), (0.362, 0.194)):
        for i in range(6):
            a = i * math.tau / 6.0
            sx = (r_band + 0.004) * math.cos(a)
            sy = (r_band + 0.004) * math.sin(a)
            trim_box(f'drum_stud_{i}', (0.018, 0.018, 0.016), (sx, sy, z_band), T_LIMESTONE,
                     rot=(0.0, 0.0, a))

    for k in range(4):
        a = k * math.pi * 0.5
        med_pts = []
        for i in range(8):
            th = i * math.tau / 8.0
            rr = 0.068 * (1.0 + 0.08 * math.cos(4.0 * th))
            med_pts.append((rr * math.cos(th), 0.225 + rr * math.sin(th)))
        relief('drum_medallion_frame', med_pts, 0.020, -0.204, T_PALE_STONE, bevel=0.0, rot_z=a)
        inner_pts = [(0.042 * math.cos(i * math.tau / 6), 0.225 + 0.042 * math.sin(i * math.tau / 6))
                     for i in range(6)]
        relief('drum_medallion_recess', inner_pts, 0.014, -0.210, T_DARK_GRANITE, bevel=0.0, rot_z=a)

    lathe('drum_seat_inlay', [
        (0.168, 0.440), (0.168, 0.446), (0.160, 0.450),
    ], (0, 0, 0), T_PALE_STONE, seg=10)

    finish('street_stool_1',
           'Carved granite drum stool (thach co don): barrel weathered granite body, twin embossed pale-stone stud bands, 4 carved quatrefoil side medallions, bevelled rim at 0.45 m.',
           target_height=0.450, seat_z=0.450)


def build_stool_2():
    """street_stool_2: Celadon/jade glazed octagonal garden stool (0.44x0.44x0.450 m).
    Octagonal faceted celadon body, carved lotus-petal moldings, recessed side cutouts.
    """
    rot_oct = math.pi / 8.0
    r_belly = 0.210 / math.cos(rot_oct)

    lathe('celadon_foot', [
        (r_belly * 0.80, 0.000), (r_belly * 0.83, 0.018), (r_belly * 0.78, 0.036),
    ], (0, 0, 0), T_DARK_GRANITE, seg=8, rot_z=rot_oct, smooth_sides=False)

    lathe('celadon_octa_body', [
        (r_belly * 0.78, 0.030), (r_belly * 0.90, 0.085), (r_belly * 1.00, 0.225),
        (r_belly * 0.90, 0.365), (r_belly * 0.85, 0.405), (r_belly * 0.94, 0.428),
        (r_belly * 0.93, 0.442), (r_belly * 0.88, 0.450),
    ], (0, 0, 0), T_CELADON, seg=8, rot_z=rot_oct, smooth_sides=False)

    for i in range(8):
        a = i * math.tau / 8.0
        relief('lower_lotus_petal', [
            (-0.044, 0.056), (0.0, 0.132), (0.044, 0.056), (0.0, 0.042),
        ], 0.018, -0.186, T_CELADON, bevel=0.0, rot_z=a)
        relief('upper_lotus_petal', [
            (-0.042, 0.392), (0.0, 0.318), (0.042, 0.392), (0.0, 0.405),
        ], 0.018, -0.184, T_CELADON, bevel=0.0, rot_z=a)

    for k in range(4):
        a = k * math.pi * 0.5
        relief('side_cutout_frame', [
            (-0.056, 0.152), (0.056, 0.152), (0.066, 0.225),
            (0.056, 0.298), (-0.056, 0.298), (-0.066, 0.225),
        ], 0.018, -0.205, T_CELADON, bevel=0.0, rot_z=a)
        cut_pts = []
        for i in range(8):
            th = i * math.tau / 8.0
            rr = 0.038 * (1.0 + 0.22 * math.cos(4.0 * th))
            cut_pts.append((rr * math.cos(th), 0.225 + rr * 1.15 * math.sin(th)))
        relief('side_cutout_void', cut_pts, 0.016, -0.211, T_DARK_GRANITE, bevel=0.0, rot_z=a)

    finish('street_stool_2',
           'Celadon jade glazed octagonal garden stool: faceted crackle celadon ceramic with upper/lower lotus-petal collars, recessed quatrefoil cutouts, top at 0.45 m.',
           target_height=0.450, seat_z=0.450)


# ============================================================================
#  GROUP 3: CARVED STREET LANTERN POSTS (H = 3.600 m, Street_GlowSilk panes)
# ============================================================================

def build_lamp_0():
    """street_lamp_0: Imperial square granite plinth + tapered cinnabar-lacquered timber post
    + curved cloud bracket arm (+0.55 m overhang toward front -Y/glTF +Z)
    + hexagonal framed palace lantern with upturned eave cap, bronze finial, hanging tassel.
    Exact height: 3.600 m; plinth centered at (0, 0).
    """
    box('lamp_plinth_base', (0.54, 0.54, 0.085), (0.0, 0.0, 0.0425), T_DARK_GRANITE, 0.009)
    box('lamp_plinth_step', (0.45, 0.45, 0.055), (0.0, 0.0, 0.105), T_GRANITE, 0.007)
    box('lamp_plinth_die', (0.37, 0.37, 0.255), (0.0, 0.0, 0.255), T_GRANITE, 0.007)
    for k in range(4):
        a = k * math.pi * 0.5
        relief('plinth_panel', [
            (-0.115, 0.165), (0.115, 0.165), (0.115, 0.345), (-0.115, 0.345),
        ], 0.022, -0.184, T_PALE_STONE, bevel=0.0, rot_z=a)
    box('lamp_plinth_cap', (0.42, 0.42, 0.120), (0.0, 0.0, 0.440), T_LIMESTONE, 0.007)
    lathe('post_bronze_socket', [
        (0.118, 0.495), (0.122, 0.540), (0.100, 0.610),
    ], (0, 0, 0), T_BRASS, seg=8)

    # Tapered cinnabar post with 3 integrated raised antique-bronze hoops (single watertight lathe!)
    lathe('cinnabar_post', [
        (0.095, 0.540),
        (0.091, 1.300), (0.100, 1.322), (0.091, 1.344),
        (0.083, 2.200), (0.092, 2.222), (0.083, 2.244),
        (0.076, 3.020), (0.085, 3.042), (0.076, 3.064),
        (0.068, 3.430),
    ], (0, 0, 0), [
        T_LACQUER, T_BRASS, T_BRASS,
        T_LACQUER, T_BRASS, T_BRASS,
        T_LACQUER, T_BRASS, T_BRASS,
        T_LACQUER,
    ], seg=8)
    lotus_finial('lamp0_post_cap', 0.0, 0.0, 3.405, 0.195, 0.078, T_BRASS, T_LACQUER, seg=6)

    # 3. Curved cloud-scroll bracket arm (+0.55 m overhang toward front -Y Blender / +Z glTF!)
    beam_yz = [
        (0.18, 3.16), (0.14, 3.24), (-0.34, 3.24),
        (-0.61, 3.31), (-0.63, 3.24), (-0.56, 3.14),
        (-0.32, 3.13), (0.15, 3.12),
    ]
    relief_yz('cloud_bracket_beam', beam_yz, 0.072, 0.0, T_LACQUER, bevel=0.0)
    box('arm_joint_collar', (0.105, 0.20, 0.14), (0.0, -0.02, 3.195), T_BRASS, 0.005)
    brace_yz = [
        (-0.04, 2.66), (-0.11, 2.72), (-0.26, 2.96),
        (-0.46, 3.08), (-0.48, 3.15), (-0.34, 3.16),
        (-0.18, 3.02), (-0.04, 3.15),
    ]
    relief_yz('cloud_knee_brace', brace_yz, 0.044, 0.0, T_LACQUER, bevel=0.0)

    # 4. Hexagonal framed palace lantern suspended at y = -0.55 m!
    ly = -0.55
    lathe('lantern_hang_rod', [(0.014, 2.96), (0.014, 3.17)], (0.0, ly, 0.0), T_BRASS, seg=4)
    lathe('lantern_crown_finial', [
        (0.052, 2.89), (0.040, 2.945), (0.006, 3.015),
    ], (0.0, ly, 0.0), T_BRASS, seg=6)

    # Hexagonal upturned eave pagoda roof cap + integrated top gallery rim (z = 2.715..2.905 m)
    lathe('lantern_eave_roof', [
        (0.218, 2.715), (0.245, 2.742), (0.165, 2.825), (0.052, 2.905),
    ], (0.0, ly, 0.0), T_LACQUER, seg=6, smooth_sides=False)
    for i in range(6):
        a = i * math.tau / 6.0
        ca, sa = math.cos(a), math.sin(a)
        rib_pts = [
            (0.050 * ca, ly + 0.050 * sa, 2.900),
            (0.258 * ca, ly + 0.258 * sa, 2.742),
            (0.302 * ca, ly + 0.302 * sa, 2.778),
        ]
        swept_tube(f'lantern_eave_rib_{i}', rib_pts, 0.012, 0.014, T_BRASS, seg=3, smooth=False)

    # Hexagonal GLOWING SILK DIFFUSER CORE (Street_GlowSilk via T_GLOW!)
    lathe('lantern_glow_core', [
        (0.155, 2.345), (0.192, 2.745),
    ], (0.0, ly, 0.0), T_GLOW, seg=6, smooth_sides=False)

    for i in range(6):
        a = i * math.tau / 6.0
        ca, sa = math.cos(a), math.sin(a)
        m_pts = [
            (0.168 * ca, ly + 0.168 * sa, 2.320),
            (0.205 * ca, ly + 0.205 * sa, 2.745),
        ]
        swept_tube(f'lantern_mullion_{i}', m_pts, 0.013, 0.013, T_LACQUER, seg=3, smooth=False)

    # Moulded lower gallery cup + brass bead + crimson hanging silk tassel (z = 1.975..2.362 m)
    lathe('lantern_lower_tassel', [
        (0.026, 1.975), (0.032, 2.025), (0.014, 2.195), (0.024, 2.235),
        (0.188, 2.325), (0.188, 2.362),
    ], (0.0, ly, 0.0), [
        T_CRIMSON, T_CRIMSON, T_BRASS, T_LACQUER, T_LACQUER,
    ], seg=6, smooth_sides=False)

    finish('street_lamp_0',
           'Imperial street lantern post (3.60 m): carved square granite plinth, tapered cinnabar timber post with bronze hoops, curved cloud bracket (+0.55 m overhang), hexagonal palace lantern with Street_GlowSilk panes, upturned eaves, bronze finial, crimson tassel.',
           target_height=3.600, center_mode='plinth')


def build_lamp_1():
    """street_lamp_1: Courtyard/bridge carved stone pedestal lamp (thạch đăng lung).
    Octagonal lotus base, fluted monolithic stone pillar, pierced stone firebox window
    (Street_GlowSilk inside), sweeping stone pagoda roof cap & lotus jewel finial.
    Exact height: 3.600 m.
    """
    rot_oct = math.pi / 8.0
    lathe('stone_lamp_plinth', [
        (0.450, 0.000), (0.450, 0.130), (0.375, 0.140), (0.375, 0.285),
        (0.285, 0.320), (0.328, 0.465), (0.280, 0.575), (0.180, 0.675),
    ], (0, 0, 0), T_GRANITE, seg=8, rot_z=rot_oct, smooth_sides=False)
    for i in range(8):
        a = i * math.tau / 8.0
        relief('base_lotus_petal', [
            (-0.072, 0.365), (0.0, 0.565), (0.072, 0.365), (0.0, 0.335),
        ], 0.036, -0.292, T_LIMESTONE, bevel=0.0, rot_z=a)

    lathe('fluted_stone_pillar', [
        (0.172, 0.640), (0.146, 0.720), (0.132, 2.080), (0.155, 2.185),
    ], (0, 0, 0), T_GRANITE, seg=12, flutes=6, amplitude=0.058, flute_z_range=(0.74, 2.08))
    lathe_ring('pillar_mid_knot', [
        (0.132, 1.370), (0.186, 1.445), (0.132, 1.520),
    ], (0, 0, 0), T_PALE_STONE, seg=8)

    # Flared octagonal lotus platform + integrated firebox lower sill
    lathe('firebox_lotus_platform', [
        (0.152, 2.160), (0.295, 2.275), (0.352, 2.400), (0.278, 2.455), (0.278, 2.495),
    ], (0, 0, 0), [T_LIMESTONE, T_PALE_STONE, T_LIMESTONE, T_GRANITE], seg=8, rot_z=rot_oct, smooth_sides=False)

    lathe('firebox_glow_core', [
        (0.172, 2.445), (0.172, 2.940),
    ], (0, 0, 0), T_GLOW, seg=6, smooth_sides=False)
    for i in range(6):
        a = i * math.tau / 6.0
        ca, sa = math.cos(a), math.sin(a)
        trim_box(f'firebox_pillar_{i}', (0.054, 0.054, 0.455), (0.238 * ca, 0.238 * sa, 2.690),
                 T_LIMESTONE, rot=(0.0, 0.0, a))
        a_mid = (i + 0.5) * math.tau / 6.0
        cm, sm = math.cos(a_mid), math.sin(a_mid)
        trim_box(f'firebox_bar_h_{i}', (0.024, 0.215, 0.024), (0.205 * cm, 0.205 * sm, 2.690),
                 T_PALE_STONE, rot=(0.0, 0.0, a_mid))

    # Sweeping hexagonal pagoda stone roof + integrated upper firebox lintel
    lathe('pagoda_stone_roof', [
        (0.278, 2.885), (0.285, 2.930), (0.470, 2.995), (0.320, 3.145), (0.095, 3.365),
    ], (0, 0, 0), T_GRANITE, seg=6, smooth_sides=False)
    for i in range(6):
        a = i * math.tau / 6.0
        ca, sa = math.cos(a), math.sin(a)
        rib = [
            (0.090 * ca, 0.090 * sa, 3.350),
            (0.475 * ca, 0.475 * sa, 2.990),
            (0.530 * ca, 0.530 * sa, 3.035),
        ]
        swept_tube(f'pagoda_ridge_{i}', rib, 0.022, 0.024, T_LIMESTONE, seg=3, smooth=False)

    lotus_finial('lamp1_jewel_finial', 0.0, 0.0, 3.345, 0.255, 0.092, T_LIMESTONE, T_PALE_STONE, seg=6)

    finish('street_lamp_1',
           'Courtyard/bridge carved stone pedestal lamp (thach dang lung, 3.60 m): octagonal stepped granite & lotus base, fluted stone pillar, lotus platform, pierced 6-window firebox with Street_GlowSilk, sweeping stone pagoda roof & jewel spire.',
           target_height=3.600)


def build_lamp_2():
    """street_lamp_2: Dark iron-and-timber market lantern stand (H = 3.600 m).
    Stepped stone curb plinth, composite dark-iron & walnut column, dual symmetrical
    bracket arms, curved antique-bronze scrolls, twin glowing drum silk lanterns.
    """
    box('curb_plinth_base', (0.56, 0.56, 0.115), (0.0, 0.0, 0.0575), T_DARK_GRANITE, 0.012)
    box('curb_plinth_mid', (0.44, 0.44, 0.320), (0.0, 0.0, 0.265), T_GRANITE, 0.008)
    box('curb_plinth_cap', (0.48, 0.48, 0.068), (0.0, 0.0, 0.455), T_LIMESTONE, 0.008)
    box('curb_iron_baseplate', (0.34, 0.34, 0.078), (0.0, 0.0, 0.522), T_IRON, 0.006)

    # Octagonal walnut & forged-iron banded post (single watertight lathe with 3 raised brass/iron bands!)
    lathe('walnut_market_post', [
        (0.118, 0.550), (0.088, 0.640),
        (0.085, 1.220), (0.102, 1.250), (0.085, 1.280),
        (0.078, 2.070), (0.095, 2.100), (0.078, 2.130),
        (0.071, 2.850), (0.088, 2.880), (0.071, 2.910),
        (0.066, 3.380),
    ], (0, 0, 0), [
        T_IRON, T_ROSEWOOD,
        T_BRASS, T_IRON, T_ROSEWOOD,
        T_BRASS, T_IRON, T_ROSEWOOD,
        T_BRASS, T_IRON, T_ROSEWOOD,
    ], seg=8, rot_z=math.pi / 8.0, smooth_sides=False)

    lotus_finial('lamp2_crown_finial', 0.0, 0.0, 3.355, 0.245, 0.078, T_IRON, T_BRASS, seg=6)

    arm_pts = [
        (-0.58, 0.0, 3.07), (-0.48, 0.0, 3.20), (-0.22, 0.0, 3.16),
        (0.0, 0.0, 3.12), (0.22, 0.0, 3.16), (0.48, 0.0, 3.20), (0.58, 0.0, 3.07),
    ]
    swept_tube('dual_iron_arm', arm_pts, 0.020, 0.026, T_IRON, seg=4, smooth=False)
    box('dual_arm_hub', (0.22, 0.14, 0.14), (0.0, 0.0, 3.12), T_IRON, 0.006)

    for s in (-1, 1):
        strut_pts = [(s * 0.06, 0.0, 2.66), (s * 0.44, 0.0, 3.16)]
        swept_tube(f'iron_strut_{s}', strut_pts, 0.014, 0.016, T_IRON, seg=4)
        scroll_pts = [
            (s * 0.07, 2.74), (s * 0.22, 2.92), (s * 0.39, 3.07), (s * 0.40, 2.98),
        ]
        ribbon_relief(f'bronze_bracket_scroll_{s}', scroll_pts, 0.020, 0.024, 0.0, T_BRASS, bevel=0.0)

        lx = s * 0.54
        lathe(f'drum_hang_{s}', [(0.012, 2.85), (0.012, 3.17)], (lx, 0.0, 0.0), T_IRON, seg=4)
        lathe(f'drum_hood_{s}', [
            (0.155, 2.740), (0.225, 2.755), (0.145, 2.835), (0.032, 2.900),
        ], (lx, 0.0, 0.0), [T_BRASS, T_IRON, T_IRON], seg=6)

        lathe(f'drum_glow_silk_{s}', [
            (0.115, 2.345), (0.168, 2.545), (0.120, 2.745),
        ], (lx, 0.0, 0.0), T_GLOW, seg=6)

        for i in range(3):
            a = i * math.tau / 3.0 + math.pi / 6.0
            ca, sa = math.cos(a), math.sin(a)
            rib = [
                (lx + 0.120 * ca, 0.120 * sa, 2.340),
                (lx + 0.178 * ca, 0.178 * sa, 2.545),
                (lx + 0.126 * ca, 0.126 * sa, 2.750),
            ]
            swept_tube(f'drum_rib_{s}_{i}', rib, 0.008, 0.008, T_IRON, seg=3)
        lathe(f'drum_bot_tassel_{s}', [
            (0.022, 2.065), (0.028, 2.115), (0.014, 2.255),
            (0.132, 2.338), (0.118, 2.355),
        ], (lx, 0.0, 0.0), [
            T_CRIMSON, T_CRIMSON, T_IRON, T_BRASS,
        ], seg=6)

    finish('street_lamp_2',
           'Dark iron-and-timber market lantern stand (3.60 m): stepped granite curb plinth, brass-banded walnut column, dual symmetrical curved iron arms with bronze scrolls, twin barrel Street_GlowSilk drum lanterns.',
           target_height=3.600)


# ============================================================================
#  GROUP 4: STREET PLANTERS & BOLLARDS (street_planter_0..2)
# ============================================================================

def build_planter_0():
    """street_planter_0: Octagonal carved granite street planter (1.15 x 1.15 x 0.620 m).
    Corner relief pillars, bevelled overhanging hollow lip, recessed pale-stone side panels,
    textured domed organic soil mound with river pebbles.
    """
    rot_oct = math.pi / 8.0
    r_max = 0.575 / math.cos(rot_oct)
    r_wall = 0.525 / math.cos(rot_oct)
    r_in = 0.435 / math.cos(rot_oct)

    lathe('planter0_base', [
        (r_max, 0.000), (r_max, 0.075), (r_wall * 1.03, 0.115), (r_wall, 0.140),
    ], (0, 0, 0), T_DARK_GRANITE, seg=8, rot_z=rot_oct, smooth_sides=False)

    profile = [
        (r_wall, 0.110),
        (r_wall, 0.530),
        (r_max, 0.562),
        (r_max, 0.608),
        (r_max * 0.975, 0.620),
        (r_in * 1.03, 0.620),
        (r_in, 0.596),
        (r_in, 0.340),
        (r_wall * 0.85, 0.110),
    ]
    strip_tiles = [
        T_GRANITE, T_LIMESTONE, T_LIMESTONE, T_LIMESTONE,
        T_LIMESTONE, T_DARK_GRANITE, T_DARK_GRANITE, T_DARK_GRANITE, T_DARK_GRANITE,
    ]
    lathe_ring('planter0_hollow_wall', profile, (0, 0, 0), strip_tiles,
               seg=8, rot_z=rot_oct, smooth_sides=False)

    for i in range(8):
        a_corner = rot_oct + i * math.tau / 8.0
        cc, sc = math.cos(a_corner), math.sin(a_corner)
        r_pil = r_wall * 0.995
        trim_box(f'corner_pillar_{i}', (0.072, 0.072, 0.435), (r_pil * cc, r_pil * sc, 0.330),
                 T_LIMESTONE, rot=(0.0, 0.0, a_corner))
        a_face = i * math.tau / 8.0
        relief(f'planter_panel_{i}', [
            (-0.155, 0.175), (0.155, 0.175), (0.155, 0.465), (-0.155, 0.465),
        ], 0.024, -0.525, T_PALE_STONE, bevel=0.0, rot_z=a_face)

    soil_mound('planter0_soil', r_in * 1.03, 0.485, 0.575, (0, 0, 0), T_SOIL, seg=8, rot_z=rot_oct)
    for idx, (px, py, pz, rr, hh) in enumerate((
        (0.16, -0.14, 0.518, 0.048, 0.042),
        (-0.19, 0.12, 0.512, 0.040, 0.036),
    )):
        lathe(f'soil_cobble_{idx}', [
            (rr * 0.65, 0.0), (rr, hh * 0.50), (rr * 0.30, hh),
        ], (px, py, pz), T_MOSS_STONE, seg=5)

    finish('street_planter_0',
           'Octagonal carved granite street planter (1.15x1.15x0.62 m): stepped dark-granite plinth, genuine hollow octagonal wall, 8 corner relief pillars & inset panels, bevelled limestone lip, textured domed soil mound.',
           target_height=0.620)


def build_planter_1():
    """street_planter_1: Glazed celadon ceramic drum planter (Ø 0.88 x 0.680 m).
    Carved stone ring plinth, genuine hollow celadon drum belly, bronze lion-ring bosses,
    textured organic soil mound inside.
    """
    lathe('celadon_stone_plinth', [
        (0.365, 0.000), (0.370, 0.045), (0.328, 0.095), (0.352, 0.118),
    ], (0, 0, 0), T_GRANITE, seg=10)
    for k in range(4):
        a = k * math.pi * 0.5 + math.pi * 0.25
        ca, sa = math.cos(a), math.sin(a)
        box(f'plinth_cloud_foot_{k}', (0.145, 0.105, 0.075), (0.315 * ca, 0.315 * sa, 0.0375),
            T_DARK_GRANITE, 0.007, rot=(0.0, 0.0, a))

    # Hollow celadon vessel with integrated sculpted belly bead moldings!
    profile = [
        (0.305, 0.105),
        (0.382, 0.195), (0.398, 0.205), (0.394, 0.218),
        (0.440, 0.380),
        (0.400, 0.542), (0.418, 0.555), (0.402, 0.568),
        (0.416, 0.658),
        (0.398, 0.680),
        (0.365, 0.680),
        (0.352, 0.642),
        (0.355, 0.450),
        (0.285, 0.105),
    ]
    lathe_ring('celadon_drum_vessel', profile, (0, 0, 0), T_CELADON, seg=12)

    for k in range(4):
        a = k * math.pi * 0.5
        ca, sa = math.cos(a), math.sin(a)
        rosette(0.0, 0.445, 0.052, -0.428, T_BRASS, petals=6, facing=-1, rot_z=a)
        ring_pts = []
        r_handle = 0.044
        for i in range(6):
            th = i * math.tau / 6.0
            lx = r_handle * math.cos(th)
            lz = 0.402 + r_handle * math.sin(th)
            ly = -0.442 + 0.006 * math.sin(th)
            rx = lx * ca - ly * sa
            ry = lx * sa + ly * ca
            ring_pts.append((rx, ry, lz))
        swept_tube(f'bronze_lion_ring_{k}', ring_pts, 0.0085, 0.0085, T_BRASS, seg=3, closed=True)

    soil_mound('planter1_soil', 0.372, 0.545, 0.635, (0, 0, 0), T_SOIL, seg=8)

    finish('street_planter_1',
           'Glazed celadon ceramic drum planter (D 0.88 x 0.68 m): carved granite ring plinth with 4 cloud feet, hollow crackle celadon belly with bead moldings, 4 bronze lion-ring bosses, textured soil mound.',
           target_height=0.680)


def build_planter_2():
    """street_planter_2: Carved granite lotus-cap street bollard / milestone (0.38 x 0.38 x 0.920 m).
    Stepped chamfered base, tapered bevelled shaft with engraved tablet panels,
    engraved pale-stone collar band, sculpted carved lotus-bud stone finial top.
    """
    box('bollard_base_foot', (0.380, 0.380, 0.088), (0.0, 0.0, 0.044), T_DARK_GRANITE, 0.008)
    box('bollard_base_step', (0.320, 0.320, 0.052), (0.0, 0.0, 0.110), T_GRANITE, 0.007)
    box('bollard_bronze_ring', (0.285, 0.285, 0.028), (0.0, 0.0, 0.148), T_BRASS, 0.004)

    lathe('bollard_taper_shaft', [
        (0.154, 0.152), (0.136, 0.635),
    ], (0, 0, 0), T_GRANITE, seg=8, rot_z=math.pi / 8.0, smooth_sides=False)
    for k in range(4):
        a = k * math.pi * 0.5
        relief(f'bollard_tablet_{k}', [
            (-0.056, 0.215), (0.056, 0.215), (0.050, 0.575), (-0.050, 0.575),
        ], 0.020, -0.132, T_PALE_STONE, bevel=0.0, rot_z=a)
        rosette(0.0, 0.480, 0.028, -0.144, T_LIMESTONE, petals=6, facing=-1, rot_z=a)
        trim_box(f'tablet_inlay_{k}', (0.022, 0.012, 0.185), (0.0, -0.142, 0.340), T_GRANITE,
                 rot=(0.0, 0.0, a))

    lathe('bollard_collar', [
        (0.132, 0.620), (0.164, 0.665), (0.166, 0.715), (0.142, 0.735),
    ], (0, 0, 0), T_LIMESTONE, seg=8)
    for i in range(4):
        a = i * math.tau / 4.0
        trim_box(f'collar_boss_{i}', (0.024, 0.024, 0.024), (0.158 * math.cos(a), 0.158 * math.sin(a), 0.668),
                 T_PALE_STONE, rot=(0.0, 0.0, a))

    lotus_finial('bollard_lotus_top', 0.0, 0.0, 0.720, 0.200, 0.118, T_LIMESTONE, T_PALE_STONE, seg=8, petals=True)

    finish('street_planter_2',
           'Carved granite lotus-cap street bollard / milestone (0.38x0.38x0.92 m): stepped granite base with bronze weather collar, tapered chamfered shaft with 4 engraved tablet panels, sculpted collar band, carved lotus-bud cap.',
           target_height=0.920)


# ============================================================================
#  GROUP 5: HOLLOW COURTYARD WELLS (GENUINE HOLLOW RING + RECESSED WATER!)
# ============================================================================

def build_well_0():
    """street_well_0: Octagonal carved stone wellhead (Ø 1.35 m, curb 0.78 m, GENUINE HOLLOW
    interior with recessed dark-teal water disc) + twin carved timber posts + crossbeam
    windlass pulley + pitched grey-tile roof (ngói âm dương). Total height: 2.58 m.
    """
    rot_oct = math.pi / 8.0
    lathe('well0_apron', [
        (0.840, 0.000), (0.840, 0.072), (0.760, 0.092),
    ], (0, 0, 0), T_MOSS_STONE, seg=8, rot_z=rot_oct, smooth_sides=False)

    r_coping = 0.675
    r_body = 0.625
    r_in = 0.470
    well_profile = [
        (r_body + 0.025, 0.080),
        (r_body, 0.175),
        (r_body, 0.680),
        (r_coping, 0.705),
        (r_coping, 0.768),
        (r_coping - 0.025, 0.780),
        (r_in + 0.025, 0.780),
        (r_in, 0.755),
        (r_in, 0.160),
        (r_body * 0.86, 0.080),
    ]
    well_tiles = [
        T_DARK_GRANITE, T_GRANITE, T_LIMESTONE, T_LIMESTONE, T_LIMESTONE,
        T_LIMESTONE, T_DARK_GRANITE, T_DARK_GRANITE, T_DARK_GRANITE, T_DARK_GRANITE,
    ]
    lathe_ring('well0_hollow_curb', well_profile, (0, 0, 0), well_tiles,
               seg=8, rot_z=rot_oct, smooth_sides=False)

    for i in range(8):
        a_c = rot_oct + i * math.tau / 8.0
        trim_box(f'well0_pilaster_{i}', (0.072, 0.072, 0.515),
                 (r_body * 0.99 * math.cos(a_c), r_body * 0.99 * math.sin(a_c), 0.435),
                 T_LIMESTONE, rot=(0.0, 0.0, a_c))

    water_surface('well0_water', r_in + 0.020, 0.260, (0, 0, 0), T_WATER, shape='circle', seg=8)

    for s in (-1, 1):
        px = s * 0.70
        box(f'post_stone_shoe_{s}', (0.20, 0.22, 0.20), (px, 0.0, 0.175), T_DARK_GRANITE, 0.007)
        box(f'well_timber_post_{s}', (0.122, 0.122, 1.800), (px, 0.0, 1.135), T_ROSEWOOD, 0.007)
        box(f'post_capital_{s}', (0.18, 0.34, 0.085), (px, 0.0, 1.985), T_LACQUER, 0.006)
        box(f'knee_brace_{s}', (0.056, 0.056, 0.36), (s * 0.56, 0.0, 1.84), T_ROSEWOOD, 0.004,
            rot=(0.0, s * math.radians(42.0), 0.0))

    box('well_tie_beam', (1.68, 0.115, 0.110), (0.0, 0.0, 1.975), T_ROSEWOOD, 0.006)
    lathe('windlass_drum', [
        (0.088, -0.52), (0.064, -0.44), (0.064, 0.44), (0.088, 0.52),
    ], (0.0, 0.0, 0.0), T_WALNUT, seg=6)
    drum_ob = PARTS[-1]
    rot_x90 = Euler((0.0, math.pi * 0.5, 0.0), 'XYZ').to_matrix()
    for v in drum_ob.data.vertices:
        v.co = rot_x90 @ v.co + Vector((0.0, 0.0, 1.340))
    drum_ob.data.update()
    box('windlass_axle', (1.64, 0.036, 0.036), (0.0, 0.0, 1.340), T_IRON, 0.004)
    crank_pts = [
        (0.76, 0.0, 1.340), (0.85, 0.0, 1.340),
        (0.86, 0.0, 1.150), (1.01, 0.0, 1.150),
    ]
    swept_tube('windlass_crank', crank_pts, 0.016, 0.016, T_IRON, seg=4)
    box('pulley_yoke', (0.045, 0.095, 0.165), (0.0, 0.0, 1.860), T_IRON, 0.003)

    roof_w = 1.92
    for s in (-1, 1):
        relief_yz(f'gable_tympanum_{s}', [
            (-0.58, 2.02), (0.58, 2.02), (0.0, 2.48),
        ], 0.056, s * 0.70, T_WALNUT, bevel=0.0)
    box('roof_ridge_purlin', (roof_w - 0.06, 0.090, 0.095), (0.0, 0.0, 2.465), T_ROSEWOOD, 0.005)
    for fy in (-1, 1):
        box(f'roof_eave_purlin_{fy}', (roof_w - 0.04, 0.075, 0.075), (0.0, fy * 0.56, 2.025), T_ROSEWOOD, 0.005)
        slope_ang = -fy * math.radians(36.7)
        box(f'roof_slope_deck_{fy}', (roof_w, 0.80, 0.046), (0.0, fy * 0.335, 2.252),
            T_TILE, 0.004, rot=(slope_ang, 0.0, 0.0))
        for k in range(5):
            tx = -0.84 + k * (1.68 / 4.0)
            p_top = Vector((tx, fy * 0.03, 2.505))
            p_bot = Vector((tx, fy * 0.64, 2.050))
            swept_tube(f'tile_rib_{fy}_{k}', [p_top, p_bot], 0.026, 0.022, T_TILE, seg=3, smooth=False)

    ridge_outline = [
        (-0.98, 2.580), (-0.90, 2.580), (-0.86, 2.535), (0.86, 2.535),
        (0.90, 2.580), (0.98, 2.580), (0.95, 2.485), (-0.95, 2.485),
    ]
    relief('roof_ridge_crest', ridge_outline, 0.095, 0.0, T_TILE, bevel=0.0)

    finish('street_well_0',
           'Octagonal carved stone courtyard well (D 1.35 m curb, H 2.58 m): genuine hollow octagonal stone curb with recessed dark-teal water, twin walnut posts, windlass drum & iron crank, pitched grey yin-yang tile roof with 3D tile ribs & upturned ridge crest.',
           target_height=2.580, well_hollow=True)


def build_well_1():
    """street_well_1: Round weathered granite wellhead with carved rope-worn rim grooves,
    recessed dark-teal water surface, stepped circular stone apron (Ø 1.90 m),
    and wrought-iron bucket hook arch (H = 2.08 m).
    """
    lathe('well1_apron_lower', [
        (0.950, 0.000), (0.950, 0.045), (0.760, 0.052),
    ], (0, 0, 0), T_MOSS_STONE, seg=10)
    lathe('well1_apron_upper', [
        (0.790, 0.046), (0.790, 0.084), (0.580, 0.092),
    ], (0, 0, 0), T_GRANITE, seg=10)
    for i in range(4):
        a = i * math.tau / 4.0 + math.pi / 4.0
        ca, sa = math.cos(a), math.sin(a)
        trim_box(f'apron_slab_seam_{i}', (0.31, 0.022, 0.018), (0.78 * ca, 0.78 * sa, 0.052),
                 T_DARK_GRANITE, rot=(0.0, 0.0, a))

    r_out = 0.620
    r_in = 0.420
    rope_grooves = [
        (math.radians(-70),  math.radians(15), 0.030, 0.700),
        (math.radians(-110), math.radians(14), 0.026, 0.700),
        (math.radians(75),   math.radians(15), 0.028, 0.700),
        (math.radians(115),  math.radians(14), 0.024, 0.700),
    ]
    well_profile = [
        (r_out + 0.032, 0.082),
        (r_out - 0.012, 0.195),
        (r_out + 0.016, 0.415),
        (r_out + 0.016, 0.455),
        (r_out - 0.010, 0.650),
        (r_out + 0.025, 0.735),
        (r_out - 0.015, 0.765),
        (r_in + 0.035, 0.765),
        (r_in, 0.735),
        (r_in, 0.145),
        (r_out * 0.85, 0.082),
    ]
    well_tiles = [
        T_DARK_GRANITE, T_GRANITE, T_PALE_STONE, T_GRANITE, T_GRANITE,
        T_LIMESTONE, T_LIMESTONE, T_DARK_GRANITE, T_DARK_GRANITE, T_DARK_GRANITE, T_DARK_GRANITE,
    ]
    lathe_ring('well1_hollow_granite', well_profile, (0, 0, 0), well_tiles,
               seg=12, rope_grooves=rope_grooves)

    water_surface('well1_water', r_in + 0.022, 0.240, (0, 0, 0), T_WATER, shape='circle', seg=8)

    for s in (-1, 1):
        box(f'arch_mount_plate_{s}', (0.115, 0.145, 0.055), (s * 0.535, 0.0, 0.755), T_IRON, 0.005)
        vol_pts = [(s * 0.53, 1.18), (s * 0.36, 1.40), (s * 0.42, 1.29)]
        ribbon_relief(f'arch_iron_scroll_{s}', vol_pts, 0.022, 0.024, 0.0, T_IRON, bevel=0.0)

    arch_pts = []
    for i in range(7):
        t = -1.0 + 2.0 * i / 6.0
        a = t * math.pi * 0.5
        x = 0.535 * math.sin(a)
        z = 0.750 + 1.195 * (math.cos(a) ** 0.78)
        arch_pts.append((x, 0.0, z))
    swept_tube('wrought_iron_arch', arch_pts, 0.022, 0.028, T_IRON, seg=4, smooth=False)

    lathe('arch_crown_finial', [
        (0.036, 1.925), (0.040, 1.965), (0.004, 2.080),
    ], (0, 0, 0), T_IRON, seg=6)
    trim_box('iron_pulley_bracket', (0.048, 0.072, 0.160), (0.0, 0.0, 1.870), T_IRON)
    wheel_pts = [(0.068 * math.cos(i * math.tau / 6), 0.0, 1.795 + 0.068 * math.sin(i * math.tau / 6))
                 for i in range(6)]
    swept_tube('iron_pulley_wheel', wheel_pts, 0.014, 0.016, T_BRASS, seg=3, closed=True)
    hook_pts = [(0.0, 0.0, 1.730), (0.0, 0.0, 1.640), (0.050, 0.0, 1.675)]
    swept_tube('iron_bucket_hook', hook_pts, 0.009, 0.009, T_IRON, seg=3)

    finish('street_well_1',
           'Round weathered granite wellhead (apron D 1.90 m, H 2.08 m): stepped granite apron with radial joints, genuine hollow barrel granite wellhead with 4 rope-worn rim grooves, recessed dark-teal water, wrought-iron arch with scroll volutes, brass pulley & bucket hook.',
           target_height=2.080, well_hollow=True)


def build_well_2():
    """street_well_2: Square imperial limestone courtyard well (apron 1.78 m, curb 1.28 m, H 2.38 m).
    Genuine hollow square limestone wellhead with recessed water surface, 4 corner lotus pillars,
    stepped granite apron, and tall imperial stone canopy lintel with upturned eaves.
    """
    rot_sq = math.pi / 4.0
    sqrt2 = math.sqrt(2.0)

    box('well2_apron_base', (1.78, 1.78, 0.056), (0.0, 0.0, 0.028), T_DARK_GRANITE, 0.009)
    box('well2_apron_step', (1.56, 1.56, 0.044), (0.0, 0.0, 0.070), T_GRANITE, 0.007)

    r_cop = 0.640 * sqrt2
    r_wall = 0.595 * sqrt2
    r_in = 0.430 * sqrt2
    sq_profile = [
        (r_wall + 0.032, 0.085),
        (r_wall, 0.175),
        (r_wall, 0.680),
        (r_cop, 0.705),
        (r_cop, 0.768),
        (r_cop - 0.022, 0.780),
        (r_in + 0.022, 0.780),
        (r_in, 0.755),
        (r_in, 0.150),
        (r_wall * 0.85, 0.085),
    ]
    sq_tiles = [
        T_GRANITE, T_LIMESTONE, T_LIMESTONE, T_LIMESTONE, T_LIMESTONE,
        T_LIMESTONE, T_DARK_GRANITE, T_DARK_GRANITE, T_DARK_GRANITE, T_DARK_GRANITE,
    ]
    lathe_ring('well2_hollow_square', sq_profile, (0, 0, 0), sq_tiles,
               seg=4, rot_z=rot_sq, smooth_sides=False)

    for k in range(4):
        a = k * math.pi * 0.5
        relief(f'well2_wall_panel_{k}', [
            (-0.39, 0.235), (0.39, 0.235), (0.39, 0.625), (-0.39, 0.625),
        ], 0.024, -0.595, T_PALE_STONE, bevel=0.0, rot_z=a)
        rosette(0.0, 0.430, 0.088, -0.608, T_LIMESTONE, petals=6, facing=-1, rot_z=a)

    water_surface('well2_water', 0.452, 0.240, (0, 0, 0), T_WATER, shape='square')

    for sx in (-1, 1):
        for sy in (-1, 1):
            cx, cy = sx * 0.615, sy * 0.615
            trim_box('corner_lotus_shaft', (0.165, 0.165, 0.880), (cx, cy, 0.525), T_LIMESTONE)
            lotus_finial(f'well2_corner_lotus_{sx}_{sy}', cx, cy, 0.955, 0.165, 0.068,
                         T_LIMESTONE, T_PALE_STONE, seg=6)

    for s in (-1, 1):
        px = s * 0.655
        lathe(f'canopy_fluted_col_{s}', [
            (0.130, 0.080), (0.115, 0.210), (0.090, 1.940), (0.125, 2.045),
        ], (px, 0.0, 0.0), [T_GRANITE, T_LIMESTONE, T_PALE_STONE], seg=10, flutes=5, amplitude=0.055, flute_z_range=(0.28, 1.90))
        relief(f'canopy_corbel_{s}', [
            (s * 0.57, 1.85), (s * 0.42, 1.99), (s * 0.78, 1.99),
            (s * 0.78, 1.90), (s * 0.64, 1.85),
        ], 0.16, 0.0, T_LIMESTONE, bevel=0.0)

    box('canopy_architrave', (1.66, 0.26, 0.095), (0.0, 0.0, 2.085), T_LIMESTONE, 0.007)
    box('canopy_frieze', (1.56, 0.22, 0.115), (0.0, 0.0, 2.180), T_PALE_STONE, 0.004)
    for fy in (-1, 1):
        rosette(0.0, 2.180, 0.050, fy * 0.112, T_BRASS, petals=6, facing=fy)
    eave_outline = [
        (-0.96, 2.325), (-0.86, 2.295), (0.0, 2.380), (0.86, 2.295),
        (0.96, 2.325), (0.94, 2.245), (0.52, 2.230), (-0.52, 2.230), (-0.94, 2.245),
    ]
    relief('canopy_stone_eave', eave_outline, 0.38, 0.0, T_LIMESTONE, bevel=0.0)
    trim_box('well2_brass_mount', (0.085, 0.085, 0.055), (0.0, 0.0, 2.025), T_BRASS)
    ring2_pts = [(0.055 * math.cos(i * math.tau / 6), 0.0, 1.945 + 0.055 * math.sin(i * math.tau / 6))
                 for i in range(6)]
    swept_tube('well2_brass_ring', ring2_pts, 0.011, 0.011, T_BRASS, seg=3, closed=True)

    finish('street_well_2',
           'Square imperial limestone courtyard well (1.78 m apron, 1.28 m curb, H 2.38 m): genuine hollow square carved limestone wellhead with recessed dark-teal water, 4 corner lotus pillars, twin fluted canopy posts, swept stone canopy lintel & brass pulley ring.',
           target_height=2.380, well_hollow=True)


# ============================================================================
#  1024x1024 CYCLES PBR ATLAS BAKER (4x4), BVH CONTACT AO & DUAL MATERIALS
# ============================================================================

def bake_shared_atlas(reuse):
    paths = {k: WORK / ('street-atlas-' + k + '.png') for k in ('color', 'normal', 'orm')}
    if reuse and all(p.exists() for p in paths.values()):
        loaded = {k: bpy.data.images.load(str(p), check_existing=True) for k, p in paths.items()}
        if all(tuple(img.size) == (ATLAS_SIZE, ATLAS_SIZE) for img in loaded.values()):
            print('ATLAS_REUSED from', WORK, flush=True)
            return loaded

    verts, faces = [], []
    for i in range(GRID_COLS * GRID_ROWS):
        x, y = i % GRID_COLS, i // GRID_COLS
        st = len(verts)
        verts += [(x, y, 0), (x + 1, y, 0), (x + 1, y + 1, 0), (x, y + 1, 0)]
        faces.append((st, st + 1, st + 2, st + 3))
    me = bpy.data.meshes.new('BakeStreetSwatches')
    me.from_pydata(verts, [], faces)
    ob = bpy.data.objects.new('BakeStreetSwatches', me)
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
    for key, socket, pass_type in [('color',  'Base Color', 'EMIT'),
                                   ('rough',  'Roughness',  'EMIT'),
                                   ('metal',  'Metallic',   'EMIT'),
                                   ('ao',     'MicroAO',    'EMIT'),
                                   ('normal', None,         'NORMAL')]:
        img = bpy.data.images.new('street_' + key, ATLAS_SIZE, ATLAS_SIZE, alpha=False)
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
                    ao_node = nt.nodes.get('MicroAO')
                    nt.links.new(ao_node.outputs['Result'], em.inputs['Color'])
                else:
                    inp = bs.inputs[socket]
                    if inp.is_linked:
                        nt.links.new(inp.links[0].from_socket, em.inputs['Color'])
                    else:
                        val = inp.default_value
                        em.inputs['Color'].default_value = (val, val, val, 1) if isinstance(val, float) else tuple(val)
                nt.links.new(em.outputs[0], out.inputs['Surface'])
            restore.append((nt, node, em, bs, out))
        SCENE.cycles.samples = 4 if pass_type == 'EMIT' else 12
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
        print(f'ATLAS_BAKED {ATLAS_SIZE}px {key}', flush=True)

    def pixels(img):
        ar = np.empty(ATLAS_SIZE * ATLAS_SIZE * 4, np.float32)
        img.pixels.foreach_get(ar)
        return ar.reshape(-1, 4)

    ao = pixels(baked['ao'])
    rough = pixels(baked['rough'])
    metal = pixels(baked['metal'])
    orm = np.ones((ATLAS_SIZE * ATLAS_SIZE, 4), np.float32)
    orm[:, 0] = np.clip(ao[:, 0], 0.76, 1.0)
    orm[:, 1] = np.clip(rough[:, 0], 0.05, 1.0)
    orm[:, 2] = np.clip(metal[:, 0], 0.0, 1.0)
    oi = bpy.data.images.new('street_orm', ATLAS_SIZE, ATLAS_SIZE, alpha=False)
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
    """Build Street_Atlas + Street_GlowSilk sharing the exact same 3 1024px baked textures."""
    ao_group = make_gltf_ao_group()
    for k, img in imgs.items():
        img.colorspace_settings.name = 'sRGB' if k == 'color' else 'Non-Color'
        img.pack()

    mats = {}
    for key, mat_name, is_glow in (('atlas', 'Street_Atlas', False),
                                   ('glow',  'Street_GlowSilk', True)):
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
        nm.inputs['Strength'].default_value = 0.35 if is_glow else 0.85
        nt.links.new(image_nodes['normal'].outputs['Color'], nm.inputs['Color'])
        nt.links.new(nm.outputs['Normal'], bs.inputs['Normal'])

        if is_glow:
            nt.links.new(image_nodes['color'].outputs['Color'], bs.inputs['Emission Color'])
            bs.inputs['Emission Strength'].default_value = 0.95

        mats[key] = m
    return mats['atlas'], mats['glow']


def contact_bake_and_bind(ob, mat_atlas, mat_glow):
    """Bake 12-ray BVH contact occlusion + ground patina into COLOR_0, keeping glow panes bright,
    then replace source swatch slots cleanly with Street_Atlas (+ Street_GlowSilk on lamps).
    """
    me = ob.data
    glow_slots = {i for i, m in enumerate(me.materials) if m and m.name == 'source_glow_silk'}
    glow_poly_flags = [p.material_index in glow_slots for p in me.polygons]
    has_glow = any(glow_poly_flags)

    verts = [v.co.copy() for v in me.vertices]
    tris = [list(p.vertices) for p in me.polygons]
    bvh = BVHTree.FromPolygons(verts, tris, all_triangles=True, epsilon=0.00002)
    sums = np.zeros((len(verts), 3), np.float64)
    counts = np.zeros(len(verts), np.float64)

    dirs_2d = [(0.0, 0.0)]
    for i in range(5):
        a = i * math.tau / 5.0
        dirs_2d.append((0.48 * math.cos(a), 0.48 * math.sin(a)))
    for i in range(6):
        a = (i + 0.5) * math.tau / 6.0
        dirs_2d.append((0.92 * math.cos(a), 0.92 * math.sin(a)))
    n_rays = len(dirs_2d)

    for p, is_glow in zip(me.polygons, glow_poly_flags):
        if is_glow:
            for vi in p.vertices:
                sums[vi] += (1.0, 0.99, 0.96)
                counts[vi] += 1.0
            continue
        center = p.center.copy()
        n = p.normal.copy()
        n = n.normalized() if n.length > 1e-6 else Vector((0, 0, 1))
        ref = Vector((0.23, 0.47, 0.93)) if abs(n.z) < 0.9 else Vector((0.93, 0.23, 0.17))
        tangent = n.cross(ref).normalized()
        bitangent = n.cross(tangent).normalized()
        blocked = 0.0
        origin = center + n * 0.0012
        for dx, dy in dirs_2d:
            direction = (n + tangent * dx + bitangent * dy).normalized()
            hit, _, _, dist = bvh.ray_cast(origin, direction, 0.090)
            if hit is not None:
                blocked += 0.88 * (1.0 - dist / 0.090)
        shade = 1.0 - min(0.30, (blocked / n_rays) * 0.42)
        for vi in p.vertices:
            z = verts[vi].z
            soil = 0.095 * math.exp(-max(0.0, z) / 0.068)
            variation = 0.012 * math.sin(verts[vi].x * 4.5 + verts[vi].y * 3.5 + z * 2.5)
            c = max(0.64, min(1.0, shade - soil + variation))
            c = round(c * 48.0) / 48.0  # smooth 2% AO steps: visually identical, 2x tighter meshopt COLOR_0!
            sums[vi] += (c, c * 0.995, c * 0.984)
            counts[vi] += 1.0

    avg = sums / np.maximum(counts[:, None], 1.0)
    assert np.isfinite(avg).all() and avg.min() >= 0.60, f'{ob.name}: bad contact bake {avg.min()}'
    attr = me.color_attributes.new(name='Contact', type='BYTE_COLOR', domain='POINT')
    values = np.ones((len(verts), 4), np.float32)
    values[:, :3] = avg
    attr.data.foreach_set('color', values.ravel())
    me.color_attributes.active_color = attr

    # Rebind clean final material slots
    me.materials.clear()
    me.materials.append(mat_atlas)
    if has_glow:
        me.materials.append(mat_glow)
        for p, is_glow in zip(me.polygons, glow_poly_flags):
            p.material_index = 1 if is_glow else 0
    else:
        for p in me.polygons:
            p.material_index = 0

    return {'min': round(float(avg.min()), 4), 'max': round(float(avg.max()), 4),
            'has_glow': has_glow, 'ray_tests': len(tris) * n_rays}


# ============================================================================
#  AUDIT, RAW EXPORT & GLTF-TRANSFORM OPTIMIZATION (WebP + Meshopt + Quantize)
# ============================================================================

def asset_audit(ob):
    me = ob.data
    mn = [min(v.co[k] for v in me.vertices) for k in range(3)]
    mx = [max(v.co[k] for v in me.vertices) for k in range(3)]
    # Blender (X, Y, Z) -> glTF (X, Z, -Y)
    lo = [round(mn[0], 5), round(mn[2], 5), round(-mx[1], 5)]
    hi = [round(mx[0], 5), round(mx[2], 5), round(-mn[1], 5)]
    size = [round(hi[k] - lo[k], 5) for k in range(3)]
    assert abs(lo[1]) < 0.0001, (ob.name, lo)
    d = {
        'name': ob.name,
        'triangles': len(me.polygons),
        'vertices': len(me.vertices),
        'dimensions_whd_m': size,
        'bounds_gltf': [lo, hi],
        'seat_z': ob.get('verified_seat_z', None),
        'water_z': ob.get('verified_water_z', None),
    }
    return d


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
        # Aggregate bounds across all primitives in the mesh
        mins = [1e9, 1e9, 1e9]
        maxs = [-1e9, -1e9, -1e9]
        mat_names = []
        for p in mesh['primitives']:
            pos = doc['accessors'][p['attributes']['POSITION']]
            assert pos['componentType'] == 5126, (n['name'], pos['componentType'])
            assert {'NORMAL', 'TEXCOORD_0', 'COLOR_0'} <= set(p['attributes']), (n['name'], p['attributes'])
            for k in range(3):
                mins[k] = min(mins[k], pos['min'][k])
                maxs[k] = max(maxs[k], pos['max'][k])
            mat_names.append(doc['materials'][p['material']]['name'])
        dims = [round(b - a, 5) for a, b in zip(mins, maxs)]
        assert abs(mins[1]) < 0.0005, (n['name'], mins)
        assert 'translation' not in n or max(abs(v) for v in n['translation']) < 1e-5
        assert 'scale' not in n or max(abs(v - 1) for v in n['scale']) < 1e-5
        assert 'rotation' not in n or max(abs(a - b) for a, b in zip(n['rotation'], (0, 0, 0, 1))) < 1e-5
        assert mesh['name'] == n['name'], (mesh['name'], n['name'])

        if n['name'].startswith('street_lamp_'):
            assert 'Street_GlowSilk' in mat_names and 'Street_Atlas' in mat_names, (n['name'], mat_names)
            assert abs(dims[1] - 3.600) < 0.002, (n['name'], dims)
        else:
            assert mat_names == ['Street_Atlas'], (n['name'], mat_names)
        if n['name'].startswith('street_stool_'):
            assert abs(dims[1] - 0.450) < 0.002, (n['name'], dims)
        if n['name'].startswith('street_bench_'):
            assert abs(dims[0] - 2.000) < 0.015, (n['name'], dims)

        nodes.append({
            'name': n['name'], 'triangles': tris, 'primitives': len(mesh['primitives']),
            'materials': mat_names, 'dimensions_whd_m': dims,
            'minY': round(mins[1], 5), 'maxY': round(maxs[1], 5),
        })

    expected = {f'street_{role}_{i}' for role in ('bench', 'stool', 'lamp', 'planter', 'well') for i in range(3)}
    actual_names = {n['name'] for n in nodes}
    assert actual_names == expected and len(nodes) == 15, (expected - actual_names, actual_names - expected)

    mat_names_all = {m['name'] for m in doc['materials']}
    assert mat_names_all == {'Street_Atlas', 'Street_GlowSilk'}, mat_names_all
    assert len(doc['images']) == 3, f"Expected 3 shared atlas images, got {len(doc['images'])}"
    for m in doc['materials']:
        assert not m.get('doubleSided', False), m['name']
        pbr = m['pbrMetallicRoughness']
        assert 'baseColorTexture' in pbr and 'metallicRoughnessTexture' in pbr
        assert 'normalTexture' in m and 'occlusionTexture' in m
        assert m['occlusionTexture']['index'] == pbr['metallicRoughnessTexture']['index']
        if m['name'] == 'Street_GlowSilk':
            assert 'emissiveTexture' in m, m

    allowed_exts = {'EXT_meshopt_compression', 'KHR_mesh_quantization', 'EXT_texture_webp'}
    used_exts = set(doc.get('extensionsUsed', []))
    assert used_exts <= allowed_exts, f'Unsupported glTF extensions: {used_exts - allowed_exts}'

    total_tris = sum(n['triangles'] for n in nodes)
    result = {
        'bytes': len(raw),
        'decimal_MB': round(len(raw) / 1e6, 4),
        'mesh_nodes': len(nodes),
        'materials': [m['name'] for m in doc['materials']],
        'images': len(doc['images']),
        'triangles': total_tris,
        'extensions_used': sorted(used_exts),
        'extensions_required': doc.get('extensionsRequired', []),
        'assets': nodes,
    }
    assert total_tris <= 40_000, f'Triangle budget exceeded: {total_tris} > 40000'
    assert len(raw) <= 1_000_000, f'Size budget exceeded: {len(raw)} bytes > 1,000,000'
    return result


def export_glb():
    activate(ASSETS)
    raw_glb = WORK / 'street-aaa-raw.glb'
    props = bpy.ops.export_scene.gltf.get_rna_type().properties
    options = dict(
        filepath=str(raw_glb), export_format='GLB',
        use_selection=True, export_yup=True, export_apply=True,
        export_texcoords=True, export_normals=True, export_tangents=False,
        export_materials='EXPORT', export_extras=True, export_animations=False,
        export_cameras=False, export_lights=False, export_image_format='AUTO',
        export_meshopt_compression_enable=False,
        export_all_vertex_colors=True, export_vertex_color='ACTIVE',
    )
    options = {k: v for k, v in options.items() if k in props}
    if 'export_vertex_color' in props:
        enums = {i.identifier for i in props['export_vertex_color'].enum_items}
        if options['export_vertex_color'] not in enums:
            options['export_vertex_color'] = 'MATERIAL'
    bpy.ops.export_scene.gltf(**options)

    compact_script = WORK / 'compact-street.mjs'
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
// Deduplicate identical images/textures FIRST so we encode only the 3 shared atlas textures.
await doc.transform(dedup());
for (const texture of doc.getRoot().listTextures()) {
  const image = texture.getImage();
  if (!image) continue;
  const name = (texture.getName() || '').toLowerCase();
  const isNormal = name.includes('normal');
  const isOrm = name.includes('orm');
  const opts = isNormal
    ? { quality: 82, smartSubsample: false, effort: 6 }
    : isOrm
      ? { quality: 84, smartSubsample: false, effort: 6 }
      : { quality: 85, effort: 6 };
  const webpBuf = await sharp(image).webp(opts).toBuffer();
  texture.setImage(new Uint8Array(webpBuf));
  texture.setMimeType('image/webp');
}
// Snap float32 POSITION to exact 1/2048 m (0.48 mm) binary grid so trailing mantissa noise is zeroed,
// enabling meshopt FILTER mode to compress float32 positions cleanly while preserving identity transforms!
for (const mesh of doc.getRoot().listMeshes()) {
  for (const prim of mesh.listPrimitives()) {
    const pos = prim.getAttribute('POSITION');
    if (!pos) continue;
    const arr = pos.getArray();
    for (let i = 0; i < arr.length; i++) {
      arr[i] = Math.round(arr[i] * 2048) / 2048;
    }
    pos.setArray(arr);
  }
}
await doc.transform(
  dedup(),
  weld(),
  reorder({ encoder: MeshoptEncoder, target: 'size' }),
  quantize({
    pattern: /^(NORMAL|TEXCOORD|COLOR)(_[0-9]+)?$/,
    quantizeNormal: 8,
    quantizeTexcoord: 10,
    quantizeColor: 8,
  })
);
doc.createExtension(KHRMeshQuantization).setRequired(true);
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({
  method: EXTMeshoptCompression.EncoderMethod.FILTER,
});
await io.write(output, doc);
""", encoding='utf-8')
    packed = WORK / 'street-aaa-packed.glb'
    subprocess.run(['node', str(compact_script), str(REPO), str(raw_glb), str(packed)], check=True)
    audit = glb_audit(packed)
    os.replace(packed, OUT)
    return audit


# ============================================================================
#  MULTI-ANGLE VISUAL REVIEW RENDERS (blender_look.py: textured, clay, sil)
# ============================================================================

def review_assets():
    render_root = WORK / 'renders'
    render_root.mkdir(parents=True, exist_ok=True)
    look = runpy.run_path(A.look_script)['look']

    for ob in ASSETS:
        ob.hide_render = True

    # 1. Required individual hero asset reviews (textured + clay + silhouette + 1.8m scale_ref!)
    heroes = [
        ('street_bench_0', 'front,three_quarter,side,back', 512),
        ('street_lamp_0',  'front,three_quarter,side,back', 512),
        ('street_well_0',  'front,three_quarter,top,back',  512),
        ('street_stool_1', 'front,three_quarter,top,back',  512),
    ]
    for name, views, res in heroes:
        ob = bpy.data.objects[name]
        ob.hide_render = False
        look(
            target=name,
            out_dir=str(render_root / name),
            views=views,
            modes='textured,clay,silhouette',
            res=res, engine='cycles', samples=16,
            scale_ref=(name != 'street_stool_1'),
            prefix=name,
        )
        ob.hide_render = True

    # 2. Category lineup sheets covering ALL 15 assets (zero blind spots!)
    lineups = [
        ('benches',  ['street_bench_0', 'street_bench_1', 'street_bench_2'],   2.45, 'front,three_quarter,side,back', 540),
        ('stools',   ['street_stool_0', 'street_stool_1', 'street_stool_2'],   0.78, 'front,three_quarter,top,back',  480),
        ('lamps',    ['street_lamp_0',  'street_lamp_1',  'street_lamp_2'],    1.85, 'front,three_quarter,side,back', 540),
        ('planters', ['street_planter_0', 'street_planter_1', 'street_planter_2'], 1.38, 'front,three_quarter,top,back', 512),
        ('wells',    ['street_well_0',  'street_well_1',  'street_well_2'],    2.35, 'front,three_quarter,top,back',  540),
    ]
    for cat, names, spacing, views, res in lineups:
        clones = []
        for idx, nm in enumerate(names):
            src = bpy.data.objects[nm]
            c = src.copy()
            c.data = src.data.copy()
            c.name = 'rev_' + nm
            SCENE.collection.objects.link(c)
            c.hide_render = False
            c.location = ((idx - 1) * spacing, 0.0, 0.0)
            clones.append(c)
        look(
            target=','.join(c.name for c in clones),
            out_dir=str(render_root / cat),
            views=views,
            modes='textured,clay,silhouette',
            res=res, engine='cycles', samples=16,
            prefix=cat,
        )
        for c in clones:
            bpy.data.objects.remove(c, do_unlink=True)

    for ob in ASSETS:
        ob.hide_render = False


# ============================================================================
#  MAIN ENTRY
# ============================================================================

def main():
    start = time.time()
    builders = [
        build_bench_0, build_bench_1, build_bench_2,
        build_stool_0, build_stool_1, build_stool_2,
        build_lamp_0,  build_lamp_1,  build_lamp_2,
        build_planter_0, build_planter_1, build_planter_2,
        build_well_0,  build_well_1,  build_well_2,
    ]
    for fn in builders:
        fn()
        ob = ASSETS[-1]
        print(f'BUILT {ob.name}: {len(ob.data.polygons)} tris', flush=True)

    preflight = [asset_audit(ob) for ob in ASSETS]
    total_preflight_tris = sum(d['triangles'] for d in preflight)
    print(f'PREFLIGHT_TOTAL_TRIS: {total_preflight_tris}', flush=True)
    print('PREFLIGHT_AUDIT:' + json.dumps(preflight), flush=True)

    imgs = bake_shared_atlas(A.reuse_bake)
    mat_atlas, mat_glow = build_final_materials(imgs)
    for ob in ASSETS:
        ca = contact_bake_and_bind(ob, mat_atlas, mat_glow)
        ob['contact_audit'] = json.dumps(ca)

    bpy.ops.wm.save_as_mainfile(filepath=str(WORK / 'street-aaa.blend'))

    if not A.skip_export:
        audit = export_glb()
        audit['asset_dimensions'] = [asset_audit(ob) for ob in ASSETS]
        audit['texture_size'] = [ATLAS_SIZE, ATLAS_SIZE]
        audit['production_seconds'] = round(time.time() - start, 2)
        (WORK / 'street-audit.json').write_text(json.dumps(audit, indent=2), encoding='utf-8')
        print('STREET_GLB_AUDIT:' + json.dumps(audit), flush=True)

    if A.review:
        review_assets()

    print('STREET_DONE', str(OUT), 'seconds', round(time.time() - start, 2), flush=True)


if __name__ == '__main__':
    main()
