// ============================================================================
//  char-arm-verify.mjs — CỔNG G1 của bản ỨNG VIÊN kéo dài tay (scripts/char-arms.mjs): so file GỐC ↔ file ỨNG VIÊN của một rig.
//  CHỈ ĐỌC. Thoát 0 khi mọi cổng đạt.
//
//    node scripts/char-arm-verify.mjs --rig npc_nu --orig public/models --new <thư mục ứng viên> [--json <file>] [--k 1.5716] [--no-char-verify]
//
//  G1a  đỉnh KHÔNG có trọng số chuỗi tay: POSITION giữ nguyên TỪNG BIT (max |Δ| < 1e-6)
//  G1b  inverse bind matrix theo nghĩa mới (phiên chính 02:05):
//         (i)  khớp ngoài nhánh bị dời: IBM' == IBM từng bit;
//         (ii) inverse(IBM'_ForeArm) lệch khỏi inverse(IBM_ForeArm) đúng +δU, inverse(IBM'_Hand) đúng +δU+δF, con cháu đúng +δ của nhánh mình
//              (δU = (k−1)·(E−S), δF = (k−1)·(W−E) trong không gian lưới; sai số < 1e-5); phần quay / tỉ lệ không đổi;
//         (iv) bước 2 và bước 3 khớp nhau: với đỉnh gắn tay, ở tư thế TRS của file mới Σ wⱼ·GM'ⱼ·IBM'ⱼ·p' = M0'·p' (M0' = ma trận da chung của file mới, < 1e-4);
//         (iii) «đỉnh chỉ gắn tay ở clip bất kỳ dịch đúng theo trục» đo bằng TƯ THẾ trong scripts/char-arm-measure.mjs và ảnh G2.
//  G1c  chỉ tịnh tiến của 4 node ForeArm / Hand đổi (t' = k·t); quay + tỉ lệ mọi node, tịnh tiến mọi node khác bất biến; thứ tự / cha/con node bất biến
//  G1d  clip trong <rig>.lod.glb (và .lod.k2.glb): từng sampler (đích, phép nội suy, MẢNG thời gian, MẢNG giá trị) bất biến từng giá trị; <rig>.anim.glb md5 không đổi
//  G1e  cấu trúc: số đỉnh / tam giác / morph / trọng số / node / khớp bất biến ở mọi file; mọi accessor ngoài POSITION bất biến từng bit; texture bất biến byte;
//       rồi chạy scripts/char-verify.mjs (cổng cũ của rig): chỉ được FAIL ở những kiểm mà hợp đồng mới cho phép thay đổi (TRS / ma trận thế giới / IBM).
//
//  CỜ --ik (BƯỚC 4a, 27/11 — hợp đồng kiểm cho cặp «file TRƯỚC khi kéo dài tay ↔ file sau IK», kể cả sau khi đổi file thật):
//    node scripts/char-arm-verify.mjs --rig npc_nu --ik --orig public/models --new output/flora-char-2026-11-25/charfix/arms/npc_nu/candid-ik [--k 1.5716] [--ik-report <ik-report.json>]
//    node scripts/char-arm-verify.mjs --rig npc_nu --ik --orig output/flora-char-2026-11-25/backup-arms/npc_nu --new public/models --k <k> --ik-report output/flora-char-2026-11-25/charfix/arms/npc_nu/ik-report.json
//   · G1a / G1b / G1c giữ nguyên (đỉnh ngoài nhánh tay từng bit · IBM · 4 node tịnh tiến ×k).
//   · G1d (mọi file có clip: lod, lod.k2, anim) theo HỢP ĐỒNG IK: số clip / tên / thứ tự / đích kênh / phép nội suy bất biến; kênh của xương NGOÀI 6 xương
//     tay (Left/Right × Arm/ForeArm/Hand) bất biến từng bit (thời gian + giá trị); kênh của 6 xương tay được đổi giá trị nhưng mảng thời gian mới phải
//     tăng ngặt, chứa ĐỦ mọi thời điểm gốc (sai số ≤ 1e-6), nằm trong [t đầu, t cuối] của gốc, số khoá ≤ số khoá gốc + 60 × thời lượng clip (giây)
//     — nhiều nhất 1 khoá mỗi khung lưới 60 Hz, mọi khoá gốc phải giữ (quyết định của phiên chính 27/11 15:20: clip gốc quá thưa — 2–45 khoá / clip — nên
//     trần theo bội số gốc «4 × gốc + 16» vô nghĩa; ứng viên vượt tới 28×). Có --ik-report: kênh xương tay của clip KHÔNG nằm trong danh sách đã sửa của
//     báo cáo phải bất biến từng bit; không đọc được báo cáo → in WARN và BỎ kiểm phụ này (không âm thầm).
//   · CHỈ BÁO SỐ (không chặn, quyết định phiên chính 27/11 15:20): tổng byte tăng của các file có clip (lod / lod.k2 / anim: trước → sau) và số khoá xương
//     tay thêm nhiều nhất (khoá/s) — quá 150 KB toàn bộ thì in ĐẬM để biết khi xem tải trọng.
//   · G1e: accessor của hoạt hình được loại ra khỏi phép so «accessor ngoài POSITION bất biến từng bit» (phần còn lại giữ nguyên).
//   · <rig>.anim.glb (không có skin): thay «md5 không đổi» bằng phép kiểm clip như trên.
//   · char-verify (cổng cũ) được FAIL thêm ở đúng các kiểm clip mà hợp đồng IK cho phép đổi (số khoá · giá trị thời gian · giá trị khoá · md5 .anim).
//   KHÔNG có --ik → giữ y hành vi cũ.
// ============================================================================
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const flag = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const RIG = flag('--rig', ''), ORIG = path.resolve(ROOT, flag('--orig', 'public/models')), NEW = path.resolve(ROOT, flag('--new', ''));
const JSON_OUT = flag('--json', '') ? path.resolve(ROOT, flag('--json', '')) : '';
const K = flag('--k', '') ? +flag('--k', '') : null;
const NO_CV = args.includes('--no-char-verify');
const IK = args.includes('--ik'), IK_REPORT = flag('--ik-report', '') ? path.resolve(ROOT, flag('--ik-report', '')) : '';   // --ik: hợp đồng kiểm cho file đã kéo dài + IK (xem đầu file)
const VARIANTS = ['', '.lod', '.hd', '.anim', '.k2', '.hd.k2', '.lod.k2'];
const SIDES = ['Left', 'Right'];
const MOVED = SIDES.flatMap((s) => [s + 'ForeArm', s + 'Hand']);
if (!RIG || !flag('--new')) { console.error('dùng: node scripts/char-arm-verify.mjs --rig <id> --orig <gốc> --new <ứng viên> [--json <file>] [--k <số>] [--no-char-verify] [--ik [--ik-report <ik-report.json>]]'); process.exit(2); }

await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });

const md5 = (f) => crypto.createHash('md5').update(fs.readFileSync(f)).digest('hex');
const num = (a) => Float64Array.from(a);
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
const maxDiff = (a, b) => { if (a.length !== b.length) return Infinity; let m = 0; for (let i = 0; i < a.length; i++) { const d = Math.abs(a[i] - b[i]); if (d > m) m = d; } return m; };
const sameBits = (a, b) => !!a && !!b && a.constructor === b.constructor && a.length === b.length && a.every((x, i) => x === b[i]);
const normDiv = (acc) => { if (!acc.getNormalized()) return 1; const ct = acc.getComponentType(); return ct === 5121 ? 255 : ct === 5123 ? 65535 : ct === 5120 ? 127 : ct === 5122 ? 32767 : 1; };
const f = (x) => +x.toPrecision(6);

const checks = [];
let failed = 0;
function check(gate, name, ok, detail) { checks.push({ gate, name, ok: !!ok, detail }); if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'}  [${gate}] ${name}${detail ? '  — ' + detail : ''}`); }
const summary = { rig: RIG, orig: ORIG, new: NEW, files: [], kNode: null, mode: IK ? 'ik' : 'stretch' };

// ------------------------------------------------------------------ --ik: hợp đồng clip cho file ĐÃ KÉO DÀI + IK (Bước 4a)
const ARM6 = SIDES.flatMap((s) => [s + 'Arm', s + 'ForeArm', s + 'Hand']);
const ARMSET = new Set(ARM6);
const TTOL = 1e-6;                                   // sai số khi tìm một thời điểm gốc trong mảng thời gian mới
// trần số khoá mới của một kênh xương tay = số khoá gốc + SỐ KHUNG LƯỚI 60 Hz của clip (floor(60 × thời lượng) + 1 khung tại t = 0)
// — «≤ số khoá gốc + 60 × thời lượng clip (giây)»: nhiều nhất 1 khoá mỗi khung lưới, mọi khoá gốc phải giữ. QUYẾT ĐỊNH phiên chính 27/11 15:20
// (trần cũ «4 × gốc + 16» vô nghĩa với clip gốc 2–45 khoá: ứng viên vượt tới 28×).
const KEYS_MAX = (n0, dur) => n0 + Math.floor(dur * 60 + 1e-6) + 1;
const PAYLOAD_LIMIT_KB = 150;                         // CHỈ BÁO SỐ (không chặn): tổng byte tăng của các file có clip quá mức này thì in ĐẬM
let ikReport = null, ikReportNote = '';
if (IK_REPORT) { try { ikReport = JSON.parse(fs.readFileSync(IK_REPORT, 'utf8')); } catch (e) { ikReportNote = `KHÔNG đọc được --ik-report (${String(e?.message || e).slice(0, 160)}) → BỎ kiểm phụ «clip không nằm trong báo cáo phải bất biến từng bit»`; console.log('WARN  ' + ikReportNote); } }
else if (IK) { ikReportNote = 'không có --ik-report → BỎ kiểm phụ «clip không nằm trong báo cáo phải bất biến từng bit»'; console.log('WARN  ' + ikReportNote); }
/** clip đã sửa (IK tiếp xúc + né váy) của một file theo ik-report.json: files[].touched ∪ phần clip của khoá files[].addedKeys («<clip>.<xương>») */
function ikTouched(file) {
  if (!ikReport || !Array.isArray(ikReport.files)) return null;
  const f = ikReport.files.find((x) => x && x.file === file);
  if (!f) return null;
  const s = new Set();
  for (const t of (Array.isArray(f.touched) ? f.touched : [])) if (typeof t === 'string') s.add(t.split('.')[0]);
  for (const k of Object.keys(f.addedKeys || {})) s.add(k.split('.')[0]);
  return s;
}
if (ikReport && IK_REPORT) {
  if (ikReport.rig && ikReport.rig !== RIG) { console.log(`WARN  --ik-report là của rig «${ikReport.rig}», khác --rig «${RIG}» → BỎ kiểm phụ «clip không nằm trong báo cáo»`); ikReport = null; }
  else if (IK_REPORT && !ikReport.files) { console.log('WARN  --ik-report không có mảng files → BỎ kiểm phụ «clip không nằm trong báo cáo»'); ikReport = null; }
}
/** mảng `a` (đã sắp) có thời điểm nào cách `t` ≤ TTOL không */
const hasTime = (a, t) => { let lo = 0, hi = a.length; while (lo < hi) { const m = (lo + hi) >> 1; if (a[m] < t) lo = m + 1; else hi = m; } return (lo < a.length && Math.abs(a[lo] - t) <= TTOL) || (lo > 0 && Math.abs(a[lo - 1] - t) <= TTOL); };
const accKind = (x) => `${x.getType()}/${CTn(x)}${x.getNormalized() ? ' normalized' : ''}`;
/** G1d theo hợp đồng IK cho một file có clip */
function checkClipsIK(label, ra, rb, file) {
  const aa = ra.listAnimations(), ab = rb.listAnimations();
  if (!aa.length && !ab.length) { console.log(`      ${label}: không có clip`); return; }
  check('G1d', `${label}: ${aa.length} clip — số clip + tên + thứ tự bất biến`, aa.length === ab.length && aa.every((a, i) => a.getName() === ab[i].getName()), `${ab.length} clip · ${ab.map((a) => a.getName()).join(' ')}`);
  const badTgt = [], badInterp = [], badAcc = [], badNon = [], badStrict = [], badHas = [], badRange = [], badKeys = [], badUnlisted = [];
  let nCh = 0, nNon = 0, nArm = 0, armChanged = 0, worstRatio = '', worstRatioV = 0, keyA = 0, keyB = 0, listedN = 0, unlistedN = 0, maxAdd = 0, maxAddName = '';
  aa.forEach((a, i) => {
    const b = ab[i]; if (!b) return;
    const ca = a.listChannels(), cb = b.listChannels();
    if (ca.length !== cb.length) { badTgt.push(`${a.getName()}: ${ca.length} → ${cb.length} kênh`); return; }
    const touched = ikTouched(file);
    // thời lượng clip = thời điểm khoá cuối cùng lớn nhất trong các kênh GỐC của clip (cùng cách ik-report / tool nướng tính)
    let dur = 0; for (const c of ca) { const t = c.getSampler().getInput().getArray(); if (t.length) dur = Math.max(dur, t[t.length - 1]); }
    ca.forEach((c, k) => {
      const d = cb[k], s1 = c.getSampler(), s2 = d.getSampler(), node = c.getTargetNode()?.getName() ?? '?', name = `${a.getName()}.${node}.${c.getTargetPath()}`;
      nCh++;
      if (node !== (d.getTargetNode()?.getName() ?? '?') || c.getTargetPath() !== d.getTargetPath()) badTgt.push(name);
      if (s1.getInterpolation() !== s2.getInterpolation()) badInterp.push(name);
      const i1 = s1.getInput(), i2 = s2.getInput(), o1 = s1.getOutput(), o2 = s2.getOutput();
      if (accKind(i1) !== accKind(i2) || accKind(o1) !== accKind(o2)) badAcc.push(`${name} (${accKind(i1)}+${accKind(o1)} → ${accKind(i2)}+${accKind(o2)})`);
      const ta = i1.getArray(), tb = i2.getArray(), va = o1.getArray(), vb = o2.getArray();
      const sameT = sameBits(ta, tb), sameV = sameBits(va, vb);
      if (!ARMSET.has(node)) { nNon++; if (!sameT || !sameV) badNon.push(name); return; }
      nArm++; keyA += ta.length; keyB += tb.length;
      if (!sameV || !sameT) armChanged++;
      if (!(tb.length >= 1)) badStrict.push(`${name} (0 khoá)`);
      else for (let q = 1; q < tb.length; q++) if (!(tb[q] > tb[q - 1])) { badStrict.push(`${name} (khoá ${q}: ${tb[q - 1]} ≥ ${tb[q]})`); break; }
      let miss = 0, out = 0;
      for (let q = 0; q < ta.length; q++) if (!hasTime(tb, ta[q])) miss++;
      for (let q = 0; q < tb.length; q++) if (tb[q] < ta[0] - TTOL || tb[q] > ta[ta.length - 1] + TTOL) out++;
      if (miss) badHas.push(`${name} (thiếu ${miss}/${ta.length})`); if (out) badRange.push(`${name} (${out} khoá ngoài [${ta[0]}, ${ta[ta.length - 1]}])`);
      const frames = Math.floor(dur * 60 + 1e-6) + 1, lim = KEYS_MAX(ta.length, dur);
      if (tb.length > lim) badKeys.push(`${name} (${tb.length} > ${lim} = ${ta.length} khoá gốc + ${frames} khung 60 Hz của ${dur.toFixed(2)} s)`);
      const add = (tb.length - ta.length) / Math.max(1e-9, dur); if (add > maxAdd) { maxAdd = add; maxAddName = `${name} (+${tb.length - ta.length} khoá / ${dur.toFixed(2)} s)`; }
      const ratio = tb.length / Math.max(1, ta.length); if (ratio > worstRatioV) { worstRatioV = ratio; worstRatio = `${name} ${ta.length} → ${tb.length}`; }
      if (touched) { if (touched.has(a.getName())) listedN++; else { unlistedN++; if (!sameV || !sameT) badUnlisted.push(name); } }
    });
  });
  check('G1d', `${label}: ${nCh} kênh — số kênh từng clip + đích kênh (xương + đường dẫn) + phép nội suy + kiểu accessor (thời gian, giá trị) bất biến`, !badTgt.length && !badInterp.length && !badAcc.length,
    `${ab.reduce((s, a) => s + a.listChannels().length, 0)} kênh${badTgt.length ? ' · ĐÍCH / SỐ KÊNH KHÁC: ' + badTgt.slice(0, 4).join(' | ') : ''}${badInterp.length ? ' · NỘI SUY KHÁC: ' + badInterp.slice(0, 4).join(' | ') : ''}${badAcc.length ? ' · KIỂU ACCESSOR KHÁC: ' + badAcc.slice(0, 4).join(' | ') : ''}`);
  check('G1d', `${label}: ${nNon} kênh của xương NGOÀI 6 xương tay (${ARM6.join(', ')}) — MẢNG thời gian + giá trị bất biến từng bit`, badNon.length === 0, badNon.length ? 'ĐỔI: ' + badNon.slice(0, 6).join(' | ') + (badNon.length > 6 ? ` (+${badNon.length - 6})` : '') : `${nNon}/${nNon} kênh trùng bit`);
  check('G1d', `${label}: ${nArm} kênh của 6 xương tay — mảng thời gian mới TĂNG NGẶT`, badStrict.length === 0, badStrict.length ? 'LỖI: ' + badStrict.slice(0, 4).join(' | ') : `${nArm} kênh`);
  check('G1d', `${label}: ${nArm} kênh của 6 xương tay — chứa ĐỦ mọi thời điểm gốc (sai số ≤ ${TTOL})`, badHas.length === 0, badHas.length ? 'THIẾU: ' + badHas.slice(0, 4).join(' | ') + (badHas.length > 4 ? ` (+${badHas.length - 4})` : '') : `${keyA} thời điểm gốc đều có`);
  check('G1d', `${label}: ${nArm} kênh của 6 xương tay — mọi thời điểm mới nằm trong [t đầu, t cuối] của gốc`, badRange.length === 0, badRange.length ? 'Ngoài dải: ' + badRange.slice(0, 4).join(' | ') : 'trong dải');
  check('G1d', `${label}: ${nArm} kênh của 6 xương tay — số khoá ≤ số khoá gốc + 60 × thời lượng clip (nhiều nhất 1 khoá mỗi khung lưới 60 Hz; mỗi kênh — quyết định phiên chính 27/11 15:20)`, badKeys.length === 0, badKeys.length ? 'VƯỢT: ' + badKeys.slice(0, 4).join(' | ') + (badKeys.length > 4 ? ` (+${badKeys.length - 4})` : '') : `${keyA} → ${keyB} khoá · tỉ lệ lớn nhất so với gốc ${worstRatioV.toFixed(2)}× (${worstRatio}) · thêm dày nhất +${maxAdd.toFixed(1)} khoá/s (${maxAddName})`);
  if (ikReport) check('G1d', `${label}: kênh xương tay của ${unlistedN} kênh thuộc clip KHÔNG nằm trong danh sách đã sửa của ik-report (${[...new Set(aa.filter((a) => !ikTouched(file).has(a.getName())).map((a) => a.getName()))].join(', ') || 'không có'}) bất biến từng bit`, badUnlisted.length === 0,
    badUnlisted.length ? 'ĐỔI: ' + badUnlisted.slice(0, 6).join(' | ') : `trùng bit (${listedN} kênh thuộc clip đã sửa: ${[...ikTouched(file)].join(', ')})`);
  summary.clips = aa.length; summary.channels = nCh;
  (summary.ikFiles = summary.ikFiles || {})[file] = { clips: aa.length, armChannels: nArm, armChanged, nonArmChannels: nNon, keysBefore: keyA, keysAfter: keyB, maxAddedPerSec: +maxAdd.toFixed(2), maxAddedChannel: maxAddName };
  console.log(`      ${label}: kênh xương tay ${nArm} (đổi giá trị ${armChanged} · giữ nguyên bit ${nArm - armChanged}) · kênh ngoài tay ${nNon} · thêm dày nhất +${maxAdd.toFixed(1)} khoá/s (${maxAddName})${ikReportNote ? ' · ' + ikReportNote : ''}`);
}

const bboxNeed = { near: 0, lod: 0, hd: 0 };
for (const v of VARIANTS) {
  const file = RIG + v + '.glb', fo = path.join(ORIG, file), fn = path.join(NEW, file);
  if (!fs.existsSync(fo)) continue;
  const fi = { file, bytesBefore: fs.statSync(fo).size }; summary.files.push(fi);
  if (!fs.existsSync(fn)) { check('G1e', `${file}: có file ứng viên`, false, 'thiếu ' + fn); continue; }
  fi.bytesAfter = fs.statSync(fn).size; fi.md5Before = md5(fo); fi.md5After = md5(fn);
  if (v === '.anim' && !IK) { check('G1d', `${file}: md5 không đổi`, fi.md5Before === fi.md5After, `${fi.md5Before} → ${fi.md5After} · ${fi.bytesAfter} B`); continue; }   // không --ik: giữ y hành vi cũ
  const A = await io.read(fo), B = await io.read(fn), ra = A.getRoot(), rb = B.getRoot();
  const label = file;
  fi.clips = ra.listAnimations().length;             // số clip của file GỐC (để báo tải trọng các file có clip)
  // file KHÔNG có skin: `.anim` ở chế độ --ik → thay «md5 không đổi» bằng hợp đồng clip mới; các trường hợp khác giữ «md5 không đổi»
  if (!ra.listSkins().length) {
    if (IK && ra.listAnimations().length) { checkClipsIK(label, ra, rb, file); continue; }
    check('G1e', `${label}: không có skin → md5 không đổi`, fi.md5Before === fi.md5After); continue;
  }
  const skA = ra.listSkins(), skB = rb.listSkins();
  if (skA.length !== 1 || skB.length !== 1) { check('G1e', `${label}: đúng 1 skin`, false, `${skA.length} vs ${skB.length}`); continue; }
  const sa = skA[0], sb = skB[0], ja = sa.listJoints(), jb = sb.listJoints(), names = ja.map((n) => n.getName());
  const idx = new Map(names.map((n, i) => [n, i])), nJ = names.length;
  // ---------- G1e: cấu trúc
  const na = ra.listNodes(), nb = rb.listNodes();
  check('G1e', `${label}: số node + tên + thứ tự`, na.length === nb.length && na.every((n, i) => n.getName() === nb[i].getName()), `${na.length} vs ${nb.length}`);
  check('G1e', `${label}: cha/con node`, na.every((n, i) => (n.getParentNode()?.getName() ?? null) === (nb[i].getParentNode()?.getName() ?? null)) && na.every((n, i) => n.listChildren().map((c) => c.getName()).join('|') === nb[i].listChildren().map((c) => c.getName()).join('|')), 'bất biến');
  check('G1e', `${label}: số skin + khớp (tên, thứ tự) + gốc xương`, skB.length === 1 && jb.map((n) => n.getName()).join('|') === names.join('|') && (sa.getSkeleton()?.getName() ?? null) === (sb.getSkeleton()?.getName() ?? null), `${nJ} khớp · gốc ${sb.getSkeleton()?.getName()}`);
  const mA = ra.listMeshes(), mB = rb.listMeshes();
  check('G1e', `${label}: số mesh / primitive`, mA.length === mB.length && mA.every((m, i) => m.listPrimitives().length === mB[i].listPrimitives().length), `${mA.length} mesh · ${mA[0]?.listPrimitives().length} primitive`);
  check('G1e', `${label}: số material + texture (mime, byte ảnh)`, ra.listMaterials().length === rb.listMaterials().length && ra.listTextures().length === rb.listTextures().length
    && ra.listTextures().every((t, i) => t.getMimeType() === rb.listTextures()[i].getMimeType() && t.getImage().length === rb.listTextures()[i].getImage().length && crypto.createHash('md5').update(t.getImage()).digest('hex') === crypto.createHash('md5').update(rb.listTextures()[i].getImage()).digest('hex')),
    `${ra.listMaterials().length} material · ${ra.listTextures().length} texture`);
  const armIdx = SIDES.flatMap((s) => [s + 'Arm', s + 'ForeArm', s + 'Hand']).map((n) => idx.get(n));
  const par = ja.map((j) => { const p = j.getParentNode(); return p && idx.has(p.getName()) ? idx.get(p.getName()) : -1; });
  const isUnder = (i, anc) => { for (let q = i; q >= 0; q = par[q]) if (q === anc) return true; return false; };
  const cls = new Uint8Array(nJ), sideOf = new Uint8Array(nJ);
  for (let j = 0; j < nJ; j++) for (const [si, s] of SIDES.entries()) {
    if (isUnder(j, idx.get(s + 'Hand'))) { cls[j] = 3; sideOf[j] = si; } else if (isUnder(j, idx.get(s + 'ForeArm'))) { cls[j] = 2; sideOf[j] = si; } else if (isUnder(j, idx.get(s + 'Arm'))) { cls[j] = 1; sideOf[j] = si; }
  }
  for (const [mi, mesh] of mA.entries()) for (const [pi, pa] of mesh.listPrimitives().entries()) {
    const pb = mB[mi].listPrimitives()[pi], L = `${label} prim ${mi}.${pi}`, pre = mA.length > 1 || mesh.listPrimitives().length > 1 ? L : label;
    const semsA = [...pa.listSemantics()].sort(), semsB = [...pb.listSemantics()].sort();
    check('G1e', `${pre}: bộ attribute`, semsA.join(',') === semsB.join(',') && pa.getMode() === pb.getMode(), semsB.join(','));
    let bad = [];
    for (const sem of semsA) {
      if (sem === 'POSITION') continue;
      const a = pa.getAttribute(sem), b = pb.getAttribute(sem);
      if (!sameBits(a.getArray(), b.getArray()) || a.getComponentType() !== b.getComponentType() || a.getNormalized() !== b.getNormalized()) bad.push(sem);
    }
    const IA = pa.getIndices(), IB = pb.getIndices();
    const idxSame = sameBits(IA?.getArray(), IB?.getArray()) && IA?.getComponentType() === IB?.getComponentType();
    const N = pa.getAttribute('POSITION').getCount();
    const tris = (IA?.getCount() ?? N) / 3;
    check('G1e', `${pre}: chỉ số lưới + ${semsA.filter((s) => s !== 'POSITION').length} accessor ngoài POSITION bất biến từng bit (JOINTS, WEIGHTS, NORMAL, UV, COLOR)`, bad.length === 0 && idxSame, `${N} đỉnh · ${tris} tam giác · ${idxSame ? 'chỉ số trùng bit' : 'CHỈ SỐ KHÁC'}${bad.length ? ' · KHÁC: ' + bad.join(',') : ''}`);
    const PA = pa.getAttribute('POSITION'), PB = pb.getAttribute('POSITION');
    check('G1e', `${pre}: POSITION cùng kiểu lưu + số đỉnh`, PA.getCount() === PB.getCount() && PA.getComponentType() === PB.getComponentType() && PA.getNormalized() === PB.getNormalized() && PA.getType() === PB.getType(), `${CTn(PA)}${PA.getNormalized() ? ' normalized' : ''} · ${PB.getCount()} đỉnh`);
    const tA = pa.listTargets(), tB = pb.listTargets();
    let tbad = 0, tdesc = [];
    for (const [ti, t] of tA.entries()) {
      const u = tB[ti]; if (!u) { tbad++; continue; }
      if (t.getName() !== u.getName() || t.listSemantics().join(',') !== u.listSemantics().join(',')) tbad++;
      for (const sem of t.listSemantics()) { const a = t.getAttribute(sem), b = u.getAttribute(sem); if (!sameBits(a.getArray(), b.getArray())) { tbad++; tdesc.push(`${t.getName()}.${sem}`); } }
    }
    const tnA = mesh.getExtras()?.targetNames ?? null, tnB = mB[mi].getExtras()?.targetNames ?? null;
    check('G1e', `${pre}: morph (số đích, tên, thứ tự, accessor đích bất biến từng bit)`, tA.length === tB.length && JSON.stringify(tnA) === JSON.stringify(tnB) && tbad === 0, `${tB.length} đích${tdesc.length ? ' · KHÁC: ' + tdesc.slice(0, 4).join(',') : ''}`);
    // ---------- G1a: đỉnh không gắn tay giữ nguyên bit
    const rawA = PA.getArray(), rawB = PB.getArray(), pDiv = normDiv(PA), JA = pa.getAttribute('JOINTS_0').getArray(), WA = pa.getAttribute('WEIGHTS_0').getArray(), wDiv = normDiv(pa.getAttribute('WEIGHTS_0'));
    const isArm = new Uint8Array(N); let armN = 0;
    for (let i = 0; i < N; i++) for (let q = 0; q < 4; q++) if (WA[i * 4 + q] / wDiv > 0 && cls[JA[i * 4 + q]]) { isArm[i] = 1; break; }
    for (let i = 0; i < N; i++) armN += isArm[i];
    let untouchedBad = 0, maxD = 0, movedN = 0, armSame = 0, maxMove = 0, maxAbs = 0, sumMove = 0;
    for (let i = 0; i < N; i++) {
      let dm = 0, same = true;
      for (let c = 0; c < 3; c++) { const a = rawA[i * 3 + c], b = rawB[i * 3 + c]; if (a !== b) same = false; const d = Math.abs(a - b) / pDiv; if (d > dm) dm = d; const ab = Math.abs(b / pDiv); if (ab > maxAbs) maxAbs = ab; }
      if (!isArm[i]) { if (!same) untouchedBad++; if (dm > maxD) maxD = dm; }
      else if (same) armSame++; else { movedN++; sumMove += dm; if (dm > maxMove) maxMove = dm; }
    }
    check('G1a', `${label}: ${N - armN} đỉnh KHÔNG gắn chuỗi tay — POSITION bất biến từng bit`, untouchedBad === 0, `max |Δ| = ${maxD} (${untouchedBad} đỉnh lệch bit) · ${armN} đỉnh gắn tay: dời ${movedN}, giữ nguyên bit ${armSame} · |Δ| lớn nhất ${maxMove.toFixed(4)} · trung bình ${(movedN ? sumMove / movedN : 0).toFixed(4)} (đơn vị chuẩn hoá)`);
    fi.mesh = { verts: N, tris, arm: armN, moved: movedN, untouched: N - armN, maxMove, maxAbsAfter: maxAbs };
    {
      let mna = [1e9, 1e9, 1e9], mxa = [-1e9, -1e9, -1e9], mnb = [1e9, 1e9, 1e9], mxb = [-1e9, -1e9, -1e9];
      for (let i = 0; i < N * 3; i += 3) for (let c = 0; c < 3; c++) { const a = rawA[i + c] / pDiv, b = rawB[i + c] / pDiv; if (a < mna[c]) mna[c] = a; if (a > mxa[c]) mxa[c] = a; if (b < mnb[c]) mnb[c] = b; if (b > mxb[c]) mxb[c] = b; }
      const half = Math.max(0.05, ...mxa.map((x, c) => Math.max(Math.abs(x), Math.abs(mna[c]))));
      let worst = 0; for (let c = 0; c < 3; c++) worst = Math.max(worst, Math.abs(mna[c] - mnb[c]), Math.abs(mxa[c] - mxb[c]));
      fi.bbox = { before: [mna.map(f), mxa.map(f)], after: [mnb.map(f), mxb.map(f)], worstFrac: worst / half };
      const key = { '': 'near', '.lod': 'lod', '.hd': 'hd' }[v]; if (key) bboxNeed[key] = worst / half;
      console.log(`      hộp bao POSITION (đơn vị chuẩn hoá): gốc [${mna.map(f)}] → [${mxa.map(f)}] · mới [${mnb.map(f)}] → [${mxb.map(f)}] · biên lệch lớn nhất ${(worst / half * 100).toFixed(2)} % nửa bề rộng`);
    }
    // ---------- G1b (iv): bước 2 và bước 3 khớp nhau — đỉnh gắn tay ở tư thế TRS của file mới
    {
      const ibB = num(sb.getInverseBindMatrices().getArray()), GMB = jb.map((j) => num(j.getWorldMatrix())), SMB = GMB.map((g, j) => mul(g, ibB.subarray(j * 16, j * 16 + 16)));
      const M0 = new Float64Array(16);
      for (let e = 0; e < 16; e++) { const col = SMB.map((m) => m[e]).sort((x, y) => x - y); M0[e] = col[Math.floor((col.length - 1) / 2)]; }
      // kiểm cả đỉnh KHÔNG gắn tay chỉ khi mọi khớp đều đúng tư thế gắn da ở TRS (rest == bind); ngược lại chỉ in, không chặn
      const RESTEQ = SMB.every((m) => maxDiff(m, M0) < 1e-4);
      const sigW = Math.hypot(M0[0], M0[1], M0[2]);
      // ma trận cột-chính: thành phần c của M·p = hàng c = M[c]·px + M[c+4]·py + M[c+8]·pz + M[c+12]
      let worst = 0, worstAll = 0, at = -1, n = 0;
      for (let i = 0; i < N; i++) {
        const isA = !!isArm[i]; if (!isA && !RESTEQ) continue;
        n++;
        const o = [0, 0, 0], e0 = [0, 0, 0], px = rawB[i * 3] / pDiv, py = rawB[i * 3 + 1] / pDiv, pz = rawB[i * 3 + 2] / pDiv;
        for (let c = 0; c < 3; c++) e0[c] = M0[c] * px + M0[c + 4] * py + M0[c + 8] * pz + M0[c + 12];
        for (let q = 0; q < 4; q++) {
          const w = WA[i * 4 + q] / wDiv; if (!(w > 0)) continue;
          const M = SMB[JA[i * 4 + q]];
          for (let c = 0; c < 3; c++) o[c] += w * (M[c] * px + M[c + 4] * py + M[c + 8] * pz + M[c + 12]);
        }
        // phần tuyến tính của M0 là quay thuần × σw ⇒ chia σw để ra đơn vị lưới; đỉnh tổng trọng số ≠ 1 thì chia cả tổng trọng số (lượng tử hoá Uint8 có sẵn)
        const ws = Math.max(1e-9, WA[i * 4] / wDiv + WA[i * 4 + 1] / wDiv + WA[i * 4 + 2] / wDiv + WA[i * 4 + 3] / wDiv);
        const d = Math.hypot((o[0] / ws - e0[0]) / sigW, (o[1] / ws - e0[1]) / sigW, (o[2] / ws - e0[2]) / sigW);
        if (isA) { if (d > worst) { worst = d; at = i; } } else if (d > worstAll) worstAll = d;
      }
      check('G1b', `${label}: (iv) bước 2 ⟷ bước 3 khớp nhau: Σ wⱼ·GM'ⱼ·IBM'ⱼ·p' = M0'·p' với MỌI đỉnh gắn tay (${n}) ở tư thế TRS của file mới (< 1e-4, đơn vị lưới)`, worst < 1e-4, `lệch lớn nhất ${worst.toExponential(2)} (đỉnh ${at}) · ma trận da chung M0' = σw ${f(sigW)}, độ dời gốc (${[12, 13, 14].map((c) => f(M0[c])).join(', ')})${RESTEQ ? ` · (để biết) đỉnh KHÔNG gắn tay: ${worstAll.toExponential(2)}` : ''}`);
    }
  }
  // ---------- G1c: node
  {
    let rot = 0, scl = 0, other = [], movedInfo = [], mat = 0, otherT = [];
    const byB = new Map(nb.map((n) => [n.getName(), n]));
    for (const n of na) {
      const m = byB.get(n.getName()); if (!m) continue;
      rot = Math.max(rot, maxDiff(num(n.getRotation()), num(m.getRotation())));
      scl = Math.max(scl, maxDiff(num(n.getScale()), num(m.getScale())));
      if (!MOVED.includes(n.getName())) mat = Math.max(mat, maxDiff(num(n.getMatrix()), num(m.getMatrix())));   // 4 node vừa dời thì ma trận cục bộ đổi phần tịnh tiến là đúng
      const tA = num(n.getTranslation()), tB = num(m.getTranslation());
      if (maxDiff(tA, tB) > 0) { if (MOVED.includes(n.getName())) movedInfo.push({ name: n.getName(), tA, tB }); else otherT.push(n.getName()); }
      if (n.getMesh()) other.push(maxDiff(num(n.getWorldMatrix()), num(m.getWorldMatrix())) > 0 ? n.getName() : null);
    }
    const kNode = movedInfo.length ? movedInfo.map((m) => Math.hypot(...m.tB) / Math.hypot(...m.tA)) : [];
    const kk = K ?? (kNode.length ? kNode.reduce((a, b) => a + b, 0) / kNode.length : null);
    summary.kNode = kk;
    let kErr = 0, cosMin = 1;
    for (const m of movedInfo) { kErr = Math.max(kErr, Math.hypot(m.tB[0] - kk * m.tA[0], m.tB[1] - kk * m.tA[1], m.tB[2] - kk * m.tA[2]) / Math.max(1, Math.hypot(...m.tA))); cosMin = Math.min(cosMin, (m.tA[0] * m.tB[0] + m.tA[1] * m.tB[1] + m.tA[2] * m.tB[2]) / (Math.hypot(...m.tA) * Math.hypot(...m.tB))); }
    check('G1c', `${label}: CHỈ tịnh tiến của 4 node ${MOVED.join(', ')} đổi — t' = k·t (cùng hướng)`, movedInfo.length === 4 && MOVED.every((n) => movedInfo.some((m) => m.name === n)) && otherT.length === 0 && kErr < 1e-5 && cosMin > 1 - 1e-9,
      `k = ${kk?.toFixed(6)} · lệch lớn nhất của k·t ${kErr.toExponential(2)} · cos hướng nhỏ nhất ${cosMin.toFixed(10)}${otherT.length ? ' · node KHÁC đổi tịnh tiến: ' + otherT.join(',') : ''}`);
    console.log('      ' + movedInfo.map((m) => `${m.name} [${m.tA.map((x) => +x.toFixed(4)).join(', ')}] → [${m.tB.map((x) => +x.toFixed(4)).join(', ')}]`).join(' · '));
    check('G1c', `${label}: quay + tỉ lệ của MỌI node bất biến; ma trận cục bộ của node ngoài 4 node dời bất biến`, rot === 0 && scl === 0 && mat === 0, `quay lệch ${rot} · tỉ lệ lệch ${scl} · ma trận cục bộ (21 node còn lại) lệch ${mat}`);
    // node không thuộc nhánh bị dời: ma trận thế giới bất biến
    const branchOf = (n) => { const i = idx.get(n); return i != null && armIdx.some((a) => isUnder(i, a)); };
    const changedW = na.filter((n) => !branchOf(n.getName()) && maxDiff(num(n.getWorldMatrix()), num(byB.get(n.getName())?.getWorldMatrix() ?? n.getWorldMatrix())) > 0).map((n) => n.getName());
    check('G1c', `${label}: ma trận thế giới của node ngoài nhánh tay bất biến (nút lưới, thân, chân, đầu)`, changedW.length === 0 && other.filter(Boolean).length === 0, changedW.length ? 'ĐỔI: ' + changedW.join(',') : `${na.length - jb.filter((_, j) => armIdx.some((a) => isUnder(j, a))).length} node bất biến`);
    // ---------- G1b (i) (ii): inverse bind matrix
    const ia = num(sa.getInverseBindMatrices().getArray()), ib = num(sb.getInverseBindMatrices().getArray());
    const fa = sa.getInverseBindMatrices().getArray(), fb = sb.getInverseBindMatrices().getArray();
    const inBranch = (j) => armIdx.some((a) => isUnder(j, a));
    const outBad = []; let outN = 0;
    for (let j = 0; j < nJ; j++) { if (inBranch(j)) continue; outN++; let same = true; for (let e = 0; e < 16; e++) if (fa[j * 16 + e] !== fb[j * 16 + e]) same = false; if (!same) outBad.push(names[j]); }
    check('G1b', `${label}: (i) ${outN} khớp NGOÀI nhánh bị dời — IBM' == IBM từng bit`, outBad.length === 0, outBad.length ? 'ĐỔI: ' + outBad.join(',') : `${outN}/${outN} khớp trùng bit`);
    const bindA = (n) => trOf(inv(ia.subarray(idx.get(n) * 16, idx.get(n) * 16 + 16)));
    let worstT = 0, worstL = 0, worstAt = ''; const rows = [];
    for (const s of SIDES) {
      const S = bindA(s + 'Arm'), E = bindA(s + 'ForeArm'), W = bindA(s + 'Hand');
      const dU = [0, 1, 2].map((c) => (kk - 1) * (E[c] - S[c])), dF = [0, 1, 2].map((c) => (kk - 1) * (W[c] - E[c]));
      for (let j = 0; j < nJ; j++) {
        if (!isUnder(j, idx.get(s + 'ForeArm'))) continue;
        const hand = isUnder(j, idx.get(s + 'Hand')), d = hand ? dU.map((x, c) => x + dF[c]) : dU;
        const BA = inv(ia.subarray(j * 16, j * 16 + 16)), BB = inv(ib.subarray(j * 16, j * 16 + 16));
        const et = Math.hypot(BB[12] - BA[12] - d[0], BB[13] - BA[13] - d[1], BB[14] - BA[14] - d[2]);
        let el = 0; for (let c = 0; c < 12; c++) el = Math.max(el, Math.abs(BA[c] - BB[c]));
        if (et > worstT) { worstT = et; worstAt = names[j]; } worstL = Math.max(worstL, el);
        rows.push(`${names[j]} +(${d.map((x) => +x.toFixed(5)).join(', ')}) lệch ${et.toExponential(1)}`);
      }
    }
    check('G1b', `${label}: (ii) inverse(IBM'_j) lệch khỏi inverse(IBM_j) đúng +δU (nhánh ForeArm) / +δU+δF (nhánh Hand), sai số < 1e-5; phần quay/tỉ lệ không đổi`, worstT < 1e-5 && worstL < 1e-5,
      `lệch lớn nhất ${worstT.toExponential(2)} tại ${worstAt} · phần tuyến tính lệch ${worstL.toExponential(2)} · ${rows.length} khớp trong nhánh`);
    console.log('      ' + rows.join(' · '));
    summary.sigma = Math.hypot(ia[0], ia[1], ia[2]);
  }
  // ---------- G1e (--ik): accessor của hoạt hình loại khỏi phép so «accessor ngoài POSITION bất biến từng bit» (phần còn lại giữ nguyên)
  if (IK) {
    const animAcc = new Set(), meshAcc = new Set();
    for (const rt of [ra, rb]) for (const an of rt.listAnimations()) for (const c of an.listChannels()) { const s = c.getSampler(); animAcc.add(s.getInput()); animAcc.add(s.getOutput()); }
    for (const m of [...mA, ...mB]) for (const p of m.listPrimitives()) { for (const sem of p.listSemantics()) meshAcc.add(p.getAttribute(sem)); if (p.getIndices()) meshAcc.add(p.getIndices()); for (const t of p.listTargets()) for (const sem of t.listSemantics()) meshAcc.add(t.getAttribute(sem)); }
    let overlap = 0; for (const x of animAcc) if (meshAcc.has(x)) overlap++;
    check('G1e', `${label}: ${animAcc.size} accessor của hoạt hình (thời gian + giá trị) loại khỏi phép so «accessor ngoài POSITION bất biến từng bit» — không dùng chung với accessor lưới`, overlap === 0,
      `${meshAcc.size} accessor lưới đã so ở trên (JOINTS, WEIGHTS, NORMAL, UV, COLOR, chỉ số, morph) · ${animAcc.size} accessor hoạt hình chỉ được kiểm ở G1d${overlap ? ` · ${overlap} accessor dùng chung → kiểm bị bỏ sót` : ''}`);
  }
  // ---------- G1d: clip
  if (IK) checkClipsIK(label, ra, rb, file);
  else {
    const aa = ra.listAnimations(), ab = rb.listAnimations();
    if (!aa.length && !ab.length) { console.log(`      ${label}: không có clip`); continue; }
    let namesOk = aa.length === ab.length && aa.every((a, i) => a.getName() === ab[i].getName());
    let nCh = 0, tDiff = 0, vDiff = 0, tBad = 0, vBad = 0, target = 0, interp = 0, bits = 0;
    aa.forEach((a, i) => {
      const b = ab[i]; if (!b) return;
      const ca = a.listChannels(), cb = b.listChannels();
      if (ca.length !== cb.length) { target += 999; return; }
      ca.forEach((c, k) => {
        const d = cb[k], s1 = c.getSampler(), s2 = d.getSampler();
        if (c.getTargetNode()?.getName() !== d.getTargetNode()?.getName() || c.getTargetPath() !== d.getTargetPath()) target++;
        if (s1.getInterpolation() !== s2.getInterpolation()) interp++;
        const ta = s1.getInput().getArray(), tb = s2.getInput().getArray(), va = s1.getOutput().getArray(), vb = s2.getOutput().getArray();
        nCh++;
        if (!sameBits(ta, tb)) { tBad++; bits++; } if (!sameBits(va, vb)) { vBad++; bits++; }
        tDiff = Math.max(tDiff, maxDiff(num(ta), num(tb))); vDiff = Math.max(vDiff, maxDiff(num(va), num(vb)));
      });
    });
    check('G1d', `${label}: ${aa.length} clip — tên + thứ tự + đích kênh + phép nội suy bất biến`, namesOk && target === 0 && interp === 0, `${nCh} kênh`);
    check('G1d', `${label}: MẢNG Accessor của MỌI kênh (thời gian + giá trị) bất biến từng giá trị`, tBad === 0 && vBad === 0 && tDiff === 0 && vDiff === 0,
      `${nCh} sampler · lệch thời gian ${tDiff} · lệch giá trị ${vDiff} · sampler khác bit: ${bits}${bits ? ` (thời gian ${tBad}, giá trị ${vBad})` : ''}`);
    summary.clips = aa.length; summary.channels = nCh;
  }
}
function CTn(a) { return ({ 5120: 'Int8', 5121: 'Uint8', 5122: 'Int16', 5123: 'Uint16', 5125: 'Uint32', 5126: 'Float32' })[a.getComponentType()]; }

// ---------- G1e: cổng cũ của rig (char-verify) — chỉ được FAIL ở những kiểm mà hợp đồng mới cho phép thay đổi
// char-verify nhận --bbox-tol là TỈ LỆ (0,02 = 2 %): lấy đúng mức cần cho hộp bao mới (tay chữ T vươn ra ±x), thấp nhất 2 %
const tolPct = Math.max(2, Math.ceil(Math.max(0, ...Object.values(bboxNeed)) * 100 + 0.5));
const tolFrac = Math.round(tolPct) / 100;
summary.bboxTolNeeded = tolFrac;
if (!NO_CV) {
  const r = spawnSync(process.execPath, ['scripts/char-verify.mjs', '--rig', RIG, '--orig', ORIG, '--new', NEW, '--bbox-tol', String(tolFrac)], { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  const lines = (r.stdout || '').split('\n');
  const res = lines.map((l) => /^(PASS|FAIL)\s{2}(.*)$/.exec(l)).filter(Boolean).map((m) => ({ ok: m[1] === 'PASS', name: m[2].replace(/\s+—.*$/, '') }));
  // --ik: char-verify (so từng sampler một) được FAIL thêm ở đúng các kiểm clip mà hợp đồng IK cho phép đổi — phần chi tiết do G1d ở trên đảm nhiệm
  const ALLOWED = new RegExp('TRS từng node|ma trận thế giới node|ma trận inverse-bind' + (IK ? '|SỐ KHOÁ từng sampler|GIÁ TRỊ thời gian|GIÁ TRỊ khoá xoay / vị trí|\\.anim\\.glb nguyên bản' : ''));
  const bad = res.filter((x) => !x.ok && !ALLOWED.test(x.name));
  const expectedFail = res.filter((x) => !x.ok && ALLOWED.test(x.name));
  summary.charVerify = { pass: res.length - bad.length - expectedFail.length, expectedFail: expectedFail.map((x) => x.name), unexpected: bad.map((x) => x.name), tolFrac, verdict: r.stdout.trim().split('\n').filter(Boolean).pop() };
  for (const l of lines) if (/^(PASS|FAIL)\s{2}(near|lod|hd): (12 morph|số đích|tam giác|hộp bao|chỉ số lưới)|\.anim\.glb nguyên bản|dung lượng|có .*k2|PASS —|FAIL —/.test(l)) console.log('   char-verify  ' + l.replace(/\s+—\s+(gốc|lệch lớn nhất \d).*/, (m) => (m.length > 110 ? m.slice(0, 110) + '…' : m)).slice(0, 230));
  check('G1e', `char-verify (cổng cũ của ${RIG}, --bbox-tol ${tolFrac}): mọi kiểm NGOÀI «TRS / ma trận thế giới / IBM» phải đạt`, r.status === 0 || bad.length === 0,
    `${summary.charVerify.pass}/${res.length} đạt · FAIL đúng như hợp đồng mới cho phép: ${expectedFail.length} (${[...new Set(expectedFail.map((x) => x.name.replace(/^(near|lod|hd): /, '$1 ')))].slice(0, 9).join(' · ')})${bad.length ? ' · FAIL KHÔNG ĐƯỢC PHÉP: ' + bad.map((x) => x.name).join(' | ') : ''}`);
}

// CHỈ BÁO SỐ (không chặn) — tải trọng file có clip (quyết định phiên chính 27/11 15:20): tổng byte tăng lod / lod.k2 / anim + kênh xương tay thêm dày nhất
if (IK) {
  const cf = summary.files.filter((x) => x.clips > 0 && x.bytesAfter != null);
  let dKb = 0;
  const rows = cf.map((x) => { const d = (x.bytesAfter - x.bytesBefore) / 1024; dKb += d; return { file: x.file, before: x.bytesBefore, after: x.bytesAfter, deltaKB: +d.toFixed(1) }; });
  const over = dKb > PAYLOAD_LIMIT_KB, ikAll = Object.values(summary.ikFiles || {});
  const rate = ikAll.reduce((m, x) => Math.max(m, x.maxAddedPerSec), 0), rateName = (ikAll.find((x) => x.maxAddedPerSec === rate) || {}).maxAddedChannel || '-';
  summary.ikPayload = { files: rows, totalDeltaKB: +dKb.toFixed(1), overLimitKB: over, limitKB: PAYLOAD_LIMIT_KB, maxAddedPerSec: rate, maxAddedChannel: rateName };
  console.log(`\nCHỈ BÁO SỐ (không chặn) — TẢI TRỌNG file có clip của ${RIG} (trước → sau):`);
  for (const r of rows) console.log(`   ${r.file.padEnd(22)} ${String(r.before).padStart(9)} → ${String(r.after).padStart(9)} B  (${r.deltaKB >= 0 ? '+' : ''}${r.deltaKB.toFixed(1)} KB)`);
  console.log(over ? `**⚠ TỔNG +${dKb.toFixed(1)} KB — VƯỢT ${PAYLOAD_LIMIT_KB} KB (ghi đậm để biết khi xem tải trọng)**` : `   TỔNG ${dKb >= 0 ? '+' : ''}${dKb.toFixed(1)} KB (không vượt ${PAYLOAD_LIMIT_KB} KB)`);
  console.log(`   kênh xương tay thêm dày nhất: +${rate.toFixed(1)} khoá/s — ${rateName}`);
}

console.log('\nBIẾN THỂ   byte trước → sau · md5 sau');
for (const x of summary.files) console.log(`${x.file.padEnd(20)} ${String(x.bytesBefore).padStart(10)} → ${String(x.bytesAfter).padStart(10)}  (${((x.bytesAfter - x.bytesBefore) / 1024).toFixed(1)} KB)  ${x.md5After?.slice(0, 10)}${x.md5Before === x.md5After ? '  (không đổi)' : ''}`);
const byGate = {};
for (const c of checks) { const g = byGate[c.gate] ??= { pass: 0, fail: 0 }; g[c.ok ? 'pass' : 'fail']++; }
console.log(`\n${failed ? 'FAIL' : 'PASS'} — ${checks.length - failed}/${checks.length} kiểm tra đạt · theo cổng: ${Object.entries(byGate).map(([g, v]) => `${g} ${v.pass}/${v.pass + v.fail}`).join(' · ')}`);
summary.checks = checks; summary.byGate = byGate; summary.verdict = failed === 0;
if (JSON_OUT) { fs.mkdirSync(path.dirname(JSON_OUT), { recursive: true }); fs.writeFileSync(JSON_OUT, JSON.stringify(summary, null, 1)); console.log('ghi', JSON_OUT); }
process.exit(failed ? 1 : 0);
