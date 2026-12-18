// ============================================================================
//  char-arm-measure.mjs — G3 + kiểm (iii) của G1b: đo lại rig TRÊN ỨNG VIÊN và chứng minh «tay dài ra đúng theo trục ở MỌI tư thế clip». CHỈ ĐỌC.
//
//    node scripts/char-arm-measure.mjs --rig npc_nu --orig public/models --new <thư mục ứng viên> [--json <file>] [--target 0.94]
//
//  A. G3 — đo bằng CHÍNH hàm của scripts/char-bones.mjs (readRig / measure) trên thư mục gốc và thư mục ứng viên:
//     sải tay chuỗi / H ≥ target; chiều cao, tỉ lệ game k, chân, bàn tay không đổi.
//  B. (iii) — nạp xương + clip của <rig>.lod.glb (gốc và ứng viên), đặt xương theo TỪNG khung khoá của MỌI clip (FK thuần, không cần trình duyệt),
//     rồi da các đỉnh PURE (100% Arm · 100% ForeArm · 100% Hand + con cháu). Quy tắc phải đúng với mọi khung, mọi clip:
//       · khớp: |vai→khuỷu| và |khuỷu→cổ tay| nhân đúng k, hướng không đổi;
//       · đỉnh pure so với khớp GỐC của đoạn (100% Arm → vai, đoạn cánh tay trên; 100% ForeArm và 100% Hand → khuỷu, đoạn cẳng tay):
//         dời đi s·(k−1)·(vectơ đoạn đang quay), s = clamp(thành phần dọc trục / độ dài đoạn cũ, 0, 1) — nghĩa đúng của «kéo dãn dọc trục»:
//         giữa hai khớp thì toạ độ dọc trục nhân k; vượt qua khớp cuối (bàn tay, ống tay phủ ngoài) thì dời CỨNG (k−1)× đoạn; vuông góc không đổi.
//  C. Bảng tầm với (để biết): trong cùng một tư thế quay, bàn tay đi xa khớp vai gấp k lần ⇒ các tư thế «tay chạm thân / mặt» của clip
//     (uống, vẫy, nói, ngồi…) sẽ với xa hơn — in khoảng cách cổ tay → các mốc thân theo clip, trước và sau.
// ============================================================================
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readRig, measure, row, HEAD, SEP } from './char-bones.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const flag = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const RIG = flag('--rig', ''), ORIG = path.resolve(ROOT, flag('--orig', 'public/models')), NEW = path.resolve(ROOT, flag('--new', ''));
const TARGET = +flag('--target', '0.94'), MAXT = +flag('--max-times', '24'), MAXV = +flag('--max-verts', '160');
const JSON_OUT = flag('--json', '') ? path.resolve(ROOT, flag('--json', '')) : '';
if (!RIG || !flag('--new')) { console.error('dùng: node scripts/char-arm-measure.mjs --rig <id> --orig <gốc> --new <ứng viên> [--json <file>]'); process.exit(2); }
const SIDES = ['Left', 'Right'];

await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });

const num = (a) => Float64Array.from(a);
const floats = (acc) => { const arr = acc.getArray(), ct = acc.getComponentType(), div = acc.getNormalized() ? (ct === 5121 ? 255 : ct === 5123 ? 65535 : ct === 5120 ? 127 : ct === 5122 ? 32767 : 1) : 1; return Float64Array.from(arr, (x) => x / div); };
const mul = (a, b) => { const o = new Float64Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; };
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const scl = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const len = (a) => Math.hypot(a[0], a[1], a[2]);
const d3 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const unit = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const trOf = (m) => [m[12], m[13], m[14]];
const f1 = (v) => (v == null ? '—' : v.toFixed(1)), f3 = (v) => (v == null ? '—' : v.toFixed(3)), f4 = (v) => (v == null ? '—' : v.toFixed(4));
function compose(t, q, s) {
  const x = q[0], y = q[1], z = q[2], w = q[3], n = Math.hypot(x, y, z, w) || 1, X = x / n, Y = y / n, Z = z / n, W = w / n;
  const x2 = X + X, y2 = Y + Y, z2 = Z + Z, xx = X * x2, xy = X * y2, xz = X * z2, yy = Y * y2, yz = Y * z2, zz = Z * z2, wx = W * x2, wy = W * y2, wz = W * z2;
  return new Float64Array([(1 - (yy + zz)) * s[0], (xy + wz) * s[0], (xz - wy) * s[0], 0, (xy - wz) * s[1], (1 - (xx + zz)) * s[1], (yz + wx) * s[1], 0, (xz + wy) * s[2], (yz - wx) * s[2], (1 - (xx + yy)) * s[2], 0, t[0], t[1], t[2], 1]);
}
const checks = [];
let failed = 0;
function check(name, ok, detail) { checks.push({ name, ok: !!ok, detail }); if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + detail : ''}`); }
const out = { rig: RIG, orig: ORIG, new: NEW };

// ------------------------------------------------------------------ A. G3
console.log(`\n=== G3 · đo lại bằng char-bones.mjs: ${RIG} · gốc ${path.relative(ROOT, ORIG)} → ứng viên ${path.relative(ROOT, NEW)}`);
const mo = measure(RIG, await readRig(RIG, '', ORIG), await readRig(RIG, '.lod', ORIG));
const mn = measure(RIG, await readRig(RIG, '', NEW), await readRig(RIG, '.lod', NEW));
console.log(HEAD); console.log(SEP); console.log('TRƯỚC  ' + row(mo)); console.log('SAU     ' + row(mn));
out.before = { span: mo.spanChain, ratio: mo.spanChainRatio, direct: mo.spanDirect, directRatio: mo.spanDirectRatio, upper: mo.upper, fore: mo.fore, hand: mo.hand, handL: mo.handL, handR: mo.handR, heightBind: mo.heightBind, k: mo.k, K: mo.K, thigh: mo.thigh, shin: mo.shin, shoulder: mo.shoulderJoints };
out.after = { span: mn.spanChain, ratio: mn.spanChainRatio, direct: mn.spanDirect, directRatio: mn.spanDirectRatio, upper: mn.upper, fore: mn.fore, hand: mn.hand, handL: mn.handL, handR: mn.handR, heightBind: mn.heightBind, k: mn.k, K: mn.K, thigh: mn.thigh, shin: mn.shin, shoulder: mn.shoulderJoints };
const K = mn.upper / mo.upper;
out.k = K;
console.log(`k theo xương (cánh tay trên sau/trước) = ${f4(K)} · sải chuỗi ${f1(mo.spanChain)} → ${f1(mn.spanChain)} cm · sải/H ${f3(mo.spanChainRatio)} → ${f3(mn.spanChainRatio)} · sải trực tiếp ${mo.spanDirectRatio != null ? `${f3(mo.spanDirectRatio)} → ${f3(mn.spanDirectRatio)} H` : '—'}`);
check(`G3: sải tay chuỗi / H trên ứng viên ≥ ${TARGET} (trước ${f3(mo.spanChainRatio)} → sau ${f3(mn.spanChainRatio)})`, mn.spanChainRatio >= TARGET, `${f1(mn.spanChain)} / ${f1(mn.heightBind)} cm`);
check('G3: chiều cao khung bao H, tỉ lệ game k và K không đổi (kéo tay không làm đổi cỡ nhân vật)', Math.abs(mn.heightBind - mo.heightBind) < 0.05 && Math.abs(mn.k / mo.k - 1) < 1e-6 && Math.abs(mn.K / mo.K - 1) < 1e-6,
  `H ${f2(mo.heightBind)} → ${f2(mn.heightBind)} cm · k ${f4(mo.k)} → ${f4(mn.k)} · K ${f4(mo.K)} → ${f4(mn.K)}`);
check('G3: chân và khoảng cách 2 khớp vai không đổi', Math.abs(mn.thigh - mo.thigh) < 1e-6 && Math.abs(mn.shin - mo.shin) < 1e-6 && Math.abs(mn.shoulderJoints - mo.shoulderJoints) < 1e-6 && Math.abs(mn.hipY - mo.hipY) < 1e-6 && Math.abs(mn.kneeY - mo.kneeY) < 1e-6,
  `đùi ${f1(mn.thigh)} · cẳng ${f1(mn.shin)} · vai ${f1(mn.shoulderJoints)} cm`);
check('G3: bàn tay không bị kéo dài (chỉ cánh tay trên + cẳng tay nhân k)', Math.abs(mn.hand - mo.hand) < 0.02 && Math.abs(mn.upper / mo.upper - K) < 1e-4 && Math.abs(mn.fore / mo.fore - K) < 1e-4,
  `bàn tay ${f1(mo.hand)} → ${f1(mn.hand)} cm · cánh tay trên ${f1(mo.upper)} → ${f1(mn.upper)} (×${f4(mn.upper / mo.upper)}) · cẳng tay ${f1(mo.fore)} → ${f1(mn.fore)} (×${f4(mn.fore / mo.fore)})`);
function f2(v) { return v == null ? '—' : v.toFixed(2); }

// ------------------------------------------------------------------ B. (iii)
async function loadSk(file) {
  const doc = await io.read(file), root = doc.getRoot(), skin = root.listSkins()[0], joints = skin.listJoints();
  const names = joints.map((j) => j.getName()), idx = new Map(names.map((nm, i) => [nm, i]));
  const prim = root.listMeshes()[0].listPrimitives()[0], P = floats(prim.getAttribute('POSITION')), JA = prim.getAttribute('JOINTS_0').getArray(), WA = floats(prim.getAttribute('WEIGHTS_0'));
  // FK phải đi qua MỌI node, kể cả node KHÔNG phải khớp: trong <rig>.lod.glb node Hips là con của một node gốc thu 0,01 (không nằm trong skin)
  const nodes = root.listNodes(), ni = new Map(nodes.map((n, i) => [n, i])), npar = nodes.map((n) => (n.getParentNode() ? ni.get(n.getParentNode()) : -1));
  const jNode = joints.map((j) => ni.get(j));
  const par = joints.map((j) => { const p = j.getParentNode(); return p && idx.has(p.getName()) ? idx.get(p.getName()) : -1; });
  const under = (i, anc) => { for (let q = i; q >= 0; q = par[q]) if (q === anc) return true; return false; };
  const cls = new Uint8Array(names.length), sd = new Uint8Array(names.length);
  for (let j = 0; j < names.length; j++) for (const [si, s] of SIDES.entries()) {
    if (under(j, idx.get(s + 'Hand'))) { cls[j] = 3; sd[j] = si; } else if (under(j, idx.get(s + 'ForeArm'))) { cls[j] = 2; sd[j] = si; } else if (under(j, idx.get(s + 'Arm'))) { cls[j] = 1; sd[j] = si; }
  }
  return { joints, names, idx, par, cls, sd, n: names.length, nodes, npar, jNode,
    rest: nodes.map((nd) => ({ t: num(nd.getTranslation()), q: num(nd.getRotation()), s: num(nd.getScale()) })),
    ibm: num(skin.getInverseBindMatrices().getArray()),
    clips: root.listAnimations().map((a) => ({ name: a.getName(), channels: a.listChannels().map((c) => ({ j: c.getTargetNode() ? ni.get(c.getTargetNode()) : null, path: c.getTargetPath(), times: floats(c.getSampler().getInput()), values: floats(c.getSampler().getOutput()), n: c.getSampler().getOutput().getElementSize() })) })),
    P, JA, WA, N: prim.getAttribute('POSITION').getCount() };
}
const pick = (arr, n, i) => Array.from(arr.subarray(i * n, i * n + n));
/** Ma trận thế giới của MỌI node tại thời điểm `time` của clip (kênh đè lên TRS nghỉ của đúng node đích). */
function poseAt(sk, clip, time) {
  const loc = sk.rest.map((r) => ({ t: r.t, q: r.q, s: r.s }));
  for (const ch of clip.channels) {
    if (ch.j == null || ch.path === 'weights') continue;
    const nt = ch.times.length; let bi = 0, bd = Infinity;
    for (let i = 0; i < nt; i++) { const d = Math.abs(ch.times[i] - time); if (d < bd) { bd = d; bi = i; } }
    const v = pick(ch.values, ch.n, bi);
    if (ch.path === 'rotation') loc[ch.j].q = v; else if (ch.path === 'translation') loc[ch.j].t = v; else if (ch.path === 'scale') loc[ch.j].s = v;
  }
  const W = new Array(sk.nodes.length);
  const get = (i) => { if (W[i]) return W[i]; const L = compose(loc[i].t, loc[i].q, loc[i].s); W[i] = sk.npar[i] >= 0 ? mul(get(sk.npar[i]), L) : L; return W[i]; };
  for (let i = 0; i < sk.nodes.length; i++) get(i);
  return sk.jNode.map((i) => W[i]);     // theo thứ tự khớp của skin
}
const JP = (W, j) => [W[j][12], W[j][13], W[j][14]];
function skin(sk, W, SM, i) {
  // ma trận cột-chính: toạ độ thành phần c = hàng c = M[c]·px + M[c+4]·py + M[c+8]·pz + M[c+12]
  const o = [0, 0, 0], px = sk.P[i * 3], py = sk.P[i * 3 + 1], pz = sk.P[i * 3 + 2];
  for (let q = 0; q < 4; q++) { const w = sk.WA[i * 4 + q]; if (!(w > 0)) continue; const M = SM[sk.JA[i * 4 + q]]; for (let c = 0; c < 3; c++) o[c] += w * (M[c] * px + M[c + 4] * py + M[c + 8] * pz + M[c + 12]); }
  return o;
}
console.log('\n=== G1b (iii) · đỉnh gắn tay ở MỌI khung khoá của MỌI clip (FK + da thuần, file .lod.glb gốc và ứng viên)');
const so = await loadSk(path.join(ORIG, RIG + '.lod.glb')), sn = await loadSk(path.join(NEW, RIG + '.lod.glb'));
const clipsOk = so.clips.length === sn.clips.length && so.clips.every((c, i) => c.name === sn.clips[i].name);
const test = { 1: [], 2: [], 3: [] };
for (let c of [1, 2, 3]) {
  const all = [];
  for (let i = 0; i < so.N; i++) {
    let sum = 0, other = 0, oneSide = -1;
    for (let q = 0; q < 4; q++) { const w = so.WA[i * 4 + q]; if (!(w > 0)) continue; const j = so.JA[i * 4 + q]; if (so.cls[j] === c) { sum += w; oneSide = so.sd[j]; } else other += w; }
    if (sum > 1 - 1e-6 && other < 1e-6) all.push({ i, side: oneSide });   // PURE 100% một nhánh, một bên (bên lấy theo khớp CÓ trọng số — khe 0 có thể là trọng số 0)
  }
  const step = Math.max(1, Math.floor(all.length / MAXV));
  test[c] = all.filter((_, i) => i % step === 0).slice(0, MAXV);
}
let samples = 0, errJ = 0, errJdir = 0, errV = { 1: 0, 2: 0, 3: 0 }, errVperp = { 1: 0, 2: 0, 3: 0 }, perClip = [];
const DEBUG = args.includes('--debug'); let dbg = {};
const reach = [];
for (const [ci, clip] of so.clips.entries()) {
  const ch0 = clip.channels.find((c) => c.times.length > 1) || clip.channels[0];
  const nt = ch0.times.length, stepT = Math.max(1, Math.round(nt / MAXT)), times = [];
  for (let i = 0; i < nt; i += stepT) times.push(ch0.times[i]);
  let clipErr = 0; const rc = { clip: clip.name, t: [] };
  for (const time of times) {
    const Wo = poseAt(so, clip, time), Wn = poseAt(sn, sn.clips[ci], time);
    const SMo = so.joints.map((_, j) => mul(Wo[j], so.ibm.subarray(j * 16, j * 16 + 16))), SMn = sn.joints.map((_, j) => mul(Wn[j], sn.ibm.subarray(j * 16, j * 16 + 16)));
    samples++;
    const rowT = {};
    for (const [si, s] of SIDES.entries()) {
      const A = so.idx.get(s + 'Arm'), F = so.idx.get(s + 'ForeArm'), H = so.idx.get(s + 'Hand');
      const So = JP(Wo, A), Eo = JP(Wo, F), Ho = JP(Wo, H), Sn = JP(Wn, A), En = JP(Wn, F), Hn = JP(Wn, H);
      // khớp: độ dài nhân k, hướng không đổi
      errJ = Math.max(errJ, Math.abs(len(sub(En, Sn)) / len(sub(Eo, So)) - K) / K, Math.abs(len(sub(Hn, En)) / len(sub(Ho, Eo)) - K) / K);
      errJdir = Math.max(errJdir, 1 - dot(unit(sub(En, Sn)), unit(sub(Eo, So))), 1 - dot(unit(sub(Hn, En)), unit(sub(Ho, Eo))), d3(So, Sn) / Math.max(1e-9, len(sub(Eo, So))));
      // đỉnh pure so với khớp GỐC của đoạn: sau − trước = s·(k−1)·(vectơ đoạn đang quay); s = clamp(dọc trục / độ dài đoạn cũ, 0, 1)
      const seg = { 1: [So, Sn, sub(Eo, So)], 2: [Eo, En, sub(Ho, Eo)], 3: [Eo, En, sub(Ho, Eo)] };
      for (const c of [1, 2, 3]) {
        const [Po, Pn, sv] = seg[c], sl2 = dot(sv, sv);
        for (const t of test[c]) {
          if (t.side !== si) continue;
          const po = skin(so, Wo, SMo, t.i), pn = skin(sn, Wn, SMn, t.i), a = sub(po, Po), b = sub(pn, Pn);
          // hệ số kéo dãn dọc đoạn: 100% ForeArm → theo vị trí (s = clamp(dọc trục / độ dài đoạn, 0, 1)); 100% Hand → dời CỨNG (s ≡ 1);
          // 100% Arm → theo vị vị trí trên đoạn cánh tay trên (s = clamp(…)) — đúng như công thức Δ(p) của phiên chính
          const sf = c === 3 ? 1 : Math.min(1, Math.max(0, dot(a, sv) / sl2));
          const perpOf = (v) => sub(v, scl(sv, dot(v, sv) / sl2));
          const e = len(sub(sub(b, a), scl(sv, sf * (K - 1)))), ep = len(sub(perpOf(b), perpOf(a)));
          if (DEBUG && e > (dbg.e || 0)) dbg = { e, c, clip: clip.name, time, i: t.i, side: s, jArm: A, jFore: F, jHand: H, a, b, po, pn, Po, Pn, Ho, Hn, Eo, En, sv, sf, perp: ep, joints: Array.from({ length: 4 }, (_, q) => `${so.names[so.JA[t.i * 4 + q]]}:${so.WA[t.i * 4 + q].toFixed(4)}`).join(' ') };
          errV[c] = Math.max(errV[c], e); errVperp[c] = Math.max(errVperp[c], ep); clipErr = Math.max(clipErr, e);
        }
      }
      const Hd = JP(Wo, so.idx.get('Head')), Sp = JP(Wo, so.idx.get('Spine02') ?? so.idx.get('Spine01')), Hp = JP(Wo, so.idx.get('Hips'));
      rowT[s] = { sw: len(sub(Ho, So)), swN: len(sub(Hn, Sn)), wHead: d3(Ho, Hd), wHeadN: d3(Hn, Hd), wChest: d3(Ho, Sp), wChestN: d3(Hn, Sp), wHips: d3(Ho, Hp), wHipsN: d3(Hn, Hp) };
    }
    rc.t.push(rowT);
  }
  perClip.push({ clip: clip.name, frames: times.length, err: clipErr });
  // tầm với: trung bình và NHỎ NHẤT theo khung
  reach.push({ clip: clip.name, frames: times.length, ...Object.fromEntries(SIDES.flatMap((s) => [[s, {
    swRatio: rc.t.reduce((a, r) => a + r[s].swN / r[s].sw, 0) / rc.t.length,
    wHeadMin: Math.min(...rc.t.map((r) => r[s].wHead)), wHeadMinN: Math.min(...rc.t.map((r) => r[s].wHeadN)), wHeadMean: rc.t.reduce((a, r) => a + r[s].wHead, 0) / rc.t.length, wHeadMeanN: rc.t.reduce((a, r) => a + r[s].wHeadN, 0) / rc.t.length,
    wChestMin: Math.min(...rc.t.map((r) => r[s].wChest)), wChestMinN: Math.min(...rc.t.map((r) => r[s].wChestN)),
    wHipsMin: Math.min(...rc.t.map((r) => r[s].wHips)), wHipsMinN: Math.min(...rc.t.map((r) => r[s].wHipsN)),
  }]])) });
}
out.pose = { samples, clips: perClip.length, testVerts: { arm: test[1].length, fore: test[2].length, hand: test[3].length }, errJointLen: errJ, errJointDir: errJdir, errVertex: errV, errVertexPerp: errVperp, perClip };
const cm = 100 * mn.K;    // mét (thế giới GLTF) → cm trong game
check(`G1b (iii): ${so.clips.length} clip · ${samples} khung khoá · ${test[1].length} đỉnh 100% Arm · ${test[2].length} đỉnh 100% ForeArm · ${test[3].length} đỉnh 100% Hand: khớp nhân đúng k, hướng không đổi`,
  clipsOk && errJ < 1e-6 && errJdir < 1e-9, `lệch độ dài vai→khuỷu / khuỷu→cổ tay ≤ ${errJ.toExponential(2)} (tương đối) · lệch hướng ≤ ${errJdir.toExponential(2)}`);
check(`G1b (iii): đỉnh pure ở MỌI khung: dời đi s·(k−1)×(vectơ đoạn đang quay) — s = clamp(dọc trục / độ dài đoạn, 0, 1) với 100% Arm / ForeArm, s ≡ 1 với 100% Hand; vuông góc không đổi (< 1e-4 = nửa bước lượng tử hoá Int16 14 bit ≈ ${(0.5 / 8191 * Math.hypot(1, 1, 1) * (mn.K ? 0.84 : 1)).toExponential(2)} m)`,
  Math.max(errV[1], errV[2], errV[3]) < 1e-4, `lệch lớn nhất — 100% Arm ${errV[1].toExponential(2)} · 100% ForeArm ${errV[2].toExponential(2)} · 100% Hand ${errV[3].toExponential(2)} · trong đó phần vuông góc ${Math.max(errVperp[1], errVperp[2], errVperp[3]).toExponential(2)}`);
const worstClip = [...perClip].sort((a, b) => b.err - a.err)[0];
console.log(`      clip lệch lớn nhất: ${worstClip.clip} (${worstClip.err.toExponential(2)}, ${worstClip.frames} khung)`);
if (DEBUG && dbg.e) {
  const r = (x) => (Array.isArray(x) ? x.map((v) => +v.toFixed(5)).join(', ') : +x.toFixed(5));
  const m = (M) => `[${[0, 1, 2, 4, 5, 6, 8, 9, 10, 12, 13, 14].map((e) => +M[e].toFixed(4)).join(' ')}] · chuẩn cột ${[0, 4, 8].map((c) => Math.hypot(M[c], M[c + 1], M[c + 2]).toPrecision(4)).join('/')}`;
  console.log(`      SOI đỉnh tệ nhất: đỉnh lod #${dbg.i} (${dbg.joints}) · nhánh ${dbg.c} · clip ${dbg.clip} t=${dbg.time.toFixed(3)} · hệ số s = ${r(dbg.sf)}`);
  console.log(`        khớp gốc đoạn — trước (${r(dbg.Po)}) · sau (${r(dbg.Pn)})`);
  console.log(`        trước − khớp = (${r(dbg.a)}) · sau − khớp = (${r(dbg.b)}) · vectơ đoạn đang quay = (${r(dbg.sv)})`);
  console.log(`        kỳ vọng: sau − trước = (${r(scl(dbg.sv, dbg.sf * (K - 1)))}) · thực tế: (${r(sub(dbg.b, dbg.a))}) · lệch ${dbg.e.toExponential(3)} (vuông góc ${dbg.perp.toExponential(3)})`);
  for (const [tag, sk] of [['gốc', so], ['mới', sn]]) {
    const chain = [];
    for (let q = sk.jNode[dbg.jHand]; q >= 0; q = sk.npar[q]) { const nd = sk.nodes[q], s = nd.getScale(); chain.push(`${nd.getName()}[s=${s.map((x) => +x.toFixed(4)).join(',')}]`); }
    const W = poseAt(sk, sk.clips.find((c) => c.name === dbg.clip), dbg.time), ib = sk.ibm.subarray(dbg.jHand * 16, dbg.jHand * 16 + 16), SM = mul(W[dbg.jHand], ib);
    const v = [sk.P[dbg.i * 3], sk.P[dbg.i * 3 + 1], sk.P[dbg.i * 3 + 2]];
    console.log(`        (${tag}) đường node tới Hand: ${chain.join(' → ')}`);
    console.log(`        (${tag}) v = (${r(v)}) · IBM_Hand = ${m(ib)} · W_Hand = ${m(W[dbg.jHand])} · W·IBM = ${m(SM)}`);
  }
}

// ------------------------------------------------------------------ C. bảng tầm với
console.log('\n=== tầm với (để biết, cm trong game): cùng một tư thế quay, cổ tay → các mốc thân; trước → sau');
console.log('clip'.padEnd(9) + ' bên' + '  vai→cổ tay (×k)'.padEnd(18) + '  cổ tay→ĐẦU min / TB'.padEnd(26) + '  cổ tay→NGỰC min'.padEnd(20) + '  cổ tay→HÔNG min');
out.reach = reach.map((r) => ({ clip: r.clip, frames: r.frames, ...Object.fromEntries(SIDES.map((s) => [s, Object.fromEntries(Object.entries(r[s]).map(([k, v]) => [k, +(v * (k === 'swRatio' ? 1 : cm)).toFixed(3)]))])) }));
for (const r of out.reach) for (const s of SIDES) console.log(r.clip.padEnd(9) + ' ' + (s === 'Left' ? 'trái' : 'phải').padEnd(4) + `  ${(r[s].swRatio).toFixed(4)}`.padEnd(18) + `  ${f1(r[s].wHeadMin)} → ${f1(r[s].wHeadMinN)} / ${f1(r[s].wHeadMean)} → ${f1(r[s].wHeadMeanN)}`.padEnd(26) + `  ${f1(r[s].wChestMin)} → ${f1(r[s].wChestMinN)}`.padEnd(20) + `  ${f1(r[s].wHipsMin)} → ${f1(r[s].wHipsMinN)}`);

console.log(`\n${failed ? 'FAIL' : 'PASS'} — ${checks.length - failed}/${checks.length} kiểm tra đạt`);
out.checks = checks; out.verdict = failed === 0;
if (JSON_OUT) { fs.mkdirSync(path.dirname(JSON_OUT), { recursive: true }); fs.writeFileSync(JSON_OUT, JSON.stringify(out, null, 1)); console.log('ghi', JSON_OUT); }
process.exit(failed ? 1 : 0);
