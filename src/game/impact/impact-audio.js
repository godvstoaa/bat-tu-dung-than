// ============================================================================
//  ĐẠO DIỄN VA CHẠM — impact-audio.js · ÂM THANH VA CHẠM (synth WebAudio thuần, không file).
//  Mượn AudioContext + cờ «âm thanh bật» của audio.js qua một xuất nhỏ (móc A1 ở cuối audio.js):
//     export const impactAudio = { ctx: () => (enabled ? ctx() : null) };
//  Chưa áp móc → im lặng hoàn toàn (không tự tạo AudioContext, không bất ngờ kêu). Âm thanh game mặc định TẮT
//  (state.settings.sound) nên máy tính chỉ nghe khi khách bật 🔈. Cách ≥ 80 ms giữa hai tiếng.
//  Nhiễu lấy từ rnd() tất định (không Math.random). Gió rít khi rơi nhanh: một nguồn nhiễu vòng, chỉ đổi lợi số.
// ============================================================================
let shared = null, ac = null, white = null, brown = null, lastAt = -9, windSrc = null, windGain = null, windF = null;
let sA = 0x51ed270b;
const nrnd = () => { let a = (sA + 0x6D2B79F5) | 0; sA = a; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 - 0.5; };

/** Truyền xuất của audio.js (hoặc null). Gọi lại khi tạo cảnh mới. */
export function initImpactAudio(s) { stopWind(true); shared = s && typeof s.ctx === 'function' ? s : null; ac = null; white = brown = null; lastAt = -9; }
export const impactAudioOn = () => !!shared;

function ctx() {
  if (!shared) return null;
  let a = null;
  try { a = shared.ctx(); } catch (e) { a = null; }
  if (!a) { stopWind(); return null; }
  if (a !== ac) { stopWind(true); ac = a; white = brown = null; }
  return a;
}
function noise(isBrown) {
  if (isBrown && brown) return brown;
  if (!isBrown && white) return white;
  const n = (ac.sampleRate * (isBrown ? 1.5 : 1)) | 0, buf = ac.createBuffer(1, n, ac.sampleRate), d = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < n; i++) { const w = nrnd(); if (isBrown) { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; } else d[i] = w * 2; }
  if (isBrown) brown = buf; else white = buf;
  return buf;
}
function env(t0, vol, a, d) {
  const g = ac.createGain();
  g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(Math.max(0.0002, vol), t0 + a); g.gain.exponentialRampToValueAtTime(0.0001, t0 + a + d);
  g.connect(ac.destination);
  return g;
}
function tone(t0, type, f0, f1, vol, a, d) {
  const o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t0);
  if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t0 + a + d);
  const g = env(t0, vol, a, d);
  o.connect(g); o.start(t0); o.stop(t0 + a + d + 0.04);
}
function burst(t0, freq, q, vol, a, d, isBrown, sweepTo = 0) {
  const s = ac.createBufferSource(); s.buffer = noise(isBrown);
  const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.setValueAtTime(freq, t0); f.Q.value = q;
  if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, t0 + a + d);
  const g = env(t0, vol, a, d);
  s.connect(f); f.connect(g); s.start(t0, Math.abs(nrnd()) * 0.4); s.stop(t0 + a + d + 0.04);
}
function clatter(t0, n, vol) { for (let i = 0; i < n; i++) burst(t0 + i * 0.045 + Math.abs(nrnd()) * 0.02, 900 + Math.abs(nrnd()) * 1800, 7, vol, 0.002, 0.05, false); }

/**
 * Tiếng đáp đất theo NỀN × CẤP (§5): cỏ phụt thấp · đất thump 80→45 Hz + vụn rơi · cát phùp · đá lạch 2 kHz + thump ·
 * đá lát lạch 1,6 kHz + đập · gỗ gõ rỗng 190 / 420 Hz · tuyết kenét ×3 · nước splash + «blop».
 * surface: grass | dirt | sand | rock | stone | wood | snow | water | cloth | head. vol 0..1.
 */
export function impactSound(surface, tier, vol) {
  const a = ctx();
  if (!a) return;
  const now = a.currentTime;
  if (now - lastAt < 0.08) return;
  lastAt = now;
  const v = vol > 0 ? vol : 0.3, k = 0.7 + 0.3 * Math.max(0, tier);
  switch (surface) {
    case 'grass': burst(now, 300, 1.2, 0.24 * v * k, 0.006, 0.16, true); tone(now, 'sine', 110, 70, 0.1 * v, 0.004, 0.1); break;
    case 'dirt': tone(now, 'sine', 80, 45, 0.46 * v * k, 0.004, 0.2); burst(now, 180, 0.8, 0.2 * v, 0.004, 0.09, true); if (tier >= 1) clatter(now + 0.09, 2 + tier * 2, 0.05 * v); break;
    case 'sand': burst(now, 220, 1.0, 0.32 * v * k, 0.008, 0.14, true); break;
    case 'rock': burst(now, 2000, 6, 0.28 * v * k, 0.002, 0.05, false); tone(now, 'sine', 95, 60, 0.32 * v * k, 0.003, 0.12); break;
    case 'stone': burst(now, 1600, 6, 0.3 * v * k, 0.002, 0.06, false); tone(now, 'triangle', 140, 90, 0.24 * v * k, 0.003, 0.1); break;
    case 'wood': tone(now, 'triangle', 190, 150, 0.34 * v * k, 0.003, 0.13); tone(now, 'sine', 420, 380, 0.14 * v, 0.003, 0.08); break;
    case 'snow': for (let i = 0; i < 3; i++) burst(now + i * 0.045, 900 + i * 250, 2.5, 0.22 * v, 0.004, 0.045, false); break;
    case 'water': burst(now, 2400, 1.2, 0.5 * v, 0.004, 0.46, false, 380); tone(now, 'sine', 300, 90, 0.2 * v, 0.004, 0.12); break;
    case 'cloth': burst(now, 500, 1.5, 0.2 * v, 0.004, 0.08, true); break;
    case 'head': default: tone(now, 'sine', 150, 95, 0.36 * v, 0.003, 0.16); burst(now, 700, 5, 0.14 * v, 0.002, 0.05, false); break;
  }
}
/** Tiếng đâm (B0 nhẹ / B1 chắc) theo chất thứ bị đâm; đụng trần. */
export function bumpSound(kind, btier, vol) { impactSound(kind === 'actor' ? 'cloth' : kind, btier, (vol || 0.6) * (btier >= 1 ? 1 : 0.7)); }
export function headSound(vol) { impactSound('head', 0, vol || 0.6); }

/** Gió rít khi rơi nhanh. level 0..1 (0 = tắt). */
export function impactWind(level) {
  if (!shared) return;
  const a = ctx();
  if (!a) return;
  if (!windSrc) {
    windSrc = a.createBufferSource(); windSrc.buffer = noise(false); windSrc.loop = true;
    windF = a.createBiquadFilter(); windF.type = 'bandpass'; windF.frequency.value = 600; windF.Q.value = 0.9;
    windGain = a.createGain(); windGain.gain.value = 0;
    windSrc.connect(windF); windF.connect(windGain); windGain.connect(a.destination);
    try { windSrc.start(); } catch (e) { windSrc = null; return; }
  }
  const t = a.currentTime;
  try { windGain.gain.setTargetAtTime(level > 0.01 ? 0.16 * level : 0, t, level > 0.01 ? 0.06 : 0.08); if (level > 0.01) windF.frequency.setTargetAtTime(500 + 900 * level, t, 0.1); } catch (e) { /* âm thanh chưa sẵn sàng */ }
}
function stopWind(now) {
  const src = windSrc, g = windGain;
  windSrc = null; windGain = null; windF = null;
  if (!src || !g || !ac) return;
  try { g.gain.setTargetAtTime(0, ac.currentTime, now ? 0.01 : 0.08); src.stop(ac.currentTime + (now ? 0.05 : 0.4)); } catch (e) { /* đã dừng */ }
}
/** Dỡ: ngắt gió, quên AudioContext (không đóng — của audio.js). */
export function disposeImpactAudio() { stopWind(true); shared = null; ac = null; white = brown = null; }
