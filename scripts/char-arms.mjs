// ============================================================================
//  char-arms.mjs — KÉO DÀI TAY nhân vật theo CÔNG THỨC của phiên chính (không nướng lại clip).
//  Việc «Cỏ giống thật + nhân vật» (WORK_RULES §1, 27/11/2026). KHÔNG ghi vào public/models — chỉ xuất bộ file ỨNG VIÊN.
//
//    node scripts/char-arms.mjs --rig npc_nu --k auto --target 0.95 --out <thư mục ứng viên> [--src public/models] [--report <json>]
//    node scripts/char-arms.mjs --rig npc_nu --k 1.62 --out <thư mục ứng viên>
//
//  --k auto : k = (target·H − khoảng cách 2 khớp vai − 2·dài bàn tay) / (2·(cánh tay trên + cẳng tay)) — số đo của scripts/char-bones.mjs
//             trên file hiện tại của rig (H = chiều cao khung bao tư thế gắn da; target mặc định 0,95 như hero_m).
//
//  Ba việc, làm ĐỒNG NHẤT trên mọi file có skin của rig (near, lod, hd, k2, hd.k2, lod.k2); `<rig>.anim.glb` chép nguyên byte:
//   1. LƯỚI (không gian POSITION = không gian của inverse bind matrix), mỗi bên S = gốc Arm, E = gốc ForeArm, W = gốc Hand ở tư thế gắn da:
//        uU = (E−S)/|E−S|, uF = (W−E)/|W−E|, ΔU = (k−1)·|E−S|, ΔF = (k−1)·|W−E|
//        a = w(Arm), b = w(ForeArm), c = w(Hand + mọi con cháu của Hand); trọng số lên con khác của Arm / ForeArm coi như cha của nó
//        sU = clamp((p−S)·uU/|E−S|, 0, 1), sF = clamp((p−E)·uF/|W−E|, 0, 1)
//        Δ(p) = a·sU·uU·ΔU + b·(uU·ΔU + sF·uF·ΔF) + c·(uU·ΔU + uF·ΔF) ;  p' = p + Δ(p)
//      Đỉnh không có trọng số chuỗi tay giữ NGUYÊN BIT (không lượng tử hoá lại). Đỉnh có Δ ≠ 0 lượng tử hoá lại Int16 14 bit
//      (cùng công thức quantizeAttribute của gltf-transform = cách file hiện tại được ghi) trong CÙNG khung chuẩn hoá.
//      Morph: đích morph lưu ĐỘ DỊCH so với đỉnh gốc; toạ độ đích mới = kéo dài(toạ độ đích cũ) ⇒ d' = d + Δ(p+d) − Δ(p)
//      (đỉnh mặt có Δ = 0 ⇒ mọi đích morph giữ nguyên bit — công cụ in số phần tử bị đổi, mong 0).
//   2. KHỚP: tịnh tiến cục bộ của ForeArm và Hand nhân k (trục cục bộ +Y = trục xương, không đổi hướng ⇒ kênh quay của clip giữ nghĩa).
//      Hệ quả: Δt = (phần quay + tỉ lệ của ma trận xương cha)⁻¹ · (u·Δ) — công cụ tự kiểm hai cách tính ra cùng một vectơ.
//   3. INVERSE BIND MATRIX: tư thế gắn da của khớp j THEO ĐỊNH NGHĨA là inverse(IBM_j) (không gian lưới). Dời khớp ⇒
//      IBM'_j = IBM_j · T(−δ): δ = δU = uU·ΔU cho ForeArm + mọi con cháu của ForeArm KHÔNG thuộc nhánh Hand; δ = δU + δF = δU + uF·ΔF
//      cho Hand + mọi con cháu của Hand. Khớp khác giữ nguyên BIT. (Công cụ đối chiếu với cách dựng chuỗi cha/con — phải trùng.)
//
//  KHÔNG phụ thuộc tư thế nghỉ (TRS ghi trong file) của node: S / E / W lấy thẳng từ IBM. (Đo 02:05: npc_nu rest == bind ở mọi khớp.)
//
//  Trước khi sửa, công cụ TỰ DỪNG (không đoán) khi một trong các điều không đúng, CHỈ trong chuỗi tay:
//    · tỉ lệ xương tay = 1; chuỗi Arm → ForeArm → Hand đúng cha/con;
//    · tịnh tiến cục bộ của ForeArm / Hand là ĐÚNG vectơ độ lệch khớp ở tư thế gắn da (đổi ra khung cục bộ của cha) — nên nhân k = dời dọc trục xương;
//    · clip không có kênh tịnh tiến / tỉ lệ trên bất kỳ xương nào trong nhánh tay;
//    · khung chuẩn hoá còn chỗ (mọi toạ độ mới nằm trong [−1, 1]), lượng tử hoá 14 bit khứu được với bit của file hiện tại.
//  In thêm (chỉ để biết): khớp nào rest ≠ bind ở từng file; góc giữa tịnh tiến node và +Y cục bộ; tỉ lệ |t node| / (σ·|đoạn gắn da|).
// ============================================================================
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { readRig, measure } from './char-bones.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const flag = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const RIG = flag('--rig', ''), KS = flag('--k', 'auto'), TARGET = +flag('--target', '0.95');
const SRC = path.resolve(ROOT, flag('--src', 'public/models'));
const OUT = path.resolve(ROOT, flag('--out', ''));
const REPORT = flag('--report', '') ? path.resolve(ROOT, flag('--report', '')) : '';
const VARIANTS = ['', '.lod', '.hd', '.anim', '.k2', '.hd.k2', '.lod.k2'];
const SIDES = ['Left', 'Right'];
const die = (m) => { console.error('DỪNG — ' + m); process.exit(2); };
if (!RIG) die('thiếu --rig');
if (!flag('--out')) die('thiếu --out (thư mục ứng viên)');
{
  const rel = path.relative(SRC, OUT);
  if (rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel))) die(`--out nằm TRONG ${SRC} — công cụ này không được ghi vào thư mục model thật`);
  if (rel.startsWith('..') && path.relative(OUT, SRC).startsWith('..') === false) die('--out là thư mục cha của --src');
}
const md5 = (f) => crypto.createHash('md5').update(fs.readFileSync(f)).digest('hex');

// ------------------------------------------------------------------ ma trận 4×4 cột-chính (Float64Array 16)
const mul = (a, b) => { const o = new Float64Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; };
function inv(a) {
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
const trOf = (m) => [m[12], m[13], m[14]];
const lin = (m) => Math.hypot(m[0], m[1], m[2]);
const maxDiff = (a, b) => { if (a.length !== b.length) return Infinity; let m = 0; for (let i = 0; i < a.length; i++) { const d = Math.abs(a[i] - b[i]); if (d > m) m = d; } return m; };
const num = (a) => Float64Array.from(a);
const CT = { 5120: 'Int8', 5121: 'Uint8', 5122: 'Int16', 5123: 'Uint16', 5125: 'Uint32', 5126: 'Float32' };
/** mẫu số của accessor chuẩn hoá (giá trị = số nguyên / mẫu số) — đúng cách GLTFLoader giải Int16 normalized (32767) */
const normDiv = (acc) => { if (!acc.getNormalized()) return 1; const ct = acc.getComponentType(); return ct === 5121 ? 255 : ct === 5123 ? 65535 : ct === 5120 ? 127 : ct === 5122 ? 32767 : 1; };
/** Lượng tử hoá Int16 14 bit — NGUYÊN VĂN quantizeAttribute của gltf-transform (cách char-inject.mjs đã ghi file hiện tại). */
const quantize14 = (x) => { const v = Math.min(Math.max(x, -1), 1); let m = Math.round(Math.abs(v) * 8191); m = (m << 2) | (m >> 11); return m * Math.sign(v); };

await MeshoptDecoder.ready; await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });

// tự kiểm: mọi giá trị Int16 mà công thức này sinh ra thì giải ra (v/32767) rồi lượng tử hoá lại phải ra ĐÚNG bit
{
  let bad = 0;
  for (let m = 0; m <= 8191; m++) { const q = (m << 2) | (m >> 11); if (quantize14(q / 32767) !== q) bad++; if (quantize14(-q / 32767) !== -q) bad++; }
  if (bad) die(`lượng tử hoá 14 bit không khứu với chính nó (${bad} giá trị) — không dám ghi`);
}

// ------------------------------------------------------------------ k
const report = { rig: RIG, k: null, target: TARGET, src: SRC, out: OUT, started: new Date().toISOString(), files: [] };
let K = null;
if (KS === 'auto') {
  const m = measure(RIG, await readRig(RIG, '', SRC), await readRig(RIG, '.lod', SRC));
  const need = [m.heightBind, m.shoulderJoints, m.hand, m.upper, m.fore];
  if (need.some((x) => !Number.isFinite(x) || x <= 0)) die(`số đo của char-bones thiếu / bằng 0: ${JSON.stringify(need)}`);
  K = (TARGET * m.heightBind - m.shoulderJoints - 2 * m.hand) / (2 * (m.upper + m.fore));
  report.kFormula = { H: m.heightBind, shoulderJoints: m.shoulderJoints, hand: m.hand, upper: m.upper, fore: m.fore, spanBefore: m.spanChain, ratioBefore: m.spanChainRatio, spanDirectBefore: m.spanDirect, ratioDirectBefore: m.spanDirectRatio, Kgame: m.K };
  console.log(`k = (${TARGET}·${m.heightBind.toFixed(2)} − ${m.shoulderJoints.toFixed(2)} − 2·${m.hand.toFixed(2)}) / (2·(${m.upper.toFixed(2)} + ${m.fore.toFixed(2)})) = ${K.toFixed(6)}`);
  console.log(`trước: sải chuỗi ${m.spanChain.toFixed(1)} cm = ${m.spanChainRatio.toFixed(3)} H` + (m.spanDirectRatio != null ? ` · sải trực tiếp ${m.spanDirect.toFixed(1)} cm = ${m.spanDirectRatio.toFixed(3)} H` : ''));
} else K = +KS;
if (!(K >= 1 && K < 3)) die(`k không hợp lệ: ${KS}`);
report.k = K;

// ------------------------------------------------------------------ một file
async function processFile(variant) {
  const name = RIG + variant + '.glb', src = path.join(SRC, name), dst = path.join(OUT, name);
  const rep = { file: name, bytesBefore: fs.statSync(src).size, md5Before: md5(src) };
  report.files.push(rep);
  const doc = await io.read(src), root = doc.getRoot();
  const skins = root.listSkins();
  if (!skins.length) { fs.copyFileSync(src, dst); rep.noSkin = true; rep.bytesAfter = fs.statSync(dst).size; rep.md5After = md5(dst); console.log(`${name}: không có skin → chép nguyên byte (${rep.bytesBefore} B)`); return; }
  if (skins.length !== 1) die(`${name}: có ${skins.length} skin (mong 1)`);
  const skin = skins[0], joints = skin.listJoints(), nJ = joints.length, names = joints.map((n) => n.getName());
  const idx = new Map(names.map((n, i) => [n, i]));
  if (idx.size !== nJ) die(`${name}: tên khớp bị trùng`);
  const ibmAcc = skin.getInverseBindMatrices(), ibm0 = ibmAcc.getArray();
  if (!(ibm0 instanceof Float32Array) || ibm0.length !== nJ * 16) die(`${name}: accessor IBM không phải Float32 ${nJ}×16 (${ibm0 && ibm0.constructor.name}, ${ibm0 && ibm0.length})`);
  const IBM = [], B = [];
  for (let j = 0; j < nJ; j++) { IBM.push(Float64Array.from(ibm0.subarray(j * 16, j * 16 + 16))); B.push(inv(IBM[j])); }
  const par = joints.map((j) => { const p = j.getParentNode(); return p && idx.has(p.getName()) ? idx.get(p.getName()) : -1; });
  const isUnder = (i, anc) => { for (let q = i; q >= 0; q = par[q]) if (q === anc) return true; return false; };
  const sigma = lin(IBM[0]);                                                   // hệ số tỉ lệ của file (đơn vị gắn da cho 1 đơn vị chuẩn hoá của lưới)
  rep.joints = nJ; rep.sigma = sigma;

  // ---- 1) điều kiện tiên quyết: chuỗi xương + quy ước gắn da
  const chain = {};
  for (const side of SIDES) {
    const A = joints[idx.get(side + 'Arm')], F = joints[idx.get(side + 'ForeArm')], H = joints[idx.get(side + 'Hand')];
    if (!A || !F || !H) die(`${name}: thiếu xương ${side}Arm / ${side}ForeArm / ${side}Hand`);
    if (F.getParentNode() !== A || H.getParentNode() !== F) die(`${name}: chuỗi xương khác mong đợi (${side}ForeArm.cha = ${F.getParentNode()?.getName()}, ${side}Hand.cha = ${H.getParentNode()?.getName()})`);
    for (const n of [A, F, H]) { const s = num(n.getScale()); if (Math.max(...s.map((x) => Math.abs(x - 1))) > 1e-6) die(`${name}: tỉ lệ xương ${n.getName()} ≠ 1 (${s.join(', ')})`); }
    const S = trOf(B[idx.get(side + 'Arm')]), E = trOf(B[idx.get(side + 'ForeArm')]), W = trOf(B[idx.get(side + 'Hand')]);
    const LU = Math.hypot(E[0] - S[0], E[1] - S[1], E[2] - S[2]), LF = Math.hypot(W[0] - E[0], W[1] - E[1], W[2] - E[2]);
    if (!(LU > 0 && LF > 0)) die(`${name}: đoạn xương tay ${side} dài 0`);
    const off = {};
    for (const [b, node] of [['ForeArm', F], ['Hand', H]]) {
      // (b, CHẶN) tịnh tiến cục bộ của node (đơn vị cha) phải là ĐÚNG độ lệch khớp ở tư thế gắn da đổi ra khung cục bộ của cha:
      //     o = Lin(IBM_cha)·(khớp con − khớp cha)  — lấy thẳng từ IBM, KHÔNG dùng tư thế nghỉ của node. Đúng vectơ này ⇒ nhân k là dời khớp dọc trục xương.
      const i = idx.get(side + b), p = par[i], L = mul(IBM[p], B[i]), o = trOf(L), t = num(node.getTranslation());
      const tl = Math.hypot(...t), d = Math.hypot(o[0] - t[0], o[1] - t[1], o[2] - t[2]);
      if (!(tl > 0)) die(`${name}: tịnh tiến cục bộ của ${side}${b} dài 0`);
      if (d > 1e-3 * Math.max(1, tl)) die(`${name}: tịnh tiến node ${side}${b} (${t.map((x) => x.toFixed(5)).join(', ')}) ≠ độ lệch khớp gắn da (${o.map((x) => x.toFixed(5)).join(', ')}) — không kéo theo công thức này`);
      const segLen = b === 'ForeArm' ? LU : LF, sigPar = lin(IBM[p]);
      off[b] = { t, o, dev: d, plusY: +(Math.acos(Math.min(1, Math.max(-1, t[1] / tl))) * 180 / Math.PI).toFixed(4), lenRatioNodeOverSigmaBind: +(tl / (sigPar * segLen)).toFixed(7), sigmaParent: sigPar, cosNodeBind: +((o[0] * t[0] + o[1] * t[1] + o[2] * t[2]) / (tl * Math.hypot(...o))).toFixed(9) };
    }
    chain[side] = { S, E, W, LU, LF, off };
  }
  // CHỈ ĐỂ BIẾT (không chặn): khớp nào có tư thế nghỉ TRS của node ≠ tư thế gắn da. Ở tư thế gắn da mọi khớp có CÙNG một ma trận da
  // M0 = GMⱼ·IBMⱼ (lưới → thế giới; gồm cả độ dời gốc: gốc khung node-world ở bàn chân, khung lưới ở tâm khung bao) ⇒ M0 lấy bằng
  // TRUNG VỊ từng entry trên các khớp, khớp lệch khỏi M0 quá 1e-4 là rest ≠ bind. Cách sửa lấy S / E / W thẳng từ IBM nên không phụ thuộc vào đây.
  {
    const SMj = joints.map((j, jj) => mul(num(j.getWorldMatrix()), IBM[jj]));
    const M0 = new Float64Array(16);
    for (let e = 0; e < 16; e++) { const col = SMj.map((m) => m[e]).sort((a, b) => a - b); M0[e] = col[Math.floor((col.length - 1) / 2)]; }
    const diff = [], devs = {};
    for (let j = 0; j < nJ; j++) { const d = maxDiff(SMj[j], M0); devs[names[j]] = +d.toExponential(2); if (d > 1e-4) diff.push(names[j]); }
    rep.skinMatrix = Array.from(M0, (x) => +x.toPrecision(6)); rep.sigmaWorld = lin(M0); rep.restDiffersFromBind = diff; rep.restDev = devs;
    rep.armRestEqualsBind = Object.fromEntries(SIDES.flatMap((s) => ['Arm', 'ForeArm', 'Hand'].map((b) => [s + b, !diff.includes(s + b)])));
    console.log(`  ${name}: ma trận da chung σw = ${lin(M0).toPrecision(6)}, độ dời gốc = (${[12, 13, 14].map((e) => M0[e].toPrecision(5)).join(', ')}) · rest ≠ bind: ${diff.length}/${nJ} khớp${diff.length ? ' (' + diff.join(', ') + ')' : ''} · lệch lớn nhất ${Math.max(...Object.values(devs)).toExponential(2)} · khớp tay rest == bind: ${Object.entries(rep.armRestEqualsBind).map(([n, v]) => n + '=' + v).join(' ')}`);
  }
  // clip: không kênh tịnh tiến / tỉ lệ trong nhánh tay
  {
    const armIdx = SIDES.flatMap((s) => [s + 'Arm', s + 'ForeArm', s + 'Hand']).map((n) => idx.get(n));
    let nCh = 0, bad = [];
    for (const a of root.listAnimations()) for (const c of a.listChannels()) {
      const tn = c.getTargetNode(), p = tn && idx.has(tn.getName()) ? idx.get(tn.getName()) : -1;
      if (p < 0) continue; nCh++;
      if (c.getTargetPath() !== 'rotation' && armIdx.some((anc) => isUnder(p, anc))) bad.push(`${a.getName()}:${tn.getName()}.${c.getTargetPath()}`);
    }
    rep.animChannelsOnJoints = nCh; rep.animBadChannels = bad;
    if (bad.length) die(`${name}: clip có kênh tịnh tiến / tỉ lệ trên xương nhánh tay: ${bad.slice(0, 6).join(', ')} — phải nướng lại clip, ngoài phạm vi công thức`);
  }
  // phân nhánh trọng số: 1 = nhánh Arm (không qua ForeArm) · 2 = nhánh ForeArm (không qua Hand) · 3 = nhánh Hand (gồm Hand)
  const cls = new Uint8Array(nJ), sideOf = new Uint8Array(nJ);
  for (let j = 0; j < nJ; j++) for (const [si, side] of SIDES.entries()) {
    if (isUnder(j, idx.get(side + 'Hand'))) { cls[j] = 3; sideOf[j] = si; }
    else if (isUnder(j, idx.get(side + 'ForeArm'))) { cls[j] = 2; sideOf[j] = si; }
    else if (isUnder(j, idx.get(side + 'Arm'))) { cls[j] = 1; sideOf[j] = si; }
  }
  rep.jointsByClass = { a: names.filter((_, j) => cls[j] === 1), b: names.filter((_, j) => cls[j] === 2), c: names.filter((_, j) => cls[j] === 3) };
  const dU = {}, dF = {}, uU = {}, uF = {};
  for (const side of SIDES) {
    const c = chain[side];
    uU[side] = [(c.E[0] - c.S[0]) / c.LU, (c.E[1] - c.S[1]) / c.LU, (c.E[2] - c.S[2]) / c.LU];
    uF[side] = [(c.W[0] - c.E[0]) / c.LF, (c.W[1] - c.E[1]) / c.LF, (c.W[2] - c.E[2]) / c.LF];
    dU[side] = uU[side].map((x) => x * (K - 1) * c.LU); dF[side] = uF[side].map((x) => x * (K - 1) * c.LF);
  }
  /** Δ(p) của một điểm (khung chuẩn hoá của lưới) + trọng số đã gộp theo nhánh */
  const delta = (px, py, pz, w) => {
    let dx = 0, dy = 0, dz = 0;
    for (const [si, side] of SIDES.entries()) {
      const a = w[si * 3], b = w[si * 3 + 1], c = w[si * 3 + 2]; if (!(a + b + c > 0)) continue;
      const ch = chain[side], U = dU[side], F = dF[side];
      const sU = Math.min(1, Math.max(0, ((px - ch.S[0]) * uU[side][0] + (py - ch.S[1]) * uU[side][1] + (pz - ch.S[2]) * uU[side][2]) / ch.LU));
      const sF = Math.min(1, Math.max(0, ((px - ch.E[0]) * uF[side][0] + (py - ch.E[1]) * uF[side][1] + (pz - ch.E[2]) * uF[side][2]) / ch.LF));
      dx += a * sU * U[0] + b * (U[0] + sF * F[0]) + c * (U[0] + F[0]);
      dy += a * sU * U[1] + b * (U[1] + sF * F[1]) + c * (U[1] + F[1]);
      dz += a * sU * U[2] + b * (U[2] + sF * F[2]) + c * (U[2] + F[2]);
    }
    return [dx, dy, dz];
  };

  // ---- 2) lưới
  rep.meshes = [];
  for (const mesh of root.listMeshes()) for (const [pi, prim] of mesh.listPrimitives().entries()) {
    const P = prim.getAttribute('POSITION'), JA = prim.getAttribute('JOINTS_0'), WA = prim.getAttribute('WEIGHTS_0');
    if (!P) continue;
    if (!JA || !WA) die(`${name}: primitive ${pi} có POSITION nhưng không có JOINTS_0 / WEIGHTS_0 (lưới không gắn da trong file nhân vật) — không đụng, dừng`);
    const mr = { prim: pi, verts: P.getCount() }; rep.meshes.push(mr);
    const N = P.getCount(), pDiv = normDiv(P), wDiv = normDiv(WA);
    const raw = P.getArray(), ja = JA.getArray(), wa = WA.getArray();
    if (P.getType() !== 'VEC3' || JA.getType() !== 'VEC4' || WA.getType() !== 'VEC4') die(`${name}: kiểu attribute khác mong đợi (POSITION ${P.getType()}, JOINTS ${JA.getType()}, WEIGHTS ${WA.getType()})`);
    if (P.getNormalized() && P.getComponentType() !== 5122) die(`${name}: POSITION lưu ${CT[P.getComponentType()]} normalized — công cụ chỉ biết Int16 14 bit`);
    if (!P.getNormalized() && !(raw instanceof Float32Array)) die(`${name}: POSITION lưu ${CT[P.getComponentType()]} không chuẩn hoá — không hỗ trợ`);
    if (ja.some((x) => x >= nJ)) die(`${name}: JOINTS_0 vượt số khớp`);
    const isInt = P.getNormalized();
    // quy ước gắn da ở tư thế TRS của file, trên đúng những đỉnh sẽ bị dời
    const GM = joints.map((j) => num(j.getWorldMatrix())), SM = GM.map((g, j) => mul(g, IBM[j]));
    const wAll = new Float64Array(N * 6), wSum = new Float64Array(N);
    const isArm = new Uint8Array(N);
    for (let i = 0; i < N; i++) {
      for (let q = 0; q < 4; q++) {
        const w = wa[i * 4 + q] / wDiv; if (!(w > 0)) continue;
        const j = ja[i * 4 + q]; wSum[i] += w;
        if (cls[j]) { wAll[i * 6 + sideOf[j] * 3 + cls[j] - 1] += w; isArm[i] = 1; }
      }
    }
    let poseDev = 0, poseDevRaw = 0, wOff = 0;
    for (let i = 0; i < N; i++) {
      if (!isArm[i]) continue;
      const M = new Float64Array(16); let ref = null;
      for (let q = 0; q < 4; q++) {
        const w = wa[i * 4 + q] / wDiv; if (!(w > 0)) continue;
        const j = ja[i * 4 + q]; if (!ref && cls[j]) ref = SM[j];
        for (let e = 0; e < 16; e++) M[e] += w * SM[j][e];
      }
      const ws = wSum[i] || 1;
      for (let e = 0; e < 16; e++) { const d = Math.abs(M[e] - ref[e]); if (d > poseDevRaw) poseDevRaw = d; const dn = Math.abs(M[e] / ws - ref[e]); if (dn > poseDev) poseDev = dn; }
      const o = Math.abs(ws - 1); if (o > wOff) wOff = o;
    }
    mr.poseDev = poseDev; mr.poseDevRaw = poseDevRaw; mr.weightSumOff = wOff;   // chỉ để biết (đỉnh gắn tay ở tư thế nghỉ có đúng tư thế gắn da không)
    // Δ từng đỉnh
    const D = new Float64Array(N * 3); let touched = 0, maxAbs = 0, maxAbsAfter = 0, sumAbs = 0, wOther = 0, maxBefore = 0;
    for (let i = 0; i < N * 3; i++) { const a = Math.abs(raw[i] / pDiv); if (a > maxBefore) maxBefore = a; }
    for (let i = 0; i < N; i++) {
      if (!isArm[i]) continue;
      const px = raw[i * 3] / pDiv, py = raw[i * 3 + 1] / pDiv, pz = raw[i * 3 + 2] / pDiv;
      const d = delta(px, py, pz, wAll.subarray(i * 6, i * 6 + 6));
      const m = Math.hypot(d[0], d[1], d[2]);
      for (let q = 0; q < 4; q++) { const w = wa[i * 4 + q] / wDiv; if (w > 0 && !cls[ja[i * 4 + q]]) wOther += w; }
      if (m <= 0) continue;
      touched++; D[i * 3] = d[0]; D[i * 3 + 1] = d[1]; D[i * 3 + 2] = d[2];
      if (m > maxAbs) maxAbs = m; sumAbs += m;
      const ax = Math.abs(px + d[0]), ay = Math.abs(py + d[1]), az = Math.abs(pz + d[2]);
      maxAbsAfter = Math.max(maxAbsAfter, ax, ay, az);
    }
    mr.armVerts = isArm.reduce((s, v) => s + v, 0); mr.touched = touched; mr.untouched = N - touched; mr.maxDelta = maxAbs; mr.meanDelta = touched ? sumAbs / touched : 0;
    mr.maxAbsCoordBefore = maxBefore; mr.maxAbsCoordAfter = Math.max(maxBefore, maxAbsAfter);
    mr.armWeightOnOtherJoints = wOther;
    if (maxAbsAfter > 1 + 1e-9) die(`${name}: primitive ${pi}: toạ độ mới vượt khung chuẩn hoá [−1, 1] (max ${maxAbsAfter.toFixed(4)}) — không kéo được bằng công thức này`);
    // ghi POSITION: chỉ đỉnh có Δ ≠ 0 được lượng tử hoá lại; đỉnh khác giữ nguyên bit
    const out = new raw.constructor(raw);
    let qChanged = 0;
    for (let i = 0; i < N; i++) {
      if (!D[i * 3] && !D[i * 3 + 1] && !D[i * 3 + 2]) continue;
      for (let c = 0; c < 3; c++) {
        const v = raw[i * 3 + c] / pDiv + D[i * 3 + c];
        if (isInt) { const q = quantize14(v); if (q !== raw[i * 3 + c]) qChanged++; out[i * 3 + c] = q; }
        else out[i * 3 + c] = v;
      }
    }
    mr.positionIntsChanged = isInt ? qChanged : null;
    if (isInt) { let rt = 0; for (let i = 0; i < N; i++) { if (!D[i * 3] && !D[i * 3 + 1] && !D[i * 3 + 2]) continue; for (let c = 0; c < 3; c++) if (quantize14(raw[i * 3 + c] / pDiv) !== raw[i * 3 + c]) rt++; } mr.decodeEncodeMismatchOnTouched = rt; }
    P.setArray(out);
    // morph: đích = ĐỘ DỊCH so với đỉnh gốc → d' = d + Δ(p+d) − Δ(p)
    mr.morph = { targets: prim.listTargets().length, elemsChanged: 0, vertsNonzeroOnArm: 0 };
    for (const t of prim.listTargets()) {
      const A = t.getAttribute('POSITION'); if (!A) continue;
      const ta = A.getArray(); if (!(ta instanceof raw.constructor) || A.getNormalized() !== P.getNormalized()) die(`${name}: accessor morph lưu khác kiểu POSITION`);
      const tOut = new ta.constructor(ta); let ch = 0;
      for (let i = 0; i < N; i++) {
        let any = false; for (let c = 0; c < 3; c++) if (ta[i * 3 + c]) any = true;
        if (!any) continue;
        if (!isArm[i]) continue;
        mr.morph.vertsNonzeroOnArm++;
        const d0 = [D[i * 3], D[i * 3 + 1], D[i * 3 + 2]];
        const dd = delta(raw[i * 3] / pDiv + ta[i * 3] / pDiv, raw[i * 3 + 1] / pDiv + ta[i * 3 + 1] / pDiv, raw[i * 3 + 2] / pDiv + ta[i * 3 + 2] / pDiv, wAll.subarray(i * 6, i * 6 + 6));
        for (let c = 0; c < 3; c++) {
          const v = ta[i * 3 + c] / pDiv + dd[c] - d0[c];
          const q = isInt ? quantize14(v) : v; if (q !== ta[i * 3 + c]) { ch++; tOut[i * 3 + c] = q; }
        }
      }
      if (ch) A.setArray(tOut);
      mr.morph.elemsChanged += ch;
    }
  }

  // ---- 3) khớp: tịnh tiến cục bộ của ForeArm / Hand nhân k
  const moved = [];
  for (const side of SIDES) for (const b of ['ForeArm', 'Hand']) {
    const i = idx.get(side + b), node = joints[i], t = num(node.getTranslation()), tn = [t[0] * K, t[1] * K, t[2] * K];
    node.setTranslation(tn);
    // đối chiếu với công thức Δt = (GM_cha⁻¹ chỉ phần quay + tỉ lệ) · (u·Δ): hai cách phải ra cùng một vectơ.
    // u·Δ trong không gian LƯỚI (đơn vị chuẩn hoá) ↔ σ·u·Δ theo đơn vị khung gắn da của cha; khung cục bộ của node ≡ khung gắn da (đã kiểm ở trên)
    // nên Δt = Rᵀ·(σ·u·Δ) với R = phần quay thuần của ma trận thế giới của xương cha.
    const parI = par[i], g = num(joints[parI].getWorldMatrix()), s0 = lin(g);
    const col = (c) => [g[c * 4] / s0, g[c * 4 + 1] / s0, g[c * 4 + 2] / s0];
    const c0 = col(0), c1 = col(1), c2 = col(2);
    if (Math.max(...[c0, c1, c2].map((v) => Math.abs(Math.hypot(...v) - 1))) > 1e-6 || Math.abs(c0[0] * c1[0] + c0[1] * c1[1] + c0[2] * c1[2]) > 1e-6) die(`${name}: ma trận xương cha của ${side}${b} không phải quay thuần × tỉ lệ đều`);
    const dv = b === 'ForeArm' ? dU[side] : dF[side], sv = dv.map((x) => x * sigma);   // Rᵀ·v = (c0·v, c1·v, c2·v)
    const dt = [c0[0] * sv[0] + c0[1] * sv[1] + c0[2] * sv[2], c1[0] * sv[0] + c1[1] * sv[1] + c1[2] * sv[2], c2[0] * sv[0] + c2[1] * sv[1] + c2[2] * sv[2]];
    const direct = [tn[0] - t[0], tn[1] - t[1], tn[2] - t[2]];
    moved.push({ name: side + b, tBefore: t, tAfter: tn, dtByParentRotation: dt, crossCheck: Math.hypot(dt[0] - direct[0], dt[1] - direct[1], dt[2] - direct[2]), check: chain[side].off[b] });
  }
  // ---- 4) inverse bind matrix: IBM'_j = IBM_j · T(−δ) (ma trận cột-chính) — tư thế gắn da mới của khớp j = tư thế cũ dời đi +δ trong không gian LƯỚI.
  //      δ = δU cho ForeArm + mọi con cháu của ForeArm KHÔNG thuộc nhánh Hand · δ = δU + δF cho Hand + mọi con cháu của Hand. Khớp khác giữ nguyên BIT.
  const shiftOf = (j) => { for (const side of SIDES) { if (isUnder(j, idx.get(side + 'Hand'))) return [dU[side][0] + dF[side][0], dU[side][1] + dF[side][1], dU[side][2] + dF[side][2]]; if (isUnder(j, idx.get(side + 'ForeArm'))) return dU[side]; } return null; };
  const ibmNew = new Float32Array(ibm0.length); ibmNew.set(ibm0);
  const changed = [], deltas = {};
  for (let j = 0; j < nJ; j++) {
    const d = shiftOf(j); if (!d) continue;
    const I2 = mul(IBM[j], new Float64Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -d[0], -d[1], -d[2], 1]));
    for (let e = 0; e < 16; e++) ibmNew[j * 16 + e] = I2[e];
    changed.push(names[j]); deltas[names[j]] = d.map((x) => +x.toPrecision(8));
  }
  // đối chiếu (chỉ để soát): dựng chuỗi tư thế gắn da mới theo cha/con node (độ lệch cục bộ của ForeArm / Hand nhân k) phải ra cùng IBM'
  let chainDev = 0;
  {
    const movedIdx = new Set(moved.map((m) => idx.get(m.name))), Bn = new Array(nJ);
    const nb = (j) => { if (Bn[j]) return Bn[j]; if (par[j] < 0) { Bn[j] = B[j]; return Bn[j]; } let L = mul(inv(B[par[j]]), B[j]); if (movedIdx.has(j)) { L = Float64Array.from(L); L[12] *= K; L[13] *= K; L[14] *= K; } Bn[j] = mul(nb(par[j]), L); return Bn[j]; };
    for (const nm of changed) chainDev = Math.max(chainDev, maxDiff(inv(nb(idx.get(nm))), Float64Array.from(ibmNew.subarray(idx.get(nm) * 16, idx.get(nm) * 16 + 16))));
  }
  rep.ibmChainCrossCheck = chainDev;
  if (chainDev > 1e-4) die(`${name}: hai cách tính IBM' (IBM·T(−δ) và dựng chuỗi cha/con) lệch nhau ${chainDev.toExponential(2)} — dừng để soát`);
  ibmAcc.setArray(ibmNew);
  rep.nodesChanged = moved; rep.ibmChanged = changed; rep.ibmUnchanged = nJ - changed.length; rep.ibmDelta = deltas;

  // ---- ghi (cùng cách char-inject.mjs đã ghi file hiện tại: EXT_meshopt_compression, phương thức QUANTIZE, không sắp lại đỉnh)
  doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
  await io.write(dst, doc);
  rep.bytesAfter = fs.statSync(dst).size; rep.md5After = md5(dst);
  const M = rep.meshes[0] || {};
  console.log(`${name}: ${rep.bytesBefore} → ${rep.bytesAfter} B (${((rep.bytesAfter - rep.bytesBefore) / 1024).toFixed(1)} KB) · ${M.verts} đỉnh: dời ${M.touched}, giữ nguyên bit ${M.untouched} · |Δ| lớn nhất ${M.maxDelta?.toFixed(4)} (đơn vị chuẩn hoá) · toạ độ max ${M.maxAbsCoordBefore?.toFixed(4)} → ${M.maxAbsCoordAfter?.toFixed(4)} · rest==bind trên đỉnh gắn tay lệch ${M.poseDev?.toExponential(2)} · morph đổi ${M.morph?.elemsChanged} phần tử`);
  console.log(`  node đổi: ${moved.map((m) => `${m.name} t=[${m.tBefore.map((x) => +x.toFixed(4)).join(',')}]→[${m.tAfter.map((x) => +x.toFixed(4)).join(',')}] (+Y ${m.check.plusY}°, tỉ lệ độ dài node/(σ·|đoạn gắn da|) ${m.check.lenRatioNodeOverSigmaBind}, đối chiếu Δt lệch ${m.crossCheck.toExponential(1)})`).join(' · ')}`);
  console.log(`  IBM đổi ${changed.length}/${nJ} khớp (${changed.join(', ')}) · khớp khác giữ nguyên bit · hai cách tính IBM' lệch nhau ${chainDev.toExponential(1)}`);
}

fs.mkdirSync(OUT, { recursive: true });
for (const v of VARIANTS) {
  const f = path.join(SRC, RIG + v + '.glb');
  if (!fs.existsSync(f)) continue;
  await processFile(v);
}
report.done = new Date().toISOString();
if (REPORT) { fs.mkdirSync(path.dirname(REPORT), { recursive: true }); fs.writeFileSync(REPORT, JSON.stringify(report, null, 1)); }
console.log('ARMS_OK', JSON.stringify({ rig: RIG, k: +K.toFixed(6), files: report.files.map((f) => [f.file, f.bytesBefore, f.bytesAfter, f.md5After.slice(0, 8)]) }));
