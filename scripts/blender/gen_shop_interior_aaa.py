# -*- coding: utf-8 -*-
"""AAA Shop Interiors, Craft Workstations & Trade Goods Pack for Huyen Quan (Blender 5.3, meters, glTF +Z front).

Usage:
  "C:/Program Files/Blender Foundation/Blender 5.3/blender.exe" --background --factory-startup ^
    --python scripts/blender/gen_shop_interior_aaa.py -- --out public/models/shop-interior-aaa.glb --work output/shop-aaa-2026-11-27 --review

30 Named Meshes (<= 28,000 tris total, <= 0.70 MB GLB, <= 2 materials: ShopAAA_Atlas + ShopAAA_Glow, all grounded z_min = 0 -> y_min = 0):
  Counters & Displays (6):
    sh_counter_carved, sh_counter_lacquer, sh_counter_stone,
    sh_shelf_duobaoge, sh_shelf_apothecary, sh_display_pedestal
  Craft Workstations (12):
    sh_forge_hearth, sh_anvil_quench, sh_potter_wheel, sh_carpenter_bench,
    sh_herb_mortar, sh_tea_roaster, sh_silk_loom, sh_lantern_rack,
    sh_calligraphy_table, sh_incense_shrine, sh_bank_vault, sh_saddle_rack
  Trade Goods & Shop Props (12):
    sh_goods_tea_caddies, sh_goods_herb_jars, sh_goods_incense_bundle, sh_goods_wine_rack,
    sh_goods_pottery_set, sh_goods_scroll_barrel, sh_goods_jade_tray, sh_goods_weapon_stand,
    sh_goods_silk_bolts, sh_goods_flower_tier, sh_lantern_pendant, sh_banner_stand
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
from mathutils import Euler, Vector
from mathutils.bvhtree import BVHTree


def arguments():
    p = argparse.ArgumentParser()
    p.add_argument('--out', default='public/models/shop-interior-aaa.glb')
    p.add_argument('--work', default='output/shop-aaa-2026-11-27')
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


def configure_cycles_gpu():
    """Enable RTX 4070 OPTIX/CUDA for fast Cycles baking & rendering, graceful CPU fallback."""
    try:
        prefs = bpy.context.preferences.addons['cycles'].preferences
        for backend in ('OPTIX', 'CUDA'):
            try:
                prefs.compute_device_type = backend
                prefs.get_devices()
                gpus = [d for d in prefs.devices if d.type == backend]
                if gpus:
                    for d in prefs.devices:
                        d.use = (d.type == backend)
                    SCENE.cycles.device = 'GPU'
                    print(f'CYCLES_DEVICE: GPU ({backend}: {gpus[0].name})', flush=True)
                    return
            except Exception:
                continue
    except Exception:
        pass
    SCENE.cycles.device = 'CPU'
    SCENE.render.threads_mode = 'FIXED'
    SCENE.render.threads = min(14, os.cpu_count() or 4)
    print('CYCLES_DEVICE: CPU fallback', flush=True)


configure_cycles_gpu()
SCENE.cycles.samples = 8
SCENE.cycles.use_denoising = False

ATLAS_SIZE = 1024
GRID_COLS = 4
GRID_ROWS = 4
ATLAS_PAD = 8.0 / ATLAS_SIZE

# 4x4 = 16 seamless Cycles-baked PBR swatches (strictly ART_BIBLE §5 palette: no neon, no pure black)
SWATCHES = [
    ('rosewood',     '3c1f16', '683827', .40, .00, 'wood'),     # 0: carved Ming rosewood
    ('walnut',       '5b3c25', '875e3c', .54, .00, 'wood'),     # 1: aged timber / workbench / rack
    ('lacquer_red',  '7c1e18', 'a83228', .34, .04, 'lacquer'),  # 2: imperial vermilion lacquer
    ('bluestone',    '585550', '858077', .82, .00, 'stone'),    # 3: chiseled bluestone / hearth
    ('iron',         '2d3035', '565b63', .42, .86, 'brushed'),  # 4: forged iron anvil / bands / blades
    ('brass',        '9a7228', 'deb550', .28, .90, 'brushed'),  # 5: antique brass pulls / scale / censer
    ('celadon',      '5e8a7a', '98c4b2', .18, .02, 'glaze'),    # 6: celadon glazed stoneware / jade
    ('porcelain',    'cfc9bc', 'eee9de', .16, .00, 'glaze'),    # 7: white/ivory porcelain jars & bowls
    ('clay',         '7d5034', 'aa734e', .74, .00, 'stone'),    # 8: terracotta wine jars & wet clay
    ('silk_crimson', '8c2420', 'bf443a', .56, .02, 'silk'),     # 9: crimson silk bolts / banners / caps
    ('silk_teal',    '275461', '4a8291', .58, .02, 'silk'),     # 10: teal/indigo brocade fabric
    ('silk_gold',    'b88b32', 'e0ba60', .50, .08, 'silk'),     # 11: imperial gold brocade / trim
    ('paper',        'd6c8a6', 'efe6ce', .68, .00, 'cloth'),    # 12: Xuan scroll paper / herb wraps
    ('bamboo',       '8d7440', 'bfa564', .76, .00, 'weave'),    # 13: woven bamboo trays / ribs / tea baskets
    ('foliage',      '355e30', '5f914c', .78, .00, 'weave'),    # 14: dried herbs / bonsai / orchid leaves
    ('glow_amber',   'e8a43e', 'ffde96', .52, .00, 'silk'),     # 15: glowing lantern silk & hearth embers
]

T_ROSEWOOD = 0
T_WALNUT = 1
T_LACQUER = 2
T_STONE = 3
T_IRON = 4
T_BRASS = 5
T_CELADON = 6
T_PORCELAIN = 7
T_CLAY = 8
T_CRIMSON = 9
T_TEAL = 10
T_GOLD = 11
T_PAPER = 12
T_BAMBOO = 13
T_FOLIAGE = 14
T_GLOW = 15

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
        'wood': (3.4, 0.42), 'lacquer': (2.6, 0.48), 'stone': (1.7, 1.7),
        'weave': (2.8, 2.8), 'brushed': (3.6, 0.45), 'silk': (2.0, 2.0),
        'cloth': (2.2, 2.2), 'glaze': (1.3, 1.3),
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
    macro.inputs['Scale'].default_value = 3.2
    macro.inputs['Detail'].default_value = 5.0
    macro.inputs['Roughness'].default_value = 0.58
    nt.links.new(stretch.outputs['Vector'], macro.inputs['Vector'])
    nt.links.new(wscale.outputs[0], macro.inputs['W'])

    mid = nt.nodes.new('ShaderNodeTexNoise')
    mid.noise_dimensions = '4D'
    mid.inputs['Scale'].default_value = 15.0 if kind in ('weave', 'stone') else 11.0
    mid.inputs['Detail'].default_value = 6.0
    mid.inputs['Roughness'].default_value = 0.64
    nt.links.new(stretch.outputs['Vector'], mid.inputs['Vector'])
    nt.links.new(wscale.outputs[0], mid.inputs['W'])

    micro = nt.nodes.new('ShaderNodeTexNoise')
    micro.noise_dimensions = '4D'
    micro.inputs['Scale'].default_value = 28.0 if kind in ('weave', 'silk', 'cloth', 'stone') else 20.0
    micro.inputs['Detail'].default_value = 4.0
    micro.inputs['Roughness'].default_value = 0.55
    nt.links.new(stretch.outputs['Vector'], micro.inputs['Vector'])
    nt.links.new(wscale.outputs[0], micro.inputs['W'])

    albedo_fac = nt.nodes.new('ShaderNodeMixRGB')
    albedo_fac.blend_type = 'MIX'
    albedo_fac.inputs[0].default_value = 0.36
    nt.links.new(macro.outputs['Fac'], albedo_fac.inputs[1])
    nt.links.new(mid.outputs['Fac'], albedo_fac.inputs[2])

    albedo_fac2 = nt.nodes.new('ShaderNodeMixRGB')
    albedo_fac2.blend_type = 'MIX'
    albedo_fac2.inputs[0].default_value = 0.24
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
    rough_map.inputs['To Min'].default_value = max(0.08, rough - 0.08)
    rough_map.inputs['To Max'].default_value = min(0.98, rough + 0.08)
    nt.links.new(albedo_fac2.outputs['Color'], rough_map.inputs['Value'])
    nt.links.new(rough_map.outputs['Result'], bs.inputs['Roughness'])
    bs.inputs['Metallic'].default_value = metal

    height_mix = nt.nodes.new('ShaderNodeMixRGB')
    height_mix.blend_type = 'MIX'
    height_mix.inputs[0].default_value = 0.44
    nt.links.new(mid.outputs['Fac'], height_mix.inputs[1])
    nt.links.new(micro.outputs['Fac'], height_mix.inputs[2])

    bump = nt.nodes.new('ShaderNodeBump')
    bump.inputs['Strength'].default_value = 0.48 if kind in ('weave', 'stone') else 0.30
    bump.inputs['Distance'].default_value = 0.010
    nt.links.new(height_mix.outputs['Color'], bump.inputs['Height'])
    nt.links.new(bump.outputs['Normal'], bs.inputs['Normal'])

    ao_map = nt.nodes.new('ShaderNodeMapRange')
    ao_map.name = 'MicroAO'
    ao_map.inputs['From Min'].default_value = 0.15
    ao_map.inputs['From Max'].default_value = 0.85
    ao_map.inputs['To Min'].default_value = 0.84 if kind in ('weave', 'stone') else 0.91
    ao_map.inputs['To Max'].default_value = 1.00
    nt.links.new(height_mix.outputs['Color'], ao_map.inputs['Value'])

    m.diffuse_color = (*linear(c1), 1.0)
    return m


SOURCE_MATS = [source_material(s) for s in SWATCHES]


def tile_bounds(index):
    col, row = index % GRID_COLS, index // GRID_COLS
    w, h = 1.0 / GRID_COLS, 1.0 / GRID_ROWS
    return col * w + ATLAS_PAD, row * h + ATLAS_PAD, w - 2.0 * ATLAS_PAD, h - 2.0 * ATLAS_PAD


def assign_tile_uv(ob, tile, smooth=False, scale_m=0.55):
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
            u = 0.5 + (co.x - center.x) / 0.40
            v = 0.5 + (co.y - center.y) / 0.40
            uv.data[li].uv = (u0_c + max(0.0, min(1.0, u)) * uw_c, v0_c + max(0.0, min(1.0, v)) * vh_c)
    return ob


def recalculate_normals(me, require_closed=False):
    bm = bmesh.new()
    try:
        bm.from_mesh(me)
        bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
        if require_closed:
            vol = bm.calc_volume(signed=True)
            if vol < 0:
                bmesh.ops.reverse_faces(bm, faces=list(bm.faces))
        bm.to_mesh(me)
    finally:
        bm.free()
    me.update()


def mesh_ob(name, verts, faces, tile, smooth=False, *, closed=False, skip_uv=False, scale_m=0.55):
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


def cbox(name, dims, loc, tile, bevel=0.010, axis=None, rot=None):
    """Bevelled watertight box (all edges chamfered so light catches edges cleanly)."""
    dims, loc = list(dims), Vector(loc)
    axis = max(range(3), key=lambda k: dims[k]) if axis is None else axis
    cross = [k for k in range(3) if k != axis]
    w, d, length = dims[cross[0]], dims[cross[1]], dims[axis]
    b = min(bevel, w * 0.22, d * 0.22, length * 0.22)
    hw, hd = w / 2.0, d / 2.0
    if b >= 0.002:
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
    return mesh_ob(name, verts, faces, tile, smooth=False, closed=True)


def lathe(name, profile, center, tile, seg=12, rot=(0.0, 0.0, 0.0), scale_xy=(1.0, 1.0), flutes=0, amp=0.0, smooth=True):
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
    # Triangulate cleanly for deterministic triangle budget
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bmesh.ops.triangulate(bm, faces=list(bm.faces))
    bm.to_mesh(ob.data)
    bm.free()
    # Center XY on footprint and ground z_min = 0.000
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
#  A. COUNTERS & DISPLAY CABINETS (6)
# ============================================================================
def _build_counter_base(body_tile, trim_tile, top_tile, metal_tile, fluted=False, stone_top=False):
    W, D, H = 2.40, 0.78, 1.04
    # Stepped plinth base
    cbox('plinth', (W + 0.04, D + 0.04, 0.10), (0, 0, 0.05), trim_tile, 0.012)
    # Recessed main carcass (open rear shelf cavity via front + 2 sides + divider)
    cbox('front_wall', (W - 0.06, 0.08, H - 0.16), (0, -D / 2 + 0.06, 0.10 + (H - 0.16) / 2), body_tile, 0.008)
    for sx in (-1, 1):
        cbox('side', (0.08, D - 0.06, H - 0.16), (sx * (W / 2 - 0.05), 0, 0.10 + (H - 0.16) / 2), body_tile, 0.008)
    cbox('mid_shelf', (W - 0.18, D - 0.14, 0.04), (0, 0.03, 0.52), trim_tile, 0.005)
    # Beveled counter top with carved waist rail
    cbox('waist', (W + 0.05, D + 0.05, 0.06), (0, 0, H - 0.11), trim_tile, 0.010)
    cbox('top', (W + 0.14, D + 0.14, 0.075), (0, 0, H - 0.038), top_tile, 0.016 if not stone_top else 0.010)
    # Front decorative recessed panels (3 bays) + corner posts + brass brackets
    for sx in (-1.14, -0.38, 0.38, 1.14):
        cbox('stile', (0.09, 0.05, H - 0.22), (sx, -D / 2 + 0.01, 0.52), trim_tile, 0.008)
        if fluted:
            cbox('flute', (0.04, 0.03, H - 0.30), (sx, -D / 2 - 0.015, 0.52), metal_tile, 0.005)
    for bx in (-0.76, 0.0, 0.76):
        cbox('panel_top', (0.64, 0.03, 0.05), (bx, -D / 2 + 0.01, 0.84), trim_tile, 0.005)
        cbox('panel_bot', (0.64, 0.03, 0.05), (bx, -D / 2 + 0.01, 0.20), trim_tile, 0.005)
        cbox('panel_in', (0.56, 0.025, 0.54), (bx, -D / 2 + 0.02, 0.52), top_tile if not stone_top else trim_tile, 0.006)
        cbox('boss', (0.14, 0.025, 0.08), (bx, -D / 2 - 0.005, 0.52), metal_tile, 0.005)
    for sx in (-1, 1):
        cbox('corner_b', (0.10, 0.10, 0.05), (sx * (W / 2 - 0.02), -D / 2 + 0.02, H - 0.08), metal_tile, 0.005)


def build_counter_carved():
    _build_counter_base(T_ROSEWOOD, T_WALNUT, T_ROSEWOOD, T_BRASS, fluted=False)
    # Ledger book & abacus accent on one end of counter
    cbox('ledger', (0.28, 0.34, 0.035), (0.82, 0.05, 1.058), T_PAPER, 0.004, rot=(0, 0, 0.12))
    cbox('ink_box', (0.14, 0.18, 0.03), (0.55, -0.06, 1.055), T_ROSEWOOD, 0.004)
    return finish_asset('sh_counter_carved')


def build_counter_lacquer():
    _build_counter_base(T_LACQUER, T_ROSEWOOD, T_LACQUER, T_GOLD, fluted=True)
    # Carved cloud-scroll end finials
    for sx in (-1, 1):
        cbox('scroll_cap', (0.06, 0.84, 0.09), (sx * 1.24, 0, 1.05), T_GOLD, 0.012)
    return finish_asset('sh_counter_lacquer')


def build_counter_stone():
    _build_counter_base(T_STONE, T_WALNUT, T_STONE, T_IRON, fluted=False, stone_top=True)
    for sx in (-1, 1):
        cbox('iron_strap', (0.06, 0.82, 0.04), (sx * 1.15, 0, 0.30), T_IRON, 0.004)
        cbox('iron_strap2', (0.06, 0.82, 0.04), (sx * 1.15, 0, 0.78), T_IRON, 0.004)
    return finish_asset('sh_counter_stone')


def build_shelf_duobaoge():
    """Đa Bảo Các (Bác Cổ Giá) stepped curio display cabinet with porcelain & jade pieces."""
    W, D, H = 2.20, 0.46, 2.42
    # Lower sideboard cabinet (0 .. 0.68 m)
    cbox('base_plinth', (W + 0.04, D + 0.04, 0.08), (0, 0, 0.04), T_ROSEWOOD, 0.010)
    cbox('cab_body', (W, D, 0.56), (0, 0, 0.36), T_ROSEWOOD, 0.010)
    cbox('cab_top', (W + 0.06, D + 0.06, 0.05), (0, 0, 0.66), T_WALNUT, 0.010)
    for dx in (-0.70, 0.0, 0.70):
        cbox('door', (0.62, 0.03, 0.46), (dx, -D / 2 - 0.008, 0.36), T_WALNUT, 0.006)
        cbox('pull', (0.06, 0.025, 0.06), (dx + (0.18 if dx < 0 else -0.18), -D / 2 - 0.024, 0.42), T_BRASS, 0.004)
    # Outer vertical posts + carved crown header
    for sx in (-1, 1):
        cbox('post', (0.075, D - 0.04, H - 0.68), (sx * (W / 2 - 0.04), 0, 0.68 + (H - 0.68) / 2), T_ROSEWOOD, 0.008)
    cbox('back_panel', (W - 0.14, 0.03, H - 0.72), (0, D / 2 - 0.04, 0.68 + (H - 0.72) / 2), T_WALNUT, 0.004)
    cbox('crown', (W + 0.12, D + 0.06, 0.09), (0, 0, H - 0.045), T_ROSEWOOD, 0.012)
    cbox('crown_trim', (W - 0.06, 0.04, 0.06), (0, -D / 2 + 0.02, H - 0.11), T_BRASS, 0.006)
    # Asymmetric stepped Đa Bảo Các shelves & vertical dividers
    shelves = [
        (-0.52, 1.12, 1.04), (0.56, 1.00, 1.24),
        (-0.46, 1.16, 1.62), (0.62, 0.88, 1.78),
        (0.0, 2.06, 2.12),
    ]
    for sx, sw, sz in shelves:
        cbox('shf', (sw, D - 0.08, 0.042), (sx, -0.01, sz), T_ROSEWOOD, 0.006)
    dividers = [
        (-0.02, 0.68, 1.62), (0.08, 1.24, 2.12), (-0.58, 1.62, 2.12), (0.54, 0.68, 1.24),
    ]
    for dx, z0, z1 in dividers:
        cbox('div', (0.042, D - 0.10, z1 - z0), (dx, -0.01, 0.5 * (z0 + z1)), T_ROSEWOOD, 0.005)
    # Curated display curios inside compartments (celadon vase, porcelain jar, jade bi, books)
    lathe('v1', [(0.055, 0), (0.095, 0.12), (0.085, 0.24), (0.042, 0.30), (0.055, 0.34)], (-0.68, -0.02, 0.685), T_CELADON, seg=10)
    lathe('v2', [(0.065, 0), (0.11, 0.11), (0.095, 0.22), (0.06, 0.27)], (0.72, -0.02, 1.265), T_PORCELAIN, seg=10)
    lathe('v3', [(0.05, 0), (0.08, 0.14), (0.038, 0.26), (0.048, 0.30)], (-0.28, -0.02, 1.645), T_CRIMSON, seg=10)
    lathe('bi', [(0.08, 0), (0.08, 0.025)], (0.34, -0.02, 1.35), T_CELADON, seg=10, rot=(math.pi / 2, 0, 0))
    cbox('bi_st', (0.12, 0.06, 0.04), (0.34, -0.02, 1.28), T_ROSEWOOD, 0.004)
    for k in range(3):
        cbox('bk', (0.24, 0.18, 0.045), (-0.74, -0.02, 1.67 + k * 0.048), T_TEAL if k % 2 else T_PAPER, 0.004)
    lathe('cen', [(0.06, 0), (0.095, 0.08), (0.085, 0.15), (0.07, 0.17)], (0.0, -0.02, 2.145), T_BRASS, seg=10)
    return finish_asset('sh_shelf_duobaoge')


def build_shelf_apothecary():
    """Tủ Bách Tử (Bách Thảo Quỹ) — 20-drawer herb cabinet with brass ring pulls & porcelain jars."""
    W, D, H = 2.20, 0.50, 2.34
    cbox('plinth', (W + 0.06, D + 0.06, 0.10), (0, 0, 0.05), T_ROSEWOOD, 0.010)
    cbox('body', (W, D, 1.72), (0, 0, 0.96), T_ROSEWOOD, 0.012)
    cbox('ledge', (W + 0.08, D + 0.08, 0.06), (0, 0, 1.85), T_WALNUT, 0.010)
    # Upper open jar gallery (1.88 .. 2.30 m)
    for sx in (-1, 1):
        cbox('up_post', (0.08, D - 0.08, 0.44), (sx * (W / 2 - 0.05), 0, 2.10), T_ROSEWOOD, 0.008)
    cbox('up_back', (W - 0.14, 0.04, 0.44), (0, D / 2 - 0.04, 2.10), T_WALNUT, 0.005)
    cbox('crown', (W + 0.12, D + 0.08, 0.08), (0, 0, H - 0.04), T_ROSEWOOD, 0.012)
    # 5 cols x 4 rows of recessed herb drawers with paper labels & brass pulls
    for r in range(4):
        z = 0.28 + r * 0.40
        for c in range(5):
            x = -0.84 + c * 0.42
            cbox('drw', (0.37, 0.04, 0.34), (x, -D / 2 - 0.006, z), T_WALNUT, 0.005)
            cbox('lbl', (0.14, 0.012, 0.10), (x, -D / 2 - 0.028, z + 0.06), T_PAPER, 0.002)
            cbox('ring', (0.06, 0.025, 0.045), (x, -D / 2 - 0.028, z - 0.06), T_BRASS, 0.003)
    # Top row of 5 porcelain medicine jars
    for c in range(5):
        x = -0.80 + c * 0.40
        t = T_PORCELAIN if c % 2 == 0 else T_CELADON
        lathe('mjar', [(0.07, 0), (0.11, 0.10), (0.105, 0.22), (0.075, 0.27), (0.085, 0.31)], (x, -0.02, 1.88), t, seg=10)
    return finish_asset('sh_shelf_apothecary')


def build_display_pedestal():
    """Ornate showcase pedestal for Trấn Điếm Chi Bảo centerpiece goods."""
    cbox('base', (0.94, 0.94, 0.10), (0, 0, 0.05), T_ROSEWOOD, 0.015)
    cbox('skirt', (0.82, 0.82, 0.56), (0, 0, 0.38), T_LACQUER, 0.014)
    for sx in (-1, 1):
        for sy in (-1, 1):
            cbox('col', (0.09, 0.09, 0.58), (sx * 0.39, sy * 0.39, 0.38), T_ROSEWOOD, 0.010)
            cbox('cap', (0.11, 0.11, 0.05), (sx * 0.39, sy * 0.39, 0.67), T_BRASS, 0.006)
    cbox('collar', (0.90, 0.90, 0.07), (0, 0, 0.70), T_ROSEWOOD, 0.014)
    cbox('pad', (0.76, 0.76, 0.035), (0, 0, 0.752), T_CRIMSON, 0.008)
    cbox('trim', (0.80, 0.80, 0.02), (0, 0, 0.742), T_GOLD, 0.004)
    return finish_asset('sh_display_pedestal')


# ============================================================================
#  B. TRADE CRAFT WORKSTATIONS (12)
# ============================================================================
def build_forge_hearth():
    """Blacksmith masonry hearth with glowing coal bed, chimney hood & iron grate."""
    cbox('hearth', (1.85, 1.12, 0.92), (0, 0, 0.46), T_STONE, 0.020)
    cbox('lip', (1.94, 1.18, 0.08), (0, 0, 0.94), T_STONE, 0.014)
    # Recessed coal bed glowing with embers + glowing iron sword blank & tongs
    cbox('coal_rim', (1.16, 0.74, 0.14), (0, -0.06, 1.01), T_IRON, 0.010)
    cbox('embers', (1.02, 0.62, 0.14), (0, -0.08, 1.06), T_GLOW, 0.022)
    cbox('ember_mound', (0.64, 0.42, 0.10), (0, -0.10, 1.13), T_GLOW, 0.020)
    for k in range(3):
        cbox('grate', (0.96, 0.026, 0.026), (0, -0.26 + k * 0.16, 1.13), T_IRON, 0.004)
    # Red-hot iron billet resting diagonally in coals with iron tongs sticking out
    cbox('hot_bar', (0.48, 0.055, 0.03), (0.06, -0.16, 1.18), T_GLOW, 0.006, rot=(0, 0, 0.25))
    tube('tongs', [(0.26, -0.22, 1.18), (0.58, -0.52, 1.02)], [0.015, 0.014], T_IRON, seg=6)
    # Back wall & stepped chimney hood
    cbox('back', (1.85, 0.28, 1.60), (0, 0.42, 1.72), T_STONE, 0.018)
    for sx in (-0.82, 0.82):
        cbox('pier', (0.22, 0.82, 0.78), (sx, 0.12, 1.34), T_STONE, 0.014)
    cbox('hood1', (1.86, 1.00, 0.28), (0, 0.04, 1.84), T_IRON, 0.018)
    cbox('hood2', (1.42, 0.78, 0.30), (0, 0.14, 2.12), T_IRON, 0.018)
    cbox('flue', (0.86, 0.56, 0.34), (0, 0.22, 2.42), T_STONE, 0.014)
    # Bellows side box & iron poker
    cbox('bellows', (0.45, 0.55, 0.36), (-0.72, -0.30, 0.42), T_WALNUT, 0.010)
    tube('nozzle', [(-0.50, -0.22, 0.52), (-0.28, -0.10, 0.92)], [0.045, 0.025], T_IRON, seg=6)
    return finish_asset('sh_forge_hearth')


def build_anvil_quench():
    """Horned iron anvil on strapped oak stump + timber quenching tub + hammer."""
    # Oak stump with iron hoops
    lathe('stump', [(0.26, 0), (0.24, 0.25), (0.25, 0.56)], (-0.22, 0, 0), T_WALNUT, seg=12)
    for hz in (0.14, 0.44):
        lathe('hoop', [(0.262, 0), (0.262, 0.045)], (-0.22, 0, hz), T_IRON, seg=12)
    # Forged iron anvil (base, waist, face, conical horn, heel)
    cbox('anv_base', (0.44, 0.26, 0.07), (-0.22, 0, 0.595), T_IRON, 0.010)
    cbox('anv_waist', (0.28, 0.18, 0.14), (-0.22, 0, 0.70), T_IRON, 0.010)
    cbox('anv_top', (0.50, 0.22, 0.11), (-0.22, 0, 0.825), T_IRON, 0.010)
    lathe('horn', [(0.08, 0), (0.05, 0.14), (0.015, 0.26)], (0.03, 0, 0.83), T_IRON, seg=8, rot=(0, math.pi / 2, 0))
    # Blacksmith hammer resting on anvil
    cbox('ham_h', (0.14, 0.065, 0.065), (-0.26, -0.02, 0.915), T_IRON, 0.008, rot=(0, 0, 0.35))
    tube('ham_s', [(-0.26, -0.02, 0.915), (-0.42, -0.24, 0.915)], [0.018, 0.016], T_WALNUT, seg=6)
    # Quenching barrel next to anvil
    lathe('tub', [(0.22, 0), (0.27, 0.52), (0.25, 0.56)], (0.42, 0.04, 0), T_WALNUT, seg=12)
    lathe('water', [(0.23, 0), (0.23, 0.02)], (0.42, 0.04, 0.48), T_TEAL, seg=12)
    for hz in (0.12, 0.38):
        lathe('thoop', [(0.272, 0), (0.272, 0.035)], (0.42, 0.04, hz), T_IRON, seg=12)
    return finish_asset('sh_anvil_quench')


def build_potter_wheel():
    """Kick-wheel pottery station with clay vessel being shaped & drying pots."""
    # Frame legs + top worktable
    for sx in (-0.54, 0.54):
        for sy in (-0.38, 0.38):
            cbox('leg', (0.07, 0.07, 0.72), (sx, sy, 0.36), T_WALNUT, 0.006)
    cbox('table', (1.26, 0.90, 0.06), (0, 0, 0.74), T_WALNUT, 0.010)
    cbox('rim', (1.28, 0.05, 0.10), (0, 0.43, 0.80), T_WALNUT, 0.006)
    # Flywheel + shaft + upper potter wheelhead
    lathe('fly', [(0.34, 0), (0.34, 0.06)], (-0.22, 0, 0.16), T_STONE, seg=14)
    lathe('shaft', [(0.035, 0), (0.035, 0.64)], (-0.22, 0, 0.16), T_IRON, seg=8)
    lathe('head', [(0.22, 0), (0.22, 0.04)], (-0.22, 0, 0.79), T_WALNUT, seg=14)
    # Wet clay amphora being thrown on wheel
    lathe('pot', [(0.08, 0), (0.13, 0.10), (0.11, 0.22), (0.07, 0.29), (0.09, 0.33)], (-0.22, 0, 0.83), T_CLAY, seg=12)
    # Side drying vessels & water bowl
    lathe('bowl_w', [(0.08, 0), (0.11, 0.08)], (0.36, -0.18, 0.77), T_CELADON, seg=10)
    lathe('dry1', [(0.06, 0), (0.10, 0.12), (0.06, 0.22)], (0.34, 0.18, 0.77), T_CLAY, seg=10)
    lathe('dry2', [(0.05, 0), (0.09, 0.09), (0.07, 0.16)], (0.50, 0.16, 0.77), T_PORCELAIN, seg=10)
    return finish_asset('sh_potter_wheel')


def build_carpenter_bench():
    """Joinery workbench with vise, stacked cedar boards, hand plane & tool rack."""
    W, D, H = 2.05, 0.78, 0.86
    for sx in (-0.86, 0.86):
        for sy in (-0.28, 0.28):
            cbox('leg', (0.10, 0.10, H - 0.08), (sx, sy, (H - 0.08) / 2), T_WALNUT, 0.008)
        cbox('stretcher', (0.08, 0.56, 0.08), (sx, 0, 0.24), T_WALNUT, 0.006)
    cbox('lower_sh', (1.72, 0.54, 0.04), (0, 0, 0.26), T_WALNUT, 0.006)
    cbox('top', (W, D, 0.09), (0, 0, H - 0.045), T_WALNUT, 0.010)
    # Front wooden vise jaw & screw handle
    cbox('vise', (0.44, 0.07, 0.18), (-0.62, -D / 2 - 0.04, H - 0.10), T_ROSEWOOD, 0.008)
    tube('vscrew', [(-0.62, -D / 2 - 0.12, H - 0.10), (-0.62, -D / 2 + 0.04, H - 0.10)], 0.022, T_IRON, seg=6)
    # Stacked timber planks on lower shelf & top
    for k in range(3):
        cbox('plank_lo', (1.58, 0.18, 0.045), (0.02, -0.10 + k * 0.14, 0.305 + (k % 2) * 0.048), T_BAMBOO if k % 2 else T_ROSEWOOD, 0.004)
    cbox('workpiece', (1.28, 0.22, 0.055), (-0.18, -0.04, H + 0.028), T_ROSEWOOD, 0.005, rot=(0, 0, 0.05))
    # Hand plane & mallet
    cbox('plane', (0.28, 0.08, 0.08), (0.58, -0.12, H + 0.04), T_ROSEWOOD, 0.006, rot=(0, 0, -0.3))
    cbox('blade', (0.02, 0.06, 0.12), (0.58, -0.12, H + 0.09), T_IRON, 0.002, rot=(0, 0.45, -0.3))
    cbox('mal_h', (0.14, 0.08, 0.08), (0.72, 0.14, H + 0.04), T_WALNUT, 0.006)
    tube('mal_s', [(0.72, 0.14, H + 0.04), (0.52, 0.24, H + 0.04)], 0.015, T_BAMBOO, seg=6)
    return finish_asset('sh_carpenter_bench')


def build_herb_mortar():
    """Apothecary herb grinding table with brass thuyền tán thuốc, bronze mortar & bamboo herb tray."""
    W, D, H = 1.44, 0.76, 0.84
    for sx in (-0.60, 0.60):
        for sy in (-0.28, 0.28):
            cbox('leg', (0.075, 0.075, H - 0.06), (sx, sy, (H - 0.06) / 2), T_ROSEWOOD, 0.006)
    cbox('shelf', (1.22, 0.56, 0.035), (0, 0, 0.24), T_WALNUT, 0.005)
    cbox('top', (W, D, 0.065), (0, 0, H - 0.032), T_ROSEWOOD, 0.010)
    # Brass boat-shaped herb grinder (thuyền tán thuốc) + rolling iron wheel
    cbox('boat', (0.52, 0.16, 0.11), (-0.32, -0.05, H + 0.055), T_BRASS, 0.024)
    lathe('wheel', [(0.11, 0), (0.11, 0.03)], (-0.32, -0.05, H + 0.16), T_IRON, seg=12, rot=(math.pi / 2, 0, 0))
    tube('axle', [(-0.32, -0.19, H + 0.16), (-0.32, 0.09, H + 0.16)], 0.014, T_ROSEWOOD, seg=6)
    # Bronze mortar & pestle
    lathe('mortar', [(0.07, 0), (0.10, 0.08), (0.11, 0.16)], (0.18, -0.14, H), T_BRASS, seg=10)
    tube('pestle', [(0.18, -0.14, H + 0.06), (0.25, -0.08, H + 0.26)], [0.024, 0.016], T_BRASS, seg=6)
    # Woven bamboo tray heaped with medicinal herbs
    lathe('sieve', [(0.24, 0), (0.27, 0.06)], (0.40, 0.12, H), T_BAMBOO, seg=12)
    lathe('herbs', [(0.20, 0), (0.15, 0.08), (0.04, 0.12)], (0.40, 0.12, H + 0.03), T_FOLIAGE, seg=10)
    return finish_asset('sh_herb_mortar')


def build_tea_roaster():
    """Clay-and-brick tea-roasting stove with glowing firebox, iron wok & copper kettle."""
    # Brick masonry stove body
    cbox('stove', (1.18, 0.84, 0.78), (-0.12, 0, 0.39), T_STONE, 0.018)
    cbox('top_rim', (1.24, 0.90, 0.06), (-0.12, 0, 0.80), T_CLAY, 0.012)
    # Glowing coal door at front
    cbox('fdoor', (0.34, 0.06, 0.28), (-0.12, -0.41, 0.28), T_IRON, 0.008)
    cbox('fcoal', (0.24, 0.04, 0.18), (-0.12, -0.43, 0.26), T_GLOW, 0.006)
    # Seasoned iron tea roasting wok + mound of green tea leaves
    lathe('wok', [(0.16, 0), (0.36, 0.10), (0.42, 0.20)], (-0.24, 0, 0.76), T_IRON, seg=14)
    lathe('leaves', [(0.30, 0), (0.22, 0.07), (0.06, 0.10)], (-0.24, 0, 0.84), T_FOLIAGE, seg=12)
    # Copper kettle & bamboo tea basket
    lathe('kettle', [(0.11, 0), (0.14, 0.08), (0.12, 0.18), (0.07, 0.22)], (0.30, -0.10, 0.83), T_BRASS, seg=10)
    tube('spout', [(0.40, -0.10, 0.90), (0.50, -0.10, 1.00)], [0.020, 0.012], T_BRASS, seg=6)
    lathe('basket', [(0.18, 0), (0.23, 0.42)], (0.62, 0.14, 0), T_BAMBOO, seg=12)
    return finish_asset('sh_tea_roaster')


def build_silk_loom():
    """Carved drapery & brocade silk showcase rack holding 5 layered silk rolls."""
    W, D, H = 1.92, 0.64, 2.08
    # Twin carved shoe-feet & uprights
    for sx in (-0.86, 0.86):
        cbox('foot', (0.14, D, 0.10), (sx, 0, 0.05), T_ROSEWOOD, 0.012)
        cbox('post', (0.09, 0.09, H - 0.10), (sx, 0, 0.10 + (H - 0.10) / 2), T_ROSEWOOD, 0.010)
        cbox('brace', (0.08, 0.36, 0.18), (sx, 0, 0.18), T_ROSEWOOD, 0.008)
    # Carved crest rail + lower shelf + horizontal drapery rods
    cbox('crest', (W + 0.14, 0.12, 0.12), (0, 0, H - 0.04), T_LACQUER, 0.014)
    cbox('crest_g', (W - 0.10, 0.14, 0.04), (0, 0, H - 0.11), T_GOLD, 0.006)
    cbox('low_sh', (W - 0.16, 0.44, 0.05), (0, 0, 0.26), T_WALNUT, 0.008)
    for rz in (1.72, 1.18):
        tube('rod', [(-0.84, 0, rz), (0.84, 0, rz)], 0.022, T_BRASS, seg=8)
    # 5 draped silk banners hanging over rods in rich crimson, teal, gold, celadon, ivory
    drapes = [(-0.62, T_CRIMSON, 1.72, 0.92), (-0.30, T_GOLD, 1.72, 0.84), (0.02, T_TEAL, 1.72, 0.96),
              (0.34, T_CRIMSON, 1.72, 0.86), (0.64, T_CELADON, 1.72, 0.90)]
    for dx, t, rz, ln in drapes:
        cbox('drp_f', (0.26, 0.035, ln), (dx, -0.04, rz - ln / 2), t, 0.006)
        cbox('drp_b', (0.26, 0.035, ln * 0.72), (dx, 0.04, rz - ln * 0.36), t, 0.006)
    # Rolled silk bolts stacked on lower shelf
    for k, (bx, t) in enumerate([(-0.46, T_GOLD), (0.0, T_TEAL), (0.46, T_CRIMSON)]):
        lathe('bolt', [(0.08, 0), (0.08, 0.38)], (bx, 0, 0.36), t, seg=10, rot=(math.pi / 2, 0, 0))
    return finish_asset('sh_silk_loom')


def build_lantern_rack():
    """Artisan lantern display arch holding 3 glowing silk lanterns + bamboo frame."""
    W, D, H = 1.92, 0.62, 2.26
    for sx in (-0.86, 0.86):
        cbox('foot', (0.14, D, 0.10), (sx, 0, 0.05), T_ROSEWOOD, 0.012)
        cbox('post', (0.085, 0.085, H - 0.10), (sx, 0, 0.10 + (H - 0.10) / 2), T_LACQUER, 0.010)
    cbox('beam', (W + 0.18, 0.11, 0.11), (0, 0, H - 0.08), T_LACQUER, 0.014)
    cbox('eave', (W + 0.28, 0.26, 0.06), (0, 0, H), T_ROSEWOOD, 0.010)
    cbox('low_bench', (W - 0.18, 0.44, 0.05), (0, 0, 0.34), T_WALNUT, 0.008)
    # 3 distinct hanging lanterns (hexagonal, gourd, tall palace)
    lanterns = [
        (-0.56, 1.54, [(0.07, 0), (0.18, 0.08), (0.20, 0.24), (0.18, 0.38), (0.08, 0.44)], 6),
        (0.0, 1.38, [(0.08, 0), (0.22, 0.12), (0.14, 0.26), (0.20, 0.42), (0.08, 0.52)], 10),
        (0.56, 1.50, [(0.07, 0), (0.17, 0.10), (0.19, 0.28), (0.15, 0.44), (0.07, 0.48)], 8),
    ]
    for lx, lz, prof, seg in lanterns:
        tube('cord', [(lx, 0, H - 0.10), (lx, 0, lz + prof[-1][1])], 0.010, T_GOLD, seg=6)
        lathe('lan_body', prof, (lx, 0, lz), T_GLOW, seg=seg)
        lathe('lan_top', [(0.11, 0), (0.12, 0.04)], (lx, 0, lz + prof[-1][1]), T_ROSEWOOD, seg=seg)
        lathe('lan_bot', [(0.10, 0), (0.11, 0.04)], (lx, 0, lz - 0.04), T_ROSEWOOD, seg=seg)
        tube('tassel', [(lx, 0, lz - 0.04), (lx, 0, lz - 0.24)], [0.018, 0.030], T_CRIMSON, seg=6)
    # Spare bamboo hoops & silk paper stack on lower bench
    cbox('paper_st', (0.48, 0.32, 0.09), (-0.38, 0, 0.41), T_PAPER, 0.006)
    lathe('frame_b', [(0.16, 0), (0.19, 0.18), (0.16, 0.34)], (0.42, 0, 0.37), T_BAMBOO, seg=6)
    return finish_asset('sh_lantern_rack')


def build_calligraphy_table():
    """Scholar mounting table with unrolled scroll, brush rack, inkstone & scroll rolls."""
    W, D, H = 2.02, 0.84, 0.86
    for sx in (-0.88, 0.88):
        for sy in (-0.32, 0.32):
            cbox('leg', (0.08, 0.08, H - 0.06), (sx, sy, (H - 0.06) / 2), T_ROSEWOOD, 0.008)
        cbox('apron', (0.06, 0.64, 0.14), (sx, 0, H - 0.14), T_ROSEWOOD, 0.006)
    cbox('top', (W, D, 0.07), (0, 0, H - 0.035), T_ROSEWOOD, 0.010)
    # Unrolled calligraphy scroll + jade rollers + brass paperweights
    cbox('scroll_p', (1.06, 0.56, 0.012), (-0.12, -0.02, H + 0.008), T_PAPER, 0.002)
    for sx in (-0.66, 0.42):
        lathe('roller', [(0.024, 0), (0.024, 0.62)], (sx, -0.02, H + 0.024), T_CELADON, seg=8, rot=(math.pi / 2, 0, 0))
    cbox('pw', (0.28, 0.04, 0.024), (-0.12, 0.22, H + 0.024), T_BRASS, 0.004)
    # Carved brush-tree rack holding 4 hanging brushes
    cbox('br_base', (0.42, 0.12, 0.035), (0.68, 0.18, H + 0.018), T_ROSEWOOD, 0.004)
    for sx in (0.50, 0.86):
        cbox('br_p', (0.03, 0.03, 0.38), (sx, 0.18, H + 0.21), T_ROSEWOOD, 0.004)
    cbox('br_top', (0.44, 0.04, 0.035), (0.68, 0.18, H + 0.40), T_ROSEWOOD, 0.005)
    for k in range(4):
        bx = 0.56 + k * 0.08
        tube('brush', [(bx, 0.18, H + 0.38), (bx, 0.18, H + 0.12)], [0.009, 0.013], T_BAMBOO, seg=6)
    # Inkstone & vermilion seal paste box
    cbox('inkst', (0.18, 0.24, 0.035), (0.62, -0.18, H + 0.018), T_STONE, 0.006)
    lathe('sealbox', [(0.055, 0), (0.055, 0.045)], (0.82, -0.16, H), T_PORCELAIN, seg=10)
    return finish_asset('sh_calligraphy_table')


def build_incense_shrine():
    """Tiered sandalwood incense showcase with bronze tripod censer & agarwood billets."""
    W, D, H = 1.72, 0.66, 1.82
    cbox('base', (W, D, 0.86), (0, 0, 0.43), T_ROSEWOOD, 0.012)
    cbox('top', (W + 0.10, D + 0.08, 0.065), (0, 0, 0.89), T_LACQUER, 0.012)
    # Back decorative lattice reredos
    for sx in (-0.78, 0.78):
        cbox('bp', (0.08, 0.08, 0.90), (sx, D / 2 - 0.06, 1.36), T_ROSEWOOD, 0.008)
    cbox('btop', (W + 0.06, 0.10, 0.09), (0, D / 2 - 0.06, H - 0.04), T_LACQUER, 0.012)
    for k in range(3):
        cbox('lat', (W - 0.18, 0.03, 0.035), (0, D / 2 - 0.06, 1.12 + k * 0.26), T_GOLD, 0.004)
    # Center bronze tripod censer (lư hương)
    lathe('cen_b', [(0.11, 0), (0.17, 0.12), (0.15, 0.22), (0.12, 0.25)], (0, -0.04, 0.96), T_BRASS, seg=12)
    for k in range(3):
        a = k * math.tau / 3
        cbox('cleg', (0.035, 0.035, 0.10), (math.cos(a) * 0.10, -0.04 + math.sin(a) * 0.10, 0.96), T_BRASS, 0.004)
    # Flanking sandalwood billets & stacked incense boxes
    for k in range(3):
        cbox('billet', (0.36, 0.08, 0.07), (-0.54, -0.06 + (k % 2) * 0.09, 0.96 + (k // 2) * 0.075), T_WALNUT, 0.008, rot=(0, 0, 0.14 * (k - 1)))
    for k in range(2):
        cbox('ibox', (0.36, 0.18, 0.07), (0.52, -0.04, 0.96 + k * 0.076), T_CRIMSON if k else T_ROSEWOOD, 0.006)
    return finish_asset('sh_incense_shrine')


def build_bank_vault():
    """Treasury chest with iron bands, brass balance scale, silver sycee tray & abacus."""
    # Iron-banded sandalwood strongbox chest
    cbox('chest_b', (1.02, 0.68, 0.72), (-0.30, 0.04, 0.36), T_ROSEWOOD, 0.014)
    cbox('chest_l', (1.06, 0.72, 0.14), (-0.30, 0.04, 0.78), T_ROSEWOOD, 0.018)
    for sx in (-0.64, -0.30, 0.04):
        cbox('band', (0.06, 0.74, 0.86), (sx, 0.04, 0.43), T_IRON, 0.006)
    cbox('lock', (0.18, 0.04, 0.18), (-0.30, -0.32, 0.68), T_BRASS, 0.006)
    # Side ledger stand holding brass balance scale & silver sycee tray
    cbox('stand', (0.68, 0.64, 0.78), (0.56, 0.04, 0.39), T_WALNUT, 0.010)
    cbox('stand_t', (0.74, 0.70, 0.05), (0.56, 0.04, 0.80), T_ROSEWOOD, 0.010)
    # Brass balance scale
    lathe('sc_base', [(0.11, 0), (0.07, 0.04)], (0.44, -0.02, 0.825), T_BRASS, seg=10)
    tube('sc_post', [(0.44, -0.02, 0.85), (0.44, -0.02, 1.24)], 0.014, T_BRASS, seg=8)
    tube('sc_arm', [(0.24, -0.02, 1.20), (0.64, -0.02, 1.20)], 0.011, T_BRASS, seg=6)
    for px in (0.24, 0.64):
        tube('sc_c', [(px, -0.02, 1.20), (px, -0.02, 0.98)], 0.005, T_BRASS, seg=4)
        lathe('sc_pan', [(0.04, 0), (0.09, 0.03)], (px, -0.02, 0.96), T_BRASS, seg=10)
    # Red lacquer tray with boat-shaped silver sycee ingots
    cbox('tray', (0.34, 0.24, 0.03), (0.66, 0.18, 0.84), T_LACQUER, 0.006)
    for ix in (0.57, 0.66, 0.75):
        cbox('ingot', (0.065, 0.11, 0.048), (ix, 0.18, 0.875), T_PORCELAIN, 0.014)
    return finish_asset('sh_bank_vault')


def build_saddle_rack():
    """Courier dispatch rack with sculpted horse saddle, travel lantern & parcel crates."""
    # Wooden saddle horse A-frame
    for sx in (-0.54, 0.54):
        for sy in (-0.28, 0.28):
            tube('aleg', [(sx, sy, 0.0), (sx * 0.86, sy * 0.35, 0.96)], 0.036, T_WALNUT, seg=6)
    cbox('ridge', (1.24, 0.18, 0.12), (0, 0, 0.96), T_WALNUT, 0.014)
    # Sculpted leather saddle + pommel + cantle + stirrups
    cbox('sad_seat', (0.58, 0.36, 0.08), (-0.16, 0, 1.04), T_ROSEWOOD, 0.016)
    cbox('pommel', (0.10, 0.34, 0.22), (-0.42, 0, 1.14), T_CRIMSON, 0.016)
    cbox('cantle', (0.10, 0.36, 0.20), (0.10, 0, 1.13), T_CRIMSON, 0.016)
    for sy in (-0.24, 0.24):
        cbox('flap', (0.38, 0.05, 0.34), (-0.16, sy, 0.86), T_WALNUT, 0.008)
        tube('st_str', [(-0.16, sy, 0.88), (-0.16, sy * 1.1, 0.56)], 0.012, T_IRON, seg=4)
    # Tall dispatch lantern post & glowing storm lantern + courier parcel crate
    cbox('lpost', (0.07, 0.07, 1.62), (0.64, 0.18, 0.81), T_WALNUT, 0.008)
    cbox('larm', (0.34, 0.06, 0.06), (0.50, 0.18, 1.58), T_WALNUT, 0.006)
    lathe('slan', [(0.07, 0), (0.11, 0.10), (0.09, 0.22), (0.05, 0.26)], (0.38, 0.18, 1.24), T_GLOW, seg=8)
    cbox('parcel', (0.54, 0.44, 0.38), (0.48, -0.14, 0.19), T_BAMBOO, 0.012)
    cbox('pband', (0.56, 0.05, 0.40), (0.48, -0.14, 0.19), T_CRIMSON, 0.005)
    return finish_asset('sh_saddle_rack')


# ============================================================================
#  C. TRADE GOODS & SHOP ATMOSPHERE PROPS (12)
# ============================================================================
def build_goods_tea_caddies():
    cbox('tray', (0.66, 0.38, 0.04), (0, 0, 0.02), T_ROSEWOOD, 0.008)
    for x, t, h in [(-0.20, T_CELADON, 0.28), (0.0, T_PORCELAIN, 0.32), (0.20, T_BRASS, 0.25)]:
        lathe('cad', [(0.07, 0), (0.085, h * 0.45), (0.08, h * 0.82), (0.055, h), (0.062, h + 0.04)], (x, -0.02, 0.04), t, seg=10)
    return finish_asset('sh_goods_tea_caddies')


def build_goods_herb_jars():
    cbox('tray', (0.64, 0.40, 0.04), (0, 0, 0.02), T_WALNUT, 0.008)
    for x, y, t, h in [(-0.20, 0.06, T_PORCELAIN, 0.26), (0.0, 0.08, T_CELADON, 0.30), (0.20, 0.06, T_PORCELAIN, 0.24)]:
        lathe('hj', [(0.065, 0), (0.085, h * 0.5), (0.065, h * 0.85), (0.072, h)], (x, y, 0.04), t, seg=10)
    # Gourd bottle + tied paper herb packets in front
    lathe('gourd', [(0.045, 0), (0.075, 0.08), (0.04, 0.16), (0.055, 0.23), (0.025, 0.28)], (-0.16, -0.10, 0.04), T_CLAY, seg=10)
    for k in range(2):
        cbox('pack', (0.16, 0.14, 0.055), (0.08 + k * 0.16, -0.10, 0.068), T_PAPER, 0.008)
        cbox('tie', (0.17, 0.02, 0.06), (0.08 + k * 0.16, -0.10, 0.068), T_CRIMSON, 0.002)
    return finish_asset('sh_goods_herb_jars')


def build_goods_incense_bundle():
    cbox('tray', (0.62, 0.40, 0.035), (0, 0, 0.018), T_ROSEWOOD, 0.006)
    cbox('ibox', (0.34, 0.16, 0.07), (-0.10, -0.06, 0.07), T_LACQUER, 0.006)
    lathe('tube_i', [(0.06, 0), (0.065, 0.24)], (0.18, 0.04, 0.035), T_BRASS, seg=10)
    for k in range(5):
        a = k * math.tau / 5
        tube('stk', [(0.18 + math.cos(a) * 0.03, 0.04 + math.sin(a) * 0.03, 0.12),
                     (0.18 + math.cos(a) * 0.045, 0.04 + math.sin(a) * 0.045, 0.44)], 0.007, T_BAMBOO, seg=4)
    lathe('burn', [(0.06, 0), (0.09, 0.06), (0.075, 0.11)], (-0.16, 0.09, 0.035), T_BRASS, seg=10)
    return finish_asset('sh_goods_incense_bundle')


def build_goods_wine_rack():
    """2-tier timber wine rack holding 6 clay wine jars sealed with crimson cloth."""
    W, D, H = 1.62, 0.60, 1.56
    for sx in (-0.76, 0.76):
        for sy in (-0.24, 0.24):
            cbox('post', (0.08, 0.08, H), (sx, sy, H / 2), T_WALNUT, 0.008)
    for sz in (0.12, 0.86, 1.50):
        cbox('tier', (W, D - 0.06, 0.055), (0, 0, sz), T_WALNUT, 0.008)
    for sz in (0.15, 0.89):
        for jx in (-0.48, 0.0, 0.48):
            lathe('wjar', [(0.12, 0), (0.20, 0.22), (0.19, 0.40), (0.11, 0.52), (0.12, 0.56)], (jx, 0, sz), T_CLAY, seg=10)
            lathe('wcap', [(0.125, 0), (0.11, 0.06)], (jx, 0, sz + 0.53), T_CRIMSON, seg=10)
    return finish_asset('sh_goods_wine_rack')


def build_goods_pottery_set():
    cbox('st1', (0.76, 0.44, 0.05), (0, 0, 0.025), T_ROSEWOOD, 0.008)
    cbox('st2', (0.30, 0.30, 0.12), (-0.18, 0.04, 0.11), T_ROSEWOOD, 0.008)
    lathe('meiping', [(0.07, 0), (0.10, 0.16), (0.14, 0.34), (0.09, 0.42), (0.05, 0.46)], (-0.18, 0.04, 0.17), T_CELADON, seg=12)
    lathe('ewer', [(0.065, 0), (0.11, 0.12), (0.09, 0.24), (0.05, 0.32)], (0.16, 0.05, 0.05), T_PORCELAIN, seg=10)
    lathe('bowl', [(0.06, 0), (0.12, 0.06), (0.14, 0.12)], (0.14, -0.10, 0.05), T_CELADON, seg=10)
    return finish_asset('sh_goods_pottery_set')


def build_goods_scroll_barrel():
    cbox('base', (0.48, 0.48, 0.06), (0, 0, 0.03), T_ROSEWOOD, 0.010)
    lathe('cyl', [(0.18, 0), (0.21, 0.12), (0.21, 0.58), (0.23, 0.64)], (0, 0, 0.06), T_PORCELAIN, seg=12, flutes=8, amp=0.03)
    for k in range(6):
        a = k * math.tau / 6
        x0, y0 = math.cos(a) * 0.08, math.sin(a) * 0.08
        x1, y1 = math.cos(a) * 0.17, math.sin(a) * 0.17
        t = T_PAPER if k % 2 == 0 else (T_TEAL if k % 3 == 0 else T_GOLD)
        tube('sc', [(x0, y0, 0.30), (x1, y1, 0.88 + (k % 2) * 0.05)], 0.028, t, seg=6)
    return finish_asset('sh_goods_scroll_barrel')


def build_goods_jade_tray():
    cbox('tray', (0.66, 0.42, 0.045), (0, 0, 0.022), T_LACQUER, 0.008)
    cbox('velv', (0.58, 0.34, 0.015), (0, 0, 0.048), T_CRIMSON, 0.004)
    # Jade bi-disc on carved rosewood stand
    cbox('bist', (0.16, 0.08, 0.05), (-0.18, 0.02, 0.08), T_ROSEWOOD, 0.006)
    lathe('bi', [(0.11, 0), (0.11, 0.026)], (-0.18, 0.02, 0.21), T_CELADON, seg=12, rot=(math.pi / 2, 0, 0))
    # Brass luopan compass
    cbox('luo', (0.22, 0.22, 0.03), (0.04, -0.04, 0.07), T_LACQUER, 0.005)
    lathe('dial', [(0.085, 0), (0.085, 0.015)], (0.04, -0.04, 0.085), T_BRASS, seg=12)
    # Crystal orb on small pedestal
    lathe('cst', [(0.06, 0), (0.045, 0.06)], (0.23, 0.04, 0.055), T_ROSEWOOD, seg=8)
    lathe('orb', [(0.02, 0), (0.075, 0.04), (0.085, 0.085), (0.075, 0.13), (0.02, 0.17)], (0.23, 0.04, 0.11), T_PORCELAIN, seg=10)
    return finish_asset('sh_goods_jade_tray')


def build_goods_weapon_stand():
    """Two-tier horizontal carved sword rack with 2 curved blades/scabbards."""
    for sx in (-0.42, 0.42):
        cbox('foot', (0.12, 0.44, 0.08), (sx, 0, 0.04), T_ROSEWOOD, 0.010)
        cbox('up', (0.075, 0.09, 1.04), (sx, 0, 0.56), T_ROSEWOOD, 0.008)
    cbox('tie', (0.92, 0.07, 0.09), (0, 0, 0.24), T_LACQUER, 0.008)
    for k, sz in enumerate((0.68, 0.98)):
        # Scabbard/blade + brass guard + wrapped hilt
        cbox('scab', (1.02, 0.045, 0.065), (0.10, 0, sz), T_IRON if k else T_LACQUER, 0.008)
        cbox('guard', (0.04, 0.11, 0.16), (-0.40, 0, sz), T_BRASS, 0.006)
        tube('hilt', [(-0.42, 0, sz), (-0.66, 0, sz)], 0.022, T_CRIMSON if k else T_GOLD, seg=6)
    return finish_asset('sh_goods_weapon_stand')


def build_goods_silk_bolts():
    cbox('mat', (0.76, 0.46, 0.035), (0, 0, 0.018), T_WALNUT, 0.006)
    bolts = [(-0.22, 0.08, 0.10, T_CRIMSON), (0.0, 0.08, 0.10, T_TEAL), (0.22, 0.08, 0.10, T_GOLD),
             (-0.11, 0.08, 0.24, T_CELADON), (0.11, 0.08, 0.24, T_CRIMSON)]
    for bx, by, bz, t in bolts:
        lathe('sb', [(0.078, 0), (0.078, 0.36)], (bx, by, bz), t, seg=10, rot=(math.pi / 2, 0, 0))
    cbox('sew', (0.24, 0.18, 0.14), (0.0, -0.14, 0.105), T_LACQUER, 0.008)
    cbox('sew_c', (0.06, 0.02, 0.04), (0.0, -0.23, 0.12), T_BRASS, 0.004)
    return finish_asset('sh_goods_silk_bolts')


def build_goods_flower_tier():
    """Two-tier slatted botanical plant stand with bonsai & potted orchids."""
    W, D = 1.32, 0.62
    for sx in (-0.60, 0.60):
        for sy, h in [(-0.24, 0.56), (0.24, 0.96)]:
            cbox('leg', (0.06, 0.06, h), (sx, sy, h / 2), T_ROSEWOOD, 0.006)
    cbox('t1', (W, 0.30, 0.045), (0, -0.15, 0.54), T_WALNUT, 0.006)
    cbox('t2', (W, 0.30, 0.045), (0, 0.15, 0.94), T_WALNUT, 0.006)
    # 3 ceramic planters with foliage mounds & orchid spikes
    # 5 bespoke sculpted botanical specimens (gnarled cloud-pad pines, flowering plum, arched orchids, bamboo) — ZERO sphere balls!
    # 1. Lower-left: Gnarled Twin-Pad Pine Bonsai in Celadon Pot
    lathe('pot1', [(0.10, 0), (0.14, 0.11), (0.15, 0.16)], (-0.36, -0.15, 0.56), T_CELADON, seg=10)
    tube('tr1', [(-0.36, -0.15, 0.70), (-0.41, -0.16, 0.80), (-0.34, -0.14, 0.90), (-0.30, -0.15, 0.98)], [0.026, 0.022, 0.017, 0.011], T_WALNUT, seg=6)
    tube('br1', [(-0.39, -0.16, 0.81), (-0.48, -0.15, 0.85)], [0.015, 0.009], T_WALNUT, seg=5)
    for cx, cy, cz, rx, rz in [(-0.48, -0.15, 0.87, 0.12, 0.045), (-0.30, -0.15, 0.99, 0.14, 0.052), (-0.38, -0.13, 0.93, 0.09, 0.040)]:
        lathe('pad1', [(rx * 0.65, 0), (rx, rz * 0.45), (rx * 0.75, rz * 0.85), (rx * 0.25, rz)], (cx, cy, cz), T_FOLIAGE, seg=7)
    # 2. Lower-right: Arched Cymbidium Orchid with 7 curving ribbon leaves & crimson blossom spikes
    lathe('pot2', [(0.09, 0), (0.13, 0.13), (0.14, 0.18)], (0.34, -0.15, 0.56), T_PORCELAIN, seg=10)
    for k in range(7):
        a = k * math.tau / 7.0 + 0.2
        dx, dy = math.cos(a), math.sin(a)
        tube('ol', [(0.34 + dx * 0.03, -0.15 + dy * 0.03, 0.72), (0.34 + dx * 0.11, -0.15 + dy * 0.11, 0.89), (0.34 + dx * 0.20, -0.15 + dy * 0.20, 0.83)], [0.015, 0.013, 0.005], T_FOLIAGE, seg=4)
    tube('ostem', [(0.34, -0.15, 0.72), (0.37, -0.17, 0.92), (0.43, -0.19, 1.03)], [0.009, 0.007, 0.005], T_FOLIAGE, seg=5)
    for bx, by, bz in [(0.38, -0.18, 0.93), (0.41, -0.19, 0.98), (0.44, -0.19, 1.03)]:
        cbox('obloom', (0.055, 0.055, 0.032), (bx, by, bz), T_CRIMSON, 0.008, rot=(0.4, 0.3, bx * 5))
    # 3. Upper-center: Grand Wind-Swept Mountain Pine Bonsai (3 tiered flat cloud pads)
    lathe('pot3', [(0.12, 0), (0.16, 0.11), (0.17, 0.16)], (0.0, 0.15, 0.96), T_CELADON, seg=10)
    tube('tr3', [(0.0, 0.15, 1.10), (-0.06, 0.14, 1.22), (0.04, 0.16, 1.36), (0.10, 0.15, 1.46)], [0.030, 0.025, 0.018, 0.012], T_WALNUT, seg=6)
    tube('br3l', [(-0.05, 0.14, 1.23), (-0.18, 0.14, 1.28)], [0.016, 0.009], T_WALNUT, seg=5)
    tube('br3r', [(0.03, 0.16, 1.35), (0.17, 0.16, 1.38)], [0.014, 0.008], T_WALNUT, seg=5)
    for cx, cy, cz, rx, rz in [(-0.18, 0.14, 1.29, 0.15, 0.052), (0.17, 0.16, 1.39, 0.13, 0.046), (0.09, 0.15, 1.48, 0.16, 0.055)]:
        lathe('pad3', [(rx * 0.65, 0), (rx, rz * 0.45), (rx * 0.72, rz * 0.85), (rx * 0.22, rz)], (cx, cy, cz), T_FOLIAGE, seg=7)
    # 4. Upper-left: Lucky Bamboo Cluster (5 slender segmented culms + angled leaf fans)
    lathe('pot4', [(0.09, 0), (0.12, 0.14), (0.13, 0.19)], (-0.43, 0.15, 0.96), T_CLAY, seg=10)
    for k, (ox, oy, h) in enumerate([(-0.04, -0.02, 0.34), (0.03, -0.03, 0.38), (0.0, 0.03, 0.42), (-0.03, 0.03, 0.30), (0.04, 0.02, 0.33)]):
        tube('culm', [(-0.43 + ox, 0.15 + oy, 1.12), (-0.43 + ox * 1.4, 0.15 + oy * 1.4, 1.12 + h)], [0.012, 0.010], T_BAMBOO, seg=6)
        cbox('blf', (0.11, 0.035, 0.015), (-0.43 + ox * 1.6 + 0.04, 0.15 + oy * 1.6, 1.12 + h - 0.02), T_FOLIAGE, 0.004, rot=(0.2, -0.35, k * 1.2))
    # 5. Upper-right: Flowering Red Plum Bonsai (angular branches + scattered blossom buds)
    lathe('pot5', [(0.09, 0), (0.13, 0.12), (0.14, 0.17)], (0.43, 0.15, 0.96), T_PORCELAIN, seg=10)
    tube('tr5', [(0.43, 0.15, 1.11), (0.48, 0.14, 1.24), (0.40, 0.16, 1.38), (0.45, 0.15, 1.47)], [0.022, 0.016, 0.012, 0.008], T_ROSEWOOD, seg=6)
    tube('br5', [(0.47, 0.14, 1.25), (0.56, 0.14, 1.33)], [0.013, 0.007], T_ROSEWOOD, seg=5)
    for bx, by, bz in [(0.56, 0.14, 1.34), (0.52, 0.15, 1.31), (0.41, 0.16, 1.39), (0.46, 0.15, 1.47), (0.37, 0.15, 1.35), (0.44, 0.13, 1.43)]:
        cbox('plum', (0.065, 0.065, 0.040), (bx, by, bz), T_CRIMSON, 0.012, rot=(0.3, 0.2, bz * 4))
    return finish_asset('sh_goods_flower_tier')


def build_lantern_pendant():
    """Ornate hexagonal palace hanging lantern with carved wood eaves & glowing silk panes."""
    # Bottom crimson tassel + brass drop (z = 0 .. 0.22)
    tube('tas', [(0, 0, 0.0), (0, 0, 0.18)], [0.036, 0.016], T_CRIMSON, seg=6)
    lathe('bot_cap', [(0.09, 0), (0.17, 0.04), (0.15, 0.08)], (0, 0, 0.18), T_ROSEWOOD, seg=6)
    # Hexagonal glowing silk body (z = 0.26 .. 0.64)
    lathe('glow_body', [(0.16, 0), (0.22, 0.12), (0.22, 0.28), (0.17, 0.38)], (0, 0, 0.26), T_GLOW, seg=6, smooth=False)
    # 6 carved corner mullions around lantern body
    for i in range(6):
        a = i * math.tau / 6
        x0, y0 = math.cos(a) * 0.17, math.sin(a) * 0.17
        x1, y1 = math.cos(a) * 0.23, math.sin(a) * 0.23
        tube('rib', [(x0, y0, 0.26), (x1, y1, 0.45), (x0, y0, 0.64)], 0.014, T_ROSEWOOD, seg=4)
    # Upturned hexagonal eave roof + brass crown ring
    lathe('roof', [(0.28, 0), (0.18, 0.08), (0.09, 0.14)], (0, 0, 0.64), T_LACQUER, seg=6, smooth=False)
    lathe('finial', [(0.05, 0), (0.035, 0.08)], (0, 0, 0.78), T_BRASS, seg=8)
    return finish_asset('sh_lantern_pendant')


def build_banner_stand():
    """Standing carved wooden shop pennant standard with draped embroidered silk banner."""
    cbox('base', (0.58, 0.44, 0.10), (0, 0, 0.05), T_ROSEWOOD, 0.014)
    cbox('col', (0.14, 0.14, 0.22), (0, 0, 0.20), T_LACQUER, 0.010)
    tube('pole', [(0, 0, 0.18), (0, 0, 2.12)], [0.032, 0.024], T_ROSEWOOD, seg=8)
    lathe('spear', [(0.04, 0), (0.055, 0.05), (0.01, 0.14)], (0, 0, 2.10), T_BRASS, seg=8)
    tube('bar', [(-0.34, -0.02, 1.94), (0.34, -0.02, 1.94)], 0.018, T_BRASS, seg=6)
    cbox('ban_bg', (0.54, 0.024, 1.18), (0, -0.04, 1.34), T_CRIMSON, 0.004)
    cbox('ban_tr', (0.44, 0.030, 1.06), (0, -0.04, 1.34), T_GOLD, 0.004)
    cbox('ban_in', (0.38, 0.034, 0.98), (0, -0.04, 1.34), T_CRIMSON, 0.003)
    return finish_asset('sh_banner_stand')


# ============================================================================
#  BAKE SHARED 1024x1024 CYCLES PBR ATLAS + CONTACT AO + COMPACT GLB
# ============================================================================
def bake_shared_atlas(reuse=False):
    paths = {k: WORK / f'shop_atlas_{k}.png' for k in ('color', 'normal', 'orm')}
    if reuse and all(p.exists() for p in paths.values()):
        imgs = {}
        for k, p in paths.items():
            img = bpy.data.images.load(str(p), check_existing=True)
            img.colorspace_settings.name = 'sRGB' if k == 'color' else 'Non-Color'
            img.pack()
            imgs[k] = img
        return imgs

    me = bpy.data.meshes.new('BakeShopSwatches')
    verts, faces = [], []
    for idx in range(GRID_COLS * GRID_ROWS):
        c, r = idx % GRID_COLS, idx // GRID_COLS
        base = len(verts)
        verts += [(c, r, 0.0), (c + 1, r, 0.0), (c + 1, r + 1, 0.0), (c, r + 1, 0.0)]
        faces.append((base, base + 1, base + 2, base + 3))
    me.from_pydata(verts, [], faces)
    ob = bpy.data.objects.new('BakeShopSwatches', me)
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
        img = bpy.data.images.new('shopaaa_' + key, ATLAS_SIZE, ATLAS_SIZE, alpha=False)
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
    oi = bpy.data.images.new('shopaaa_orm', ATLAS_SIZE, ATLAS_SIZE, alpha=False)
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
    for key, mat_name, is_glow in (('atlas', 'ShopAAA_Atlas', False), ('glow', 'ShopAAA_Glow', True)):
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
        nm.inputs['Strength'].default_value = 0.28 if is_glow else 0.78
        nt.links.new(image_nodes['normal'].outputs['Color'], nm.inputs['Color'])
        nt.links.new(nm.outputs['Normal'], bs.inputs['Normal'])
        if is_glow:
            nt.links.new(image_nodes['color'].outputs['Color'], bs.inputs['Emission Color'])
            bs.inputs['Emission Strength'].default_value = 1.15
        mats[key] = m
    return mats['atlas'], mats['glow']


def contact_bake_and_bind(ob, mat_atlas, mat_glow):
    me = ob.data
    glow_slots = {i for i, m in enumerate(me.materials) if m and m.name == 'source_glow_amber'}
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
                sums[vi] += (1.0, 0.99, 0.96)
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
    'sh_counter_carved', 'sh_counter_lacquer', 'sh_counter_stone',
    'sh_shelf_duobaoge', 'sh_shelf_apothecary', 'sh_display_pedestal',
    'sh_forge_hearth', 'sh_anvil_quench', 'sh_potter_wheel', 'sh_carpenter_bench',
    'sh_herb_mortar', 'sh_tea_roaster', 'sh_silk_loom', 'sh_lantern_rack',
    'sh_calligraphy_table', 'sh_incense_shrine', 'sh_bank_vault', 'sh_saddle_rack',
    'sh_goods_tea_caddies', 'sh_goods_herb_jars', 'sh_goods_incense_bundle', 'sh_goods_wine_rack',
    'sh_goods_pottery_set', 'sh_goods_scroll_barrel', 'sh_goods_jade_tray', 'sh_goods_weapon_stand',
    'sh_goods_silk_bolts', 'sh_goods_flower_tier', 'sh_lantern_pendant', 'sh_banner_stand',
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
    assert actual == EXPECTED_NAMES and len(nodes) == 30, (EXPECTED_NAMES - actual, actual - EXPECTED_NAMES)
    mat_names = {m['name'] for m in doc['materials']}
    assert mat_names <= {'ShopAAA_Atlas', 'ShopAAA_Glow'}, mat_names
    total_tris = sum(n['triangles'] for n in nodes)
    assert total_tris <= 28_000, f'Triangle budget exceeded: {total_tris}'
    assert len(raw) <= 720_000, f'Size budget exceeded: {len(raw)} bytes'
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
    raw_glb = WORK / 'shop-interior-raw.glb'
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

    compact_script = WORK / 'compact-shop-aaa.mjs'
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
    packed = WORK / 'shop-interior-packed.glb'
    subprocess.run(['node', str(compact_script), str(REPO), str(raw_glb), str(packed)], check=True)
    audit = glb_audit(packed)
    os.replace(packed, OUT)
    return audit


def render_sheets():
    """Render both TEXTURED and CLAY 6x5 angled showcase sheets for mandatory visual inspection."""
    for idx, ob in enumerate(ASSETS):
        ob.hide_render = False
        col, row = idx % 6, idx // 6
        dims = ob.dimensions
        m = max(dims.x, dims.y, dims.z, 0.001)
        sc = min(1.0, 2.2 / m)
        ob.scale = (sc, sc, sc)
        ob.location = ((col - 2.5) * 3.1, 0.0, (2.0 - row) * 2.85)
        ob.rotation_euler = (0.0, 0.0, 0.38)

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
    cam_data.ortho_scale = 22.8
    cam = bpy.data.objects.new('SheetCam', cam_data)
    cam.location = (0.0, -18.5, 6.2)
    cam.rotation_euler = (Vector((0.0, 0.0, 0.95)) - cam.location).to_track_quat('-Z', 'Y').to_euler()
    SCENE.collection.objects.link(cam)
    SCENE.camera = cam

    SCENE.render.resolution_x = 1680
    SCENE.render.resolution_y = 1120
    SCENE.render.image_settings.file_format = 'PNG'
    SCENE.cycles.samples = 16

    tex_path = WORK / 'shop_sheet_textured.png'
    SCENE.render.filepath = str(tex_path)
    bpy.ops.render.render(write_still=True)
    print('RENDERED_TEXTURED:', tex_path, flush=True)

    # Clay pass (neutral gray BSDF override)
    clay = bpy.data.materials.new('ClayOverride')
    if bpy.app.version < (5, 0, 0):
        clay.use_nodes = True
    bs = clay.node_tree.nodes.get('Principled BSDF')
    bs.inputs['Base Color'].default_value = (0.64, 0.62, 0.59, 1.0)
    bs.inputs['Roughness'].default_value = 0.62
    SCENE.view_layers[0].material_override = clay
    clay_path = WORK / 'shop_sheet_clay.png'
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
        build_counter_carved, build_counter_lacquer, build_counter_stone,
        build_shelf_duobaoge, build_shelf_apothecary, build_display_pedestal,
        build_forge_hearth, build_anvil_quench, build_potter_wheel, build_carpenter_bench,
        build_herb_mortar, build_tea_roaster, build_silk_loom, build_lantern_rack,
        build_calligraphy_table, build_incense_shrine, build_bank_vault, build_saddle_rack,
        build_goods_tea_caddies, build_goods_herb_jars, build_goods_incense_bundle, build_goods_wine_rack,
        build_goods_pottery_set, build_goods_scroll_barrel, build_goods_jade_tray, build_goods_weapon_stand,
        build_goods_silk_bolts, build_goods_flower_tier, build_lantern_pendant, build_banner_stand,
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
        (WORK / 'shop-aaa-audit.json').write_text(json.dumps(audit, indent=2), encoding='utf-8')
        print('SHOP_AAA_GLB_AUDIT:', json.dumps({k: v for k, v in audit.items() if k != 'assets'}), flush=True)

    if A.review:
        render_sheets()

    print('SHOP_AAA_DONE', str(OUT), 'seconds', round(time.time() - start, 2), flush=True)


if __name__ == '__main__':
    try:
        main()
    except Exception:
        import traceback
        traceback.print_exc()
        sys.exit(1)
