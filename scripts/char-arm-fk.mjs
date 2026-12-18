// ============================================================================
//  char-arm-fk.mjs — thư viện dùng chung cho bước IK: FK đúng glTF + quaternion + hàm da. CHỈ ĐỌC.
//  · poseAt: nội suy KÊNH theo đúng glTF (quay = slerp có lật dấu, tịnh tiến / tỉ lệ = lerp; LINEAR), rồi dựng ma trận thế giới MỌI node
//    (kể cả node không phải khớp — Hips là con của node Armature thu 0,01 trong <rig>.lod.glb).
//  · quaternion [x, y, z, w] như glTF. Ma trận cột-chính (Float64Array 16).
// ============================================================================
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';

await MeshoptDecoder.ready; await MeshoptEncoder.ready;
export const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });

// ------------------------------------------------------------------ vectơ
export const vadd = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const vsub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const vscl = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
export const vdot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const vcross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const vlen = (a) => Math.hypot(a[0], a[1], a[2]);
export const vnorm = (a) => { const l = vlen(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const vdist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
export const lerp3 = (a, b, u) => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];
/** khoảng cách nhỏ nhất giữa hai đoạn thẳng (a0→a1, b0→b1) */
export function segDist(a0, a1, b0, b1) {
  const u = vsub(a1, a0), v = vsub(b1, b0), w = vsub(a0, b0), A = vdot(u, u), B = vdot(u, v), C = vdot(v, v), D = vdot(u, w), E = vdot(v, w), den = A * C - B * B;
  let sc, tc;
  if (den < 1e-12) { sc = 0; tc = C > 1e-12 ? E / C : 0; } else { sc = (B * E - C * D) / den; tc = (A * E - B * D) / den; }
  const p = (x, y) => { const s = Math.min(1, Math.max(0, x)), t = Math.min(1, Math.max(0, y)); return [s, t, vdist(vadd(a0, vscl(u, s)), vadd(b0, vscl(v, t)))]; };
  if (sc < 0) return p(0, tc < 0 ? 0 : tc > 1 ? 1 : tc);
  if (sc > 1) return p(1, tc < 0 ? 0 : tc > 1 ? 1 : tc);
  if (tc < 0) return p(sc, 0);
  if (tc > 1) return p(sc, 1);
  return [sc, tc, vdist(vadd(a0, vscl(u, sc)), vadd(b0, vscl(v, tc)))];
}

// ------------------------------------------------------------------ quaternion [x, y, z, w]
export const qmul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
export const qconj = (q) => [-q[0], -q[1], -q[2], q[3]];
export const qdot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
export const qnorm = (q) => { const l = Math.hypot(q[0], q[1], q[2], q[3]) || 1; return [q[0] / l, q[1] / l, q[2] / l, q[3] / l]; };
export const QID = [0, 0, 0, 1];
/** slerp có lật dấu (như QuaternionLinearInterpolant của three). */
export function qSlerp(a, b, u) {
  let d = qdot(a, b), bb = b;
  if (d < 0) { d = -d; bb = [-b[0], -b[1], -b[2], -b[3]]; }
  if (d > 0.9995) return qnorm([a[0] + (bb[0] - a[0]) * u, a[1] + (bb[1] - a[1]) * u, a[2] + (bb[2] - a[2]) * u, a[3] + (bb[3] - a[3]) * u]);
  const th0 = Math.acos(Math.min(1, d)), th = th0 * u, s0 = Math.cos(th) - d * Math.sin(th) / Math.sin(th0), s1 = Math.sin(th) / Math.sin(th0);
  return [a[0] * s0 + bb[0] * s1, a[1] * s0 + bb[1] * s1, a[2] * s0 + bb[2] * s1, a[3] * s0 + bb[3] * s1];
}
export const qrot = (q, v) => { const x = q[0], y = q[1], z = q[2], w = q[3], ix = w * v[0] + y * v[2] - z * v[1], iy = w * v[1] + z * v[0] - x * v[2], iz = w * v[2] + x * v[1] - y * v[0], iw = -x * v[0] - y * v[1] - z * v[2]; return [ix * w + iw * -x + iy * -z - iz * -y, iy * w + iw * -y + iz * -x - ix * -z, iz * w + iw * -z + ix * -y - iy * -x]; };
export const qFromAxisAngle = (axis, ang) => { const s = Math.sin(ang / 2); return [axis[0] * s, axis[1] * s, axis[2] * s, Math.cos(ang / 2)]; };
/** quay nhỏ nhất đưa vectơ đơn vị a → b (chỉ trả đơn vị khi a ≡ b — không tắt sớm theo ngưỡng dot: góc nhỏ vẫn phải quay đúng) */
export function qFromUnitVectors(a, b) {
  const d = vdot(a, b);
  if (d >= 1) return QID;
  if (d < -0.999999) { let ax = vcross(a, [1, 0, 0]); if (vlen(ax) < 1e-6) ax = vcross(a, [0, 1, 0]); return qFromAxisAngle(vnorm(ax), Math.PI); }
  const c = vcross(a, b), w = 1 + d, l = Math.hypot(c[0], c[1], c[2], w);
  return [c[0] / l, c[1] / l, c[2] / l, w / l];
}
/** góc giữa hai phép quay (rad) */
export const qAngle = (a, b) => 2 * Math.acos(Math.min(1, Math.abs(qdot(qnorm(a), qnorm(b)))));
/** góc có dấu từ vectơ a tới vectơ b quanh trục n (đơn vị, ⊥ a, b) */
export const signedAngle = (a, b, n) => Math.atan2(vdot(vcross(a, b), n), vdot(a, b));

// ------------------------------------------------------------------ ma trận cột-chính 16 (không còn dùng cho FK — để đọc IBM)
export const num = (a) => Float64Array.from(a);
export function mul(a, b) { const o = new Float64Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; }
export function inv(a) {
  const o = new Float64Array(16);
  const a00 = a[0], a01 = a[1], a02 = a[2], a03 = a[3], a10 = a[4], a11 = a[5], a12 = a[6], a13 = a[7], a20 = a[8], a21 = a[9], a22 = a[10], a23 = a[11], a30 = a[12], a31 = a[13], a32 = a[14], a33 = a[15];
  const b00 = a00 * a11 - a01 * a10, b01 = a00 * a12 - a02 * a10, b02 = a00 * a13 - a03 * a10, b03 = a01 * a12 - a02 * a11, b04 = a01 * a13 - a03 * a11, b05 = a02 * a13 - a03 * a12, b06 = a20 * a31 - a21 * a30, b07 = a20 * a32 - a22 * a30, b08 = a20 * a33 - a23 * a30, b09 = a21 * a32 - a22 * a31, b10 = a21 * a33 - a23 * a31, b11 = a22 * a33 - a23 * a32;
  let det = b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06;
  if (!det) throw new Error('ma trận suy biến'); det = 1 / det;
  o[0] = (a11 * b11 - a12 * b10 + a13 * b09) * det; o[1] = (a02 * b10 - a01 * b11 - a03 * b09) * det; o[2] = (a31 * b05 - a32 * b04 + a33 * b03) * det; o[3] = (a22 * b04 - a21 * b05 - a23 * b03) * det;
  o[4] = (a12 * b08 - a10 * b11 - a13 * b07) * det; o[5] = (a00 * b11 - a02 * b08 + a03 * b07) * det; o[6] = (a32 * b02 - a30 * b05 - a33 * b01) * det; o[7] = (a20 * b05 - a22 * b02 + a23 * b01) * det;
  o[8] = (a10 * b10 - a11 * b08 + a13 * b06) * det; o[9] = (a01 * b08 - a00 * b10 - a03 * b06) * det; o[10] = (a30 * b04 - a31 * b02 + a33 * b00) * det; o[11] = (a21 * b02 - a20 * b04 - a23 * b00) * det;
  o[12] = (a11 * b07 - a10 * b09 - a12 * b06) * det; o[13] = (a00 * b09 - a01 * b07 + a02 * b06) * det; o[14] = (a31 * b01 - a30 * b03 - a32 * b00) * det; o[15] = (a20 * b03 - a21 * b01 + a22 * b00) * det;
  return o;
}
export const mApply = (m, p) => [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]];

// ------------------------------------------------------------------ accessor
export const CT = { 5120: 'Int8', 5121: 'Uint8', 5122: 'Int16', 5123: 'Uint16', 5125: 'Uint32', 5126: 'Float32' };
export const normDiv = (acc) => { if (!acc.getNormalized()) return 1; const ct = acc.getComponentType(); return ct === 5121 ? 255 : ct === 5123 ? 65535 : ct === 5120 ? 127 : ct === 5122 ? 32767 : 1; };
export const floats = (acc) => { const arr = acc.getArray(), div = normDiv(acc); return Float64Array.from(arr, (x) => x / div); };

// ------------------------------------------------------------------ nạp file
/** Mọi node (kể cả node không phải khớp), TRS nghỉ, skin + lưới (nếu có), clip với sampler thô để ghi lại. */
export async function loadSk(file) {
  const doc = await io.read(file), root = doc.getRoot(), nodes = root.listNodes();
  const npar = nodes.map((n) => (n.getParentNode() ? nodes.indexOf(n.getParentNode()) : -1));
  const nameIdx = new Map(nodes.map((n, i) => [n.getName(), i]));
  const rest = nodes.map((n) => ({ t: num(n.getTranslation()), q: qnorm(num(n.getRotation())), s: num(n.getScale()) }));
  const nonUniform = rest.filter((r) => Math.max(...r.s.map((x) => Math.abs(x - r.s[0]))) > 1e-6).length;
  const skin = root.listSkins()[0] || null;
  const out = { doc, root, nodes, npar, nameIdx, rest, nonUniform, skin, joints: [], names: [], jNode: [], ibm: null, mesh: null, clips: [] };
  if (skin) {
    const joints = skin.listJoints(), prim = root.listMeshes()[0].listPrimitives()[0];
    out.joints = joints; out.names = joints.map((j) => j.getName()); out.jNode = joints.map((j) => nodes.indexOf(j)); out.ibm = num(skin.getInverseBindMatrices().getArray());
    const P = floats(prim.getAttribute('POSITION'));
    out.mesh = { P, JA: prim.getAttribute('JOINTS_0').getArray(), WA: floats(prim.getAttribute('WEIGHTS_0')), N: prim.getAttribute('POSITION').getCount(), pDiv: normDiv(prim.getAttribute('POSITION')), prim };
  }
  out.clips = root.listAnimations().map((a) => ({ name: a.getName(), anim: a, duration: 0, channels: a.listChannels().map((c) => {
    const s = c.getSampler(), o = s.getOutput(), tn = c.getTargetNode();
    return { node: tn ? nodes.indexOf(tn) : -1, nodeName: tn?.getName() ?? null, path: c.getTargetPath(), interp: s.getInterpolation(), times: floats(s.getInput()), vals: floats(o), raw: o.getArray(), n: o.getElementSize(), acc: o, channel: c };
  }) }));
  for (const c of out.clips) c.duration = Math.max(0, ...c.channels.map((ch) => ch.times[ch.times.length - 1]));
  return out;
}

// ------------------------------------------------------------------ nội suy kênh + FK
export function evalChannel(ch, t) {
  const T = ch.times, n = ch.n, V = ch.vals, m = T.length;
  if (m === 0) return null;
  if (m === 1 || t <= T[0]) return Array.from(V.subarray(0, n));
  if (t >= T[m - 1]) return Array.from(V.subarray((m - 1) * n, m * n));
  let lo = 0, hi = m - 1;
  while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (T[mid] <= t) lo = mid; else hi = mid; }
  const u = (t - T[lo]) / (T[hi] - T[lo]), a = Array.from(V.subarray(lo * n, lo * n + n)), b = Array.from(V.subarray(hi * n, hi * n + n));
  if (ch.path === 'rotation') return qSlerp(qnorm(a), qnorm(b), u);
  return a.map((x, i) => x + (b[i] - x) * u);
}
/** TRS cục bộ của MỌI node tại thời điểm t (nghỉ + kênh đè lên) */
export function localAt(sk, clip, t) {
  const N = sk.nodes.length, T = new Array(N), Q = new Array(N), S = new Array(N);
  for (let i = 0; i < N; i++) { T[i] = sk.rest[i].t; Q[i] = sk.rest[i].q; S[i] = sk.rest[i].s; }
  for (const ch of clip.channels) {
    if (ch.node < 0 || ch.path === 'weights') continue;
    const v = evalChannel(ch, t); if (!v) continue;
    if (ch.path === 'rotation') Q[ch.node] = qnorm(v); else if (ch.path === 'translation') T[ch.node] = v; else if (ch.path === 'scale') S[ch.node] = v;
  }
  return { T, Q, S };
}
/** thế giới (vị trí, quay, tỉ lệ đều) của mọi node từ TRS cục bộ */
export function worldAt(sk, loc) {
  const N = sk.nodes.length, pos = new Array(N), q = new Array(N), s = new Float64Array(N), done = new Uint8Array(N);
  const get = (i) => {
    if (done[i]) return;
    const p = sk.npar[i];
    if (p < 0) { pos[i] = loc.T[i].slice(); q[i] = loc.Q[i]; s[i] = loc.S[i][0]; }
    else { get(p); pos[i] = vadd(pos[p], vscl(qrot(q[p], loc.T[i]), s[p])); q[i] = qmul(q[p], loc.Q[i]); s[i] = s[p] * loc.S[i][0]; }
    done[i] = 1;
  };
  for (let i = 0; i < N; i++) get(i);
  return { pos, q, s };
}
export const poseAt = (sk, clip, t) => worldAt(sk, localAt(sk, clip, t));
export const WP = (W, i) => W.pos[i];
/** hướng thế giới của trục từ node i tới con `child` (theo tịnh tiến cục bộ của con — hằng số theo tư thế) */
export const boneDir = (sk, W, child) => vnorm(qrot(W.q[sk.npar[child]], sk.rest[child].t));
/** toạ độ đỉnh i sau da ở tư thế W (khung thế giới) */
export function skinVertex(sk, W, i) {
  const o = [0, 0, 0], px = sk.mesh.P[i * 3], py = sk.mesh.P[i * 3 + 1], pz = sk.mesh.P[i * 3 + 2];
  for (let q = 0; q < 4; q++) {
    const w = sk.mesh.WA[i * 4 + q]; if (!(w > 0)) continue;
    const j = sk.mesh.JA[i * 4 + q], n = sk.jNode[j], m = sk.ibm, sc = W.s[n];
    const x = m[j * 16] * px + m[j * 16 + 4] * py + m[j * 16 + 8] * pz + m[j * 16 + 12], y = m[j * 16 + 1] * px + m[j * 16 + 5] * py + m[j * 16 + 9] * pz + m[j * 16 + 13], z = m[j * 16 + 2] * px + m[j * 16 + 6] * py + m[j * 16 + 10] * pz + m[j * 16 + 14];
    const r = qrot(W.q[n], [x * sc, y * sc, z * sc]);
    o[0] += w * (W.pos[n][0] + r[0]); o[1] += w * (W.pos[n][1] + r[1]); o[2] += w * (W.pos[n][2] + r[2]);
  }
  return o;
}
/** mảng world position Float64Array(3N) cho một tập đỉnh */
export function skinSet(sk, W, idx) { const out = new Float64Array(idx.length * 3); for (let k = 0; k < idx.length; k++) { const p = skinVertex(sk, W, idx[k]); out[k * 3] = p[0]; out[k * 3 + 1] = p[1]; out[k * 3 + 2] = p[2]; } return out; }
