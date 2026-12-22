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
// still = khớp giữ nguyên dáng nghỉ (bỏ kênh hoạt ảnh)
// [tên mới, tên trong file, lặp có trôi gốc?] — clip không liệt kê bị bỏ (horse_Turn_* xoay cả gốc: game tự xoay)
export const FAUNA = {
  dog: { tris: 7000, clips: [['idle', 'dog_idle'], ['walk', 'dog_walk', 1], ['run', 'dog_run', 1], ['eat', 'dog_eat'], ['happy', 'dog_wag_tail']] }, // dog_dog_squat / dog_dog_over: ảnh kiểm cho thấy KHÔNG ngồi / nằm → bỏ
  cat: { tris: 5000, clips: [['idle', 'cat_idle'], ['idle2', 'cat_idle2'], ['walk', 'cat_walk', 1], ['run', 'cat_run', 1], ['sleep', 'cat_sleep'], ['happy', 'cat_act_cute']] },
  buffalo: { tris: 8000, clips: [['idle', 'cattle_idle'], ['idle2', 'cattle_idle01'], ['eat', 'cattle_idle02'], ['walk', 'cattle_Fwalk', 1], ['run', 'cattle_Frun', 1], ['alert', 'cattle_alert']] },
  horse: { tris: 12000, err: 0.004, clips: [['idle', 'horse_Idle'], ['idle2', 'horse_Idle1'], ['walk', 'horse_Walk', 1], ['run', 'horse_Canter', 1]] },
  deer: { tris: 6000, clips: [['idle', 'deer_idle'], ['eat', 'deer_idle01'], ['walk', 'deer_walk', 1], ['run', 'deer_run', 1]] },
  // cáo trắng (22/12): đi / chạy lấy từ 2 file Meshy TẶNG kèm rig (cùng bộ xương) → không tốn 6 credit
  fox: { tris: 6000, extra: [['a_fox.walking.glb', 'Walking'], ['a_fox.running.glb', 'Running']], clips: [['idle', 'fox_idle'], ['idle2', 'fox_sit'], ['eat', 'fox_sniff_with_head_down'], ['happy', 'fox_stretch'], ['walk', 'Walking', 1], ['run', 'Running', 1]] },
  // 7 con của 200 Agent credit (22/12, manifest §9): file tải từ web gộp sẵn mọi clip cùng hệ trục → không cần `extra`
  nghe: { tris: 8000, clips: [['idle', 'dog_dog_over'], ['idleb', 'leopard_idle'], ['idle2', 'fox_mon_xiaohuli_01_sit'], ['happy', 'fox_mon_xiaohuli_01_idle1'], ['walk', 'Walking', 1], ['run', 'Running', 1]] },
  tiger: { tris: 8000, clips: [['idle', 'leopard_idle'], ['alert', 'leopard_skill_tuntiannadi_loop'], ['lie', 'leopard_lying'], ['walk', 'Walking', 1], ['run', 'Running', 1]] },
  panda: { still: /tail/i, tris: 12000, err: 0.004, clips: [['idle', 'cattle_idle'], ['idle2', 'fox_mon_xiaohuli_01_sit'], ['lie', 'leopard_lying'], ['eat', 'fox_mon_xiaohuli_01_xiuwen'], ['eat2', 'cattle_idle02'], ['walk', 'Walking', 1], ['run', 'Running', 1]] },
  goat: { tris: 6000, clips: [['idle', 'deer_idle'], ['eat', 'deer_idle01'], ['happy', 'fawn_idle01'], ['alert', 'cattle_alert'], ['walk', 'Walking', 1], ['run', 'Running', 1]] },
  qilin: { tris: 9000, clips: [['idle', 'deer_idle'], ['idleb', 'horse_Idle'], ['eat', 'deer_idle01'], ['alert', 'cattle_alert'], ['walk', 'Walking', 1], ['run', 'Running', 1]] },
  pig: { tris: 6000, clips: [['idle', 'cattle_idle'], ['eat', 'fox_mon_xiaohuli_01_xiuwen'], ['eat2', 'cattle_idle02'], ['alert', 'cattle_alert'], ['lie', 'leopard_lying'], ['walk', 'Walking', 1], ['run', 'Running', 1]] },
  wolf: { tris: 7000, clips: [['idle', 'wolf_idle'], ['idleb', 'wolf_idle1'], ['alert', 'wolf_alert'], ['alert2', 'wolf_idle_fight'], ['eat', 'fox_mon_xiaohuli_01_xiuwen'], ['walk', 'Walking', 1], ['run', 'Running', 1]] },
  rabbit: { tris: 3500, clips: [['idle', 'rabbit_Idle'], ['alert', 'rabbit_ANIM_Rabbit_IdleAlertBreathe'], ['look', 'rabbit_ANIM_Rabbit_IdleAlertLookAround'], ['eat', 'rabbit_ANIM_Rabbit_IdleSniffleAround'], ['walk', 'rabbit_ANIM_Rabbit_1Hop', 1], ['run', 'rabbit_ANIM_Rabbit_Gallop', 1]] },
};
const glbTris = (f) => { const bf = fs.readFileSync(f), j = JSON.parse(bf.slice(20, 20 + bf.readUInt32LE(12)).toString()); let t = 0; for (const m of j.meshes || []) for (const pr of m.primitives) t += (pr.indices != null ? j.accessors[pr.indices].count : j.accessors[pr.attributes.POSITION].count) / 3; return Math.round(t); };
const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const ids = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(FAUNA);
  for (const id of ids) {
    const F = FAUNA[id]; if (!F) { console.log('bỏ id lạ', id); continue; }
    const doc = await io.read(path.join(RAW, `a_${id}.anim.glb`)), root = doc.getRoot();
    for (const [f, name] of F.extra || []) { // ghép clip từ file khác cùng xương (khớp theo tên nút)
      const d2 = await io.read(path.join(RAW, f)), src = d2.getRoot().listAnimations().find((x) => x.getName() === name), byName = new Map(root.listNodes().map((n) => [n.getName(), n]));
      const A = doc.createAnimation(name), buf = root.listBuffers()[0], acc = new Map(); let miss = 0;
      const cp = (x) => { if (!acc.has(x)) acc.set(x, doc.createAccessor().setType(x.getType()).setArray(x.getArray().slice()).setNormalized(x.getNormalized()).setBuffer(buf)); return acc.get(x); };
      for (const ch of src.listChannels()) { const n = byName.get(ch.getTargetNode().getName()); if (!n) { miss++; continue; } const s0 = ch.getSampler(), s = doc.createAnimationSampler().setInput(cp(s0.getInput())).setOutput(cp(s0.getOutput())).setInterpolation(s0.getInterpolation()); A.addSampler(s).addChannel(doc.createAnimationChannel().setTargetNode(n).setTargetPath(ch.getTargetPath()).setSampler(s)); }
      if (miss) console.log(`  ${id} ${name}: ${miss} kênh không khớp tên nút`);
      // file đi/chạy để khung xương đứng thẳng, file clip thư viện xoay khung 90° quanh X → quy kênh của khớp gốc về trục cha của file chính (thiếu bước này cáo cắm đầu xuống đất khi đi)
      const mul = (p, q) => [p[3] * q[0] + p[0] * q[3] + p[1] * q[2] - p[2] * q[1], p[3] * q[1] - p[0] * q[2] + p[1] * q[3] + p[2] * q[0], p[3] * q[2] + p[0] * q[1] - p[1] * q[0] + p[2] * q[3], p[3] * q[3] - p[0] * q[0] - p[1] * q[1] - p[2] * q[2]], inv = (q) => [-q[0], -q[1], -q[2], q[3]];
      const parentQ = (D, n) => { for (const p of D.getRoot().listNodes()) if (p.listChildren().includes(n)) return p.getWorldRotation(); return [0, 0, 0, 1]; };
      const J2 = new Set(d2.getRoot().listSkins()[0].listJoints());
      for (const n2 of J2) { if ([...J2].some((j) => j.listChildren().includes(n2))) continue;
        const n = byName.get(n2.getName()), Q = mul(inv(parentQ(doc, n)), parentQ(d2, n2)); if (Math.abs(Q[3]) > 0.9999) continue;
        for (const ch of A.listChannels()) { if (ch.getTargetNode() !== n || ch.getTargetPath() === 'scale') continue;
          const o = ch.getSampler().getOutput(), rot = ch.getTargetPath() === 'rotation', N = rot ? 4 : 3, out = new Float32Array(o.getCount() * N), e = [];
          for (let i = 0; i < o.getCount(); i++) { o.getElement(i, e); out.set(rot ? mul(Q, e) : mul(mul(Q, [e[0], e[1], e[2], 0]), inv(Q)).slice(0, 3), i * N); }
          ch.getSampler().setOutput(doc.createAccessor().setType(o.getType()).setArray(out).setBuffer(buf)); }
        console.log(`  ${id} ${name}: quy trục khớp gốc «${n.getName()}» (lệch ${(2 * Math.acos(Math.min(1, Math.abs(Q[3]))) * 57.2958).toFixed(0)}°)`); }
    }
    const skin = root.listSkins()[0], joints = new Set(skin.listJoints());
    // xương gốc = khớp không có cha là khớp
    const parentOf = new Map(); for (const n of root.listNodes()) for (const c of n.listChildren()) parentOf.set(c, n);
    const rootJ = [...joints].filter((j) => !joints.has(parentOf.get(j)));
    const keep = new Map(F.clips.map(([to, from, loop]) => [from, { to, loop }]));
    let drift = [];
    if (F.still) for (const a of root.listAnimations()) for (const ch of a.listChannels()) if (F.still.test(ch.getTargetNode()?.getName() || '')) ch.dispose(); // đuôi ngắn (gấu trúc): clip mèo / báo vểnh đuôi làm kéo dài → giữ dáng nghỉ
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
