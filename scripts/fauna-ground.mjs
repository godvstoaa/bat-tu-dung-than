// Sinh src/game/fauna/ground.js: đường bù chạm đất theo pha của từng clip thú (docs/MESHY-CREDIT-2026-12-MANIFEST.md §9).
//   node scripts/fauna-ground.mjs [--check]   (--check: chỉ so với file đang có, thoát 1 nếu lệch)
// Cách tính: đọc public/models/fauna_*.glb, đặt dáng từng pha, bọc lưới theo xương, lấy điểm thấp nhất (bỏ đỉnh dính xương đuôi)
// so với dáng nghỉ, đơn vị ‰ chiều cao thân nghỉ. Chạy (và thỏ nhảy) có pha bay thật → một hằng số cho pha thấp nhất chạm đất.
import fs from 'node:fs';
import { NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions'; import { MeshoptDecoder } from 'meshoptimizer'; import * as THREE from 'three';
const OUT = 'src/game/fauna/ground.js';
await MeshoptDecoder.ready; const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
const G = {}, before = [];
for (const f of fs.readdirSync('public/models').filter((x) => /^fauna_.*\.glb$/.test(x)).sort()) {
  const id = f.slice(6, -4), root = (await io.read('public/models/' + f)).getRoot(), nodes = root.listNodes();
  const O = new Map(nodes.map((n) => { const o = new THREE.Object3D(); o.position.fromArray(n.getTranslation()); o.quaternion.fromArray(n.getRotation()); o.scale.fromArray(n.getScale()); return [n, o]; }));
  const top = new THREE.Object3D(); for (const n of nodes) for (const c of n.listChildren()) O.get(n).add(O.get(c)); for (const o of O.values()) if (!o.parent) top.add(o);
  const rest = [...O.values()].map((o) => [o, o.position.clone(), o.quaternion.clone(), o.scale.clone()]);
  const skins = nodes.filter((n) => n.getSkin() && n.getMesh()).map((n) => { const s = n.getSkin(), J = s.listJoints(), ib = s.getInverseBindMatrices(), e = []; return { J, ibm: J.map((_, i) => new THREE.Matrix4().fromArray(ib.getElement(i, e))), prims: n.getMesh().listPrimitives().map((p) => { const P = p.getAttribute('POSITION'), JN = p.getAttribute('JOINTS_0'), W = p.getAttribute('WEIGHTS_0'), V = []; for (let i = 0; i < P.getCount(); i++) { const j = JN.getElement(i, []), w = W.getElement(i, []); let tail = 0; j.forEach((q, k) => { if (/tail/i.test(J[q].getName())) tail += w[k]; }); V.push([P.getElement(i, []), j, w, tail > 0.3]); } return V; }) }; });
  const range = (all) => { top.updateMatrixWorld(true); let lo = 1e9, hi = -1e9; for (const s of skins) { const M = s.J.map((j, i) => new THREE.Matrix4().multiplyMatrices(O.get(j).matrixWorld, s.ibm[i]).elements); for (const V of s.prims) for (const [p, j, w, tail] of V) { if (tail && !all) continue; let y = 0, sw = 0; for (let k = 0; k < 4; k++) if (w[k]) { const m = M[j[k]]; y += w[k] * (m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13]); sw += w[k]; } y /= sw || 1; if (y < lo) lo = y; if (y > hi) hi = y; } } return [lo, hi]; };
  const [lo0, hi0] = range(true), H = hi0 - lo0; G[id] = {};
  for (const a of root.listAnimations()) {
    const chs = a.listChannels().map((c) => { const s = c.getSampler(), t = s.getInput().getArray(), o = s.getOutput(), v = []; for (let i = 0; i < t.length; i++) v.push(o.getElement(i, [])); return { o: O.get(c.getTargetNode()), path: c.getTargetPath(), t, v, step: s.getInterpolation() === 'STEP' }; });
    const n = a.getName(), air = n === 'run' || (id === 'rabbit' && n === 'walk');
    const T = Math.max(...chs.map((c) => c.t[c.t.length - 1])), N = air ? Math.round(T / 0.02) : Math.max(12, Math.min(400, Math.round(T / 0.03))), g = []; // mốc đo cách ≈ 0,03 s
    for (let i = 0; i <= N; i++) {
      for (const [o, p, q, s] of rest) { o.position.copy(p); o.quaternion.copy(q); o.scale.copy(s); }
      const tm = (T * i) / N;
      for (const c of chs) { let k = 0; while (k < c.t.length - 2 && c.t[k + 1] <= tm) k++; const k1 = Math.min(k + 1, c.t.length - 1), f = c.step || k1 === k ? 0 : Math.max(0, Math.min(1, (tm - c.t[k]) / (c.t[k1] - c.t[k] || 1))); if (c.path === 'rotation') c.o.quaternion.fromArray(c.v[k]).slerp(new THREE.Quaternion().fromArray(c.v[k1]), f); else c.o[c.path === 'scale' ? 'scale' : 'position'].fromArray(c.v[k]).lerp(new THREE.Vector3().fromArray(c.v[k1]), f); }
      g.push(((range(false)[0] - lo0) / H) * 1000);
    }
    // làm mượt Gauss σ 0,08 s (đi: 0,025 s; vòng tròn vì clip lặp) rồi thưa còn 1/2: bám tuyệt đối thì thân nảy theo mỗi cú giậm móng (tới 3,7 % / khung)
    if (!air) { const sg = (n === 'walk' ? 0.025 : 0.08) / (T / N), R = Math.ceil(sg * 3), src = g.slice(0, N); for (let i = 0; i < N; i++) { let s = 0, w = 0; for (let k = -R; k <= R; k++) { const q = Math.exp(-(k * k) / (2 * sg * sg)); s += q * src[(((i + k) % N) + N) % N]; w += q; } g[i] = s / w; } g[N] = g[0]; }
    before.push([id, n, Math.round(Math.min(...g)), Math.round(Math.max(...g))]);
    G[id][n] = air ? [-Math.round(Math.min(...g))] : Math.max(...g) - Math.min(...g) < 4 ? [-Math.round((Math.max(...g) + Math.min(...g)) / 2)] : Array.from({ length: Math.ceil(N / 2) + 1 }, (_, i, M = Math.ceil(N / 2)) => { const f = (i / M) * N, k = Math.min(N - 1, f | 0); return -Math.round(g[k] + (g[k + 1] - g[k]) * (f - k)); });
  }
}
const js = `// TỰ SINH — node scripts/fauna-ground.mjs (đừng sửa tay; đóng gói lại thú thì chạy lại)\n// bù độ cao (‰ chiều cao thân) ở các mốc pha đều nhau của mỗi clip; mảng 1 phần tử = hằng số (clip có pha bay hoặc gần như đứng yên)\nexport const GROUND = {\n${Object.entries(G).map(([k, v]) => `  ${k}: { ${Object.entries(v).map(([c, x]) => `${c}: [${x.join(',')}]`).join(', ')} },`).join('\n')}\n};\n`;
if (process.argv.includes('--check')) { const same = fs.readFileSync(OUT, 'utf8').replace(/\r\n/g, '\n') === js; console.log(same ? 'ĐẠT  ground.js khớp model' : 'TRƯỢT  ground.js cũ hơn model — chạy lại scripts/fauna-ground.mjs'); process.exit(same ? 0 : 1); }
fs.writeFileSync(OUT, js); for (const b of before) console.log(`${b[0]} ${b[1]} hở ${b[2]}…${b[3]} ‰`);
