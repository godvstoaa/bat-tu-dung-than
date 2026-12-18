# -*- coding: utf-8 -*-
"""
gen_char_hands.py — dựng BÀN TAY MỚI cho rig không có xương ngón (cả bàn tay cứng theo xương *Hand; trọng số trộn
cổ tay → cẳng tay theo cùng dải ±4 cm quanh khớp cổ tay như lưới cũ). Gọi từ gen_char_repair.py.

Việc làm, theo thứ tự (bản cuối — xem docs/designs/NHAN-VAT-SUA-BLENDER-2026-11-25.md §4):
  1. khung: trục cổ tay / cẳng tay (nghiêng 45 % theo trục PCA của bàn tay cũ), ngón cái hướng về TRƯỚC, lòng bàn tay
     quay vào trong — thế nghỉ tay thả dọc thân; THU NHỎ đáy bàn tay cũ (đỉnh thuần tay) về phía trục tối đa 34 %;
  2. CẮT PHẲNG ống da cổ tay bằng mặt phẳng vuông góc trục tay: TỰ CHỌN cao độ cắt (3,0 → 5,75 cm kể từ khớp cổ tay)
     sao cho đường cắt khép kín thành một vòng; tam giác bị cắt qua được xén, đỉnh mới = nội suy vị trí / UV / trọng số /
     pháp tuyến; đỉnh phía cổ tay được chép sang mang uv hình trụ vào vùng da trơn (tay áo không bị đụng);
  3. nối vòng cắt với một vành 12 đỉnh (theo góc), rồi loft lòng bàn tay (siêu elip dẹt, phồng cơ mô cái), bịt nắp trước;
     mọi mép rách còn lại (đường ranh trọng số cũ) bịt hình quạt, chìm trong bàn tay mới;
  4. 4 ngón (3 đốt, gập nghỉ 16–34° theo từng ngón, KHẾP gần song song như tay nghỉ) + ngón cái (2 đốt, đối diện lòng
     bàn tay): ống 8 cạnh, gốc chìm trong lòng;
  5. UV: toàn bộ bàn tay lấy mẫu trong MỘT hình chữ nhật da trơn có sẵn của atlas (find_skin_rect) — không thêm
     vật liệu, không vẽ lại texture.
Hai bàn tay cùng một công thức, khác `seed` (độ cong) và chiều dài `hl` vài mm.
Trục: a = hướng cẳng tay kéo dài (nghiêng 45 % theo trục PCA của bàn tay cũ), th = ngón cái (về TRƯỚC), lòng bàn tay
quay vào trong — thế nghỉ tay thả dọc thân.
"""
import math
import numpy as np
from gen_char_lib import unit, weld, tri_norm, orient, smoothstep, is_skin, group_rep, find_skin_rect

SIDES = 8


class Adder:
    __slots__ = ('P', 'UV', 'J', 'W', 'N', 'T')

    def __init__(self):
        self.P, self.UV, self.J, self.W, self.N, self.T = [], [], [], [], [], []

    def v(self, p, uv, jw, n=None):
        self.P.append(np.asarray(p, np.float64)); self.UV.append(np.asarray(uv, np.float64))
        self.J.append(np.asarray(jw[0], np.int64)); self.W.append(np.asarray(jw[1], np.float64))
        self.N.append(None if n is None else np.asarray(n, np.float64))
        return len(self.P) - 1

    def parr(self):
        return np.array(self.P)


def hand_tone(R):
    """Màu da trung vị của bàn tay + da cẳng tay cũ (để chọn mảng da cùng tông — liền sắc qua đường nối cổ tay)."""
    m = np.zeros(R.N0, bool)
    for side in ('Left', 'Right'):
        for bn in (side + 'Hand', side + 'ForeArm'):
            if bn in R.joints:
                hid = R.joints.index(bn)
                m |= ((R.J0 == hid) & (R.W0 > 0.5)).any(1)
    col = R.tex_at(R.UVv0[m])
    sk = is_skin(col)
    R.skin_test = is_skin                                         # phép thử «da» dùng cho mọi bước sau (mảng da trơn)
    if sk.sum() >= 10:
        return np.median(col[sk], axis=0)
    # màu da rig này KHÔNG vào ngưỡng hq_skin_hue (vd npc_nu: da hồng rất nhạt) → lấy trung vị màu của CHÍNH đỉnh bàn tay cũ,
    # và coi là «da» mọi texel gần tông ấy (≤ 22 / kênh) — tránh nhặt nhầm vùng trắng áo vào làm bàn tay.
    mh = np.zeros(R.N0, bool)
    for side in ('Left', 'Right'):
        bn = side + 'Hand'
        if bn in R.joints:
            hid = R.joints.index(bn)
            mh |= ((R.J0 == hid) & (R.W0 > 0.5)).any(1)
    colh = R.tex_at(R.UVv0[mh])
    if not len(colh):
        raise SystemExit('rig không có đỉnh nào gắn xương bàn tay — không đo được màu da')
    tone = np.median(colh, axis=0)
    R.skin_test = lambda c, _t=tone: is_skin(c) | (np.abs(np.asarray(c, np.float64) - _t) <= 22.0).all(-1)
    R.skin_tone_fallback = tone.tolist()
    return tone


def _cap_small(A, R, loop, rep0, kept_w):
    """Vòng hở nhỏ: bịt hình quạt từ chính đỉnh gốc (quấn cùng chiều với mặt kề bên).
    Đỉnh mới (tâm) mã hoá âm: −1 − chỉ số trong A (để phân biệt với chỉ số đỉnh gốc khi gộp)."""
    idx = [int(rep0[x]) for x in loop]
    if len(idx) < 3:
        return
    cen = R.V0[idx].mean(0)
    ci = -(A.v(cen, R.UVv0[idx[0]], (R.J0[idx[0]], R.W0[idx[0]])) + 1)
    wv = [int(w_) for w_ in loop]
    for k in range(len(idx)):
        a, b = wv[k], wv[(k + 1) % len(idx)]
        tri = [idx[k], idx[(k + 1) % len(idx)], ci]
        if (a, b) in kept_w:                      # mặt giữ đi a→b → mặt bịt phải đi b→a
            tri = [idx[(k + 1) % len(idx)], idx[k], ci]
        A.T.append(tri)



# ------------------------------------------------------------------ lòng bàn tay sẫm

def palm_fix(R, side, log=print):
    """Lòng bàn tay SẪM hơn mu (npc_lao: lòng nâu sẫm, mu da thường) — sửa ở mức UV, không đụng xương / hình học.
    Nhận diện mặt LÒNG bằng MÀU: phân cụm 2 cụm theo độ sáng texel (uv TỪNG GÓC) các tam giác trong vùng tay; cụm tối = lòng
    (kiểm an toàn: hai cụm đối hướng nhau, cụm tối thành một mặt liền hướng). Các tam giác ấy được nhân bản đỉnh rồi dán uv vào
    MỘT mảng da trơn có tông = mu bàn tay (find_skin_rect); đỉnh gốc phía mu không đổi. Trả dict cùng khuôn với build_hand, hoặc
    None nếu không có gì sửa. Bằng chứng chọn mặt: ảnh không đèn `render_palm_sel.py` (Temp) — XANH = tam giác được chọn."""
    hid = R.joints.index(side + 'Hand')
    isH = ((R.J0 == hid) & (R.W0 > 0.5)).any(1)
    Wj = np.array(R.joint(side + 'Hand'), float)
    ax = unit(Wj - np.array(R.joint(side + 'ForeArm'), float))
    cen = R.V0[R.T0].mean(1)
    r = cen - Wj
    s = r @ ax
    rad = np.linalg.norm(r - np.outer(s, ax), axis=1)
    zone = (rad < 7.5) & (s > 0.0) & (s < 24.0) & isH[R.T0].any(1)
    idx = np.where(zone)[0]
    if len(idx) < 20:
        raise SystemExit('PALM %s: không tìm thấy đủ tam giác tay (%d) — hủy, không đoán' % (side, len(idx)))
    # MÀU texel theo uv TỪNG GÓC của tam giác. Phải dùng uv góc: uv «đại diện» của đỉnh là góc đầu tiên xuất hiện → ở mép tay
    # (đỉnh dùng chung giữa lòng và mu, hai đảo uv) tam giác lòng nhận nhầm uv của mu → đo ra «lòng không tối» và cụm tối
    # lại rơi vào các vệt sẫm trên MU (đã mắc 26-11: bản sửa tô hồng cả mặt mu, lòng vẫn đen).
    Uc = R.UVc0[idx]
    colt = np.stack([R.tex_at(Uc[:, c, :]) for c in range(3)]).mean(0)
    v = colt.max(1) / 255.0
    nrm = unit(tri_norm(R.V0, R.T0[idx]))
    # MẶT SẪM = MỘT ĐẢO UV: xuất phát từ tam giác sẫm nhất của vùng tay rồi lan qua các GÓC chung trong không gian uv (trong vùng).
    # Chọn theo đảo chứ không theo ngưỡng độ sáng: một mặt tay được sơn trên một đảo, trong đảo có vệt sáng (khớp, gradient) nên
    # ngưỡng độ sáng chỉ vớt được một phần → bản sửa thành mảng vá răng cưa (đã mắc lần 3, 26-11).
    kU = np.floor(Uc[:, :, 0] * 65536.0 + 0.5).astype(np.int64)
    kV = np.floor(Uc[:, :, 1] * 65536.0 + 0.5).astype(np.int64)
    at = {}
    for t_, i_ in enumerate(idx):
        for c_ in range(3):
            at.setdefault((int(kU[t_, c_]), int(kV[t_, c_])), []).append(t_)
    dark = np.zeros(len(idx), bool)
    st = [int(np.argmin(v))]
    dark[st[0]] = True
    while st:
        t_ = st.pop()
        for c_ in range(3):
            for o in at[(int(kU[t_, c_]), int(kV[t_, c_]))]:
                if not dark[o]:
                    dark[o] = True
                    st.append(o)
    bright = ~dark
    pdir = unit(nrm[dark].sum(0))
    nb = unit(nrm[bright].sum(0)) if bright.any() else pdir
    b_dark = float(v[dark].mean())
    b_bright = float(v[bright].mean()) if bright.any() else 1.0
    ratio = b_dark / max(b_bright, 1e-9)
    oppose = float(pdir @ nb) if bright.any() else 0.0
    coherence = float(np.linalg.norm(nrm[dark].mean(0)))
    palm = dark                                               # cả đảo trong vùng tay: mặt tay + đáy khe ngón nếu cùng đảo
    share = float(palm.mean())
    info = dict(side=side, palm_fix=True, palm_tris=int(palm.sum()), dark_ratio=round(ratio, 3), dark_v=round(b_dark, 3), bright_v=round(b_bright, 3),
                wrist=Wj.round(3).tolist(), axis=ax.round(4).tolist(), cut_s=0.0, target=round(float(s[zone].max()), 2),
                palm=pdir.round(4).tolist(), thumb=unit(np.array([0.0, -1.0, 0.0]) - (np.array([0.0, -1.0, 0.0]) @ ax) * ax).round(4).tolist())
    if share > 0.6 or share < 0.03 or ratio > 0.92 or oppose > -0.2 or coherence < 0.3:
        log('PALM %s: không nhận ra «mặt tay sẫm hơn mặt kia» rõ ràng (đảo uv sẫm nhất chiếm %.0f %% vùng tay · độ sáng %.2f so với %.2f · hai phía đối nhau %.2f · liền hướng %.2f) — không sửa' % (
            side, share * 100, b_dark, b_bright, oppose, coherence))
        return None
    tone = np.median(colt[bright], axis=0)
    rect, col = find_skin_rect(R.tex, tone, test=getattr(R, 'skin_test', None))
    if rect is None:
        raise SystemExit('PALM %s: atlas không có mảng da trơn đúng tông mu bàn tay — hủy, không đoán' % side)
    tris = R.T0[idx[palm]]
    uvs = np.unique(tris)
    mapv = np.full(R.N0, -1, np.int64)
    mapv[uvs] = np.arange(len(uvs))
    P = R.V0[uvs]
    t2 = unit(np.cross(ax, pdir))
    a_, b_ = P @ ax, P @ t2
    U = rect[0] + (rect[2] - rect[0]) * (0.08 + 0.84 * (a_ - a_.min()) / max(a_.max() - a_.min(), 1e-9))
    Vv = rect[1] + (rect[3] - rect[1]) * (0.08 + 0.84 * (b_ - b_.min()) / max(b_.max() - b_.min(), 1e-9))
    oldT = np.zeros(len(R.T0), bool)
    oldT[idx[palm]] = True
    info.update(palm_verts=int(len(uvs)), tone=np.round(tone, 0).tolist(), rect=[round(float(x), 4) for x in rect], rect_color=np.round(col, 0).tolist())
    log('PALM %s: %d / %d tam giác tay thuộc đảo uv MẶT SẪM (độ sáng %.2f so với %.2f của mặt kia) → dán uv cả đảo vào mảng da trơn tông mặt kia %s (mảng màu %s)' % (
        side, int(palm.sum()), len(idx), b_dark, b_bright, np.round(tone, 0).tolist(), np.round(col, 0).tolist()))
    return dict(V=P.copy(), UV=np.stack([U, Vv], 1), J=R.J0[uvs].copy(), W=R.W0[uvs].copy(), N=R.Nrm0[uvs].copy(), T=mapv[tris].astype(np.int64), oldT=oldT,
                fixedT=np.zeros((0, 3), np.int64), move=(np.zeros(0, np.int64), np.zeros((0, 3))), info=info)


# ------------------------------------------------------------------ phản xạ bàn tay đẹp sang bên hỏng


def _rot_axis(axis, ang):
    """Ma trận quay góc `ang` (rad) quanh trục đơn vị (Rodrigues)."""
    k = unit(np.asarray(axis, float))
    K = np.array([[0.0, -k[2], k[1]], [k[2], 0.0, -k[0]], [-k[1], k[0], 0.0]])
    return np.eye(3) + math.sin(ang) * K + (1.0 - math.cos(ang)) * (K @ K)


def _boundary_cycles(tris):
    """Cạnh chỉ thuộc MỘT tam giác trong tập → các chu trình có hướng (chiều quấn của tam giác sở hữu). Trả list các list đỉnh."""
    E, D = {}, {}
    for a, b, c in np.asarray(tris, np.int64).reshape(-1, 3).tolist():
        for u, v in ((a, b), (b, c), (c, a)):
            k = (u, v) if u < v else (v, u)
            E[k] = E.get(k, 0) + 1
            D.setdefault(k, (u, v))
    nxt = {}
    for k, n in E.items():
        if n == 1:
            u, v = D[k]
            nxt.setdefault(u, v)
    out, used = [], set()
    for st in list(nxt.keys()):
        if st in used or st not in nxt:
            continue
        seq, cur = [st], nxt[st]
        used.add(st)
        while cur != st and cur not in used and cur in nxt:
            seq.append(cur)
            used.add(cur)
            cur = nxt[cur]
        if cur == st and len(seq) >= 3:
            out.append(seq)
    return out


def _zip_loops(A, B, PA, PB, centre, axis):
    """Khâu hai vòng KÍN A (toạ độ PA) và B (PB) quay quanh cùng một trục: sắp xếp mỗi vòng theo góc quanh trục (cùng gốc góc),
    chọn pha khởi đầu khớp nhau rồi «dán zip» theo góc — mọi đỉnh của cả hai vòng đều được dùng → không chữ T, không đỉnh thừa.
    Trả các tam giác (a_i, a_{i+1}, b_j) / (a_i, b_{j+1}, b_j) theo chỉ số nguyên của A, B."""
    two = 2.0 * math.pi
    t1 = np.array([0.0, 0.0, 1.0]) if abs(axis[2]) < 0.9 else np.array([0.0, -1.0, 0.0])
    t1 = unit(t1 - (t1 @ axis) * axis)
    t2 = np.cross(axis, t1)

    def order(loop, P):
        ang = np.array([math.atan2(float((P[v] - centre) @ t2), float((P[v] - centre) @ t1)) % two for v in loop])
        o = np.argsort(ang, kind='stable')
        return [loop[i] for i in o], ang[o]
    sA, aA = order(A, PA)
    sB, aB = order(B, PB)
    nA, nB = len(sA), len(sB)
    sb = (aB - aB[0]) % two                                  # B bắt đầu tại góc 0
    best, bestCost = 0, 1e18
    for ph in range(nA):                                    # A bắt đầu tại đỉnh ph: tổng khoảng cách góc tới B nhỏ nhất
        sa = (aA - aA[ph]) % two
        cost = float(np.abs(sa[:, None] - sb[None, :]).min(1).sum()) + float(np.abs(sa[:, None] - sb[None, :]).min(0).sum())
        if cost < bestCost:
            bestCost, best = cost, ph
    aA = (aA - aA[best]) % two
    o = np.argsort(aA, kind='stable')
    sA = [sA[i] for i in o]
    aA = aA[o]
    angA = np.concatenate([aA, [aA[0] + two]])
    angB = np.concatenate([sb, [sb[0] + two]])
    tri, i, j = [], 0, 0
    while i < nA or j < nB:
        na = angA[i + 1] if i < nA else 1e18
        nb = angB[j + 1] if j < nB else 1e18
        if na <= nb:
            tri.append((sA[i % nA], sA[(i + 1) % nA], sB[j % nB]))
            i += 1
        else:
            tri.append((sA[i % nA], sB[(j + 1) % nB], sB[j % nB]))
            j += 1
    return tri


def _plane_cut(V, T0, UV, J, W, N, s, sc, tri_mask, keep_proximal):
    """Cắt các tam giác `tri_mask` bằng mặt phẳng s = sc (`s` = toạ độ đỉnh theo trục cổ tay, dương về phía ngón).
    Giữ phần proximal (s ≤ sc) nếu `keep_proximal`, ngược lại giữ phần distal. Tam giác bị cắt xuyên được xén: đỉnh giao =
    nội suy vị trí / uv / trọng số / pháp tuyến hai đầu. Trả:
      tris — các tam giác phần giữ, mã đỉnh: chỉ số gốc (≥ 0) hoặc −1 − k (đỉnh giao mới thứ k),
      nv   — list (P, uv, joints(4), weights(4), normal) của các đỉnh giao mới,
      segs — list cặp mã đỉnh giao trên mỗi tam giác bị cắt (ghép thành vòng cắt)."""
    cutv, nv, segs, out = {}, [], [], []

    def mixw(a_, b_, t):
        acc = {}
        for x, k in ((a_, 1.0 - t), (b_, t)):
            for jx, wx in zip(J[x].tolist(), W[x].tolist()):
                acc[jx] = acc.get(jx, 0.0) + k * wx
        top = sorted(acc.items(), key=lambda kv: -kv[1])[:4]
        ws = np.array([x[1] for x in top] + [0.0] * (4 - len(top)))
        return np.array([x[0] for x in top] + [0] * (4 - len(top)), np.int64), ws / max(ws.sum(), 1e-9)

    def cut(a_, b_):
        key = (a_, b_) if a_ < b_ else (b_, a_)
        i = cutv.get(key)
        if i is None:
            t = float((sc - s[a_]) / (s[b_] - s[a_]))
            j_, w_ = mixw(a_, b_, t)
            i = -1 - len(nv)
            nv.append((V[a_] + t * (V[b_] - V[a_]), UV[a_] + t * (UV[b_] - UV[a_]), j_, w_, unit((1.0 - t) * N[a_] + t * N[b_])))
            cutv[key] = i
        return i

    for t3 in np.where(tri_mask)[0]:
        ids = [int(x) for x in T0[t3]]
        kp = [bool(v) for v in ((s[ids] <= sc) == keep_proximal)]      # True = đỉnh thuộc phần giữ
        k = sum(kp)
        if k == 3:
            out.append(tuple(ids))
            continue
        if k == 0:
            continue
        poly = []
        for i in range(3):
            if kp[i]:
                poly.append(ids[i])
            if kp[i] != kp[(i + 1) % 3]:
                poly.append(cut(ids[i], ids[(i + 1) % 3]))
        if len(poly) == 3:
            out.append(tuple(poly))
        else:
            out.append((poly[0], poly[1], poly[2]))
            out.append((poly[0], poly[2], poly[3]))
        segs.append(tuple(p for p in poly if p < 0))
    return out, nv, segs


def _ring(segs, posOf, weld=0.02, close_gap=0.40):
    """Vòng cắt từ các đoạn cắt. (1) HÀN điểm trùng VỊ TRÍ theo NGƯỠNG khoảng cách (không làm tròn toạ độ: hai điểm cách nhau
    1e-9 vẫn rơi hai ô khác nhau) — lưới Meshy tách đỉnh theo từng đảo uv nên một giao điểm có nhiều bản sao; (2) KHÉP KHE: các
    đầu mút hở (bậc ≠ 2) cách nhau ≤ close_gap cm được gộp làm một (lưới gốc có khe nứt milimet ở cổ tay — hở còn lại chìm dưới
    tay áo). Trả (list mã đỉnh đại diện của thành phần lớn nhất, số điểm bậc khác 2, số điểm, tỉ lệ phủ). Thứ tự không quan trọng:
    _zip_loops tự sắp theo góc."""
    codes, P = [], []
    for a, b in segs:
        for c in (a, b):
            if c not in codes:
                codes.append(c)
                P.append(np.asarray(posOf(c), float))
    P = np.array(P) if P else np.zeros((0, 3))
    n = len(codes)
    if n == 0:
        return [], 999, 0, 0.0
    parent = list(range(n))

    def f(x):
        while parent[x] != x:
            x = parent[x]
        return x
    for i in range(n):
        for j in range(i + 1, n):
            if np.linalg.norm(P[i] - P[j]) < weld:
                parent[f(i)] = f(j)
    edges = []
    for a, b in segs:
        edges.append((codes.index(a), codes.index(b)))
    for _round in range(6):
        deg = {}
        for i, j in edges:
            gi, gj = f(i), f(j)
            if gi != gj:
                deg[gi] = deg.get(gi, 0) + 1
                deg[gj] = deg.get(gj, 0) + 1
        opens = [g for g in deg if deg[g] != 2]
        merged = False
        for x in range(len(opens)):
            for y in range(x + 1, len(opens)):
                px = P[[i for i in range(n) if f(i) == opens[x]][0]]
                py = P[[i for i in range(n) if f(i) == opens[y]][0]]
                if np.linalg.norm(px - py) <= close_gap:
                    parent[f([i for i in range(n) if f(i) == opens[x]][0])] = f([i for i in range(n) if f(i) == opens[y]][0])
                    merged = True
                    break
            if merged:
                break
        if not merged:
            break
    groups = {}
    for i in range(n):
        groups.setdefault(f(i), []).append(i)
    adj = {g: set() for g in groups}
    for i, j in edges:
        gi, gj = f(i), f(j)
        if gi != gj:
            adj[gi].add(gj)
            adj[gj].add(gi)
    best, seen = None, set()
    for st in adj:
        if st in seen:
            continue
        comp, stack = [], [st]
        seen.add(st)
        while stack:
            v = stack.pop()
            comp.append(v)
            for w in adj[v]:
                if w not in seen:
                    seen.add(w)
                    stack.append(w)
        if best is None or len(comp) > len(best):
            best = comp
    bad = sum(1 for v in best if len(adj[v]) != 2)
    rep = [codes[groups[g][0]] for g in best]
    return rep, bad, len(best), len(best) / float(len(adj))


def mirror_hand(R, src='Left', dst='Right', log=print):
    """Thay bàn tay HỎNG một bên bằng PHẢN XẠ bàn tay ĐẸP bên kia (master: tay trái 5 ngón tách rõ, tay phải ngón dính + ngắn
    6 cm) — cân hai tay ở mức LƯỚI, KHÔNG đổi xương. Mọi đỉnh mới gắn xương bên đích theo TÊN (Left* → Right*), uv giữ của tay nguồn.
    Cách làm: (1) cả hai tay DA cắt bằng MỘT mặt phẳng vuông góc trục tay, cùng khoảng cách tới khớp cổ tay (tự chọn cao độ để
    vòng cắt kín ở cả hai bên) — tay áo không bị đụng; (2) bên đích giữ phần proximal (cẳng tay), bên nguồn giữ phần distal
    (bàn tay đẹp) → phản xạ x → −x → xoay + dời cho khớp cổ tay & trục cẳng tay bên đích (hai vòng cắt nằm chung mặt phẳng);
    (3) hai vòng cắt khâu bằng zip theo góc (`_zip_loops`) → không chữ T."""
    hid_s, hid_d = R.joints.index(src + 'Hand'), R.joints.index(dst + 'Hand')
    isHs, isHd = ((R.J0 == hid_s) & (R.W0 > 0.5)).any(1), ((R.J0 == hid_d) & (R.W0 > 0.5)).any(1)
    Ws, Wd = np.array(R.joint(src + 'Hand'), float), np.array(R.joint(dst + 'Hand'), float)
    a_s, a_d = unit(Ws - np.array(R.joint(src + 'ForeArm'), float)), unit(Wd - np.array(R.joint(dst + 'ForeArm'), float))
    colv = R.tex_at(R.UVv0)
    colt = colv[R.T0].mean(1)                                   # màu trung bình từng tam giác
    _h, _sk = isHs | isHd, is_skin(colv)
    tone = np.median(colv[_h & _sk], axis=0) if int((_h & _sk).sum()) >= 10 else np.median(colv[_h], axis=0)
    dist_t = np.abs(colt - tone).max(1)
    cen = R.V0[R.T0].mean(1)

    def near(W, ax_):
        r = cen - W
        s_ = r @ ax_
        return s_, np.linalg.norm(r - np.outer(s_, ax_), axis=1)
    s_s, rad_s = near(Ws, a_s)
    s_d, rad_d = near(Wd, a_d)
    mask_s = (rad_s < 8.0) & (s_s > -14.0) & (s_s < 30.0) & (dist_t <= 48.0)     # tay nguồn: chỉ DA (móng / vệt sáng vẫn đạt)
    mask_d = (rad_d < 8.0) & (s_d > -14.0) & (s_d < 30.0) & (dist_t <= 75.0)     # tay đích: DA kể cả phần tối → xoá sạch tay hỏng
    # phản xạ + dựng thẳng trục: quay nhỏ nhất đưa trục cẳng tay nguồn (đã phản xạ) trùng trục đích
    Mx = np.diag([-1.0, 1.0, 1.0])
    am = Mx @ a_s
    axv, sn, cs = np.cross(am, a_d), float(np.linalg.norm(np.cross(am, a_d))), float(am @ a_d)
    if sn > 1e-9:
        Rr = _rot_axis(axv / sn, math.atan2(sn, cs))
    elif cs < 0:
        Rr = _rot_axis(unit(np.cross(am, np.array([0.0, 0.0, 1.0]) if abs(am[2]) < 0.9 else np.array([0.0, 1.0, 0.0]))), math.pi)
    else:
        Rr = np.eye(3)
    Wm = Mx @ Ws

    def T(P):
        return ((P @ Mx.T) - Wm) @ Rr.T + Wd
    lut = np.array([(R.joints.index(dst + nm[len(src):]) if nm.startswith(src) and (dst + nm[len(src):]) in R.joints else i) for i, nm in enumerate(R.joints)], np.int64)
    vs, vd = (R.V0 - Ws) @ a_s, (R.V0 - Wd) @ a_d
    best = None
    for sc in (-1.0, -0.5, 0.0, 0.5, 1.0, -1.5, 1.5, -2.0, 2.0, -2.5, 2.5, -3.0, 3.0, -3.5, -4.0, -4.5, -5.0):     # ưu tiên sát khớp cổ tay
        tris_d, nv_d, segs_d = _plane_cut(R.V0, R.T0, R.UVv0, R.J0, R.W0, R.Nrm0, vd, sc, mask_d, True)
        tris_s, nv_s, segs_s = _plane_cut(R.V0, R.T0, R.UVv0, R.J0, R.W0, R.Nrm0, vs, sc, mask_s, False)
        ring_d = _ring(segs_d, (lambda c: nv_d[-c - 1][0])) if segs_d else ([], 999, 0, 0.0)
        ring_s = _ring(segs_s, (lambda c: nv_s[-c - 1][0])) if segs_s else ([], 999, 0, 0.0)
        # điểm tốt nhất: ít điểm hỏng nhất; vòng phải ≥ 8 điểm và phủ ≥ 80 % mọi điểm cắt ở cả hai bên (nếu không: phạt lớn)
        score = ring_d[1] + ring_s[1] + (0 if (ring_d[2] >= 10 and ring_s[2] >= 10 and ring_d[3] >= 0.9 and ring_s[3] >= 0.9) else 1000)
        if best is None or score < best[0]:
            best = (score, sc, tris_d, nv_d, ring_d[0], tris_s, nv_s, ring_s[0])
        if score == 0:
            break
    if best is None or best[0] >= 1000:
        raise SystemExit('MIRROR tay %s: không có cao độ cắt nào tạo được vòng cắt ở cả hai tay (nguồn %d · đích %d tam giác da) — hủy, không đoán'
                         % (dst, int(mask_s.sum()), int(mask_d.sum())))
    chosen = best[1:]
    if best[0] > 0:
        log('MIRROR lưu ý: vòng cắt chưa kín hoàn toàn (%d điểm hỏng) — khe hở milimet ở cổ tay, chìm dưới tay áo' % best[0])
    sc, tris_d, nv_d, loop_d, tris_s, nv_s, loop_s = chosen
    V, UV, J, W, N = [], [], [], [], []

    def add(p, uv, j, w, n, mirror):
        V.append(np.asarray(T(p) if mirror else p, float))
        UV.append(np.asarray(uv, float))
        J.append(lut[np.asarray(j, np.int64)] if mirror else np.asarray(j, np.int64))
        W.append(np.asarray(w, float))
        N.append(unit((Rr @ (Mx @ np.asarray(n, float))) if mirror else np.asarray(n, float)))
        return len(V) - 1
    idx_s, cut_s, cut_d = {}, {}, {}
    for t in tris_s:
        for c in t:
            if c >= 0 and c not in idx_s:
                idx_s[c] = add(R.V0[c], R.UVv0[c], R.J0[c], R.W0[c], R.Nrm0[c], True)
    for k, (p, uv, j, w, n) in enumerate(nv_s):
        cut_s[-1 - k] = add(p, uv, j, w, n, True)
    for k, (p, uv, j, w, n) in enumerate(nv_d):
        cut_d[-1 - k] = add(p, uv, j, w, n, False)
    Pall = np.array(V)
    tri_new = [[idx_s[c] if c >= 0 else cut_s[c] for c in t[::-1]] for t in tris_s]      # phản xạ → đảo chiều quấn (pháp tuyến vẫn hướng ra)
    loopS, loopD = [cut_s[c] for c in loop_s], [cut_d[c] for c in loop_d]
    # CĂN TÂM VÒNG CẮT: khớp cổ tay không nằm đúng trục ống da — dời cả bàn tay phản xạ cho tâm vòng cắt nguồn trùng tâm vòng cắt đích
    delta = Pall[loopD].mean(0) - Pall[loopS].mean(0)
    delta = delta - (delta @ a_d) * a_d                                   # chỉ dời trong mặt cắt (không kéo dọc trục)
    n_mir = len(idx_s) + len(cut_s)
    for i in range(n_mir):
        V[i] = V[i] + delta
    Pall = np.array(V)
    triB = _zip_loops(loopD, loopS, {i: Pall[i] for i in loopD}, {i: Pall[i] for i in loopS}, Wd + a_d * sc, a_d)
    triB = [list(map(int, t)) for t in np.asarray(orient(np.array(triB, np.int64), Pall, np.array([Wd + a_d * sc])), np.int64)]
    fixedT = np.array([[c if c >= 0 else -1 - cut_d[c] for c in t] for t in tris_d], np.int64).reshape(-1, 3)
    oldT = np.zeros(len(R.T0), bool)
    oldT[mask_d] = True
    stray = (rad_d < 9.0) & (s_d > sc + 0.5) & (s_d < 30.0) & (dist_t <= 110.0) & ~mask_d        # mảnh da lạc (rất tối / ngoài ngưỡng) phía ngoài mặt cắt
    oldT[stray] = True
    ss = (Pall[:len(idx_s) + len(cut_s)] - Wd) @ a_d
    info = dict(side=dst, mirror_of=src, removed_tris=int(mask_d.sum()), mirror_verts=int(len(idx_s) + len(cut_s)), mirror_tris=int(len(tris_s)),
                wrist=Wd.round(3).tolist(), axis=a_d.round(4).tolist(), cut_s=float(sc), target=round(float(ss.max()), 2),
                loop_src=len(loopS), loop_dst=len(loopD), bridge_tris=int(len(triB)), tone=np.round(tone, 0).tolist(), align_shift_cm=round(float(np.linalg.norm(delta)), 2), stray_tris=int(stray.sum()),
                palm=unit(Rr @ (Mx @ np.array([0.0, 0.0, -1.0]))).round(4).tolist(), thumb=unit(np.array([0.0, -1.0, 0.0]) - (np.array([0.0, -1.0, 0.0]) @ a_d) * a_d).round(4).tolist())
    log('MIRROR tay %s ← %s: cắt da tại %+.1f cm từ khớp cổ tay · bên đích bỏ %d tam giác (giữ %d tam giác cẳng tay) · phản xạ %d đỉnh / %d tam giác tay đẹp (%.1f cm theo trục tay) · vòng cắt nguồn %d · đích %d đỉnh · khâu %d tam giác · căn tâm dời %.2f cm · xoá thêm %d tam giác da lạc · tông da %s' % (
        dst, src, sc, int(mask_d.sum()), int(len(tris_d)), int(len(idx_s) + len(cut_s)), int(len(tris_s)), float(ss.max()), len(loopS), len(loopD), len(triB), float(np.linalg.norm(delta)), int(stray.sum()), np.round(tone, 0).tolist()))
    return dict(V=np.array(V), UV=np.array(UV), J=np.array(J, np.int64), W=np.array(W), N=np.array(N), T=np.array(tri_new + triB, np.int64), oldT=oldT, fixedT=fixedT,
                move=(np.zeros(0, np.int64), np.zeros((0, 3))), info=info)


def build_hand(R, side, rect, seed, hl, log=print, s_keep=None):
    """Trả dict: V (cm) · UV (glTF) · J, W (4 ảnh hưởng) · N (pháp tuyến cố định hoặc NaN) · T (tam giác mới) ·
    oldT (mặt nạ tam giác cũ cần xoá) · fixedT (tam giác cắt / bịt: đỉnh gốc + đỉnh mới mã hoá âm) · move (đỉnh gốc
    được dời: thu gọn đế) · info."""
    A = Adder()
    hid, fid = R.joints.index(side + 'Hand'), R.joints.index(side + 'ForeArm')
    isH = ((R.J0 == hid) & (R.W0 > 0.5)).any(1)
    oldV = np.unique(R.T0[isH[R.T0].sum(1) >= 2])
    Wj, Ej = R.joint(side + 'Hand'), R.joint(side + 'ForeArm')
    af = unit(Wj - Ej)
    # trục bàn tay cũ (PCA) — bàn tay cũ hơi gập về phía trong, kéo trục mới theo 45 %
    Q = R.V0[oldV] - R.V0[oldV].mean(0)
    ev, evec = np.linalg.eigh(Q.T @ Q)
    aold = evec[:, -1]
    if aold @ af < 0:
        aold = -aold
    ah = unit(af + 0.45 * (aold - af))
    fwd = np.array([0.0, -1.0, 0.0])
    th = unit(fwd - (fwd @ ah) * ah)
    rel = R.V0[oldV] - Wj
    t = rel @ ah
    prox = rel[(t > 0.6) & (t < 6.0)]
    pt = prox @ th
    e_plus, e_minus = (float(pt.max()) if len(pt) else 0.0), (float(-pt.min()) if len(pt) else 0.0)
    asym = (max(e_plus, e_minus) + 1e-6) / (min(e_plus, e_minus) + 1e-6)
    if e_minus > e_plus:
        th = -th
    npalm = unit(np.cross(ah, th)) if side == 'Left' else unit(np.cross(th, ah))
    guess = np.array([-0.7 if side == 'Left' else 0.7, 0.0, -0.7])
    guess = unit(guess - (guess @ ah) * ah)
    agree = float(npalm @ guess)
    if asym < 1.25 or agree < 0:                  # lưới cũ không nói rõ phía ngón cái → theo thế nghỉ tay thả
        npalm = guess
        th = unit(np.cross(npalm, ah)) if side == 'Left' else unit(np.cross(ah, npalm))
    nb = -npalm
    tipd = rel[int(np.argmax(t))]
    log('TAY %s: bàn tay cũ %d tam giác · cổ tay %s · trục cẳng tay %s · trục tay cũ %s · trục mới %s' % (
        side, int((isH[R.T0].sum(1) >= 2).sum()), np.round(Wj, 2).tolist(), np.round(af, 3).tolist(), np.round(aold, 3).tolist(), np.round(ah, 3).tolist()))
    log('     ngón cái %s · lòng bàn tay %s · lưới cũ: độ lệch về phía ngón cái %.2f, cùng phía với đoán «lòng bàn tay quay vào trong» %.2f · chỏm ngón cũ cách cổ tay %.1f cm' % (
        np.round(th, 3).tolist(), np.round(npalm, 3).tolist(), asym, agree, float(np.linalg.norm(tipd))))

    def jw(s, ref=None):
        if ref is not None:
            return R.J0[ref], R.W0[ref]
        wh = float(smoothstep(-4.0, 4.0, s))
        return np.array([hid, fid, 0, 0], np.int64), np.array([wh, 1.0 - wh, 0.0, 0.0])

    def mixw(a, b, tt):
        acc = {}
        for x, k in ((a, 1.0 - tt), (b, tt)):
            for jx, wx in zip(R.J0[x].tolist(), R.W0[x].tolist()):
                acc[jx] = acc.get(jx, 0.0) + k * wx
        top = sorted(acc.items(), key=lambda kv: -kv[1])[:4]
        ws = np.array([x[1] for x in top] + [0.0] * (4 - len(top)))
        return np.array([x[0] for x in top] + [0] * (4 - len(top)), np.int64), ws / max(ws.sum(), 1e-9)

    u0, v0, u1, v1 = rect

    def muv(a, b):
        return np.array([u0 + (u1 - u0) * a, v0 + (v1 - v0) * b])

    # ---- 1) THU GỌN đế bàn tay cũ (0 → 3,6 cm: kéo về phía trục, tối đa 34 %) — mép tay áo (t ≤ 0) không đổi
    s_all = (R.V0 - Wj) @ ah
    VW = R.V0.copy()
    baseV = np.where(isH & (s_all > 0.0) & (s_all < 4.8))[0]
    move_idx, move_pos = np.zeros(0, np.int64), np.zeros((0, 3))
    if len(baseV) >= 12:
        Pb, tb = R.V0[baseV], s_all[baseV]
        Xb = np.stack([np.ones_like(tb), tb, tb * tb], axis=1)
        cf, *_ = np.linalg.lstsq(Xb, Pb, rcond=None)          # tâm đế theo cao độ (bậc 2)
        cb = Xb @ cf
        move_pos = cb + (Pb - cb) * (1.0 - 0.34 * smoothstep(0.2, 3.6, tb))[:, None]
        move_idx = baseV
        VW[baseV] = move_pos
    # ---- 2) tự chọn cao độ cắt phẳng: vòng cắt phải KÍN (mọi giao điểm đúng 2 đoạn)
    tri_sel = isH[R.T0].any(1)

    def cut_segments(sk):
        sg, pts = [], []
        for t3 in np.where(tri_sel)[0]:
            cyc = [int(x) for x in R.T0[t3]]
            p_ = []
            for k in range(3):
                u_, v_ = cyc[k], cyc[(k + 1) % 3]
                if (s_all[u_] <= sk) != (s_all[v_] <= sk):
                    tt = (sk - s_all[u_]) / (s_all[v_] - s_all[u_])
                    p_.append(len(pts)); pts.append(VW[u_] + tt * (VW[v_] - VW[u_]))
            if len(p_) == 2:
                sg.append(p_)
        closed = False
        if len(sg) >= 8:
            wq = weld(np.array(pts), 1e-3)
            deg = {}
            for x, y in sg:
                deg[int(wq[x])] = deg.get(int(wq[x]), 0) + 1; deg[int(wq[y])] = deg.get(int(wq[y]), 0) + 1
            closed = all(v == 2 for v in deg.values())
        return closed, len(sg)
    if s_keep is None:
        for sk in np.arange(3.0, 5.76, 0.25):
            ok, nsg = cut_segments(float(sk))
            if ok:
                s_keep = float(sk)
                break
        if s_keep is None:
            s_keep = 4.0
    # ---- 3) cắt phẳng qua đế tại s = s_keep (đỉnh trên đường cắt = nội suy vị trí đã thu gọn / UV / trọng số / pháp tuyến)
    d = s_all - s_keep
    dd = d[R.T0]
    cross = tri_sel & ~(dd > 0).all(1) & ~(dd <= 0).all(1)
    distal = tri_sel & (dd > 0).all(1)
    oldT = distal | cross
    cv = {}

    def cutv(a, b):
        key = (a, b) if a < b else (b, a)
        i = cv.get(key)
        if i is None:
            tt = d[a] / (d[a] - d[b])
            p = VW[a] + tt * (VW[b] - VW[a])
            n = unit((1.0 - tt) * R.Nrm0[a] + tt * R.Nrm0[b])
            rv_ = p - (Wj + ah * s_keep)
            ang_ = math.atan2(float(rv_ @ nb), float(rv_ @ th)) % (2 * math.pi)
            i = A.v(p, muv(0.06 + 0.40 * ang_ / (2 * math.pi), 0.12 + 0.74 * min(1.0, max(0.0, s_keep / hl))), mixw(a, b, tt), n)
            cv[key] = i
        return i

    clipT, segs = [], []
    # đế giữ lại (từ mép tay áo tới mặt cắt): mỗi đỉnh gốc có một bản sao MỚI cùng vị trí (đã thu gọn), UV trụ cùng công
    # thức với loft → màu da liền từ cổ tay tới ngón (bỏ «vòng đeo» sẫm của texture bàn tay cũ). Mã tạm: −(100000 + i).
    cen_s = s_all[R.T0].mean(1)
    baseT = (~oldT) & isH[R.T0].all(1) & (cen_s < s_keep - 0.15) & (cen_s > -0.2)
    RV = dict(P=[], UV=[], J=[], W=[], N=[])
    reuv = {}

    def reuv_v(v_):
        i = reuv.get(int(v_))
        if i is None:
            rv_ = VW[v_] - (Wj + ah * s_all[v_])
            ang_ = math.atan2(float(rv_ @ nb), float(rv_ @ th)) % (2 * math.pi)
            i = len(RV['P'])
            RV['P'].append(VW[v_].copy())
            RV['UV'].append(muv(0.06 + 0.40 * ang_ / (2 * math.pi), 0.12 + 0.74 * min(1.0, max(0.0, float(s_all[v_]) / hl))))
            RV['J'].append(R.J0[v_].copy()); RV['W'].append(R.W0[v_].copy()); RV['N'].append(R.Nrm0[v_].copy())
            reuv[int(v_)] = i
        return -(100000 + i)

    for tri in np.where(baseT)[0]:
        clipT.append([reuv_v(v_) for v_ in R.T0[tri]])
        oldT[tri] = True
    for tri in np.where(cross)[0]:
        cyc = [int(x) for x in R.T0[tri]]
        poly = []
        for k in range(3):
            u_, v_ = cyc[k], cyc[(k + 1) % 3]
            if d[u_] <= 0:
                poly.append(reuv_v(u_) if int(u_) in reuv else u_)
            if (d[u_] <= 0) != (d[v_] <= 0):
                poly.append(-(cutv(u_, v_) + 1))
        for k in range(1, len(poly) - 1):
            clipT.append([poly[0], poly[k], poly[k + 1]])
        cs = [x for x in poly if -100000 < x < 0]          # hai ĐỈNH CẮT của tam giác (đỉnh đế mã ≤ −100000)
        if len(cs) == 2:
            segs.append(cs)
    ncut = len(cv)
    empty = dict(V=np.zeros((0, 3)), UV=np.zeros((0, 2)), J=np.zeros((0, 4), np.int64), W=np.zeros((0, 4)), N=np.zeros((0, 3)),
                 T=np.zeros((0, 3), np.int64), oldT=np.zeros(len(R.T0), bool), fixedT=np.zeros((0, 3), np.int64),
                 move=(np.zeros(0, np.int64), np.zeros((0, 3))), info=dict(side=side, error='vòng cắt phẳng không kín (%d đỉnh, %d đoạn)' % (ncut, len(segs))))
    if ncut < 6 or not segs:
        return empty
    Pc = A.parr()[:ncut]
    wc = weld(Pc)
    repc = group_rep(wc, int(wc.max()) + 1, ncut)
    wtoA = {int(wc[i]): int(repc[wc[i]]) for i in range(ncut)}
    adj = {}
    for a_, b_ in segs:
        x, y = int(wc[-(a_ + 1)]), int(wc[-(b_ + 1)])
        adj.setdefault(x, []).append(y); adj.setdefault(y, []).append(x)
    loop = [next(iter(adj))]
    used = set()
    while True:
        cur = loop[-1]
        nx = [x for x in adj.get(cur, []) if (min(cur, x), max(cur, x)) not in used]
        if not nx:
            break
        x = nx[0]
        used.add((min(cur, x), max(cur, x)))
        if x == loop[0]:
            break
        loop.append(x)
    closed = all(len(v) == 2 for v in adj.values()) and len(loop) == len(adj)
    idx = [wtoA[g] for g in loop]
    P0 = A.parr()[idx]
    C0 = P0.mean(0)
    rv = P0 - C0
    ph = np.arctan2(rv @ nb, rv @ th)
    dif = (np.diff(ph) + math.pi) % (2 * math.pi) - math.pi
    if dif.sum() < 0:
        loop.reverse(); idx = [wtoA[g] for g in loop]; P0 = A.parr()[idx]; rv = P0 - C0
        ph = np.arctan2(rv @ nb, rv @ th); dif = (np.diff(ph) + math.pi) % (2 * math.pi) - math.pi
    star = abs(float(dif.sum())) > math.radians(330)
    if not star:
        o = np.argsort(np.arctan2(rv @ nb, rv @ th)); idx = [idx[k] for k in o]
        P0 = A.parr()[idx]; rv = P0 - C0
    ph = np.arctan2(rv @ nb, rv @ th); ph = ph - ph[0]; ph = np.where(ph < 0, ph + 2 * math.pi, ph)
    K = len(idx)
    rt, rn = rv @ th, rv @ nb
    a1 = float(min(3.5, max(2.4, 0.5 * (np.percentile(np.abs(rt), 90) + np.median(np.abs(rt))))))
    b1 = float(min(3.2, max(1.9, 0.5 * (np.percentile(np.abs(rn), 90) + np.median(np.abs(rn))))))
    log('     đế cũ thu gọn %d đỉnh (tối đa %.0f %%) · cắt phẳng s=%.2f: %d đỉnh cắt · vòng %s (%d đỉnh, %s quanh trục) · elip vành 0 %.1f×%.1f cm' % (
        len(move_idx), 100 * float(np.linalg.norm(move_pos - R.V0[move_idx], axis=1).max() / 3.2) if len(move_idx) else 0,
        s_keep, ncut, 'kín' if closed else 'HỞ', K, 'lồi' if star else 'không lồi', a1, b1))
    # mép còn lại (tam giác xoá giáp tam giác không thuộc bàn tay: lót tay áo…) → bịt quạt, chìm trong tay mới
    w0 = weld(R.V0)
    rep0 = group_rep(w0, int(w0.max()) + 1, R.N0)
    kept = R.T0[~oldT]

    def edges(Tm):
        e = np.sort(np.concatenate([w0[Tm[:, [0, 1]]], w0[Tm[:, [1, 2]]], w0[Tm[:, [2, 0]]]]), axis=1)
        return set(map(tuple, e.tolist()))
    cutset = edges(R.T0[distal]) & edges(kept)
    kept_dir = set(map(tuple, np.concatenate([w0[kept[:, [0, 1]]], w0[kept[:, [1, 2]]], w0[kept[:, [2, 0]]]]).tolist()))
    adj0 = {}
    for a_, b_ in cutset:
        adj0.setdefault(a_, []).append(b_); adj0.setdefault(b_, []).append(a_)
    loops, used0 = [], set()
    for e0 in sorted(cutset):
        if e0 in used0:
            continue
        lp = [e0[0], e0[1]]; used0.add(e0)
        while True:
            cur, prv = lp[-1], lp[-2]
            nxt = [x for x in adj0.get(cur, []) if x != prv]
            nxt = [x for x in nxt if tuple(sorted((cur, x))) not in used0] or nxt
            if not nxt:
                break
            x = nxt[0]
            ke = tuple(sorted((cur, x)))
            if ke in used0:
                break
            used0.add(ke); lp.append(x)
        if len(lp) >= 4 and lp[0] == lp[-1]:
            loops.append(lp[:-1])
        elif len(lp) >= 3:
            loops.append(lp)
    for lp in loops:
        _cap_small(A, R, lp, rep0, kept_dir)
    rvA = [A.v(RV['P'][k], RV['UV'][k], (RV['J'][k], RV['W'][k]), RV['N'][k]) for k in range(len(RV['P']))]   # đỉnh đế: sau đỉnh cắt / đỉnh bịt
    clipT = [[(-(rvA[-x - 100000] + 1) if x <= -100000 else x) for x in t_] for t_ in clipT]                 # về mã chuẩn −(1 + i)
    fixedT = np.array(clipT + A.T, np.int64).reshape(-1, 3)
    del A.T[:]

    k19 = hl / 19.0
    Lp = 10.0 * k19
    HL = hl

    def C(s):
        u = float(smoothstep(s_keep, s_keep + 3.0, s))
        return (1.0 - u) * (C0 + ah * (s - s_keep)) + u * (Wj + ah * s)

    def ring(center, wx, wy, thenar=0.0, M=12):
        ids = []
        for k in range(M):
            c, sn = math.cos(2 * math.pi * k / M), math.sin(2 * math.pi * k / M)
            x = math.copysign(abs(c) ** (2.0 / 2.6), c) * wx
            y = math.copysign(abs(sn) ** (2.0 / 2.6), sn) * wy
            x += thenar * max(0.0, c) * max(0.0, -sn) * 2.0        # cơ mô cái: phồng phía ngón cái, về lòng bàn tay
            p = center + th * x + nb * y
            ss = float((p - Wj) @ ah)
            ids.append(A.v(p, muv(0.06 + 0.40 * k / M, 0.12 + 0.74 * min(1.0, max(0.0, ss / HL))), jw(ss)))
        return ids

    def quads(a_, b_, rc):
        tri = []
        for k in range(len(a_)):
            tri.append([a_[k], a_[(k + 1) % len(a_)], b_[k]]); tri.append([a_[(k + 1) % len(a_)], b_[(k + 1) % len(b_)], b_[k]])
        arr = np.array(tri, np.int64)
        P = A.parr()
        cen = (P[arr[:, 0]] + P[arr[:, 1]] + P[arr[:, 2]]) / 3.0
        centers = np.asarray(rc(cen)) if callable(rc) else np.asarray(rc)
        A.T += orient(arr, P, centers).tolist()

    def axis_pt(cen):
        ss = (cen - Wj) @ ah
        u = smoothstep(s_keep, s_keep + 3.0, ss)
        base_ = Wj + ah * ss[:, None]
        off_ = (C0 - Wj - ah * float((C0 - Wj) @ ah))[None, :]
        return base_ + (1.0 - u[:, None]) * off_

    # vành 0 = chính các đỉnh cắt → cầu theo góc lên vành 12, loft về đường ngón
    ring0 = list(idx)
    sm_ = lambda u_: s_keep + u_ * (Lp - s_keep)
    R1 = ring(C(sm_(0.14)), a1 * k19, b1 * k19)
    R1b = ring(C(sm_(0.34)), (a1 + (3.55 - a1) * 0.62) * k19, (b1 + (2.05 - b1) * 0.62) * k19)
    R2 = ring(C(sm_(0.56)), 3.55 * k19, 1.42 * k19, thenar=0.16)
    R3 = ring(C(sm_(0.78)), 3.95 * k19, 1.30 * k19, thenar=0.22)
    R4 = ring(C(Lp), 3.85 * k19, 1.12 * k19)
    R5 = ring(C(Lp + 1.0 * k19), 3.35 * k19, 0.80 * k19)
    capc = C(Lp + 1.55 * k19) + npalm * 0.25
    cap = A.v(capc, muv(0.26, 0.90), jw(Lp + 1.5))
    tri, i, k = [], 0, 0
    while i < K or k < 12:
        an = ph[i + 1] if i + 1 < K else 2 * math.pi
        bn = 2 * math.pi * (k + 1) / 12 if k + 1 < 12 else 2 * math.pi
        if k >= 12 or (i < K and an <= bn):
            tri.append([ring0[i], ring0[(i + 1) % K], R1[k % 12]]); i += 1
        else:
            tri.append([ring0[i % K], R1[(k + 1) % 12], R1[k]]); k += 1
    arr = np.array(tri, np.int64)
    A.T += orient(arr, A.parr(), axis_pt((A.parr()[arr[:, 0]] + A.parr()[arr[:, 1]] + A.parr()[arr[:, 2]]) / 3.0)).tolist()
    for a_, b_ in ((R1, R1b), (R1b, R2), (R2, R3), (R3, R4), (R4, R5)):
        quads(a_, b_, axis_pt)
    tri = np.array([[R5[k], R5[(k + 1) % 12], cap] for k in range(12)], np.int64)
    A.T += orient(tri, A.parr(), np.array([C(Lp + 0.3)])).tolist()

    def tube(centers, lat, pal, radii, flat, uvb, tip, tipuv, smin=None):
        nr = len(centers)
        rings = []
        for ii in range(nr):
            ids = []
            for kk in range(SIDES):
                a = 2 * math.pi * kk / SIDES
                p = centers[ii] + lat[ii] * (radii[ii] * math.cos(a)) + pal[ii] * (radii[ii] * flat * math.sin(a))
                ids.append(A.v(p, muv(uvb[0] + uvb[1] * kk / SIDES, 0.12 + 0.74 * ii / max(1, nr - 1)),
                               jw(smin if smin is not None else float((p - Wj) @ ah))))
            rings.append(ids)
        for ii in range(nr - 1):
            quads(rings[ii], rings[ii + 1], (centers[ii] + centers[ii + 1]) / 2.0)
        ti = A.v(tip, muv(*tipuv), jw(smin if smin is not None else float((tip - Wj) @ ah)))
        tri = np.array([[rings[-1][kk], rings[-1][(kk + 1) % SIDES], ti] for kk in range(SIDES)], np.int64)
        A.T += orient(tri, A.parr(), np.array([centers[-1]])).tolist()
        return float(np.linalg.norm(tip - Wj))

    # ---- 4 ngón: 3 đốt, gập nghỉ (16-34°/đốt theo từng ngón), KHẾP gần song song
    xoff = [2.75, 0.95, -0.85, -2.50]
    dso = [0.45, 0.25, 0.0, -0.75]
    base_len = [[4.05, 2.50, 1.65], [4.55, 2.80, 1.85], [4.30, 2.65, 1.75], [3.15, 1.95, 1.40]]
    radii = [0.80, 0.86, 0.80, 0.64]
    flex = [[16, 22, 10], [20, 28, 12], [22, 30, 13], [26, 34, 14]]
    fan = [0.04, 0.0, -0.025, -0.07]        # rad theo trục ngón cái: ngón gần song song (tay nghỉ không xòe)
    curl = 1.0 + 0.05 * ((seed % 5) - 2)
    reach = []
    for f in range(4):
        f0 = unit(ah + th * fan[f] + npalm * 0.06)
        p0 = unit(npalm - (npalm @ f0) * f0)
        l0 = np.cross(f0, p0)
        mcp = C(Lp + dso[f] * k19) + th * (xoff[f] * k19)
        L = np.array(base_len[f]) * k19
        b1, b2 = math.radians(flex[f][0] * curl), math.radians(flex[f][1] * curl)
        d1 = f0
        p1 = unit(p0 * math.cos(b1) - d1 * math.sin(b1)); d2 = unit(d1 * math.cos(b1) + p0 * math.sin(b1))
        p2 = unit(p1 * math.cos(b2) - d2 * math.sin(b2)); d3 = unit(d2 * math.cos(b2) + p1 * math.sin(b2))
        r0 = radii[f] * k19
        c1 = mcp + d1 * L[0]
        c2 = c1 + d2 * L[1]
        c3 = c2 + d3 * L[2]
        reach.append(tube([mcp - d1 * 0.7, mcp, c1, c2, c2 + d3 * L[2] * 0.80], [l0] * 5, [p0, p0, p1, p2, p2],
                          [r0 * 1.04, r0, r0 * 0.88, r0 * 0.76, r0 * 0.58], 0.86, (0.06 + 0.085 * f, 0.080), c3, (0.085 + 0.085 * f, 0.90)))
    # ---- ngón cái: 2 đốt, đối diện lòng bàn tay
    Rt = C(0.42 * Lp) + th * (2.95 * k19) + npalm * 0.55
    d1 = unit(0.62 * th + 0.30 * npalm + 0.72 * ah)
    p0 = unit(npalm - (npalm @ d1) * d1)
    l0 = np.cross(d1, p0)
    d2 = unit(0.20 * th + 0.44 * npalm + 0.87 * ah)
    c1 = Rt + d1 * 3.3 * k19
    thumb_tip = c1 + d2 * 2.9 * k19
    tube([Rt - d1 * 1.1, Rt, c1, c1 + d2 * 2.9 * k19 * 0.78], [l0] * 4, [p0] * 4,
         [1.02 * k19, 1.00 * k19, 0.80 * k19, 0.62 * k19], 0.88, (0.46, 0.080), thumb_tip, (0.50, 0.90), smin=4.5)
    V = A.parr()
    info = dict(side=side, removed_tris=int(oldT.sum()), removed_verts=int(len(np.unique(R.T0[oldT]))), base_moved=int(len(move_idx)), cut_loop=K, cut_closed=bool(closed), cut_star=bool(star), cut_s=round(float(s_keep), 2),
                loop_ellipse_cm=[round(a1, 2), round(b1, 2)], other_loops=len(loops), fixed_tris=int(len(fixedT)),
                new_tris=len(A.T), new_verts=len(V), wrist=[round(float(x), 3) for x in Wj], axis=[round(float(x), 4) for x in ah],
                thumb=[round(float(x), 4) for x in th], palm=[round(float(x), 4) for x in npalm],
                finger_reach=[round(x, 2) for x in reach], thumb_reach=round(float(np.linalg.norm(thumb_tip - Wj)), 2), target=hl)
    N = np.array([x if x is not None else np.full(3, np.nan) for x in A.N])
    return dict(V=V, UV=np.array(A.UV), J=np.array(A.J, np.int64), W=np.array(A.W), N=N, T=np.array(A.T, np.int64), oldT=oldT, fixedT=fixedT,
                move=(move_idx, move_pos), info=info)
