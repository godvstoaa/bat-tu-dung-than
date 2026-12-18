// ============================================================================
//  char-sheet.mjs — ghép ẢNH BẰNG CHỨNG của pipeline sửa lưới nhân vật (sharp). Không sửa tool của người khác
//  (output/flora-char-2026-11-25/before/char/tools/sheet.mjs chỉ dùng để đọc; sheet ở đây ghi vào --out của pipeline).
//   · tiles Blender của gen_char_look.py (trước | sau) → sheet «after» (toàn thân / cận cảnh / tư thế) + sheet SO SÁNH trước|sau
//   · tiles morph của gen_char_morphsheet.py            → <rig>_morphs_1p0_A/B/C.png (mỗi morph: hàng trung tính trên, +1.0 dưới)
//   · ảnh in-game của char-shots.mjs (2 thư mục)        → <rig>_ingame_<nhóm>.png (trước | sau cùng một khung hình)
//
//    node scripts/char-sheet.mjs --rig hero_m --out <thư mục> [--tiles-before <dir> --tiles-after <dir>] [--morph <dir>] \
//         [--ing before=<dir>,candidate=<dir>]
//  Docs: docs/designs/NHAN-VAT-SUA-BLENDER-2026-11-25.md.
// ============================================================================
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const args = process.argv.slice(2);
const flag = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const RIG = flag('--rig', 'hero_m');
const OUT = path.resolve(flag('--out', 'output/charfix-sheets'));
const SUFFIX = flag('--suffix', '');                                   // ảnh sinh lại → tên mới (vd --suffix -v2): công cụ đọc ảnh trả bản cũ theo tên
const TB = flag('--tiles-before', ''), TA = flag('--tiles-after', ''), MORPH = flag('--morph', ''), ING = flag('--ing', '');
fs.mkdirSync(OUT, { recursive: true });

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const svg = (w, h, body) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><defs><style>text{font-family:'Segoe UI','Helvetica Neue',Arial,sans-serif;}</style></defs>${body}</svg>`);
const exists = (f) => !!f && fs.existsSync(f);
const made = [];

async function tile(cell, tw, th) {
  const fit = cell.fit || 'contain';
  const base = exists(cell.img)
    ? await sharp(cell.img).resize(tw, th, { fit, background: '#1b1b1b' }).png().toBuffer()
    : await sharp({ create: { width: tw, height: th, channels: 3, background: '#2d2d2d' } }).png().toBuffer();
  const fsz = Math.max(11, Math.round(th * 0.036)), bar = Math.round(fsz * 2.05);
  const body = `<rect x="0" y="${th - bar}" width="${tw}" height="${bar}" fill="rgba(0,0,0,0.64)"/>` +
    `<text x="6" y="${th - bar + fsz * 1.36}" font-size="${fsz}" font-weight="600" fill="#fff">${esc(cell.label || (cell.img ? path.basename(cell.img) : '—'))}</text>` +
    (cell.sub ? `<text x="${tw - 6}" y="${th - bar + fsz * 1.36}" font-size="${Math.round(fsz * 0.92)}" fill="#d5dde3" text-anchor="end">${esc(cell.sub)}</text>` : '');
  return sharp(base).composite([{ input: svg(tw, th, body) }]).png().toBuffer();
}

/** grid: các hàng cùng số cột, mỗi ô {img, label, sub, fit} (null = ô trống). */
async function sheet(name, title, sub, grid, tw, th, note = '') {
  const cols = Math.max(...grid.map((r) => r.length)), rows = grid.length, TOP = 84, GAP = 4;
  const W = cols * tw + (cols + 1) * GAP, H = TOP + rows * (th + GAP) + GAP + (note ? 38 : 0);
  const parts = [{ input: svg(W, TOP, `<rect width="${W}" height="${TOP}" fill="#111"/><text x="14" y="33" font-size="23" font-weight="700" fill="#fff">${esc(title)}</text><text x="14" y="59" font-size="15" fill="#cfd6dd">${esc(sub)}</text>`), left: 0, top: 0 }];
  for (let r = 0; r < rows; r++) for (let c = 0; c < grid[r].length; c++) {
    const cell = grid[r][c];
    if (!cell) continue;
    parts.push({ input: await tile(cell, tw, th), left: GAP + c * (tw + GAP), top: TOP + GAP + r * (th + GAP) });
  }
  if (note) parts.push({ input: svg(W - 2 * GAP, 34, `<text x="4" y="23" font-size="15" fill="#e8b84a">${esc(note)}</text>`), left: GAP, top: H - 36 });
  const f = path.join(OUT, name.replace(/.png$/, SUFFIX + '.png'));
  await sharp({ create: { width: W, height: H, channels: 3, background: '#1b1b1b' } }).composite(parts).png({ compressionLevel: 8 }).toFile(f);
  made.push(`${name.replace(/.png$/, SUFFIX + '.png')}  ${W}×${H}`);
}

// ---------------------------------------------------------------- tiles Blender (gen_char_look.py)
if (TB && TA) {
  const VIEWS = ['front', 'side', 'back', 'three_quarter', 'game'];
  const VL = { front: 'chính diện', side: 'nghiêng', back: 'lưng', three_quarter: '3/4', game: 'camera game 10 m' };
  const ML = { textured: 'màu', clay: 'đất sét', silhouette: 'bóng' };
  const t = (dir, tag, mode, view) => path.join(dir, RIG, `s1_${tag}_${mode}_${view}.png`);
  const c = (img, label, sub) => ({ img, label, sub });
  // A1 — after: toàn thân
  const g1 = [];
  for (const tag of ['near', 'lod']) for (const mode of ['textured', 'clay', 'silhouette']) g1.push(VIEWS.map((v) => c(t(TA, tag, mode, v), `${tag === 'near' ? 'GẦN' : 'XA'} · ${ML[mode]} · ${VL[v]}`, 'after')));
  await sheet(`${RIG}_after_1_views.png`, `${RIG} — sheet 1 · tư thế gốc · SAU KHI SỬA (bản ứng viên)`, 'bậc gần (hero_m.glb) và bậc xa (hero_m.lod.glb): màu · đất sét · bóng — chính diện / nghiêng / lưng / 3-4 / camera game', g1, 400, 400);
  // A2 — after: cận cảnh
  const SUBJ = ['face_front', 'face_three_quarter', 'face_front_landmarks', 'face_side_landmarks', 'handl_palm', 'handl_back', 'handr_palm', 'handr_back',
    'footl_side', 'footl_front', 'footr_side', 'footr_front', 'neck_shoulder_front', 'neck_shoulder_back_three_quarter', 'waist_belt_front', 'waist_belt_back_three_quarter',
    'hem_front', 'hem_side', 'knees_front', 'knees_three_quarter', 'elbowl', 'elbowr'];
  const s2 = (dir, s, m) => path.join(dir, RIG, `s2_${s}_${m}.png`);
  const g2 = [];
  for (let i = 0; i < SUBJ.length; i += 3) g2.push(SUBJ.slice(i, i + 3).flatMap((s) => [c(s2(TA, s, 'textured'), s, 'after · màu'), c(s2(TA, s, 'clay'), s, 'after · đất sét')]));
  await sheet(`${RIG}_after_2_closeups.png`, `${RIG} — sheet 2 · cận cảnh bậc gần · SAU KHI SỬA`, 'mỗi chi tiết: màu | đất sét — mặt, hai tay, hai chân, cổ/vai, eo/đai, gấu áo, gối, khuỷu', g2, 400, 400);
  // A3 — after: tư thế từ clip thật
  const A3 = ['front', 'side', 'three_quarter', 'handl_front', 'handl_side', 'handr_front', 'handr_side', 'footl_front', 'footl_side', 'footr_front', 'footr_side'];
  const PL = { walk: 'đi', sit: 'ngồi', wave: 'vẫy' };
  const g3 = [];
  for (const p of ['walk', 'sit', 'wave']) {
    const cells = A3.map((v) => c(path.join(TA, RIG, `s3_${p}_${v}.png`), `${PL[p]} · ${v.replace('three_quarter', '3/4').replace('hand', 'tay ').replace('foot', 'chân ')}`, 'after'));
    g3.push(cells.slice(0, 6)); g3.push([...cells.slice(6), null]);
  }
  await sheet(`${RIG}_after_3_action.png`, `${RIG} — sheet 3 · tư thế từ clip thật (lưới gần trên xương bậc xa) · SAU KHI SỬA`, 'đi / ngồi / vẫy: toàn thân + cận hai tay + hai chân', g3, 400, 400);

  // C — so sánh TRƯỚC | SAU
  const cmp = (list, name, title, sub, modes = ['textured', 'clay'], tw = 600) => {
    const g = list.map((s) => modes.flatMap((m) => [c(s2(TB, s, m), s, 'TRƯỚC · ' + ML[m]), c(s2(TA, s, m), s, 'SAU · ' + ML[m])]));
    return sheet(name, title, sub, g, tw, tw);
  };
  await cmp(['handl_palm', 'handl_back', 'handr_palm', 'handr_back'], `${RIG}_cmp_hands.png`, `${RIG} — TAY: TRƯỚC | SAU`, '4 hàng: lòng bàn tay trái · mu trái · lòng phải · mu phải. Mỗi hàng: TRƯỚC màu | SAU màu | TRƯỚC đất sét | SAU đất sét');
  await cmp(['face_front', 'face_three_quarter', 'face_side_landmarks', 'face_front_landmarks', 'neck_shoulder_front'], `${RIG}_cmp_face.png`, `${RIG} — MẶT: TRƯỚC | SAU`, 'chính diện · 3-4 · nghiêng (chấm = mốc đo) · mốc · cổ/vai. Mỗi cột: TRƯỚC màu | SAU màu | TRƯỚC đất sét | SAU đất sét');
  const g = VIEWS.map((v) => [c(t(TB, 'near', 'textured', v), `gần · màu · ${VL[v]}`, 'TRƯỚC'), c(t(TA, 'near', 'textured', v), `gần · màu · ${VL[v]}`, 'SAU')]);
  g.push([c(t(TB, 'lod', 'textured', 'game'), 'xa · màu · camera game', 'TRƯỚC'), c(t(TA, 'lod', 'textured', 'game'), 'xa · màu · camera game', 'SAU')]);
  g.push([c(t(TB, 'lod', 'clay', 'front'), 'xa · đất sét · chính diện', 'TRƯỚC'), c(t(TA, 'lod', 'clay', 'front'), 'xa · đất sét · chính diện', 'SAU')]);
  await sheet(`${RIG}_cmp_views.png`, `${RIG} — TOÀN THÂN: TRƯỚC | SAU`, 'bậc gần (màu) 5 góc nhìn + bậc xa ở camera game + bậc xa đất sét', g, 600, 600);
  const BODY = ['footl_side', 'footl_front', 'knees_front', 'knees_three_quarter', 'elbowl', 'elbowr', 'waist_belt_front', 'hem_front', 'hem_side', 'neck_shoulder_back_three_quarter', 'waist_belt_back_three_quarter', 'footr_side'];
  for (const [part, list] of [['a', BODY.slice(0, 6)], ['b', BODY.slice(6)]]) {
    const gb = list.map((s) => [c(s2(TB, s, 'textured'), s, 'TRƯỚC'), c(s2(TA, s, 'textured'), s, 'SAU')]);
    await sheet(`${RIG}_cmp_body_${part}.png`, `${RIG} — PHẦN KHÁC (không chủ đích sửa): TRƯỚC | SAU — ${part}`, 'chân, gối, khuỷu, eo/đai, gấu áo, cổ/vai — kiểm tra không có gì hồi quy (màu)', gb, 480, 480);
  }
  for (const p of ['walk', 'sit', 'wave']) {
    const ga = ['front', 'three_quarter', 'handl_front', 'handl_side', 'handr_front', 'handr_side'].map((v) => [c(path.join(TB, RIG, `s3_${p}_${v}.png`), `${PL[p]} · ${v}`, 'TRƯỚC'), c(path.join(TA, RIG, `s3_${p}_${v}.png`), `${PL[p]} · ${v}`, 'SAU')]);
    await sheet(`${RIG}_cmp_action_${p}.png`, `${RIG} — tư thế ${PL[p].toUpperCase()}: TRƯỚC | SAU`, 'toàn thân + cận hai tay (lưới gần, clip thật) — xem cổ tay / bàn tay biến dạng đúng không', ga, 480, 480);
  }
}

// ---------------------------------------------------------------- morph (gen_char_morphsheet.py)
if (MORPH && exists(path.join(MORPH, RIG, 'morphstats.json'))) {
  const ms = JSON.parse(fs.readFileSync(path.join(MORPH, RIG, 'morphstats.json'), 'utf8'));
  const m = (nm, tag) => path.join(MORPH, RIG, `ms_${nm}_${tag}.png`);
  const VS = [['tex_front', 'chính diện · màu'], ['tex_3q', '3/4 · màu'], ['tex_side', 'nghiêng · màu'], ['clay_front', 'chính diện · đất sét']];
  const names = ms.morphs;
  for (const [part, list] of [['A', names.slice(0, 4)], ['B', names.slice(4, 8)], ['C', names.slice(8, 12)]]) {
    const g = [];
    for (const n of list) {
      const st = ms.stats[n] || {};
      const tag = `${n}  (dịch ≤ ${st.max_cm} cm, ${st.verts} đỉnh)`;
      g.push(VS.map(([v, l]) => ({ img: m('neutral', v), label: 'TRUNG TÍNH 0.0 · ' + l, sub: '' })));
      g.push(VS.map(([v, l]) => ({ img: m(n, v), label: '+1.0 · ' + l, sub: tag })));
    }
    await sheet(`${RIG}_morphs_1p0_${part}.png`, `${RIG} — 12 MORPH KHUÔN MẶT ở 1.0 — phần ${part} (${list[0]} … ${list[list.length - 1]})`, 'mỗi morph: hàng trên = trung tính, hàng dưới = +1.0 (đúng biên độ trong GLB ứng viên). Chỉ ảnh mặt', g, 360, 360);
  }
}

// ---------------------------------------------------------------- ảnh in-game (char-shots.mjs)
if (ING) {
  const dirs = Object.fromEntries(ING.split(',').map((kv) => { const [k, v] = kv.split('='); return [k, path.resolve(v)]; }));
  const [A, B] = Object.keys(dirs);
  const exts = /.(png|jpe?g)$/i;
  const names = (tag) => new Set(fs.existsSync(dirs[tag]) ? fs.readdirSync(dirs[tag]).filter((f) => exts.test(f)).map((f) => f.slice(tag.length + 1).replace(exts, '')) : []);
  const fileOf = (tag, n) => { for (const e of ['.jpg', '.png']) { const f = path.join(dirs[tag], `${tag}_${n}${e}`); if (fs.existsSync(f)) return f; } return path.join(dirs[tag], `${tag}_${n}.jpg`); };
  const nA = names(A), nB = names(B);
  const both = [...nB].filter((n) => nA.has(n)).sort(), onlyB = [...nB].filter((n) => !nA.has(n)).sort();
  const group = (n) => n.split('_')[0];
  const SIZE = { player: [960, 540], close: [960, 540], blink: [960, 540], morph: [960, 540], lod: [420, 485], gear: [800, 450] };
  const LABEL = { player: 'người chơi THẬT', full: 'bản sao rig · toàn thân (bậc gần ép)', close: 'bản sao rig · cận tay / mặt', blink: 'chớp mắt (_blinkSet)', lod: 'đổi bậc LOD (cắt ×3)', pose: 'clip đi / vẫy', sit: 'ngồi ghế thật', keys: 'người chơi thật: phím đi / nhảy', gear: 'phụ kiện đầu + tay' };
  const byGroup = {};
  for (const n of both) (byGroup[group(n)] ??= []).push(n);
  for (const [gname, list] of Object.entries(byGroup)) {
    if (gname === 'lod') continue;
    const [tw, th] = SIZE[gname] || [720, 405];
    const g = list.map((n) => [{ img: fileOf(A, n), label: n, sub: 'TRƯỚC (bản gốc)' }, { img: fileOf(B, n), label: n, sub: 'SAU (ứng viên)' }]);
    await sheet(`${RIG}_ingame_${gname}.png`, `${RIG} · TRONG GAME — ${LABEL[gname] || gname}: TRƯỚC | SAU`, `cùng một khung hình · cổng ${A === 'before' ? '5305 (bản gốc)' : ''}${A === 'before' ? ' | ' : ''}${B === 'candidate' ? '5391 + header ứng viên' : ''}`, g, tw, th);
  }
  const lod = both.filter((n) => group(n) === 'lod' && n.endsWith('_x3')).sort();
  if (lod.length) {
    const g = lod.map((n) => [{ img: fileOf(A, n), label: n.replace('_x3', ''), sub: 'TRƯỚC' }, { img: fileOf(B, n), label: n.replace('_x3', ''), sub: 'SAU' }]);
    await sheet(`${RIG}_ingame_lod.png`, `${RIG} · TRONG GAME — đổi bậc LOD 14,6 → 17,5 → 18,4 → 17,5 → 14,8 m (vùng trung tâm cắt ×3): TRƯỚC | SAU`, 'trễ NEAR_IN 15 m / NEAR_OUT 18 m: bậc GẦN ở 14,6 / 17,5 / 14,8 m, bậc XA ở 18,4 / 17,5 m — mặt không mất, không «nhảy»', g, 420, 485);
  }
  for (const [gname, list] of Object.entries((() => { const o = {}; for (const n of onlyB) (o[group(n)] ??= []).push(n); return o; })())) {
    const [tw, th] = SIZE[gname] || [640, 360];
    const g = [];
    for (let i = 0; i < list.length; i += 2) g.push(list.slice(i, i + 2).map((n) => ({ img: fileOf(B, n), label: n, sub: 'SAU (ứng viên)' })));
    await sheet(`${RIG}_ingame_only_${gname}.png`, `${RIG} · TRONG GAME — ${LABEL[gname] || gname} — CHỈ CÓ Ở BẢN SAU`, 'bản gốc không có (ví dụ morph khuôn mặt)', g, tw, th);
  }
  console.log(`in-game: ${both.length} ảnh có ở cả hai, ${onlyB.length} chỉ có ở bản sau`);
}
console.log(made.map((m) => '  ' + m).join('\n') || 'không có gì để ghép (thiếu --tiles-before/--tiles-after, --morph, --ing)');
