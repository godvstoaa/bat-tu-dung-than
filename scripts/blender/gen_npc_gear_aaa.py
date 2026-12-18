# -*- coding: utf-8 -*-
"""AAA NPC Accessories & Props Pack for Huyen Quan (Blender 5.2, meters, native glTF +Z fronts).

Production export (all 24 named NPC accessories):
  C:/tools/blender/blender-5.2.4-windows-x64/blender.exe --background --factory-startup
    --python scripts/blender/gen_npc_gear_aaa.py -- --out public/models/npc-gear-aaa.glb --work output/npc-gear-aaa [--reuse-bake] [--review]

24 Named Meshes (<= 18,000 tris total, <= 0.50 MB GLB, <= 2 materials: NpcGear_Atlas + NpcGear_GlowSilk):
  Headwear & Hair (10, origin at crown seat (0,0,0), +Y up, +Z face-forward):
    - npc_hat_conical   (woven bamboo non la / dǒulì with ribs, rim ring, chin cord knot)
    - npc_hat_veiled    (pleated bamboo-and-silk 帷帽 veiled hat with draped gauze veil & jade finial)
    - npc_hat_scholar   (folded Song/Ming 方巾 scholar cap with front jade plaque & side ear-flaps)
    - npc_hat_merchant  (domed brocade 員外帽 merchant cap with gold band & silk knot crown)
    - npc_hat_waiter    (knotted cloth brow-cap with twin rear tails for inn waiters & artisans)
    - npc_hat_guard     (bevelled bronze-and-lacquer helm with crest ridge, neck/cheek plates & red plume)
    - npc_hat_daoist    (carved lotus/taiji 混元冠 Daoist crown with transverse jade pin)
    - npc_hat_official  (winged 烏紗帽 yamen magistrate cap with curved side fins)
    - npc_hair_jadebun  (sculpted high double-loop bun with gold comb, carved jade hairpin & pearl drop)
    - npc_hair_ribbon   (high martial/scholar topknot bound with ribbon collar & twin trailing tails)
  Facial & Shoulder Accents (4):
    - npc_beard_long    (multi-lock flowing elder beard & swept mustache; origin at chin seat)
    - npc_beard_goatee  (trimmed swept mustache & pointed chin beard; origin at chin seat)
    - npc_shawl_collar  (scalloped lotus-petal 雲肩 cloud collar shawl; origin at neck base)
    - npc_cloak_straw   (layered woven rain/travel shoulder mantle 簑衣; origin at neck base)
  Back Gear (5, origin at upper-back Spine contact (0,0,0), extending toward -Z):
    - npc_back_basket   (woven bamboo 背簍 herb/market basket with cloth wrap & bamboo frame)
    - npc_back_scrolls  (carved rosewood 書箱 scholar scroll-case with tied scroll tubes & brass clasp)
    - npc_back_sword    (diagonal lacquered & bronze-mounted jian scabbard with guard & tassel)
    - npc_back_gourd    (waisted lacquer 酒葫蘆 waist/back gourd with crimson cord & jade charm)
    - npc_back_umbrella (folded oiled-paper bamboo 油紙傘 umbrella slung diagonally across back)
  Hand Props (5, origin at palm grip (0,0,0)):
    - npc_hand_fan      (half-open pleated folding fan with carved bamboo ribs & silk leaf)
    - npc_hand_whisk    (carved rosewood 拂塵 Daoist fly-whisk with brass ferrule & horsehair plume)
    - npc_hand_lantern  (carved staff + hanging hexagonal silk lantern using NpcGear_GlowSilk)
    - npc_hand_abacus   (hardwood-framed brass-bead merchant abacus 算盤)
    - npc_hand_spear    (guard ceremonial halberd/spear with crescent blade & crimson collar tassel)
"""
from __future__ import annotations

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


def arguments():
    p = argparse.ArgumentParser()
    p.add_argument('--out', default='public/models/npc-gear-aaa.glb')
    p.add_argument('--work', default='output/npc-gear-aaa')
    p.add_argument('--reuse-bake', action='store_true')
    p.add_argument('--review', action='store_true')
    p.add_argument('--skip-export', action='store_true')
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
ATLAS_PAD = 8.0 / ATLAS_SIZE

# 4x4 = 16 seamless Cycles-baked PBR swatches tailored for wearables & props.
SWATCHES = [
    ('straw',      'b89452', 'dec27d', .84, .00, 'weave'),    # 0: woven bamboo/straw conical hats & cloaks
    ('dark_silk',  '1f212a', '3c414f', .62, .00, 'silk'),     # 1: scholar cap, official wushamao, hair-tie
    ('brocade',    '8c2720', 'c24b3a', .52, .05, 'silk'),     # 2: crimson brocade cap, plume, sword tassel, shawl trim
    ('indigo',     '27405c', '486b8f', .68, .00, 'cloth'),    # 3: waiter headscarf, dyed travel wrap
    ('bronze',     '6e542a', 'b8924c', .30, .86, 'brushed'),  # 4: guard helmet plates, spearhead trim, clasp
    ('rosewood',   '422217', '6e3b28', .42, .00, 'wood'),     # 5: scroll box, whisk handle, scabbard, abacus frame
    ('jade',       '3a7d66', '78bda0', .20, .03, 'glaze'),    # 6: carved jade hairpin, crown inlay, plaque
    ('silver',     '9ca4ad', 'dfe6ee', .24, .90, 'brushed'),  # 7: spear blade, filigree rim, metal fittings
    ('white_hair', 'cdd1d6', 'f2f4f7', .72, .00, 'hair'),     # 8: elder flowing beard & fly-whisk horsehair
    ('dark_hair',  '18171b', '302d34', .68, .00, 'hair'),     # 9: coiled topknot / goatee / bun hair
    ('gourd',      '9c5218', 'd18332', .32, .04, 'lacquer'),  # 10: polished amber lacquer drinking gourd
    ('paper',      'd9c9a3', 'f2e8cc', .64, .00, 'cloth'),    # 11: oiled umbrella paper, fan leaf, scroll paper
    ('hemp',       '6e5435', '9e7c50', .86, .00, 'weave'),    # 12: woven bamboo pack basket & rattan ribs
    ('brass',      '9c7328', 'e3b952', .26, .92, 'brushed'),  # 13: antique gold/brass trim, beads, pommel
    ('leather',    '362418', '5e402b', .58, .00, 'leather'),  # 14: shoulder straps, sword wrap, belt
    ('glow_silk',  'e8ba58', 'ffedc2', .58, .00, 'silk'),     # 15: warm glowing hand-lantern silk panes
]

T_STRAW      = 0
T_DARK_SILK  = 1
T_BROCADE    = 2
T_INDIGO     = 3
T_BRONZE     = 4
T_ROSEWOOD   = 5
T_JADE       = 6
T_SILVER     = 7
T_WHITE_HAIR = 8
T_DARK_HAIR  = 9
T_GOURD      = 10
T_PAPER      = 11
T_HEMP       = 12
T_BRASS      = 13
T_LEATHER    = 14
T_GLOW       = 15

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

    su, sv = {
        'wood': (3.2, 0.45), 'lacquer': (2.8, 0.45), 'hair': (0.35, 3.6),
        'weave': (2.6, 2.6), 'brushed': (3.5, 0.50), 'silk': (1.9, 1.9),
        'cloth': (2.2, 2.2), 'leather': (1.6, 1.6), 'glaze': (1.3, 1.3),
    }[kind]

    stretch = nt.nodes.new('ShaderNodeVectorMath')
    stretch.operation = 'MULTIPLY'
    stretch.inputs[1].default_value = (su, su, sv)
    nt.links.new(base_vec.outputs['Vector'], stretch.inputs[0])

    wscale = nt.nodes.new('ShaderNodeMath')
    wscale.operation = 'MULTIPLY'
    wscale.inputs[1].default_value = sv
    nt.links.new(circular[3].outputs[0], wscale.inputs[0])

    macro = nt.nodes.new('ShaderNodeTexNoise')
    macro.noise_dimensions = '4D'
    macro.inputs['Scale'].default_value = 3.4
    macro.inputs['Detail'].default_value = 5.0
    macro.inputs['Roughness'].default_value = 0.58
    nt.links.new(stretch.outputs['Vector'], macro.inputs['Vector'])
    nt.links.new(wscale.outputs[0], macro.inputs['W'])

    mid = nt.nodes.new('ShaderNodeTexNoise')
    mid.noise_dimensions = '4D'
    mid.inputs['Scale'].default_value = 16.0 if kind in ('weave', 'hair') else 12.0
    mid.inputs['Detail'].default_value = 6.0
    mid.inputs['Roughness'].default_value = 0.65
    nt.links.new(stretch.outputs['Vector'], mid.inputs['Vector'])
    nt.links.new(wscale.outputs[0], mid.inputs['W'])

    micro = nt.nodes.new('ShaderNodeTexNoise')
    micro.noise_dimensions = '4D'
    micro.inputs['Scale'].default_value = 30.0 if kind in ('weave', 'silk', 'cloth', 'hair') else 22.0
    micro.inputs['Detail'].default_value = 4.0
    micro.inputs['Roughness'].default_value = 0.55
    nt.links.new(stretch.outputs['Vector'], micro.inputs['Vector'])
    nt.links.new(wscale.outputs[0], micro.inputs['W'])

    albedo_fac = nt.nodes.new('ShaderNodeMixRGB')
    albedo_fac.blend_type = 'MIX'
    albedo_fac.inputs[0].default_value = 0.35
    nt.links.new(macro.outputs['Fac'], albedo_fac.inputs[1])
    nt.links.new(mid.outputs['Fac'], albedo_fac.inputs[2])

    albedo_fac2 = nt.nodes.new('ShaderNodeMixRGB')
    albedo_fac2.blend_type = 'MIX'
    albedo_fac2.inputs[0].default_value = 0.22
    nt.links.new(albedo_fac.outputs['Color'], albedo_fac2.inputs[1])
    nt.links.new(micro.outputs['Fac'], albedo_fac2.inputs[2])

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

    rough_map = nt.nodes.new('ShaderNodeMapRange')
    rough_map.inputs['From Min'].default_value = 0.15
    rough_map.inputs['From Max'].default_value = 0.85
    rough_map.inputs['To Min'].default_value = max(0.08, rough - 0.09)
    rough_map.inputs['To Max'].default_value = min(0.98, rough + 0.09)
    nt.links.new(albedo_fac2.outputs['Color'], rough_map.inputs['Value'])
    nt.links.new(rough_map.outputs['Result'], bs.inputs['Roughness'])
    bs.inputs['Metallic'].default_value = metal

    height_mix = nt.nodes.new('ShaderNodeMixRGB')
    height_mix.blend_type = 'MIX'
    height_mix.inputs[0].default_value = 0.42
    nt.links.new(mid.outputs['Fac'], height_mix.inputs[1])
    nt.links.new(micro.outputs['Fac'], height_mix.inputs[2])

    bump = nt.nodes.new('ShaderNodeBump')
    bump.inputs['Strength'].default_value = 0.45 if kind in ('weave', 'hair', 'leather') else 0.30
    bump.inputs['Distance'].default_value = 0.008
    nt.links.new(height_mix.outputs['Color'], bump.inputs['Height'])
    nt.links.new(bump.outputs['Normal'], bs.inputs['Normal'])

    ao_map = nt.nodes.new('ShaderNodeMapRange')
    ao_map.name = 'MicroAO'
    ao_map.inputs['From Min'].default_value = 0.15
    ao_map.inputs['From Max'].default_value = 0.85
    ao_map.inputs['To Min'].default_value = 0.86 if kind in ('weave', 'hair') else 0.92
    ao_map.inputs['To Max'].default_value = 1.00
    nt.links.new(height_mix.outputs['Color'], ao_map.inputs['Value'])

    m.diffuse_color = (*linear(c1), 1.0)
    return m


SOURCE_MATS = [source_material(s) for s in SWATCHES]


def tile_bounds(index):
    col, row = index % GRID_COLS, index // GRID_COLS
    w, h = 1.0 / GRID_COLS, 1.0 / GRID_ROWS
    return col * w + ATLAS_PAD, row * h + ATLAS_PAD, w - 2.0 * ATLAS_PAD, h - 2.0 * ATLAS_PAD


def assign_tile_uv(ob, tile, smooth=False, scale_m=0.35):
    uv = ob.data.uv_layers.get('UVMap') or ob.data.uv_layers.new(name='UVMap')
    ob.data.uv_layers.active = uv
    tiles = [tile] * len(ob.data.polygons) if isinstance(tile, int) else tile
    ob.data.materials.clear()
    slots = {}
    for index in dict.fromkeys(tiles):
        slots[index] = len(slots)
        ob.data.materials.append(SOURCE_MATS[index])
    all_vs = [v.co for v in ob.data.vertices]
    obj_mn = Vector((min(v.x for v in all_vs), min(v.y for v in all_vs), min(v.z for v in all_vs)))
    obj_mx = Vector((max(v.x for v in all_vs), max(v.y for v in all_vs), max(v.z for v in all_vs)))
    obj_center = (obj_mn + obj_mx) * 0.5
    for p, index in zip(ob.data.polygons, tiles):
        u0, v0, uw, vh = tile_bounds(index)
        p.material_index = slots[index]
        no = p.normal
        axis = max(range(3), key=lambda a: abs(no[a]))
        axes = (0, 2) if axis == 1 else ((1, 2) if axis == 0 else (0, 1))
        coords = [ob.data.vertices[vi].co for vi in p.vertices]
        for li, co in zip(p.loop_indices, coords):
            u = 0.5 + (co[axes[0]] - obj_center[axes[0]]) / scale_m
            v = 0.5 + (co[axes[1]] - obj_center[axes[1]]) / scale_m
            uv.data[li].uv = (u0 + max(0.0, min(1.0, u)) * uw, v0 + max(0.0, min(1.0, v)) * vh)
        p.use_smooth = smooth
    return ob


def assign_cyl_uv(ob, tiles, seg, rings, closed_loop=False, smooth=True):
    uv = ob.data.uv_layers.get('UVMap') or ob.data.uv_layers.new(name='UVMap')
    ob.data.uv_layers.active = uv
    n_strips = rings if closed_loop else (rings - 1)
    strip_tiles = [tiles] * n_strips if isinstance(tiles, int) else list(tiles)
    ob.data.materials.clear()
    slots = {}
    for idx in dict.fromkeys(strip_tiles):
        slots[idx] = len(slots)
        ob.data.materials.append(SOURCE_MATS[idx])
    me = ob.data
    for j in range(n_strips):
        t_idx = strip_tiles[j]
        u0_t, v0_t, uw, vh = tile_bounds(t_idx)
        va, vb = (j % 2) * 0.45, (j % 2) * 0.45 + 0.45
        slot = slots[t_idx]
        for i in range(seg):
            p = me.polygons[j * seg + i]
            p.material_index = slot
            p.use_smooth = smooth and abs(p.normal.z) < 0.88
            ua, ub = (i % 4) / 4.0, ((i % 4) + 1) / 4.0
            for li, (u, v) in zip(p.loop_indices, [(ua, va), (ub, va), (ub, vb), (ua, vb)]):
                uv.data[li].uv = (u0_t + u * uw, v0_t + v * vh)
    for k_cap, p in enumerate(me.polygons[n_strips * seg:]):
        t_c = strip_tiles[-1] if k_cap > 0 else strip_tiles[0]
        u0_c, v0_c, uw_c, vh_c = tile_bounds(t_c)
        p.material_index = slots[t_c]
        p.use_smooth = False
        coords = [me.vertices[vi].co for vi in p.vertices]
        center = sum(coords, Vector()) / len(coords)
        for li, co in zip(p.loop_indices, coords):
            u = 0.5 + (co.x - center.x) / 0.28
            v = 0.5 + (co.y - center.y) / 0.28
            uv.data[li].uv = (u0_c + max(0.0, min(1.0, u)) * uw_c, v0_c + max(0.0, min(1.0, v)) * vh_c)
    return ob


def recalculate_normals(me, require_closed=False):
    bm = bmesh.new()
    try:
        bm.from_mesh(me)
        bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
        if require_closed:
            non_man = [e.index for e in bm.edges if not (e.is_manifold and e.is_contiguous)]
            assert not non_man, f'{me.name}: non-manifold edges {non_man[:8]}'
            vol = bm.calc_volume(signed=True)
            if vol < 0:
                bmesh.ops.reverse_faces(bm, faces=list(bm.faces))
                vol = bm.calc_volume(signed=True)
            assert vol > 0, f'{me.name}: non-positive volume {vol}'
        bm.to_mesh(me)
    finally:
        bm.free()
    me.update()


def mesh_ob(name, verts, faces, tile, smooth=False, *, closed=False, skip_uv=False, scale_m=0.35):
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    recalculate_normals(me, require_closed=closed)
    ob = bpy.data.objects.new(name, me)
    SCENE.collection.objects.link(ob)
    if not skip_uv:
        assign_tile_uv(ob, tile, smooth=smooth, scale_m=scale_m)
    PARTS.append(ob)
    return ob


def rot_verts(verts, center, rot):
    if rot is None:
        return verts
    mat = Euler(rot, 'XYZ').to_matrix()
    c = Vector(center)
    return [tuple(c + mat @ (Vector(v) - c)) for v in verts]


def cbox(name, dims, loc, tile, bevel=0.005, axis=None, rot=None):
    """Bevelled watertight box (all 3 axes >= 4mm; never an unchamfered cube)."""
    dims, loc = list(dims), Vector(loc)
    axis = max(range(3), key=lambda k: dims[k]) if axis is None else axis
    cross = [k for k in range(3) if k != axis]
    w, d, length = dims[cross[0]], dims[cross[1]], dims[axis]
    b = min(bevel, w * 0.22, d * 0.22, length * 0.22)
    hw, hd = w / 2.0, d / 2.0
    if b >= 0.0015:
        ring = [(-hw + b, -hd), (hw - b, -hd), (hw, -hd + b), (hw, hd - b),
                (hw - b, hd), (-hw + b, hd), (-hw, hd - b), (-hw, -hd + b)]
    else:
        ring = [(-hw, -hd), (hw, -hd), (hw, hd), (-hw, hd)]
    k_ring = len(ring)
    verts = []
    for z in (-length / 2.0, length / 2.0):
        for x, y in ring:
            p = [0.0, 0.0, 0.0]
            p[axis], p[cross[0]], p[cross[1]] = z, x, y
            verts.append(tuple(Vector(p) + loc))
    verts = rot_verts(verts, loc, rot)
    faces = [tuple(reversed(range(k_ring)))]
    for i in range(k_ring):
        faces.append((i, (i + 1) % k_ring, k_ring + (i + 1) % k_ring, k_ring + i))
    faces.append(tuple(k_ring + i for i in range(k_ring)))
    return mesh_ob(name, verts, faces, tile, smooth=(k_ring == 8), closed=True)


def lathe(name, profile, center, tile, seg=16, rot=(0.0, 0.0, 0.0), scale_xy=(1.0, 1.0), flutes=0, amp=0.0, smooth=True):
    """Watertight revolved form around Z then rotated about center."""
    verts, faces = [], []
    cx, cy, cz = center
    sx, sy = scale_xy
    for r, h in profile:
        for i in range(seg):
            a = i * math.tau / seg
            rr = r * (1.0 + amp * math.cos(a * flutes)) if (flutes and amp) else r
            verts.append((cx + rr * sx * math.cos(a), cy + rr * sy * math.sin(a), cz + h))
    verts = rot_verts(verts, center, rot)
    for j in range(len(profile) - 1):
        for i in range(seg):
            faces.append((j * seg + i, j * seg + (i + 1) % seg, (j + 1) * seg + (i + 1) % seg, (j + 1) * seg + i))
    faces += [tuple(reversed(range(seg))), tuple((len(profile) - 1) * seg + i for i in range(seg))]
    ob = mesh_ob(name, verts, faces, tile, smooth=smooth, closed=True, skip_uv=True)
    assign_cyl_uv(ob, tile, seg, len(profile), closed_loop=False, smooth=smooth)
    return ob


def lathe_ring(name, profile, center, tiles, seg=18, rot=(0.0, 0.0, 0.0), scale_xy=(1.0, 1.0), pleats=0, amp=0.0, smooth=True):
    """Watertight hollow shell/torus/brim with closed cross-section."""
    verts, faces = [], []
    n_rings = len(profile)
    cx, cy, cz = center
    sx, sy = scale_xy
    for r, h in profile:
        for i in range(seg):
            a = i * math.tau / seg
            rr = r * (1.0 + amp * math.cos(a * pleats)) if (pleats and amp) else r
            verts.append((cx + rr * sx * math.cos(a), cy + rr * sy * math.sin(a), cz + h))
    verts = rot_verts(verts, center, rot)
    for j in range(n_rings):
        jn = (j + 1) % n_rings
        for i in range(seg):
            faces.append((j * seg + i, j * seg + (i + 1) % seg, jn * seg + (i + 1) % seg, jn * seg + i))
    first_tile = tiles if isinstance(tiles, int) else tiles[0]
    ob = mesh_ob(name, verts, faces, first_tile, smooth=smooth, closed=True, skip_uv=True)
    assign_cyl_uv(ob, tiles, seg, n_rings, closed_loop=True, smooth=smooth)
    return ob


def tube(name, pts, radii, tile, seg=6, closed_caps=True, smooth=True):
    """Swept circular/polygonal tube along 3D points (tapered or constant radii)."""
    n = len(pts)
    if isinstance(radii, (int, float)):
        r_list = [float(radii)] * n
    else:
        r_list = list(radii)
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
            norm = (prev_n - tan * prev_n.dot(tan))
            norm = norm.normalized() if norm.length > 1e-5 else tan.cross(ref).normalized()
        prev_n = norm
        bino = tan.cross(norm).normalized()
        r = max(0.002, r_list[idx])
        for i in range(seg):
            a = i * math.tau / seg
            verts.append(tuple(p + norm * (r * math.cos(a)) + bino * (r * math.sin(a))))
    for j in range(n - 1):
        for i in range(seg):
            faces.append((j * seg + i, j * seg + (i + 1) % seg, (j + 1) * seg + (i + 1) % seg, (j + 1) * seg + i))
    if closed_caps:
        faces += [tuple(reversed(range(seg))), tuple((n - 1) * seg + i for i in range(seg))]
    return mesh_ob(name, verts, faces, tile, smooth=smooth, closed=closed_caps)


def panel_extrude(name, outline_xz, thickness, y_center, tile, bevel=0.003, rot=None, center=(0, 0, 0)):
    """Extrude a shaped 2D silhouette in X/Z across Y (front -Y = glTF +Z)."""
    m = len(outline_xz)
    hy = thickness / 2.0
    if bevel > 0.0005 and hy > bevel * 1.4:
        ys = [-hy, -hy + bevel, hy - bevel, hy]
        scales = [0.92, 1.0, 1.0, 0.92]
    else:
        ys = [-hy, hy]
        scales = [1.0, 1.0]
    cx = sum(x for x, _ in outline_xz) / m
    cz = sum(z for _, z in outline_xz) / m
    verts, faces = [], []
    for y, sc in zip(ys, scales):
        for x, z in outline_xz:
            verts.append((cx + (x - cx) * sc, y_center + y, cz + (z - cz) * sc))
    verts = rot_verts(verts, center, rot)
    for j in range(len(ys) - 1):
        for i in range(m):
            faces.append((j * m + i, j * m + (i + 1) % m, (j + 1) * m + (i + 1) % m, (j + 1) * m + i))
    faces += [tuple(reversed(range(m))), tuple((len(ys) - 1) * m + i for i in range(m))]
    return mesh_ob(name, verts, faces, tile, smooth=True, closed=True)


def finish(name, desc):
    parts = list(PARTS)
    PARTS.clear()
    assert parts, f'{name}: no geometry parts built'
    for ob in parts:
        ob.data.transform(ob.matrix_world)
        ob.matrix_world = Matrix.Identity(4)
    activate(parts)
    if len(parts) > 1:
        bpy.ops.object.join()
    ob = bpy.context.view_layer.objects.active
    ob.name = name
    ob.data.name = name
    ob['asset_desc'] = desc
    bm = bmesh.new()
    try:
        bm.from_mesh(ob.data)
        bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
        bmesh.ops.triangulate(bm, faces=list(bm.faces))
        bm.to_mesh(ob.data)
    finally:
        bm.free()
    ob.data.update()
    ASSETS.append(ob)
    return ob


# ============================================================================
#  HEADWEAR & HAIR BUILDERS (10) — origin (0,0,0) = crown seat, -Y = +Z fwd
# ============================================================================

def build_hat_conical():
    """Woven conical non la / douli with rolled bamboo rim, radial ribs, top cap & chin tie."""
    prof = [
        (0.242, -0.056), (0.254, -0.062), (0.260, -0.054), (0.252, -0.044),
        (0.145,  0.025), (0.045,  0.092), (0.008,  0.114), (0.004,  0.096),
        (0.042,  0.075), (0.138,  0.010), (0.238, -0.048),
    ]
    lathe_ring('conical_shell', prof, (0, 0, 0), [T_HEMP, T_HEMP, T_STRAW, T_STRAW, T_STRAW, T_HEMP, T_HEMP, T_STRAW, T_STRAW, T_STRAW, T_HEMP], seg=22, pleats=11, amp=0.010)
    # Rolled outer bamboo rim & woven radial reinforcement ribs
    lathe_ring('conical_rim', [(0.250, -0.060), (0.264, -0.056), (0.260, -0.045), (0.246, -0.049)], (0, 0, 0), T_ROSEWOOD, seg=24)
    for k in range(6):
        a = k * math.tau / 6.0
        ca, sa = math.cos(a), math.sin(a)
        tube(f'conical_rib_{k}', [(0.02 * ca, 0.02 * sa, 0.105), (0.14 * ca, 0.14 * sa, 0.026), (0.252 * ca, 0.252 * sa, -0.046)], 0.005, T_ROSEWOOD, seg=4)
    # Top bamboo cap knob & interior headband ring + chin cords
    lathe('conical_finial', [(0.028, 0.096), (0.032, 0.112), (0.016, 0.128), (0.003, 0.132)], (0, 0, 0), T_ROSEWOOD, seg=12)
    lathe_ring('conical_band', [(0.096, -0.012), (0.106, -0.012), (0.106, 0.008), (0.096, 0.008)], (0, 0, 0), T_BROCADE, seg=16)
    for s in (-1, 1):
        tube(f'conical_tie_{s}', [(s * 0.098, 0.008, -0.006), (s * 0.106, -0.035, -0.095), (s * 0.068, -0.065, -0.185), (0.0, -0.078, -0.220)], 0.004, T_BROCADE, seg=4)
    finish('npc_hat_conical', 'Woven conical bamboo hat with radial ribs, rim binding, inner crown ring & chin cords.')


def build_hat_veiled():
    """Traveler veiled hat (帷帽) with slim tapered bamboo crown, silk band, soft inward-draped veil & jade finial."""
    prof = [
        (0.186, -0.008), (0.198, -0.012), (0.200, -0.001), (0.184, 0.006),
        (0.106, 0.018), (0.098, 0.072), (0.080, 0.096), (0.022, 0.108),
        (0.018, 0.088), (0.074, 0.076), (0.090, 0.014), (0.176, 0.000),
    ]
    lathe_ring('veiled_crown', prof, (0, 0, 0), T_STRAW, seg=22)
    lathe_ring('veiled_band', [(0.098, 0.016), (0.110, 0.016), (0.108, 0.036), (0.097, 0.036)], (0, 0, 0), T_INDIGO, seg=20)
    lathe('veiled_finial', [(0.020, 0.098), (0.025, 0.114), (0.012, 0.130), (0.003, 0.135)], (0, 0, 0), T_JADE, seg=12)
    # Soft tapered translucent-style silk veil hugging inward gracefully (never a stiff box)
    veil_prof = [
        (0.188, -0.010), (0.193, -0.010), (0.185, -0.095), (0.168, -0.168),
        (0.163, -0.168), (0.179, -0.095), (0.182, -0.012),
    ]
    lathe_ring('veiled_drape', veil_prof, (0, 0, 0), T_PAPER, seg=24, pleats=14, amp=0.014)
    finish('npc_hat_veiled', 'Weimao veiled wide-brim bamboo traveler hat with pleated cream silk drape & jade top finial.')


def build_hat_scholar():
    """Song/Ming folded square scholar cap (方巾) with rigid crest ridge, jade front tablet & twin rear ribbons."""
    # Tapered 4-faceted square-cornered crown shell + bevelled front brim lip
    cbox('sch_base', (0.195, 0.215, 0.044), (0.0, 0.005, 0.008), T_DARK_SILK, bevel=0.014)
    cbox('sch_crown', (0.172, 0.188, 0.086), (0.0, 0.008, 0.062), T_DARK_SILK, bevel=0.018)
    cbox('sch_ridge', (0.184, 0.196, 0.026), (0.0, 0.008, 0.108), T_INDIGO, bevel=0.008)
    cbox('sch_collar', (0.198, 0.218, 0.022), (0.0, 0.004, -0.004), T_INDIGO, bevel=0.006)
    # Carved jade front plaque & brass frame (facing Blender -Y = glTF +Z)
    cbox('sch_plaque_frame', (0.042, 0.016, 0.042), (0.0, -0.106, 0.028), T_BRASS, bevel=0.004)
    cbox('sch_plaque_jade', (0.030, 0.012, 0.030), (0.0, -0.110, 0.028), T_JADE, bevel=0.004)
    # Twin rear scholar cloth tails (+Y in Blender = glTF -Z back)
    for s in (-1, 1):
        cbox(f'sch_tail_{s}', (0.022, 0.010, 0.125), (s * 0.028, 0.114, -0.045), T_DARK_SILK, bevel=0.003, rot=(-0.22, s * 0.16, 0.0))
    finish('npc_hat_scholar', 'Folded Song/Ming scholar cap with stiffened indigo collar band, front jade plaque & rear cloth tails.')


def build_hat_merchant():
    """Domed Six-Seam brocade landlord cap (瓜皮帽/員外帽) with wide brim band & silk top knot."""
    prof = [
        (0.102, -0.020), (0.118, -0.016), (0.122, 0.018), (0.110, 0.056),
        (0.082, 0.092), (0.038, 0.114), (0.006, 0.118),
    ]
    lathe('merc_dome', prof, (0, 0, 0), [T_BROCADE, T_BROCADE, T_DARK_SILK, T_DARK_SILK, T_DARK_SILK, T_BROCADE], seg=18, scale_xy=(0.94, 1.06), flutes=6, amp=0.018)
    lathe_ring('merc_band', [(0.114, -0.018), (0.125, -0.014), (0.124, 0.016), (0.112, 0.016)], (0, 0, 0), T_BRASS, seg=20, scale_xy=(0.94, 1.06))
    lathe('merc_knot', [(0.022, 0.114), (0.026, 0.126), (0.018, 0.136), (0.005, 0.138)], (0, 0, 0), T_BROCADE, seg=12)
    cbox('merc_gem', (0.026, 0.014, 0.026), (0.0, -0.122, 0.002), T_JADE, bevel=0.004)
    finish('npc_hat_merchant', 'Six-seam brocade merchant cap with gold collar trim, front jade boss & crimson silk crown knot.')


def build_hat_waiter():
    """Asymmetric knotted indigo cloth brow-cap (小二頭巾) with pleated wrap & side knot tails."""
    prof = [
        (0.100, -0.032), (0.116, -0.028), (0.118, 0.008), (0.112, 0.044),
        (0.088, 0.072), (0.038, 0.084), (0.004, 0.086),
    ]
    lathe('waiter_crown', prof, (0, 0, 0), T_INDIGO, seg=18, scale_xy=(0.94, 1.07), flutes=4, amp=0.014)
    lathe_ring('waiter_wrap', [(0.110, -0.034), (0.124, -0.028), (0.122, 0.014), (0.108, 0.012)], (0, 0, 0), T_BROCADE, seg=18, scale_xy=(0.95, 1.07), pleats=6, amp=0.012)
    # Side bow knot & hanging tails
    cbox('waiter_knot', (0.032, 0.028, 0.028), (0.114, 0.035, -0.012), T_BROCADE, bevel=0.007, rot=(0.0, 0.2, 0.35))
    cbox('waiter_tail_1', (0.018, 0.008, 0.105), (0.126, 0.055, -0.062), T_BROCADE, bevel=0.003, rot=(-0.25, 0.25, 0.2))
    cbox('waiter_tail_2', (0.016, 0.008, 0.085), (0.116, 0.072, -0.052), T_INDIGO, bevel=0.003, rot=(-0.38, 0.15, -0.1))
    finish('npc_hat_waiter', 'Knotted cloth brow-cap with crimson wrap band and side tie tails.')


def build_hat_guard():
    """Bronze-and-lacquer garrison helmet (冑盔) with domed crown, visor lip, ear/neck guards & crimson crest plume."""
    prof = [
        (0.112, -0.016), (0.126, -0.010), (0.128, 0.032), (0.112, 0.078),
        (0.075, 0.112), (0.028, 0.128), (0.005, 0.132),
    ]
    lathe('guard_bowl', prof, (0, 0, 0), [T_BRONZE, T_SILVER, T_SILVER, T_BRONZE, T_BRONZE, T_BRASS], seg=20, scale_xy=(0.94, 1.07))
    lathe_ring('guard_rim', [(0.118, -0.018), (0.134, -0.012), (0.132, 0.012), (0.116, 0.010)], (0, 0, 0), T_BRONZE, seg=20, scale_xy=(0.94, 1.07))
    # Front peak visor & curved cheek/neck skirt plates
    cbox('guard_visor', (0.145, 0.058, 0.014), (0.0, -0.116, -0.010), T_BRASS, bevel=0.005, rot=(0.24, 0.0, 0.0))
    for s in (-1, 1):
        cbox(f'guard_cheek_{s}', (0.016, 0.095, 0.105), (s * 0.124, 0.005, -0.056), T_BRONZE, bevel=0.005, rot=(0.0, s * 0.12, 0.0))
    cbox('guard_neckplate', (0.185, 0.022, 0.115), (0.0, 0.118, -0.058), T_LEATHER, bevel=0.006, rot=(-0.18, 0.0, 0.0))
    # Finial spike socket & arched crimson horsehair plume
    lathe('guard_socket', [(0.024, 0.126), (0.026, 0.146), (0.012, 0.168), (0.004, 0.172)], (0, 0, 0), T_BRASS, seg=12)
    tube('guard_plume', [(0.0, 0.0, 0.165), (0.0, 0.045, 0.210), (0.0, 0.118, 0.185), (0.0, 0.168, 0.088), (0.0, 0.180, -0.015)],
         [0.016, 0.026, 0.032, 0.024, 0.012], T_BROCADE, seg=8)
    finish('npc_hat_guard', 'Bronze-rimmed garrison helmet with front visor, cheek/neck plates, brass finial & crimson plume.')


def build_hat_daoist():
    """Carved lotus Daoist crown (混元冠) with scalloped petals, transverse jade pin & topknot."""
    lathe_ring('dao_base', [(0.055, -0.010), (0.072, -0.004), (0.078, 0.045), (0.068, 0.098), (0.052, 0.104), (0.048, 0.012)],
               (0, 0, 0), [T_DARK_SILK, T_BRASS, T_DARK_SILK, T_DARK_SILK, T_BRASS, T_DARK_SILK], seg=16, pleats=8, amp=0.09)
    lathe('dao_bun', [(0.044, 0.015), (0.048, 0.068), (0.036, 0.096), (0.005, 0.106)], (0, 0, 0), T_DARK_HAIR, seg=14)
    # Transverse carved jade crown pin (left-right along X)
    tube('dao_pin', [(-0.125, 0.0, 0.042), (0.0, 0.0, 0.044), (0.125, 0.0, 0.042)], [0.006, 0.008, 0.006], T_JADE, seg=8)
    lathe('dao_pin_l', [(0.016, 0.0), (0.018, 0.014), (0.005, 0.024)], (-0.125, 0.0, 0.042), T_BRASS, seg=10, rot=(0, -math.pi / 2, 0))
    lathe('dao_pin_r', [(0.016, 0.0), (0.018, 0.014), (0.005, 0.024)], (0.125, 0.0, 0.042), T_BRASS, seg=10, rot=(0, math.pi / 2, 0))
    cbox('dao_front_jade', (0.034, 0.014, 0.042), (0.0, -0.078, 0.045), T_JADE, bevel=0.004)
    finish('npc_hat_daoist', 'Lotus-fluted Daoist crown with transverse brass-capped jade hairpin and front jade crest.')


def build_hat_official():
    """Winged black gauze yamen official hat (烏紗帽) with stepped two-tier crown & symmetrical curved wing-fins."""
    cbox('off_front_cap', (0.186, 0.198, 0.056), (0.0, 0.002, 0.016), T_DARK_SILK, bevel=0.014)
    cbox('off_rear_tier', (0.168, 0.118, 0.095), (0.0, 0.044, 0.068), T_DARK_SILK, bevel=0.016)
    lathe_ring('off_band', [(0.106, -0.012), (0.114, -0.010), (0.112, 0.012), (0.104, 0.010)], (0, 0, 0), T_BRASS, seg=18, scale_xy=(0.94, 1.06))
    cbox('off_crest', (0.036, 0.014, 0.038), (0.0, -0.102, 0.022), T_BRASS, bevel=0.004)
    # Winged side fins (雙翅) curving slightly forward & outward
    fin = [(-0.015, -0.028), (0.165, -0.022), (0.215, -0.006), (0.205, 0.024), (0.145, 0.032), (-0.015, 0.024)]
    for s in (-1, 1):
        pts = [(s * (0.088 + x), 0.048, 0.022 + z) for x, z in fin]
        outline_xz = [(p[0], p[2]) for p in pts]
        panel_extrude(f'off_wing_{s}', outline_xz, 0.008, 0.048, T_DARK_SILK, bevel=0.002)
        cbox(f'off_wing_rib_{s}', (0.185, 0.012, 0.009), (s * 0.180, 0.048, 0.022), T_BRASS, bevel=0.003)
    finish('npc_hat_official', 'Two-tier black silk yamen official cap with brass band, crest badge and twin curved side wings.')


def build_hair_jadebun():
    """High classical double-loop chignon (墮馬/雙環髻) with gold comb, carved jade pin & pearl tassel drop."""
    lathe('hbun_center', [(0.046, -0.010), (0.064, 0.028), (0.048, 0.068), (0.010, 0.082)], (0, 0.015, 0), T_DARK_HAIR, seg=14, flutes=7, amp=0.05)
    for s in (-1, 1):
        lathe(f'hbun_loop_{s}', [(0.032, -0.008), (0.048, 0.032), (0.036, 0.072), (0.008, 0.088)], (s * 0.064, 0.022, 0.010), T_DARK_HAIR, seg=12, rot=(0.0, s * 0.35, 0.0))
    # Gold arched hair comb in front of bun + carved jade pin & hanging pearl tassel
    cbox('hbun_comb', (0.078, 0.014, 0.026), (0.0, -0.048, 0.030), T_BRASS, bevel=0.004, rot=(0.25, 0.0, 0.0))
    tube('hbun_pin', [(-0.135, 0.015, 0.040), (0.135, 0.015, 0.040)], [0.0055, 0.005], T_JADE, seg=8)
    lathe('hbun_pin_head', [(0.016, 0), (0.018, 0.012), (0.005, 0.022)], (-0.136, 0.015, 0.040), T_BRASS, seg=10, rot=(0, -math.pi / 2, 0))
    tube('hbun_drop_cord', [(0.132, 0.015, 0.038), (0.138, 0.018, -0.032)], [0.0035, 0.0035], T_BROCADE, seg=5)
    lathe('hbun_drop_bead', [(0.012, -0.012), (0.014, 0.0), (0.012, 0.012), (0.002, 0.016)], (0.138, 0.018, -0.042), T_JADE, seg=10)
    finish('npc_hair_jadebun', 'Sculpted classical double-loop chignon with arched gold comb, jade hairpin and hanging jade charm.')


def build_hair_ribbon():
    """High martial/hero topknot wrapped in brocade silk collar with twin trailing ribbons."""
    lathe('hrib_knot', [(0.038, -0.006), (0.054, 0.042), (0.042, 0.088), (0.010, 0.105)], (0, 0.020, 0), T_DARK_HAIR, seg=14, flutes=6, amp=0.04)
    lathe_ring('hrib_collar', [(0.040, 0.004), (0.056, 0.006), (0.054, 0.034), (0.038, 0.032)], (0, 0.020, 0), T_BROCADE, seg=14)
    lathe('hrib_ring', [(0.046, 0.032), (0.056, 0.036), (0.044, 0.042)], (0, 0.020, 0), T_SILVER, seg=14)
    for s in (-1, 1):
        cbox(f'hrib_tail_{s}', (0.024, 0.008, 0.195), (s * 0.026, 0.082, -0.055), T_BROCADE, bevel=0.003, rot=(-0.28, s * 0.18, 0.0))
    finish('npc_hair_ribbon', 'High topknot with silver hair-ring, brocade ribbon wrap and twin streaming cloth tails.')


# ============================================================================
#  FACIAL & SHOULDER ACCENTS (4)
# ============================================================================

def build_beard_long():
    """Layered flowing elder long beard + swept mustache wings; origin at upper-lip/chin seat."""
    # Swept curved mustache (left/right drooping wings)
    for s in (-1, 1):
        tube(f'beardl_m_{s}',
             [(0.0, -0.004, 0.024), (s * 0.032, -0.008, 0.018), (s * 0.056, 0.005, -0.008), (s * 0.064, 0.018, -0.044)],
             [0.012, 0.014, 0.010, 0.005], T_WHITE_HAIR, seg=6)
    # Central layered locks cascading smoothly down chin
    locks = [
        (0.000, -0.006, -0.190, 0.022, 0.006),
        (-0.022, -0.002, -0.152, 0.016, 0.005),
        (0.022, -0.002, -0.152, 0.016, 0.005),
        (-0.038, 0.006, -0.112, 0.012, 0.004),
        (0.038, 0.006, -0.112, 0.012, 0.004),
    ]
    for i, (ox, oy, oz, r0, r1) in enumerate(locks):
        tube(f'beardl_c_{i}',
             [(ox, oy + 0.006, 0.0), (ox * 1.05, oy - 0.014, oz * 0.38), (ox * 0.92, oy - 0.018, oz * 0.72), (ox * 0.70, oy - 0.010, oz)],
             [r0, r0 * 0.95, r0 * 0.65, r1], T_WHITE_HAIR, seg=6)
    finish('npc_beard_long', 'Multi-strand elder white beard and swept mustache anchored cleanly at chin.')


def build_beard_goatee():
    """Trimmed charcoal scholar/merchant mustache and pointed chin goatee."""
    for s in (-1, 1):
        tube(f'beardg_m_{s}',
             [(0.0, -0.004, 0.022), (s * 0.026, -0.006, 0.018), (s * 0.050, 0.004, 0.002)],
             [0.010, 0.011, 0.005], T_DARK_HAIR, seg=6)
    for i, ox in enumerate((0.0, -0.016, 0.016)):
        len_z = -0.088 if i == 0 else -0.064
        tube(f'beardg_c_{i}',
             [(ox, 0.004, -0.002), (ox * 0.85, -0.012, len_z * 0.5), (ox * 0.35, -0.008, len_z)],
             [0.016 if i == 0 else 0.010, 0.012 if i == 0 else 0.008, 0.004], T_DARK_HAIR, seg=6)
    finish('npc_beard_goatee', 'Trimmed dark scholar mustache and pointed chin goatee.')


def build_shawl_collar():
    """Tailored silk cloud-collar stole (雲肩/披肩) hugging shoulder curve & draping vertically down chest/back."""
    # Stand-up gold-piped neck collar hugging close without cutting chest
    lathe_ring('shawl_neck', [(0.084, -0.004), (0.102, -0.004), (0.100, 0.024), (0.082, 0.022)], (0, 0, 0), T_BRASS, seg=20, scale_xy=(0.94, 1.02))
    # Contoured downward shoulder drape (deep indigo silk & jade-gold edge, steep vertical fall past collarbone)
    prof = [
        (0.092, 0.012), (0.148, -0.022), (0.186, -0.085), (0.172, -0.178),
        (0.160, -0.178), (0.173, -0.088), (0.138, -0.032), (0.088, 0.000),
    ]
    lathe_ring('shawl_petals', prof, (0, 0.008, 0),
               [T_INDIGO, T_INDIGO, T_BRASS, T_JADE, T_INDIGO, T_INDIGO, T_INDIGO, T_INDIGO],
               seg=24, scale_xy=(1.12, 0.80), pleats=4, amp=0.07)
    # Sculpted twin silk shoulder/front sash ribbons hanging cleanly onto chest
    for sx in (-1, 1):
        cbox(f'shawl_front_{sx}', (0.044, 0.016, 0.165), (sx * 0.078, -0.128, -0.125), T_INDIGO, bevel=0.006, rot=(0.12, 0.0, sx * 0.08))
        cbox(f'shawl_trim_{sx}', (0.048, 0.014, 0.020), (sx * 0.078, -0.136, -0.202), T_BRASS, bevel=0.004, rot=(0.12, 0.0, sx * 0.08))
    finish('npc_shawl_collar', 'Tailored indigo cloud-collar stole with gold trim and front brocade drapes hugging the shoulders.')


def build_cloak_straw():
    """Steeply draped bamboo-straw back rain cape (簑衣) biased smoothly over shoulders & upper back."""
    lathe_ring('cloak_collar', [(0.088, -0.004), (0.108, -0.004), (0.105, 0.024), (0.085, 0.022)], (0, 0, 0), T_INDIGO, seg=20, scale_xy=(0.95, 1.02))
    for idx, (r0, r1, r2, z0, z1, z2, off_y) in enumerate([
        (0.095, 0.175, 0.195, 0.005, -0.068, -0.165, 0.040),
        (0.130, 0.195, 0.210, -0.072, -0.165, -0.285, 0.056),
    ]):
        prof = [(r0, z0), (r1, z1), (r2, z2), (r2 - 0.014, z2 - 0.004), (r1 - 0.014, z1 - 0.006), (r0 - 0.012, z0 - 0.008)]
        lathe_ring(f'cloak_tier_{idx}', prof, (0.0, off_y, 0.0), T_STRAW if idx == 0 else T_HEMP,
                   seg=22, scale_xy=(1.08, 0.82), pleats=11, amp=0.035)
    finish('npc_cloak_straw', 'Two-tier layered woven bamboo-straw shoulder rain mantle with indigo collar tie.')


# ============================================================================
#  BACK GEAR (5) — origin at back Spine02 contact (0,0,0), extends to Blender +Y = glTF -Z
# ============================================================================

def build_back_basket():
    """Woven bamboo back-basket (背簍) filled with bundled cloth & herbs + dual shoulder straps."""
    # Main tapered woven basket shifted into Blender +Y (+0.14 m -> glTF -0.14 m back)
    by = 0.145
    prof = [
        (0.092, -0.22), (0.112, -0.15), (0.132, -0.04), (0.148, 0.08),
        (0.156, 0.10), (0.142, 0.10), (0.130, 0.06), (0.115, -0.04),
        (0.095, -0.15), (0.004, -0.19),
    ]
    lathe('bak_body', prof, (0.0, by, 0.0), [T_HEMP, T_STRAW, T_HEMP, T_ROSEWOOD, T_ROSEWOOD, T_HEMP, T_HEMP, T_HEMP, T_HEMP],
          seg=16, scale_xy=(1.06, 0.82), flutes=8, amp=0.03)
    lathe_ring('bak_rim', [(0.138, 0.088), (0.162, 0.088), (0.160, 0.114), (0.136, 0.114)], (0.0, by, 0.0), T_ROSEWOOD, seg=16, scale_xy=(1.06, 0.82))
    # Rolled travel cloth & herb bundles poking cleanly out of basket top
    cbox('bak_roll', (0.20, 0.075, 0.075), (0.0, by, 0.135), T_INDIGO, bevel=0.022, rot=(0.0, 0.12, 0.0))
    for i, (ox, oz, rot) in enumerate([(-0.055, 0.165, -0.22), (0.055, 0.175, 0.24)]):
        tube(f'bak_herb_{i}', [(ox, by, 0.04), (ox * 1.4, by + 0.02, oz)], [0.022, 0.032], T_JADE, seg=6)
    # Shoulder harness straps hugging forward
    for s in (-1, 1):
        tube(f'bak_strap_{s}', [(s * 0.095, by - 0.10, 0.05), (s * 0.125, -0.02, 0.11), (s * 0.115, -0.04, -0.02), (s * 0.085, by - 0.09, -0.14)], 0.011, T_LEATHER, seg=5)
    finish('npc_back_basket', 'Woven bamboo back-basket with wooden rim, rolled indigo bundle, herb sprigs and leather straps.')


def build_back_scrolls():
    """Carved scholar bamboo-and-rosewood scroll-case (書箱) with tied scroll ends & brass clasp."""
    by = 0.115
    cbox('scr_frame', (0.24, 0.15, 0.34), (0.0, by, 0.0), T_ROSEWOOD, bevel=0.014)
    cbox('scr_canopy', (0.27, 0.18, 0.042), (0.0, by, 0.175), T_ROSEWOOD, bevel=0.008)
    cbox('scr_foot', (0.255, 0.165, 0.035), (0.0, by, -0.172), T_BRONZE, bevel=0.006)
    cbox('scr_clasp', (0.045, 0.024, 0.095), (0.0, by + 0.078, 0.02), T_BRASS, bevel=0.004)
    for k in (-1, 0, 1):
        cbox(f'scr_rib_{k}', (0.244, 0.154, 0.014), (0.0, by, k * 0.08), T_HEMP, bevel=0.003)
    # Two rolled calligraphy scrolls resting across top shelf
    for i, (ox, oz) in enumerate([(-0.045, 0.210), (0.045, 0.215)]):
        cbox(f'scr_roll_{i}', (0.044, 0.24, 0.044), (ox, by, oz), T_PAPER, bevel=0.012, rot=(0.0, 0.0, 0.45 if i else -0.45))
    for s in (-1, 1):
        tube(f'scr_strap_{s}', [(s * 0.095, by - 0.06, 0.12), (s * 0.115, 0.01, 0.13), (s * 0.095, by - 0.06, -0.13)], 0.010, T_LEATHER, seg=5)
    finish('npc_back_scrolls', 'Carved rosewood scholar backpack frame with brass clasp, paired paper scrolls & shoulder straps.')


def build_back_sword():
    """Diagonal scabbarded bronze-mounted jian sword worn cleanly behind torso."""
    cbox('sw_scab', (0.046, 0.024, 0.68), (-0.01, 0.105, -0.02), T_ROSEWOOD, bevel=0.006, rot=(0.0, -0.54, 0.0))
    dx, dz = -0.514, 0.858
    gx, gz = -0.01 + dx * 0.35, -0.02 + dz * 0.35
    cbox('sw_guard', (0.145, 0.032, 0.032), (gx, 0.105, gz), T_BRASS, bevel=0.006, rot=(0.0, -0.54, 0.0))
    cbox('sw_grip', (0.028, 0.028, 0.18), (-0.01 + dx * 0.45, 0.105, -0.02 + dz * 0.45), T_INDIGO, bevel=0.006, rot=(0.0, -0.54, 0.0))
    lathe('sw_pommel', [(0.020, -0.016), (0.024, 0.0), (0.018, 0.016), (0.004, 0.020)],
          (-0.01 + dx * 0.55, 0.105, -0.02 + dz * 0.55), T_BRASS, seg=10, rot=(0.0, -0.54, 0.0))
    cbox('sw_chape', (0.048, 0.028, 0.075), (-0.01 - dx * 0.35, 0.105, -0.02 - dz * 0.35), T_BRONZE, bevel=0.006, rot=(0.0, -0.54, 0.0))
    tube('sw_tassel', [(-0.01 + dx * 0.55, 0.105, -0.02 + dz * 0.55), (-0.01 + dx * 0.58, 0.118, -0.02 + dz * 0.55 - 0.11)], [0.008, 0.016], T_BROCADE, seg=6)
    tube('sw_strap', [(0.05, 0.095, 0.08), (0.01, 0.095, 0.02), (-0.03, 0.095, -0.05)], 0.012, T_LEATHER, seg=5)
    finish('npc_back_sword', 'Lacquered rosewood jian scabbard with bronze fittings, crimson pommel tassel and sling collar.')


def build_back_gourd():
    """Polished amber lacquer double-bulb wine/elixir gourd (酒葫蘆) with red waist cord & jade tag."""
    by = 0.135
    prof = [
        (0.004, -0.18), (0.072, -0.16), (0.115, -0.10), (0.112, -0.03),
        (0.056, 0.025), (0.084, 0.078), (0.072, 0.132), (0.024, 0.162), (0.004, 0.165),
    ]
    lathe('grd_body', prof, (0.04, by, 0.0), T_GOURD, seg=18, rot=(0.0, 0.28, 0.0))
    lathe_ring('grd_cord', [(0.052, 0.014), (0.068, 0.016), (0.066, 0.036), (0.050, 0.034)], (0.04, by, 0.0), T_BROCADE, seg=14, rot=(0.0, 0.28, 0.0))
    lathe('grd_cork', [(0.020, 0.158), (0.028, 0.185), (0.018, 0.195), (0.004, 0.196)], (-0.005, by, 0.0), T_ROSEWOOD, seg=10, rot=(0.0, 0.28, 0.0))
    cbox('grd_jade_tag', (0.026, 0.010, 0.044), (0.095, by + 0.02, -0.01), T_JADE, bevel=0.003)
    tube('grd_strap', [(0.04, by - 0.03, 0.03), (0.02, by - 0.07, 0.06), (-0.04, by - 0.07, -0.04)], 0.010, T_BROCADE, seg=5)
    finish('npc_back_gourd', 'Lacquered double-bulb travel gourd with wooden stopper, crimson cord, jade charm & sling.')


def build_back_umbrella():
    """Folded oiled-paper bamboo scholar umbrella (油紙傘) slung diagonally across back."""
    dx, dz = 0.45, 0.89
    lathe('umb_canopy', [(0.046, -0.28), (0.044, -0.04), (0.036, 0.16), (0.018, 0.30), (0.004, 0.34)],
          (0.0, 0.105, 0.02), T_PAPER, seg=14, rot=(0.0, 0.47, 0.0), flutes=7, amp=0.06)
    lathe_ring('umb_collar', [(0.038, -0.27), (0.050, -0.27), (0.050, -0.24), (0.038, -0.24)],
               (0.0, 0.105, 0.02), T_BROCADE, seg=12, rot=(0.0, 0.47, 0.0))
    tube('umb_shaft', [(-dx * 0.46, 0.105, 0.02 - dz * 0.46), (dx * 0.36, 0.105, 0.02 + dz * 0.36)], [0.010, 0.009], T_ROSEWOOD, seg=8)
    tube('umb_strap', [(-0.04, 0.095, -0.06), (0.0, 0.095, 0.02), (0.04, 0.095, 0.10)], 0.010, T_LEATHER, seg=5)
    finish('npc_back_umbrella', 'Pleated folded oiled-paper umbrella with crimson binding band and rosewood handle.')


# ============================================================================
#  HAND PROPS (5) — origin at palm grip (0,0,0), extends along +Z/+Y
# ============================================================================

def build_hand_fan():
    """Half-open pleated painted folding fan (摺扇) gripped at base rivet."""
    lathe('fan_rivet', [(0.012, -0.014), (0.014, 0.0), (0.012, 0.014)], (0, 0, 0), T_BRASS, seg=10, rot=(math.pi / 2, 0, 0))
    for i in range(9):
        a = -0.68 + (i / 8.0) * 1.36
        # Pleated rib radiating upward along Blender +Z / -Y
        cbox(f'fan_rib_{i}', (0.014, 0.006, 0.24), (math.sin(a) * 0.12, 0.0, math.cos(a) * 0.12),
             T_ROSEWOOD if i in (0, 8) else T_STRAW, bevel=0.002, rot=(0.0, a, 0.0))
    # Painted silk fan leaf spanning outer radius 0.11..0.23
    leaf_pts = []
    for i in range(13):
        a = -0.68 + (i / 12.0) * 1.36
        leaf_pts.append((math.sin(a) * 0.232, math.cos(a) * 0.232))
    for i in range(12, -1, -1):
        a = -0.68 + (i / 12.0) * 1.36
        leaf_pts.append((math.sin(a) * 0.115, math.cos(a) * 0.115))
    panel_extrude('fan_leaf', leaf_pts, 0.008, 0.0, T_PAPER, bevel=0.001)
    finish('npc_hand_fan', 'Half-open folding fan with rosewood outer guard-sticks, bamboo ribs and silk leaf.')


def build_hand_whisk():
    """Carved rosewood fly-whisk (拂塵) with brass ferrule & flowing white horsehair plume."""
    lathe('whk_grip', [(0.012, -0.10), (0.016, 0.0), (0.015, 0.12), (0.022, 0.16), (0.018, 0.18), (0.004, 0.185)], (0, 0, 0), T_ROSEWOOD, seg=10)
    lathe_ring('whk_ferrule', [(0.016, 0.14), (0.024, 0.145), (0.024, 0.185), (0.016, 0.185)], (0, 0, 0), T_BRASS, seg=12)
    # Multi-lock sweeping horsehair tail curving gracefully out from z=0.18 to 0.44
    for i, (ox, oy) in enumerate([(0.0, 0.0), (0.018, 0.014), (-0.018, 0.014), (0.0, -0.020)]):
        tube(f'whk_hair_{i}',
             [(ox * 0.3, oy * 0.3, 0.18), (ox * 1.1, oy * 1.1 - 0.025, 0.29), (ox * 1.5, oy * 1.5 - 0.065, 0.40), (ox * 1.2, oy * 1.2 - 0.095, 0.45)],
             [0.014, 0.020, 0.016, 0.005], T_WHITE_HAIR, seg=6)
    finish('npc_hand_whisk', 'Daoist carved rosewood fly-whisk with brass collar and flowing multi-strand white horsehair plume.')


def build_hand_lantern():
    """Wooden handle staff + dangling hexagonal glowing silk lantern (NpcGear_GlowSilk) — zero dynamic lights."""
    tube('lan_pole', [(0.0, 0.06, -0.04), (0.0, -0.08, 0.08), (0.0, -0.26, 0.22)], [0.009, 0.0085, 0.0075], T_ROSEWOOD, seg=8)
    tube('lan_cord', [(0.0, -0.26, 0.22), (0.0, -0.26, 0.14)], [0.0035, 0.0035], T_BROCADE, seg=5)
    ly = -0.26
    # Hexagonal glowing silk body + carved wood top/bottom caps + crimson tassel
    lathe('lan_glow', [(0.048, -0.05), (0.078, -0.01), (0.080, 0.06), (0.048, 0.10), (0.004, 0.102)], (0.0, ly, 0.02), T_GLOW, seg=6, smooth=False)
    lathe_ring('lan_topcap', [(0.018, 0.098), (0.058, 0.098), (0.054, 0.118), (0.012, 0.124)], (0.0, ly, 0.02), T_ROSEWOOD, seg=6, smooth=False)
    lathe_ring('lan_botcap', [(0.014, -0.072), (0.056, -0.064), (0.052, -0.048), (0.014, -0.052)], (0.0, ly, 0.02), T_ROSEWOOD, seg=6, smooth=False)
    tube('lan_tassel', [(0.0, ly, -0.05), (0.0, ly, -0.145)], [0.006, 0.016], T_BROCADE, seg=6)
    finish('npc_hand_lantern', 'Carved handle stick with suspended hexagonal warm silk hand-lantern & crimson tassel.')


def build_hand_abacus():
    """Hardwood-framed brass-bead merchant abacus (算盤) held near grip."""
    # Frame extends cleanly out from grip (x = 0..0.24, z = -0.02..0.15)
    cbox('ab_top', (0.24, 0.024, 0.018), (0.11, 0.0, 0.14), T_ROSEWOOD, bevel=0.004)
    cbox('ab_bot', (0.24, 0.024, 0.018), (0.11, 0.0, -0.02), T_ROSEWOOD, bevel=0.004)
    cbox('ab_mid', (0.23, 0.020, 0.014), (0.11, 0.0, 0.088), T_ROSEWOOD, bevel=0.003)
    cbox('ab_left', (0.020, 0.024, 0.175), (0.00, 0.0, 0.06), T_ROSEWOOD, bevel=0.004)
    cbox('ab_right', (0.020, 0.024, 0.175), (0.22, 0.0, 0.06), T_ROSEWOOD, bevel=0.004)
    # 7 vertical rods + brass counters beads
    for c in range(7):
        rx = 0.032 + c * 0.026
        tube(f'ab_rod_{c}', [(rx, 0.0, -0.015), (rx, 0.0, 0.135)], 0.0035, T_SILVER, seg=5)
        for rz in (0.112, 0.056 - (c % 2) * 0.022, 0.012):
            lathe(f'ab_bead_{c}_{int(rz*100)}', [(0.004, -0.008), (0.011, 0.0), (0.004, 0.008)], (rx, 0.0, rz), T_BRASS, seg=8)
    finish('npc_hand_abacus', 'Rosewood-framed 7-column merchant abacus with silver rods and brass counting beads.')


def build_hand_spear():
    """Garrison ceremonial halberd/spear (槍戟) with rosewood shaft, bronze collar, steel blade & red tassel."""
    tube('spr_shaft', [(0.0, 0.0, -0.58), (0.0, 0.0, 0.72)], [0.013, 0.012], T_ROSEWOOD, seg=8)
    lathe('spr_butt', [(0.014, -0.64), (0.016, -0.57), (0.004, -0.66)], (0, 0, 0), T_BRONZE, seg=8)
    lathe('spr_collar', [(0.015, 0.70), (0.024, 0.72), (0.022, 0.77), (0.012, 0.78)], (0, 0, 0), T_BRONZE, seg=10)
    # Double-edged steel spear tip + crescent side blade (halberd)
    blade = [(0.0, 1.06), (0.028, 0.88), (0.020, 0.77), (-0.020, 0.77), (-0.028, 0.88)]
    panel_extrude('spr_blade', blade, 0.010, 0.0, T_SILVER, bevel=0.002)
    crescent = [(0.020, 0.84), (0.095, 0.90), (0.105, 0.84), (0.068, 0.78), (0.018, 0.79)]
    panel_extrude('spr_crescent', crescent, 0.008, 0.0, T_SILVER, bevel=0.002)
    lathe('spr_tassel', [(0.008, 0.62), (0.028, 0.65), (0.020, 0.71), (0.012, 0.72)], (0, 0, 0), T_BROCADE, seg=10, flutes=5, amp=0.14)
    finish('npc_hand_spear', 'Garrison ceremonial crescent-halberd spear with rosewood shaft, bronze ferrule & crimson tassel.')


# ============================================================================
#  1024x1024 CYCLES PBR ATLAS BAKER (4x4), BVH CONTACT AO & DUAL MATERIALS
# ============================================================================

def bake_shared_atlas(reuse):
    paths = {k: WORK / ('npc-gear-atlas-' + k + '.png') for k in ('color', 'normal', 'orm')}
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
    me = bpy.data.meshes.new('BakeNpcGearSwatches')
    me.from_pydata(verts, [], faces)
    ob = bpy.data.objects.new('BakeNpcGearSwatches', me)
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
        img = bpy.data.images.new('npcgear_' + key, ATLAS_SIZE, ATLAS_SIZE, alpha=False)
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
        print(f'ATLAS_BAKED {ATLAS_SIZE}px {key}', flush=True)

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
    oi = bpy.data.images.new('npcgear_orm', ATLAS_SIZE, ATLAS_SIZE, alpha=False)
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
    for key, mat_name, is_glow in (('atlas', 'NpcGear_Atlas', False), ('glow', 'NpcGear_GlowSilk', True)):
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
        nm.inputs['Strength'].default_value = 0.30 if is_glow else 0.78
        nt.links.new(image_nodes['normal'].outputs['Color'], nm.inputs['Color'])
        nt.links.new(nm.outputs['Normal'], bs.inputs['Normal'])
        if is_glow:
            nt.links.new(image_nodes['color'].outputs['Color'], bs.inputs['Emission Color'])
            bs.inputs['Emission Strength'].default_value = 0.90
        mats[key] = m
    return mats['atlas'], mats['glow']


def contact_bake_and_bind(ob, mat_atlas, mat_glow):
    me = ob.data
    glow_slots = {i for i, m in enumerate(me.materials) if m and m.name == 'source_glow_silk'}
    glow_flags = [p.material_index in glow_slots for p in me.polygons]
    has_glow = any(glow_flags)
    verts = [v.co.copy() for v in me.vertices]
    tris = [list(p.vertices) for p in me.polygons]
    bvh = BVHTree.FromPolygons(verts, tris, all_triangles=True, epsilon=0.00002)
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
                sums[vi] += (1.0, 0.99, 0.96)
                counts[vi] += 1.0
            continue
        center = p.center.copy()
        n = p.normal.normalized() if p.normal.length > 1e-6 else Vector((0, 0, 1))
        ref = Vector((0.23, 0.47, 0.93)) if abs(n.z) < 0.9 else Vector((0.93, 0.23, 0.17))
        tangent = n.cross(ref).normalized()
        bitangent = n.cross(tangent).normalized()
        blocked = 0.0
        origin = center + n * 0.0008
        for dx, dy in dirs_2d:
            hit, _, _, dist = bvh.ray_cast(origin, (n + tangent * dx + bitangent * dy).normalized(), 0.055)
            if hit is not None:
                blocked += 0.85 * (1.0 - dist / 0.055)
        shade = round(max(0.72, min(1.0, 1.0 - min(0.24, (blocked / n_rays) * 0.35))) * 48.0) / 48.0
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
    return {'min': round(float(avg.min()), 4), 'max': round(float(avg.max()), 4), 'has_glow': has_glow}


def glb_audit(path):
    raw = Path(path).read_bytes()
    magic, version, length = struct.unpack_from('<III', raw)
    assert magic == 0x46546C67 and version == 2 and length == len(raw)
    jl, jt = struct.unpack_from('<II', raw, 12)
    doc = json.loads(raw[20:20 + jl])
    assert jt == 0x4E4F534A
    expected = {
        'npc_hat_conical', 'npc_hat_veiled', 'npc_hat_scholar', 'npc_hat_merchant', 'npc_hat_waiter',
        'npc_hat_guard', 'npc_hat_daoist', 'npc_hat_official', 'npc_hair_jadebun', 'npc_hair_ribbon',
        'npc_beard_long', 'npc_beard_goatee', 'npc_shawl_collar', 'npc_cloak_straw',
        'npc_back_basket', 'npc_back_scrolls', 'npc_back_sword', 'npc_back_gourd', 'npc_back_umbrella',
        'npc_hand_fan', 'npc_hand_whisk', 'npc_hand_lantern', 'npc_hand_abacus', 'npc_hand_spear',
    }
    nodes = []
    for n in doc.get('nodes', []):
        if 'mesh' not in n:
            continue
        mesh = doc['meshes'][n['mesh']]
        tris = sum(doc['accessors'][p['indices']]['count'] // 3 for p in mesh['primitives'])
        mins = [1e9, 1e9, 1e9]
        maxs = [-1e9, -1e9, -1e9]
        mat_names = []
        for p in mesh['primitives']:
            pos = doc['accessors'][p['attributes']['POSITION']]
            assert {'NORMAL', 'TEXCOORD_0', 'COLOR_0'} <= set(p['attributes']), (n['name'], p['attributes'])
            for k in range(3):
                mins[k] = min(mins[k], pos['min'][k])
                maxs[k] = max(maxs[k], pos['max'][k])
            mat_names.append(doc['materials'][p['material']]['name'])
        nodes.append({'name': n['name'], 'triangles': tris, 'materials': mat_names,
                      'dims_whd': [round(b - a, 4) for a, b in zip(mins, maxs)]})
    actual = {n['name'] for n in nodes}
    assert actual == expected and len(nodes) == 24, (expected - actual, actual - expected)
    mat_names_all = {m['name'] for m in doc['materials']}
    assert mat_names_all <= {'NpcGear_Atlas', 'NpcGear_GlowSilk'}, mat_names_all
    total_tris = sum(n['triangles'] for n in nodes)
    assert total_tris <= 18_000, f'Triangle budget exceeded: {total_tris}'
    assert len(raw) <= 500_000, f'Size budget exceeded: {len(raw)} bytes'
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
    raw_glb = WORK / 'npc-gear-raw.glb'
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

    compact_script = WORK / 'compact-npc-gear.mjs'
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
    packed = WORK / 'npc-gear-packed.glb'
    subprocess.run(['node', str(compact_script), str(REPO), str(raw_glb), str(packed)], check=True)
    audit = glb_audit(packed)
    os.replace(packed, OUT)
    return audit


def render_grid_sheet():
    """Render all 24 accessories arranged cleanly in a 6x4 sunlit showcase sheet for direct visual inspection."""
    for ob in ASSETS:
        ob.hide_render = False
    for idx, ob in enumerate(ASSETS):
        col, row = idx % 6, idx // 6
        ob.location = ((col - 2.5) * 0.82, 0.0, (1.5 - row) * 0.92 - (0.30 if ob.name == 'npc_hand_spear' else 0.0))

    if not SCENE.world:
        SCENE.world = bpy.data.worlds.new('ReviewWorld')
    bg = SCENE.world.node_tree.nodes.get('Background') if SCENE.world.node_tree else None
    if bg:
        bg.inputs['Color'].default_value = (0.16, 0.14, 0.18, 1.0)
        bg.inputs['Strength'].default_value = 0.75

    key = bpy.data.objects.new('KeySun', bpy.data.lights.new('KeySun', 'SUN'))
    key.data.energy = 3.2
    key.data.angle = 0.08
    key.rotation_euler = (0.85, 0.2, -0.55)
    SCENE.collection.objects.link(key)

    fill = bpy.data.objects.new('FillSun', bpy.data.lights.new('FillSun', 'SUN'))
    fill.data.energy = 1.1
    fill.rotation_euler = (1.1, -0.3, 2.4)
    SCENE.collection.objects.link(fill)

    cam_data = bpy.data.cameras.new('SheetCam')
    cam_data.type = 'ORTHO'
    cam_data.ortho_scale = 5.2
    cam = bpy.data.objects.new('SheetCam', cam_data)
    cam.location = (0.0, -4.0, 0.12)
    direction = Vector((0.0, 0.0, 0.0)) - cam.location
    cam.rotation_euler = direction.to_track_quat('-Z', 'Y').to_euler()
    SCENE.collection.objects.link(cam)
    SCENE.camera = cam

    SCENE.render.resolution_x = 1440
    SCENE.render.resolution_y = 960
    SCENE.render.image_settings.file_format = 'PNG'
    SCENE.cycles.samples = 16
    sheet_path = WORK / 'gear_sheet.png'
    SCENE.render.filepath = str(sheet_path)
    bpy.ops.render.render(write_still=True)
    for ob in ASSETS:
        ob.location = (0.0, 0.0, 0.0)
    print('RENDERED_GEAR_SHEET:', sheet_path, flush=True)


def main():
    start = time.time()
    builders = [
        build_hat_conical, build_hat_veiled, build_hat_scholar, build_hat_merchant, build_hat_waiter,
        build_hat_guard, build_hat_daoist, build_hat_official, build_hair_jadebun, build_hair_ribbon,
        build_beard_long, build_beard_goatee, build_shawl_collar, build_cloak_straw,
        build_back_basket, build_back_scrolls, build_back_sword, build_back_gourd, build_back_umbrella,
        build_hand_fan, build_hand_whisk, build_hand_lantern, build_hand_abacus, build_hand_spear,
    ]
    for fn in builders:
        fn()
        ob = ASSETS[-1]
        print(f'BUILT {ob.name}: {len(ob.data.polygons)} tris', flush=True)

    imgs = bake_shared_atlas(A.reuse_bake)
    mat_atlas, mat_glow = build_final_materials(imgs)
    for ob in ASSETS:
        contact_bake_and_bind(ob, mat_atlas, mat_glow)

    if not A.skip_export:
        audit = export_glb()
        audit['production_seconds'] = round(time.time() - start, 2)
        (WORK / 'npc-gear-audit.json').write_text(json.dumps(audit, indent=2), encoding='utf-8')
        print('NPC_GEAR_GLB_AUDIT:', json.dumps({k: v for k, v in audit.items() if k != 'assets'}), flush=True)

    if A.review:
        render_grid_sheet()

    print('NPC_GEAR_DONE', str(OUT), 'seconds', round(time.time() - start, 2), flush=True)


if __name__ == '__main__':
    try:
        main()
    except Exception:
        import traceback
        traceback.print_exc()
        sys.exit(1)
