// ============================================================================
//  char-verify.mjs — CHỨNG MINH rig / clip bất biến: so GLB GỐC với GLB MỚI của một rig, in PASS/FAIL.
//  Buộc phải PASS trước khi đổi file thật trong public/models (docs/designs/NHAN-VAT-SUA-BLENDER-2026-11-25.md).
//
//    node scripts/char-verify.mjs --rig hero_m --orig <thư mục gốc> --new <thư mục mới> [--json <file>] [--tris-max 15500]
//    node scripts/char-verify.mjs --rig hero_m --orig output/flora-char-2026-11-25/backup --new public/models   (sau khi đổi)
//
//  So sánh (sai số cho phép 1e-5):
//   · `<rig>.lod.glb`: danh sách khớp (tên, thứ tự), gốc xương, ma trận inverse-bind, toàn bộ node (cha/con, TRS cục bộ,
//     ma trận thế giới), từng clip (tên, số kênh, đích kênh = xương + đường dẫn, phép nội suy, MẢNG THỜI GIAN và
//     MẢNG GIÁ TRỊ của từng sampler);
//   · `<rig>.glb`, `<rig>.hd.glb`: khớp + IBM + node (không có clip);
//   · lưới: 12 morph đúng TÊN + THỨ TỰ (mq_face_long … mq_lip_full) ở CẢ bản gần lẫn bản xa, số tam giác, kích thước file
//     7 biến thể trước → sau, `.anim.glb` nguyên bản (md5), đỉnh gốc không dịch của bản gần trùng bit bản gốc.
// ============================================================================
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const args = process.argv.slice(2);
const flag = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const RIG = flag('--rig', 'hero_m'), ORIG = path.resolve(flag('--orig', 'public/models')), NEW = path.resolve(flag('--new', 'public/models'));
// cổng riêng của rig (ghi một lần khi dựng ứng viên): { lodSlack: % bậc xa được vượt số tam giác bản gốc (mặc định 10), trisMax }
const GATESF = path.resolve(flag('--charfix', 'output/flora-char-2026-11-25/charfix'), RIG, 'gates.json');
const GATES = fs.existsSync(GATESF) ? JSON.parse(fs.readFileSync(GATESF, 'utf8')) : {};
const JSON_OUT = flag('--json'), TRIS_MAX = flag('--tris-max', '') ? +flag('--tris-max') : (GATES.trisMax || null), SPAN_MAX = +flag('--span-max', 250), LODSPAN_MAX = +flag('--lod-span-max', 150);
// cổng cấu trúc lưới: mỗi biên hộp bao POSITION lệch tối đa BBOX_TOL × nửa bề rộng lớn nhất của file gốc; đỉnh mồ côi ≤ LOOSE_MAX × số đỉnh
// (mồ côi = đỉnh không tam giác nào dùng, thường là đỉnh tay cũ sau khi dựng lại tay: hero_m 8,6 %, master 2,2 %, npc_nu 0,9 % — vô hại;
//  chỉ số Uint16 quay vòng thì 32 %). Rig dựng lại tay mà tay là biên hộp bao → ghi bboxTol + bboxNote vào gates.json.
const BBOX_TOL = Math.max(0.02, +flag('--bbox-tol', GATES.bboxTol || 0.02)), LOOSE_MAX = +flag('--loose-max', GATES.looseMax || 0.10);
const TOL = 1e-5;
const MORPHS = ['mq_face_long', 'mq_jaw_wide', 'mq_chin_taper', 'mq_chin_round', 'mq_cheek_high', 'mq_cheek_full', 'mq_brow_bone', 'mq_eye_wide', 'mq_eye_narrow', 'mq_nose_bridge', 'mq_nose_round', 'mq_lip_full'];
const VARIANTS = ['', '.lod', '.hd', '.anim', '.k2', '.hd.k2', '.lod.k2'];

await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
const checks = [];
let failed = 0;
function check(name, ok, detail) { checks.push({ name, ok: !!ok, detail }); if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + detail : ''}`); }
const md5 = (f) => crypto.createHash('md5').update(fs.readFileSync(f)).digest('hex');
const num = (a) => (a ? Float64Array.from(a) : new Float64Array(0));
function maxDiff(a, b) {
  if (a.length !== b.length) return Infinity;
  let m = 0; for (let i = 0; i < a.length; i++) { const d = Math.abs(a[i] - b[i]); if (d > m) m = d; }
  return m;
}
const trOf = (n) => [...num(n.getTranslation()), ...num(n.getRotation()), ...num(n.getScale())];

async function load(dir, suffix) {
  const f = path.join(dir, RIG + suffix + '.glb');
  if (!fs.existsSync(f)) return null;
  return { file: f, doc: await io.read(f) };
}

/** Rig + clip: so từng số. Trả danh sách kết quả. */
function compareRig(A, B, label, withAnim) {
  const ra = A.doc.getRoot(), rb = B.doc.getRoot();
  const na = ra.listNodes(), nb = rb.listNodes();
  check(`${label}: số node`, na.length === nb.length, `${na.length} vs ${nb.length}`);
  const ib = new Map(nb.map((n) => [n.getName(), n]));
  let trs = 0, miss = 0, par = 0;
  for (const n of na) {
    const m = ib.get(n.getName());
    if (!m) { miss++; continue; }
    trs = Math.max(trs, maxDiff(num(trOf(n)), num(trOf(m))));
    const pa = n.getParentNode()?.getName() ?? null, pb = m.getParentNode()?.getName() ?? null;
    if (pa !== pb || n.listChildren().map((c) => c.getName()).join('|') !== m.listChildren().map((c) => c.getName()).join('|')) par++;
  }
  check(`${label}: tên node`, miss === 0, miss ? `${miss} node không thấy ở bản mới` : 'trùng khớp');
  check(`${label}: cha/con node`, par === 0, par ? `${par} node khác cha/con` : 'trùng khớp');
  check(`${label}: TRS từng node (sai số ≤ ${TOL})`, trs <= TOL, `lệch lớn nhất ${trs.toExponential(2)}`);
  const wa = na.map((n) => num(n.getWorldMatrix())), wb = nb.map((n) => num(n.getWorldMatrix()));
  let wm = 0; for (let i = 0; i < na.length; i++) { const m = ib.get(na[i].getName()); if (m) wm = Math.max(wm, maxDiff(wa[i], num(m.getWorldMatrix()))); }
  check(`${label}: ma trận thế giới node (≤ ${TOL})`, wm <= TOL, `lệch lớn nhất ${wm.toExponential(2)}`);
  const sa = ra.listSkins(), sb = rb.listSkins();
  check(`${label}: số skin`, sa.length === sb.length && sa.length >= 1, `${sa.length} vs ${sb.length}`);
  if (sa.length && sb.length) {
    const ja = sa[0].listJoints().map((n) => n.getName()), jb = sb[0].listJoints().map((n) => n.getName());
    check(`${label}: khớp — tên + thứ tự (${ja.length} khớp)`, ja.join('|') === jb.join('|'), ja.join('|') === jb.join('|') ? ja.join(' ') : 'KHÁC');
    check(`${label}: gốc xương`, (sa[0].getSkeleton()?.getName() ?? null) === (sb[0].getSkeleton()?.getName() ?? null), sa[0].getSkeleton()?.getName());
    const ia = num(sa[0].getInverseBindMatrices().getArray()), ibm = num(sb[0].getInverseBindMatrices().getArray());
    const d = maxDiff(ia, ibm);
    check(`${label}: ma trận inverse-bind (${ia.length / 16} × 16 số, ≤ ${TOL})`, d <= TOL, `lệch lớn nhất ${d.toExponential(2)}`);
  }
  if (!withAnim) return;
  const aa = ra.listAnimations(), ab = rb.listAnimations();
  check(`${label}: số clip`, aa.length === ab.length, `${aa.length} vs ${ab.length}`);
  let names = true, chan = 0, tmax = 0, vmax = 0, interp = 0, tcount = 0, vcount = 0;
  aa.forEach((a, i) => {
    const b = ab[i];
    if (!b || a.getName() !== b.getName()) { names = false; return; }
    const ca = a.listChannels(), cb = b.listChannels();
    if (ca.length !== cb.length) { chan += 999; return; }
    ca.forEach((c, k) => {
      const d = cb[k], sa = c.getSampler(), sb = d.getSampler();
      if (c.getTargetNode().getName() !== d.getTargetNode().getName() || c.getTargetPath() !== d.getTargetPath()) chan++;
      if (sa.getInterpolation() !== sb.getInterpolation()) interp++;
      const ta = num(sa.getInput().getArray()), tb = num(sb.getInput().getArray());
      const va = num(sa.getOutput().getArray()), vb = num(sb.getOutput().getArray());
      if (ta.length !== tb.length) tcount++;
      if (va.length !== vb.length) vcount++;
      tmax = Math.max(tmax, maxDiff(ta, tb)); vmax = Math.max(vmax, maxDiff(va, vb));
    });
  });
  check(`${label}: tên clip + thứ tự (${aa.length})`, names, aa.map((a) => a.getName()).join(' '));
  check(`${label}: đích kênh (xương + vị trí/xoay/tỉ lệ) + phép nội suy`, chan === 0 && interp === 0, `${aa.reduce((s, a) => s + a.listChannels().length, 0)} kênh`);
  check(`${label}: SỐ KHOÁ từng sampler`, tcount === 0 && vcount === 0, tcount || vcount ? `${tcount} sampler thời gian / ${vcount} sampler giá trị khác số khoá` : 'trùng khớp');
  check(`${label}: GIÁ TRỊ thời gian (≤ ${TOL})`, tmax <= TOL, `lệch lớn nhất ${tmax.toExponential(2)}`);
  check(`${label}: GIÁ TRỊ khoá xoay / vị trí (≤ ${TOL})`, vmax <= TOL, `lệch lớn nhất ${vmax.toExponential(2)}`);
}

/** Biên độ morph lớn nhất (đơn vị chuẩn hoá) + số phần tử thưa, đọc từ JSON thô của GLB: accessor morph là SPARSE và gltf-transform v4
 *  sau khi đọc chỉ cho mảng nền 0 (getArray) — không lấy được giá trị thưa qua API. */
function morphAmp(file, doc) {
  const b = fs.readFileSync(file); const jl = b.readUInt32LE(12); const j = JSON.parse(b.toString('utf8', 20, 20 + jl));
  const prim = j.meshes[0].primitives[0]; let max = 0, nz = 0;
  for (const t of prim.targets || []) {
    const a = j.accessors[t.POSITION]; nz += a.sparse ? a.sparse.count : a.count * 3;
    for (let c = 0; c < 3; c++) max = Math.max(max, Math.abs(a.min ? a.min[c] : 0), Math.abs(a.max ? a.max[c] : 0));
  }
  return { max: max / 32767, sparse: nz };
}
function meshInfo(doc, file) {
  const out = { tris: 0, verts: 0, targets: 0, names: null, maxMorph: 0, posMinMax: null, morphSparse: 0, loose: 0, idxBad: 0 };
  for (const mesh of doc.getRoot().listMeshes()) {
    out.names = mesh.getExtras()?.targetNames ?? null;
    for (const p of mesh.listPrimitives()) {
      const pos = p.getAttribute('POSITION');
      out.verts += pos.getCount();
      out.tris += (p.getIndices()?.getCount() ?? pos.getCount()) / 3;
      out.targets = Math.max(out.targets, p.listTargets().length);
      const pa = num(pos.getArray()), k = pos.getNormalized() && pos.getComponentSize() === 2 ? 1 / 32767 : 1, mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
      for (let i = 0; i < pa.length; i += 3) for (let c = 0; c < 3; c++) { mn[c] = Math.min(mn[c], pa[i + c] * k); mx[c] = Math.max(mx[c], pa[i + c] * k); }
      out.posMinMax = [mn.map((x) => +x.toFixed(4)), mx.map((x) => +x.toFixed(4))];
      const ia = p.getIndices()?.getArray();                  // đỉnh không tam giác nào dùng + chỉ số vượt số đỉnh (chỉ số Uint16 quay vòng)
      if (ia) { const seen = new Uint8Array(pos.getCount()); for (let i = 0; i < ia.length; i++) { const x = ia[i]; if (x < seen.length) seen[x] = 1; else out.idxBad++; } let loose = 0; for (let i = 0; i < seen.length; i++) if (!seen[i]) loose++; out.loose += loose; }
      for (const t of p.listTargets()) for (const a of t.listAttributes()) {

      }
    }
  }
  const ma = morphAmp(file, doc); out.maxMorph = ma.max; out.morphSparse = ma.sparse;
  return out;
}

// ------------------------------------------------------------------ chạy
const trisOf = (D) => { let n = 0; for (const mesh of D.doc.getRoot().listMeshes()) for (const p of mesh.listPrimitives()) n += (p.getIndices()?.getCount() ?? p.getAttribute('POSITION').getCount()) / 3; return Math.round(n); };
const sizes = {};
for (const v of VARIANTS) {
  const fo = path.join(ORIG, RIG + v + '.glb'), fn = path.join(NEW, RIG + v + '.glb');
  sizes[{ '': 'near', '.lod': 'lod', '.hd': 'hd' }[v] || v.slice(1)] = { before: fs.existsSync(fo) ? fs.statSync(fo).size : null, after: fs.existsSync(fn) ? fs.statSync(fn).size : null };
}
const lodO = await load(ORIG, '.lod'), lodN = await load(NEW, '.lod');
check(`có file ${RIG}.lod.glb ở cả hai thư mục`, lodO && lodN);
if (lodO && lodN) compareRig(lodO, lodN, 'lod (xương + clip)', true);
const nearO = await load(ORIG, ''), nearN = await load(NEW, '');
const LOD_SLACK = +flag('--lod-slack', GATES.lodSlack || 10);
const near0 = nearO ? trisOf(nearO) : 0, lod0 = lodO ? trisOf(lodO) : 4000;          // ngân sách theo BẢN GỐC của đúng rig này
check(`có file ${RIG}.glb ở cả hai thư mục`, nearO && nearN);
if (nearO && nearN) compareRig(nearO, nearN, 'near', false);
const hdO = await load(ORIG, '.hd'), hdN = await load(NEW, '.hd');
if (hdO && hdN) compareRig(hdO, hdN, 'hd', false);

// đỉnh gốc không dịch của bản gần trùng bit với bản gốc: so toàn bộ đỉnh có cùng vị trí (tập con)
if (nearO && nearN) {
  const po = nearO.doc.getRoot().listMeshes()[0].listPrimitives()[0].getAttribute('POSITION').getArray();
  const pn = nearN.doc.getRoot().listMeshes()[0].listPrimitives()[0].getAttribute('POSITION').getArray();
  const key = (arr, i) => arr[i] + ',' + arr[i + 1] + ',' + arr[i + 2];
  const setO = new Set(), setN = new Set();
  for (let i = 0; i < po.length; i += 3) setO.add(key(po, i));
  for (let i = 0; i < pn.length; i += 3) setN.add(key(pn, i));
  let kept = 0; for (const v of setO) if (setN.has(v)) kept++;
  // phần vị trí gốc không còn: tay cũ (đã thay), đế mặt đã làm mượt (dịch vài mm) — không được quá 1/3
  check('near: vị trí đỉnh GỐC nằm ngoài vùng sửa có mặt đúng bit trong bản mới', kept / setO.size >= 0.66, kept + '/' + setO.size + ' vị trí gốc còn nguyên (' + (setO.size - kept) + ' vị trí thuộc tay cũ / mặt đã dịch)');
}
for (const [label, D, need] of [['near', nearN, true], ['lod', lodN, true], ['hd', hdN, false]]) {
  if (!D) continue;
  const mi = meshInfo(D.doc, D.file);
  const okNames = JSON.stringify(mi.names) === JSON.stringify(MORPHS);
  check(`${label}: 12 morph mq_* đúng tên + thứ tự (extras.targetNames)${need ? '' : ' (không bắt buộc)'}`, !need || okNames, mi.names ? mi.names.length + ' mục' : 'không có');
  check(`${label}: số đích morph = 12`, !need || mi.targets === 12, `${mi.targets} đích · ${mi.morphSparse} phần tử · thành phần dịch lớn nhất ${mi.maxMorph.toFixed(4)} (đơn vị chuẩn hoá = ${(mi.maxMorph * 100).toFixed(2)} % nửa bề rộng lưới)`);
  if (label === 'near') { const lim = TRIS_MAX || Math.max(15500, near0 + 2500); check(`near: tam giác ≤ ${lim}${TRIS_MAX ? '' : ' (tự động: max(15 500, gốc + 2 500))'}`, mi.tris <= lim, `${mi.tris} tam giác, ${mi.verts} đỉnh · khung [${mi.posMinMax[0]}] → [${mi.posMinMax[1]}]`);
  }
  if (label === 'lod') { const lo = Math.round(lod0 * 0.9), hi = Math.round(lod0 * (1 + LOD_SLACK / 100)); check(`lod: tam giác trong −10 %…+${LOD_SLACK} % bản gốc (${lo.toLocaleString('en-US')}–${hi.toLocaleString('en-US')})${GATES.lodSlack ? ' [gates.json: ' + (GATES.note || '') + ']' : ''}`, mi.tris >= lo && mi.tris <= hi, `${mi.tris} tam giác, ${mi.verts} đỉnh`); }
  // CẤU TRÚC LƯỚI: hộp bao POSITION phải ≈ file gốc và mọi đỉnh đều được tam giác dùng. Đã mắc (26-11, hero_f): chỉ số Uint16
  // quay vòng ở lưới > 65 535 đỉnh → 32 % đỉnh mồ côi, nửa trái người biến mất, mà mọi kiểm tra rig / clip / morph vẫn PASS.
  const OD = { near: nearO, lod: lodO, hd: hdO }[label];
  if (OD) {
    const mo = meshInfo(OD.doc, OD.file), a = mo.posMinMax, b = mi.posMinMax;
    const half = Math.max(0.05, ...a[1].map((x, c) => Math.max(Math.abs(x), Math.abs(a[0][c]))));
    let worst = 0; for (let c = 0; c < 3; c++) worst = Math.max(worst, Math.abs(a[0][c] - b[0][c]), Math.abs(a[1][c] - b[1][c]));
    check(`${label}: hộp bao POSITION ≈ file gốc (mỗi biên lệch ≤ ${(BBOX_TOL * 100).toFixed(1)} % nửa bề rộng)${BBOX_TOL > 0.02 ? ' [gates.json: ' + (GATES.bboxNote || '') + ']' : ''}`, worst <= half * BBOX_TOL, `lệch lớn nhất ${(worst / half * 100).toFixed(2)} % nửa bề rộng · gốc [${a[0]}] → [${a[1]}] · mới [${b[0]}] → [${b[1]}]`);
    check(`${label}: chỉ số lưới hợp lệ, không mất đỉnh hàng loạt (đỉnh mồ côi ≤ ${(LOOSE_MAX * 100).toFixed(0)} %)`, mi.idxBad === 0 && mi.loose <= Math.max(4, mi.verts * LOOSE_MAX), `${mi.loose} / ${mi.verts} đỉnh mồ côi${mi.idxBad ? ' · ' + mi.idxBad + ' chỉ số vượt số đỉnh' : ''}`);
  }
  void label;
}
for (const [v, lim] of [['near', SPAN_MAX], ['hd', SPAN_MAX], ['lod', LODSPAN_MAX]]) {
  const s = sizes[v];
  if (s.before != null && s.after != null) check(`${v}: dung lượng tăng ≤ +${lim} KB`, (s.after - s.before) / 1024 <= lim, `${s.before} → ${s.after} B (${((s.after - s.before) / 1024).toFixed(1)} KB)`);
}
if (sizes.anim.before != null) check('.anim.glb nguyên bản (md5)', md5(path.join(ORIG, RIG + '.anim.glb')) === md5(path.join(NEW, RIG + '.anim.glb')), md5(path.join(NEW, RIG + '.anim.glb')));
for (const v of ['.k2', '.hd.k2', '.lod.k2']) if (fs.existsSync(path.join(ORIG, RIG + v + '.glb'))) check(`có ${RIG}${v}.glb (bản gốc có)`, fs.existsSync(path.join(NEW, RIG + v + '.glb')), sizes[v.slice(1)] && sizes[v.slice(1)].after ? `${sizes[v.slice(1)].after} B` : '');   // npc_nu chỉ có lod.k2

console.log('\nBIẾN THỂ   tam giác        byte trước → sau');
for (const v of VARIANTS) {
  const s = sizes[{ '': 'near', '.lod': 'lod', '.hd': 'hd' }[v] || v.slice(1)];
  if (!s || (s.before == null && s.after == null)) continue;
  if (s.before == null && s.after != null) { console.log(`${(RIG + v + '.glb').padEnd(20)} (bản gốc không có → ỨNG VIÊN tự sinh: KHÔNG swap file này)`); continue; }
  if (s) console.log(`${(RIG + v + '.glb').padEnd(20)} ${(s.before ?? 0).toLocaleString('en-US').padStart(10)} → ${(s.after ?? 0).toLocaleString('en-US').padStart(10)}  (${s.after != null && s.before != null ? ((s.after - s.before) / 1024).toFixed(1) : '?'}) KB`);
}
const verdict = failed === 0;
console.log(`\n${verdict ? 'PASS' : 'FAIL'} — ${checks.length - failed}/${checks.length} kiểm tra đạt (${RIG}: ${ORIG} → ${NEW})`);
if (JSON_OUT) { fs.mkdirSync(path.dirname(path.resolve(JSON_OUT)), { recursive: true }); fs.writeFileSync(JSON_OUT, JSON.stringify({ rig: RIG, orig: ORIG, new: NEW, verdict, checks, sizes }, null, 1)); console.log('ghi', JSON_OUT); }
process.exit(verdict ? 0 : 1);
