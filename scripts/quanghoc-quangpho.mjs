// QUANG HỌC › vì sao trời ngả xanh lục, và ma trận sửa nó — chạy: node scripts/quanghoc-quangpho.mjs
// Mô hình trời (atmos.js / sky.js) tính bức xạ ở BA bước sóng 680 / 550 / 440 nm rồi dùng thẳng làm đỏ–lục–lam. Mắt người và màn hình
// không nhìn ba vạch phổ mà nhìn cả dải: phải nhân phổ với đáp ứng màu CIE 1931 rồi đổi sang sRGB. Bài này dựng lời giải chuẩn bằng 48 bước
// sóng (360–830 nm, cùng mô hình), so với ba vạch, rồi khớp ma trận 3×3 đổi ba vạch → sRGB (tính một lần lúc nướng LUT, không tốn khung hình).
// Hằng số phổ: Bruneton 2017 (bức xạ mặt trời ASTM, tiết diện ozone), hàm màu CIE theo bản xấp xỉ của Wyman 2013.
const SOLAR = [1.11776, 1.14259, 1.01249, 1.14716, 1.72765, 1.73054, 1.6887, 1.61253, 1.91198, 2.03474, 2.02042, 2.02212, 1.93377, 1.95809, 1.91686, 1.8298, 1.8685, 1.8931, 1.85149, 1.8504, 1.8341, 1.8345, 1.8147, 1.78158, 1.7533, 1.6965, 1.68194, 1.64654, 1.6048, 1.52143, 1.55622, 1.5113, 1.474, 1.4482, 1.41018, 1.36775, 1.34188, 1.31429, 1.28303, 1.26758, 1.2367, 1.2082, 1.18737, 1.14683, 1.12362, 1.1058, 1.07124, 1.04992];
const OZONE = [1.18e-27, 2.182e-28, 2.818e-28, 6.636e-28, 1.527e-27, 2.763e-27, 5.52e-27, 8.451e-27, 1.582e-26, 2.316e-26, 3.669e-26, 4.924e-26, 7.752e-26, 9.016e-26, 1.48e-25, 1.602e-25, 2.139e-25, 2.755e-25, 3.091e-25, 3.5e-25, 4.266e-25, 4.672e-25, 4.398e-25, 4.701e-25, 5.019e-25, 4.305e-25, 3.74e-25, 3.215e-25, 2.662e-25, 2.238e-25, 1.852e-25, 1.473e-25, 1.209e-25, 9.423e-26, 7.455e-26, 6.566e-26, 5.105e-26, 4.15e-26, 4.228e-26, 3.237e-26, 2.451e-26, 2.801e-26, 2.534e-26, 1.624e-26, 1.465e-26, 2.078e-26, 1.383e-26, 7.105e-27];
const LAM = SOLAR.map((_, i) => 360 + i * 10), N = LAM.length;
const gs = (x, m, a, b) => { const t = (x - m) / (x < m ? a : b); return Math.exp(-0.5 * t * t); };
const cie = (l) => [1.056 * gs(l, 599.8, 37.9, 31.0) + 0.362 * gs(l, 442.0, 16.0, 26.7) - 0.065 * gs(l, 501.1, 20.4, 26.2), 0.821 * gs(l, 568.8, 46.9, 40.5) + 0.286 * gs(l, 530.9, 16.3, 31.1), 1.217 * gs(l, 437.0, 11.8, 36.0) + 0.681 * gs(l, 459.0, 26.0, 13.8)];
const X2S = [[3.2406, -1.5372, -0.4986], [-0.9689, 1.8758, 0.0415], [0.0557, -0.2040, 1.0570]];
const BAR = LAM.map((l) => { const c = cie(l); return X2S.map((m) => m[0] * c[0] + m[1] * c[1] + m[2] * c[2]); });
const srgb = (sp) => { const o = [0, 0, 0]; for (let i = 0; i < N; i++) for (let c = 0; c < 3; c++) o[c] += BAR[i][c] * sp[i] * SOLAR[i]; return o; };

// mỗi bộ ba bước sóng là một bản riêng của atmos.js (bảng tra nằm trong mô-đun nên phải nạp bản mới)
const mods = [];
for (let k = 0; k < N; k += 3) {
  const m = await import(`../src/game/quanghoc/atmos.js?pho=${k}`);
  for (let c = 0; c < 3; c++) { const l = LAM[k + c]; m.ATM.bR[c] = 1.24062e-3 * Math.pow(l / 1000, -4); m.ATM.bO[c] = OZONE[k + c] * (300 * 2.687e20 / 15000) * 1000; }
  m.ATM.phoTho = true; mods.push(m);
}
const base = await import('../src/game/quanghoc/atmos.js?pho=goc'); base.ATM.phoTho = true;
const raw = base.skyRadianceTho || base.skyRadiance, rawT = base.transmittanceTho || base.transmittance;
const spec = (f) => { const o = new Float64Array(N); mods.forEach((m, k) => { const v = f(m); for (let c = 0; c < 3; c++) o[k * 3 + c] = v[c]; }); return o; };

const luma = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
const enc = (x) => x <= 0.0031308 ? 12.92 * x : 1.055 * Math.pow(Math.max(0, x), 1 / 2.4) - 0.055;
const show = (c, y = 0.62) => { const k = y / luma(c); return c.map((v) => Math.round(255 * Math.min(1, enc(v * k)))).join(' '); };
const uv = (c) => { const X = 0.4124 * c[0] + 0.3576 * c[1] + 0.1805 * c[2], Y = luma(c), Z = 0.0193 * c[0] + 0.1192 * c[1] + 0.9505 * c[2], d = X + 15 * Y + 3 * Z; return [4 * X / d, 9 * Y / d]; };
const duv = (a, b) => { const p = uv(a), q = uv(b); return Math.hypot(p[0] - q[0], p[1] - q[1]); };

const SKY = [], SUN = [];
for (const deg of [2, 6, 12, 20, 30, 42, 55, 70, 85]) {
  const e = deg * Math.PI / 180, s = [Math.cos(e), Math.sin(e), 0];
  for (const y of [0.018, 0.05, 0.10, 0.2, 0.35, 0.55, 0.8, 0.98]) for (const az of [15, 60, 110, 170]) {
    const a = az * Math.PI / 180, r = Math.sqrt(1 - y * y), d = [Math.cos(a) * r, y, Math.sin(a) * r];
    SKY.push({ deg, y, az, tho: raw(d, s, [0, 0, 0], 24).slice(), chuan: srgb(spec((m) => (m.skyRadianceTho || m.skyRadiance)(d, s, [0, 0, 0], 24).slice())) });
  }
}
for (const deg of [1, 2, 4, 7, 12, 20, 30, 45, 60, 90]) { const mu = Math.sin(deg * Math.PI / 180); SUN.push({ deg, tho: rawT(0.05, mu, [0, 0, 0]).slice(), chuan: srgb(spec((m) => (m.transmittanceTho || m.transmittance)(0.05, mu, [0, 0, 0]).slice())) }); }

// bình phương tối thiểu có trọng số 1/độ sáng (giờ tối và giờ trưa nặng như nhau)
function khop(D) {
  const out = [];
  for (let c = 0; c < 3; c++) {
    const A = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], b = [0, 0, 0];
    for (const p of D) { const w = 1 / luma(p.chuan) ** 2; for (let i = 0; i < 3; i++) { b[i] += w * p.tho[i] * p.chuan[c]; for (let j = 0; j < 3; j++) A[i][j] += w * p.tho[i] * p.tho[j]; } }
    const M = A.map((r, i) => [...r, b[i]]);
    for (let i = 0; i < 3; i++) { let q = i; for (let r = i + 1; r < 3; r++) if (Math.abs(M[r][i]) > Math.abs(M[q][i])) q = r; [M[i], M[q]] = [M[q], M[i]]; for (let r = 0; r < 3; r++) if (r !== i) { const f = M[r][i] / M[i][i]; for (let k = i; k < 4; k++) M[r][k] -= f * M[i][k]; } }
    out.push([0, 1, 2].map((i) => M[i][3] / M[i][i]));
  }
  return out;
}
const cheo = (D) => [0, 1, 2].map((c) => { let a = 0, b = 0; for (const p of D) { const w = 1 / luma(p.chuan) ** 2; a += w * p.tho[c] * p.chuan[c]; b += w * p.tho[c] ** 2; } return a / b; });
const mul = (M, v) => M.map((r) => r[0] * v[0] + r[1] * v[1] + r[2] * v[2]);
const sai = (D, f) => { const e = D.map((p) => duv(f(p.tho), p.chuan)).sort((a, b) => a - b); return `lệch màu Δu'v' trung vị ${e[e.length >> 1].toFixed(4)} · p95 ${e[Math.floor(e.length * 0.95)].toFixed(4)} · lớn nhất ${e.at(-1).toFixed(4)}`; };

let kChung = 0; // một hệ số chung cho hai ma trận: giữ đúng tỉ lệ nắng / trời
const bruneton = (pw) => { const o = [0, 0, 0], at = [680, 550, 440]; for (let i = 0; i < N; i++) for (let c = 0; c < 3; c++) o[c] += BAR[i][c] * SOLAR[i] * Math.pow(LAM[i] / at[c], pw); return o; };
for (const [ten, D, pw] of [['NẮNG', SUN, 0], ['TRỜI', SKY, -3]]) {
  const M = khop(D), d = cheo(D), B = bruneton(pw); kChung ||= 1 / M.map((r) => r[0] + r[1] + r[2])[1]; const kM = kChung;
  console.log(`\n== ${ten} (${D.length} mẫu)`);
  console.log(`  ba vạch thô      : ${sai(D, (v) => v)}`);
  console.log(`  chéo Bruneton    : ${sai(D, (v) => v.map((x, i) => x * B[i]))}   [${B.map((v) => (v / B[1]).toFixed(3))}]`);
  console.log(`  chéo khớp        : ${sai(D, (v) => v.map((x, i) => x * d[i]))}   [${d.map((v) => (v / d[1]).toFixed(3))}]`);
  console.log(`  ma trận 3×3 khớp : ${sai(D, (v) => mul(M, v))}`);
  console.log('  ma trận (chuẩn hoá: nắng trắng → lục = 1):', JSON.stringify(M.map((r) => r.map((v) => +(v * kM).toFixed(4)))));
  for (const p of D.filter((q) => ten === 'NẮNG' || (q.az === 110 && [0.018, 0.05, 0.2, 0.98].includes(q.y) && [6, 30, 55].includes(q.deg)))) console.log(`  nắng ${String(p.deg).padStart(2)}° ${p.y != null ? `nhìn y=${p.y}` : ''}`.padEnd(26), 'thô', show(p.tho).padEnd(13), 'chuẩn', show(p.chuan).padEnd(13), 'ma trận', show(mul(M, p.tho)));
}
