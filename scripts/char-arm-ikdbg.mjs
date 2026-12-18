// ============================================================================
//  char-arm-ikdbg.mjs — CHỈ ĐỌC: chẩn đoán một thời điểm của một clip trên file xuất ra (so từng kênh quay tay với bản gốc).
//    node scripts/char-arm-ikdbg.mjs --rig npc_nu --clip bow --src lod --side Left --t 1.4354 [--dir <thư mục file xuất ra>]
// ============================================================================
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadSk, localAt, worldAt, evalChannel, qAngle, vdist } from './char-arm-fk.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const flag = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const RIG = flag('--rig', 'npc_nu'), CLIP = flag('--clip', 'bow'), SRC = flag('--src', 'lod'), SIDE = flag('--side', 'Left'), T = +flag('--t', '0');
const DIR = path.resolve(ROOT, flag('--dir', `output/flora-char-2026-11-25/charfix/arms/${RIG}/candid-ik`)), ORIG = path.resolve(ROOT, 'public/models');
const v = SRC === 'anim' ? '.anim' : '.lod';
const oLod = await loadSk(path.join(ORIG, RIG + '.lod.glb')), a = await loadSk(path.join(ORIG, RIG + v + '.glb')), b = await loadSk(path.join(DIR, RIG + v + '.glb'));
const oc = a.clips.find((c) => c.name === CLIP), nc = b.clips.find((c) => c.name === CLIP);
if (!oc || !nc) { console.error('thiếu clip'); process.exit(2); }
const lo = localAt(oLod, { channels: oc.channels.map((ch) => ({ ...ch, node: oLod.nameIdx.get(ch.nodeName) ?? -1 })) }, T);
const ln = localAt(oLod, { channels: nc.channels.map((ch) => ({ ...ch, node: oLod.nameIdx.get(ch.nodeName) ?? -1 })) }, T);
console.log(`clip ${CLIP} (${SRC}) t = ${T} s · file: ${path.relative(ROOT, path.join(DIR, RIG + v + '.glb'))}`);
for (const bone of ['Shoulder', 'Arm', 'ForeArm', 'Hand']) {
  const co = oc.channels.find((c) => c.nodeName === SIDE + bone && c.path === 'rotation'), cn = nc.channels.find((c) => c.nodeName === SIDE + bone && c.path === 'rotation');
  const keys = (ch, arr) => { const i = ch.times.findIndex((x) => x >= T); return arr.slice(Math.max(0, i - 3), i + 3).map((x, k) => `${x.toFixed(4)}`).join(' '); };
  const nearK = (ch) => { const i = ch.times.findIndex((x) => x >= T); return ch.times.slice(Math.max(0, i - 3), i + 3).map((x) => x.toFixed(4)).join(' '); };
  const qo = evalChannel(co, T), qn = evalChannel(cn, T);
  console.log(`${(SIDE + bone).padEnd(13)} lệch quay cục bộ ${bone === 'Shoulder' ? '0.000' : (qAngle(qo, qn) * 180 / Math.PI).toFixed(3)}° · khoá gốc quanh t: [${nearK(co)}] (${co.times.length}) · khoá mới quanh t: [${nearK(cn)}] (${cn.times.length})`);
}
const Wo = worldAt(oLod, lo), Wn = worldAt(oLod, ln);
for (const n of [SIDE + 'Arm', SIDE + 'ForeArm', SIDE + 'Hand']) console.log(`${n.padEnd(13)} lệch vị trí thế giới ${(vdist(Wo.pos[oLod.nameIdx.get(n)], Wn.pos[oLod.nameIdx.get(n)]) * 1000).toFixed(2)} mm`);
