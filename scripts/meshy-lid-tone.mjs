// Đo chênh độ sáng mí khép ↔ vòng da quanh mí trên tấm ảnh chớp mắt (3 cột: 0 / 0,5 / 1, ô 300×231).
// Mí = pixel đổi giữa khung mở và khung khép (|ΔL| > 14); vòng da = giãn mặt nạ 7 px trừ mặt nạ. node scripts/meshy-lid-tone.mjs <sheet.jpg> [nhãn hàng,...]
import sharp from 'sharp';
const [file, labels = ''] = process.argv.slice(2); const names = labels.split(',');
const { data, info } = await sharp(file).removeAlpha().raw().toBuffer({ resolveWithObject: true });
const W = 300, H = 231, rows = Math.floor(info.height / H), L = (x, y) => { const o = (y * info.width + x) * 3; return 0.2126 * data[o] + 0.7152 * data[o + 1] + 0.0722 * data[o + 2]; };
for (let r = 0; r < rows; r++) {
  const m = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (Math.abs(L(600 + x, r * H + y) - L(x, r * H + y)) > 14) m[y * W + x] = 1;
  // bỏ đốm lẻ: giữ pixel có ≥ 4 láng giềng trong mặt nạ
  const k = new Uint8Array(W * H); for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) if (m[y * W + x]) { let c = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) c += m[(y + dy) * W + x + dx]; if (c >= 5) k[y * W + x] = 1; }
  let ls = 0, ln = 0, rs = 0, rn = 0;
  for (let y = 7; y < H - 7; y++) for (let x = 7; x < W - 7; x++) {
    const v = L(600 + x, r * H + y);
    if (k[y * W + x]) { ls += v; ln++; continue; }
    let near = false; for (let dy = -7; dy <= 7 && !near; dy += 1) for (let dx = -7; dx <= 7; dx += 1) if (k[(y + dy) * W + x + dx]) { near = true; break; }
    if (near) { rs += v; rn++; }
  }
  const lid = ls / (ln || 1), ring = rs / (rn || 1);
  console.log(`${names[r] || 'row' + r}: mí ${lid.toFixed(1)} · vòng da ${ring.toFixed(1)} · chênh ${(((lid - ring) / ring) * 100).toFixed(1)} % · ${ln} px`);
}
