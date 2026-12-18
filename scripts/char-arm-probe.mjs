// ============================================================================
//  char-arm-probe.mjs — ĐO (CHỈ ĐỌC) sự thật của rig trước khi kéo dài tay. Không ghi GLB nào.
//  Việc «Cỏ giống thật + nhân vật» (WORK_RULES §1) — kéo dài tay theo công thức của phiên chính (không nướng lại clip).
//
//    node scripts/char-arm-probe.mjs [--rigs npc_nu,npc_villager,hero_f,npc_ba] [--models public/models] [--json <file>]
//
//  In cho từng file của rig:
//   · file nào có skin, số khớp, ma trận thế giới của nút lưới / gốc xương;
//   · QUY ƯỚC GẮN DA: ở tư thế TRS ghi trong file, Σ wⱼ·GMⱼ·IBMⱼ có phải là «ma trận đơn vị × một hệ số tỉ lệ» không
//     (GLTFLoader r170 bind với bindMatrix = I ⇒ toạ độ thế giới = ma trận nút lưới · Σ wⱼ·GMⱼ·IBMⱼ·v);
//   · chuỗi tịnh tiến: tịnh tiến cục bộ của node so với độ lệch khớp ở tư thế gắn da (IBM⁻¹) — có trùng hướng + độ dài không;
//   · kênh hoạt hình: node nào có kênh tịnh tiến / tỉ lệ / quay;
//   · trọng số: xương nào có trọng số, đỉnh nào gắn chuỗi tay, trọng số lên con của Arm / ForeArm / Hand;
//   · khung chuẩn hoá POSITION (min / max của accessor) và kiểu lưu.
// ============================================================================
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const flag = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const DIR = path.resolve(flag('--models', 'public/models'));
const RIGS = flag('--rigs', 'npc_nu,npc_villager,hero_f,npc_ba').split(',').map((s) => s.trim()).filter(Boolean);
const VARIANTS = ['', '.lod', '.hd', '.anim', '.k2', '.hd.k2', '.lod.k2'];
const QUIET = args.includes('--quiet');
const out = {};

await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });

const num = (a) => Float64Array.from(a);
const CT = { 5120: 'Int8', 5121: 'Uint8', 5122: 'Int16', 5123: 'Uint16', 5125: 'Uint32', 5126: 'Float32' };
function mul(a, b) { const o = new Float64Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; }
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
const tr = (m) => [m[12], m[13], m[14]];
const lin = (m) => Math.hypot(m[0], m[1], m[2]);
const d3 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const r6 = (a) => a.map((x) => +x.toPrecision(8));
const maxDiff = (a, b) => { let m = 0; for (let i = 0; i < 16; i++) m = Math.max(m, Math.abs(a[i] - b[i])); return m; };

for (const rig of RIGS) {
  out[rig] = {};
  for (const v of VARIANTS) {
    const file = path.join(DIR, rig + v + '.glb');
    if (!fs.existsSync(file)) { if (!QUIET) console.log(`\n### ${rig}${v}.glb: KHÔNG CÓ`); continue; }
    const doc = await io.read(file), root = doc.getRoot();
    const skins = root.listSkins(), nodes = root.listNodes(), anims = root.listAnimations();
    const info = out[rig][v || 'near'] = { file, bytes: fs.statSync(file).size, skins: skins.length, anims: anims.length, nodes: nodes.length, meshes: root.listMeshes().length, textures: root.listTextures().length };
    console.log(`\n### ${rig}${v}.glb  (${info.bytes} B) · skin ${skins.length} · clip ${anims.length} · node ${nodes.length} · mesh ${info.meshes} · texture ${info.textures}`);
    const mimes = [...new Set(root.listTextures().map((t) => t.getMimeType()))];
    if (mimes.length) { info.textureMimes = mimes; console.log('  texture mime:', mimes.join(', ')); }
    info.extensionsUsed = [...root.listExtensionsUsed()?.map((e) => e.extensionName) || []];
    console.log('  extension:', info.extensionsUsed.join(', ') || '(không)');
    // kênh hoạt hình
    const ch = { translation: {}, scale: {}, rotation: new Set() };
    for (const a of anims) for (const c of a.listChannels()) {
      const p = c.getTargetPath(), n = c.getTargetNode()?.getName() || '?';
      if (p === 'translation') ch.translation[n] = (ch.translation[n] || 0) + 1;
      else if (p === 'scale') ch.scale[n] = (ch.scale[n] || 0) + 1;
      else ch.rotation.add(n);
    }
    info.channels = { translation: ch.translation, scale: ch.scale, rotation: [...ch.rotation] };
    if (anims.length) {
      console.log(`  clip (${anims.length}): ${anims.map((a) => a.getName()).join(' ')}`);
      console.log('  node có kênh TỊNH TIẾN (số clip):', JSON.stringify(ch.translation), '· TỈ LỆ:', JSON.stringify(ch.scale), '· node có kênh QUAY:', ch.rotation.size);
      console.log('  xương tay có kênh quay:', [...ch.rotation].filter((n) => /Arm|Hand/.test(n)).join(', ') || '(không)');
      // mục tiêu kênh có nằm ngoài danh sách khớp của skin không (clip quay node nào không phải xương)
      const jointNames = new Set(skins.flatMap((s) => s.listJoints().map((j) => j.getName())));
      const nonJoint = [...ch.rotation, ...Object.keys(ch.translation), ...Object.keys(ch.scale)].filter((n) => !jointNames.has(n));
      info.nonJointTargets = nonJoint;
      console.log('  mục tiêu kênh KHÔNG phải khớp của skin:', nonJoint.join(', ') || '(không)');
    }
    if (!skins.length) { console.log('  (không có skin)'); continue; }
    for (const [si, sk] of skins.entries()) {
      const joints = sk.listJoints(), nm = joints.map((n) => n.getName()), ibm = num(sk.getInverseBindMatrices().getArray());
      const byName = new Map(joints.map((j, i) => [j.getName(), i]));
      const skinNodes = root.listNodes().filter((n) => n.getSkin() === sk);
      console.log(`  skin #${si}: ${nm.length} khớp · node xương gốc: ${sk.getSkeleton()?.getName()} · nút mang skin: ${skinNodes.map((n) => n.getName()).join(',')}`);
      for (const n of skinNodes) {
        const W = num(n.getWorldMatrix());
        console.log(`    nút lưới «${n.getName()}»: cha=${n.getParentNode()?.getName()} · t=${r6(num(n.getTranslation()))} · s=${r6(num(n.getScale()))} · tỉ lệ thế giới=${lin(W).toPrecision(6)}`);
      }
      // đường từ cảnh tới khớp Hips + 1 xương tay
      const pathOf = (n) => { const p = []; for (let q = n; q; q = q.getParentNode()) p.unshift(q.getName() + `[s=${lin(num(q.getWorldMatrix())).toPrecision(4)}]`); return p.join(' → '); };
      for (const b of ['Hips', 'RightArm', 'RightForeArm', 'RightHand']) { const j = joints.find((x) => x.getName() === b); if (j) console.log(`    đường ${b}: ${pathOf(j)}`); }
      // con của mỗi xương chuỗi tay (trong và ngoài skin)
      for (const side of ['Right', 'Left']) for (const b of ['Arm', 'ForeArm', 'Hand']) {
        const j = joints.find((x) => x.getName() === side + b); if (!j) continue;
        const kids = j.listChildren().map((c) => c.getName() + (byName.has(c.getName()) ? '' : '(ngoài skin)'));
        console.log(`    con của ${side}${b}: ${kids.join(', ') || '(không)'}`);
      }
      // chuỗi tay: tịnh tiến cục bộ của node so với độ lệch khớp ở tư thế gắn da (đưa về cùng đơn vị = đơn vị cục bộ của node cha)
      info.armChain = [];
      for (const side of ['Right', 'Left']) for (const b of ['Shoulder', 'Arm', 'ForeArm', 'Hand']) {
        const j = joints.find((x) => x.getName() === side + b);
        if (!j) { info.armChain.push({ bone: side + b, missing: true }); console.log(`    ${side}${b}: KHÔNG CÓ`); continue; }
        const i = byName.get(side + b), B = inv(ibm.subarray(i * 16, i * 16 + 16)), par = j.getParentNode(), pi = par ? byName.get(par.getName()) : -1;
        const tNode = num(j.getTranslation()), sNode = num(j.getScale());
        const row = { bone: side + b, parent: par?.getName() ?? null, tNode: r6(tNode), sNode: r6(sNode) };
        if (pi >= 0) {
          const Bp = inv(ibm.subarray(pi * 16, pi * 16 + 16)), L = mul(inv(Bp), B), off = tr(L);
          // đơn vị gắn da (khung cục bộ của IBM) so với đơn vị cục bộ của node: chỉ báo tỉ lệ độ dài |t node| / |độ lệch gắn da| và cos góc
          row.bindOffsetBindUnits = r6(off);
          row.lenRatioNodeOverBind = +(Math.hypot(...tNode) / Math.max(1e-12, Math.hypot(...off))).toPrecision(8);
          row.parentWorldScale = +lin(num(par.getWorldMatrix())).toPrecision(6);
          row.cosDir = +((off[0] * tNode[0] + off[1] * tNode[1] + off[2] * tNode[2]) / Math.max(1e-12, Math.hypot(...off) * Math.hypot(...tNode))).toFixed(9);
        }
        info.armChain.push(row);
        console.log('    ' + JSON.stringify(row));
      }
      // IBM: tỉ lệ từng khớp (đơn vị gắn da cho 1 đơn vị chuẩn hoá của lưới) + vị trí khớp ở tư thế gắn da
      const scales = joints.map((_, i) => lin(ibm.subarray(i * 16, i * 16 + 16)));
      info.ibmScale = { min: +Math.min(...scales).toPrecision(8), max: +Math.max(...scales).toPrecision(8) };
      console.log(`    tỉ lệ tuyến tính của IBM (mọi khớp): ${info.ibmScale.min} … ${info.ibmScale.max}`);
      const bindPos = Object.fromEntries(['RightArm', 'RightForeArm', 'RightHand', 'LeftArm', 'LeftForeArm', 'LeftHand'].map((b) => { const i = byName.get(b); return [b, i == null ? null : r6(tr(inv(ibm.subarray(i * 16, i * 16 + 16))))]; }));
      info.bindPos = bindPos;
      console.log('    gốc khớp ở tư thế gắn da (khung chuẩn hoá của lưới, IBM⁻¹):', JSON.stringify(bindPos));
      // QUY ƯỚC GẮN DA + trọng số
      const GM = joints.map((j) => num(j.getWorldMatrix()));
      const SM = joints.map((_, i) => mul(GM[i], ibm.subarray(i * 16, i * 16 + 16)));
      const isUnder = (i, ancName) => { for (let q = joints[i]; q; q = q.getParentNode()) if (q.getName() === ancName) return true; return false; };
      info.meshes = [];
      for (const mesh of root.listMeshes()) for (const [pi, prim] of mesh.listPrimitives().entries()) {
        const P = prim.getAttribute('POSITION'), J = prim.getAttribute('JOINTS_0'), Wt = prim.getAttribute('WEIGHTS_0');
        if (!P || !J || !Wt) { console.log(`    primitive ${pi}: không có JOINTS/WEIGHTS`); continue; }
        const pa = P.getArray(), ja = J.getArray(), wa = Wt.getArray(), N = P.getCount();
        const wDiv = Wt.getNormalized() ? (Wt.getComponentType() === 5121 ? 255 : Wt.getComponentType() === 5123 ? 65535 : 1) : 1;
        const pDiv = P.getNormalized() ? (P.getComponentType() === 5122 ? 32767 : P.getComponentType() === 5121 ? 255 : P.getComponentType() === 5123 ? 65535 : 1) : 1;
        const mi = { prim: pi, verts: N, tris: (prim.getIndices()?.getCount() ?? N) / 3, targets: prim.listTargets().length,
          posType: CT[P.getComponentType()] + (P.getNormalized() ? ' normalized' : ''), jointsType: CT[J.getComponentType()], weightsType: CT[Wt.getComponentType()] + (Wt.getNormalized() ? ' normalized' : ''),
          posMin: P.getMin([]), posMax: P.getMax([]), semantics: prim.listSemantics() };
        let mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9], wMin = 1e9, wMax = -1e9, wSumBad = 0, maxJ = -1;
        for (let i = 0; i < N; i++) for (let c = 0; c < 3; c++) { const x = pa[i * 3 + c] / pDiv; if (x < mn[c]) mn[c] = x; if (x > mx[c]) mx[c] = x; }
        mi.posRange = [r6(mn), r6(mx)];
        // Σ w·GM·IBM so với ma trận tham chiếu = GM·IBM của khớp quyền lực nhất ở đỉnh đầu tiên có 1 khớp
        let ref = null, worst = 0, worstAt = -1, wNotUnit = 0, worstPose = 0, worstPoseAt = -1, worstW = 0, worstWAt = -1;
        const wByJoint = new Float64Array(nm.length); let armVerts = 0, armW = { a: 0, b: 0, c: 0, other: 0 }; let maxInfluence = 0;
        const cls = new Int8Array(nm.length);   // 0 khác · 1 nhánh Arm (không qua ForeArm) · 2 nhánh ForeArm (không qua Hand) · 3 nhánh Hand
        for (let i = 0; i < nm.length; i++) cls[i] = isUnder(i, 'RightHand') || isUnder(i, 'LeftHand') ? 3 : isUnder(i, 'RightForeArm') || isUnder(i, 'LeftForeArm') ? 2 : isUnder(i, 'RightArm') || isUnder(i, 'LeftArm') ? 1 : 0;
        const usedByClass = { a: new Set(), b: new Set(), c: new Set() };
        for (let i = 0; i < N; i++) {
          const M = new Float64Array(16); let ws = 0, hasArm = false;
          for (let k = 0; k < 4; k++) {
            const w = wa[i * 4 + k] / wDiv; if (!(w > 0)) continue;
            const j = ja[i * 4 + k]; if (j > maxJ) maxJ = j; ws += w; wByJoint[j] += w;
            if (w > wMax) wMax = w; if (w < wMin) wMin = w;
            for (let e = 0; e < 16; e++) M[e] += w * SM[j][e];
            if (cls[j]) { hasArm = true; if (!ref) ref = SM[j]; }
          }
          if (Math.abs(ws - 1) > 1e-4) wNotUnit++;
          // tách hai nguyên nhân lệch: (a) tư thế TRS ≠ tư thế gắn da — chia cho tổng trọng số rồi so; (b) tổng trọng số ≠ 1 (lượng tử hoá Uint8)
          if (ref) {
            const Mn = Float64Array.from(M, (x) => x / ws);
            const d = maxDiff(M, ref), dn = maxDiff(Mn, ref);
            if (d > worst) { worst = d; worstAt = i; }
            if (dn > worstPose) { worstPose = dn; worstPoseAt = i; }
            if (Math.abs(ws - 1) > worstW) { worstW = Math.abs(ws - 1); worstWAt = i; }
          }
          if (hasArm) { armVerts++; for (let k = 0; k < 4; k++) { const w = wa[i * 4 + k] / wDiv; if (!(w > 0)) continue; const j = ja[i * 4 + k]; if (!cls[j]) { armW.other += w; continue; } const key = ['x', 'a', 'b', 'c'][cls[j]]; armW[key] += w; usedByClass[key].add(j); } }
          if (ref) { const d = maxDiff(M, ref); if (d > worst) { worst = d; worstAt = i; } }
        }
        const nz = joints.map((_, i) => i).filter((i) => wByJoint[i] > 0);
        mi.weightedJoints = nz.length; mi.maxJointIndex = maxJ; mi.jointCapacity = J.getComponentType() === 5121 ? 256 : 65536;
        mi.posCountOverUint16 = N > 65535;
        mi.indicesType = prim.getIndices() ? CT[prim.getIndices().getComponentType()] : 'không có';
        mi.armVerts = armVerts; mi.armWeightSum = Object.fromEntries(Object.entries(armW).map(([k0, x]) => [k0, +x.toFixed(2)])); mi.sumNotUnit = wNotUnit; mi.weightRange = [+wMin.toFixed(6), +wMax.toFixed(6)];
        mi.jointsByClass = Object.fromEntries(Object.entries(usedByClass).map(([k, s]) => [k, [...s].map((i) => nm[i])]));
        mi.bindCheck = { ref: ref ? Array.from(ref, (x) => +x.toPrecision(6)) : null, worstDev: worst, worstAt, worstPoseDevNormalized: worstPose, worstPoseAt, worstWeightSumOff: worstW, worstWeightAt: worstWAt, scale: ref ? lin(ref) : null };
        mi.bindCheck.pass = !!ref && worstPose < 1e-4;
        // sải tay theo lưới (khung chuẩn hoá): xa nhất theo ±x của đỉnh gắn Hand
        const hi = byName.get('RightHand'), li = byName.get('LeftHand');
        if (hi != null && li != null) { let rx = -1e9, lx = 1e9; for (let i = 0; i < N; i++) for (let k = 0; k < 4; k++) { if (!(wa[i * 4 + k] / wDiv > 0)) continue; const j = ja[i * 4 + k]; if (cls[j] !== 3) continue; const x = pa[i * 3] / pDiv; if (x > rx) rx = x; if (x < lx) lx = x; } mi.tipX = [ +lx.toPrecision(6), +rx.toPrecision(6) ]; }
        // morph: số phần tử khác 0 của đích morph (đọc mảng thô) + có rơi vào đỉnh gắn tay không
        mi.morph = prim.listTargets().map((t) => { const a = t.getAttribute('POSITION'); if (!a) return null; const arr = a.getArray(); let nz = 0, onArm = 0; for (let i = 0; i < N; i++) { let any = false; for (let c = 0; c < 3; c++) if (arr[i * 3 + c]) { any = true; nz++; } if (any) { for (let k = 0; k < 4; k++) if (wa[i * 4 + k] / wDiv > 0 && cls[ja[i * 4 + k]]) { onArm++; break; } } } return { name: t.getName(), type: CT[a.getComponentType()] + (a.getNormalized() ? ' normalized' : ''), sparse: a.getSparse(), nzElems: nz, onArmVerts: onArm }; });
        info.meshes.push(mi);
        console.log(`    primitive ${pi}: ${N} đỉnh · ${mi.tris} tam giác · chỉ số ${mi.indicesType} · POSITION ${mi.posType} ${JSON.stringify(mi.posRange)} · min/max accessor ${JSON.stringify(r6(mi.posMin))} → ${JSON.stringify(r6(mi.posMax))} · JOINTS ${mi.jointsType} · WEIGHTS ${mi.weightsType} · ${mi.targets} đích morph`);
        console.log(`      đỉnh gắn chuỗi tay: ${armVerts} (${(armVerts / N * 100).toFixed(1)} %) · tổng trọng số a(Arm)/b(ForeArm)/c(Hand)=${JSON.stringify(mi.armWeightSum)} · trong đó lên xương ngoài chuỗi: ${mi.armWeightSum.other.toFixed(1)}`);
        console.log(`      xương có trọng số theo nhánh: ${JSON.stringify(mi.jointsByClass)}`);
        console.log(`      QUY ƯỚC GẮN DA Σ w·GM·IBM = σ·I với σ = ${mi.bindCheck.scale} (hệ số tỉ lệ của file): tư thế TRS lệch ma trận đó tối đa ${worstPose.toExponential(3)} sau khi chia cho tổng trọng số (đỉnh ${worstPoseAt}) · ${mi.bindCheck.pass ? 'ĐẠT (< 1e-4)' : 'KHÔNG ĐẠT (≥ 1e-4)'} · lệch thô tối đa ${worst.toExponential(3)} · tổng trọng số lệch 1 tối đa ${worstW.toFixed(6)} (đỉnh ${worstWAt}; ${wNotUnit} đỉnh lệch > 1e-4)`);
        console.log(`      chỏm ngón ±x (khung chuẩn hoá): ${JSON.stringify(mi.tipX)} · morph: ${mi.morph.filter(Boolean).map((m) => `${m.name}:${m.type}${m.sparse ? ' sparse' : ''} nz=${m.nzElems} trênTay=${m.onArmVerts}`).join(' · ') || '(không)'}`);
      }
    }
  }
}
if (flag('--json')) { fs.mkdirSync(path.dirname(path.resolve(flag('--json'))), { recursive: true }); fs.writeFileSync(flag('--json'), JSON.stringify(out, null, 1)); console.log('\nghi', flag('--json')); }
