// Âm thanh tổng hợp bằng WebAudio (không file). Mặc định tắt — chỉ bật khi khách bấm 🔈.

let ac = null;
let enabled = false;
let wind = null;

function ctx() {
  if (!ac) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ac = new AC();
  }
  if (ac.state === 'suspended') ac.resume();
  return ac;
}

function noiseBuffer(a, seconds, brown = false) {
  const buf = a.createBuffer(1, a.sampleRate * seconds, a.sampleRate);
  const d = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < d.length; i++) {
    const w = Math.random() * 2 - 1;
    if (brown) { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; } else d[i] = w;
  }
  return buf;
}

export function setSound(on) {
  enabled = !!on;
  if (enabled) startWind(); else stopWind();
}

function startWind() {
  const a = ctx();
  if (!a || wind) return;
  const src = a.createBufferSource();
  src.buffer = noiseBuffer(a, 4, true);
  src.loop = true;
  const f = a.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 500;
  const g = a.createGain(); g.gain.value = 0.05;
  src.connect(f).connect(g).connect(a.destination);
  src.start();
  wind = { src, g };
}

function stopWind() {
  if (!wind) return;
  try { wind.src.stop(); } catch (e) { /* đã dừng */ }
  wind = null;
}

// Chuông: sine cơ bản + hai bội âm tắt dần.
export function bell(base = 392, vol = 0.18) {
  if (!enabled) return;
  const a = ctx(); if (!a) return;
  const now = a.currentTime;
  for (const [mul, v, dur] of [[1, 1, 3.2], [2.76, 0.4, 2], [5.4, 0.15, 1.2]]) {
    const o = a.createOscillator(); o.type = 'sine'; o.frequency.value = base * mul;
    const g = a.createGain();
    g.gain.setValueAtTime(vol * v, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    o.connect(g).connect(a.destination); o.start(now); o.stop(now + dur);
  }
}

// Mõ gỗ / tiếng thẻ xăm: tiếng gõ ngắn qua bandpass.
export function knock(freq = 900, vol = 0.25) {
  if (!enabled) return;
  const a = ctx(); if (!a) return;
  const now = a.currentTime;
  const src = a.createBufferSource(); src.buffer = noiseBuffer(a, 0.08);
  const f = a.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 8;
  const g = a.createGain(); g.gain.setValueAtTime(vol, now); g.gain.exponentialRampToValueAtTime(0.0001, now + 0.08);
  src.connect(f).connect(g).connect(a.destination); src.start(now);
}

export function rattle() {
  for (let i = 0; i < 3; i++) setTimeout(() => knock(1400 + Math.random() * 900, 0.12), i * 45 + Math.random() * 30);
}

// Tóe nước (rơi / nhảy xuống nước): tiếng ồn trắng qua bandpass trượt xuống, tắt nhanh.
export function splash(vol = 0.22) {
  if (!enabled) return;
  const a = ctx(); if (!a) return;
  const now = a.currentTime;
  const src = a.createBufferSource(); src.buffer = noiseBuffer(a, 0.6);
  const f = a.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1.2;
  f.frequency.setValueAtTime(2400, now); f.frequency.exponentialRampToValueAtTime(380, now + 0.5);
  const g = a.createGain(); g.gain.setValueAtTime(vol, now); g.gain.exponentialRampToValueAtTime(0.0001, now + 0.55);
  src.connect(f).connect(g).connect(a.destination); src.start(now);
}
// Tiếng nước vỗ khi bơi / lội / chèo thuyền (gọi mỗi nhịp tay / nhịp chèo): ngắn, trầm.
export function paddle(vol = 0.07) {
  if (!enabled) return;
  const a = ctx(); if (!a) return;
  const now = a.currentTime;
  const src = a.createBufferSource(); src.buffer = noiseBuffer(a, 0.25, true);
  const f = a.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 900;
  const g = a.createGain(); g.gain.setValueAtTime(0.0001, now); g.gain.linearRampToValueAtTime(vol, now + 0.04); g.gain.exponentialRampToValueAtTime(0.0001, now + 0.25);
  src.connect(f).connect(g).connect(a.destination); src.start(now);
}

// ============================================================================
//  ÂM THANH AMBIENT SINH VẬT + JUICE (fx-juice.js / fx-creatures.js) — synth
//  thuần WebAudio, không file; cùng khuôn gate `enabled` + noiseBuffer phía trên.
// ============================================================================

// Tiếng chân theo chất nền (fx-juice · bụi chân): brown noise 0,12 s qua lowpass
// 340–480 Hz — đá/bit cao hơn đất; pitch random mỗi bước cho đỡ lặp.
export function step(vol = 0.05, kind = 'grass') {
  if (!enabled) return;
  const a = ctx(); if (!a) return;
  const now = a.currentTime;
  const base = { grass: 380, dirt: 340, rock: 470, wood: 430, snow: 300 }[kind] || 380;
  const src = a.createBufferSource(); src.buffer = noiseBuffer(a, 0.12, true);
  const f = a.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = base + (Math.random() * 2 - 1) * 30;
  const g = a.createGain();
  g.gain.setValueAtTime(0.0001, now);
  g.gain.linearRampToValueAtTime(vol, now + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
  src.connect(f).connect(g).connect(a.destination); src.start(now);
}

// Đáp đất (fx-juice): sine 90 Hz trượt xuống + burst noise ngắn — «thịch» dưới chân.
export function thump(vol = 0.3) {
  if (!enabled) return;
  const a = ctx(); if (!a) return;
  const now = a.currentTime;
  const o = a.createOscillator(); o.type = 'sine';
  o.frequency.setValueAtTime(90, now); o.frequency.exponentialRampToValueAtTime(48, now + 0.2);
  const og = a.createGain(); og.gain.setValueAtTime(vol, now); og.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
  o.connect(og).connect(a.destination); o.start(now); o.stop(now + 0.24);
  const src = a.createBufferSource(); src.buffer = noiseBuffer(a, 0.06, true);
  const f = a.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 240;
  const g = a.createGain(); g.gain.setValueAtTime(vol * 0.5, now); g.gain.exponentialRampToValueAtTime(0.0001, now + 0.06);
  src.connect(f).connect(g).connect(a.destination); src.start(now);
}

// Chim hót (fx-creatures · đàn chim trong 80 m): 3 nốt sine 2,8–4,2 kHz, nốt ngắn
// nhích tần số nhẹ như chim én gọi nhau.
export function chirp(vol = 0.05) {
  if (!enabled) return;
  const a = ctx(); if (!a) return;
  const now = a.currentTime;
  for (let i = 0; i < 3; i++) {
    const t0 = now + i * 0.14;
    const o = a.createOscillator(); o.type = 'sine';
    const f0 = 2800 + Math.random() * 1400;
    o.frequency.setValueAtTime(f0, t0); o.frequency.linearRampToValueAtTime(f0 * (0.86 + Math.random() * 0.28), t0 + 0.1);
    const g = a.createGain();
    g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(vol * (i === 1 ? 0.7 : 1), t0 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.11);
    o.connect(g).connect(a.destination); o.start(t0); o.stop(t0 + 0.13);
  }
}

// Ve sầu nền ban ngày gần rừng: sawtooth 4,2–4,8 kHz + AM LFO ~120 Hz (rền audio-rate).
export function cicada(vol = 0.06) {
  if (!enabled) return;
  const a = ctx(); if (!a) return;
  const now = a.currentTime;
  const o = a.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 4200 + Math.random() * 600;
  const g = a.createGain();
  g.gain.setValueAtTime(0.0001, now); g.gain.linearRampToValueAtTime(vol, now + 0.06); g.gain.exponentialRampToValueAtTime(0.0001, now + 0.9);
  const lfo = a.createOscillator(); lfo.type = 'sine'; lfo.frequency.value = 110 + Math.random() * 30;
  const lg = a.createGain(); lg.gain.value = vol * 0.5;
  lfo.connect(lg).connect(g.gain);
  o.connect(g).connect(a.destination); o.start(now); o.stop(now + 1.0); lfo.start(now); lfo.stop(now + 1.0);
}

// Cá nhô đớp mồi (fx-creatures): giọt nước «plom» — sine trượt 900→300 Hz, 0,09 s.
export function plip(vol = 0.08) {
  if (!enabled) return;
  const a = ctx(); if (!a) return;
  const now = a.currentTime;
  const o = a.createOscillator(); o.type = 'sine';
  o.frequency.setValueAtTime(900, now); o.frequency.exponentialRampToValueAtTime(300, now + 0.09);
  const g = a.createGain(); g.gain.setValueAtTime(vol, now); g.gain.exponentialRampToValueAtTime(0.0001, now + 0.1);
  o.connect(g).connect(a.destination); o.start(now); o.stop(now + 0.12);
}
// [impact] Đạo Diễn Va Chạm mượn AudioContext + cờ «âm thanh bật» của game — không tạo AudioContext riêng
export const impactAudio = { ctx: () => (enabled ? ctx() : null) };

// [Meshy 12/2026] Tiếng thú (fauna/fauna3d.js): tổng hợp, không file. kind: dog | cat | buffalo | horse | deer | fox | rabbit;
// pitch: hệ số cao độ riêng từng con (0,85–1,15) → hai con cùng loài không kêu y hệt nhau. Trả true nếu đã phát.
export function animalCall(kind, vol = 0.12, pitch = 1, variant = 0.5) { // variant ∈ [0,1): lấy từ RNG riêng của con thú
  if (!enabled) return false;
  const a = ctx(); if (!a) return false;
  const now = a.currentTime;
  const tone = (type, f0, f1, f2, t0, dur, v, filt = null) => {
    const o = a.createOscillator(); o.type = type;
    o.frequency.setValueAtTime(f0 * pitch, now + t0); o.frequency.linearRampToValueAtTime(f1 * pitch, now + t0 + dur * 0.35); o.frequency.linearRampToValueAtTime(f2 * pitch, now + t0 + dur);
    const g = a.createGain(); g.gain.setValueAtTime(0.0001, now + t0); g.gain.linearRampToValueAtTime(v, now + t0 + Math.min(0.03, dur * 0.2)); g.gain.setValueAtTime(v, now + t0 + dur * 0.6); g.gain.exponentialRampToValueAtTime(0.0001, now + t0 + dur); // giữ tới 60 % rồi tắt (ảnh phổ 18/12: tắt mũ suốt độ dài → nghe như tiếng tách)
    let n = o; if (filt) { const f = a.createBiquadFilter(); f.type = filt[0]; f.frequency.value = filt[1] * pitch; f.Q.value = filt[2] || 1; n = o.connect(f); }
    n.connect(g).connect(a.destination); o.start(now + t0); o.stop(now + t0 + dur + 0.02);
  };
  const breath = (t0, dur, v, fc) => { const s = a.createBufferSource(); s.buffer = noiseBuffer(a, dur); const f = a.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = fc * pitch; f.Q.value = 0.9; const g = a.createGain(); g.gain.setValueAtTime(v, now + t0); g.gain.exponentialRampToValueAtTime(0.0001, now + t0 + dur); s.connect(f).connect(g).connect(a.destination); s.start(now + t0); };
  if (kind === 'dog') { const n = 1 + Math.floor(variant * 3); for (let i = 0; i < n; i++) { const t0 = i * (0.24 + 0.05 * i); tone('sawtooth', 480, 420, 260, t0, 0.19, vol * (1 - 0.15 * i), ['bandpass', 950, 1.1]); breath(t0, 0.12, vol * 0.5, 1800); } }
  else if (kind === 'cat') tone('triangle', 560, 880, 520, 0, 0.62, vol * 0.7, ['bandpass', 1100, 2]);
  else if (kind === 'buffalo') tone('sawtooth', 118, 104, 86, 0, 1.3, vol, ['lowpass', 520, 0.8]);
  else if (kind === 'horse') { tone('sawtooth', 720, 1050, 480, 0, 0.95, vol * 0.6, ['bandpass', 1300, 1.5]); tone('sawtooth', 300, 260, 200, 0.95, 0.35, vol * 0.35, ['lowpass', 700]); } // hí + khịt mũi
  else if (kind === 'deer') tone('square', 1250, 1350, 820, 0, 0.26, vol * 0.45, ['bandpass', 1600, 2]);
  else if (kind === 'fox') { const n = 1 + Math.floor(variant * 3); for (let i = 0; i < n; i++) { const t0 = i * 0.21; tone('triangle', 760, 1120, 640, t0, 0.13, vol * 0.75 * (1 - 0.18 * i), ['bandpass', 1500, 1.4]); breath(t0, 0.09, vol * 0.35, 2400); } } // cáo: 1–3 tiếng «yip» cao, ngắn, khàn
  // 7 loài 22/12: hổ gầm (hai lớp răng cưa trầm + hơi) · sói tru một hơi dài · gấu trúc be · dê be rung · lợn ụt ịt · nghê gừ trầm vọng · kỳ lân chuông
  else if (kind === 'tiger') { tone('sawtooth', 92, 150, 62, 0, 1.25, vol * 1.1, ['lowpass', 640, 1.2]); tone('sawtooth', 61, 98, 44, 0.03, 1.2, vol * 0.8, ['lowpass', 420, 0.9]); breath(0.05, 1.1, vol * 0.7, 520); }
  else if (kind === 'wolf') { const L = 1.7 + variant * 0.9; tone('triangle', 290, 520, 400, 0, L, vol * 0.75, ['bandpass', 620, 1.1]); tone('sine', 580, 1040, 800, 0.05, L * 0.95, vol * 0.18); }
  else if (kind === 'panda') tone('sawtooth', 330, 390, 300, 0, 0.55, vol * 0.55, ['bandpass', 780, 1.6]);
  else if (kind === 'goat') { const n = 5 + Math.floor(variant * 4); for (let i = 0; i < n; i++) tone('sawtooth', 430 - i * 9, 455 - i * 9, 405 - i * 9, i * 0.085, 0.095, vol * 0.7 * (1 - 0.07 * i), ['bandpass', 1250, 1.3]); }
  else if (kind === 'pig') { const n = 2 + Math.floor(variant * 3); for (let i = 0; i < n; i++) { const t0 = i * (0.19 + 0.05 * variant); tone('sawtooth', 128, 165, 96, t0, 0.13, vol * 0.8, ['bandpass', 520, 1.2]); breath(t0, 0.11, vol * 0.5, 900); } }
  else if (kind === 'nghe') { tone('sawtooth', 74, 96, 58, 0, 1.0, vol * 0.8, ['lowpass', 360, 1]); tone('sine', 148, 176, 130, 0.08, 1.3, vol * 0.4); }
  else if (kind === 'qilin') { tone('sine', 880, 884, 878, 0, 1.6, vol * 0.4); tone('sine', 1318, 1322, 1316, 0.16, 1.4, vol * 0.26); tone('sine', 2217, 2220, 2214, 0.02, 0.8, vol * 0.1); }
  else if (kind === 'rabbit') { const s = a.createBufferSource(); s.buffer = noiseBuffer(a, 0.06); const f = a.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 220; const g = a.createGain(); g.gain.setValueAtTime(Math.min(0.5, vol * 2.4), now); g.gain.exponentialRampToValueAtTime(0.0001, now + 0.06); s.connect(f).connect(g).connect(a.destination); s.start(now); } // thỏ dậm chân
  else return false;
  return true;
}
