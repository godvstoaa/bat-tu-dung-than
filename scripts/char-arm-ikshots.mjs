// ============================================================================
//  char-arm-ikshots.mjs — ảnh GỐNG GPU thật (Chromium D3D11) cho bước IK. CHỈ ĐỌC model, chỉ ghi ảnh + báo cáo ảnh. MỘT trình duyệt.
//
//    node scripts/char-arm-ikshots.mjs --rig npc_nu --mode a1 [--ver <tên mới>] [--only drink,sit] [--rows 4]
//        → <arms>/<rig>/a1/sheet-<số>-<ver>.jpg  — MỖI DÒNG = một khoảng tiếp xúc phát hiện được (rig GỐC + clip GỐC), 3 khung
//          (đầu / giữa / cuối khoảng) × [toàn thân 3-4 trước-trái | cận tay]; đánh dấu cổ tay (trắng), chóp tay (đỏ), đoạn bàn tay.
//          Để TỰ xác nhận khoảng đó có phải tiếp xúc thật không trước khi ghi override.
//    node scripts/char-arm-ikshots.mjs --rig npc_nu --mode g2 [--ver <tên mới>] [--only drink,sit]
//        → <arms>/<rig>/g2ik/sheet-<clip>[-2]-<ver>.jpg — CỔNG G2′: mỗi dòng một thời điểm (đang đưa tay lên / khoá tiếp xúc đầu /
//          giữa / cuối / đang hạ tay), 6 cột = TRƯỚC (rig gốc + clip gốc) | GIỮA (rig kéo dài + clip gốc) | SAU (rig kéo dài + clip IK)
//          × [toàn thân 3-4 trước-trái | cận tay]. Kèm đối chiếu số: vị trí cổ tay đo trong ENGINE so với FK của Node.
//    node scripts/char-arm-ikshots.mjs --rig npc_nu --mode t5 [--ver <tên mới>] [--only walk,idle5]
//        → <arms>/<rig>/g2ik/t5-<số>-<ver>.jpg — NÉ VÁY T5: mỗi dòng một clip × tay × thời điểm, TRƯỚC | GIỮA (chưa né) | SAU (đã né) × [toàn thân | cận tay / váy].
//    node scripts/char-arm-ikshots.mjs --rig npc_nu --mode g6 [--ver <tên mới>]
//        → <arms>/<rig>/g6/g6-<số>-<ver>.jpg — cổng G6: filmstrip 8 khung liên tiếp (60 Hz) quanh 3 chỗ bước quay lớn nhất; SAU + TRƯỚC, toàn thân + cận tay.
//
//  Tên ảnh mặc định mang dấu thời gian (--ver) vì công cụ Read trả ảnh cũ theo tên. Luôn đọc danh sách lỗi trang trước khi tin ảnh.
// ============================================================================
import { build } from 'esbuild';
import { chromium } from 'playwright';
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadSk, poseAt } from './char-arm-fk.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const flag = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const abs = (p) => path.resolve(ROOT, p);
const rel = (p) => path.relative(ROOT, p).split(path.sep).join('/');
const die = (m) => { console.error('DỪNG — ' + m); process.exit(2); };
const RIG = flag('--rig', ''), MODE = flag('--mode', 'a1');
if (!RIG) die('thiếu --rig');
const ARMSROOT = abs('output/flora-char-2026-11-25/charfix/arms'), RD = path.join(ARMSROOT, RIG);
const ORIG = abs(flag('--orig', 'public/models')), CAND = path.join(RD, 'candid'), IK = path.join(RD, 'candid-ik');
const VER = flag('--ver', new Date().toISOString().replace(/[-:T]/g, '').slice(4, 14));
const ONLY = flag('--only', '').split(',').map((s) => s.trim()).filter(Boolean);
const TW = +flag('--tw', MODE === 'g6' ? 150 : 200), TH = +flag('--th', 240), ROWS = +flag('--rows', MODE === 'g2' || MODE === 't5' ? 5 : MODE === 'g6' ? 4 : 6);
const MAXIV = +flag('--max-iv', 3);                                            // A1: mỗi (clip × tay) soi tối đa nhiêu khoảng (dài nhất trước, rồi đầu / cuối)
const OUTDIR = path.join(RD, MODE === 'a1' ? 'a1' : MODE === 'pen' ? 'pen' : MODE === 'g6' ? 'g6' : 'g2ik');
fs.mkdirSync(OUTDIR, { recursive: true });
const SIDES = ['Left', 'Right'], VN = { Left: 'trái', Right: 'phải' };
const COLS = MODE === 'g6' ? 8 : MODE === 'pen' ? 4 : (MODE === 't5' && args.includes('--back')) ? 9 : 6;   // t5 --back: thêm 3 ô toàn thân nhìn từ LƯNG
const report = { rig: RIG, mode: MODE, ver: VER, started: new Date().toISOString(), images: [], frames: 0, errors: [], failed: [], crossCheck: [] };
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const FONT = 'Segoe UI, Tahoma, Arial, sans-serif';
const svg = (w, h, inner) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${inner}</svg>`);
const text = (x, y, t, size, color, extra = '') => `<text x="${x}" y="${y}" font-family="${FONT}" font-size="${size}" font-weight="600" fill="${color}" ${extra}>${esc(t)}</text>`;
const b64 = (f) => (fs.existsSync(f) ? fs.readFileSync(f).toString('base64') : null);
const filesOf = (dir) => ({ near: b64(path.join(dir, RIG + '.glb')), lod: b64(path.join(dir, RIG + '.lod.glb')), anim: b64(path.join(dir, RIG + '.anim.glb')) });
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
const norm = (v) => { const l = Math.hypot(...v) || 1; return v.map((x) => x / l); };
const ROT = 38 * Math.PI / 180;                                             // góc 3-4 phía trước-TRÁI của nhân vật

// ------------------------------------------------------------------ dữ liệu
let det = null, ik = null;
if (MODE === 'a1') { const f = path.join(RD, 'ik-work', 'detect.json'); if (!fs.existsSync(f)) die('thiếu ' + rel(f) + ' — chạy char-arm-ik.mjs --detect-only trước'); det = JSON.parse(fs.readFileSync(f, 'utf8')); }
else {
  const f = path.join(RD, 'ik-report.json'); if (!fs.existsSync(f)) die('thiếu ' + rel(f) + ' — chạy char-arm-ik.mjs trước'); ik = JSON.parse(fs.readFileSync(f, 'utf8'));
  // --custom <json>: đè một số trường của ik-report (t5shots / g6.shots …) để soi thời điểm tùy ý — chỉ ảnh hưởng ảnh, không ghi gì vào model
  if (flag('--custom', '')) { const c = abs(flag('--custom', '')); if (!fs.existsSync(c)) die('thiếu ' + rel(c)); Object.assign(ik, JSON.parse(fs.readFileSync(c, 'utf8'))); report.custom = rel(c); }
  if (MODE === 'g2' || MODE === 't5') for (const v of ['.lod', '.anim']) if (ik.files?.some((x) => x.file === RIG + v + '.glb') && !fs.existsSync(path.join(IK, RIG + v + '.glb'))) die('thiếu file xuất ra ' + RIG + v + '.glb');
  if ((MODE === 't5' || MODE === 'g6') && !ik.t5after) die('ik-report.json không có t5after (chạy lại char-arm-ik.mjs bản có né váy)');
  if (MODE === 'pen' && !ik.penetrationAudit?.length) die('ik-report.json không có penetrationAudit (chạy lại char-arm-ik.mjs bản mới)');
}
const hand = (MODE === 'a1' ? det.hand : ik.hand) || {};
const payload = { tags: MODE === 'a1' ? { before: filesOf(ORIG) } : MODE === 'pen' ? { before: filesOf(ORIG), mid: filesOf(CAND) } : { before: filesOf(ORIG), mid: filesOf(CAND), after: filesOf(IK) }, hand, tipK: Object.fromEntries(['Left', 'Right'].map((s) => [s, String(hand[s]?.source || '').startsWith('kh') ? 1 : 0.85])) };

// ------------------------------------------------------------------ trình duyệt
const bundle = await build({ entryPoints: [path.join(ROOT, 'scripts', 'char-arm-ikview.mjs')], bundle: true, write: false, format: 'iife', globalName: 'IkViewer', platform: 'browser', minify: true, target: 'es2020', logLevel: 'error' });
const browser = await chromium.launch({ headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] });
const G = { TW, TH, GAP: 4, LAB: 30, HDR: 54, FOOT: 34 };
const colW = TW, W = COLS * (colW + G.GAP) - G.GAP, ROWH = TH + G.LAB;
const tiles = [];
let page;
try {
  page = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  page.on('pageerror', (e) => report.errors.push('pageerror: ' + String(e.message).slice(0, 300)));
  page.on('console', (m) => { if (m.type() === 'error') report.errors.push('console: ' + m.text().slice(0, 300)); });
  await page.setContent('<!doctype html><html><head><meta charset="utf-8"></head><body></body></html>');
  await page.addScriptTag({ content: bundle.outputFiles[0].text });
  const info = await page.evaluate(async (p) => { window.__v = await IkViewer.create(p); return window.__v.info; }, payload);
  report.info = info;
  console.log('GPU:', info.gpu);
  console.log('mô hình:', JSON.stringify(info.meshes));
  const H = info.height;
  const tile = async (dataUrl, label, color) => { const buf = Buffer.from(dataUrl.split(',')[1], 'base64'); return sharp(buf).resize(TW, TH, { fit: 'cover' }).composite([{ input: svg(TW, 24, `<rect width="${TW}" height="24" fill="rgba(16,20,24,0.80)"/>${text(6, 17, label, 14, color)}`), left: 0, top: 0 }]).png().toBuffer(); };
  const lab = (t, color) => { const fs = Math.max(8, Math.min(16, Math.floor((W - 12) / (Math.max(1, t.length) * 0.6)))); return svg(W, G.LAB, `<rect width="${W}" height="${G.LAB}" fill="#1b2128"/>${text(8, (G.LAB / 2 + fs * 0.38).toFixed(1), t, fs, color)}`); };   // nhãn dài thì co chữ cho vừa bề ngang (không bị cắt ở mép phải)
  const shot = async (p) => page.evaluate((p) => window.__v.render(p), p);
  const setPose = (tags, clip, t) => page.evaluate(([tags, clip, t]) => { for (const tg of tags) window.__v.pose(tg, clip, t); }, [tags, clip, t]);
  const joints = (tag) => page.evaluate((tag) => window.__v.joints(tag), tag);
  const setVis = (on) => page.evaluate((on) => { for (const tg of window.__v.info.tags) window.__v.visible(tg, on.includes(tg)); }, on);
  const mark = (list, lines) => page.evaluate(([list, lines]) => { window.__v.clearMarks(); window.__v.marks(list); window.__v.lines(lines); }, [list, lines]);
  const marksOf = (J, sides, wc, tc) => { const L = [], Ln = []; for (const s of sides) { const j = J[s[0]]; L.push({ p: j.w, c: wc, r: 0.011 }, { p: j.tip, c: tc, r: 0.011 }); Ln.push({ a: j.w, b: j.tip, c: tc }); } return [L, Ln]; };
  // camera toàn thân THEO NHÂN VẬT (nhìn vào trục đứng qua khớp Hips của rig gốc tại khung đó) — clip đi tới lui (walk5) không còn ra khỏi khung
  const fullCam = (J, back = false) => { const cx = J ? J.hips[0] : 0, cz = J ? J.hips[2] : 0, a = ROT + (back ? Math.PI : 0); return { pos: [cx + Math.sin(a) * 2.35 * H, 0.60 * H, cz + Math.cos(a) * 2.35 * H], look: [cx, 0.50 * H, cz], fov: 30 }; };
  const closeCam = (c, dir, D = 0.60) => { const d = norm(dir); return { pos: [c[0] + d[0] * D, c[1] + d[1] * D, c[2] + d[2] * D], look: c, fov: 34 }; };
  const dirOf = (sides, types) => (types && types.includes('T4')) ? [sides.length === 1 ? (sides[0] === 'Left' ? 0.5 : -0.5) : 0, 0.9, 1] : sides.length === 1 ? [sides[0] === 'Left' ? 0.55 : -0.55, 0.40, 1] : [0.45, 0.45, 1];
  const sheet = async (name, header, rows) => {
    const height = G.HDR + rows.length * ROWH + G.FOOT, comp = [{ input: svg(W, G.HDR, `<rect width="${W}" height="${G.HDR}" fill="#101418"/>${text(10, 24, header[0], 19, '#ffffff')}${text(10, 46, header[1], 15, '#ffd54a')}`), left: 0, top: 0 }];
    rows.forEach((r, ri) => { comp.push({ input: lab(r.label, r.color), left: 0, top: G.HDR + ri * ROWH }); r.tiles.forEach((t, ci) => { if (t) comp.push({ input: t, left: ci * (colW + G.GAP), top: G.HDR + ri * ROWH + G.LAB }); }); });
    comp.push({ input: svg(W, G.FOOT, `<rect width="${W}" height="${G.FOOT}" fill="#101418"/>${text(W / 2, 23, header[2], 14, '#dfe6ec', 'text-anchor="middle"')}`), left: 0, top: height - G.FOOT });
    const file = path.join(OUTDIR, name);
    await sharp({ create: { width: W, height, channels: 3, background: '#101418' } }).composite(comp).jpeg({ quality: 88 }).toFile(file);
    report.images.push(rel(file)); tiles.push(rel(file));
    console.log('ghi', rel(file), `${W}×${height}`);
  };
  const blank = await sharp({ create: { width: TW, height: TH, channels: 3, background: '#0a0c0e' } }).png().toBuffer();

  if (MODE === 'pen') {
    // ---------------------------------------------------------------- PEN — bằng chứng «tay dài chui vào thân / váy» ở khoá KHÔNG được IK (TRƯỚC | GIỮA)
    const rowsAll = ik.penetrationAudit.flatMap((c) => SIDES.filter((s) => c.side[s].newPenKeys > 0 && c.side[s].worst).map((s) => ({ key: c.clip, name: c.clip.split(':')[1], side: s, ...c.side[s] })))
      .filter((r) => !ONLY.length || ONLY.includes(r.name)).sort((a, b) => a.worst.d - b.worst.d).slice(0, ROWS * 2);
    console.log(`PEN ${RIG}: ${rowsAll.length} cặp (clip × tay) có khoá tay dài chui vào thân/đầu (sắp theo sâu nhất)`);
    for (let r0 = 0; r0 < rowsAll.length; r0 += ROWS) {
      const rows = [];
      for (const r of rowsAll.slice(r0, r0 + ROWS)) {
        const both = false, trow = [];
        setVis(['before', 'mid']); setPose(['before', 'mid'], r.name, r.worst.t);
        const J = { before: await joints('before'), mid: await joints('mid') };
        for (const [tg, label, color, tc] of [['before', 'TRƯỚC · rig gốc', '#ffffff', '#ff3b30'], ['mid', 'GIỚA · rig kéo dài + clip gốc', '#ffd54a', '#ff8a3d']]) {
          const [L, Ln] = marksOf(J[tg], [r.side], color, tc); await mark(L, Ln); setVis([tg]);
          trow.push(await tile(await shot(fullCam(J.before)), `${label} · t = ${r.worst.t.toFixed(3)} s`, color));
        }
        const cam = closeCam(mid(mid(J.before[r.side[0]].w, J.mid[r.side[0]].w), J.mid[r.side[0]].tip), [r.side === 'Left' ? 0.75 : -0.75, 0.25, 1], 0.72);
        for (const [tg, label, color, tc] of [['before', 'TRƯỚC · rig gốc', '#ffffff', '#ff3b30'], ['mid', 'GIỮA · rig kéo dài', '#ffd54a', '#ff8a3d']]) {
          const [L, Ln] = marksOf(J[tg], [r.side], color, tc); await mark(L, Ln); setVis([tg]);
          trow.push(await tile(await shot(cam), `${label} · cận tay ${VN[r.side]} (cùng camera)`, color));
        }
        void both;
        rows.push({ label: `${r.key} · ${VN[r.side]} · tay dài vào sâu thêm ${(-r.worst.d * 100).toFixed(1)} cm tại t = ${r.worst.t.toFixed(3)} s · cách thân/đầu: TRƯỚC ${r.beforeCm} cm → GIỮA ${r.midCm} cm · ${r.newPenKeys} khoá${r.work ? ' (clip có IK ở khoảng khác)' : ''}`, color: '#ff8a3d', tiles: trow }); report.frames += 4;
      }
      await sheet(`pen-${r0 / ROWS + 1}-${VER}.jpg`, [`${RIG} · RỦI RO XUYÊN: tay kéo dài chui vào thân / váy / đầu ở khoá KHÔNG được IK — TRƯỚC | GIỮA · sheet ${r0 / ROWS + 1}/${Math.ceil(rowsAll.length / ROWS)} (${VER})`, 'GIỮA = rig kéo dài + clip gốc (chưa IK ở khoảng này). Hàng trên = toàn thân, hàng dưới = cận tay cùng camera. Đây là clip / khoá ĐẶC TẢU không tính là tiếp xúc (tay buông, vung đi bộ…)', `char-arm-ikshots.mjs --mode pen · GPU: ${info.gpu}`], rows);
    }
  } else if (MODE === 'a1') {
    // ---------------------------------------------------------------- A1 — mỗi dòng một khoảng tiếp xúc
    const rowsAll = [];
    const pickIv = (iv) => { if (iv.length <= MAXIV) return iv.map((x, i) => [x, i]); const byLen = iv.map((x, i) => [x, i]).sort((a, b) => (b[0][1] - b[0][0]) - (a[0][1] - a[0][0])); const top = byLen.slice(0, Math.max(1, MAXIV - 2)).map((x) => x[1]); const take = [...new Set(MAXIV >= 3 ? [0, iv.length - 1, ...top] : top)].sort((a, b) => a - b); return take.map((i) => [iv[i], i]); };
    for (const c of det.clips) { if (ONLY.length && !ONLY.includes(c.name)) continue; for (const s of SIDES) for (const [[a, b], n] of pickIv(c.side[s].intervals)) { const types = [...new Set(c.side[s].flags.slice(a, b + 1).flat())]; rowsAll.push({ c, s, a, b, types, more: c.side[s].intervals.length > MAXIV ? ` (khoảng ${n + 1}/${c.side[s].intervals.length})` : '' }); } }
    console.log(`A1 ${RIG}: ${rowsAll.length} khoảng tiếp xúc cần soi${ONLY.length ? ' (lọc --only)' : ''}`);
    const BLANKS = 2;
    for (let r0 = 0; r0 < rowsAll.length; r0 += ROWS) {
      const rows = [];
      for (const r of rowsAll.slice(r0, r0 + ROWS)) {
        const idx = r.a === r.b ? [r.a] : r.b - r.a <= 2 ? [r.a, r.b] : [r.a, Math.round((r.a + r.b) / 2), r.b];
        const both = r.types.includes('T2'), sides = both ? SIDES : [r.s];
        const tlist = [], trow = [];
        for (const k of idx) {
          const t = r.c.U[k]; tlist.push(t);
          setVis(['before']); setPose(['before'], r.c.name, t);
          const J = await joints('before');
          const [L, Ln] = marksOf(J, sides, '#ffffff', '#ff3b30'); await mark(L, Ln);
          const fc = fullCam(J), cc = closeCam(both ? mid(J.L.w, J.R.w) : mid(J[r.s[0]].w, J[r.s[0]].tip), dirOf(sides, r.types));
          trow.push(await tile(await shot(fc), `toàn thân · t = ${t.toFixed(3)} s`, '#ffffff'), await tile(await shot(cc), `cận ${both ? 'hai tay' : 'tay ' + VN[r.s]} · khoá ${k}`, '#ffffff'));
        }
        while (trow.length < 3 * 2) trow.push(blank);
        const label = `${r.c.key} · ${VN[r.s]} · ${r.types.join('+')} · [${r.a}${r.a === r.b ? '' : '–' + r.b}] ${r.c.U[r.a].toFixed(3)}${r.a === r.b ? '' : '–' + r.c.U[r.b].toFixed(3)} s (${r.b - r.a + 1} khoá)${r.more}`;
        rows.push({ label, color: r.types.includes('OV') ? '#ffd54a' : '#9fe3ff', tiles: trow }); report.frames += idx.length * 2;
      }
      await sheet(`sheet-${r0 / ROWS + 1}-${VER}.jpg`, [`${RIG} · A1 PHÁT HIỆN TIẾP XÚC — rig gốc + clip gốc · sheet ${r0 / ROWS + 1}/${Math.ceil(rowsAll.length / ROWS)} (${VER})`, 'MỖI DÒNG = một khoảng: 3 khung đầu / giữa / cuối × [toàn thân 3-4 trước-trái | cận tay]. Cầu trắng = cổ tay · cầu đỏ + đoạn = chóp tay / đoạn bàn tay. T1 đầu · T2 hai tay · T3 thân/đùi · T3h chống hông · T4 chạm đất · OV = đè tay', `char-arm-ikshots.mjs --mode a1 · GPU: ${info.gpu}`], rows);
    }
  } else if (MODE === 't5') {
    // ---------------------------------------------------------------- T5 — NÉ VÁY: TRƯỚC | GIỮA | SAU, mỗi dòng một clip × tay × thời điểm
    const after = {}; for (const r of ik.t5after || []) after[r.clip + '|' + r.side] = r;
    const cont = {}; for (const r of (ik.t5contact && ik.t5contact.rows) || []) cont[r.clip + '|' + r.side] = r;   // số chỉ báo ở VÙNG TIẾP XÚC (không chặn — quyết định phiên chính 11:40)
    const shotsT = (ik.t5shots || []).filter((s) => !ONLY.length || ONLY.includes(s.clip));
    console.log(`T5 ${RIG}: ${shotsT.length} cặp (clip × tay) ${report.custom ? '(danh sách --custom)' : 'có né váy'}${ONLY.length ? ' (lọc --only)' : ''}`);
    const COL = [['before', 'TRƯỚC · rig gốc + clip gốc', '#ffffff', '#ff3b30'], ['mid', 'GIỮA · rig kéo dài + clip gốc (chưa né)', '#ffd54a', '#ff8a3d'], ['after', 'SAU · rig kéo dài + clip IK + né váy', '#4dd7ff', '#4dd7ff']];
    const rows = [];
    for (const s of shotsT) for (const [kind, t] of s.points) {
      if (t == null) continue;
      setVis(['before', 'mid', 'after']); setPose(['before', 'mid', 'after'], s.clip, t);
      const J = { before: await joints('before'), mid: await joints('mid'), after: await joints('after') }, sd = s.side[0], trow = [];
      const hp = (tg) => mid(J[tg][sd].w, J[tg][sd].tip);
      for (const [tg, label, color, tc] of COL) { const [L, Ln] = marksOf(J[tg], [s.side], color, tc); await mark(L, Ln); setVis([tg]); trow.push(await tile(await shot(fullCam(J.before)), `${label.split(' ·')[0]} · toàn thân · t = ${t.toFixed(3)} s`, color)); }
      if (MODE === 't5' && args.includes('--back')) for (const [tg, label, color, tc] of COL) { const [L, Ln] = marksOf(J[tg], [s.side], color, tc); await mark(L, Ln); setVis([tg]); trow.push(await tile(await shot(fullCam(J.before, true)), `${label.split(' ·')[0]} · toàn thân từ LƯNG`, color)); }
      const ctr = mid(mid(hp('before'), hp('mid')), hp('after'));
      const cam = closeCam(ctr, [s.side === 'Left' ? 0.75 : -0.75, 0.18, 1], 0.86);        // camera cận CHUNG cho cả ba mô hình (tay rig gốc cao hơn tay kéo dài)
      for (const [tg, label, color, tc] of COL) { const [L, Ln] = marksOf(J[tg], [s.side], color, tc); await mark(L, Ln); setVis([tg]); trow.push(await tile(await shot(cam), `${label.split(' ·')[0]} · cận tay ${VN[s.side]} / váy (cùng camera)`, color)); }
      report.frames += 6;
      const a = after[s.key + '|' + s.side], c = cont[s.key + '|' + s.side];
      const note = c && c.handNew ? ` · ⚠ CHỈ BÁO SỐ (không chặn): tay xuyên mới TRONG vùng tiếp xúc ${c.handNew} khung ≤ ${c.handMax} cm (gốc ${c.worstHand.origCm} cm)` : '';
      const noteF = c && c.foreNew ? ` · cẳng→bàn tay ${c.foreNew} khung ≤ ${c.foreMax} cm` : '';
      rows.push({ label: `${s.key} · tay ${VN[s.side]} · ${kind} · t = ${t.toFixed(3)} s${a ? ` · sâu bàn tay: trước-né ${a.beforeMaxCm} cm → SAU ${a.afterMaxCm} cm · đẩy TB ${a.pushMean} cm, max ${a.pushMax} cm` : ''}${note}${noteF}`, color: c && c.handNew ? '#ffb08a' : kind.includes('mạnh nhất') ? '#9fe3ff' : '#ffd54a', tiles: trow });
    }
    if (!rows.length) console.log('KHÔNG có thời điểm nào để dựng sheet T5');
    for (let r0 = 0; r0 < rows.length; r0 += ROWS) await sheet(`t5-${r0 / ROWS + 1}-${VER}.jpg`, [`${RIG} · NÉ VÁY — TRƯỚC | GIỮA | SAU (bản cuối: kéo dài + IK tiếp xúc + né váy) · sheet ${r0 / ROWS + 1}/${Math.ceil(rows.length / ROWS)} (${VER})`, 'MỖI DÒNG = một clip × bàn tay × một thời điểm: TRƯỚC (rig gốc) | GIỮA (rig kéo dài, chưa né) | SAU (rig kéo dài + clip đã né) × [toàn thân 3-4 trước-trái | cận tay / váy, CÙNG CAMERA]. Cầu = cổ tay, cầu màu = chóp tay · nhãn CAM + ⚠ = dòng có số CHỈ BÁO (không chặn) ở vùng tiếp xúc', `char-arm-ikshots.mjs --mode t5 · GPU thật D3D11 · lỗi trang: 0 (xem report-t5-${VER}.json)`], rows.slice(r0, r0 + ROWS));
  } else if (MODE === 'g6') {
    // ---------------------------------------------------------------- G6 — filmstrip 8 khung liên tiếp (60 Hz) quanh chỗ bước quay lớn nhất
    const shots6 = (ik.g6?.shots || []).filter((s) => !ONLY.length || ONLY.includes(s.clip)), bad6 = (ik.g6?.rows || []).filter((r) => !r.ok);
    console.log(`G6 ${RIG}: ${shots6.length} chỗ soi · TRƯỢT ${bad6.length}/${(ik.g6?.rows || []).length} dãy (clip × khớp)`);
    for (const [si, s] of shots6.entries()) {
      const side = s.key.startsWith('Left') ? 'Left' : 'Right', sd = side[0];
      setVis(['before', 'after']);
      setPose(['after'], s.clip, Math.min(s.dur, (s.k0 + 3.5) / s.hz));
      const Jc = await joints('after'), cam = closeCam(mid(Jc[sd].w, Jc[sd].tip), [side === 'Left' ? 0.75 : -0.75, 0.25, 1], 0.95);      // camera cận CỐ ĐỊNH trong 8 khung
      const rowsT = [[], [], [], []];
      for (let i = 0; i < s.frames; i++) {
        const t = Math.min(s.dur, (s.k0 + i) / s.hz);
        setPose(['before', 'after'], s.clip, t);
        const J = { before: await joints('before'), after: await joints('after') };
        for (const [tg, color, tc, whole, close] of [['after', '#4dd7ff', '#4dd7ff', 0, 1], ['before', '#ffffff', '#ff3b30', 2, 3]]) {
          const [L, Ln] = marksOf(J[tg], [side], color, tc); await mark(L, Ln); setVis([tg]);
          rowsT[whole].push(await tile(await shot(fullCam(J.before)), `${tg === 'after' ? 'SAU' : 'TRƯỚC'} · t = ${t.toFixed(3)} s · khung ${i + 1}/8`, color));
          rowsT[close].push(await tile(await shot(cam), `${tg === 'after' ? 'SAU' : 'TRƯỚC'} · t = ${t.toFixed(3)} s · cận tay (camera cố định)`, color));
        }
      }
      report.frames += s.frames * 4;
      const base = `${s.clip} · khớp ${s.key} · bước lớn nhất SAU ${s.stepDeg}°/khung (clip gốc ${s.origDeg}°) tại t = ${s.t.toFixed(3)} s · 8 khung 60 Hz từ t = ${(s.k0 / s.hz).toFixed(3)} s`;
      await sheet(`g6-${si + 1}-${VER}.jpg`, [`${RIG} · G6 FILMSTRIP ${si + 1}/${shots6.length}: 8 khung liên tiếp quanh chỗ bước quay lớn nhất — ${base} (${VER})`, 'DÒNG 1–2 = SAU (rig kéo dài + clip IK + né váy): toàn thân | cận tay · DÒNG 3–4 = TRƯỚC (rig gốc + clip gốc): toàn thân | cận tay (cùng camera) — tự soi khuỷu giật / đảo bên / tay bật đét', `char-arm-ikshots.mjs --mode g6 · GPU thật D3D11 · lỗi trang: 0 (xem report-g6-${VER}.json)`], [
        { label: `SAU · ${base}`, color: '#4dd7ff', tiles: rowsT[0] }, { label: 'SAU · cận tay — camera cố định', color: '#4dd7ff', tiles: rowsT[1] },
        { label: `TRƯỚC · ${base}`, color: '#ffffff', tiles: rowsT[2] }, { label: 'TRƯỚC · cận tay — camera cố định', color: '#ffffff', tiles: rowsT[3] }]);
    }
  } else {
    // ---------------------------------------------------------------- G2′ — TRƯỚC | GIỮA | SAU
    // FK phía Node để đối chiếu số trong engine
    const map = (sk, c) => ({ ...c, channels: c.channels.map((ch) => ({ ...ch, node: sk.nameIdx.get(ch.nodeName) ?? -1 })) });
    const skOf = async (dir) => { const lod = await loadSk(path.join(dir, RIG + '.lod.glb')), an = fs.existsSync(path.join(dir, RIG + '.anim.glb')) ? await loadSk(path.join(dir, RIG + '.anim.glb')) : null; return { lod, clips: [...lod.clips, ...(an ? an.clips.map((c) => map(lod, c)) : [])] }; };
    const N = { before: await skOf(ORIG), mid: await skOf(CAND), after: await skOf(IK) };
    const COL = [['before', 'TRƯỚC · rig gốc + clip gốc', '#ffffff'], ['mid', 'GIỮA · rig kéo dài + clip gốc (k = ' + (+ik.k).toFixed(4) + ')', '#ffd54a'], ['after', 'SAU · rig kéo dài + clip IK', '#4dd7ff']];
    const flagOf = {}; for (const r of ik.ikTable || []) { const fl = [r.clampKeys > 0 ? `kẹp cổ tay / ép đích ${r.clampKeys} khoá` : '', r.shiftKeys > 0 ? `đẩy đích ${r.shiftKeys} khoá (≤ ${(r.targetShiftMax * 100).toFixed(1)} cm)` : '', r.poleFallback > 0 ? `pole dự phòng ${r.poleFallback} khoá` : ''].filter(Boolean); if (fl.length) flagOf[r.clip.split(':')[1] + '|' + r.side] = fl.join(' · '); }
    const shotsAll = (ik.shots || []).filter((s) => !ONLY.length || ONLY.includes(s.clip));
    const isMid = (p) => p.kind.includes('GIỮA'), isRamp = (p) => p.kind.includes('đưa tay lên');
    // g2sum: MỖI clip × bàn tay = một dòng (khoá tiếp xúc GIỮA; không có thì khoá w = 1 đầu tiên) + thêm dòng «đang đưa tay lên» ở chỗ bị đánh dấu
    const shots = shotsAll.map((s) => ({ ...s, points: MODE !== 'g2sum' ? s.points : s.points.filter((p) => isMid(p) || (!s.points.some(isMid) && p.w[s.side] >= 0.999) || (flagOf[s.clip + '|' + s.side] && isRamp(p))) })).filter((s) => s.points.length);
    if (!shots.length) console.log('KHÔNG có clip nào có việc IK' + (ONLY.length ? ' khớp --only' : '') + ' — không dựng sheet G2′');
    const rowOf = async (s, p) => {
      setVis(['before', 'mid', 'after']); setPose(['before', 'mid', 'after'], s.clip, p.t);
      const J = { before: await joints('before'), mid: await joints('mid'), after: await joints('after') };
      // đối chiếu số: cổ tay trong engine so với FK Node (cộng độ dời đặt chân lên đất)
      for (const tg of ['before', 'mid', 'after']) for (const sd of p.sides) {
        const sk = N[tg], clip = sk.clips.find((c) => c.name === s.clip); if (!clip) { report.failed.push(`${s.clip}: thiếu clip phía Node (${tg})`); continue; }
        const W = poseAt(sk.lod, clip, p.t), hi = sk.lod.nameIdx.get(sd + 'Hand'), exp = [W.pos[hi][0], W.pos[hi][1] - info.meshes[tg].minY, W.pos[hi][2]];
        report.crossCheck.push({ clip: s.clip, tag: tg, side: sd, t: p.t, d: dist(exp, J[tg][sd[0]].w) });
      }
      const trow = [];
      for (const [tg, label, color] of COL) {
        const [L, Ln] = marksOf(J[tg], p.sides, color, tg === 'before' ? '#ff3b30' : tg === 'mid' ? '#ff8a3d' : '#4dd7ff'); await mark(L, Ln); setVis([tg]);
        trow.push(await tile(await shot(fullCam(J.before)), `${label.split(' ·')[0]} · toàn thân · t = ${p.t.toFixed(3)} s`, color));
      }
      const one = (tg) => { const j = J[tg][s.side[0]]; return p.sides.length > 1 ? mid(mid(J[tg].L.w, J[tg].R.w), mid(J[tg].L.tip, J[tg].R.tip)) : mid(j.w, j.tip); };
      const cam = closeCam(mid(one('before'), one('mid')), dirOf(p.sides, p.kind.includes('chạm đất') ? ['T4'] : []), p.sides.length > 1 ? 0.78 : 0.60);
      for (const [tg, label, color] of COL) {
        const [L, Ln] = marksOf(J[tg], p.sides, color, tg === 'before' ? '#ff3b30' : tg === 'mid' ? '#ff8a3d' : '#4dd7ff'); await mark(L, Ln); setVis([tg]);
        trow.push(await tile(await shot(cam), `${label.split(' ·')[0]} · cận tay ${p.sides.map((x) => VN[x]).join('+')} (cùng camera)`, color));
      }
      report.frames += 6;
      const fl = flagOf[s.clip + '|' + s.side];
      return { label: `${s.key} · tay ${VN[s.side]} · ${p.kind} · t = ${p.t.toFixed(3)} / ${s.duration.toFixed(3)} s · w = ${p.w[s.side].toFixed(2)}${fl ? ` · ĐÁNH DẤU: ${fl}` : ''}`, color: isRamp(p) ? '#ffd54a' : fl ? '#ffb08a' : '#9fe3ff', tiles: trow };
    };
    let n = 0;
    const HDR = [`MỖI DÒNG = một clip × bàn tay: TRƯỚC (rig gốc + clip gốc) | GIỮA (rig kéo dài + clip gốc, k = ${(+ik.k).toFixed(4)}) | SAU (rig kéo dài + clip IK) × [toàn thân 3-4 trước-trái | cận tay, CÙNG CAMERA]. Cầu = cổ tay, cầu đỏ/cam/xanh nhạt = chóp tay. Dòng vàng = đang đưa tay lên (khoá dốc), dòng cam = chỗ tool đã kẹp cổ tay / đẩy đích / dùng pole dự phòng — phiên chính soi kỹ`, `char-arm-ikshots.mjs --mode ${MODE} · GPU: ${info.gpu}`];
    if (MODE === 'g2sum') {
      const rows = [];
      for (const s of shots) for (const p of s.points) rows.push(await rowOf(s, p));
      for (let r0 = 0; r0 < rows.length; r0 += ROWS) { n++; await sheet(`sum-${r0 / ROWS + 1}-${VER}.jpg`, [`${RIG} · G2′ TỔNG HỢP ${shots.length} clip × tay (${MODE}) — sheet ${r0 / ROWS + 1}/${Math.ceil(rows.length / ROWS)} (${VER})`, HDR[0], HDR[1]], rows.slice(r0, r0 + ROWS)); }
    } else {
      for (const s of shots) {
        const chunks = []; for (let i = 0; i < s.points.length; i += ROWS) chunks.push(s.points.slice(i, i + ROWS));
        for (const [ci, pts] of chunks.entries()) {
          const rows = []; for (const p of pts) rows.push(await rowOf(s, p));
          n++;
          await sheet(`sheet-${s.clip}-${s.side === 'Left' ? 'L' : 'R'}${chunks.length > 1 ? '-' + (ci + 1) : ''}-${VER}.jpg`, [`${RIG} · G2′ clip «${s.clip}» (${s.key}) · tay ${VN[s.side]} — TRƯỚC | GIỮA | SAU${chunks.length > 1 ? ` · phần ${ci + 1}/${chunks.length}` : ''} (${VER})`, 'MỖI DÒNG = một thời điểm: 3 cột trái = toàn thân 3-4 trước-trái · 3 cột phải = cận tay, CÙNG CAMERA cho cả ba bản. Cầu = cổ tay, cầu đỏ/cam/xanh nhạt = chóp tay. Dòng vàng = khoá dốc (đang đưa tay lên / hạ xuống), dòng cam = chỗ tool đã kẹp cổ tay / đẩy đích / dùng pole dự phòng', HDR[1]], rows);
        }
      }
    }
    const worst = {}; for (const x of report.crossCheck) worst[x.tag] = Math.max(worst[x.tag] || 0, x.d);
    report.crossCheckMax = Object.fromEntries(Object.entries(worst).map(([k, v]) => [k, +(v * 1000).toFixed(3)]));
    console.log('đối chiếu ENGINE (three r170) với FK Node — lệch cổ tay lớn nhất (mm):', JSON.stringify(report.crossCheckMax), `· ${report.crossCheck.length} điểm`);
  }
} catch (e) {
  report.failed.push('fatal: ' + String(e?.message || e).slice(0, 400));
  console.log('LỖI ngắt: ' + String(e?.message || e).slice(0, 300));
} finally {
  await browser.close();
}
report.done = new Date().toISOString(); report.errorCount = report.errors.length;
fs.writeFileSync(path.join(OUTDIR, `report-${MODE}-${VER}.json`), JSON.stringify(report, null, 1));
console.log(JSON.stringify({ images: report.images, frames: report.frames, failed: report.failed, errors: report.errorCount, errSample: report.errors.slice(0, 5), crossCheckMax: report.crossCheckMax || null }, null, 1));
process.exit(report.failed.length || report.errorCount ? 1 : 0);
