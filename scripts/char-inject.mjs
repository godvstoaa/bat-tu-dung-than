// ============================================================================
//  char-inject.mjs — CHÈN lưới đã sửa (file .charmesh của scripts/blender/gen_char_repair.py) vào các GLB GỐC
//  của rig. Xương / IBM / node / clip / texture của GLB gốc KHÔNG đi qua Blender và không bị ghi lại bằng cách nào
//  khác ngoài việc đọc → thay NGUYÊN NGUYÊN primitive lưới → ghi: rig giữ nguyên từng số (chứng minh bằng
//  scripts/char-verify.mjs). Việc «Cỏ giống thật + nhân vật Blender» (WORK_RULES §1, 25/11/2026).
//  Docs: docs/designs/NHAN-VAT-SUA-BLENDER-2026-11-25.md.
//
//    node scripts/char-inject.mjs --rig hero_m --mesh <file.charmesh> --out <thư mục ứng viên> [--src public/models]
//         [--lod-tris 4000] [--lod-error 0.05] [--k2]   (mặc định: near + lod + hd; --k2: thêm 3 bản KTX2 qua scripts/ktx2-pack.mjs)
//  --lod-tris = số tam giác của BẢN XA GỐC của rig (char-verify chỉ cho ±10 %); --lod-error: sai số giản lược vùng thân (váy xếp nếp npc_nu cần 0,1)
//
//  near `<rig>.glb`, hd `<rig>.hd.glb`: primitive mới thay primitive cũ trong document gốc (texture 1024 / 2048 giữ).
//    POSITION tự lượng tử hoá Int16 14 bit bằng CÙNG công thức với gltf-transform (quantizeAttribute) trong CÙNG khung
//    chuẩn hoá v' = (W − c)/s của file gốc → IBM không phải đổi. Đỉnh gốc chưa dịch phải ra ĐÚNG bit int16 cũ (đếm lệch).
//  lod `<rig>.lod.glb`: bản xa = giản lược (meshopt, như makeLod của nhanvat-pack.mjs: --error 0.05) từ lưới MỚI,
//    chia theo vùng để mặt + tay không bị xé (đầu, mỗi bàn tay có ngân sách riêng, biên khoá), dải mí bỏ, morph giữ.
//  `.anim.glb` không đụng. Nén: EXT_meshopt_compression KHÔNG bộ lọc (mọi accessor mã hoá không mất) bằng chính bộ mã hoá gltf-transform.
// ============================================================================
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import { reorder } from '@gltf-transform/functions';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import os from 'node:os';
import sharp from 'sharp';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const flag = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const RIG = flag('--rig', 'hero_m'), MESH = flag('--mesh'), OUT = path.resolve(flag('--out')), SRC = path.resolve(flag('--src', 'public/models'));
const LOD_TRIS = +flag('--lod-tris', 4000), LOD_ERR = +flag('--lod-error', 0.05), LOD_WELD = flag('--lod-weld', 'auto'), LOD_WELDN = flag('--lod-weldn', '0'), MORPH_CUT = +flag('--morph-cut', 0), MESHOPT_LEVEL = flag('--meshopt-level', 'medium'), REORDER = flag('--reorder', '0'), NRM_BITS = +flag('--nrm-bits', 10), WANT_K2 = args.includes('--k2');   // sai số giản lược (0,05 = makeLod của nhanvat-pack.mjs)
const TOL = 1e-5;
if (!MESH || !flag('--out')) { console.error('thiếu --mesh hoặc --out'); process.exit(2); }

await MeshoptDecoder.ready; await MeshoptEncoder.ready; await MeshoptSimplifier.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });

// ------------------------------------------------------------------ .charmesh
function readCharMesh(file) {
  const b = fs.readFileSync(file);
  if (b.toString('latin1', 0, 4) !== 'HQCM') throw new Error('không phải file .charmesh (magic HQCM): ' + file);
  const jl = b.readUInt32LE(4), meta = JSON.parse(b.toString('utf8', 8, 8 + jl));
  const DT = { float32: Float32Array, uint8: Uint8Array, uint32: Uint32Array, int32: Int32Array };
  let off = 8 + jl; const a = {};
  for (const d of meta.buffers) {
    const n = d.shape.reduce((x, y) => x * y, 1), ta = new DT[d.dtype](n), abs = b.byteOffset + off, nb = n * ta.BYTES_PER_ELEMENT;
    // JSON đầu file đổi độ dài theo từng lần dựng → buffer có thể bắt đầu ở offset KHÔNG bội số của kiểu số → chép sang bộ đệm thẳng hàng
    const src = (abs % ta.BYTES_PER_ELEMENT === 0) ? new DT[d.dtype](b.buffer, abs, n) : new DT[d.dtype](new Uint8Array(b.subarray(off, off + nb)).buffer, 0, n);
    ta.set(src); a[d.name] = ta; off += nb;
  }
  return { meta, ...a };
}

// ------------------------------------------------------------------ lượng tử hoá (nguyên văn công thức quantizeAttribute của gltf-transform)
function quantize(src, TypedArray, bits) {
  const signBits = (TypedArray === Int8Array || TypedArray === Int16Array) ? 1 : 0;
  const quantBits = bits - signBits, storageBits = TypedArray.BYTES_PER_ELEMENT * 8 - signBits;
  const scale = 2 ** quantBits - 1, lo = storageBits - quantBits, hi = 2 * quantBits - storageBits;
  const lov = signBits > 0 ? -1 : 0, out = new TypedArray(src.length);
  for (let i = 0; i < src.length; i++) {
    const x = src[i]; let v = Math.min(Math.max(x, lov), 1);
    v = Math.round(Math.abs(v) * scale);
    v = (v << lo) | (v >> hi);
    out[i] = v * Math.sign(x);
  }
  return out;
}
const BITS = { POSITION: 14, TEXCOORD_0: 12, WEIGHTS_0: 8 };
const TYPE = { POSITION: Int16Array, TEXCOORD_0: Uint16Array, WEIGHTS_0: Uint8Array };

/** Toạ độ Blender (cm, Z lên) từ toạ độ chuẩn hoá glTF — để phân vùng bản xa. */
const toBlender = (meta, q) => [q[0] * meta.s + meta.c[0], -q[2] * meta.s + meta.c[1], q[1] * meta.s + meta.c[2]];

// ------------------------------------------------------------------ dựng primitive mới trong document gốc
function buildPrimitive(doc, m, checkAgainst) {
  const buf = doc.getRoot().listBuffers()[0] || doc.createBuffer();
  const N = m.pos.length / 3;
  const prim = doc.createPrimitive();
  const res = { mism: {} };
  const put = (sem, Type, bits, src, norm) => {
    const arr = quantize(src, Type, bits);
    const acc = doc.createAccessor().setType(sem === 'TEXCOORD_0' ? 'VEC2' : sem === 'JOINTS_0' || sem === 'WEIGHTS_0' ? 'VEC4' : 'VEC3')
      .setArray(arr).setBuffer(buf);
    if (norm) acc.setNormalized(true);
    // gltf-transform v4 tự tính min / max của accessor từ mảng khi ghi (setMin không còn)
    prim.setAttribute(sem, acc);
    return arr;
  };
  const q = {
    POSITION: put('POSITION', Int16Array, BITS.POSITION, m.pos, true),
    // NORMAL: mặc định Int16 10 bit (như các rig đã swap). --nrm-bits 8 → Int8 chuẩn hoá theo trục (độ chính pháp tuyến ≤ ~0,5°, cùng
    // cỡ với bản gốc của rig — pipeline cũ dùng lọc bát diện 8 bit): chỉ dùng cho lưới RẤT dày (hero_f 96k đỉnh: Int16 tốn +148 KB).
    NORMAL: (() => { const a = doc.createAccessor().setType('VEC3').setArray(quantize(new Float32Array(m.nrm), NRM_BITS <= 8 ? Int8Array : Int16Array, NRM_BITS)).setNormalized(true).setBuffer(buf); prim.setAttribute('NORMAL', a); return a; })(),
    TEXCOORD_0: m.col ? null : put('TEXCOORD_0', Uint16Array, BITS.TEXCOORD_0, m.uv, true),
    COLOR_0: m.col ? (() => { const a = doc.createAccessor().setType('VEC3').setArray(new Uint8Array(m.col)).setNormalized(true).setBuffer(buf); prim.setAttribute('COLOR_0', a); return a; })() : null,   // bản xa «vclod»: màu theo đỉnh, không uv
    JOINTS_0: (() => { const a = doc.createAccessor().setType('VEC4').setArray(new Uint8Array(m.joints)).setBuffer(buf); prim.setAttribute('JOINTS_0', a); return a; })(),
    WEIGHTS_0: put('WEIGHTS_0', Uint8Array, BITS.WEIGHTS_0, m.weights, true),
  };
  // Uint16 chỉ đủ khi số ĐỈNH ≤ 65 535 (không phải số tam giác). Đã mắc với hero_f (96 253 đỉnh, 54 040 tam giác): chỉ số từ
  // 65 536 quay vòng mod 65 536 → nửa người trái biến mất mà mọi cổng khác vẫn PASS → char-verify kiểm thêm hộp bao POSITION.
  const idx = N > 65535 ? new Uint32Array(m.tris) : new Uint16Array(m.tris);
  prim.setIndices(doc.createAccessor().setType('SCALAR').setArray(idx).setBuffer(buf));
  if (checkAgainst) {                       // đỉnh gốc chưa dịch phải ra đúng bit của file gốc
    for (const [sem, Type, n] of [['POSITION', Int16Array, 3], ['TEXCOORD_0', Uint16Array, 2]]) {
      const o = checkAgainst[sem]; if (!o) continue; let bad = 0, cmp = 0;
      for (let i = 0; i < N; i++) {
        const o0 = m.orig[i]; if (o0 < 0) continue;
        for (let k = 0; k < n; k++) { if (q[sem][i * n + k] !== o[o0 * n + k]) bad++; cmp++; }
      }
      res.mism[sem] = { compared: cmp, mismatched: bad };
    }
  }
  // 12 đích morph: delta (đơn vị chuẩn hoá) → Int16 14 bit. Lưu DÀY (không thưa): GLTFLoader của three.js (r170) KHÔNG gộp
  // phần tử thưa vào mảng → trong engine morph thành 0 hết (đã mắc: ảnh hưởng đặt 1 mà lưới không đổi — scripts/char-shots.mjs
  // mục morph kiểm biên độ trong geometry.morphAttributes). Phần lớn là 0 nên EXT_meshopt nén rất tốt.
  res.targets = { denseBytes: 0 };
  for (const [name, delta0] of m.morphList) {
    let delta = delta0;
    if (MORPH_CUT > 0) {                                    // bỏ đuôi trường (liên tục, không bậc): lưới dày → phần lớn bit nằm ở đuôi rất nhỏ
      let pk = 0; for (let i = 0; i < delta0.length; i++) pk = Math.max(pk, Math.abs(delta0[i]));
      const c = pk * MORPH_CUT;
      delta = Float32Array.from(delta0, (x) => (Math.abs(x) <= c ? 0 : Math.sign(x) * (Math.abs(x) - c) * pk / (pk - c)));
    }
    const arr = quantize(delta, Int16Array, BITS.POSITION);
    const acc = doc.createAccessor().setType('VEC3').setArray(arr).setNormalized(true).setBuffer(buf);
    const t = doc.createPrimitiveTarget();               // gltf-transform v4: tên morph lấy từ tên ĐÍCH → targetNames
    t.setName(name);
    t.setAttribute('POSITION', acc);
    prim.addTarget(t);
    let nz = 0; for (let i = 0; i < arr.length; i++) if (arr[i]) nz++;
    res.targets[name] = nz; res.targets.denseBytes += arr.length * 2;
  }
  res.prim = prim;
  return { prim, res };
}

async function enableMeshopt(doc) {
  if (REORDER === '1') await doc.transform(reorder({ encoder: MeshoptEncoder }));   // sắp lại đỉnh / tam giác cho cục bộ (cờ --reorder 1)
  // phương thức QUANTIZE của phần mở rộng = KHÔNG áp bộ lọc (FILTER sẽ lượng tử hoá lại khoá xoay → lệch 2 LSB)
  doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE, ...(MESHOPT_LEVEL !== 'medium' ? { level: MESHOPT_LEVEL } : {}) });
}

/** Bản xa «vclod» (master, hero_f): màu theo ĐỈNH thay texture — nướng từ ảnh baseColor của bản gần đúng cách scripts/meshy-vclod.mjs:
 *  ảnh thu 512, toạ độ uv lấy từ góc TRÊN-TRÁI, sRGB → tuyến tính → ubyte chuẩn hoá. */
const LIN = Float32Array.from({ length: 256 }, (_, i) => { const c = i / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
async function bakeColors(uv, tex) {
  const { data, info } = await sharp(Buffer.from(tex.bytes)).resize(512, 512, { fit: 'fill' }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const col = new Uint8Array(uv.length / 2 * 3), fr = (x) => x - Math.floor(x);
  for (let i = 0; i < uv.length / 2; i++) {
    const x = Math.min(511, Math.max(0, Math.floor(fr(uv[i * 2]) * 512))), y = Math.min(511, Math.max(0, Math.floor(fr(uv[i * 2 + 1]) * 512)));
    for (let c = 0; c < 3; c++) col[i * 3 + c] = Math.round(LIN[data[(y * 512 + x) * info.channels + c]] * 255);
  }
  return col;
}

/** Thay primitive của mesh đầu tiên trong document gốc bằng lưới mới; mọi thứ khác giữ nguyên. */
function replaceInDoc(doc, m, label) {
  const root = doc.getRoot(), meshes = root.listMeshes();
  if (meshes.length !== 1 || meshes[0].listPrimitives().length !== 1) throw new Error(label + ': mong 1 mesh / 1 primitive, có ' + meshes.length + '/' + (meshes[0] && meshes[0].listPrimitives().length));
  const mesh = meshes[0], old = mesh.listPrimitives()[0];
  const check = {};
  for (const sem of ['POSITION', 'TEXCOORD_0']) { const a = old.getAttribute(sem); check[sem] = a ? a.getArray() : null; }
  const { prim, res } = buildPrimitive(doc, m, check);
  prim.setMaterial(old.getMaterial()).setMode(old.getMode());
  for (const s of old.listSemantics()) old.getAttribute(s).dispose();
  if (old.getIndices()) old.getIndices().dispose();
  for (const t of old.listTargets()) for (const s of t.listSemantics()) t.getAttribute(s).dispose();
  old.dispose();
  mesh.addPrimitive(prim);
  mesh.setExtras({ ...(mesh.getExtras() || {}), targetNames: m.morphList.map(([n]) => n) });
  return res;
}

/** Bản xa: giản lược theo vùng (đầu / mỗi bàn tay / thân), biên vùng khoá ở mọi vùng → không nứt; morph đi theo.
 *  HÀN ĐỈNH theo vị trí (cùng toạ độ + pháp tuyến + xương/trọng số) TRƯỚC khi giản lược: lưới Meshy tách đỉnh theo từng đảo uv nên
 *  mọi đường nối uv là «biên» — LockBorder khoá hết, giản lược đình trệ (váy xếp nếp npc_nu dừng ở 54 % dù nới sai số).
 *  Sau khi giản lược, MỖI GÓC tam giác được trả về đúng bản sao gốc về phía tam giác ấy (vị trí hàn có thể có nhiều bản sao
 *  thuộc các đảo uv khác nhau) → uv không rách. */
function simplifyLod(m, meta, vc = false) {
  const N = m.pos.length / 3;
  const keep = [];
  for (let t = 0; t < m.tris.length / 3; t++) if (!m.lodSkip || !m.lodSkip[t]) keep.push(m.tris[t * 3], m.tris[t * 3 + 1], m.tris[t * 3 + 2]);
  const W = new Float64Array(N * 3);
  for (let i = 0; i < N; i++) { const w = toBlender(meta, [m.pos[i * 3], m.pos[i * 3 + 1], m.pos[i * 3 + 2]]); W[i * 3] = w[0]; W[i * 3 + 1] = w[1]; W[i * 3 + 2] = w[2]; }
  const K = meta.unit || 1;                                     // cm trong một đơn vị lưới (hero_f: mét → 100)
  const headZ = ((meta.stats.neck_z ?? 47.5) + 1.0) / K;        // vùng đầu = phía trên khớp cổ 1 cm (hero_m: 46,48 → 47,5)
  const hands = (meta.stats.hands || []).map((h) => ({ w: h.wrist.map((x) => x / K), a: h.axis, s0: h.cut_s / K, len: (h.target || 19) / K, side: h.side }));
  const zoneOf = new Uint8Array(keep.length / 3);
  for (let t = 0; t < keep.length / 3; t++) {
    const c = [0, 0, 0];
    for (let k = 0; k < 3; k++) { const i = keep[t * 3 + k]; c[0] += W[i * 3] / 3; c[1] += W[i * 3 + 1] / 3; c[2] += W[i * 3 + 2] / 3; }
    let z = 0;
    if (c[2] > headZ) z = 1;
    for (const [hi, h] of hands.entries()) {
      const r = [c[0] - h.w[0], c[1] - h.w[1], c[2] - h.w[2]], sg = r[0] * h.a[0] + r[1] * h.a[1] + r[2] * h.a[2];
      const rad = Math.hypot(r[0] - sg * h.a[0], r[1] - sg * h.a[1], r[2] - sg * h.a[2]);
      if (sg > h.s0 - 1.0 / K && sg < h.len + 4 / K && rad < 8.5 / K) z = 2 + hi;
    }
    zoneOf[t] = z;
  }
  // ---- hàn đỉnh: cùng toạ độ (1e-5) + pháp tuyến (lượng tử 0,02) + xương / trọng số
  const groups = new Map(), wid = new Int32Array(N), members = [];
  const q = (x) => Math.round(x * 1e5), qn = (x) => Math.max(-50, Math.min(50, Math.round(x * 50)));
  for (let i = 0; i < N; i++) {
    // --lod-weldn 1: bỏ pháp tuyến khỏi khoá hàn (chỉ vị trí + xương / trọng số) → hết nếp cứng khoá biên; mỗi góc vẫn giữ pháp tuyến riêng của mình
    let k = q(m.pos[i * 3]) + ',' + q(m.pos[i * 3 + 1]) + ',' + q(m.pos[i * 3 + 2]) + (LOD_WELDN === '1' ? '' : '|' + qn(m.nrm[i * 3]) + ',' + qn(m.nrm[i * 3 + 1]) + ',' + qn(m.nrm[i * 3 + 2]));
    for (let c = 0; c < 4; c++) k += ',' + m.joints[i * 4 + c] + ':' + Math.round(m.weights[i * 4 + c] * 200);
    let id = groups.get(k);
    if (id === undefined) { id = members.length; members.push([]); groups.set(k, id); }
    members[id].push(i); wid[i] = id;
  }
  const NW = members.length, wposF = new Float32Array(NW * 3);
  for (let id = 0; id < NW; id++) { const i = members[id][0]; wposF[id * 3] = m.pos[i * 3]; wposF[id * 3 + 1] = m.pos[i * 3 + 1]; wposF[id * 3 + 2] = m.pos[i * 3 + 2]; }
  // ---- hướng đại diện của MỖI BẢN SAO đỉnh (tổng hướng tới tâm các tam giác gốc dùng bản sao ấy) → chọn bản sao đúng phía
  const dir = new Float32Array(N * 3), P = m.pos;
  for (let t = 0; t < keep.length / 3; t++) {
    const a = keep[t * 3], b = keep[t * 3 + 1], c = keep[t * 3 + 2];
    const cx = (P[a * 3] + P[b * 3] + P[c * 3]) / 3, cy = (P[a * 3 + 1] + P[b * 3 + 1] + P[c * 3 + 1]) / 3, cz = (P[a * 3 + 2] + P[b * 3 + 2] + P[c * 3 + 2]) / 3;
    for (const i of [a, b, c]) { dir[i * 3] += cx - P[i * 3]; dir[i * 3 + 1] += cy - P[i * 3 + 1]; dir[i * 3 + 2] += cz - P[i * 3 + 2]; }
  }
  const nZ = 2 + hands.length;
  const count = new Array(nZ).fill(0); for (const z of zoneOf) count[z]++;
  const budget = new Array(nZ);
  const rs = LOD_TRIS / 4000;                                   // ngân sách vùng tỉ lệ theo --lod-tris (4000 = hero_m: đầu 1100, mỗi tay 230)
  budget[1] = Math.min(count[1], Math.round(1100 * rs));
  for (let hi = 0; hi < hands.length; hi++) budget[2 + hi] = Math.min(count[2 + hi], Math.round(230 * rs));
  budget[0] = Math.max(Math.round(600 * rs), LOD_TRIS - budget.slice(1).reduce((a, b) => a + b, 0));
  const out = [], info = [];
  const run = (z, sub, bud) => {
    const subW = new Uint32Array(sub.length); for (let j = 0; j < sub.length; j++) subW[j] = wid[sub[j]];
    let idx = subW, err = 0;
    if (sub.length / 3 > bud) [idx, err] = MeshoptSimplifier.simplify(subW, wposF, 3, bud * 3, z === 0 ? LOD_ERR : Math.max(LOD_ERR, 0.02), ['LockBorder']);
    const res = [];
    for (let t = 0; t < idx.length; t += 3) {
      const cx = (wposF[idx[t] * 3] + wposF[idx[t + 1] * 3] + wposF[idx[t + 2] * 3]) / 3, cy = (wposF[idx[t] * 3 + 1] + wposF[idx[t + 1] * 3 + 1] + wposF[idx[t + 2] * 3 + 1]) / 3, cz = (wposF[idx[t] * 3 + 2] + wposF[idx[t + 1] * 3 + 2] + wposF[idx[t + 2] * 3 + 2]) / 3;
      for (let k = 0; k < 3; k++) {
        const id = idx[t + k], list = members[id];
        let best = list[0];
        if (list.length > 1) {
          let bd = -Infinity;
          for (const c0 of list) { const d = dir[c0 * 3] * (cx - P[c0 * 3]) + dir[c0 * 3 + 1] * (cy - P[c0 * 3 + 1]) + dir[c0 * 3 + 2] * (cz - P[c0 * 3 + 2]); if (d > bd) { bd = d; best = c0; } }
        }
        res.push(best);
      }
    }
    return { res, tris: idx.length / 3, err: +err.toFixed(4) };
  };
  const subs = [];
  for (let z = 0; z < nZ; z++) { const sub = []; for (let t = 0; t < zoneOf.length; t++) if (zoneOf[t] === z) sub.push(keep[t * 3], keep[t * 3 + 1], keep[t * 3 + 2]); subs.push(sub); }
  const body = subs[0].length ? run(0, subs[0], budget[0]) : { res: [], tris: 0, err: 0 };
  if (body.tris > budget[0]) {                                  // thân dừng sớm vì chạm ngưỡng sai số → co ngân sách tay để tổng bản xa ≈ --lod-tris
    const over = body.tris - budget[0];
    const share = Math.min(over / Math.max(1, hands.length), Math.max(0, budget[2] - 100));
    for (let hi = 0; hi < hands.length; hi++) budget[2 + hi] = Math.max(100, Math.round(budget[2 + hi] - share));
  }
  for (let z = 0; z < nZ; z++) {
    const sub = subs[z];
    if (!sub.length) { info.push({ zone: z, tris: 0 }); continue; }
    const r0 = z === 0 ? body : run(z, sub, budget[z]);
    out.push(...r0.res);
    const err = r0.err, idxLen = r0.tris;
    info.push({ zone: ['thân', 'đầu + mặt', ...hands.map((h) => 'tay ' + h.side)][z], tris: sub.length / 3, to: idxLen, error: err, budget: budget[z] });
  }
  const all = Uint32Array.from(out), used = new Int32Array(N).fill(-1), map = new Int32Array(all.length);
  let n = 0;
  for (const i of all) if (used[i] < 0) { used[i] = n; map[n] = i; n++; }
  let tris = new Uint32Array(all.length); for (let i = 0; i < all.length; i++) tris[i] = used[all[i]];
  // HÀN đỉnh bản ra (chỉ khi bản xa không có uv = vclod): mọi bản sao tách đỉnh của cùng một vị trí (cùng pháp tuyến, cùng
  // xương / trọng số) gộp làm một → bớt 1/2–2/3 số đỉnh, màu lấy theo đại diện (nướng từ uv của bản sao ấy)
  let mapOut = map, weldedOut = 0;
  if (vc || LOD_WELD === '1') {
    const seen = new Map(), remap = new Int32Array(n).fill(-1), keep = [];
    const q = (x, k) => Math.round(x * k);
    for (let j = 0; j < n; j++) {
      const v = map[j] * 3, u = map[j] * 4;
      const key = q(m.pos[v], 1e5) + ',' + q(m.pos[v + 1], 1e5) + ',' + q(m.pos[v + 2], 1e5) + '|' + q(m.nrm[v], 50) + ',' + q(m.nrm[v + 1], 50) + ',' + q(m.nrm[v + 2], 50)
        + '|' + m.joints[u] + '.' + q(m.weights[u], 200) + ',' + m.joints[u + 1] + '.' + q(m.weights[u + 1], 200) + ',' + m.joints[u + 2] + '.' + q(m.weights[u + 2], 200) + ',' + m.joints[u + 3] + '.' + q(m.weights[u + 3], 200);
      let t = seen.get(key);
      if (t === undefined) { t = keep.length; keep.push(map[j]); seen.set(key, t); }
      remap[j] = t;
    }
    const t2 = new Uint32Array(tris.length); let k2 = 0;                    // bỏ tam giác suy biến sinh ra sau khi hàn (nếu có)
    for (let i = 0; i < tris.length; i += 3) { const a = remap[tris[i]], b = remap[tris[i + 1]], c = remap[tris[i + 2]]; if (a !== b && b !== c && a !== c) { t2[k2++] = a; t2[k2++] = b; t2[k2++] = c; } }
    tris = t2.subarray(0, k2); mapOut = Int32Array.from(keep); weldedOut = n - keep.length;
  }
  const nOut = mapOut.length;
  const pick = (arr, k) => { const o = new arr.constructor(nOut * k); for (let j = 0; j < nOut; j++) for (let c = 0; c < k; c++) o[j * k + c] = arr[mapOut[j] * k + c]; return o; };
  return { pos: pick(Float32Array.from(m.pos), 3), nrm: pick(Float32Array.from(m.nrm), 3), uv: pick(Float32Array.from(m.uv), 2), joints: pick(m.joints, 4),
    weights: pick(Float32Array.from(m.weights), 4), tris: Uint32Array.from(tris), morphList: m.morphList.map(([name, d]) => [name, pick(Float32Array.from(d), 3)]), orig: new Int32Array(nOut).fill(-1), info, welded: [NW, N], weldedOut };
}

// ------------------------------------------------------------------ chạy
fs.mkdirSync(OUT, { recursive: true });
const cm = readCharMesh(MESH);
const m0 = { pos: cm.pos, nrm: cm.nrm, uv: cm.uv, joints: cm.joints, weights: cm.weights, tris: cm.tris, orig: cm.orig, lodSkip: cm.lodSkip,
  morphList: cm.meta.morphs.map((n, k) => [n, cm.morph.subarray(k * cm.pos.length, (k + 1) * cm.pos.length)]) };
const report = { rig: RIG, mesh: path.basename(MESH), nearVerts: cm.pos.length / 3, nearTris: cm.tris.length / 3 };
let nearTex = null;
for (const [suffix, label] of [['', 'near'], ['.hd', 'hd']]) {
  const src = path.join(SRC, RIG + suffix + '.glb');
  if (!fs.existsSync(src)) { report[label] = 'thiếu ' + src; continue; }
  const doc = await io.read(src);
  const r = replaceInDoc(doc, m0, label);
  if (label === 'near') { const t = r.prim.getMaterial()?.getBaseColorTexture?.(); nearTex = t ? { bytes: t.getImage(), mime: t.getMimeType() } : null; }
  await enableMeshopt(doc);
  const dst = path.join(OUT, RIG + suffix + '.glb');
  await io.write(dst, doc);
  report[label] = { bytes: fs.statSync(dst).size, bytesBefore: fs.statSync(src).size, untouched: r.mism, targets: r.targets, file: dst };
  console.log(`${label}: ${report[label].bytesBefore} → ${report[label].bytes} B (${(report[label].bytes - report[label].bytesBefore) / 1024 >= 0 ? '+' : ''}${((report[label].bytes - report[label].bytesBefore) / 1024).toFixed(1)} KB) · đỉnh gốc chưa dịch so bit với file gốc: POSITION ${r.mism.POSITION.mismatched}/${r.mism.POSITION.compared} lệch · TEXCOORD ${r.mism.TEXCOORD_0.mismatched}/${r.mism.TEXCOORD_0.compared} lệch · 12 morph, phần tử khác 0: ${Object.values(r.targets).filter((v) => typeof v === 'number').reduce((a, b) => a + b, 0)}`);
  if (r.mism.POSITION.mismatched) { console.error('DỪNG: có đỉnh gốc chưa dịch mà toạ độ lượng tử hoá khác file gốc → khung chuẩn hoá sai'); process.exit(3); }
}
{ // bản xa
  const src = path.join(SRC, RIG + '.lod.glb');
  const doc = await io.read(src);
  const oldPrim = doc.getRoot().listMeshes()[0].listPrimitives()[0];
  const vc = !!oldPrim.getAttribute('COLOR_0') && !oldPrim.getAttribute('TEXCOORD_0');      // bản xa gốc là «vclod»
  const m = simplifyLod(m0, cm.meta, vc);
  if (vc) { if (!nearTex) throw new Error('bản xa gốc là vclod nhưng bản gần không có ảnh baseColor để nướng màu'); m.col = await bakeColors(m.uv, nearTex); report.lodVclod = true; }
  const r = replaceInDoc(doc, m, 'lod');
  await enableMeshopt(doc);
  const dst = path.join(OUT, RIG + '.lod.glb');
  await io.write(dst, doc);
  report.lod = { bytes: fs.statSync(dst).size, bytesBefore: fs.statSync(src).size, verts: m.pos.length / 3, tris: m.tris.length / 3, zones: m.info, file: dst };
  console.log(`lod: ${report.lod.bytesBefore} → ${report.lod.bytes} B (${((report.lod.bytes - report.lod.bytesBefore) / 1024).toFixed(1)} KB) · ${m.tris.length / 3} tam giác · vùng: ${m.info.filter((z) => z.tris).map((z) => `${z.zone} ${z.tris}→${z.to} (sai số ${z.error})`).join(' · ')} · hàn ${m.welded[0]}/${m.welded[1]} đỉnh để giản lược${LOD_WELDN === '1' ? ' (không tính pháp tuyến)' : ''} · hàn bản ra bỏ ${m.weldedOut} bản sao · 12 morph${vc ? ' · vclod (COLOR_0 nướng từ texture)' : ''}`);
}
for (const s of ['.anim']) { const f = RIG + s + '.glb'; if (fs.existsSync(path.join(SRC, f))) fs.copyFileSync(path.join(SRC, f), path.join(OUT, f)); }   // nguyên bản
if (WANT_K2) { // 3 bản KTX2: dùng NGUYÊN scripts/ktx2-pack.mjs (nó đọc theo đường dẫn tương đối public/models) trong một thư mục tạm
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'hq-charfix-k2-'));
  const dir = path.join(tmp, 'public', 'models'); fs.mkdirSync(dir, { recursive: true });
  const ids = [RIG, RIG + '.hd', RIG + '.lod'].filter((id) => fs.existsSync(path.join(SRC, id + '.k2.glb')));   // chỉ bản k2 CÓ SẴN của rig (npc_nu: chỉ lod.k2)
  if (!ids.length) console.log('  k2: bản gốc không có file .k2.glb nào cho rig này → không sinh thêm');
  for (const id of ids) fs.copyFileSync(path.join(OUT, id + '.glb'), path.join(dir, id + '.glb'));
  const out = execFileSync(process.execPath, [path.join(ROOT, 'scripts', 'ktx2-pack.mjs'), ...ids], { cwd: tmp, encoding: 'utf8' });
  process.stdout.write(out.split('\n').map((l) => '  k2 ' + l).join('\n') + '\n');
  for (const id of ids) if (fs.existsSync(path.join(dir, id + '.k2.glb'))) fs.copyFileSync(path.join(dir, id + '.k2.glb'), path.join(OUT, id + '.k2.glb'));
  fs.rmSync(tmp, { recursive: true, force: true });
}
fs.writeFileSync(path.join(OUT, RIG + '.inject.json'), JSON.stringify(report, null, 1));
console.log('INJECT_OK', JSON.stringify({ near: report.near && report.near.bytes, hd: report.hd && report.hd.bytes, lod: report.lod && [report.lod.tris, report.lod.bytes], out: OUT }));
