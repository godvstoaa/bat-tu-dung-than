// QUANG HỌC — đo bộ não nét mặt trong Node (docs/QUANG-HOC-MANIFEST.md §12.6): node scripts/quanghoc-net.mjs [phút]
import { taoNet, songNet, troi, batDau, netStats, BANG_NET, HAM } from '../src/game/quanghoc/nguoi-net.js';
import { CO } from '../src/game/quanghoc/nguoi-co.js';
import { HO_SO } from '../src/game/quanghoc/nguoi-ho-so.js';

export const mayNgau = (h) => { let s = h >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const TRAIT = { npc_lao: [0.35, 0.8], npc_ba: [0.45, 0.75], master: [0.3, 0.85], npc_quan: [0.4, 0.75], npc_merchant: [0.75, 0.4], npc_hautra: [0.7, 0.45], npc_be: [0.85, 0.2], npc_begai: [0.8, 0.25] };
const NET_SO = Object.fromEntries([...Object.keys(BANG_NET), 'ngap', 'nuot'].map((k, i) => [k, i]));
const goc = () => ({ P: 0.17, A: 0.36, clip: 'idle', noi: false, cau: 0, nhin: false, d: 9, choi: 0, x: 0, z: 0, ho: 0, khep: 0 });

/** Mô phỏng `phut` phút, 60 khung mỗi giây. che: 'noi' nói liên tục (câu dài log-normal), 'mot' một mình, 'nhin' được nhìn. cach: khoảng cách giữa hai người (m) */
export function moPhong({ ids = Object.keys(HO_SO), phut = 10, che = 'noi', cach = 20, hat = 1, suKien = null, luu = false } = {}) {
  const L = ids.map((id, i) => { const [E, calm] = TRAIT[id] || [0.55, 0.55], r = mayNgau(hat * 7919 + i * 104729 + 13), P0 = 0.05 + 0.3 * E - 0.1 * (1 - calm), A0 = 0.2 + 0.4 * E - 0.2 * calm; const b = goc(); b.P = P0; b.A = A0; b.x = i * cach; b.noi = che === 'noi'; if (che === 'nhin') { b.nhin = true; b.d = 3; } return { id, r, S: taoNet(r, { E, calm }, HO_SO[id]), b, P0, A0, cauT: r() * 2, cau: 0, dem: {}, ly: {}, cuoi: 0, cuoiThat: 0, v: luu ? [] : null, phanUng: [], net: [] }; });
  const dt = 1 / 60, n = Math.round(phut * 3600); let ms = 0;
  for (let k = 0; k < n; k++) {
    troi(dt); if (suKien && k === suKien.luc * 60) for (const e of L) { e.b.P += suKien.dP; e.b.A += suKien.dA; e.sk = k; }
    for (const e of L) { const g = 0.5 ** (dt / 40); e.b.P = e.P0 + (e.b.P - e.P0) * g; e.b.A = e.A0 + (e.b.A - e.A0) * g; if (che === 'noi' && (e.cauT -= dt) <= 0) { e.cauT = 1.11 * Math.exp(0.7 * Math.sqrt(-2 * Math.log(Math.max(1e-6, e.r()))) * Math.cos(6.28318 * e.r())) + 0.4; e.b.cau = ++e.cau; } }
    const t0 = performance.now(); for (const e of L) songNet(e.S, dt, e.b); ms += performance.now() - t0;
    for (const e of L) { for (const d of e.S.dot) { const kh = d.on && d.t > 0 ? d : null; if (kh && !d.dem) { d.dem = 1; e.dem[d.ten] = (e.dem[d.ten] || 0) + 1; if (d.ten === 'cuoi') { e.cuoi++; if (d.a[CO.n6T] > 0.05) e.cuoiThat++; } if (e.sk && k - e.sk < 180 && !e.phanUng.length) e.phanUng.push((k - e.sk) / 60, e.S.lyCuoi); } if (!d.on) d.dem = 0; } if (k % 6) continue; if (luu) e.v.push(Float32Array.from(e.S.w)); let m = 0; for (const d of e.S.dot) if (d.on && d.t > 0 && d.t < d.len + d.giu) m |= 1 << NET_SO[d.ten]; e.net.push(m); }
  }
  // hai người cùng một nét trong cùng 0,1 giây; so với mức ngẫu nhiên: cùng hai chuỗi đó nhưng một chuỗi dịch vòng đi ≥ 1/8 độ dài
  const T = L[0].net.length, trungO = (dich) => { let c = 0, d = 0; for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const a = L[i].net, b = L[j].net; for (let k = 0; k < T; k++) { d++; if (a[k] & b[(k + dich) % T]) c++; } } return d ? c / d : 0; }; let nn = 0; const lan = 8; for (let i = 0; i < lan; i++) nn += trungO(Math.floor(T * (0.125 + 0.75 * i / (lan - 1)))) / lan;
  return { L, ms: ms / n, trung: trungO(0), trungNgauNhien: nn, phut };
}
const pt = (x, k = 1) => (x * 100).toFixed(k) + ' %';
if (process.argv[1]?.endsWith('quanghoc-net.mjs')) {
  const phut = +(process.argv[2] || 10); console.log(`mô phỏng ${phut} phút, ${Object.keys(HO_SO).length} người, 60 khung mỗi giây`);
  { const A = moPhong({ phut, che: 'noi' }), cau = A.L.reduce((a, e) => a + e.cau, 0); console.log(`\nĐANG NÓI · ${cau} câu · ${A.ms.toFixed(4)} ms mỗi khung cho ${A.L.length} người · hai người trùng nét ${pt(A.trung)} thời gian (ngẫu nhiên: ${pt(A.trungNgauNhien)})`); console.log('nét            đo được   bảng Nota   lệch'); for (const [t, [p]] of Object.entries(BANG_NET)) { const c = A.L.reduce((a, e) => a + (e.dem[t] || 0), 0) / cau * 100; console.log(t.padEnd(12), c.toFixed(1).padStart(8), p.toFixed(1).padStart(10), pt(c / p - 1, 0).padStart(9)); } const c = A.L.reduce((a, e) => a + e.cuoi, 0), t = A.L.reduce((a, e) => a + e.cuoiThat, 0); console.log('nụ cười có cơ vòng mắt:', pt(t / c)); }
  for (const che of ['mot', 'nhin']) { const A = moPhong({ phut, che, hat: 5 }); console.log(`\n${che === 'mot' ? 'MỘT MÌNH' : 'ĐƯỢC NHÌN Ở 3 m'} · nét mỗi phút mỗi người ${(A.L.reduce((a, e) => a + Object.values(e.dem).reduce((x, y) => x + y, 0), 0) / A.L.length / phut).toFixed(1)} · trùng ${pt(A.trung)} (ngẫu nhiên: ${pt(A.trungNgauNhien)}) · ${JSON.stringify(A.L.reduce((o, e) => { for (const k in e.dem) o[k] = (o[k] || 0) + e.dem[k]; return o; }, {}))}`); }
  { const D = [], im = []; for (let h = 0; h < 12; h++) { const A = moPhong({ phut: 0.25, che: 'mot', hat: 50 + h, suKien: { luc: 6, dP: 0.18, dA: 0.22 } }); for (const e of A.L) if (e.phanUng.length) D.push(e.phanUng[0]); else im.push(e.id); } D.sort((a, b) => a - b); const q = (p) => D[Math.floor(p * (D.length - 1))]; console.log(`\nTIN VUI cùng lúc cho cả nhóm · ${pt(D.length / (D.length + im.length))} người có phản ứng · trễ 10/50/90 %: ${q(0.1).toFixed(2)} / ${q(0.5).toFixed(2)} / ${q(0.9).toFixed(2)} s`); }
  { const A = moPhong({ phut, che: 'nhin', ids: ['npc_be', 'master'], hat: 9 }), f = (e) => Object.entries(e.dem).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${(v / phut).toFixed(1)}`).join(' · '); console.log('\nHAI TÍNH TRÁI NGƯỢC (nét mỗi phút)\n  bé trai :', f(A.L[0]), '\n  Thầy    :', f(A.L[1])); }
  { const A = moPhong({ phut: 3, che: 'noi', ids: ['npc_villager', 'npc_villager'], hat: 3, luu: true }), [a, b] = A.L; let mx = 0, tb = 0; for (let i = 0; i < a.v.length; i++) { let d = 0; for (const [n, mm] of [['n12T', 11.5], ['n1T', 5.2], ['n4T', 4.1], ['n10T', 4.5], ['n15T', 5.4]]) d = Math.max(d, Math.abs(a.v[i][CO[n]] - b.v[i][CO[n]]) * mm); d = Math.max(d, Math.abs(a.v[i][HAM] - b.v[i][HAM]) * 94); mx = Math.max(mx, d); tb += d; } console.log(`\nHAI BẢN SAO cùng mô hình, cùng nói: lệch nhau trung bình ${(tb / a.v.length).toFixed(1)} mm, lớn nhất ${mx.toFixed(1)} mm`);
    const s = a.v.map((v) => v[CO.n12T]), m = s.reduce((x, y) => x + y, 0) / s.length, va = s.reduce((x, y) => x + (y - m) ** 2, 0) / s.length; let ac = 0, luc = 0; for (let l = 40; l < s.length / 3; l++) { let c = 0; for (let i = 0; i + l < s.length; i++) c += (s[i] - m) * (s[i + l] - m); c /= (s.length - l) * va; if (c > ac) { ac = c; luc = l / 10; } } console.log(`tự tương quan của nụ cười (trễ 4 giây trở lên): cao nhất ${ac.toFixed(2)} ở ${luc} s`); }
  console.log('\nbộ đếm:', JSON.stringify(netStats));
}
