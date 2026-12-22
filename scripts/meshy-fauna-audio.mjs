// Render tiếng thú (audio.js › animalCall) ra WAV bằng OfflineAudioContext trong Chromium thật, đo đặc trưng + vẽ phổ (manifest MESHY-CREDIT §7.5).
// node scripts/meshy-fauna-audio.mjs [--port 5180] → output/meshy-integrate-2026-12-18/audio/{<loài>.wav, spectro.png, audio.json}
import { chromium } from 'playwright'; import fs from 'node:fs'; import sharp from 'sharp';
const PORT = +(process.argv.find((a, i) => process.argv[i - 1] === '--port') || 5180), OUT = 'output/meshy-integrate-2026-12-18/audio';
const KINDS = ['dog', 'cat', 'buffalo', 'horse', 'deer', 'rabbit', 'fox', 'nghe', 'tiger', 'wolf', 'panda', 'qilin', 'goat', 'pig'], SR = 44100, DUR = 2.6;
const b = await chromium.launch({ headless: true }); const p = await b.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
await p.goto(`http://localhost:${PORT}/tools/nhanvat.html`, { timeout: 240000 });
const res = await p.evaluate(async ([KINDS, SR, DUR]) => {
  const out = {};
  for (const k of KINDS) {
    let made = null;
    window.AudioContext = class extends OfflineAudioContext {
      constructor() { super(1, SR * DUR, SR); made = this; }
      resume() { return Promise.resolve(); }
      createBufferSource() { const s = super.createBufferSource(); const st = s.start.bind(s); s.start = (...a) => { if (s.loop) return; st(...a); }; return s; } // bỏ gió nền (nguồn lặp)
    };
    const A = await import(`/src/game/audio.js?probe=${k}`);
    A.setSound(true); const ok = A.animalCall(k, 0.15, 1, 0.7);
    const buf = await made.startRendering(); out[k] = { ok, data: Array.from(buf.getChannelData(0)) };
  }
  return out;
}, [KINDS, SR, DUR]);
const wav = (d) => { const n = d.length, B = Buffer.alloc(44 + n * 2); B.write('RIFF', 0); B.writeUInt32LE(36 + n * 2, 4); B.write('WAVEfmt ', 8); B.writeUInt32LE(16, 16); B.writeUInt16LE(1, 20); B.writeUInt16LE(1, 22); B.writeUInt32LE(SR, 24); B.writeUInt32LE(SR * 2, 28); B.writeUInt16LE(2, 32); B.writeUInt16LE(16, 34); B.write('data', 36); B.writeUInt32LE(n * 2, 40); for (let i = 0; i < n; i++) B.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(d[i] * 32767))), 44 + i * 2); return B; };
const W = 400, Hh = 160, FMAX = 4000, NB = 80, HOP = 2205, WIN = 2048; const tiles = []; const report = {};
for (const k of KINDS) {
  const d = res[k].data; fs.writeFileSync(`${OUT}/${k}.wav`, wav(d));
  let peak = 0, ss = 0; for (const v of d) { peak = Math.max(peak, Math.abs(v)); ss += v * v; }
  const env = []; for (let i = 0; i + 441 <= d.length; i += 441) { let e = 0; for (let j = 0; j < 441; j++) e = Math.max(e, Math.abs(d[i + j])); env.push(e); }
  const on = env.filter((e) => e > peak * 0.1).length * 0.01;
  // phổ: DFT thô 80 dải 0–4 kHz mỗi 50 ms
  const cols = []; let cen = 0, cenW = 0, best = [0, 0];
  for (let s = 0; s + WIN <= d.length; s += HOP) { const col = []; for (let f = 0; f < NB; f++) { const fr = (f + 0.5) * FMAX / NB; let re = 0, im = 0; for (let i = 0; i < WIN; i += 2) { const w = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / WIN), a = (2 * Math.PI * fr * i) / SR; re += d[s + i] * w * Math.cos(a); im -= d[s + i] * w * Math.sin(a); } const m = Math.hypot(re, im); col.push(m); cen += fr * m; cenW += m; if (m > best[1]) best = [fr, m]; } cols.push(col); }
  report[k] = { phat: res[k].ok, dinh: +peak.toFixed(3), rmsDb: +(10 * Math.log10(ss / d.length + 1e-12)).toFixed(1), keoDaiS: +on.toFixed(2), tanSoManhNhatHz: Math.round(best[0]), trongTamPhoHz: Math.round(cen / (cenW || 1)) };
  const mx = Math.max(...cols.flat()) || 1, px = Buffer.alloc(W * Hh * 3);
  for (let x = 0; x < W; x++) { const c = cols[Math.min(cols.length - 1, Math.floor((x / W) * cols.length))]; for (let y = 0; y < Hh; y++) { const v = Math.pow(c[Math.floor(((Hh - 1 - y) / Hh) * NB)] / mx, 0.5), o = (y * W + x) * 3; px[o] = Math.round(255 * Math.min(1, v * 1.6)); px[o + 1] = Math.round(255 * v * v); px[o + 2] = Math.round(90 * (1 - v)); } }
  tiles.push(await sharp(px, { raw: { width: W, height: Hh, channels: 3 } }).composite([{ input: Buffer.from(`<svg width="${W}" height="22"><rect width="${W}" height="22" fill="#000a"/><text x="5" y="16" font-size="14" fill="#fff" font-family="Arial">${k} · ${report[k].keoDaiS}s · mạnh ${report[k].tanSoManhNhatHz} Hz · tâm ${report[k].trongTamPhoHz} Hz (0–4 kHz, 2 s)</text></svg>`), top: 0, left: 0 }]).png().toBuffer());
}
await sharp({ create: { width: W * 2, height: Hh * Math.ceil(KINDS.length / 2), channels: 3, background: '#000' } }).composite(tiles.map((t, i) => ({ input: t, left: (i % 2) * W, top: Math.floor(i / 2) * Hh }))).png().toFile(`${OUT}/spectro.png`);
fs.writeFileSync(`${OUT}/audio.json`, JSON.stringify({ report, errs }, null, 1));
console.table(report); console.log('errs', errs.length);
const chk = (ok, t) => console.log((ok ? 'ĐẠT ' : 'TRƯỢT') + '  ' + t);
chk(KINDS.every((k) => report[k].phat && report[k].dinh > 0.01), 'mọi loài phát ra tín hiệu (đỉnh > 0,01)');
chk(KINDS.every((k) => report[k].dinh < 0.99), 'không vỡ tiếng (đỉnh < 0,99)');
chk(report.buffalo.trongTamPhoHz < report.dog.trongTamPhoHz && report.buffalo.trongTamPhoHz < report.cat.trongTamPhoHz, 'trâu trầm hơn chó và mèo (trọng tâm phổ)');
chk(report.buffalo.keoDaiS > report.dog.keoDaiS && report.cat.keoDaiS > report.deer.keoDaiS, 'trâu rống dài hơn chó sủa; mèo kêu dài hơn hươu');
await b.close();
