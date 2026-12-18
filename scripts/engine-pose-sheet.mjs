// ============================================================================
//  engine-pose-sheet.mjs — ghép ảnh của PHÒNG ĐO thành bảng so sánh (một hàng = một tư thế, cột = biến thể, khung = góc máy).
//  Việc B đợt «tỉ lệ tay». CHỈ ĐỌC ảnh trong output/…/charfix/arms/engine/lab/<nhãn>/<rig>-<biến-thể>/<tư thế>-<góc>.jpg.
//
//    node scripts/engine-pose-sheet.mjs --rig npc_nu --poses seat_tea_sip,seat_calm,hold --views q34 \
//        --variants b1/orig-old,b1/cand-old,s1/cand-stage --out output/…/engine/view-x.jpg [--cell 340] [--label "gốc|ứng viên·mã cũ|ứng viên·bản dựng"]
// ============================================================================
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const LABDIR = path.join(ROOT, 'output/flora-char-2026-11-25/charfix/arms/engine/lab');
const args = process.argv.slice(2);
const flag = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const RIG = flag('--rig', 'npc_nu'), POSES = flag('--poses', 'seat_calm').split(',').map((s) => s.trim());
const VIEWS = flag('--views', 'q34').split(',').map((s) => s.trim());
const VARS = flag('--variants', 'b1/orig-old,b1/cand-old').split(',').map((s) => s.trim());
const LABELS = flag('--label', '').split('|');
const CELL = +flag('--cell', 340), OUT = path.resolve(ROOT, flag('--out', 'output/flora-char-2026-11-25/charfix/arms/engine/view.jpg'));
const H = Math.round(CELL * 600 / 520), PAD = 6, TOP = LABELS.length ? 34 : 0;
const W = VIEWS.length * VARS.length * (CELL + PAD) + PAD, Htot = TOP + POSES.length * (H + PAD) + PAD;
const comp = [];
for (let c = 0; c < VIEWS.length; c++) for (let v = 0; v < VARS.length; v++) {
  const [tag, vr] = VARS[v].split('/');
  for (let p = 0; p < POSES.length; p++) {
    const f = path.join(LABDIR, tag, `${RIG}-${vr}`, `${POSES[p]}-${VIEWS[c]}.jpg`);
    if (!fs.existsSync(f)) continue;
    comp.push({ input: await sharp(f).resize(CELL, H, { fit: 'contain', background: '#20242a' }).toBuffer(), left: PAD + (c * VARS.length + v) * (CELL + PAD), top: TOP + p * (H + PAD) });
  }
}
const svg = (txt, x, y, size, col) => `<text x="${x}" y="${y}" font-family="Segoe UI, Arial, sans-serif" font-size="${size}" font-weight="700" fill="${col}">${txt}</text>`;
let heads = '';
if (LABELS.length) for (let c = 0; c < VIEWS.length; c++) for (let v = 0; v < VARS.length; v++) heads += svg(`${LABELS[v] || VARS[v]}`, PAD + (c * VARS.length + v) * (CELL + PAD) + 4, 24, 19, '#ffffff');
for (let c = 0; c < VIEWS.length; c++) heads += svg(`${POSES.join(' · ')} — ${RIG} — góc ${VIEWS[c]}`, PAD + c * VARS.length * (CELL + PAD) + CELL * VARS.length - 4, 24, 14, '#ffd27a').replace(`<text x="`, `<text text-anchor="end" x="`);
await sharp({ create: { width: W, height: Htot, channels: 3, background: '#111417' } }).composite([{ input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${Htot}">${heads}</svg>`), left: 0, top: 0 }, ...comp]).jpeg({ quality: 84 }).toFile(OUT);
console.log(`${OUT}  (${W}×${Htot}, ${comp.length} khung)`);
