// ============================================================================
//  PACK TILE CỎ BAKE BLENDER → public/models (việc «nền đất», FEEDBACK_LOG 25/11; thiết kế §4.4
//  docs/designs/CO-THAT-VA-NHAN-VAT-BLENDER-2026-11-25.md).
//  Master (Blender render): <masters>/turf-alb-2048.png    albedo sRGB, AO vi mô nướng sẵn, liền mạch đúng 3,2 m
//                          + <masters>/turf-height-2048.png 16 bit: 0 = đất → 1 = ngọn cao nhất
//  Ra: public/models/flora-turf-alb.webp  512², quality 88, KHÔNG alpha
//      public/models/flora-turf-h.png      512², xám 8 bit       — game nạp qua src/game/ground-tile.js
//    node scripts/flora-pack-turf.mjs              pack (idempotent: cùng master → y hệt byte)
//    node scripts/flora-pack-turf.mjs --check      CHỈ kiểm: public khớp byte với master, đúng khổ / định dạng, liền mạch
//    tuỳ chọn: --masters <thư mục> · --out <thư mục> · --report <file json>   (mặc định …/turf · public/models · …/turf-pipeline/pack-report.json)
//    SEAM_MAX=1.5  trần tỉ lệ mép (MAD cột cuối↔đầu ÷ MAD cột kề) để coi là liền mạch
// ============================================================================
import sharp from 'sharp';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import zlib from 'node:zlib';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const PACK = Object.freeze({
  size: 512, quality: 88,
  masterAlb: 'turf-alb-2048.png', masterH: 'turf-height-2048.png',
  outAlb: 'flora-turf-alb.webp', outH: 'flora-turf-h.png',
  defaultMasters: 'output/flora-char-2026-11-25/turf', defaultOut: 'public/models',
  seamMax: Number(process.env.SEAM_MAX || 1.5),
  targetMean: [92, 120, 58],        // albedo sRGB trung bình mục tiêu của thiết kế §4.4 (chỉ cảnh báo, không chặn)
  report: 'output/flora-char-2026-11-25/turf-pipeline/pack-report.json',
});
const sha1 = (b) => createHash('sha1').update(b).digest('hex');
const kb = (n) => (n / 1024).toFixed(1) + ' KB';
const rel = (f) => path.relative(ROOT, path.resolve(ROOT, f)).replace(/\\/g, '/');

// ---------- PNG xám 16 bit: tự đọc (sharp không trả raw 16 bit, và libvips từ chối file Blender viết sai) ----------
const SIG = [137, 80, 78, 71, 13, 10, 26, 10];
const CRC_T = new Int32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; CRC_T[n] = c; }
const crc32 = (b) => { let c = -1; for (let i = 0; i < b.length; i++) c = CRC_T[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
/**
 * Giải mã PNG xám 16 bit không xen kẽ → { width, height, data: Uint16Array, repaired }.
 * Mọi chunk được kiểm CRC. Trường hợp trình ghi Blender viết THỪA MỘT byte lọc mỗi dòng (mỗi dòng = 00 · lọc · dữ liệu
 * thay vì lọc · dữ liệu — libpng / libvips / trình duyệt đều báo lỗi) được đọc qua, repaired = true, điểm ảnh vẫn nguyên.
 */
export function png16(buf) {
  for (let i = 0; i < 8; i++) if (buf[i] !== SIG[i]) throw new Error('không phải PNG');
  let p = 8, w = 0, h = 0, depth = 0, colour = 0, interlace = 0;
  const idat = [];
  while (p + 12 <= buf.length) {
    const len = buf.readUInt32BE(p), type = buf.toString('latin1', p + 4, p + 8), data = buf.subarray(p + 8, p + 8 + len);
    if (p + 12 + len > buf.length) throw new Error('PNG cụt (chunk vượt quá độ dài file)');
    if (crc32(buf.subarray(p + 4, p + 8 + len)) !== buf.readUInt32BE(p + 8 + len)) throw new Error(`PNG hỏng CRC ở chunk ${type}`);
    p += 12 + len;
    if (type === 'IHDR') { w = data.readUInt32BE(0); h = data.readUInt32BE(4); depth = data[8]; colour = data[9]; interlace = data[12]; }
    else if (type === 'IDAT') idat.push(data);
    else if (type === 'IEND') break;
  }
  if (depth !== 16 || colour !== 0 || interlace !== 0) throw new Error(`chỉ đọc được PNG xám 16 bit không xen kẽ (gặp depth ${depth} · colour ${colour} · interlace ${interlace})`);
  const bpp = 2, stride = w * bpp, raw = zlib.inflateSync(Buffer.concat(idat)), need = h * (stride + 1);
  let repaired = false, lead = 0;      // lead = số byte thừa đứng TRƯỚC byte lọc của mỗi dòng
  if (raw.length !== need) {
    if (raw.length !== need + h) throw new Error(`PNG 16 bit sai kích thước dữ liệu: giải nén ${raw.length} byte, đúng ra phải ${need} (${w}×${h})`);
    // lỗi «mỗi dòng thừa đúng 1 byte»: thừa ở đầu ([00][lọc][dữ liệu]) hay ở cuối ([lọc][dữ liệu][x])?
    const filtersOk = (o) => { for (let r = 0; r < h; r++) if (raw[r * (stride + 2) + o] > 4) return false; return true; };
    const head = filtersOk(1), tail = filtersOk(0);
    if (!head && !tail) throw new Error('PNG 16 bit: mỗi dòng lệch đúng 1 byte nhưng không phải byte lọc — không đọc được');
    // cả hai bố cục đều «khả nghi» (lọc = 0 khắp) → chọn bố cục cho bản đồ độ cao mịn hơn (điểm ảnh kề nhau lệch ít hơn)
    const rough = (o) => { let s = 0, k = 0; for (let y = 0; y < h; y += 16) { const b = y * (stride + 2) + o + 1; for (let x = 3; x < w; x += 3) { const v = (i) => (raw[b + i * 2] << 8) | raw[b + i * 2 + 1]; s += Math.abs(v(x) - v(x - 1)); k++; } } return s / k; };
    lead = head && tail ? (rough(1) <= rough(0) ? 1 : 0) : head ? 1 : 0;
    repaired = true;
  }
  const rowLen = stride + 1 + (repaired ? 1 : 0), out = new Uint16Array(w * h);
  let prev = Buffer.alloc(stride), cur = Buffer.alloc(stride);
  for (let y = 0; y < h; y++) {
    const f = raw[y * rowLen + lead];
    raw.copy(cur, 0, y * rowLen + lead + 1, y * rowLen + lead + 1 + stride);
    for (let i = 0; i < stride; i++) {
      const a = i >= bpp ? cur[i - bpp] : 0, b = prev[i], c = i >= bpp ? prev[i - bpp] : 0;
      let v = cur[i];
      if (f === 1) v += a;
      else if (f === 2) v += b;
      else if (f === 3) v += (a + b) >> 1;
      else if (f === 4) { const pp = a + b - c, pa = Math.abs(pp - a), pb = Math.abs(pp - b), pc = Math.abs(pp - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
      else if (f !== 0) throw new Error('byte lọc PNG không hợp lệ: ' + f);
      cur[i] = v & 255;
    }
    for (let x = 0; x < w; x++) out[y * w + x] = (cur[x * 2] << 8) | cur[x * 2 + 1];
    [prev, cur] = [cur, prev];
  }
  return { width: w, height: h, data: out, repaired };
}
/** Ngược lại của png16: PNG xám 16 bit hợp lệ từ Uint16Array (đưa vào sharp để thu kích thước). */
export function png16Encode(w, h, u16) {
  const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type, 'latin1'), data]); const c = Buffer.alloc(4); c.writeUInt32BE(crc32(td)); return Buffer.concat([len, td, c]); };
  const raw = Buffer.alloc((w * 2 + 1) * h);
  for (let y = 0; y < h; y++) { raw[y * (w * 2 + 1)] = 0; for (let x = 0; x < w; x++) raw.writeUInt16BE(u16[y * w + x], y * (w * 2 + 1) + 1 + x * 2); }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 16; ihdr[9] = 0;
  return Buffer.concat([Buffer.from(SIG), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 6 })), chunk('IEND', Buffer.alloc(0))]);
}
/** Master độ cao → Uint16Array. Tự đọc trước; master dạng khác (8 bit / RGB / có alpha) thì sharp chuẩn hoá về grey16. */
async function readHeightMaster(buf) {
  try { return png16(buf); } catch (eOwn) {
    let fixed;
    try { fixed = await sharp(buf).toColourspace('grey16').png().toBuffer(); } catch (eSharp) { throw new Error(`đọc master độ cao thất bại — ${eOwn.message} · sharp: ${String(eSharp.message).split('\n')[0]}`); }
    return png16(fixed);
  }
}

// ---------- số đo ----------
/** Bách phân vị trên ảnh 8 bit (biểu đồ 256 ô): ps = [0.1, 0.5, …] → giá trị nguyên 0..255. */
export function quant8(a, ps) {
  const hist = new Uint32Array(256); for (let i = 0; i < a.length; i++) hist[a[i] & 255]++;
  const out = []; let acc = 0, k = 0;
  for (let v = 0; v < 256 && k < ps.length; v++) { acc += hist[v]; while (k < ps.length && acc >= ps[k] * a.length) { out.push(v); k++; } }
  while (k < ps.length) out.push(255);
  return out;
}
const mean = (a) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i]; return s / a.length; };
const lum8 = (rgb, n) => { const L = new Uint8Array(n); for (let i = 0; i < n; i++) L[i] = 0.2126 * rgb[i * 3] + 0.7152 * rgb[i * 3 + 1] + 0.0722 * rgb[i * 3 + 2]; return L; };
/**
 * Mép cuối↔đầu so với mép kề: tỉ lệ = MAD(cột cuối, cột đầu) ÷ trung bình MAD(cột i, cột i+1) — hàng cũng vậy.
 * 1.0 = không thấy đường may; càng lớn càng lộ đường chạy ngang / dọc khi lặp tile.
 */
export function seamRatio(img, w, h) {
  const colDiff = (x1, x2) => { let s = 0; for (let y = 0; y < h; y++) s += Math.abs(img[y * w + x1] - img[y * w + x2]); return s / h; };
  const rowDiff = (y1, y2) => { let s = 0; for (let x = 0; x < w; x++) s += Math.abs(img[y1 * w + x] - img[y2 * w + x]); return s / w; };
  let cn = 0, rn = 0;
  for (let x = 0; x + 1 < w; x++) cn += colDiff(x, x + 1);
  for (let y = 0; y + 1 < h; y++) rn += rowDiff(y, y + 1);
  cn /= Math.max(1, w - 1); rn /= Math.max(1, h - 1);
  return { col: cn > 0 ? colDiff(w - 1, 0) / cn : Infinity, row: rn > 0 ? rowDiff(h - 1, 0) / rn : Infinity };
}

// ---------- pack ----------
/** Đọc 2 master → { alb: Buffer webp, h: Buffer png, report }. Không ghi file. */
export async function buildTurf(masters = PACK.defaultMasters) {
  const S = PACK.size;
  const fA = path.join(masters, PACK.masterAlb), fH = path.join(masters, PACK.masterH);
  for (const f of [fA, fH]) if (!existsSync(f)) throw new Error(`thiếu master ${rel(f)}`);
  const mA = readFileSync(fA), mH = readFileSync(fH);
  const metaA = await sharp(mA).metadata(), metaH = await sharp(mH).metadata();
  // albedo: bỏ alpha → lanczos3 về 512² → sRGB 8 bit → webp
  const bigA = await sharp(mA).removeAlpha().toColourspace('srgb').raw().toBuffer({ resolveWithObject: true });
  const a = await sharp(mA).removeAlpha().resize(S, S, { kernel: 'lanczos3' }).toColourspace('srgb').raw().toBuffer({ resolveWithObject: true });
  if (a.info.channels !== 3 || a.info.width !== S || a.info.height !== S) throw new Error(`albedo sau thu không phải RGB ${S}²: ${JSON.stringify(a.info)}`);
  const alb = await sharp(a.data, { raw: { width: S, height: S, channels: 3 } }).webp({ quality: PACK.quality, effort: 6 }).toBuffer();
  // độ cao: tự đọc 16 bit (xem png16) → sharp thu lanczos3 về 512², vẫn giữ 16 bit (grey16) → về 8 bit (làm tròn)
  const bigH = await readHeightMaster(mH);
  const h16 = png16(await sharp(png16Encode(bigH.width, bigH.height, bigH.data)).resize(S, S, { kernel: 'lanczos3' }).toColourspace('grey16').png().toBuffer());
  if (h16.width !== S || h16.height !== S) throw new Error(`độ cao sau thu không phải ${S}² (${h16.width}×${h16.height})`);
  const h8 = new Uint8Array(S * S);
  let hMin = 255, hMax = 0;
  for (let i = 0; i < h8.length; i++) { const v = Math.min(255, Math.max(0, (h16.data[i] + 128) >> 8)); h8[i] = v; if (v < hMin) hMin = v; if (v > hMax) hMax = v; }
  const h = await sharp(Buffer.from(h8.buffer), { raw: { width: S, height: S, channels: 1 } }).toColourspace('b-w').png({ compressionLevel: 9, palette: false }).toBuffer();
  // số đo
  const n = S * S, m = [0, 0, 0];
  for (let i = 0; i < n; i++) { m[0] += a.data[i * 3]; m[1] += a.data[i * 3 + 1]; m[2] += a.data[i * 3 + 2]; }
  const L = lum8(a.data, n), Lbig = lum8(bigA.data, bigA.info.width * bigA.info.height);
  const hBig8 = new Uint8Array(bigH.data.length);
  for (let i = 0; i < hBig8.length; i++) hBig8[i] = (bigH.data[i] + 128) >> 8;      // 0..255, không vượt
  const r3 = (v) => +v.toFixed(3);
  const worst = (img, w, h) => r3(Math.max(...Object.values(seamRatio(img, w, h))));
  const hq = quant8(h8, [0.5, 0.95]);
  const report = {
    masters: {
      alb: { file: rel(fA), width: metaA.width, height: metaA.height, channels: metaA.channels, depth: metaA.depth, space: metaA.space, sha1: sha1(mA) },
      h: { file: rel(fH), width: metaH.width, height: metaH.height, channels: metaH.channels, depth: metaH.depth, space: metaH.space, sha1: sha1(mH) },
    },
    out: { alb: { file: PACK.outAlb, bytes: alb.length }, h: { file: PACK.outH, bytes: h.length } },
    meanAlbSRGB: m.map((v) => +(v / n).toFixed(2)),
    lum: { p10: quant8(L, [0.1])[0], p50: quant8(L, [0.5])[0], p90: quant8(L, [0.9])[0] },
    height: { mean: r3(mean(h8) / 255), p50: r3(hq[0] / 255), p95: r3(hq[1] / 255), min: hMin, max: hMax },
    heightPngRepaired: bigH.repaired,      // master độ cao viết sai (thừa 1 byte lọc mỗi dòng) nhưng đã đọc qua
    seam: {
      albMaster: worst(Lbig, bigA.info.width, bigA.info.height),
      alb512: worst(L, S, S),
      hMaster: worst(hBig8, bigH.width, bigH.height),
      h512: worst(h8, S, S),
    },
  };
  return { alb, h, report };
}

/** Kiểm thư mục ra khớp với master: { ok, notes: [{ level: 'ok'|'warn'|'fail', text }], report }. */
export async function checkTurf(masters = PACK.defaultMasters, out = PACK.defaultOut) {
  const notes = [];
  const add = (level, text) => notes.push({ level, text });
  const want = await buildTurf(masters);
  for (const [k, f] of [['alb', PACK.outAlb], ['h', PACK.outH]]) {
    const file = path.join(out, f);
    if (!existsSync(file)) { add('fail', `thiếu ${rel(file)}`); continue; }
    const cur = readFileSync(file);
    if (cur.equals(want[k])) add('ok', `${rel(file)} khớp byte với master · ${kb(cur.length)}`);
    else add('fail', `${rel(file)} KHÁC byte với master (${kb(cur.length)} trên đĩa · ${kb(want[k].length)} dựng từ master) → chạy pack`);
  }
  for (const [k, f, fmt, ch] of [['alb', PACK.outAlb, 'webp', 3], ['h', PACK.outH, 'png', 1]]) {
    const file = path.join(out, f);
    if (!existsSync(file)) continue;
    const md = await sharp(readFileSync(file)).metadata();     // qua Buffer: mở theo đường dẫn thì libvips giữ ánh xạ file (Windows không xoá được)
    const good = md.format === fmt && md.width === PACK.size && md.height === PACK.size && md.channels === ch && (k === 'alb' ? !md.hasAlpha : md.depth === 'uchar');
    add(good ? 'ok' : 'fail', `${rel(file)}: ${md.format} ${md.width}×${md.height} · ${md.channels} kênh · ${md.depth}${md.hasAlpha ? ' · CÓ alpha' : ''}${good ? '' : ' — SAI định dạng'}`);
  }
  const s = want.report.seam, worst512 = Math.max(s.alb512, s.h512);
  add(worst512 <= PACK.seamMax ? 'ok' : 'fail', `mép tile 512 (tỉ lệ ≤ ${PACK.seamMax} là đạt): albedo ${s.alb512} · cao ${s.h512} · master albedo ${s.albMaster} · master cao ${s.hMaster}`);
  const dev = Math.max(...want.report.meanAlbSRGB.map((v, i) => Math.abs(v - PACK.targetMean[i])));
  add(dev > 20 ? 'warn' : 'ok', `albedo sRGB trung bình (${want.report.meanAlbSRGB.join(', ')}) · mục tiêu §4.4 (${PACK.targetMean.join(', ')})${dev > 20 ? ` — lệch ${dev.toFixed(0)}` : ''}`);
  if (want.report.heightPngRepaired) add('warn', `master độ cao ${want.report.masters.h.file} KHÔNG phải PNG hợp lệ (mỗi dòng thừa 1 byte lọc — libpng / trình duyệt đều báo lỗi); pack đã đọc qua, nên sửa trình ghi Blender`);
  return { ok: !notes.some((x) => x.level === 'fail'), notes, report: want.report };
}

// ---------- dòng lệnh ----------
const isMain = process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url;
function parse(argv) {
  const o = { check: false, masters: PACK.defaultMasters, out: PACK.defaultOut, report: PACK.report };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--check') o.check = true;
    else if (argv[i] === '--masters') o.masters = argv[++i];
    else if (argv[i] === '--out') o.out = argv[++i];
    else if (argv[i] === '--report') o.report = argv[++i];
    else if (argv[i] === '-h' || argv[i] === '--help') o.help = true;
    else { console.error('đối số không biết:', argv[i]); process.exit(2); }
  }
  if (!o.masters || !o.out || !o.report) { console.error('--masters / --out / --report cần đường dẫn'); process.exit(2); }
  return o;
}
if (isMain) {
  const o = parse(process.argv.slice(2));
  if (o.help) { console.log(readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').slice(1, 12).join('\n')); process.exit(0); }
  const mark = { ok: '✅', warn: '⚠', fail: '❌' };
  try {
    if (o.check) {
      const c = await checkTurf(o.masters, o.out);
      for (const x of c.notes) console.log(mark[x.level], x.text);
      console.log(c.ok ? `✅ public khớp master — ${rel(o.masters)} → ${rel(o.out)}` : '❌ public LỆCH master hoặc sai định dạng / mép');
      process.exit(c.ok ? 0 : 1);
    }
    mkdirSync(o.out, { recursive: true });
    const t = await buildTurf(o.masters);
    writeFileSync(path.join(o.out, PACK.outAlb), t.alb);
    writeFileSync(path.join(o.out, PACK.outH), t.h);
    const r = t.report;
    console.log(`master : ${r.masters.alb.file} ${r.masters.alb.width}×${r.masters.alb.height} ${r.masters.alb.depth} ${r.masters.alb.space} · ${r.masters.h.file} ${r.masters.h.width}×${r.masters.h.height} ${r.masters.h.depth} ${r.masters.h.space}`);
    console.log(`→ ${rel(path.join(o.out, PACK.outAlb))}  ${PACK.size}² · webp quality ${PACK.quality} · không alpha · ${kb(t.alb.length)}`);
    console.log(`→ ${rel(path.join(o.out, PACK.outH))}  ${PACK.size}² · PNG xám 8 bit · ${kb(t.h.length)}`);
    console.log(`albedo sRGB trung bình: (${r.meanAlbSRGB.join(', ')}) · mục tiêu §4.4 (${PACK.targetMean.join(', ')})`);
    console.log(`độ sáng Y' p10 / p50 / p90: ${r.lum.p10} / ${r.lum.p50} / ${r.lum.p90}`);
    console.log(`độ cao 8 bit: trung bình ${r.height.mean} · p50 ${r.height.p50} · p95 ${r.height.p95} · min ${r.height.min} · max ${r.height.max}`);
    console.log(`mép (tỉ lệ ≤ ${PACK.seamMax} là đạt): tile 512 albedo ${r.seam.alb512} · cao ${r.seam.h512} · master albedo ${r.seam.albMaster} · cao ${r.seam.hMaster}`);
    const c = await checkTurf(o.masters, o.out);
    for (const x of c.notes.filter((x) => x.level !== 'ok')) console.log(mark[x.level], x.text);
    mkdirSync(path.dirname(o.report), { recursive: true });
    writeFileSync(o.report, JSON.stringify({ packedAt: new Date().toISOString(), masters: rel(o.masters), out: rel(o.out), ...r, notes: c.notes }, null, 1));
    console.log(c.ok ? `✅ pack xong · ${c.notes.filter((x) => x.level === 'ok').length}/${c.notes.length} kiểm đạt → ${rel(o.out)} · báo cáo ${rel(o.report)}` : '❌ pack xong nhưng kiểm trượt (xem trên)');
    process.exit(c.ok ? 0 : 1);
  } catch (e) {
    console.error('❌ pack tile cỏ thất bại:', e && e.message ? e.message : e);
    process.exit(1);
  }
}
