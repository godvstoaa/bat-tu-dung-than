// ============================================================================
//  char-arm-shots.mjs — G2: ảnh TRƯỚC | SAU cùng góc bằng three.js headless (GPU thật: Chromium D3D11) cho rig kéo dài tay. CHỈ ĐỌC model.
//
//    node scripts/char-arm-shots.mjs --rig npc_nu --orig public/models --new <thư mục ứng viên> --out <thư mục ảnh> [--k 1.5716]
//         [--clips idle,walk,wave,drink,sit] [--ver v1] [--height 1.63] [--hand 0.171] [--face-yaw 0]
//
//  · MỘT trình duyệt cho toàn bộ lần chạy (bộ nhớ máy từng cạn lúc 01:52). Không server, không vite: GLB đọc ở Node, gửi vào trang,
//    dựng bằng chính GLTFLoader + MeshoptDecoder của three (r170 — cùng bản game dùng); clip của <rig>.lod.glb chạy trên xương của <rig>.glb.
//  · Toàn thân: hai mô hình đứng cạnh nhau trong CÙNG một khung, cùng một camera (TRƯỚC trái · SAU phải) — trước / sau / 3-4.
//  · Cận tay: mỗi bên một cặp, camera đặt theo khung của NHÂN VẬT (trước-trên-ngoài) và tâm của chính cánh tay đang soi → hai ảnh cùng góc nhìn.
//  · Khung khoá của mỗi clip chọn theo tiêu chí đo trên bản TRƯỚC (walk: sải chân lớn; wave: cổ tay phải cao nhất; drink: cổ tay gần đầu nhất…).
//  · Nhãn ghi đè bằng sharp. Tên ảnh mang --ver (công cụ Read trả ảnh cũ nếu dùng lại tên).
// ============================================================================
import { build } from 'esbuild';
import { chromium } from 'playwright';
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const flag = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const RIG = flag('--rig', 'npc_nu'), ORIG = path.resolve(ROOT, flag('--orig', 'public/models')), NEW = path.resolve(ROOT, flag('--new', ''));
const OUT = path.resolve(ROOT, flag('--out', '')), VER = flag('--ver', 'v1'), KLAB = flag('--k', ''), HEIGHT = +flag('--height', '1.63'), HAND = +flag('--hand', '0.171');
const CLIPS = flag('--clips', 'idle,walk,wave,drink,sit').split(',').map((s) => s.trim()).filter(Boolean);
const XB = +flag('--x', '0.95'), FACE_YAW = +flag('--face-yaw', '0'), ONLY = flag('--only', '').split(',').filter(Boolean);
if (!flag('--out') || !flag('--new')) { console.error('thiếu --out hoặc --new'); process.exit(2); }
fs.mkdirSync(OUT, { recursive: true });
const b64 = (f) => fs.readFileSync(f).toString('base64');
const report = { rig: RIG, orig: ORIG, new: NEW, started: new Date().toISOString(), images: [], frames: [], errors: [], failed: [] };
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const FONT = 'Segoe UI, Tahoma, Arial, sans-serif';
const svgBar = (w, items, h = 52) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="${w}" height="${h}" fill="rgba(16,20,24,0.80)"/>${items.map((it) => `<text x="${it.x}" y="${h - 16}" font-family="${FONT}" font-size="${it.size || 24}" font-weight="600" fill="${it.color || '#ffffff'}" ${it.anchor ? `text-anchor="${it.anchor}"` : ''}>${esc(it.text)}</text>`).join('')}</svg>`;
const svgFoot = (w, text) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="40"><rect width="${w}" height="40" fill="#101418"/><text x="${w / 2}" y="28" font-family="${FONT}" font-size="20" fill="#dfe6ec" text-anchor="middle">${esc(text)}</text></svg>`;

/** ảnh toàn thân: 2 mô hình cùng khung → nhãn trái / phải + chân trang. */
async function full(dataUrl, file, foot) {
  const buf = Buffer.from(dataUrl.split(',')[1], 'base64'), { width, height } = await sharp(buf).metadata();
  await sharp({ create: { width, height: height + 40, channels: 3, background: '#101418' } }).composite([
    { input: buf, left: 0, top: 0 },
    { input: Buffer.from(svgBar(width, [{ x: width * 0.02, text: `TRƯỚC · ${RIG} (public/models)`, color: '#ffffff' }, { x: width * 0.98, text: `SAU · k = ${KLAB} (ứng viên kéo dài tay)`, color: '#ffd54a', anchor: 'end' }])), left: 0, top: 0 },
    { input: Buffer.from(svgFoot(width, foot)), left: 0, top: height }]).jpeg({ quality: 90 }).toFile(file);
}
/** cặp ảnh: trước | sau, mỗi ảnh W × H (resize cover), nhãn riêng + chân trang. */
async function pair(a, b, file, foot, W = 880, H = 880) {
  const S = W;
  const mk = async (dataUrl, label, color) => { const buf = Buffer.from(dataUrl.split(',')[1], 'base64'); return sharp(buf).resize(W, H, { fit: 'cover' }).composite([{ input: Buffer.from(svgBar(W, [{ x: 14, text: label, color, size: 22 }], 46)), left: 0, top: 0 }]).png().toBuffer(); };
  const A = await mk(a, `TRƯỚC · ${RIG} (public/models)`, '#ffffff'), B = await mk(b, `SAU · k = ${KLAB} (ứng viên)`, '#ffd54a');
  await sharp({ create: { width: 2 * S + 8, height: H + 44, channels: 3, background: '#101418' } })
    .composite([{ input: A, left: 0, top: 0 }, { input: B, left: S + 8, top: 0 }, { input: Buffer.from(svgFoot(2 * S + 8, foot)), left: 0, top: H }]).jpeg({ quality: 90 }).toFile(file);
}
void full;

const bundle = await build({ entryPoints: [path.join(ROOT, 'scripts', 'char-arm-viewer.mjs')], bundle: true, write: false, format: 'iife', globalName: 'ArmViewer', platform: 'browser', minify: true, target: 'es2020', logLevel: 'error' });
const code = bundle.outputFiles[0].text;
report.bundleBytes = code.length;
const browser = await chromium.launch({ headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] });
try {
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  page.on('pageerror', (e) => report.errors.push('pageerror: ' + String(e.message).slice(0, 300)));
  page.on('console', (m) => { if (m.type() === 'error') report.errors.push('console: ' + m.text().slice(0, 300)); });
  await page.setContent('<!doctype html><html><head><meta charset="utf-8"></head><body></body></html>');
  await page.addScriptTag({ content: code });
  const payload = { height: HEIGHT, handM: HAND, faceYaw: FACE_YAW, xBefore: -XB, xAfter: XB,
    before: { near: b64(path.join(ORIG, RIG + '.glb')), lod: b64(path.join(ORIG, RIG + '.lod.glb')) },
    after: { near: b64(path.join(NEW, RIG + '.glb')), lod: b64(path.join(NEW, RIG + '.lod.glb')) } };
  report.info = await page.evaluate(async (p) => { window.__arm = await ArmViewer.create(p); return window.__arm.info; }, payload);
  console.log('GPU:', report.info.gpu);
  console.log('mô hình:', JSON.stringify(report.info.meshes));
  console.log('clip:', report.info.clips.map((c) => `${c.name} ${c.duration.toFixed(2)}s`).join(' · '));
  if (args.includes('--debug')) {
    const dbg = await page.evaluate(() => window.__arm.debug());
    fs.writeFileSync(path.join(OUT, `g2_debug-${VER}.json`), JSON.stringify(dbg, null, 1));
    console.log('DEBUG', JSON.stringify(dbg, null, 1).slice(0, 6000));
    for (const [name, pos, look] of [['far', [0, 2.2, 9], [0, 0.8, 0]], ['top', [0.1, 9, 0.01], [0.1, 0, 0]]]) {
      const url = await page.evaluate((p) => window.__arm.render(p), { pos, look, fov: 45, w: 1280, h: 720 });
      fs.writeFileSync(path.join(OUT, `g2_debug_${name}-${VER}.jpg`), Buffer.from(url.split(',')[1], 'base64'));
    }
    await browser.close();
    process.exit(0);
  }

  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  // ---- chữ T có thước (chỉ khi --tpose): cùng camera chính diện, lưới ngang mỗi 0,1 H + kích thước sải tay đo trên khớp xương
  if (args.includes('--tpose')) {
    const W = 880, H = 740, D = 4.0, look = [0, 0.98, 0], camY = 1.02, f = (H / 2) / (D * Math.tan(Math.PI / 12));
    const shots = {}, meas = {};
    for (const tag of ['before', 'after']) {
      const x0 = tag === 'before' ? -XB : XB;
      await page.evaluate((tag) => { window.__arm.restPose(tag); }, tag);
      await page.evaluate(([b, a]) => { window.__arm.visible('before', b); window.__arm.visible('after', a); }, [tag === 'before', tag === 'after']);
      shots[tag] = await page.evaluate((p) => window.__arm.render(p), { pos: [x0, camY, D], look: [x0, look[1], 0], fov: 30, w: W, h: H });
      const j = await page.evaluate((tag) => window.__arm.joints(tag), tag), hips = j.hips;
      const l = [j.L.tip[0] - hips[0], j.L.tip[1], j.L.tip[2] - hips[2]], r = [j.R.tip[0] - hips[0], j.R.tip[1], j.R.tip[2] - hips[2]];
      meas[tag] = { spanTip: Math.hypot(l[0] - r[0], l[1] - r[1], l[2] - r[2]), shoulder: Math.hypot(j.L.s[0] - j.R.s[0], j.L.s[1] - j.R.s[1], j.L.s[2] - j.R.s[2]), upper: [dist(j.L.s, j.L.e), dist(j.R.s, j.R.e)], fore: [dist(j.L.e, j.L.w), dist(j.R.e, j.R.w)], wristY: j.L.w[1], tipX: [Math.abs(l[0]), Math.abs(r[0])] };
    }
    report.tpose = meas;
    const grid = (x0, m) => {
      const px = (x) => W / 2 + (x - x0) * f, py = (y) => H / 2 - (y - look[1]) * f - (camY - look[1]) * f * 0 + 0;   // mặt phẳng z = 0
      let s = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">`;
      for (let i = 0; i <= 10; i++) { const y = i * HEIGHT / 10; s += `<line x1="0" x2="${W}" y1="${py(y).toFixed(1)}" y2="${py(y).toFixed(1)}" stroke="${i === 5 ? 'rgba(20,60,120,0.75)' : 'rgba(20,60,120,0.35)'}" stroke-width="1"/><text x="6" y="${(py(y) - 4).toFixed(1)}" font-family="${FONT}" font-size="15" fill="#0c2a52">${(i / 10).toFixed(1)} H</text>`; }
      const yw = py(m.wristY), xa = px(x0 + m.tipX[0]), xb = px(x0 - m.tipX[1]);
      s += `<line x1="${xb.toFixed(1)}" x2="${xa.toFixed(1)}" y1="${yw.toFixed(1)}" y2="${yw.toFixed(1)}" stroke="#c62828" stroke-width="3"/>`;
      for (const x of [xa, xb]) s += `<line x1="${x.toFixed(1)}" x2="${x.toFixed(1)}" y1="${(yw - 26).toFixed(1)}" y2="${(yw + 26).toFixed(1)}" stroke="#c62828" stroke-width="3"/>`;
      s += `<text x="${W / 2}" y="${(yw - 34).toFixed(1)}" font-family="${FONT}" font-size="22" font-weight="700" fill="#c62828" text-anchor="middle">sải chỏm ngón ${(m.spanTip).toFixed(3)} m = ${(m.spanTip / HEIGHT).toFixed(3)} H</text></svg>`;
      return Buffer.from(s);
    };
    const mk = async (tag, label, color) => sharp(Buffer.from(shots[tag].split(',')[1], 'base64')).composite([{ input: grid(tag === 'before' ? -XB : XB, meas[tag]), left: 0, top: 0 },
      { input: Buffer.from(svgBar(W, [{ x: 14, text: label, color, size: 22 }], 46)), left: 0, top: 0 }]).png().toBuffer();
    const A = await mk('before', `TRƯỚC · ${RIG} (public/models)`, '#ffffff'), B = await mk('after', `SAU · k = ${KLAB} (ứng viên)`, '#ffd54a');
    const file = path.join(OUT, `g2_tpose_front-${VER}.jpg`);
    await sharp({ create: { width: 2 * W + 8, height: H + 44, channels: 3, background: '#101418' } }).composite([{ input: A, left: 0, top: 0 }, { input: B, left: W + 8, top: 0 },
      { input: Buffer.from(svgFoot(2 * W + 8, `${RIG} · tư thế gắn da (chữ T) · cao ${HEIGHT} m · lưới ngang mỗi 0,1 H · đường đỏ = sải tay chỏm ngón đo trên XƯƠNG CỦA ENGINE (three r170) · TRƯỚC | SAU`)), left: 0, top: H }]).jpeg({ quality: 90 }).toFile(file);
    report.images.push(path.basename(file));
    console.log('chữ T:', JSON.stringify(meas));
  }
  for (const clip of CLIPS) {
    const c = report.info.clips.find((x) => x.name === clip);
    if (!c) { report.failed.push(`${clip}: không có clip`); continue; }
    // chọn khung theo tiêu chí đo trên bản TRƯỚC
    const scan = await page.evaluate(([tag, clip, n]) => {
      const V = window.__arm, d = V.info.clips.find((x) => x.name === clip).duration, out = [];
      for (let i = 0; i < n; i++) { const t = (i + 0.5) / n * d; V.pose(tag, clip, t); out.push({ t, j: V.joints(tag) }); }
      return out;
    }, ['before', clip, 25]);
    const d = c.duration, near = (f) => (x) => -Math.abs(x.t - f * d);
    const crit = {
      idle: near(0.37), sit: near(0.5),
      walk: (x) => Math.abs(x.j.L.w[1] - x.j.R.w[1]),
      wave: (x) => x.j.R.w[1] - x.j.hips[1],
      drink: (x) => { const a = dist(x.j.L.w, x.j.head), b = dist(x.j.R.w, x.j.head); return -Math.min(a, b); },
    }[clip] || near(0.5);
    let best = scan[0]; for (const x of scan) if (crit(x) > crit(best)) best = x;
    const t = +best.t.toFixed(3), side = clip === 'drink' ? (dist(best.j.L.w, best.j.head) <= dist(best.j.R.w, best.j.head) ? 'L' : 'R') : null;
    await page.evaluate(([clip, t]) => { window.__arm.pose('before', clip, t); window.__arm.pose('after', clip, t); }, [clip, t]);
    const J = await page.evaluate(() => ({ before: window.__arm.joints('before'), after: window.__arm.joints('after') }));
    const fr = { clip, time: t, duration: +d.toFixed(3), drinkSide: side, wristToHead: { before: side ? +dist(J.before[side].w, J.before.head).toFixed(3) : null, after: side ? +dist(J.after[side].w, J.after.head).toFixed(3) : null } };
    report.frames.push(fr);
    const foot = `${RIG} · clip «${clip}» t = ${t.toFixed(2)} s / ${d.toFixed(2)} s · cùng camera, cùng khung`;
    const run = async (key, fn) => { if (ONLY.length && !ONLY.includes(key)) return; try { await fn(); } catch (e) { report.failed.push(`${clip}/${key}: ${String(e?.message || e).slice(0, 300)}`); } };
    // ---- toàn thân: MỖI mô hình một ảnh từ camera đặt theo TÂM của chính mô hình đó (cùng khoảng cách, cùng góc) rồi ghép TRƯỚC | SAU
    await run('full', async () => {
      const D = 3.95, rot = (deg) => { const a = deg * Math.PI / 180; return [Math.sin(a) * D, 1.05 + Math.abs(Math.sin(a)) * 0.45, Math.cos(a) * D]; };
      for (const [name, off] of [['front', rot(0)], ['3q', rot(38)], ['back', rot(180)]]) {
        const shots = {};
        for (const tag of ['before', 'after']) {
          const x0 = tag === 'before' ? -XB : XB, look = [x0, 0.97, 0], pos = [x0 + off[0], off[1], off[2]];
          await page.evaluate(([b, a]) => { window.__arm.visible('before', b); window.__arm.visible('after', a); }, [tag === 'before', tag === 'after']);
          shots[tag] = await page.evaluate((p) => window.__arm.render(p), { pos, look, fov: 30, w: 880, h: 740 });
        }
        const file = path.join(OUT, `g2_${clip}_${name}-${VER}.jpg`), nm = { front: 'chính diện', '3q': '3-4 phía trước-trái', back: 'sau lưng' }[name];
        await pair(shots.before, shots.after, file, `${RIG} · clip «${clip}» t = ${t.toFixed(2)} s / ${d.toFixed(2)} s · toàn thân ${nm} — camera đặt theo tâm từng mô hình, cùng khoảng cách 3,95 m · TRƯỚC | SAU`, 880, 740);
        report.images.push(path.basename(file));
      }
    });
    // ---- cận tay: mỗi bên một cặp
    for (const side of ['L', 'R']) await run('arm', async () => {
      const shots = {};
      for (const tag of ['before', 'after']) {
        const j = J[tag][side], hips = J[tag].hips, mid = [0, 1, 2].map((c) => (j.s[c] + j.tip[c]) / 2), L = dist(j.s, j.tip);
        const out = [mid[0] - hips[0], 0, mid[2] - hips[2]]; const ol = Math.hypot(...out) || 1;
        const pos = [mid[0] + out[0] / ol * (0.34 * L + 0.10) + (side === 'L' ? 0.05 : -0.05), mid[1] + 0.30 * L + 0.10, mid[2] + 1.45 * L + 0.30];
        await page.evaluate(([b, a]) => { window.__arm.visible('before', b); window.__arm.visible('after', a); }, [tag === 'before', tag === 'after']);
        shots[tag] = await page.evaluate((p) => window.__arm.render(p), { pos, look: mid, fov: 30, w: 880, h: 880 });
      }
      const file = path.join(OUT, `g2_${clip}_arm${side}-${VER}.jpg`), name = side === 'L' ? 'TRÁI' : 'PHẢI';
      await pair(shots.before, shots.after, file, `${RIG} · clip «${clip}» t = ${t.toFixed(2)} s · cận tay ${name} — camera trước-trên-ngoài, tâm của chính cánh tay · TRƯỚC | SAU`);
      report.images.push(path.basename(file));
    });
    console.log(`… ${clip} t=${t.toFixed(3)}` + (side ? ` (tay cầm: ${side})` : '') + ` · cổ tay→đầu ${fr.wristToHead.before} → ${fr.wristToHead.after}`);
  }
  report.stats = await page.evaluate(() => window.__arm.stats());
} catch (e) {
  report.failed.push('fatal: ' + String(e?.message || e).slice(0, 400));
  console.log('LỖI ngắt: ' + String(e?.message || e).slice(0, 300));
} finally {
  await browser.close();
}
report.done = new Date().toISOString();
report.errorCount = report.errors.length;
fs.writeFileSync(path.join(OUT, `g2_report-${VER}.json`), JSON.stringify(report, null, 1));
console.log(JSON.stringify({ images: report.images.length, failed: report.failed, errors: report.errorCount, errSample: report.errors.slice(0, 5), frames: report.frames, stats: report.stats, gpu: report.info?.gpu }, null, 1));
process.exit(report.failed.length || report.errorCount ? 1 : 0);
