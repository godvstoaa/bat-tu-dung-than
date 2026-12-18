# -*- coding: utf-8 -*-
"""
gen_char_morphsheet.py — ảnh 12 MORPH KHUÔN MẶT ở đúng 1.0, lấy từ file `.charmesh` (đúng dữ liệu đã chèn vào GLB
ứng viên — không dựng lại lưới): mỗi morph một khối 2 hàng «TRUNG TÍNH (0) | +1.0», cùng 4 góc nhìn:
chính diện màu · 3/4 màu · nghiêng màu · chính diện đất sét. Chỉ ảnh mặt.
Ghép thành contact sheet:  node scripts/char-sheet.mjs --rig hero_m --morph <thư mục ảnh này> --out <thư mục sheet>

    blender -b --python scripts/blender/gen_char_morphsheet.py -- --mesh <file.charmesh> --out <thư mục ảnh> \
        [--models public/models] [--rig hero_m] [--samples 12] [--size 420]

Ghi `<out>/<rig>/morphstats.json`: độ dịch lớn nhất (cm) + số đỉnh bị dịch của từng morph. Không ghi gì vào public/.
Docs: docs/designs/NHAN-VAT-SUA-BLENDER-2026-11-25.md.
"""
import os
import sys
import json
import struct
import argparse
import time
import numpy as np
import bpy

HERE = os.path.dirname(os.path.abspath(__file__))
if HERE not in sys.path:
    sys.path.insert(0, HERE)
from gen_char_lib import Rig, geo_normals, MORPHS, EYES_RAW, quick_render, weld, group_rep  # noqa: E402
import gen_char_look as gcl  # noqa: E402  (fix_materials · Look)
from gen_char_face import head_bones  # noqa: E402

DT = {'float32': np.float32, 'uint8': np.uint8, 'uint16': np.uint16, 'uint32': np.uint32, 'int32': np.int32}
VIEWS = (('tex_front', 'textured', (0.0, -1.0, 0.0)), ('tex_3q', 'textured', (0.6, -0.8, 0.12)),
         ('tex_side', 'textured', (1.0, 0.0, 0.0)), ('clay_front', 'clay', (0.0, -1.0, 0.0)))


def read_charmesh(path):
    """`.charmesh` = magic 'HQCM' | uint32 jsonLen | JSON (đệm cho bội số của 4 byte) | buffer theo thứ tự meta['buffers']."""
    b = open(path, 'rb').read()
    if b[:4] != b'HQCM':
        raise RuntimeError('%s không phải file .charmesh' % path)
    jl = struct.unpack('<I', b[4:8])[0]
    meta = json.loads(b[8:8 + jl].decode('utf8'))
    off, out = 8 + jl, {}
    for d in meta['buffers']:
        n = int(np.prod(d['shape']))
        dt = DT[d['dtype']]
        out[d['name']] = np.frombuffer(b, dtype=dt, count=n, offset=off).reshape(d['shape']).copy()
        off += n * np.dtype(dt).itemsize
    return meta, out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--mesh', required=True)
    ap.add_argument('--out', required=True)
    ap.add_argument('--models', default='public/models')
    ap.add_argument('--rig', default='hero_m')
    ap.add_argument('--samples', type=int, default=12)
    ap.add_argument('--size', type=int, default=420)
    a = ap.parse_args(sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else [])
    t0 = time.time()
    R = Rig(a.models, a.rig)
    meta, A = read_charmesh(a.mesh)
    if meta.get('morphs') != MORPHS or 'morph' not in A:
        raise RuntimeError('file .charmesh không có đúng 12 morph theo thứ tự chuẩn: %s' % (meta.get('morphs'),))
    c = np.array(meta['c'], np.float64)
    s = float(meta['s'])

    def to_blender(g):                                                        # glTF (x, y lên, +z trước) → Blender cm (x, y sau, z lên)
        return np.stack([g[..., 0], -g[..., 2], g[..., 1]], axis=-1)

    P0 = c + s * to_blender(A['pos'].astype(np.float64))                      # cm, đủ đỉnh (chưa hàn)
    D0 = s * to_blender(A['morph'].astype(np.float64))                        # (12, N, 3) cm
    T0 = A['tris'].astype(np.int64)
    UVc = A['uv'][T0].astype(np.float64)                                      # uv glTF theo GÓC tam giác (giữ nguyên khi hàn đỉnh)
    # HÀN các đỉnh trùng vị trí (lưới Meshy tách đỉnh theo cạnh tam giác): trên lưới tách đỉnh Blender 5.x bỏ qua pháp tuyến
    # tuỳ chỉnh → mặt cong (má, mũi) render thành «khối» từng tam giác. uv theo góc giữ nguyên → không mở đường nối uv.
    w = weld(P0)
    nw = int(w.max()) + 1
    rep = group_rep(w, nw, len(P0))                                         # rep[g] = chỉ số đỉnh nhỏ nhất của nhóm g
    order = np.argsort(rep, kind='stable')
    uids = rep[order]                                                       # đỉnh đại diện từng nhóm (tăng dần)
    newid = np.empty(nw, np.int64)
    newid[order] = np.arange(nw)
    gid = newid[w]                                                          # id đỉnh mới của TỪNG đỉnh gốc
    counts = np.bincount(gid, minlength=len(uids)).astype(np.float64)
    P = P0[uids]
    T = gid[T0]
    Dm = np.stack([np.stack([np.bincount(gid, weights=D0[k][:, ax], minlength=len(uids)) for ax in range(3)], axis=1) for k in range(12)]) / counts[None, :, None]
    # chỉ giữ đỉnh còn được tam giác dùng: đỉnh lỏng lẻo của lưới gốc (master có) không có pháp tuyến → Blender 5.x crash khi đặt pháp tuyến tuỳ chỉnh
    Dm_full = Dm
    used = np.unique(T)
    if len(used) < len(P):
        remap = np.full(len(P), -1, np.int64)
        remap[used] = np.arange(len(used))
        P, T, Dm = P[used], remap[T], Dm[:, used]
    # bỏ tam giác SUY BIẾN sau khi hàn (hai góc cùng một đỉnh, diện tích 0 — có sẵn trong lưới Meshy): Blender 5.x crash khi đặt
    # pháp tuyến tuỳ chỉnh trên lưới có vòng lặp trùng (đã tái hiện trên master: lần dựng thứ 3 → EXCEPTION_ACCESS_VIOLATION)
    dup = (T[:, 0] == T[:, 1]) | (T[:, 1] == T[:, 2]) | (T[:, 0] == T[:, 2])
    if dup.any():
        T, UVc = T[~dup], UVc[~dup]
        print('bỏ %d tam giác suy biến sau khi hàn' % int(dup.sum()))
    spread = float(max(np.abs(D0[k] - Dm_full[k][gid]).max() for k in range(12)))   # các đỉnh cùng nhóm phải nhận cùng độ dịch (trước khi lọc đỉnh lỏng)
    # tâm mắt (chỉ để khung ảnh): trung vị 3 đỉnh ĐẦU gần tâm mắt nhất trong atlas (EYES_RAW của characters.js)
    HB = head_bones(R)
    head = np.array([R.joints[j] in HB for j in A['joints'][:, 0]])
    uv = A['uv'].astype(np.float64)
    eyes = []
    for e in EYES_RAW.get(a.rig, []):
        cc = np.array(e[:2], np.float64)
        idx = np.argsort(np.hypot(uv[:, 0] - cc[0], uv[:, 1] - cc[1]) + (~head) * 1e3)[:3]
        eyes.append(np.median(P0[idx], axis=0))
    em = np.mean(eyes, axis=0) if eyes else P0[head].mean(0)
    tg = (em + np.array([0.0, 0.0, -2.6])).tolist()
    gcl.fix_materials(R.ob)
    mat = R.ob.data.materials[0]
    files, stats = [], {}
    for nm, k in [('neutral', None)] + [(n, i) for i, n in enumerate(MORPHS)]:
        Pk = P if k is None else P + Dm[k]
        if k is not None:
            ln = np.linalg.norm(Dm[k], axis=1)
            stats[nm] = dict(max_cm=round(float(ln.max()), 3), verts=int((ln > 1e-4).sum()),
                             max_axis_cm=[round(float(x), 3) for x in np.abs(Dm[k]).max(0)])
        Nb = geo_normals(Pk, T)
        bad = ~np.isfinite(Nb).all(1) | (np.linalg.norm(Nb, axis=1) < 0.5)
        Nb[bad] = (0.0, 0.0, 1.0)
        shots = [dict(name='ms_%s_%s' % (nm, tag), mode=mode, target=tg, dir=list(d), radius=9.5, lens=85) for tag, mode, d in VIEWS]
        files += quick_render(a.out, a.rig, Pk, T, UVc, Nb, mat, shots, samples=a.samples, size=a.size)
    with open(os.path.join(a.out, a.rig, 'morphstats.json'), 'w', encoding='utf8') as f:
        json.dump(dict(rig=a.rig, mesh=os.path.abspath(a.mesh), morphs=MORPHS, stats=stats, welded=int(len(P0) - len(uids)), weld_spread_cm=round(spread, 6),
                       files=[os.path.basename(x) for x in files]), f, ensure_ascii=False, indent=1)
    print('MORPH_DONE rig=%s images=%d seconds=%.1f welded=%d spread=%.1e stats=%s' % (a.rig, len(files), time.time() - t0, len(P0) - len(uids), spread, json.dumps(stats)))


if __name__ == '__main__':
    main()
