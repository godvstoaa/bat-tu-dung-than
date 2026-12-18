// ============================================================================
//  PACK ASSET VA CHẠM BLENDER → public/models/impact-debris.glb (+ .k2.glb cho iPhone)
//  Việc «Cỏ giống thật + nhân vật Blender» (ZCode) · dòng §1 WORK_RULES.md · thiết kế impact-design §10.
//  Đầu vào (do Blender ghi): output/flora-char-2026-11-25/impact-blender/work/debris.json (12 mảnh vỡ: pos / nrm /
//  col không chỉ mục, khung glTF Y-lên) + work/atlas-mult.png (1024² RGBA: RGB = hệ số nhân, A = độ phủ).
//  Ra MỘT file public/models/impact-debris.glb:
//    · 12 node impact_<họ>_<0..2> — POSITION + NORMAL + COLOR_0 (màu × AO nướng), ≤ 60 tam giác / mảnh;
//    · 1 node impact_atlas (ô giữ texture) giữ texture atlas WebP EXT_texture_webp — engine lấy texture này làm
//      atlas decal (src/game/impact/impact-assets.js): một yêu cầu mạng cho cả mảnh vỡ lẫn decal, có / không có
//      file là một tín hiệu duy nhất (danh sách file lúc build của assets.js) → thiếu file không bao giờ gửi 404;
//    · extras của node impact_atlas: { impact: { atlas: { mode, size, kinds: CELL_KIND … } } } = hợp đồng với engine.
//  Đường nén của repo: quantize → meshopt → prune (giữ extras) → WebP (sharp). Bản iPhone: node scripts/ktx2-pack.mjs.
//    node scripts/impact-pack.mjs [--k2] [--quality=90]
//  Kiểm khi đóng gói: ≤ 60 tam giác / mảnh · atlas ≤ 1024² · tổng public/models/impact-* (không k2) ≤ 500 KB.
// ============================================================================
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { Document, NodeIO, Accessor } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, prune, quantize, meshopt, textureCompress } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
import sharp from 'sharp';
import { CELL_KIND } from '../src/game/impact/impact-recipes.js';
import { ATLAS_FILL } from '../src/game/impact/impact-standin.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BL = path.join(ROOT, 'output/flora-char-2026-11-25/impact-blender');
const WORK = path.join(BL, 'work'), MODELS = path.join(ROOT, 'public/models');
const argv = process.argv.slice(2);
const arg = (k, d) => { const a = argv.find((x) => x.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const QUALITY = Number(arg('quality', 90)), WANT_K2 = argv.includes('--k2');
const BUDGET_TOTAL = 500 * 1024, MAX_TRIS = 60, MAX_ATLAS = 1024;
const FAMILY = { chip_stone: 'chip', clod_earth: 'clod', splinter_wood: 'wood', leaf: 'leaf' };
const kb = (n) => `${(n / 1024).toFixed(1)} KB`;
const sha = (b) => createHash('sha256').update(b).digest('hex').slice(0, 12);

await MeshoptEncoder.ready; await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });

// ---------------------------------------------------------------- đầu vào
const debris = JSON.parse(fs.readFileSync(path.join(WORK, 'debris.json'), 'utf8'));
const atlasSrc = fs.readFileSync(path.join(WORK, 'atlas-mult.png'));                 // ảnh sáng tác: hàng 0 = TRÊN, ô 0 góc trái-trên
const atlasMeta = await sharp(atlasSrc).metadata();
// LẬT DỌC TOÀN atlas khi nhúng: texture glTF (và KTX2) KHÔNG bị lật khi nạp (flipY = false) → v = 0 là hàng đầu tiên của ảnh,
// trong khi shader pool decal (impact-fx-decal.js › aCell: v0 = 1 − (hàng + 1)/4) tính v theo quy ước ảnh ĐÃ LẬT của DataTexture
// thủ tục (flipY = true). Không lật = mỗi ô hiện nhầm ô đối xứng theo hàng (đất T3 hiện ra ô cháy, tuyết / cát hiện ra ô xước) —
// lỗi này bắt được bằng ảnh trong game (impact-blender/compare-r2), không thể thấy khi chỉ render Blender.
const atlasPng = await sharp(atlasSrc).flip().png().toBuffer();
const fields = JSON.parse(fs.readFileSync(path.join(WORK, 'compose-stats.json'), 'utf8'));
const problems = [];
if (atlasMeta.width !== atlasMeta.height || atlasMeta.width > MAX_ATLAS || (atlasMeta.width & (atlasMeta.width - 1))) problems.push(`atlas ${atlasMeta.width}×${atlasMeta.height} không phải lũy thừa hai ≤ ${MAX_ATLAS}`);
if (!atlasMeta.hasAlpha) problems.push('atlas không có kênh alpha');
for (const i of Object.keys(fields.cells)) if (fields.cells[i].borderA > 0.004) problems.push(`ô ${i} dính mép ô (alpha mép ${fields.cells[i].borderA})`);
const names = Object.keys(debris.pieces).sort();
if (names.length !== 12) problems.push(`phải có 12 mảnh vỡ, thấy ${names.length}`);
for (const n of names) if (debris.pieces[n].tris > MAX_TRIS) problems.push(`${n}: ${debris.pieces[n].tris} tam giác > ${MAX_TRIS}`);
if (problems.length) { for (const p of problems) console.error('LỖI:', p); process.exit(2); }

// ---------------------------------------------------------------- dựng tài liệu glTF
const doc = new Document();
const buf = doc.getRoot().listBuffers()[0] || doc.createBuffer();
const scene = doc.getRoot().getDefaultScene() || doc.createScene();
doc.getRoot().setDefaultScene(scene);
const acc = (type, arr) => doc.createAccessor().setType(type).setArray(arr).setBuffer(buf);
const flat = (a) => { const f = new Float32Array(a.length * a[0].length); a.forEach((v, i) => v.forEach((x, c) => { f[i * v.length + c] = x; })); return f; };
const mat = {};
for (const f of ['chip', 'clod', 'wood', 'leaf']) mat[f] = doc.createMaterial(`impact_${f}`).setBaseColorFactor([1, 1, 1, 1]).setDoubleSided(f === 'wood' || f === 'leaf');
const tris = {}, verts = {}, ext = {};
for (const name of names) {
  const p = debris.pieces[name], fam = FAMILY[name.replace(/^impact_/, '').replace(/_\d$/, '')];
  if (!fam) { console.error('tên node lạ:', name); process.exit(2); }
  const mesh = doc.createMesh(name).addPrimitive(doc.createPrimitive()
    .setAttribute('POSITION', acc(Accessor.Type.VEC3, flat(p.pos)))
    .setAttribute('NORMAL', acc(Accessor.Type.VEC3, flat(p.nrm)))
    .setAttribute('COLOR_0', acc(Accessor.Type.VEC3, flat(p.col)))
    .setMaterial(mat[fam]));
  doc.createNode(name).setMesh(mesh).setExtras({ family: fam, tris: p.tris });
  tris[name] = p.tris; verts[name] = p.verts; ext[name] = p.ext;
}
// texture atlas (WebP) + ô giữ tham chiếu (chỉ để texture không bị prune và GLB xem được bằng trình xem glTF)
// gltf-transform 4.5 không còn API sampler trên Texture (glTF mặc định = REPEAT) → engine BẮT BUỘC đặt CLAMP_TO_EDGE
// cho texture atlas lúc lấy ra (impact-assets.js › takeAtlas) — atlas 4×4 ô mà lặp mép sẽ dính ô kế bên.
const texture = doc.createTexture('impact_decals_atlas').setImage(atlasPng).setMimeType('image/png');
const atlasMat = doc.createMaterial('impact_atlas').setBaseColorFactor([1, 1, 1, 1]).setDoubleSided(true).setBaseColorTexture(texture).setAlphaMode('BLEND');
const quad = doc.createMesh('impact_atlas').addPrimitive(doc.createPrimitive()
  .setAttribute('POSITION', acc(Accessor.Type.VEC3, new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0])))
  .setAttribute('TEXCOORD_0', acc(Accessor.Type.VEC2, new Float32Array([0, 1, 1, 1, 1, 0, 0, 0])))
  .setIndices(acc(Accessor.Type.SCALAR, new Uint16Array([0, 1, 2, 0, 2, 3]))).setMaterial(atlasMat));
const CONTRACT = {
  v: 1, built: new Date().toISOString().slice(0, 10), source: 'scripts/blender/gen_impact_assets.py + gen_impact_fields.py · scripts/impact-pack.mjs',
  atlas: { node: 'impact_atlas', mode: 'mul', size: atlasMeta.width, cell: atlasMeta.width / 4, cols: 4, rows: 4, kinds: CELL_KIND, fill: ATLAS_FILL, floor: fields.floor,
    note: 'RGB = hệ số nhân (sRGB-encoded, giải mã → tuyến tính), A = độ phủ; hàng ảnh 0 = TRÊN = v = 1 = −z địa phương của decal' },
  debris: { tris, verts, ext },
};
// HỢP ĐỒNG nằm ở extras của chính node impact_atlas (gltf-transform 4.5 ghi extras node nhưng KHÔNG ghi extras gốc vào
// asset.extras khi xuất file — thất bại này bắt được bằng dò trong game thật); three GLTFLoader đưa extras node vào userData.
scene.addChild(doc.createNode('impact_atlas').setMesh(quad).setExtras({ impact: CONTRACT }));
for (const n of doc.getRoot().listNodes()) if (!n.getParentNode()) scene.addChild(n);
doc.getRoot().setName('HuyenQuan_Impact');
// (không đặt extras ở gốc: gltf-transform ghi ra thành thuộc tính `extras` top-level — không có trong đặc tả glTF 2.0)

// ---------------------------------------------------------------- nén theo đường của repo
await doc.transform(dedup(), textureCompress({ encoder: sharp, targetFormat: 'webp', quality: QUALITY }), prune({ keepExtras: true }), quantize(), meshopt({ encoder: MeshoptEncoder }), prune({ keepExtras: true }));
fs.mkdirSync(MODELS, { recursive: true });
const outFile = path.join(MODELS, 'impact-debris.glb');
await io.write(outFile, doc);

// ---------------------------------------------------------------- đọc lại để KIỂM (sau nén — đúng thứ trình duyệt nhận)
const back = await io.read(outFile);
const root = back.getRoot();
const exNode = root.listNodes().find((n) => n.getName() === 'impact_atlas');
const ex = exNode && exNode.getExtras() && exNode.getExtras().impact;
const texBack = root.listTextures()[0];
const imgBack = texBack.getImage();
const imgMeta = await sharp(imgBack).metadata();
const packed = [];
for (const n of root.listNodes()) {
  const m = n.getMesh(); if (!m || !/^impact_(chip_stone|clod_earth|splinter_wood|leaf)_\d$/.test(n.getName())) continue;
  const pr = m.listPrimitives()[0], P = pr.getAttribute('POSITION'), N = pr.getAttribute('NORMAL'), C = pr.getAttribute('COLOR_0');
  const t = P.getCount() / 3;
  if (t !== tris[n.getName()] || t > MAX_TRIS) problems.push(`${n.getName()}: đọc lại ${t} tam giác`);
  if (!N || !C) problems.push(`${n.getName()}: thiếu NORMAL / COLOR_0 sau nén`);
  packed.push({ name: n.getName(), tris: t, verts: P.getCount(), pos: `${P.getArray().constructor.name}${P.getNormalized() ? 'ⁿ' : ''}`, nrm: `${N?.getArray().constructor.name}${N?.getNormalized() ? 'ⁿ' : ''}`, col: `${C?.getArray().constructor.name}${C?.getNormalized() ? 'ⁿ' : ''}`, scale: n.getScale().map((x) => +x.toFixed(5)) });
}
if (!ex || !ex.atlas || ex.atlas.kinds?.length !== 16) problems.push('extras.impact (node impact_atlas) mất / sai sau prune');
if (rawExtrasOk(outFile) !== true) problems.push('GLB ghi ra không có extras.impact trong chunk JSON');
if (imgMeta.width > MAX_ATLAS) problems.push(`atlas trong GLB ${imgMeta.width}px > ${MAX_ATLAS}`);
if (texBack.getMimeType() !== 'image/webp') problems.push(`texture trong GLB là ${texBack.getMimeType()} (mong webp)`);
if (problems.length) { for (const p of problems) console.error('LỖI:', p); process.exit(2); }

// bản iPhone: texture → KTX2 (UASTC, GPUtranscode ASTC 4×4 = ¼ bộ nhớ RGBA8) bằng đường nén sẵn có của repo
let k2 = null;
if (WANT_K2) {
  const r = spawnSync(process.execPath, [path.join(ROOT, 'scripts/ktx2-pack.mjs'), 'impact-debris'], { cwd: ROOT, encoding: 'utf8' });
  (r.stdout || '').split('\n').filter(Boolean).forEach((l) => console.log('  k2:', l));
  if (r.status !== 0) console.error('  k2 LỖI:', (r.stderr || r.message || '').slice(0, 400));
  const f = path.join(MODELS, 'impact-debris.k2.glb');
  if (fs.existsSync(f)) k2 = { file: 'impact-debris.k2.glb', bytes: fs.statSync(f).size };
}

function rawExtrasOk(file) {               // đọc thẳng chunk JSON của file (không qua gltf-transform) — đúng thứ trình duyệt nhận
  const b = fs.readFileSync(file), jl = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + jl).toString('utf8').trim());
  const nd = (j.nodes || []).find((n) => n.name === 'impact_atlas');
  const a = nd && nd.extras && nd.extras.impact && nd.extras.impact.atlas;
  return !!(a && a.mode === 'mul' && Array.isArray(a.kinds) && a.kinds.length === 16 && a.size <= MAX_ATLAS);
}

// ---------------------------------------------------------------- số đo + báo cáo
const files = fs.readdirSync(MODELS).filter((f) => f.startsWith('impact-')).sort().map((f) => ({ file: f, bytes: fs.statSync(path.join(MODELS, f)).size, sha: sha(fs.readFileSync(path.join(MODELS, f))) }));
const total = files.filter((f) => !f.file.endsWith('.k2.glb')).reduce((a, f) => a + f.bytes, 0);
const over = total > BUDGET_TOTAL;
fs.copyFileSync(path.join(WORK, 'atlas-mult-preview.png'), path.join(BL, 'atlas-sheet.png'));   // ảnh sáng tác (đứng đầu) để người xem
fs.writeFileSync(path.join(BL, 'atlas-embedded-flipped.png'), await sharp(atlasPng).png().toBuffer());
const report = {
  built: new Date().toISOString(), quality: QUALITY, files, totalDesktopBytes: total, budgetDesktopBytes: BUDGET_TOTAL, overBudget: over, k2,
  atlas: { size: imgMeta.width, format: texBack.getMimeType(), bytes: imgBack.length, cells: fields.cells, embedded: 'lật dọc toàn ảnh (texture glTF / KTX2 không lật khi nạp)' },
  glb: { bytes: fs.statSync(outFile).size, pieces: packed, extrasKeys: Object.keys(ex || {}), extensionsUsed: root.listExtensionsUsed().map((e) => e.extensionName) },
};
fs.writeFileSync(path.join(BL, 'pack-report.json'), JSON.stringify(report, null, 1));
console.log('GLB', kb(report.glb.bytes), '·', path.relative(ROOT, outFile).replace(/\\/g, '/'), '·', report.glb.extensionsUsed.join(' · '));
console.log('atlas', `${imgMeta.width}² ${texBack.getMimeType()} ${kb(imgBack.length)}`);
for (const p of packed) console.log(`  ${p.name.padEnd(24)} ${String(p.tris).padStart(2)} tam giác · ${String(p.verts).padStart(4)} đỉnh · ${p.pos} / ${p.nrm} / ${p.col}`);
console.log('file public/models/impact-*:', files.map((f) => `${f.file} ${kb(f.bytes)}`).join(' · '));
console.log(`tổng bản máy bàn ${kb(total)} / ${kb(BUDGET_TOTAL)}${over ? '  ← VƯỢT NGÂN SÁCH' : '  (đạt)'}${k2 ? ` · iPhone ${kb(k2.bytes)}` : ' · chưa đóng .k2 (thêm --k2)'}`);
process.exit(over ? 2 : 0);
