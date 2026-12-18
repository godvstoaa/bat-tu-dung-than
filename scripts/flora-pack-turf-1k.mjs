// ============================================================================
//  PACK TILE CỎ 1024² — public/models/flora-turf-alb-1k.webp + flora-turf-h-1k.png (việc «Cỏ giống thật» đợt 2,
//  26/11/2026 — tile 512² cho 3,2 m bị mờ khi lại gần < 1 m).
//  Cùng master Blender 2048² với bản 512² (output/flora-char-2026-11-25/turf/turf-alb-2048.png +
//  turf-height-2048.png — KHÔNG render lại), cùng cách thu lanczos3 của scripts/flora-pack-turf.mjs.
//  File 512² (flora-turf-alb.webp / flora-turf-h.png) GIỮ NGUYÊN — bậc đồ hoạ low vẫn dùng bản đó.
//    node scripts/flora-pack-turf-1k.mjs              pack (idempotent: cùng master → y hệt byte)
//    node scripts/flora-pack-turf-1k.mjs --check      CHỈ kiểm public/models khớp byte với master
//  Ngân sách (WORK_RULES §1 việc cỏ): albedo WebP ≤ 350 KB (tự hạ quality từ 86 xuống tới 72) · cao PNG ≤ 900 KB.
// ============================================================================
import sharp from 'sharp';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
import { png16, png16Encode, quant8, seamRatio, PACK } from './flora-pack-turf.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const PACK1K = Object.freeze({
  size: 1024, q0: 86, qMin: 72,             // quality WebP: bắt đầu 86, tự hạ tới 72 để vừa ngân sách
  albBudget: 350 * 1024, hBudget: 900 * 1024,
  outAlb: 'flora-turf-alb-1k.webp', outH: 'flora-turf-h-1k.png',
  seamMax: Number(process.env.SEAM_MAX || 1.5), targetMean: PACK.targetMean,
  report: 'output/flora-char-2026-11-25/grass2/turf1k-pack.json',
});
const sha1 = (b) => createHash('sha1').update(b).digest('hex');
const kb = (n) => (n / 1024).toFixed(1) + ' KB';
const rel = (f) => path.relative(ROOT, path.resolve(ROOT, f)).replace(/\\/g, '/');
const mean = (a) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i]; return s / a.length; };
const lum8 = (rgb, n) => { const L = new Uint8Array(n); for (let i = 0; i < n; i++) L[i] = 0.2126 * rgb[i * 3] + 0.7152 * rgb[i * 3 + 1] + 0.0722 * rgb[i * 3 + 2]; return L; };
const worst = (img, w, h) => +Math.max(...Object.values(seamRatio(img, w, h))).toFixed(3);

/** Đọc 2 master → { alb: Buffer webp, h: Buffer png, report }. Không ghi file. */
export async function buildTurf1k(masters = PACK.defaultMasters) {
  const S = PACK1K.size;
  const fA = path.join(masters, PACK.masterAlb), fH = path.join(masters, PACK.masterH);
  for (const f of [fA, fH]) if (!existsSync(f)) throw new Error(`thiếu master ${rel(f)}`);
  const mA = readFileSync(fA), mH = readFileSync(fH);
  const metaA = await sharp(mA).metadata();
  // albedo: bỏ alpha → lanczos3 về S² → sRGB 8 bit → webp (tự hạ quality tới khi vừa ngân sách)
  const a = await sharp(mA).removeAlpha().resize(S, S, { kernel: 'lanczos3' }).toColourspace('srgb').raw().toBuffer({ resolveWithObject: true });
  if (a.info.channels !== 3 || a.info.width !== S || a.info.height !== S) throw new Error(`albedo sau thu không phải RGB ${S}²: ${JSON.stringify(a.info)}`);
  let q = PACK1K.q0, alb;
  for (;;) {
    alb = await sharp(a.data, { raw: { width: S, height: S, channels: 3 } }).webp({ quality: q, effort: 6 }).toBuffer();
    if (alb.length <= PACK1K.albBudget || q <= PACK1K.qMin) break;
    q -= 2;
  }
  // độ cao: tự đọc 16 bit → thu lanczos3 về S² (vẫn 16 bit) → 8 bit (làm tròn) → PNG xám nén tối đa
  const bigH = await (async () => {
    try { return png16(mH); } catch (eOwn) {
      const fixed = await sharp(mH).toColourspace('grey16').png().toBuffer();
      return png16(fixed);
    }
  })();
  const h16 = png16(await sharp(png16Encode(bigH.width, bigH.height, bigH.data)).resize(S, S, { kernel: 'lanczos3' }).toColourspace('grey16').png().toBuffer());
  if (h16.width !== S || h16.height !== S) throw new Error(`độ cao sau thu không phải ${S}² (${h16.width}×${h16.height})`);
  const h8 = new Uint8Array(S * S);
  let hMin = 255, hMax = 0;
  for (let i = 0; i < h8.length; i++) { const v = Math.min(255, Math.max(0, (h16.data[i] + 128) >> 8)); h8[i] = v; if (v < hMin) hMin = v; if (v > hMax) hMax = v; }
  let hbuf = await sharp(Buffer.from(h8.buffer), { raw: { width: S, height: S, channels: 1 } }).toColourspace('b-w').png({ compressionLevel: 9, palette: false, adaptiveFiltering: true, effort: 11 }).toBuffer();
  if (hbuf.length > PACK1K.hBudget) {                       // vượt ngân sách: thử bảng màu 256 mức xám (lossless, cùng giá trị điểm ảnh)
    const pal = await sharp(Buffer.from(h8.buffer), { raw: { width: S, height: S, channels: 1 } }).toColourspace('b-w').png({ compressionLevel: 9, palette: true, quality: 100, effort: 12, colours: 256 }).toBuffer();
    if (pal.length < hbuf.length) hbuf = pal;
  }
  const n = S * S, m = [0, 0, 0];
  for (let i = 0; i < n; i++) { m[0] += a.data[i * 3]; m[1] += a.data[i * 3 + 1]; m[2] += a.data[i * 3 + 2]; }
  const L = lum8(a.data, n);
  const r3 = (v) => +v.toFixed(3);
  const hq = quant8(h8, [0.5, 0.95]);
  return { alb, h: hbuf, report: {
    masters: { alb: { file: rel(fA), width: metaA.width, height: metaA.height, sha1: sha1(mA) }, h: { file: rel(fH), width: bigH.width, height: bigH.height, repaired: bigH.repaired, sha1: sha1(mH) } },
    out: { alb: { file: PACK1K.outAlb, bytes: alb.length, quality: q, budget: PACK1K.albBudget }, h: { file: PACK1K.outH, bytes: hbuf.length, budget: PACK1K.hBudget } },
    meanAlbSRGB: m.map((v) => +(v / n).toFixed(2)),
    lum: { p10: quant8(L, [0.1])[0], p50: quant8(L, [0.5])[0], p90: quant8(L, [0.9])[0] },
    height: { mean: r3(mean(h8) / 255), p50: r3(hq[0] / 255), p95: r3(hq[1] / 255), min: hMin, max: hMax },
    seam: { alb: worst(L, S, S), h: worst(h8, S, S) },
  } };
}

/** Kiểm thư mục ra khớp với master. */
export async function checkTurf1k(masters = PACK.defaultMasters, out = PACK.defaultOut) {
  const notes = [];
  const add = (level, text) => notes.push({ level, text });
  const want = await buildTurf1k(masters);
  for (const [k, f] of [['alb', PACK1K.outAlb], ['h', PACK1K.outH]]) {
    const file = path.join(out, f);
    if (!existsSync(file)) { add('fail', `thiếu ${rel(file)}`); continue; }
    const cur = readFileSync(file);
    add(cur.equals(want[k]) ? 'ok' : 'fail', `${rel(file)} ${cur.equals(want[k]) ? 'khớp byte với master' : 'KHÁC byte với master'} · ${kb(cur.length)}`);
  }
  add(want.report.out.alb.bytes <= PACK1K.albBudget ? 'ok' : 'fail', `albedo ${kb(want.report.out.alb.bytes)} (ngân sách 350 KB) · quality ${want.report.out.alb.quality}`);
  add(want.report.out.h.bytes <= PACK1K.hBudget ? 'ok' : 'fail', `cao ${kb(want.report.out.h.bytes)} (ngân sách 900 KB)`);
  add(Math.max(want.report.seam.alb, want.report.seam.h) <= PACK1K.seamMax ? 'ok' : 'fail', `mép tile 1024 (tỉ lệ ≤ ${PACK1K.seamMax} là đạt): albedo ${want.report.seam.alb} · cao ${want.report.seam.h}`);
  return { ok: !notes.some((x) => x.level === 'fail'), notes, report: want.report };
}

const isMain = process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url;
if (isMain) {
  const mark = { ok: '✅', warn: '⚠', fail: '❌' };
  try {
    if (process.argv.includes('--check')) {
      const c = await checkTurf1k();
      for (const x of c.notes) console.log(mark[x.level], x.text);
      console.log(c.ok ? '✅ public/models/flora-turf-*-1k khớp master' : '❌ tile 1k LỆCH master hoặc vượt ngân sách / mép');
      process.exit(c.ok ? 0 : 1);
    }
    mkdirSync(PACK.defaultOut, { recursive: true });
    const t = await buildTurf1k();
    writeFileSync(path.join(PACK.defaultOut, PACK1K.outAlb), t.alb);
    writeFileSync(path.join(PACK.defaultOut, PACK1K.outH), t.h);
    const r = t.report;
    console.log(`→ ${rel(path.join(PACK.defaultOut, PACK1K.outAlb))}  ${PACK1K.size}² · webp quality ${r.out.alb.quality} · ${kb(t.alb.length)} (ngân sách 350 KB)`);
    console.log(`→ ${rel(path.join(PACK.defaultOut, PACK1K.outH))}  ${PACK1K.size}² · PNG xám 8 bit · ${kb(t.h.length)} (ngân sách 900 KB)`);
    console.log(`albedo sRGB trung bình: (${r.meanAlbSRGB.join(', ')}) · mục tiêu (${PACK1K.targetMean.join(', ')}) · Y' p10/p50/p90 ${r.lum.p10}/${r.lum.p50}/${r.lum.p90}`);
    console.log(`độ cao 8 bit: trung bình ${r.height.mean} · p50 ${r.height.p50} · p95 ${r.height.p95} · min ${r.height.min} · max ${r.height.max}`);
    console.log(`mép tile 1024 (≤ ${PACK1K.seamMax} là đạt): albedo ${r.seam.alb} · cao ${r.seam.h}`);
    const c = await checkTurf1k();
    for (const x of c.notes.filter((x) => x.level !== 'ok')) console.log(mark[x.level], x.text);
    mkdirSync(path.dirname(path.resolve(ROOT, PACK1K.report)), { recursive: true });
    writeFileSync(path.resolve(ROOT, PACK1K.report), JSON.stringify({ packedAt: new Date().toISOString(), ...r, notes: c.notes }, null, 1));
    console.log(c.ok ? '✅ pack tile 1k xong' : '❌ pack tile 1k xong nhưng kiểm trượt');
    process.exit(c.ok ? 0 : 1);
  } catch (e) {
    console.error('❌ pack tile cỏ 1k thất bại:', e && e.message ? e.message : e);
    process.exit(1);
  }
}
