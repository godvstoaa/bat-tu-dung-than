# -*- coding: utf-8 -*-
"""
gen_char_look.py — BASELINE look-board + measurements for the character rigs (evidence only: renders + numbers,
never touches the models).

Inputs (read-only):  public/models/<rig>.glb (near mesh) · <rig>.lod.glb (far mesh + armature + clips)
                     <rig>.hd.glb / <rig>.anim.glb / *.k2.glb (JSON header only: triangle counts, clip lists)
Outputs (--out/<rig>/): tiles (PNG) + measure.json + manifest.json (contact sheets are assembled by sheet.mjs)

Run — ONE Blender process per rig, all images rendered inside that process:
  blender -b --python gen_char_look.py -- --models <public/models> --out <tmp dir> --rig hero_m
  options: --stages measure,render   --only s1,s2,s3   --res 480 --small 240 --samples 24 --threads N

What the script assumes about the files (verified on the 8 rigs, 2026-11-25):
  * Meshy rigs: raw vertices are in cm inside a "bind frame" with the hips at z~0 and the soles ~0.98 m BELOW the
    origin; the clips' Hips translation lifts the figure to the origin (the game grounds with minY). hero_f (SmartRig):
    metres, bind frame 0.82 m below the origin. So Blender REST = bind configuration, skeleton inside the mesh.
  * <rig>.glb has an armature but no clips. Its bind pose equals the lod bind pose (<= 2 mm), so the near mesh is
    re-bound to the lod armature by vertex-group / bone name (same thing the game's loadNear() does) and shown with
    the real clips.
  * Bone tails of imported rigs are display-only -> only bone HEADS are used as joints.
  * Materials: the game strips the Meshy emissive map and metalness (characters.js) -> done here in memory too.

How the numbers in measure.json are taken (all in the bind pose = Blender REST, metres, world space):
  height / sole      bounding box of the evaluated mesh (near = <rig>.glb, lod = <rig>.lod.glb)
  head landmarks     central front profile of the Head-weighted vertices (most forward point per 5 mm slice):
                     nose tip = most forward point of the lower head; chin = biggest backward step below it;
                     hairline = first backward step >= 12 mm walking up from just above the eyes; crown = 98.5th
                     percentile of z. Eye line = mesh vertices on the EYES_RAW uv centres (characters.js).
                     The same points are drawn as coloured dots on two tiles of sheet 2 so they can be checked.
  shoulder width     joints = LeftArm..RightArm bone heads; mesh = x extent in a +-2 cm band at shoulder-group
                     height, vertices driven by arm bones excluded
  arm span           shoulder joints + 2 x (upper arm + forearm + hand); hand = bone wrist->fingertip when the rig
                     has finger bones, else wrist joint -> 99th percentile of hand-bone vertices
  foot               vertices of the foot/toe bones within 6.5 cm of the ankle->toe-joint axis
  symmetry           left-half bounds vs mirrored right-half bounds; nearest-neighbour distance of the mirrored
                     point cloud about the bbox centre (mean / p95)
  The "stand" block is the same mesh at frame 0 of the idle clip (what the game shows before anything else).
"""
import bpy, sys, os, math, json, struct, time, argparse
import numpy as np
from mathutils import Vector, Matrix

RIGS_DEFAULT = ["hero_m", "hero_f", "master", "npc_villager", "npc_merchant", "npc_lao", "npc_ba", "npc_nu"]
VARIANTS = [(".near", ""), (".lod", ".lod"), (".hd", ".hd"), (".anim", ".anim"), (".k2", ".k2"), (".hd.k2", ".hd.k2"), (".lod.k2", ".lod.k2")]
HEAD_SET = {"Head", "head_end", "headfront"}
# eye centres (u, v) in the colour atlas — characters.js EYES_RAW, first two numbers of each eye
EYES_RAW = {
    "hero_m": [[0.4359, 0.55654], [0.50752, 0.423]], "hero_f": [[0.40042, 0.64151], [0.42748, 0.65014]],
    "master": [[0.98384, 0.21472], [0.4856, 0.21085]], "npc_villager": [[0.69948, 0.75958], [0.7704, 0.35589]],
    "npc_merchant": [[0.78218, 0.53464], [0.28489, 0.60899]], "npc_lao": [[0.17217, 0.38112], [0.39426, 0.08917]],
    "npc_ba": [[0.25871, 0.50498], [0.23111, 0.23193]], "npc_nu": [[0.75891, 0.483], [0.74126, 0.46533]],
}
# height the game scales each rig to (characters.js HEIGHT) — recorded next to the raw height, not applied in renders
GAME_HEIGHT = {"hero_m": 1.76, "hero_f": 1.66, "master": 1.74, "npc_villager": 1.6, "npc_merchant": 1.72, "npc_lao": 1.66, "npc_ba": 1.54, "npc_nu": 1.63}
SCALE_REF_H = 1.75          # m, reference box shown next to the character (sheet 1)
PALM_SIGN = {}              # (rig, side) -> +1 / -1 override of the palm direction. Default conventions (checked on
                            # top / bottom renders of all 8 rigs): hanging arms = palms towards the thigh (seen from below);
                            # T-pose arms = palms facing down (seen from below). Set -1 to swap palm / back labels.
WB_OK = [True]              # Workbench available in this headless session?


# ----------------------------------------------------------------------------------------------------------------------
# GLB header facts (no geometry decode)
# ----------------------------------------------------------------------------------------------------------------------
def glb_json(path):
    with open(path, "rb") as f:
        head = f.read(20)
        jlen = struct.unpack("<I", head[12:16])[0]
        return json.loads(f.read(jlen).decode("utf8"))


def glb_facts(path):
    g = glb_json(path)
    acc = g.get("accessors", [])
    tris = verts = 0
    for m in g.get("meshes", []):
        for p in m["primitives"]:
            verts += acc[p["attributes"]["POSITION"]]["count"]
            tris += (acc[p["indices"]]["count"] if "indices" in p else acc[p["attributes"]["POSITION"]]["count"]) / 3.0
    anims = []
    for a in g.get("animations", []):
        ts = [acc[s["input"]] for s in a["samplers"]]
        anims.append({"name": a.get("name") or "?", "t0": round(min(t["min"][0] for t in ts), 4),
                      "t1": round(max(t["max"][0] for t in ts), 4), "keys": max(t["count"] for t in ts), "channels": len(a["channels"])})
    skin = (g.get("skins") or [None])[0]
    return {"file": os.path.basename(path), "bytes": os.path.getsize(path), "tris": int(round(tris)), "verts": verts,
            "joints": len(skin["joints"]) if skin else 0, "materials": [m.get("name") for m in g.get("materials", [])],
            "images": len(g.get("images", [])), "anims": anims,
            "vc_lod": bool(g.get("materials") and all("baseColorTexture" not in (m.get("pbrMetallicRoughness") or {}) for m in g["materials"]))}


# ----------------------------------------------------------------------------------------------------------------------
# generic helpers
# ----------------------------------------------------------------------------------------------------------------------
def scene():
    return bpy.context.scene


def wipe():
    for ob in list(bpy.data.objects):
        bpy.data.objects.remove(ob, do_unlink=True)
    for _ in range(6):
        bpy.data.orphans_purge(do_local_ids=True, do_linked_ids=True, do_recursive=True)
    for coll in list(bpy.data.collections):
        if coll.users == 0:
            bpy.data.collections.remove(coll)


def import_glb(path):
    before_o, before_a = set(bpy.data.objects), set(bpy.data.actions)
    bpy.ops.import_scene.gltf(filepath=path, disable_bone_shape=True)
    objs = [o for o in bpy.data.objects if o not in before_o]
    acts = [a for a in bpy.data.actions if a not in before_a]
    arms = [o for o in objs if o.type == "ARMATURE"]
    meshes = [o for o in objs if o.type == "MESH" and any(m.type == "ARMATURE" and m.object for m in o.modifiers)]
    for o in [o for o in objs if o.type == "MESH" and o not in meshes]:  # helper meshes (bone shapes)
        bpy.data.objects.remove(o, do_unlink=True)
    return arms, meshes, acts


def eval_mesh(ob):
    """World-space positions (N,3) and unit normals (N,3) of the evaluated (skinned) mesh."""
    dg = bpy.context.evaluated_depsgraph_get()
    eo = ob.evaluated_get(dg)
    me = eo.to_mesh()
    n = len(me.vertices)
    co = np.empty(n * 3, dtype=np.float32)
    me.vertices.foreach_get("co", co)
    no = np.empty(n * 3, dtype=np.float32)
    me.vertex_normals.foreach_get("vector", no)
    mw = np.array(eo.matrix_world, dtype=np.float64)
    P = co.reshape(n, 3).astype(np.float64) @ mw[:3, :3].T + mw[:3, 3]
    N = no.reshape(n, 3).astype(np.float64) @ mw[:3, :3].T
    ln = np.linalg.norm(N, axis=1, keepdims=True)
    eo.to_mesh_clear()
    return P, N / np.where(ln > 1e-12, ln, 1.0)


def group_weights(ob, pred):
    """Per-vertex summed weight over all vertex groups whose name satisfies pred."""
    names = {g.index: g.name for g in ob.vertex_groups}
    w = np.zeros(len(ob.data.vertices), dtype=np.float32)
    for v in ob.data.vertices:
        s = 0.0
        for ge in v.groups:
            if pred(names.get(ge.group, "")):
                s += ge.weight
        w[v.index] = s
    return w


def pca_axes(P):
    Q = P - P.mean(0)
    evals, evecs = np.linalg.eigh(Q.T @ Q / max(1, len(Q)))
    return evecs[:, ::-1].T.copy(), evals[::-1]


def extent(P, axis):
    t = P @ axis
    return float(t.max() - t.min())


def pct(a, q):
    return float(np.percentile(a, q)) if len(a) else float("nan")


def r4(v):
    return None if v is None else round(float(v), 4)


def dir_name(v):
    dirs = np.array([[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]], dtype=float)
    return ["+X", "-X", "+Y", "-Y", "+Z", "-Z"][int(np.argmax(dirs @ v))]


def dir_vec(az_deg, el_deg):
    """Unit vector from the target towards the camera. az 0 = in front of the character (-Y), 90 = character's left (+X)."""
    az, el = math.radians(az_deg), math.radians(el_deg)
    return Vector((math.sin(az) * math.cos(el), -math.cos(az) * math.cos(el), math.sin(el)))


# ----------------------------------------------------------------------------------------------------------------------
# the rig
# ----------------------------------------------------------------------------------------------------------------------
class Rig:
    def __init__(self, rig, models):
        self.rig, self.dir, self.facts, self.wc = rig, models, {}, {}
        for tag, suf in VARIANTS:
            p = os.path.join(models, rig + suf + ".glb")
            if os.path.exists(p):
                try:
                    self.facts[tag] = glb_facts(p)
                except Exception as e:
                    self.facts[tag] = {"error": str(e)}
        self.lm = {}

    # ------------------------------------------------------------------------------ import + bind
    def load(self):
        arms_l, meshes_l, acts = import_glb(os.path.join(self.dir, self.rig + ".lod.glb"))
        self.actions = {a.name: a for a in acts}
        arms_n, meshes_n, acts_n = import_glb(os.path.join(self.dir, self.rig + ".glb"))
        if not arms_l or not meshes_l:
            raise RuntimeError("lod GLB has no armature or no skinned mesh")
        if not meshes_n:
            raise RuntimeError("near GLB has no skinned mesh")
        self.arm, self.lod, self.near = arms_l[0], meshes_l, meshes_n
        self.head_bones, stack = set(), ["Head"]
        while stack:
            b = stack.pop()
            if b in self.arm.data.bones:
                self.head_bones.add(b)
                stack += [c.name for c in self.arm.data.bones[b].children]
        self.near_arm = arms_n[0] if arms_n else None
        self.near_had_clips = [a.name for a in acts_n]
        # bind poses of both files, compared bone by bone (armature space, converted to metres with the lod mesh unit)
        cmp = {"compared_bones": 0, "max_diff_m": None, "lod_bones_missing_in_near": [], "near_bones_missing_in_lod": []}
        if self.near_arm is not None:
            lb, nb = self.near_arm.data.bones, self.arm.data.bones
            k = float(np.array(self.lod[0].matrix_world)[0, 0])
            mx = 0.0
            for b in nb:
                o = lb.get(b.name)
                if o is None:
                    cmp["lod_bones_missing_in_near"].append(b.name)
                    continue
                mx = max(mx, float(np.abs(np.array(o.matrix_local) - np.array(b.matrix_local)).max()) * k)
                cmp["compared_bones"] += 1
            cmp["near_bones_missing_in_lod"] = [b.name for b in lb if b.name not in nb]
            cmp["max_diff_m"] = mx
            cmp["same_bind"] = bool(cmp["compared_bones"] > 0 and mx < 0.006)
        self.bind_check = cmp
        # re-bind the near mesh to the lod armature by vertex-group / bone name (game: loadNear()).
        # near raw vertices live in the same frame + unit as the lod raw vertices -> copy the lod mesh transform.
        base = self.lod[0].matrix_world.copy()
        for m in self.near:
            m.parent = None
            m.matrix_world = base
            for md in m.modifiers:
                if md.type == "ARMATURE":
                    md.object = self.arm
            names = {g.name for g in m.vertex_groups}
            cmp.setdefault("near_groups_without_bone", []).extend([n for n in names if n not in self.arm.data.bones])
            cmp.setdefault("bones_without_group", []).extend([b.name for b in self.arm.data.bones if b.name not in names])
        for ob in self.lod + self.near:
            fix_materials(ob)
        self.clear_anim()
        self.ad = self.arm.animation_data or self.arm.animation_data_create()
        self.fps = scene().render.fps / scene().render.fps_base

    def clear_anim(self):
        for a in (self.near_arm, self.arm):
            if a is not None and a.animation_data is not None:
                a.animation_data.action = None
                for tr in a.animation_data.nla_tracks:
                    tr.mute = True

    # ------------------------------------------------------------------------------ pose
    def rest(self):
        self.arm.data.pose_position = "REST"

    def set_frame(self, frame):
        self.arm.data.pose_position = "POSE"
        f = float(frame)
        fi = int(math.floor(f + 1e-6))
        scene().frame_set(fi, subframe=max(0.0, f - fi))

    def pose(self, clip, t):
        act = self.actions[clip]
        for tr in self.ad.nla_tracks:
            tr.mute = True
        if self.ad.action != act:
            self.ad.action = act
        try:
            if len(act.slots):
                self.ad.action_slot = act.slots[0]
        except Exception:
            pass
        self.set_frame(t * self.fps)

    def bone_heads(self):
        dg = bpy.context.evaluated_depsgraph_get()
        eo = self.arm.evaluated_get(dg)
        mw = eo.matrix_world
        return {pb.name: mw @ pb.head for pb in eo.pose.bones}

    def joints(self):
        """World-space joint positions (bone heads) valid in REST and in POSE."""
        if self.arm.data.pose_position == "REST":
            mw = self.arm.matrix_world
            return {b.name: mw @ b.head_local for b in self.arm.data.bones}
        return self.bone_heads()

    def bone_rot(self, name):
        """World rotation (3x3 orthonormal) of the skin transform of a bone at the current POSE."""
        dg = bpy.context.evaluated_depsgraph_get()
        eo = self.arm.evaluated_get(dg)
        mw = np.array(eo.matrix_world)
        M = mw @ np.array(eo.pose.bones[name].matrix) @ np.array(self.arm.data.bones[name].matrix_local) @ np.linalg.inv(mw)
        U, _, Vt = np.linalg.svd(M[:3, :3])
        return U @ Vt

    def clip_info(self, name):
        f0, f1 = self.actions[name].frame_range
        return {"name": name, "frame0": round(f0, 2), "frame1": round(f1, 2), "blender_fps": self.fps,
                "t0_s": round(f0 / self.fps, 4), "t1_s": round(f1 / self.fps, 4),
                "native_frames_30fps": "%d-%d" % (round(f0 / self.fps * 30), round(f1 / self.fps * 30))}

    def scan(self, clip, metric, lo_frac=0.0, hi_frac=1.0, minimise=False):
        """Step through a clip (one Blender frame at a time) and keep the frame with the max (or min) of metric(heads)."""
        f0, f1 = self.actions[clip].frame_range
        lo, hi = f0 + lo_frac * (f1 - f0), f0 + hi_frac * (f1 - f0)
        best, bv, f = None, None, lo
        while f <= hi + 1e-6:
            self.set_frame(f)
            v = metric(self.bone_heads())
            if bv is None or (v < bv if minimise else v > bv):
                best, bv = f, v
            f += 1.0
        self.set_frame(best)
        return best, bv

    def W(self, ob, key):
        """cached vertex weights of a region"""
        cache = self.wc.setdefault(ob.name, {})
        if key not in cache:
            preds = {
                "head": lambda n: n in self.head_bones,
                "handL": lambda n: n.startswith("LeftHand"), "handR": lambda n: n.startswith("RightHand"),
                "footL": lambda n: n.startswith("LeftFoot") or n.startswith("LeftToe"),
                "footR": lambda n: n.startswith("RightFoot") or n.startswith("RightToe"),
                "shoulder": lambda n: n in ("LeftShoulder", "RightShoulder"), "hip": lambda n: n in ("LeftUpLeg", "RightUpLeg"),
                "knee": lambda n: n in ("LeftLeg", "RightLeg"), "forearm": lambda n: n in ("LeftForeArm", "RightForeArm"),
                "waist": lambda n: n == "Spine01",
                "armL": lambda n: n.startswith("LeftArm") or n.startswith("LeftForeArm") or n.startswith("LeftHand"),
                "armR": lambda n: n.startswith("RightArm") or n.startswith("RightForeArm") or n.startswith("RightHand"),
            }
            cache[key] = group_weights(ob, preds[key])
        return cache[key]

    def mesh(self, tag):
        return (self.near if tag == "near" else self.lod)[0]


def fix_materials(ob):
    """In-memory only: same material treatment as the game shader (no emissive, no metalness); vertex-colour LOD
    materials (master / npc_villager / hero_f .lod carry no texture) get COLOR_0 wired to Base Color."""
    col = ob.data.color_attributes
    for slot in ob.material_slots:
        m = slot.material
        if m is None or not m.node_tree:
            continue
        nt = m.node_tree
        bs = next((n for n in nt.nodes if n.type == "BSDF_PRINCIPLED"), None)
        if bs is None:
            continue
        for sock, val in (("Emission Strength", 0.0), ("Metallic", 0.0)):
            for lk in list(bs.inputs[sock].links):
                nt.links.remove(lk)
            bs.inputs[sock].default_value = val
        for lk in list(bs.inputs["Emission Color"].links):
            nt.links.remove(lk)
        if not bs.inputs["Base Color"].links and len(col) and min(bs.inputs["Base Color"].default_value[:3]) > 0.9:
            try:
                vc = nt.nodes.new("ShaderNodeVertexColor")
                vc.layer_name = col[0].name
            except RuntimeError:
                vc = nt.nodes.new("ShaderNodeAttribute")
                vc.attribute_name = col[0].name
            nt.links.new(vc.outputs[0], bs.inputs["Base Color"])
            m["hq_vcol_wired"] = 1


# ----------------------------------------------------------------------------------------------------------------------
# geometry analysis (works in any pose; measurements are taken in REST)
# ----------------------------------------------------------------------------------------------------------------------
def face_profile(Q, top, bottom, step=0.005):
    """Central front profile of the head: for every 5 mm slice (top -> bottom) the most forward point (2nd pct of y)."""
    zs, ys = [], []
    z = top
    while z > bottom:
        msk = (Q[:, 2] >= z - step) & (Q[:, 2] < z)
        if msk.sum() >= 2:
            zs.append(z - step / 2)
            ys.append(pct(Q[msk, 1], 2.0))
        z -= step
    return np.array(zs), np.array(ys)


def eye_points(ob, P, eyes_uv):
    """3-D points of the mesh vertices sitting on the EYES_RAW eye centres (uv of the colour atlas, glTF v down)."""
    me = ob.data
    uvl = me.uv_layers.active or (me.uv_layers[0] if len(me.uv_layers) else None)
    if uvl is None:
        return []
    nl = len(me.loops)
    uv = np.empty(nl * 2, dtype=np.float32)
    uvl.data.foreach_get("uv", uv)
    lv = np.empty(nl, dtype=np.int32)
    me.loops.foreach_get("vertex_index", lv)
    vuv = np.zeros((len(me.vertices), 2))
    vuv[lv] = uv.reshape(nl, 2)
    out = []
    for (u, v) in eyes_uv:
        msk = np.hypot(vuv[:, 0] - u, vuv[:, 1] - (1.0 - v)) < 0.006
        if msk.sum():
            out.append(np.median(P[msk], axis=0))
    return out


def analyse(R, ob, full=False):
    """Geometry of the evaluated mesh + landmarks. Returns (info, lm). Numbers only when full=True."""
    P, N = eval_mesh(ob)
    lo, hi = P.min(0), P.max(0)
    J = R.joints()
    cy = float((lo[1] + hi[1]) / 2)
    lm = {"lo": lo, "hi": hi, "cy": cy, "J": J}
    info = {"bbox_lo": [r4(v) for v in lo], "bbox_hi": [r4(v) for v in hi], "size": [r4(v) for v in (hi - lo)],
            "height": r4(hi[2] - lo[2]), "min_z": r4(lo[2]), "verts": int(len(P))}
    # ---------------- head: landmarks from the central front profile + the game's eye uv centres
    wh = R.W(ob, "head")
    m = wh >= 0.5
    Hc, Hn = P[m], N[m]
    info["head_verts"] = int(m.sum())
    marks = {}
    if len(Hc) >= 20:
        crown = pct(Hc[:, 2], 98.5)
        bottom = pct(Hc[:, 2], 1.0)
        hh0 = crown - bottom
        inmid = (Hc[:, 2] > bottom + 0.25 * hh0) & (Hc[:, 2] < crown - 0.25 * hh0)
        mid, midn = Hc[inmid], Hn[inmid]
        head_w = float(mid[:, 0].max() - mid[:, 0].min())
        head_d = float(mid[:, 1].max() - mid[:, 1].min())
        face = mid[midn[:, 1] < -0.3]                     # front-facing part = the face (the hair mass is not centred on it)
        cx = float(np.median(face[:, 0])) if len(face) >= 10 else float(np.median(mid[:, 0]))
        Q = Hc[(np.abs(Hc[:, 0] - cx) <= 0.22 * head_w) & (Hn[:, 1] < 0.15)]
        eye_pts = []
        if ob in R.near and R.rig in EYES_RAW:
            try:
                eye_pts = eye_points(ob, P, EYES_RAW[R.rig])
            except Exception as e:
                info["eye_error"] = str(e)
        eye_z = float(np.mean([q[2] for q in eye_pts])) if eye_pts else None
        zs = ys = None
        chin, chin_ok, nose_z, nose_y, hair, hair_ok, chin_y, hair_y = bottom, False, None, None, None, False, None, None
        chin_quality = "not found: lowest Head-weighted vertex"
        if len(Q) >= 10:
            zs, ys = face_profile(Q, crown + 0.01, bottom - 0.02)          # top -> bottom
            if eye_z is not None:                                            # nose tip = most forward point 0-7 cm below the eye line
                band = (zs <= eye_z + 0.01) & (zs >= eye_z - 0.07)
            else:                                                            # no eye data: most forward point of the lower head
                band = zs < crown - 0.35 * hh0
            if band.any():
                k_nose = int(np.argmin(np.where(band, ys, 9.0)))
                nose_z, nose_y = float(zs[k_nose]), float(ys[k_nose])
            if nose_z is not None:                                           # chin = biggest backward step below the nose (ties: lowest)
                z_lo = max(bottom, (eye_z - 0.14) if eye_z is not None else nose_z - 0.085)
                z_hi = min(((eye_z - 0.062) if eye_z is not None else nose_z - 0.085), nose_z - 0.03)
                cand = [(round(float(ys[k + 1] - ys[k]), 5), k) for k in range(len(zs) - 1) if zs[k] < z_hi and zs[k + 1] > z_lo]
                if cand and max(cand)[0] >= 0.008:
                    dv, k = max(cand)
                    chin, chin_ok, chin_y, chin_quality = float((zs[k] + zs[k + 1]) / 2), True, float(ys[k]), "profile step (face -> neck)"
                elif cand and max(cand)[0] >= 0.004:
                    dv, k = max(cand)
                    chin, chin_y, chin_quality = float((zs[k] + zs[k + 1]) / 2), float(ys[k]), "weak profile step (beard?)"
                else:
                    chin = (eye_z - 0.095) if eye_z is not None else nose_z - 0.052
                    chin = max(chin, bottom + 0.008)            # never below the lowest Head-weighted vertex
                    chin_quality = "estimated (no step found: beard / collar) = eye line - 9.5 cm" if eye_z is not None else "estimated = nose tip - 5.2 cm"
            z_start = (eye_z + 0.025) if eye_z is not None else (nose_z + 0.06 if nose_z is not None else chin + 0.55 * hh0)
            up = np.where(zs > z_start)[0]
            for i in range(len(up) - 1, 0, -1):                              # hairline = first backward step >= 12 mm walking up
                k, kp = up[i], up[i - 1]
                if ys[kp] - ys[k] >= 0.012:
                    hair, hair_ok, hair_y = float((zs[kp] + zs[k]) / 2), True, float(ys[k])
                    break
        # face normal from the front-facing head vertices -> head pitch, and head height measured along the head's own up axis
        facen = midn[midn[:, 1] < -0.3]
        up_axis, pitch, head_h_axis = np.array([0.0, 0.0, 1.0]), None, None
        if len(facen) >= 10:
            fv = facen.mean(0)
            fv = fv / (np.linalg.norm(fv) + 1e-9)
            if fv[1] > 0:
                fv = -fv
            pitch = round(math.degrees(math.asin(max(-1.0, min(1.0, -fv[2])))), 1)      # + = face tilted downwards
            up_axis = np.array([0.0, 0.0, 1.0]) - fv[2] * fv
            up_axis /= np.linalg.norm(up_axis) + 1e-9
            chin_pt = np.array([cx, chin_y if chin_y is not None else (nose_y if nose_y is not None else bottom), chin])
            head_h_axis = float(pct(Hc @ up_axis, 98.5) - chin_pt @ up_axis)
        hh = crown - chin
        info.update({
            "head_pitch_deg": pitch, "head_h_face_axis": r4(head_h_axis),
            "heads_ratio_face_axis": (round(float(info["height"]) / head_h_axis, 2) if head_h_axis else None),
            "crown_z": r4(crown), "chin_z": r4(chin), "chin_from_step_below_nose": chin_ok, "chin_quality": chin_quality,
            "head_cloud_below_chin": r4(chin - bottom),                     # > 5 cm: beard / hair hangs below the chin
            "nose_tip_z": r4(nose_z), "hairline_z": None if hair is None else r4(hair), "hairline_from_step": hair_ok,
            "eye_z": None if eye_z is None else r4(eye_z), "eye_source": "characters.js EYES_RAW uv centres located on this mesh" if eye_pts else None,
            "head_h": r4(hh), "head_h_percentile_range": r4(hh0), "head_w": r4(head_w), "head_d": r4(head_d),
            "face_len_chin_hairline": None if hair is None else r4(hair - chin),
            "eye_frac_of_face_len": (round((eye_z - chin) / (hair - chin), 3) if (eye_z is not None and hair is not None) else None),
            "eye_frac_of_head_h": (round((eye_z - chin) / hh, 3) if eye_z is not None else None),
            "mesh_top_z": r4(Hc[:, 2].max()), "heads_ratio": round(float(info["height"]) / hh, 2)})
        marks = {"crown": np.array([cx, float(np.median(mid[:, 1])), crown + 0.004]),
                 "eyeL": (eye_pts[0] + np.array([0, -0.004, 0])) if len(eye_pts) > 0 else None,
                 "eyeR": (eye_pts[1] + np.array([0, -0.004, 0])) if len(eye_pts) > 1 else None,
                 "nose": np.array([cx, nose_y - 0.004, nose_z]) if nose_z is not None else None,
                 "chin": np.array([cx, (chin_y if chin_y is not None else (nose_y if nose_y is not None else bottom)) - 0.004, chin]),
                 "hairline": np.array([cx, hair_y - 0.004, hair]) if hair is not None else None}
        if full and ob in R.near:
            R.head_marks = {k: v for k, v in marks.items() if v is not None}
            R.head_profile = [[round(float(a), 3), round(float(b), 4)] for a, b in zip(zs, ys)] if zs is not None else None
        lm["head_c"] = np.array([cx, float(np.median(mid[:, 1])), (crown + chin) / 2 - 0.01])
        lm["head_r"] = 0.56 * max(head_w, head_d, hh)
    # ---------------- hands: axis = wrist joint -> palm; length = how far hand-bone vertices reach along that axis
    for side, key, sgn, fs_ in (("L", "handL", 1.0, "Left"), ("R", "handR", -1.0, "Right")):
        C = P[R.W(ob, key) >= 0.5]
        wrist, tip, shj = J.get(fs_ + "Hand"), J.get(fs_ + "Hand_End"), J.get(fs_ + "Arm")
        if len(C) < 12 or wrist is None:
            info["hand_%s_error" % side] = "no vertices" if len(C) < 12 else "no hand joint"
            continue
        wrist = np.array(wrist)
        rel = C - wrist
        elbow = J.get(fs_ + "ForeArm")
        axis = np.array(tip) - wrist if tip is not None else (wrist - np.array(elbow) if elbow is not None else rel.mean(0))
        axis = axis / (np.linalg.norm(axis) + 1e-9)
        for _pass in range(2):
            ax = rel @ axis
            perp = np.linalg.norm(rel - np.outer(ax, axis), axis=1)
            core = (perp <= 0.065) & (ax > -0.03) & (ax < 0.30)      # sleeves / props hanging off the hand bones fall outside
            if core.sum() < 12:
                core = np.ones(len(C), dtype=bool)
            K, axk = C[core], ax[core]
            if tip is not None:
                break
            ax0, _e = pca_axes(K)
            if ax0[0] @ axis > 0.5:
                axis = ax0[0]
        hand_len = float(np.linalg.norm(np.array(tip) - wrist)) if tip is not None else float(pct(axk, 99))
        src = "bone wrist->fingertip" if tip is not None else "wrist joint -> 99th pct of hand-bone vertices along the hand axis"
        far = K[(axk >= 0.35 * hand_len) & (axk <= 1.08 * hand_len)]     # fingers / front of the hand: no cuff here
        axes, ev = pca_axes(far if len(far) >= 12 else K)
        a, b, nv = axes[0], axes[1], axes[2]
        if a @ axis < 0:
            a, b, nv = -a, -b, -nv
        # thin axis -> palm normal. Bind pose with hanging arms: palms towards the body. Horizontal arms (T-pose): the side
        # the fingertips curl towards (finger tips lower / higher than the front of the palm), else palms down.
        hanging = shj is not None and (wrist[2] < shj.z - 0.15)
        zk_, zt_ = axk >= 0.2 * hand_len, (axk >= 0.8 * hand_len) & (axk <= 1.0 * hand_len)
        curl = None
        if (zk_ & (axk <= 0.45 * hand_len)).sum() >= 8 and zt_.sum() >= 8:
            curl = float(np.median(K[zt_, 2]) - np.median(K[zk_ & (axk <= 0.45 * hand_len), 2]))
        if hanging:      # palms towards the thigh: seen from below / inside through the sleeve opening
            nv = np.array([-0.70 * sgn, 0.20, -0.70])
        else:            # T-pose bind: palms assumed facing down (standard bind; top views show knuckles / nails up)
            nv = np.array([0.0, 0.0, -1.0])
        if (R.rig, side) in PALM_SIGN and PALM_SIGN[(R.rig, side)] < 0:
            nv = -nv
        nv = nv / (np.linalg.norm(nv) + 1e-9)
        b = np.cross(nv, a)
        b /= np.linalg.norm(b) + 1e-9
        lm[side + "_hand_a"] = axis
        lm[side + "_hand_n"] = nv
        lm[side + "_hand_len"] = hand_len
        lm[side + "_hand_c"] = wrist + axis * (0.5 * hand_len)
        if full:
            info["hand_%s" % side] = {"len": r4(hand_len), "source": src, "w": r4(extent(K, b)), "thick": r4(extent(K, nv)),
                                      "verts": int(len(K)), "verts_outside_hand_cone": int(len(C) - len(K)),
                                      "reach_along_axis_all": r4(float(ax.max())), "fingers_dir_rest": dir_name(axis),
                                      "palm_normal_rest": dir_name(nv), "palm_vec": [round(float(v), 3) for v in nv],
                                      "bind_arms": "hanging" if hanging else "horizontal", "fingertip_dz_vs_palm": r4(curl)}
    # ---------------- feet: vertices of the foot / toe bones within 6.5 cm of the ankle->toe-joint axis
    for side, key, fs_ in (("L", "footL", "Left"), ("R", "footR", "Right")):
        C = P[R.W(ob, key) >= 0.25]
        an, to = J.get(fs_ + "Foot"), J.get(fs_ + "ToeBase")
        c = None if an is None else (np.array(an) if to is None else (np.array(an) + np.array(to)) / 2)
        lm[side + "_foot_c"], lm[side + "_foot_len"] = c, 0.0
        if len(C) < 12:
            info["foot_%s_error" % side] = "no foot-bone vertices with weight >= 0.25 (feet hidden by the robe?)"
            continue
        if an is not None and to is not None:
            seg = np.array(to) - np.array(an)
            t = np.clip(((C - np.array(an)) @ seg) / max(1e-9, float(seg @ seg)), 0.0, 1.45)
            K = C[(np.linalg.norm(C - (np.array(an) + t[:, None] * seg), axis=1) <= 0.085) & (C[:, 2] <= an.z + 0.115)]
            if len(K) < 12:
                K = C
        else:
            K = C
        axes, ev = pca_axes(K)
        fdir = axes[0] if abs(axes[0][1]) >= abs(axes[0][2]) else np.array([0.0, -1.0 if K[:, 1].min() < K[:, 1].mean() else 1.0, 0.0])
        fdir = fdir / (np.linalg.norm(fdir) + 1e-9)
        side_ax = np.cross(np.array([0.0, 0.0, 1.0]), fdir)
        side_ax /= np.linalg.norm(side_ax) + 1e-9
        up_ax = np.cross(fdir, side_ax)
        lm[side + "_foot_len"] = float((K @ fdir).max() - (K @ fdir).min())
        if full:
            d = {"len": r4(lm[side + "_foot_len"]), "w": r4(extent(K, side_ax)), "h": r4(extent(K, up_ax)),
                 "verts": int(len(K)), "verts_dropped": int(len(C) - len(K)), "cloud_h": r4(extent(C, np.array([0, 0, 1.0]))),
                 "robe_hem_suspect": bool(extent(C, np.array([0, 0, 1.0])) > 0.16)}
            if an is not None and to is not None:
                d["bone_ankle_to_toe_joint"] = r4((to - an).length)
                te = J.get(fs_ + "Toe_end")
                if te is not None:
                    d["bone_toe_joint_to_end"] = r4((te - to).length)
            info["foot_%s" % side] = d
    # ---------------- torso bands
    def band_z(key, q):
        msk = R.W(ob, key) >= 0.5
        return float(pct(P[msk, 2], q)) if msk.sum() >= 6 else None
    lm["shoulder_z"] = band_z("shoulder", 50)
    lm["hip_z"] = band_z("hip", 50)
    lm["knee_z"] = band_z("knee", 50)
    lm["waist_z"] = band_z("waist", 85)
    lm["elbow_z"] = band_z("forearm", 97)
    lm["wrist_z"] = band_z("handL", 3)
    if full:
        armw = R.W(ob, "armL") + R.W(ob, "armR")
        jx = max(abs(J["LeftArm"].x), abs(J["RightArm"].x)) if ("LeftArm" in J and "RightArm" in J) else None
        def band_width(zc, half=0.02, no_arms=False):
            if zc is None:
                return None
            msk = (P[:, 2] >= zc - half) & (P[:, 2] <= zc + half)
            if jx is not None:
                msk &= np.abs(P[:, 0]) <= jx + 0.075        # deltoids + garment kept, the rest of the arm clipped
            if no_arms:
                msk &= armw < 0.5
            return r4(P[msk, 0].max() - P[msk, 0].min()) if msk.sum() >= 4 else None
        hw = [band_width(lm["hip_z"] + dz) for dz in np.linspace(-0.10, 0.08, 10)] if lm["hip_z"] is not None else []
        hw = [v for v in hw if v]
        info["mesh_landmarks_z"] = {k: r4(lm[k]) for k in ("shoulder_z", "elbow_z", "wrist_z", "waist_z", "hip_z", "knee_z")}
        info["shoulder_w_mesh"] = band_width(lm["shoulder_z"])
        info["shoulder_w_mesh_torso_only"] = band_width(lm["shoulder_z"], no_arms=True)
        info["hip_w_mesh_max"] = max(hw) if hw else None
    return info, lm


def symmetry(P):
    lo, hi = P.min(0), P.max(0)
    L = P[P[:, 0] > 0.003]
    Rt = P[P[:, 0] < -0.003] * np.array([-1.0, 1.0, 1.0])
    out = {"bbox_centre_x": r4((lo[0] + hi[0]) / 2), "x_extent_left_minus_right": r4(hi[0] + lo[0])}
    if len(L) and len(Rt):
        b = {"top_z": float(L[:, 2].max() - Rt[:, 2].max()), "bottom_z": float(L[:, 2].min() - Rt[:, 2].min()),
             "front_y": float(L[:, 1].min() - Rt[:, 1].min()), "back_y": float(L[:, 1].max() - Rt[:, 1].max()),
             "outer_x": float(L[:, 0].max() - Rt[:, 0].max())}
        out["bounds_left_minus_right"] = {k: r4(v) for k, v in b.items()}
        out["bounds_max_abs"] = r4(max(abs(v) for v in b.values()))
    try:
        from mathutils import kdtree
        cx = float(lo[0] + hi[0]) / 2
        kd = kdtree.KDTree(len(P))
        for i, p in enumerate(P):
            kd.insert(Vector((float(p[0] - cx), float(p[1]), float(p[2]))), i)
        kd.balance()
        idx = np.linspace(0, len(P) - 1, min(len(P), 20000)).astype(int)
        ds = np.array([kd.find(Vector((float(cx - P[i, 0]), float(P[i, 1]), float(P[i, 2]))))[2] for i in idx])
        out["mirror_cloud_about_bbox_centre"] = {"mean": r4(ds.mean()), "p95": r4(pct(ds, 95)), "max": r4(ds.max())}
    except Exception as e:
        out["mirror_cloud_error"] = str(e)
    return out


def hand_len(info, side):
    h = info.get("hand_%s" % side, {})
    return h.get("len")


def measure(R):
    out = {"rig": R.rig, "game_height_target_m": GAME_HEIGHT.get(R.rig), "facts": R.facts, "bind_check": R.bind_check,
           "clips_in_near_glb": R.near_had_clips, "clips": [R.clip_info(n) for n in R.actions], "blender_fps": R.fps}
    R.rest()
    for tag in ("near", "lod"):
        info, lm = analyse(R, R.mesh(tag), full=True)
        info["symmetry_rest"] = symmetry(eval_mesh(R.mesh(tag))[0])
        out[tag] = info
    # ---------------- bone landmarks (bind pose: the skeleton sits inside the mesh)
    J = R.joints()
    B = {"frame": "REST (bind)", "joints_world_m": {k: [r4(v) for v in p] for k, p in J.items()}}
    dist = lambda a, b: r4((J[a] - J[b]).length) if a in J and b in J else None
    for side in ("Left", "Right"):
        B[side] = {"upper_arm": dist(side + "Arm", side + "ForeArm"), "forearm": dist(side + "ForeArm", side + "Hand"),
                   "wrist_to_fingertip": dist(side + "Hand", side + "Hand_End"), "thigh": dist(side + "UpLeg", side + "Leg"),
                   "shin": dist(side + "Leg", side + "Foot"), "ankle_to_toe_joint": dist(side + "Foot", side + "ToeBase"),
                   "toe_joint_to_end": dist(side + "ToeBase", side + "Toe_end"),
                   "z": {n: r4(J[side + n].z) for n in ("Arm", "ForeArm", "Hand", "UpLeg", "Leg", "Foot", "ToeBase") if side + n in J}}
    B["shoulder_w_joints"] = dist("LeftArm", "RightArm")
    B["hip_w_joints"] = dist("LeftUpLeg", "RightUpLeg")
    B["head_h_bone"] = dist("Head", "head_end")
    B["z"] = {n: r4(J[n].z) for n in ("Hips", "Spine02", "Spine01", "Spine", "neck", "Head", "head_end") if n in J}
    out["bones"] = B
    for tag, objs in (("near", R.near), ("lod", R.lod)):
        sizes = []
        for ob in objs:
            for slot in ob.material_slots:
                m = slot.material
                if m and m.node_tree:
                    for nd in m.node_tree.nodes:
                        if nd.type == "TEX_IMAGE" and nd.image and nd.image.size[0] > 0:
                            sizes.append(int(nd.image.size[0]))
        out["tex_size_" + tag] = max(sizes) if sizes else None
    out["derived_near"] = derive(out["near"], B)
    out["derived_lod"] = derive(out["lod"], B)
    # ---------------- standing frame: frame 0 of the idle clip
    if "idle" in R.actions:
        R.pose("idle", 0.0)
        st = {"pose": "idle t=0"}
        for tag in ("near", "lod"):
            P = eval_mesh(R.mesh(tag))[0]
            st[tag] = {"min_z": r4(P[:, 2].min()), "max_z": r4(P[:, 2].max()), "height": r4(P[:, 2].max() - P[:, 2].min()),
                       "size": [r4(v) for v in (P.max(0) - P.min(0))]}
        out["stand"] = st
    R.rest()
    return out


def derive(M, B):
    d = {}
    try:
        d["head_h_crown_marker_to_chin"] = r4(B["z"]["head_end"] - M["chin_z"])   # head_end joint = rig's crown marker (under the hair)
        d["heads_ratio_crown_marker"] = round(M["height"] / d["head_h_crown_marker_to_chin"], 2)
    except Exception:
        pass
    try:
        hl, hr = hand_len(M, "L"), hand_len(M, "R")
        d["hand_len_mean"] = r4(0.5 * (hl + hr))
        d["hand_len_source"] = M["hand_L"].get("source")
        d["hand_over_head_h"] = round(0.5 * (hl + hr) / M["head_h"], 3)
        if M.get("face_len_chin_hairline"):
            d["hand_over_face_len"] = round(0.5 * (hl + hr) / M["face_len_chin_hairline"], 3)
    except Exception as e:
        d["hand_error"] = str(e)
    try:
        span = B["shoulder_w_joints"]
        for side, h in (("Left", hl), ("Right", hr)):
            span += B[side]["upper_arm"] + B[side]["forearm"] + h
        d["arm_span"] = r4(span)
        d["arm_span_over_height"] = round(span / M["height"], 3)
    except Exception as e:
        d["arm_span_error"] = str(e)
    for k in ("shoulder_w_joints", "hip_w_joints"):
        if B.get(k) is not None:
            d[k] = B[k]
    try:
        d["shoulder_w_over_head_h"] = round(B["shoulder_w_joints"] / M["head_h"], 2)
        d["shoulder_w_mesh_over_head_h"] = round(M["shoulder_w_mesh"] / M["head_h"], 2)
        d["shoulder_w_mesh_over_hip_w_mesh"] = round(M["shoulder_w_mesh"] / M["hip_w_mesh_max"], 3)
    except Exception:
        pass
    try:
        fl = 0.5 * (M["foot_L"]["len"] + M["foot_R"]["len"])
        d["foot_len_mean"] = r4(fl)
        d["foot_over_head_h"] = round(fl / M["head_h"], 3)
        fa = 0.5 * (B["Left"]["forearm"] + B["Right"]["forearm"])
        d["forearm_len_mean"] = r4(fa)
        d["foot_over_forearm"] = round(fl / fa, 3)
    except Exception:
        pass
    try:
        d["knee_z_over_height"] = round(B["Left"]["z"]["Leg"] / M["height"], 3)
        d["hip_joint_z_over_height"] = round(B["Left"]["z"]["UpLeg"] / M["height"], 3)
        d["wrist_z_minus_hip_joint_z"] = r4(B["Left"]["z"]["Hand"] - B["Left"]["z"]["UpLeg"])
        d["elbow_z_minus_waist_z"] = r4(B["Left"]["z"]["ForeArm"] - M["mesh_landmarks_z"]["waist_z"])
    except Exception:
        pass
    return d


# ----------------------------------------------------------------------------------------------------------------------
# look-board rendering
# ----------------------------------------------------------------------------------------------------------------------
def pbr(name, color, rough=0.85, spec=0.2):
    m = bpy.data.materials.new(name)
    nt = m.node_tree
    bs = next((n for n in nt.nodes if n.type == "BSDF_PRINCIPLED"), None)
    if bs is None:
        nt.nodes.clear()
        bs = nt.nodes.new("ShaderNodeBsdfPrincipled")
        nt.links.new(bs.outputs["BSDF"], nt.nodes.new("ShaderNodeOutputMaterial").inputs["Surface"])
    bs.inputs["Base Color"].default_value = (*color, 1.0)
    bs.inputs["Roughness"].default_value = rough
    try:
        bs.inputs["Specular IOR Level"].default_value = spec
    except Exception:
        pass
    return m


def box(name, x0, x1, y0, y1, z0, z1, mat):
    v = [(x, y, z) for z in (z0, z1) for y in (y0, y1) for x in (x0, x1)]
    f = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (1, 5, 7, 3), (3, 7, 6, 2), (2, 6, 4, 0)]
    me = bpy.data.meshes.new(name)
    me.from_pydata(v, [], f)
    me.update()
    me.materials.append(mat)
    ob = bpy.data.objects.new(name, me)
    scene().collection.objects.link(ob)
    return ob


def marker(name, color):
    """Small emissive dot used to show where a measurement landmark was taken (sheet 2 landmark tiles)."""
    import bmesh
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=1, radius=0.0055)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    m = bpy.data.materials.new(name)
    nt = m.node_tree
    nt.nodes.clear()
    out, em = nt.nodes.new("ShaderNodeOutputMaterial"), nt.nodes.new("ShaderNodeEmission")
    em.inputs[0].default_value, em.inputs[1].default_value = (*color, 1.0), 1.0
    nt.links.new(em.outputs[0], out.inputs["Surface"])
    me.materials.append(m)
    ob = bpy.data.objects.new(name, me)
    scene().collection.objects.link(ob)
    ob.hide_render = True
    return ob


MARK_COLORS = {"crown": (1.0, 1.0, 1.0), "eyeL": (0.15, 0.35, 1.0), "eyeR": (0.15, 0.35, 1.0), "nose": (0.1, 1.0, 0.15),
               "chin": (1.0, 0.1, 0.1), "hairline": (0.1, 0.95, 1.0)}


class Look:
    def set_marks(self, marks):
        for k, ob in self.markers.items():
            on = bool(marks) and marks.get(k) is not None
            ob.hide_render = not on
            if on:
                ob.location = Vector([float(v) for v in marks[k]])

    def __init__(self, R, a):
        self.R, self.a = R, a
        sc = scene()
        self.sc = sc
        r = sc.render
        r.resolution_percentage, r.film_transparent = 100, False
        r.image_settings.file_format, r.image_settings.color_mode, r.image_settings.color_depth = "PNG", "RGB", "8"
        r.image_settings.compression = 45
        if a.threads > 0:
            r.threads_mode, r.threads = "FIXED", a.threads
        self.view_transform = None
        for vt in ("Khronos PBR Neutral", "AgX", "Standard"):
            try:
                sc.view_settings.view_transform = vt
                self.view_transform = vt
                break
            except TypeError:
                continue
        try:
            sc.view_settings.look = "None"
        except TypeError:
            pass
        sc.view_settings.exposure, sc.view_settings.gamma = 0.0, 1.0
        self.cam_d = bpy.data.cameras.new("HQCam")
        self.cam_d.sensor_width, self.cam_d.sensor_fit = 36.0, "AUTO"
        self.cam = bpy.data.objects.new("HQCam", self.cam_d)
        sc.collection.objects.link(self.cam)
        sc.camera = self.cam
        self.key = self.sun("HQ_key", (1.0, 0.925, 0.83), 3.2, 3.0)
        self.rim = self.sun("HQ_rim", (0.72, 0.83, 1.0), 1.1, 6.0)
        self.fill = self.sun("HQ_fill", (0.96, 0.97, 1.0), 0.8, 12.0)
        self.markers = {k: marker("HQ_mk_" + k, c) for k, c in MARK_COLORS.items()}
        w = bpy.data.worlds.new("HQWorld")
        sc.world = w
        nt = w.node_tree
        nt.nodes.clear()
        out = nt.nodes.new("ShaderNodeOutputWorld")
        sky, bg = nt.nodes.new("ShaderNodeBackground"), nt.nodes.new("ShaderNodeBackground")
        sky.inputs[0].default_value, sky.inputs[1].default_value = (0.40, 0.55, 0.82, 1.0), 0.55   # cool sky fill (lighting)
        bg.inputs[0].default_value, bg.inputs[1].default_value = (0.265, 0.268, 0.275, 1.0), 1.0   # neutral grey (camera)
        lp, mix = nt.nodes.new("ShaderNodeLightPath"), nt.nodes.new("ShaderNodeMixShader")
        nt.links.new(lp.outputs["Is Camera Ray"], mix.inputs[0])
        nt.links.new(sky.outputs[0], mix.inputs[1])
        nt.links.new(bg.outputs[0], mix.inputs[2])
        nt.links.new(mix.outputs[0], out.inputs["Surface"])
        self.floor = box("HQ_floor", -40, 40, -40, 40, -0.02, 0.0, pbr("HQ_floor_mat", (0.26, 0.255, 0.25), 0.9, 0.15))
        light, dark = pbr("HQ_ref_light", (0.62, 0.60, 0.57), 0.8), pbr("HQ_ref_dark", (0.22, 0.21, 0.20), 0.8)
        parts, n = [], 7
        for i in range(n):
            parts.append(box("HQ_ref_%d" % i, -0.17, 0.17, -0.11, 0.11, SCALE_REF_H * i / n, SCALE_REF_H * (i + 1) / n, light if i % 2 == 0 else dark))
        with bpy.context.temp_override(active_object=parts[0], selected_editable_objects=parts, selected_objects=parts):
            bpy.ops.object.join()
        self.ref = parts[0]
        self.ref.name = "HQ_ref_1p75m"
        self.tiles, self.timing, self.mode_setup = [], {}, None

    def sun(self, name, color, energy, angle_deg):
        ld = bpy.data.lights.new(name, "SUN")
        ld.energy, ld.color, ld.angle = energy, color, math.radians(angle_deg)
        ob = bpy.data.objects.new(name, ld)
        scene().collection.objects.link(ob)
        return ob

    # ------------------------------------------------------------------ modes
    def textured(self):
        sc = self.sc
        sc.render.engine = "CYCLES"
        c = sc.cycles
        c.device, c.samples = "CPU", self.a.samples
        for k, v in (("use_adaptive_sampling", True), ("adaptive_threshold", 0.05), ("use_denoising", True),
                     ("denoiser", "OPENIMAGEDENOISE"), ("denoising_use_gpu", False), ("max_bounces", 4), ("diffuse_bounces", 2),
                     ("glossy_bounces", 2), ("transmission_bounces", 0), ("volume_bounces", 0), ("transparent_max_bounces", 4),
                     ("caustics_reflective", False), ("caustics_refractive", False), ("sample_clamp_indirect", 4.0)):
            try:
                setattr(c, k, v)
            except Exception:
                pass
        bpy.context.view_layer.material_override = None
        self.floor.hide_render = False
        for ob in (self.key, self.rim, self.fill):
            ob.hide_render = False

    def workbench(self, kind):
        sc = self.sc
        sc.render.engine = "BLENDER_WORKBENCH"
        sh = sc.display.shading
        bpy.context.view_layer.material_override = None
        self.floor.hide_render = True
        for ob in (self.key, self.rim, self.fill):
            ob.hide_render = True
        sh.light = "STUDIO" if kind == "clay" else "FLAT"
        sh.color_type = "SINGLE"
        sh.single_color = (0.50, 0.47, 0.44) if kind == "clay" else (0.0, 0.0, 0.0)
        sh.show_cavity = kind == "clay"
        sh.cavity_type = "BOTH"
        for k, v in (("curvature_ridge_factor", 0.7), ("curvature_valley_factor", 1.0), ("cavity_ridge_factor", 0.4), ("cavity_valley_factor", 1.0)):
            try:
                setattr(sh, k, v)
            except Exception:
                pass
        sh.show_shadows = False
        sh.show_specular_highlight = kind == "clay"
        sh.show_object_outline = False
        sh.use_dof = False
        sh.background_type = "VIEWPORT"
        sh.background_color = (0.42, 0.42, 0.42) if kind == "clay" else (1.0, 1.0, 1.0)
        try:
            sc.display.render_aa = "16"
        except Exception:
            pass

    def fallback(self, kind):
        """Cycles stand-in if Workbench cannot run headless."""
        self.textured()
        self.sc.cycles.samples = max(6, self.a.samples // 2)
        bpy.context.view_layer.material_override = self._flat(kind)

    def _flat(self, kind):
        m = bpy.data.materials.get("HQ_%s" % kind)
        if m is None:
            m = pbr("HQ_%s" % kind, (0.5, 0.47, 0.44) if kind == "clay" else (0.0, 0.0, 0.0), 0.7)
        return m

    def set_mode(self, mode):
        key = (mode, WB_OK[0])
        if self.mode_setup == key:
            return
        if mode == "textured":
            self.textured()
        elif WB_OK[0]:
            self.workbench(mode)
        else:
            self.fallback(mode)
        self.mode_setup = key

    # ------------------------------------------------------------------ camera + lights
    def aim(self, target, d, dist, up=(0, 0, 1)):
        loc = Vector(target) + Vector(d).normalized() * dist
        f = (Vector(target) - loc).normalized()
        up = Vector(up)
        rt = f.cross(up)
        if rt.length < 1e-6:
            rt = f.cross(Vector((0, 1, 0)))
        rt.normalize()
        u = rt.cross(f).normalized()
        self.cam.matrix_world = Matrix(((rt.x, u.x, -f.x, loc.x), (rt.y, u.y, -f.y, loc.y), (rt.z, u.z, -f.z, loc.z), (0, 0, 0, 1)))
        return loc, rt

    def place_lights(self, d):
        az = math.degrees(math.atan2(d[0], -d[1])) if abs(d[0]) + abs(d[1]) > 1e-6 else 0.0
        el = math.degrees(math.asin(max(-1.0, min(1.0, d.normalized().z))))
        for ob, az_off, e in ((self.key, -34.0, min(72.0, max(16.0, el + 30.0))), (self.rim, 140.0, 30.0)):
            v = dir_vec(az + az_off, e)
            ob.rotation_euler = (-v).to_track_quat("-Z", "Y").to_euler()
        self.fill.rotation_euler = (-d).to_track_quat("-Z", "Y").to_euler()
        try:
            self.sc.display.shading.studiolight_rotate_z = math.radians(az)
        except Exception:
            pass

    def occluded(self, target, d, dist, accept):
        """True if the first surface seen from the camera towards target is further than 'accept' metres from target
        (something stands in front of it) or the camera itself is inside the character (first hit is a back face)."""
        dg = bpy.context.evaluated_depsgraph_get()
        origin = Vector(target) + Vector(d).normalized() * dist
        dirn = Vector(target) - origin
        hit, loc, nrm, idx, ob, mw = self.sc.ray_cast(dg, origin, dirn.normalized(), distance=dirn.length + accept)
        if not hit or ob is None or ob.name.startswith("HQ_"):
            return False
        if nrm.dot(dirn) > 0:
            return True
        return (loc - Vector(target)).length > accept

    def free_dir(self, target, d, dist, accept, helpers, floor_z):
        """Keep the wanted camera direction when nothing blocks it; otherwise rotate it towards the helper direction
        closest to the wanted one that is free (returns the direction and the tilt angle in degrees)."""
        d = Vector(d).normalized()
        if not self.occluded(target, d, dist, accept):
            return d, 0.0
        cands = []
        for h in helpers:
            h = Vector(h)
            for w in (0.35, 0.7, 1.2, 2.0):
                c = d + h * w
                if c.length > 1e-6:
                    cands.append(c.normalized())
        cands += [Vector(h) for h in helpers]
        cands.sort(key=lambda c: -c.dot(d))
        for c in cands:
            if floor_z is not None and (Vector(target) + c * dist).z < floor_z + 0.03:
                continue
            if not self.occluded(target, c, dist, accept):
                return c, math.degrees(math.acos(max(-1.0, min(1.0, c.dot(d)))))
        return d, 0.0

    def shot(self, name, mode, size, target, d, radius, lens=85.0, up=(0, 0, 1), dist=None, margin=1.05, ref=None, floor_z=None, sheet=0, group="", helpers=None, marks=None):
        """Render one tile. target: point looked at; d: unit vector target->camera; radius: half-size that must fit.
        helpers: directions the camera may rotate towards when something blocks the view (close-ups)."""
        if floor_z is not None:
            self.floor.location = (0, 0, floor_z)
        self.ref.hide_render = ref is None
        self.set_marks(marks)
        if ref is not None:
            self.ref.location = (ref[0], ref[1], floor_z or 0.0)
        self.set_mode(mode)
        dist = dist or (radius / math.sin(math.atan(18.0 / lens)) * margin)
        self.cam_d.lens = lens
        self.cam_d.clip_start, self.cam_d.clip_end = max(0.01, dist * 0.02), dist * 40 + 50
        tilt = 0.0
        if helpers:
            d, tilt = self.free_dir(target, d, dist, accept=0.5 * radius, helpers=helpers, floor_z=floor_z)
        self.aim(target, d, dist, up)
        self.place_lights(d)
        sc = self.sc
        sc.render.resolution_x = sc.render.resolution_y = int(size)
        path = os.path.join(self.a.out, self.R.rig, name + ".png")
        sc.render.filepath = path
        t0 = time.time()
        try:
            bpy.ops.render.render(write_still=True)
        except Exception:
            if sc.render.engine != "BLENDER_WORKBENCH":
                raise
            WB_OK[0] = False            # no GPU context for Workbench in this headless session -> Cycles stand-in
            self.mode_setup = None
            self.set_mode(mode)
            self.timing["workbench_fallback"] = self.timing.get("workbench_fallback", 0) + 1
            bpy.ops.render.render(write_still=True)
        engine = sc.render.engine
        self.timing[engine] = self.timing.get(engine, 0.0) + (time.time() - t0)
        self.timing["n_" + mode] = self.timing.get("n_" + mode, 0) + 1
        self.tiles.append({"file": path, "name": name, "mode": mode, "sheet": sheet, "group": group, "size": int(size), "tilt_deg": round(tilt, 1)})


def render_rig(R, a):
    L = Look(R, a)
    near, lod = R.near[0], R.lod[0]

    def show(tag):
        for ob in R.near:
            ob.hide_render = tag != "near"
        for ob in R.lod:
            ob.hide_render = tag != "lod"

    # ============================== poses used by sheet 3 (chosen from the real clips)
    poses = []
    if "walk" in R.actions:
        sep = lambda h: abs(h["LeftToeBase"].y - h["RightToeBase"].y)   # fore-aft: the character walks along Y
        f, v = R.scan("walk", sep)
        poses.append(("walk", f, "widest stride: toe joints %.0f cm apart fore-aft" % (v * 100)))
    if "sit" in R.actions:
        f, v = R.scan("sit", lambda h: h["Hips"].z, 0.25, 0.85, minimise=True)
        poses.append(("sit", f, "frame with the lowest Hips joint of the clip: %.0f cm above origin" % (v * 100)))
    if R.rig == "hero_m":
        clip = "attack" if "attack" in R.actions else "wave"
        f, v = R.scan(clip, lambda h: max(h["LeftHand"].z, h["RightHand"].z))
        poses.append((clip, f, "highest hand: %.0f cm above origin" % (v * 100)))
    def profile(clip, metric, step_s=0.5):
        f0, f1 = R.actions[clip].frame_range
        out, f = [], f0
        while f <= f1 + 1e-6:
            R.set_frame(f)
            out.append([round(f / R.fps, 2), round(metric(R.bone_heads()), 3)])
            f += step_s * R.fps
        return out
    metrics = {"walk": lambda h: abs(h["LeftToeBase"].y - h["RightToeBase"].y),
               "sit": lambda h: h["Hips"].z, "wave": lambda h: max(h["LeftHand"].z, h["RightHand"].z), "attack": lambda h: max(h["LeftHand"].z, h["RightHand"].z)}
    pose_info = [{"clip": c, "blender_frame": round(f, 2), "time_s": round(f / R.fps, 3), "native_frame_30fps": round(f / R.fps * 30, 1),
                  "clip_range": R.clip_info(c), "why": why, "metric_profile_t_value": profile(c, metrics[c])} for c, f, why in poses]
    R.rest()

    # ============================== SHEET 1 — bind pose: 4 views x 3 modes + game view, near mesh and lod mesh
    views = [("front", 0, 0), ("side", 90, 0), ("back", 180, 0), ("three_quarter", 35, 12)]
    if "s1" in a.only:
        for tag in ("near", "lod"):
            show(tag)
            R.rest()
            info, lm = analyse(R, R.mesh(tag))
            lo, hi = lm["lo"], lm["hi"]
            fz = float(lo[2])  # bind frame: floor at the lowest point (= what the game's minY grounding does)
            c = (lo + hi) / 2
            diag = float(np.linalg.norm(hi - lo))
            P = eval_mesh(R.mesh(tag))[0]
            for mode in ("textured", "clay", "silhouette"):
                for (vn, az, el) in views:
                    d = dir_vec(az, el)
                    rt = np.array(dir_vec(az + 90, 0))  # camera right
                    hr = float(np.abs((P - c) @ rt).max())
                    hv = float(hi[2] - lo[2]) / 2
                    ref_off = hr + 0.17 + 0.18 + 0.10      # centre of the reference box, left of the figure
                    width = hr + ref_off + 0.17            # figure + gap + box
                    tgt = c - rt * (ref_off + 0.17 - hr) / 2
                    refp = c - rt * ref_off
                    L.shot("s1_%s_%s_%s" % (tag, mode, vn), mode, a.res, tgt, d, max(hv, width / 2) * 1.13, lens=85.0, margin=1.0,
                           ref=(float(refp[0]), float(refp[1])), floor_z=fz, sheet=1, group="%s|%s|%s" % (tag, mode, vn))
                # third-person camera: behind, 30 deg down, 10 m, 45 deg vertical fov (render3d.js PerspectiveCamera(45))
                rt = dir_vec(270, 0)
                hr = float(np.abs((P - c) @ np.array(rt)).max())
                refp = c - np.array(rt) * (hr + 0.17 + 0.18 + 0.10)
                L.shot("s1_%s_%s_game" % (tag, mode), mode, a.res, (c[0], c[1], fz + 0.90), dir_vec(180, 30), 0,
                       lens=36 / 2 / math.tan(math.radians(22.5)), dist=10.0, ref=(float(refp[0]), float(refp[1])), floor_z=fz,
                       sheet=1, group="%s|%s|game" % (tag, mode))

    # ============================== SHEET 2 — close-ups of the near mesh (bind pose), textured + clay
    if "s2" in a.only:
        show("near")
        R.rest()
        info, lm = analyse(R, near)
        J, fz, cy = lm["J"], float(lm["lo"][2]), lm["cy"]
        hz = lambda *names: float(np.mean([J[n].z for n in names if n in J]))
        sub = []
        hc = lm.get("head_c", np.array([0, cy, fz + 0.85 * lm["hi"][2]]))
        sub.append(("face_front", hc, dir_vec(0, 0), lm.get("head_r", 0.13), (0, 0, 1), 85.0, None))
        sub.append(("face_three_quarter", hc, dir_vec(42, 10), lm.get("head_r", 0.13), (0, 0, 1), 85.0, None))
        for s, sgn in (("L", 1.0), ("R", -1.0)):
            if s + "_hand_c" in lm and ("Left" if s == "L" else "Right") + "Hand" in J:
                n, ax = lm[s + "_hand_n"], lm[s + "_hand_a"]
                c = np.array(J[("Left" if s == "L" else "Right") + "Hand"]) + ax * (0.52 * lm[s + "_hand_len"])
                rad = 0.62 * lm[s + "_hand_len"]
                helpers = [(0, 0, 1), (0, 0, -1), (0, -1, 0), (0, 1, 0), (sgn, 0, 0)]
                sub.append(("hand%s_palm" % s.lower(), c, Vector(n), rad, tuple(ax), 50.0, helpers))
                sub.append(("hand%s_back" % s.lower(), c, Vector(-n), rad, tuple(ax), 50.0, helpers))
        for s in ("L", "R"):
            if s + "_foot_c" in lm and lm[s + "_foot_c"] is not None:
                c = lm[s + "_foot_c"].copy()
                c[2] = fz + 0.07
                rad = max(0.15, 0.62 * lm[s + "_foot_len"])
                helpers = [(0, 0, 1), (0, -1, 0), (0, 1, 0)]
                sub.append(("foot%s_side" % s.lower(), c, dir_vec(90 if s == "L" else -90, 7), rad, (0, 0, 1), 85.0, helpers))
                sub.append(("foot%s_front" % s.lower(), c, dir_vec(0, 20), rad, (0, 0, 1), 85.0, helpers))
        ns = hz("neck", "LeftArm", "RightArm")
        sub.append(("neck_shoulder_front", (0, cy, ns), dir_vec(0, 6), 0.27, (0, 0, 1)))
        sub.append(("neck_shoulder_back_three_quarter", (0, cy, ns), dir_vec(150, 18), 0.27, (0, 0, 1)))
        wz = hz("Spine01", "Spine02")
        sub.append(("waist_belt_front", (0, cy, wz), dir_vec(0, 4), 0.26, (0, 0, 1)))
        sub.append(("waist_belt_back_three_quarter", (0, cy, wz), dir_vec(150, 10), 0.26, (0, 0, 1)))
        sub.append(("hem_front", (0, cy, fz + 0.17), dir_vec(0, 8), 0.36, (0, 0, 1)))
        sub.append(("hem_side", (0, cy, fz + 0.17), dir_vec(90, 8), 0.36, (0, 0, 1)))
        kl, kr = J.get("LeftLeg"), J.get("RightLeg")
        kc = (np.array(kl) + np.array(kr)) / 2 if kl is not None and kr is not None else np.array([0, cy, lm["knee_z"] or fz + 0.45])
        sub.append(("knees_front", kc, dir_vec(0, 4), 0.30, (0, 0, 1)))
        sub.append(("knees_three_quarter", kc, dir_vec(40, 14), 0.30, (0, 0, 1)))
        for side, s, az in (("LeftForeArm", "l", 140), ("RightForeArm", "r", -140)):
            if side in J:
                sub.append(("elbow%s" % s, np.array(J[side]), dir_vec(az, 10), 0.135, (0, 0, 1)))
        if getattr(R, "head_marks", None):
            for (nm, d) in (("face_front_landmarks", dir_vec(0, 0)), ("face_side_landmarks", dir_vec(90, 0))):
                L.shot("s2_%s_textured" % nm, "textured", a.res, lm["head_c"], d, lm.get("head_r", 0.13) * 1.35, lens=85.0, floor_z=fz,
                       sheet=2, group=nm, marks=R.head_marks)
        for sb in sub:
            nm, tg, d, rad, up = sb[:5]
            lens, helpers = (sb[5], sb[6]) if len(sb) > 6 else (85.0, [(0, 0, 1), (0, -1, 0), (0, 1, 0)])
            if helpers is not None and helpers:
                helpers = list(helpers)
            for mode in ("textured", "clay"):
                L.shot("s2_%s_%s" % (nm, mode), mode, a.res, tg, d, max(float(rad), 0.05), lens=lens, up=up, floor_z=fz, sheet=2, group=nm, helpers=helpers)

    # ============================== SHEET 3 — action poses from the real clips (near mesh on the lod skeleton)
    if "s3" in a.only and poses:
        show("near")
        R.pose("idle", 0.0)
        fz = float(eval_mesh(near)[0][:, 2].min())  # in-game ground = lowest point of the idle clip, frame 0
        for (clip, f, why) in poses:
            R.set_frame(f)
            info, lm = analyse(R, near)
            J = lm["J"]
            lo, hi = lm["lo"], lm["hi"]
            c = (lo + hi) / 2
            diag = float(np.linalg.norm(hi - lo))
            hv = float(hi[2] - lo[2]) / 2
            for (vn, az, el) in (("front", 0, 0), ("side", 90, 0), ("three_quarter", 35, 12)):
                hr = float(np.abs((P - c) @ np.array(dir_vec(az + 90, 0))).max())
                L.shot("s3_%s_%s" % (clip, vn), "textured", a.res, c, dir_vec(az, el), max(hv, hr) * 1.08, lens=85.0, margin=1.0,
                       floor_z=fz, sheet=3, group=clip + "|" + vn)
            small = []
            for s, sgn in (("L", 1.0), ("R", -1.0)):
                fs_ = "Left" if s == "L" else "Right"
                if s + "_hand_c" in lm and fs_ + "Hand" in J:
                    cH = np.array(J[fs_ + "Hand"]) + lm[s + "_hand_a"] * (0.52 * lm[s + "_hand_len"])
                    rad = 0.62 * lm[s + "_hand_len"]
                    helpers = [(0, 0, 1), (0, 0, -1), (0, -1, 0), (0, 1, 0), (sgn, 0, 0)]
                    small.append(("s3_%s_hand%s_side" % (clip, s.lower()), cH, dir_vec(90 if s == "L" else -90, 8), rad, (0, 0, 1), 50.0, helpers))
                    small.append(("s3_%s_hand%s_front" % (clip, s.lower()), cH, dir_vec(0, 12), rad, (0, 0, 1), 50.0, helpers))
                an, to = J.get(fs_ + "Foot"), J.get(fs_ + "ToeBase")
                if an is not None:
                    cF = (np.array(an) if to is None else (np.array(an) + np.array(to)) / 2).copy()
                    cF[2] = max(cF[2], fz + 0.07)
                    rad = max(0.15, 0.62 * lm.get(s + "_foot_len", 0.0))
                    helpers = [(0, 0, 1), (0, -1, 0), (0, 1, 0)]
                    small.append(("s3_%s_foot%s_side" % (clip, s.lower()), cF, dir_vec(90 if s == "L" else -90, 12), rad, (0, 0, 1), 85.0, helpers))
                    small.append(("s3_%s_foot%s_front" % (clip, s.lower()), cF, dir_vec(0, 34), rad, (0, 0, 1), 85.0, helpers))
            for sm in small:
                L.shot(sm[0], "textured", a.small, sm[1], sm[2], max(float(sm[3]), 0.05), lens=(sm[5] if len(sm) > 5 else 85.0), up=sm[4], floor_z=fz, sheet=3, group=clip, helpers=(sm[6] if len(sm) > 6 else [(0, 0, 1), (0, -1, 0), (0, 1, 0)]))

    od = os.path.join(a.out, R.rig)
    os.makedirs(od, exist_ok=True)
    with open(os.path.join(od, "manifest.json"), "w", encoding="utf8") as fh:
        json.dump({"rig": R.rig, "poses": pose_info, "view_transform": L.view_transform, "workbench_ok": WB_OK[0],
                   "res": a.res, "small": a.small, "samples": a.samples, "scale_ref_m": SCALE_REF_H,
                   "timing": {k: round(v, 2) for k, v in L.timing.items()}, "tiles": L.tiles}, fh, indent=1, ensure_ascii=False)
    print("RENDER_DONE rig=%s tiles=%d timing=%s workbench_ok=%s view_transform=%s" % (
        R.rig, len(L.tiles), json.dumps({k: round(v, 2) for k, v in L.timing.items()}), WB_OK[0], L.view_transform))
    print("POSES %s" % json.dumps(pose_info, ensure_ascii=False))


def print_table(allm):
    print("\n%-13s|%6s|%6s|%5s|%5s|%6s|%6s|%6s|%6s|%6s|%6s|%5s|%6s|%5s|%5s|%7s|%6s|%6s" % (
        "rig", "H_m", "hd_cm", "heads", "hdB", "shJ", "shM", "span", "sp/H", "handL", "handR", "h/hd", "foot", "f/hd", "f/fa", "soleB", "soleI", "sym"))
    for m in allm:
        n, b, d, s = m["near"], m["bones"], m["derived_near"], m.get("stand", {})
        try:
            print("%-13s|%6.3f|%6.1f|%5.2f|%5.1f|%6.1f|%6.1f|%6.1f|%6.3f|%6.1f|%6.1f|%5.2f|%6.1f|%5.2f|%5.2f|%7.1f|%6s|%6.2f" % (
                m["rig"], n["height"], n["head_h"] * 100, n["heads_ratio"], b["head_h_bone"] * 100, b["shoulder_w_joints"] * 100,
                n["shoulder_w_mesh"] * 100, d["arm_span"] * 100, d["arm_span_over_height"], hand_len(n, "L") * 100, hand_len(n, "R") * 100,
                d["hand_over_head_h"], d["foot_len_mean"] * 100, d["foot_over_head_h"], d["foot_over_forearm"], n["min_z"] * 100,
                ("%.1f" % (s["near"]["min_z"] * 100)) if "near" in s else "-", n["symmetry_rest"].get("bounds_max_abs", float("nan")) * 100))
        except Exception as e:
            print("%-13s| TABLE ROW ERROR %s" % (m["rig"], e))


def main():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    ap = argparse.ArgumentParser()
    ap.add_argument("--models", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--rigs", default=",".join(RIGS_DEFAULT))
    ap.add_argument("--stages", default="measure,render")
    ap.add_argument("--only", default="s1,s2,s3")
    ap.add_argument("--res", type=int, default=480)
    ap.add_argument("--small", type=int, default=240)
    ap.add_argument("--samples", type=int, default=24)
    ap.add_argument("--threads", type=int, default=0)
    a = ap.parse_args(argv)
    a.only = set(x.strip() for x in a.only.split(",") if x.strip())
    rigs = [r.strip() for r in a.rigs.split(",") if r.strip()]
    allm = []
    for rig in rigs:
        t0 = time.time()
        wipe()
        R = Rig(rig, a.models)
        try:
            R.load()
        except Exception as e:
            print("CHAR_FAIL rig=%s load: %s" % (rig, e))
            continue
        print("CHAR rig=%s clips_in_lod=%d clips_in_near=%s bind_same=%s bind_max_diff_mm=%s" % (
            rig, len(R.actions), R.near_had_clips, R.bind_check.get("same_bind"),
            None if R.bind_check.get("max_diff_m") is None else round(R.bind_check["max_diff_m"] * 1000, 2)))
        if "measure" in a.stages:
            m = measure(R)
            allm.append(m)
            od = os.path.join(a.out, rig)
            os.makedirs(od, exist_ok=True)
            m["near"]["head_profile_z_yforward"] = getattr(R, "head_profile", None)      # [z, most-forward y] per 5 mm slice
            m["near"]["head_marks"] = {k: [r4(v) for v in q_] for k, q_ in getattr(R, "head_marks", {}).items()}
            with open(os.path.join(od, "measure.json"), "w", encoding="utf8") as f:
                json.dump(m, f, indent=1, ensure_ascii=False)
            print("MEASURE rig=%s bind=%s" % (rig, json.dumps(m["bind_check"], ensure_ascii=False)))
            print("MEASURE_HEAD %s" % json.dumps({k: m["near"].get(k) for k in ("height", "min_z", "crown_z", "chin_z", "chin_from_step_below_nose", "nose_tip_z", "hairline_z", "hairline_from_step", "eye_z", "eye_frac_of_head_h", "eye_frac_of_face_len", "face_len_chin_hairline", "head_h", "heads_ratio", "head_w")}))
            print("MEASURE_HAND %s | %s" % (json.dumps(m["near"].get("hand_L")), json.dumps(m["near"].get("hand_R"))))
            print("MEASURE_FOOT %s | %s | err %s %s" % (json.dumps(m["near"].get("foot_L")), json.dumps(m["near"].get("foot_R")), m["near"].get("foot_L_error"), m["near"].get("foot_R_error")))
            print("MEASURE_DERIVED %s" % json.dumps(m["derived_near"]))
            print("MEASURE_BONES %s" % json.dumps({k: v for k, v in m["bones"].items() if k != "joints_world_m"}))
            print("MEASURE_STAND %s" % json.dumps(m.get("stand")))
            print("MEASURE_SYM near=%s lod_max=%s" % (json.dumps(m["near"]["symmetry_rest"]), json.dumps(m["lod"]["symmetry_rest"].get("bounds_max_abs"))))
        if "render" in a.stages:
            try:
                render_rig(R, a)
            except Exception as e:
                import traceback
                traceback.print_exc()
                print("RENDER_FAIL rig=%s %s" % (rig, e))
        print("CHAR_DONE rig=%s seconds=%.1f" % (rig, time.time() - t0))
        sys.stdout.flush()
    if allm:
        print_table(allm)
    sys.stdout.flush()


if __name__ == "__main__":
    main()
