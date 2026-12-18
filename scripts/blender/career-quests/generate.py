# SPDX-License-Identifier: CC0-1.0
"""Self-authored career quest kit. Blender 5.2+, standard library + bundled numpy.

Single entry (all paths absolute recommended):
  blender -b --factory-startup --python generate.py -- --out /repo/public/models \
    --assets /repo/assets-career-quests --art /repo/output/career-quests-2026-11-18/art

Only the eight fixed cq_*.glb names are written to --out. --assets stores authored
textures, manifest and validation. --art is optional; renders use re-imported GLBs.
Blender coordinates: X right, -Y front, Z up. glTF: X right, Y up, +Z front, metres.
All semantic nodes retain their pivots. Decorative geometry is merged per part.
No downloaded assets, external textures, service calls, rigs or animations.
"""
import argparse
import hashlib
import json
import math
import os
from pathlib import Path
import struct
import subprocess
import sys

import bpy
import numpy as np
from mathutils import Vector

PI = math.pi
ROOT = None
M = {}
PARTS = []
INTENT = {}
TEX_PATHS = {}
PALETTE = {
    'wood': ('845335', 0.59, 0.0),
    'wood_dark': ('493025', 0.66, 0.0),
    'wood_edge': ('B38958', 0.62, 0.0),
    'lacquer': ('752B2B', 0.31, 0.0),
    'lacquer_dark': ('421F24', 0.39, 0.0),
    'ivory': ('E9DEC2', 0.33, 0.0),
    'plaster': ('CBBEA5', 0.9, 0.0),
    'brass': ('B9924C', 0.38, 0.78),
    'iron': ('34383B', 0.66, 0.72),
    'jade': ('42766B', 0.28, 0.0),
    'paper': ('DED1AA', 0.88, 0.0),
    'ink': ('222A2A', 0.64, 0.0),
    'straw': ('BFA365', 0.94, 0.0),
    'straw_light': ('D6BC80', 0.91, 0.0),
    'rope': ('8F784F', 0.93, 0.0),
    'cloth': ('486E67', 0.91, 0.0),
    'terracotta': ('A46B49', 0.88, 0.0),
    'rice': ('ECE0BC', 0.85, 0.0),
    'lantern': ('E8C189', 0.69, 0.0),
}
KIT_NAMES = ('cq_kitchen', 'cq_prep', 'cq_joinery', 'cq_chair', 'cq_cart',
             'cq_cargo', 'cq_documents', 'cq_stage')
BUDGETS = {k: (15000 if k in ('cq_kitchen', 'cq_stage') else 8000) for k in KIT_NAMES}
LABELS = {
    'cq_kitchen': ('01 / BẾP HAI NỒI', 'Q01–Q03  |  Hai bếp lò, nồi và van hút khói'),
    'cq_prep': ('02 / BÀN SƠ CHẾ', 'Q01–Q03  |  Bát, khay và hộp cơm'),
    'cq_joinery': ('03 / BÀN MỘC', 'Q04  |  Cưa đặt trên bàn, đục và ê-tô'),
    'cq_chair': ('04 / LẮP GHẾ', 'Q04  |  Mặt ghế, chân ghế và thanh giằng rời'),
    'cq_cart': ('05 / XE KÉO TAY', 'Q05  |  Bánh nan hoa, chân chống và điểm đặt hàng'),
    'cq_cargo': ('06 / BA KIỆN HÀNG', 'Q05  |  Kiện bọc rơm, bọc giấy và phủ bạt'),
    'cq_documents': ('07 / BÀN THƯ LẠI', 'Q06 + Q08  |  Sổ mở, con dấu và phiếu biên nhận'),
    'cq_stage': ('08 / SÂN KHẤU', 'Q07  |  Đèn lồng, cờ rủ và ghế đẩu'),
}


def linear(hexcol):
    a = np.array([int(hexcol[i:i+2], 16) / 255 for i in (0, 2, 4)])
    return tuple(np.where(a <= .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4))


def make_textures(directory):
    directory.mkdir(parents=True, exist_ok=True)
    h, w = 256, 512
    y, x = np.mgrid[0:h, 0:w].astype(np.float64)
    u, v = x / w, y / h
    # Analytic, deterministic wood fibres with curved growth lines and a knot.
    warp = v + .018 * np.sin(2 * PI * u) + .009 * np.sin(6 * PI * u + 2 * PI * v)
    knot = np.exp(-(((u - .68) / .12) ** 2 + ((v - .37) / .18) ** 2))
    phase = 2 * PI * (warp * 23 + .8 * knot)
    ridges = np.maximum(0, np.sin(phase)) ** 16
    fibres = np.sin(2 * PI * (warp * 127 + .14 * np.sin(u * 14 * PI)))
    pore = np.sin(x * 1.571 + np.sin(y * .734)) * np.sin(y * 1.287 + x * .075)
    modulation = np.clip(.94 + .075 * np.sin(phase) - .17 * ridges + .024 * fibres
                         + .014 * pore - .10 * knot, .55, 1.08)
    for key in ('wood', 'wood_dark'):
        color = np.array(linear(PALETTE[key][0]))
        rgba = np.ones((h, w, 4), dtype=np.float32)
        rgba[:, :, :3] = modulation[:, :, None] * color
        image = bpy.data.images.new('cq_' + key + '_grain', width=w, height=h, alpha=False)
        image.pixels.foreach_set(rgba.ravel())
        dest = directory / ('cq_' + key + '_grain.png')
        image.filepath_raw = str(dest)
        image.file_format = 'PNG'
        image.save()
        TEX_PATHS[key] = dest
        bpy.data.images.remove(image)


def make_materials():
    global M
    M = {}
    for name, (hexcol, rough, metal) in PALETTE.items():
        m = bpy.data.materials.new('cq_' + name)
        m.use_nodes = True
        m.diffuse_color = (*linear(hexcol), 1)
        p = m.node_tree.nodes.get('Principled BSDF')
        p.inputs['Base Color'].default_value = (*linear(hexcol), 1)
        p.inputs['Roughness'].default_value = rough
        p.inputs['Metallic'].default_value = metal
        if name.startswith('lacquer') or name in ('jade', 'ivory'):
            p.inputs['Coat Weight'].default_value = .22
            p.inputs['Coat Roughness'].default_value = .25
        if name == 'lantern':
            p.inputs['Emission Color'].default_value = (*linear('E8B676'), 1)
            p.inputs['Emission Strength'].default_value = .28
        if name in TEX_PATHS:
            tex = m.node_tree.nodes.new('ShaderNodeTexImage')
            tex.image = bpy.data.images.load(str(TEX_PATHS[name]), check_existing=True)
            tex.interpolation = 'Linear'
            tex.extension = 'REPEAT'
            m.node_tree.links.new(tex.outputs['Color'], p.inputs['Base Color'])
        M[name] = m


def start(name):
    global ROOT, PARTS, INTENT
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.unit_settings.system = 'METRIC'
    sc.unit_settings.scale_length = 1
    ROOT = bpy.data.objects.new(name, None)
    sc.collection.objects.link(ROOT)
    ROOT['provenance'] = 'Self-authored procedural Blender geometry and analytic wood grain; CC0-1.0'
    ROOT['units'] = 'metres'
    ROOT['front'] = '+Z in exported glTF'
    PARTS = []
    INTENT = {}
    make_materials()


def world_origin(o):
    p = Vector(o.location)
    while o.parent:
        o = o.parent
        p += o.location
    return p


def part(name, pivot=(0, 0, 0), use='static', parent=None, motion=None):
    parent = parent or ROOT
    o = bpy.data.objects.new(name, None)
    bpy.context.scene.collection.objects.link(o)
    o.parent = parent
    o.location = Vector(pivot) - world_origin(parent)
    o.empty_display_size = .06
    o['usage'] = use
    if motion:
        o['animation_hint'] = motion
    PARTS.append(o)
    INTENT[name] = {'usage': use, 'motion': motion}
    return o


def own(o, parent, mat):
    o.parent = parent
    o.location -= world_origin(parent)
    o.data.materials.append(M[mat])
    return o


def uv_project(o):
    if o.type != 'MESH':
        return
    uv = o.data.uv_layers.active or o.data.uv_layers.new(name='UVMap')
    for p in o.data.polygons:
        dominant = max(range(3), key=lambda k: abs(p.normal[k]))
        # U follows the longest remaining object axis, stretching fibres along planks.
        axes = [i for i in range(3) if i != dominant]
        ext = [max(v.co[i] for v in o.data.vertices) - min(v.co[i] for v in o.data.vertices) for i in axes]
        if ext[0] < ext[1]:
            axes.reverse()
        for li in p.loop_indices:
            co = o.data.vertices[o.data.loops[li].vertex_index].co
            uv.data[li].uv = (co[axes[0]] * 1.1 + .27, co[axes[1]] * 2.8 + .31)


def box(name, size, pos, mat, parent, bevel=.008, rot=(0, 0, 0), segments=1):
    bpy.ops.mesh.primitive_cube_add(size=1, location=pos, rotation=rot)
    o = bpy.context.object
    o.name = name
    o.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if bevel:
        mod = o.modifiers.new('crafted_edge', 'BEVEL')
        mod.width = min(bevel, min(size) * .35)
        mod.segments = segments
        bpy.ops.object.modifier_apply(modifier=mod.name)
        normal = o.modifiers.new('weighted_corners', 'WEIGHTED_NORMAL')
        normal.keep_sharp = True
        bpy.ops.object.modifier_apply(modifier=normal.name)
    uv_project(o)
    return own(o, parent, mat)


def mesh(name, verts, faces, mat, parent, smooth=False):
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    me.update()
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    for p in me.polygons:
        p.use_smooth = smooth
    uv_project(o)
    return own(o, parent, mat)


def lathe(name, profile, pos, mat, parent, n=20, rotation=(0, 0, 0)):
    verts, faces, rings = [], [], []
    for r, z in profile:
        if r < 1e-8:
            rings.append([len(verts)])
            verts.append((0, 0, z))
        else:
            ring = []
            for i in range(n):
                t = 2 * PI * i / n
                ring.append(len(verts))
                verts.append((r * math.cos(t), r * math.sin(t), z))
            rings.append(ring)
    for a, b in zip(rings, rings[1:]):
        for i in range(n):
            j = (i + 1) % n
            if len(a) == 1:
                faces.append((a[0], b[j], b[i]))
            elif len(b) == 1:
                faces.append((a[i], a[j], b[0]))
            else:
                faces.append((a[i], a[j], b[j], b[i]))
    o = mesh(name, verts, faces, mat, parent, smooth=True)
    o.location += Vector(pos)
    o.rotation_euler = rotation
    return o


def cylinder(name, r, height, pos, mat, parent, n=12, rotation=(0, 0, 0), top=None):
    rt = r if top is None else top
    return lathe(name, [(0, -height/2), (r, -height/2), (rt, height/2), (0, height/2)],
                 pos, mat, parent, n, rotation)


def ring(name, r, width, height, pos, mat, parent, n=24, rotation=(0, 0, 0)):
    prof = [(r, -height/2), (r, height/2), (r-width, height/2),
            (r-width, -height/2), (r, -height/2)]
    return lathe(name, prof, pos, mat, parent, n, rotation)


def beam(name, a, b, width, depth, mat, parent, bevel=.006):
    a, b = Vector(a), Vector(b)
    direction = b - a
    o = box(name, (width, depth, direction.length), (a+b)/2, mat, parent, bevel)
    o.rotation_euler = direction.to_track_quat('Z', 'Y').to_euler()
    return o


def rod(name, a, b, r, mat, parent, n=8):
    a, b = Vector(a), Vector(b)
    o = cylinder(name, r, (b-a).length, (a+b)/2, mat, parent, n)
    o.rotation_euler = (b-a).to_track_quat('Z', 'Y').to_euler()
    return o


def tube(name, points, radius, mat, parent, sides=6, closed=False):
    points = [Vector(p) for p in points]
    verts, faces = [], []
    count = len(points)
    for i, p in enumerate(points):
        a = points[(i-1) % count] if closed or i else points[0]
        b = points[(i+1) % count] if closed or i < count-1 else points[-1]
        tangent = (b-a).normalized()
        ref = Vector((0, 0, 1)) if abs(tangent.z) < .9 else Vector((1, 0, 0))
        u = tangent.cross(ref).normalized()
        v = tangent.cross(u).normalized()
        for j in range(sides):
            t = 2 * PI * j / sides
            verts.append(tuple(p + radius * (math.cos(t)*u + math.sin(t)*v)))
    for i in range(count if closed else count-1):
        ni = (i+1) % count
        for j in range(sides):
            k = (j+1) % sides
            faces.append((i*sides+j, i*sides+k, ni*sides+k, ni*sides+j))
    if not closed:
        faces.extend([tuple(reversed(range(sides))), tuple((count-1)*sides+j for j in range(sides))])
    return mesh(name, verts, faces, mat, parent, smooth=True)


def ellipse(name, center, rx, ry, radius, mat, parent, plane='XY', n=20):
    x, y, z = center
    pts = []
    for i in range(n):
        a = 2 * PI * i/n
        if plane == 'XY':
            pts.append((x+rx*math.cos(a), y+ry*math.sin(a), z))
        elif plane == 'XZ':
            pts.append((x+rx*math.cos(a), y, z+ry*math.sin(a)))
        else:
            pts.append((x, y+rx*math.cos(a), z+ry*math.sin(a)))
    return tube(name, pts, radius, mat, parent, closed=True)


def sphere(name, pos, size, mat, parent, segments=12, rings=6):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=segments, ring_count=rings, radius=1, location=pos)
    o = bpy.context.object
    o.name = name
    o.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    for p in o.data.polygons:
        p.use_smooth = True
    return own(o, parent, mat)


def peg(name, x, y, z, parent, mat='brass', r=.009, plane='top'):
    rot = (PI/2, 0, 0) if plane == 'front' else (0, 0, 0)
    return cylinder(name, r, .006, (x, y, z), mat, parent, 8, rot)


def bowl(name, x, y, z, radius, height, mat, parent):
    return lathe(name, [(0, .004), (radius*.43, .004), (radius*.52, .016),
                       (radius*.78, height*.45), (radius, height*.94),
                       (radius, height), (radius-.009, height),
                       (radius*.70, height*.43), (radius*.38, .022), (0, .022)],
                 (x, y, z), mat, parent, n=20)


def tabletop(parent, width, depth, height, lacquer=False):
    # Four mortise-jointed legs, sculpted apron rails and inset planked surface.
    for ix, x in enumerate((-width/2+.12, width/2-.12)):
        for iy, y in enumerate((-depth/2+.11, depth/2-.11)):
            beam('leg', (x*1.025, y*1.035, .025), (x, y, height-.075),
                 .084, .084, 'lacquer' if lacquer else 'wood_dark', parent, .01)
            box('foot_collar', (.09, .09, .034), (x*1.025, y*1.035, .025), 'brass' if lacquer else 'wood_edge', parent, .006)
            if lacquer:
                box('leg_shoulder', (.11, .11, .08), (x, y, height-.13), 'lacquer_dark', parent, .012)
    for y in (-depth/2+.11, depth/2-.11):
        box('apron', (width-.19, .055, .125), (0, y, height-.14), 'lacquer' if lacquer else 'wood_dark', parent, .012)
        for x in (-width/2+.15, width/2-.15):
            peg('apron_pin', x, y-.03, height-.14, parent, plane='front')
    for x in (-width/2+.12, width/2-.12):
        box('side_apron', (.05, depth-.18, .12), (x, 0, height-.14), 'wood_dark', parent, .008)
        box('foot_stretcher', (.045, depth-.20, .045), (x, 0, .26), 'wood_dark', parent, .006)
    box('long_stretcher', (width-.24, .05, .05), (0, .10, .27), 'wood_dark', parent, .006)
    for i in range(4):
        box('top_plank', (width, depth/4-.004, .065), (0, -depth/2+(i+.5)*depth/4, height-.0325),
            'wood' if i % 3 else 'wood_dark', parent, .008)
    for x in (-width/2+.026, width/2-.026):
        box('breadboard_end', (.052, depth, .068), (x, 0, height-.034), 'wood_edge', parent, .008)
    if lacquer:
        box('front_gilt_edge', (width-.07, .009, .009), (0, -depth/2-.002, height-.041), 'brass', parent, .002)


def kitchen():
    start('cq_kitchen')
    body = part('stove_body', use='Q01-Q03 fixed cooking station; countertop 0.86 m')
    box('plinth', (2.06, .94, .12), (0, 0, .06), 'wood_dark', body, .028, segments=2)
    box('plaster_block', (1.99, .88, .68), (0, 0, .45), 'plaster', body, .045, segments=2)
    box('cooktop', (2.10, .96, .07), (0, 0, .825), 'iron', body, .024, segments=2)
    box('front_red_edge', (2.04, .045, .045), (0, -.47, .76), 'lacquer', body, .008)
    for s, side in ((-1, 'left'), (1, 'right')):
        x = s*.51
        box('hearth_shadow', (.43, .024, .35), (x, -.451, .395), 'ink', body, .085, segments=2)
        # Voussoirs frame each hearth; inset bars give readable negative spaces.
        for i in range(9):
            a, b = i*PI/9, (i+1)*PI/9
            verts = []
            for yy in (-.48, -.45):
                for rr, tt in ((.215,a), (.258,a), (.258,b), (.215,b)):
                    verts.append((x+rr*math.cos(tt), yy, .46+rr*math.sin(tt)))
            mesh('arch_brick', verts, [(0,1,2,3),(7,6,5,4),(0,4,5,1),(1,5,6,2),(2,6,7,3),(3,7,4,0)],
                 'terracotta' if i%3 else 'wood_edge', body)
        for dx in (-.14, -.07, 0, .07, .14):
            rod('hearth_grille', (x+dx, -.483, .23), (x+dx, -.483, .48), .009, 'iron', body)
        box('ash_lip', (.50, .11, .035), (x, -.49, .225), 'iron', body, .009)
        ring('burner_ring', .254, .027, .035, (x, -.06, .878), 'brass', body, 28)
        for a in (0, PI/2, PI, 3*PI/2):
            box('trivet', (.07, .035, .025), (x+.232*math.cos(a), -.06+.232*math.sin(a), .90), 'iron', body,
                .004, (0,0,a))
        pot = part('pot_'+side, (x, -.06, .902), 'Cooking pot; lift whole group', motion='translate Y')
        radius = .218 if side == 'left' else .191
        height = .23 if side == 'left' else .265
        lathe('cast_pot', [(0,0), (radius*.74,0), (radius*.91,.025), (radius,.11),
                          (radius,height-.02), (radius*1.035,height),
                          (radius*.965,height), (radius*.91,.043), (0,.032)],
              (x,-.06,.902), 'iron' if side == 'right' else 'brass', pot, 28)
        ring('pot_rim', radius*1.04, .013, .016, (x,-.06,.902+height), 'iron', pot, 28)
        for sign in (-1,1):
            ellipse('pot_handle', (x+sign*(radius+.04), -.06, 1.055), .063, .038, .012, 'iron', pot, 'XZ', 14)
        lid = part('pot_lid_'+side, (x, -.06, .902+height+.01), 'Independent lid pivot at pot rim', parent=pot,
                   motion='translate Y +0.12 to +0.24; rotate X slightly')
        lathe('domed_lid', [(0,0), (radius*1.07,0), (radius*1.07,.014), (radius*.82,.045),
                            (radius*.34,.068), (0,.07)], (x,-.06,.912+height), 'iron' if side=='left' else 'brass', lid, 28)
        cylinder('lid_knob_stem', .018, .023, (x,-.06,1.0+height), 'brass', lid)
        sphere('lid_knob', (x,-.06,1.021+height), (.035,.035,.022), 'wood_dark', lid)
        liquid = part('pot_liquid_'+side, (x,-.06,.902+height-.025), 'Visible contents when lid is lifted', parent=pot)
        cylinder('soup_surface', radius*.88, .008, world_origin(liquid), 'terracotta' if side=='left' else 'jade', liquid, 28)
    hood = part('vent_hood', use='Ventilation hood and rear flue')
    for x in (-.89,.89):
        box('vent_support', (.055,.065,.61), (x,.37,1.13), 'iron', hood, .008)
    # Tapered canopy shell with open dark underside and brass rolled edges.
    verts = [(-.95,-.18,1.43),(.95,-.18,1.43),(.95,.46,1.43),(-.95,.46,1.43),
             (-.39,.08,1.75),(.39,.08,1.75),(.39,.44,1.75),(-.39,.44,1.75)]
    mesh('tapered_canopy', verts, [(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7),(4,5,6,7)], 'lacquer', hood)
    box('hood_shadow', (1.84,.55,.018), (0,.14,1.435), 'ink', hood, .008)
    for y in (-.19,.46):
        box('hood_roll', (1.94,.045,.04), (0,y,1.44), 'brass', hood, .014, segments=2)
    for x in (-.95,.95):
        box('hood_side_roll', (.04,.65,.04), (x,.135,1.44), 'brass', hood, .012)
    box('flue', (.56,.30,.36), (0,.275,1.90), 'iron', hood, .022)
    for z in (1.78,2.045):
        box('flue_collar', (.60,.34,.034), (0,.275,z), 'brass', hood, .006)
    damper = part('vent_damper', (0,.109,1.90), 'Movable vent control; pivot along horizontal hinge', motion='rotate X 0 to 0.75 rad')
    box('damper_panel', (.43,.018,.18), (0,.098,1.90), 'lacquer_dark', damper, .009)
    for z in (1.84,1.88,1.92,1.96):
        box('louvre', (.40,.028,.016), (0,.079,z), 'brass', damper, .003, (.25,0,0))
    rod('vent_handle', (.19,.06,1.90), (.28,.06,1.90), .012, 'jade', damper)
    ladle = part('ladle', (.87,-.1,1.15), 'Hand utensil; grip pivot', motion='rotate X/Z and translate')
    rod('ladle_shaft', (.87,-.1,1.15), (.92,-.13,.94), .008, 'brass', ladle)
    bowl('ladle_cup', .93,-.15,.91,.055,.035,'brass',ladle)
    rod('ladle_grip', (.87,-.1,1.15), (.83,-.07,1.28), .016, 'wood_dark', ladle)


def prep():
    start('cq_prep')
    table = part('prep_bench', use='Q01-Q03 preparation surface, 0.90 m high')
    tabletop(table, 1.80,.86,.90)
    for i in range(5):
        box('shelf_slat', (1.56,.12,.035), (0,-.28+i*.14,.21), 'wood_dark', table, .004)
    crate = part('supply_crate', (-.49,.035,.23), 'Slatted supply crate under bench; independent carry prop', motion='translate')
    x,y,z = -.49,.035,.23
    for i in range(4):
        box('crate_floor', (.54,.10,.022), (x,y-.155+i*.105,z+.011),'wood',crate,.003)
    for xx in (x-.255,x+.255):
        for yy in (y-.20,y+.20):
            box('crate_corner',(.035,.035,.31),(xx,yy,z+.155),'wood_edge',crate,.005)
    for i in range(3):
        for yy in (y-.21,y+.21):
            box('crate_slat',(.54,.024,.075),(x,yy,z+.055+i*.095),'wood',crate,.004)
        for xx in (x-.265,x+.265):
            if i==2:
                for yy in (y-.14,y+.14):
                    box('handle_split_rail',(.024,.13,.075),(xx,yy,z+.245),'wood',crate,.004)
                box('handle_bridge',(.024,.41,.016),(xx,y,z+.29),'wood_edge',crate,.003)
            else:
                box('crate_end_slat',(.024,.42,.075),(xx,y,z+.055+i*.095),'wood',crate,.004)
    for name,x,y,r,h,mat in (('bowl_mixing',-.60,-.10,.15,.105,'ivory'),
                             ('bowl_herbs',-.55,.235,.102,.075,'jade'),
                             ('bowl_spice',-.27,.24,.085,.055,'terracotta')):
        p=part(name,(x,y,.902),'Preparation bowl; open interior',motion='translate')
        bowl('bowl',x,y,.902,r,h,mat,p)
        ring('footring',r*.45,.007,.012,(x,y,.912),'wood_edge',p,16)
        if name=='bowl_herbs':
            for k in range(5):
                a=k*2.4
                sphere('herb_leaf',(x+.035*math.cos(a),y+.03*math.sin(a),.96),(.038,.013,.009),'jade',p,10,5)
    board=part('cutting_board',(0,-.12,.902),'Wood cutting board',motion='translate')
    box('board',(.48,.32,.025),(0,-.12,.915),'wood_edge',board,.025,segments=2)
    box('board_handle',(.10,.12,.022),(-.27,-.12,.914),'wood_edge',board,.018,segments=2)
    ring('handle_eye',.019,.009,.004,(-.29,-.12,.928),'wood_dark',board,12)
    knife=part('prep_knife',(.02,-.20,.943),'Knife grip pivot',motion='rotate Y, translate')
    box('knife_blade',(.16,.045,.008),(-.06,-.20,.943),'iron',knife,.004)
    box('knife_grip',(.10,.032,.027),(.07,-.20,.946),'wood_dark',knife,.008)
    for xx in (.045,.087): peg('grip_pin',xx,-.20,.962,knife,r=.004)
    for i in range(2):
        x,y,z=.20,.23,.90+i*.033
        p=part('serving_tray_'+('lower' if i==0 else 'upper'),(x,y,z),'Shallow tray with raised rim',motion='translate')
        box('tray_floor',(.36,.24,.016),(x,y,z+.008),'lacquer',p,.016,segments=2)
        for yy in (y-.116,y+.116):
            box('tray_rim',(.36,.012,.022),(x,yy,z+.022),'brass',p,.004)
        for xx in (x-.174,x+.174):
            box('tray_end',(.012,.23,.022),(xx,y,z+.022),'lacquer_dark',p,.004)
    meal=part('mealbox',(.60,-.12,.90),'Open divided takeaway meal box',motion='translate')
    x,y,z=.60,-.12,.90
    box('meal_floor',(.32,.28,.02),(x,y,z+.01),'lacquer',meal,.015)
    for xx in (x-.156,x+.156):
        box('meal_wall',(.014,.28,.105),(xx,y,z+.06),'lacquer',meal,.005)
    for yy in (y-.134,y+.134):
        box('meal_wall',(.30,.014,.105),(x,yy,z+.06),'lacquer',meal,.005)
    box('meal_divider',(.012,.25,.075),(x+.035,y,z+.055),'wood_edge',meal,.003)
    box('meal_divider_small',(.11,.01,.075),(x+.093,y,z+.055),'wood_edge',meal,.003)
    for k in range(4):
        sphere('rice_mound',(x-.075+(k%2)*.065,y-.045+(k//2)*.087,z+.055),(.047,.047,.03),'rice',meal,10,5)
    for yy in (y-.062,y+.055):
        sphere('meal_garnish',(x+.095,yy,z+.05),(.04,.041,.019),'jade' if yy<y else 'terracotta',meal,10,5)
    lid=part('mealbox_lid',(.60,.24,.91),'Separate lid displayed behind meal box',motion='translate to mealbox and lower')
    box('meal_lid',(.34,.30,.023),(.60,.24,.921),'lacquer',lid,.015,segments=2)
    box('lid_inlay',(.24,.20,.005),(.60,.24,.934),'lacquer_dark',lid,.022,segments=2)
    ring('jade_seal',.038,.008,.005,(.60,.24,.94),'jade',lid,16)


def joinery():
    start('cq_joinery')
    table=part('joinery_bench',use='Q04 heavy joinery bench; top at 0.92 m')
    tabletop(table,1.62,.82,.92)
    for x in (-.53,-.32,-.11,.10,.31,.52):
        cylinder('bench_dog_hole',.014,.003,(x,-.27,.922),'ink',table,10)
    for x in (-.70,.70):
        for y in (-.29,.29):
            box('mortise_patch',(.045,.07,.004),(x,y,.923),'wood_dark',table,.002)
            peg('wood_pin',x,y,.928,table,'wood_edge',.006)
    drawer=part('bench_drawer',(-.28,-.29,.745),'Front drawer',motion='translate Z +0.15')
    box('drawer_front',(.64,.05,.12),(-.28,-.37,.745),'wood',drawer,.012)
    box('drawer_inset',(.53,.012,.075),(-.28,-.401,.745),'wood_dark',drawer,.010)
    ellipse('drawer_pull',(-.28,-.423,.738),.065,.023,.008,'brass',drawer,'XZ',14)
    vise=part('vise_fixed',(.51,-.49,.82),'Bench vise fixed jaw and threaded spindle')
    box('fixed_jaw',(.37,.075,.17),(.51,-.415,.83),'wood_dark',vise,.012)
    rod('vise_spindle',(.51,-.43,.80),(.51,-.69,.80),.024,'iron',vise,14)
    for yy in (-.47,-.50,-.53,-.56,-.59,-.62):
        ring('screw_thread',.028,.005,.009,(.51,yy,.80),'brass',vise,12,(PI/2,0,0))
    jaw=part('vise_jaw',(.51,-.60,.83),'Movable vise jaw',motion='translate Z +0.08')
    box('moving_jaw',(.37,.075,.17),(.51,-.60,.83),'wood',jaw,.013)
    box('jaw_grip',(.33,.012,.045),(.51,-.558,.887),'wood_edge',jaw,.004)
    handle=part('vise_handle',(.51,-.70,.80),'Vise winding handle',motion='rotate Z')
    cylinder('vise_boss',.04,.045,(.51,-.70,.80),'iron',handle,14,(PI/2,0,0))
    rod('vise_bar',(.51,-.72,.685),(.51,-.72,.915),.013,'wood_dark',handle,10)
    for z in (.685,.915): sphere('bar_knob',(.51,-.72,z),(.022,.022,.022),'wood_edge',handle,10,5)
    mallet=part('mallet',(-.42,.10,.947),'Mallet grip pivot',motion='rotate X/Z')
    rod('mallet_handle',(-.56,-.12,.95),(-.40,.15,.95),.018,'wood_edge',mallet,10)
    box('mallet_head',(.21,.09,.09),(-.40,.15,.961),'wood',mallet,.022,rot=(0,0,-.5),segments=2)
    chisel=part('chisel',(.05,.13,.942),'Chisel grip pivot',motion='translate, rotate')
    rod('chisel_handle',(.02,.04,.946),(.10,.23,.946),.018,'wood_dark',chisel,10)
    rod('chisel_ferrule',(.02,.04,.946),(.005,.005,.946),.019,'brass',chisel,10)
    beam('chisel_blade',(.005,.005,.94),(-.055,-.14,.94),.026,.006,'iron',chisel,.002)
    # Rest the complete saw on the rear-right tabletop, not outside the apron.
    # Its grip is the only updated semantic pivot in this revision.
    saw=part('hand_saw',(.26,.25,.934),'Toothed hand saw resting flat on the bench; pivot at the grip',motion='translate')
    outline=[(.303,.303),(.699,.280),(.714,.238)]
    for i in range(15):
        t=i/14
        outline.extend([(.708-i*.027,.234-.031*t),(.697-i*.027,.220-.031*t)])
    outline.append((.299,.226))
    verts=[(x,y,z) for z in (.920,.925) for x,y in outline]
    n=len(outline)
    faces=[tuple(range(n)),tuple(reversed(range(n,n*2)))]
    faces.extend((i,i+n,(i+1)%n+n,(i+1)%n) for i in range(n))
    mesh('saw_blade',verts,faces,'iron',saw)
    ellipse('saw_handle',(.26,.25,.934),.070,.042,.014,'wood',saw,'XY',16)
    box('saw_ferrule',(.058,.066,.027),(.318,.25,.9335),'brass',saw,.004)
    for yy in (.231,.269): peg('saw_rivet',.329,yy,.949,saw,'iron',.005)
    for x in (-.39,.25):
        for j in range(2):
            tube('wood_shaving',[(x+.013*t,-.03+.012*math.sin(t*.8),.93+.014*math.cos(t*.8)) for t in range(12)],
                 .002,'wood_edge',table,4)


def chair():
    start('cq_chair')
    seat=part('chair_seat',(0,0,.445),'Q04 seat assembly, sitting surface 0.46 m',motion='translate Y for assembly')
    for i in range(3):
        box('seat_plank',(.49,.15,.037),(0,-.155+i*.155,.4415),'wood',seat,.012,segments=2)
    for x in (-.243,.243):
        box('seat_endcap',(.037,.48,.043),(x,0,.438),'lacquer',seat,.01)
    for y in (-.232,.232):
        box('seat_apron',(.43,.038,.078),(0,y,.389),'wood_dark',seat,.012)
    for x in (-.20,.20):
        for y in (-.18,.18): peg('seat_pin',x,y,.465,seat,r=.007)
    for side,x in (('left',-.19),('right',.19)):
        for end,y in (('front',-.18),('back',.18)):
            p=part('chair_leg_'+end+'_'+side,(x,y,.40),'Individual tapered chair leg',motion='translate from assembly spread to rest pivot')
            beam('leg_shaft',(x*1.16,y*1.18,.02),(x,y,.42),.049,.049,'wood_dark',p,.008)
            box('leg_shoulder',(.062,.062,.065),(x,y,.38),'wood',p,.007)
            box('leg_foot',(.053,.053,.025),(x*1.16,y*1.18,.0125),'lacquer',p,.006)
    for end,y in (('front',-.20),('back',.20)):
        p=part('chair_brace_'+end,(0,y,.20),'Independent horizontal stretcher',motion='translate for assembly')
        beam('brace',(-.207,y,.20),(.207,y,.20),.032,.032,'wood',p,.006)
    for side,x in (('left',-.207),('right',.207)):
        p=part('chair_brace_'+side,(x,0,.235),'Independent side stretcher',motion='translate for assembly')
        beam('brace',(x,-.20,.235),(x,.20,.235),.032,.032,'wood',p,.006)
    back=part('chair_back',(0,.19,.46),'Curved crest, slatted back and jade inset',motion='translate Y for assembly')
    for x in (-.198,.198):
        beam('back_post',(x,.19,.43),(x,.235,.94),.043,.043,'wood_dark',back,.008)
    pts=[(-.25+i*.05,.24,.95+.025*math.cos((-1+i*.2)*PI/2)) for i in range(11)]
    tube('curved_crest',pts,.031,'lacquer',back,8)
    beam('back_lower',(-.20,.21,.57),(.20,.21,.57),.035,.035,'wood',back,.006)
    for x in (-.10,0,.10):
        beam('back_slat',(x,.212,.58),(x,.238,.92),.042,.018,'wood',back,.006)
    cylinder('jade_medallion',.045,.014,(0,.215,.785),'jade',back,16,(PI/2,0,0))
    ring('medallion_rim',.049,.005,.017,(0,.215,.785),'brass',back,16,(PI/2,0,0))


def cart():
    start('cq_cart')
    frame=part('cart_frame',use='Q05 handcart with 0.67 m loading deck and forward shafts')
    for x in (-.48,.48):
        box('underbeam',(.08,1.25,.10),(x,0,.54),'wood_dark',frame,.012)
    for i in range(6):
        box('deck_plank',(1.12,.199,.045),(0,-.515+i*.205,.6475),'wood',frame,.007)
    for x in (-.57,.57):
        for y in (-.57,.57):
            box('stake',(.055,.055,.38),(x,y,.78),'wood_dark',frame,.008)
            box('stake_cap',(.065,.065,.035),(x,y,.975),'brass',frame,.006)
        for z in (.75,.90):
            box('side_rail',(.035,1.19,.065),(x,0,z),'wood',frame,.007)
    for z in (.75,.90):
        box('rear_rail',(1.12,.04,.065),(0,.58,z),'wood',frame,.007)
    rod('axle',(-.76,0,.36),(.76,0,.36),.035,'iron',frame,12)
    for side,x in (('left',-.69),('right',.69)):
        w=part('cart_wheel_'+side,(x,0,.36),'Spoked wheel; axle pivot',motion='rotate X; positive forward sign depends on travel')
        ring('wood_felloe',.35,.062,.065,(x,0,.36),'wood_dark',w,28,(0,PI/2,0))
        ring('iron_tire',.36,.017,.073,(x,0,.36),'iron',w,28,(0,PI/2,0))
        for i in range(10):
            a=i*2*PI/10
            beam('wheel_spoke',(x,.07*math.sin(a),.36+.07*math.cos(a)),
                 (x,.30*math.sin(a),.36+.30*math.cos(a)),.035,.035,'wood_edge',w,.005)
        cylinder('hub',.075,.15,(x,0,.36),'wood',w,16,(0,PI/2,0))
        cylinder('hub_pin',.027,.17,(x,0,.36),'brass',w,12,(0,PI/2,0))
        for i in range(6):
            a=i*2*PI/6
            cylinder('rim_rivet',.009,.078,(x,.319*math.sin(a),.36+.319*math.cos(a)),
                     'brass',w,6,(0,PI/2,0))
    shaft_pitch=math.atan2(.32,1.14)
    support_y=-.76
    support_z=.56+(-.48-support_y)*.32/1.14
    for x in (-.43,.43):
        beam('shaft',(x,-.48,.56),(x,-1.62,.88),.055,.055,'wood',frame,.01)
        beam('shaft_grip',(x,-1.39,.815),(x,-1.62,.88),.065,.065,'lacquer',frame,.015)
        # Two captive parking legs: each post enters a visible collar on its own shaft.
        # Feet are grounded; a diagonal stay fixes each leg back to the chassis.
        foot_x=math.copysign(.48,x)
        beam('parking_leg',(foot_x,-.83,.026),(x,support_y,support_z-.015),
             .055,.054,'lacquer',frame,.007)
        box('shaft_collar',(.075,.088,.067),(x,support_y,support_z),'brass',frame,.008,(-shaft_pitch,0,0))
        peg('shaft_collar_pin',x,support_y,support_z+.036,frame,'iron',.011)
        beam('parking_stay',(math.copysign(.465,x),-.808,.21),(foot_x,-.40,.535),
             .038,.038,'wood_dark',frame,.005)
        box('parking_foot',(.068,.092,.036),(foot_x,-.83,.018),'iron',frame,.005)
    tail=part('cart_front_gate',(0,-.59,.69),'Removable front rail; hinge at deck edge',motion='rotate X -1.4 rad')
    box('gate',(1.08,.035,.08),(0,-.59,.75),'wood',tail,.007)
    for x in (-.44,.44):
        cylinder('gate_pin',.018,.065,(x,-.59,.69),'brass',tail,10,(0,PI/2,0))
    part('cargo_socket_straw',(-.25,-.24,.672),'Empty placement socket for cargo_straw')
    part('cargo_socket_paper',(.30,-.24,.672),'Empty placement socket for cargo_paper')
    part('cargo_socket_weather',(0,.32,.672),'Empty placement socket for cargo_weather')


def loop_rect(name,x,y,z,w,h,parent,mat='rope',plane='XZ',radius=.008):
    # Rounded cinch follows bevelled parcel corners with explicit short segments.
    r=min(w,h)*.12
    pts=[]
    for cx,cy,a0 in ((w/2-r,h/2-r,0),(-w/2+r,h/2-r,90),(-w/2+r,-h/2+r,180),(w/2-r,-h/2+r,270)):
        for i in range(4):
            a=math.radians(a0+i*30)
            u=cx+r*math.cos(a)
            v=cy+r*math.sin(a)
            pts.append((x+u,y,z+v) if plane=='XZ' else (x,y+u,z+v))
    return tube(name,pts,radius,mat,parent,sides=5,closed=True)


def cargo():
    start('cq_cargo')
    straw=part('cargo_straw',(-.76,0,0),'Straw-wrapped bale; bottom-centre pickup pivot',motion='translate; reparent to cargo_socket_straw')
    x=-.76
    box('bale_core',(.60,.43,.38),(x,0,.19),'straw',straw,.075,segments=3)
    # Woven bands and long irregular strands remain geometry, not image decals.
    for i in range(15):
        yy=-.18+i*.025
        points=[(x-.27+k*.09,yy+.004*math.sin(k*2+i),.38-.018*abs(k-3)/3) for k in range(7)]
        tube('straw_fibre',points,.0028,'straw_light' if i%2 else 'rope',straw,4)
    for i in range(13):
        xx=x-.24+i*.04
        rod('end_straw',(xx,-.213,.07),(xx+.012,-.213,.30),.0025,'straw_light',straw,4)
    for xx in (x-.17,x+.17):
        loop_rect('bale_cinch',xx,0,.19,.445,.389,straw,plane='YZ',radius=.009)
    tube('bale_knot',[(x-.02,-.01,.395),(x+.02,.025,.397),(x+.025,-.02,.397),(x-.02,-.01,.395)],.008,'rope',straw,5)
    paper=part('cargo_paper',(0,0,0),'Ivory paper parcel with cross tie and red seal; bottom-centre pivot',motion='translate; reparent to cargo_socket_paper')
    box('paper_parcel',(.43,.43,.31),(0,0,.155),'paper',paper,.028,segments=2)
    # Folded triangular end flaps and folded seam define packaging construction.
    mesh('paper_fold',[(-.21,-.219,.025),(.21,-.219,.025),(0,-.222,.20)],[(0,1,2)],'ivory',paper)
    mesh('paper_fold_upper',[(-.21,-.22,.285),(.21,-.22,.285),(0,-.225,.15)],[(2,1,0)],'paper',paper)
    loop_rect('paper_tie_x',0,0,.155,.444,.323,paper,radius=.005)
    loop_rect('paper_tie_y',0,0,.155,.444,.323,paper,plane='YZ',radius=.005)
    box('paper_label',(.115,.075,.003),(.055,-.055,.313),'ivory',paper,.007)
    cylinder('parcel_seal',.023,.004,(.058,-.059,.317),'lacquer',paper,12)
    weather=part('cargo_weather',(.76,0,0),'Covered slatted crate; cover is a separate child',motion='translate; reparent to cargo_socket_weather')
    x=.76
    for i in range(4):
        box('cargo_floor',(.60,.105,.03),(x,-.168+i*.112,.015),'wood_dark',weather,.004)
    for xx in (x-.28,x+.28):
        for yy in (-.22,.22):
            box('cargo_corner',(.04,.04,.39),(xx,yy,.195),'wood_edge',weather,.006)
    for i in range(3):
        for yy in (-.234,.234):
            box('cargo_slat',(.61,.025,.093),(x,yy,.07+i*.115),'wood',weather,.004)
        for xx in (x-.295,x+.295):
            box('cargo_end_slat',(.025,.46,.093),(xx,0,.07+i*.115),'wood',weather,.004)
    cover=part('cargo_weather_cover',(x,0,.39),'Draped jade weather cloth; lift independently',parent=weather,motion='translate Y +0.20')
    nx,ny=12,8
    verts=[]
    for j in range(ny+1):
        yy=-.263+j*.526/ny
        for i in range(nx+1):
            xx=-.34+i*.68/nx
            drop=max(0,abs(xx)-.245)*2.1+max(0,abs(yy)-.20)*1.0
            zz=.438-drop+.012*math.cos(xx*17)+.007*math.sin(yy*24+xx*9)
            verts.append((x+xx,yy,zz))
    faces=[]
    for j in range(ny):
        for i in range(nx):
            a=j*(nx+1)+i
            faces.append((a,a+1,a+nx+2,a+nx+1))
    mesh('folded_weather_cloth',verts,faces,'cloth',cover,True)
    for xx in (x-.17,x+.17):
        loop_rect('cover_tie',xx,0,.215,.525,.45,cover,plane='YZ',radius=.006)
    for yy in (-.264,.264):
        tube('cover_hem',[(x+(-.34+i*.068),yy,.438-max(0,abs(-.34+i*.068)-.245)*2.1-.064
                            +.012*math.cos((-.34+i*.068)*17)+.007*math.sin(yy*24+(-.34+i*.068)*9)) for i in range(11)],
             .004,'straw_light',cover,5)


def page_surface(name,cx,cy,z,side,parent,lines=True):
    # Raised spine easing down to a slightly curled fore-edge; actual paper profile.
    profile=[(0,.024),(.035,.014),(.09,.002),(.16,-.001),(.219,.007)]
    verts=[]
    for yy in (-.155,.155):
        verts.extend((cx+side*x,cy+yy,z+zz) for x,zz in profile)
    faces=[]
    for i in range(4):
        f=(i,i+1,i+6,i+5)
        faces.append(f if side>0 else tuple(reversed(f)))
    mesh(name,verts,faces,'paper',parent)
    if lines:
        for row in range(8):
            yy=cy-.115+row*.032
            for a,b in ((.045,.088),(.102,.150),(.163,.196)):
                if (row+int(a*100))%6==0: continue
                def zh(t):
                    return z+float(np.interp(t,[q[0] for q in profile],[q[1] for q in profile]))+.0015
                aa=cx+side*a; bb=cx+side*b
                mesh('fictional_ledger_rule',[(aa,yy,zh(a)),(bb,yy,zh(b)),(bb,yy+.0025,zh(b)),(aa,yy+.0025,zh(a))],
                     [(0,1,2,3)] if side>0 else [(3,2,1,0)],'ink',parent)


def receipt_holder(name,x,y,parent=None):
    p=part(name,(x,y,.88),'Receipt sorting holder with independent receipt slips',parent=parent)
    box('holder_base',(.20,.15,.022),(x,y,.891),'lacquer',p,.009)
    box('holder_back',(.20,.018,.16),(x,y+.065,.971),'wood_dark',p,.008)
    for xx in (x-.087,x+.087):
        rod('receipt_rail',(xx,y-.065,.91),(xx,y-.065,.995),.009,'brass',p)
    rod('receipt_crossbar',(x-.087,y-.065,.995),(x+.087,y-.065,.995),.008,'brass',p)
    for i in range(3):
        slip=part(name+'_slip_'+str(i+1),(x,y-.024+i*.024,.904),'Individual receipt; bottom pivot',parent=p,motion='translate Y and rotate X')
        box('receipt_paper',(.14,.006,.14),(x+(i-1)*.009,y-.023+i*.024,.974),'paper',slip,.002,rot=(.08*(i-1),0,.04*(i-1)))
        for row in range(4):
            box('receipt_mark',(.08-(row%2)*.02,.001,.002),(x,y-.028+i*.024,1.012-row*.019),'ink',slip,0)
    return p


def documents():
    start('cq_documents')
    table=part('scholar_table',use='Q06 scribe / Q08 ledger desk, tabletop at 0.88 m')
    tabletop(table,1.66,.88,.88,lacquer=True)
    box('writing_mat',(.91,.58,.004),(-.18,-.055,.883),'cloth',table,.02,segments=2)
    book=part('book_open',(-.28,-.12,.896),'Open book root; pages pivot independently at spine',motion='translate')
    for side in (-1,1):
        box('book_cover',(.242,.337,.012),(-.28+side*.12,-.12,.895),'lacquer_dark',book,.006)
    box('book_spine',(.028,.344,.016),(-.28,-.12,.90),'lacquer',book,.006)
    for label,side in (('left',-1),('right',1)):
        pg=part('book_page_'+label,(-.28,-.12,.907),'Page stack, hinge runs front-to-back through spine',parent=book,
                motion='rotate local Z for page turn in glTF (hinge along depth)')
        for i in range(4):
            page_surface('page_layer',-.28,-.12,.907+i*.003,side,pg,lines=(i==3))
    box('book_ribbon',(.014,.21,.002),(-.257,-.262,.922),'lacquer',book,.001)
    scroll=part('scroll',(.25,.18,.885),'Partly opened scroll with two rolled ends',motion='translate')
    box('unrolled_sheet',(.30,.25,.004),(.25,.18,.888),'paper',scroll,.003)
    for xx in (.105,.395):
        cylinder('scroll_roll',.025,.29,(xx,.18,.908),'ivory',scroll,16,(PI/2,0,0))
        for yy in (.027,.333):
            cylinder('scroll_finial',.015,.027,(xx,yy,.908),'wood_dark',scroll,10,(PI/2,0,0))
    for i in range(5):
        box('scroll_rule',(.18,.002,.001),(.25,.11+i*.029,.891),'ink',scroll,0)
    ink=part('inkstone',(.50,-.13,.883),'Hollow inkstone and ink pool')
    bowl('inkstone_bowl',.50,-.13,.884,.078,.028,'iron',ink)
    cylinder('ink_pool',.055,.004,(.50,-.13,.90),'ink',ink,20)
    brush=part('inkbrush',(.48,-.29,.91),'Brush grip pivot',motion='translate to page; rotate X/Z')
    rod('brush_shaft',(.35,-.29,.911),(.62,-.29,.911),.008,'wood_edge',brush,10)
    rod('brush_ferrule',(.33,-.29,.911),(.365,-.29,.911),.009,'brass',brush,10)
    cylinder('brush_tip',.009,.045,(.313,-.29,.911),'ink',brush,10,(0,-PI/2,0),top=.001)
    for xx in (.40,.57):
        bowl('brush_rest',xx,-.29,.884,.022,.019,'jade',table)
    pad=part('stamp_pad',(.68,.04,.882),'Cinnabar-colored pad, visual only')
    box('pad_case',(.15,.14,.018),(.68,.04,.891),'wood_dark',pad,.012)
    box('pad_ink',(.126,.117,.006),(.68,.04,.903),'lacquer',pad,.01)
    stamp=part('stamp',(.66,.23,.884),'Stamp bottom pivot',motion='translate above receipt; press Y down')
    box('stamp_base',(.09,.09,.025),(.66,.23,.897),'brass',stamp,.006)
    lathe('stamp_handle',[(0,0),(.035,0),(.038,.018),(.023,.045),(.028,.067),(.026,.088),(0,.09)],
          (.66,.23,.91),'lacquer',stamp,12)
    cylinder('stamp_top_jade',.017,.006,(.66,.23,1.002),'jade',stamp,12)
    receipt_holder('receipt_holder_pending',-.68,.27)
    receipt_holder('receipt_holder_verified',-.40,.29)
    # A small brass abacus silhouette strengthens ledger identity without crowding pages.
    ab=part('ledger_counter',(.0,.31,.884),'Small counting frame for Q08')
    for yy in (.265,.365):
        box('abacus_rail',(.24,.018,.024),(0,yy,.90),'wood_dark',ab,.005)
    for xx in (-.109,.109):
        box('abacus_end',(.018,.11,.024),(xx,.315,.90),'wood_dark',ab,.005)
    for i in range(5):
        xx=-.079+i*.0395
        rod('abacus_rod',(xx,.27,.90),(xx,.36,.90),.003,'brass',ab,6)
        for j in range(3):
            sphere('abacus_bead',(xx,.284+j*.022,.905),(.014,.008,.012),'jade',ab,8,4)


def cloth_banner(name,x,y,z,width,height,parent):
    nx,ny=8,12
    verts=[]
    for j in range(ny+1):
        t=j/ny
        for i in range(nx+1):
            u=i/nx
            zz=z-t*height
            if j==ny: zz+=.11*(1-abs(u-.5)*2)
            yy=y+.026*math.sin(u*PI*4+t*1.7)*t+.015*t*t
            verts.append((x+(u-.5)*width,yy,zz))
    faces=[]
    for j in range(ny):
        for i in range(nx):
            a=j*(nx+1)+i
            faces.append((a,a+1,a+nx+2,a+nx+1))
    mesh(name,verts,faces,'lacquer',parent,True)
    for side in (0,nx):
        tube('banner_edge',[verts[j*(nx+1)+side] for j in range(ny+1)],.004,'brass',parent,5)
    # Fictional geometric medallion, no religious or real textual symbols.
    ellipse('banner_medallion',(x,y-.024,z-height*.42),width*.24,height*.14,.007,'brass',parent,'XZ',20)
    mesh('banner_diamond',[(x,y-.026,z-height*.30),(x+.053,y-.026,z-height*.42),
                          (x,y-.026,z-height*.54),(x-.053,y-.026,z-height*.42)],[(0,1,2,3)],'ivory',parent)
    for i in range(9):
        xx=x-width*.45+i*width*.9/8
        zz=z-height+.11*(1-abs(i/8-.5)*2)
        rod('banner_fringe',(xx,y+.012,zz),(xx,y+.015,zz-.052),.004,'brass',parent,5)


def stool(name,x,y):
    p=part(name,(x,y,0),'Audience stool, seat at 0.43 m',motion='translate')
    lathe('stool_seat',[(0,.397),(.185,.397),(.20,.405),(.20,.422),(.188,.43),(0,.43)],
          (x,y,0),'wood',p,24)
    ring('seat_edge',.201,.01,.012,(x,y,.412),'lacquer',p,24)
    for i in range(3):
        a=i*2*PI/3+PI/6
        beam('stool_leg',(x+.16*math.cos(a),y+.16*math.sin(a),.015),
             (x+.12*math.cos(a),y+.12*math.sin(a),.40),.041,.041,'wood_dark',p,.007)
    ring('stool_stretcher',.135,.015,.018,(x,y,.17),'wood_edge',p,18)


def stage():
    start('cq_stage')
    floor=part('stage_platform',use='Q07 low platform with scalloped lacquer apron and clear centre')
    box('stage_plinth',(2.66,1.40,.15),(0,.12,.075),'lacquer_dark',floor,.035,segments=2)
    for i in range(7):
        box('stage_plank',(2.61,.195,.04),(0,-.47+i*.196,.17),'wood',floor,.005)
    box('stage_nosing',(2.68,.045,.055),(0,-.59,.166),'brass',floor,.01)
    box('stage_step',(1.00,.25,.085),(0,-.71,.0425),'lacquer',floor,.015,segments=2)
    for x in (-.94,-.47,0,.47,.94):
        box('apron_inset',(.33,.008,.07),(x,-.585,.085),'lacquer',floor,.02,segments=2)
        cylinder('apron_stud',.012,.009,(x,-.593,.085),'brass',floor,8,(PI/2,0,0))
    for side,x in (('left',-1.05),('right',1.05)):
        p=part('lantern_stand_'+side,(x,-.13,.19),'Lantern stand on platform')
        lathe('stand_base',[(0,0),(.15,0),(.15,.027),(.12,.05),(.08,.075),(.047,.09),(0,.09)],
              (x,-.13,.19),'lacquer',p,16)
        rod('lantern_post',(x,-.13,.26),(x,-.13,1.65),.025,'wood_dark',p,12)
        for z in (.29,1.29,1.62):
            ring('post_collar',.031,.008,.03,(x,-.13,z),'brass',p,12)
        tube('crooked_arm',[(x,-.13,1.60),(x,-.13,1.70),(x+(-.16 if x>0 else .16),-.13,1.75),
                            (x+(-.26 if x>0 else .26),-.13,1.70)],.019,'lacquer',p,8)
        lx=x+(-.22 if x>0 else .22)
        socket=part('light_socket_'+side,(lx,-.13,1.68),'Target hook for lantern placement')
        ellipse('hook',(lx,-.13,1.665),.03,.036,.006,'brass',socket,'XZ',14)
        lamp=part('lantern_'+side,(lx,-.13,1.62),'Lantern hanging pivot',motion='rotate Z +/-0.08 for sway')
        body=part('lantern_glow_'+side,(lx,-.13,1.34),'Paper glow surface; adjust emissive intensity for lighting cue',parent=lamp)
        profile=[(0,0),(.095,0),(.15,.045),(.18,.12),(.18,.22),(.15,.295),(.095,.34),(0,.34)]
        lathe('paper_lantern',profile,(lx,-.13,1.24),'lantern',body,24)
        for z,r in ((1.25,.103),(1.39,.182),(1.565,.104)):
            ring('lantern_hoop',r,.009,.018,(lx,-.13,z),'lacquer',lamp,24)
        for i in range(12):
            a=i*2*PI/12
            tube('lantern_rib',[(lx+r*math.cos(a),-.13+r*math.sin(a),1.24+z) for r,z in profile[1:-1]],
                 .0035,'lacquer_dark',lamp,5)
        cylinder('lantern_cap',.106,.026,(lx,-.13,1.58),'brass',lamp,16)
        rod('lantern_hanger',(lx,-.13,1.59),(lx,-.13,1.64),.008,'brass',lamp)
        cylinder('tassel_bead',.022,.04,(lx,-.13,1.21),'jade',lamp,12)
        for i in range(7):
            a=i*2*PI/7
            rod('silk_tassel',(lx+.012*math.cos(a),-.13+.012*math.sin(a),1.19),
                (lx+.017*math.cos(a),-.13+.017*math.sin(a),1.10),.003,'brass',lamp,5)
    for side,x in (('left',-.98),('right',.98)):
        p=part('banner_stand_'+side,(x,.57,.19),'Banner stand, raised on stage')
        box('banner_foot',(.30,.25,.06),(x,.57,.22),'lacquer',p,.02,segments=2)
        rod('banner_pole',(x,.57,.23),(x,.57,1.94),.023,'wood_dark',p,10)
        sphere('banner_finial',(x,.57,1.96),(.033,.033,.043),'brass',p,12,6)
        rod('banner_crossbar',(x-.23,.57,1.86),(x+.23,.57,1.86),.012,'brass',p)
        b=part('banner_'+side,(x,.57,1.85),'Wavy fabric banner with geometric insignia',motion='rotate X slightly')
        cloth_banner('cloth_banner',x,.565,1.85,.40,.93,b)
    stool('audience_stool_left',-.64,-1.06)
    stool('audience_stool_right',.64,-1.06)
    part('performer_mark',(0,.16,.191),'Empty standing mark; centre of stage')


BUILDERS = dict(zip(KIT_NAMES,(kitchen,prep,joinery,chair,cart,cargo,documents,stage)))


def join_semantic_meshes():
    # Preserve semantic empty nodes, combining decoration under each into one mesh.
    for p in PARTS:
        children=[o for o in p.children if o.type=='MESH']
        if not children: continue
        bpy.ops.object.select_all(action='DESELECT')
        for o in children: o.select_set(True)
        bpy.context.view_layer.objects.active=children[0]
        bpy.ops.object.join()
        o=bpy.context.object
        o.name=p.name+'_mesh'
        o.data.name=p.name+'_geometry'
    bpy.context.view_layer.update()
    coords=[o.matrix_world@Vector(c) for o in bpy.context.scene.objects if o.type=='MESH' for c in o.bound_box]
    mn=Vector([min(v[i] for v in coords) for i in range(3)])
    mx=Vector([max(v[i] for v in coords) for i in range(3)])
    shift=Vector((-(mn.x+mx.x)/2,-(mn.y+mx.y)/2,-mn.z))
    for o in ROOT.children: o.location+=shift
    bpy.context.view_layer.update()
    return list(shift)


def glb_metrics(path):
    raw=path.read_bytes()
    if raw[:4]!=b'glTF' or struct.unpack_from('<I',raw,4)[0]!=2:
        raise RuntimeError('Invalid GLB header: '+str(path))
    if struct.unpack_from('<I',raw,8)[0]!=len(raw): raise RuntimeError('GLB byte length mismatch')
    chunks={}
    off=12
    while off<len(raw):
        length,kind=struct.unpack_from('<I4s',raw,off)
        chunks[kind]=raw[off+8:off+8+length]
        off+=8+length
    g=json.loads(chunks[b'JSON'])
    binary=chunks.get(b'BIN\0',b'')
    dtype={5126:'<f4',5125:'<u4',5123:'<u2',5121:'u1',5122:'<i2',5120:'i1'}
    components={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}
    def accessor(index):
        a=g['accessors'][index]; v=g['bufferViews'][a['bufferView']]
        dt=np.dtype(dtype[a['componentType']]); n=components[a['type']]
        offset=v.get('byteOffset',0)+a.get('byteOffset',0)
        arr=np.ndarray((a['count'],n),dtype=dt,buffer=binary,offset=offset,
                       strides=(v.get('byteStride',dt.itemsize*n),dt.itemsize))
        if not np.isfinite(arr).all(): raise RuntimeError('Nonfinite accessor')
        return arr
    parent_map={}
    for i,node in enumerate(g['nodes']):
        for c in node.get('children',[]): parent_map[c]=i
    def local_matrix(n):
        if 'matrix' in n: return np.array(n['matrix']).reshape((4,4),order='F')
        from mathutils import Matrix, Quaternion
        t=Matrix.Translation(n.get('translation',(0,0,0)))
        q=n.get('rotation',(0,0,0,1))
        r=Quaternion((q[3],q[0],q[1],q[2])).to_matrix().to_4x4()
        s=Matrix.Diagonal((*n.get('scale',(1,1,1)),1))
        return np.array(t@r@s)
    matrices={}
    def world(i):
        if i not in matrices:
            m=local_matrix(g['nodes'][i])
            matrices[i]=world(parent_map[i])@m if i in parent_map else m
        return matrices[i]
    names=[n.get('name') for n in g['nodes']]
    if len(set(names))!=len(names): raise RuntimeError('Duplicate node names')
    all_points=[]; data=[]; totals=0; primitives=0
    for i,n in enumerate(g['nodes']):
        pts=[]; tris=0
        if 'mesh' in n:
            for p in g['meshes'][n['mesh']]['primitives']:
                if p.get('mode',4)!=4: raise RuntimeError('Nontriangle primitive')
                xyz=accessor(p['attributes']['POSITION']).astype(float)
                xyz1=np.concatenate((xyz,np.ones((len(xyz),1))),axis=1)
                transformed=(world(i)@xyz1.T).T[:,:3]
                pts.extend(transformed.tolist())
                count=accessor(p['indices']).size if 'indices' in p else len(xyz)
                tris+=count//3; primitives+=1
                if 'indices' in p and int(accessor(p['indices']).max())>=len(xyz):
                    raise RuntimeError('Index outside POSITION accessor')
        totals+=tris; all_points.extend(pts)
        row={'name':n['name'],'parent':g['nodes'][parent_map[i]]['name'] if i in parent_map else None,
             'type':'mesh' if 'mesh' in n else 'transform',
             'world_pivot_m':[round(float(v),6) for v in world(i)[:3,3]],
             'local_translation_m':n.get('translation',[0,0,0]),
             'local_rotation_xyzw':n.get('rotation',[0,0,0,1]),
             'triangles':tris}
        if pts:
            a=np.array(pts)
            row['bounds_m']={'min':a.min(0).round(6).tolist(),'max':a.max(0).round(6).tolist()}
        if n['name'] in INTENT: row.update(INTENT[n['name']])
        data.append(row)
    a=np.array(all_points); mn=a.min(0); mx=a.max(0)
    if abs(mn[1])>.0001 or abs(mn[0]+mx[0])>.0002 or abs(mn[2]+mx[2])>.0002:
        raise RuntimeError('Asset origin is not bottom centre: '+path.name)
    if totals>=BUDGETS[path.stem]:
        raise RuntimeError(f'{path.name}: {totals} triangles exceeds strict <{BUDGETS[path.stem]} budget')
    if g.get('cameras') or g.get('animations') or 'KHR_lights_punctual' in g.get('extensions',{}):
        raise RuntimeError('Unexpected camera, light or animation in export')
    if any('uri' in im for im in g.get('images',[])): raise RuntimeError('External image in GLB')
    if any(b.get('uri') for b in g['buffers']): raise RuntimeError('External buffer in GLB')
    expected={p.name for p in PARTS}
    if not expected.issubset(set(names)): raise RuntimeError('Semantic node missing in GLB')
    return {'file':path.name,'bytes':len(raw),'sha256':hashlib.sha256(raw).hexdigest(),
            'triangles':totals,'triangle_budget_exclusive':BUDGETS[path.stem],
            'bounds_m':{'min':mn.round(6).tolist(),'max':mx.round(6).tolist(),
                        'size':(mx-mn).round(6).tolist()},
            'node_count':len(data),'mesh_count':len(g.get('meshes',[])),
            'draw_primitives':primitives,'embedded_images':len(g.get('images',[])),
            'materials':[{'name':m['name'],'roughness':m.get('pbrMetallicRoughness',{}).get('roughnessFactor',1),
                          'metalness':m.get('pbrMetallicRoughness',{}).get('metallicFactor',1)} for m in g.get('materials',[])],
            'nodes':data,'semantic_nodes':[n['name'] for n in data if n['name'] in expected],
            'validation':{'finite_accessors':True,'index_ranges':True,'origin_bottom_center':True,
                          'semantic_names_preserved':True,'no_external_resources':True,
                          'no_cameras_lights_animations':True,'world_space_bounds':True}}


def export_kit(name,out):
    BUILDERS[name]()
    shift=join_semantic_meshes()
    dest=out/(name+'.glb')
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.export_scene.gltf(filepath=str(dest),export_format='GLB',export_yup=True,
                              use_selection=True,export_cameras=False,export_lights=False,
                              export_animations=False,export_extras=True,export_texcoords=True,
                              export_normals=True,export_materials='EXPORT',export_apply=True)
    result=glb_metrics(dest)
    result['authoring_recenter_blender_xyz_m']=shift
    result['provenance']={'kind':'self-authored','license':'CC0-1.0',
                          'geometry':'Analytic meshes and Blender primitives with bevels, shaped profiles, joinery and modeled ornament.',
                          'textures':'Analytic wood fibres, growth lines and knot generated by this script; embedded PNGs.',
                          'external_assets':False,'external_services':False}
    result['intended_usage']=LABELS[name][1]
    print('CQ_EXPORT '+json.dumps({k:result[k] for k in ('file','triangles','bytes','bounds_m')}),flush=True)
    return result


def look_at(obj,point):
    obj.rotation_euler=(Vector(point)-obj.location).to_track_quat('-Z','Y').to_euler()


def render_kit(name,path,art,result,width=960,height=800):
    # Inspect the actual exported artifact, not the authoring scene.
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(path))
    sc=bpy.context.scene
    sc.render.engine='CYCLES'
    sc.cycles.samples=40
    sc.cycles.use_denoising=True
    sc.cycles.device='CPU'
    sc.render.resolution_x=width; sc.render.resolution_y=height
    sc.render.resolution_percentage=100
    sc.render.image_settings.file_format='PNG'
    sc.view_settings.view_transform='AgX'
    # Imported glTF is converted back to Blender's Z-up convention.
    sc.world=bpy.data.worlds.new('render_only_world')
    sc.world.use_nodes=True
    sc.world.node_tree.nodes['Background'].inputs[0].default_value=(.48,.46,.42,1)
    sc.world.node_tree.nodes['Background'].inputs[1].default_value=.6
    matte=bpy.data.materials.new('render_only_ground')
    matte.use_nodes=True
    matte.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value=(*linear('DED7C8'),1)
    matte.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value=.94
    bpy.ops.mesh.primitive_plane_add(size=200,location=(0,0,-.009))
    bpy.context.object.data.materials.append(matte)
    size=result['bounds_m']['size']; hi=size[1]
    focus=Vector((0,0,hi*.43))
    bpy.ops.object.camera_add(location=focus+Vector((3.3,-5.5,3.3)))
    cam=bpy.context.object; cam.data.type='ORTHO'
    look_at(cam,focus)
    cam.data.ortho_scale=max(size[0]*.94+size[2]*.61, hi*1.32,1.05)*1.27
    sc.camera=cam
    for pos,power,area in (((-3,-4,6),850,4.0),((4,-1,4),650,3.0),((1,4,5),1100,3.0)):
        bpy.ops.object.light_add(type='AREA',location=pos)
        light=bpy.context.object; light.data.energy=power; light.data.shape='DISK'; light.data.size=area
        look_at(light,focus)
    sc.render.filepath=str(art/(name+'.png'))
    bpy.ops.render.render(write_still=True)
    print('CQ_RENDER '+sc.render.filepath,flush=True)


def caption_font_path(explicit=None):
    candidates=[explicit] if explicit else [
        Path(os.environ.get('WINDIR','C:/Windows'))/'Fonts'/'arial.ttf',
        Path('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'),
        Path('/System/Library/Fonts/Supplemental/Arial.ttf'),
    ]
    for path in candidates:
        if path.is_file(): return path.resolve()
    raise FileNotFoundError('Vietnamese caption font not found; supply --font /path/to/font.ttf')


def make_contact_sheet(art,results,font_path):
    # Use a local system font with Vietnamese glyphs for renders only; never embed it in GLBs.
    # Compose using Blender image buffers without Pillow or additional packages.
    tw,th=960,800
    header,caption,pad=150,108,28
    sw=4*tw+5*pad; sh=2*(th+caption)+3*pad+header
    base=np.ones((sh,sw,4),np.float32)
    base[:,:,:3]=np.array(linear('E9E2D4'))
    for idx,name in enumerate(KIT_NAMES):
        im=bpy.data.images.load(str(art/(name+'.png')),check_existing=False)
        px=np.empty(tw*th*4,np.float32); im.pixels.foreach_get(px)
        tile=px.reshape((th,tw,4))
        col=idx%4; row=idx//4
        xx=pad+col*(tw+pad)
        yy=sh-header-pad-row*(th+caption+pad)-th
        base[yy:yy+th,xx:xx+tw]=tile
        bpy.data.images.remove(im)
    im=bpy.data.images.new('CQ_contact_base',width=sw,height=sh,alpha=True)
    im.pixels.foreach_set(base.ravel())
    im.file_format='PNG'; im.filepath_raw=str(art/'contact_base.png'); im.save()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc=bpy.context.scene; sc.render.engine='CYCLES'
    sc.cycles.device='CPU'; sc.cycles.samples=4
    sc.render.resolution_x=sw; sc.render.resolution_y=sh; sc.render.resolution_percentage=100
    sc.render.film_transparent=True
    sc.view_settings.view_transform='Standard'
    bpy.ops.object.camera_add(location=(sw/2,sh/2,10))
    cam=bpy.context.object; cam.data.type='ORTHO'; cam.data.ortho_scale=sw
    cam.rotation_euler=(0,0,0); sc.camera=cam
    ink=bpy.data.materials.new('caption_ink'); ink.use_nodes=True
    p=ink.node_tree.nodes.get('Principled BSDF')
    p.inputs['Base Color'].default_value=(0,0,0,1)
    p.inputs['Emission Color'].default_value=(*linear('3F3029'),1)
    p.inputs['Emission Strength'].default_value=1
    font=bpy.data.fonts.load(str(font_path))
    def text(body,x,y,size):
        curve=bpy.data.curves.new('caption','FONT'); curve.body=body; curve.size=size
        curve.font=font
        ob=bpy.data.objects.new('caption',curve); sc.collection.objects.link(ob)
        ob.location=(x,y,0); ob.data.materials.append(ink)
    text('CHÂN NGHỀ  /  BỘ ĐẠO CỤ NHIỆM VỤ',pad,sh-65,43)
    text('TỰ DỰNG  |  TỈ LỆ THẬT  |  SƠN MÀI, GỖ, MÀU NGÀ, ĐỒNG THAU VÀ NGỌC',pad,sh-115,25)
    for idx,res in enumerate(results):
        name=KIT_NAMES[idx]; col=idx%4; row=idx//4
        xx=pad+col*(tw+pad); yy=sh-header-pad-row*(th+caption+pad)-th
        text(LABELS[name][0],xx+12,yy-36,31)
        size=res['bounds_m']['size']
        dims=' × '.join(f'{v:.2f}'.replace('.',',') for v in size)
        triangles=f"{res['triangles']:,}".replace(',','.')
        text(f'{triangles} tam giác  |  {dims} m (rộng × cao × sâu)',xx+12,yy-70,24)
        text(LABELS[name][1],xx+12,yy-99,22)
    sc.render.filepath=str(art/'contact_labels.png'); sc.render.image_settings.file_format='PNG'
    bpy.ops.render.render(write_still=True)
    # Alpha-over in scene-linear space, retaining the original physically lit renders.
    layers=[]
    for fname in ('contact_base.png','contact_labels.png'):
        q=bpy.data.images.load(str(art/fname),check_existing=False)
        px=np.empty(sw*sh*4,np.float32); q.pixels.foreach_get(px)
        layers.append(px.reshape((sh,sw,4))); bpy.data.images.remove(q)
    under,over=layers; alpha=over[:,:,3:4]
    rgba=np.concatenate((over[:,:,:3]*alpha+under[:,:,:3]*(1-alpha),np.ones((sh,sw,1),np.float32)),axis=2)
    final=bpy.data.images.new('CQ_contact_sheet',width=sw,height=sh,alpha=False)
    final.pixels.foreach_set(rgba.ravel()); final.file_format='PNG'
    final.filepath_raw=str(art/'cq_contact_sheet.png'); final.save()
    # Intermediate art files are owned outputs and not needed for the deliverable.
    for fname in ('contact_base.png','contact_labels.png'): (art/fname).unlink()
    print('CQ_CONTACT_SHEET '+str(art/'cq_contact_sheet.png'),flush=True)


def main():
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--out',required=True,type=Path)
    ap.add_argument('--assets',required=True,type=Path)
    ap.add_argument('--art',type=Path)
    ap.add_argument('--font',type=Path,help='Optional local font with Vietnamese glyphs for the contact sheet')
    ap.add_argument('--only',choices=KIT_NAMES,nargs='+')
    ap.add_argument('--skip-renders',action='store_true')
    ap.add_argument('--render-only',action='store_true')
    args=ap.parse_args(sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else [])
    out=args.out.resolve(); assets=args.assets.resolve(); art=args.art.resolve() if args.art else None
    # Guard the fixed output families, including accidental attempts to export elsewhere.
    if out.name!='models' or out.parent.name!='public':
        raise ValueError('--out must point to public/models')
    if assets.name!='assets-career-quests': raise ValueError('--assets must be assets-career-quests')
    if art and (art.name!='art' or art.parent.name!='career-quests-2026-11-18' or art.parent.parent.name!='output'):
        raise ValueError('--art must be output/career-quests-2026-11-18/art')
    if out.parent.parent!=assets.parent or (art and art.parent.parent.parent!=assets.parent):
        raise ValueError('All outputs must belong to the same isolated project root')
    out.mkdir(parents=True,exist_ok=True); assets.mkdir(parents=True,exist_ok=True)
    if art: art.mkdir(parents=True,exist_ok=True)
    manifest_path=assets/'manifest.json'
    previous=json.loads(manifest_path.read_text('utf-8')) if manifest_path.exists() else None
    if args.render_only:
        if not previous: raise ValueError('--render-only needs an existing manifest')
        results=previous['assets']
    else:
        make_textures(assets/'textures')
        selected=args.only or KIT_NAMES
        by_name={a['file'][:-4]:a for a in previous['assets']} if previous else {}
        checker=Path(__file__).resolve().parents[1]/'check_glb.mjs'
        if not checker.exists(): raise FileNotFoundError('Existing checker missing: '+str(checker))
        for name in selected:
            r=export_kit(name,out)
            proc=subprocess.run(['node',str(checker),str(out/(name+'.glb')),str(BUDGETS[name]-1)],
                                capture_output=True,text=True,encoding='utf-8',check=False)
            if proc.returncode: raise RuntimeError('check_glb failed: '+proc.stdout+proc.stderr)
            report=json.loads(proc.stdout)
            if not report['ok'] or report['tris']!=r['triangles']: raise RuntimeError('Checker triangle mismatch')
            (assets/(name+'.check.json')).write_text(json.dumps(report,indent=2)+'\n',encoding='utf-8')
            r['validation']['existing_check_glb']='pass'
            r['validation']['check_report']=f'assets-career-quests/{name}.check.json'
            by_name[name]=r
        results=[by_name[k] for k in KIT_NAMES if k in by_name]
        manifest={'schema_version':1,'kit':'career-quests','created':'2026-11-18',
                  'generator':'scripts/blender/career-quests/generate.py',
                  'generator_sha256':hashlib.sha256(Path(__file__).read_bytes()).hexdigest(),
                  'blender_version':bpy.app.version_string,'license':'CC0-1.0',
                  'coordinates':{'units':'metres','up':'+Y','front':'+Z','origin':'bottom-centre of world-space mesh bounds',
                                 'bounds_order':'X width, Y height, Z depth','human_reference_m':1.7},
                  'palette':{k:{'srgb_hex':'#'+v[0],'roughness':v[1],'metalness':v[2]} for k,v in PALETTE.items()},
                  'integration':{'load':'GLBLoader; use semantic_nodes and node names, retain transform hierarchy.',
                                 'selection':'Map semantic nodes to careerObject tags owned by the scene.',
                                 'cargo':'Clone cargo_straw/cargo_paper/cargo_weather, preserve child meshes, reset local position to matching cart socket.',
                                 'animation':'No baked animations. Local group pivots and per-node motion hints support controller update(dt).',
                                 'check_glb_bounds':'Existing check_glb reports accessor-local bounds. Use bounds_m here, computed from actual vertex positions and full exported node hierarchy.',
                                 'tables_m':{'cq_kitchen':.86,'cq_prep':.90,'cq_joinery':.92,'cq_documents':.88},
                                 'seating_m':{'cq_chair':.46,'audience_stools':.43}},
                  'quest_kits':{'q01':['cq_kitchen','cq_prep'],'q02':['cq_kitchen','cq_prep'],
                                'q03':['cq_kitchen','cq_prep'],'q04':['cq_joinery','cq_chair'],
                                'q05':['cq_cart','cq_cargo'],'q06':['cq_documents'],
                                'q07':['cq_stage'],'q08':['cq_documents']},
                  'textures':[{'file':'assets-career-quests/textures/'+p.name,'sha256':hashlib.sha256(p.read_bytes()).hexdigest(),
                               'provenance':'Self-authored analytic wood grain; no external inputs'} for p in TEX_PATHS.values()],
                  'assets':results,'complete':len(results)==8,
                  'limits':['No rig, baked animation, collision mesh or LOD; scene owns interaction and collision.',
                            'Banners and paper are intentionally double-sided thin surfaces.',
                            'PBR values and wood PNGs are embedded. Semantic subparts create several draw primitives per kit.']}
        manifest_path.write_text(json.dumps(manifest,indent=2,ensure_ascii=False)+'\n',encoding='utf-8')
    if art and not args.skip_renders:
        for r in results:
            name=r['file'][:-4]
            if args.only and name not in args.only: continue
            render_kit(name,out/r['file'],art,r)
        if len(results)==len(KIT_NAMES) and all((art/(k+'.png')).exists() for k in KIT_NAMES):
            make_contact_sheet(art,results,caption_font_path(args.font))
    print('CQ_DONE '+json.dumps({'assets':len(results),'triangles':sum(r['triangles'] for r in results),
                               'bytes':sum(r['bytes'] for r in results),'manifest':str(manifest_path)}),flush=True)


if __name__=='__main__':
    main()
