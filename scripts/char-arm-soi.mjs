// char-arm-soi.mjs — TỰ KIỂM thư viện char-arm-fk.mjs (chỉ đọc): so với gltf-transform getWorldMatrix ở tư thế nghỉ và với FK ma trận.
import fs from 'node:fs';
import { loadSk, poseAt, worldAt, localAt, qrot, evalChannel, qAngle, vdist } from './char-arm-fk.mjs';
const f = process.argv[2] || 'public/models/npc_nu.lod.glb';
const sk = await loadSk(f);
const num = (a) => Float64Array.from(a);
// 1) tư thế nghỉ (clip rỗng) so getWorldMatrix
let wp = 0, wm = 0, nonUni = sk.nonUniform;
for (const n of sk.nodes) n.getWorldMatrix();
const W = poseAt(sk, { channels: [] }, 0);
for (let i = 0; i < sk.nodes.length; i++) {
  const g = num(sk.nodes[i].getWorldMatrix());
  wp = Math.max(wp, vdist(W.pos[i], [g[12], g[13], g[14]]));
  const s = W.s[i], r = qrot(W.q[i], [s, 0, 0]), r2 = qrot(W.q[i], [0, s, 0]), r3 = qrot(W.q[i], [0, 0, s]);
  wm = Math.max(wm, Math.abs(r[0] - g[0]), Math.abs(r[1] - g[1]), Math.abs(r[2] - g[2]), Math.abs(r2[0] - g[4]), Math.abs(r2[1] - g[5]), Math.abs(r3[2] - g[10]), Math.abs(r3[0] - g[8]));
}
console.log(`nghỉ: ${sk.nodes.length} node · lệch vị trí ${wp.toExponential(2)} · lệch phần tuyến tính ${wm.toExponential(2)} · node tỉ lệ không đều ${nonUni}`);
// 2) nội suy: giá trị tại đúng khoá phải bằng khoá; giữa hai khoá phải nằm giữa
const clip = sk.clips.find((c) => c.name === 'bow'), ch = clip.channels.find((c) => c.nodeName === 'RightForeArm' && c.path === 'rotation');
let kd = 0, mid = 0;
for (let i = 0; i < ch.times.length; i++) { const v = evalChannel(ch, ch.times[i]); kd = Math.max(kd, qAngle(v, Array.from(ch.vals.subarray(i * 4, i * 4 + 4)))); }
for (let i = 0; i + 1 < ch.times.length; i++) { const t = (ch.times[i] + ch.times[i + 1]) / 2, v = evalChannel(ch, t), a = qAngle(v, evalChannel(ch, ch.times[i])), b = qAngle(v, evalChannel(ch, ch.times[i + 1])), c = qAngle(evalChannel(ch, ch.times[i]), evalChannel(ch, ch.times[i + 1])); if (c > 1e-6 && (a > c + 1e-9 || b > c + 1e-9)) mid++; }
console.log(`nội suy kênh quay ${ch.nodeName}: ${ch.times.length} khoá, nội suy ${ch.interp}, lưu ${ch.acc.getComponentType()} normalized=${ch.acc.getNormalized()} · lệch tại khoá ${kd.toExponential(2)} rad · điểm giữa lệch luật ${mid}`);
// 3) FK ma trận (compose T·R·S rồi nhân chuỗi) so với FK quaternion tại vài thời điểm
const compose = (t, q, s) => { const x = q[0], y = q[1], z = q[2], w = q[3], x2 = x + x, y2 = y + y, z2 = z + z, xx = x * x2, xy = x * y2, xz = x * z2, yy = y * y2, yz = y * z2, zz = z * z2, wx = w * x2, wy = w * y2, wz = w * z2; return new Float64Array([(1 - (yy + zz)) * s[0], (xy + wz) * s[0], (xz - wy) * s[0], 0, (xy - wz) * s[1], (1 - (xx + zz)) * s[1], (yz + wx) * s[1], 0, (xz + wy) * s[2], (yz - wx) * s[2], (1 - (xx + yy)) * s[2], 0, t[0], t[1], t[2], 1]); };
const mul = (a, b) => { const o = new Float64Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; };
let fw = 0;
for (const t of [0, 0.3, 0.933, 1.5, 2.5]) {
  const loc = localAt(sk, clip, t), Wq = worldAt(sk, loc), M = new Array(sk.nodes.length);
  const get = (i) => { if (M[i]) return M[i]; const L = compose(loc.T[i], loc.Q[i], loc.S[i]); M[i] = sk.npar[i] >= 0 ? mul(get(sk.npar[i]), L) : L; return M[i]; };
  for (let i = 0; i < sk.nodes.length; i++) { const g = get(i); fw = Math.max(fw, vdist(Wq.pos[i], [g[12], g[13], g[14]])); }
}
console.log(`FK quaternion so FK ma trận tại 5 thời điểm của clip «bow»: lệch vị trí lớn nhất ${fw.toExponential(2)}`);
const A = sk.nameIdx.get('LeftArm'), E = sk.nameIdx.get('LeftForeArm'), Hn = sk.nameIdx.get('LeftHand');
console.log(' LeftArm nghỉ', W.pos[A].map((x) => +x.toFixed(5)).join(', '), '· LeftForeArm', W.pos[E].map((x) => +x.toFixed(5)).join(', '), '· LeftHand', W.pos[Hn].map((x) => +x.toFixed(5)).join(', '));
const chs = clip.channels.filter((c) => /Arm|Hand/.test(c.nodeName)).map((c) => `${c.nodeName}.${c.path[0]}:${c.times.length}`);
console.log(' clip bow — số khoá theo kênh tay:', chs.join(' '));
console.log(' tất cả kênh các clip đều LINEAR?', sk.clips.every((c) => c.channels.every((x) => x.interp === 'LINEAR')), '· clip có kênh Hand.quaternion thiếu:', sk.clips.filter((c) => !c.channels.some((x) => x.nodeName === 'LeftHand' && x.path === 'rotation') || !c.channels.some((x) => x.nodeName === 'RightHand' && x.path === 'rotation')).map((c) => c.name).join(',') || '(không)');
console.log(' kênh tịnh tiến / tỉ lệ trong nhánh tay (mọi clip):', sk.clips.flatMap((c) => c.channels.filter((x) => /Arm|Hand/.test(x.nodeName) && x.path !== 'rotation').map((x) => c.name + ':' + x.nodeName + '.' + x.path)).join(',') || '(không)');
void fs;
