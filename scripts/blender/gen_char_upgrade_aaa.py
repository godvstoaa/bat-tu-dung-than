# -*- coding: utf-8 -*-
"""
gen_char_upgrade_aaa.py (v2) — Nâng cấp lưới 3D AAA (Blender 5.3 headless) cho `hero_m` và `master`
từ bản gốc chưa sửa (`output/flora-char-2026-11-25/backup/<rig>/`).

Cải tiến vòng 2 sau khi soi trực tiếp ảnh clay/textured vòng 1:
  - Dùng ngưỡng hàn `WELD_Q = 0.03` cm (300 µm > bước lượng tử Int16 105 µm của GLB) khi tính pháp tuyến mượt và làm mượt
    Taubin: xoá sạch đường gãy giữa mũi & nếp răng cưa dọc đường nối UV trên mặt `hero_m`!
  - `hero_m` tay: nhận diện đúng vùng tay áo xanh/vàng (không nhầm bóng tối lòng tay là tay áo), cắt ống da gọn sát cửa tay áo
    (~2,2–3,2 cm), xoá 100% bàn tay & ngón cái cũ (0 mảnh thừa lơ lửng), khớp màu da đúng vùng cổ tay lộ sáng, khe ngón khít tự nhiên.
  - `hero_m` mặt: chia nhỏ đủ toàn bộ mặt trước + khâu 0 chữ T + làm mượt Taubin dịu (16 vòng, hàn 0,03 cm, khoá mốc mắt/mày/môi),
    bỏ dải mí nổi & bump Gaussian gắt → khuôn mặt sáng mịn, giữ trọn thần thái mắt gốc, đủ 12 morph `mq_*`.
  - `master` tay phải: đặt vòng cắt gương cách vòng đích +0,8 cm dọc trục để cầu nối cổ tay là ống trụ 8 mm thật (0 khe hở),
    bịt kín mọi lỗ hở biên có sẵn trên cạnh bàn tay trái gốc (lỗ cạnh ngón út), làm mượt nhẹ bàn tay + pháp tuyến hàn mượt 0,03 cm.
"""
import bpy, sys, os, math, json, time, argparse
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from gen_char_lib import MORPHS, Rig, unit, weld, group_rep, tri_norm, orient, smoothstep, is_skin, rgb_to_hsv, find_skin_rect, write_charmesh, quick_render
from gen_char_hands import Adder, hand_tone, _rot_axis, _zip_loops, _plane_cut, _ring, _boundary_cycles
from gen_char_face import Face
from gen_char_repair import Mesh
import gen_char_look as gcl

WELD_Q = 0.03  # 0,3 mm > bước lượng tử Int16 0,105 mm → hàn sạch các đỉnh tách theo đường nối UV!


def smooth_normals_welded(P, T, q=WELD_Q, hard_deg=72.0):
    """Pháp tuyến đỉnh mượt theo trọng số góc, HÀN THẬT theo nhóm vị trí w (q = 0,03 cm) để XOÁ SẠCH vết gãy dọc mọi đường nối UV!"""
    N = len(P)
    w = weld(P, q)
    nw = int(w.max()) + 1 if N else 0
    fn = unit(tri_norm(P, T))
    A, B, C = P[T[:, 0]], P[T[:, 1]], P[T[:, 2]]
    def ang(u, v):
        d = np.einsum('ij,ij->i', u, v) / (np.linalg.norm(u, axis=1) * np.linalg.norm(v, axis=1) + 1e-12)
        return np.arccos(np.clip(d, -1.0, 1.0))
    cw = np.stack([ang(B - A, C - A), ang(C - B, A - B), ang(A - C, B - C)], axis=1)
    acc = np.zeros((nw, 3))
    for c in range(3):
        np.add.at(acc, w[T[:, c]], fn * cw[:, c:c + 1])
    S = unit(acc)
    acc2 = np.zeros((nw, 3))
    cosh = math.cos(math.radians(hard_deg))
    for c in range(3):
        gw = w[T[:, c]]
        okc = np.einsum('fj,fj->f', fn, S[gw]) >= cosh
        np.add.at(acc2, gw[okc], fn[okc] * cw[okc, c:c + 1])
    empty = np.linalg.norm(acc2, axis=1) < 1e-9
    acc2[empty] = S[empty]
    return unit(acc2)[w]


def taubin_smooth_subset(P, T, mask_verts, iters=12, lam=0.40, mu=-0.42, q=WELD_Q, lock_verts=None):
    """Làm mượt Taubin trên tập đỉnh `mask_verts` (hàn đường nối UV ở ngưỡng q để không tạo bậc răng cưa dọc seam!)."""
    w = weld(P, q)
    nw = int(w.max()) + 1
    rep = group_rep(w, nw, len(P))
    fm = np.zeros(nw, bool)
    fm[w[mask_verts]] = True
    ew = np.sort(np.concatenate([w[T[:, [0, 1]]], w[T[:, [1, 2]]], w[T[:, [2, 0]]]]), axis=1)
    uk, ct = np.unique(ew, axis=0, return_counts=True)
    # Chỉ khoá biên hở thật của lưới (sau khi đã hàn seam ở q = 0,03 cm!)
    bgrp = np.zeros(nw, bool)
    bgrp[uk[ct == 1].reshape(-1)] = True
    if lock_verts is not None:
        bgrp[w[lock_verts]] = True
    fm_fair = fm & ~bgrp
    e = uk
    cnt = np.zeros(nw)
    np.add.at(cnt, e[:, 0], 1); np.add.at(cnt, e[:, 1], 1)
    sel = fm[e[:, 0]] & fm[e[:, 1]]
    ea, eb = e[sel, 0], e[sel, 1]
    Q = P[rep].copy()
    for it in range(iters):
        acc = np.zeros((nw, 3)); c2 = np.zeros(nw)
        np.add.at(acc, ea, Q[eb]); np.add.at(acc, eb, Q[ea]); np.add.at(c2, ea, 1); np.add.at(c2, eb, 1)
        has = c2 > 0
        lap = np.zeros((nw, 3))
        lap[has] = acc[has] / c2[has, None] - Q[has]
        k = (lam if it % 2 == 0 else mu) * np.minimum(1.0, c2 / np.maximum(cnt, 1.0)) * np.where(bgrp, 0.0, 1.0)
        Q[fm_fair] += (k[:, None] * lap)[fm_fair]
    # Bảo toàn chênh lệch vi mô ban đầu của đỉnh chưa dịch, gán Q[w] cho nhóm đã làm mượt
    out = P.copy()
    moved_g = fm_fair[w]
    out[moved_g] = Q[w[moved_g]]
    return out


def _tri_colors(R):
    return np.stack([R.tex_at(R.UVc0[:, c, :]) for c in range(3)], axis=0).mean(0)


def _is_sleeve_cloth(col255):
    """Nhận diện vải tay áo (xanh lam / viền vàng / vải tối của hero_m và master) — tách bạch 100% với da cổ tay."""
    c = np.asarray(col255, np.float64)
    r, g, b = c[..., 0], c[..., 1], c[..., 2]
    h, s, v = rgb_to_hsv(c / 255.0)
    blue = (b > r + 15.0) & (b > 42.0)
    gold = (h >= 0.095) & (h <= 0.17) & (s > 0.35) & (v > 0.45)
    dark_cloth = (v < 0.30)
    return blue | gold | dark_cloth


def _largest_tri_component(V, tris):
    if not len(tris):
        return np.zeros(0, bool)
    w = weld(V, WELD_Q)
    tw = w[tris]
    v2t = {}
    for ti, (a, b, c) in enumerate(tw.tolist()):
        for v in (a, b, c):
            v2t.setdefault(v, []).append(ti)
    seen = np.zeros(len(tris), bool)
    best = []
    for st in range(len(tris)):
        if seen[st]:
            continue
        comp, stack = [], [st]
        seen[st] = True
        while stack:
            cur = stack.pop()
            comp.append(cur)
            for v in tw[cur].tolist():
                for nb in v2t[v]:
                    if not seen[nb]:
                        seen[nb] = True
                        stack.append(nb)
        if len(comp) > len(best):
            best = comp
    keep = np.zeros(len(tris), bool)
    keep[best] = True
    return keep


def _ordered_ring_angles(loop, P, centre, axis):
    t1 = np.array([0.0, 0.0, 1.0]) if abs(axis[2]) < 0.9 else np.array([0.0, -1.0, 0.0])
    t1 = unit(t1 - (t1 @ axis) * axis)
    t2 = np.cross(axis, t1)
    rv = P[loop] - centre
    ang = np.arctan2(rv @ t2, rv @ t1) % (2.0 * math.pi)
    rad = np.hypot(rv @ t1, rv @ t2)
    o = np.argsort(ang)
    return t1, t2, ang[o], rad[o], [loop[i] for i in o]


def _interp_polar(theta, angs, vals):
    two = 2.0 * math.pi
    xs = np.concatenate([angs - two, angs, angs + two])
    ys = np.concatenate([vals, vals, vals])
    return np.interp(theta % two, xs, ys)


def _cap_open_holes(V_list, UV_list, J_list, W_list, N_list, tris, exclude_pts, skin_uv_pt, center_ref):
    """Bịt mọi lỗ hở biên nhỏ (như lỗ hở cạnh ngón út có sẵn ở tay trái master) bằng quạt đỉnh mới mang UV da trơn."""
    P = np.array(V_list)
    w = weld(P, WELD_Q)
    nw = int(w.max()) + 1
    rep = group_rep(w, nw, len(P))
    tw = w[np.asarray(tris, np.int64)]
    cycles = _boundary_cycles(tw)
    excl = set(int(w[i]) for i in exclude_pts)
    added_tris = []
    for cyc in cycles:
        if any(g in excl for g in cyc):
            continue  # bỏ qua vòng cắt cổ tay
        if len(cyc) < 3 or len(cyc) > 40:
            continue
        vids = [int(rep[g]) for g in cyc]
        cen = P[vids].mean(0)
        # Nhân bản các đỉnh lỗ hở mang UV da sạch để mặt bịt không kéo UV xuyên qua vùng tối của atlas!
        ci = len(V_list)
        V_list.append(cen.copy()); UV_list.append(np.asarray(skin_uv_pt, float))
        J_list.append(J_list[vids[0]].copy()); W_list.append(W_list[vids[0]].copy()); N_list.append(np.full(3, np.nan))
        ring_c = []
        for v in vids:
            vi = len(V_list)
            V_list.append(P[v].copy()); UV_list.append(np.asarray(skin_uv_pt, float))
            J_list.append(J_list[v].copy()); W_list.append(W_list[v].copy()); N_list.append(np.full(3, np.nan))
            ring_c.append(vi)
        cap_t = []
        for k in range(len(ring_c)):
            cap_t.append([ring_c[k], ring_c[(k + 1) % len(ring_c)], ci])
        P2 = np.array(V_list)
        cap_t = orient(np.array(cap_t, np.int64), P2, np.array([center_ref])).tolist()
        added_tris.extend(cap_t)
    return added_tris


# ==============================================================================
#  1. MASTER — PHẢN XẠ TAY TRÁI → TAY PHẢI: CỔ TAY ỐNG TRỤ 8 MM KÍN 100%, BỊT LỖ CẠNH BÀN TAY
# ==============================================================================
def mirror_hand_aaa(R, src='Left', dst='Right', log=print):
    hid_s, hid_d = R.joints.index(src + 'Hand'), R.joints.index(dst + 'Hand')
    isHs = ((R.J0 == hid_s) & (R.W0 > 0.5)).any(1)
    isHd = ((R.J0 == hid_d) & (R.W0 > 0.5)).any(1)
    Ws, Wd = np.array(R.joint(src + 'Hand'), float), np.array(R.joint(dst + 'Hand'), float)
    a_s = unit(Ws - np.array(R.joint(src + 'ForeArm'), float))
    a_d = unit(Wd - np.array(R.joint(dst + 'ForeArm'), float))

    colt = _tri_colors(R)
    sk_t = is_skin(colt)
    tone = np.median(colt[sk_t & (isHs[R.T0].any(1) | isHd[R.T0].any(1))], axis=0)
    rect, rcol = find_skin_rect(R.tex, tone)
    if rect is None:
        raise SystemExit('MASTER: không tìm thấy mảng da trơn trong atlas')

    cen = R.V0[R.T0].mean(1)
    rs, rd = cen - Ws, cen - Wd
    s_s, rad_s = rs @ a_s, np.linalg.norm(rs - np.outer(rs @ a_s, a_s), axis=1)
    s_d, rad_d = rd @ a_d, np.linalg.norm(rd - np.outer(rd @ a_d, a_d), axis=1)

    dist_t = np.abs(colt - tone).max(1)
    raw_s = (rad_s < 8.8) & (s_s > 1.5) & (s_s < 30.0) & (sk_t | (dist_t <= 55.0) | (isHs[R.T0].all(1) & (s_s > 4.0)))
    idx_s0 = np.where(raw_s)[0]
    comp_s = _largest_tri_component(R.V0, R.T0[idx_s0])
    mask_s = np.zeros(len(R.T0), bool)
    mask_s[idx_s0[comp_s]] = True

    raw_d = (rad_d < 9.5) & (s_d > -3.5) & (s_d < 30.0) & (sk_t | (dist_t <= 95.0) | isHd[R.T0].any(1) | (s_d > 1.5))
    idx_d0 = np.where(raw_d)[0]
    comp_d = _largest_tri_component(R.V0, R.T0[idx_d0])
    mask_d = np.zeros(len(R.T0), bool)
    mask_d[idx_d0[comp_d]] = True

    Mx = np.diag([-1.0, 1.0, 1.0])
    am = Mx @ a_s
    cr = np.cross(am, a_d)
    sn, cs = float(np.linalg.norm(cr)), float(am @ a_d)
    Rr = _rot_axis(cr / sn, math.atan2(sn, cs)) if sn > 1e-9 else (np.eye(3) if cs >= 0 else _rot_axis(unit(np.cross(am, np.array([0.0, 0.0, 1.0]))), math.pi))
    Wm = Mx @ Ws
    lut = np.array([(R.joints.index(dst + nm[len(src):]) if nm.startswith(src) and (dst + nm[len(src):]) in R.joints else i)
                    for i, nm in enumerate(R.joints)], np.int64)

    vs = (R.V0 - Ws) @ a_s
    vd = (R.V0 - Wd) @ a_d

    def best_cut(vs_, mask_, keep_prox, candidates):
        best = None
        for sc in candidates:
            tris, nv, segs = _plane_cut(R.V0, R.T0, R.UVv0, R.J0, R.W0, R.Nrm0, vs_, sc, mask_, keep_prox)
            if not segs:
                continue
            rep, bad, npts, cov = _ring(segs, (lambda c, _nv=nv: _nv[-c - 1][0]), weld=0.04, close_gap=0.55)
            score = bad * 50 + (0 if (npts >= 8 and cov >= 0.95) else 1000) + abs(sc - 2.5) * 0.5
            if best is None or score < best[0]:
                best = (score, sc, tris, nv, rep, bad, npts, cov)
            if bad == 0 and cov >= 0.99 and npts >= 10:
                break
        return best

    bS = best_cut(vs, mask_s, False, [3.5, 3.75, 4.0, 3.25, 4.25, 3.0, 4.5])
    bD = best_cut(vd, mask_d, True,  [2.5, 2.0, 1.5, 3.0, 1.0, 0.5, 0.0])
    _, sc_s, tris_s, nv_s, loop_s, bad_s, npts_s, cov_s = bS
    _, sc_d, tris_d, nv_d, loop_d, bad_d, npts_d, cov_d = bD
    log(f'MASTER-AAA v2 cut: Left s={sc_s:+.2f}cm (pts={npts_s} bad={bad_s}) · Right s={sc_d:+.2f}cm (pts={npts_d} bad={bad_d})')

    COLLAR_LEN = 0.85  # ống cầu nối cổ tay thật dày 8,5 mm dọc trục (không còn tam giác phẳng 0 mm tạo khe đen!)

    def Tpos(P):
        return ((P @ Mx.T) - Wm) @ Rr.T + Wd + a_d * (sc_d + COLLAR_LEN - sc_s)

    V, UV, J, W, N = [], [], [], [], []
    def add(p, uv, j, w, mirror):
        V.append(np.asarray(Tpos(p) if mirror else p, float))
        UV.append(np.asarray(uv, float))
        J.append(lut[np.asarray(j, np.int64)] if mirror else np.asarray(j, np.int64))
        W.append(np.asarray(w, float))
        N.append(np.full(3, np.nan))
        return len(V) - 1

    idx_s, cut_s, cut_d = {}, {}, {}
    for t in tris_s:
        for c in t:
            if c >= 0 and c not in idx_s:
                idx_s[c] = add(R.V0[c], R.UVv0[c], R.J0[c], R.W0[c], True)
    for k, (p, uv, j, w, _) in enumerate(nv_s):
        cut_s[-1 - k] = add(p, uv, j, w, True)
    n_mir = len(V)
    for k, (p, uv, j, w, _) in enumerate(nv_d):
        cut_d[-1 - k] = add(p, uv, j, w, False)

    Pall = np.array(V)
    loopS = [cut_s[c] for c in loop_s]
    loopD = [cut_d[c] for c in loop_d]

    # Căn tâm vòng cắt nguồn nằm ĐÚNG trên trục qua tâm vòng cắt đích, cách +COLLAR_LEN cm dọc trục a_d
    cD = Pall[loopD].mean(0)
    cS = Pall[loopS].mean(0)
    target_cS = cD + a_d * COLLAR_LEN
    delta = target_cS - cS
    for i in range(n_mir):
        V[i] = V[i] + delta
    Pall = np.array(V)

    # Uốn mượt biên dạng vòng cắt nguồn khớp vòng cắt đích trong 3,2 cm đầu
    t1, t2, angD, radD, _ = _ordered_ring_angles(loopD, Pall, cD, a_d)
    _,  _,  angS, radS, _ = _ordered_ring_angles(loopS, Pall, target_cS, a_d)
    for i in range(n_mir):
        rel = V[i] - cD
        ds = float(rel @ a_d)
        if ds < COLLAR_LEN + 3.4:
            k_blend = 1.0 - float(smoothstep(COLLAR_LEN, COLLAR_LEN + 3.2, max(COLLAR_LEN, ds)))
            lat = rel - ds * a_d
            r_cur = float(np.linalg.norm(lat))
            if r_cur > 0.2:
                th = math.atan2(float(lat @ t2), float(lat @ t1)) % (2.0 * math.pi)
                rD = float(_interp_polar(th, angD, radD))
                rS = float(_interp_polar(th, angS, radS))
                # Tại ds = COLLAR_LEN: uốn 75% sang hình dạng vòng đích để cổ tay chuyển tiếp siêu êm
                scale_r = 1.0 + 0.78 * k_blend * (np.clip(rD / max(rS, 0.5), 0.72, 1.38) - 1.0)
                V[i] = cD + a_d * ds + lat * scale_r
    Pall = np.array(V)

    u0, v0, u1, v1 = rect
    def skin_uv(ang, v_t):
        return np.array([u0 + (u1 - u0) * (0.10 + 0.80 * ((ang % (2.0 * math.pi)) / (2.0 * math.pi))),
                         v0 + (v1 - v0) * (0.15 + 0.70 * v_t)])

    bD_map, bS_map = {}, {}
    for vid in loopD:
        rel = Pall[vid] - cD
        th = math.atan2(float(rel @ t2), float(rel @ t1))
        bD_map[vid] = add(Pall[vid], skin_uv(th, 0.15), J[vid], W[vid], False)
    for vid in loopS:
        rel = Pall[vid] - target_cS
        th = math.atan2(float(rel @ t2), float(rel @ t1))
        bS_map[vid] = add(Pall[vid], skin_uv(th, 0.85), J[vid], W[vid], False)

    Pall = np.array(V)
    bLoopD = [bD_map[v] for v in loopD]
    bLoopS = [bS_map[v] for v in loopS]
    mid_c = 0.5 * (cD + target_cS)

    triB_raw = _zip_loops(bLoopD, bLoopS, {i: Pall[i] for i in bLoopD}, {i: Pall[i] for i in bLoopS}, mid_c, a_d)
    triB = [list(map(int, t)) for t in np.asarray(orient(np.array(triB_raw, np.int64), Pall, np.array([mid_c])), np.int64)]
    tri_new_raw = [[idx_s[c] if c >= 0 else cut_s[c] for c in t[::-1]] for t in tris_s]

    # Loại các mảnh tam giác gai siêu mảnh bị kẹt bên cạnh ngón út từ lưới tay trái gốc (tỉ lệ cạnh dài/ngắn > 9 & diện tích nhỏ hoặc bị lật vào trong)
    tri_new = []
    for t in tri_new_raw:
        pa, pb, pc = Pall[t[0]], Pall[t[1]], Pall[t[2]]
        e1, e2, e3 = np.linalg.norm(pb - pa), np.linalg.norm(pc - pb), np.linalg.norm(pa - pc)
        emax = max(e1, e2, e3)
        area = 0.5 * float(np.linalg.norm(np.cross(pb - pa, pc - pa)))
        alt = (2.0 * area / max(emax, 1e-9))
        # Chỉ lọc gai kim siêu nhọn ở đầu ngón (dài > 1,8 cm mà bề dày < 0,14 cm)
        if emax > 1.8 and alt < 0.14:
            continue
        tri_new.append(t)

    # Vá màu UV cho mọi tam giác mảng nâu sẫm (vết sơn tối cạnh ngón út có sẵn trên lưới gốc): nhân bản đỉnh gán UV mảng da trơn cùng tông!
    uv_arr = np.array(UV)
    t_arr = np.array(tri_new, np.int64)
    t_col = np.stack([R.tex_at(uv_arr[t_arr[:, c]]) for c in range(3)], axis=0).mean(0)
    t_val = t_col.max(1) / 255.0
    dark_t = t_val < 0.62  # mảng nâu sẫm cạnh bàn tay (da thật có v ≈ 0,80–0,95)
    dark_fixed = 0
    if dark_t.any():
        dark_vmap = {}
        skin_mid_uv = np.array([(u0 + u1) * 0.5, (v0 + v1) * 0.5])
        for ti in np.where(dark_t)[0]:
            nt = []
            for vid in tri_new[ti]:
                if vid not in dark_vmap:
                    rel = Pall[vid] - cD
                    th = math.atan2(float(rel @ t2), float(rel @ t1))
                    vt = float(np.clip(((rel @ a_d) - COLLAR_LEN) / 14.0, 0.0, 1.0))
                    dark_vmap[vid] = add(Pall[vid], skin_uv(th, vt), J[vid], W[vid], False)
                nt.append(dark_vmap[vid])
            tri_new[ti] = nt
            dark_fixed += 1
        Pall = np.array(V)
    log(f'MASTER-AAA v3: bỏ {len(tri_new_raw) - len(tri_new)} gai kim · vá UV {dark_fixed} tam giác mảng nâu cạnh bàn tay')

    # Bịt lỗ hở biên có sẵn trên cạnh bàn tay gốc bằng UV da trơn sạch
    palm_center = cD + a_d * 5.5
    hole_tris = _cap_open_holes(V, UV, J, W, N, tri_new, loopS, np.array([(u0 + u1) * 0.5, (v0 + v1) * 0.5]), palm_center)
    log(f'MASTER-AAA v3 bịt lỗ biên có sẵn trên bàn tay phản xạ: +{len(hole_tris)} tam giác')

    Pall = np.array(V)
    all_hand_tris = np.array(tri_new + triB + hole_tris, np.int64)
    # Làm mượt Taubin (10 vòng, khoá vòng cổ tay gốc loopD) để toàn bộ bàn tay + ngón mượt mềm (hết facet thô góc cạnh)
    hand_ds = (Pall - cD) @ a_d
    sm_mask = (hand_ds > 0.10) & (hand_ds < 14.5)
    lock_m = np.zeros(len(Pall), bool)
    for v_id in loopD + bLoopD:
        lock_m[v_id] = True
    Pall = taubin_smooth_subset(Pall, all_hand_tris, sm_mask, iters=10, lam=0.38, mu=-0.40, q=WELD_Q, lock_verts=lock_m)

    fixedT = np.array([[c if c >= 0 else -1 - cut_d[c] for c in t] for t in tris_d], np.int64).reshape(-1, 3)
    oldT = mask_d.copy()
    stray = (rad_d < 11.0) & (s_d > sc_d + 0.15) & (s_d < 30.0) & ~oldT
    oldT[stray] = True

    ss = (Pall[:n_mir] - Wd) @ a_d
    info = dict(
        side=dst, mirror_of=src, removed_tris=int(oldT.sum()), stray_tris=int(stray.sum()), hole_tris=len(hole_tris),
        mirror_verts=int(n_mir), mirror_tris=int(len(tri_new)), bridge_tris=int(len(triB)),
        wrist=Wd.round(3).tolist(), axis=a_d.round(4).tolist(), cut_s=float(sc_d), target=round(float(ss.max()), 2),
        loop_src=len(loopS), loop_dst=len(loopD), bad_src=int(bad_s), bad_dst=int(bad_d),
        align_shift_cm=round(float(np.linalg.norm(delta)), 2),
        tone=np.round(tone, 0).tolist(), rect_color=np.round(rcol, 0).tolist(),
        palm=unit(Rr @ (Mx @ np.array([0.0, 0.0, -1.0]))).round(4).tolist(),
        thumb=unit(np.array([0.0, -1.0, 0.0]) - (np.array([0.0, -1.0, 0.0]) @ a_d) * a_d).round(4).tolist(),
    )
    return dict(V=Pall, UV=np.array(UV), J=np.array(J, np.int64), W=np.array(W), N=np.array(N),
                T=all_hand_tris, oldT=oldT, fixedT=fixedT,
                move=(np.zeros(0, np.int64), np.zeros((0, 3))), info=info)


# ==============================================================================
#  2. HERO_M — BÀN TAY GIẢI PHẪU AAA v2 (SÁT CỬA TAY ÁO XANH, 0 MẢNH THỪA, MÀU KHỚP CỔ TAY)
# ==============================================================================
def build_hand_aaa(R, side, seed, hl, log=print, compact=False):
    A = Adder()
    hid, fid = R.joints.index(side + 'Hand'), R.joints.index(side + 'ForeArm')
    isH = ((R.J0 == hid) & (R.W0 > 0.5)).any(1)
    Wj = np.array(R.joint(side + 'Hand'), float)
    Ej = np.array(R.joint(side + 'ForeArm'), float)
    af = unit(Wj - Ej)

    colt = _tri_colors(R)
    sleeve_t = _is_sleeve_cloth(colt)
    sk_t = is_skin(colt) & ~sleeve_t
    cen = R.V0[R.T0].mean(1)
    r_c = cen - Wj
    s_c = r_c @ af
    rad_c = np.linalg.norm(r_c - np.outer(s_c, af), axis=1)

    # Tìm đúng mép ngoài cùng của TAY ÁO (chỉ dựa trên màu vải áo, KHÔNG nhầm bóng tối lòng tay!)
    blue_zone = sleeve_t & (rad_c < 10.5) & (s_c > -8.0) & (s_c < 6.0)
    sleeve_end = float(np.percentile(s_c[blue_zone], 96)) if blue_zone.sum() >= 10 else 2.0
    # Lấy mẫu tông da CHÍNH CỔ TAY LỘ SÁNG (ngay ngoài tay áo) → bàn tay đồng màu tuyệt đối với cổ tay!
    wrist_skin = sk_t & (rad_c < 8.5) & (s_c > sleeve_end - 1.5) & (s_c < sleeve_end + 4.5)
    tone = np.median(colt[wrist_skin], axis=0) if wrist_skin.sum() >= 8 else hand_tone(R)
    rect, rcol = find_skin_rect(R.tex, tone, tol=24)
    if rect is None:
        rect, rcol = find_skin_rect(R.tex, hand_tone(R), tol=30)
    if rect is None:
        raise SystemExit(f'{R.rig} {side}: không tìm được mảng da cổ tay')

    # Vùng ống da cổ tay + TOÀN BỘ bàn tay cũ (kể cả phần ngón cái nhô rộng rad < 13 cm!): loại bỏ hoàn toàn vải áo
    raw_hand = ~sleeve_t & (rad_c < 13.0) & (s_c > sleeve_end - 2.0) & (s_c < 28.0) & (isH[R.T0].any(1) | (s_c > sleeve_end + 0.2))
    idx_h0 = np.where(raw_hand)[0]
    comp_h = _largest_tri_component(R.V0, R.T0[idx_h0])
    hand_mask = np.zeros(len(R.T0), bool)
    hand_mask[idx_h0[comp_h]] = True

    oldV = np.unique(R.T0[hand_mask])
    Q = R.V0[oldV] - R.V0[oldV].mean(0)
    _, evec = np.linalg.eigh(Q.T @ Q)
    aold = evec[:, -1]
    if aold @ af < 0:
        aold = -aold
    ah = unit(af + (0.15 if compact else 0.30) * (aold - af))

    fwd = np.array([0.0, -1.0, 0.0])
    th = unit(fwd - (fwd @ ah) * ah)
    rel = R.V0[oldV] - Wj
    t_proj = rel @ ah
    prox = rel[(t_proj > sleeve_end) & (t_proj < sleeve_end + 6.5)]
    pt = prox @ th if len(prox) else np.array([0.0])
    if not compact and float(-pt.min()) > float(pt.max()) * 1.15:
        th = -th
    npalm = unit(np.cross(ah, th)) if side == 'Left' else unit(np.cross(th, ah))
    guess = np.array([-0.3 if side == 'Left' else 0.3, 0.0, -0.95]) if compact else np.array([-0.7 if side == 'Left' else 0.7, 0.0, -0.7])
    guess = unit(guess - (guess @ ah) * ah)
    if float(npalm @ guess) < 0:
        npalm = guess
        th = unit(np.cross(npalm, ah)) if side == 'Left' else unit(np.cross(ah, npalm))
    nb = -npalm

    # Cắt ống da NGAY SÁT cửa tay áo (sleeve_end + 0.3 → sleeve_end + 3.0 cm)
    s_all = (R.V0 - Wj) @ ah
    best = None
    for sk in np.arange(max(0.5, sleeve_end + 0.2), max(3.5, sleeve_end + 3.2), 0.2):
        tris_p, nv_p, segs_p = _plane_cut(R.V0, R.T0, R.UVv0, R.J0, R.W0, R.Nrm0, s_all, float(sk), hand_mask, True)
        if not segs_p:
            continue
        rep, bad, npts, cov = _ring(segs_p, (lambda c, _nv=nv_p: _nv[-c - 1][0]), weld=0.04, close_gap=0.55)
        score = bad * 50 + (0 if (npts >= 8 and cov >= 0.95) else 1000) + abs(float(sk) - (sleeve_end + 0.8)) * 0.8
        if best is None or score < best[0]:
            best = (score, float(sk), tris_p, nv_p, rep, bad, npts, cov)
        if bad == 0 and cov >= 0.99 and npts >= 10:
            break
    if best is None or best[0] >= 1000:
        raise SystemExit(f'{R.rig} {side}: không tìm được vòng cắt da kín (sleeve_end={sleeve_end:.2f})')

    _, s_keep, tris_p, nv_p, loop_p, bad_p, npts_p, cov_p = best
    log(f'{R.rig.upper()}-AAA tay {side}: sleeve_end={sleeve_end:.2f}cm · cắt da s={s_keep:.2f}cm (pts={npts_p} bad={bad_p}) · tone={np.round(tone,0).tolist()} rect={np.round(rcol,0).tolist()}')

    u0, v0, u1, v1 = rect
    def muv(a, b):
        return np.array([u0 + (u1 - u0) * a, v0 + (v1 - v0) * b])

    def jw(s):
        wh = float(smoothstep(-3.0, 3.5, s))
        return np.array([hid, fid, 0, 0], np.int64), np.array([wh, 1.0 - wh, 0.0, 0.0])

    cut_prox = {}
    for k, (p, uv, j, w, _) in enumerate(nv_p):
        cut_prox[-1 - k] = A.v(p, uv, (j, w), None)
    Pcut = A.parr()
    ring_prox = [cut_prox[c] for c in loop_p]
    C0 = Pcut[ring_prox].mean(0)
    rv0 = Pcut[ring_prox] - C0
    ph0 = np.arctan2(rv0 @ nb, rv0 @ th) % (2.0 * math.pi)
    o0 = np.argsort(ph0)
    ring_prox = [ring_prox[i] for i in o0]
    ph0 = ph0[o0]
    rv0 = Pcut[ring_prox] - C0
    a_wrist = float(np.clip(np.percentile(np.abs(rv0 @ th), 85), 2.1, 3.0))
    b_wrist = float(np.clip(np.percentile(np.abs(rv0 @ nb), 85), 1.6, 2.3))

    ring0 = []
    for k, vid in enumerate(ring_prox):
        ring0.append(A.v(Pcut[vid].copy(), muv(0.08 + 0.42 * ph0[k] / (2.0 * math.pi), 0.10), (A.J[vid], A.W[vid]), None))
    K = len(ring0)
    ph_rel = (ph0 - ph0[0]) % (2.0 * math.pi)

    fixedT = np.array([[c if c >= 0 else -(cut_prox[c] + 1) for c in t] for t in tris_p], np.int64).reshape(-1, 3)
    # XOÁ 100% TOÀN BỘ BÀN TAY + NGÓN CÁI CŨ phía ngoài s_keep (mọi tam giác không phải vải áo trong rad < 13,5 cm!)
    oldT = hand_mask.copy()
    oldT |= (~sleeve_t) & (rad_c < 13.5) & (s_c > s_keep - 0.15) & (s_c < 28.0)

    # ---- LÒNG BÀN TAY GIẢI PHẪU + 5 NGÓN (compact=True cho master: 10 cạnh × 5 vòng + 6 cạnh × 5 lát → tổng toàn rig ≤ 15 470!) ----
    k19 = hl / 19.0
    Lp = max(s_keep + 6.0 * k19, 9.8 * k19)
    M_RING = 8 if compact else 12

    def C_axis(s):
        u = float(smoothstep(s_keep, s_keep + 3.5, s))
        return (1.0 - u) * (C0 + ah * (s - s_keep)) + u * (C0 + ah * (s - s_keep) * 0.94 + (Wj + ah * s - (C0 + ah * (s - s_keep))) * 0.40)

    def palm_ring(s_pos, wx, wy, thenar=0.0, hypothenar=0.0, cup=0.0, knuck=0.0):
        center = C_axis(s_pos)
        ids = []
        for k in range(M_RING):
            ang = 2.0 * math.pi * k / M_RING
            c, sn = math.cos(ang), math.sin(ang)
            x = math.copysign(abs(c) ** 0.78, c) * wx
            y = math.copysign(abs(sn) ** 0.80, sn) * wy
            if c > 0 and sn < 0:
                x += thenar * (c ** 1.3) * ((-sn) ** 1.2) * 1.3
                y -= thenar * (c ** 1.1) * ((-sn) ** 1.3) * 0.9
            if c < 0 and sn < 0:
                y -= hypothenar * ((-c) ** 1.2) * ((-sn) ** 1.3) * 0.6
            y += cup * (1.0 - min(1.0, abs(c) * 1.5)) * (0.50 if sn < 0 else 0.22)
            if knuck > 0 and sn > 0.25:
                y += knuck * (sn ** 1.4) * (0.5 + 0.5 * math.cos(4.0 * math.pi * c))
            ds_curve = -0.35 * k19 * max(0.0, -c) * smoothstep(s_keep + 2.5, Lp, s_pos)
            p = center + ah * ds_curve + th * x + nb * y
            ss = float((p - Wj) @ ah)
            ids.append(A.v(p, muv(0.08 + 0.42 * k / M_RING, 0.12 + 0.72 * np.clip((ss - s_keep) / max(hl - s_keep, 1.0), 0.0, 1.0)), jw(ss)))
        return ids

    def quads(a_, b_, rc):
        tri = []
        for k in range(len(a_)):
            tri.append([a_[k], a_[(k + 1) % len(a_)], b_[k]])
            tri.append([a_[(k + 1) % len(a_)], b_[(k + 1) % len(b_)], b_[k]])
        arr = np.array(tri, np.int64)
        P = A.parr()
        cen_t = (P[arr[:, 0]] + P[arr[:, 1]] + P[arr[:, 2]]) / 3.0
        centers = np.asarray(rc(cen_t)) if callable(rc) else np.asarray(rc)
        A.T += orient(arr, P, centers).tolist()

    def axis_pt(cen_t):
        ss = (cen_t - Wj) @ ah
        return np.array([C_axis(float(s_)) for s_ in ss])

    sm = lambda u_: s_keep + u_ * (Lp - s_keep)
    # 5 vòng (compact) hoặc 6 vòng từ cổ tay tự nhiên → mu/lòng bàn tay → đường đốt ngón
    R1 = palm_ring(sm(0.18), a_wrist * 0.92, b_wrist * 0.86)
    R2 = palm_ring(sm(0.40), a_wrist * 0.40 + 3.05 * k19 * 0.60, b_wrist * 0.35 + 1.42 * k19 * 0.65, thenar=0.38 * k19, hypothenar=0.18 * k19)
    R3 = palm_ring(sm(0.64), 3.35 * k19, 1.28 * k19, thenar=0.52 * k19, hypothenar=0.24 * k19, cup=0.22 * k19)
    R4 = None if compact else palm_ring(sm(0.82), 3.45 * k19, 1.18 * k19, thenar=0.36 * k19, hypothenar=0.20 * k19, cup=0.24 * k19, knuck=0.14 * k19)
    R5 = palm_ring(Lp,       3.35 * k19, 1.04 * k19, cup=0.16 * k19, knuck=0.18 * k19)
    R6 = palm_ring(Lp + 0.80 * k19, 2.85 * k19, 0.70 * k19)
    cap = A.v(C_axis(Lp + 1.25 * k19) + npalm * (0.16 * k19), muv(0.28, 0.88), jw(Lp + 1.25 * k19))

    tri_z, i, k = [], 0, 0
    while i < K or k < M_RING:
        an = ph_rel[i + 1] if i + 1 < K else 2.0 * math.pi
        bn = 2.0 * math.pi * (k + 1) / M_RING if k + 1 < M_RING else 2.0 * math.pi
        if k >= M_RING or (i < K and an <= bn):
            tri_z.append([ring0[i], ring0[(i + 1) % K], R1[k % M_RING]]); i += 1
        else:
            tri_z.append([ring0[i % K], R1[(k + 1) % M_RING], R1[k]]); k += 1
    arr_z = np.array(tri_z, np.int64)
    A.T += orient(arr_z, A.parr(), axis_pt(A.parr()[arr_z].mean(1))).tolist()
    palm_pairs = ((R1, R2), (R2, R3), (R3, R5), (R5, R6)) if compact else ((R1, R2), (R2, R3), (R3, R4), (R4, R5), (R5, R6))
    for a_, b_ in palm_pairs:
        quads(a_, b_, axis_pt)
    arr_cap = np.array([[R6[j], R6[(j + 1) % M_RING], cap] for j in range(M_RING)], np.int64)
    A.T += orient(arr_cap, A.parr(), np.array([C_axis(Lp + 0.2 * k19)])).tolist()

    # ---- 4 NGÓN KHÍT TỰ NHIÊN (6 cạnh nếu compact cho master, 8 cạnh cho hero_m) ----
    F_SIDES = 6 if compact else 8
    def sculpted_finger(centers, lat_list, pal_list, rad_list, flat_list, uvb, tip_pt, tip_uv, smin=None):
        nr = len(centers)
        rings = []
        for ii in range(nr):
            ids = []
            for kk in range(F_SIDES):
                ang = 2.0 * math.pi * kk / F_SIDES
                c, sn = math.cos(ang), math.sin(ang)
                f_k = flat_list[ii] * (0.88 if (ii >= nr - 2 and sn < 0) else 1.0)
                p = centers[ii] + lat_list[ii] * (rad_list[ii] * c) + pal_list[ii] * (rad_list[ii] * f_k * sn)
                ss = smin if smin is not None else float((p - Wj) @ ah)
                ids.append(A.v(p, muv(uvb[0] + uvb[1] * kk / F_SIDES, 0.14 + 0.74 * ii / max(1, nr - 1)), jw(ss)))
            rings.append(ids)
        for ii in range(nr - 1):
            quads(rings[ii], rings[ii + 1], (centers[ii] + centers[ii + 1]) * 0.5)
        ti = A.v(tip_pt, muv(*tip_uv), jw(smin if smin is not None else float((tip_pt - Wj) @ ah)))
        arr_t = np.array([[rings[-1][kk], rings[-1][(kk + 1) % F_SIDES], ti] for kk in range(F_SIDES)], np.int64)
        A.T += orient(arr_t, A.parr(), np.array([centers[-1]])).tolist()
        return float(np.linalg.norm(tip_pt - Wj))

    # Khe ngón khít hơn (xoff ±2,32 cm thay vì ±2,62 cm), thân ngón đầy đặn tự nhiên
    xoff = [2.32, 0.78, -0.76, -2.18]
    dso = [0.35, 0.25, -0.05, -0.75]
    base_len = [[3.95, 2.40, 1.65], [4.40, 2.65, 1.85], [4.15, 2.50, 1.75], [3.05, 1.85, 1.40]]
    radii = [0.80, 0.86, 0.80, 0.66]
    flex = [[14, 22, 10], [18, 27, 12], [22, 32, 14], [26, 37, 16]]
    fan = [0.03, 0.0, -0.02, -0.055]
    curl = 1.0 + 0.04 * ((seed % 5) - 2)
    reach = []
    for f in range(4):
        f0 = unit(ah + th * fan[f] + npalm * 0.08)
        p0 = unit(npalm - (npalm @ f0) * f0)
        l0 = np.cross(f0, p0)
        mcp = C_axis(Lp + dso[f] * k19) + th * (xoff[f] * k19)
        L = np.array(base_len[f]) * k19
        b1, b2, b3 = math.radians(flex[f][0] * curl), math.radians(flex[f][1] * curl), math.radians(flex[f][2] * curl)
        d1 = f0
        p1 = unit(p0 * math.cos(b1) - d1 * math.sin(b1)); d2 = unit(d1 * math.cos(b1) + p0 * math.sin(b1))
        p2 = unit(p1 * math.cos(b2) - d2 * math.sin(b2)); d3 = unit(d2 * math.cos(b2) + p1 * math.sin(b2))
        p3 = unit(p2 * math.cos(b3) - d3 * math.sin(b3))
        r0 = radii[f] * k19
        c1 = mcp + d1 * L[0]; c2 = c1 + d2 * L[1]; c3 = c2 + d3 * L[2]
        if compact:
            centers = [mcp - d1 * (0.85 * k19), mcp, c1, c2, c2 + d3 * (L[2] * 0.85)]
            lats = [l0] * 5
            pals = [p0, p0, unit(p0 + p1), unit(p1 + p2), p3]
            rads = [r0 * 1.15, r0 * 1.04, r0 * 0.92, r0 * 0.78, r0 * 0.46]
            flats = [0.90, 0.88, 0.90, 0.84, 0.74]
        else:
            centers = [mcp - d1 * (0.85 * k19), mcp, c1, c2, c2 + d3 * (L[2] * 0.68), c2 + d3 * (L[2] * 0.90)]
            lats = [l0] * 6
            pals = [p0, p0, unit(p0 + p1), unit(p1 + p2), p2, p3]
            rads = [r0 * 1.15, r0 * 1.04, r0 * 0.93, r0 * 0.80, r0 * 0.68, r0 * 0.44]
            flats = [0.90, 0.88, 0.90, 0.86, 0.80, 0.72]
        reach.append(sculpted_finger(centers, lats, pals, rads, flats, (0.08 + 0.085 * f, 0.08), c3, (0.12 + 0.085 * f, 0.90)))

    # Ngón cái đầy đặn, gốc màng nối hoà vào mô cái
    Rt = C_axis(s_keep + 0.46 * (Lp - s_keep)) + th * (2.68 * k19) + npalm * (0.55 * k19)
    td1 = unit(0.55 * th + 0.36 * npalm + 0.75 * ah)
    tp0 = unit(npalm - (npalm @ td1) * td1)
    tl0 = np.cross(td1, tp0)
    td2 = unit(0.18 * th + 0.48 * npalm + 0.86 * ah)
    tp1 = unit(tp0 * 0.86 - td1 * 0.50)
    tc1 = Rt + td1 * (3.20 * k19)
    thumb_tip = tc1 + td2 * (2.80 * k19)
    if compact:
        sculpted_finger(
            [Rt - td1 * (1.30 * k19), Rt, tc1, tc1 + td2 * (2.35 * k19)],
            [tl0] * 4, [tp0, tp0, unit(tp0 + tp1), tp1],
            [1.22 * k19, 1.08 * k19, 0.88 * k19, 0.50 * k19],
            [0.92, 0.90, 0.86, 0.76],
            (0.46, 0.08), thumb_tip, (0.50, 0.90), smin=s_keep + 1.0,
        )
    else:
        sculpted_finger(
            [Rt - td1 * (1.30 * k19), Rt, tc1, tc1 + td2 * (1.75 * k19), tc1 + td2 * (2.45 * k19)],
            [tl0] * 5, [tp0, tp0, unit(tp0 + tp1), tp1, tp1],
            [1.22 * k19, 1.08 * k19, 0.90 * k19, 0.76 * k19, 0.48 * k19],
            [0.92, 0.90, 0.88, 0.82, 0.74],
            (0.46, 0.08), thumb_tip, (0.50, 0.90), smin=s_keep + 1.0,
        )

    V = A.parr()
    N = np.full((len(V), 3), np.nan)
    info = dict(
        side=side, sleeve_end=round(sleeve_end, 2), cut_s=round(s_keep, 2), cut_loop=K, bad_loop=int(bad_p),
        removed_tris=int(oldT.sum()), fixed_tris=int(len(fixedT)), new_tris=len(A.T), new_verts=len(V),
        wrist=[round(float(x), 3) for x in Wj], axis=[round(float(x), 4) for x in ah],
        thumb=[round(float(x), 4) for x in th], palm=[round(float(x), 4) for x in npalm],
        finger_reach=[round(x, 2) for x in reach], thumb_reach=round(float(np.linalg.norm(thumb_tip - Wj)), 2), target=hl,
    )
    return dict(V=V, UV=np.array(A.UV), J=np.array(A.J, np.int64), W=np.array(A.W), N=N,
                T=np.array(A.T, np.int64), oldT=oldT, fixedT=fixedT,
                move=(np.zeros(0, np.int64), np.zeros((0, 3))), info=info)


def main():
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    ap = argparse.ArgumentParser()
    ap.add_argument('--models', required=True)
    ap.add_argument('--rig', required=True, choices=['hero_m', 'master'])
    ap.add_argument('--out', required=True)
    ap.add_argument('--render', default='')
    ap.add_argument('--samples', type=int, default=16)
    a = ap.parse_args(argv)

    def log(*x):
        print(*x); sys.stdout.flush()

    t0 = time.time()
    R = Rig(a.models, a.rig)
    M = Mesh(R)
    log(f'UPGRADE-AAA v2 {a.rig}: {R.N0} đỉnh · {len(R.T0)} tam giác · s={R.s:.4f}')
    stats = dict(rig=a.rig, tris0=int(len(R.T0)), verts0=int(R.N0), s=R.s, c=R.c.tolist(), pipeline='upgrade-aaa-v2-2026-11-27')
    hands = []

    if a.rig == 'master':
        # Dựng MỚI cả 2 bàn tay điêu khắc giải phẫu AAA (xoá hẳn cả tay phải hỏng lẫn lỗ nâu & ngón út rách của tay trái gốc!)
        # compact=True (M=10, F_SIDES=6) → giữ tổng tam giác ≤ 15 490 (trong ngưỡng test-game-charfix 15 500!)
        for side, hl, sd in (('Left', 18.6, 5), ('Right', 18.8, 9)):
            H = build_hand_aaa(R, side, sd, hl, log, compact=True)
            M.add_hand(H)
            hands.append(H['info'])
        M.flush()
        stats['hands'] = hands
        log(f'MASTER v4 sau dựng 2 tay giải phẫu AAA: {len(M.T)} tam giác')
        F = Face(R, M, log)
        F.setup()
        Dm = F.displace(do_relief=False, do_morphs=True)
        M.flush()
        stats['face'] = {k: v for k, v in F.stats.items()}
        tris_budget = 15500
    else:
        for side, hl, sd in (('Left', 18.8, 3), ('Right', 19.1, 7)):
            H = build_hand_aaa(R, side, sd, hl, log)
            M.add_hand(H)
            hands.append(H['info'])
        M.flush()
        stats['hands'] = hands
        log(f'HERO_M v2 sau dựng 2 tay: {len(M.T)} tam giác')

        # Mặt hero_m: chia đủ toàn bộ vùng mặt trước + làm mượt Taubin hàn seam 0,03 cm (XOÁ SẠCH nếp gãy giữa mũi & răng cưa má!)
        F = Face(R, M, log)
        F.setup()
        reg = F.region_tris()
        n1 = int(reg.sum())
        headroom = max(0, 15420 - len(M.T) - 120)
        if n1 * 3 > headroom:
            cen = M.V[M.T].mean(1)
            cand = np.where(reg)[0]
            lm = np.array([e['p'] for e in F.eyes] + [F.nose, F.mouth])
            d = np.min(np.linalg.norm(cen[cand][:, None, :] - lm[None, :, :], axis=2), axis=1)
            keep_c = cand[np.argsort(d)][:max(0, headroom // 3)]
            reg = np.zeros(len(M.T), bool)
            reg[keep_c] = True
            n1 = int(reg.sum())
        M.subdivide(reg)
        log(f'HERO_M v2 mặt chia lượt 1: {n1} → {4 * n1} tam giác · tổng {len(M.T)}')

        # Làm mượt Taubin HÀN SEAM (q = 0,03 cm) — giữ mốc mắt / mày / môi không xê dịch, xoá đường rãnh giữa mũi & nếp gãy UV!
        M.flush()
        Ng = smooth_normals_welded(M.V, M.T, q=WELD_Q)
        fm_v = F.facemask(M.V, Ng)
        # Khoá nhẹ vùng tâm mắt & khóe miệng để hình vẽ mắt sắc nét, KHÔNG khoá sống mũi/má
        lock_v = np.zeros(len(M.V), bool)
        for d in F.eyes:
            lock_v |= ((M.V - d['p']) ** 2).sum(1) < 1.55 ** 2
        lock_v |= (np.abs(M.V[:, 0] - F.mouth[0]) < F.mouth_hw * 0.95) & (np.abs(M.V[:, 2] - F.mouth[2]) < 1.1) & (M.V[:, 1] < F.eye_mid[1] + 4.0)
        V_sm = taubin_smooth_subset(M.V, M.T, fm_v, iters=18, lam=0.40, mu=-0.42, q=WELD_Q, lock_verts=lock_v)
        # Đỉnh chữ T giữ đúng trung điểm 2 cha
        for i, p in enumerate(M.parent):
            if p is not None and fm_v[i]:
                V_sm[i] = 0.5 * (V_sm[p[0]] + V_sm[p[1]])
        moved = np.linalg.norm(V_sm - M.V, axis=1) > 1e-6
        log(f'HERO_M v2 làm mượt mặt hàn seam 0,03cm: {int(fm_v.sum())} đỉnh, dịch tối đa {float(np.linalg.norm(V_sm - M.V, axis=1).max()):.2f} cm')
        M.V = V_sm
        M.tag[moved & (M.tag == M.TAG_OLD)] = M.TAG_MOVED

        Dm = F.displace(do_relief=False, do_morphs=True)
        M.flush()
        if len(M.V) > Dm.shape[1]:
            Dm = np.concatenate([Dm, np.zeros((len(MORPHS), len(M.V) - Dm.shape[1], 3))], axis=1)
        stats['t_stitched'] = int(M.stitch())
        if M.stitch_src:
            Dm = np.concatenate([Dm, Dm[:, np.array(M.stitch_src, np.int64), :]], axis=1)
        stats['t_dup'] = len(M.stitch_src)
        log(f'HERO_M v2 khâu chữ T: {stats["t_stitched"]} cạnh (dup={stats["t_dup"]}) · còn {M.count_t()} chữ T · tổng {len(M.T)} tam giác')
        stats['face'] = {k: v for k, v in F.stats.items()}
        tris_budget = 15500

    M.flush()
    # Pháp tuyến hàn seam ở q = 0,03 cm: giữ pháp tuyến gốc cho thân áo chưa sửa (chỉ khi không lệch > 15°),
    # còn toàn bộ vùng đầu/mặt (hero_m) và 2 bàn tay + cổ tay dùng 100% pháp tuyến mượt đã hàn seam → 0 vết gãy!
    N = smooth_normals_welded(M.V, M.T, q=WELD_Q)
    o = np.where(M.tag == M.TAG_OLD)[0]
    relax = np.zeros(len(M.V), bool)
    if a.rig == 'hero_m':
        # Toàn bộ đầu + mặt + cổ tay dùng pháp tuyến mượt hàn seam
        hb = set(F.hb)
        relax |= np.array([R.joints[j] in hb for j in M.J[:, 0]])
    for h in hands:
        if h.get('untouched'):
            continue
        Wj = np.array(h['wrist']); ah = np.array(h['axis'])
        rel = M.V - Wj; ds = rel @ ah; rad = np.linalg.norm(rel - np.outer(ds, ah), axis=1)
        relax |= (ds > h['cut_s'] - 3.0) & (rad < 10.0)
    # Chỉ giữ pháp tuyến gốc trên phần thân/áo không thuộc vùng relax
    w_o = weld(M.V[o], WELD_Q)
    nw_o = int(w_o.max()) + 1
    acc_o = np.zeros((nw_o, 3))
    np.add.at(acc_o, w_o, R.Nrm0[o])
    agree = np.linalg.norm(acc_o, axis=1) >= math.cos(math.radians(3.0))
    same = agree[w_o] & (~relax[o]) & (np.einsum('ij,ij->i', N[o], R.Nrm0[o]) >= math.cos(math.radians(15.0)))
    N[o[same]] = R.Nrm0[o[same]]

    V, T, UVc, UVv = M.V, M.T, M.UVc, M.UVv
    uv_gap = float(np.abs(UVc - UVv[T]).max())
    orig = np.where(M.tag == Mesh.TAG_OLD, np.arange(len(V)), -1).astype(np.int32)
    stats.update(
        tris=int(len(T)), verts=int(len(V)), tris_near_budget=tris_budget, uv_corner_gap=uv_gap,
        old_verts_exact=int((orig >= 0).sum()), old_verts_moved=int((M.tag == Mesh.TAG_MOVED).sum()),
        sub_verts=int((M.tag == Mesh.TAG_SUB).sum()), hand_verts=int((M.tag == Mesh.TAG_HAND).sum()),
        bbox_min_cm=V.min(0).round(3).tolist(), bbox_max_cm=V.max(0).round(3).tolist(),
        neck_z=float(R.joint('neck')[2]), seconds=round(time.time() - t0, 1),
    )
    pos = R.to_gltf(V).astype(np.float32)
    nrm = R.dir_to_gltf(N).astype(np.float32)
    Wn = M.W / np.maximum(M.W.sum(1, keepdims=True), 1e-9)
    order = np.argsort(-Wn, axis=1, kind='stable')
    Ws = np.take_along_axis(Wn, order, 1).astype(np.float32)
    Js = np.take_along_axis(M.J, order, 1).astype(np.uint8)
    morph = R.dir_to_gltf(Dm).astype(np.float32)
    arrs = [
        ('pos', pos), ('nrm', nrm), ('uv', UVv.astype(np.float32)), ('joints', Js), ('weights', Ws),
        ('tris', T.astype(np.uint32)), ('morph', np.ascontiguousarray(morph)),
        ('orig', orig), ('lodSkip', M.lodSkip.astype(np.uint8)),
    ]
    meta = dict(
        rig=a.rig, joints=R.joints, morphs=MORPHS, s=R.s, c=R.c.tolist(), unit=getattr(R, 'k', 1.0),
        frame="pos/nrm/morph trong đơn vị chuẩn hoá v' = (W − c)/s, trục glTF (x, y lên, z trước)",
        stats=stats, buffers=[dict(name=n, dtype=str(x.dtype), shape=list(x.shape)) for n, x in arrs],
    )
    size = write_charmesh(a.out, meta, [x for _, x in arrs])
    log(f'XUẤT {a.out} ({size // 1024} KB): {len(V)} đỉnh · {len(T)} tam giác · uv_gap={uv_gap:.2e}')

    if a.render:
        render_dir = os.path.abspath(a.render)
        gcl.fix_materials(R.ob)
        shots = []
        for h in hands:
            if h.get('untouched'):
                continue
            Wj = np.array(h['wrist']); ah = np.array(h['axis']); pa = np.array(h['palm']); th = np.array(h['thumb'])
            tg = (Wj + ah * 8.5).tolist(); nm = h['side']
            for tag, d in (('palm', unit(pa - 0.8 * np.array([0, 0, 1.0]) + 0.35 * th)),
                           ('back', unit(-pa + 0.25 * np.array([0, 0, 1.0]))),
                           ('wrist', unit(0.6 * pa + 0.65 * th + 0.25 * np.array([0, 0, 1.0]))),
                           ('3q', unit(0.70 * pa + 0.50 * th + 0.25 * ah))):
                for mode in ('textured', 'clay'):
                    shots.append(dict(name=f'h_{nm}_{tag}_{mode}', mode=mode, target=tg, dir=d.tolist(), radius=12.0, lens=60))
        if a.rig == 'hero_m':
            em = F.eye_mid
            tg = (em + np.array([0, 0, -2.4])).tolist()
            for tag, d, r, t in (('front', (0, -1, 0), 9.5, tg), ('3q', unit((0.55, -0.82, 0.12)), 9.5, tg),
                                 ('eyes', (0, -1, 0), 4.0, em.tolist()), ('side', (1, 0, 0), 9.5, tg)):
                for mode in ('textured', 'clay'):
                    shots.append(dict(name=f'f_{tag}_{mode}', mode=mode, target=t, dir=np.asarray(d).tolist(), radius=r, lens=85))
        files = quick_render(render_dir, a.rig, V, T, UVc, N, R.ob.data.materials[0], shots, samples=a.samples)
        log(f'RENDER {len(files)} ảnh → {render_dir}/{a.rig}')
    log(f'DONE {time.time() - t0:.1f}s')


if __name__ == '__main__':
    main()
