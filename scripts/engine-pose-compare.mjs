// ============================================================================
//  engine-pose-compare.mjs — so số đo của phòng đo (scripts/engine-pose-lab.mjs), in bảng, ra số cho báo cáo.
//  Việc B đợt «tỉ lệ tay». CHỈ ĐỌC JSON trong output/…/charfix/arms/engine/lab/<nhãn>/.
//
//    node scripts/engine-pose-compare.mjs --tag b1 --rigs npc_nu,… --mode b1|bits|dev --variants a,b [--free] [--json <file>]
//      --variants  mỗi biến thể «nguồn-mã» (orig-old, cand-old, orig-new, cand-new…); cần lấy ở nhãn KHÁC ghi «nhãn/biến-thể» (b1/orig-old)
//      b1    hai biến thể cùng mã (gốc vs ứng viên): cổ tay lệch bao xa + khoảng cách tới đầu / gối / đất / tay kia → phân loại
//      bits  quaternion mọi xương tay trùng từng bit? (--free: chỉ kiểm các tư thế TỰ DO của phân loại)
//      dev   ứng viên + mã sửa vs rig GỐC + mã cũ: mỗi tay TIẾP XÚC lệch bao nhiêu mm khỏi cổ tay rig gốc (≤ 5 mm), gập cổ tay, kẹp
// ============================================================================
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const LABDIR = path.join(ROOT, 'output/flora-char-2026-11-25/charfix/arms/engine/lab');
const args = process.argv.slice(2);
const flag = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const TAG = flag('--tag', 'b1'), MODE = flag('--mode', 'b1');
const RIGS = flag('--rigs', 'npc_nu,npc_villager,npc_ba,hero_f').split(',').map((s) => s.trim()).filter(Boolean);
const VARS = flag('--variants', 'orig-old,cand-old').split(',').map((s) => s.trim());
const load = (rig, v) => { const [t, vv] = v.includes('/') ? v.split('/') : [TAG, v]; const f = path.join(LABDIR, t, `data-${rig}-${vv}.json`); return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : null; };
const d3 = (a, b) => (a && b ? Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) : null);
const cm = (x) => (x == null ? '   —  ' : (x * 100).toFixed(2).padStart(6));
const mm = (x) => (x == null ? '    —' : (x * 1000).toFixed(1).padStart(7));
const bits = (a, b) => { const ua = new Uint32Array(new Float64Array(a).buffer), ub = new Uint32Array(new Float64Array(b).buffer); for (let i = 0; i < ua.length; i++) if (ua[i] !== ub[i]) return false; return true; };

// ---- phân loại (B1 — engine-poses.md): tay TIẾP XÚC theo tư thế; mọi tay khác = TỰ DO
const TOUCH = {
  seat_calm: ['R', 'L'], seat_tea_rest: ['R', 'L'], seat_tea_sip: ['R', 'L'], seat_write: ['R', 'L'], hold: ['R'],
  fly_dai_sen_1: ['R', 'L'], fly_dai_sen_3: ['L'], fly_dai_sen_5: ['R'],
  fly_ho_lo_bay_1: ['R'], fly_ho_lo_bay_2: ['R'], fly_ho_lo_bay_3: ['R'], fly_ho_lo_bay_4: ['R'], fly_ho_lo_bay_5: ['R'],
  fly_may_2: ['R'], fly_may_3: ['R'],
  imp_brace: ['R'], imp_braceWall: ['R', 'L'], imp_headHold: ['R', 'L'],
};
const isTouch = (pose, L) => (TOUCH[pose] || []).includes(L);
const rows = [];
for (const rig of RIGS) {
  const A = load(rig, VARS[0]), B = load(rig, VARS[1]);
  if (!A || !B) { console.log(`thiếu dữ liệu ${rig}: ${!A ? VARS[0] : ''} ${!B ? VARS[1] : ''}`); continue; }
  const aR = Object.values(A.poses)[0].arm.R, bR = Object.values(B.poses)[0].arm.R;
  console.log(`\n=== ${rig} · ${VARS[0]}: tay R ${cm(aR.L1)}/${cm(aR.L2)} cm · ${VARS[1]}: ${cm(bR.L1)}/${cm(bR.L2)} cm · k = ${(bR.L1 / aR.L1).toFixed(5)}`);
  if (MODE === 'bits') {
    let n = 0, bad = 0, skipped = 0;
    for (const name of Object.keys(A.poses)) {
      const qa = A.poses[name].q, qb = B.poses[name].q;
      for (const bn of new Set([...Object.keys(qa), ...Object.keys(qb)])) {
        const side = bn.startsWith('Left') ? 'L' : 'R', arm = /Arm|ForeArm|Hand|Shoulder/.test(bn);
        if (args.includes('--free') && arm && isTouch(name, side)) { skipped++; continue; }
        n++; if (!qa[bn] || !qb[bn] || !bits(qa[bn], qb[bn])) { bad++; if (bad <= 8) console.log(`  LỆCH BIT ${name} · ${bn}`); }
      }
    }
    const verdict = bad ? `LỆCH ${bad}` : 'KHỚP';
    console.log(`  bits (${args.includes('--free') ? 'chỉ tay TỰ DO' : 'mọi xương'}): ${n - bad}/${n} trùng từng bit · ${skipped} mục tay tiếp xúc bỏ qua — ${verdict}`);
    rows.push({ rig, mode: 'bits', n, bad, skipped, verdict });
    continue;
  }
  if (MODE === 'dev') {
    let worst = 0, capN = 0, clampN = 0, miss = 0; const list = [];
    for (const name of Object.keys(A.poses)) for (const L of ['R', 'L']) {
      const pa = A.poses[name], pb = B.poses[name]; if (!pa || !pb || !isTouch(name, L)) continue;
      const dev = d3(pa.arm[L].W, pb.arm[L].W), dbg = (pb.dbg || []).find((d) => d.bone === (L === 'R' ? 'RightHand' : 'LeftHand')) || null;
      const partial = dbg ? dbg.w < 1 : false;                       // tư thế giữa chừng của bộ nội suy: chỉ một phần tiếp xúc
      if (!partial) { worst = Math.max(worst, dev); if (dev > 0.005) { miss++; } }
      if (dbg && dbg.capped) capN++; if (dbg && dbg.clamp) clampN++;
      list.push({ pose: name, side: L, dev, w: dbg?.w ?? null, bend0: dbg?.bend0 ?? null, bend: dbg?.bend ?? null, capped: dbg?.capped ?? null, clamp: dbg?.clamp ?? null, over: dbg?.over ?? null, e0: pa.arm[L].E, e1: pb.arm[L].E, elbw: d3(pa.arm[L].E, pb.arm[L].E) });
    }
    console.log('  tư thế · tay · trọng số │ cổ tay: lệch điểm rig gốc (mm) · khuỷu lệch (mm) │ cổ tay gập trước → sau (°) · kẹp · kẹp tầm với');
    for (const r of list) console.log(`  ${r.pose.padEnd(18)} ${r.side}  w=${r.w == null ? '—' : r.w.toFixed(2)} │ ${mm(r.dev)} · ${mm(r.elbw)} │ ${r.bend0 == null ? '—' : r.bend0.toFixed(1)} → ${r.bend == null ? '—' : r.bend.toFixed(1)} · ${r.capped ? 'CÓ' : 'không'} · ${r.clamp || 'không'}${r.w != null && r.w < 1 ? '   (giữa chừng — một phần tiếp xúc)' : ''}`);
    console.log(`  → lệch lớn nhất ở tư thế tiếp xúc toàn phần: ${(worst * 1000).toFixed(2)} mm · vượt 5 mm: ${miss} · cổ tay kẹp 75°: ${capN} · kẹp tầm với: ${clampN}`);
    rows.push({ rig, mode: 'dev', worst, miss, capN, clampN, list });
    continue;
  }
  console.log('  tư thế                   │ tay PHẢI: lệch mm  → đầu   → gối  cao đất │ tay TRÁI: lệch mm  → đầu   → gối  cao đất │ 2 tay cách nhau   (cm: A | B)');
  const fx = (p, L, k) => (p.m[L][k] == null ? '   —' : (p.m[L][k] * 100).toFixed(1).padStart(5));
  for (const name of Object.keys(A.poses)) {
    const pa = A.poses[name], pb = B.poses[name]; if (!pb) continue;
    const side = (L) => `${mm(d3(pa.arm[L].W, pb.arm[L].W))}${isTouch(name, L) ? '*' : ' '}  ${fx(pa, L, 'head')}|${fx(pb, L, 'head')}  ${fx(pa, L, 'knee')}|${fx(pb, L, 'knee')}   ${fx(pa, L, 'ground')}|${fx(pb, L, 'ground')}`;
    console.log(`  ${name.padEnd(22)} │ ${side('R')} │ ${side('L')} │   ${cm(pa.m.hands)} | ${cm(pb.m.hands)}`);
    for (const L of ['R', 'L']) rows.push({ rig, pose: name, side: L, touch: isTouch(name, L), w0: pa.arm[L].W, w1: pb.arm[L].W, e0: pa.arm[L].E, e1: pb.arm[L].E, dev: d3(pa.arm[L].W, pb.arm[L].W), m0: pa.m[L], m1: pb.m[L], hands0: pa.m.hands, hands1: pb.m.hands, L1: pa.arm[L].L1, L2: pa.arm[L].L2 });
  }
}
if (flag('--json', '')) fs.writeFileSync(path.resolve(ROOT, flag('--json', '')), JSON.stringify({ tag: TAG, mode: MODE, variants: VARS, rows }, null, 1));
