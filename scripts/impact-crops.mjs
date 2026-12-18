// ============================================================================
//  CẮT VÙNG QUANH ĐIỂM VA CHẠM TỪ ẢNH CHỤP impact-shots.mjs — ghép TRƯỚC | SAU cạnh nhau, phóng ×2 để soi mắt.
//    node scripts/impact-crops.mjs <thư mục trước> <thư mục sau> <thư mục ra> [kịch-bản:khung;…] [--tagA=tiền-tố-trước] [--tagB=tiền-tố-sau] [--force]
//  (mặc định: dirt-30m · stone-30m · stone-8m · grass-30m · sand-26 · snow-8m; khung 3 = 0,33 s · 4 = 1 s · 5 = 4 s sau va chạm)
//  Tâm vùng cắt theo toạ độ màn hình của điểm va chạm trong ảnh (đo tay từng kịch bản — xem bảng CTR ở dưới).
// ============================================================================
import sharp from 'sharp';
import { readdirSync, mkdirSync, existsSync } from 'node:fs';
import path from 'node:path';

const pos = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const opt = (k) => { const a = process.argv.slice(2).find((x) => x.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : ''; };
const [dirA, dirB, dirOut, list] = pos;
if (!dirA || !dirB || !dirOut) { console.error('dùng: node scripts/impact-crops.mjs <trước> <sau> <ra> [kịch bản,khung;…]'); process.exit(2); }
mkdirSync(dirOut, { recursive: true });
// kịch bản → [x, y] tâm vùng cắt (ảnh 1600×900) · bề rộng × cao vùng cắt
const CTR = { 'b-dirt-30m': [790, 470, 620, 400], 'b-dirt-8m': [800, 470, 620, 400], 'd-stone-30m': [790, 455, 620, 400], 'd-stone-8m': [800, 460, 620, 400], 'd-grass-30m': [800, 450, 620, 400], 'd-sand-26': [800, 500, 620, 400], 'd-snow-8m': [800, 480, 620, 400] };
const want = (list || 'b-dirt-30m:3,b-dirt-30m:4,d-stone-30m:3,d-stone-30m:4,d-stone-8m:4,d-grass-30m:4,d-sand-26:4,d-snow-8m:4').split(',').map((s) => s.split(':'));
const tagOf = (dir) => readdirSync(dir).find((f) => f.endsWith('.png')).split('-')[0];
const tA = opt('tagA') || tagOf(dirA), tB = opt('tagB') || tagOf(dirB);     // thư mục có nhiều tiền tố (before / before2) thì ghi rõ --tagA
for (const [sc, fr] of want) {
  const [cx, cy, w, h] = CTR[sc] || [800, 460, 620, 400];
  const box = { left: Math.round(cx - w / 2), top: Math.round(cy - h / 2), width: w, height: h };
  const cut = async (dir, tag) => { const f = path.join(dir, `${tag}-${sc}-${fr}.png`); return sharp(f).extract(box).resize(w * 2, h * 2, { kernel: 'lanczos3' }).png().toBuffer(); };
  const a = await cut(dirA, tA), b = await cut(dirB, tB);
  const out = path.join(dirOut, `cmp-${sc}-f${fr}.png`);
  if (existsSync(out) && !argv.includes('--force')) { console.log('bỏ qua (đã có, thêm --force để ghi lại):', out); continue; }   // ảnh sinh lại phải đặt tên mới
  await sharp({ create: { width: w * 4 + 12, height: h * 2, channels: 3, background: '#ffffff' } })
    .composite([{ input: a, left: 0, top: 0 }, { input: b, left: w * 2 + 12, top: 0 }]).png().toFile(out);
  console.log('xong', out);
}
