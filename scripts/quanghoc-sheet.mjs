// Ghép tờ ảnh: node scripts/quanghoc-sheet.mjs out.jpg cols w a.jpg[:nhãn] b.jpg …
import sharp from 'sharp';
const [, , out, cols, w, ...files] = process.argv; const C = +cols, W = +w;
const cells = await Promise.all(files.map(async (f) => { const [p, lab] = f.split('::'); const im = sharp(p); const m = await im.metadata(); const h = Math.round(m.height * W / m.width); const b = await im.resize(W, h).toBuffer(); const t = lab ? Buffer.from(`<svg width="${W}" height="26"><rect width="${W}" height="26" fill="#000b"/><text x="8" y="19" font-size="16" fill="#ffe08a" font-family="Arial">${lab}</text></svg>`) : null; return { b: t ? await sharp(b).composite([{ input: t, top: 0, left: 0 }]).toBuffer() : b, h }; }));
const H = Math.max(...cells.map((c) => c.h)), R = Math.ceil(cells.length / C);
await sharp({ create: { width: W * C, height: H * R, channels: 3, background: '#111' } }).composite(cells.map((c, i) => ({ input: c.b, left: (i % C) * W, top: Math.floor(i / C) * H }))).jpeg({ quality: 88 }).toFile(out);
console.log(out);
