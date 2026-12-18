// ============================================================================
//  char-arm-ikdev.mjs — CHỈ ĐỌC: đo độ lệch TRS nghỉ của từng node giữa rig gốc và ứng viên kéo tay (để đặt ngưỡng kiểm).
//    node scripts/char-arm-ikdev.mjs --rig npc_nu
// ============================================================================
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadSk, qAngle, vdist } from './char-arm-fk.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const flag = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
for (const rig of flag('--rig', 'npc_nu').split(',')) {
  for (const [v, f] of [['.lod', '.lod.glb'], ['', '.glb']]) {
    const a = await loadSk(path.join(ROOT, 'public/models', rig + f)), b = await loadSk(path.join(ROOT, 'output/flora-char-2026-11-25/charfix/arms', rig, 'candid', rig + f));
    let mr = 0, mt = 0, ms = 0; const rows = [];
    for (let i = 0; i < a.nodes.length; i++) {
      const r = qAngle(a.rest[i].q, b.rest[i].q), t = vdist(a.rest[i].t, b.rest[i].t), s = Math.abs(a.rest[i].s[0] - b.rest[i].s[0]);
      const rel = t / Math.max(1e-9, Math.hypot(...a.rest[i].t));
      mr = Math.max(mr, r); mt = Math.max(mt, rel); ms = Math.max(ms, s);
      if (r > 1e-9 || rel > 1e-9 || s > 1e-12) rows.push(`${a.nodes[i].getName()}: quay ${r.toExponential(1)} · tịnh tiến ${t.toExponential(1)} (tương đối ${rel.toExponential(1)}) · tỉ lệ ${s.toExponential(1)}`);
    }
    console.log(`${rig}${v}: lệch lớn nhất — quay ${mr.toExponential(2)} rad · tịnh tiến tương đối ${mt.toExponential(2)} · tỉ lệ ${ms.toExponential(2)} · node lệch: ${rows.length}`);
    for (const r of rows) console.log('   ' + r);
    void fs;
  }
}
