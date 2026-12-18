// ============================================================================
//  char-arm-ik.mjs — NUỐNG LẠI CLIP TIẾP XÚC BẰNG IK 2 KHỚP cho rig đã kéo dài tay (sau scripts/char-arms.mjs).
//  KHÔNG ghi public/models. Việc «TỈ LỆ TAY» (WORK_RULES §1), 27/11/2026.
//
//    node scripts/char-arm-ik.mjs --rig npc_nu [--detect-only] [--ramp 3] [--ramp-mode blend|slerp]
//         [--orig public/models] [--arms <candid kéo tay>] [--out <candid-ik>] [--work <thư mục đo>] [--overrides <json>]
//         [--thr t1=2,t2seg=6,t2mesh=3,t3=3,hips=6,ground=4] [--report <json>]
//
//  Mặc định: --arms  = output/flora-char-2026-11-25/charfix/arms/<rig>/candid      (ứng viên đã kéo xương + lưới + IBM)
//            --out   = output/flora-char-2026-11-25/charfix/arms/<rig>/candid-ik   (bộ file ĐẦY ĐỦ: bản kéo dài + clip đã IK)
//            --work  = output/flora-char-2026-11-25/charfix/arms/<rig>/ik-work     (detect.json, nhật ký chạy)
//            --overrides = output/.../arms/<rig>/contact-overrides.json (nếu có)
//
//  A1. PHÁT HIỆN TIẾP XÚC — trên rig GỐC + clip GỐC, tại MỌI thời điểm khoá của 6 kênh quay tay, đo bằng CẢ đỉnh lưới (lưới gần
//      gốc, gắn vào xương lod theo tên với IBM của chính lưới) LẪN khớp. Một bàn tay ở một khoá là tiếp xúc khi rơi vào MỘT nhóm:
//        T1 đầu / mặt   : đoạn bàn tay (cổ tay → chóp) hoặc đỉnh bàn tay cách khối đầu (đỉnh gắn ≥ 60 % vào Head/neck…) < 2 cm
//        T2 hai tay     : hai đoạn bàn tay cách nhau < 6 cm, hoặc đỉnh bàn tay này cách đỉnh bàn tay kia < 3 cm
//        T3 thân / đùi  : đoạn bàn tay hoặc đỉnh bàn tay cách bề mặt thân (đỉnh gắn ≥ 80 % vào Spine/Spine01/Spine02/Hips/
//                         UpLeg/Leg) < 3 cm VÀ cẳng tay KHÔNG buông thẳng (thành phần đứng của hướng cẳng tay > −0,5);
//                         HOẶC tay chống hông (T3h): cổ tay cách đỉnh gắn Hips < 6 cm và khuỷu văng ngang (|ngang| của hướng
//                         cánh tay trên > 0,5)
//        T4 chạm đất    : cổ tay hoặc chóp tay thấp hơn (cao độ thấp nhất của bàn chân + 4 cm)
//      Tay buông dọc cọ váy / ống tay áo KHÔNG tính (cẳng tay buông thẳng thì chỉ nhận khi đúng tư thế chống hông).
//      Danh sách sửa tay (--overrides) đè lên: thêm / bớt / thay khoảng (giây).
//  A2. IK 2 KHỚP — chỉ ở thời điểm có trọng số w > 0 (w = 1 trong khoảng tiếp xúc; dốc lên / xuống dài đủ 3–4 khoá của mỗi kênh tay,
//      giới hạn 0,1–0,5 s). Tính tại thời điểm của TỪNG khoá của từng kênh (tư thế nội suy đúng glTF tại t đó). Đích = vị trí cổ tay GỐC;
//      chiều dài mới của rig KÉO DÀI; pole (hướng khuỷu) lấy từ mặt phẳng gốc (S, E0, W0): p = thành phần (E0−S) vuông góc (W*−S).
//      Arm: quay nhỏ nhất đưa trục cánh tay trên → (E*−S) rồi VẶN quanh trục mới cho trục bản lề khuỷu (pháp tuyến mặt phẳng gốc, theo
//      chiều gập gốc) thành pháp tuyến mặt phẳng mới; ForeArm: quay quanh trục bản lề mới để cẳng tay chỉ theo (W*−E*); Hand: giữ hướng
//      TOÀN CỤC dạng đủ R_H' = R_F'⁻¹·R_A'⁻¹·R_A0·R_F0·R_H0 (con của Hand giữ nguyên cục bộ).
//      Những chỗ tool PHẢI tự quyết (đều được đo, in và ghi vào ik-report.json để phiên chính duyệt):
//       · gập cổ tay sau IK > 75° → đưa bàn tay về đúng 75° quanh trục gập (chấp nhận đổi hướng bàn tay một phần);
//       · cổ tay gốc quá gần vai (xương dài hơn không gập hết nổi, góc gập sẽ > 150°) → đẩy đích ra theo hướng vai→cổ tay vừa đủ
//         (góc gập ≤ 150°, trừ khi tư thế gốc ở thời điểm đó đã gập hơn); ngoài tầm với (L1'+L2'−2 cm) → kéo đích vào;
//       · tay gốc gần thẳng (gập < 15°) → mặt phẳng gốc suy biến: trộn pole sang hướng dự phòng «xuống + ra ngoài» theo cung tròn;
//       · lề tầm với / hạn gập lớn dần theo w để ở w → 0 đúng tư thế rig kéo dài (liền mạch với khoá không đổi).
//      Khoá dốc (0 < w < 1), chế độ mặc định «blend»: IK tới đích trộn lerp(cổ tay rig kéo dài, đích, w), hướng bàn tay
//      slerp(hướng rig kéo dài, hướng đích, w) ⇒ tại MỌI khoá w > 0 cổ tay lệch đích ≤ 2 mm. --ramp-mode slerp = slerp(gốc, IK, w)
//      từng kênh (đúng chữ thiết kế gốc; ở khoá dốc cổ tay lệch đích trộn vài mm — vẫn đo, vẫn in).
//      Ghi vào KÊNH QUAY cục bộ Arm / ForeArm / Hand (Int16 chuẩn hoá XYZW như file gốc, khoá gốc không đụng thì chép nguyên bit); thời
//      điểm khoá gốc, cách nội suy KHÔNG đổi. THÊM KHOÁ (ghi rõ file / kênh / số khoá trong ik-report.json):
//       • tại thời điểm có sẵn trong dãy khoá gốc, và ở trung điểm giữa hai khoá (thời điểm mới) — ở đâu nội suy giữa hai khoá làm cổ tay
//         lệch đích > 0,5 mm hoặc bàn tay lệch > 0,1° (cả ba kênh cùng nội suy đúng như file phát);
//       • MỌ NEO: tại hai đầu mỗi vùng thời gian có w > 0, mọi kênh nhận một khoá mang giá trị GỐC nội suy — để phần w = 0 giữ nguyên
//         đường cong (không chỉ khoá).
//      Mọi kênh khác + clip không tiếp xúc + khoá w = 0: bất biến TỪNG BIT. Áp y hệt vào lod, lod.k2 (nếu có clip), anim.
//  A3. CỔNG G5 — đo lại trên file XUẤT RA bằng FK độc lập với lúc ghi, TÁCH BỐN loại thời điểm: khoá w = 1 · điểm lọt giữa hai khoá ở
//      vùng w = 1 · khoá dốc · điểm lọt giữa hai khoá khi đang dốc. Thêm: đường cong vùng w = 0 kề vùng IK; so từng bit phần không được
//      đổi; so cấu trúc file với ứng viên đầu vào; so kênh cùng tên giữa các file. A1b: đo rủi ro tay dài xuyên thân ở clip không IK.
// ============================================================================
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { EXTMeshoptCompression } from '@gltf-transform/extensions';
import { loadSk, io, localAt, worldAt, evalChannel, floats, qmul, qconj, qnorm, qdot, qSlerp, qrot, qFromUnitVectors, qFromAxisAngle, qAngle, signedAngle,
  vadd, vsub, vscl, vdot, vcross, vlen, vnorm, vdist, segDist } from './char-arm-fk.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const has = (k) => args.includes(k);
const flag = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const die = (m) => { console.error('DỪNG — ' + m); process.exit(2); };
const rel = (p) => path.relative(ROOT, p).split(path.sep).join('/');
const abs = (p) => path.resolve(ROOT, p);
const RIG = flag('--rig', '');
if (!RIG) die('thiếu --rig');
const ARMSROOT = abs('output/flora-char-2026-11-25/charfix/arms');
const ORIG = abs(flag('--orig', 'public/models'));
const ARMS = abs(flag('--arms', rel(path.join(ARMSROOT, RIG, 'candid'))));
const OUT = abs(flag('--out', rel(path.join(ARMSROOT, RIG, 'candid-ik'))));
const WORK = abs(flag('--work', rel(path.join(ARMSROOT, RIG, 'ik-work'))));
const OVR_FILE = flag('--overrides', '') ? abs(flag('--overrides', '')) : path.join(ARMSROOT, RIG, 'contact-overrides.json');
const REPORT = abs(flag('--report', rel(path.join(ARMSROOT, RIG, 'ik-report.json'))));
const DETECT_ONLY = has('--detect-only');
const RAMP = +flag('--ramp', '3'), RAMP_MIN = +flag('--ramp-min', '0.10'), RAMP_MAX = +flag('--ramp-max', '0.50');
const RAMP_MODE = flag('--ramp-mode', 'blend');
const GAP = +flag('--gap', '1');
const WRIST_LIM = +flag('--wrist-lim', '75') * Math.PI / 180;
const ELBOW_LO = 20 * Math.PI / 180, ELBOW_HI = 150 * Math.PI / 180, TORSO_CLEAR = 0.08, REACH_MARGIN = 0.02;
const POLE_STRAIGHT = 15 * Math.PI / 180, ELBOW_CLAMP = ELBOW_HI - 2e-4;   /* tay gốc gập ít hơn POLE_STRAIGHT → trộn pole dự phòng · đích được ép để góc gập ≤ ELBOW_CLAMP (chừa 0,011° cho lượng tử hoá) */
const LOG = [];
const T0 = Date.now();
const tick = (m) => process.stderr.write(`[${((Date.now() - T0) / 1000).toFixed(1)}s] ${m}\n`);

// ------------------------------------------------------------------ hàm chung
const SIDES = ['Left', 'Right'], OTHER = { Left: 'Right', Right: 'Left' }, VN = { Left: 'trái', Right: 'phải' };
const BONES = ['Arm', 'ForeArm', 'Hand'];
// Thời gian khoá lưu float32, mỗi kênh làm tròn khác nhau (ví dụ 10,0999994 ở kênh này, 10,1000004 ở kênh khác): hai thời điểm cách nhau
// ≤ TOL_T là CÙNG một thời điểm khoá. Mọi phép so thời điểm trong tool này đều theo dung sai này — so bằng đẳng thức chính xác sẽ sinh ra
// hai khoá cách nhau 1e-6 s với giá trị khác nhau (gần như một bước nhảy).
const TOL_T = (t) => 2e-6 * Math.max(1, Math.abs(t));
const tEq = (a, b) => Math.abs(a - b) <= TOL_T(a);
const ARMRE = /^(Left|Right)(Arm|ForeArm|Hand)$/;
const TYP = ['T1', 'T2', 'T3', 'T3h', 'T4'];

const md5 = (f) => crypto.createHash('md5').update(fs.readFileSync(f)).digest('hex');
const md5buf = (b) => crypto.createHash('md5').update(b).digest('hex');
const sameBits = (a, b) => !!a && !!b && a.constructor === b.constructor && a.length === b.length && a.every((x, i) => x === b[i]);
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const f3 = (x) => (x == null || !Number.isFinite(x) ? '—' : x.toFixed(3));
const cm = (x) => (x == null || !Number.isFinite(x) ? '—' : (x * 100).toFixed(1));
const mm = (x) => (x == null || !Number.isFinite(x) ? '—' : (x * 1000).toFixed(2));
const deg = (r) => (r == null || !Number.isFinite(r) ? '—' : (r * 180 / Math.PI).toFixed(1));
const r2 = (x) => +x.toFixed(2);
const say = (s) => { console.log(s); LOG.push(s); };
const saveLog = () => { fs.mkdirSync(WORK, { recursive: true }); fs.writeFileSync(path.join(WORK, `run-${DETECT_ONLY ? 'detect' : 'ik'}.log`), LOG.join('\n') + '\n'); };
const baseName = (n) => String(n).replace(/^mixamorig:/, '').replace(/^mixamorig/, '');
const inDir = (dir, p) => { const r = path.relative(dir, p); return r === '' || (!r.startsWith('..') && !path.isAbsolute(r)); };
if (!DETECT_ONLY) for (const [nm, d] of [['--orig', ORIG], ['--arms', ARMS]]) if (inDir(d, OUT)) die(`--out nằm TRONG ${nm} (${d}) — không được ghi đè`);
for (const d of [ORIG, ARMS]) if (inDir(d, WORK)) die('--work nằm trong ' + d);

// ngưỡng (cm qua --thr → m)
const THR = { t1: 2, t2seg: 6, t2mesh: 3, t3: 3, hips: 6, ground: 4 };
for (const kv of flag('--thr', '').split(',').filter(Boolean)) { const i = kv.indexOf('='); const k = kv.slice(0, i); if (!(k in THR)) die(`--thr: không biết khóa ${k}`); THR[k] = +kv.slice(i + 1); }
for (const k of Object.keys(THR)) THR[k] /= 100;

const report = { rig: RIG, orig: ORIG, started: new Date().toISOString(), thrCm: Object.fromEntries(Object.keys(THR).map((k) => [k, THR[k] * 100])), warnings: [] };
const warn = (m) => { report.warnings.push(m); say('CẢNH BÁO: ' + m); };

// ------------------------------------------------------------------ 0) nạp rig GỐC
const hasF = (dir, v) => fs.existsSync(path.join(dir, RIG + v + '.glb'));
const oLod = await loadSk(path.join(ORIG, RIG + '.lod.glb'));
if (!oLod.mesh) die('file lod gốc không có lưới');
const oAnim = hasF(ORIG, '.anim') ? await loadSk(path.join(ORIG, RIG + '.anim.glb')) : null;
const oNear = hasF(ORIG, '') ? await loadSk(path.join(ORIG, RIG + '.glb')) : oLod;
tick('nạp xong lod / anim / near');
const NI = (n) => { const i = oLod.nameIdx.get(n); if (i == null) die(`rig thiếu khớp / node ${n}`); return i; };          // chỉ số NODE (nameIdx của loadSk gồm mọi node)
const JI = (n) => { const i = oLod.names.indexOf(n); if (i < 0) die(`rig thiếu khớp ${n}`); return i; };                  // chỉ số KHỚP
const NODE = Object.fromEntries(SIDES.flatMap((s) => ['Shoulder', 'Arm', 'ForeArm', 'Hand'].map((b) => [s + b, NI(s + b)])).concat([['Hips', NI('Hips')], ['Head', NI('Head')], ['neck', NI('neck')]]));
const jparJ = oLod.joints.map((j) => { const p = j.getParentNode(); return p ? oLod.names.indexOf(p.getName()) : -1; });   // cha là khớp → chỉ số khớp, không thì −1
const underJ = (j, ancName) => { const anc = oLod.names.indexOf(ancName); for (let q = j, guard = 0; q >= 0 && guard++ < 64; q = jparJ[q]) if (q === anc) return true; return false; };
const poseAt0 = (sk) => worldAt(sk, localAt(sk, { channels: [] }, 0));

// clip gốc: lod + anim (kênh của anim xạ theo TÊN node sang bộ xương của lod để FK + da đi một đường)
const mapClip = (sk, c) => ({ ...c, channels: c.channels.map((ch) => ({ ...ch, node: sk.nameIdx.get(ch.nodeName) ?? -1 })) });
const clips = oLod.clips.map((c) => ({ src: 'lod', key: 'lod:' + c.name, ...mapClip(oLod, c) }));
if (oAnim) {
  const Wa = poseAt0(oLod), Wb = poseAt0(oAnim); let restDev = 0; const missing = [];
  for (const nm of oLod.names) {
    const i = oAnim.nameIdx.get(nm), j = oLod.nameIdx.get(nm); if (i == null) { missing.push(nm); continue; }
    restDev = Math.max(restDev, vdist(oAnim.rest[i].t, oLod.rest[j].t), qAngle(oAnim.rest[i].q, oLod.rest[j].q), Math.abs(oAnim.rest[i].s[0] - oLod.rest[j].s[0]), vdist(Wa.pos[j], Wb.pos[i]), qAngle(Wa.q[j], Wb.q[i]), Math.abs(Wa.s[j] / Wb.s[i] - 1));
  }
  report.animRestDev = restDev; report.animMissing = missing;
  if (missing.length) die(`anim.glb thiếu khớp ${missing.join(', ')}`);
  if (restDev > 1e-4) die(`TRS nghỉ của khớp trong anim.glb lệch lod ${restDev.toExponential(2)} — không dám xạ kênh`);
  for (const c of oAnim.clips) clips.push({ src: 'anim', key: 'anim:' + c.name, ...mapClip(oLod, c) });
}
if (new Set(clips.map((c) => c.name)).size !== clips.length) die('tên clip trùng nhau giữa lod và anim');
{
  const badInterp = clips.flatMap((c) => c.channels.filter((ch) => ch.interp !== 'LINEAR').map((ch) => `${c.key}:${ch.nodeName}`));
  if (badInterp.length) die(`có kênh không nội suy LINEAR (phải cập nhật tiếp tuyến): ${badInterp.slice(0, 5).join(', ')}`);
  const inArm = (ch) => ch.node >= 0 && oLod.jNode.includes(ch.node) && SIDES.some((s) => underJ(oLod.names.indexOf(ch.nodeName), s + 'Arm'));
  const armBad = clips.flatMap((c) => c.channels.filter((ch) => ch.path !== 'rotation' && inArm(ch)).map((ch) => `${c.key}:${ch.nodeName}.${ch.path}`));
  if (armBad.length) die(`có kênh tịnh tiến / tỉ lệ trong nhánh tay: ${armBad.slice(0, 5).join(', ')}`);
  for (const c of clips) for (const s of SIDES) for (const b of BONES) if (!c.channels.some((ch) => ch.nodeName === s + b && ch.path === 'rotation')) die(`clip ${c.key} thiếu kênh quay ${s}${b}`);
  const nonUnif = Math.max(...oLod.rest.map((r) => Math.max(...r.s.map((x) => Math.abs(x - r.s[0])))));
  report.nonUniformScale = nonUnif;
  if (nonUnif > 1e-3) die(`${nonUnif.toExponential(2)}: có node tỉ lệ không đều quá 1e-3 — FK quaternion thuần không còn đúng`);
  report.fingerJoints = SIDES.flatMap((s) => oLod.names.filter((n, j) => n !== s + 'Hand' && underJ(j, s + 'Hand')));
  report.nonJointTrans = clips.flatMap((c) => c.channels.filter((ch) => ch.path !== 'rotation' && ch.node >= 0 && !oLod.jNode.includes(ch.node)).map((ch) => `${c.key}:${ch.nodeName}.${ch.path}`));
  if (report.nonJointTrans.length) die(`có kênh tịnh tiến / tỉ lệ trên node KHÔNG phải khớp: ${report.nonJointTrans.slice(0, 5).join(', ')}`);
}
const unionTimes = (clip) => { const set = new Set(); for (const ch of clip.channels) if (ch.path === 'rotation' && ARMRE.test(ch.nodeName || '')) for (const t of ch.times) set.add(t); const out = []; for (const t of [...set].sort((a, b) => a - b)) if (!out.length || t - out[out.length - 1] > TOL_T(t)) out.push(t); return Float64Array.from(out); };
for (const c of clips) c.U = unionTimes(c);
tick('xong kiểm kênh + dãy thời điểm khoá');
report.clips = clips.map((c) => c.key);
say(`${RIG}: ${clips.length} clip gốc (${oLod.clips.length} lod${oAnim ? ` + ${oAnim.clips.length} anim, TRS nghỉ trùng lod lệch ${(report.animRestDev || 0).toExponential(1)}` : ''}) · ${oLod.names.length} khớp · xương ngón: ${report.fingerJoints.length ? report.fingerJoints.length + ' (' + report.fingerJoints.slice(0, 4).join(', ') + '…)' : 'không'}`);

// ------------------------------------------------------------------ A0) nhóm khớp + tập đỉnh (đo trên lưới GỐC)
const GROUP = { head: [], torso: [], hips: [], foot: [], hand: { Left: [], Right: [] }, other: [] };
for (let j = 0; j < oLod.names.length; j++) {
  const b = baseName(oLod.names[j]);
  if (underJ(j, 'LeftHand')) GROUP.hand.Left.push(j);
  else if (underJ(j, 'RightHand')) GROUP.hand.Right.push(j);
  else if (underJ(j, 'Head') || underJ(j, 'neck')) GROUP.head.push(j);
  else if (underJ(j, 'LeftFoot') || underJ(j, 'RightFoot')) GROUP.foot.push(j);
  else if (b === 'Hips') GROUP.hips.push(j);
  else if (/^Spine/.test(b) || /UpLeg$/.test(b) || /Leg$/.test(b)) GROUP.torso.push(j);
  else GROUP.other.push(oLod.names[j]);
}
for (const g of ['head', 'torso', 'hips', 'foot']) if (!GROUP[g].length) die(`nhóm khớp ${g} rỗng — quy ước tên khớp của rig này không khớp`);
const handOf = (i) => (GROUP.hand.Left.includes(i) ? 'Left' : GROUP.hand.Right.includes(i) ? 'Right' : null);

/** tập đỉnh gắn ≥ minW vào một nhóm khớp (lấy từ lưới `sk`; khớp xạ theo TÊN sang bộ xương lod). full = toàn bộ, sub = lấy mẫu đều tất định. */
function buildSet(sk, memberTest, minW, maxV, allow = null) {
  const { P, JA, WA, N } = sk.mesh, cls = new Uint8Array(sk.names.length);
  const jIdxOf = new Map(oLod.names.map((n, i) => [n, i]));          // tên khớp → chỉ số KHỚP (nhóm khớp lưu chỉ số khớp)
  sk.names.forEach((nm, k) => { const i = jIdxOf.get(nm); if (i == null) die(`lưới đo có khớp không nằm trong bộ xương lod: ${nm}`); cls[k] = memberTest(i) ? 1 : 0; });
  const map = sk.names.map((nm) => { const n = oLod.nameIdx.get(nm); if (n == null) die(`khớp ${nm} không có node trong lod`); return n; });   // khớp lưới → chỉ số NODE của lod (để da)
  const all = [];
  for (let i = 0; i < N; i++) { let w = 0; for (let q = 0; q < 4; q++) if (WA[i * 4 + q] > 0 && cls[JA[i * 4 + q]]) w += WA[i * 4 + q]; if (w >= minW && (!allow || allow.has(i))) all.push(i); }
  const pick = (idx) => pickVerts(sk, idx, map);
  const st = Math.max(1, Math.ceil(all.length / maxV));
  return { full: pick(all), sub: pick(all.filter((_, i) => i % st === 0)), count: all.length, idx: all };
}
/** dựng dữ liệu da cho một danh sách đỉnh của lưới `sk`: 4 ảnh hưởng (node = chỉ số NODE của lod, trọng số, toạ độ trong khung khớp = IBM·p) */
function pickVerts(sk, idx, map) {
  const { P, JA, WA } = sk.mesh, n = idx.length, node = new Int32Array(n * 4).fill(-1), w = new Float64Array(n * 4), lp = new Float64Array(n * 12); let wOff = 0;
  idx.forEach((i, k) => {
    const px = P[i * 3], py = P[i * 3 + 1], pz = P[i * 3 + 2], m = sk.ibm; let ws = 0;
    for (let q = 0; q < 4; q++) {
      const wq = WA[i * 4 + q]; if (!(wq > 0)) continue;
      const j = JA[i * 4 + q];
      lp[k * 12 + q * 3] = m[j * 16] * px + m[j * 16 + 4] * py + m[j * 16 + 8] * pz + m[j * 16 + 12];
      lp[k * 12 + q * 3 + 1] = m[j * 16 + 1] * px + m[j * 16 + 5] * py + m[j * 16 + 9] * pz + m[j * 16 + 13];
      lp[k * 12 + q * 3 + 2] = m[j * 16 + 2] * px + m[j * 16 + 6] * py + m[j * 16 + 10] * pz + m[j * 16 + 14];
      node[k * 4 + q] = map[j]; w[k * 4 + q] = wq; ws += wq;
    }
    wOff = Math.max(wOff, Math.abs(ws - 1));
  });
  return { n, node, w, lp, out: new Float64Array(n * 3), wOff };
}
/** da: out[3k..] = Σ w·(pos + R·(s·IBM·p)) — đúng cách game gắn lưới gần vào xương lod theo tên với IBM của chính lưới gần */
function skin(src, W) {
  const { n, node, w, lp, out } = src;
  for (let k = 0; k < n; k++) {
    let x = 0, y = 0, z = 0;
    for (let q = 0; q < 4; q++) {
      const wq = w[k * 4 + q]; if (!(wq > 0)) continue;
      const d = node[k * 4 + q], p = W.pos[d], qq = W.q[d], sc = W.s[d];
      const vx = lp[k * 12 + q * 3] * sc, vy = lp[k * 12 + q * 3 + 1] * sc, vz = lp[k * 12 + q * 3 + 2] * sc;
      const qx = qq[0], qy = qq[1], qz = qq[2], qw = qq[3];
      const ix = qw * vx + qy * vz - qz * vy, iy = qw * vy + qz * vx - qx * vz, iz = qw * vz + qx * vy - qy * vx, iw = -qx * vx - qy * vy - qz * vz;
      x += wq * (p[0] + ix * qw + iw * -qx + iy * -qz - iz * -qy);
      y += wq * (p[1] + iy * qw + iw * -qy + iz * -qx - ix * -qz);
      z += wq * (p[2] + iz * qw + iw * -qz + ix * -qy - iy * -qx);
    }
    out[k * 3] = x; out[k * 3 + 1] = y; out[k * 3 + 2] = z;
  }
  return out;
}
function minDistPP(A, B) {
  let m = Infinity;
  for (let i = 0; i < A.length; i += 3) {
    const ax = A[i], ay = A[i + 1], az = A[i + 2];
    for (let j = 0; j < B.length; j += 3) { const dx = ax - B[j], dy = ay - B[j + 1], dz = az - B[j + 2], d = dx * dx + dy * dy + dz * dz; if (d < m) m = d; }
  }
  return Math.sqrt(m);
}
function minDistSegP(a, b, P) {
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], A = ux * ux + uy * uy + uz * uz;
  let m = Infinity;
  for (let j = 0; j < P.length; j += 3) {
    const px = P[j] - a[0], py = P[j + 1] - a[1], pz = P[j + 2] - a[2];
    let s = A > 0 ? (px * ux + py * uy + pz * uz) / A : 0; s = s < 0 ? 0 : s > 1 ? 1 : s;
    const dx = px - s * ux, dy = py - s * uy, dz = pz - s * uz, d = dx * dx + dy * dy + dz * dz; if (d < m) m = d;
  }
  return Math.sqrt(m);
}
const minY = (P) => { let m = Infinity; for (let j = 1; j < P.length; j += 3) if (P[j] < m) m = P[j]; return m; };
const SET = {
  head: buildSet(oNear, (i) => GROUP.head.includes(i), 0.6, 2500), torso: buildSet(oNear, (i) => GROUP.torso.includes(i), 0.8, 2500),
  hips: buildSet(oNear, (i) => GROUP.hips.includes(i), 0.5, 900), foot: buildSet(oNear, (i) => GROUP.foot.includes(i), 0.5, 700), hand: {},
};
// TRỤC + CHIỀU DÀI BÀN TAY (tư thế gắn da).
//  · rig CÓ xương ngón (có khớp <side>Hand_End = đầu ngón giữa): chóp tay = chính khớp đó (đo theo lưới sẽ sai — tập «đỉnh gắn ≥ 50 % vào Hand»
//    của những rig này lẫn cả vật thể gắn vào xương tay: hero_f đo ra «bàn tay dài 29,6 cm»);
//  · rig KHÔNG có xương ngón (đặc tả): trục = cổ tay → đỉnh XA nhất của bàn tay, chiều dài bàn tay = chiều cao lớn nhất theo trục, chóp = 0,85 ×.
// Tập đỉnh bàn tay dùng để đo = đỉnh gắn ≥ 50 % vào Hand VÀ cách đoạn cổ tay → chóp ≤ HAND_RADIUS (loại đồ gắn vào tay ở xa).
const HAND_RADIUS = 0.07;
const W0r = poseAt0(oLod), HAND = {};
tick('xong nhóm khớp + tập đỉnh (trừ bàn tay)');
for (const s of SIDES) {
  const H = NODE[s + 'Hand'], wr = W0r.pos[H], endJ = oLod.nameIdx.get(s + 'Hand_End') ?? null;
  const raw = buildSet(oNear, (i) => handOf(i) === s, 0.5, 1e9), hp = skin(raw.full, W0r);
  let axisW, tipLen, source;
  if (endJ != null) { const tipW = W0r.pos[endJ]; axisW = vnorm(vsub(tipW, wr)); tipLen = vdist(tipW, wr); source = `khớp ${s}Hand_End`; }
  else {
    let far = 0, best = -1;
    for (let k = 0; k < hp.length; k += 3) { const d = Math.hypot(hp[k] - wr[0], hp[k + 1] - wr[1], hp[k + 2] - wr[2]); if (d > best) { best = d; far = k; } }
    axisW = vnorm([hp[far] - wr[0], hp[far + 1] - wr[1], hp[far + 2] - wr[2]]);
    let len = 0; for (let k = 0; k < hp.length; k += 3) len = Math.max(len, vdot([hp[k] - wr[0], hp[k + 1] - wr[1], hp[k + 2] - wr[2]], axisW));
    tipLen = 0.85 * len; source = 'lưới (đỉnh xa nhất của bàn tay, ≥ 50 % vào Hand)';
  }
  const tip = vadd(wr, vscl(axisW, tipLen)), allow = new Set(); let spread = 0;
  for (let k = 0, i = 0; k < hp.length; k += 3, i++) { const p = [hp[k], hp[k + 1], hp[k + 2]], d = segDist(p, p, wr, tip)[2]; if (d <= HAND_RADIUS) { allow.add(raw.idx[i]); spread = Math.max(spread, d); } }
  SET.hand[s] = buildSet(oNear, (i) => handOf(i) === s, 0.5, 420, allow);
  HAND[s] = { axisLocal: qrot(qconj(W0r.q[H]), axisW), len: tipLen, spread, localYdot: vdot(qrot(W0r.q[H], [0, 1, 0]), axisW), source, rawCount: raw.count, allow };
}
const tipOf = (W, s) => vadd(W.pos[NODE[s + 'Hand']], vscl(qrot(W.q[NODE[s + 'Hand']], HAND[s].axisLocal), HAND[s].len));
report.groups = { head: GROUP.head, torso: GROUP.torso, hips: GROUP.hips, foot: GROUP.foot, other: GROUP.other,
  verts: Object.fromEntries(['head', 'torso', 'hips', 'foot'].map((g) => [g, [SET[g].count, SET[g].sub.n]]).concat(SIDES.map((s) => ['hand' + s, [SET.hand[s].count, SET.hand[s].sub.n]]))),
  weightSumOff: Math.max(...['head', 'torso', 'hips', 'foot'].map((g) => SET[g].full.wOff), SET.hand.Left.full.wOff, SET.hand.Right.full.wOff) };
say(`nhóm khớp: đầu [${GROUP.head.map((j) => oLod.names[j]).join(' ')}] · thân [${GROUP.torso.map((j) => oLod.names[j]).join(' ')}] · hông [${GROUP.hips.map((j) => oLod.names[j]).join(' ')}] · chân [${GROUP.foot.map((j) => oLod.names[j]).join(' ')}] · ngoài nhóm [${GROUP.other.join(' ')}]`);
say(`đỉnh lưới gốc (${oNear === oLod ? 'lod' : 'gần'}): đầu ${SET.head.count}, thân ${SET.torso.count}, hông ${SET.hips.count}, chân ${SET.foot.count}, bàn tay trái ${SET.hand.Left.count} / phải ${SET.hand.Right.count} (lấy mẫu ≤ 2500/900/700/420 khi đo) · tổng trọng số lệch 1 tối đa ${report.groups.weightSumOff.toExponential(1)}`);
report.hand = Object.fromEntries(SIDES.map((s) => [s, { lenCm: r2(HAND[s].len * 100), spreadCm: r2(HAND[s].spread * 100), localYdot: +HAND[s].localYdot.toFixed(4), axisLocal: HAND[s].axisLocal.map((x) => +x.toFixed(4)), source: HAND[s].source, rawHandVerts: HAND[s].rawCount }]));
say('bàn tay (đo trên rig gốc ở tư thế gắn da): ' + SIDES.map((s) => `${VN[s]} cổ tay → chóp ${(HAND[s].len * 100).toFixed(1)} cm theo ${HAND[s].source}, trục lệch +Y cục bộ của Hand ${deg(Math.acos(clamp(HAND[s].localYdot, -1, 1)))}°, đỉnh bàn tay xa nhất cách đoạn ${(HAND[s].spread * 100).toFixed(1)} cm (${HAND[s].rawCount} đỉnh gắn ≥ 50 % vào Hand, giữ ${SET.hand[s].count} trong bán kính ${HAND_RADIUS * 100} cm)`).join(' · '));
const HANDR = Math.max(...SIDES.map((s) => HAND[s].spread)) + 0.03;   // đỉnh bàn tay không thể cách đoạn quá bán kính này (+3 cm dự phòng khi ngón gập)

// ------------------------------------------------------------------ A1) đo tiếp xúc
const flagsOf = (m, footMinY) => ({
  T1: Math.min(m.dHeadSeg, m.dHeadMesh ?? Infinity) < THR.t1,
  T2: m.dOtherSeg < THR.t2seg || (m.dOtherMesh ?? Infinity) < THR.t2mesh,
  T3: Math.min(m.dTorsoSeg, m.dTorsoMesh ?? Infinity) < THR.t3 && m.foreY > -0.5,
  T3h: m.dWristHips < THR.hips && m.upperHor > 0.5,
  T4: Math.min(m.wristY, m.handMinY) < footMinY + THR.ground,
});
function detectClip(clip) {
  const U = clip.U, rows = [];
  for (let i = 0; i < U.length; i++) {
    const t = U[i], W = worldAt(oLod, localAt(oLod, clip, t));
    const headP = skin(SET.head.sub, W), torsoP = skin(SET.torso.sub, W), hipsP = skin(SET.hips.sub, W), footP = skin(SET.foot.sub, W);
    const row = { t, footMinY: minY(footP), side: {} };
    for (const s of SIDES) {
      const A = NODE[s + 'Arm'], F = NODE[s + 'ForeArm'], H = NODE[s + 'Hand'], S = W.pos[A], E = W.pos[F], Wr = W.pos[H], tip = tipOf(W, s);
      const fd = vnorm(vsub(Wr, E)), ud = vnorm(vsub(E, S));
      row.side[s] = { dHeadSeg: minDistSegP(Wr, tip, headP), dTorsoSeg: minDistSegP(Wr, tip, torsoP), dWristHips: minDistSegP(Wr, Wr, hipsP),
        foreY: fd[1], upperHor: Math.hypot(ud[0], ud[2]), wristY: Wr[1], handMinY: Wr[1], S, E, W: Wr, tip, foreDir: fd, elbow0: Math.acos(clamp(vdot(ud, fd), -1, 1)) };
    }
    row.side.Left.dOtherSeg = row.side.Right.dOtherSeg = segDist(row.side.Left.W, row.side.Left.tip, row.side.Right.W, row.side.Right.tip)[2];
    if (SIDES.some((s) => row.side[s].dHeadSeg < THR.t1 + HANDR || row.side[s].dTorsoSeg < THR.t3 + HANDR || row.side[s].dOtherSeg < THR.t2seg + 2 * HANDR)) {
      const headF = skin(SET.head.full, W), torsoF = skin(SET.torso.full, W), hp = { Left: skin(SET.hand.Left.sub, W), Right: skin(SET.hand.Right.sub, W) };
      for (const s of SIDES) { const m = row.side[s]; m.dHeadMesh = minDistPP(hp[s], headF); m.dTorsoMesh = minDistPP(hp[s], torsoF); m.dOtherMesh = minDistPP(hp[s], hp[OTHER[s]]); m.handMinY = minY(hp[s]); }
    }
    for (const s of SIDES) row.side[s].flags = flagsOf(row.side[s], row.footMinY);
    rows.push(row);
  }
  return rows;
}
const intervalsOf = (fl) => { const out = []; let st = -1; for (let i = 0; i <= fl.length; i++) { const on = i < fl.length && fl[i]; if (on && st < 0) st = i; if (!on && st >= 0) { out.push([st, i - 1]); st = -1; } } return out; };
const mergeGap = (iv, gap) => { const o = []; for (const x of iv) { const l = o[o.length - 1]; if (l && x[0] - l[1] - 1 <= gap) l[1] = x[1]; else o.push([x[0], x[1]]); } return o; };
const inRanges = (t, R) => !!R && R.some(([a, b]) => t >= a - 1e-4 && t <= b + 1e-4);

let overrides = {};
if (fs.existsSync(OVR_FILE)) { overrides = JSON.parse(fs.readFileSync(OVR_FILE, 'utf8')); report.overridesFile = rel(OVR_FILE); }
report.overridesApplied = [];
report.detect = {};
const DET = {};
{
  // bộ nhớ đệm kết quả ĐO THÔ (chỉ số đo, không cờ): cùng rig + cùng ngưỡng + cùng phiên bản luật đo + cùng số khoá mới dùng lại (--use-cache)
  const t0 = Date.now(); let nk = 0;
  const CACHE = path.join(WORK, 'det-cache.json'), DET_SIG = md5buf(Buffer.from(`${RIG}|${JSON.stringify(THR)}|gap${GAP}|${HAND.Left.len.toFixed(6)}|${HAND.Right.len.toFixed(6)}|${SET.head.count},${SET.torso.count},${SET.hips.count},${SET.foot.count},${SET.hand.Left.count},${SET.hand.Right.count}|det-v1`));
  let cached = null;
  if (has('--use-cache') && fs.existsSync(CACHE)) { try { const c = JSON.parse(fs.readFileSync(CACHE, 'utf8')); if (c.sig === DET_SIG) cached = new Map(c.clips.map((x) => [x.key, x])); else say('(bộ nhớ đệm đo không khớp chữ ký → đo lại)'); } catch (e) { say('(bộ nhớ đệm đo hỏng → đo lại: ' + String(e.message).slice(0, 80) + ')'); } }
  const store = [];
  for (const clip of clips) {
    const U = clip.U; nk += U.length;
    const cc = cached?.get(clip.key);
    let rows;
    if (cc && cc.U.length === U.length && cc.U.every((x, i) => x === U[i])) rows = cc.rows.map((r) => ({ t: r.t, footMinY: r.footMinY, side: Object.fromEntries(SIDES.map((s) => [s, { ...r.side[s] }])) }));
    else { tick('đo clip ' + clip.key + ' (' + U.length + ' khoá)'); rows = detectClip(clip); }
    for (const r of rows) for (const s of SIDES) r.side[s].flags = flagsOf(r.side[s], r.footMinY);
    if (!cached) store.push({ key: clip.key, U: Array.from(U), rows: rows.map((r) => ({ t: r.t, footMinY: r.footMinY, side: Object.fromEntries(SIDES.map((s) => { const m = { ...r.side[s] }; delete m.flags; return [s, m]; })) })) });
    const d = { clip, U, rows, iv: {}, auto: {} };
    for (const s of SIDES) {
      const auto = rows.map((r) => TYP.some((ty) => r.side[s].flags[ty]));
      d.auto[s] = auto.slice();
      let fl = auto.slice();
      const act = overrides[clip.key]?.[s] || overrides[clip.name]?.[s] || overrides[clip.key]?.[VN[s]] || overrides[clip.name]?.[VN[s]] || null;
      if (act) {
        if (act.set) fl = U.map((t) => inRanges(t, act.set));
        for (let i = 0; i < U.length; i++) { if (inRanges(U[i], act.remove)) fl[i] = false; if (inRanges(U[i], act.add)) fl[i] = true; }
        const changed = fl.reduce((a, x, i) => a + (x !== auto[i] ? 1 : 0), 0);
        report.overridesApplied.push({ clip: clip.key, side: s, set: act.set ?? null, add: act.add ?? null, remove: act.remove ?? null, note: act.note ?? '', keysChanged: changed });
        for (let i = 0; i < U.length; i++) if (fl[i] !== auto[i]) { const f = rows[i].side[s].flags; if (fl[i]) f.OV = true; else for (const ty of TYP) delete f[ty]; }
      }
      d.iv[s] = mergeGap(intervalsOf(fl), GAP);
    }
    DET[clip.key] = d;
  }
  if (!cached) { fs.mkdirSync(WORK, { recursive: true }); fs.writeFileSync(CACHE, JSON.stringify({ sig: DET_SIG, made: new Date().toISOString(), clips: store })); }
  say(`\nA1: ${clips.length} clip, ${nk} khoá gộp (thời điểm khoá của 6 kênh quay tay) — ${cached ? 'đọc từ bộ nhớ đệm đo thô (--use-cache)' : 'đo mới'} · ${((Date.now() - t0) / 1000).toFixed(1)} s`);
}

// bảng A1
say('\n=== A1) TIẾP XÚC — rig gốc + clip gốc. [a–b] = khoá thứ a→b của dãy khoá gộp. T1 đầu/mặt · T2 hai tay · T3 thân/đùi · T3h chống hông · T4 chạm đất · OV = đè tay');
const fmtIv = (U, iv) => iv.map(([a, b]) => (a === b ? `[${a}]` : `[${a}–${b}]`) + ` ${f3(U[a])}${a === b ? '' : '–' + f3(U[b])}s`).join(' ');
{
  const none = [];
  const minLine = (d, s) => { const m = {}; for (const k of ['dHeadSeg', 'dHeadMesh', 'dTorsoSeg', 'dTorsoMesh', 'dOtherSeg', 'dOtherMesh', 'dWristHips']) m[k] = Math.min(...d.rows.map((r) => r.side[s][k] ?? Infinity)); return `đầu ${cm(m.dHeadSeg)}/${cm(m.dHeadMesh)} · thân ${cm(m.dTorsoSeg)}/${cm(m.dTorsoMesh)} · tay kia ${cm(m.dOtherSeg)}/${cm(m.dOtherMesh)} · cổ tay→hông ${cm(m.dWristHips)}`; };
  for (const [key, d] of Object.entries(DET)) {
    let any = false;
    report.detect[key] = report.detect[key] || { src: d.clip.src, name: d.clip.name, duration: +d.clip.duration.toFixed(4), keys: d.U.length, side: {} };
    for (const s of SIDES) {
      const iv = d.iv[s]; if (!iv.length) continue;
      any = true;
      const typesOn = (a, b) => [...new Set(d.rows.slice(a, b + 1).flatMap((r) => Object.keys(r.side[s].flags).filter((ty) => r.side[s].flags[ty])))];
      const types = [...new Set(iv.flatMap(([a, b]) => typesOn(a, b)))];
      const mins = {};
      for (const k of ['dHeadSeg', 'dHeadMesh', 'dOtherSeg', 'dOtherMesh', 'dTorsoSeg', 'dTorsoMesh', 'dWristHips']) mins[k] = Math.min(...iv.flatMap(([a, b]) => d.rows.slice(a, b + 1).map((r) => r.side[s][k] ?? Infinity)));
      const nKeys = iv.reduce((x, [a, b]) => x + b - a + 1, 0);
      say(`${key.padEnd(15)} ${VN[s]} ${String(d.U.length).padStart(3)}k ${nKeys.toString().padStart(3)} khoá · ${fmtIv(d.U, iv)}\n      loại ${types.join('+')} · min cách: đầu đoạn ${cm(mins.dHeadSeg)} / lưới ${cm(mins.dHeadMesh)} cm · tay kia đoạn ${cm(mins.dOtherSeg)} / lưới ${cm(mins.dOtherMesh)} cm · thân đoạn ${cm(mins.dTorsoSeg)} / lưới ${cm(mins.dTorsoMesh)} cm · cổ tay→đỉnh hông ${cm(mins.dWristHips)} cm`);
      report.detect[key].side[s] = { intervals: iv.map(([a, b]) => ({ a, b, ta: +d.U[a].toFixed(4), tb: +d.U[b].toFixed(4), types: typesOn(a, b) })), minCm: Object.fromEntries(Object.entries(mins).map(([k, v]) => [k, r2(v * 100)])), autoIntervals: mergeGap(intervalsOf(d.auto[s]), GAP) };
    }
    if (!any) { none.push(key); say(`${key.padEnd(15)} (không tiếp xúc) · trái: ${minLine(d, 'Left')} cm · phải: ${minLine(d, 'Right')} cm`); }
    else for (const s of SIDES) if (!d.iv[s].length) say(`${key.padEnd(15)} ${VN[s]} (không tiếp xúc) · ${minLine(d, s)} cm`);
    report.detect[key].minCm = Object.fromEntries(SIDES.map((s) => [s, Object.fromEntries(['dHeadSeg', 'dHeadMesh', 'dTorsoSeg', 'dTorsoMesh', 'dOtherSeg', 'dOtherMesh', 'dWristHips'].map((k) => [k, r2(Math.min(...d.rows.map((r) => r.side[s][k] ?? Infinity)) * 100)]))]));
  }
  say(`\nclip KHÔNG có tiếp xúc (${none.length}/${clips.length}): ${none.join(', ') || '(không)'}`);
  report.detectNone = none;
  report.detectCount = Object.values(DET).reduce((a, d) => a + SIDES.reduce((x, s) => x + (d.iv[s].length ? 1 : 0), 0), 0);
  say(`tổng: ${Object.values(DET).filter((d) => SIDES.some((s) => d.iv[s].length)).length} clip có tiếp xúc · ${report.detectCount} cặp (clip × bàn tay)${report.overridesApplied.length ? ` · đã đè tay ${report.overridesApplied.length} cặp (clip × bàn tay)` : ''}`);
}
// detect.json cho công cụ ảnh A1
{
  fs.mkdirSync(WORK, { recursive: true });
  const dv = { rig: RIG, thrCm: report.thrCm, hand: report.hand, overridesApplied: report.overridesApplied, clips: Object.values(DET).map((d) => ({ key: d.clip.key, src: d.clip.src, name: d.clip.name, duration: +d.clip.duration.toFixed(4), U: Array.from(d.U).map((x) => +x.toFixed(4)),
    footMinY: d.rows.map((r) => +r.footMinY.toFixed(4)), side: Object.fromEntries(SIDES.map((s) => [s, { intervals: d.iv[s], flags: d.rows.map((r) => TYP.filter((ty) => r.side[s].flags[ty])),
      pts: d.rows.map((r) => [r.side[s].S, r.side[s].E, r.side[s].W, r.side[s].tip].map((p) => p.map((x) => +x.toFixed(4)))) }])) })) };
  fs.writeFileSync(path.join(WORK, 'detect.json'), JSON.stringify(dv));
}
saveLog();
if (DETECT_ONLY) { console.log('\nDETECT_OK ' + JSON.stringify({ rig: RIG, contact: report.detectCount })); process.exit(0); }

// ------------------------------------------------------------------ A2) ứng viên kéo tay + k
if (!hasF(ARMS, '.lod')) die(`thiếu ứng viên kéo tay ${rel(path.join(ARMS, RIG + '.lod.glb'))} — chạy scripts/char-arms.mjs trước`);
const aLod = await loadSk(path.join(ARMS, RIG + '.lod.glb'));
if (aLod.nodes.map((n) => n.getName()).join('|') !== oLod.nodes.map((n) => n.getName()).join('|') || aLod.npar.join(',') !== oLod.npar.join(',')) die('thứ tự node / cây cha-con của ứng viên khác gốc');
let K;
{
  const moved = SIDES.flatMap((s) => ['ForeArm', 'Hand'].map((b) => NI(s + b)));
  for (let i = 0; i < oLod.nodes.length; i++) {
    if (qAngle(oLod.rest[i].q, aLod.rest[i].q) > 1e-6 || Math.abs(oLod.rest[i].s[0] - aLod.rest[i].s[0]) > 1e-6) die(`ứng viên đổi quay / tỉ lệ nghỉ của node ${oLod.nodes[i].getName()}`);
    if (!moved.includes(i) && vdist(oLod.rest[i].t, aLod.rest[i].t) > 1e-6) die(`ứng viên đổi tịnh tiến nghỉ của node ${oLod.nodes[i].getName()} (ngoài chuỗi tay)`);
  }
  report.candidateRestDev = Math.max(...oLod.nodes.map((_, i) => qAngle(oLod.rest[i].q, aLod.rest[i].q)));   // làm tròn số máy khi ghi lại (≤ 1e-6)
  const ks = moved.map((i) => vlen(aLod.rest[i].t) / vlen(oLod.rest[i].t));
  if (Math.max(...ks) - Math.min(...ks) > 1e-5) die(`k của ứng viên không đều: ${ks.join(', ')}`);
  K = ks.reduce((x, y) => x + y, 0) / ks.length;
}
report.k = K; report.arms = ARMS; report.out = OUT;
for (const s of SIDES) {
  const A = NODE[s + 'Arm'], F = NODE[s + 'ForeArm'], H = NODE[s + 'Hand'];
  report['len' + s] = { upper0: r2(vlen(oLod.rest[F].t) * W0r.s[A] * 100), fore0: r2(vlen(oLod.rest[H].t) * W0r.s[F] * 100), upperNew: r2(vlen(aLod.rest[F].t) * W0r.s[A] * 100), foreNew: r2(vlen(aLod.rest[H].t) * W0r.s[F] * 100) };
}
say(`\nA2: k = ${K.toFixed(6)} (đọc từ ${rel(ARMS)}) · cánh tay trên ${report.lenLeft.upper0} → ${report.lenLeft.upperNew} cm · cẳng tay ${report.lenLeft.fore0} → ${report.lenLeft.foreNew} cm (trái)`);
report.rampMode = RAMP_MODE; report.rampKeys = RAMP; report.rampRange = [RAMP_MIN, RAMP_MAX]; report.wristLimitDeg = WRIST_LIM * 180 / Math.PI;

// trọng số theo thời gian (một hàm w(t) chung cho cả 3 kênh của một bàn tay)
function buildWeight(U, iv, clip, s) {
  const chanT = Object.fromEntries(BONES.map((b) => [b, Array.from(clip.channels.find((c) => c.nodeName === s + b && c.path === 'rotation').times)]));
  const core = iv.map(([a, b]) => [U[a], U[b]]);
  const span = (te, dir) => {
    let R = 0;
    for (const b of BONES) {
      const T = chanT[b]; let cnt = 0;
      if (dir < 0) { for (let i = T.length - 1; i >= 0; i--) { if (T[i] >= te - 1e-9) continue; cnt++; R = Math.max(R, te - T[i]); if (cnt >= RAMP) break; } }
      else { for (let i = 0; i < T.length; i++) { if (T[i] <= te + 1e-9) continue; cnt++; R = Math.max(R, T[i] - te); if (cnt >= RAMP) break; } }
    }
    return clamp(R, RAMP_MIN, RAMP_MAX);
  };
  const ramps = core.map(([ta, tb]) => ({ before: span(ta, -1), after: span(tb, +1) }));
  const atRaw = (t) => {
    let w = 0;
    core.forEach(([ta, tb], i) => { if (t >= ta - 1e-12 && t <= tb + 1e-12) w = 1; else if (t < ta) w = Math.max(w, 1 - (ta - t) / ramps[i].before); else w = Math.max(w, 1 - (t - tb) / ramps[i].after); });
    return clamp(w, 0, 1);
  };
  // VÙNG có w > 0 là KHOẢNG THỜI GIAN liên tục [ta − dốc trước, tb + dốc sau] của từng khoảng tiếp xúc, gộp lại khi chồng nhau.
  // w là hàm liên tục: nó chỉ đúng bằng 0 tại hai đầu khoảng (không phải tại khoá gộp cuối cùng). Đầu khoảng là chỗ đặt MỌ NEO.
  const at = atRaw;
  const act = Array.from(U).filter((t) => at(t) > 1e-12);
  const regions = [];
  core.forEach(([ta, tb], i) => { const lo = ta - ramps[i].before, hi = tb + ramps[i].after; const l = regions[regions.length - 1]; if (l && lo <= l[1] + 1e-9) l[1] = Math.max(l[1], hi); else regions.push([lo, hi]); });
  return { core, ramps, at, act, chanT, regions };
}
const PLAN = {};
for (const [key, d] of Object.entries(DET)) {
  const w = Object.fromEntries(SIDES.map((s) => [s, buildWeight(d.U, d.iv[s], d.clip, s)]));
  PLAN[key] = { key, src: d.clip.src, clip: d.clip, U: d.U, w, hasWork: SIDES.some((s) => w[s].act.length > 0) };
}
const workClips = Object.values(PLAN).filter((p) => p.hasWork);
say(`clip có việc IK: ${workClips.length}/${Object.keys(PLAN).length} — ` + workClips.map((p) => `${p.key}(${SIDES.filter((s) => p.w[s].act.length).map((s) => VN[s] + ' ' + p.w[s].act.length + 'k dốc ' + p.w[s].ramps.map((r) => `${r.before.toFixed(2)}/${r.after.toFixed(2)}`).join('/')).join(' · ')})`).join(' · '));

// ------------------------------------------------------------------ A5) T5 «NÉ VÁY» — đo bàn tay chui vào khối thân / váy / đùi / đầu
// Khối thân = TAM GIÁC của lưới lod GỐC có đủ 3 đỉnh thuộc thân; đỉnh thuộc thân khi gắn ≥ 60 % vào Head/neck, hoặc ≥ 80 % vào
// Spine/Hips/UpLeg/Leg, hoặc ≥ 50 % vào Hips/UpLeg/Leg, hoặc ≥ 80 % vào đầu + thân (cùng ngưỡng với A1). Thân không đổi khi kéo tay.
// Mỗi đỉnh thuộc một PHẦN: 0 đầu-cổ · 1 thân dưới (Spine) · 2 thân trên (Spine1/2) · 3 hông + váy (Hips) · 4/5 đùi T/P · 6/7 cẳng chân T/P.
// MỘT điểm bàn tay p được tính Ở TRONG bằng cách bắn 8 tia nằm trong mặt phẳng VUÔNG GÓC với trục của phần thân gần p (đầu / thân / hông /
// đùi / cẳng chân — nên đúng ở mọi tư thế: đứng, ngồi, cúi), mỗi tia đếm số lần cắt tam giác thân: số LẺ = ở trong; ≥ 5 / 8 phiếu là ở trong.
// Điểm cách bề mặt > T5.far chắc ở ngoài (không bắn tia).
// ĐỘ SÂU của bàn tay = khoảng cách LỚN NHẤT từ một điểm ở trong tới LỐI RA xa nhất theo hướng đẩy (tia cuối cùng) — không phải khoảng cách
// tới bề mặt gần nhất (bàn tay ở trong váy nhưng sát đùi chỉ cách đùi 1 cm vẫn là trong váy 8 cm). Hướng đẩy: bán kính ngang từ trục đứng qua
// tâm hông (đặc tả); chỗ xuyên là đầu / thân trên thì dùng pháp tuyến ra ngoài tại điểm gần nhất.
// (Đã bỏ hai phép trước: «bán kính ngang từ trục hông» sai ở tư thế ngồi / cúi tới 46 cm; «đỉnh gần nhất + pháp tuyến» sai khi đỉnh gần nhất
// cách xa 7–23 cm — kết luận «trong 21 cm» cho bàn tay cách thân 23 cm.)
// Một khung chỉ tính là XUYÊN MỚI khi độ sâu của bản đang xét vượt độ sâu của chính RIG GỐC tại khung đó (> 0,5 cm) — bàn tay áp bụng / tóc
// ở bản gốc cũng «chạm» bề mặt: đó là tiếp xúc có chủ ý, không phải lỗi.
const D5 = Math.PI / 180;
const T5 = { reserve: 0.025, reserveContact: 0.005, on: 0.005, off: 0.002, act: 0.003, eps: 1e-6, exCap: 0.10, refMargin: 0.02, filtMax: 0.015, foldMax: 178 * D5, foldMin: 20 * D5, hz: 60, dil: 6, gap: 12, far: 0.12, cell: 0.04, rayLen: 0.5, clear: 0.008, iter: 10, maxPts: 96, votes: 6, maxEdge: 0.12,
  // bản g (27/11 16:xx): tiêu chí ỔN ĐỊNH + MỞ RỘNG vùng né ở khung mép / dốc (chỉ cho T5 — cổng (2) vẫn đo bằng phép thường):
  jit: 0.004, margin: 0.003, iterMax: 200, rawCap: 0.18 };
const JIT5 = [[T5.jit, 0, 0], [-T5.jit, 0, 0], [0, T5.jit, 0], [0, -T5.jit, 0], [0, 0, T5.jit], [0, 0, -T5.jit]];   // 6 hướng dịch điểm để thử độ ổn định
const PH3 = [0, -1 / 120, 1 / 120];                                                                                 // 3 pha cách 8,3 ms (như cách lấy mẫu của cổng (2))
let STRICT = false;                                                                                                  // true = handDepth dùng tiêu chí ổn định (chỉ bật trong vòng lưới T5)
const T5CLIPS = flag('--depth-clips', '').split(',').filter(Boolean);            // chỉ để soi (--depth-only): giới hạn lưới ở vài clip
if (T5CLIPS.length && !has('--depth-only') && !flag('--debug-t', '') && !flag('--debug-grid', '') && !flag('--debug-bodydiff', '') && !flag('--debug-votes', '') && !flag('--debug-depth', '') && !has('--debug-bake') && !flag('--debug-sign', '')) die('--depth-clips chỉ đi kèm --depth-only, --debug-t, --debug-bake hoặc --debug-sign');
const NO_T5 = has('--no-t5');
// ĐỘ ĐẨY: bản gốc KHÔNG xuyên ở khung đó → bàn tay phải thoát hết ra ngoài + 2,5 cm dự phòng (đặc tả). Bản gốc CÓ CHỦ Ý ấn tay vào
// (đầu / tóc / đùi / vạt áo: độ sâu gốc > 0,5 cm) → đưa về độ sâu gốc − 2 cm (dải cách để phép đo nhấp nháy vài cm giữa hai khung vẫn
// không vượt mốc) + 0,5 cm; nếu độ sâu gốc < 2 cm thì coi như không xuyên (thoát hẳn + 2,5 cm).
// --t5-full: tắt quy tắc trên — đẩy tay ra ngoài cả ở khung bản gốc đã xuyên (đổi cả diện mạo gốc).
const T5FULL = has('--t5-full');
const baseDepth = (dO) => (!T5FULL && dO > T5.on ? dO : 0);
const pushFor = (dC, dO, cost = 0) => { const b = T5FULL ? 0 : Math.max(0, baseDepth(dO) - T5.refMargin); return b > 0 ? Math.max(0, dC - b) + T5.reserveContact : Math.min(cost, dC + 0.03) + T5.reserve; };
report.t5params = { reserveCm: T5.reserve * 100, onCm: T5.on * 100, offCm: T5.off * 100, foldMaxDeg: 178, foldMinDeg: 20, gridHz: T5.hz, dilateFrames: T5.dil, farCm: T5.far * 100, cellCm: T5.cell * 100, rays: 8, votesNeeded: T5.votes, smoothFrames: 5, clearCm: T5.clear * 100, enabled: !NO_T5,
  method: 'trong / ngoài: 8 tia vuông góc trục phần thân gần nhất, ≥ 6 phiếu lẻ; độ sâu = khoảng cách bề mặt gần nhất của điểm tay ở trong sâu nhất; khung xuyên mới = độ sâu > 0,5 cm VÀ vượt rig gốc > 0,5 cm (cổng (2) đo bằng phép thường, 3 mẫu cách 8,3 ms)', origDepthAsReference: !T5FULL, handPtsPerSide: T5.maxPts,
  avoidCriterion: 'T5 (chỉ tiêu chí né, không đổi cách đo của cổng): (A) tay tự nhiên đo trên thân của chính rig kéo dài; (B) điểm tay 4–5/8 tia lẻ mà lật thành «trong» khi dịch ± 4 mm = tính là ở trong; (C) khung mép / dốc của vùng né đo ở 3 pha (t, t ± 8,3 ms), còn sâu hơn đích > 3 mm → mở rộng vùng né', jitterCm: T5.jit * 100, rampMarginCm: T5.margin * 100, rampGrow: true };
if (!hasF(ARMS, '')) die('ứng viên không có lưới gần — không đo được độ sâu xuyên (T5)');
const aNear = await loadSk(path.join(ARMS, RIG + '.glb'));
const SETC = { hand: Object.fromEntries(SIDES.map((s) => [s, buildSet(aNear, (i) => handOf(i) === s, 0.5, T5.maxPts, HAND[s].allow)])) };
const SETO = { hand: Object.fromEntries(SIDES.map((s) => [s, buildSet(oNear, (i) => handOf(i) === s, 0.5, T5.maxPts, HAND[s].allow)])) };
// tập đo «CỎNG TAY → BÀN TAY» cho cổng VÙNG TIẾP XÚC (chỉ thị phiên chính 08:55): đỉnh gắn ≥ 50 % vào ForeArm / Hand / ngón, cách đoạn
// cẳng tay → chóp tay ≤ 7,5 cm lúc nghỉ (loại đồ gắn vào tay ở xa) — cùng một mẫu đỉnh cho rig gốc và rig kéo dài
const SETF = { hand: {} };
for (const s of SIDES) {
  const member = (j) => underJ(j, s + 'ForeArm'), raw = buildSet(oNear, member, 0.5, 1e9), hp = skin(raw.full, W0r), Fj = NODE[s + 'ForeArm'], Hj = NODE[s + 'Hand'];
  const a = W0r.pos[Fj], b = W0r.pos[Hj], tip = vadd(b, vscl(qrot(W0r.q[Hj], HAND[s].axisLocal), HAND[s].len)), allow = new Set();
  for (let k = 0, i = 0; k < hp.length; k += 3, i++) { const p = [hp[k], hp[k + 1], hp[k + 2]], d = Math.min(segDist(p, p, a, b)[2], segDist(p, p, b, tip)[2]); if (d <= 0.075) allow.add(raw.idx[i]); }
  SETF.hand[s] = { cand: buildSet(aNear, member, 0.5, 200, allow), orig: buildSet(oNear, member, 0.5, 200, allow), count: allow.size };
}
const FOREARM_PTS = Object.fromEntries(SIDES.map((s) => [s, [SETF.hand[s].count, SETF.hand[s].cand.sub.n]]));
const JB = (b) => { const nm = oLod.names.find((n) => baseName(n) === b); return nm ? oLod.nameIdx.get(nm) : -1; };
const PARTNAME = ['đầu-cổ', 'thân dưới', 'thân trên', 'hông-váy', 'đùi trái', 'đùi phải', 'cẳng trái', 'cẳng phải'];
const BODY = (() => {
  const { JA, WA, N, prim } = oLod.mesh;
  if (!prim.getIndices()) die('lưới lod gốc không có chỉ số tam giác — không đo được xuyên (T5)');
  // toạ độ ĐỈNH ở tư thế nghỉ THẾ GIỚI (gắn da ở tư thế nghỉ) — lưới nằm trong hệ toạ độ khác với hệ thế giới của bộ xương
  const map = oLod.names.map((nm) => oLod.nameIdx.get(nm)), PW = skin(pickVerts(oLod, Array.from({ length: N }, (_, i) => i), map), W0r);
  const JP = (b) => { const i = JB(b); return i >= 0 ? W0r.pos[i] : null; };
  const seg = (px, py, pz, a, b) => (a && b ? segDist([px, py, pz], [px, py, pz], a, b)[2] : Infinity);
  const armJ = Object.fromEntries(SIDES.map((s) => [s, oLod.names.map((_, j) => j).filter((j) => underJ(j, s + 'Arm'))]));     // Arm + mọi con (cẳng tay, bàn tay, ngón)
  const foreJ = oLod.names.map((_, j) => j).filter((j) => underJ(j, 'LeftForeArm') || underJ(j, 'RightForeArm'));
  const chain = Object.fromEntries(SIDES.map((s) => [s, ['Arm', 'ForeArm', 'Hand'].map((b) => JP(s + b)).filter(Boolean)]));
  const armDist = (px, py, pz, s) => { const C = chain[s]; let d = C.length ? Math.hypot(px - C[0][0], py - C[0][1], pz - C[0][2]) : Infinity; for (let i = 0; i + 1 < C.length; i++) d = Math.min(d, seg(px, py, pz, C[i], C[i + 1])); return d; };
  const spineY = oLod.names.filter((n) => /^Spine/.test(baseName(n))).map((n) => W0r.pos[oLod.nameIdx.get(n)][1]);
  const ySpineTop = spineY.length ? Math.max(...spineY) : 1, yHips = JP('Hips') ? JP('Hips')[1] : 0, yNeck = W0r.pos[NODE.neck][1];
  const yOf = (b) => { const p = JP(b); return p ? p[1] : 0; };
  // Thành viên của khối thân KHÔNG theo trọng số khớp thân: NPC này thân + váy gắn chủ yếu vào HAI VAI + CÁNH TAY TRÊN (ví dụ một đỉnh váy:
  // LeftShoulder 0,36 + RightShoulder 0,36 + RightArm 0,21 + LeftArm 0,07) nên nếu đếm theo «gắn ≥ 80 % vào Spine/Hips/UpLeg/Leg» thì thân
  // gần như biến mất. Ở đây: loại da bàn tay / ngón, bàn chân, cẳng tay, da cánh tay (gắn ≥ 50 % vào nhánh tay VÀ cách xương tay < 6,5 cm lúc
  // nghỉ); phần còn lại là thân, chia PHẦN theo vị trí nghỉ so với xương.
  const isB = new Uint8Array(N), loc = new Int32Array(N).fill(-1), idx = [], part = [], rej = { hand: 0, foot: 0, forearm: 0, arm: 0 };
  for (let i = 0; i < N; i++) {
    let wH = 0, wF = 0, wFore = 0, wHead = 0; const wA = { Left: 0, Right: 0 };
    for (let q = 0; q < 4; q++) { const wq = WA[i * 4 + q]; if (!(wq > 0)) continue; const j = JA[i * 4 + q]; if (GROUP.head.includes(j)) wHead += wq; if (handOf(j)) wH += wq; if (GROUP.foot.includes(j)) wF += wq; if (foreJ.includes(j)) wFore += wq; for (const s of SIDES) if (armJ[s].includes(j)) wA[s] += wq; }
    const px = PW[i * 3], py = PW[i * 3 + 1], pz = PW[i * 3 + 2];
    if (wH >= 0.5) { rej.hand++; continue; }
    if (wF >= 0.5) { rej.foot++; continue; }
    if (wFore > 0.15) { rej.forearm++; continue; }
    if (wA.Left >= 0.5 && armDist(px, py, pz, 'Left') < 0.065) { rej.arm++; continue; }
    if (wA.Right >= 0.5 && armDist(px, py, pz, 'Right') < 0.065) { rej.arm++; continue; }
    let bp;
    if (wHead >= 0.6 || py > yNeck + 0.02) bp = 0;
    else {
      const dTL = seg(px, py, pz, JP('LeftUpLeg'), JP('LeftLeg')), dTR = seg(px, py, pz, JP('RightUpLeg'), JP('RightLeg')), dSL = seg(px, py, pz, JP('LeftLeg'), JP('LeftFoot')), dSR = seg(px, py, pz, JP('RightLeg'), JP('RightFoot'));
      if (dTL < 0.085 && py < yOf('LeftUpLeg') + 0.03) bp = 4; else if (dTR < 0.085 && py < yOf('RightUpLeg') + 0.03) bp = 5;
      else if (dSL < 0.07 && py < yOf('LeftLeg') + 0.03) bp = 6; else if (dSR < 0.07 && py < yOf('RightLeg') + 0.03) bp = 7;
      else if (py > ySpineTop - 0.04) bp = 2; else if (py > yHips + 0.06) bp = 1; else bp = 3;
    }
    isB[i] = 1; loc[i] = idx.length; idx.push(i); part.push(bp);
  }
  // tam giác thân: đủ 3 đỉnh thuộc thân; bỏ tam giác có cạnh > T5.maxEdge (lưới LOD thưa để lại tam giác dài bắc qua hở — sẽ chặn tia giả)
  const I = prim.getIndices().getArray(), tri = []; let longT = 0, maxEdge = 0;
  const edge = (u, v) => Math.hypot(PW[u * 3] - PW[v * 3], PW[u * 3 + 1] - PW[v * 3 + 1], PW[u * 3 + 2] - PW[v * 3 + 2]);
  for (let i = 0; i + 2 < I.length; i += 3) {
    const a = I[i], b = I[i + 1], c = I[i + 2]; if (!(isB[a] && isB[b] && isB[c])) continue;
    const e = Math.max(edge(a, b), edge(b, c), edge(c, a)); maxEdge = Math.max(maxEdge, e);
    if (e > T5.maxEdge) longT++;                        // chỉ ĐẾM tam giác dài (váy xòe có tam giác mảnh 30–80 cm) — KHÔNG bỏ:
    tri.push(loc[a], loc[b], loc[c]);                   // bỏ đi thì lưới thân thủng lỗ → tia «trong / ngoài» lọt qua lỗ → độ sâu nhấp nháy (đã lỗi: npc_nu 722 / hero_f 1372 tam giác bị bỏ)
  }
  if (tri.length < 300) die(`lưới lod gốc chỉ có ${tri.length / 3} tam giác khối thân — không đo được xuyên (T5)`);
  const cnt = [0, 0, 0, 0, 0, 0, 0, 0]; for (const x of part) cnt[x]++;
  const src = pickVerts(oLod, idx, map), dn = new Int32Array(idx.length);
  idx.forEach((i, k) => { let bj = -1, bw = 0; for (let q = 0; q < 4; q++) { const wq = WA[i * 4 + q]; if (wq > bw) { bw = wq; bj = JA[i * 4 + q]; } } dn[k] = bj; });   // khớp chi phối của mỗi đỉnh thân (để soi)
  const T = Int32Array.from(tri), tp = new Uint8Array(T.length / 3);
  for (let t = 0; t < T.length; t += 3) { const pa = part[T[t]], pb = part[T[t + 1]], pc = part[T[t + 2]]; tp[t / 3] = pa === pb || pa === pc ? pa : pb === pc ? pb : pa; }
  return { src, part: Uint8Array.from(part), tri: T, tpart: tp, cnt, maxEdge, rej, longT, dn };
})();
report.t5body = { verts: BODY.src.n, tris: BODY.tri.length / 3, maxEdgeCm: r2(BODY.maxEdge * 100), parts: Object.fromEntries(PARTNAME.map((n, i) => [n, BODY.cnt[i]])), handPts: Object.fromEntries(SIDES.map((s) => [s, [SETC.hand[s].count, SETC.hand[s].sub.n]])), rejected: BODY.rej, longTris: BODY.longT, forearmHandPts: FOREARM_PTS };
// trục của từng phần thân tại một tư thế (đi từ khớp cha tới khớp con theo dây chuyền xương — không phụ thuộc quy ước trục cục bộ)
const J = { Hips: JB('Hips'), Spine: JB('Spine'), SpineTop: JB('Spine2') >= 0 ? JB('Spine2') : JB('Spine1') >= 0 ? JB('Spine1') : JB('Spine'), neck: NODE.neck, Head: NODE.Head, LU: JB('LeftUpLeg'), LL: JB('LeftLeg'), LF: JB('LeftFoot'), RU: JB('RightUpLeg'), RL: JB('RightLeg'), RF: JB('RightFoot') };
const AX = new Float64Array(24);
function bodyAxes(W) {
  const up = (ia, ib) => (ia >= 0 && ib >= 0 ? vnorm(vsub(W.pos[ib], W.pos[ia])) : [0, 1, 0]);
  const st = up(J.Spine, J.SpineTop);
  const A = [up(J.neck, J.Head), st, st, up(J.Hips, J.Spine), up(J.LU, J.LL), up(J.RU, J.RL), up(J.LL, J.LF), up(J.RL, J.RF)];
  for (let i = 0; i < 8; i++) AX.set(A[i], i * 3);
}
const triAxis = (t) => AX.subarray(BODY.tpart[t] * 3, BODY.tpart[t] * 3 + 3);

// lưới đều trên TAM GIÁC thân (mỗi tam giác ghi vào mọi ô mà hộp bao nó chạm), dựng lại mỗi khung
const GRID = { nx: 0, ny: 0, nz: 0, ox: 0, oy: 0, oz: 0, cap: 0, icap: 0, start: new Int32Array(2), cur: new Int32Array(1), items: new Int32Array(1), rng: new Int32Array(0) };
function bodyGrid(W0) {
  const P = skin(BODY.src, W0), T = BODY.tri, nt = T.length / 3, c = T5.cell, pad = T5.far + c;
  let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
  for (let i = 0; i < P.length; i += 3) { const x = P[i], y = P[i + 1], z = P[i + 2]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z; }
  const nx = Math.max(1, Math.ceil((x1 - x0 + 2 * pad) / c)), ny = Math.max(1, Math.ceil((y1 - y0 + 2 * pad) / c)), nz = Math.max(1, Math.ceil((z1 - z0 + 2 * pad) / c)), nc = nx * ny * nz;
  const ox = x0 - pad, oy = y0 - pad, oz = z0 - pad;
  if (GRID.cap < nc) { GRID.cap = nc; GRID.start = new Int32Array(nc + 1); GRID.cur = new Int32Array(nc); }
  if (GRID.rng.length < nt * 6) GRID.rng = new Int32Array(nt * 6);
  const st = GRID.start, cur = GRID.cur, rng = GRID.rng;
  st.fill(0, 0, nc + 1);
  let total = 0;
  for (let t = 0; t < nt; t++) {
    const a = T[t * 3], b = T[t * 3 + 1], d = T[t * 3 + 2];
    let mnx = P[a * 3], mny = P[a * 3 + 1], mnz = P[a * 3 + 2], mxx = mnx, mxy = mny, mxz = mnz;
    for (const v of [b, d]) { const x = P[v * 3], y = P[v * 3 + 1], z = P[v * 3 + 2]; if (x < mnx) mnx = x; if (x > mxx) mxx = x; if (y < mny) mny = y; if (y > mxy) mxy = y; if (z < mnz) mnz = z; if (z > mxz) mxz = z; }
    const i0 = clamp(Math.floor((mnx - ox) / c), 0, nx - 1), i1 = clamp(Math.floor((mxx - ox) / c), 0, nx - 1), j0 = clamp(Math.floor((mny - oy) / c), 0, ny - 1), j1 = clamp(Math.floor((mxy - oy) / c), 0, ny - 1), k0 = clamp(Math.floor((mnz - oz) / c), 0, nz - 1), k1 = clamp(Math.floor((mxz - oz) / c), 0, nz - 1);
    rng[t * 6] = i0; rng[t * 6 + 1] = i1; rng[t * 6 + 2] = j0; rng[t * 6 + 3] = j1; rng[t * 6 + 4] = k0; rng[t * 6 + 5] = k1;
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) for (let k = k0; k <= k1; k++) { st[(i * ny + j) * nz + k + 1]++; total++; }
  }
  if (GRID.icap < total) { GRID.icap = Math.ceil(total * 1.3) + 64; GRID.items = new Int32Array(GRID.icap); }
  for (let q = 0; q < nc; q++) st[q + 1] += st[q];
  cur.set(st.subarray(0, nc));
  const it = GRID.items;
  for (let t = 0; t < nt; t++) for (let i = rng[t * 6]; i <= rng[t * 6 + 1]; i++) for (let j = rng[t * 6 + 2]; j <= rng[t * 6 + 3]; j++) for (let k = rng[t * 6 + 4]; k <= rng[t * 6 + 5]; k++) it[cur[(i * ny + j) * nz + k]++] = t;
  GRID.nx = nx; GRID.ny = ny; GRID.nz = nz; GRID.ox = ox; GRID.oy = oy; GRID.oz = oz;
}
// điểm gần nhất trên tam giác t (Ericson); chỉ ghi điểm vào CPS khi gần hơn `best` → trả về bình phương khoảng cách, không gần hơn → −1
const CPS = new Float64Array(3);
function closestTri(px, py, pz, P, t, best) {
  const B = BODY.tri, a = B[t * 3], b = B[t * 3 + 1], c = B[t * 3 + 2];
  const ax = P[a * 3], ay = P[a * 3 + 1], az = P[a * 3 + 2], bx = P[b * 3], by = P[b * 3 + 1], bz = P[b * 3 + 2], cx = P[c * 3], cy = P[c * 3 + 1], cz = P[c * 3 + 2];
  const abx = bx - ax, aby = by - ay, abz = bz - az, acx = cx - ax, acy = cy - ay, acz = cz - az, apx = px - ax, apy = py - ay, apz = pz - az;
  const d1 = abx * apx + aby * apy + abz * apz, d2 = acx * apx + acy * apy + acz * apz;
  let qx, qy, qz;
  if (d1 <= 0 && d2 <= 0) { qx = ax; qy = ay; qz = az; }
  else {
    const bpx = px - bx, bpy = py - by, bpz = pz - bz, d3 = abx * bpx + aby * bpy + abz * bpz, d4 = acx * bpx + acy * bpy + acz * bpz;
    if (d3 >= 0 && d4 <= d3) { qx = bx; qy = by; qz = bz; }
    else {
      const vc = d1 * d4 - d3 * d2;
      if (vc <= 0 && d1 >= 0 && d3 <= 0) { const v = d1 / (d1 - d3); qx = ax + v * abx; qy = ay + v * aby; qz = az + v * abz; }
      else {
        const cpx = px - cx, cpy = py - cy, cpz = pz - cz, d5 = abx * cpx + aby * cpy + abz * cpz, d6 = acx * cpx + acy * cpy + acz * cpz;
        if (d6 >= 0 && d5 <= d6) { qx = cx; qy = cy; qz = cz; }
        else {
          const vb = d5 * d2 - d1 * d6;
          if (vb <= 0 && d2 >= 0 && d6 <= 0) { const w = d2 / (d2 - d6); qx = ax + w * acx; qy = ay + w * acy; qz = az + w * acz; }
          else {
            const va = d3 * d6 - d5 * d4;
            if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { const w = (d4 - d3) / ((d4 - d3) + (d5 - d6)); qx = bx + w * (cx - bx); qy = by + w * (cy - by); qz = bz + w * (cz - bz); }
            else { const dn = 1 / (va + vb + vc), v = vb * dn, w = vc * dn; qx = ax + abx * v + acx * w; qy = ay + aby * v + acy * w; qz = az + abz * v + acz * w; }
          }
        }
      }
    }
  }
  const dx = px - qx, dy = py - qy, dz = pz - qz, dd = dx * dx + dy * dy + dz * dz;
  if (!(dd < best)) return -1;
  CPS[0] = qx; CPS[1] = qy; CPS[2] = qz; return dd;
}
// tam giác thân gần một điểm trong bán kính T5.far (vành ô mở dần; dừng khi mọi ô chưa xét đều xa hơn kết quả) → { d2, t }
const NRES = { d2: 0, t: -1, cx: 0, cy: 0, cz: 0 };
function nearestSurf(px, py, pz) {
  const { nx, ny, nz, ox, oy, oz, start, items } = GRID, P = BODY.src.out, c = T5.cell;
  const i0 = clamp(Math.floor((px - ox) / c), 0, nx - 1), j0 = clamp(Math.floor((py - oy) / c), 0, ny - 1), k0 = clamp(Math.floor((pz - oz) / c), 0, nz - 1);
  let best = T5.far * T5.far, bt = -1, bx = 0, by = 0, bz = 0;
  for (let r = 0; r < 64; r++) {
    if (r > 0 && (r * c) * (r * c) > best) break;
    if (r > 1 && i0 - r < 0 && i0 + r >= nx && j0 - r < 0 && j0 + r >= ny && k0 - r < 0 && k0 + r >= nz) break;
    const ih = Math.max(0, i0 - r), jh = Math.max(0, j0 - r), kh = Math.max(0, k0 - r);
    for (let i = ih; i <= Math.min(nx - 1, i0 + r); i++) for (let j = jh; j <= Math.min(ny - 1, j0 + r); j++) for (let k = kh; k <= Math.min(nz - 1, k0 + r); k++) {
      if (r > 0 && i !== ih && i !== i0 + r && j !== jh && j !== j0 + r && k !== kh && k !== k0 + r) continue;
      const ci = (i * ny + j) * nz + k;
      for (let q = start[ci]; q < start[ci + 1]; q++) { const t = items[q], dd = closestTri(px, py, pz, P, t, best); if (dd >= 0) { best = dd; bt = t; bx = CPS[0]; by = CPS[1]; bz = CPS[2]; } }
    }
  }
  NRES.d2 = best; NRES.t = bt; NRES.cx = bx; NRES.cy = by; NRES.cz = bz; return NRES;
}
// tia (Möller–Trumbore, hai mặt) → t ≥ 0 nếu cắt, không → −1
function rayTri(ox, oy, oz, dx, dy, dz, P, t) {
  const B = BODY.tri, a = B[t * 3], b = B[t * 3 + 1], c = B[t * 3 + 2];
  const ax = P[a * 3], ay = P[a * 3 + 1], az = P[a * 3 + 2], e1x = P[b * 3] - ax, e1y = P[b * 3 + 1] - ay, e1z = P[b * 3 + 2] - az, e2x = P[c * 3] - ax, e2y = P[c * 3 + 1] - ay, e2z = P[c * 3 + 2] - az;
  const px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x, det = e1x * px + e1y * py + e1z * pz;
  if (det > -1e-12 && det < 1e-12) return -1;
  const inv = 1 / det, tx = ox - ax, ty = oy - ay, tz = oz - az, u = (tx * px + ty * py + tz * pz) * inv;
  if (u < 0 || u > 1) return -1;
  const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x, v = (dx * qx + dy * qy + dz * qz) * inv;
  if (v < 0 || u + v > 1) return -1;
  const tt = (e2x * qx + e2y * qy + e2z * qz) * inv;
  return tt > 1e-6 ? tt : -1;
}
// bắn tia qua lưới tam giác (Amanatides–Woo) → { hits, last }: số lần cắt và t xa nhất trong chiều dài len
const RRES = { hits: 0, last: -1 };
function castRay(px, py, pz, dx, dy, dz, len) {
  const { nx, ny, nz, ox, oy, oz, start, items } = GRID, P = BODY.src.out, c = T5.cell;
  const x = (px - ox) / c, y = (py - oy) / c, z = (pz - oz) / c;
  let i = clamp(Math.floor(x), 0, nx - 1), j = clamp(Math.floor(y), 0, ny - 1), k = clamp(Math.floor(z), 0, nz - 1);
  const sx = dx > 0 ? 1 : -1, sy = dy > 0 ? 1 : -1, sz = dz > 0 ? 1 : -1, adx = Math.abs(dx), ady = Math.abs(dy), adz = Math.abs(dz);
  const tdx = adx > 1e-12 ? c / adx : Infinity, tdy = ady > 1e-12 ? c / ady : Infinity, tdz = adz > 1e-12 ? c / adz : Infinity;
  let tmx = adx > 1e-12 ? (dx > 0 ? i + 1 - x : x - i) * tdx : Infinity, tmy = ady > 1e-12 ? (dy > 0 ? j + 1 - y : y - j) * tdy : Infinity, tmz = adz > 1e-12 ? (dz > 0 ? k + 1 - z : z - k) * tdz : Infinity;
  let hits = 0, last = -1;
  for (let it = 0; it < 400; it++) {
    const ci = (i * ny + j) * nz + k;
    for (let q = start[ci]; q < start[ci + 1]; q++) { const tt = rayTri(px, py, pz, dx, dy, dz, P, items[q]); if (tt >= 0 && tt <= len) { hits++; if (tt > last) last = tt; } }
    if (tmx <= tmy && tmx <= tmz) { if (tmx > len) break; i += sx; tmx += tdx; }
    else if (tmy <= tmz) { if (tmy > len) break; j += sy; tmy += tdy; }
    else { if (tmz > len) break; k += sz; tmz += tdz; }
    if (i < 0 || i >= nx || j < 0 || j >= ny || k < 0 || k >= nz) break;
  }
  RRES.hits = hits; RRES.last = last; return RRES;
}
const RAYCS = Array.from({ length: 8 }, (_, k) => [Math.cos((2 * k + 1) * Math.PI / 8), Math.sin((2 * k + 1) * Math.PI / 8)]);
const INLIST = [];
/** p có ở trong khối thân không: 8 tia trong mặt phẳng vuông góc trục `axis` → ≥ T5.votes phiếu lẻ */
function insideP(px, py, pz, axis) {
  const ax = axis[0], ay = axis[1], az = axis[2];
  let ux, uy, uz;
  if (Math.abs(ay) < 0.9) { ux = az; uy = 0; uz = -ax; } else { ux = 0; uy = -az; uz = ay; }
  const l = Math.hypot(ux, uy, uz) || 1; ux /= l; uy /= l; uz /= l;
  const vx = ay * uz - az * uy, vy = az * ux - ax * uz, vz = ax * uy - ay * ux;
  let odd = 0, even = 0;
  for (const [ct, st] of RAYCS) { castRay(px, py, pz, ct * ux + st * vx, ct * uy + st * vy, ct * uz + st * vz, T5.rayLen); if (RRES.hits & 1) { if (++odd >= T5.votes) return true; } else if (++even > 8 - T5.votes) return false; }
  return odd >= T5.votes;
}
/** số phiếu LẺ của 8 tia (cùng cách bắn như insideP), dừng sớm: đạt `hi` phiếu lẻ → trả ngay; đủ phiếu chẵn để không còn tới được `lo` → trả số lẻ
 *  hiện có (< lo). votesP(p, ax, T5.votes − 2, T5.votes) → ≥ 6 = trong (như phép thường) · ≤ 3 = ngoài chắc · 4–5 = «sát ngưỡng». */
function votesP(px, py, pz, axis, lo, hi) {
  const ax = axis[0], ay = axis[1], az = axis[2];
  let ux, uy, uz;
  if (Math.abs(ay) < 0.9) { ux = az; uy = 0; uz = -ax; } else { ux = 0; uy = -az; uz = ay; }
  const l = Math.hypot(ux, uy, uz) || 1; ux /= l; uy /= l; uz /= l;
  const vx = ay * uz - az * uy, vy = az * ux - ax * uz, vz = ax * uy - ay * ux;
  let odd = 0, even = 0;
  for (const [ct, st] of RAYCS) { castRay(px, py, pz, ct * ux + st * vx, ct * uy + st * vy, ct * uz + st * vz, T5.rayLen); if (RRES.hits & 1) { if (++odd >= hi) return odd; } else if (++even > 8 - lo) return odd; }
  return odd;
}
const radial = (w, h) => { const x = w[0] - h[0], z = w[2] - h[2], l = Math.hypot(x, z); return l > 0.02 ? [x / l, 0, z / l] : null; };
const ND5 = [], NX5 = [], NY5 = [], NZ5 = [], PT5 = [];
/** độ sâu (m) của một đám điểm bàn tay HP (đã gắn da). Mỗi điểm ở trong (so tia) kèm khoảng cách bề mặt gần nhất + pháp tuyến ra ngoài
 *  (từ điểm tới điểm bề mặt gần nhất). ỨNG VIÊN hướng đẩy = bán kính ngang từ trục hông tới cổ tay `d` (đặc tả) + pháp tuyến tại điểm gần
 *  nhất của những điểm sâu nhất. ĐỘ SÂU = khoảng cách bề mặt gần nhất của điểm ở trong sâu nhất (xem trong hàm). depth = 0 khi cả bàn tay ở ngoài.
 *  → { depth, inside, minNd (khoảng cách bề mặt gần nhất của bàn tay), rule, part, dir, worst, cost (ước lượng đẩy theo hướng đã chọn), unst }
 *  strict = true → TIÊU CHÍ ỔN ĐỊNH (chỉ cho T5): điểm có 4–5 / 8 tia lẻ («sát ngưỡng») mà lật thành «trong» (≥ 6) khi dịch điểm ± T5.jit theo 6
 *  hướng được tính là Ở TRONG (unst = số điểm như vậy). Lý do: phép tia lật kết quả khi tư thế lệch < 1 mm (hero_f `idle7` t = 2,085: bản
 *  nướng lượng tử hoá lệch 0,3 mm đọc 0 ↔ 2,3 cm) — T5 phải giữ bàn tay ra xa chỗ ấy; cổng (2) vẫn đo bằng phép thường (strict = false). */
function handDepth(HP, d, detail = null, strict = false) {
  INLIST.length = 0; ND5.length = 0; NX5.length = 0; NY5.length = 0; NZ5.length = 0; PT5.length = 0;
  let minNd = Infinity, nUnst = 0;
  for (let k = 0; k < HP.length; k += 3) {
    const px = HP[k], py = HP[k + 1], pz = HP[k + 2], r = nearestSurf(px, py, pz), nd = Math.sqrt(r.d2);
    if (nd < minNd) minNd = nd;
    if (r.t < 0) continue;
    const ax = triAxis(r.t);
    let ins;
    if (strict) {
      const od = votesP(px, py, pz, ax, T5.votes - 2, T5.votes);
      ins = od >= T5.votes;
      if (od >= T5.votes - 2 && od < T5.votes) for (const [jx, jy, jz] of JIT5) if (votesP(px + jx, py + jy, pz + jz, ax, 1, T5.votes) >= T5.votes) { ins = true; nUnst++; break; }
    } else ins = insideP(px, py, pz, ax);
    if (!ins) continue;
    const cx = r.cx - px, cy = r.cy - py, cz = r.cz - pz, l = Math.hypot(cx, cy, cz) || 1;
    INLIST.push(k); ND5.push(nd); NX5.push(cx / l); NY5.push(cy / l); NZ5.push(cz / l); PT5.push(BODY.tpart[r.t]);
    if (detail) detail.push({ k: k / 3, nd, part: BODY.tpart[r.t], tri: r.t });
  }
  if (!INLIST.length) return { depth: 0, inside: 0, minNd, rule: '-', part: -1, dir: d, worst: -1, cost: 0, unst: 0 };
  // độ sâu = khoảng cách bề mặt gần nhất của điểm ở trong SÂU NHẤT (= đẩy ít nhất để đưa điểm ấy ra ngoài); ước lượng đẩy của một hướng:
  // điểm p cần đẩy ≈ nd_p / cos(góc giữa hướng đẩy và pháp tuyến lối ra của p) (cos < 0,35 coi như 0,35).
  // HƯỚNG ĐẨY (đặc tả + chốt để ổn định theo thời gian): BÁN KÍNH ngang từ trục hông tới cổ tay khi chỗ xuyên là váy / hông / đùi / cẳng chân;
  // chỉ khi chỗ xuyên là ĐẦU / THÂN TRÊN mới lấy pháp tuyến (ứng viên có ước lượng nhỏ nhất). Trước đây chọn «ứng viên rẻ nhất» mỗi khung
  // → hướng đảo dấu giữa hai khung kề (npc_ba `bow`: +x rồi −x) → làm mượt vectơ triệt tiêu, đẩy rơi từ 9 cm xuống 2,5 cm.
  const order = ND5.map((_, i) => i).sort((a, b) => ND5[b] - ND5[a]);
  const cand = [];
  if (d) cand.push({ d, rule: 'bán kính', part: PT5[order[0]] });
  for (const i of order) { if (cand.length >= 4) break; const n = [NX5[i], NY5[i], NZ5[i]]; if (cand.some((c) => vdot(c.d, n) > 0.985)) continue; cand.push({ d: n, rule: 'pháp tuyến', part: PT5[i] }); }
  if (!cand.length) cand.push({ d: [NX5[order[0]], NY5[order[0]], NZ5[order[0]]], rule: 'pháp tuyến', part: PT5[order[0]] });
  const res = [];
  for (const c of cand) {
    let cost = 0, worst = -1;
    for (let q = 0; q < INLIST.length; q++) { const cst = ND5[q] / Math.max(0.35, vdot(c.d, [NX5[q], NY5[q], NZ5[q]])); if (cst > cost) { cost = cst; worst = q; } }
    res.push({ cost, dir: c.d, rule: c.rule, part: c.part, worst });
  }
  res.sort((a, b) => a.cost - b.cost);
  const deepPart = PT5[order[0]], radialRes = res.find((c) => c.rule === 'bán kính');
  const best = deepPart !== 0 && deepPart !== 2 && radialRes ? radialRes : res[0];
  return { depth: ND5[order[0]], inside: INLIST.length, minNd, rule: best.rule, part: best.part, dir: best.dir, worst: INLIST[best.worst] / 3, cost: best.cost, unst: nUnst };
}
/** Đo một khung (phải gọi skin thân trước): độ sâu bàn tay của rig GỐC (dO) · rig kéo dài tự nhiên (dS) · tư thế đang xét (dC) */
/** dựng khối thân ở tư thế thế giới W (rig gốc HOẶC rig kéo dài đều được — khớp thân / vai / cánh tay trên có TRS nghỉ như gốc) rồi đo bàn
 *  tay của rig đó. Thân + váy của NPC này chịu trọng số vai + cánh tay trên nên bề mặt DI THEO khi cánh tay quay → phải đo trên đúng tư thế đang xét. */
function bodyAt(W) { skin(BODY.src, W); bodyGrid(W); bodyAxes(W); }
function handAt(W, src, s, hips, detail = null) { const H = NODE[s + 'Hand']; return handDepth(skin(src.hand[s].sub, W), radial(W.pos[H], hips), detail); }
const K5 = [1, 2, 3, 4, 3, 2, 1];
/** LƯỚI 60 Hz: tư thế SAU IK tiếp xúc (chưa T5) → độ sâu từng khung → active (có hysteresis) → giãn ±T5.dil khung → làm mượt (tam giác 1-2-3-4-3-2-1,
   dốc ≈ 6 khung ≈ 100 ms — đặc tả nói «trung bình trượt 5 khung»: kernel 5 khung cho dốc chỉ 2 khung nên dùng 7)
   → vectơ đẩy push(t) = trượt của a·r̂·(sâu + dự phòng) và w5(t) = trượt của a. refine: giải lại T5 ở từng khung đang bật,
   chỗ tay vẫn còn trong / chưa đủ hở thì cộng thêm vào vectơ đẩy rồi làm mượt lại (tới T5.iter vòng). */
function buildT5(refine) {
  const T0 = Date.now(); let frames = 0, iterTot = 0, exMax = 0, exN = 0, unresTot = 0, grewTot = 0, pushMaxTot = 0, rawMaxTot = 0;
  for (const p of Object.values(PLAN).filter((x) => !T5CLIPS.length || T5CLIPS.includes(x.clip.name))) {
    const dur = p.clip.duration, n = Math.floor(dur * T5.hz + 1e-6) + 1; frames += n;
    p.t5 = {}; p.act = {};
    const rows = new Array(n);
    for (let k = 0; k < n; k++) {
      const t = Math.min(k / T5.hz, dur), W0 = worldAt(oLod, localAt(oLod, p.clip, t)), WS = worldAt(aLod, localAt(aLod, p.clip, t)), hips = W0.pos[NODE.Hips], row = {};
      const r1 = { Left: ik1(p, 'Left', t), Right: ik1(p, 'Right', t) };
      let W1 = WS;                                                   // tư thế sau IK tiếp xúc (cả hai tay)
      if (r1.Left.w > 1e-12 || r1.Right.w > 1e-12) { const loc = localAt(aLod, p.clip, t); for (const s of SIDES) for (const b of BONES) loc.Q[NODE[s + b]] = r1[s].q[b]; W1 = worldAt(aLod, loc); }
      bodyAt(W0); for (const s of SIDES) row[s] = { dO: handAt(W0, SETO, s, hips).depth };
      // (A, bản g) tay tự nhiên của rig KÉO DÀI phải đo trên khối thân của CHÍNH rig kéo dài ở đúng tư thế này — trước đây ở khung không có
      // tiếp xúc (W1 === WS) lưới đo trên khối thân của rig GỐC vừa dựng ở dòng trên: bề mặt lệch tới 1 cm, độ sâu lệch tới 3,7 cm
      // (hero_f `walk2` t = 3,85: lưới đọc 0 cm, đúng ra 1,73 cm) trong khi cổng (2) đo bản xuất ra trên thân của chính nó.
      bodyAt(WS);
      for (const s of SIDES) { const n5 = handAt(WS, SETC, s, hips); row[s].dS = n5.depth; row[s].clrS = n5.minNd; }   // clrS = khoảng cách bề mặt gần nhất của bàn tay rig kéo dài tự nhiên (để chọn thời điểm chụp ảnh tay buông)
      if (W1 !== WS) bodyAt(W1);
      for (const s of SIDES) { const c = handAt(W1, SETC, s, hips); Object.assign(row[s], { dC: c.depth, rule: c.rule, part: c.part, dir: c.dir || [0, 0, 1], inC: c.inside, cost: c.cost || 0 }); }
      rows[k] = row;
    }
    for (const s of SIDES) {
      const g = { n, t: new Float64Array(n), dO: new Float64Array(n), dOr: new Float64Array(n), dS: new Float64Array(n), dC: new Float64Array(n), w1: new Float64Array(n), a: new Uint8Array(n), raw: new Float64Array(n * 3), push: new Float64Array(n * 3), w5: new Float64Array(n), ex: new Float64Array(n), res: new Float64Array(n), clrS: new Float64Array(n), rules: new Uint8Array(n), iters: 0, ok: new Uint8Array(n).fill(1), unres: 0 };
      // MỐC GỐC THAM CHIẾU dOr = max độ sâu rig gốc trong cửa sổ ±2 khung (67 ms). Lý do: phép «trong / ngoài» không ổn định ở một số tư thế
      // (npc_ba `bow` trái: cổ tay gốc ĐÚNG cùng vị trí ở hai khung kề nhau mà đo 4,92 cm rồi 0,09 cm — tay nằm trong váy sát đùi / khe vải);
      // nếu lấy mốc theo từng khung thì T5 giật giữa hai đích trái ngược. Cùng một mốc dùng cho kích hoạt, đích né và cổng (2).
      // (Độ sâu trên lưới dùng số ĐO THÔ từng khung — KHÔNG lọc dìm nhiễu: theo chỉ thị phiên chính 13:55, bộ lọc dìm nhiễu theo thời gian
      //  chỉ áp cho PHÉP ĐO của cổng (2), không áp cho vectơ đẩy của T5. Vectơ đẩy vẫn làm mượt bằng tam giác 1-2-3-4-3-2-1 như trước.)
      const mO = (k) => rows[k][s].dO, mC = (k) => rows[k][s].dC;
      for (let k = 0; k < n; k++) { const t = Math.min(k / T5.hz, dur), row = rows[k][s]; g.t[k] = t; g.dO[k] = mO(k); g.dC[k] = mC(k); g.dS[k] = row.dS; g.clrS[k] = row.clrS; g.w1[k] = p.w[s].at(t); g.rules[k] = row.part + 1; }
      for (let k = 0; k < n; k++) { let m = 0; for (let j = Math.max(0, k - 2); j <= Math.min(n - 1, k + 2); j++) m = Math.max(m, g.dO[j]); g.dOr[k] = m; }
      let on = false; const act0 = new Uint8Array(n);
      for (let k = 0; k < n; k++) {
        // BẬT khi tay sâu hơn ĐÍCH NÉ (không phải sâu hơn MỐC GỐC): đích né = mốc gốc − 2 cm (không nhỏ hơn 0). Trước đây so với mốc gốc
        // (+3 mm) trong khi đích lại thấp hơn mốc 2 cm → tay chỉ hở 0,5–0,7 cm so với mốc, phép đo nhấp nháy ±1,5 cm là trượt cổng.
        const tgt = Math.max(0, g.dOr[k] - T5.refMargin), e = g.dC[k] - tgt;
        if (!on && g.dC[k] > T5.act && e > T5.act) on = true; else if (on && (g.dC[k] < T5.off || e < T5.off)) on = false;   // BẬT sớm ở 3 mm (cổng đếm xuyên mới từ 5 mm) để tay được đẩy ra trước khi vào váy
        act0[k] = on ? 1 : 0;
      }
      for (let k = 0; k < n; k++) {            // lấp khoảng TẮT ngắn (< T5.gap khung) nằm giữa hai khoảng bật — chống nhấp nháy khi tay sàn sạt ngưỡng
        if (act0[k]) continue;
        let a1 = k, b1 = k;
        while (a1 > 0 && !act0[a1 - 1]) a1--;
        while (b1 + 1 < n && !act0[b1 + 1]) b1++;
        if (a1 > 0 && b1 + 1 < n && b1 - a1 + 1 < T5.gap) for (let j = a1; j <= b1; j++) act0[j] = 1;
      }
      // Khung TIẾP XÚC TRỌN VẸN (w = 1): tay đúng điểm gốc của rig gốc — không né, cũng không làm bật né (chỉ thị phiên chính 08:55).
      // VÙNG DỐC (0 < w < 1): vẫn né với cường độ (1 − w) khi đường trộn cắt qua váy — MỘT đích trộn, tới w = 1 thì hết né (tự quyết của tool, báo).
      for (let k = 0; k < n; k++) if (g.w1[k] >= 1 - 1e-12) act0[k] = 0;
      for (let k = 0; k < n; k++) if (act0[k]) for (let j = Math.max(0, k - T5.dil); j <= Math.min(n - 1, k + T5.dil); j++) g.a[j] = 1;
      for (let k = 0; k < n; k++) if (g.a[k]) { const mag = pushFor(g.dC[k], g.dOr[k], rows[k][s].cost), d0 = rows[k][s].dir; g.raw[k * 3] = d0[0] * mag; g.raw[k * 3 + 1] = d0[1] * mag; g.raw[k * 3 + 2] = d0[2] * mag; }   // đích né theo độ sâu ĐÃ DÌM NHIỄU
      // Khung VÙNG DỐC (0 < w < 1) nhận raw của khung CHỈ NÉ đang bật gần nhất: đẩy ở những khung chỉ né cuối không bị pha loãng bởi khung dốc
      // (ở dốc mốc gốc đã sâu, raw nhỏ hơn) — việc tắt dần đã do (1 − sW) đảm nhiệm. (npc_ba `bow` trái: pha loãng làm tay còn xuyên 4,5 cm ở t = 1,41.)
      const fillRamp = () => {
        for (let k = 0; k < n; k++) {
          if (!g.a[k] || g.w1[k] <= 1e-12) continue;
          let q = -1;
          for (let d = 1; d < n && q < 0; d++) { if (k - d >= 0 && g.a[k - d] && g.w1[k - d] <= 1e-12) q = k - d; else if (k + d < n && g.a[k + d] && g.w1[k + d] <= 1e-12) q = k + d; }
          if (q >= 0) for (let c = 0; c < 3; c++) g.raw[k * 3 + c] = g.raw[q * 3 + c];
        }
      };
      fillRamp();
      const smooth = () => {
        for (let k = 0; k < n; k++) {
          let ax = 0, ay = 0, az = 0, aw = 0, bw = 0;
          for (let j = -3; j <= 3; j++) { const q = k + j; if (q < 0 || q >= n) continue; const w = K5[j + 3]; ax += w * g.raw[q * 3]; ay += w * g.raw[q * 3 + 1]; az += w * g.raw[q * 3 + 2]; aw += w; bw += w * g.a[q]; }
          g.push[k * 3] = ax / aw; g.push[k * 3 + 1] = ay / aw; g.push[k * 3 + 2] = az / aw; g.w5[k] = bw / aw;
        }
      };
      smooth();
      // nội suy lưới 60 Hz (định nghĩa ở đây vì vòng làm chính xác dưới đây đo lại tư thế ở t ± 8,3 ms qua nó)
      g.at = (t) => { const x = clamp(t * T5.hz, 0, n - 1), k = Math.floor(x); if (k >= n - 1) return { w5: g.w5[n - 1], dO: g.dOr[n - 1], p: [g.push[(n - 1) * 3], g.push[(n - 1) * 3 + 1], g.push[(n - 1) * 3 + 2]], k: n - 1 }; const f = x - k; return { w5: g.w5[k] + (g.w5[k + 1] - g.w5[k]) * f, dO: g.dOr[k] + (g.dOr[k + 1] - g.dOr[k]) * f, p: [g.push[k * 3] + (g.push[(k + 1) * 3] - g.push[k * 3]) * f, g.push[k * 3 + 1] + (g.push[(k + 1) * 3 + 1] - g.push[k * 3 + 1]) * f, g.push[k * 3 + 2] + (g.push[(k + 1) * 3 + 2] - g.push[k * 3 + 2]) * f], k }; };
      // LÀM CHÍNH XÁC — CHỈ ở khung chỉ né (w = 0): giải lại ở từng khung, chỗ tay chưa đạt độ sâu đích thì lấy «đẩy thêm», LÀM MƯỢT RỘNG
      // (tam giác ±3 khung) rồi mới cộng vào raw và làm mượt lại. Không chạy ở khung VÙNG DỐC TIẾP XÚC: ở đó tay đang đi vào điểm tiếp xúc nên tiêu
      // chí «ra ngoài hẳn» không bao giờ đạt → đẩy phình (đã thử: 17,69 cm) và gồ ghề → nướng không hội tụ. Đẩy thêm chỉ đi qua lưới.
      // Bản g — thêm 3 việc (chỉ ở khung chỉ né có T5: w = 0, w5 > eps):
      //   1. ĐO LẠI bằng TIÊU CHÍ ỔN ĐỊNH (STRICT, xem handDepth) — cổng (2) vẫn đo bằng phép thường.
      //   2. KHUNG MÉP / DỐC (0 < w5 < 1, kể cả khung a = 0 ngay ngoài vùng): đo ở 3 pha (t, t ± 8,3 ms); tư thế trộn còn sâu hơn đích > 3 mm
      //      → MỞ RỘNG vùng né: bật khung ấy + hai khung kề (không phải khung tiếp xúc), lấp khoảng tắt ngắn. Lý do: tay trọn vẹn ở hai đầu
      //      (đã né / tự nhiên) nhưng đi xuyên lớp áo ở giữa dốc (hero_f `walk2` t = 3,85: 4 điểm tay ở trong 2 cm) — đẩy thêm ở mép bị pha
      //      loãng và đốt trần, nên đúng chỗ sửa là dời chỗ nhả tay về nơi tay tự nhiên đã hẳn ngoài.
      //   3. Chỉ đo lại khung có đẩy / trọng số đã đổi từ lần đo trước (dirty); sau khi hội tụ, QUÉT LẠI một lượt mọi khung ở 3 pha.
      let grewN = 0;
      if (refine && !NO_T5) {
        const dirty = new Uint8Array(n), based = new Uint8Array(n).fill(1), prevP = new Float64Array(n * 3), prevW = new Float64Array(n), grow = [];
        const inT5 = (k) => g.w1[k] <= 1e-12 && g.w5[k] > T5.eps;
        const measure = (k, dt) => { const t = g.t[k] + dt, q = g.at(t); STRICT = true; const r = ikSolve(p, s, t, true, { w5: q.w5, dO: q.dO, p: q.p, any: true }); STRICT = false; return r.t5; };
        const markDirty = () => { for (let k = 0; k < n; k++) { let ch = Math.abs(g.w5[k] - prevW[k]) > 1e-9; for (let c = 0; c < 3 && !ch; c++) ch = Math.abs(g.push[k * 3 + c] - prevP[k * 3 + c]) > 1e-7; if (ch) dirty[k] = 1; for (let c = 0; c < 3; c++) prevP[k * 3 + c] = g.push[k * 3 + c]; prevW[k] = g.w5[k]; } };
        // khung «sạch» = tay TỰ NHIÊN ở ngoài hẳn (không điểm trong, hở ≥ 8 mm) — nơi có thể nhả tay. Mở rộng: từ khung mép còn xuyên, bật
        // luôn tới cửa sổ 3 khung sạch kế tiếp (không qua khung tiếp xúc) → không phải nhảy từng khung.
        const clean = (k) => k >= 0 && k < n && g.w1[k] <= 1e-12 && g.dC[k] <= T5.off && g.clrS[k] >= T5.clear;
        const on = (k) => k >= 0 && k < n && g.w1[k] <= 1e-12 && !g.a[k] ? (g.a[k] = 1, grewN++, true) : false;
        const growTo = (k, dir) => { let q = k, last = k; for (let guard = 0; guard < n && q >= 0 && q < n && g.w1[q] <= 1e-12; guard++) { if (clean(q) && clean(q + dir) && clean(q + 2 * dir)) { last = q + 2 * dir; break; } q += dir; last = q; } for (let j = k; dir > 0 ? j <= last : j >= last; j += dir) on(j); };
        for (let k = 0; k < n; k++) based[k] = g.a[k] ? 1 : 0;                     // khung đã có phần đẩy cơ bản trong raw
        let swept = false;
        markDirty();
        for (let it = 0; it < T5.iterMax; it++) {
          g.iters = it + 1; let nEx = 0, nGrow = 0; const exv = new Float64Array(n * 3); grow.length = 0;
          for (let k = 0; k < n; k++) {
            if (!dirty[k]) continue;
            dirty[k] = 0;
            if (!inT5(k)) continue;
            const inner = g.w5[k] >= 1 - 1e-9, phases = inner && !swept ? [0] : PH3;
            let okAll = true, worst = null, res0 = null, maxRes = -Infinity;
            for (const dt of phases) { const x = measure(k, dt); if (dt === 0) res0 = x.res; if (x.res != null && x.res > maxRes) maxRes = x.res; if (!x.ok) { okAll = false; if (!worst || x.res > worst.res) worst = x; } }
            g.ok[k] = okAll ? 1 : 0; g.res[k] = okAll ? (res0 ?? 0) : Math.max(maxRes, 0);
            if (okAll) continue;
            const mag = Math.hypot(g.raw[k * 3], g.raw[k * 3 + 1], g.raw[k * 3 + 2]);
            if (g.a[k] && worst && mag < T5.rawCap) { nEx++; g.ex[k] += worst.need; for (let c = 0; c < 3; c++) exv[k * 3 + c] = worst.addVec[c]; }   // trần: tổng đẩy raw ≤ 18 cm (chống phình)
            if (!inner && maxRes > T5.margin) grow.push(k);                         // mép / dốc còn xuyên sâu hơn đích > 3 mm → mở rộng vùng né
          }
          nGrow = grow.length;
          iterTot++;
          if (!nEx && !nGrow) {
            if (!swept) { swept = true; for (let k = 0; k < n; k++) if (inT5(k)) dirty[k] = 1; continue; }   // quét lại mọi khung ở 3 pha rồi mới dừng
            break;
          }
          if (nGrow) {
            for (const k of grow) {                // hướng mở rộng = ra khỏi vùng đang bật (khung bật gần nhất nằm phía nào)
              let dir = 0;
              for (let d = 1; d <= 6 && !dir; d++) { if (k - d >= 0 && g.a[k - d]) dir = 1; else if (k + d < n && g.a[k + d]) dir = -1; }
              if (!dir) dir = 1;
              growTo(k, dir);
            }
            for (let k = 0; k < n; k++) {                   // lấp khoảng TẮT ngắn giữa hai khoảng bật (khung tiếp xúc không phải khoảng tắt)
              if (g.a[k] || g.w1[k] > 1e-12) continue;
              let a1 = k, b1 = k;
              while (a1 > 0 && !g.a[a1 - 1] && g.w1[a1 - 1] <= 1e-12) a1--;
              while (b1 + 1 < n && !g.a[b1 + 1] && g.w1[b1 + 1] <= 1e-12) b1++;
              if (a1 > 0 && b1 + 1 < n && b1 - a1 + 1 < T5.gap) for (let j = a1; j <= b1; j++) on(j);
            }
            for (let k = 0; k < n; k++) if (g.a[k] && !based[k]) { based[k] = 1; const m = pushFor(g.dC[k], g.dOr[k], rows[k][s].cost), d0 = rows[k][s].dir; g.raw[k * 3] += d0[0] * m; g.raw[k * 3 + 1] += d0[1] * m; g.raw[k * 3 + 2] += d0[2] * m; }
          }
          if (nEx) for (let k = 0; k < n; k++) {
            let ax = 0, ay = 0, az = 0, aw = 0;
            for (let j = -3; j <= 3; j++) { const q = k + j; if (q < 0 || q >= n) continue; const w = K5[j + 3]; ax += w * exv[q * 3]; ay += w * exv[q * 3 + 1]; az += w * exv[q * 3 + 2]; aw += w; }
            g.raw[k * 3] += ax / aw; g.raw[k * 3 + 1] += ay / aw; g.raw[k * 3 + 2] += az / aw;
          }
          fillRamp();
          smooth();
          markDirty();
        }
      }
      g.grew = grewN; grewTot += grewN;
      // «chưa đạt» = khung chỉ né có T5 mà theo tiêu chí CHẶT tay vẫn sâu hơn đích > 3 mm (khung chỉ hở < 4 mm nhưng không điểm nào ở trong
      // KHÔNG tính — cổng (2) không đếm những khung ấy)
      g.unres = 0; for (let k = 0; k < n; k++) if (g.w1[k] <= 1e-12 && g.w5[k] > T5.eps && g.res[k] > T5.margin) g.unres++; unresTot += g.unres;
      // vùng có T5 = nơi w5 (đã làm mượt) > 0, nới ra đúng 1 khung mỗi bên — ở hai mép w5 đúng bằng 0 (chỗ đặt MỌ NEO)
      g.regions = [];
      { let st = -1; for (let k = 0; k <= n; k++) { const act = k < n && g.w5[k] > T5.eps; if (act && st < 0) st = k; if (!act && st >= 0) { g.regions.push([Math.max(0, (st - 1) / T5.hz), Math.min(dur, k / T5.hz)]); st = -1; } } }
      g.newPen = (k, dC) => (dC ?? g.dC[k]) > T5.on && (dC ?? g.dC[k]) - Math.max(g.dOr[k], 0) > T5.on;
      g.frames = g.a.reduce((x, y) => x + y, 0); g.exMax = Math.max(0, ...g.ex); exMax = Math.max(exMax, g.exMax); if (g.exMax > 0) exN++;
      g.pushMax = 0; g.rawMax = 0;                         // đẩy thật (cm) sau làm mượt: lớn nhất ở khung có T5 · raw lớn nhất ở khung bật
      for (let k = 0; k < n; k++) { if (g.w5[k] > T5.eps) g.pushMax = Math.max(g.pushMax, Math.hypot(g.push[k * 3], g.push[k * 3 + 1], g.push[k * 3 + 2])); if (g.a[k]) g.rawMax = Math.max(g.rawMax, Math.hypot(g.raw[k * 3], g.raw[k * 3 + 1], g.raw[k * 3 + 2])); }
      pushMaxTot = Math.max(pushMaxTot, g.pushMax); rawMaxTot = Math.max(rawMaxTot, g.rawMax);
      p.t5[s] = g;
    }
    for (const s of SIDES) {
      const w0 = p.w[s], g = p.t5[s], m = new Map();
      for (const u of w0.act) m.set(u.toFixed(9), u);
      for (const u of p.U) if (g.at(u).w5 > T5.eps) m.set(u.toFixed(9), u);
      const act = [...m.values()].sort((x, y) => x - y);
      const regions = [];
      for (const [lo, hi] of [...w0.regions, ...g.regions].sort((x, y) => x[0] - y[0])) { const l = regions[regions.length - 1]; if (l && lo <= l[1] + 1e-9) l[1] = Math.max(l[1], hi); else regions.push([lo, hi]); }
      // «Có việc» tại t — MỘT định nghĩa duy nhất cho nướng, ghi file và cổng: tiếp xúc w > 1e-12 HOẶC né w5 > T5.eps; dưới cả hai ngưỡng = 0.
      // (Đã lỗi: nướng bỏ qua trọng số né 1e-12…1e-6 còn khâu ghi file coi là «có việc» → tự bảo vệ «khoá w > 0 không được đánh dấu» dừng chạy.)
      const actAt = (t) => { const a = w0.at(t), b = g.at(t).w5; return a > 1e-12 || b > T5.eps ? Math.max(a, b) : 0; };
      p.act[s] = NO_T5 ? { at: w0.at, regions: w0.regions.slice(), act: w0.act, t5Only: 0 } : { at: actAt, regions, act, t5Only: act.filter((u) => w0.at(u) <= 1e-12).length };
      if (p.act[s].act.length) p.hasWork = true;
    }
  }
  for (const p of Object.values(PLAN)) if (p.hasWork && !workClips.includes(p)) workClips.push(p);
  report.t5grid = { frames, seconds: r2((Date.now() - T0) / 1000), refine: !!refine && !NO_T5, iterTot, extraMaxCm: r2(exMax * 100), sidesWithExtra: exN, unresolvedFrames: unresTot, rampGrow: grewTot, pushMaxCm: r2(pushMaxTot * 100), rawMaxCm: r2(rawMaxTot * 100) };
  return report.t5grid;
}
/** bảng TRƯỚC (lưới 60 Hz): rig gốc | rig kéo dài tự nhiên | sau IK tiếp xúc (chưa T5) */
function t5Report() {
  const rows = [];
  for (const p of Object.values(PLAN)) if (p.t5) for (const s of SIDES) {
    const g = p.t5[s]; let oMax = -1e9, sMax = -1e9, cMax = -1e9, pen = 0, penIn = 0, exMax = -1e9, worst = -1, inO = 0, rule = {}, sAt = 0, near = Infinity, nearAt = 0;
    for (let k = 0; k < g.n; k++) { if (g.dS[k] > sMax) { sMax = g.dS[k]; sAt = k; } if (g.clrS[k] < near) { near = g.clrS[k]; nearAt = k; } oMax = Math.max(oMax, g.dO[k]); cMax = Math.max(cMax, g.dC[k]); const e = g.dC[k] - Math.max(g.dO[k], 0); if (g.dO[k] > T5.on) inO++; if (g.newPen(k)) { pen++; if (g.w1[k] >= 0.999) penIn++; if (e > exMax) { exMax = e; worst = k; } } const rl = g.rules[k]; rule[rl] = (rule[rl] || 0) + 1; }
    const on = Object.entries(rule).filter(([k]) => k !== '0').sort((a, b) => b[1] - a[1]).map(([k]) => PARTNAME[+k - 1]);
    rows.push({ clip: p.key, side: s, frames: g.n, origMaxCm: r2(oMax * 100), natMaxCm: r2(sMax * 100), curMaxCm: r2(cMax * 100), origPenFrames: inO, newPenFrames: pen, newPenFramesInContact: penIn, newPenFramesOutsideContact: pen - penIn, maxExcessCm: r2(Math.max(0, exMax) * 100), worstT: worst >= 0 ? +g.t[worst].toFixed(3) : null, t5Frames: g.frames, contactFrames: g.w1.reduce((a, x) => a + (x >= 0.999 ? 1 : 0), 0), natWorstT: +(sAt / T5.hz).toFixed(4), nearT: +(nearAt / T5.hz).toFixed(4), nearClrCm: r2(Math.min(near, T5.far) * 100), parts: on.slice(0, 3).join('+') || '-', iters: g.iters, extraMaxCm: r2(g.exMax * 100) });
  }
  report.t5before = rows;
  const bad = rows.filter((r) => r.newPenFrames > 0), sum = (f) => rows.reduce((a, r) => a + (r[f] || 0), 0), gr = report.t5grid;
  say(`\nA5) ĐO XUYÊN trên lưới ${T5.hz} Hz (${gr.frames} khung · ${gr.seconds} s) — khối thân lưới lod: ${report.t5body.verts} đỉnh / ${report.t5body.tris} tam giác (cạnh dài nhất ${report.t5body.maxEdgeCm} cm) · điểm bàn tay mỗi tay ${SETC.hand.Left.sub.n}`);
  say(`    phần thân: ${PARTNAME.map((n, i) => `${n} ${BODY.cnt[i]}`).join(' · ')}`);
  say(`    khung XUYÊN MỚI = độ sâu > 0,5 cm VÀ vượt rig gốc > 0,5 cm, đo trên tư thế SAU IK TIẾP XÚC (chưa né váy): ${bad.length} cặp clip × tay · ${sum('newPenFrames')} khung (TRONG vùng tiếp xúc ${sum('newPenFramesInContact')} — T5 không xử lý, đo lại + báo ở cổng A5c′ · NGOÀI vùng tiếp xúc ${sum('newPenFramesOutsideContact')} — T5 xử lý) · sâu nhất ${Math.max(...rows.map((r) => r.curMaxCm))} cm · vượt rig gốc nhiều nhất ${Math.max(...rows.map((r) => r.maxExcessCm))} cm`);
  say(`    rig kéo dài tự nhiên: sâu nhất ${Math.max(...rows.map((r) => r.natMaxCm))} cm · rig gốc: sâu nhất ${Math.max(...rows.map((r) => r.origMaxCm))} cm (${sum('origPenFrames')} khung gốc có bàn tay > 0,5 cm trong bề mặt — tiếp xúc có chủ ý của bản gốc, không tính là lỗi)`);
  for (const r of rows.filter((x) => x.newPenFrames > 0)) say(`    ${r.clip.padEnd(15)} ${VN[r.side]} ${String(r.frames).padStart(4)} khung · sâu nhất: gốc ${r.origMaxCm} cm → kéo dài ${r.natMaxCm} cm → sau IK tiếp xúc ${r.curMaxCm} cm · khung xuyên mới ${r.newPenFrames} (ngoài khoá tiếp xúc ${r.newPenFramesOutsideContact}) · vượt gốc tối đa ${r.maxExcessCm} cm tại t=${r.worstT} · chỗ xuyên: ${r.parts} · T5 bật ${r.t5Frames} khung${r.iters ? ` · ${r.iters} vòng bổ sung, cộng thêm tối đa ${r.extraMaxCm} cm` : ''}`);
  return rows;
}
// --debug-depth <clip>:<Left|Right>:<t> : soi một khung — điểm bàn tay nào bị tính «ở trong», sát tam giác nào, bao nhiêu phiếu
// --debug-depth <clip>:<Left|Right>:<t> : soi một khung — điểm bàn tay nào bị tính «ở trong», sát tam giác nào, bao nhiêu phiếu
function t5Debug(spec) {
  const [cn, sd, ts] = spec.split(':'), t = +ts, p = Object.values(PLAN).find((x) => x.clip.name === cn);
  if (!p) die('không có clip ' + cn);
  const H = NODE[sd + 'Hand'], W0 = worldAt(oLod, localAt(oLod, p.clip, t)), WS = worldAt(aLod, localAt(aLod, p.clip, t)), hips = W0.pos[NODE.Hips], r1 = { Left: ik1(p, 'Left', t), Right: ik1(p, 'Right', t) };
  let W1 = WS;
  if (r1.Left.w > 1e-12 || r1.Right.w > 1e-12) { const loc = localAt(aLod, p.clip, t); for (const s of SIDES) for (const b of BONES) loc.Q[NODE[s + b]] = r1[s].q[b]; W1 = worldAt(aLod, loc); }
  const r5 = { Left: ikAt(p, 'Left', t), Right: ikAt(p, 'Right', t) }; let W5 = WS;      // tư thế SAU T5 (bản cuối) — chỉ để soi
  { const loc = localAt(aLod, p.clip, t); for (const s of SIDES) for (const b of BONES) loc.Q[NODE[s + b]] = r5[s].q[b]; W5 = worldAt(aLod, loc); }
  const f3v = (v) => v.map((x) => +x.toFixed(3)).join(',');
  say(`[debug-depth] ${cn} ${sd} t=${t} · hông ${f3v(hips)} · cổ tay gốc ${f3v(W0.pos[H])} · cổ tay kéo dài ${f3v(WS.pos[H])} · cổ tay sau IK tiếp xúc ${f3v(W1.pos[H])} (w ${r1[sd].w.toFixed(3)}) · cổ tay SAU T5 ${f3v(W5.pos[H])} (w5 ${r5[sd].t5 ? r5[sd].t5.w5.toFixed(3) : '-'}) · lưới ${GRID.nx}×${GRID.ny}×${GRID.nz}`);
  for (const [tag, W, src] of [['gốc', W0, SETO], ['kéo dài tự nhiên', WS, SETC], ['sau IK tiếp xúc', W1, SETC], ['SAU T5 (bản cuối)', W5, SETC]]) {
    bodyAt(W);
    const det = [], r = handAt(W, src, sd, hips, det);
    say(`   ${tag}: độ sâu ${(r.depth * 100).toFixed(2)} cm · ${r.inside}/${src.hand[sd].sub.n} điểm ở trong · cách bề mặt gần nhất ${(r.minNd * 100).toFixed(2)} cm · hướng đẩy ${r.dir.map((x) => +x.toFixed(2))} (${r.rule}; phần ${r.part >= 0 ? PARTNAME[r.part] : '—'})`);
    for (const x of det.sort((a, b) => b.nd - a.nd).slice(0, 6)) say(`      điểm tay ${x.k}: cách bề mặt ${(x.nd * 100).toFixed(2)} cm · tam giác gần nhất thuộc ${PARTNAME[x.part]} · khớp chi phối 3 đỉnh tam giác: ${[0, 1, 2].map((c) => oLod.names[BODY.dn[BODY.tri[x.tri * 3 + c]]]).join(' / ')}`);
  }
}

// IK 2 khớp + giữ hướng bàn tay + hạn gập cổ tay. Trả về quay CỤC BỘ (Arm, ForeArm, Hand) của rig KÉO DÀI tại thời điểm t.
//   ikAt(plan, s, t)   = bản CUỐI: tư thế NÉ VÁY T5 (nếu lưới 60 Hz có đẩy ở t) làm TƯ THẾ NỀN, IK tiếp xúc trộn lên trên nền đó
//   ik1(plan, s, t)    = chỉ IK tiếp xúc (không T5) — để đo độ sâu trước khi né
//   ikSolve(plan, s, t, with5, ov) : ov = { w5, p } đè vectơ đẩy T5 của lưới (khi có ov không dùng bộ đệm)
const ikCache = new Map(), ikCache1 = new Map();
const ikAt = (plan, s, t) => ikSolve(plan, s, t, true);
const ik1 = (plan, s, t) => ikSolve(plan, s, t, false);
// hướng NHÌN TRƯỚC của nhân vật trong khung cục bộ của Hips (đo ở tư thế nghỉ: ngón chân − bàn chân, thành phần ngang)
const FLOCAL = (() => { const a = JB('LeftToeBase'), b = JB('LeftFoot'); if (a < 0 || b < 0) return [0, 0, 1]; const dx = W0r.pos[a][0] - W0r.pos[b][0], dz = W0r.pos[a][2] - W0r.pos[b][2], l = Math.hypot(dx, dz); return l > 1e-6 ? qrot(qconj(W0r.q[NODE.Hips]), [dx / l, 0, dz / l]) : [0, 0, 1]; })();
function ikSolve(plan, s, t, with5, ov = null) {
  const ck = plan.key + '|' + s + '|' + t.toFixed(7);
  const cache = with5 ? ikCache : ikCache1;
  if (!ov && cache.has(ck)) return cache.get(ck);
  const A = NODE[s + 'Arm'], F = NODE[s + 'ForeArm'], H = NODE[s + 'Hand'], Sh = NODE[s + 'Shoulder'];
  const loc0 = localAt(oLod, plan.clip, t), locA = localAt(aLod, plan.clip, t), W0 = worldAt(oLod, loc0), WS = worldAt(aLod, locA);   // TRƯỚC · GIỮA (TRS nghỉ của rig KÉO DÀI + kênh clip gốc)
  const S = W0.pos[A], E0 = W0.pos[F], W00 = W0.pos[H], QA0 = W0.q[A], QSh = W0.q[Sh];
  const RA0 = loc0.Q[A], RF0 = loc0.Q[F];
  const L1n = vdist(WS.pos[F], WS.pos[A]), L2n = vdist(WS.pos[H], WS.pos[F]);
  if (Math.abs(L1n / vdist(E0, S) - K) > 1e-5 || Math.abs(L2n / vdist(W00, E0) - K) > 1e-5) die(`độ dài xương của rig kéo dài không đúng k (L1 ${L1n.toFixed(5)} / ${vdist(E0, S).toFixed(5)}, L2 ${L2n.toFixed(5)} / ${vdist(W00, E0).toFixed(5)}) tại ${plan.key} ${VN[s]} t=${t}`);
  const w = plan.w[s].at(t);
  const p5 = ov ? ov : with5 && !NO_T5 && plan.t5 ? plan.t5[s].at(t) : null;          // đẩy T5 tại t: { w5, p }
  const r = { t, w, reach: null, pole: 'plane', clampRad: 0, tipShift: 0, targetShift: 0 };
  const f0 = vnorm(vsub(W00, E0)), hAx = HAND[s].axisLocal;
  const spineA = W0.pos[NODE.Hips], spineB = W0.pos[NODE.Head];
  r.wrist0 = Math.acos(clamp(vdot(f0, qrot(W0.q[H], hAx)), -1, 1));
  r.elbow0 = Math.acos(clamp(vdot(vnorm(vsub(E0, S)), f0), -1, 1));            // góc khuỷu = gập từ thẳng (0° = duỗi thẳng)
  r.clear0 = Math.min(segDist(S, E0, spineA, spineB)[2], segDist(E0, W00, spineA, spineB)[2]);
  let fold5 = 0;                                                               // góc gập của tư thế T5 (nền) — để hạn gập của IK tiếp xúc nới theo cho liền mạch ở w → 0
  // Giải IK 2 khớp đặt cổ tay tại Wt, bàn tay hướng toàn cục QHt. o = { sW, foldMax, foldMin, eRef, fRef, poleFB, poleFloor, fbScale, frame, rec }:
  //  · mặc định (IK tiếp xúc — đúng bản lượt 1): hạn gập ELBOW_CLAMP nới về góc gập gốc theo sW, pole theo mặt phẳng gốc (E0, S), pole dự phòng
  //    «xuống + ra ngoài»;
  //  · o.frame = quaternion R: giải trong «khung đã quay CỨNG quanh vai» — mọi đại lượng tư thế gốc (khuỷu, cổ tay, quay Arm, hướng cẳng
  //    tay, trục sống, hướng xuống) đều quay theo R. Kết quả: ForeArm / Hand cục bộ như thường, còn quay cục bộ Arm = QSh⁻¹·(R·QAn) đã là
  //    giá trị THẬT (khớp vai không đổi; FK thật cho đúng tư thế đã quay). Dùng cho vùng dốc nối「tư thế né (quay cứng quanh vai)»với
  //    «IK tiếp xúc»thành MỘT đích trộn.
  const solve = (Wt, QHt, o = {}) => {
    const rec = o.rec || r;
    const fr = o.frame || null, rot = (p) => (fr ? vadd(S, qrot(fr, vsub(p, S))) : p);
    const E0f = rot(E0), QA0f = fr ? qmul(fr, QA0) : QA0, QShf = QSh, f0f = fr ? qrot(fr, f0) : f0, spAf = rot(spineA), spBf = rot(spineB), downF = fr ? qrot(fr, [0, -1, 0]) : [0, -1, 0];
    // khớp VAI giữ nguyên trong khung ảo (quay cứng cả nhánh tay = Arm thế giới quay theo R, Shoulder không đổi): quay cục bộ Arm ở đây là
    // conj(QSh)·QAn, ra ngoài nhân thêm Rloc = QSh⁻¹·R·QSh thì FK thật ra đúng tư thế đã quay.
    const sW = o.sW !== undefined ? o.sW : w * w * (3 - 2 * w);
    // sW = 0 ở đầu dốc → 1 trong khoảng tiếp xúc. Lề tầm với và hạn gập khuỷu lớn dần theo sW: ở w → 0 đích đúng là cổ tay của rig kéo dài
    // (đủ tầm với, đúng góc gập gốc) nên không bị ép, tư thế IK liền mạch với khoá không đổi.
    // Hạn gập chỉ giãn theo sW khi tư thế GỐC ở thời điểm này đã gập hơn hạn (và khi có nền T5: cả góc gập của nền T5):
    // hạn = ELBOW_CLAMP + (1−sW)·max(0, góc gập gốc − ELBOW_CLAMP, góc gập T5 − ELBOW_CLAMP) → ở w → 0 đúng tư thế nền, ở w = 1 đúng ELBOW_CLAMP.
    const foldLim = o.foldMax !== undefined ? o.foldMax : ELBOW_CLAMP + (1 - sW) * Math.max(0, r.elbow0 - ELBOW_CLAMP, fold5 - ELBOW_CLAMP);
    const foldMin = o.foldMin || 0;
    const dWant = vdist(Wt, S);
    if (dWant < 1e-9) die(`cổ tay gốc trùng khớp vai (${plan.key} ${s} t=${t})`);
    let d = dWant;
    const u = vscl(vsub(Wt, S), 1 / d);
    // tầm với: không xa hơn L1'+L2'−2 cm (lề lớn dần theo sW); không gần hơn |L1'−L2'|+2 cm; và khuỷu không gập quá hạn gập (gập từ thẳng;
    // ELBOW_CLAMP chừa 0,011° cho lượng tử hoá). Hạn gập đổi thẳng ra khoảng cách (KHÔNG trộn khoảng cách theo sW — sẽ nới hạn ở w giữa).
    const dFold = Math.sqrt(Math.max(0, L1n * L1n + L2n * L2n - 2 * L1n * L2n * Math.cos(Math.PI - foldLim)));
    const dFoldMin = foldMin > 1e-9 ? Math.sqrt(Math.max(0, L1n * L1n + L2n * L2n - 2 * L1n * L2n * Math.cos(Math.PI - foldMin))) : Infinity;
    const dMax = Math.min(L1n + L2n - REACH_MARGIN * sW, dFoldMin), dMin = Math.max(Math.abs(L1n - L2n) + sW * REACH_MARGIN, dFold);
    // dFoldMin = khoảng cách cổ tay khi khuỷu gập đúng foldMin: là HẠN TRÊN của khoảng cách (đích xa hơn → tay duỗi thẳng hơn foldMin → kéo vào)
    if (d > dMax) { rec.reach = foldMin > 1e-9 && dWant > dFoldMin && dWant <= L1n + L2n - REACH_MARGIN * sW ? 'quá duỗi (gập khuỷu < hạn)' : 'ngoài tầm với'; d = dMax; }
    else if (d < dMin) { rec.reach = rec.reach === null ? 'quá gần vai' : rec.reach + ' + quá gần vai'; d = dMin; }
    if (d !== dWant) { Wt = vadd(S, vscl(u, d)); rec.targetShift = Math.max(rec.targetShift, Math.abs(d - dWant)); }
    const a = (L1n * L1n - L2n * L2n + d * d) / (2 * d), h = Math.sqrt(Math.max(0, L1n * L1n - a * a));
    // POLE (hướng khuỷu) — đặc tả: p = thành phần (E0−S) vuông góc (W*−S), tức nằm trong mặt phẳng gốc (S, E0, W0).
    // Khi tay GỐC gần thẳng (gập < POLE_STRAIGHT) mặt phẳng gốc gần suy biến: hướng p theo số nhỏ của tư thế gốc là tùy ý. Vì vậy
    // trộn sang pole dự phòng «xuống + ra ngoài» với hệ số straight × sW — trộn THEO CUNG TRÒN (quay đều từ p sang pole dự phòng), không
    // trộn tuyến tính: hai hướng có thể gần đối nhau, trộn tuyến tính sẽ khiến hướng quay rất nhanh quanh hệ số 0,5.
    const e0 = vsub(o.eRef || E0f, S), fRef = o.fRef || f0f, pPlane = vsub(e0, vscl(u, vdot(e0, u)));
    const phi0Orig = Math.asin(clamp(vlen(vcross(vnorm(e0), fRef)), -1, 1));
    const sfl = o.sf || 0, ss = clamp(1 - Math.max(0, phi0Orig - sfl) / (POLE_STRAIGHT - sfl), 0, 1);   // sf = mức gập coi như «thẳng hẳn» (T5: 8°)
    const straight = ss * ss * (3 - 2 * ss);                 // 0 = tay gốc gập rõ (đúng mặt phẳng gốc) · 1 = gần thẳng
    const perp = (x) => vsub(x, vscl(u, vdot(x, u)));
    const aU = vnorm(aLod.rest[F].t);
    let fbn;
    if (o.poleFB) { const fbRaw = perp(o.poleFB); fbn = vlen(fbRaw) > 1e-9 ? vnorm(fbRaw) : null; }
    else { const outv = perp([S[0] - spAf[0], 0, S[2] - spAf[2]]), outLen = vlen(outv) || 1; const fbRaw = vadd(perp(downF), vscl(outv, 1 / outLen)); fbn = vlen(fbRaw) > 1e-9 ? vnorm(fbRaw) : null; }
    const mix = straight * Math.max(sW, o.poleFloor || 0) * (o.fbScale !== undefined ? o.fbScale : 1);
    let ph;
    if (vlen(pPlane) < 1e-6 * L1n) { rec.pole = 'fallback'; ph = fbn || vnorm(perp([0, 0, 1])); }
    else {
      ph = vnorm(pPlane);
      if (mix > 1e-9 && fbn) {
        const ang = Math.acos(clamp(vdot(ph, fbn), -1, 1));
        if (ang > 1e-6) { const c = vcross(ph, fbn); ph = qrot(qFromAxisAngle(vlen(c) > 1e-9 ? vnorm(c) : u, ang * mix), ph); rec.pole = mix >= 0.999 ? 'fallback' : 'mix'; }
      }
    }
    const Es = vadd(vadd(S, vscl(u, a)), vscl(ph, h)), us = vnorm(vsub(Es, S)), fs = vnorm(vsub(Wt, Es));
    const u0 = vnorm(e0), f0loc = qrot(qconj(QA0f), fRef);
    let nT = vcross(us, fs); if (vlen(nT) < 1e-9) nT = vcross(us, ph); nT = vnorm(nT);      // pháp tuyến mặt phẳng mới
    const QAt = qmul(qFromUnitVectors(u0, us), QA0f);                                       // 1) đưa trục cánh tay trên → (E*−S)
    let nLoc0 = vcross(aU, f0loc);
    if (vlen(nLoc0) < 1e-6) nLoc0 = qrot(qconj(QAt), nT); else nLoc0 = vnorm(nLoc0);        // trục bản lề gốc (khung cục bộ Arm gốc, theo chiều gập gốc)
    const tw = signedAngle(qrot(QAt, nLoc0), nT, us);
    const phi0 = Math.acos(clamp(vdot(aU, f0loc), -1, 1)), phis = Math.acos(clamp(vdot(us, fs), -1, 1));
    if (!Number.isFinite(tw) || !Number.isFinite(phis) || !Number.isFinite(phi0)) die(`IK suy biến (góc vặn / góc gập NaN) tại ${plan.key} ${VN[s]} t=${t}`);
    const QAn = qmul(qFromAxisAngle(us, tw), QAt);                                           // 2) vặn quanh trục mới cho trục bản lề = pháp tuyến mặt phẳng mới
    const RFn = qmul(qFromAxisAngle(qrot(qconj(QAn), nT), phis - phi0), RF0);               // 3) ForeArm quay quanh trục bản lề mới
    const QFn = qmul(QAn, RFn);
    const RHn = qnorm(qmul(qconj(QFn), QHt));                                               // 4) Hand giữ hướng toàn cục (dạng đủ)
    const locN = { T: locA.T, S: locA.S, Q: locA.Q.slice() }; locN.Q[A] = qmul(qconj(QShf), QAn); locN.Q[F] = RFn; locN.Q[H] = RHn;   // FK trên rig KÉO DÀI: TRS cục bộ của chính nó (trong khung o.frame)
    const Wn = worldAt(aLod, locN);
    const we = vdist(Wn.pos[H], Wt), ee = vdist(Wn.pos[F], Es), he = qAngle(Wn.q[H], QHt);
    if (we > 1e-6 || ee > 1e-6 || he > 1e-6) {
      const vang = (x, y) => Math.acos(clamp(vdot(x, y), -1, 1));
      const dgU = vang(vnorm(vsub(Wn.pos[F], S)), us), dgF = vang(vnorm(vsub(Wn.pos[H], Wn.pos[F])), fs), dgT = vang(vnorm(vsub(Wn.pos[H], S)), u), dgEF = vdist(Wn.pos[F], S) - L1n, dgFW = vdist(Wn.pos[H], Wn.pos[F]) - L2n;
      die(`IK không khép: cổ tay ${we.toExponential(2)} · khuỷu ${ee.toExponential(2)} · bàn tay ${he.toExponential(2)} (${plan.key} ${VN[s]} t=${t}; w=${w.toFixed(3)} T5=${ov ? 'ov' : with5 ? 'on' : 'off'} d=${d.toFixed(5)}/${dWant.toFixed(5)} L1n=${L1n.toFixed(5)} L2n=${L2n.toFixed(5)} a=${a.toFixed(5)} h=${h.toExponential(3)} |pPlane|=${vlen(pPlane).toExponential(3)} pole=${rec.pole} tw=${tw.toFixed(5)} phi0=${phi0.toFixed(4)} phis=${phis.toFixed(4)} reach=${rec.reach}; lệch trục (rad): ${dgU.toExponential(2)} · ${dgF.toExponential(2)} · ${dgT.toExponential(2)} · độ dài thực ${dgEF.toExponential(2)} ${dgFW.toExponential(2)})`);
    }
    rec.Es = Es; rec.elbow = phis; rec.d = d; rec.Wt = Wt;
    rec.clear = Math.min(segDist(S, Es, spAf, spBf)[2], segDist(Es, Wt, spAf, spBf)[2]);
    // gập cổ tay: góc giữa trục cẳng tay và trục bàn tay SAU IK → vượt hạn thì đưa bàn tay về đúng hạn quanh trục gập
    const fw = vnorm(vsub(Wn.pos[H], Wn.pos[F])), aw = qrot(Wn.q[H], hAx);
    rec.wrist = Math.acos(clamp(vdot(fw, aw), -1, 1));
    let RHf = RHn, QHf = Wn.q[H];
    if (rec.wrist > WRIST_LIM) {
      const qc = qFromAxisAngle(vnorm(vcross(fw, aw)), -(rec.wrist - WRIST_LIM));
      QHf = qmul(qc, Wn.q[H]); RHf = qnorm(qmul(qconj(QFn), QHf));
      rec.clampRad = rec.wrist - WRIST_LIM; rec.wrist = WRIST_LIM;
      const nH = qmul(QFn, RHf); rec.tipShift = vdist(vadd(Wn.pos[H], vscl(qrot(nH, hAx), 0.85 * HAND[s].len)), vadd(Wn.pos[H], vscl(aw, 0.85 * HAND[s].len)));
    }
    return { RAn: locN.Q[A], RFn, RHn: RHf, QH: QHf, Wt, elbow: phis, W: Wn };
  };
  // ---- A5b) NÉ VÁY T5 — CHỈ bật NGOÀI vùng tiếp xúc (chỉ thị phiên chính 08:55):
  //   w = 0     → TƯ THẾ NÉ = quay CỨNG cả cánh tay quanh KHỚP VAI theo vectơ đẩy pushV (đã làm mượt trên lưới 60 Hz): cổ tay đi theo hướng
  //               đẩy, GÓC KHUỶU + quay cục bộ ForeArm / Hand GIỮ NGUYÊN (bàn tay theo cẳng tay — đúng chữ đặc tả «KHÔNG đổi Hand»).
  //   0 < w < 1 → MỘT đích trộn: cùng công thức trộn của bản lượt 1 (lerp cổ tay, slerp bàn tay) nhưng giải trong khung đã quay quanh vai theo
  //               pushV·(1 − w) — đẩy né tắt dần khi tay tới điểm tiếp xúc; ở w → 0 đúng tư thế né, ở w → 1 đúng IK tiếp xúc (không xếp chồng 2 IK).
  //   w = 1     → IK tiếp xúc đúng bản lượt 1 (KHÔNG né): tay ở đúng điểm gốc của rig gốc; xuyên ở đây (nếu có) chỉ đo và BÁO RIÊNG (cổng A5c).
  // Không dùng IK 2 khớp cho tư thế né: khi tay gốc gần thẳng mặt phẳng khuỷu là nhiễu → vặn cánh tay / lật bàn tay (đã thử: 77–179°/khung).
  // Ở khung chỉ né: sau khi ghép, đo lại bàn tay của TƯ THẾ CUỐI trên khối thân ĐÚNG tư thế đó (thân / váy của NPC chịu trọng số vai + cánh
  // tay trên nên di theo tay): còn sâu hơn độ sâu bản gốc có chủ ý > 3 mm, hoặc (bản gốc không xuyên) còn điểm ở trong / hở < 8 mm → đẩy thêm
  // (tối đa 3 lần, có trần) — để MỌI điểm bàn tay đạt độ sâu đích kể cả ở khoá không trùng khung lưới.
  const pushV = [0, 0, 0];
  r.t5 = null; r.swung = false;
  const t5on = !!(p5 && (p5.w5 > T5.eps || Math.hypot(p5.p[0], p5.p[1], p5.p[2]) > 1e-9)), hips = W0.pos[NODE.Hips];
  const NAT = { RAn: locA.Q[A], RFn: locA.Q[F], RHn: locA.Q[H], Wt: WS.pos[H] };
  /** quay cứng quanh vai theo vectơ đẩy pv — chỉ thành phần TIẾP TUYẾN với quả cầu tầm với quanh vai đi được (quay cung) */
  const swing = (pv) => {
    const pl = Math.hypot(pv[0], pv[1], pv[2]); if (pl <= 1e-9) return null;
    const uW = vsub(WS.pos[H], S), rw = vlen(uW), uw = vscl(uW, 1 / rw), dn = vscl(pv, 1 / pl), dt = vsub(dn, vscl(uw, vdot(dn, uw))), lt = vlen(dt);
    if (lt <= 1e-6) return null;
    const R = qFromAxisAngle(vnorm(vcross(uw, dt)), Math.asin(Math.min(0.95, pl * lt / rw)));
    return { R, Rloc: qnorm(qmul(qmul(qconj(QSh), R), QSh)) };
  };
  // Trọng số trộn ở VÙNG DỐC dùng sW = w²(3 − 2w) (mượt vào / ra) chứ KHÔNG dùng w tuyến tính: khi tay rig kéo dài gần thẳng (gập ~5°), quan hệ
  // gập khuỷu ↔ khoảng cách cổ tay–vai có đạo hàm vô hạn ở tay thẳng — trộn toạ độ theo w tuyến tính buộc cẳng tay gập ~10° chỉ sau 2 % dốc
  // (đo được 9,4° sau 8 ms → 15°/khung, nướng không hội tụ). Với sW: gập tăng ~tuyến tính theo thời gian ở đầu dốc, ≤ 9°/khung.
  const sWt = w * w * (3 - 2 * w);
  const compose = () => {
    const sw = t5on ? swing(vscl(pushV, 1 - sWt)) : null;          // đẩy né tắt dần theo sWt: trong vùng tiếp xúc (w = 1) không còn né
    r.swung = !!sw;
    if (sw) fold5 = r.elbow0;                                     // quay cứng không đổi góc khuỷu
    if (w >= 1 - 1e-12) return solve(W00, W0.q[H]);
    const about = (p) => vadd(S, qrot(sw.R, vsub(p, S)));        // quay điểm quanh khớp vai
    if (!sw) {
      if (w <= 1e-12) return NAT;
      if (RAMP_MODE === 'blend') return solve(vadd(WS.pos[H], vscl(vsub(W00, WS.pos[H]), sWt)), qSlerp(WS.q[H], W0.q[H], sWt));
      const part = { RAn: locA.Q[A], RFn: locA.Q[F], RHn: locA.Q[H] }, full = solve(W00, W0.q[H]);
      for (const [b, k] of [['Arm', 'RAn'], ['ForeArm', 'RFn'], ['Hand', 'RHn']]) part[k] = qSlerp(part[k], full[k], w);
      return part;
    }
    if (w <= 1e-12) return { RAn: qmul(sw.Rloc, locA.Q[A]), RFn: locA.Q[F], RHn: locA.Q[H], Wt: about(WS.pos[H]) };
    // vùng dốc có nền né (RAMP_MODE khác blend cũng dùng trộn đích): giải trong khung đã quay quanh vai. solve() trả quay cục bộ Arm =
    // QSh⁻¹·(R·QAn) — ĐÃ là quay cục bộ thật (khớp vai không đổi) → KHÔNG được nhân thêm Rloc (nhân thêm = quay hai lần: tay rơi vào váy).
    const WSr = about(WS.pos[H]), W0r = about(W00), v = solve(vadd(WSr, vscl(vsub(W0r, WSr), sWt)), qmul(sw.R, qSlerp(WS.q[H], W0.q[H], sWt)), { frame: sw.R });
    // solve() FK trên bộ xương THẬT (locN.Q[A] = QSh⁻¹·QAn) nên thế giới của nó chính là thế giới thật: đích truyền vào (= đã quay quanh vai)
    // và mọi giá trị nó ghi vào r (r.Wt, r.Es) ĐÃ là toạ độ thật → KHÔNG quay lại lần nữa (đã lỗi như vậy: đích lệch ≈ một vectơ đẩy →
    // khoá đúng mà nướng không bao giờ khớp, G5 «cổ tay lệch đích trộn» 31 mm).
    return { RAn: v.RAn, RFn: v.RFn, RHn: v.RHn };
  };
  let sol, res = null; const addVec = [0, 0, 0];
  if (t5on) for (let c = 0; c < 3; c++) pushV[c] = p5.p[c];       // vectơ đẩy của lưới — nguồn đẩy DUY NHẤT (vùng dốc: compose tắt dần theo 1 − w)
  sol = compose();
  // Đo lại bàn tay của tư thế sau ghép trên khối thân ĐÚNG tư thế đó (ngoài vùng tiếp xúc + vùng dốc; w = 1 không đo — tay đúng điểm gốc):
  // đạt khi độ sâu ≤ độ sâu bản gốc có chủ ý − 3 mm, và (bản gốc không xuyên) không còn điểm ở trong / hở ≥ 8 mm. Không đạt → tính ĐẨY THÊM
  // cần thiết (addVec) để lưới 60 Hz cộng vào raw rồi làm mượt lại — KHÔNG cộng thẳng vào khoá (đã thử: khoá ở khung chỉ né được cộng mà
  // khung vùng dốc không → vectơ đẩy nhảy 3–4 cm ngay mép, nướng không hội tụ).
  if (t5on && w < 1 - 1e-12 && (p5.w5 >= 0.05 || p5.any)) {          // p5.any: vòng lưới T5 bắt buộc đo cả khung mép có trọng số nhỏ
    const dB = baseDepth(p5.dO || 0), p0 = Math.hypot(p5.p[0], p5.p[1], p5.p[2]);
    const locX = { T: locA.T, S: locA.S, Q: locA.Q.slice() }; locX.Q[A] = sol.RAn; locX.Q[F] = sol.RFn; locX.Q[H] = sol.RHn;
    const WX = worldAt(aLod, locX);
    bodyAt(WX);
    const d5 = handDepth(skin(SETC.hand[s].sub, WX), radial(WX.pos[H], hips), null, STRICT);
    const tgt = Math.max(0, dB - T5.refMargin);          // độ sâu ĐÍCH = mốc gốc − 2 cm (không nhỏ hơn 0)
    res = d5.depth - tgt;                                 // > 0 = tay sâu hơn đích
    // ĐẠT: bản gốc có chủ ý ấn tay vào → độ sâu ≤ (mốc gốc − 2 cm); mốc quá nông / bản gốc KHÔNG xuyên → bàn tay nằm ngoài hẳn (không điểm nào
    // ở trong) và hở ≥ 4 mm. (Lỗi cũ: so «độ sâu ≤ −6 mm» cả khi mốc = 0 — tay nằm ngoài có độ sâu 0 nên không bao giờ đạt → lưới cộng đẩy
    // vô ích mỗi vòng: 9 cm cho một chỗ xuyên 1,5 cm.)
    const ok = tgt > 0 ? d5.depth <= tgt : (!d5.inside && d5.minNd >= T5.clear * 0.5);
    const dir = d5.inside && d5.dir ? d5.dir : (p0 > 1e-4 ? vscl(p5.p, 1 / p0) : (d5.dir || [0, 0, 1]));   // còn điểm ở trong → đẩy theo hướng lối ra đo ở TƯ THẾ NÀY; không thì theo hướng đẩy của lưới
    const add = ok ? 0 : Math.min(0.06, Math.max(0, d5.depth - tgt + 0.004) + (tgt > 0 ? 0 : Math.max(0, T5.clear - Math.min(d5.minNd, T5.clear))) + 0.002) * Math.min(1, p5.w5 * 1.25);
    for (let c = 0; c < 3; c++) addVec[c] = dir[c] * add;
    r.t5 = { w5: p5.w5, push: Math.hypot(pushV[0], pushV[1], pushV[2]), pushVec: pushV.slice(), res, ok, need: add, addVec, inside: d5.inside, minNd: d5.minNd, unst: d5.unst || 0, swung: r.swung, elbow: fold5, contact: w > 1e-12 };
  } else if (t5on) r.t5 = { w5: p5.w5, push: Math.hypot(pushV[0], pushV[1], pushV[2]), pushVec: pushV.slice(), res: null, ok: true, need: 0, addVec, inside: 0, minNd: 0, unst: 0, swung: r.swung, elbow: fold5, contact: w > 1e-12 };
  const QFn = qmul(qmul(W0.q[Sh], sol.RAn), sol.RFn);
  r.QHint = qmul(QFn, sol.RHn);                 // hướng bàn tay toàn cục mong muốn sau khi ghi (đã kẹp hạn)
  r.q = { Arm: sol.RAn, ForeArm: sol.RFn, Hand: sol.RHn }; r.locA = locA;
  const locF = { T: locA.T, S: locA.S, Q: locA.Q.slice() }; locF.Q[A] = r.q.Arm; locF.Q[F] = r.q.ForeArm; locF.Q[H] = r.q.Hand;
  r.W = worldAt(aLod, locF);
  if (r.swung && w > 1e-12) r.clear = Math.min(segDist(S, r.W.pos[F], spineA, spineB)[2], segDist(r.W.pos[F], r.W.pos[H], spineA, spineB)[2]);   // vùng dốc có nền né: khoảng cách trục sống đo lại ở khung thật
    if (w <= 1e-12) {                             // không có IK tiếp xúc: đích = vị trí T5 (hoặc cổ tay tự nhiên)
    r.Es = r.W.pos[F]; r.elbow = fold5; r.d = vdist(sol.Wt, S); r.Wt = sol.Wt; r.clear = Math.min(segDist(S, r.Es, spineA, spineB)[2], segDist(r.Es, sol.Wt, spineA, spineB)[2]);
    const fw = vnorm(vsub(r.W.pos[H], r.W.pos[F])); r.wrist = Math.acos(clamp(vdot(fw, qrot(r.W.q[H], hAx)), -1, 1));
  }
  if (!ov) cache.set(ck, r);
  return r;
}

// ------------------------------------------------------------------ A5) lưới 60 Hz → T5
{
  const T5R = buildT5(!has('--depth-only'));
  tick(`xong lưới T5 60 Hz (${T5R.frames} khung, ${T5R.seconds} s${T5R.refine ? `, ${T5R.iterTot} vòng, đẩy lớn nhất ${T5R.pushMaxCm} cm (raw ≤ ${T5R.rawMaxCm}), mở rộng vùng né ${T5R.rampGrow} khung, còn ${T5R.unresolvedFrames} khung chưa đạt (tiêu chí chặt)` : ''})`);
  t5Report();
  // --debug-sign "clip:t" : thử phép «khoảng cách CÓ DẤU tới bề mặt gần nhất theo pháp tuyến mặt tam giác» — in dấu tại các điểm chắc chắn
  // Ở TRONG thân (khớp Hips / Spine / Head / cổ, giữa đùi, giữa cẳng chân). Nếu mọi điểm trong thân cùng dấu → pháp tuyến mặt đáng tin.
  if (flag('--debug-sign', '')) {
    const [cn, ts] = flag('--debug-sign', '').split(':'), p0 = Object.values(PLAN).find((x) => x.clip.name === cn), t0 = +ts;
    const W0 = worldAt(oLod, localAt(oLod, p0.clip, t0)); bodyAt(W0);
    const P = BODY.src.out, TRI = BODY.tri;
    const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
    const probe = (nm, pt) => {
      const r = nearestSurf(pt[0], pt[1], pt[2]);
      if (r.t < 0) { say(`[debug-sign] ${cn} t=${t0} · ${nm.padEnd(14)}: không có bề mặt trong ${T5.far * 100} cm`); return; }
      const a = TRI[r.t * 3], b = TRI[r.t * 3 + 1], c = TRI[r.t * 3 + 2];
      const n = vnorm(vcross([P[b * 3] - P[a * 3], P[b * 3 + 1] - P[a * 3 + 1], P[b * 3 + 2] - P[a * 3 + 2]], [P[c * 3] - P[a * 3], P[c * 3 + 1] - P[a * 3 + 1], P[c * 3 + 2] - P[a * 3 + 2]]));
      const s = (pt[0] - r.cx) * n[0] + (pt[1] - r.cy) * n[1] + (pt[2] - r.cz) * n[2];
      say(`[debug-sign] ${cn} t=${t0} · ${nm.padEnd(14)} cách bề mặt ${Math.sqrt(r.d2 * 100).toFixed(1)} cm (≥ 0) · có dấu theo pháp tuyến mặt: ${(s * 100).toFixed(1)} cm · phần ${PARTNAME[BODY.tpart[r.t]]}`);
    };
    for (const [nm, i] of [['Hips', J.Hips], ['Spine', J.Spine], ['Head', J.Head], ['neck', J.neck], ['vai trái', NODE.LeftShoulder], ['cổ tay trái', NODE.LeftHand]]) if (i >= 0) probe(nm, W0.pos[i]);
    probe('giữa đùi trái', mid(W0.pos[J.LU], W0.pos[J.LL])); probe('giữa cẳng trái', mid(W0.pos[J.LL], W0.pos[J.LF])); probe('giữa hông–đùi T', mid(W0.pos[J.Hips], W0.pos[J.LU]));
    fs.mkdirSync(WORK, { recursive: true }); fs.writeFileSync(path.join(WORK, 'run-depth.log'), LOG.join('\n') + '\n'); process.exit(0);
  }
  // --debug-t "clip:side:t0:t1;..." : soi chuỗi thời điểm quanh một chỗ — w, w5, vectơ đẩy, quay cục bộ từng kênh so với clip, bước giữa hai thời điểm
  for (const sp of flag('--debug-t', '').split(';').filter(Boolean)) {
    const [cn, sd, a0, a1] = sp.split(':'), p = Object.values(PLAN).find((x) => x.clip.name === cn), dt = +flag('--dt', '0.0083333333');
    if (!p) die('không có clip ' + cn);
    const g = p.t5[sd]; let prev = null;
    for (let t = +a0; t <= +a1 + 1e-9; t += dt) {
      const r = ikAt(p, sd, t), g5 = g.at(t), kk = Math.min(g.n - 1, g5.k), pl = Math.hypot(g5.p[0], g5.p[1], g5.p[2]);
      say(`[debug-t] ${cn} ${sd} t=${t.toFixed(5)} w=${r.w.toFixed(4)} w5=${g5.w5.toFixed(3)} |đẩy|=${(pl * 100).toFixed(2)} cm hướng=${g5.p.map((x) => x.toFixed(2)).join(',')} swung=${r.swung} kẹp=${deg(r.clampRad)} reach=${r.reach} pole=${r.pole} · lưới khung ${kk}: trước-né sâu=${(g.dC[kk] * 100).toFixed(2)} gốc=${(g.dO[kk] * 100).toFixed(2)} bật=${g.a[kk]} · đo lại: ${r.t5 ? `sâu=${(r.t5.res * 100).toFixed(2)} cm ok=${r.t5.ok} trong=${r.t5.inside} hở=${(r.t5.minNd * 100).toFixed(2)} cm cần-thêm=${(r.t5.need * 100).toFixed(2)} cm` : 'T5 tắt'} · quay cục bộ so clip: ${BONES.map((b) => `${b} ${deg(qAngle(r.locA.Q[NODE[sd + b]], r.q[b]))}`).join(' · ')} · bước từ thời điểm trước: ${prev ? BONES.map((b) => deg(qAngle(prev.q[b], r.q[b])).replace('−', '-')).join(' · ') : '-'}`);
      prev = r;
    }
  }
  // --debug-grid "clip:side:k0:k1;..." : soi mảng lưới 60 Hz theo KHUNG (chỉ để chẩn đoán — không đổi kết quả)
  for (const sp of flag('--debug-grid', '').split(';').filter(Boolean)) {
    const [cn, sd, a0, a1] = sp.split(':'), p = Object.values(PLAN).find((x) => x.clip.name === cn);
    if (!p) die('không có clip ' + cn);
    const g = p.t5[sd];
    say(`[debug-grid] ${cn} ${sd} n=${g.n} unres=${g.unres} iters=${g.iters} exMax=${(g.exMax * 100).toFixed(2)} cm · cột: k t dO dOr dC w1 a w5 |raw| |push| ex res ok`);
    for (let k = a0 === 'bad' ? 0 : Math.max(0, +a0); k <= (a0 === 'bad' ? g.n - 1 : Math.min(g.n - 1, +a1)); k++) {
      const r = ikAt(p, sd, g.t[k]);
      if (a0 === 'bad' && g.ok[k] && (g.w5[k] >= 1 - 1e-9 || g.w5[k] <= T5.eps)) continue;      // 'bad' = chỉ in khung chưa đạt / khung mép
      const q = g.at(g.t[k]); STRICT = true; const rs = ikSolve(p, sd, g.t[k], true, { w5: q.w5, dO: q.dO, p: q.p, any: true }); STRICT = false;
      say(`[debug-grid] ${cn} ${sd} k=${k} t=${g.t[k].toFixed(4)} dO=${(g.dO[k] * 100).toFixed(2)} dOr=${(g.dOr[k] * 100).toFixed(2)} dC=${(g.dC[k] * 100).toFixed(2)} w1=${g.w1[k].toFixed(3)} a=${g.a[k]} w5=${g.w5[k].toFixed(4)} raw=${(Math.hypot(g.raw[k * 3], g.raw[k * 3 + 1], g.raw[k * 3 + 2]) * 100).toFixed(2)} push=${(Math.hypot(g.push[k * 3], g.push[k * 3 + 1], g.push[k * 3 + 2]) * 100).toFixed(2)} ex=${(g.ex[k] * 100).toFixed(2)} res=${(g.res[k] * 100).toFixed(2)} ok=${g.ok[k]} · bản cuối: ${r.t5 ? `w5=${r.t5.w5.toFixed(3)} sâu=${(r.t5.res * 100).toFixed(2)} trong=${r.t5.inside} hở=${(r.t5.minNd * 100).toFixed(2)} ok=${r.t5.ok}` : 'T5 tắt'} · CHẶT: ${rs.t5 ? `sâu=${(rs.t5.res * 100).toFixed(2)} trong=${rs.t5.inside} bất ổn=${rs.t5.unst} hở=${(rs.t5.minNd * 100).toFixed(2)} ok=${rs.t5.ok}` : 'T5 tắt'}`);
    }
  }
  // --debug-bodydiff "clip:side;..." : so độ sâu bàn tay rig kéo dài TỰ NHIÊN đo trên khối thân của rig GỐC (cách lưới đang làm ở khung không tiếp xúc)
  // với đo trên khối thân của chính rig kéo dài (cách cổng đo bản cuối) — chỉ để chẩn đoán
  for (const sp of flag('--debug-bodydiff', '').split(';').filter(Boolean)) {
    const [cn, sd] = sp.split(':'), p = Object.values(PLAN).find((x) => x.clip.name === cn);
    if (!p) die('không có clip ' + cn);
    const H = NODE[sd + 'Hand'], gg = p.t5[sd]; let n0 = 0, nDiff = 0, nFlip = 0, maxDiff = 0, maxMove = 0; const ex = [];
    for (let k = 0; k < gg.n; k++) {
      const t = gg.t[k]; if (gg.w1[k] > 1e-12) continue;
      const W0 = worldAt(oLod, localAt(oLod, p.clip, t)), WS = worldAt(aLod, localAt(aLod, p.clip, t)), hips = W0.pos[NODE.Hips];
      bodyAt(W0); const A = BODY.src.out.slice(), dA = handAt(WS, SETC, sd, hips).depth; bodyAt(WS); const B = BODY.src.out; let mv = 0;
      for (let i = 0; i < B.length; i += 3) mv = Math.max(mv, Math.hypot(B[i] - A[i], B[i + 1] - A[i + 1], B[i + 2] - A[i + 2]));
      maxMove = Math.max(maxMove, mv); const dB = handAt(WS, SETC, sd, hips).depth;
      n0++; const df = Math.abs(dA - dB); if (df > 0.002) { nDiff++; if (ex.length < 12) ex.push(`t=${t.toFixed(3)} gốc ${cm(dA)} / kéo dài ${cm(dB)}`); } if ((dA > T5.on) !== (dB > T5.on)) nFlip++; maxDiff = Math.max(maxDiff, df);
    }
    say(`[debug-bodydiff] ${cn} ${sd} khung không tiếp xúc ${n0} · lệch độ sâu > 2 mm ở ${nDiff} khung (lớn nhất ${cm(maxDiff)} cm) · đổi trạng thái trong/ngoài ở ngưỡng 5 mm: ${nFlip} khung · đỉnh thân dời nhiều nhất giữa hai rig ${cm(maxMove)} cm${ex.length ? ' · ví dụ: ' + ex.join(' | ') : ''}`);
  }
  // --debug-votes "clip:side:k0:k1" : số phiếu LẺ (8 tia) của từng điểm bàn tay ở tư thế bản cuối — xem chỗ nào «sát ngưỡng» (4–5 phiếu) và
  // có lật thành «trong» khi dịch điểm ± 3 mm hay không (chỉ để chẩn đoán tính ổn định của phép đo)
  for (const sp of flag('--debug-votes', '').split(';').filter(Boolean)) {
    const [cn, sd, a0, a1] = sp.split(':'), p = Object.values(PLAN).find((x) => x.clip.name === cn), J = 0.003;
    if (!p) die('không có clip ' + cn);
    const H = NODE[sd + 'Hand'];
    const votesAll = (px, py, pz, axis) => { const ax = axis[0], ay = axis[1], az = axis[2]; let ux, uy, uz; if (Math.abs(ay) < 0.9) { ux = az; uy = 0; uz = -ax; } else { ux = 0; uy = -az; uz = ay; } const l = Math.hypot(ux, uy, uz) || 1; ux /= l; uy /= l; uz /= l; const vx = ay * uz - az * uy, vy = az * ux - ax * uz, vz = ax * uy - ay * ux; let odd = 0; for (const [ct, st] of RAYCS) { castRay(px, py, pz, ct * ux + st * vx, ct * uy + st * vy, ct * uz + st * vz, T5.rayLen); if (RRES.hits & 1) odd++; } return odd; };
    const tot = { s: 0, b: [0, 0, 0, 0, 0, 0], unst: 0, unstDeep: 0, flipInside: 0, flipOutside: 0, maxUnst: 0 };
    for (let k = Math.max(0, +a0); k <= Math.min(p.t5[sd].n - 1, +a1); k++) for (const dt of [-1 / 240, 0, 1 / 240]) {
      const t = p.t5[sd].t[k] + dt, r = ikAt(p, sd, t);
      const loc = localAt(aLod, p.clip, t); for (const s2 of SIDES) for (const b of BONES) loc.Q[NODE[s2 + b]] = ikAt(p, s2, t).q[b];
      const WX = worldAt(aLod, loc); bodyAt(WX); const HP = skin(SETC.hand[sd].sub, WX), hips = WX.pos[NODE.Hips], d5 = handDepth(HP, radial(WX.pos[H], hips));
      const row = [0, 0, 0, 0, 0, 0]; let unst = 0, unstDeep = 0, maxUnst = 0, fi = 0, fo = 0;
      for (let i = 0; i < HP.length; i += 3) {
        const nr = nearestSurf(HP[i], HP[i + 1], HP[i + 2]); if (nr.t < 0) { row[0]++; continue; }
        const ax = triAxis(nr.t), od = votesAll(HP[i], HP[i + 1], HP[i + 2], ax); row[od <= 3 ? 0 : od - 3]++;
        if (od < 4 || od > 5) continue;
        let fl = 0, ndU = 0;
        for (const [dx, dy, dz] of [[J, 0, 0], [-J, 0, 0], [0, J, 0], [0, -J, 0], [0, 0, J], [0, 0, -J]]) { const o2 = votesAll(HP[i] + dx, HP[i + 1] + dy, HP[i + 2] + dz, ax); if (T5.votes <= 6 && o2 >= T5.votes && od < T5.votes) { fl = 1; ndU = Math.max(ndU, Math.sqrt(nr.d2)); } if (o2 < T5.votes && od >= T5.votes) fo++; }
        if (fl) { unst++; fi++; maxUnst = Math.max(maxUnst, ndU); if (ndU >= 0.015) unstDeep++; }
      }
      tot.s++; for (let q = 0; q < 6; q++) tot.b[q] += row[q]; tot.unst += unst; tot.unstDeep += unstDeep; tot.maxUnst = Math.max(tot.maxUnst, maxUnst); tot.flipInside += fi; tot.flipOutside += fo;
      say(`[debug-votes] ${cn} ${sd} k=${k} dt=${(dt * 1000).toFixed(1)}ms w5=${r.t5 ? r.t5.w5.toFixed(3) : '-'} phiếu [0–3,4,5,6,7,8]=${row.join(',')} · sát ngưỡng lật thành TRONG khi dịch ±3 mm: ${unst} điểm (sâu ≥ 1,5 cm: ${unstDeep}, sâu nhất ${cm(maxUnst)}) · điểm «trong» lật ra NGOÀI khi dịch: ${fo} · phép đo thường: sâu ${cm(d5.depth)} trong ${d5.inside} hở ${cm(d5.minNd)}`);
    }
    say(`[debug-votes] TỔNG ${cn} ${sd}: ${tot.s} mẫu · điểm theo phiếu [0–3,4,5,6,7,8]=${tot.b.join(',')} · bất ổn (4–5 phiếu, lật thành trong): ${tot.unst} mẫu-điểm (trong đó sâu ≥ 1,5 cm: ${tot.unstDeep}; sâu nhất ${cm(tot.maxUnst)})`);
  }
  if (flag('--debug-t', '') || flag('--debug-grid', '') || flag('--debug-bodydiff', '') || flag('--debug-votes', '')) { fs.mkdirSync(WORK, { recursive: true }); fs.writeFileSync(path.join(WORK, 'run-depth.log'), LOG.join('\n') + '\n'); process.exit(0); }
  for (const sp of flag('--debug-depth', '').split(';').filter(Boolean)) t5Debug(sp);
  if (has('--depth-only')) {
    fs.mkdirSync(WORK, { recursive: true });
    fs.writeFileSync(path.join(WORK, 't5-before.json'), JSON.stringify({ rig: RIG, k: K, params: report.t5params, body: report.t5body, grid: report.t5grid, rows: report.t5before }, null, 1));
    fs.writeFileSync(path.join(WORK, 'run-depth.log'), LOG.join('\n') + '\n');
    const bad = report.t5before.filter((r) => r.newPenFrames > 0);
    console.log('\nDEPTH_OK ' + JSON.stringify({ rig: RIG, pairs: bad.length, frames: bad.reduce((a, r) => a + r.newPenFrames, 0), framesOutsideContact: bad.reduce((a, r) => a + r.newPenFramesOutsideContact, 0), seconds: report.t5grid.seconds })); process.exit(0);
  }
}

// tự kiểm IK: tại w = 1 FK trên rig kéo dài phải đặt cổ tay đúng ĐÍCH (cổ tay gốc, hoặc đích đã ép tầm với / gập khuỷu) và bàn tay đúng
// hướng định ghi (lỗi chỉ còn số làm tròn máy; lượng tử hoá Int16 sẽ được đo lại ở cổng G5 trên file xuất ra)
{
  let worstW = 0, worstH = 0, worstE = 0, shift = 0, n = 0, ns = 0;
  for (const p of workClips) for (const s of SIDES) for (const u of p.w[s].act) { const r = ikAt(p, s, u); if (r.w < 1 - 1e-12 || r.clampRad > 0) continue; n++;
    const loc = localAt(aLod, p.clip, u); loc.Q[NODE[s + 'Arm']] = r.q.Arm; loc.Q[NODE[s + 'ForeArm']] = r.q.ForeArm; loc.Q[NODE[s + 'Hand']] = r.q.Hand;
    const Wn = worldAt(aLod, loc), W0 = worldAt(oLod, localAt(oLod, p.clip, u));
    worstW = Math.max(worstW, vdist(Wn.pos[NODE[s + 'Hand']], r.Wt)); worstH = Math.max(worstH, qAngle(Wn.q[NODE[s + 'Hand']], r.QHint)); worstE = Math.max(worstE, vlen(vsub(Wn.pos[NODE[s + 'ForeArm']], r.Es)));
    if (r.targetShift > 1e-9) { ns++; shift = Math.max(shift, vdist(Wn.pos[NODE[s + 'Hand']], W0.pos[NODE[s + 'Hand']])); } }
  say(`tự kiểm IK (chưa lượng tử hoá, ${n} khoá w = 1 chưa kẹp cổ tay): cổ tay lệch ĐÍCH tối đa ${worstW.toExponential(1)} m · hướng bàn tay lệch hướng định ghi ${worstH.toExponential(1)} rad · khuỷu ${worstE.toExponential(1)} m${ns ? ` · ${ns} khoá đích bị ép (cổ tay lệch cổ tay GỐC tối đa ${(shift * 100).toFixed(1)} cm — có chủ đích, báo ở bảng A2)` : ''}`);
  report.ikSelfCheck = { keys: n, wristVsTarget: worstW, handVsIntended: worstH, elbow: worstE, shiftedKeys: ns, shiftMax: shift };
  if (worstW > 1e-6 || worstH > 1e-6) die('tự kiểm IK không đạt');
}

// nướng: ba kênh quay tay của MỘT bàn tay (Arm / ForeArm / Hand) → ba dãy (thời điểm, quaternion) mới.
//  1. Khoá gốc nằm ở thời điểm w > 0: thay giá trị bằng đúng giải IK tại thời điểm đó (tư thế nội suy đúng glTF tại t). Khoá gốc w = 0 giữ nguyên bit.
//  2. Thêm khoá: kiểm trên LƯỚI thời điểm = mọi khoá gộp có w > 0, rồi chia đôi dần khoảng giữa hai điểm lưới kề nhau (tới khi cách nhau
//     < MINSTEP). Tại mỗi điểm ứng viên, dựng FK trên rig kéo dài với CẢ BA kênh mang giá trị đúng như file sẽ phát (kênh có khoá đúng
//     tại đó → lấy khoá, không → nội suy giữa hai khoá kề): nếu cổ tay lệch đích > WTOL hoặc hướng bàn tay lệch > HTOL → thêm khoá tại
//     đúng thời điểm đó vào mọi kênh còn thiếu (ba kênh đều đúng → tư thế tại đó đúng). Lặp tới khi không còn điểm vượt hạn.
//     Kiểm theo SAI SỐ THẾ GIỚC của cả ba kênh CHUNG NHAU — không theo góc quay cục bộ từng kênh riêng lẻ (khi tay gốc gần thẳng, sự
//     vặn quanh trục cánh tay làm quay cục bộ đổi nhanh mà thế giới không đổi; ngược lại ba kênh cùng «trễ» một ít hợp lại thành cm).
const WTOL = 0.0005, HTOL = 0.10 * Math.PI / 180, MINSTEP = 0.0002, KEY_EPS = 0.02 * Math.PI / 180;   // MINSTEP 0,2 ms (trước 2 ms): cổng đo trung điểm của MỌI cặp khoá kề
function bakeHand(plan, s) {
  // việc của kênh b tại t: tiếp xúc (cả 3 kênh) hoặc CHỈ né váy T5 (chỉ kênh Arm quay quanh vai; ForeArm + Hand giữ nguyên bit — bàn tay theo cẳng tay)
  const wp0 = plan.w[s], g5 = plan.t5[s], wp = plan.act[s], des = new Map();
  const on = (b, t) => wp0.at(t) > 1e-12 || (b === 'Arm' && g5.at(t).w5 > T5.eps);
  const desired = (u) => { const k = u.toFixed(9); let d = des.get(k); if (!d) { d = ikAt(plan, s, u); des.set(k, d); } return d; };
  const lower = (arr, x) => { let lo = 0, hi = arr.length; while (lo < hi) { const m = (lo + hi) >> 1; if (arr[m] < x) lo = m + 1; else hi = m; } return lo; };
  const isUnion = (u) => { const i = lower(plan.U, u); return (i < plan.U.length && tEq(plan.U[i], u)) || (i > 0 && tEq(plan.U[i - 1], u)); };
  const NA = NODE[s + 'Arm'], NF = NODE[s + 'ForeArm'], NH = NODE[s + 'Hand'], C = {};
  for (const b of BONES) {
    const ch = plan.clip.channels.find((c) => c.nodeName === s + b && c.path === 'rotation');
    const T = Array.from(ch.times), Q = [], OR = [], MOD = []; let mod = 0, modW1 = 0;
    for (let i = 0; i < T.length; i++) {
      const q = qnorm(Array.from(ch.vals.subarray(i * 4, i * 4 + 4))), w = wp0.at(T[i]), m = on(b, T[i]);
      OR.push(q); Q.push(m ? desired(T[i]).q[b] : q); MOD.push(m ? 1 : 0); if (m) { mod++; if (w >= 1 - 1e-12) modW1++; }
    }
    C[b] = { T, Q, OR, MOD, n0: T.length, added: 0, extra: 0, mod, modW1 };
  }
  // giá trị của kênh tại thời điểm u theo dãy khoá hiện tại (đúng cách glTF nội suy LINEAR)
  const valueAt = (c, u) => {
    const T = c.T, lo = lower(T, u);
    if (lo < T.length && tEq(T[lo], u)) return c.Q[lo];
    if (lo > 0 && tEq(T[lo - 1], u)) return c.Q[lo - 1];
    if (lo === 0) return c.Q[0];
    if (lo >= T.length) return c.Q[T.length - 1];
    return qSlerp(c.Q[lo - 1], c.Q[lo], (u - T[lo - 1]) / (T[lo] - T[lo - 1]));
  };
  const exactAt = (c, u) => { const i = lower(c.T, u); return (i < c.T.length && tEq(c.T[i], u)) || (i > 0 && tEq(c.T[i - 1], u)); };
  const put = (c, i, u, q, isOrig) => { c.T.splice(i, 0, u); c.Q.splice(i, 0, q); c.OR.splice(i, 0, isOrig ? q : null); c.MOD.splice(i, 0, 1); };
  // MỌ NEO (xem buildWeight): tại hai đầu MỖI VÙNG thời gian có w > 0 (nơi w = 0), mọi kênh còn có khoá phía ngoài nhận một khoá mang
  // GIÁ TRỊ GỐC nội suy (lấy từ clip gốc, không phải từ mảng đang bị sửa). Không có mỏ neo thì khoá mới thêm ở đầu vùng làm cong lại đoạn
  // nội suy phía trước (thuộc vùng w = 0) dù các khoá gốc vẫn nguyên bit — mỏ neo ghim đường cong gốc tại mép vùng.
  // Mép cần neo = mép mọi VÙNG gộp (tiếp xúc ∪ né) cho kênh Arm + mép mọi VÙNG TIẾP XÚC cho cả ba kênh: khi vùng né nằm liền TRƯỚC vùng
  // tiếp xúc, mép vùng tiếp xúc không còn là mép của vùng gộp — không neo ForeArm / Hand ở đó thì khoá IK đầu vùng tiếp xúc làm cong lại
  // đoạn chỉ-nénề nó (đo được: lệch 0,5–1,8° → cổ tay lệch 2–6 mm). Ở mép mà Arm đang né, giá trị neo của Arm phải là giá trị NÉ.
  const anchorEdges = [...wp.regions, ...wp0.regions].flatMap(([lo, hi]) => [[lo, true], [hi, false]]);
  for (const [t, isLo] of anchorEdges) for (const b of BONES) {
    const c = C[b]; if (exactAt(c, t)) continue;
    if (isLo ? !(t > c.T[0] + TOL_T(t)) : !(t < c.T[c.T.length - 1] - TOL_T(t))) continue;      // phía ngoài không còn khoá của kênh → không cần neo
    if (b !== 'Arm' && !wp0.regions.some(([a, z]) => t >= a - 1e-9 && t <= z + 1e-9)) continue;      // vùng CHỈ có né váy: ForeArm / Hand không đổi → không cần neo
    const chO = plan.clip.channels.find((x) => x.nodeName === s + b && x.path === 'rotation'), t5here = b === 'Arm' && g5.at(t).w5 > T5.eps;
    put(c, lower(c.T, t), t, t5here ? desired(t).q.Arm : qnorm(evalChannel(chO, t)), !t5here); c.added++; c.anchors = (c.anchors || 0) + 1;
  }
  // sai số THẾ GIỚC của cả ba kênh cùng nội suy tại u → [cổ tay (m), bàn tay (rad)]
  const errWorld = (u) => {
    const d = desired(u), L = { T: d.locA.T, S: d.locA.S, Q: d.locA.Q.slice() };
    L.Q[NA] = valueAt(C.Arm, u); L.Q[NF] = valueAt(C.ForeArm, u); L.Q[NH] = valueAt(C.Hand, u);
    const W = worldAt(aLod, L);
    return [vdist(W.pos[NH], d.Wt), qAngle(W.q[NH], d.QHint)];
  };
  // TẬP ỨNG VIÊN kiểm — cố định, KHÔNG phụ thuộc vào việc đã thêm khoá (mỗi vòng đều kiểm lại toàn bộ):
  //   (a) mọi khoá gộp · (b) trung điểm của hai khoá gộp liên tiếp · (c) trung điểm của hai KHOÁ liên tiếp của từng kênh (tính lại mỗi vòng)
  //   (d) chẻ nhỏ thêm: trung điểm của hai điểm kề nhau trong lưới khi còn cách nhau > MINSTEP.
  //   (e) MỌI khung lưới 60 Hz có T5 (w5 > eps) — thêm 27/11 theo quyết định phiên chính 15:25: cổng A5c đo tại mọi khung ấy nhưng vòng nướng
  //       trước đây không xét, chỉ thử trung điểm. Clip gốc thưa (hero_f `idle5` trái: LeftArm 17 khoá / 14 s) → giữa hai khoá cách 133 ms
  //       công cụ chỉ đo đúng 1 điểm (11,9000 s: lệch 0,5 mm — đạt) trong khi tại khung 11,8667 s lệch thật 10,25 mm / 1,2°.
  // (a)–(c) đúng là tập thời điểm mà cổng G5 đo trên file xuất ra. Nếu chỉ lấy «trung điểm hai điểm lưới kề nhau» thì sau mỗi lần thêm khoá
  // lưới bị chẻ nhỏ, các trung điểm cũ không còn «kề nhau» và bị sót kiểm.
  const grid = new Map(); for (const t of wp.act) grid.set(t.toFixed(9), t);
  const unionMid = []; for (let i = 0; i + 1 < plan.U.length; i++) unionMid.push((plan.U[i] + plan.U[i + 1]) / 2);
  const cand = new Map(unionMid.map((u) => [u.toFixed(9), u])); for (const u of wp.act) cand.set(u.toFixed(9), u);
  for (let k = 0; k < g5.n; k++) if (g5.w5[k] > T5.eps) { const u = g5.t[k], key = u.toFixed(9); grid.set(key, u); cand.set(key, u); }
  let maxW = 0, maxH = 0, iters = 0;
  for (let iter = 0; iter < 3000; iter++) {
    iters = iter + 1; maxW = 0; maxH = 0;
    const G = [...grid.values()].sort((x, y) => x - y), ins = [], seen = new Set();
    const test = (u) => {
      const k = u.toFixed(9); if (seen.has(k)) return; seen.add(k);
      if (wp.at(u) <= 1e-12) return;
      if (BONES.every((b) => exactAt(C[b], u))) return;               // ba kênh đều có khoá đúng tại đó → tư thế đúng
      const [ew, eh] = errWorld(u);
      maxW = Math.max(maxW, ew); maxH = Math.max(maxH, eh);
      if (ew > WTOL || eh > HTOL) ins.push(u);
    };
    for (const u of cand.values()) test(u);
    for (const b of BONES) for (let i = 0; i + 1 < C[b].T.length; i++) { const a = C[b].T[i], c = C[b].T[i + 1]; if (c - a > MINSTEP) test((a + c) / 2); }
    for (let k = 0; k + 1 < G.length; k++) if (G[k + 1] - G[k] > MINSTEP) test((G[k] + G[k + 1]) / 2);
    if (!ins.length) break;
    for (const u of ins) {
      const d = desired(u), k = u.toFixed(9);
      for (const b of BONES) {
        const c = C[b];
        if (b !== 'Arm' && wp0.at(u) <= 1e-12) continue;                          // thời điểm CHỈ né váy: ForeArm / Hand không đổi → không thêm khoá
        if (exactAt(c, u) || qAngle(valueAt(c, u), d.q[b]) <= KEY_EPS) continue;   // đã đúng (hoặc đủ gần) thì không thêm
        const i = lower(c.T, u);
        c.T.splice(i, 0, u); c.Q.splice(i, 0, d.q[b]); c.OR.splice(i, 0, null); c.MOD.splice(i, 0, 1); c.added++; if (!isUnion(u)) c.extra++;
      }
      if (!grid.has(k)) grid.set(k, u);
    }
  }
  if (iters >= 3000) {
    const badT = [];
    for (const u of [...cand.keys()].map(Number).concat(C.Arm.T.slice(0, -1).map((x, i) => (x + C.Arm.T[i + 1]) / 2))) { if (wp.at(u) <= 1e-12 || BONES.every((b) => exactAt(C[b], u))) continue; const [ew, eh] = errWorld(u); if (ew > WTOL || eh > HTOL) badT.push([u, ew, eh]); }
    badT.sort((x, y) => y[1] - x[1]);
    if (has('--debug-bake') && badT.length) {          // soi khoá thật quanh chỗ lệch tệ nhất: thời điểm · * = đã đụng · góc lệch giá trị khoá so định ghi
      const tb = badT[0][0];
      say(`    [debug-bake] ${plan.key} ${VN[s]} quanh t=${tb.toFixed(5)}: w=${wp0.at(tb).toExponential(2)} w5=${g5.at(tb).w5.toFixed(3)} · vùng né ${JSON.stringify(g5.regions.map(([a, z]) => [+a.toFixed(4), +z.toFixed(4)]))} · vùng tiếp xúc ${JSON.stringify(wp0.regions.map(([a, z]) => [+a.toFixed(4), +z.toFixed(4)]))} · vùng gộp ${JSON.stringify(wp.regions.map(([a, z]) => [+a.toFixed(4), +z.toFixed(4)]))}`);
      for (const b of BONES) { const c = C[b], out = []; for (let i = 0; i < c.T.length; i++) { if (c.T[i] < tb - 0.02 || c.T[i] > tb + 0.02) continue; const d = desired(c.T[i]); out.push(`${c.T[i].toFixed(5)}${c.MOD[i] ? '*' : ''}${c.OR[i] ? 'a' : ''}:${deg(qAngle(c.Q[i], d.q[b]))}`); } say(`      ${b.padEnd(8)} ${out.join(' ')}`); }
      for (const [u, ew, eh] of badT.slice(0, 4)) { const d = desired(u); say(`      điểm lệch t=${u.toFixed(5)}: ${mm(ew * 1000)} mm / ${deg(eh)}° · w=${wp0.at(u).toExponential(2)} w5=${g5.at(u).w5.toFixed(3)} đích ${d.Wt.map((x) => x.toFixed(4))} · có khoá đúng tại đó: ${BONES.map((b) => `${b}:${exactAt(C[b], u) ? 'có' : 'không'}`).join(' ')}`); }
    }
    const b0 = badT.length ? ikAt(plan, s, badT[0][0]) : null;
    warn(`bakeHand ${plan.key} ${VN[s]}: chạm hạn 3000 vòng thêm khoá — lệch còn ${maxW.toExponential(2)} m / ${maxH.toExponential(2)} rad · ${badT.length} điểm còn lệch, tệ nhất: ${badT.slice(0, 6).map(([u, ew, eh]) => `${u.toFixed(4)}:${(ew * 1000).toFixed(1)}mm/${deg(eh)}°`).join(' ')}${b0 ? ` · tại ${badT[0][0].toFixed(4)}: w=${b0.w.toFixed(4)} T5=${b0.t5 ? `w5 ${b0.t5.w5.toFixed(4)} đẩy ${(b0.t5.push * 100).toFixed(2)} cm swung=${b0.swung}` : 'tắt'} reach=${b0.reach} pole=${b0.pole}` : ''}`);
  }
  // [debug-bake] ĐO LẠI SAU NƯỚNG tại MỌI khung lưới 60 Hz có T5 (cùng phép đo errWorld) — tập mà cổng A5c đo nhưng vòng nướng ở trên KHÔNG xét
  // (vòng nướng chỉ thử: khoá gộp, trung điểm hai khoá gộp gốc, trung điểm hai khoá kề, trung điểm hai điểm lưới ứng viên).
  if (has('--debug-bake')) {
    let ww = 0, hh = 0, kw = -1, kh = -1, n = 0, bw = 0, bh = 0;
    const br = (t) => { const T = C.Arm.T; let lo = 0, hi = T.length; while (lo < hi) { const m = (lo + hi) >> 1; if (T[m] < t) lo = m + 1; else hi = m; } if (lo <= 0 || lo >= T.length) return '-'; const i = lo - 1; return `${T[i].toFixed(5)}→${T[lo].toFixed(5)} (${((T[lo] - T[i]) * 1000).toFixed(1)} ms, quay ${deg(qAngle(C.Arm.Q[i], C.Arm.Q[lo]))}, đụng ${C.Arm.MOD[i]}/${C.Arm.MOD[lo]})`; };
    for (let k = 0; k < g5.n; k++) {
      const t = g5.t[k]; if (g5.w5[k] <= T5.eps || wp0.at(t) > 1e-12 || BONES.every((b) => exactAt(C[b], t))) continue;
      const [ew, eh] = errWorld(t); n++; if (ew > 0.001) bw++; if (eh > 0.10 * Math.PI / 180) bh++;
      if (ew > ww) { ww = ew; kw = k; } if (eh > hh) { hh = eh; kh = k; }
    }
    const ctx = (k) => { const t = g5.t[k]; return `k=${k} t=${t.toFixed(5)} w5=${g5.w5[k].toFixed(4)} đẩy ${(Math.hypot(g5.raw[k * 3], g5.raw[k * 3 + 1], g5.raw[k * 3 + 2]) * 100).toFixed(2)} cm ${g5.w5[k] < 1 - 1e-9 ? '» MÉP / DỐC' : '» w5 = 1'} · hai khoá Arm kề ${br(t)} · cách khung bật đầu / cuối: ${(() => { let a = 0, z = 0; while (a < 600 && k - a - 1 >= 0 && g5.a[k - a - 1]) a++; while (z < 600 && k + z + 1 < g5.n && g5.a[k + z + 1]) z++; return a + '/' + z; })()}`; };
    say(`    [debug-bake] ${plan.key} ${VN[s]} ĐO SAU NƯỚNG tại ${n} khung lưới có T5 (chưa có khoá đúng tại đó): cổ tay ≤ ${mm(ww)} mm (${bw} khung > 1 mm) · bàn tay ≤ ${deg(hh)}° (${bh} khung > 0,1°) · vòng nướng ${iters} · khoá thêm: ${BONES.map((b) => `${b} +${C[b].added} (${C[b].n0}→${C[b].T.length})`).join(' · ')} · vòng nướng tự đo ≤ ${mm(maxW)} / ${deg(maxH)}°`);
    if (kw >= 0) say(`        chỗ cổ tay tệ nhất: ${ctx(kw)} · vị trí cổ tay đích ${desired(g5.t[kw]).Wt.map((x) => x.toFixed(4)).join(', ')}`);
    if (kh >= 0 && kh !== kw) say(`        chỗ bàn tay tệ nhất: ${ctx(kh)}`);
  }
  // nửa cầu cùng dấu với giá trị gốc tại khoá đó (khoá thêm: với khoả trước nó) — chỉ áp cho khoá bị đụng / thêm
  for (const b of BONES) {
    const c = C[b];
    for (let i = 0; i < c.T.length; i++) { if (!c.MOD[i]) continue; const ref = c.OR[i] || (i > 0 ? c.Q[i - 1] : c.Q[1]); if (qdot(c.Q[i], ref) < 0) c.Q[i] = c.Q[i].map((x) => -x); }
  }
  return Object.fromEntries(BONES.map((b) => [b, { T: Float64Array.from(C[b].T), Q: Float64Array.from(C[b].Q.flat()), MOD: Uint8Array.from(C[b].MOD), n0: C[b].n0, n1: C[b].T.length, added: C[b].added, extra: C[b].extra, mod: C[b].mod, modW1: C[b].modW1, maxInterpWrist: maxW, maxInterpHand: maxH, iters, anchors: C[b].anchors || 0 }]));
}
const BYNAME = Object.fromEntries(Object.values(PLAN).map((p) => [p.clip.name, p]));     // tra theo TÊN clip khi ghi file (tên không trùng giữa lod và anim)
const BAKE = {};
for (const p of workClips.filter((x) => x.act)) { BAKE[p.clip.name] = {}; for (const s of SIDES) if (p.act[s].act.length) BAKE[p.clip.name][s] = bakeHand(p, s); }
if (has('--debug-bake')) { fs.mkdirSync(WORK, { recursive: true }); fs.writeFileSync(path.join(WORK, 'run-depth.log'), LOG.join('\n') + '\n'); process.exit(0); }   // chỉ soi nướng (--depth-clips + --debug-bake): dừng sau khi nướng, không ghi file model

// bảng gập cổ tay + góc khuỷu + tầm với TRƯỚC | SAU (tại mọi khoá w > 0)
say('\n=== A2) IK — đo tại mọi khoá w > 0 (trước = clip gốc trên rig gốc · sau = IK trên rig kéo dài, chưa lượng tử hoá)');
say('clip            tay  khoá w=1 / dốc · thêm khoá A/F/H · gập cổ tay max trước → sau (số khoá kẹp 75°, góc kẹp max, chóp tay dời max) · góc khuỷu trước → sau (min–max) · cách trục sống min trước → sau cm · tầm với / pole');
const ikTable = [];
for (const p of workClips) for (const s of SIDES) {
  if (!p.w[s].act.length) continue;
  const R = ikCache; const all = p.w[s].act.map((u) => ikAt(p, s, u));
  const w1 = all.filter((r) => r.w >= 1 - 1e-12), clamped = all.filter((r) => r.clampRad > 0);
  const bk = BAKE[p.clip.name][s], em = all.reduce((b, r) => (r.elbow < b.elbow ? r : b), all[0]);
  const row = { clip: p.key, side: s, keysW1: w1.length, keysRamp: all.length - w1.length, added: Object.fromEntries(BONES.map((b) => [b, bk[b].added])), keysBefore: Object.fromEntries(BONES.map((b) => [b, bk[b].n0])), keysAfter: Object.fromEntries(BONES.map((b) => [b, bk[b].n1])),
    wrist0max: Math.max(...all.map((r) => r.wrist0)), wristMax: Math.max(...all.map((r) => r.wrist)), wristUncappedMax: Math.max(...all.map((r) => r.wrist + r.clampRad)),
    clampedKeys: clamped.length, clampMax: clamped.length ? Math.max(...clamped.map((r) => r.clampRad)) : 0, tipShiftMax: Math.max(0, ...all.map((r) => r.tipShift)),
    elbow0: [Math.min(...all.map((r) => r.elbow0)), Math.max(...all.map((r) => r.elbow0))], elbow: [Math.min(...all.map((r) => r.elbow)), Math.max(...all.map((r) => r.elbow))],
    clear0: Math.min(...all.map((r) => r.clear0)), clear: Math.min(...all.map((r) => r.clear)),
    reach: [...new Set(all.map((r) => r.reach).filter(Boolean))], poleFallback: all.filter((r) => r.pole !== 'plane').length,
    shiftKeys: all.filter((r) => r.targetShift > 1e-9).length, targetShiftMax: Math.max(0, ...all.map((r) => r.targetShift)),
    elbowMinAt: { t: +em.t.toFixed(4), w: +em.w.toFixed(3), d: +em.d.toFixed(4), reach: em.reach, elbow: r2(em.elbow * 180 / Math.PI) } };
  ikTable.push(row); void R;
  say(`${p.key.padEnd(15)} ${VN[s]} ${String(row.keysW1).padStart(4)} / ${String(row.keysRamp).padStart(3)} · +${bk.Arm.added}/+${bk.ForeArm.added}/+${bk.Hand.added} (${bk.Arm.n0}→${bk.Arm.n1} · ${bk.ForeArm.n0}→${bk.ForeArm.n1} · ${bk.Hand.n0}→${bk.Hand.n1}) · cổ tay ${deg(row.wrist0max)}° → ${deg(row.wristMax)}° (kẹp ${clamped.length} khoá, max ${deg(row.clampMax)}°, chóp dời ${(row.tipShiftMax * 100).toFixed(1)} cm${row.wristUncappedMax > WRIST_LIM ? `, không kẹp sẽ ${deg(row.wristUncappedMax)}°` : ''}) · khuỷu (gập từ thẳng) ${deg(row.elbow0[0])}–${deg(row.elbow0[1])}° → ${deg(row.elbow[0])}–${deg(row.elbow[1])}° · cách sống ${cm(row.clear0)} → ${cm(row.clear)}${row.reach.length ? ` · ĐÍCH BỊ ÉP: ${row.reach.join('/')} (${row.shiftKeys} khoá, cổ tay dời tối đa ${(row.targetShiftMax * 100).toFixed(1)} cm)` : ''}${row.poleFallback ? ` · pole dự phòng ${row.poleFallback} khoá` : ''}${row.elbow[0] < ELBOW_LO || row.elbow[1] > ELBOW_HI ? ` · GÓC KHỦYU LỆ HẠN — nhỏ nhất tại ${JSON.stringify(row.elbowMinAt)}` : ''}`);
}
report.ikTable = ikTable.map((r) => ({ ...r, wrist0max: r2(r.wrist0max * 180 / Math.PI), wristMax: r2(r.wristMax * 180 / Math.PI), wristUncappedMax: r2(r.wristUncappedMax * 180 / Math.PI), clampMax: r2(r.clampMax * 180 / Math.PI), elbow0: r.elbow0.map((x) => r2(x * 180 / Math.PI)), elbow: r.elbow.map((x) => r2(x * 180 / Math.PI)) }));
const clampedRows = ikTable.filter((r) => r.clampedKeys);
report.clampedClips = [...new Set(clampedRows.map((r) => r.clip))];
if (clampedRows.length) say(`>>> CỔ TAY BỊ KẸP VỀ 75° (đánh dấu để phiên chính soi ảnh): ${clampedRows.map((r) => `${r.clip} ${VN[r.side]} ${r.clampedKeys} khoá, max ${deg(r.clampMax)}°, chóp tay dời tối đa ${(r.tipShiftMax * 100).toFixed(1)} cm`).join(' · ')}`);
{
  const near = ikTable.filter((r) => r.reach.some((x) => x.includes('quá gần vai'))), far = ikTable.filter((r) => r.reach.includes('ngoài tầm với'));
  report.targetShiftClips = [...new Set([...near, ...far].map((r) => r.clip))];
  if (near.length) say(`>>> ĐÍCH CỔ TAY BỊ ĐẨY RA KHỎI VÌ vì gập khuỷu sẽ quá ${deg(ELBOW_HI)} (cổ tay gốc quá gần vai — xương dài hơn không gập hết nổi): ${near.map((r) => `${r.clip} ${VN[r.side]} ${r.shiftKeys} khoá, cổ tay dời tối đa ${(r.targetShiftMax * 100).toFixed(1)} cm`).join(' · ')} — PHIÊN CHÍNH SOI ẢNH`);
  if (far.length) say(`>>> ĐÍCH CỔ TAY BỊ KÉO VÀO vì ngoài tầm với (chỉ ở khoá dốc, tay gốc gần thẳng): ${far.map((r) => `${r.clip} ${VN[r.side]} ${r.shiftKeys} khoá, tối đa ${(r.targetShiftMax * 100).toFixed(1)} cm`).join(' · ')}`);
}

// ------------------------------------------------------------------ A2) ghi file (lod, lod.k2 nếu có clip, anim) — áp y hệt
const VARIANTS = ['', '.lod', '.hd', '.anim', '.k2', '.hd.k2', '.lod.k2'].filter((v) => hasF(ARMS, v));
fs.mkdirSync(OUT, { recursive: true });
report.files = [];
const sharedWith = (sk, sampler, acc) => sk.root.listAnimations().some((a) => a.listSamplers().some((sm) => sm !== sampler && (sm.getInput() === acc || sm.getOutput() === acc)));
for (const v of VARIANTS) {
  const src = path.join(ARMS, RIG + v + '.glb'), dst = path.join(OUT, RIG + v + '.glb');
  const sk = await loadSk(src);
  const fi = { file: RIG + v + '.glb', bytesBefore: fs.statSync(src).size, md5Before: md5(src), clips: sk.clips.length, keysChanged: 0, intsChanged: 0, intsChangedW0: 0, addedKeys: {}, touched: [] };
  report.files.push(fi);
  if (!sk.clips.length) { fs.copyFileSync(src, dst); fi.note = 'không có clip → chép nguyên byte'; fi.bytesAfter = fs.statSync(dst).size; fi.md5After = md5(dst); say(`${fi.file}: không clip → chép nguyên (${fi.bytesBefore} B)`); continue; }
  for (const clip of sk.clips) {
    const plan = BYNAME[clip.name]; if (!plan) die(`${fi.file} có clip «${clip.name}» không có trong gốc`);
    if ((plan.clip.src === 'anim') !== (v === '.anim')) die(`${fi.file} mang clip «${clip.name}» nhưng gốc xếp nó ở ${plan.clip.src}`);
    for (const ch of clip.channels) {
      const m = ARMRE.exec(ch.nodeName || ''); if (!m || ch.path !== 'rotation') continue;
      const ref = plan.clip.channels.find((c) => c.nodeName === ch.nodeName && c.path === 'rotation');
      if (!ref || !sameBits(ch.raw, ref.raw) || ref.times.length !== ch.times.length || ch.times.some((x, i) => Math.abs(x - ref.times[i]) > 1e-9)) die(`${fi.file} ${clip.name} ${ch.nodeName}: kênh quay của ứng viên khác gốc`);
      const bk = BAKE[clip.name]?.[m[1]]; if (!bk) continue;
      const b = bk[m[2]], sampler = ch.channel.getSampler(), inAcc = sampler.getInput();
      const newT = Float32Array.from(b.T), newV = new Int16Array(b.Q.length);
      // so với mảng gốc: khoá gốc KHÔNG bị đụng (MOD = 0) chép nguyên 4 số Int16 cũ (không lượng tử hoá lại); khoá bị đụng / khoá thêm mới lượng tử hoá
      let oi = 0, changedW0 = 0, added = 0;
      for (let i = 0; i < b.n1; i++) {
        const t = b.T[i];
        if (oi < b.n0 && t === ch.times[oi]) {
          if (!b.MOD[i]) { for (let c = 0; c < 4; c++) newV[i * 4 + c] = ch.raw[oi * 4 + c]; if ((m[2] === 'Arm' ? plan.act[m[1]].at(t) : plan.w[m[1]].at(t)) > 1e-12) die(`${fi.file} ${clip.name} ${ch.nodeName}: khoá w > 0 thứ ${oi} không được đánh dấu là đã đụng`); }
          else for (let c = 0; c < 4; c++) newV[i * 4 + c] = clamp(Math.round(b.Q[i * 4 + c] * 32767), -32767, 32767);
          let same = true; for (let c = 0; c < 4; c++) if (newV[i * 4 + c] !== ch.raw[oi * 4 + c]) { same = false; fi.intsChanged++; }
          if (!same) { fi.keysChanged++; if ((m[2] === 'Arm' ? plan.act[m[1]].at(t) : plan.w[m[1]].at(t)) <= 1e-12) changedW0++; }
          oi++;
        } else {
          added++; for (let c = 0; c < 4; c++) newV[i * 4 + c] = clamp(Math.round(b.Q[i * 4 + c] * 32767), -32767, 32767); if (!(newV[i * 4] || newV[i * 4 + 1] || newV[i * 4 + 2] || newV[i * 4 + 3])) die('khoá thêm mang quaternion 0');
        }
      }
      if (oi !== b.n0) die(`${fi.file} ${clip.name} ${ch.nodeName}: thời điểm khoá gốc không còn là dãy con của khoá mới`);
      if (changedW0) die(`${fi.file} ${clip.name} ${ch.nodeName}: ${changedW0} khoá w = 0 bị đổi bit`);
      fi.intsChangedW0 += changedW0;
      if (added) fi.addedKeys[`${clip.name}.${ch.nodeName}`] = added;
      if (sharedWith(sk, sampler, inAcc)) sampler.setInput(sk.doc.createAccessor().setType('SCALAR').setArray(newT).setBuffer(sk.root.listBuffers()[0]));
      else inAcc.setArray(newT);
      if (sharedWith(sk, sampler, ch.acc)) sampler.setOutput(sk.doc.createAccessor().setType('VEC4').setArray(newV).setNormalized(true).setBuffer(sk.root.listBuffers()[0]));
      else ch.acc.setArray(newV);
      if (!fi.touched.includes(clip.name)) fi.touched.push(clip.name);
    }
  }
  const addedTotal = Object.values(fi.addedKeys).reduce((a, x) => a + x, 0);
  if (!fi.keysChanged && !addedTotal) {               // file có clip nhưng KHÔNG kênh nào của clip cần đổi → chép nguyên byte (không mã hoá lại)
    fs.copyFileSync(src, dst); fi.note = 'có clip nhưng không kênh nào cần đổi → chép nguyên byte';
    fi.bytesAfter = fs.statSync(dst).size; fi.md5After = md5(dst); if (fi.md5After !== fi.md5Before) die(`${fi.file}: chép nguyên mà md5 khác`);
    say(`${fi.file}: ${fi.bytesBefore} B · ${fi.clips} clip, không clip nào cần IK → chép nguyên byte (${fi.md5After.slice(0, 8)})`);
    continue;
  }
  sk.doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
  await io.write(dst, sk.doc);
  fi.bytesAfter = fs.statSync(dst).size; fi.md5After = md5(dst);
  say(`${fi.file}: ${fi.bytesBefore} → ${fi.bytesAfter} B · ${fi.keysChanged} khoá gốc đổi số Int16 (${fi.intsChanged} số) · thêm khoá ${addedTotal} (${Object.keys(fi.addedKeys).length} kênh) · clip đụng: ${fi.touched.join(', ')}`);
}

// ------------------------------------------------------------------ A3) cổng G5 — đo lại trên file XUẤT RA
const checks = []; let failed = 0;
const check = (name, ok, detail, warnOnly = false) => { checks.push({ name, ok: !!ok, warnOnly, detail }); if (!ok && !warnOnly) failed++; say(`${ok ? 'PASS' : warnOnly ? 'CẢNH BÁO' : 'FAIL'}  ${name}  — ${detail}`); };
say('\n=== A3) CỔNG G5 — đo trên file XUẤT RA (FK độc lập với lúc ghi; nội suy từng kênh đúng glTF)');
const nLod = await loadSk(path.join(OUT, RIG + '.lod.glb'));
const outClips = { lod: nLod.clips, anim: [], k2: [] };
if (hasF(OUT, '.anim')) outClips.anim = (await loadSk(path.join(OUT, RIG + '.anim.glb'))).clips.map((c) => mapClip(nLod, c));
if (hasF(OUT, '.lod.k2')) outClips.k2 = (await loadSk(path.join(OUT, RIG + '.lod.k2.glb'))).clips.map((c) => mapClip(nLod, c));
const candClips = { lod: aLod.clips, anim: hasF(ARMS, '.anim') ? (await loadSk(path.join(ARMS, RIG + '.anim.glb'))).clips.map((c) => mapClip(aLod, c)) : [] };   // ứng viên (chưa IK) — để so đường cong vùng w = 0
const near = (arr, x) => { let lo = 0, hi = arr.length; while (lo < hi) { const m = (lo + hi) >> 1; if (arr[m] < x) lo = m + 1; else hi = m; } return lo < arr.length ? arr[lo] - x : Infinity; };
const idxGE = (arr, x) => { let lo = 0, hi = arr.length; while (lo < hi) { const m = (lo + hi) >> 1; if (arr[m] < x) lo = m + 1; else hi = m; } return lo; };

// ------------------------------------------------------------------ đo G5. Bốn loại thời điểm, đo TÁCH RIÊNG:
//   k1 = khoá w=1 (là khoá của cả 3 kênh tay) · m1 = điểm lọt giữa hai khoá, w=1 · kr = khoá dốc (0<w<1) · mr = điểm lọt giữa hai khoá, đang dốc
const g5 = { rows: [] };
const EPS = 1e-6, RD = 180 / Math.PI, CLS = ["k1", "m1", "kr", "mr"], ELBOW_QTOL = 0.05 * Math.PI / 180;   /* ELBOW_QTOL = 0,05°: sai số góc do lượng tử hoá quaternion Int16 (~0,01°) */
const NUMK = [...CLS, ...CLS.map((c) => c + 'Wrist'), ...CLS.map((c) => c + 'Hand'), 'handOrigClean', 'handOrigDirty', 'rampOrig', 'tipMid', 'tipAfter', 'clampKeys', 'shiftKeys', 'elbowBadKey', 'elbowBadMid'];
const zero = (k) => (k === 'elbowMin' ? Infinity : k === 'elbowMax' ? -Infinity : 0);
const G = Object.fromEntries(['elbowMin', 'elbowMax', ...NUMK].map((k) => [k, zero(k)])); G.clearBad = []; G.elbowBadAt = []; G.elbowBadMidAt = [];
const MAXK = /Wrist$|Hand$|handOrig|rampOrig|tipMid|tipAfter/;

for (const plan of workClips) {
  const oc = outClips[plan.src].find((c) => c.name === plan.clip.name);
  if (!oc) { check(`G5 ${plan.key}: clip có trong file xuất ra`, false, 'thiếu'); continue; }
  for (const s of SIDES) {
    if (!plan.w[s].act.length) continue;
    const A = NODE[s + 'Arm'], F = NODE[s + 'ForeArm'], H = NODE[s + 'Hand'], wp = plan.w[s], bk = BAKE[plan.clip.name][s];
    // thời điểm đo (độc lập với lưới lúc thêm khoá): mọi khoá gộp w > 0 · điểm giữa hai khoá gộp liên tiếp · điểm giữa hai KHOÁ liên tiếp của từng kênh (kể cả khoá mới thêm)
    const T = new Set();
    for (const u of wp.act) T.add(u);
    for (let i = 0; i + 1 < plan.U.length; i++) { const m = (plan.U[i] + plan.U[i + 1]) / 2; if (wp.at(m) > 1e-12) T.add(m); }
    for (const b of BONES) for (let i = 0; i + 1 < bk[b].n1; i++) { const m = (bk[b].T[i] + bk[b].T[i + 1]) / 2; if (wp.at(m) > 1e-12) T.add(m); }
    const o = Object.fromEntries(['elbowMin', 'elbowMax', ...NUMK].map((k) => [k, zero(k)])); o.clearBad = 0; o.worst = {};
    for (const t of [...T].sort((x, y) => x - y)) {
      const w = wp.at(t); if (w <= 1e-12) continue;
      const Wo = worldAt(nLod, localAt(nLod, oc, t)), W0 = worldAt(oLod, localAt(oLod, plan.clip, t)), WS = worldAt(aLod, localAt(aLod, plan.clip, t));
      const it = ikAt(plan, s, t);
      const target = it.Wt;                                                                               // đích ĐÃ trộn theo w và đã ép tầm với / gập khuỷu nếu cần (không trộn lần hai)
      const keyAll = near(plan.U, t) < TOL_T(t);      // là thời điểm KHOÁ GỐC của clip (khoá gộp); còn lại = điểm lọt giữa hai khoá (kể cả khoá mới thêm)
      const cls = w >= 1 - 1e-12 ? (keyAll ? 'k1' : 'm1') : (keyAll ? 'kr' : 'mr');
      const we = vdist(Wo.pos[H], target), he = qAngle(Wo.q[H], it.QHint), ho = qAngle(Wo.q[H], W0.q[H]);
      const ud = vnorm(vsub(Wo.pos[F], Wo.pos[A])), fd = vnorm(vsub(Wo.pos[H], Wo.pos[F]));
      const elbow = Math.acos(clamp(vdot(ud, fd), -1, 1));                                       // góc khuỷu = gập từ thẳng (0° = duỗi thẳng)
      const e0ud = vnorm(vsub(W0.pos[F], W0.pos[A])), e0fd = vnorm(vsub(W0.pos[H], W0.pos[F])), elbowOrig = Math.acos(clamp(vdot(e0ud, e0fd), -1, 1));   // góc khuỷu của TƯ THẾ GỐC
      const elbowBad = elbow > Math.max(ELBOW_HI, elbowOrig) + ELBOW_QTOL || elbow < Math.min(ELBOW_LO, elbowOrig) - ELBOW_QTOL;      // vượt hạn mà bản gốc không vi phạm
      const sp = [W0.pos[NODE.Hips], W0.pos[NODE.Head]];
      const clear = Math.min(segDist(Wo.pos[A], Wo.pos[F], sp[0], sp[1])[2], segDist(Wo.pos[F], Wo.pos[H], sp[0], sp[1])[2]);
      o[cls]++; o[cls + 'Wrist'] = Math.max(o[cls + 'Wrist'], we); o[cls + 'Hand'] = Math.max(o[cls + 'Hand'], he);
      if (he > ((o.handWorst && o.handWorst.he) || 0)) {
        o.handWorst = { he, t: +t.toFixed(4), cls, w: +w.toFixed(3), clampDeg: +(it.clampRad * RD).toFixed(2), shiftCm: +(it.targetShift * 100).toFixed(2) };
        if (has('--debug-ik') && he > 0.003) {
          const loH = localAt(nLod, oc, t);
          say(`    [debug-hand] ${plan.key} ${VN[s]} t=${t.toFixed(4)} cls=${cls} w=${w.toFixed(3)} lệch ${deg(he)}° · kẹp cổ tay ${deg(it.clampRad)}° · đẩy đích ${(it.targetShift * 100).toFixed(2)} cm · lệch quay cục bộ so định ghi: ${BONES.map((b) => `${b} ${deg(qAngle(loH.Q[NODE[s + b]], it.q[b]))}°`).join(' · ')} · khoá quanh t: ${BONES.map((b) => { const T = bk[b].T; const i = idxGE(T, t); return `${b}[${i > 0 ? T[i - 1].toFixed(4) : '-'}|${i < T.length ? T[i].toFixed(4) : '-'}]`; }).join(' ')}`);
        }
      }
      if (!o.worst[cls] || we > o.worst[cls].we) {
        o.worst[cls] = { t: +t.toFixed(4), we, w: +w.toFixed(3) };
        if (has('--debug-ik') && (cls === 'mr' || cls === 'kr') && we > 0.005 && (o.dbgN = (o.dbgN || 0) + 1) <= 2) {
          o.dbg = true; const lo = localAt(nLod, oc, t), around = (arr) => { let i = 0; while (i < arr.length && arr[i] < t) i++; return `${i > 0 ? arr[i - 1].toFixed(4) : '−'} <t> ${i < arr.length ? arr[i].toFixed(4) : '−'}`; };
          say(`    [debug] ${plan.key} ${VN[s]} t=${t.toFixed(4)} w=${w.toFixed(4)}: ` + BONES.map((b) => `${b}: khoá quanh t ${around(bk[b].T)} · nội suy lệch định ghi ${deg(qAngle(lo.Q[NODE[s + b]], it.q[b]))}°`).join(' · ') + ` · đích ${it.Wt.map((x) => x.toFixed(4))} · ra ${Wo.pos[H].map((x) => x.toFixed(4))} · pole=${it.pole}`);
        }
      }
      if (cls === 'k1') { if (it.clampRad > 0 || it.targetShift > 1e-9) { o.clampKeys++; o.handOrigDirty = Math.max(o.handOrigDirty, ho); } else o.handOrigClean = Math.max(o.handOrigClean, ho); if (it.targetShift > 1e-9) o.shiftKeys++; }
      if (cls === 'kr' || cls === 'mr') o.rampOrig = Math.max(o.rampOrig, vdist(Wo.pos[H], W0.pos[H]));
      o.elbowMin = Math.min(o.elbowMin, elbow); o.elbowMax = Math.max(o.elbowMax, elbow); if (elbowBad) { const isK = cls === 'k1' || cls === 'kr', kk = isK ? 'key' : 'mid'; o[isK ? 'elbowBadKey' : 'elbowBadMid']++; o.elbowBadAt = o.elbowBadAt || {}; o.elbowBadAt[kk] = o.elbowBadAt[kk] || { t: +t.toFixed(4), w: +w.toFixed(3), elbow: r2(elbow * RD), orig: r2(elbowOrig * RD) }; }
      if (clear < Math.min(it.clear0, TORSO_CLEAR) - 0.001) o.clearBad++;
      o.tipMid = Math.max(o.tipMid, vdist(tipOf(WS, s), tipOf(W0, s))); o.tipAfter = Math.max(o.tipAfter, vdist(tipOf(Wo, s), tipOf(W0, s)));
    }
    for (const k of ['elbowMin', 'elbowMax', ...NUMK]) G[k] = k === 'elbowMin' ? Math.min(G[k], o[k]) : k === 'elbowMax' || MAXK.test(k) ? Math.max(G[k], o[k]) : G[k] + o[k];
    if (o.clearBad) G.clearBad.push(plan.key + ' ' + VN[s]);
    if (o.elbowBadAt?.key) G.elbowBadAt.push(`${plan.key} ${VN[s]} t=${o.elbowBadAt.key.t} w=${o.elbowBadAt.key.w}: ${o.elbowBadAt.key.elbow}° (gốc ${o.elbowBadAt.key.orig}°)`);
    if (o.elbowBadAt?.mid) G.elbowBadMidAt.push(`${plan.key} ${VN[s]} t=${o.elbowBadAt.mid.t} w=${o.elbowBadAt.mid.w}: ${o.elbowBadAt.mid.elbow}° (gốc ${o.elbowBadAt.mid.orig}°)`);
    g5.rows.push({ clip: plan.key, side: s, handWorst: o.handWorst || null, ...Object.fromEntries([...CLS, 'clampKeys', 'shiftKeys', 'clearBad', 'elbowBadKey', 'elbowBadMid'].map((k) => [k, o[k]])),
      ...Object.fromEntries(CLS.map((c) => [c + 'WristMm', r2(o[c + 'Wrist'] * 1000)])), ...Object.fromEntries(CLS.map((c) => [c + 'HandDeg', r2(o[c + 'Hand'] * RD)])),
      handOrigCleanDeg: r2(o.handOrigClean * RD), handOrigDirtyDeg: r2(o.handOrigDirty * RD), elbowMinDeg: r2(o.elbowMin * RD), elbowMaxDeg: r2(o.elbowMax * RD), rampWristVsOrigCm: r2(o.rampOrig * 100),
      tipErrMidCm: r2(o.tipMid * 100), tipErrAfterMm: r2(o.tipAfter * 1000), added: Object.fromEntries(BONES.map((b) => [b, bk[b].added])), addedAtMidpoints: Object.fromEntries(BONES.map((b) => [b, bk[b].extra])), anchors: Object.fromEntries(BONES.map((b) => [b, bk[b].anchors || 0])), interpWristMm: Object.fromEntries(BONES.map((b) => [b, r2(bk[b].maxInterpWrist * 1000)])), interpHandDeg: Object.fromEntries(BONES.map((b) => [b, r2(bk[b].maxInterpHand * RD)])), worst: o.worst });
    say(`${plan.key.padEnd(15)} ${VN[s]} · khoá w=1 ${String(o.k1).padStart(4)}: cổ tay lệch đích ${mm(o.k1Wrist)} mm, bàn tay lệch gốc ${deg(o.handOrigClean)}°${o.clampKeys ? ` (kẹp cổ tay / ép đích ${o.clampKeys} khoá → lệch gốc ${deg(o.handOrigDirty)}°)` : ''} · giữa hai khoá w=1 ${String(o.m1).padStart(4)}: cổ tay ${mm(o.m1Wrist)} mm, bàn tay ${deg(o.m1Hand)}° · khoá dốc ${String(o.kr).padStart(3)}: lệch đích trộn ${mm(o.krWrist)} mm · giữa hai khoá khi dốc ${String(o.mr).padStart(3)}: ${mm(o.mrWrist)} mm / ${deg(o.mrHand)}° · khuỷu ${deg(o.elbowMin)}–${deg(o.elbowMax)}° · xuyên thân ${o.clearBad} · chóp tay lệch gốc: GIỮA ${cm(o.tipMid)} cm → SAU ${mm(o.tipAfter)} mm`);
  }
}
// vùng w = 0 KỀ vùng IK phải giữ nguyên ĐƯỜNG CONG (không chỉ khoá): giữa mép vùng và khoá kề phía w = 0, kênh của file xuất ra phải trùng
// kênh của ứng viên (chỉ còn số lượng tử hoá Int16). Mỏ neo ở đầu hàm nướng giữ điều này.
const Z0 = { n: 0, worst: 0, bad: [] };
for (const plan of workClips) for (const s of SIDES) {
  if (!plan.act[s].act.length) continue;
  const oc = outClips[plan.src].find((c) => c.name === plan.clip.name), cc = candClips[plan.src].find((c) => c.name === plan.clip.name);
  if (!oc || !cc) continue;
  const flat = (R) => R.flatMap(([lo, hi]) => [[lo, -1], [hi, 1]]), edgesAll = flat(plan.act[s].regions), edgesC = flat(plan.w[s].regions);   // ForeArm / Hand chỉ đổi ở vùng tiếp xúc
  for (const b of BONES) {
    const edges = b === 'Arm' ? edgesAll : edgesC;
    const nn = s + b, chN = oc.channels.find((c) => c.nodeName === nn && c.path === 'rotation'), chC = cc.channels.find((c) => c.nodeName === nn && c.path === 'rotation');
    if (!chN || !chC) continue;
    for (const [te, dir] of edges) {
      const k0 = idxGE(chN.times, te), k = k0 < chN.times.length && tEq(chN.times[k0], te) ? k0 : k0 > 0 && tEq(chN.times[k0 - 1], te) ? k0 - 1 : -1;
      if (k < 0) { if (dir < 0 ? te <= chN.times[0] + TOL_T(te) : te >= chN.times[chN.times.length - 1] - TOL_T(te)) continue; Z0.bad.push(`${plan.key} ${VN[s]} ${nn}: không có khoá tại mép vùng t=${te.toFixed(4)}`); continue; }
      const nb = dir < 0 ? (k > 0 ? chN.times[k - 1] : null) : (k + 1 < chN.times.length ? chN.times[k + 1] : null);
      if (nb == null || tEq(te, nb)) continue;
      for (const f of [0.25, 0.5, 0.75, 0.95]) {
        const t = te + dir * f * Math.abs(te - nb), e = qAngle(evalChannel(chN, t), evalChannel(chC, t));
        Z0.n++; Z0.worst = Math.max(Z0.worst, e);
        if (e <= 2e-4) continue;
        Z0.bad.push(`${plan.key} ${VN[s]} ${nn} t=${t.toFixed(3)}: ${deg(e)}°`);
        if (has('--debug-ik') && (Z0.dbg = (Z0.dbg || 0) + 1) <= 4) {
          const bkD = BAKE[plan.clip.name][s][b], near = [];
          for (let i = 0; i < bkD.T.length; i++) if (bkD.T[i] >= te - 0.12 && bkD.T[i] <= te + 0.06) near.push(`${bkD.T[i].toFixed(4)}${bkD.MOD[i] ? '*' : ''}`);
          say(`    [debug-z0] ${plan.key} ${VN[s]} ${nn} mép te=${te.toFixed(4)} dir=${dir} nb=${nb.toFixed(4)} mẫu t=${t.toFixed(4)} lệch ${deg(e)}° · w=${plan.w[s].at(t).toFixed(3)} w5=${plan.t5[s].at(t).w5.toFixed(3)} · khoá quanh te (t, * = đã đụng): ${near.join(' ')}`);
        }
      }

    }
  }
}
// ------------------------------------------------------------------ A5c) cổng T5 — đo lại trên file XUẤT RA: mọi khung lưới 60 Hz có T5 + mọi khoá gộp có T5 + điểm giữa hai khoá liên tiếp (kênh đã nướng)
say('\n=== A5c) CỔNG NÉ VÁY T5 — đo trên file XUẤT RA (độ sâu bàn tay theo cùng phép đo; bàn tay của rig GỐC làm mốc)');
const t5g = { rows: [], frames: 0, newPen: 0, penAll: 0, wristK: 0, wristM: 0, hand: 0, keys: 0, mids: 0, elbowMin: Infinity, elbowMax: -Infinity, elbowBad: 0, localFH: 0, shots: [] };
if (!NO_T5) for (const plan of workClips) for (const s of SIDES) {
  const g = plan.t5[s]; if (!g.frames) continue;
  const oc = outClips[plan.src].find((c) => c.name === plan.clip.name), H = NODE[s + 'Hand'], A = NODE[s + 'Arm'], F = NODE[s + 'ForeArm'], bk = BAKE[plan.clip.name]?.[s];
  const T = new Map();
  for (let k = 0; k < g.n; k++) if (g.w5[k] > T5.eps) T.set(g.t[k].toFixed(9), g.t[k]);
  for (const u of plan.U) if (g.at(u).w5 > T5.eps) T.set(u.toFixed(9), u);
  if (bk) for (const b of ['Arm', 'ForeArm']) for (let i = 0; i + 1 < bk[b].n1; i++) { const m = (bk[b].T[i] + bk[b].T[i + 1]) / 2; if (g.at(m).w5 > T5.eps) T.set(m.toFixed(9), m); }
  const o = { clip: plan.key, side: s, frames: 0, newPen: 0, penAll: 0, beforeMaxCm: r2(Math.max(...g.dC) * 100), afterMaxCm: -1e9, wristK: 0, wristM: 0, hand: 0, elbowMin: Infinity, elbowMax: -Infinity, elbowBad: 0, keys: 0, mids: 0, t5Keys: 0, extra: 0, extraMax: 0, pushMax: 0, pushMean: 0, elbow5: [Infinity, -Infinity], worst: null, worstElbow: null, localFH: 0, rampNew: 0, worstRamp: null, raw: 0, filtered: 0, unstable: 0, sustained: 0 };
  let pushSum = 0, inhMax = 0;
  for (const t of [...T.values()].sort((x, y) => x - y)) {
    const W0 = worldAt(oLod, localAt(oLod, plan.clip, t)), Wo = worldAt(nLod, localAt(nLod, oc, t)), it = ikAt(plan, s, t), w1 = plan.w[s].at(t);
    const hp = W0.pos[NODE.Hips];                                   // thân đo trên ĐÚNG tư thế của từng rig (bản gốc → W0 · file xuất ra → Wo)
    // CỔNG (2) — PHÉP ĐO DÌM NHIỄU CÓ ĐIỀU KIỆN (phiên chính duyệt 13:55): tại mỗi thời điểm lấy 3 mẫu cách 8 ms (t − 8 ms · t · t + 8 ms)
    // cho cả rig gốc lẫn bản xuất ra. «Xuyên mới» của một mẫu = độ sâu bản xuất ra − mốc gốc tham chiếu (max của đo tại t và dOr của lưới).
    // Mẫu GIỮA vượt mốc (> 0,5 cm):
    //   · được LỌC (không tính trượt) chỉ khi CẢ 3 mẫu đều xuyên mới < 1,5 cm và trung vị ≤ 0,5 cm — nhiễu mẫu đơn nông;
    //   · «nhấp nháy nhưng sâu» (trung vị ≤ 0,5 cm nhưng có mẫu ≥ 1,5 cm) → KHÔNG lọc: tính TRƯỢT, báo riêng;
    //   · «bền» (trung vị > 0,5 cm) → TRƯỢT.
    // Số mẫu vượt mốc chưa lọc / đã lọc / trượt in ra và ghi vào ik-report.json (t5.after[].raw / filtered / unstable / sustained).
    const dT5 = 1 / 120, depthAt = (tt) => { const Wa = worldAt(oLod, localAt(oLod, plan.clip, tt)), Wb = worldAt(nLod, localAt(nLod, oc, tt)), hx = Wa.pos[NODE.Hips]; bodyAt(Wa); const oa = handDepth(skin(SETO.hand[s].sub, Wa), radial(Wa.pos[H], hx)).depth; bodyAt(Wb); const cb = handDepth(skin(SETC.hand[s].sub, Wb), radial(Wb.pos[H], hx)); return [oa, cb.depth, cb]; };
    const smp = [depthAt(Math.max(0, t - dT5)), depthAt(t), depthAt(Math.min(plan.clip.duration, t + dT5))], sSort = smp.map((x) => x[1]).sort((a, b) => a - b);
    const dO = Math.max(smp[1][0], g.at(t).dO), dc = smp[1][2], depth = smp[1][1], sMed = sSort[1], sMax = sSort[2];
    const e0 = depth - Math.max(dO, 0), eMed = sMed - Math.max(dO, 0), eMax = sMax - Math.max(dO, 0);
    const keyAll = near(plan.U, t) < TOL_T(t);
    o.frames++; o.afterMaxCm = Math.max(o.afterMaxCm, depth * 100);
    if (w1 <= 1e-12) {
      if (depth > T5.on) o.penAll++;
      if (e0 > T5.on) {
        o.raw++;
        if (eMax < T5.filtMax && eMed <= T5.on) o.filtered++;
        else { o.newPen++; if (eMed <= T5.on) o.unstable++; else o.sustained++; o.worst = o.worst || { t: +t.toFixed(4), depthCm: r2(depth * 100), origCm: r2(dO * 100), w1: +w1.toFixed(3), excessMaxCm: r2(eMax * 100), excessMedCm: r2(eMed * 100), kind: eMed <= T5.on ? 'nhấp nháy nhưng sâu (≥ 1,5 cm)' : 'bền (trung vị > 0,5 cm)' }; }
      } else inhMax = Math.max(inhMax, depth);
    } else if (e0 > T5.on) { o.rampNew++; o.worstRamp = o.worstRamp || { t: +t.toFixed(4), depthCm: r2(depth * 100), origCm: r2(dO * 100), w1: +w1.toFixed(3) }; }   // khung VÙNG DỐC (0 < w < 1): đếm + báo ở cổng A5c′
    if (w1 <= 1e-12) {                              // chỉ né (không tiếp xúc): cổ tay đúng vị trí né, bàn tay theo cẳng tay, góc khuỷu trong hạn
      const we = vdist(Wo.pos[H], it.Wt), he = qAngle(Wo.q[H], it.QHint);
      if (keyAll && we > 0.002 && (t5g.dbgW = (t5g.dbgW || 0) + 1) <= 6) {
        const loO = localAt(nLod, oc, t);
        say(`    [debug-t5w] ${plan.key} ${VN[s]} t=${t.toFixed(5)} w=${w1.toExponential(1)} w5=${it.t5 ? it.t5.w5.toFixed(4) : '-'} lệch cổ tay ${(we * 1000).toFixed(1)} mm · T5: ${it.t5 ? `đẩy ${(it.t5.push * 100).toFixed(2)} cm, thêm ${(it.t5.extra * 100).toFixed(2)} cm, ${it.t5.iters} vòng, swung=${it.swung}` : 'tắt'} · lệch quay cục bộ so định ghi: ${BONES.map((b) => `${b} ${deg(qAngle(loO.Q[NODE[s + b]], it.q[b]))}°`).join(' · ')} · khoá tại t: ${BONES.map((b) => { const c = bk?.[b]; if (!c) return `${b}:?`; const i = c.T.findIndex((x) => tEq(x, t)); return `${b}:${i >= 0 ? (c.MOD[i] ? 'đụng' : 'gốc') : 'không có'}`; }).join(' · ')} · đích ${it.Wt.map((x) => x.toFixed(4))} · ra ${Wo.pos[H].map((x) => x.toFixed(4))}`);
      }
      if (keyAll) { o.keys++; o.wristK = Math.max(o.wristK, we); } else {
        o.mids++; o.wristM = Math.max(o.wristM, we);
        // BẢNG CHẨN ĐOÁN (luôn ghi): điểm giữa nào lệch nhiều nhất — thời điểm · w · w5 · đẩy · có ở mép / dốc của vùng né không · hai khoá Arm kề
        if (we > 0.01) o.badMidW = (o.badMidW || 0) + 1;
        if (he > Math.PI / 180) o.badHand = (o.badHand || 0) + 1;
        const g5t = g.at(t), pushCm = Math.hypot(g5t.p[0], g5t.p[1], g5t.p[2]) * 100, edge = g5t.w5 < 1 - 1e-9;
        const bracket = (() => { const c = bk?.Arm; if (!c) return null; const T = c.T; let lo = 0, hi = T.length; while (lo < hi) { const m = (lo + hi) >> 1; if (T[m] < t) lo = m + 1; else hi = m; } if (lo <= 0 || lo >= T.length) return null; const i = lo - 1; return { tLo: +T[i].toFixed(5), tHi: +T[lo].toFixed(5), gapMs: +((T[lo] - T[i]) * 1000).toFixed(2), modLo: c.MOD[i], modHi: c.MOD[lo], stepDeg: r2(qAngle(Array.from(c.Q.subarray(i * 4, i * 4 + 4)), Array.from(c.Q.subarray(lo * 4, lo * 4 + 4))) * RD) }; })();
        const ctx = () => ({ t: +t.toFixed(5), w1: +w1.toExponential(1), w5: +g5t.w5.toFixed(4), pushCm: r2(pushCm), edge, clampDeg: r2(it.clampRad * RD), bracket });
        if (!o.worstMidW || we > o.worstMidW.we) o.worstMidW = { we, ...ctx() };
        if (!o.worstMidH || he > o.worstMidH.he) o.worstMidH = { he, ...ctx() };
      }
      o.hand = Math.max(o.hand, he);
      { const loO = localAt(nLod, oc, t), loC = localAt(aLod, plan.clip, t); o.localFH = Math.max(o.localFH, qAngle(loO.Q[F], loC.Q[F]), qAngle(loO.Q[H], loC.Q[H])); }   // chỉ né: ForeArm + Hand phải giữ nguyên quay cục bộ của clip
      const el = Math.acos(clamp(vdot(vnorm(vsub(Wo.pos[F], Wo.pos[A])), vnorm(vsub(Wo.pos[H], Wo.pos[F]))), -1, 1)), lo5 = it.t5 ? Math.min(T5.foldMin * it.t5.w5, it.t5.elbow) : 0;   // hạn dưới 20°·w5 — trừ khi tư thế gốc đã duỗi hơn (né không đổi góc khuỷu)
      o.elbowMin = Math.min(o.elbowMin, el); o.elbowMax = Math.max(o.elbowMax, el);
      if (el < lo5 - ELBOW_QTOL || el > T5.foldMax + ELBOW_QTOL) { o.elbowBad++; o.worstElbow = o.worstElbow || { t: +t.toFixed(4), elbowDeg: r2(el * RD), limDeg: r2(lo5 * RD), w5: it.t5 ? +it.t5.w5.toFixed(3) : 0 }; }
    }
    if (it.t5 && keyAll) { o.t5Keys++; pushSum += it.t5.push; o.pushMax = Math.max(o.pushMax, it.t5.push); if (it.t5.need > 1e-9) { o.extra++; o.extraMax = Math.max(o.extraMax, it.t5.need); } o.elbow5[0] = Math.min(o.elbow5[0], it.t5.elbow); o.elbow5[1] = Math.max(o.elbow5[1], it.t5.elbow); }
  }
  o.afterMaxCm = r2(o.afterMaxCm); o.pushMean = o.t5Keys ? r2(pushSum / o.t5Keys * 100) : 0; o.pushMax = r2(o.pushMax * 100); o.extraMax = r2(o.extraMax * 100); o.inhMaxCm = r2(inhMax * 100);
  o.elbow5 = o.elbow5[0] === Infinity ? null : o.elbow5.map((x) => r2(x * RD));
  t5g.rows.push(o); t5g.frames += o.frames; t5g.newPen += o.newPen; t5g.penAll += o.penAll; t5g.wristK = Math.max(t5g.wristK, o.wristK); t5g.wristM = Math.max(t5g.wristM, o.wristM); t5g.hand = Math.max(t5g.hand, o.hand); t5g.keys += o.keys; t5g.mids += o.mids; t5g.elbowBad += o.elbowBad; t5g.localFH = Math.max(t5g.localFH, o.localFH);
  if (o.elbowMin < Infinity) { t5g.elbowMin = Math.min(t5g.elbowMin, o.elbowMin); t5g.elbowMax = Math.max(t5g.elbowMax, o.elbowMax); }
  // thời điểm chụp cho cổng G2′ (sheet né váy): khung đẩy mạnh nhất · đang đẩy ra (dốc, w5 ≈ 0,5 lần đầu) · đang trả về (dốc, lần cuối) · trước khi né
  { let km = 0, vm = -1, ka = -1, kb = -1; for (let k = 0; k < g.n; k++) { const v = g.w5[k]; if (v > vm) { vm = v; km = k; } if (v > 0.4 && v <= 0.6) { if (ka < 0) ka = k; kb = k; } }
    t5g.shots.push({ key: plan.key, clip: plan.clip.name, src: plan.src, side: s, kind: 't5', duration: +plan.clip.duration.toFixed(4), points: [['trước khi né', +(Math.max(0, km - 30) / T5.hz).toFixed(4)], ['đang đẩy tay ra (dốc)', ka >= 0 ? +(ka / T5.hz).toFixed(4) : null], ['né váy mạnh nhất', +(km / T5.hz).toFixed(4)], ['đang trả tay về (dốc)', kb >= 0 ? +(kb / T5.hz).toFixed(4) : null]] }); }
  say(`${plan.key.padEnd(15)} ${VN[s]} · né ${g.frames} khung / ${o.t5Keys} khoá · đẩy trung bình ${o.pushMean} cm, tối đa ${o.pushMax} cm${o.extra ? ` (bổ sung ở ${o.extra} khoá, tối đa ${o.extraMax} cm)` : ''} · sâu nhất: sau IK tiếp xúc ${o.beforeMaxCm} cm → SAU ${o.afterMaxCm} cm · còn xuyên > 0,5 cm nơi T5 bật: ${o.penAll} khung — XUYÊN MỚI ${o.newPen}${o.worst ? ` (t=${o.worst.t} sâu ${o.worst.depthCm} cm, gốc ${o.worst.origCm} cm, w=${o.worst.w1})` : ''} · kế thừa bản gốc ${o.penAll - o.newPen} (sâu nhất ${o.inhMaxCm} cm) · cổ tay lệch vị trí né ≤ ${mm(o.wristK)} mm (${o.keys} khoá) / ${mm(o.wristM)} mm (${o.mids} điểm giữa) · bàn tay ${deg(o.hand)}° · quay cục bộ ForeArm/Hand lệch ${deg(o.localFH)}° · góc khuỷu ${deg(o.elbowMin)}–${deg(o.elbowMax)}° (quá hạn ${o.elbowBad}) · cổng (2): mẫu giữa vượt mốc chưa lọc ${o.raw} · đã lọc ${o.filtered}${o.filtered ? ` (${(o.filtered / o.frames * 100).toFixed(2)} % thời điểm)` : ''} · trượt ${o.newPen} = nhấp nháy nhưng sâu ${o.unstable} + bền ${o.sustained}`);
}
report.t5after = t5g.rows; report.t5shots = t5g.shots; report.t5 = { params: report.t5params, body: report.t5body, grid: report.t5grid, before: report.t5before, after: t5g.rows, shots: t5g.shots };
if (!NO_T5) {
  const sumR = (f) => t5g.rows.reduce((a, r) => a + r[f], 0), nRaw = sumR('raw'), nFil = sumR('filtered'), nUns = sumR('unstable'), nSus = sumR('sustained');
  say(`tổng T5 (chỉ bật NGOÀI vùng tiếp xúc): ${t5g.rows.length} cặp clip × tay có né · ${t5g.frames} thời điểm đo · TRƯỢT cổng (2): ${t5g.newPen} (phải = 0) = nhấp nháy nhưng sâu ≥ 1,5 cm ${nUns} + bền ${nSus} · mẫu giữa vượt mốc CHƯA lọc: ${nRaw} · ĐÃ lọc (cả 3 mẫu < 1,5 cm, trung vị ≤ 0,5 cm): ${nFil} = ${(nFil / t5g.frames * 100).toFixed(2)} % thời điểm · kế thừa bản gốc ${t5g.penAll - t5g.newPen - nFil} · cổ tay lệch vị trí né ≤ ${mm(t5g.wristK)} mm tại ${t5g.keys} khoá, ${mm(t5g.wristM)} mm tại ${t5g.mids} điểm giữa · góc khuỷu ${deg(t5g.elbowMin)}–${deg(t5g.elbowMax)}° (quá hạn ${t5g.elbowBad} khoá)`);
  t5g.filter = { rawExceed: nRaw, filtered: nFil, filteredPct: r2(nFil / t5g.frames * 100), unstableDeep: nUns, sustained: nSus, frames: t5g.frames };
  report.t5.filter = t5g.filter; report.t5.verdict2 = t5g.newPen === 0;
  check('G5-T5 (2) sau khi né váy KHÔNG còn thời điểm nào bàn tay XUYÊN MỚI > 0,5 cm nơi T5 bật (mọi khung lưới 60 Hz + khoá + điểm giữa; phép đo dìm nhiễu có điều kiện — phiên chính 13:55)', t5g.newPen === 0, `${t5g.frames} thời điểm đo · TRƯỢT ${t5g.newPen} (nhấp nháy nhưng sâu ${nUns} · bền ${nSus}) · đã lọc ${nFil} (${(nFil / t5g.frames * 100).toFixed(2)} %) · mẫu vượt mốc chưa lọc ${nRaw}` + (t5g.newPen ? ': ' + t5g.rows.filter((r) => r.newPen).sort((a, b) => b.newPen - a.newPen).slice(0, 6).map((r) => `${r.clip} ${VN[r.side]} ${r.newPen} thời điểm, t=${r.worst.t} sâu ${r.worst.depthCm} cm (gốc ${r.worst.origCm} cm) vượt mốc tối đa ${r.worst.excessMaxCm} / trung vị ${r.worst.excessMedCm} cm — ${r.worst.kind}`).join(' | ') : ''));
  check('G5-T5 cổ tay đúng VỊ TRÍ NÉ tại mọi khoá chỉ né (không tiếp xúc) ≤ 2 mm · điểm giữa ≤ 1 cm', t5g.wristK <= 0.002 && t5g.wristM <= 0.01, `${t5g.keys} khoá · lệch lớn nhất ${mm(t5g.wristK)} mm · ${t5g.mids} điểm giữa · ${mm(t5g.wristM)} mm`);
  check('G5-T5 khi chỉ né bàn tay THEO CỔNG TAY: quay cục bộ ForeArm + Hand giữ nguyên clip (≤ 0,01°) và hướng toàn cục đúng định ghi (≤ 1°)', t5g.localFH <= 0.01 * D5 && t5g.hand <= Math.PI / 180, `lệch quay cục bộ lớn nhất ${deg(t5g.localFH)}° · lệch hướng toàn cục ${deg(t5g.hand)}°`);
  check(`G5-T5 góc khuỷu (gập từ thẳng) ≤ ${deg(T5.foldMax)}° và ≥ ${deg(T5.foldMin)}°·w5 tại mọi thời điểm chỉ né (trừ khi tư thế gốc đã duỗi hơn — né không đổi góc khuỷu)`, t5g.elbowBad === 0, `${t5g.elbowBad} thời điểm quá hạn` + (t5g.elbowBad ? ': ' + t5g.rows.filter((r) => r.elbowBad).map((r) => `${r.clip} ${VN[r.side]} t=${r.worstElbow.t} ${r.worstElbow.elbowDeg}° < ${r.worstElbow.limDeg}°`).slice(0, 5).join(' | ') : ` · dãy đo ${deg(t5g.elbowMin)}–${deg(t5g.elbowMax)}°`));
  // BẢNG CLIP × KÊNH (chẩn đoán — luôn in, luôn ghi vào ik-report.json t5.after[]): chỗ gây lệch ở điểm giữa (cổ tay > 10 mm / bàn tay > 1°) ở đâu,
  // có ở mép / dốc của vùng né không, có bị kẹp cổ tay 75° không, hai khoá Arm kề thế nào; kèm số khoá tool thêm ở từng kênh và lỗi nội suy lớn nhất
  // mà CHÍNH TOOL tự đo lúc nướng (maxInterpWrist / maxInterpHand) để đối chiếu với phép đo độc lập trên file.
  for (const r of t5g.rows) {
    const bks = BAKE[r.clip.split(':')[1]]?.[r.side], ch = (b) => bks ? `${b} +${bks[b].added} (${bks[b].n0}→${bks[b].n1})` : '-';
    const w = r.worstMidW, h = r.worstMidH;
    r.badMidW = r.badMidW || 0; r.badHand = r.badHand || 0;
    say(`    [bảng T5] ${r.clip.padEnd(15)} ${VN[r.side]} · cổ tay ở điểm giữa ≤ ${mm(r.wristM).padStart(7)} mm (quá 10 mm: ${String(r.badMidW).padStart(4)}) · bàn tay ≤ ${(r.hand * RD).toFixed(2)}° (quá 1°: ${String(r.badHand).padStart(3)}) · chỗ cổ tay tệ nhất: t=${w?.t} w5=${w?.w5} đẩy ${w?.pushCm} cm ${w?.edge ? '» MÉP / DỐC của vùng né' : '» trong vùng w5 = 1'} · kẹp cổ tay ${w?.clampDeg}° · hai khoá Arm kề: ${w?.bracket ? `${w.bracket.tLo} → ${w.bracket.tHi} (cách ${w.bracket.gapMs} ms, quay ${w.bracket.stepDeg}°, đụng ${w.bracket.modLo}/${w.bracket.modHi})` : '-'} · chỗ bàn tay tệ nhất: t=${h?.t} w5=${h?.w5} ${h?.edge ? '» MÉP / DỐC' : '» w5 = 1'} · khoá thêm: ${ch('Arm')} · ${ch('ForeArm')} · ${ch('Hand')} · tool tự đo lúc nướng ≤ ${bks ? mm(bks.Arm.maxInterpWrist) : '-'} mm / ${bks ? deg(bks.Arm.maxInterpHand) : '-'}° (${bks ? bks.Arm.iters : '-'} vòng)`);
  }
}

// ------------------------------------------------------------------ A5c′) VÙNG TIẾP XÚC (không né): tay ở đúng điểm gốc của rig gốc. Đo XUYÊN MỚI so với rig gốc CÙNG TƯ THẾ bằng HAI tập điểm —
// bàn tay, và cả đoạn CỎNG TAY → BÀN TAY — tại mọi khung lưới 60 Hz + khoá gộp có w > 0 (kể cả vùng dốc). Còn > 0,5 cm là KHÔNG đạt: không nới hạn.
say('\n=== A5c′) VÙNG TIẾP XÚC (không né) — xuyên MỚI so với rig gốc cùng tư thế, đo bằng bàn tay và bằng cả đoạn cẳng tay → bàn tay');
const tcg = { rows: [], frames: 0, newHand: 0, newFore: 0, newBody: 0, newHandSide: 0, newW1: 0, newRamp: 0, maxHand: 0, maxFore: 0, shots: [] };
if (!NO_T5) for (const plan of workClips) for (const s of SIDES) {
  if (!plan.w[s].act.length) continue;
  const oc = outClips[plan.src].find((c) => c.name === plan.clip.name), H = NODE[s + 'Hand'], g = plan.t5[s];
  const T = new Map();
  for (let k = 0; k < g.n; k++) if (g.w1[k] > 1e-12) T.set(g.t[k].toFixed(9), g.t[k]);
  for (const u of plan.w[s].act) T.set(u.toFixed(9), u);
  const o = { clip: plan.key, side: s, frames: 0, w1: 0, handNew: 0, foreNew: 0, bodyNew: 0, handNewBody: 0, handNewHand: 0, handMax: 0, foreMax: 0, bodyMax: 0, handOrigMax: 0, handAfterMax: 0, foreOrigMax: 0, foreAfterMax: 0, worstHand: null, worstFore: null, w1New: 0, rampNew: 0, w1Max: 0, rampMax: 0, worstW1: null, worstRamp: null };
  for (const t of [...T.values()].sort((x, y) => x - y)) {
    const W0 = worldAt(oLod, localAt(oLod, plan.clip, t)), Wo = worldAt(nLod, localAt(nLod, oc, t)), w1 = plan.w[s].at(t), hp = W0.pos[NODE.Hips];
    o.frames++; if (w1 >= 0.999) o.w1++;
    bodyAt(W0); const dOh = Math.max(handDepth(skin(SETO.hand[s].sub, W0), radial(W0.pos[H], hp)).depth, g.at(t).dO), dOf = handDepth(skin(SETF.hand[s].orig.sub, W0), radial(W0.pos[H], hp)).depth;   // mốc gốc tay = max(đo tại t, dOr của lưới)
    bodyAt(Wo); const dch = handDepth(skin(SETC.hand[s].sub, Wo), radial(Wo.pos[H], hp)).depth, dcf = handDepth(skin(SETF.hand[s].cand.sub, Wo), radial(Wo.pos[H], hp)).depth;
    const dob = handDepth(skin(SETO.hand[s].sub, W0), radial(W0.pos[H], hp)).depth;      // TAY GỐC y nguyên nhưng đo trên THÂN CỦA BẢN SAU → tách nguyên nhân
    o.handOrigMax = Math.max(o.handOrigMax, dOh); o.handAfterMax = Math.max(o.handAfterMax, dch); o.foreOrigMax = Math.max(o.foreOrigMax, dOf); o.foreAfterMax = Math.max(o.foreAfterMax, dcf);
    const eh = dch - Math.max(dOh, 0), ef = dcf - Math.max(dOf, 0), eb = dob - Math.max(dOh, 0);
    if (dob > T5.on && eb > T5.on) { o.bodyNew++; o.bodyMax = Math.max(o.bodyMax, eb); }
    if (dch > T5.on && eh > T5.on) {
      o.handNew++; if (eb > T5.on) o.handNewBody++; else o.handNewHand++;
      const rec = { t: +t.toFixed(4), afterCm: r2(dch * 100), origCm: r2(dOh * 100), w: +w1.toFixed(3), bodyCm: r2(Math.max(0, eb) * 100) };
      if (w1 >= 0.999) { o.w1New++; if (eh >= o.w1Max) { o.w1Max = eh; o.worstW1 = rec; } } else { o.rampNew++; if (eh >= o.rampMax) { o.rampMax = eh; o.worstRamp = rec; } }
      if (eh >= o.handMax) { o.handMax = eh; o.worstHand = rec; }
    }
    if (dcf > T5.on && ef > T5.on) { o.foreNew++; if (ef >= o.foreMax) { o.foreMax = ef; o.worstFore = { t: +t.toFixed(4), afterCm: r2(dcf * 100), origCm: r2(dOf * 100), w: +w1.toFixed(3) }; } }
  }
  for (const k of ['handMax', 'foreMax', 'bodyMax', 'handOrigMax', 'handAfterMax', 'foreOrigMax', 'foreAfterMax', 'w1Max', 'rampMax']) o[k] = r2(o[k] * 100);
  tcg.rows.push(o); tcg.frames += o.frames; tcg.newHand += o.handNew; tcg.newFore += o.foreNew; tcg.maxHand = Math.max(tcg.maxHand, o.handMax); tcg.maxFore = Math.max(tcg.maxFore, o.foreMax); tcg.newBody += o.handNewBody; tcg.newHandSide += o.handNewHand; tcg.newW1 += o.w1New; tcg.newRamp += o.rampNew;
  if (o.handNew || o.foreNew) tcg.shots.push({ key: plan.key, clip: plan.clip.name, src: plan.src, side: s, kind: 'contact', duration: +plan.clip.duration.toFixed(4), points: [['vùng tiếp xúc — bàn tay xuyên mới nhiều nhất', o.worstHand ? o.worstHand.t : null], ['vùng tiếp xúc — cẳng tay→bàn tay xuyên mới nhiều nhất', o.worstFore ? o.worstFore.t : null]] });
  say(`${plan.key.padEnd(15)} ${VN[s]} · vùng tiếp xúc ${o.frames} thời điểm (khoá w = 1: ${o.w1}) · BÀN TAY: sâu nhất gốc ${o.handOrigMax} cm → SAU ${o.handAfterMax} cm · xuyên mới > 0,5 cm: ${o.handNew} — KHOÁ TIẾP XÚC w = 1: ${o.w1New} khung${o.worstW1 ? `, max ${o.w1Max} cm tại t=${o.worstW1.t} (gốc ${o.worstW1.origCm} cm; tay gốc y trên thân bản sau: ${o.worstW1.bodyCm} cm)` : ''} · VÙNG DỐC 0 < w < 1: ${o.rampNew} khung${o.worstRamp ? `, max ${o.rampMax} cm tại t=${o.worstRamp.t} w=${o.worstRamp.w}` : ''} · nguyên nhân: do THÂN/VÁY bản sau dời theo tay ${o.handNewBody} (tay gốc y nguyên cũng sâu thêm), do TAY (kẹp cổ tay / ép đích / đường dốc) ${o.handNewHand} · CỎNG TAY → BÀN TAY (chỉ báo số): sâu nhất gốc ${o.foreOrigMax} cm → SAU ${o.foreAfterMax} cm · xuyên mới > 0,5 cm: ${o.foreNew} (nhiều nhất ${o.foreMax} cm${o.worstFore ? ` tại t=${o.worstFore.t}, w=${o.worstFore.w}` : ''})`);
}
report.t5contact = { rows: tcg.rows, shots: tcg.shots };
if (!NO_T5) {
  say(`tổng VÙNG TIẾP XÚC: ${tcg.frames} thời điểm đo · BÀN TAY xuyên mới > 0,5 cm: ${tcg.newHand} khung = KHOÁ TIẾP XÚC w = 1: ${tcg.newW1} + VÙNG DỐC: ${tcg.newRamp} (nhiều nhất ${tcg.maxHand.toFixed(2)} cm; do thân/váy dời theo tay ${tcg.newBody}, do tay ${tcg.newHandSide}) · CỎNG TAY → BÀN TAY: ${tcg.newFore} khung (nhiều nhất ${tcg.maxFore.toFixed(2)} cm — CHỈ BÁO SỐ theo chỉ thị phiên chính 09:20)`);
  check('A5c′ VÙNG TIẾP XÚC (không né ở w = 1): KHÔNG còn khung XUYÊN MỚI > 0,5 cm đo bằng BÀN TAY so với rig gốc cùng tư thế (mọi khung lưới 60 Hz + khoá có w > 0, kể cả vùng dốc)', tcg.newHand === 0, `${tcg.frames} thời điểm đo · còn ${tcg.newHand} = w = 1: ${tcg.newW1} + vùng dốc: ${tcg.newRamp} (do thân/váy dời theo tay ${tcg.newBody} · do tay ${tcg.newHandSide})` + (tcg.newHand ? ': ' + tcg.rows.filter((r) => r.handNew).sort((a, b) => b.handMax - a.handMax).slice(0, 6).map((r) => `${r.clip} ${VN[r.side]} ${r.handNew} khung (w=1: ${r.w1New}, dốc: ${r.rampNew}), max ${r.handMax} cm (gốc ${r.worstHand.origCm} cm) tại t=${r.worstHand.t} w=${r.worstHand.w}`).join(' | ') : ''), true);   // CHỈ BÁO SỐ — quyết định cổng kiểm của phiên chính 11:40 (tay ở đúng điểm gốc; không sửa được bằng IK tay mà không dời điểm tiếp xúc)
  check('A5c′ VÙNG TIẾP XÚC (không né): không còn khung XUYÊN MỚI > 0,5 cm đo bằng cả đoạn CỎNG TAY → BÀN TAY — CHỈ BÁO SỐ (phiên chính 09:20: cẳng tay / tay áo dài hơn quét váy không sửa được bằng IK tay mà không phá điểm tiếp xúc)', tcg.newFore === 0, `${tcg.frames} thời điểm đo · còn ${tcg.newFore}` + (tcg.newFore ? ': ' + tcg.rows.filter((r) => r.foreNew).sort((a, b) => b.foreMax - a.foreMax).slice(0, 6).map((r) => `${r.clip} ${VN[r.side]} ${r.foreNew} khung, max ${r.foreMax} cm (gốc ${r.worstFore.origCm} cm) tại t=${r.worstFore.t} w=${r.worstFore.w}`).join(' | ') : ''), true);
}

// ------------------------------------------------------------------ A6) cổng G6 — độ mượt khi phát: mẫu 60 Hz, bước quay giữa hai khung liên tiếp của Arm / ForeArm / Hand so với clip GỐC
say('\n=== A6) CỔNG G6 — bước quay giữa hai khung liên tiếp khi phát 60 Hz (Arm / ForeArm / Hand), so với clip GỐC — TRƯỢT nếu > max(12°, 2,5 × bước lớn nhất của clip gốc)');
const G6HZ = 60, G6MIN = 12 * D5, G6K = 2.5, G6NAMES = SIDES.flatMap((s) => BONES.map((b) => s + b));
const g6 = { hz: G6HZ, minDeg: 12, factor: G6K, rows: [], shots: [] };
{
  const measure = (sk, clip) => {
    const dur = clip.duration, n = Math.floor(dur * G6HZ + 1e-6) + 1, prev = {}, st = Object.fromEntries(G6NAMES.map((k) => [k, new Float64Array(n)]));
    for (let k = 0; k < n; k++) { const L = localAt(sk, clip, Math.min(k / G6HZ, dur)); for (const key of G6NAMES) { const q = L.Q[NODE[key]]; if (prev[key]) st[key][k] = qAngle(prev[key], q); prev[key] = q; } }
    return st;
  };
  const all = [];
  for (const plan of workClips) {
    const oc = outClips[plan.src].find((c) => c.name === plan.clip.name); if (!oc) continue;
    const so = measure(nLod, oc), sg = measure(oLod, plan.clip);
    for (const key of G6NAMES) {
      let mo = 0, ko = 0, mg = 0, kg = 0;
      for (let k = 0; k < so[key].length; k++) { if (so[key][k] > mo) { mo = so[key][k]; ko = k; } if (sg[key][k] > mg) { mg = sg[key][k]; kg = k; } }
      const lim = Math.max(G6MIN, G6K * mg), row = { clip: plan.key, key, origMaxDeg: r2(mg * RD), origAt: +(kg / G6HZ).toFixed(3), outMaxDeg: r2(mo * RD), outAt: +(ko / G6HZ).toFixed(3), limitDeg: r2(lim * RD), ok: mo <= lim, note: mo > 6 && mo > 1.5 * mg ? 'bước tăng so với gốc' : '' };
      g6.rows.push(row); all.push({ ...row, k: ko, dur: plan.clip.duration });
    }
  }
  const pick = [];
  for (const a of all.filter((x) => !x.key.endsWith('Hand')).sort((x, y) => y.outMaxDeg - x.outMaxDeg)) {
    if (pick.length >= 3) break;
    if (pick.some((p) => p.clip === a.clip && Math.abs(p.outAt - a.outAt) < 0.25)) continue;
    pick.push(a);
  }
  g6.shots = pick.map((a) => ({ clip: a.clip, key: a.key, t: +a.outAt.toFixed(4), k0: Math.max(0, a.k - 3), dur: +a.dur.toFixed(4), frames: 8, hz: G6HZ, stepDeg: a.outMaxDeg, origDeg: a.origMaxDeg }));
  const bad6 = g6.rows.filter((r) => !r.ok), noted = g6.rows.filter((r) => r.note);
  say(`    ${g6.rows.length} dãy (clip đã sửa × khớp tay) · bước lớn nhất bản SAU ${Math.max(...g6.rows.map((r) => r.outMaxDeg))}°/khung · clip gốc ${Math.max(...g6.rows.map((r) => r.origMaxDeg))}°/khung · TRƯỢT ${bad6.length} · dãy bước tăng > 1,5 × gốc và > 6°: ${noted.length}`);
  for (const r of g6.rows.filter((x) => x.outMaxDeg > 12 || !x.ok || x.note).sort((a, b) => b.outMaxDeg - a.outMaxDeg).slice(0, 45)) say(`    ${r.clip.padEnd(15)} ${r.key.padEnd(13)} gốc ${String(r.origMaxDeg).padStart(6)}° (t=${r.origAt}) → SAU ${String(r.outMaxDeg).padStart(6)}° (t=${r.outAt}) · hạn ${String(r.limitDeg).padStart(6)}° ${r.ok ? '' : '← TRƯỢT'}${r.note ? ' ← ' + r.note : ''}`);
  say(`    filmstrip (8 khung quanh bước lớn nhất, mỗi rig 3 chỗ): ${g6.shots.map((x) => `${x.clip} ${x.key} t=${x.t} (${x.stepDeg}°)`).join(' · ')}`);
  report.g6 = g6;
  check(`G6 bước quay giữa hai khung 60 Hz của Arm / ForeArm / Hand ≤ max(12°, 2,5 × bước lớn nhất của clip gốc) tại mọi clip đã sửa (${g6.rows.length} dãy)`, bad6.length === 0, bad6.length ? 'TRƯỢT: ' + bad6.slice(0, 6).map((r) => `${r.clip} ${r.key} ${r.outMaxDeg}° > ${r.limitDeg}° (t=${r.outAt})`).join(' | ') : `bước lớn nhất ${Math.max(...g6.rows.map((r) => r.outMaxDeg))}°/khung · ${noted.length} dãy bước tăng so với gốc`);
}
const worstIW = Math.max(...g5.rows.flatMap((r) => Object.values(r.interpWristMm))), worstIH = Math.max(...g5.rows.flatMap((r) => Object.values(r.interpHandDeg))), sumKeys = (f) => g5.rows.reduce((a, r) => a + Object.values(r[f]).reduce((x, y) => x + y, 0), 0);
say('tổng G5: ' + `khoá w=1 ${G.k1} (cổ tay lệch đích tối đa ${mm(G.k1Wrist)} mm · bàn tay lệch hướng định ${deg(G.k1Hand)}°) · giữa hai khoá w=1 ${G.m1} (cổ tay ${mm(G.m1Wrist)} mm · bàn tay ${deg(G.m1Hand)}°) · khoá dốc ${G.kr} (cổ tay ${mm(G.krWrist)} mm) · giữa hai khoá khi dốc ${G.mr} (cổ tay ${mm(G.mrWrist)} mm · bàn tay ${deg(G.mrHand)}°) · góc khuỷu ${deg(G.elbowMin)}° … ${deg(G.elbowMax)}° (vượt hạn ${G.elbowBadKey} khoá · ${G.elbowBadMid} điểm giữa) · đích bị ép ${G.shiftKeys} khoá · khoá w=1 bị kẹp cổ tay / ép đích ${G.clampKeys}`);
report.g5 = { table: g5.rows, addedKeys: sumKeys('added'), addedAtMidpoints: sumKeys('addedAtMidpoints'), totals: Object.fromEntries(Object.entries(G).filter(([k, v]) => typeof v === 'number').map(([k, v]) => [k, /Wrist|rampOrig|tipMid|tipAfter/.test(k) ? r2(v * 1000) : /Hand|handOrig|elbow/.test(k) ? r2(v * RD) : v])), clearBad: [...new Set(G.clearBad)] };
check(`G5 cổ tay lệch đích ≤ 2 mm tại MỌI khoá w = 1 (${G.k1} khoá, ${workClips.length} clip)`, G.k1 > 0 && G.k1Wrist <= 0.002, `lệch lớn nhất ${mm(G.k1Wrist)} mm`);
check(`G5 điểm lọt giữa hai khoá ở vùng w = 1 (${G.m1} điểm): cổ tay ≤ 1 cm`, G.m1Wrist <= 0.01, `lệch lớn nhất ${mm(G.m1Wrist)} mm`);
check(`G5 cổ tay lệch đích trộn ≤ 2 mm tại mọi khoá dốc 0 < w < 1 (${G.kr} khoá; chế độ ${RAMP_MODE})`, G.krWrist <= 0.002, `lệch lớn nhất ${mm(G.krWrist)} mm`, RAMP_MODE !== 'blend', true);   // CHỈ BÁO SỐ (lệch đích ở vùng dốc) — quyết định cổng kiểm của phiên chính 11:40
check(`G5 điểm lọt giữa hai khoá khi đang dốc (${G.mr} điểm): cổ tay ≤ 1 cm (đang chuyển động — chỉ báo)`, G.mrWrist <= 0.01, `lệch lớn nhất ${mm(G.mrWrist)} mm`, true);
const hw = g5.rows.map((r) => [r, Math.max(r.k1HandDeg, r.m1HandDeg, r.krHandDeg, r.mrHandDeg)]).sort((a, b) => b[1] - a[1])[0];
check(`G5 hướng bàn tay lệch hướng định ghi ≤ 1° tại MỌI thời điểm w > 0 (${G.k1 + G.m1 + G.kr + G.mr} điểm)`, Math.max(G.k1Hand, G.m1Hand, G.krHand, G.mrHand) <= Math.PI / 180, `lệch lớn nhất ${deg(Math.max(G.k1Hand, G.m1Hand, G.krHand, G.mrHand))}° (khoá w=1 ${deg(G.k1Hand)}° · giữa hai khoá w=1 ${deg(G.m1Hand)}° · khi dốc ${deg(Math.max(G.krHand, G.mrHand))}°) · tệ nhất: ${hw[0].clip} ${VN[hw[0].side]} ${JSON.stringify(hw[0].handWorst)}`);
check(`G5 hướng bàn tay lệch GỐC ≤ 1° tại khoá w = 1 không bị kẹp cổ tay / ép đích (${G.k1 - G.clampKeys} khoá)`, G.handOrigClean <= Math.PI / 180, `lệch lớn nhất ${deg(G.handOrigClean)}°`);
say(`    (báo riêng) ${G.clampKeys} khoá w = 1 bị kẹp cổ tay 75° hoặc ép đích: bàn tay lệch GỐC tối đa ${deg(G.handOrigDirty)}° — có chủ đích, phiên chính soi ảnh`);
check(`G5 góc khuỷu (gập từ thẳng) trong [${deg(ELBOW_LO)}°, ${deg(ELBOW_HI)}°] tại MỌI KHOÁ w > 0 (${G.k1 + G.kr} khoá; trừ khi tư thế gốc ở thời điểm đó đã ngoài hạn — vùng dốc về đúng tư thế gốc)`, G.elbowBadKey === 0, `${G.elbowBadKey ? 'vi phạm ' + G.elbowBadKey + ' khoá: ' + G.elbowBadAt.slice(0, 4).join(' | ') : '0 khoá vi phạm'} · dãy đo tại khoá xem báo cáo`);
check(`G5 góc khuỷu tại ĐIỂM LỘT GIỮA HAI KHOÁ (${G.m1 + G.mr} điểm) — chỉ báo`, G.elbowBadMid === 0, G.elbowBadMid ? `${G.elbowBadMid} điểm vượt hạn do nội suy (tối đa ${Math.max(...g5.rows.map((r) => r.elbowMaxDeg)).toFixed(2)}° so với hạn ${deg(ELBOW_HI)}°): ${g5.rows.filter((r) => r.elbowBadMid).map((r) => `${r.clip} ${VN[r.side]} ${r.elbowBadMid}`).join(' · ')}` : '0 điểm vượt hạn', true);
check(`G5 cánh tay trên + cẳng tay không xuyên thân (cách trục cột sống ≥ ${TORSO_CLEAR * 100} cm, trừ khi bản gốc đã xuyên)`, G.clearBad.length === 0, G.clearBad.length ? 'vi phạm ở: ' + G.clearBad.join(', ') : '0 thời điểm vi phạm');
check(`G5 sau khi thêm khoá, nội suy giữa hai khoá của từng kênh lệch ≤ ${WTOL * 1000} mm (cổ tay) và ${(HTOL * RD).toFixed(2)}° (bàn tay) tại mọi điểm lưới`, worstIW <= WTOL * 1000 + 0.01 && worstIH <= HTOL * RD + 0.01, `lệch lớn nhất ${worstIW} mm / ${worstIH}° · thêm ${report.g5.addedKeys} khoá (trong đó ${report.g5.addedAtMidpoints} ở điểm giữa hai khoá gộp — thời điểm KHÔNG có sẵn trong dãy khoá gốc)`, true);   // CHỈ BÁO SỐ (lệch đích vùng dốc sau khi thêm khoá) — quyết định cổng kiểm của phiên chính 11:40; vùng w = 1 do kiểm «điểm lọt giữa hai khoá ≤ 1 cm» chặn
report.g5.zeroCurve = { points: Z0.n, worstRad: Z0.worst, bad: Z0.bad.slice(0, 8), anchors: g5.rows.reduce((x, r) => x + Object.values(r.anchors).reduce((p, q) => p + q, 0), 0) };
check(`G5 vùng w = 0 kề vùng IK giữ nguyên ĐƯỜNG CONG của kênh (${Z0.n} điểm giữa mép vùng và khoá kề, so với ứng viên; lệch chỉ còn lượng tử hoá ≤ 0,01°)`, Z0.bad.length === 0 && Z0.n > 0, `${Z0.n} điểm · lệch lớn nhất ${deg(Z0.worst)}° · ${g5.rows.reduce((x, r) => x + Object.values(r.anchors).reduce((p, q) => p + q, 0), 0)} mỏ neo${Z0.bad.length ? ' · LỆ: ' + Z0.bad.slice(0, 4).join(' | ') : ''}`);
check('G5 không khoá w = 1 nào bị kẹp cổ tay 75° / ép đích', G.clampKeys === 0, G.clampKeys ? `${G.clampKeys} khoá — kẹp cổ tay: ${clampedRows.map((r) => r.clip + ' ' + VN[r.side]).join(' · ') || '(không)'} · ép đích: ${report.targetShiftClips.join(' · ') || '(không)'} — PHIÊN CHÍNH SOI ẢNH` : '0 khoá', true);
check('G5 không khoá nào ngoài tầm với / quá gần vai / dùng pole dự phòng', ikTable.every((r) => !r.reach.length && !r.poleFallback), ikTable.filter((r) => r.reach.length || r.poleFallback).map((r) => r.clip + ' ' + VN[r.side] + ' ' + r.reach.join('/') + (r.poleFallback ? ` pole dự phòng ${r.poleFallback}` : '')).join(' · ') || '0', true);

// bất biến từng bit + cấu trúc so với ứng viên đầu vào + kênh cùng tên giữa các file
{
  const accBytes = (a) => Buffer.from(a.getArray().buffer, a.getArray().byteOffset, a.getArray().byteLength);
  const accInfo = (a) => ({ type: a.getType(), ct: a.getComponentType(), n: a.getNormalized(), count: a.getCount(), hash: md5buf(accBytes(a)) });
  const structOf = (sk) => ({
    nodes: sk.nodes.map((n) => `${n.getName()}|${n.listChildren().map((c) => c.getName()).join(',')}|${[...n.getTranslation(), ...n.getRotation(), ...n.getScale()].map((x) => x.toFixed(7)).join(',')}`),
    skins: sk.root.listSkins().map((s) => s.listJoints().map((j) => j.getName()).join(',') + '#' + md5buf(accBytes(s.getInverseBindMatrices()))),
    meshes: sk.root.listMeshes().map((m) => m.listPrimitives().map((p) => p.listAttributes().map((a) => a.getName() + ':' + accInfo(a).count + ':' + accInfo(a).ct + (accInfo(a).n ? 'n' : '') + ':' + accInfo(a).hash).join(' ') + '#' + (p.getIndices() ? accInfo(p.getIndices()).count + ':' + accInfo(p.getIndices()).hash : '-') + '#' + p.listTargets().map((t) => t.listAttributes().map((a) => a.getName() + ':' + accInfo(a).hash).join(' ')).join('+')).join('|')),
  });
  const glbJson = (f) => { const b = fs.readFileSync(f); return JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString('utf8')); };
  const diffKeys = (a, b, pfx = '') => { const o = []; if (typeof a !== typeof b || Array.isArray(a) !== Array.isArray(b)) return [pfx]; if (a && typeof a === 'object') { for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) o.push(...(JSON.stringify(a[k]) === JSON.stringify(b[k]) ? [] : diffKeys(a[k], b[k], pfx + '/' + k))); } else if (a !== b) o.push(pfx); return o; };
  const imgHashes = (f) => { const b = fs.readFileSync(f), j = glbJson(f), bin = 20 + b.readUInt32LE(12) + 8, out = []; for (const im of j.images || []) { if (im.bufferView == null) { out.push(im.uri || 'x'); continue; } const bv = j.bufferViews[im.bufferView]; out.push(md5buf(b.subarray(bin + (bv.byteOffset || 0), bin + (bv.byteOffset || 0) + bv.byteLength))); } return out; };
  const bad = []; let sameCh = 0, zeroN = 0; const structDiff = {};
  for (const v of VARIANTS) {
    const fa = path.join(ARMS, RIG + v + '.glb'), fb = path.join(OUT, RIG + v + '.glb');
    const a = await loadSk(fa), n = await loadSk(fb);
    if (a.clips.length !== n.clips.length) { bad.push(`${v}: số clip`); continue; }
    a.clips.forEach((c, ci) => {
      const d = n.clips[ci]; if (c.name !== d.name) bad.push(`${v}: tên clip ${ci}`);
      const plan = BYNAME[c.name], work = !!plan?.hasWork; if (!plan) bad.push(`${v}:${c.name}: clip không có trong gốc`);
      c.channels.forEach((ch, xi) => {
        const dh = d.channels[xi]; if (!dh || dh.nodeName !== ch.nodeName || dh.path !== ch.path || dh.interp !== ch.interp) { bad.push(`${v}:${c.name}:${ch.nodeName}.${ch.path}: kênh đổi vị trí / cách nội suy`); return; }
        const isArmRot = ch.path === 'rotation' && ARMRE.test(ch.nodeName || '');
        if (!isArmRot || !work) { if (sameBits(ch.acc.getArray(), dh.acc.getArray()) && sameBits(ch.channel.getSampler().getInput().getArray(), dh.channel.getSampler().getInput().getArray())) sameCh++; else bad.push(`${v}:${c.name}:${ch.nodeName}.${ch.path}: kênh KHÔNG PHẢI khoá quay tay cần đổi mà bị đổi`); return; }
        const ta = ch.channel.getSampler().getInput().getArray(), tb = dh.channel.getSampler().getInput().getArray(), va = ch.acc.getArray(), vb = dh.acc.getArray();
        let oi = 0;
        for (let i = 0; i < tb.length; i++) {
          if (oi < ta.length && tb[i] === ta[oi]) { let same = true; for (let k = 0; k < 4; k++) if (va[oi * 4 + k] !== vb[i * 4 + k]) same = false;
            const w = plan.act[ch.nodeName.startsWith('Left') ? 'Left' : 'Right'].at(ta[oi]);
            if (same && w > 1e-12) { /* khoá đổi mà lượng tử hoá ra trùng số cũ */ } else if (!same && w <= 1e-12) bad.push(`${v}:${c.name}:${ch.nodeName}: khoá không tiếp xúc / không né (w = 0) thứ ${oi} bị đổi`);
            if (w <= 1e-12) zeroN++; oi++; }
        }
        if (oi !== ta.length) bad.push(`${v}:${c.name}:${ch.nodeName}: khoá gốc không còn nguyên trong file mới`);
      });
    });
    const sa = structOf(a), sn = structOf(n), df = [...diffKeys(sa.nodes, sn.nodes, 'node'), ...diffKeys(sa.skins, sn.skins, 'skin'), ...diffKeys(sa.meshes, sn.meshes, 'mesh')];
    if (df.length) bad.push(...df.slice(0, 6).map((x) => v + x));
    const ja = glbJson(fa), jb = glbJson(fb), keep = (j) => Object.fromEntries(Object.entries(j).filter(([k]) => !['accessors', 'bufferViews', 'buffers', 'animations', 'asset', 'extensionsUsed', 'extensionsRequired'].includes(k)));
    const jd = diffKeys(keep(ja), keep(jb));
    if (jd.length) bad.push(...jd.slice(0, 6).map((x) => v + ' JSON' + x));
    const ia = imgHashes(fa), ib = imgHashes(fb); if (JSON.stringify(ia) !== JSON.stringify(ib)) bad.push(`${v}: byte ảnh texture đổi`);
    const meshN = (sk) => sk.root.listMeshes().reduce((x, m) => x + m.listPrimitives().reduce((y, p) => y + (p.getIndices() ? p.getIndices().getCount() / 3 : p.getAttribute('POSITION').getCount() / 3) + p.listTargets().length, 0), 0);
    structDiff[v] = { nodes: [a.nodes.length, n.nodes.length], joints: [a.names.length, n.names.length], verts: [a.mesh?.N ?? 0, n.mesh?.N ?? 0], trisMorph: [meshN(a), meshN(n)], textures: [(ja.textures || []).length, (jb.textures || []).length], accessors: [ja.accessors.length, jb.accessors.length], extensionsUsed: [ja.extensionsUsed, jb.extensionsUsed] };
  }
  // kênh cùng tên giữa các file
  const carry = {}; let xbad = [], xok = 0;
  for (const [k, arr] of Object.entries(outClips)) for (const c of arr) { const sig = c.channels.map((ch) => ch.nodeName + '.' + ch.path + ':' + md5buf(accBytes(ch.acc)) + ':' + md5buf(accBytes(ch.channel.getSampler().getInput()))).join('|'); const name = c.name; if (carry[name]) { if (carry[name] !== sig) xbad.push(`${name}: ${k} khác ${carry[name + '#src']}`); else xok++; } else { carry[name] = sig; carry[name + '#src'] = k; } }
  report.structure = structDiff; report.g5.zeroKeysChecked = zeroN; report.g5.otherChannelsChecked = sameCh; report.g5.crossFilePairs = xok;
  check(`G5 khoá KHÔNG tiếp xúc và KHÔNG né váy (w = 0) của kênh quay tay bất biến từng bit`, !bad.some((x) => /w = 0/.test(x) || /không còn nguyên/.test(x)), `${zeroN} khoá kiểm · ${bad.filter((x) => /w = 0|không còn nguyên/.test(x)).slice(0, 3).join(' | ') || '0 khoá bị đổi'}`);
  check('G5 mọi kênh KHÁC + clip không tiếp xúc + node + IBM + lưới + vật liệu + byte texture bất biến so với ứng viên', bad.length === 0, `${sameCh} kênh trùng bit · ${bad.length ? 'LỆ: ' + bad.slice(0, 5).join(' | ') : 'không lệch gì'}`);
  check('G5 kênh của cùng một clip giống hệt nhau giữa các file (lod / lod.k2 / anim)', xbad.length === 0, `${xok} cặp trùng bit · ${xbad.slice(0, 3).join(' | ') || '0 lệch'}`);
  const sd = Object.entries(structDiff).filter(([v]) => !['.lod', '.anim', '.lod.k2'].includes(v) && JSON.stringify(structDiff[v].accessors[0]) !== JSON.stringify(structDiff[v].accessors[1]));
  check('G5 cấu trúc file: số node / khớp / đỉnh / tam giác+morph / texture bất biến so với ứng viên đầu vào', Object.values(structDiff).every((s) => ['nodes', 'joints', 'verts', 'trisMorph', 'textures'].every((k) => s[k][0] === s[k][1])), Object.entries(structDiff).map(([v, s]) => `${v || '(near)'} node ${s.nodes[0]} khớp ${s.joints[0]} đỉnh ${s.verts[0]} accessor ${s.accessors[0]}→${s.accessors[1]}`).join(' · ') + (sd.length ? ' · file KHÔNG clip mà đổi số accessor: ' + sd.map((x) => x[0]).join(',') : ''));
}

report.gate = { decidedBy: 'phiên chính, 11:40 ngày 27/11/2026', blocking: checks.filter((c) => !c.warnOnly).map((c) => c.name), reportOnly: checks.filter((c) => c.warnOnly).map((c) => c.name),
  note: 'verdict = mọi kiểm BẮT ĐẠT đạt: (1) IK tiếp xúc · (2) né váy ngoài vùng tiếp xúc: 0 thời điểm bàn tay xuyên mới > 0,5 cm · (3) G6 · (4) bất biến · (5) tất định (so md5 2 lần chạy — ngoài tool này). Các kiểm chỉ báo số (lệch đích vùng dốc, tay / cẳng tay xuyên mới TRONG vùng tiếp xúc, kẹp cổ tay 75°, đẩy đích / pole dự phòng) được phiên chính quyết định KHÔNG chặn — số liệu vẫn đo và ghi đủ.' };
report.checks = checks; report.verdict = failed === 0; report.done = new Date().toISOString();
// thời điểm chụp cho cổng G2′ (scripts/char-arm-ikshots.mjs --mode g2): đang đưa tay lên (w ≈ 0,5) · khoá tiếp xúc đầu / giữa (khoảng dài nhất) / cuối · đang hạ tay (w ≈ 0,5)
// thời điểm chụp cho cổng G2′ (scripts/char-arm-ikshots.mjs --mode g2): MỖI clip × MỖI bàn tay một sheet — đang đưa tay lên (w ≈ 0,5) ·
// khoá tiếp xúc đầu / giữa (khoảng dài nhất) / cuối · đang hạ tay (w ≈ 0,5)
report.shots = workClips.flatMap((p) => SIDES.filter((s) => p.w[s].act.length).map((s) => {
  const wp = p.w[s], U = Array.from(p.U), nearU = (x) => U.reduce((best, u) => (Math.abs(u - x) < Math.abs(best - x) ? u : best), U[0]);
  const firstC = wp.core[0][0], lastC = wp.core[wp.core.length - 1][1];
  let longest = null; for (const [a, b] of wp.core) if (!longest || b - a > longest[1] - longest[0]) longest = [a, b];
  const ramp = (dir) => { let best = null; const lim = dir < 0 ? wp.core[0][0] : wp.core[wp.core.length - 1][1];
    for (const u of wp.act) { const w = wp.at(u); if (w >= 0.999 || w <= 0.001 || (dir < 0 ? u >= lim : u <= lim)) continue; if (!best || Math.abs(w - 0.5) < Math.abs(best.w - 0.5)) best = { t: u, w }; }
    return best ? best.t : null; };
  const raw = [['đang đưa tay lên (khoá dốc)', ramp(-1)], ['khoá tiếp xúc ĐẦU', firstC], ['khoá tiếp xúc GIỮA (khoảng dài nhất)', nearU((longest[0] + longest[1]) / 2)], ['khoá tiếp xúc CUỐI', lastC], ['đang hạ tay (khoá dốc)', ramp(+1)]];
  const pts = [];
  for (const [kind, t] of raw) { if (t == null) continue; const dup = pts.find((x) => Math.abs(x.t - t) < 1e-9); if (dup) { dup.kind += ' + ' + kind; continue; } pts.push({ kind, t: +t.toFixed(4), sides: [s], w: { [s]: +wp.at(t).toFixed(3) } }); }
  return { key: p.key, clip: p.clip.name, side: s, src: p.clip.src, duration: +p.clip.duration.toFixed(4), points: pts };
}));

console.log(`\n${failed ? 'FAIL' : 'PASS'} — ${checks.filter((c) => !c.warnOnly).length - failed}/${checks.filter((c) => !c.warnOnly).length} kiểm tra đạt · ${checks.filter((c) => c.warnOnly && !c.ok).length} cảnh báo (char-arm-ik ${RIG}, k = ${K.toFixed(6)}, ${RAMP_MODE}, ramp ${RAMP})`);
console.log('IK_OK ' + JSON.stringify({ rig: RIG, k: +K.toFixed(6), clips: workClips.map((p) => p.key), files: report.files.map((f) => [f.file, f.bytesAfter, f.md5After.slice(0, 8)]) }));
fs.mkdirSync(path.dirname(REPORT), { recursive: true }); fs.writeFileSync(REPORT, JSON.stringify(report, null, 1));
saveLog();
process.exit(failed ? 1 : 0);
