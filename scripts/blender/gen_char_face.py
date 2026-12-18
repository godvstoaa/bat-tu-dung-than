# -*- coding: utf-8 -*-
"""
gen_char_face.py — MẶT: chia nhỏ vùng mặt, thêm khối (relief), dải mí trên thật, và 12 morph mq_*.
Gọi từ gen_char_repair.py; thao tác trên đối tượng lưới `M` (xem gen_char_repair.py).

Nguyên tắc:
  · UV KHÔNG bị sửa → mắt / mày / môi vẽ và ellipse chớp mắt (characters.js EYES_RAW: tâm c, trục a tới góc ngoài,
    trục b tới mí trên) nằm đúng chỗ cũ; mọi khối mới là DỊCH đỉnh theo pháp tuyến hoặc dải hình học rời có UV tính
    lại từ (c, a, b).
  · Chia nhỏ 2 lượt (toàn mặt, rồi vùng mắt / mũi / môi). Đỉnh giữa nằm trên cạnh của tam giác KHÔNG bị chia («chữ T»)
    lấy TRUNG BÌNH dịch chuyển của hai đầu → mặt không nứt khi dịch (kể cả khi chạy morph).
  · Đỉnh tách dọc đường nối UV đứng cùng chỗ → cùng một nhóm, nhận cùng một phép dịch.
  · Morph mắt (mq_eye_wide, mq_eye_narrow) chỉ dịch đỉnh NGOÀI ellipse mí ×1,2 (r_e ≥ 1,44 theo công thức hq_lid).
"""
import math
import numpy as np
import gen_char_look as gcl
from gen_char_lib import unit, weld, tri_norm, geo_normals, smoothstep, g2, rgb_to_hsv, is_skin, MORPHS, EYES_RAW, group_rep

HEAD_BONES = ('Head', 'head_end', 'headfront')


def head_bones(R):
    """Tên các xương tính là «đầu» của rig: Head, head_end, headfront + mọi xương LÀ CON của Head trong cây node glTF
    (hero_f: đỉnh hàm / cằm gắn Bone_047 / Bone_049 / Bone_051 — không tính vào thì morph cằm rỗng). hero_m: đúng 3 xương cũ."""
    out = set(HEAD_BONES)
    gj = getattr(R, 'gj', None)
    if gj:
        kids = {}
        for i, n in enumerate(gj['nodes']):
            for c in n.get('children', []):
                kids.setdefault(i, []).append(c)
        names = [n.get('name', '') for n in gj['nodes']]
        if 'Head' in names:
            st = [names.index('Head')]
            while st:
                i = st.pop()
                out.add(names[i])
                st += kids.get(i, [])
    return tuple(out)


# Đỉnh biên độ mq_jaw_wide (cm/bên) = 6 % bề rộng mặt hero_m (≈ 12 cm) — ngưỡng «tổng dịch ≤ 6 % bề rộng mặt/trục»
# của facegen-spec §3; bảng 0,012 m/bên cũ trong spec vượt chính ngưỡng đó (đã sửa bảng 26-11 theo quyết định của phiên chính).
JAW_PEAK = 0.72

class Face:
    def __init__(self, R, M, log=print):
        self.R, self.M, self.log = R, M, log
        self.stats = {}
        self.hb = head_bones(R)

    # ------------------------------------------------------------------ mốc
    def headmask(self):
        return np.array([self.R.joints[j] in self.hb for j in self.M.J[:, 0]])

    def setup(self):
        R, M = self.R, self.M
        M.flush()
        V, T = M.V, M.T
        Ng = geo_normals(V, T)
        hm = self.headmask()
        uv = M.UVv
        self.eyes = []
        for e in EYES_RAW.get(R.rig, []):
            c = np.array(e[:2], np.float64)
            # tâm mắt 3D = nội suy trọng tâm trên tam giác UV chứa tâm (lưới thưa: quanh tâm chỉ có 1–2 đỉnh)
            guess = np.median(V[np.argsort(np.hypot(uv[:, 0] - c[0], uv[:, 1] - c[1]))[:3]], axis=0)
            P3, _ = self.uv2xyz(V, T, M.UVc, Ng, np.array([c]), guess, rad=3.0)
            self.eyes.append(dict(c=c, a=np.array(e[2:4], np.float64), b=np.array(e[4:6], np.float64), p=(P3[0] if not np.isnan(P3[0][0]) else guess)))
        if len(self.eyes) < 2:
            raise RuntimeError('không tìm thấy đủ 2 mắt trên lưới (EYES_RAW của %s)' % R.rig)
        self.eyes.sort(key=lambda d: d['p'][0])
        self.eye_mid = np.mean([d['p'] for d in self.eyes], axis=0)
        ez = float(self.eye_mid[2])
        fr = Ng[:, 1] < -0.6
        # mũi = đỉnh TRƯỚC NHẤT ở dải giữa hai mắt và dưới mắt, gần trục giữa; nới dần điều kiện. Bắt buộc nằm TRƯỚC mắt
        # (hero_f: lưới mặt thưa, mặt nạ nghiêng → lần đầu không có ứng viên ở mặt, bắt nhầm một đỉnh ở trong đầu: y = +0,4)
        self.nose, self.nose_src = None, ''
        for frt, xw, zlo, zhi in ((-0.6, 1.3, 7.6, 2.4), (-0.3, 2.2, 8.4, 1.8), (-0.1, 3.0, 9.2, 1.0)):
            hmn = hm & (Ng[:, 1] < frt) & (np.abs(V[:, 0]) < xw) & (V[:, 2] > ez - zlo) & (V[:, 2] < ez - zhi) & (V[:, 1] < self.eye_mid[1] + 3.0)
            if hmn.sum() >= 3:
                k = int(np.argmin(np.where(hmn, V[:, 1], 1e9)))
                if V[k, 1] <= self.eye_mid[1] + 1.5:
                    self.nose, self.nose_src = V[k].copy(), 'lưới'
                    break
        if self.nose is None:
            self.nose, self.nose_src = np.array([0.0, self.eye_mid[1] - 1.0, ez - 4.6]), 'tỉ lệ chuẩn'
        nz = float(self.nose[2])
        self.chin_z, self.hair_z = nz - 5.0, ez + 9.9
        # môi + mày đọc từ texture (màu khác da) để khối khớp với nét vẽ
        col = R.tex_at(uv)
        v = rgb_to_hsv(col / 255.0)[2]
        skin = is_skin(col)
        band = hm & fr & (V[:, 2] > self.chin_z + 0.6) & (V[:, 2] < nz - 0.7) & (np.abs(V[:, 0]) < 4.0)
        ref = np.median(col[band], axis=0) if band.sum() >= 8 else None          # tông da mặt
        lip = band & ~skin & (v > 0.22)                                          # luật gốc (hero_m)
        pale = ref is not None and not bool(is_skin(np.array([ref]))[0])          # da NHẠT không vào ngưỡng is_skin (hero_f…)
        if lip.sum() < 4 and pale:
            lip = band & (np.abs(col - ref).max(1) > 38.0) & (v > 0.22)           # → môi = texel lệch tông da mặt
        if lip.sum() >= 4:
            xs = V[lip, 0]
            self.mouth = np.array([float(np.median(xs)), 0.0, float(np.median(V[lip, 2]))])
            self.mouth_hw = float(np.percentile(np.abs(xs), 60 if pale else 80)) + 0.35
            if pale:
                self.mouth_hw = min(3.0, self.mouth_hw)                        # má hồng cũng «lệch tông» → đỡ phình rộng môi
            self.mouth_src = 'texture' + (' (da nhạt: lệch tông)' if pale else '')
        else:
            self.mouth = np.array([0.0, 0.0, nz - 1.65])
            self.mouth_hw = 2.45
            self.mouth_src = 'tỉ lệ chuẩn'
        self.brow_z = []
        for sg in (1, -1):
            m = hm & fr & (V[:, 2] > ez + 1.0) & (V[:, 2] < ez + 4.2) & (np.abs(V[:, 0]) > 0.8) & (np.abs(V[:, 0]) < 5.5) & (np.sign(V[:, 0]) == sg) & (v < 0.40)
            self.brow_z.append(float(np.median(V[m, 2])) if m.sum() >= 3 else ez + 2.45)
        self.ez, self.nz = ez, nz
        self.log('MẶT mốc: mắt L %s · R %s · mũi %s · môi %s (nửa rộng %.2f, lấy từ %s) · mày z %s · cằm z %.2f · chân tóc z %.2f' % (
            np.round(self.eyes[0]['p'], 2).tolist(), np.round(self.eyes[1]['p'], 2).tolist(), np.round(self.nose, 2).tolist(),
            np.round(self.mouth, 2).tolist(), self.mouth_hw, self.mouth_src, [round(x, 2) for x in self.brow_z], self.chin_z, self.hair_z))

    def facemask(self, V, Ng):
        """Đỉnh DA MẶT: thuộc xương đầu, quay ra trước, dưới chân tóc, không phải tóc."""
        v = rgb_to_hsv(self.R.tex_at(self.M.UVv) / 255.0)[2]
        hair = (v < 0.30) & ((V[:, 2] > self.hair_z - 1.2) | (np.abs(V[:, 0]) > 7.2))
        # không dùng điều kiện «quay ra trước» chặt: hai bên sống mũi quay nghiêng nhưng vẫn là DA MẶT (dùng điều kiện chặt
        # sẽ để lại mép không được làm mượt → nếp gãy). Loại tai / mặt bên bằng điều kiện độ sâu.
        return (self.headmask() & (Ng[:, 1] < 0.25) & (V[:, 1] < self.eye_mid[1] + 6.0) & (V[:, 2] > self.chin_z - 0.9)
                & (V[:, 2] < self.hair_z - 0.4) & (np.abs(V[:, 0]) < 8.8) & ~hair)

    # ------------------------------------------------------------------ chọn tam giác để chia nhỏ
    def region_tris(self):
        M = self.M
        V, T = M.V, M.T
        fm = self.facemask(V, geo_normals(V, T))
        cen = (V[T[:, 0]] + V[T[:, 1]] + V[T[:, 2]]) / 3.0
        fn = unit(tri_norm(V, T))
        return ((fm[T].sum(1) >= 2) & (cen[:, 2] > self.chin_z - 0.6) & (cen[:, 2] < self.hair_z - 0.6)
                & (np.abs(cen[:, 0]) < 8.6) & (fn[:, 1] < -0.1))

    def detail_zone(self, cen):
        x, z = cen[:, 0], cen[:, 2]
        m = np.zeros(len(cen), bool)
        # chỉ quanh MẮT: hốc mắt / nhãn cầu cần mật độ; mũi, môi để mật độ lượt 1 (ranh mật độ ở mũi để lại nếp gãy khi làm mượt)
        for e in self.eyes:
            m |= (np.abs(x - e['p'][0]) < 2.4) & (np.abs(z - e['p'][2]) < 1.6)
        return m

    def detail_tris(self, budget):
        """Trong tam giác con của lượt 1, chọn tam giác trong vùng chi tiết — gần mốc nhất trước — cho vừa ngân sách."""
        M = self.M
        T = M.T
        cen = (M.V[T[:, 0]] + M.V[T[:, 1]] + M.V[T[:, 2]]) / 3.0
        ci = np.where((M.tri_tag == 1) & self.detail_zone(cen))[0]
        out = np.zeros(len(T), bool)
        if len(ci):
            lm = np.array([e['p'] for e in self.eyes] + [self.nose, self.mouth])
            d = np.min(np.linalg.norm(cen[ci][:, None, :] - lm[None, :, :], axis=2), axis=1)
            keep = ci[np.argsort(d)][:max(0, int(budget // 3))]
            out[keep] = True
        self.stats['detail_cand'], self.stats['detail_kept'] = int(len(ci)), int(out.sum())
        return out

    # ------------------------------------------------------------------ khối + morph
    def relief(self, P, N):
        """Khối mặt (cm, theo pháp tuyến): hốc mắt, nhãn cầu, đệm mí, gò mày, sống mũi, đầu mũi, cánh mũi, nhân trung, môi, cằm."""
        x, z = P[:, 0], P[:, 2]
        ez, nz, mz, hw, cz = self.ez, self.nz, float(self.mouth[2]), self.mouth_hw, self.chin_z
        d = np.zeros(len(P))
        for e in self.eyes:
            dx, dz = x - e['p'][0], z - e['p'][2]
            d += -0.11 * g2(dx, dz + 0.25, 2.60, 1.95)      # hốc mắt (nông, rộng: sâu quá thành nếp gãy V quanh mắt)      # hốc mắt
            d += 0.08 * g2(dx, dz - 0.05, 1.35, 1.10)       # nhãn cầu
            d += 0.07 * g2(dx, dz + 1.55, 1.9, 0.45)        # đệm mí dưới
            d += 0.05 * g2(dx, dz - 1.30, 1.9, 0.33)        # nếp mí trên
        for sg, bz in zip((1, -1), self.brow_z):
            d += 0.12 * g2(x - sg * 2.5, z - bz, 2.1, 0.75)          # gò mày          # gò mày
            d += 0.10 * g2(x - sg * 1.05, z - (nz + 0.15), 0.55, 0.50)  # cánh mũi
            d -= 0.03 * g2(x - sg * 0.55, z - (nz - 0.25), 0.38, 0.30)  # bóng lỗ mũi (nhẹ: mạnh sẽ thành vệt cắt dưới mũi)
        d += 0.10 * g2(x, z - (ez - 2.6), 0.55, 1.7)        # sống mũi
        d += 0.05 * g2(x, z - nz, 0.95, 0.85) + 0.05 * g2(x, z - (ez + 1.6), 0.9, 1.1)   # đầu mũi (nhẹ) + glabella (nhẹ)
        d -= 0.05 * g2(x, z - (nz - 0.95), 0.30, 0.50)      # nhân trung
        lipw = np.cos(np.clip(x / hw, -1, 1) * math.pi / 2) ** 0.6
        d += (0.13 * g2(x, z - (mz + 0.40), hw * 0.95, 0.42) + 0.19 * g2(x, z - (mz - 0.55), hw * 0.92, 0.52)
              - 0.09 * g2(x, z - mz, hw * 0.9, 0.13)) * lipw    # thể tích môi + rãnh môi
        d += 0.08 * g2(x, z - (cz + 0.9), 1.9, 1.1)         # cằm
        return N * d[:, None]

    def morph(self, k, P, N, UV):
        """Vector dịch (cm) của đích morph k tại ảnh hưởng +1,0 (âm → chiều ngược). Biên độ theo facegen-spec §3."""
        x, z = P[:, 0], P[:, 2]
        ez, nz, mz, hw, cz = self.ez, self.nz, float(self.mouth[2]), self.mouth_hw, self.chin_z
        sg = np.sign(x)
        out = np.zeros_like(P)
        m = np.ones(len(P), bool)
        if k in (7, 8):                                   # vùng mắt nằm NGOÀI ellipse mí ×1,2
            for e in self.eyes:
                near = np.linalg.norm(P - e['p'], axis=1) < 4.0
                Mx = np.array([[e['a'][0], e['b'][0]], [e['a'][1], e['b'][1]]])
                q = (UV - e['c']) @ np.linalg.inv(Mx).T
                m &= ~(near & ((q[:, 0] ** 2) / 1.69 + (q[:, 1] ** 2) / 2.9 < 1.44))
        lipw = np.cos(np.clip(x / hw, -1, 1) * math.pi / 2) ** 0.6
        if k == 0:       # mq_face_long — dải trán → cằm kéo dãn dọc (trán lên 0,5 · cằm xuống 0,5)
            out[:, 2] = np.where(m, 0.50 * smoothstep(ez + 0.5, self.hair_z - 1.0, z) - 0.50 * smoothstep(ez - 0.5, cz, z), 0)
        elif k == 1:     # mq_jaw_wide — góc hàm nở ngang; ĐỈNH chuẩn về đúng JAW_PEAK cm/bên (26-11: 1,135 → 0,72 = 6 % bề rộng mặt 12 cm)
            v = g2(np.abs(x) - 6.4, z - (cz + 3.2), 2.0, 2.3)
            vm = float(v[m].max()) if m.any() else 0.0
            out[:, 0] = np.where(m, sg * v * (JAW_PEAK / max(vm, 1e-9)), 0)
        elif k == 2:     # mq_chin_taper — cằm thon nhọn
            w = g2(x, z - (cz + 1.0), 2.4, 1.9)
            out[:, 0] = np.where(m, -sg * 0.80 * w, 0)
            out[:, 2] = np.where(m, -0.30 * g2(x, z - cz, 1.6, 0.9), 0)
        elif k == 3:     # mq_chin_round — địa các tròn đầy
            w = g2(x, z - cz, 2.6, 1.4)
            out[:, 2] = np.where(m, -0.80 * w, 0)
            out += N * np.where(m, 0.25 * w, 0)[:, None]
        elif k == 4:     # mq_cheek_high — gò má nổi
            out += N * np.where(m, 0.60 * g2(np.abs(x) - 6.6, z - (ez - 2.3), 1.7, 1.8), 0)[:, None]
        elif k == 5:     # mq_cheek_full — hai bên má đầy
            out += N * np.where(m, 0.60 * g2(np.abs(x) - 5.2, z - (nz - 1.2), 2.2, 2.2), 0)[:, None]
        elif k == 6:     # mq_brow_bone — gò lông mày nổi ra trước
            out += N * np.where(m, 0.50 * g2(np.abs(x) - 2.4, z - (ez + 1.75), 2.1, 0.8), 0)[:, None]
        elif k in (7, 8):
            ring = np.zeros(len(P))
            ezm = float(np.mean([e['p'][2] for e in self.eyes]))
            for e in self.eyes:
                ring = np.maximum(ring, g2(x - e['p'][0], z - e['p'][2], 2.5, 2.1))
            ring = np.where(m & (np.abs(x) < 5.6), ring, 0)
            if k == 7:   # mq_eye_wide — mở to: hai mí kéo ra xa nhau
                out[:, 2] = 0.40 * ring * np.sign(z - ezm)
            else:        # mq_eye_narrow — kéo dài dẹt: đuôi mắt ra ngoài, mí trên hạ nhẹ
                out[:, 0] = 0.30 * ring * sg
                out[:, 2] = np.where(z > ez, -0.15 * ring, 0)
        elif k == 9:     # mq_nose_bridge — sơn căn cao
            out += N * np.where(m, 0.50 * g2(x, z - (ez - 2.7), 0.6, 1.9) - 0.10 * g2(np.abs(x) - 1.7, z - (ez - 0.1), 0.7, 0.7), 0)[:, None]
        elif k == 10:    # mq_nose_round — chóp + cánh mũi tròn to
            w = 0.50 * g2(x, z - nz, 1.05, 0.95) + 0.25 * (g2(x - 1.05, z - (nz + 0.15), 0.55, 0.5) + g2(x + 1.05, z - (nz + 0.15), 0.55, 0.5))
            out += N * np.where(m, w, 0)[:, None]
        elif k == 11:    # mq_lip_full — môi trên + dưới đẩy ra
            w = 0.40 * (g2(x, z - (mz + 0.40), hw * 0.95, 0.42) + g2(x, z - (mz - 0.55), hw * 0.92, 0.52)) * lipw
            out += N * np.where(m, w, 0)[:, None]
        return out

    def landmark_groups(self, V, w, nw):
        """Nhóm đỉnh (theo vị trí đã hàn) quanh MẮT / LÔNG MÀY / MÔI — giữ nguyên toạ độ khi làm mượt hình học."""
        keep = np.zeros(len(V), bool)
        for d in self.eyes:
            keep |= ((V - d['p']) ** 2).sum(1) < 2.0 ** 2
        for bz in self.brow_z:
            keep |= (np.abs(V[:, 2] - bz) < 1.0) & (np.abs(V[:, 0]) > 0.4) & (np.abs(V[:, 0]) < 6.0)
        keep |= (np.abs(V[:, 0] - self.mouth[0]) < self.mouth_hw * 1.15 + 0.4) & (np.abs(V[:, 2] - self.mouth[2]) < 1.6)
        keep &= V[:, 1] < self.eye_mid[1] + 6.0
        out = np.zeros(nw, bool)
        out[w[keep]] = True
        return out

    def fair(self, iters=14, lam=0.5, mu=-0.53):
        """Làm mượt HÌNH HỌC vùng mặt (Taubin: lam dương / mu âm xen kẽ → không co thể tích) trên các đỉnh trùng vị trí.
        Đỉnh biên vùng dịch ít đi theo tỉ số láng giềng thuộc vùng mặt; nhóm «chữ T» đặt lại là trung điểm hai cha → không nứt."""
        M = self.M
        M.flush()
        V, T = M.V, M.T
        w = weld(V)
        nw = int(w.max()) + 1
        rep = group_rep(w, nw, len(V))
        Ng = geo_normals(V, T)
        fm = np.zeros(nw, bool)
        fm[w[self.facemask(V, Ng)]] = True
        e = np.unique(np.sort(np.concatenate([w[T[:, [0, 1]]], w[T[:, [1, 2]]], w[T[:, [2, 0]]]]), axis=1), axis=0)
        cnt = np.zeros(nw)
        np.add.at(cnt, e[:, 0], 1); np.add.at(cnt, e[:, 1], 1)
        sel = fm[e[:, 0]] & fm[e[:, 1]]
        ea, eb = e[sel, 0], e[sel, 1]
        # đỉnh nằm trên CẠNH BIÊN của lưới gốc (viền mí ↔ nhãn cầu, chân tóc, cổ áo) không được làm mượt: hai bên biên
        # là hai vỏ rời, Laplacian đẩy chúng lệch nhau → nứt hở thấy rõ quanh hốc mắt. Khối / morph vẫn áp (trường trơn).
        cnt1 = {}
        for x0, y0 in zip(e[:, 0].tolist(), e[:, 1].tolist()):
            pass
        ew = np.sort(np.concatenate([w[T[:, [0, 1]]], w[T[:, [1, 2]]], w[T[:, [2, 0]]]]), axis=1)
        uk, ct = np.unique(ew, axis=0, return_counts=True)
        bgrp = np.zeros(nw, bool)
        bgrp[uk[ct == 1].reshape(-1)] = True
        fm_fair = fm & ~bgrp
        self.stats['boundary_groups'] = int((fm & bgrp).sum())
        if getattr(self, 'hold_landmarks', False):                       # --relief 0: mắt / mày / môi giữ nguyên (hình vẽ không trôi)
            kg = self.landmark_groups(V, w, nw)
            fm_fair &= ~kg
            self.stats['landmark_groups'] = int((fm & kg).sum())
        P = V[rep].copy()
        for it in range(iters):
            acc = np.zeros((nw, 3)); c2 = np.zeros(nw)
            np.add.at(acc, ea, P[eb]); np.add.at(acc, eb, P[ea]); np.add.at(c2, ea, 1); np.add.at(c2, eb, 1)
            has = c2 > 0
            lap = np.zeros((nw, 3))
            lap[has] = acc[has] / c2[has, None] - P[has]
            k = (lam if it % 2 == 0 else mu) * np.minimum(1.0, c2 / np.maximum(cnt, 1)) * np.where(bgrp, 0.0, 1.0)
            P[fm_fair] += (k[:, None] * lap)[fm_fair]
        for i, p in enumerate(M.parent):
            if p is not None and fm[int(w[i])]:
                P[int(w[i])] = 0.5 * (P[int(w[p[0]])] + P[int(w[p[1]])])
        moved = np.linalg.norm(P[w] - V, axis=1) > 1e-6
        self.stats['fair_moved_cm'] = round(float(np.linalg.norm(P[w] - V, axis=1).max()), 3)
        M.V = P[w]
        M.tag[moved & (M.tag == M.TAG_OLD)] = M.TAG_MOVED
        self.log('MẶT làm mượt hình học: %d nhóm, dịch nhiều nhất %.2f cm' % (int(fm.sum()), self.stats['fair_moved_cm']))

    def displace(self, do_relief=True, do_morphs=True):
        """Áp khối + morph theo nhóm đỉnh trùng vị trí, đúng luật «chữ T». Trả (12 × N × 3) delta morph theo đỉnh (cm)."""
        M = self.M
        M.flush()
        V, T = M.V, M.T
        Ng = geo_normals(V, T)
        w = weld(V)
        nw = int(w.max()) + 1
        rep = group_rep(w, nw, len(V))
        edges = set(map(tuple, np.sort(np.concatenate([w[T[:, [0, 1]]], w[T[:, [1, 2]]], w[T[:, [2, 0]]]]), axis=1).tolist()))
        par = {}
        for i, p in enumerate(M.parent):
            if p is not None:
                par[int(w[i])] = (int(w[p[0]]), int(w[p[1]]))
        ts = np.zeros(nw, bool)
        tlist = [m for m, (a, b) in par.items() if (min(a, b), max(a, b)) in edges]
        ts[tlist] = True
        fm = np.zeros(nw, bool)
        fm[w[self.facemask(V, Ng)]] = True
        idx = np.where(fm & ~ts)[0]
        P, Nn, UV = V[rep], Ng[rep], M.UVv[rep]
        self.log('MẶT vùng đỉnh mặt (nhóm %d): x %.1f..%.1f · y %.1f..%.1f · z %.1f..%.1f · pháp tuyến y %.2f..%.2f' % (
            len(idx), P[idx, 0].min(), P[idx, 0].max(), P[idx, 1].min(), P[idx, 1].max(), P[idx, 2].min(), P[idx, 2].max(), Nn[idx, 1].min(), Nn[idx, 1].max()))
        Dr = np.zeros((nw, 3))
        Dm = np.zeros((len(MORPHS), nw, 3))
        if do_relief and len(idx):
            Dr[idx] = self.relief(P[idx], Nn[idx])
        if do_morphs and len(idx):
            for k in range(len(MORPHS)):
                Dm[k, idx] = self.morph(k, P[idx], Nn[idx], UV[idx])

        def res(m, D, depth=0):
            if not ts[m] or depth > 8:
                return D[m]
            a, b = par[m]
            return 0.5 * (res(a, D, depth + 1) + res(b, D, depth + 1))
        nt = 0
        for m in tlist:
            if not fm[m]:
                continue
            nt += 1
            if do_relief:
                Dr[m] = res(m, Dr)
            if do_morphs:
                for k in range(len(MORPHS)):
                    Dm[k, m] = res(m, Dm[k])
        moved = np.linalg.norm(Dr[w], axis=1) > 1e-9
        M.V = V + Dr[w]
        M.tag[moved & (M.tag == M.TAG_OLD)] = M.TAG_MOVED
        self.stats.update(face_groups=int(fm.sum()), t_junction_groups=len(tlist), t_junction_moved=nt,
                          relief_max_cm=float(np.linalg.norm(Dr, axis=1).max()),
                          morph_max_cm=[round(float(np.linalg.norm(Dm[k], axis=1).max()), 3) for k in range(len(MORPHS))],
                          morph_verts=[int((np.linalg.norm(Dm[k], axis=1) > 0.01).sum()) for k in range(len(MORPHS))])
        self.log('MẶT dịch: %d nhóm đỉnh mặt · %d nhóm «chữ T» (%d có dịch) · khối lớn nhất %.2f cm · morph lớn nhất (cm) %s' % (
            fm.sum(), len(tlist), nt, self.stats['relief_max_cm'], self.stats['morph_max_cm']))
        return Dm[:, w, :]

    # ------------------------------------------------------------------ uv → 3D + dải mí
    def uv2xyz(self, V, T, UVc, Ng, q, near, rad=3.0):
        """uv glTF → (điểm 3D, pháp tuyến) trên lưới; chỉ xét tam giác cách `near` dưới `rad` cm."""
        q = np.atleast_2d(np.asarray(q, np.float64))
        A, B, C = UVc[:, 0], UVc[:, 1], UVc[:, 2]
        tc = (V[T[:, 0]] + V[T[:, 1]] + V[T[:, 2]]) / 3.0
        ci = np.where(np.linalg.norm(tc - near, axis=1) < rad)[0]
        out = np.full((len(q), 3), np.nan)
        outn = np.full((len(q), 3), np.nan)
        if not len(ci):
            return out, outn
        v0, v1 = C[ci] - A[ci], B[ci] - A[ci]
        den = v0[:, 0] * v1[:, 1] - v1[:, 0] * v0[:, 1]
        ok = np.abs(den) > 1e-14
        for m in range(len(q)):
            v2 = q[m] - A[ci]
            u = np.where(ok, (v2[:, 0] * v1[:, 1] - v1[:, 0] * v2[:, 1]) / np.where(ok, den, 1), -1.0)
            v = np.where(ok, (v0[:, 0] * v2[:, 1] - v2[:, 0] * v0[:, 1]) / np.where(ok, den, 1), -1.0)
            ins = ok & (u >= -1e-5) & (v >= -1e-5) & (u + v <= 1 + 1e-5)
            if not ins.any():
                continue
            fa = ci[ins]
            w0, u_, v_ = 1 - u[ins] - v[ins], u[ins], v[ins]
            out[m] = w0[:, None] * V[T[fa, 0]] + u_[:, None] * V[T[fa, 1]] + v_[:, None] * V[T[fa, 2]]
            outn[m] = unit(w0[:, None] * Ng[T[fa, 0]] + u_[:, None] * Ng[T[fa, 1]] + v_[:, None] * Ng[T[fa, 2]])
        return out, outn

    def lids(self, lift=0.13):
        """Dải mí trên thật: 4 hàng × 11 trạm, dựng trên một mặt TRƠN khớp bình phương tối thiểu quanh mắt (không theo
        từng tam giác → hết răng cưa). Mép dải phủ mép trên của mắt vẽ (toạ độ mắt q_y = 0,86 ở giữa), nhô 1,3 mm,
        mép tự do là một dải mỏng quay xuống → đọc như bề dày mí + viền mi. UV tính lại từ (c, a, b): gốc lấy màu da
        trên mắt, mép lấy đúng nét viền mi đã vẽ. Pháp tuyến dải đặt theo hướng nghiêng của từng hàng (mượt)."""
        M = self.M
        M.flush()
        V, T, UVc = M.V, M.T, M.UVc
        Ng = geo_normals(V, T)
        hm = self.headmask()
        hv = np.where(hm)[0]
        made = 0
        for e in self.eyes:
            c, a_, b_ = e['c'], e['a'], e['b']
            p0 = e['p']
            Pp, _ = self.uv2xyz(V, T, UVc, Ng, np.array([c + a_, c - a_]), p0, rad=3.0)
            Qp, _ = self.uv2xyz(V, T, UVc, Ng, np.array([c + b_, c - b_]), p0, rad=3.0)
            if np.isnan(Pp).any() or np.isnan(Qp).any():
                self.log('MẶT dải mí: bỏ một mắt (không dựng được trục 3D)')
                continue
            ex = unit(Pp[0] - Pp[1])                       # trục góc trong → góc ngoài
            ez = unit(Qp[0] - Qp[1])                       # trục mí dưới → mí trên
            Lx, Ly = float(np.linalg.norm(Pp[0] - Pp[1])) / 2.0, float(np.linalg.norm(Qp[0] - Qp[1])) / 2.0
            near = hv[np.linalg.norm(V[hv] - p0, axis=1) < 2.6]
            Q = V[near] - p0
            u_, v_, w_ = Q @ ex, Q @ ez, None
            ey = unit(ez - (ez @ ex) * ex)                # «lên» trên mặt (theo trục b), vuông góc trục ngang
            n0 = unit(np.cross(ex, ey))
            if n0 @ Ng[near].mean(0) < 0:
                n0 = -n0
            w_ = Q @ n0
            X = np.stack([np.ones_like(u_), u_, v_, u_ * u_, u_ * v_, v_ * v_], axis=1)
            cf, *_ = np.linalg.lstsq(X, w_, rcond=None)

            def surf(U, Wv):
                """điểm + pháp tuyến của mặt trơn tại toạ độ mắt-phẳng (U, Wv) cm"""
                wv = cf[0] + cf[1] * U + cf[2] * Wv + cf[3] * U * U + cf[4] * U * Wv + cf[5] * Wv * Wv
                du = cf[1] + 2 * cf[3] * U + cf[4] * Wv
                dv = cf[2] + cf[4] * U + 2 * cf[5] * Wv
                nrm = unit(n0 - ex * du - ey * dv)
                return p0 + ex * U + ey * Wv + n0 * wv, nrm
            ns = 11
            qys = (0.55, 0.28, 0.06, -0.10)                 # khoảng cách (theo q_y) tới mép mí
            offs = (-0.05, lift, lift - 0.01, -0.06)        # nhô ra khỏi mặt (cm)
            tilt = (0.0, 0.0, -0.55, -0.95)                 # nghiêng pháp tuyến về phía dưới (bề dày mí)
            ids = [[None] * 4 for _ in range(ns)]
            for j in range(ns):
                qx = -0.86 + 1.72 * j / (ns - 1)
                tp = max(0.12, math.sqrt(max(0.0, 1 - qx * qx)))
                qe = 0.86 * math.sqrt(max(0.0, 1 - qx * qx)) + 0.05 * qx
                for r in range(4):
                    qy = qe + qys[r] * tp
                    sp, sn = surf(qx * Lx, qy * Ly)
                    p = sp + n0 * offs[r] * (0.5 + 0.5 * tp)
                    kk = int(hv[np.argmin(np.linalg.norm(V[hv] - sp, axis=1))])
                    ids[j][r] = M.add_vert(p, c + a_ * qx + b_ * qy, M.J[kk], M.W[kk], tag=M.TAG_LID)
                    M.Nfix[ids[j][r]] = unit(sn + ey * tilt[r])
            for j in range(ns - 1):
                for r in range(3):
                    a4, b4, c4, d4 = ids[j][r], ids[j + 1][r], ids[j + 1][r + 1], ids[j][r + 1]
                    t1, t2 = [a4, b4, c4], [a4, c4, d4]
                    ref = M.Nfix[a4] + M.Nfix[b4] + M.Nfix[c4]
                    P4 = M.V if False else None
                    pr = {a4: M._pv[ids[j][r] - len(M.V)], b4: M._pv[ids[j + 1][r] - len(M.V)], c4: M._pv[ids[j + 1][r + 1] - len(M.V)], d4: M._pv[ids[j][r + 1] - len(M.V)]}
                    if np.cross(pr[b4] - pr[a4], pr[c4] - pr[a4]) @ ref < 0:
                        t1 = [a4, c4, b4]
                    if np.cross(pr[c4] - pr[a4], pr[d4] - pr[a4]) @ (M.Nfix[a4] + M.Nfix[c4] + M.Nfix[d4]) < 0:
                        t2 = [a4, d4, c4]
                    made += M.add_tris([t1, t2], lod=True)
        self.stats['lid_tris'] = made
        self.log('MẶT dải mí: %d tam giác (bỏ khỏi bản xa)' % made)
        return made
