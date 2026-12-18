// Đóng gói thú Meshy 12/2026 (docs/MESHY-CREDIT-2026-12-MANIFEST.md §7) → public/models/fauna_<id>.glb
//   node scripts/fauna-pack.mjs [dog cat …]
// Nguồn: assets-meshy/raw-2026-12/a_<id>.anim.glb (20k tg, xương 4 chân Meshy, clip đã gộp). Các bước:
//  1) đổi tên clip về tên chung (idle, walk, run, …) để src/game/fauna/ không phải biết tên riêng từng loài
//  2) clip lặp có trôi gốc (đi/chạy/nhảy) → bỏ độ trôi tuyến tính của rãnh dời vị trí xương gốc (game tự dời con vật)
//  3) giản lược giữ trọng số da tới TRIS; texture WebP 1024; nén meshopt; gộp khoá hoạt ảnh gần nhau.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
const ROOT = process.cwd(), RAW = path.join(ROOT, 'assets-meshy', 'raw-2026-12'), OUT = path.join(ROOT, 'public', 'models');
const TMP = path.join(ROOT, 'output', 'meshy-integrate-2026-12-18', 'fauna'); fs.mkdirSync(TMP, { recursive: true });
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const cli = path.join(ROOT, 'node_modules', '@gltf-transform', 'cli', 'bin', 'cli.js');
const run = (...a) => execFileSync(process.execPath, [cli, ...a], { stdio: 'pipe' }).toString();
// [tên mới, tên trong file, lặp có trôi gốc?] — clip không liệt kê bị bỏ (horse_Turn_* xoay cả gốc: game tự xoay)
export const FAUNA = {
  dog: { tris: 7000, clips: [['idle', 'dog_idle'], ['walk', 'dog_walk', 1], ['run', 'dog_run', 1], ['eat', 'dog_eat'], ['happy', 'dog_wag_tail']] }, // dog_dog_squat / dog_dog_over: ảnh kiểm cho thấy KHÔNG ngồi / nằm → bỏ
  cat: { tris: 5000, clips: [['idle', 'cat_idle'], ['idle2', 'cat_idle2'], ['walk', 'cat_walk', 1], ['run', 'cat_run', 1], ['sleep', 'cat_sleep'], ['happy', 'cat_act_cute']] },
  buffalo: { tris: 8000, clips: [['idle', 'cattle_idle'], ['idle2', 'cattle_idle01'], ['eat', 'cattle_idle02'], ['walk', 'cattle_Fwalk', 1], ['run', 'cattle_Frun', 1], ['alert', 'cattle_alert']] },
  horse: { tris: 12000, err: 0.004, clips: [['idle', 'horse_Idle'], ['idle2', 'horse_Idle1'], ['walk', 'horse_Walk', 1], ['run', 'horse_Canter', 1]] },
  deer: { tris: 6000, clips: [['idle', 'deer_idle'], ['eat', 'deer_idle01'], ['walk', 'deer_walk', 1], ['run', 'deer_run', 1]] },
  rabbit: { tris: 3500, clips: [['idle', 'rabbit_Idle'], ['alert', 'rabbit_ANIM_Rabbit_IdleAlertBreathe'], ['look', 'rabbit_ANIM_Rabbit_IdleAlertLookAround'], ['eat', 'rabbit_ANIM_Rabbit_IdleSniffleAround'], ['walk', 'rabbit_ANIM_Rabbit_1Hop', 1], ['run', 'rabbit_ANIM_Rabbit_Gallop', 1]] },
};
const glbTris = (f) => { const bf = fs.readFileSync(f), j = JSON.parse(bf.slice(20, 20 + bf.readUInt32LE(12)).toString()); let t = 0; for (const m of j.meshes || []) for (const pr of m.primitives) t += (pr.indices != null ? j.accessors[pr.indices].count : j.accessors[pr.attributes.POSITION].count) / 3; return Math.round(t); };
const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const ids = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(FAUNA);
  for (const id of ids) {
    const F = FAUNA[id]; if (!F) { console.log('bỏ id lạ', id); continue; }
    const doc = await io.read(path.join(RAW, `a_${id}.anim.glb`)), root = doc.getRoot();
    const skin = root.listSkins()[0], joints = new Set(skin.listJoints());
    // xương gốc = khớp không có cha là khớp
    const parentOf = new Map(); for (const n of root.listNodes()) for (const c of n.listChildren()) parentOf.set(c, n);
    const rootJ = [...joints].filter((j) => !joints.has(parentOf.get(j)));
    const keep = new Map(F.clips.map(([to, from, loop]) => [from, { to, loop }]));
    let drift = [];
    for (const a of root.listAnimations()) {
      const k = keep.get(a.getName()); if (!k) { a.dispose(); continue; }
      a.setName(k.to);
      if (!k.loop) continue;
      for (const ch of a.listChannels()) {
        if (ch.getTargetPath() !== 'translation' || !rootJ.includes(ch.getTargetNode())) continue;
        const s = ch.getSampler(), inp = s.getInput().getArray(), outA = s.getOutput(), v = outA.getArray().slice(), n = inp.length;
        const T = inp[n - 1] - inp[0] || 1, d = [0, 1, 2].map((c) => v[(n - 1) * 3 + c] - v[c]);
        for (let i = 0; i < n; i++) { const f = (inp[i] - inp[0]) / T; for (let c = 0; c < 3; c++) v[i * 3 + c] -= d[c] * f; }
        outA.setArray(v); drift.push(`${k.to}:${Math.hypot(...d).toFixed(2)}`);
      }
    }
    const raw = path.join(TMP, `${id}.raw.glb`), simp = path.join(TMP, `${id}.simp.glb`), rs = path.join(TMP, `${id}.rs.glb`), dst = path.join(OUT, `fauna_${id}.glb`);
    await io.write(raw, doc);
    const t0 = glbTris(raw);
    run('simplify', raw, simp, '--ratio', String(Math.min(1, F.tris / t0)), '--error', String(F.err || 0.02));
    run('resample', simp, rs, '--tolerance', '0.002');
    run('optimize', rs, dst, '--texture-compress', 'webp', '--texture-size', '1024', '--compress', 'meshopt', '--simplify', 'false');
    console.log(`fauna_${id}: ${t0} → ${glbTris(dst)} tg · ${(fs.statSync(dst).size / 1e6).toFixed(2)} MB · clip ${F.clips.map((c) => c[0]).join(' ')} · bỏ trôi ${drift.join(' ')}`);
  }
}
