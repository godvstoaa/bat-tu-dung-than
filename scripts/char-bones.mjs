// ============================================================================
//  char-bones.mjs — ĐO (CHỈ ĐỌC) độ dài xương + tỉ lệ cơ thể của các rig nhân vật từ file GLB THẬT
//  trong public/models/. Không sửa GLB nào. Việc «Cỏ giống thật + nhân vật Blender» (WORK_RULES §1, 25/11).
//
//    node scripts/char-bones.mjs                               bảng 8 rig ra màn hình
//    node scripts/char-bones.mjs --json <bones.json> [id …]    kèm số liệu thô
//    node scripts/char-bones.mjs --md <BONES.md> --json <bones.json>
//
//  Cách đo (đúng cách game dựng nhân vật — characters.js createCharacter):
//   · Toạ độ khớp = tư thế GẮN DA lấy từ inverseBindMatrices (IBM⁻¹), KHÔNG dùng TRS của nút xương
//     (GLB Meshy ghi TRS nút = một khung hoạt ảnh, không phải tư thế nghỉ — manifest §1.3).
//   · Lưới ở tư thế gắn da: P = Σ wᵢ · IBMᵢ⁻¹ · (ma trận thế giới nút lưới · v); trục Y lên, đơn vị m.
//   · Hệ số tỉ lệ của game: k = height / fit.h. fit.h = chiều cao khung bao của lưới .lod.glb khi xương
//     đứng ở TRS ghi trong file (= thứ Box3.setFromObject(obj, true) đo trong createCharacter).
//     height = HEIGHT[id] với người chơi (characters.js); NPC = chiều cao từng người trong RIG_META[id].height.
//     → cm trong game = m ở tư thế gắn da × 100 × k.
//   · Sải tay có 2 số để soi nghi vấn «artefact tư thế»:
//       chuỗi    = |khớp vai L−R| + Σ (vai→khuỷu + khuỷu→cổ tay + cổ tay→chỏm ngón) — đúng với mọi tư thế;
//       trực tiếp = khoảng cách chỏm ngón trái ↔ phải đo trên lưới — chỉ có nghĩa khi hai tay ngang (chữ T).
// ============================================================================
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dequantizePrimitive } from '@gltf-transform/functions';
import { MeshoptDecoder } from 'meshoptimizer';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = path.join(process.cwd(), 'public', 'models');
export const RIGS = ['hero_m', 'hero_f', 'npc_nu', 'npc_lao', 'npc_merchant', 'npc_villager', 'npc_ba', 'master'];
// characters.js HEIGHT (người chơi) · npc-variety.js RIG_META[id].height (khoảng chiều cao NPC)
export const HEIGHT = { hero_m: 1.76, hero_f: 1.66, master: 1.74, npc_villager: 1.6, npc_merchant: 1.72, npc_lao: 1.66, npc_ba: 1.54, npc_nu: 1.63 };
export const NPC_RANGE = { hero_m: [1.70, 1.82], npc_merchant: [1.66, 1.78], npc_lao: [1.59, 1.72], master: [1.67, 1.80], hero_f: [1.60, 1.71], npc_nu: [1.55, 1.66], npc_villager: [1.56, 1.67], npc_ba: [1.49, 1.60] };
// tỉ lệ người thật (Drillis & Contini 1966, theo chiều cao H) — chỉ để so, không phải luật game
export const REF = { span: 1.00, thighShin: [0.45, 0.50], hand: [0.10, 0.11], upper: 0.186, fore: 0.146, thigh: 0.245, shin: 0.246, foot: 0.152, biacromial: 0.259, head: 0.130 };
// ngưỡng kết luận «thật sự lệch» (ngoài dải thì ghi cờ)
const TOL = { span: 0.07, thighShin: [0.43, 0.52], hand: [0.09, 0.125] };

const args = process.argv.slice(2);
const flag = (k) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
const ids = args.filter((a, i) => !a.startsWith('--') && (i === 0 || !args[i - 1].startsWith('--')));

await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });

// ma trận 4×4 cột-chính (Float64Array 16) — tự viết để không phụ thuộc phiên bản gltf-transform
const mul = (a, b) => { const o = new Float64Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; };
const inv = (a) => {
  const o = new Float64Array(16), a00 = a[0], a01 = a[1], a02 = a[2], a03 = a[3], a10 = a[4], a11 = a[5], a12 = a[6], a13 = a[7], a20 = a[8], a21 = a[9], a22 = a[10], a23 = a[11], a30 = a[12], a31 = a[13], a32 = a[14], a33 = a[15];
  const b00 = a00 * a11 - a01 * a10, b01 = a00 * a12 - a02 * a10, b02 = a00 * a13 - a03 * a10, b03 = a01 * a12 - a02 * a11, b04 = a01 * a13 - a03 * a11, b05 = a02 * a13 - a03 * a12, b06 = a20 * a31 - a21 * a30, b07 = a20 * a32 - a22 * a30, b08 = a20 * a33 - a23 * a30, b09 = a21 * a32 - a22 * a31, b10 = a21 * a33 - a23 * a31, b11 = a22 * a33 - a23 * a32;
  let det = b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06;
  if (!det) throw new Error('ma trận suy biến'); det = 1 / det;
  o[0] = (a11 * b11 - a12 * b10 + a13 * b09) * det; o[1] = (a02 * b10 - a01 * b11 - a03 * b09) * det; o[2] = (a31 * b05 - a32 * b04 + a33 * b03) * det; o[3] = (a22 * b04 - a21 * b05 - a23 * b03) * det;
  o[4] = (a12 * b08 - a10 * b11 - a13 * b07) * det; o[5] = (a00 * b11 - a02 * b08 + a03 * b07) * det; o[6] = (a32 * b02 - a30 * b05 - a33 * b01) * det; o[7] = (a20 * b05 - a22 * b02 + a23 * b01) * det;
  o[8] = (a10 * b10 - a11 * b08 + a13 * b06) * det; o[9] = (a01 * b08 - a00 * b10 - a03 * b06) * det; o[10] = (a30 * b04 - a31 * b02 + a33 * b00) * det; o[11] = (a21 * b02 - a20 * b04 - a23 * b00) * det;
  o[12] = (a11 * b07 - a10 * b09 - a12 * b06) * det; o[13] = (a00 * b09 - a01 * b07 + a02 * b06) * det; o[14] = (a31 * b01 - a30 * b03 - a32 * b00) * det; o[15] = (a20 * b03 - a21 * b01 + a22 * b00) * det;
  return o;
};
const tr = (m) => [m[12], m[13], m[14]];
const d3 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const mean = (a, b) => (a == null ? b : b == null ? a : 0.5 * (a + b));
const pct = (arr, q) => { if (!arr.length) return NaN; const s = Float64Array.from(arr).sort(); return s[Math.min(s.length - 1, Math.max(0, Math.round((s.length - 1) * q)))]; };
function bbox(P) { const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < P.length; i += 3) for (let k = 0; k < 3; k++) { if (P[i + k] < lo[k]) lo[k] = P[i + k]; if (P[i + k] > hi[k]) hi[k] = P[i + k]; } return { lo, hi }; }
const cat = (a, b) => { const o = new a.constructor(a.length + b.length); o.set(a); o.set(b, a.length); return o; };

/** Đọc một GLB: xương (IBM, TRS, cây cha con) + lưới ở tư thế gắn da (mét) và ở TRS ghi trong file + khớp chủ đạo từng đỉnh.
 *  Khung "gắn da" chuẩn: BindMatrix của GLTFLoader là ma trận đơn vị → toạ độ da = Σ wᵢ·IBMᵢ⁻¹·v = v (đơn vị chuẩn hoá).
 *  IBM = [Rᵀ·s | Rᵀ(c − p)] (s = nửa bề lớn nhất của lưới gốc, mét) → nhân mọi thứ với s thì được mét, gốc toạ độ = tâm khung bao lưới. */
export async function readRig(id, suffix, dir = DIR) {
  const doc = await io.read(path.join(dir, id + suffix + '.glb')), root = doc.getRoot();
  const r = { id, suffix, names: [], Q: {}, W: {}, kids: {}, P: null, Pt: null, dom: null, wh: null, tris: 0, verts: 0, nScale: 1, skins: root.listSkins().length };
  const skins = root.listSkins(), skinNodes = root.listNodes().filter((n) => n.getMesh() && n.getSkin());
  // tỉ lệ của ma trận thế giới nút lưới (0,01 với rig Meshy: lưới gốc tính bằng cm dưới Armature thu 0,01) — game nhân nó lên kết quả da
  if (skinNodes.length) { const N0 = skinNodes[0].getWorldMatrix(); r.nScale = Math.hypot(N0[0], N0[1], N0[2]) || 1; }
  let S = 1;
  for (const sk of skins) {
    const ibm = sk.getInverseBindMatrices().getArray(); S = Math.hypot(ibm[0], ibm[1], ibm[2]);   // đơn vị lưới gốc (cm hoặc m) cho 1 đơn vị chuẩn hoá
  }
  r.scale = S; const SM = S * r.nScale;                                                           // mét cho 1 đơn vị chuẩn hoá
  for (const sk of skins) {
    const joints = sk.listJoints(), nm = joints.map((n) => n.getName()), ibm = sk.getInverseBindMatrices().getArray();
    for (let j = 0; j < nm.length; j++) {
      if (r.Q[nm[j]] != null) continue;
      r.names.push(nm[j]); r.Q[nm[j]] = tr(inv(Float64Array.from(ibm.subarray(j * 16, j * 16 + 16)))).map((x) => x * SM);   // khớp ở tư thế gắn da (mét)
      r.W[nm[j]] = Float64Array.from(joints[j].getWorldMatrix());                                                            // TRS ghi trong file (thế giới GLB)
      r.kids[nm[j]] = joints[j].listChildren().map((c) => c.getName()).filter((x) => nm.includes(x));
    }
  }
  for (const mn of root.listNodes()) {
    const mesh = mn.getMesh(); if (!mesh) continue;
    const sk = mn.getSkin(), joints = sk ? sk.listJoints() : [], nm = joints.map((n) => n.getName());
    const N = Float64Array.from(mn.getWorldMatrix()); r.nScale = Math.hypot(N[0], N[1], N[2]) || 1;
    const Wm = {}, Im = {}, Qm = {};
    for (let j = 0; j < nm.length; j++) { Wm[j] = r.W[nm[j]]; Im[j] = mul(Wm[j], Float64Array.from(sk.getInverseBindMatrices().getArray().subarray(j * 16, j * 16 + 16))); Qm[j] = joints[j].getName(); }
    for (const prim of mesh.listPrimitives()) {
      const p = prim.clone(); dequantizePrimitive(p);
      const pos = p.getAttribute('POSITION').getArray(), cnt = p.getAttribute('POSITION').getCount();
      const ji = p.getAttribute('JOINTS_0').getArray(), we = p.getAttribute('WEIGHTS_0').getArray();
      const P = new Float64Array(cnt * 3), Pt = new Float64Array(cnt * 3), dom = new Int32Array(cnt), wh = new Float64Array(cnt);
      for (let i = 0; i < cnt; i++) {
        const x0 = pos[i * 3], y0 = pos[i * 3 + 1], z0 = pos[i * 3 + 2];
        let tx = 0, ty = 0, tz = 0, best = -1, bi = -1;
        for (let k = 0; k < 4; k++) {
          const w = we[i * 4 + k]; if (!(w > 0)) continue;
          const j = ji[i * 4 + k], m = Im[j];
          tx += w * (m[0] * x0 + m[4] * y0 + m[8] * z0 + m[12]); ty += w * (m[1] * x0 + m[4 + 1] * y0 + m[9] * z0 + m[13]); tz += w * (m[2] * x0 + m[6] * y0 + m[10] * z0 + m[14]);
          if (w > best) { best = w; bi = j; }
        }
        P[i * 3] = SM * x0; P[i * 3 + 1] = SM * y0; P[i * 3 + 2] = SM * z0;    // gắn da, mét
        Pt[i * 3] = tx; Pt[i * 3 + 1] = ty; Pt[i * 3 + 2] = tz;               // TRS ghi trong file, thế giới GLB (trước ma trận nút lưới)
        dom[i] = r.names.indexOf(Qm[bi]); wh[i] = Math.max(best, 0);
      }
      r.tris += (p.getIndices()?.getCount() || cnt) / 3; r.verts += cnt;
      r.P = r.P ? cat(r.P, P) : P; r.Pt = r.Pt ? cat(r.Pt, Pt) : Pt; r.dom = r.dom ? cat(r.dom, dom) : dom; r.wh = r.wh ? cat(r.wh, wh) : wh;
      p.dispose();
    }
  }
  return r;
}
const J = (r, name) => (r.Q[name] || null);
function verts(r, pred) { const out = []; for (let i = 0; i < r.dom.length; i++) if (pred(r.names[r.dom[i]], r.wh[i])) out.push([r.P[i * 3], r.P[i * 3 + 1], r.P[i * 3 + 2]]); return out; }

/** Một bên tay: upper arm, forearm, bàn tay (cổ tay → chỏm ngón, đo trên lưới), chỏm ngón. */
export function measureSide(near, lod, side) {
  const S = J(lod, side + 'Arm'), E = J(lod, side + 'ForeArm'), W = J(lod, side + 'Hand');
  const o = { upper: S && E ? d3(S, E) : null, fore: E && W ? d3(E, W) : null, tpose: !!(S && E && Math.abs(E[0] - S[0]) > Math.abs(E[1] - S[1])) };
  const isArm = (nm) => nm.startsWith(side + 'Shoulder') || nm.startsWith(side + 'Arm') || nm.startsWith(side + 'ForeArm') || nm.startsWith(side + 'Hand');
  const handV = verts(near, (nm) => nm.startsWith(side + 'Hand')), armV = verts(near, isArm);
  o.handVerts = handV.length;
  if (!W || !handV.length || !o.fore) return o;
  // bàn tay = đỉnh (gắn xương bàn tay / ngón) xa khớp cổ tay nhất; bỏ ống tay / đồ treo: cách trục cổ tay ≤ 6,5 cm và dọc trục trong (−3; 30) cm
  const u = [(W[0] - E[0]) / o.fore, (W[1] - E[1]) / o.fore, (W[2] - E[2]) / o.fore];
  let best = 0, tip = null, core = 0;
  for (const p of handV) {
    const rx = p[0] - W[0], ry = p[1] - W[1], rz = p[2] - W[2], a = rx * u[0] + ry * u[1] + rz * u[2];
    if (Math.hypot(rx - a * u[0], ry - a * u[1], rz - a * u[2]) > 0.065 || a < -0.03 || a > 0.30) continue;
    core++;
    const d = Math.hypot(rx, ry, rz);
    if (d > best) { best = d; tip = p; }
  }
  o.coreVerts = core; o.handMesh = best > 0 ? best : null; o.hand = o.handMesh; o.tip = tip;
  // rig có xương ngón (hero_f): thêm chiều dài theo xương cổ tay → chỏm ngón giữa để đối chiếu (xương ngón út của hero_f đặt sai, dài 20 cm — không dùng)
  const kidsN = (n) => (lod.kids[n] || []);
  const mid = kidsN(side + 'Hand').find((c) => /Middle1$/i.test(c));
  if (mid && W) { let n = mid; while (kidsN(n).length && n !== kidsN(n)[0]) n = kidsN(n)[0]; o.handBone = d3(W, J(lod, n)); }
  if (o.tpose) { // tay ngang: chỏm ngón = đỉnh bàn tay xa trục giữa nhất; so với mọi đỉnh của cả cánh tay để lộ ống tay phủ ngoài
    const s = side === 'Left' ? 1 : -1, fx = (V) => V.reduce((m, p) => Math.max(m, s * p[0]), -1e9);
    o.tipX = fx(handV); o.armMaxX = fx(armV); o.sleeveBeyondTip = Math.max(0, o.armMaxX - o.tipX);
    o.hand = Math.max(o.hand, o.tipX - s * W[0]);
  }
  return o;
}
function legSide(lod, near, side, sole) {
  const hp = J(lod, side + 'UpLeg'), kn = J(lod, side + 'Leg'), an = J(lod, side + 'Foot'), to = J(lod, side + 'ToeBase'), te = J(lod, side + 'Toe_end');
  const o = { thigh: hp && kn ? d3(hp, kn) : null, shin: kn && an ? d3(kn, an) : null, hipY: hp ? hp[1] - sole : null, kneeY: kn ? kn[1] - sole : null, ankleH: an ? an[1] - sole : null, ankleToToe: an && to ? d3(an, to) : null, toeJointToEnd: to && te ? d3(to, te) : null, foot: null, footVerts: 0 };
  // bàn chân theo lưới: gót → ngón của các đỉnh gắn xương cổ chân / ngón, trong bán kính 8,5 cm quanh trục cổ chân → ngón và dưới cổ chân 11,5 cm
  if (!an || !to) return o;
  const ax = [to[0] - an[0], to[1] - an[1], to[2] - an[2]], al = d3(an, to) || 1;
  const f = [ax[0] / Math.hypot(ax[0], ax[2]), 0, ax[2] / Math.hypot(ax[0], ax[2])];
  const pr = verts(near, (nm) => nm === side + 'Foot' || nm.startsWith(side + 'Toe')).filter((p) => p[1] <= an[1] + 0.115).filter((p) => {
    const t = Math.max(0, Math.min(1.45, ((p[0] - an[0]) * ax[0] + (p[1] - an[1]) * ax[1] + (p[2] - an[2]) * ax[2]) / (al * al)));
    return d3(p, [an[0] + t * ax[0], an[1] + t * ax[1], an[2] + t * ax[2]]) <= 0.085;
  }).map((p) => (p[0] - an[0]) * f[0] + (p[2] - an[2]) * f[2]);
  o.footVerts = pr.length;
  if (pr.length >= 12) o.foot = Math.max(...pr) - Math.min(...pr);
  return o;
}
export function measure(id, near, lod) {
  const bb = bbox(near.P), H = bb.hi[1] - bb.lo[1];                       // mét, tư thế gắn da
  const bbt = bbox(lod.Pt), fitH = (bbt.hi[1] - bbt.lo[1]) * lod.nScale;  // đúng cách createCharacter đo (sau ma trận nút lưới)
  const k = HEIGHT[id] / fitH, K = k * near.nScale;                       // k: thế giới GLB → game · K: mét (gắn da) → mét trong game
  const headV = verts(near, (nm) => /^head/i.test(nm));
  const headH = headV.length ? Math.max(...headV.map((p) => p[1])) - Math.min(...headV.map((p) => p[1])) : null;
  // chuỗi cột sống + cổ + đầu: đi theo cây xương từ Hips lên tới đỉnh đầu
  const chain = []; let cur = lod.names.findIndex((nm) => /^hips$|pelvis/i.test(nm));
  while (cur >= 0 && chain.length < 12) {
    chain.push(cur);
    const nm = lod.names[cur]; if (/head_end|HeadTop_End|headtop/i.test(nm)) break;
    const kids = (lod.kids[lod.names[cur]] || []).filter((c) => /spine|chest|neck|head/i.test(c) && !/front|shoulder|arm|hand/i.test(c));
    if (!kids.length) break;
    cur = lod.names.indexOf(kids[kids.length - 1]);
  }
  let spineLen = 0; for (let i = 1; i < chain.length; i++) spineLen += d3(lod.Q[lod.names[chain[i]]], lod.Q[lod.names[chain[i - 1]]]);
  const spineTop = lod.Q[lod.names[chain[chain.length - 1]]][1], hips = lod.Q[lod.names[chain[0]]];
  const L = measureSide(near, lod, 'Left'), R = measureSide(near, lod, 'Right');
  const EL = J(lod, 'LeftForeArm'), ER = J(lod, 'RightForeArm'), WL = J(lod, 'LeftHand'), WR = J(lod, 'RightHand'), NK = J(lod, 'neck'), HD = J(lod, 'Head');
  const yOf = (a, b) => (mean(a?.[1], b?.[1]) != null ? mean(a[1], b[1]) - bb.lo[1] : null);   // độ cao trung bình L/R của một cặp khớp (trên mặt đất)
  const SL = J(lod, 'LeftArm'), SR = J(lod, 'RightArm'), shW = SL && SR ? d3(SL, SR) : null;
  let shMesh = null, shMeshFull = null, spanAllX = null;
  if (SL && SR) {
    const jx = Math.max(Math.abs(SL[0]), Math.abs(SR[0])), ys = 0.5 * (SL[1] + SR[1]); let mn = 1e9, mx = -1e9, fm = 1e9, fx = -1e9, am = 1e9, ax = -1e9;
    for (let i = 0; i < near.P.length; i += 3) {
      const x = near.P[i], y = near.P[i + 1], nm = near.names[near.dom[i]], arm = /^(Left|Right)(Shoulder|Arm|ForeArm|Hand)/.test(nm);
      am = Math.min(am, x); ax = Math.max(ax, x);
      if (Math.abs(y - ys) > 0.02 || Math.abs(x) > jx + 0.075) continue;
      fm = Math.min(fm, x); fx = Math.max(fx, x);
      if (arm) continue;
      mn = Math.min(mn, x); mx = Math.max(mx, x);
    }
    if (mx > mn) shMesh = mx - mn; if (fx > fm) shMeshFull = fx - fm; spanAllX = ax - am;
  }
  const LL = legSide(lod, near, 'Left', bb.lo[1]), LR = legSide(lod, near, 'Right', bb.lo[1]);
  const upper = mean(L.upper, R.upper), fore = mean(L.fore, R.fore), hand = mean(L.hand, R.hand);
  const spanChain = shW != null && L.upper && L.fore && L.hand && R.upper && R.fore && R.hand ? shW + L.upper + L.fore + L.hand + R.upper + R.fore + R.hand : null;
  const spanDirect = L.tpose && R.tpose && L.tip && R.tip ? L.tip[0] - R.tip[0] : null;
  const spanBone = L.handBone && R.handBone ? shW + L.upper + L.fore + L.handBone + R.upper + R.fore + R.handBone : null;   // chỉ rig có xương ngón
  const thigh = mean(LL.thigh, LR.thigh), shin = mean(LL.shin, LR.shin), foot = mean(LL.foot, LR.foot);
  const g = (v) => (v == null ? null : v * 100 * K);                 // m (gắn da) → cm trong game
  const r = (v) => (v == null || !H ? null : v / H);                 // theo chiều cao khung bao ở tư thế gắn da
  return {
    id, k, K, metresPerUnit: near.scale * near.nScale, nScale: near.nScale, gameHeightDefault: HEIGHT[id], npcRange: NPC_RANGE[id], joints: lod.names.length, skins: lod.skins,
    heightBind: g(H), heightStandGameCm: HEIGHT[id] * 100,
    headH: g(headH), headHRatio: r(headH),
    spineChainNames: chain.map((c) => lod.names[c]), spineLen: g(spineLen), spineRise: g(spineTop - hips[1]),
    upper: g(upper), fore: g(fore), hand: g(hand), handL: g(L.hand), handR: g(R.hand), tpose: L.tpose && R.tpose, handBoneL: g(L.handBone), handBoneR: g(R.handBone), fingerBones: !!(L.handBone || R.handBone),
    upperRatio: r(upper), foreRatio: r(fore), upperOverFore: upper && fore ? upper / fore : null, handRatio: r(hand),
    spanChain: g(spanChain), spanDirect: g(spanDirect), spanChainRatio: r(spanChain), spanDirectRatio: r(spanDirect), spanBone: g(spanBone), spanBoneRatio: r(spanBone),
    thigh: g(thigh), shin: g(shin), thighShin: g(mean(LL.thigh, LR.thigh) + mean(LL.shin, LR.shin)),
    thighRatio: r(thigh), shinRatio: r(shin), thighShinRatio: r(thigh + shin), thighOverShin: thigh && shin ? thigh / shin : null,
    hipY: g(mean(LL.hipY, LR.hipY)), kneeY: g(mean(LL.kneeY, LR.kneeY)), ankleH: g(mean(LL.ankleH, LR.ankleH)),
    foot: g(foot), footBone: g(LL.ankleToToe ? LL.ankleToToe + (LL.toeJointToEnd || 0) : null), footRatio: r(foot), footOverFore: foot && fore ? foot / fore : null, footVerts: LL.footVerts,
    shoulderJoints: g(shW), shoulderMesh: g(shMeshFull ?? shMesh), shoulderTorsoMesh: g(shMesh), shoulderJointsRatio: r(shW), shoulderMeshRatio: r(shMeshFull ?? shMesh),
    jointY: { shoulder: g(yOf(SL, SR)), elbow: g(yOf(EL, ER)), wrist: g(yOf(WL, WR)), neck: g(NK ? NK[1] - bb.lo[1] : null), head: g(HD ? HD[1] - bb.lo[1] : null) },
    shoulderMeshFull: g(shMeshFull), meshXExtent: g(spanAllX), meshXOverH: r(spanAllX),
    sleeveBeyondTip: g(Math.max(L.sleeveBeyondTip || 0, R.sleeveBeyondTip || 0)), trisNear: Math.round(near.tris), trisLod: Math.round(lod.tris),
  };
}
const f1 = (v) => (v == null ? '—' : v.toFixed(1)), f2 = (v) => (v == null ? '—' : v.toFixed(2)), f3 = (v) => (v == null ? '—' : v.toFixed(3));
/** Cờ lệch tỉ lệ của một rig (cùng ngưỡng với kết luận §4 của BONES.md). */
export function flags(m) {
  const out = [], s = Math.min(m.spanChainRatio, m.spanDirectRatio ?? 1), t = m.thighShinRatio, h = m.handRatio;
  if (s != null) { if (s < 0.90) out.push('SẢI TAY NGẮN'); else if (s < 0.95) out.push('sải tay hơi ngắn'); }
  if (t != null) { if (t < 0.43) out.push('CHÂN NGẮN (đùi+cẳng)'); else if (t < 0.45) out.push('chân hơi ngắn'); }
  if (m.thighOverShin != null && m.thighOverShin < 0.9) out.push('GỐI CAO (đùi < cẳng)');
  if (h != null) { if (h < 0.10) out.push('BÀN TAY NHỎ'); else if (h > 0.115) out.push('BÀN TAY TO'); }
  if (Math.abs(m.handL - m.handR) > 2) out.push('TAY L/R LỆCH');
  if (m.shoulderJointsRatio != null && m.shoulderJointsRatio < 0.16) out.push('VAI HẸP');
  return out;
}
export const HEAD = '| Rig | k (GLB→game) | Cao (gắn da) | Cao đứng | Đầu | Sống+Cổ+Đầu (chuỗi / nâng) | Upper arm | Forearm | Bàn tay L / R | Sải tay chuỗi | Sải trực tiếp (chữ T) | **Sải / H** | Đùi | Cẳng | **(Đùi+Cẳng)/H** | Bàn chân | Vai khớp / lưới | Tay | Cờ |';
export const SEP = '|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|';
export const row = (m) => `| ${m.id} | ${m.k.toFixed(4)} | ${f1(m.heightBind)} | ${f1(m.heightStandGameCm)} | ${f1(m.headH)} (${f2(m.headHRatio)}H) | ${f1(m.spineLen)} / ${f1(m.spineRise)} | ${f1(m.upper)} (${f3(m.upperRatio)}) | ${f1(m.fore)} (${f3(m.foreRatio)}) | ${f1(m.handL)} / ${f1(m.handR)}${m.fingerBones ? ` (xương ngón giữa ${f1(m.handBoneL)} / ${f1(m.handBoneR)})` : ''} | ${f1(m.spanChain)} | ${f1(m.spanDirect)} | **${f3(m.spanChainRatio)}**${m.spanDirectRatio != null ? ' (' + f3(m.spanDirectRatio) + ')' : ''} | ${f1(m.thigh)} | ${f1(m.shin)} | **${f3(m.thighShinRatio)}** (${f2(m.thighOverShin)}) | ${f1(m.foot)} (${f2(m.footRatio)}H) | ${f1(m.shoulderJoints)} / ${f1(m.shoulderMesh)} | ${m.tpose ? 'T' : 'A'} | ${flags(m).join('; ') || '—'} |`;

const list = (T, pred, txt) => T.filter(pred).map(txt).join('; ') || 'không rig nào';
const gap = (m) => (m.spanDirect != null ? m.spanChain - m.spanDirect : null);
const spanTxt = (m) => (m.spanDirect != null ? `${m.id} **${f1(m.spanChain)} / ${f1(m.spanDirect)} cm = ${f3(m.spanChainRatio)} / ${f3(m.spanDirectRatio)} H**` : `${m.id} **${f1(m.spanChain)} cm = ${f3(m.spanChainRatio)} H** (chuỗi xương)`);
const spanMin = (m) => Math.min(m.spanChainRatio, m.spanDirectRatio ?? 1);
const RIG_NOTE = { hero_m: 'người chơi nam', hero_f: 'người chơi nữ', master: 'trưởng quán', npc_villager: 'bà lão', npc_merchant: 'lái buôn', npc_lao: 'lão nông', npc_ba: 'bà cụ', npc_nu: 'thiếu nữ' };

/** Sinh BONES.md từ số liệu — mọi con số trong kết luận đều lấy từ `results`, không viết tay. */
export function renderMd(T) {
  const tp = T.filter((m) => m.tpose && m.spanDirect != null), ap = T.filter((m) => !m.tpose);
  const short = T.filter((m) => spanMin(m) < 0.90), slight = T.filter((m) => spanMin(m) >= 0.90 && m.spanChainRatio < 0.95), okSpan = T.filter((m) => !short.includes(m) && !slight.includes(m));
  const legShort = T.filter((m) => m.thighShinRatio < 0.43), legSlight = T.filter((m) => m.thighShinRatio >= 0.43 && m.thighShinRatio < 0.45);
  const kneeHigh = T.filter((m) => m.thighOverShin != null && m.thighOverShin < 0.9), kneeY = kneeHigh.map((m) => m.kneeY / m.heightBind), kneeRange = kneeY.length ? `${f3(Math.min(...kneeY))}–${f3(Math.max(...kneeY))}` : '—';
  const handSmall = T.filter((m) => m.handRatio < 0.10), handBig = T.filter((m) => m.handRatio > 0.115), handLr = T.filter((m) => Math.abs(m.handL - m.handR) > 2);
  const shNarrow = T.filter((m) => m.shoulderJointsRatio < 0.16);
  const L = [];
  L.push('# BẢNG ĐO ĐỘ DÀI XƯƠNG — 8 rig nhân vật (chỉ đo, KHÔNG sửa)', '');
  L.push('Ngày 2026-11-25 · việc «Cỏ giống thật + nhân vật Blender» (WORK_RULES §1) · sinh bởi `node scripts/char-bones.mjs --md <file này> --json bones.json` (số liệu thô: `bones.json` cạnh file).', '');
  L.push('**Nguồn:** armature + lưới của file GLB THẬT trong `public/models/` (`<id>.glb` lưới gần, `<id>.lod.glb` xương + clip). Không dùng bản sửa thử; không GLB nào bị ghi.', '');
  L.push('## 1. Cách đo và hệ số tỉ lệ GLB → game', '');
  L.push('- Toạ độ khớp lấy từ **tư thế gắn da = `inverseBindMatrices⁻¹`**. TRS của nút xương trong GLB Meshy là MỘT KHUNG HOẠT ẢNH, không phải tư thế nghỉ (manifest §1.3), nên không dùng nó để đo chiều dài.', '');
  L.push('- `GLTFLoader` gắn da với `bindMatrix` = ma trận đơn vị: toạ độ thế giới = (ma trận nút lưới) · Σ wᵢ·(TRS xương)·IBMᵢ·v. Game đo `fit.h` đúng công thức đó trên lưới `.lod` ở TRS ghi trong file (`Box3.setFromObject(obj, true)` trong `characters.js createCharacter`), rồi **k = height / fit.h**.');
  L.push('- **K = k × tỉ lệ nút lưới** = mét ở tư thế gắn da → mét trong game. Mọi số ở mục 2–3 là **cm trong game** (mét × 100 × K). `height` = `HEIGHT[id]` với người chơi; NPC lấy chiều cao từng người trong `RIG_META[id].height` (`npc-variety.js`) nên cm của NPC co theo tỉ lệ đó.', '');
  L.push('| Rig | Vai diễn | Đơn vị gốc của lưới | k (thế giới GLB → game) | K (mét gắn da → mét game) | Cao hiển thị (cm) | Khoảng chiều cao NPC (m) |', '|---|---|---|---|---|---|---|');
  for (const m of T) L.push(`| ${m.id} | ${RIG_NOTE[m.id] || ''} | ${m.nScale < 0.5 ? 'cm, nút lưới thu 0,01' : 'm'} | ${m.k.toFixed(4)} | ${m.K.toFixed(4)} | ${f1(m.heightStandGameCm)} | ${m.npcRange.join(' – ')} |`);
  L.push('', '## 2. Bảng đo (cm trong game · số trong ngoặc = theo chiều cao H của khung bao ở tư thế gắn da)', '');
  L.push('- **Sải tay chuỗi** = |khớp vai trái − phải| + (vai → khuỷu + khuỷu → cổ tay + cổ tay → chỏm ngón) × 2 — đúng với mọi tư thế.');
  L.push('- **Sải trực tiếp** = chỏm ngón trái → phải đo trên lưới; chỉ có khi hai tay giơ ngang (chữ T). Với rig chữ T nó bằng đúng bề ngang lớn nhất của cả mô hình (ống tay không phủ ra ngoài ngón tay).');
  L.push('- **Bàn tay** = cổ tay → đỉnh xa nhất của lưới gắn xương bàn tay / ngón. **Bàn chân** = gót → ngón theo lưới quanh trục cổ chân → ngón. **Vai** = khoảng cách 2 khớp vai / bề ngang lưới ở ngang vai (gồm cơ vai + áo). **Đầu** gồm tóc, búi, mũ.');
  L.push('- **Sống + cổ + đầu** = chuỗi xương Hips → Spine02 → Spine01 → Spine → neck → Head → head_end: tổng độ dài / độ nâng thẳng đứng.', '');
  L.push(HEAD, SEP); for (const m of T) L.push(row(m));
  L.push('', 'So với người thật (Drillis & Contini 1966, theo chiều cao H): sải tay ≈ 1,00 H · đùi 0,245 H · cẳng chân 0,246 H · upper arm 0,186 H · forearm 0,146 H · bàn chân 0,152 H · bề vai 2 mỏm 0,259 H · đầu 0,130 H.', '');
  L.push('## 3. Vị trí khớp theo chiều cao (H = 1,000) — người thật: vai 0,818 · khuỷu 0,630 · cổ tay 0,485 · háng 0,530 · gối 0,285 · cổ chân 0,039', '');
  L.push('Rig chữ T: khuỷu và cổ tay ngang tầm vai là bình thường (tay giơ ngang).', '', '| Rig | Vai | Khuỷu | Cổ tay | Cổ | Háng | Gối | Cổ chân | Đùi / cẳng | Upper arm / forearm |', '|---|---|---|---|---|---|---|---|---|---|');
  for (const m of T) { const f = (v) => (v == null ? '—' : (v / m.heightBind).toFixed(3)); L.push(`| ${m.id} | ${f(m.jointY.shoulder)} | ${f(m.jointY.elbow)} | ${f(m.jointY.wrist)} | ${f(m.jointY.neck)} | ${f(m.hipY)} | ${f(m.kneeY)} | ${f(m.ankleH)} | ${f2(m.thighOverShin)} | ${f2(m.upperOverFore)} |`); }
  L.push('', '## 4. Kết luận — rig nào THẬT sự lệch tỉ lệ', '');
  L.push(`1. **Sải tay (chuẩn ≈ chiều cao) — KHÔNG phải artefact tư thế.** Ở ${tp.length} rig chữ T (${tp.map((m) => m.id).join(', ')}), số đo TRỰC TIẾP trên lưới khớp số chuỗi xương (lệch: ${tp.map((m) => `${m.id} ${f1(Math.abs(gap(m)))} cm`).join(', ')}); sải trực tiếp bằng bề ngang lớn nhất của cả mô hình (sai lệch ≤ 0,6 cm) ở ${tp.filter((m) => m.meshXExtent != null && Math.abs(m.meshXExtent - m.spanDirect) <= 0.6).length}/${tp.length} rig — nghĩa là tay kết thúc đúng ở đó trên lưới, không phải đo sót. ${ap.length} rig tay thả xuống (${ap.map((m) => m.id).join(', ')}) chỉ có số chuỗi vì tay không ngang. **Thật sự ngắn (< 0,90 H):** ${list(T, (m) => short.includes(m), spanTxt)}. **Hơi ngắn (0,90–0,95 H):** ${list(T, (m) => slight.includes(m), spanTxt)}. **Đạt (≥ 0,95 H):** ${list(T, (m) => okSpan.includes(m), spanTxt)}.`);
  L.push(`2. **Chân (đùi + cẳng ≈ 0,45–0,50 H).** **Thật sự ngắn (< 0,43 H):** ${list(T, (m) => legShort.includes(m), (m) => `${m.id} ${f3(m.thighShinRatio)} H (đùi ${f1(m.thigh)} + cẳng ${f1(m.shin)} cm)`)} · **Hơi ngắn (0,43–0,45 H):** ${list(T, (m) => legSlight.includes(m), (m) => `${m.id} ${f3(m.thighShinRatio)} H (đùi ${f1(m.thigh)} + cẳng ${f1(m.shin)} cm)`)} · **Tổng đủ nhưng GỐI ĐẶT CAO** (cẳng / đùi ≥ 1,11, gối ở ${kneeRange} H thay vì 0,285): ${kneeHigh.map((m) => `${m.id} (${f3(m.kneeY / m.heightBind)} H)`).join(', ') || 'không rig nào'} — các rig này KHÔNG cần kéo dài chân, chỉ cần dời khớp gối xuống.`);
  L.push(`3. **Bàn tay (≈ 0,10–0,11 H) và vai.** Tay nhỏ hơn chuẩn (< 0,10 H): ${list(T, (m) => handSmall.includes(m), (m) => `${m.id} ${f1(m.hand)} cm = ${f3(m.handRatio)} H`)}. Tay to hơn chuẩn (> 0,115 H): ${list(T, (m) => handBig.includes(m), (m) => `${m.id} ${f1(m.hand)} cm = ${f3(m.handRatio)} H`)}. Lệch trái / phải > 2 cm: ${list(T, (m) => handLr.includes(m), (m) => `${m.id} ${f1(m.handL)} / ${f1(m.handR)} cm`)}. Vai hẹp (2 khớp vai < 0,16 H, người thật ≈ 0,19): ${list(T, (m) => shNarrow.includes(m), (m) => `${m.id} ${f1(m.shoulderJoints)} cm = ${f3(m.shoulderJointsRatio)} H`)}.`);
  L.push('', '## 5. Giới hạn của bảng đo', '');
  L.push(`- H là chiều cao khung bao tư thế gắn da, GỒM tóc / búi / mũ: rig đầu to (${T.filter((m) => m.headHRatio > 0.18).map((m) => `${m.id} ${f2(m.headHRatio)} H`).join(', ') || 'không rig nào'}; người thật 0,13 H) có H lớn hơn thân thật vài cm, nên mọi tỉ lệ theo H của rig đó đọc thấp hơn thực tế một chút.`);
  L.push(`- Đầu to và vai thấp là đặc điểm chung của model Meshy này (khớp vai ở ${f3(Math.min(...T.map((m) => m.jointY.shoulder / m.heightBind)))}–${f3(Math.max(...T.map((m) => m.jointY.shoulder / m.heightBind)))} H thay vì 0,818): một phần «tay ngắn / chân ngắn» là do thân trên dài và đầu to, không chỉ do xương tay / xương chân.`);
  L.push(`- Bàn chân của ${T.filter((m) => m.foot == null).map((m) => m.id).join(', ') || 'không rig nào'} đo không được (áo che: không có đỉnh nào gắn xương chân quanh trục cổ chân). Bàn chân các rig khác đo theo lưới quanh trục cổ chân → ngón, không tính mũi giày nhô ra xa.`);
  const fb = T.filter((m) => m.fingerBones && m.spanBone != null);
  if (fb.length) L.push(`- ${fb.map((m) => `${m.id} là rig duy nhất có xương ngón: bàn tay theo LƯỚI ${f1(m.handL)} / ${f1(m.handR)} cm, theo XƯƠNG ngón giữa chỉ ${f1(m.handBoneL)} / ${f1(m.handBoneR)} cm (xương ngón đặt ngắn hơn lưới ngón; xương ngón út lệch tới ~20 cm)`).join('; ')} → sải tay tính theo xương ngón là ${fb.map((m) => `${f1(m.spanBone)} cm = ${f3(m.spanBoneRatio)} H`).join(', ')} (khớp số audit cũ ${fb.map((m) => (m.spanBoneRatio * 100).toFixed(1) + ' %').join(' ')}); số theo lưới tay là ${fb.map((m) => f3(m.spanChainRatio) + ' H').join(' ')}.`);
  L.push('- Chỉ đo. Đổi chiều dài hoặc vị trí khớp = đổi skeleton → phải nướng lại toàn bộ clip (`tools/nhanvat.js` `nv.bake`) và đóng gói lại cả 7 file của rig; nằm ngoài phạm vi đợt sửa lưới này (đợt này skeleton, clip, IBM phải giữ nguyên).');
  return L.join('\n');
}

// chạy như lệnh (đặt cuối file: các hằng dùng bởi renderMd phải được khởi tạo trước)
if (path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const results = [];
  for (const id of ids.length ? ids : RIGS) {
    try { results.push(measure(id, await readRig(id, ''), await readRig(id, '.lod'))); }
    catch (e) { console.error('LỖI đọc', id, e.stack || e.message); }
  }
  console.log(HEAD); console.log(SEP); for (const m of results) console.log(row(m));
  const json = flag('--json'); if (json) { fs.mkdirSync(path.dirname(json), { recursive: true }); fs.writeFileSync(json, JSON.stringify({ source: 'public/models/<id>.glb + <id>.lod.glb (armature: inverseBindMatrices)', ref: REF, tol: TOL, rigs: results }, null, 1)); console.log('ghi', json); }
  const md = flag('--md'); if (md) { fs.mkdirSync(path.dirname(md), { recursive: true }); fs.writeFileSync(md, renderMd(results)); console.log('ghi', md); }
}
