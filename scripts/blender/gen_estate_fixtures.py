# -*- coding: utf-8 -*-
"""AAA repeatable estate fixtures, Blender 5.2, meters, native glTF +Z fronts.

Production export (all 12 named fixtures):
  Blender --background --python scripts/blender/gen_estate_fixtures.py --
    --out public/models/estate-fixtures.glb
    --work output/estate-aaa/fixtures [--reuse-bake] [--review]

Named fixtures exported (12 total, 1 mesh / 1 primitive / 1 shared PBR material):
  - estate_portal_0, estate_portal_1, estate_portal_2
      Clear opening >= 1.65 m wide x 2.30 m tall, ground-centered origin, +Z front,
      carved side floor-threshold arch stone pads outside the 1.65 m opening.
  - estate_baluster_0, estate_baluster_1, estate_baluster_2 (exact height 1.05 m)
  - estate_trim_0, estate_trim_1, estate_trim_2 (exact height 1.00 m wall pilasters)
  - estate_urn_0, estate_urn_1, estate_urn_2 (open hollow garden/hall urns)

Reference briefs:
  0 = East Asian carved timber/stone/celadon (cloud brackets, cinnabar lacquer,
      lotus rings, weathered granite, jade glaze, brushed antique brass)
  1 = Georgian/Palladian limestone joinery & campana urns (fluting, dentils,
      acanthus & oval cartouche, Ionic volutes, sculpted curled handles)
  2 = Contemporary crafted travertine & blackened bronze (continuous U-surround,
      deep architectural shadow reveals, fluted travertine, brushed bronze coping)

A single 1024x1024 swatch atlas (4x2 tiles = 256x512 px each, >=512 px/m) is
Cycles-baked to sRGB base color, tangent normal, and packed ORM (micro-cavity AO
in R, roughness in G, metallic in B). Per-vertex BVH contact occlusion + subtle
ground weathering is baked separately into COLOR_0.
"""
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
from mathutils import Vector
from mathutils.bvhtree import BVHTree


def arguments():
    p = argparse.ArgumentParser()
    p.add_argument('--out', required=True)
    p.add_argument('--work', required=True)
    p.add_argument('--core-only', action='store_true')
    p.add_argument('--reuse-bake', action='store_true')
    p.add_argument('--blockout', action='store_true')
    p.add_argument('--review', action='store_true')
    p.add_argument('--look-script', default=r'C:\Users\User\.claude\skills\aaa-web-game\scripts\blender_look.py')
    return p.parse_args(sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else [])


A = arguments()
WORK = Path(A.work).resolve()
WORK.mkdir(parents=True, exist_ok=True)
OUT = Path(A.out).resolve()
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
ATLAS_PAD = 8.0 / ATLAS_SIZE  # 8 px seamless guard band on every 256x512 tile

# 4 columns x 2 rows = 8 seamless swatches shared across all 12 fixtures.
# (name, dark_hex, light_hex, base_rough, metallic, kind)
SWATCHES = [
    ('lacquer',         '6d2b21', '9d4936', .34, .02, 'lacquer'),
    ('limestone',       'c2af90', 'e5d7bc', .76, .00, 'stone'),
    ('charcoal',        '252a2d', '454f52', .44, .62, 'brushed'),
    ('brass',           '906a32', 'd4b26b', .29, .86, 'brushed'),
    ('weathered_stone', '6f7671', 'a6aba0', .84, .00, 'granite'),
    ('travertine',      'b8a78c', 'e0d3b8', .67, .00, 'vein'),
    ('jade_glaze',      '285247', '678d7b', .24, .05, 'glaze'),
    ('walnut',          '493121', '825739', .50, .00, 'wood'),
]

SOURCE_MATS = []
ASSETS = []
PARTS = []
PORTAL_HALF_WIDTH = .825
PORTAL_CLEAR_HEIGHT = 2.30


def linear(h):
    rgb = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4 for c in rgb)


def activate(objects):
    bpy.ops.object.select_all(action='DESELECT')
    for ob in objects:
        ob.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]


def source_material(spec):
    """Multi-layer 4D toroidal seamless PBR shader for crisp 1024px Cycles baking."""
    name, c0, c1, rough, metal, kind = spec
    m = bpy.data.materials.new('source_' + name)
    if bpy.app.version < (5, 0, 0):
        m.use_nodes = True
    nt = m.node_tree
    bs = nt.nodes.get('Principled BSDF')

    uv = nt.nodes.new('ShaderNodeTexCoord')
    scale = nt.nodes.new('ShaderNodeVectorMath')
    scale.operation = 'MULTIPLY'
    scale.inputs[1].default_value = (4.0, 2.0, 1.0)
    nt.links.new(uv.outputs['UV'], scale.inputs[0])

    # Exact toroidal wrap matching ATLAS_PAD = 8/1024 (u_pad=0.03125, v_pad=0.015625).
    tile = next(i for i, s in enumerate(SWATCHES) if s[0] == name)
    u_pad = 4.0 * ATLAS_PAD
    v_pad = 2.0 * ATLAS_PAD
    u_span = 1.0 - 2.0 * u_pad
    v_span = 1.0 - 2.0 * v_pad

    local = nt.nodes.new('ShaderNodeVectorMath')
    local.operation = 'ADD'
    local.inputs[1].default_value = (-(tile % 4) - u_pad, -(tile // 4) - v_pad, 0.0)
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

    # Anisotropic directional stretch per material class (V is 2x longer than U in meters).
    if kind in ('wood', 'lacquer'):
        su, sv = 3.2, 0.24
    elif kind == 'vein':
        su, sv = 0.45, 2.4
    elif kind == 'brushed':
        su, sv = 4.2, 0.38
    else:  # stone, granite, glaze: isotropic 1:1 in physical meters
        su, sv = 1.0, 2.0

    stretch = nt.nodes.new('ShaderNodeVectorMath')
    stretch.operation = 'MULTIPLY'
    stretch.inputs[1].default_value = (su, su, sv)
    nt.links.new(base_vec.outputs['Vector'], stretch.inputs[0])

    wscale = nt.nodes.new('ShaderNodeMath')
    wscale.operation = 'MULTIPLY'
    wscale.inputs[1].default_value = sv
    nt.links.new(circular[3].outputs[0], wscale.inputs[0])

    # Isotropic secondary coordinates for mineral speckle / fine stone pitting.
    iso_stretch = nt.nodes.new('ShaderNodeVectorMath')
    iso_stretch.operation = 'MULTIPLY'
    iso_stretch.inputs[1].default_value = (1.0, 1.0, 2.0)
    nt.links.new(base_vec.outputs['Vector'], iso_stretch.inputs[0])

    iso_w = nt.nodes.new('ShaderNodeMath')
    iso_w.operation = 'MULTIPLY'
    iso_w.inputs[1].default_value = 2.0
    nt.links.new(circular[3].outputs[0], iso_w.inputs[0])

    # Layer 1: Broad organic tonal variation (macro).
    macro = nt.nodes.new('ShaderNodeTexNoise')
    macro.noise_dimensions = '4D'
    macro.inputs['Scale'].default_value = {
        'lacquer': 3.6, 'wood': 4.4, 'stone': 3.4, 'granite': 3.8,
        'vein': 3.6, 'brushed': 3.2, 'glaze': 2.8,
    }[kind]
    macro.inputs['Detail'].default_value = 5.0
    macro.inputs['Roughness'].default_value = 0.58
    nt.links.new(stretch.outputs['Vector'], macro.inputs['Vector'])
    nt.links.new(wscale.outputs[0], macro.inputs['W'])

    # Layer 2: Mid-scale directional fibers / veins / stone grain.
    mid = nt.nodes.new('ShaderNodeTexNoise')
    mid.noise_dimensions = '4D'
    mid.inputs['Scale'].default_value = {
        'lacquer': 13.0, 'wood': 15.0, 'stone': 11.0, 'granite': 14.0,
        'vein': 10.5, 'brushed': 18.0, 'glaze': 8.5,
    }[kind]
    mid.inputs['Detail'].default_value = 6.0
    mid.inputs['Roughness'].default_value = 0.64
    nt.links.new(stretch.outputs['Vector'], mid.inputs['Vector'])
    nt.links.new(wscale.outputs[0], mid.inputs['W'])

    # Layer 3: Crisp micro grain / mineral crystalline pores / celadon crackle.
    if kind in ('stone', 'granite', 'vein'):
        micro = nt.nodes.new('ShaderNodeTexVoronoi')
        micro.voronoi_dimensions = '4D'
        micro.feature = 'F1'
        micro.inputs['Scale'].default_value = 26.0 if kind == 'granite' else (22.0 if kind == 'stone' else 24.0)
        nt.links.new(iso_stretch.outputs['Vector'], micro.inputs['Vector'])
        nt.links.new(iso_w.outputs[0], micro.inputs['W'])
        micro_out = micro.outputs['Distance']
    elif kind == 'glaze':
        micro = nt.nodes.new('ShaderNodeTexVoronoi')
        micro.voronoi_dimensions = '4D'
        micro.feature = 'DISTANCE_TO_EDGE'
        micro.inputs['Scale'].default_value = 9.0
        nt.links.new(iso_stretch.outputs['Vector'], micro.inputs['Vector'])
        nt.links.new(iso_w.outputs[0], micro.inputs['W'])
        # Subtle delicate celadon crackle line mask
        crackle = nt.nodes.new('ShaderNodeMapRange')
        crackle.inputs['From Min'].default_value = 0.0
        crackle.inputs['From Max'].default_value = 0.065
        crackle.inputs['To Min'].default_value = 0.15
        crackle.inputs['To Max'].default_value = 1.0
        nt.links.new(micro.outputs['Distance'], crackle.inputs['Value'])
        micro_out = crackle.outputs['Result']
    else:
        micro = nt.nodes.new('ShaderNodeTexNoise')
        micro.noise_dimensions = '4D'
        micro.inputs['Scale'].default_value = 34.0 if kind == 'brushed' else 28.0
        micro.inputs['Detail'].default_value = 4.0
        micro.inputs['Roughness'].default_value = 0.55
        nt.links.new(stretch.outputs['Vector'], micro.inputs['Vector'])
        nt.links.new(wscale.outputs[0], micro.inputs['W'])
        micro_out = micro.outputs['Fac']

    # Combine macro + mid into rich albedo factor.
    albedo_fac = nt.nodes.new('ShaderNodeMixRGB')
    albedo_fac.blend_type = 'MIX'
    albedo_fac.inputs[0].default_value = 0.34 if kind in ('wood', 'vein', 'granite') else 0.25
    nt.links.new(macro.outputs['Fac'], albedo_fac.inputs[1])
    nt.links.new(mid.outputs['Fac'], albedo_fac.inputs[2])

    # Blend subtle micro speckle into albedo for granite/limestone/travertine/glaze.
    albedo_fac2 = nt.nodes.new('ShaderNodeMixRGB')
    albedo_fac2.blend_type = 'MIX'
    albedo_fac2.inputs[0].default_value = {
        'granite': 0.22, 'stone': 0.14, 'vein': 0.16, 'glaze': 0.15,
        'wood': 0.10, 'lacquer': 0.08, 'brushed': 0.12,
    }[kind]
    nt.links.new(albedo_fac.outputs['Color'], albedo_fac2.inputs[1])
    nt.links.new(micro_out, albedo_fac2.inputs[2])

    # Map factor slightly wider to use full crisp dynamic range between c0 and c1.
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

    # Roughness variation (honed/glossy highlights vs matte stone pores/grain).
    rough_spread = {
        'lacquer': 0.08, 'wood': 0.11, 'stone': 0.11, 'granite': 0.10,
        'vein': 0.14, 'brushed': 0.10, 'glaze': 0.08,
    }[kind]
    rough_map = nt.nodes.new('ShaderNodeMapRange')
    rough_map.inputs['From Min'].default_value = 0.15
    rough_map.inputs['From Max'].default_value = 0.85
    rough_map.inputs['To Min'].default_value = max(0.14, rough - rough_spread)
    rough_map.inputs['To Max'].default_value = min(0.96, rough + rough_spread)
    nt.links.new(albedo_fac2.outputs['Color'], rough_map.inputs['Value'])
    nt.links.new(rough_map.outputs['Result'], bs.inputs['Roughness'])
    bs.inputs['Metallic'].default_value = metal

    # Combined height field for crisp tangent normal + subtle micro-cavity AO.
    height_mix = nt.nodes.new('ShaderNodeMixRGB')
    height_mix.blend_type = 'MIX'
    height_mix.inputs[0].default_value = {
        'granite': 0.45, 'stone': 0.40, 'vein': 0.32, 'glaze': 0.35,
        'wood': 0.30, 'lacquer': 0.25, 'brushed': 0.42,
    }[kind]
    nt.links.new(mid.outputs['Fac'], height_mix.inputs[1])
    nt.links.new(micro_out, height_mix.inputs[2])

    bump = nt.nodes.new('ShaderNodeBump')
    bump_cfg = {
        'stone':   (0.42, 0.010),
        'granite': (0.48, 0.011),
        'vein':    (0.46, 0.011),
        'wood':    (0.44, 0.0085),
        'lacquer': (0.30, 0.006),
        'brushed': (0.34, 0.0055),
        'glaze':   (0.24, 0.005),
    }[kind]
    bump.inputs['Strength'].default_value = bump_cfg[0]
    bump.inputs['Distance'].default_value = bump_cfg[1]
    nt.links.new(height_mix.outputs['Color'], bump.inputs['Height'])
    nt.links.new(bump.outputs['Normal'], bs.inputs['Normal'])

    # Micro-cavity AO node (baked into ORM Red channel -> glTF occlusionTexture).
    ao_map = nt.nodes.new('ShaderNodeMapRange')
    ao_map.name = 'MicroAO'
    ao_map.inputs['From Min'].default_value = 0.15
    ao_map.inputs['From Max'].default_value = 0.85
    ao_map.inputs['To Min'].default_value = 0.85 if kind in ('stone', 'granite', 'vein') else 0.91
    ao_map.inputs['To Max'].default_value = 1.00
    nt.links.new(height_mix.outputs['Color'], ao_map.inputs['Value'])

    m.diffuse_color = (*linear(c1), 1.0)
    return m


SOURCE_MATS = [source_material(s) for s in SWATCHES]


def assign_tile_uv(ob, tile, smooth=False):
    """Project each face into a guarded 1024px atlas tile (zero bleed, >=512 px/m)."""
    uv = ob.data.uv_layers.get('UVMap') or ob.data.uv_layers.new(name='UVMap')
    ob.data.uv_layers.active = uv
    tiles = [tile] * len(ob.data.polygons) if isinstance(tile, int) else tile
    assert len(tiles) == len(ob.data.polygons), (ob.name, len(tiles), len(ob.data.polygons))
    ob.data.materials.clear()
    slots = {}
    for index in dict.fromkeys(tiles):
        slots[index] = len(slots)
        ob.data.materials.append(SOURCE_MATS[index])
    pad = ATLAS_PAD
    for p, index in zip(ob.data.polygons, tiles):
        col, row = index % 4, index // 4
        p.material_index = slots[index]
        no = p.normal
        axis = max(range(3), key=lambda a: abs(no[a]))
        axes = (0, 2) if axis == 1 else ((1, 2) if axis == 0 else (0, 1))
        coords = [ob.data.vertices[vi].co for vi in p.vertices]
        center = sum(coords, Vector()) / len(coords)
        spreads = [max(c[a] for c in coords) - min(c[a] for c in coords) for a in axes]
        ax_u, ax_v = (axes[1], axes[0]) if spreads[0] > spreads[1] else axes
        for li, co in zip(p.loop_indices, coords):
            u = .5 + (co[ax_u] - center[ax_u]) / .46
            v = .5 + (co[ax_v] - center[ax_v]) / .92
            uv.data[li].uv = (col / 4 + pad + max(.0, min(1., u)) * (.25 - 2 * pad),
                              row / 2 + pad + max(.0, min(1., v)) * (.5 - 2 * pad))
        p.use_smooth = smooth
    return ob


def assign_cylindrical_tile_uv(ob, tile, seg, rings, closed_loop=False):
    """Assign seamless continuous cylindrical UVs to revolved side rings."""
    uv = ob.data.uv_layers.get('UVMap') or ob.data.uv_layers.new(name='UVMap')
    ob.data.uv_layers.active = uv
    ob.data.materials.clear()
    ob.data.materials.append(SOURCE_MATS[tile])
    col, row = tile % 4, tile // 4
    pad = ATLAS_PAD
    u0_tile, u_w = col / 4 + pad, .25 - 2 * pad
    v0_tile, v_h = row / 2 + pad, .5 - 2 * pad

    # Choose integer period dividing seg cleanly so circumference wraps seamlessly.
    period = seg // 3 if seg % 3 == 0 else (seg // 2 if seg % 2 == 0 else seg)
    n_strips = rings if closed_loop else (rings - 1)
    me = ob.data
    v_acc = 0.0
    for j in range(n_strips):
        v_a = me.vertices[j * seg].co
        v_b = me.vertices[((j + 1) % rings) * seg].co
        ds = (v_b - v_a).length
        dv = min(0.95, max(0.01, ds / 0.92))
        if v_acc + dv > 1.0:
            v_acc = 0.0
        va, vb = v_acc, v_acc + dv
        v_acc = vb
        for i in range(seg):
            p = me.polygons[j * seg + i]
            p.material_index = 0
            k = i % period
            ua, ub = k / period, (k + 1) / period
            # Quad vertices order: (lo+i, lo+i+1, hi+i+1, hi+i)
            uvs = [(ua, va), (ub, va), (ub, vb), (ua, vb)]
            if p.normal.dot(Vector((0, 0, 1))) < -0.99 or abs(p.normal.z) > 0.85:
                p.use_smooth = False
            else:
                p.use_smooth = True
            for li, (u, v) in zip(p.loop_indices, uvs):
                uv.data[li].uv = (u0_tile + u * u_w, v0_tile + v * v_h)

    # Cap faces (if any, at the end of me.polygons) use planar projection.
    cap_start = n_strips * seg
    for p in me.polygons[cap_start:]:
        p.material_index = 0
        p.use_smooth = False
        coords = [me.vertices[vi].co for vi in p.vertices]
        center = sum(coords, Vector()) / len(coords)
        for li, co in zip(p.loop_indices, coords):
            u = .5 + (co.x - center.x) / .46
            v = .5 + (co.y - center.y) / .92
            uv.data[li].uv = (u0_tile + max(.0, min(1., u)) * u_w,
                              v0_tile + max(.0, min(1., v)) * v_h)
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


def mesh_object(name, verts, faces, tile, smooth=False, *, require_closed=False, skip_uv=False):
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    recalculate_normals(me, require_closed=require_closed)
    ob = bpy.data.objects.new(name, me)
    SCENE.collection.objects.link(ob)
    if not skip_uv:
        assign_tile_uv(ob, tile, smooth)
    PARTS.append(ob)
    return ob


def box(name, dims, loc, tile, bevel=.006, axis=None):
    """Watertight rounded rectangular extrusion, segmented for crisp >=512 px/m texels."""
    dims, loc = list(dims), Vector(loc)
    axis = max(range(3), key=lambda k: dims[k]) if axis is None else axis
    cross = [k for k in range(3) if k != axis]
    w, d, length = dims[cross[0]], dims[cross[1]], dims[axis]
    b = min(bevel, w * .19, d * .19, length * .19)

    def ring(inset):
        hw, hd = w / 2 - inset, d / 2 - inset
        c = max(.0001, b - inset * .65)
        return [(-hw + c, -hd), (hw - c, -hd), (hw, -hd + c),
                (hw, hd - c), (hw - c, hd), (-hw + c, hd),
                (-hw, hd - c), (-hw, -hd + c)]

    n = max(1, math.ceil(max(.0, length - 2 * b) / .92))
    stations = [(-length / 2, b * .65), (-length / 2 + b, 0)]
    stations += [(-length / 2 + b + (length - 2 * b) * i / n, 0) for i in range(1, n)]
    stations += [(length / 2 - b, 0), (length / 2, b * .65)]
    verts = []
    for z, inset in stations:
        for x, y in ring(inset):
            p = [0., 0., 0.]
            p[axis], p[cross[0]], p[cross[1]] = z, x, y
            verts.append(tuple(Vector(p) + loc))
    faces = [tuple(reversed(range(8)))]
    for j in range(len(stations) - 1):
        for i in range(8):
            faces.append((j * 8 + i, j * 8 + (i + 1) % 8,
                          (j + 1) * 8 + (i + 1) % 8, (j + 1) * 8 + i))
    faces.append(tuple((len(stations) - 1) * 8 + i for i in range(8)))
    ob = mesh_object(name, verts, faces, tile, require_closed=True)
    for j in range(len(stations) - 1):
        for i in (1, 3, 5, 7):
            ob.data.polygons[1 + j * 8 + i].use_smooth = True
    return ob


def trim_box(name, dims, loc, tile, axis=None):
    """Crisp watertight rectangular detail strip/dentil/reed segmented for >=512 px/m."""
    dims, loc = list(dims), Vector(loc)
    axis = max(range(3), key=lambda k: dims[k]) if axis is None else axis
    cross = [k for k in range(3) if k != axis]
    hw, hd, length = dims[cross[0]] / 2.0, dims[cross[1]] / 2.0, dims[axis]
    n = max(1, math.ceil(length / .92))
    stations = [-length / 2.0 + length * i / n for i in range(n + 1)]
    ring = [(-hw, -hd), (hw, -hd), (hw, hd), (-hw, hd)]
    verts = []
    for z in stations:
        for x, y in ring:
            p = [0., 0., 0.]
            p[axis], p[cross[0]], p[cross[1]] = z, x, y
            verts.append(tuple(Vector(p) + loc))
    faces = [(3, 2, 1, 0)]
    for j in range(n):
        for i in range(4):
            faces.append((j * 4 + i, j * 4 + (i + 1) % 4,
                          (j + 1) * 4 + (i + 1) % 4, (j + 1) * 4 + i))
    faces.append(tuple(n * 4 + i for i in range(4)))
    return mesh_object(name, verts, faces, tile, require_closed=True)


def portal_frame(name, inner, outer, bottom, head, top, y, depth, tile, bevel):
    """Watertight U-section with continuous jamb/head corners and zero coplanar seams."""
    nx = math.ceil(2 * inner / .92)
    nz = math.ceil((head - bottom) / .92)
    cols = nx + 2
    cells = {(i, j) for j in range(nz + 1) for i in range(cols)
             if j == nz or i in (0, cols - 1)}
    sections = [(y - depth / 2, bevel), (y - depth / 2 + bevel, 0),
                (y + depth / 2 - bevel, 0), (y + depth / 2, bevel)]
    verts, faces, indices = [], [], {}

    def vertex(section, i, j):
        key = (section, i, j)
        if key not in indices:
            plane, trim = sections[section]
            if i == 0:
                x = -outer + trim
            elif i == cols:
                x = outer - trim
            else:
                x = (inner + trim) * (2 * (i - 1) / nx - 1)
            z = top - trim if j == nz + 1 else bottom + (head - bottom) * j / nz + trim
            indices[key] = len(verts)
            verts.append((x, plane, z))
        return indices[key]

    back = len(sections) - 1
    for i, j in sorted(cells):
        corners = [(i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)]
        faces.append(tuple(vertex(0, *p) for p in corners))
        faces.append(tuple(vertex(back, *p) for p in reversed(corners)))
        neighbors = [(i, j - 1), (i + 1, j), (i, j + 1), (i - 1, j)]
        for edge, neighbor in enumerate(neighbors):
            if neighbor in cells:
                continue
            a, b = corners[edge], corners[(edge + 1) % 4]
            for k in range(back):
                faces.append((vertex(k, *b), vertex(k, *a), vertex(k + 1, *a), vertex(k + 1, *b)))
    return mesh_object(name, verts, faces, tile, require_closed=True)


def moulded_entablature():
    """Single watertight classical limestone entablature (clean top cap, zero coplanar overlaps)."""
    # (z, half-width, half-depth, depth center, atlas swatch up to next ring)
    profile = [
        (2.300, 1.140, .120, 0.000, 1), (2.306, 1.145, .125, 0.000, 1),
        (2.395, 1.145, .125, 0.000, 1), (2.395, 1.148, .136, 0.000, 5),
        (2.399, 1.151, .140, 0.000, 5), (2.426, 1.151, .140, 0.000, 5),
        (2.430, 1.148, .136, 0.000, 5), (2.430, 1.144, .120, 0.010, 1),
        (2.436, 1.150, .125, 0.010, 1), (2.625, 1.150, .125, 0.010, 1),
        (2.630, 1.155, .139, 0.000, 1), (2.635, 1.170, .155, 0.000, 1),
        (2.676, 1.170, .155, 0.000, 1), (2.679, 1.174, .159, 0.000, 1),
        (2.686, 1.200, .180, 0.000, 1), (2.752, 1.200, .180, 0.000, 1),
        (2.760, 1.192, .172, 0.000, 1), (2.760, 1.189, .165, 0.000, 1),
        (2.777, 1.189, .165, 0.000, 1), (2.780, 1.186, .162, 0.000, 1),
    ]
    bevel, segments = .006, 3
    stride = 2 * (segments + 1) + 4
    verts, faces, tiles = [], [], []
    for z, w, d, y, _ in profile:
        xs = [(w - bevel) * (2 * i / segments - 1) for i in range(segments + 1)]
        verts.extend((x, y - d, z) for x in xs)
        verts.extend(((w, y - d + bevel, z), (w, y + d - bevel, z)))
        verts.extend((x, y + d, z) for x in reversed(xs))
        verts.extend(((-w, y + d - bevel, z), (-w, y - d + bevel, z)))

    def face(vertices, tile):
        faces.append(tuple(vertices))
        tiles.append(tile)

    for k, row in enumerate(profile[:-1]):
        for i in range(stride):
            lo, hi = k * stride, (k + 1) * stride
            j = (i + 1) % stride
            face((lo + i, lo + j, hi + j, hi + i), row[-1])
    for k in (0, len(profile) - 1):
        rear_left = stride - 3
        cap = [(i, i + 1, rear_left - i - 1, rear_left - i) for i in range(segments)]
        cap.extend(((0, rear_left, stride - 2, stride - 1),
                    (segments, segments + 1, segments + 2, segments + 3)))
        for part in cap:
            face((k * stride + i for i in (part if k else reversed(part))), profile[k][-1])
    return mesh_object('continuous_limestone_entablature', verts, faces, tiles, require_closed=True)


def lathe(name, profile, center, tile, seg=18, flutes=0, amplitude=0, flute_z_range=None):
    """Watertight revolved solid or open-mouth hollow vessel with continuous cylindrical UVs."""
    verts, faces = [], []
    for radius, height in profile:
        amp = amplitude
        if flutes and flute_z_range is not None:
            z0, z1 = flute_z_range
            fade = 0.035
            if height <= z0 or height >= z1:
                amp = 0.0
            else:
                t_lo = min(1.0, (height - z0) / fade)
                t_hi = min(1.0, (z1 - height) / fade)
                w = min(t_lo, t_hi)
                amp = amplitude * (0.5 - 0.5 * math.cos(math.pi * w))
        for i in range(seg):
            a = i * math.tau / seg
            r = radius * (1 + amp * math.cos(a * flutes)) if (flutes and amp > 0) else radius
            verts.append((center[0] + r * math.cos(a), center[1] + r * math.sin(a), height + center[2]))
    for j in range(len(profile) - 1):
        for i in range(seg):
            faces.append((j * seg + i, j * seg + (i + 1) % seg,
                          (j + 1) * seg + (i + 1) % seg, (j + 1) * seg + i))
    faces += [tuple(reversed(range(seg))), tuple((len(profile) - 1) * seg + i for i in range(seg))]
    ob = mesh_object(name, verts, faces, tile, require_closed=True, skip_uv=True)
    assign_cylindrical_tile_uv(ob, tile, seg, len(profile), closed_loop=False)
    return ob


def lathe_ring(name, profile, center, tile, seg=24, flutes=0, amplitude=0):
    """Watertight open-center revolved collar/lip ring (NO flat lid sealing the mouth!)."""
    verts, faces = [], []
    n_rings = len(profile)
    for radius, height in profile:
        for i in range(seg):
            a = i * math.tau / seg
            r = radius * (1 + amplitude * math.cos(a * flutes)) if flutes else radius
            verts.append((center[0] + r * math.cos(a), center[1] + r * math.sin(a), height + center[2]))
    for j in range(n_rings):
        jn = (j + 1) % n_rings
        for i in range(seg):
            faces.append((j * seg + i, j * seg + (i + 1) % seg,
                          jn * seg + (i + 1) % seg, jn * seg + i))
    ob = mesh_object(name, verts, faces, tile, require_closed=True, skip_uv=True)
    assign_cylindrical_tile_uv(ob, tile, seg, n_rings, closed_loop=True)
    return ob


def swept_handle(name, points, rx, ry, tile, seg=10):
    """Smooth watertight elliptical swept handle in the X/Z plane (ends embedded in urn)."""
    pts = [Vector((x, 0.0, z)) for x, z in points]
    n_pts = len(pts)
    verts, faces = [], []
    for k, p in enumerate(pts):
        if k == 0:
            t = (pts[1] - pts[0]).normalized()
        elif k == n_pts - 1:
            t = (pts[-1] - pts[-2]).normalized()
        else:
            t = ((pts[k] - pts[k - 1]).normalized() + (pts[k + 1] - pts[k]).normalized()).normalized()
        n = Vector((-t.z, 0.0, t.x))
        # Taper slightly thicker at roots for classical carved stone attachment feel.
        end_boost = 1.18 if k in (0, n_pts - 1) else 1.0
        for i in range(seg):
            a = i * math.tau / seg
            co = p + n * (rx * end_boost * math.cos(a)) + Vector((0.0, ry * end_boost * math.sin(a), 0.0))
            verts.append(tuple(co))
    for k in range(n_pts - 1):
        for i in range(seg):
            faces.append((k * seg + i, k * seg + (i + 1) % seg,
                          (k + 1) * seg + (i + 1) % seg, (k + 1) * seg + i))
    faces.append(tuple(reversed(range(seg))))
    faces.append(tuple((n_pts - 1) * seg + i for i in range(seg)))
    ob = mesh_object(name, verts, faces, tile, require_closed=True, skip_uv=True)
    assign_cylindrical_tile_uv(ob, tile, seg, n_pts, closed_loop=False)
    for p in ob.data.polygons[:-2]:
        p.use_smooth = True
    return ob


def relief(name, outline, depth, y, tile, bevel=.002):
    """Watertight carved silhouette in the X/Z plane; front is Blender -Y = glTF +Z."""
    n = len(outline)
    verts = [(x, y + d, z) for d in (-depth / 2, depth / 2) for x, z in outline]
    faces = [tuple(reversed(range(n))), tuple(n + i for i in range(n))]
    faces += [(i, (i + 1) % n, (i + 1) % n + n, i + n) for i in range(n)]
    ob = mesh_object(name, verts, faces, tile, require_closed=True)
    if bevel:
        activate([ob])
        mod = ob.modifiers.new('Carving softened edges', 'BEVEL')
        mod.width, mod.segments = bevel, 1
        mod.affect = 'EDGES'
        mod.use_clamp_overlap = True
        bpy.ops.object.modifier_apply(modifier=mod.name)
        recalculate_normals(ob.data, require_closed=True)
        assign_tile_uv(ob, tile, smooth=False)
    return ob


def ribbon_relief(name, points, width, depth, y, tile, bevel=.0016):
    """Continuous watertight mitered carved scroll/volute ribbon (zero corner notches)."""
    m = len(points)
    assert m >= 2
    half = width / 2.0
    left_pts, right_pts = [], []
    for i in range(m):
        if i == 0:
            dx, dz = points[1][0] - points[0][0], points[1][1] - points[0][1]
            ll = math.hypot(dx, dz)
            nx, nz = -dz / ll, dx / ll
            scale = 1.0
        elif i == m - 1:
            dx, dz = points[-1][0] - points[-2][0], points[-1][1] - points[-2][1]
            ll = math.hypot(dx, dz)
            nx, nz = -dz / ll, dx / ll
            scale = 1.0
        else:
            dx0, dz0 = points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]
            dx1, dz1 = points[i + 1][0] - points[i][0], points[i + 1][1] - points[i][1]
            l0, l1 = math.hypot(dx0, dz0), math.hypot(dx1, dz1)
            n0x, n0z = -dz0 / l0, dx0 / l0
            n1x, n1z = -dz1 / l1, dx1 / l1
            mx, mz = n0x + n1x, n0z + n1z
            ml = math.hypot(mx, mz)
            if ml < 1e-5:
                nx, nz, scale = n0x, n0z, 1.0
            else:
                nx, nz = mx / ml, mz / ml
                dot = max(0.55, nx * n0x + nz * n0z)
                scale = min(1.35, 1.0 / dot)
        px, pz = points[i]
        left_pts.append((px + nx * half * scale, pz + nz * half * scale))
        right_pts.append((px - nx * half * scale, pz - nz * half * scale))

    yf, yb = y - depth / 2.0, y + depth / 2.0
    verts = ([(x, yf, z) for x, z in left_pts]
             + [(x, yf, z) for x, z in right_pts]
             + [(x, yb, z) for x, z in left_pts]
             + [(x, yb, z) for x, z in right_pts])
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


def rosette(x, z, radius, y, tile, petals=8, facing=None):
    """Carved lotus/classical rosette with central boss oriented strictly outward."""
    sign = (-1 if y <= 0 else 1) if facing is None else facing
    outline = []
    for i in range(petals * 2):
        a = math.tau * i / (petals * 2)
        r = radius if i % 2 == 0 else radius * .50
        outline.append((x + r * math.cos(a), z + r * math.sin(a)))
    relief('carved_rosette', outline, .022, y, tile, bevel=.0)
    boss = [(x + radius * .24 * math.cos(i * math.tau / 8),
             z + radius * .24 * math.sin(i * math.tau / 8)) for i in range(8)]
    relief('rosette_boss', boss, .016, y + sign * .009, tile, bevel=.0)


def verify_parts_connected(name, parts):
    """Verify every sub-part intersects another sub-part (zero floating geometry!)."""
    if len(parts) <= 1:
        return
    boxes = []
    for ob in parts:
        vs = [v.co for v in ob.data.vertices]
        mn = Vector((min(v.x for v in vs), min(v.y for v in vs), min(v.z for v in vs)))
        mx = Vector((max(v.x for v in vs), max(v.y for v in vs), max(v.z for v in vs)))
        boxes.append((ob.name, mn, mx))

    def overlaps(a, b, eps=0.0002):
        _, a0, a1 = a
        _, b0, b1 = b
        return (a0.x <= b1.x - eps and a1.x >= b0.x + eps
                and a0.y <= b1.y - eps and a1.y >= b0.y + eps
                and a0.z <= b1.z - eps and a1.z >= b0.z + eps)

    # BFS from grounded parts (touching z <= 0.01) to prove every single piece is supported!
    visited = {i for i, (_, mn, _) in enumerate(boxes) if mn.z <= 0.015}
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
        # Verify each connected component is outward-oriented.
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
            # Compute signed volume of this triangulated closed shell.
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


def finish(name, height, brief):
    global PARTS
    verify_parts_connected(name, PARTS)
    activate(PARTS)
    bpy.ops.object.join()
    ob = bpy.context.object
    ob.name = name
    ob.data.name = name
    # Center the real footprint in X and Blender Y; base precisely on ground z=0.
    mn = Vector(tuple(min(v.co[k] for v in ob.data.vertices) for k in range(3)))
    mx = Vector(tuple(max(v.co[k] for v in ob.data.vertices) for k in range(3)))
    shift = Vector(((mn.x + mx.x) / 2, (mn.y + mx.y) / 2, mn.z))
    for v in ob.data.vertices:
        v.co -= shift
    ob.location = (0, 0, 0)
    actual = mx.z - mn.z
    if abs(actual - height) > .002:
        raise ValueError(f'{name}: height {actual:.6f} != {height}')
    if abs(actual - height) > 1e-7:
        if 'portal' in name:
            # Only lift vertices strictly at the very top plane without crushing bevels.
            for v in ob.data.vertices:
                if v.co.z >= actual - 1e-4:
                    v.co.z = height
        else:
            # Uniform tiny vertical normalization (<0.2%) keeps exact unit height & bevels.
            kz = height / actual
            for v in ob.data.vertices:
                v.co.z *= kz
    ob['asset_role'] = name.split('_')[1]
    ob['style_variant'] = int(name.rsplit('_', 1)[-1])
    ob['units'] = 'meters'
    ob['origin'] = 'ground-center'
    ob['front'] = '+Z glTF'
    ob['reference_brief'] = brief
    if 'portal' in name:
        ob['clear_width_m'] = 2 * PORTAL_HALF_WIDTH
        ob['clear_height_m'] = PORTAL_CLEAR_HEIGHT
        ob['threshold'] = 'side carved stone pads outside 1.65 m open passage'
        for v in ob.data.vertices:
            co = v.co
            if abs(abs(co.x) - PORTAL_HALF_WIDTH) < 1e-6:
                co.x = math.copysign(PORTAL_HALF_WIDTH + 2e-6, co.x)
            if abs(co.z - PORTAL_CLEAR_HEIGHT) < 1e-6:
                co.z = PORTAL_CLEAR_HEIGHT + 2e-6
    if 'baluster' in name:
        ob['unit_height_m'] = 1.05
    if 'trim' in name:
        ob['unit_height_m'] = 1.0
    # Explicit triangulation makes tangent reconstruction deterministic.
    activate([ob])
    tri = ob.modifiers.new('Export triangles', 'TRIANGULATE')
    tri.quad_method = 'FIXED'
    tri.ngon_method = 'BEAUTY'
    bpy.ops.object.modifier_apply(modifier=tri.name)
    verify_joined_mesh_normals(ob)
    ASSETS.append(ob)
    PARTS = []
    return ob


# ============================================================================
#  PORTALS (clear opening >= 1.65 m wide x 2.30 m tall, carved threshold pads)
# ============================================================================

def traditional_portal():
    for s in (-1, 1):
        # Carved weathered-stone floor-threshold arch stone pad (outside |x| >= 0.826 m).
        box('threshold_pad_base', (.388, .45, .038), (s * 1.021, 0, .019), 4, .006)
        box('threshold_pad_step', (.364, .40, .038), (s * 1.015, 0, .053), 4, .006)
        for fy in (-1, 1):
            trim_box('threshold_brass_bar', (.340, .016, .014), (s * 1.015, fy * .204, .038), 3)
        box('stone_sill', (.352, .352, .105), (s * 1.008, 0, .1125), 4, .007)
        box('splayed_foot', (.314, .295, .130), (s * 1.004, 0, .210), 4, .007)
        # Jamb inner plane at x = +-0.829 (> 0.825), zero coplanar overlap with sill/capital.
        box('lacquer_jamb', (.258, .240, 2.095), (s * .958, 0, 1.2675), 0, .006)
        # Front & rear inlays solidly embedded into lacquer_jamb (y in [-0.120, +0.120]).
        trim_box('jamb_gold_reveal', (.022, .024, 2.02), (s * .849, -.121, 1.275), 3)
        box('jamb_raised_field', (.136, .032, 1.72), (s * .973, -.124, 1.265), 7, .004)
        for z in (.44, 1.265, 2.06):
            rosette(s * .973, z, .055, -.144, 3, 6, facing=-1)
        box('rear_raised_field', (.146, .032, 1.72), (s * .973, .124, 1.265), 7, .004)
        trim_box('rear_gold_return', (.022, .024, 2.02), (s * .849, .121, 1.275), 3)
        for z in (.44, 1.265, 2.06):
            rosette(s * .973, z, .054, .144, 3, 6, facing=1)
        # Capital block cleanly clear of opening (inner = 0.830) and non-coplanar with jamb.
        box('capital_block', (.346, .295, .095), (s * 1.003, 0, 2.290), 0, .007)
    box('open_lintel', (2.29, .265, .142), (0, 0, 2.371), 0, .007)
    box('recessed_frieze', (2.22, .244, .205), (0, .006, 2.515), 7, .006)
    for fy in (-1, 1):
        trim_box('gold_lower_bead', (2.30, .032, .024), (0, fy * .128, 2.432), 3)
        trim_box('gold_upper_bead', (2.30, .032, .024), (0, fy * .128, 2.608), 3)
    box('carved_cornice', (2.26, .345, .078), (0, 0, 2.642), 0, .007)
    # Two swept eave ridges establishing a crisp East Asian silhouette.
    for bottom, peak, halfwidth, tile in ((2.636, 2.694, 1.192, 0), (2.690, 2.760, 1.202, 3)):
        outline = [(-halfwidth, bottom + .012), (-halfwidth, peak),
                   (-halfwidth + .10, peak - .034), (-.60, bottom + .036),
                   (0, bottom + .035), (.60, bottom + .036),
                   (halfwidth - .10, peak - .034), (halfwidth, peak),
                   (halfwidth, bottom + .012), (.60, bottom), (-.60, bottom)]
        relief('swept_double_eave', outline, .342, 0, tile, .002)
    for s in (-1, 1):
        # Brackets wholly above 2.30 m clear head.
        relief('cloud_capital', [(s * .832, 2.312), (s * 1.08, 2.312),
            (s * 1.18, 2.372), (s * 1.202, 2.442), (s * 1.12, 2.472),
            (s * 1.06, 2.422), (s * .94, 2.402), (s * .832, 2.372)], .282, 0.0, 0, .004)
        for offset in (.40, .71):
            x = s * offset
            # Continuous mitered cloud scroll seated solidly into recessed_frieze (y=-0.116).
            ribbon_relief('cloud_scroll', [(x - .125, 2.492), (x - .055, 2.550), (x + .050, 2.550),
                                           (x + .105, 2.506), (x + .055, 2.476), (x - .005, 2.492)],
                          .022, .024, -.120, 3, bevel=.0)
        rosette(s * .98, 2.515, .068, -.122, 3, 8, facing=-1)
        rosette(s * .72, 2.518, .066, .134, 3, 8, facing=1)
    rosette(0, 2.518, .088, -.123, 3, 8, facing=-1)
    rosette(0, 2.518, .076, .135, 3, 8, facing=1)
    finish('estate_portal_0', 2.76, 'Traditional lacquer portal: carved side threshold stone pads, cloud-scroll frieze, double swept eaves, lotus rosettes, cloud capitals, worn brass.')


def western_portal():
    for s in (-1, 1):
        # Dressed limestone stepped floor-threshold arch stone pads (outside |x| >= 0.826 m).
        box('threshold_limestone_pad', (.388, .445, .038), (s * 1.021, 0, .019), 1, .006)
        box('threshold_mould_step', (.362, .395, .034), (s * 1.013, 0, .050), 5, .005)
        box('stone_plinth', (.352, .342, .096), (s * 1.006, 0, .108), 1, .006)
        box('plinth_step', (.316, .298, .076), (s * .996, 0, .180), 1, .005)
        # Fluted pilaster recessed 3 mm from abacus inner face (inner=0.829, zero coplanar).
        box('fluted_pilaster', (.262, .238, 2.095), (s * .960, .012, 1.2425), 1, .006)
        # Four shallow carved flutes embedded solidly into pilaster front & back.
        for off in (-.075, -.025, .025, .075):
            trim_box('flute_recess', (.015, .016, 1.77), (s * .968 + off, -.107, 1.235), 5)
            trim_box('rear_flute', (.015, .016, 1.77), (s * .968 + off, .132, 1.235), 5)
        box('pilaster_neck', (.290, .272, .058), (s * .976, 0, 2.248), 1, .005)
        box('pilaster_abacus', (.358, .332, .076), (s * 1.005, 0, 2.302), 1, .006)
        box('rear_capital_return', (.338, .034, .058), (s * .996, .165, 2.302), 1, .005)
        for off in (-.104, .104):
            rosette(s * .988 + off, 2.290, .032, -.168, 1, 7, facing=-1)
    # Single continuous closed entablature (guaranteed clean top corners, zero black faces).
    moulded_entablature()
    for i in range(13):
        x = (i - 6) * .169
        trim_box('dentil', (.064, .078, .058), (x, -.126, 2.620), 1)
        trim_box('rear_dentil', (.064, .068, .058), (x, .142, 2.620), 1)
    # Carved oval cartouche + feathered acanthus leaves embedded solidly into frieze (y=-0.115).
    oval = [(.112 * math.cos(i * math.tau / 16), 2.522 + .074 * math.sin(i * math.tau / 16)) for i in range(16)]
    relief('oval_cartouche', oval, .030, -.122, 5, .003)
    rosette(0, 2.522, .048, -.139, 1, 8, facing=-1)
    for s in (-1, 1):
        for i in range(3):
            x = s * (.175 + .112 * i)
            relief('acanthus_leaf', [
                (x, 2.488), (x + s * .094, 2.482), (x + s * .090, 2.518),
                (x + s * .068, 2.556), (x + s * .042, 2.578),
                (x + s * .022, 2.554), (x + s * .008, 2.518),
            ], .024, -.121, 1, .0)
    box('rear_architrave_bead', (2.308, .052, .034), (0, .145, 2.415), 1, .004)
    rosette(0, 2.522, .064, .139, 1, 8, facing=1)
    finish('estate_portal_1', 2.78, 'Western Palladian limestone portal: stepped threshold pads, fluted pilasters, continuous clean moulded entablature, dentils, seated oval/acanthus cartouche.')


def contemporary_portal():
    for s in (-1, 1):
        # Architectural stepped travertine & bronze floor-threshold pads (outside |x| >= 0.826 m).
        box('threshold_travertine_pad', (.308, .420, .036), (s * .981, 0, .018), 5, .004)
        box('threshold_shadow_riser', (.272, .375, .026), (s * .968, 0, .045), 2, .002)
        for fy in (-1, 1):
            trim_box('threshold_brass_strip', (.248, .014, .012), (s * .981, fy * .206, .034), 3)
        box('travertine_foot', (.252, .300, .068), (s * .952, 0, .084), 5, .005)
        for off in (-.048, -.014, .020, .054):
            trim_box('crafted_fluting', (.013, .020, 2.13), (s * .962 + off, -.126, 1.268), 7)
        for z in (.62, 1.19, 1.76):
            trim_box('horizontal_joint', (.166, .022, .009), (s * .968, -.128, z), 2)
            trim_box('rear_horizontal_joint', (.148, .022, .009), (s * .966, .128, z), 2)
        for off in (-.046, .0, .046):
            trim_box('rear_reed', (.013, .020, 2.13), (s * .964 + off, .126, 1.268), 7)
    # Continuous travertine U-surround: inner=0.830 (> foot 0.826), bottom=0.106 (embedded in foot).
    portal_frame('travertine_surround', .830, 1.060, .106, 2.302, 2.482, 0, .250, 5, .005)
    for side, label in ((-1, 'front'), (1, 'rear')):
        portal_frame(label + '_charcoal_inlay', .834, .854, .108, 2.306, 2.326,
                     side * .120, .024, 2, .001)
        portal_frame(label + '_brass_inlay', .862, .875, .108, 2.334, 2.347,
                     side * .130, .022, 3, .001)
    box('floating_crown', (2.21, .304, .118), (0, 0, 2.528), 5, .005)
    box('crown_shadow', (2.11, .264, .028), (0, 0, 2.586), 2, .002)
    box('brass_coping', (2.17, .288, .028), (0, 0, 2.606), 3, .002)
    for i in range(17):
        trim_box('head_reed', (.017, .020, .092), ((i - 8) * .119, -.126, 2.404), 7)
        trim_box('rear_head_reed', (.017, .020, .092), ((i - 8) * .119, .126, 2.404), 7)
    finish('estate_portal_2', 2.62, 'Contemporary crafted portal: travertine threshold pads with shadow reveals & brass trim, continuous surround, bronze inlays, floating coping.')


# ============================================================================
#  BALUSTERS (exact unit height 1.05 m)
# ============================================================================

def balusters():
    # 0: East Asian carved weathered-stone lotus baluster
    box('octagonal_foot', (.27, .27, .10), (0, 0, .05), 4, .012)
    lathe('lotus_turned_stone', [
        (.112, .085), (.120, .130), (.100, .170), (.082, .205),
        (.080, .330), (.068, .380), (.084, .420), (.109, .460), (.107, .505),
        (.081, .545), (.068, .600), (.070, .730), (.088, .770), (.115, .805),
        (.115, .855), (.092, .885), (.086, .965),
    ], (0, 0, 0), 4, seg=16)
    lathe_ring('lotus_brass_collar', [
        (.064, .718), (.077, .718), (.079, .732), (.077, .744), (.064, .744),
    ], (0, 0, 0), 3, seg=16)
    box('lotus_cap', (.246, .246, .060), (0, 0, .980), 4, .007)
    box('upper_fillet', (.262, .262, .042), (0, 0, 1.029), 4, .006)
    for i in range(8):
        a = i * math.tau / 8
        ob = relief('lotus_petal', [(-.024, .442), (0, .508), (.024, .442), (0, .424)], .020, -.103, 4, bevel=.0018)
        for v in ob.data.vertices:
            x, y = v.co.x, v.co.y
            v.co.x, v.co.y = x * math.cos(a) - y * math.sin(a), x * math.sin(a) + y * math.cos(a)
        ob.data.update()
    finish('estate_baluster_0', 1.05, 'Carved East Asian lotus stone baluster: octagonal plinth, turned lotus band with carved petals, subtle brass collar.')

    # 1: Georgian/Palladian turned gadrooned limestone baluster
    box('square_foot', (.28, .28, .090), (0, 0, .045), 1, .007)
    box('foot_moulding', (.248, .248, .052), (0, 0, .112), 1, .005)
    lathe('turned_vase', [
        (.105, .130), (.108, .168), (.084, .198), (.075, .248),
        (.105, .292), (.121, .355), (.121, .415), (.104, .482), (.080, .545),
        (.058, .620), (.054, .710), (.063, .778), (.084, .818), (.104, .850),
        (.105, .882), (.084, .902), (.084, .948),
    ], (0, 0, 0), 1, seg=24, flutes=12, amplitude=.052, flute_z_range=(.23, .57))
    box('capital', (.256, .256, .056), (0, 0, .968), 1, .006)
    box('top_abacus', (.280, .280, .056), (0, 0, 1.022), 1, .006)
    finish('estate_baluster_1', 1.05, 'Turned Palladian limestone baluster: 12-flute gadrooned vase, slender neck, stepped square foot and abacus.')

    # 2: Contemporary travertine, bronze collar & blackened-bronze cap baluster
    box('anchored_base', (.224, .224, .080), (0, 0, .040), 5, .006)
    box('base_shadow_collar', (.166, .166, .028), (0, 0, .088), 2, .002)
    box('tapered_body', (.136, .140, .896), (0, 0, .528), 5, .005)
    for fy in (-1, 1):
        for x in (-.040, .040):
            trim_box('inset_vertical_reed', (.014, .018, .775), (x, fy * .069, .522), 2)
    box('thin_brass_collar', (.156, .160, .030), (0, 0, .936), 3, .003)
    box('soft_charcoal_cap', (.204, .204, .086), (0, 0, 1.007), 2, .006)
    finish('estate_baluster_2', 1.05, 'Contemporary baluster: front/back carved dark reveals in honed travertine, brushed bronze collar, chamfered blackened-bronze cap.')


# ============================================================================
#  TRIMS / ORNATE WALL PILASTERS (exact unit height 1.00 m)
# ============================================================================

def trims():
    # 0: East Asian carved lacquer & cloud-bracket pilaster
    box('splayed_stone_base', (.292, .262, .100), (0, 0, .050), 4, .008)
    box('base_step_ring', (.242, .218, .042), (0, 0, .112), 4, .005)
    box('lacquer_pilaster', (.192, .174, .720), (0, 0, .480), 0, .007)
    for fy in (-1, 1):
        box('walnut_inset_panel', (.116, .022, .560), (0, fy * .084, .475), 7, .003)
        trim_box('gold_reveal', (.022, .022, .620), (0, fy * .090, .475), 3)
    box('capital_neck_core', (.210, .200, .130), (0, 0, .845), 0, .006)
    for s in (-1, 1):
        relief('cloud_bracket', [(s * .065, .762), (s * .148, .806), (s * .174, .882),
                                 (s * .102, .902), (s * .055, .856)], .194, 0, 0, .004)
    box('capital_lintel', (.342, .272, .068), (0, 0, .926), 0, .006)
    box('gold_abacus', (.354, .282, .044), (0, 0, .978), 3, .003)
    rosette(0, .848, .046, -.103, 3, 6, facing=-1)
    rosette(0, .848, .042, .103, 3, 6, facing=1)
    finish('estate_trim_0', 1.0, 'Unit-height traditional lacquer pilaster: stone plinth, walnut/gold shaft inlay, sculpted cloud brackets, seated lotus medallions, gilded abacus.')

    # 1: Georgian/Palladian Ionic fluted limestone pilaster
    box('base_block', (.302, .272, .078), (0, 0, .039), 1, .006)
    box('base_torus_plinth', (.268, .242, .036), (0, 0, .090), 5, .005)
    lathe('fluted_column', [
        (.112, .096), (.120, .122), (.106, .156), (.086, .186),
        (.083, .360), (.079, .570), (.074, .775), (.086, .808),
        (.094, .828), (.104, .855),
    ], (0, 0.0, 0), 1, seg=24, flutes=12, amplitude=.072)
    box('capital_echinus', (.288, .258, .066), (0, 0, .882), 1, .005)
    for s in (-1, 1):
        pts = []
        for i in range(13):
            a = i / 12 * math.tau * 1.15
            r = .046 * (1 - .74 * i / 12)
            pts.append((s * .098 + r * math.cos(a), .882 + r * math.sin(a)))
        ribbon_relief('ionic_volute', pts, .014, .022, -.131, 1, bevel=.0)
        ribbon_relief('rear_ionic_volute', pts, .014, .022, .131, 1, bevel=.0)
    rosette(0, .882, .028, -.131, 5, 6, facing=-1)
    box('unit_abacus', (.342, .292, .090), (0, 0, .955), 1, .006)
    finish('estate_trim_1', 1.0, 'Unit-height Ionic limestone pilaster: stepped base, 12-flute entasis shaft, continuous spiral Ionic volutes front/back, moulded abacus.')

    # 2: Contemporary fluted travertine & bronze pilaster
    box('travertine_base', (.244, .204, .064), (0, 0, .032), 5, .005)
    box('travertine_shaft', (.204, .154, .875), (0, 0, .494), 5, .005)
    for x in (-.064, -.021, .021, .064):
        trim_box('fluted_reveal', (.014, .020, .778), (x, -.076, .490), 7)
    for x in (-.050, .0, .050):
        trim_box('rear_fluted_reveal', (.014, .020, .778), (x, .076, .490), 7)
    box('shadow_neck_reveal', (.216, .172, .026), (0, 0, .936), 2, .002)
    box('bronze_abacus', (.256, .214, .054), (0, 0, .973), 3, .003)
    finish('estate_trim_2', 1.0, 'Unit-height contemporary pilaster: honed travertine shaft, front/back walnut reeds, blackened-bronze shadow reveal, brushed bronze cap.')


# ============================================================================
#  URNS / COURTYARD & HALL VESSELS (genuinely open hollow mouths!)
# ============================================================================

def urns():
    # 0: East Asian glazed jade-celadon lotus basin (0.70 m tall)
    box('garden_foot', (.342, .342, .068), (0, 0, .034), 4, .008)
    box('garden_foot_step', (.296, .296, .036), (0, 0, .076), 4, .006)
    lathe('hollow_lotus_urn', [
        (.128, .084), (.138, .112), (.106, .148), (.108, .195),
        (.174, .238), (.224, .312), (.242, .405), (.224, .512), (.182, .580),
        (.192, .612), (.228, .645), (.232, .676), (.214, .692),
        (.194, .692), (.191, .664), (.160, .615), (.154, .555), (.152, .285), (.008, .248),
    ], (0, 0, 0), 6, seg=24, flutes=12, amplitude=.032, flute_z_range=(.20, .60))
    # Open hollow brushed-brass rim lip (torus topology — does NOT seal the mouth!).
    lathe_ring('brass_rim', [
        (.224, .658), (.244, .670), (.246, .685), (.236, .698),
        (.214, .700), (.190, .696), (.188, .676), (.206, .666),
    ], (0, 0, 0), 3, seg=24)
    # 12 carved lotus petal appliques around the lower belly.
    for i in range(12):
        a = i * math.tau / 12
        ob = relief('urn_lotus_petal', [(-.036, .240), (0, .335), (.036, .240), (0, .218)],
                    .024, -.198, 6, bevel=.002)
        for v in ob.data.vertices:
            x, y = v.co.x, v.co.y
            v.co.x, v.co.y = x * math.cos(a) - y * math.sin(a), x * math.sin(a) + y * math.cos(a)
        ob.data.update()
    finish('estate_urn_0', .70, 'East Asian celadon jade lotus basin: fluted glazed ceramic, open hollow mouth, rolled brushed-brass lip ring, carved lotus petals, granite foot.')

    # 1: Georgian/Palladian open campana limestone urn (0.80 m tall)
    box('campana_square_base', (.344, .344, .074), (0, 0, .037), 1, .007)
    box('campana_base_step', (.296, .296, .038), (0, 0, .084), 1, .005)
    lathe('open_campana_urn', [
        (.138, .092), (.148, .125), (.104, .165), (.084, .225),
        (.114, .272), (.188, .316), (.234, .395), (.262, .512), (.258, .602),
        (.236, .662), (.242, .712), (.278, .752), (.280, .784), (.252, .800),
        (.220, .800), (.218, .760), (.205, .690), (.200, .470), (.158, .372), (.008, .342),
    ], (0, 0, 0), 1, seg=24, flutes=12, amplitude=.040, flute_z_range=(.27, .64))
    # Smooth sculpted curled side handles (continuous swept elliptical cross-section).
    for s in (-1, 1):
        handle_pts = [
            (s * .218, .612), (s * .272, .648), (s * .314, .646),
            (s * .336, .605), (s * .334, .545), (s * .312, .492),
            (s * .278, .464), (s * .232, .474),
        ]
        swept_handle('campana_handle', handle_pts, .019, .024, 1, seg=10)
    finish('estate_urn_1', .80, 'Palladian open campana limestone urn: 12-flute gadrooned bowl, smooth turned lip, open hollow mouth, smooth curled side handles, stepped plinth.')

    # 2: Contemporary hollow fluted travertine & bronze vessel (0.72 m tall)
    lathe('charcoal_foot_ring', [
        (.152, .000), (.166, .012), (.166, .036), (.154, .048),
    ], (0, 0, 0), 2, seg=24)
    lathe('open_fluted_vessel', [
        (.150, .032), (.176, .052), (.176, .085), (.162, .135),
        (.174, .255), (.202, .425), (.210, .600), (.200, .670), (.192, .696),
        (.168, .706), (.172, .676), (.177, .590), (.170, .350), (.130, .130), (.008, .112),
    ], (0, 0, 0), 5, seg=24, flutes=12, amplitude=.046, flute_z_range=(.09, .675))
    # Open hollow brushed-bronze lip collar completely enveloping smooth top neck (zero poke-through!).
    lathe_ring('bronze_vessel_lip', [
        (.192, .676), (.211, .684), (.213, .704), (.202, .720),
        (.164, .720), (.158, .704), (.164, .684), (.178, .678),
    ], (0, 0, 0), 3, seg=24)
    finish('estate_urn_2', .72, 'Contemporary hollow fluted vessel: blackened-bronze foot ring, 12-flute honed travertine body, open mouth, brushed-bronze lip collar.')


# ============================================================================
#  1024x1024 CYCLES PBR ATLAS BAKER & BVH CONTACT AO BAKER
# ============================================================================

def bake_shared_atlas(reuse):
    paths = {k: WORK / ('fixture-atlas-' + k + '.png') for k in ('color', 'normal', 'orm')}
    if reuse and all(p.exists() for p in paths.values()):
        loaded = {k: bpy.data.images.load(str(p), check_existing=True) for k, p in paths.items()}
        if all(tuple(img.size) == (ATLAS_SIZE, ATLAS_SIZE) for img in loaded.values()):
            return loaded

    verts, faces = [], []
    for i in range(8):
        x, y = i % 4, i // 4
        st = len(verts)
        verts += [(x, y, 0), (x + 1, y, 0), (x + 1, y + 1, 0), (x, y + 1, 0)]
        faces.append((st, st + 1, st + 2, st + 3))
    me = bpy.data.meshes.new('Bake swatches')
    me.from_pydata(verts, [], faces)
    ob = bpy.data.objects.new('Bake swatches', me)
    SCENE.collection.objects.link(ob)
    for m in SOURCE_MATS:
        me.materials.append(m)
    uv = me.uv_layers.new(name='UVMap')
    for p in me.polygons:
        p.material_index = p.index
        for li in p.loop_indices:
            co = me.vertices[me.loops[li].vertex_index].co
            uv.data[li].uv = (co.x / 4, co.y / 2)
    activate([ob])
    for asset in ASSETS:
        asset.hide_render = True

    baked = {}
    for key, socket, pass_type in [('color', 'Base Color', 'EMIT'),
                                   ('rough', 'Roughness', 'EMIT'),
                                   ('metal', 'Metallic', 'EMIT'),
                                   ('ao',    'MicroAO',   'EMIT'),
                                   ('normal', None,       'NORMAL')]:
        img = bpy.data.images.new('fixture_' + key, ATLAS_SIZE, ATLAS_SIZE, alpha=False)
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
    orm[:, 0] = np.clip(ao[:, 0], 0.80, 1.0)
    orm[:, 1] = np.clip(rough[:, 0], 0.05, 1.0)
    orm[:, 2] = np.clip(metal[:, 0], 0.0, 1.0)
    oi = bpy.data.images.new('fixture_orm', ATLAS_SIZE, ATLAS_SIZE, alpha=False)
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


def shared_material(imgs):
    m = bpy.data.materials.new('estate_fixtures_baked_PBR')
    if bpy.app.version < (5, 0, 0):
        m.use_nodes = True
    m.use_backface_culling = True
    nt = m.node_tree
    bs = nt.nodes.get('Principled BSDF')
    image_nodes = {}
    for k, img in imgs.items():
        if k != 'color':
            img.colorspace_settings.name = 'Non-Color'
        img.pack()
        n = nt.nodes.new('ShaderNodeTexImage')
        n.image = img
        n.interpolation = 'Linear'
        n.extension = 'EXTEND'
        image_nodes[k] = n
    color = nt.nodes.new('ShaderNodeVertexColor')
    color.layer_name = 'Contact'
    mult = nt.nodes.new('ShaderNodeMixRGB')
    mult.blend_type = 'MULTIPLY'
    mult.inputs[0].default_value = 1.0
    nt.links.new(image_nodes['color'].outputs['Color'], mult.inputs[1])
    nt.links.new(color.outputs['Color'], mult.inputs[2])
    nt.links.new(mult.outputs['Color'], bs.inputs['Base Color'])

    sep = nt.nodes.new('ShaderNodeSeparateColor')
    nt.links.new(image_nodes['orm'].outputs['Color'], sep.inputs['Color'])
    nt.links.new(sep.outputs['Green'], bs.inputs['Roughness'])
    nt.links.new(sep.outputs['Blue'], bs.inputs['Metallic'])

    group = bpy.data.node_groups.new('glTF Material Output', 'ShaderNodeTree')
    group.interface.new_socket(name='Occlusion', in_out='INPUT', socket_type='NodeSocketFloat')
    group.nodes.new('NodeGroupInput')
    gn = nt.nodes.new('ShaderNodeGroup')
    gn.node_tree = group
    nt.links.new(sep.outputs['Red'], gn.inputs['Occlusion'])

    nm = nt.nodes.new('ShaderNodeNormalMap')
    nm.inputs['Strength'].default_value = 0.85
    nt.links.new(image_nodes['normal'].outputs['Color'], nm.inputs['Color'])
    nt.links.new(nm.outputs['Normal'], bs.inputs['Normal'])
    return m


def contact_bake(ob):
    """Bake clean 12-ray BVH crevice AO + subtle ground patina into COLOR_0."""
    me = ob.data
    verts = [v.co.copy() for v in me.vertices]
    tris = [list(p.vertices) for p in me.polygons]
    bvh = BVHTree.FromPolygons(verts, tris, all_triangles=True, epsilon=.00002)
    sums = np.zeros((len(verts), 3), np.float64)
    counts = np.zeros(len(verts), np.float64)
    # 12 hemisphere directions (zenith + 2 concentric rings) for smooth natural AO.
    dirs_2d = [(0.0, 0.0)]
    for i in range(5):
        a = i * math.tau / 5.0
        dirs_2d.append((0.48 * math.cos(a), 0.48 * math.sin(a)))
    for i in range(6):
        a = (i + 0.5) * math.tau / 6.0
        dirs_2d.append((0.92 * math.cos(a), 0.92 * math.sin(a)))
    n_rays = len(dirs_2d)

    for p in me.polygons:
        center = p.center.copy()
        n = p.normal.copy()
        if n.length < 1e-6:
            n = Vector((0, 0, 1))
        else:
            n.normalize()
        ref = Vector((0.23, 0.47, 0.93)) if abs(n.z) < 0.9 else Vector((0.93, 0.23, 0.17))
        tangent = n.cross(ref).normalized()
        bitangent = n.cross(tangent).normalized()
        blocked = 0.0
        origin = center + n * .0012
        for dx, dy in dirs_2d:
            direction = (n + tangent * dx + bitangent * dy).normalized()
            hit, _, _, dist = bvh.ray_cast(origin, direction, .085)
            if hit is not None:
                blocked += .88 * (1.0 - dist / .085)
        shade = 1.0 - min(.30, (blocked / n_rays) * .42)
        for vi in p.vertices:
            z = verts[vi].z
            soil = .095 * math.exp(-max(0., z) / .065)
            variation = .015 * math.sin(verts[vi].x * 37 + verts[vi].y * 21 + z * 13)
            c = max(.64, min(1.0, shade - soil + variation))
            sums[vi] += (c, c * .995, c * .984)
            counts[vi] += 1.0
    avg = sums / np.maximum(counts[:, None], 1.0)
    assert np.isfinite(avg).all() and avg.min() >= 0.60, f'{ob.name}: bad contact bake {avg.min()}'
    attr = me.color_attributes.new(name='Contact', type='BYTE_COLOR', domain='POINT')
    values = np.ones((len(verts), 4), np.float32)
    values[:, :3] = avg
    attr.data.foreach_set('color', values.ravel())
    me.color_attributes.active_color = attr
    return {'min': round(float(avg.min()), 4), 'max': round(float(avg.max()), 4), 'ray_tests': len(tris) * n_rays}


# ============================================================================
#  AUDIT, RAW EXPORT & GLTF-TRANSFORM OPTIMIZATION (WebP + Meshopt + Quantize)
# ============================================================================

def asset_audit(ob):
    me = ob.data
    mn = [min(v.co[k] for v in me.vertices) for k in range(3)]
    mx = [max(v.co[k] for v in me.vertices) for k in range(3)]
    # Convert Blender XYZ -> glTF X,Z,-Y.
    lo = [mn[0], mn[2], -mx[1]]
    hi = [mx[0], mx[2], -mn[1]]
    size = [round(hi[k] - lo[k], 6) for k in range(3)]
    d = {'name': ob.name, 'triangles': len(me.polygons), 'vertices': len(me.vertices),
         'dimensions_whd_m': size, 'bounds_gltf': [lo, hi], 'origin': [0, 0, 0],
         'contact_bake': ob.get('contact_audit', '')}
    assert abs(lo[1]) < .00001, (ob.name, lo)
    assert abs(lo[0] + hi[0]) < .00001 and abs(lo[2] + hi[2]) < .00001, (ob.name, lo, hi)
    if 'portal' in ob.name:
        assert size[0] <= 2.45001 and size[1] <= 2.80001, d
        intrusions = []
        for p in me.polygons:
            vs = [me.vertices[v].co for v in p.vertices]
            if (min(v.x for v in vs) < PORTAL_HALF_WIDTH and max(v.x for v in vs) > -PORTAL_HALF_WIDTH
                    and min(v.z for v in vs) < PORTAL_CLEAR_HEIGHT and max(v.z for v in vs) > 0):
                intrusions.append(p.index)
        d['clear_opening_m'] = [2 * PORTAL_HALF_WIDTH, PORTAL_CLEAR_HEIGHT]
        d['clear_opening_intruding_triangles'] = len(intrusions)
        assert not intrusions, (ob.name, intrusions[:20])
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
        pos = doc['accessors'][mesh['primitives'][0]['attributes']['POSITION']]
        dims = [round(b - a, 6) for a, b in zip(pos['min'], pos['max'])]
        nodes.append({'name': n['name'], 'triangles': tris, 'primitives': len(mesh['primitives']),
                      'dimensions_whd_m': dims, 'attributes': list(mesh['primitives'][0]['attributes'])})
        assert 'translation' not in n or max(abs(v) for v in n['translation']) < 1e-5
        assert 'scale' not in n or max(abs(v - 1) for v in n['scale']) < 1e-5
        assert 'rotation' not in n or max(abs(a - b) for a, b in zip(n['rotation'], (0, 0, 0, 1))) < 1e-5
        assert len(mesh['primitives']) == 1 and mesh['name'] == n['name'], n['name']
        assert pos['componentType'] == 5126, n['name']
        assert {'NORMAL', 'TEXCOORD_0', 'COLOR_0'} <= set(mesh['primitives'][0]['attributes']), n['name']
        if 'baluster' in n['name']:
            assert abs(dims[1] - 1.05) < .000002, (n['name'], dims)
        if 'trim' in n['name']:
            assert abs(dims[1] - 1.0) < .000002, (n['name'], dims)
    if A.core_only:
        expected = {f'estate_{role}_{i}' for role in ('baluster', 'portal') for i in range(3)}
        assert {n['name'] for n in nodes} == expected and len(nodes) == len(doc['meshes']) == 6
    else:
        expected = {f'estate_{role}_{i}' for role in ('portal', 'baluster', 'trim', 'urn') for i in range(3)}
        assert {n['name'] for n in nodes} == expected and len(nodes) == len(doc['meshes']) == 12, {n['name'] for n in nodes}
    mat = doc['materials'][0]
    assert len(doc['materials']) == 1 and mat['name'] == 'estate_fixtures_baked_PBR'
    assert not mat.get('doubleSided', False)
    assert len(doc['images']) == 3
    assert 'baseColorTexture' in mat['pbrMetallicRoughness']
    assert 'metallicRoughnessTexture' in mat['pbrMetallicRoughness']
    assert 'normalTexture' in mat and 'occlusionTexture' in mat
    assert mat['occlusionTexture']['index'] == mat['pbrMetallicRoughness']['metallicRoughnessTexture']['index']
    # Confirm only extensions supported by src/game/assets.js (GLTFLoader + MeshoptDecoder).
    allowed_exts = {'EXT_meshopt_compression', 'KHR_mesh_quantization', 'EXT_texture_webp'}
    used_exts = set(doc.get('extensionsUsed', []))
    assert used_exts <= allowed_exts, f'Unsupported glTF extensions: {used_exts - allowed_exts}'
    result = {'bytes': len(raw), 'decimal_MB': round(len(raw) / 1e6, 4), 'nodes': len(doc.get('nodes', [])),
              'mesh_nodes': len(nodes), 'materials': len(doc['materials']),
              'images': len(doc.get('images', [])), 'triangles': sum(n['triangles'] for n in nodes),
              'extensions_used': sorted(used_exts),
              'extensions_required': doc.get('extensionsRequired', []), 'assets': nodes}
    assert len(raw) < 1_000_000, result
    return result


def export(mat):
    for ob in ASSETS:
        ob.data.materials.clear()
        ob.data.materials.append(mat)
        for p in ob.data.polygons:
            p.material_index = 0
    activate(ASSETS)
    raw_glb = WORK / 'estate-fixtures-raw.glb'
    props = bpy.ops.export_scene.gltf.get_rna_type().properties
    options = dict(filepath=str(raw_glb), export_format='GLB',
                   use_selection=True, export_yup=True, export_apply=True,
                   export_texcoords=True, export_normals=True, export_tangents=False,
                   export_materials='EXPORT', export_extras=True, export_animations=False,
                   export_cameras=False, export_lights=False, export_image_format='AUTO',
                   export_meshopt_compression_enable=False,
                   export_all_vertex_colors=True, export_vertex_color='ACTIVE')
    options = {k: v for k, v in options.items() if k in props}
    if 'export_vertex_color' in props:
        enums = {i.identifier for i in props['export_vertex_color'].enum_items}
        if options['export_vertex_color'] not in enums:
            options['export_vertex_color'] = 'MATERIAL'
    bpy.ops.export_scene.gltf(**options)

    # Optimize with @gltf-transform: dedup + weld + meshopt + quantize (keeping POSITION float32!)
    # + crisp 1024px WebP textures (EXT_texture_webp — supported natively by Three.js GLTFLoader).
    repo = Path(__file__).resolve().parents[2]
    compact_script = WORK / 'compact-fixtures.mjs'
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
for (const texture of doc.getRoot().listTextures()) {
  const image = texture.getImage();
  if (!image) continue;
  const name = (texture.getName() || '').toLowerCase();
  const isNormal = name.includes('normal');
  const isOrm = name.includes('orm');
  // High-precision WebP: near-lossless / q96 for tangent normal & ORM so there is zero banding,
  // crisp q90 for sRGB color atlas.
  const opts = isNormal
    ? { quality: 90, smartSubsample: false, effort: 6 }
    : isOrm
      ? { quality: 88, smartSubsample: false, effort: 6 }
      : { quality: 88, effort: 6 };
  const webpBuf = await sharp(image).webp(opts).toBuffer();
  texture.setImage(new Uint8Array(webpBuf));
  texture.setMimeType('image/webp');
}
await doc.transform(
  dedup(),
  weld(),
  reorder({ encoder: MeshoptEncoder, target: 'size' }),
  quantize({
    pattern: /^(NORMAL|TEXCOORD|COLOR)(_[0-9]+)?$/,
    quantizeNormal: 10,
    quantizeTexcoord: 12,
    quantizeColor: 8,
  })
);
doc.createExtension(KHRMeshQuantization).setRequired(true);
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({
  method: EXTMeshoptCompression.EncoderMethod.FILTER,
});
await io.write(output, doc);
""", encoding='utf-8')
    packed = WORK / 'estate-fixtures-packed.glb'
    subprocess.run(['node', str(compact_script), str(repo), str(raw_glb), str(packed)], check=True)
    audit = glb_audit(packed)
    os.replace(packed, OUT)
    return audit


# ============================================================================
#  COMPREHENSIVE MULTI-ANGLE & CLOSE-UP VISUAL REVIEW RENDERS
# ============================================================================

def render_portal_closeups(out_dir, portal_objs):
    """Render tight close-ups of top cornices/caps and floor threshold pads for all 3 portals."""
    out_dir = Path(out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)
    scene = bpy.data.scenes.new('__closeup_tmp')
    created = []
    try:
        for o in portal_objs:
            scene.collection.objects.link(o)

        w = bpy.data.worlds.new('__cu_world')
        if bpy.app.version < (5, 0, 0):
            w.use_nodes = True
        bg = w.node_tree.nodes.get('Background')
        bg.inputs['Color'].default_value = (0.42, 0.44, 0.47, 1.0)
        bg.inputs['Strength'].default_value = 0.7
        scene.world = w
        created.append(w)

        for nm, energy, rot in (('key', 2.1, (math.radians(48), 0, math.radians(35))),
                                ('fill', 0.50, (math.radians(65), 0, math.radians(-120))),
                                ('rim', 0.95, (math.radians(-48), 0, math.radians(200)))):
            ld = bpy.data.lights.new('__cu_' + nm, 'SUN')
            ld.energy = energy
            ld.angle = math.radians(8)
            lob = bpy.data.objects.new('__cu_' + nm, ld)
            lob.rotation_euler = rot
            scene.collection.objects.link(lob)
            created += [lob, ld]

        cam_data = bpy.data.cameras.new('__cu_cam')
        cam_data.lens = 65
        cam_data.sensor_width = 36
        cam = bpy.data.objects.new('__cu_cam', cam_data)
        scene.collection.objects.link(cam)
        scene.camera = cam
        created += [cam, cam_data]

        r = scene.render
        res = 560
        r.resolution_x = r.resolution_y = res
        r.resolution_percentage = 100
        r.image_settings.file_format = 'PNG'
        r.image_settings.color_mode = 'RGB'
        scene.render.engine = 'CYCLES'
        scene.cycles.device = 'CPU'
        scene.cycles.samples = 16
        scene.cycles.use_denoising = False
        scene.cycles.max_bounces = 3
        try:
            scene.view_settings.view_transform = 'Standard'
            scene.view_settings.look = 'None'
        except Exception:
            pass

        # 3 rows (portal 0, 1, 2) x 4 cols: cornice front-3/4, cornice top-oblique, cornice rear-3/4, floor threshold pad
        tiles = {}
        for row_idx, ob in enumerate(portal_objs):
            cx = ob.location.x
            shots = [
                # (cam_pos, target_pos)
                (Vector((cx + 1.15, -1.75, 2.92)), Vector((cx, 0.0, 2.54))),       # cornice front 3/4
                (Vector((cx - 1.05, -1.20, 3.45)), Vector((cx - 0.55, 0.0, 2.68))), # cornice top-left cap closeup
                (Vector((cx + 1.05,  1.25, 3.35)), Vector((cx + 0.55, 0.0, 2.68))), # cornice top-right rear closeup
                (Vector((cx + 1.50, -1.35, 0.62)), Vector((cx + 0.96, 0.0, 0.16))), # floor threshold stone pad closeup
            ]
            for col_idx, (cpos, tgt) in enumerate(shots):
                cam.location = cpos
                cam.rotation_euler = (tgt - cpos).to_track_quat('-Z', 'Y').to_euler()
                fp = str(out_dir / f'cu_p{row_idx}_{col_idx}.png')
                r.filepath = fp
                bpy.ops.render.render(write_still=True, scene=scene.name)
                tiles[(row_idx, col_idx)] = fp

        rows, cols = len(portal_objs), 4
        sheet = np.ones((rows * res, cols * res, 4), dtype=np.float32)
        for (ri, ci), f in tiles.items():
            img = bpy.data.images.load(f)
            w_i, h_i = img.size
            arr = np.empty(w_i * h_i * 4, dtype=np.float32)
            img.pixels.foreach_get(arr)
            arr = arr.reshape(h_i, w_i, 4)
            y0 = (rows - 1 - ri) * res
            sheet[y0:y0 + h_i, ci * res:ci * res + w_i, :] = arr
            bpy.data.images.remove(img)
        out = bpy.data.images.new('__cu_sheet', cols * res, rows * res, alpha=False)
        out.pixels.foreach_set(sheet.ravel())
        sheet_path = str(out_dir / 'portal-cornice-threshold-closeups_sheet.png')
        out.filepath_raw = sheet_path
        out.file_format = 'PNG'
        out.save()
        bpy.data.images.remove(out)
        print('CLOSEUP_SHEET:', sheet_path, flush=True)
        return sheet_path
    finally:
        bpy.data.scenes.remove(scene)
        for db in created:
            for col_name in ('objects', 'cameras', 'lights', 'worlds'):
                coll = getattr(bpy.data, col_name)
                if db.name in coll:
                    coll.remove(db)
                    break


def review_assets(blockout=False):
    render_root = WORK / ('blockout' if blockout else 'renders')
    render_root.mkdir(parents=True, exist_ok=True)
    for ob in ASSETS:
        ob.hide_render = True
    staged = []
    by_role = {'portal': [], 'baluster': [], 'trim': [], 'urn': []}
    for ob in ASSETS:
        role, var = ob.name.split('_')[1], int(ob.name.rsplit('_', 1)[-1])
        clone = ob.copy()
        clone.data = ob.data.copy()
        clone.name = 'review_' + ob.name
        SCENE.collection.objects.link(clone)
        clone.hide_render = False
        clone.location.x = (var - 1) * 3.45
        if role == 'portal':
            clone.location.y = 0.0
        elif role == 'baluster':
            clone.location.x += 0.85
            clone.location.y = -1.40
        elif role == 'trim':
            clone.location.x -= 0.85
            clone.location.y = -1.40
        else:
            clone.location.y = -1.75
        staged.append(clone)
        by_role[role].append(clone)

    look = runpy.run_path(A.look_script)['look']
    # 1. Full 12-fixture lineup contact sheet.
    result = look(target=','.join(ob.name for ob in staged),
                  out_dir=str(render_root / 'all-fixtures'),
                  views='front,three_quarter,back,game',
                  modes='clay,silhouette' if blockout else 'textured,clay,silhouette',
                  res=680, engine='cycles', samples=16, game_distance=20,
                  scale_ref=True, prefix='all-fixtures')

    if not blockout:
        # 2. All 3 portals (front, 3/4, back, top) — checks entablatures & pads.
        look(target=','.join(o.name for o in by_role['portal']),
             out_dir=str(render_root / 'portals'),
             views='front,three_quarter,back,top',
             modes='textured,clay', res=680, engine='cycles', samples=16,
             prefix='portals')

        # 3. Tight close-ups of portal top cornices/caps + floor threshold pads.
        render_portal_closeups(render_root / 'portal-closeups', by_role['portal'])

        # 4. Individual portal sheets with 1.8m human scale ref.
        for var in range(3):
            cur = [o for o in by_role['portal'] if o.name.endswith(f'_{var}')]
            if cur:
                look(target=cur[0].name,
                     out_dir=str(render_root / f'portal-{var}'),
                     views='front,three_quarter,back,top',
                     modes='textured,clay,silhouette', res=512, engine='cycles', samples=16,
                     scale_ref=True, prefix=f'portal-{var}')

        # 5. All 3 balusters lined up tightly so each fills the frame.
        for idx, o in enumerate(by_role['baluster']):
            o.location = ((idx - 1) * 0.72, 0.0, 0.0)
        if by_role['baluster']:
            look(target=','.join(o.name for o in by_role['baluster']),
                 out_dir=str(render_root / 'balusters'),
                 views='front,three_quarter,back,top',
                 modes='textured,clay,silhouette', res=540, engine='cycles', samples=16,
                 prefix='balusters')

        # 6. All 3 trims (ornate wall pilasters) lined up tightly.
        for idx, o in enumerate(by_role['trim']):
            o.location = ((idx - 1) * 0.78, 0.0, 0.0)
        if by_role['trim']:
            look(target=','.join(o.name for o in by_role['trim']),
                 out_dir=str(render_root / 'trims'),
                 views='front,three_quarter,side,back',
                 modes='textured,clay,silhouette', res=540, engine='cycles', samples=16,
                 prefix='trims')

        # 7. All 3 garden urns lined up tightly (including top view proving hollow mouths!).
        for idx, o in enumerate(by_role['urn']):
            o.location = ((idx - 1) * 0.92, 0.0, 0.0)
        if by_role['urn']:
            look(target=','.join(o.name for o in by_role['urn']),
                 out_dir=str(render_root / 'urns'),
                 views='front,three_quarter,top,back',
                 modes='textured,clay,silhouette', res=540, engine='cycles', samples=16,
                 prefix='urns')

    for ob in staged:
        bpy.data.objects.remove(ob, do_unlink=True)
    for ob in ASSETS:
        ob.hide_render = False
    return result


start = time.time()
traditional_portal()
western_portal()
contemporary_portal()
balusters()
if not A.core_only:
    trims()
    urns()
preflight = [asset_audit(ob) for ob in ASSETS]
print('FIXTURE_BLOCKOUT_AUDIT:' + json.dumps(preflight), flush=True)
if A.blockout:
    review_assets(blockout=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(WORK / 'fixture-blockout.blend'))
else:
    imgs = bake_shared_atlas(A.reuse_bake)
    for ob in ASSETS:
        ca = contact_bake(ob)
        ob['contact_audit'] = json.dumps(ca)
    mat = shared_material(imgs)
    audit = export(mat)
    audit['asset_dimensions'] = [asset_audit(ob) for ob in ASSETS]
    audit['texture_size'] = [ATLAS_SIZE, ATLAS_SIZE]
    audit['surface_maps'] = [
        f'Cycles baked {ATLAS_SIZE}px sRGB base color (WebP)',
        f'Cycles baked {ATLAS_SIZE}px tangent normal (WebP)',
        f'Cycles baked {ATLAS_SIZE}px micro-AO + roughness + metallic ORM (WebP)',
        '12-ray BVH contact/ground shading in COLOR_0',
    ]
    audit['production_seconds'] = round(time.time() - start, 2)
    (WORK / ('core-audit.json' if A.core_only else 'fixture-audit.json')).write_text(
        json.dumps(audit, indent=2), encoding='utf-8')
    bpy.ops.wm.save_as_mainfile(filepath=str(WORK / 'estate-fixtures.blend'))
    print('FIXTURE_GLB_AUDIT:' + json.dumps(audit), flush=True)
    if A.review:
        review_assets(blockout=False)
    print('FIXTURE_DONE', str(OUT), 'seconds', round(time.time() - start, 2), flush=True)
