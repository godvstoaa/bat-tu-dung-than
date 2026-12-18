# -*- coding: utf-8 -*-
"""
gen_char_repair.py — SỬA LƯỚI nhân vật có xương: TAY có ngón + MẶT có khối + 12 morph khuôn mặt. Blender 5.2 headless.
CHỈ xuất LƯỚI (file `.charmesh`); `scripts/char-inject.mjs` chèn lưới đó vào GLB gốc — xương / IBM / clip không đi
qua Blender. Docs: docs/designs/NHAN-VAT-SUA-BLENDER-2026-11-25.md.

  blender -b --python scripts/blender/gen_char_repair.py -- --models <public/models> --rig hero_m --out <file.charmesh>
      [--hands 1] [--face 1] [--morphs 1] [--tris-max 15500] [--hand-len 19.0,19.4] [--seed 3,7]
      [--render <thư mục ảnh nhanh>] [--samples 12] [--keep-old-normals 0]

Mạch chạy (main): đo rig → TAY (gen_char_hands, 2 bên) → MẶT (gen_char_face: chia nhỏ 2 lượt, làm mượt Taubin,
khối relief, 12 morph, dải mí) → KHÂU «chữ T» (stitch: cạnh có sẵn đỉnh trung điểm bị cắt đôi, chọn đỉnh ĐÚNG đảo uv;
0 chữ T → không vệt chấm sau lượng tử hoá) → pháp tuyến hình học hàn theo vị trí → xuất .charmesh.
Chạy cả dây (dựng → chèn → chứng minh → sheet): node scripts/char-build.mjs --rig <id>
Đổi rig khác: `--rig <id>` (cần EYES_RAW của rig trong gen_char_lib.py; rig CÓ xương ngón phải gán trọng số ngón — chưa làm).
File `.charmesh` (little-endian): magic 'HQCM' | uint32 jsonLen | JSON (meta.buffers liệt kê thứ tự) | các buffer.
"""
import bpy, sys, os, math, json, time, argparse
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from gen_char_lib import MORPHS, Rig, unit, weld, geo_normals, find_skin_rect, write_charmesh, quick_render, KEEP_OLD_DEG
from gen_char_hands import build_hand, hand_tone, mirror_hand, palm_fix
from gen_char_face import Face
import gen_char_look as gcl


class Mesh:
    """Lưới đang sửa: mảng numpy + đỉnh / tam giác mới chờ gộp (`flush`)."""
    TAG_OLD, TAG_MOVED, TAG_SUB, TAG_HAND, TAG_LID = 0, 1, 2, 3, 4

    def __init__(self, R):
        self.R = R
        self.V, self.J, self.W = R.V0.copy(), R.J0.copy(), R.W0.copy()
        self.T, self.UVc, self.UVv = R.T0.copy(), R.UVc0.copy(), R.UVv0.copy()
        self.tag = np.zeros(R.N0, np.uint8)
        self.parent = [None] * R.N0
        self.tri_tag = np.zeros(len(self.T), np.uint8)
        self.lodSkip = np.zeros(len(self.T), np.uint8)
        self.tri_orig = np.arange(len(self.T), dtype=np.int64)      # chỉ số tam giác GỐC (−1: tam giác mới)
        self.Nfix = {}
        self.relax_normals = None
        self._pv, self._puv, self._pj, self._pw, self._ptag, self._ppar = [], [], [], [], [], []
        self._pt, self._plod = [], []

    def add_vert(self, p, uv, j, w, tag, parent=None):
        self._pv.append(np.asarray(p, np.float64)); self._puv.append(np.asarray(uv, np.float64))
        self._pj.append(np.asarray(j, np.int64)); self._pw.append(np.asarray(w, np.float64))
        self._ptag.append(int(tag)); self._ppar.append(parent)
        return len(self.V) + len(self._pv) - 1

    def add_tris(self, tris, lod=False):
        for t in tris:
            self._pt.append(list(t)); self._plod.append(1 if lod else 0)
        return len(tris)

    def flush(self):
        if not self._pv and not self._pt:
            return self
        if self._pv:
            self.V = np.vstack([self.V, np.array(self._pv)])
            self.UVv = np.vstack([self.UVv, np.array(self._puv)])
            self.J = np.vstack([self.J, np.array(self._pj, np.int64)])
            self.W = np.vstack([self.W, np.array(self._pw)])
            self.tag = np.concatenate([self.tag, np.array(self._ptag, np.uint8)])
            self.parent += list(self._ppar)
        if self._pt:
            tt = np.array(self._pt, np.int64).reshape(-1, 3)
            self.T = np.vstack([self.T, tt])
            self.UVc = np.concatenate([self.UVc, self.UVv[tt]])
            self.tri_tag = np.concatenate([self.tri_tag, np.zeros(len(tt), np.uint8)])
            self.lodSkip = np.concatenate([self.lodSkip, np.array(self._plod, np.uint8)])
            self.tri_orig = np.concatenate([self.tri_orig, np.full(len(tt), -1, np.int64)])
        self._pv, self._puv, self._pj, self._pw, self._ptag, self._ppar, self._pt, self._plod = [], [], [], [], [], [], [], []
        return self

    def drop_tris(self, mask):
        self.flush()
        keep = ~np.asarray(mask, bool)
        self.T, self.UVc, self.tri_tag, self.lodSkip = self.T[keep], self.UVc[keep], self.tri_tag[keep], self.lodSkip[keep]
        self.tri_orig = self.tri_orig[keep]

    # ------------------------------------------------------------------ khâu «chữ T»
    def _poskey(self):
        """bảng băm vị trí (làm tròn 1e-4 cm) → DANH SÁCH đỉnh trùng vị trí (lưới Meshy tách đỉnh: cùng chỗ, khác đảo uv)."""
        key = {}
        for i, k in enumerate(map(tuple, np.round(self.V / 1e-4).astype(np.int64))):
            key.setdefault(k, []).append(i)
        return key

    def _mid_at(self, key, u, v):
        """Đỉnh nằm ĐÚNG trung điểm của cạnh (u, v) theo vị trí (nhiều đỉnh trùng chỗ → lấy cái gần uv nhất). Không có → None."""
        ids = key.get(tuple(np.round(0.5 * (self.V[u] + self.V[v]) / 1e-4).astype(np.int64)))
        if not ids:
            return None
        muv = 0.5 * (self.UVv[u] + self.UVv[v])
        return min(ids, key=lambda x: float(np.abs(self.UVv[x] - muv).max()))

    def count_t(self):
        """Số cạnh «chữ T» (theo VỊ TRÍ, mọi đảo uv): có một đỉnh nằm đúng trung điểm của cạnh nhưng không thuộc tam giác
        này — một bên bị chia nhỏ, bên kia không. Sau lượng tử hoá toạ độ (bước ~0,1 mm) chữ T hở thành vệt chấm."""
        self.flush()
        key, n = self._poskey(), 0
        for a, b, c in self.T.tolist():
            for u, v in ((a, b), (b, c), (c, a)):
                m = self._mid_at(key, u, v)
                if m is not None and m != a and m != b and m != c:
                    n += 1
        return n

    def perimeter(self, sel):
        """Số cạnh của các tam giác được chọn mà tam giác kề nhau qua cạnh ấy KHÔNG được chọn (= chữ T lượt chia sẽ sinh ra)."""
        self.flush()
        cnt = {}
        for tri, on in zip(self.T.tolist(), np.asarray(sel, bool).tolist()):
            for u, v in ((tri[0], tri[1]), (tri[1], tri[2]), (tri[2], tri[0])):
                k = (u, v) if u < v else (v, u)
                cnt[k] = cnt.get(k, 0) + (1 if on else -1)
        return sum(1 for x in cnt.values() if x > 0)

    def stitch(self):
        """Khâu mọi chữ T: mỗi cạnh có sẵn đỉnh trung điểm bị cắt đôi, tam giác con được kiểm tra tiếp → lưới kín theo VỊ TRÍ.
        Nếu đỉnh trung điểm thuộc ĐẢO UV khác (đường nối uv của lưới Meshy): không dùng nó (tam giác sẽ sọc loang màu) mà
        NHÂN BẢN một đỉnh cùng chỗ, cùng xương / trọng số, uv = trung bình hai đầu cạnh. Đỉnh nhân bản ghi vào self.stitch_src
        (chỉ số đỉnh gốc) để chép đúng độ dịch morph. Bẫy đã mắc: (1) quạt từ góc a không cắt cạnh a-b; (2) tra trung điểm
        chỉ theo vị trí rồi dùng uv của đỉnh ấy → sọc loang; (3) bỏ qua cạnh lệch đảo → còn chữ T, chấm li ti dưới mắt."""
        self.flush()
        key, UVv = self._poskey(), self.UVv
        newT, newUV, src, n = [], [], [], 0
        self.stitch_src = []

        def split(tri, t):
            # tri: 3 cặp (đỉnh, uv) theo thứ tự quanh tam giác
            nonlocal n
            for i in range(3):
                u, v, w = tri[i][0], tri[(i + 1) % 3][0], tri[(i + 2) % 3][0]
                m = self._mid_at(key, u, v)
                if m is not None and m != u and m != v and m != w:
                    n += 1
                    uvm = UVv[m]
                    if float(np.abs(uvm - 0.5 * (UVv[u] + UVv[v])).max()) > 1e-3:      # trung điểm thuộc đảo uv khác → nhân bản đỉnh
                        self.stitch_src.append(m)
                        m = self.add_vert(self.V[self.stitch_src[-1]].copy(), np.array(0.5 * (UVv[u] + UVv[v]), float),
                                          np.array(self.J[self.stitch_src[-1]]), np.array(self.W[self.stitch_src[-1]]), int(self.tag[self.stitch_src[-1]]),
                                          parent=self.parent[self.stitch_src[-1]])
                        uvm = np.array(0.5 * (UVv[u] + UVv[v]), float)
                        self.flush()
                    split([tri[i], (m, uvm), tri[(i + 2) % 3]], t)
                    split([(m, uvm), tri[(i + 1) % 3], tri[(i + 2) % 3]], t)
                    return
            newT.append([x[0] for x in tri])
            newUV.append([x[1] for x in tri])
            src.append(t)

        for t, (a, b, c) in enumerate(self.T.tolist()):
            uvs = self.UVc[t]
            split([(a, uvs[0]), (b, uvs[1]), (c, uvs[2])], t)
        self.T = np.array(newT, np.int64)
        self.UVc = np.array(newUV, np.float64)
        src = np.array(src, np.int64)
        self.tri_tag, self.tri_orig, self.lodSkip = self.tri_tag[src], self.tri_orig[src], self.lodSkip[src]
        return n

    def subdivide(self, sel):
        """Chia 1 → 4 các tam giác được chọn. Đỉnh giữa: vị trí / UV / trọng số = trung bình hai đầu; ghi `parent`.
        Trả mặt nạ tam giác con (trên danh sách tam giác mới)."""
        self.flush()
        sel = np.asarray(sel, bool)
        T, UV = self.T[sel], self.UVc[sel]
        mid = {}
        newT, newUV = [], []
        for (a, b, c), (ua, ub, uc) in zip(T.tolist(), UV.tolist()):
            def mv(p, q):
                key = (p, q) if p < q else (q, p)
                i = mid.get(key)
                if i is None:
                    acc = {}
                    for x in (p, q):
                        for jx, wx in zip(self.J[x].tolist(), self.W[x].tolist()):
                            acc[jx] = acc.get(jx, 0.0) + 0.5 * wx
                    top = sorted(acc.items(), key=lambda kv: -kv[1])[:4]
                    ws = np.array([x[1] for x in top] + [0.0] * (4 - len(top)))
                    ws = ws / max(ws.sum(), 1e-9)
                    i = self.add_vert(0.5 * (self.V[p] + self.V[q]), 0.5 * (self.UVv[p] + self.UVv[q]),
                                      np.array([x[0] for x in top] + [0] * (4 - len(top)), np.int64), ws, self.TAG_SUB, parent=(p, q))
                    mid[key] = i
                return i
            ab, bc, ca = mv(a, b), mv(b, c), mv(c, a)
            uab = ((ua[0] + ub[0]) / 2, (ua[1] + ub[1]) / 2)
            ubc = ((ub[0] + uc[0]) / 2, (ub[1] + uc[1]) / 2)
            uca = ((uc[0] + ua[0]) / 2, (uc[1] + ua[1]) / 2)
            newT += [(a, ab, ca), (ab, b, bc), (ca, bc, c), (ab, bc, ca)]
            newUV += [(ua, uab, uca), (uab, ub, ubc), (uca, ubc, uc), (uab, ubc, uca)]
        self.T = np.vstack([self.T[~sel], np.array(newT, np.int64).reshape(-1, 3)])
        self.UVc = np.concatenate([self.UVc[~sel], np.array(newUV, np.float64).reshape(-1, 3, 2)])
        self.tri_tag = np.concatenate([self.tri_tag[~sel], np.ones(len(newT), np.uint8)])
        self.lodSkip = np.concatenate([self.lodSkip[~sel], np.zeros(len(newT), np.uint8)])
        self.tri_orig = np.concatenate([self.tri_orig[~sel], np.full(len(newT), -1, np.int64)])
        self.flush()
        out = np.zeros(len(self.T), bool)
        out[len(self.T) - len(newT):] = True
        return out

    def add_hand(self, H):
        self.flush()
        mi, mp = H.get('move', (np.zeros(0, np.int64), np.zeros((0, 3))))
        if len(mi):                                   # đỉnh gốc được dời (thu gọn đế bàn tay cũ)
            self.V[mi] = mp
            self.tag[mi] = self.TAG_MOVED
        mask = np.isin(self.tri_orig, np.where(H['oldT'])[0])
        self.drop_tris(mask)
        base = len(self.V)
        uvx = np.vstack([self.UVv, H['UV']])          # uv sau khi gộp đỉnh tay (fixedT đã trỏ vào đỉnh cắt / bịt mới)
        sm = H['fixedT'].copy()
        if len(sm):
            neg = sm < 0
            sm[neg] = base + (-sm[neg] - 1)
            self.T = np.vstack([self.T, sm])
            self.UVc = np.concatenate([self.UVc, uvx[sm]])
            self.tri_tag = np.concatenate([self.tri_tag, np.zeros(len(sm), np.uint8)])
            self.lodSkip = np.concatenate([self.lodSkip, np.zeros(len(sm), np.uint8)])
            self.tri_orig = np.concatenate([self.tri_orig, np.full(len(sm), -1, np.int64)])
        n = len(H['V'])
        self.V = np.vstack([self.V, H['V']])
        self.UVv = np.vstack([self.UVv, H['UV']])
        self.J = np.vstack([self.J, H['J']])
        self.W = np.vstack([self.W, H['W']])
        self.tag = np.concatenate([self.tag, np.full(n, self.TAG_HAND, np.uint8)])
        self.parent += [None] * n
        tt = H['T'] + base
        self.T = np.vstack([self.T, tt])
        self.UVc = np.concatenate([self.UVc, self.UVv[tt]])
        self.tri_tag = np.concatenate([self.tri_tag, np.zeros(len(tt), np.uint8)])
        self.lodSkip = np.concatenate([self.lodSkip, np.zeros(len(tt), np.uint8)])
        self.tri_orig = np.concatenate([self.tri_orig, np.full(len(tt), -1, np.int64)])
        for i in range(n):
            if not np.isnan(H['N'][i, 0]):
                self.Nfix[base + i] = H['N'][i]

    def final_normals(self, keep_old=True):
        """Pháp tuyến hình học (mượt theo góc trên lưới hàn); đỉnh gốc có pháp tuyến gốc lệch < KEEP_OLD_DEG thì giữ
        pháp tuyến gốc; vòng cổ tay giữ pháp tuyến gốc để liền sắc với cẳng tay."""
        self.flush()
        N = geo_normals(self.V, self.T)
        o = np.where(self.tag == self.TAG_OLD)[0]               # chỉ đỉnh gốc KHÔNG bị dịch (đỉnh mặt đã làm mượt dùng pháp tuyến hình học)
        if keep_old:
            # giữ pháp tuyến gốc chỉ khi CÁC BẢN SAO TÁCH của cùng một vị trí đồng thuận với nhau (lệch < 3°) và lệch pháp tuyến
            # hình học < KEEP_OLD_DEG; hai bên đường nối UV mà pháp tuyến gốc lệch nhau → dùng pháp tuyến hình học đã hàn (hết vệt shade)
            w = weld(self.V[o])
            nw = int(w.max()) + 1
            acc = np.zeros((nw, 3))
            np.add.at(acc, w, self.R.Nrm0[o])
            agree = np.linalg.norm(acc, axis=1) >= math.cos(math.radians(3.0))
            same = agree[w] & (np.einsum('ij,ij->i', N[o], self.R.Nrm0[o]) >= math.cos(math.radians(KEEP_OLD_DEG)))
            if self.relax_normals is not None:                           # vùng chỉ định (mặt ở chế độ --relief 0): luôn dùng pháp tuyến hình học
                rn = np.concatenate([np.asarray(self.relax_normals, bool), np.zeros(len(self.V) - len(self.relax_normals), bool)])
                same &= ~rn[o]
            N[o[same]] = self.R.Nrm0[o[same]]
            self.nKeepOld = int(same.sum())
        for i, n in self.Nfix.items():
            N[i] = n
        return N


def main():
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    ap = argparse.ArgumentParser()
    ap.add_argument('--models', required=True)
    ap.add_argument('--rig', default='hero_m')
    ap.add_argument('--out', required=True)
    ap.add_argument('--hands', type=int, default=1)
    ap.add_argument('--face', type=int, default=1)
    ap.add_argument('--morphs', type=int, default=1)
    ap.add_argument('--palm-fix', default='', help='Left,Right: dán lại uv mặt LÒNG bàn tay (sẫm hơn mu) vào mảng da tông mu — tay không dựng lại')
    ap.add_argument('--fair-iters', type=int, default=60, help='số vòng làm mượt Taubin mặt (hero_m: 60; rig chỉ cần hết gãy góc: 15–25 để khỏi bẹt mũi)')
    ap.add_argument('--relief', type=int, default=1, help='0: mặt chỉ chia nhỏ + làm mượt (hết gãy góc) + morph, KHÔNG thêm khối / dải mí (rig khác hero_m)')
    ap.add_argument('--tris-max', type=int, default=15500)
    ap.add_argument('--hand-len', default='19.0,19.4')
    ap.add_argument('--seed', default='3,7')
    ap.add_argument('--mirror-hand', default='', help='vd Left>Right: XOÁ tay phải, thay bằng phản xạ của tay trái (giữ nguyên lưới tay trái)')
    ap.add_argument('--render', default='')
    ap.add_argument('--samples', type=int, default=12)
    ap.add_argument('--keep-old-normals', type=int, default=1)
    a = ap.parse_args(argv)

    def log(*x):
        print(*x)
        sys.stdout.flush()
    t0 = time.time()
    R = Rig(a.models, a.rig)
    M = Mesh(R)
    log('RIG %s: %d đỉnh · %d tam giác · khung chuẩn hoá s = %.4f cm · tâm c = %s' % (a.rig, R.N0, len(R.T0), R.s, np.round(R.c, 3).tolist()))
    stats = dict(rig=a.rig, tris0=int(len(R.T0)), verts0=int(R.N0), s=R.s, c=R.c.tolist())
    hands = []
    if a.hands:
        mirror = {d: s for s, d in (x.split('>') for x in a.mirror_hand.split(',') if '>' in x)}   # cú pháp «nguồn>đích» (Left>Right) → bảng {đích: nguồn}
        need = [s for s in ('Left', 'Right') if s not in mirror and s not in mirror.values()]
        tone = hand_tone(R) if need else np.zeros(3)
        rect, col = find_skin_rect(R.tex, tone, test=getattr(R, 'skin_test', None)) if need else (None, np.zeros(3))
        if getattr(R, 'skin_tone_fallback', None):
            log('TAY màu da không vào ngưỡng hq_skin_hue → dùng tông bàn tay cũ %s, phép thử da theo tông ±22' % np.round(R.skin_tone_fallback, 0).tolist())
        need and log('TAY màu da bàn tay cũ %s · mảng da chọn %s màu trung bình %s' % (np.round(tone, 0).tolist(), None if rect is None else [round(x, 4) for x in rect], np.round(col, 0).tolist()))
        if rect is None and need:
            raise SystemExit('không tìm thấy mảng da trơn trống trong atlas — dừng (không đoán)')
        hls = [float(x) for x in a.hand_len.split(',')]
        seeds = [int(x) for x in a.seed.split(',')]
        for side, hl, sd in zip(('Left', 'Right'), hls, seeds):
            if side in mirror:
                H = mirror_hand(R, mirror[side], side, log)
            elif side in mirror.values():                       # bên nguồn: GIỮ NGUYÊN lưới gốc, chỉ đăng ký vùng giữ cho bản xa + khung ảnh
                hid_ = R.joints.index(side + 'Hand')
                mh_ = ((R.J0 == hid_) & (R.W0 > 0.5)).any(1)
                Wj_, ax_ = np.array(R.joint(side + 'Hand'), float), unit(np.array(R.joint(side + 'Hand'), float) - np.array(R.joint(side + 'ForeArm'), float))
                ss_ = (R.V0[mh_] - Wj_) @ ax_
                hands.append(dict(side=side, untouched=True, wrist=Wj_.round(3).tolist(), axis=ax_.round(4).tolist(), cut_s=float(min(ss_.min(), -1.0)), target=round(float(ss_.max()), 2),
                                   palm=[0.0, 0.0, -1.0], thumb=[0.0, -1.0, 0.0]))
                log('TAY %s: GIỮ NGUYÊN lưới gốc (bên nguồn để phản xạ sang bên kia) · %d đỉnh thuần tay · vươn tới %.1f cm' % (side, int(mh_.sum()), float(ss_.max())))
                continue
            else:
                H = build_hand(R, side, rect, sd, hl, log)
            if 'error' in H['info']:
                raise SystemExit('TAY %s BỎ — %s (dừng, không đoán)' % (side, H['info']['error']))
            M.add_hand(H)
            hands.append(H['info'])
        M.flush()
        stats['hands'] = hands
        log('TAY xong: %d tam giác' % len(M.T))
    if a.palm_fix:
        for side in [x.strip() for x in a.palm_fix.split(',') if x.strip()]:
            H = palm_fix(R, side, log)
            if H is None:
                continue
            M.add_hand(H)
            hands.append(H['info'])
        M.flush()
        stats['hands'] = hands
    Dm = np.zeros((len(MORPHS), len(M.V), 3))
    F = None
    if a.face or a.morphs:
        F = Face(R, M, log)
        F.setup()
        if a.face:                                   # --face 0: KHÔNG chia nhỏ / làm mượt / relief — chỉ 12 morph trên lưới gốc (rig chưa tinh chỉnh mặt)
            n1 = int(F.region_tris().sum())
            M.subdivide(F.region_tris())
            log('MẶT chia lượt 1 (toàn mặt): %d → %d tam giác · tổng %d' % (n1, 4 * n1, len(M.T)))
            # dự phòng tam giác cho: dải mí (120) + khâu «chữ T» (cạnh có đỉnh giữa nhưng tam giác kề không bị chia)
            t_now = M.count_t()
            per = M.perimeter(F.detail_tris(10 ** 9))
            sel2 = F.detail_tris(max(0, a.tris_max - len(M.T) - (120 + t_now + per)))
            log('DỰ PHÒNG: chữ T hiện có %d + biên vùng chia lượt 2 %d + dải mí %d tam giác · làm mượt %d vòng' % (t_now, per, 120 if a.relief else 0, a.fair_iters))
            M.subdivide(sel2)
            log('MẶT chia lượt 2 (mắt / mũi / môi): %d → %d tam giác (ứng viên %d) · tổng %d' % (int(sel2.sum()), 4 * int(sel2.sum()), F.stats['detail_cand'], len(M.T)))
            F.hold_landmarks = not a.relief                               # chỉ làm mượt: mắt / mày / môi giữ nguyên (hình vẽ không trôi)
            F.fair(iters=a.fair_iters)            # làm mượt hình học sau khi chia nhỏ (Taubin; đỉnh biên giữ nguyên; đỉnh «chữ T» theo trung điểm)
        else:
            log('MẶT: chỉ dựng 12 morph (--face 0) — không đổi hình học mặt')
        Dm = F.displace(do_relief=bool(a.face) and bool(a.relief), do_morphs=bool(a.morphs))
        if a.face and a.relief:
            F.lids()
        if a.face and not a.relief:
            log('MẶT: chỉ làm mượt (--relief 0) — không thêm khối, không dải mí')
        M.flush()
        if len(M.V) > Dm.shape[1]:
            Dm = np.concatenate([Dm, np.zeros((len(MORPHS), len(M.V) - Dm.shape[1], 3))], axis=1)
        if a.face:
            stats['t_stitched'] = int(M.stitch())                      # khâu chữ T: lưới kín theo vị trí → không vệt chấm sau lượng tử hoá
            if M.stitch_src:                                            # đỉnh nhân bản (qua đường nối uv) nhận đúng độ dịch morph của đỉnh gốc
                Dm = np.concatenate([Dm, Dm[:, np.array(M.stitch_src, np.int64), :]], axis=1)
            stats['t_dup'] = len(M.stitch_src)
            log('KHÂU chữ T: %d cạnh (%d đỉnh nhân bản qua đường nối uv) · còn %d chữ T · tổng %d tam giác' % (stats['t_stitched'], stats['t_dup'], M.count_t(), len(M.T)))
        stats['face'] = {k: v for k, v in F.stats.items()}
    M.flush()
    if a.face and not a.relief:
        M.relax_normals = F.facemask(M.V, geo_normals(M.V, M.T))       # pháp tuyến vùng mặt theo hình học đã hàn (hết facet cứng)
    N = M.final_normals(keep_old=bool(a.keep_old_normals))
    V, T, UVc, UVv = M.V, M.T, M.UVc, M.UVv
    uv_gap = float(np.abs(UVc - UVv[T]).max())
    orig = np.where(M.tag == Mesh.TAG_OLD, np.arange(len(V)), -1).astype(np.int32)
    stats.update(tris=int(len(T)), verts=int(len(V)), tris_near_budget=a.tris_max, uv_corner_gap=uv_gap,
                 old_verts_exact=int((orig >= 0).sum()), old_verts_moved=int((M.tag == Mesh.TAG_MOVED).sum()),
                 sub_verts=int((M.tag == Mesh.TAG_SUB).sum()), hand_verts=int((M.tag == Mesh.TAG_HAND).sum()), lid_verts=int((M.tag == Mesh.TAG_LID).sum()),
                 lod_skip_tris=int(M.lodSkip.sum()),
                 bbox_min_cm=V.min(0).round(3).tolist(), bbox_max_cm=V.max(0).round(3).tolist(), seconds=round(time.time() - t0, 1))
    pos = R.to_gltf(V).astype(np.float32)
    nrm = R.dir_to_gltf(N).astype(np.float32)
    Wn = M.W / np.maximum(M.W.sum(1, keepdims=True), 1e-9)
    order = np.argsort(-Wn, axis=1, kind='stable')
    Ws = np.take_along_axis(Wn, order, 1).astype(np.float32)
    Js = np.take_along_axis(M.J, order, 1).astype(np.uint8)
    morph = R.dir_to_gltf(Dm).astype(np.float32)                       # (12, N, 3)
    arrs = [('pos', pos), ('nrm', nrm), ('uv', UVv.astype(np.float32)), ('joints', Js), ('weights', Ws), ('tris', T.astype(np.uint32)),
            ('morph', np.ascontiguousarray(morph)), ('orig', orig), ('lodSkip', M.lodSkip.astype(np.uint8))]
    stats['neck_z'] = float(R.joint('neck')[2])                      # mốc vùng đầu của bản xa (scripts/char-inject.mjs)
    meta = dict(rig=a.rig, joints=R.joints, morphs=MORPHS, s=R.s, c=R.c.tolist(), unit=getattr(R, 'k', 1.0), frame="pos/nrm/morph trong đơn vị chuẩn hoá v' = (W − c)/s, trục glTF (x, y lên, z trước)",
                stats=stats, buffers=[dict(name=n, dtype=str(x.dtype), shape=list(x.shape)) for n, x in arrs])
    size = write_charmesh(a.out, meta, [x for _, x in arrs])
    log('XUẤT %s (%d KB): %d đỉnh · %d tam giác · lệch uv góc/đỉnh %.2e · đỉnh gốc giữ nguyên toạ độ %d, đã dịch %d' % (
        a.out, size // 1024, len(V), len(T), uv_gap, stats['old_verts_exact'], stats['old_verts_moved']))
    log('STATS %s' % json.dumps(stats, ensure_ascii=False))
    if a.render:
        gcl.fix_materials(R.ob)
        shots = []
        for h in hands:
            Wj = np.array(h['wrist']); ah = np.array(h['axis']); pa = np.array(h['palm']); th = np.array(h['thumb'])
            tg = (Wj + ah * 9.5).tolist(); nm = h['side']
            for tag, d in (('palm', unit(pa - 0.9 * np.array([0, 0, 1.0]) + 0.35 * th)), ('back', -pa), ('thumb', th), ('3q', unit(0.75 * pa + 0.45 * th + 0.3 * ah))):
                for mode in ('textured', 'clay'):
                    shots.append(dict(name='h_%s_%s_%s' % (nm, tag, mode), mode=mode, target=tg, dir=d.tolist(), radius=11.5, lens=60))
        if F is not None:
            em = F.eye_mid
            tg = (em + np.array([0, 0, -2.6])).tolist()
            for tag, d, r, t in (('front', (0, -1, 0), 9.5, tg), ('3q', unit((0.6, -0.8, 0.12)), 9.5, tg), ('eyes', (0, -1, 0), 3.6, em.tolist()),
                                 ('eyes3q', unit((0.55, -0.8, 0.15)), 3.6, em.tolist()), ('nosemouth', (0, -1, 0), 3.4, (F.nose + np.array([0, 0, -1.4])).tolist()),
                                 ('side', (1, 0, 0), 9.5, tg)):
                for mode in ('textured', 'clay'):
                    shots.append(dict(name='f_%s_%s' % (tag, mode), mode=mode, target=t, dir=np.asarray(d).tolist(), radius=r, lens=85))
        files = quick_render(a.render, a.rig, V, T, UVc, N, R.ob.data.materials[0], shots, samples=a.samples)
        log('RENDER %d ảnh → %s' % (len(files), a.render))
    log('DONE %.1f s' % (time.time() - t0))


if __name__ == '__main__':
    main()
