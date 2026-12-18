// ============================================================================
//  char-arm-ikdbg2.mjs — CHỈ ĐỌC: so kênh quay của file XUẤT RA với ỨNG VIÊN trong một khoảng thời gian (khoá, giá trị, nội suy).
//    node scripts/char-arm-ikdbg2.mjs --rig npc_nu --clip sit --src lod --node LeftArm --t0 9.9 --t1 10.2 [--arms <candid>] [--dir <candid-ik>]
// ============================================================================
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadSk, evalChannel, qAngle } from './char-arm-fk.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const flag = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const RIG = flag('--rig', 'npc_nu'), CLIP = flag('--clip', 'sit'), SRC = flag('--src', 'lod'), NODE = flag('--node', 'LeftArm');
const T0 = +flag('--t0', '0'), T1 = +flag('--t1', '1');
const A = path.resolve(ROOT, flag('--arms', `output/flora-char-2026-11-25/charfix/arms/${RIG}/candid`)), B = path.resolve(ROOT, flag('--dir', `output/flora-char-2026-11-25/charfix/arms/${RIG}/candid-ik`));
const v = SRC === 'anim' ? '.anim' : '.lod';
const a = await loadSk(path.join(A, RIG + v + '.glb')), b = await loadSk(path.join(B, RIG + v + '.glb'));
const ca = a.clips.find((c) => c.name === CLIP)?.channels.find((c) => c.nodeName === NODE && c.path === 'rotation');
const cb = b.clips.find((c) => c.name === CLIP)?.channels.find((c) => c.nodeName === NODE && c.path === 'rotation');
if (!ca || !cb) { console.error('thiếu kênh'); process.exit(2); }
console.log(`${RIG}${v} · clip ${CLIP} · ${NODE}.rotation · ứng viên ${ca.times.length} khoá, xuất ra ${cb.times.length} khoá · khoảng ${T0}…${T1}s`);
const keys = (ch) => Array.from(ch.times).map((t, i) => ({ t, q: Array.from(ch.vals.subarray(i * 4, i * 4 + 4)).map((x) => +x.toFixed(4)), raw: Array.from(ch.raw.subarray(i * 4, i * 4 + 4)) })).filter((k) => k.t >= T0 && k.t <= T1);
const ka = keys(ca), kb = keys(cb);
for (const k of kb) {
  const same = ka.find((x) => Math.abs(x.t - k.t) < 1e-9);
  const type = !same ? 'THÊM' : same.raw.join(',') === k.raw.join(',') ? 'gốc (nguyên bit)' : 'GỐC BỊ ĐỔI';
  const orig = evalChannel(ca, k.t);
  console.log(`  t=${k.t.toFixed(6)} [${type}${same ? '' : ' · lệch giá trị gốc nội suy ' + (qAngle(k.q, orig) * 180 / Math.PI).toFixed(2) + '°'}] q=[${k.q.join(', ')}]`);
}
let worst = 0, at = null;
for (let t = T0; t <= T1; t += (T1 - T0) / 400) { const e = qAngle(evalChannel(ca, t), evalChannel(cb, t)); if (e > worst) { worst = e; at = t; } }
console.log(`  lệch nội suy ứng viên↔xuất ra trong khoảng: lớn nhất ${(worst * 180 / Math.PI).toFixed(3)}° tại t=${at.toFixed(4)}`);
