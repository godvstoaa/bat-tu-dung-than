// ============================================================================
//  char-arm-pairs.mjs — ghép ảnh TRONG GAME TRƯỚC | SAU (scripts/char-shots.mjs, cùng tên ảnh = cùng camera) thành cặp có nhãn. CHỈ ĐỌC ảnh.
//    node scripts/char-arm-pairs.mjs --a <thư mục before> --b <thư mục after> --out <thư mục ra> --names full_front,pose_wave --ver v1 [--k 1,5716] [--rig npc_nu]
// ============================================================================
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const flag = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const A = path.resolve(ROOT, flag('--a', '')), B = path.resolve(ROOT, flag('--b', '')), OUT = path.resolve(ROOT, flag('--out', ''));
const TA = flag('--a-tag', 'before'), TB = flag('--b-tag', 'after'), NAMES = flag('--names', '').split(',').map((s) => s.trim()).filter(Boolean);
const VER = flag('--ver', 'v1'), KLAB = flag('--k', ''), RIG = flag('--rig', 'npc_nu'), W = +flag('--w', '960');
// --crop x,y,w,h (trên ảnh gốc 1280×720) --zoom k : phóng vùng nhân vật từ chính ảnh trong game (ảnh «full», «pose» nhân vật đứng giữa khung)
const CROP = flag('--crop', '') ? flag('--crop', '').split(',').map(Number) : null, ZOOM = +flag('--zoom', '2'), PREFIX = flag('--prefix', 'g4');
const SUF = flag('--suffix', '');                       // ảnh gắn versuffix (char-arm-ingame.mjs ghi <tag>_<tên>-v2.jpg) → --suffix -v2
if (!flag('--a') || !flag('--b') || !flag('--out') || !NAMES.length) { console.error('thiếu --a / --b / --out / --names'); process.exit(2); }
fs.mkdirSync(OUT, { recursive: true });
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const FONT = 'Segoe UI, Tahoma, Arial, sans-serif';
const bar = (w, items, h = 46) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="${w}" height="${h}" fill="rgba(16,20,24,0.82)"/>${items.map((it) => `<text x="${it.x}" y="${h - 15}" font-family="${FONT}" font-size="${it.size || 22}" font-weight="600" fill="${it.color || '#fff'}">${esc(it.text)}</text>`).join('')}</svg>`;
const foot = (w, text, h = 40) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="${w}" height="${h}" fill="#101418"/><text x="${w / 2}" y="${h - 12}" font-family="${FONT}" font-size="19" fill="#dfe6ec" text-anchor="middle">${esc(text)}</text></svg>`;
const made = [];
for (const name of NAMES) {
  const fa = path.join(A, `${TA}_${name}${SUF}.jpg`), fb = path.join(B, `${TB}_${name}${SUF}.jpg`);
  if (!fs.existsSync(fa) || !fs.existsSync(fb)) { console.log('THIẾU', name, fs.existsSync(fa), fs.existsSync(fb)); continue; }
  const ma = await sharp(fa).metadata(), mb = await sharp(fb).metadata();
  const src = (f) => (CROP ? sharp(f).extract({ left: CROP[0], top: CROP[1], width: CROP[2], height: CROP[3] }).resize(Math.round(CROP[2] * ZOOM), Math.round(CROP[3] * ZOOM), { kernel: 'cubic' }) : sharp(f));
  const WH = CROP ? [Math.round(CROP[2] * ZOOM), Math.round(CROP[3] * ZOOM)] : [ma.width, ma.height];
  const w = Math.min(W, WH[0]), H = Math.round(w * WH[1] / WH[0]), HB = H, HH = Math.max(H, HB);
  const mk = async (f, label, color, h) => src(f).resize(w, h, { fit: 'contain', background: '#101418' }).extend({ top: 0, bottom: HH - h, background: '#101418' })
    .composite([{ input: Buffer.from(bar(w, [{ x: 12, text: label, color }])), left: 0, top: 0 }]).png().toBuffer();
  const ia = await mk(fa, `TRƯỚC · ${RIG} (public/models)`, '#ffffff', H), ib = await mk(fb, `SAU · k = ${KLAB} (ứng viên)`, '#ffd54a', HB);
  const file = path.join(OUT, `${PREFIX}_${name}-${VER}.jpg`);
  await sharp({ create: { width: 2 * w + 8, height: HH + 40, channels: 3, background: '#101418' } })
    .composite([{ input: ia, left: 0, top: 0 }, { input: ib, left: w + 8, top: 0 }, { input: Buffer.from(foot(2 * w + 8, `${RIG} · TRONG GAME (server kiểm 5330, scripts/char-shots.mjs) · ảnh «${name}»${CROP ? ` · phóng ×${ZOOM} vùng ${CROP.join(',')}` : ''} · TRƯỚC | SAU`)), left: 0, top: HH }])
    .jpeg({ quality: 90 }).toFile(file);
  made.push(path.basename(file));
}
console.log('PAIRS_OK', JSON.stringify({ made, count: made.length }));
