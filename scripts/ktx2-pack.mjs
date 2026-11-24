// BẢN TEXTURE NÉN GPU CHO iPHONE (docs/IOS-DICH-CHUYEN-MANIFEST.md §19): public/models/<id>.glb → public/models/<id>.k2.glb
//  · mỗi texture: sharp giải mã (WebP / PNG / JPEG) → thu theo ĐÚNG trần iPhone đang hiện (màu ≤ 1024, phụ ≤ 512, cạnh bội 4)
//    → toktx UASTC mức 2 + zstd 18 + mipmap lanczos4 (sRGB cho màu, tuyến tính cho phụ) → KHR_texture_basisu;
//  · hình học giữ nguyên nén meshopt (đã lượng tử hoá — mã hoá lại không mất);
//  · GLB không có texture / đã có .k2 mới hơn bản gốc → bỏ qua.
//   node scripts/ktx2-pack.mjs lib_tp_sakura.near hall_main …        (hoặc --list tệp.txt, mỗi dòng một id)
//   node scripts/ktx2-pack.mjs --imp     ảnh xa cây cổ thụ models/*.imp.png → *.imp.ktx2 (LẬT DỌC: texture nén không lật khi nạp)
//   cần KTX-Software (toktx) trên PATH.
//  Cây cổ thụ lib_tp_*: phụ cũng ≤ 1024 (bộ nạp riêng bigtrees.js chỉ chịu trần 1024 — giữ đúng hình đang hiện trên iPhone).
import fs from 'fs';
import path from 'path';
import os from 'os';
import { execFileSync } from 'child_process';
import sharp from 'sharp';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, KHRTextureBasisu, EXTTextureWebP } from '@gltf-transform/extensions';
import { listTextureSlots } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';

const DIR = 'public/models', CAP_COLOR = 1024, CAP_AUX = 512;
const COLOR = /baseColor|emissive|diffuse|specularColor|sheenColor/i;
let ids = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const li = process.argv.indexOf('--list'); if (li > 0) ids = fs.readFileSync(process.argv[li + 1], 'utf8').split(/\s+/).filter(Boolean);
const force = process.argv.includes('--force');
await MeshoptDecoder.ready; await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'k2-'));
const m4 = (n) => Math.max(4, Math.round(n / 4) * 4);
let tot0 = 0, tot1 = 0, gpu0 = 0, gpu1 = 0;
if (process.argv.includes('--imp')) ids = [];
for (const f of process.argv.includes('--imp') ? fs.readdirSync(DIR).filter((f) => f.endsWith('.imp.png')) : []) {
  const src = path.join(DIR, f), dst = src.replace(/\.png$/, '.ktx2'), png = path.join(tmp, 'imp.png');
  if (!force && fs.existsSync(dst) && fs.statSync(dst).mtimeMs > fs.statSync(src).mtimeMs) { console.log('đã có', f); continue; }
  const meta = await sharp(src).metadata(), w = m4(meta.width), h = m4(meta.height);
  await sharp(src).flip().resize(w, h, { fit: 'fill' }).png().toFile(png);
  execFileSync('toktx', ['--t2', '--encode', 'uastc', '--uastc_quality', '2', '--zcmp', '18', '--genmipmap', '--filter', 'lanczos4', '--assign_oetf', 'srgb', '--assign_primaries', 'bt709', dst, png], { stdio: 'pipe' });
  const a = fs.statSync(src).size, b = fs.statSync(dst).size; tot0 += a; tot1 += b; gpu0 += w * h * 4 * 1.33; gpu1 += w * h * 1.33;
  console.log(`${f} ${meta.width}x${meta.height}: ${(a / 1024) | 0}K → ${(b / 1024) | 0}K`);
}
for (const id0 of ids) {
  const id = id0.replace(/\.glb$/, ''), src = path.join(DIR, id + '.glb'), dst = path.join(DIR, id + '.k2.glb');
  if (!fs.existsSync(src)) { console.log('thiếu', id); continue; }
  if (!force && fs.existsSync(dst) && fs.statSync(dst).mtimeMs > fs.statSync(src).mtimeMs) { console.log('đã có', id); continue; }
  const doc = await io.read(src), root = doc.getRoot(), texs = root.listTextures();
  if (!texs.length) { console.log('không texture', id); continue; }
  let n = 0;
  for (const [i, t] of texs.entries()) {
    const img = t.getImage(); if (!img || t.getMimeType() === 'image/ktx2') continue;
    const slots = listTextureSlots(t), color = slots.some((s) => COLOR.test(s)), cap = color || id.startsWith('lib_tp_') ? CAP_COLOR : CAP_AUX;
    const meta = await sharp(Buffer.from(img)).metadata();
    const k = Math.min(1, cap / Math.max(meta.width, meta.height)), w = m4(meta.width * k), h = m4(meta.height * k);
    const png = path.join(tmp, `${i}.png`), out = path.join(tmp, `${i}.ktx2`);
    await sharp(Buffer.from(img)).resize(w, h, { fit: 'fill', kernel: 'lanczos3' }).png().toFile(png);
    execFileSync('toktx', ['--t2', '--encode', 'uastc', '--uastc_quality', '2', '--zcmp', '18', '--genmipmap', '--filter', 'lanczos4',
      '--assign_oetf', color ? 'srgb' : 'linear', '--assign_primaries', color ? 'bt709' : 'none', out, png], { stdio: 'pipe' });
    t.setImage(new Uint8Array(fs.readFileSync(out))).setMimeType('image/ktx2');
    gpu0 += meta.width * meta.height * 4 * 1.33; gpu1 += w * h * 1.33; n++;
    console.log(`  ${id} #${i} ${slots.join(',')} ${meta.width}x${meta.height} ${meta.format} ${(img.byteLength / 1024) | 0}K → ${w}x${h} ktx2 ${(fs.statSync(out).size / 1024) | 0}K`);
  }
  if (!n) { console.log('không texture cần chuyển', id); continue; }
  doc.createExtension(KHRTextureBasisu).setRequired(true);
  if (!root.listTextures().some((t) => t.getMimeType() === 'image/webp')) root.listExtensionsUsed().find((e) => e instanceof EXTTextureWebP)?.dispose();
  await io.write(dst, doc);
  const a = fs.statSync(src).size, b = fs.statSync(dst).size; tot0 += a; tot1 += b;
  console.log(`${id}: ${(a / 1024) | 0}K → ${(b / 1024) | 0}K`);
}
fs.rmSync(tmp, { recursive: true, force: true });
console.log(`TỔNG tệp ${(tot0 / 1e6).toFixed(1)} → ${(tot1 / 1e6).toFixed(1)} MB · GPU (nếu không thu) ${(gpu0 / 1e6).toFixed(0)} → ${(gpu1 / 1e6).toFixed(0)} MB`);
