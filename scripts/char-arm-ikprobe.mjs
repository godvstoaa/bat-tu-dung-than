// ============================================================================
//  char-arm-ikprobe.mjs — CHỈ ĐỌC: đo cấu trúc file của rig trước khi nướng IK (kiểu accessor của kênh hoạt hình,
//  tên khớp + cha, node gốc, tỉ lệ, số đỉnh, thời điểm khoá từng kênh quay tay). Không ghi gì vào public/models.
//    node scripts/char-arm-ikprobe.mjs --rigs npc_nu,npc_villager,npc_ba,hero_f --src public/models [--json <file>]
// ============================================================================
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadSk, io } from './char-arm-fk.mjs';
import { NodeIO } from '@gltf-transform/core';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const flag = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const RIGS = flag('--rigs', 'npc_nu').split(',').map((s) => s.trim()).filter(Boolean);
const SRC = path.resolve(ROOT, flag('--src', 'public/models'));
const JSON_OUT = flag('--json', '') ? path.resolve(ROOT, flag('--json', '')) : '';
const CT = { 5120: 'i8', 5121: 'u8', 5122: 'i16', 5123: 'u16', 5125: 'u32', 5126: 'f32' };
const out = {};

for (const rig of RIGS) {
  console.log('\n################ ' + rig + ' ################');
  out[rig] = {};
  const files = fs.readdirSync(SRC).filter((f) => f.startsWith(rig) && f.endsWith('.glb')).sort();
  for (const f of files) {
    const doc = await io.read(path.join(SRC, f)), root = doc.getRoot();
    const sk = await loadSk(path.join(SRC, f));
    const exts = doc.getRoot().listExtensionsUsed().map((e) => e.extensionName);
    const info = { bytes: fs.statSync(path.join(SRC, f)).size, exts, nodes: sk.nodes.length, joints: sk.names.length, clips: sk.clips.length };
    console.log(`\n--- ${f} · ${info.bytes} B · node ${info.nodes} · khớp ${info.joints} · clip ${info.clips} · ext: ${exts.join(',') || '(không)'}`);
    // node gốc
    const rootsN = sk.nodes.filter((n) => !n.getParentNode());
    for (const n of rootsN) console.log('  node gốc: ' + n.getName() + ' scale=' + n.getScale().map((x) => +x.toFixed(5)).join(',') + ' children=' + n.listChildren().map((c) => c.getName() + (c.getScale().some((x) => Math.abs(x - 1) > 1e-6) ? '[s=' + c.getScale().map((x) => +x.toFixed(4)).join(',') + ']' : '')).join(' | '));
    // khớp + cha
    const par = sk.joints.map((j) => { const p = j.getParentNode(); return p ? p.getName() : '(gốc)'; });
    console.log('  khớp: ' + sk.names.map((n, i) => `${n}<${par[i]}>`).join(' '));
    if (sk.mesh) {
      const p = sk.mesh.prim, attrs = p.listAttributes().map((a) => `${a.getName()}:${CT[a.getComponentType()]}${a.getNormalized() ? 'n' : ''}`).join(' ');
      console.log(`  lưới: ${sk.mesh.N} đỉnh · primitive ${root.listMeshes()[0].listPrimitives().length} · morph ${p.listTargets().length} · accessors: ${attrs}`);
    }
    // hoạt hình
    info.channels = {};
    for (const c of sk.clips) {
      const kinds = {};
      const arm = {};
      for (const ch of c.channels) {
        const a = ch.acc, key = `${ch.path}:${CT[a.getComponentType()]}${a.getNormalized() ? 'n' : ''}`;
        kinds[key] = (kinds[key] || 0) + 1;
        if (/^(Left|Right|RightHand|LeftHand)(Arm|ForeArm|Hand)$/.test(ch.nodeName || '') || /(?:Arm|ForeArm|Hand)$/.test(ch.nodeName || '') && ch.path === 'rotation') {
          const T = ch.times, d = []; for (let i = 1; i < T.length; i++) d.push(T[i] - T[i - 1]);
          const med = d.length ? d.slice().sort((x, y) => x - y)[Math.floor(d.length / 2)] : 0;
          const parents = a.listParents().length;
          arm[ch.nodeName] = { n: T.length, t0: +T[0].toFixed(4), t1: +T[T.length - 1].toFixed(4), dtMed: +med.toFixed(4), dtMin: d.length ? +Math.min(...d).toFixed(4) : 0, dtMax: d.length ? +Math.max(...d).toFixed(4) : 0, parents, interp: ch.interp };
        }
      }
      const paths = {}; for (const ch of c.channels) paths[ch.path] = (paths[ch.path] || 0) + 1;
      info.channels[c.name] = { duration: +c.duration.toFixed(4), n: c.channels.length, kinds, arm };
      console.log(`  clip «${c.name}» ${c.duration.toFixed(3)} s · ${c.channels.length} kênh ${JSON.stringify(paths)} · kiểu ${JSON.stringify(kinds)}`);
      if (Object.keys(arm).length) console.log('     kênh quay tay: ' + Object.entries(arm).map(([n, a]) => `${n} ${a.n}k dt~${(a.dtMed * 1000).toFixed(0)}ms[${(a.dtMin * 1000).toFixed(0)}–${(a.dtMax * 1000).toFixed(0)}] p=${a.parents}`).join(' · '));
    }
    out[rig][f] = info;
  }
}
if (JSON_OUT) { fs.mkdirSync(path.dirname(JSON_OUT), { recursive: true }); fs.writeFileSync(JSON_OUT, JSON.stringify(out, null, 1)); console.log('\nghi ' + JSON_OUT); }
