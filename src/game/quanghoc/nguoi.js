// ============================================================================
//  QUANG HỌC › NGƯỜI: thay đầu của mọi nhân vật bằng đầu dựng bằng mã (docs/QUANG-HOC-MANIFEST.md §11)
//  characters.js gọi ganNguoi(ch) một lần cho mỗi nhân vật (2 dòng). Từ đó mỗi khung:
//    · đầu cao mấy điểm ảnh → chọn bậc chi tiết (26k · 8k · 2,9k · 0,9k tam giác); quá nhỏ thì trả lại đầu gốc, không tốn lệnh vẽ
//    · bộ xương đầu lấy từ xương Head / neck / ngực (cha của neck; ở bộ xương Meshy là «Spine», còn «Spine02» lại là đốt sát hông) của nhân vật ĐÚNG LÚC vẽ (không trễ khung nào so với thân)
//    · mắt: chuỗi điểm nhìn rời rạc, giữ log-normal, hai mắt tụ về cùng một điểm, mí theo mắt, nháy không đều, nháy kèm cú chuyển mắt lớn
//    · nét mặt: bộ não riêng từng người (nguoi-net.js) ra trọng số cơ mặt, trường cơ (nguoi-co.js) dời da, tóc, râu ngay trong phần đỉnh
//  Mỗi người một bộ số ngẫu nhiên riêng. Tắt: ?qhoff=nguoi. Đếm: qh.report().nguoi
// ============================================================================
import * as THREE from 'three';
import { warmObject } from '../assets.js';
import { XUONG } from './nguoi-dau.js';
import { CO, miCo } from './nguoi-co.js';
import { taoNet, songNet, troi, netStats, HAM, NHAM } from './nguoi-net.js';
import { HO_SO, soDau } from './nguoi-ho-so.js';
import { NHAN } from './nguoi-nhan.js';
import { vatLieuDau, sinhVanDa, chuanBiVanDa } from './nguoi-da.js';
import { vatLieuToc, sinhSoi, chuanBiSoi } from './nguoi-soi.js';
import { catDau, banCat, gocCua, khongDoCai, catStats, ganVai, coVai, boKhuon } from './nguoi-cat.js';
import { vaMauXa, xaStats } from './nguoi-xa.js';
import { docDo, choNgoi, boBui, RAU_SAN } from './nguoi-do.js';
import { suaPhapNguoi, phapStats } from './nguoi-min.js';
import { taoNep, nepStats } from './nguoi-nep.js';
import { ganDang, dangStats } from './nguoi-dang.js';
import { xuongNua } from './xuong.js';
import { isInstalled, tinhVai, oVai } from './chunks.js';

const cho = new Set(); let H = null; // nhân vật chờ gắn · bộ điều khiển (index.js tạo)
/** characters.js gọi ngay trước `return ch`. Không đủ điều kiện thì không làm gì: nhân vật giữ nguyên đầu gốc. */
export function ganNguoi(ch, { tint = null, player = false } = {}) {
  if (!ch?.obj || !isInstalled()) return; if (!NHAN[ch.id] || !HO_SO[ch.id]) { H?.ham(ch.obj); return; } // ?qh=off, iPhone: không đụng gì tới nhân vật (24/12: từng đọc ảnh của năm mô hình vô ích)
  vaMauXa(ch); // lưới xa rách ảnh: làm cho cả máy không dùng đầu mới
  suaPhapNguoi(ch.obj); // pháp tuyến hỏng của tám mô hình đời đầu (nguoi-min.js); lưới gần nạp sau thì catDau sửa, máy không dùng đầu mới thì soatPhap
  ch.obj.userData.qhNguoi = { tint, player };
  if (H) { H.gan(ch); H.ham(ch.obj); } else { cho.add(ch); const d = ch.dispose; ch.dispose = () => { cho.delete(ch); ch.dispose = d; d?.call(ch); }; }
}
let luot = 0;
/** Máy không dùng đầu mới (iPhone): mỗi khung soát một người, lưới gần của họ nạp muộn hơn lúc tạo */
export function soatPhap() { if (!cho.size) return; let k = luot++ % cho.size; for (const ch of cho) if (k-- === 0) { suaPhapNguoi(ch.obj); return; } }
export const nguoiStats = { phap: phapStats, chungMa: 0, dangKy: 0, hien: [0, 0, 0, 0], dauCu: 0, rig: 0, bacCo: 0, tho: 0, thoMs: 0, thoMax: 0, thoLoi: 0, nhay: 0, liec: 0, noi: 0, tieng: 0, loi: 0, veNghi: 0, doiBac: 0, tris: 0, hangCho: 0, sanSang: 0, choThan: 0, choGoc: 0, do: { mu: 0, bui: 0, rau: 0, thieu: 0 }, cat: catStats, xa: xaStats, net: netStats, nep: nepStats, dang: dangStats };

const { abs, min, max, exp, log, sqrt, atan2, hypot, PI, cos, sin } = Math, kep = (x, a = 0, b = 1) => min(b, max(a, x)), mem = (a, b, x) => { x = kep((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const mayNgau = (h) => { let s = (h ^ 0x9e3779b9) >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const chuan0 = (r) => sqrt(-2 * log(max(1e-6, r()))) * cos(2 * PI * r()), logn = (r, m, s) => m * exp(s * chuan0(r));
const bam = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
const CAO_DAU = 0.235; // mét, đỉnh tóc → cằm: để đổi ra điểm ảnh

/** Bộ xương đầu: 18 ma trận (14 xương, 4 chỗ chở số) trong hệ của nhân vật (không phải thế giới: toạ độ xa gốc vài km thì số thực 32 bit làm mặt rung) */
class BoDau extends THREE.Skeleton {
  constructor(tinh) { const b = XUONG.map(() => new THREE.Bone()); super(b, b.map(() => new THREE.Matrix4())); this.tinh = tinh; }
  update() { this.tinh(this.boneMatrices); if (this.boneTexture) this.boneTexture.needsUpdate = true; }
}
const X = Object.fromEntries(XUONG.map((n, i) => [n, i])), _a = new THREE.Matrix4(), _r = new THREE.Matrix4(), _h = new THREE.Matrix4(), _l = new THREE.Matrix4(), _e = new THREE.Euler();
const _x = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3(), _p = new THREE.Vector3(), _w = new THREE.Vector3(), _q = new THREE.Vector3();
/** quay quanh điểm (mm): T(p)·R·T(−p), ghi vào _l */
const quayQuanh = (rx, ry, px, py, pz) => {
  _l.makeRotationFromEuler(_e.set(rx, ry, 0, 'YXZ')); const e = _l.elements; px /= 1000; py /= 1000; pz /= 1000;
  e[12] = px - (e[0] * px + e[4] * py + e[8] * pz); e[13] = py - (e[1] * px + e[5] * py + e[9] * pz); e[14] = pz - (e[2] * px + e[6] * py + e[10] * pz); return _l;
};

const luoiTu = (g, toc) => {
  const G = new THREE.BufferGeometry(), B = (n, a, k, nm = false) => G.setAttribute(n, new THREE.BufferAttribute(a, k, nm));
  B('position', g.pos, 3); B('normal', g.nor, 4, true);
  if (toc) { B('uv', g.uv, 2); B('aT', g.tan, 4, true); B('aH', g.h, 4, true); } else { B('uv', g.uv, 2, true); B('aPt', g.pt, 4, true); B('aA', g.A, 4, true); B('aC', g.C, 4, true); }
  G.setAttribute('skinIndex', xuongNua(g.SI)); B('skinWeight', g.SW, 4, true); G.setIndex(new THREE.BufferAttribute(g.ix, 1)); G.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, -0.05), 0.6); return G;
};

/** Tham số khuôn từ bộ mặt theo lá số (facegen): chỉ dùng cho người chơi, người khác lệch nhẹ ngay trong shader */
const qTheoMat = (q0, m) => {
  const q = { ...q0 }, c = (k, v) => { q[k] = (q[k] || 0) + v; }, g = (k) => m[`mq_${k}`] || 0;
  c('dai', 0.8 * g('face_long')); c('ham', 0.8 * g('jaw_wide') - 0.35 * g('chin_taper')); c('cam', 0.35 * g('chin_taper') - 0.25 * g('chin_round')); c('rong', -0.3 * g('chin_taper') + 0.25 * g('cheek_full')); c('goMa', 0.8 * g('cheek_high'));
  c('beo', 0.35 * g('cheek_full') + 0.12 * g('chin_round')); c('may', 0.8 * g('brow_bone')); c('matTo', 0.7 * g('eye_wide') - 0.6 * g('eye_narrow')); c('matXech', 0.3 * g('eye_narrow')); c('songMui', 0.8 * g('nose_bridge')); c('muiTo', 0.7 * g('nose_round')); c('moiDay', 0.7 * g('lip_full')); return q;
};
const heSoDa = (x) => { const t = kep(x * 5 + 0.5), k = 1 + x * 0.45, m = (a, b) => (a + (b - a) * t) / ((a + b) / 2) * k; return [m(0.92, 1.06), m(0.88, 0.98), m(0.85, 0.90)]; };

/** index.js tạo một lần. tier: 1 thấp / điện thoại · 2 vừa · 3 cao; a2c: có MSAA */
export function taoNguoi({ renderer, scene, camera, tier = 3, a2c = true, bong = true, coNep = true, coDang = true, san = () => true, thayDuoc = () => false, hoan = false }) {
  const NGUONG = [[190, 62, 27, 12], [260, 84, 34, 14], [1e9, 110, 40, 17]][3 - tier], TOI_DA = [3, 2, 0][3 - tier], DAY = NGUONG[3] * 0.62; let heSo = 1, toiDa = TOI_DA; // điểm ảnh chiều cao đầu để dùng từng bậc · số đầu bậc cao nhất cùng lúc
  let vl = null, tho = null, thoHong = false, dangLam = null, dem = 0, sanSang = false, dangNong = false; const rig = new Map(), nguoi = new Set(), hang = new Map(), dauChung = new Map(), st = nguoiStats, nep = coNep ? taoNep({ tier }) : null, theoGoc = new WeakMap(), dang = coDang ? (g) => ganDang(g, nep?.nho) : () => {};
  chuanBiVanDa(); chuanBiSoi();
  const vatLieu = () => vl || (vl = { dau: vatLieuDau(sinhVanDa(renderer), { a2c }), toc: vatLieuToc(sinhSoi(renderer), { a2c }) });

  // ----- xưởng: một việc một lúc, đầu to nhất trên màn hình làm trước
  let gioNghi = 0; // hết hàng 5 giây thì cho thợ nghỉ (giữ khuôn sáu nửa mặt + vùng nhớ riêng); có người mới thì giao() mở lại, lúc đợi vẫn hiện đầu cũ
  function nhan(o) {
    dangLam = null; clearTimeout(gioNghi); gioNghi = setTimeout(() => { if (tho && !dangLam && !hang.size) { tho.terminate(); tho = null; st.thoNghi = (st.thoNghi || 0) + 1; } }, 5000); const R = rig.get(o.khoa); if (!R) return;
    if (o.loi) { st.thoLoi++; R.hong = true; console.warn('[quanghoc] dựng đầu lỗi:', o.khoa, o.bac, o.loi); return; }
    R.M = o.M; R.q = o.q; if (o.vo) R.vo = o.vo; if (o.so && !(R.soBac < o.bac)) { R.so = o.so; R.soBac = o.bac; }
    const kd = `${R.goc}#${o.bac}`; if (!dauChung.has(kd)) dauChung.set(kd, luoiTu(o.dau, false)); // người đội mũ, người có râu gắn thêm: chỉ mái tóc khác, lưới mặt dùng chung
    const L = { dau: dauChung.get(kd), toc: o.toc ? luoiTu(o.toc, true) : null }; L.tris = (o.dau.ix.length + (o.toc ? o.toc.ix.length : 0)) / 3; R.bac[o.bac] = L; st.bacCo++; st.tho++; st.thoMs += o.ms; st.thoMax = max(st.thoMax, o.ms); if (!sanSang) khoiDong(L);
  }
  async function khoiDong(L) { // hai chương trình da, tóc: biên dịch xong mới hiện (không khựng)
    if (dangNong) return; dangNong = true; const g = new THREE.Group(), v = vatLieu(), sk = new BoDau((o) => { for (let i = 0; i < XUONG.length; i++) _a.identity().toArray(o, i * 16); });
    for (const [geo, m] of L.toc ? [[L.dau, v.dau], [L.toc, v.toc]] : [[L.dau, v.dau]]) { const me = new THREE.SkinnedMesh(geo, m); me.bindMode = 'detached'; me.bind(sk, new THREE.Matrix4()); me.castShadow = bong; me.receiveShadow = true; g.add(me); }
    try { await warmObject(g); } catch (e) { console.warn('[quanghoc] hâm nóng đầu:', e?.message); } sk.dispose(); if (L.toc) { sanSang = true; st.sanSang = 1; } else dangNong = false;
  }
  /** Đầu màn nạp (render3d.js › ready): da và tóc là hai chương trình nặng nhất cả game (3,7 s) → gửi biên dịch bằng lưới mồi, không đợi cái đầu đầu tiên dựng xong */
  function hamNong() { if (dangNong || sanSang) return; const f = (n) => new Float32Array(n), u = (n) => new Uint16Array(n), b = (n) => new Int8Array(n), c = (n) => new Uint8Array(n), g = () => ({ pos: f(9), nor: b(12), uv: f(6), SI: u(12), SW: c(12), ix: u(3) }); khoiDong({ dau: luoiTu({ ...g(), uv: u(6), pt: c(12), A: c(12), C: c(12) }, false), toc: luoiTu({ ...g(), tan: b(12), h: c(12) }, true) }); }
  const yeuCau = (R, bac) => ({ khoa: R.khoa, q: R.q0, khoi: R.hs.khoi || null, kieu: R.id, hat: R.hat, bac, ep: R.B.ep, coAo: R.B.det?.k === 3 ? { thang: 1 } /* ngực dệt mới: cổ chạy thẳng xuống, chui vào ngực; không uốn theo da cũ đã bỏ */ : R.B.co ? { co: R.B.co, rc: R.B.rc, wc: R.B.wc, nguc: R.B.nguc, giu: R.B.giu, xoe: R.B.xoe } : null, cu: R.B.cu || null, bim: R.B.bim || null, vo: !!R.B.boc && !R.vo, rau: R.D?.rau || '', mu: R.D?.mu || null });
  function giao() {
    if (dangLam || !hang.size) return; let b = null; for (const v of hang.values()) if (!b || v.px > b.px) b = v; hang.delete(b.k); if (b.R.bac[b.bac] || b.R.hong) return; dangLam = b;
    if (!tho && !thoHong) try {
      tho = new Worker(new URL('./nguoi-tho.js', import.meta.url), { type: 'module' }); tho.onmessage = (e) => nhan(e.data);
      tho.onerror = (e) => { console.warn('[quanghoc] Worker dựng đầu không chạy, làm ở luồng chính:', e?.message); thoHong = true; tho?.terminate(); tho = null; if (dangLam) { hang.set(dangLam.k, dangLam); dangLam = null; } };
    } catch (e) { thoHong = true; }
    if (tho) tho.postMessage(yeuCau(b.R, b.bac)); else import('./nguoi-tho.js').then((m) => nhan(m.lam(yeuCau(b.R, b.bac)))).catch((e) => nhan({ khoa: b.R.khoa, bac: b.bac, loi: String(e) }));
  }
  const xin = (R, bac, px) => { if (R.bac[bac] || R.hong || (dangLam && dangLam.R === R && dangLam.bac === bac)) return; const k = `${R.khoa}#${bac}`, v = hang.get(k); if (v) v.px = max(v.px, px); else hang.set(k, { k, R, bac, px }); };

  function layRig(id, matNguoi, D = null) { // D: món đeo làm đổi mái tóc { rau, mu } (nguoi-do.js)
    const goc = matNguoi ? `${id}|${Object.values(matNguoi).map((v) => Math.round((v || 0) * 20)).join('.')}` : id, khoa = D ? `${goc}+${D.rau}+${D.mu ? `${D.mu.y}.${D.mu.nga}` : ''}` : goc; let R = rig.get(khoa); if (R) return R;
    const hs = D?.rau ? { ...HO_SO[id], rau: 0.8 } : HO_SO[id], B = NHAN[id]; R = { khoa, goc, D, soBac: 9, id, hs, B, q0: matNguoi ? qTheoMat(hs.q, matNguoi) : hs.q, hat: 1 + (bam(id) % 97) / 97, bac: [null, null, null, null], M: null, q: null, vo: null, so: null, F: new THREE.Matrix4().fromArray(B.F), hong: false }; rig.set(khoa, R); st.rig = rig.size; return R;
  }

  // ----- gắn một nhân vật
  function gan(ch) {
    const w = ch.obj.userData.qhNguoi || {}, mat = ch.face?.() || null, id = ch.id, R = layRig(id, w.player && mat ? mat.morphs : null), r = mayNgau(bam(`${id}:${dem++}`) ^ (w.player ? 77 : 0)), hd = ch.bone('Head'), nk = ch.bone('neck'), sp = (ch.bone('neck')?.parent?.isBone ? ch.bone('neck').parent : null) || ch.bone('Spine01'); if (!hd || !nk || !sp) return;
    let sk = null; ch.obj.traverse((o) => { if (!sk && o.isSkinnedMesh) sk = o.skeleton; }); if (!sk) return; const inv = (b) => sk.boneInverses[sk.bones.findIndex((x) => x.name === b.name)]; if (!inv(hd) || !inv(nk) || !inv(sp)) return;
    const goc = inv(hd).clone().invert().multiply(R.F), hs = R.hs, x = kep(Number.isFinite(mat?.skinShift) ? mat.skinShift : Number.isFinite(w.tint?.skinShift) ? w.tint.skinShift : 0, -0.1, 0.1), ks = heSoDa(x), sang = w.player ? 1 : 1 + (r() - 0.5) * 0.07;
    const N = {
      ch, R, r, hd, nk, sp, nhuom: !!w.tint?.primary, vaiAt: 0, Fc: inv(nk).clone().multiply(goc), Fn: inv(sp).clone().multiply(goc), khung: goc, luoi: [], luoiAt: 0, me: null, sk: null, bac: -1, px: 0, d: 9, cu: true, dau: null, player: !!w.player, da: hs.da.map((v, i) => v * ks[i] * sang), so: null, so2: null, hat: 1 + r() * 9,
      nan: w.player ? [0, 0, 0, 0] : [(r() - 0.5) * 0.7, (r() - 0.5) * 0.8, (r() - 0.5) * 0.7, (r() - 0.5) * 0.8], // lệch dáng mặt: dài, rộng, trán, hàm
      mat: { gx: 0, gy: 0, tx: 0, ty: 0, den: 0.03, giu: 0, vai: 1, rung: 0, rx: 0, ry: 0, tu: 0.4, tu2: 0.4, x0: 0, y0: 0, P: new THREE.Vector3(), ai: null, theo: 0 }, nham: 0, xep: (hs.xep ?? (hs.q.be ? 0.02 : hs.q.nu > 0.5 ? 0.035 : 0.07)) + r() * 0.045, nhay: { t: -1, sau: 0.4 + r() * 3, dai: 1 }, nhip: 2.6 + r() * 2.4, net: taoNet(r, ch.mood?.(), hs), co: new Float32Array(32), ham: 0, be: 0, moNen: hs.mo || 0,
      mieng: { clip: false, ten: '', cau: 0, ho: 0, khep: 0, con: 0, xem: r() * 0.3, nghi: 0, tieng: 0, daNoi: false, t: 9, dai: 0.2, dong: 0, a: 0, be: 0, nhip: 0.185 + r() * 0.05 + (hs.q.tuoi || 0) * 0.04, to: 0.75 + r() * 0.5 },
    };
    nguoi.add(N); st.dangKy = nguoi.size; theoGoc.set(ch.obj, N); if (nep || coDang) { timLuoi(N); for (const m of N.luoi) { nep?.vao(id, m, true); dang(m.geometry); } } /* lúc này chỉ mới có lưới xa */ const d0 = ch.dispose; ch.dispose = () => { thao(N); ch.dispose = d0; d0?.call(ch); };
    if (N.player) setTimeout(() => { if (!nguoi.has(N)) return; xin(N.R, 2, 1e6); giao(); }); // người chơi luôn đứng ngay trước máy quay: dựng đầu từ bây giờ, đừng đợi khung hình đầu tiên (đo 24/12: sớm hơn 10 giây)
    const sf = ch.setFace; if (sf && N.player) ch.setFace = (p) => { const v = sf(p); if (p?.morphs) { N.R = layRig(id, p.morphs); N.so = null; N.bac = -1; } return v; };
  }
  function thao(N) { if (!nguoi.delete(N)) return; veDauCu(N); if (N.me) { for (const m of N.me) N.ch.obj.remove(m); N.sk?.dispose(); } st.dangKy = nguoi.size; }

  /** Đồ đội, trâm, râu của NPC gắn muộn hơn thân: có mũ hay râu thì cần bản đầu có mái tóc hợp với món đó. Đang hiện đầu mới thì đợi bản ấy dựng xong mới thay (không để đầu cũ ló ra giữa chừng). */
  function soatDo(N) {
    const g = docDo(N.ch.obj); if (!g || g.n === N.do?.n) return; if (N.do) boDo(N); N.do = g; const D = { rau: g.rau && !RAU_SAN.has(N.R.id) ? g.rau : '', mu: g.doi && !g.doi.bui ? { y: g.doi.y, nga: g.doi.nga, dai: g.doi.dai || 0 } : null };
    if (D.rau || D.mu) { const R = layRig(N.R.id, null, D); R.vo ||= N.R.vo; if (N.cu) N.R = R; else N.Rsau = R; } if (!N.cu) deoDo(N);
  }
  /** Đầu mới đang hiện: đưa chỗ ngồi đo trên chính đầu này cho npc-gear3d.js (userData.qhMoc: khung quay của xương Head, mét thế giới), giấu râu khối, bỏ búi khối */
  const _Q = new THREE.Quaternion(), _v = new THREE.Vector3(), dv = (v) => v.clone().applyQuaternion(_Q);
  function deoDo(N) {
    const g = N.do; if (!g) return; if (g.mRau) { g.mRau.visible = false; if (!g.dem) st.do.rau++; } const C = g.doi && N.R.so && !N.Rsau ? choNgoi(g.doi, N.R.so) : null; if (g.doi && !C) { if (g.doi.bui && N.R.so && !N.Rsau) g.mMu.visible = false; /* người đội quan sẵn, không có búi để cài: giấu trâm thừa */ else st.do.thieu++; return; } if (!g.dem && g.doi) st.do[g.doi.bui ? 'bui' : 'mu']++; g.dem = 1; if (!C) return;
    if (g.doi.bui) { g.goc ||= g.mMu.geometry; g.mMu.geometry = boBui(g.goc); }
    khungDau(N); _l.multiplyMatrices(N.ch.obj.matrixWorld, N.dau); N.hd.matrixWorld.decompose(_v, _Q, _w); _Q.invert(); const E = _l.elements, s = hypot(E[4], E[5], E[6]), tu = (v) => v.clone().applyMatrix4(_l).sub(_v).applyQuaternion(_Q), huong = (v) => dv(v.clone().transformDirection(_l)), P = N.R.so.vien?.pts, tam = tu(new THREE.Vector3(0, 0, -0.076)), len = huong(C.len);
    N.ch.obj.userData.qhMoc = { qh: 1, upL: len, fwdL: huong(C.truoc), crownL: tu(C.goc), centreL: tam, mouthL: tu(new THREE.Vector3(0, -0.058, 0.02)), headW: 0.172, browU: 0.03, bandU: (g.doi.dai || 0) / 1000 * s, knotTopU: 0.2, band: { rx: 0.09, front: 0.09, back: 0.09, pts: P && P.map((v) => v / 1000 * s) }, mu: { goc: tu(C.goc), co: C.co.clone().multiplyScalar(s) } };
  }
  function boDo(N) { const g = N.do; if (!g) return; if (g.mRau) g.mRau.visible = true; if (g.goc) g.mMu.geometry = g.goc; if (g.mMu) g.mMu.visible = true; N.ch.obj.userData.qhMoc = null; }

  /** Về đầu cũ = trả lưới thân gốc (còn khuôn hình mặt cũ, tức một chương trình khác). Chương trình đó chưa sẵn thì giữ nguyên đầu mới thêm vài khung. */
  const traGocDuoc = (N) => { let ok = true; for (const m of N.luoi) { const g = m.visible && gocCua(m.geometry); if (g && !san(m, g)) ok = false; } if (!ok) st.choGoc++; return ok; };
  const veDauCu = (N) => { boDo(N); if (N.me) for (const m of N.me) m.visible = false; for (const m of N.luoi) { const g = gocCua(m.geometry); if (g) m.geometry = g; } N.cu = true; N.bac = -1; };
  /** Lưới thân hiện có của nhân vật (lưới gần nạp muộn hơn lưới xa) */
  const timLuoi = (N) => { N.luoi.length = 0; N.ch.obj.traverse((o) => { if (o.isSkinnedMesh && !o.userData.qhDau && o.geometry.index && o.skeleton.bones.length > 12) { N.luoi.push(o); boKhuon(o); chungMa(o); } }); };
  /** Hai loại rig mí của đầu cũ (hq-char-v2, -e3) chỉ khác đoạn vẽ mí, mà đoạn đó đã bỏ (chunks.js › MI_CU) → một khoá chương trình */
  const KHOA = () => 'hq-char-v2', chungMa = (o) => { for (const v of [].concat(o.material)) if (v.customProgramCacheKey !== KHOA && v.customProgramCacheKey?.() === 'hq-char-v2-e3') { v.customProgramCacheKey = KHOA; st.chungMa = (st.chungMa || 0) + 1; } };
  /** Trục thân (mm, khung đầu, từ cổ xuống hông) và các xương thân của một lưới: cho lớp lót áo */
  const thanCua = (N, m) => { const S = m.skeleton, v = new THREE.Matrix4().copy(N.khung).invert(), truc = [], xuong = new Set(); let co = -1, nguc = -1, cao = -1e9; S.bones.forEach((b, i) => { if (!/^(hips|spine|neck)/i.test(b.name)) return; xuong.add(i); const E = _l.copy(S.boneInverses[i]).invert().premultiply(v).elements; truc.push([E[13] * 1000, E[14] * 1000]); if (/^neck/i.test(b.name)) co = i; else if (E[13] > cao) { cao = E[13]; nguc = i; } }); truc.sort((a, b) => b[0] - a[0]); return { truc, xuong, co: [[nguc, co < 0 ? 1 : 0.72], [co, 0.28]].filter(([i]) => i >= 0) }; }; // co: cổ áo bám xương ngực, theo cổ một phần
  const daNhuom = new WeakMap(); // lưới → vật liệu đã nhuộm
  const mauTay = (N, m) => { // tay, ngực cũ theo màu da mặt mới (surface.js đọc qhDa)
    daNhuom.set(m, m.material); st.nhuom = (st.nhuom || 0) + 1; nep?.vao(N.R.id, m);
    for (const v of [].concat(m.material)) { oVai(v).value[2].x = N.R.B.tl || 1; let u = v.userData.qhDa; if (!u?.value?.isVector4) u = v.userData.qhDa = { value: new THREE.Vector4(0, 0, 0, 0) }; const c = N.R.B.m, l = max(0.02, 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]) ** 0.72, s = c[0] + c[1] + c[2]; u.value.set(N.da[0] / l, N.da[1] / l, N.da[2] / l, N.R.B.nguc ? (N.R.B.loc ? 2.2 : 2) : N.R.B.giu ? 3 : 1); if (N.R.B.co) { const f = N.R.co || (N.R.co = Float32Array.from([...N.R.B.co, ...(N.R.B.va || N.R.B.det?.mau || N.R.B.vet?.mau || N.R.B.lot || [0, 0, 0]), N.R.B.va || N.R.B.det ? 1 : N.R.B.lot ? 0.4 : 0, N.R.B.va ? 42 : 999, N.R.B.det ? -95 : -999, N.R.B.det?.k || (N.R.B.vet ? 4 : 0), N.R.B.det?.toi || 0, ...(N.R.B.det?.mep || [0, 0, 0, 0])]) /* 32 độ cao viền cổ · màu vải · kiểu vá · vùng soát sắc vải: |x| từ, z tới · hoạ tiết áo may · ngưỡng vết tối */), o = v.userData.qhCo; if (o) o.value = f; else v.userData.qhCo = { value: f }; tinhVai(v); } /* chương trình đã biên dịch giữ đúng đối tượng này: chỉ đổi value */ let k = v.userData.qhDaCu; if (!k?.value?.isVector4) k = v.userData.qhDaCu = { value: new THREE.Vector4(0, 0, 0, 0) }; const h = N.R.hs.toc; k.value.set(c[0] / s, c[2] / s, N.R.hs.mep ?? (N.R.B.cu || N.R.hs.bang || N.R.B.giu ? (h[0] > 0.3 ? 1 : -1) : 0), s); } }; // qhDaCu: sắc da cũ + tóc cũ bạc (1) hay đen (−1), để cắt mép áo theo điểm ảnh
  /** Mỗi khung: lưới thân đang hiện phải là bản đã cắt (characters.js có thể vừa đổi lưới). 2 đã cắt nhưng vật liệu vừa thay, thân chưa vẽ được · 1 xong · 0 bản cắt đang biên dịch · −1 không cắt được.
   *  Hỏi ĐÚNG chương trình sẽ vẽ (vật liệu của người này, lưới không còn khuôn hình): lưới cắt dùng chung cho nhiều người mà vật liệu thì mỗi người một bản,
   *  đánh dấu theo lưới như trước (tới 24/12) thì người thứ hai bị đổi lưới khi chương trình của họ còn chưa gửi → đầu lơ lửng không thân 1,2–1,6 s. */
  let nganCat = 0; const doiCat = []; // lưới còn được cắt trong khung này · [lưới, bản cắt] chờ đổi: xét hết rồi đổi MỘT lượt, không để người có nửa thân đã cắt nửa chưa
  function matCat(N, doi) {
    let kq = 1; doiCat.length = 0; for (const m of N.luoi) {
      if (gocCua(m.geometry)) { const c = banCat(gocCua(m.geometry)), k = N.do?.doi && !N.do.doi.bui ? khongDoCai(c) : c; if (m.geometry !== k) m.geometry = k; /* vừa đội hay bỏ mũ: cùng chương trình, đổi thẳng */ if (daNhuom.get(m) !== m.material) mauTay(N, m); /* vật liệu có thể bị thay sau khi đã nhuộm (nạp xong bản gần): nhuộm lại ngay, không thì cổ đen */ if (!san(m) && m.visible && kq === 1 && !thayDuoc(m)) kq = 2; continue; }
      let g = banCat(m.geometry); if (g === undefined) { if (nganCat < 1) { if (m.visible) kq = 0; continue; } nganCat--; g = catDau(m.geometry, N.R.id, N.R.B, _a.copy(m.bindMatrix).invert().multiply(N.khung), N.R.vo, N.R.B.lot || N.R.B.det ? thanCua(N, m) : null, new Set(m.skeleton.bones.flatMap((b, i) => (/arm|leg|foot|toe/i.test(b.name) ? [i] : []))), m.skeleton.bones); if (g) { if (g.attributes.position !== m.geometry.attributes.position) { g.deleteAttribute('aNgaT'); g.deleteAttribute('aNgaB'); } dang(g); } } if (!g) return -1; if (N.do?.doi && !N.do.doi.bui) g = khongDoCai(g);
      if (daNhuom.get(m) !== m.material) mauTay(N, m); if (san(m, g)) doiCat.push(m, g); else if (m.visible) kq = 0; // bản cắt bỏ morph mặt nên cần chương trình khác: có rồi mới đổi
    }
    if (doiCat.length && kq > 0) { if (!doi) return 0; for (let i = 0; i < doiCat.length; i += 2) doiCat[i].geometry = doiCat[i + 1]; } return kq;
  }

  function dungXuong(N) {
    const [a, b] = soDau(N.R.hs, N.R.M, N.R.q, N.hat, N.da), r = N.r;
    if (!N.player) { a[3] *= 0.75 + r() * 0.5; a[4] *= 0.8 + r() * 0.4; a[5] = kep(a[5] + (r() - 0.5) * 0.12); a[7] *= 0.6 + r() * 0.8; a[13] *= 0.85 + r() * 0.3; const k = 0.85 + r() * 0.35; for (const i of [12, 13, 14]) b[i] *= k; }
    a[14] = N.nan[0]; a[15] = N.nan[1]; b[7] = N.nan[2]; b[11] = N.nan[3]; N.so = a; N.so2 = b; const m = N.R.M.co; for (const k in m) N.co[CO[k]] = m[k];
  }
  /** Khung đầu trong hệ nhân vật: trục vuông góc, tỉ lệ đều (thân có thể bị kéo ngang vì béo gầy, đầu thì không) → _h */
  function khungDau(N) {
    _r.copy(N.ch.obj.matrixWorld).invert(); _h.multiplyMatrices(_r, N.hd.matrixWorld).multiply(N.R.F); const E = _h.elements; _y.set(E[4], E[5], E[6]); const s = _y.length() || 1; _y.multiplyScalar(1 / s); _z.set(E[8], E[9], E[10]).addScaledVector(_y, -_y.dot(_z)).normalize(); _x.crossVectors(_y, _z);
    E[0] = _x.x * s; E[1] = _x.y * s; E[2] = _x.z * s; E[4] = _y.x * s; E[5] = _y.y * s; E[6] = _y.z * s; E[8] = _z.x * s; E[9] = _z.y * s; E[10] = _z.z * s; (N.dau || (N.dau = new THREE.Matrix4())).copy(_h); return _h;
  }
  /** Ghi các ma trận đầu trong hệ của gốc nhân vật. three gọi đúng lúc vẽ: xương thân đã ở vị trí của khung này. */
  function tinhXuong(N, o) {
    if (!N.so) return; khungDau(N); const e = N.R.M.eye[0], m = N.mat, gx = m.gx + m.rx, gy = m.gy + m.ry, w = N.net.w, hoi = m.tu * 0.030; // hoi: hai mắt tụ về điểm nhìn gần
    _a.multiplyMatrices(_r, N.nk.matrixWorld).multiply(N.Fc).toArray(o, X.neck * 16); _a.multiplyMatrices(_r, N.sp.matrixWorld).multiply(N.Fn).toArray(o, X.nguc * 16); _h.toArray(o, 0);
    const dat = (ten, l) => _a.multiplyMatrices(_h, l).toArray(o, X[ten] * 16);
    for (const [S, sg] of [['T', 1], ['P', -1]]) {
      const x = e * sg, [u, d] = miCo(w, S), nen = kep(N.xep + u + w[NHAM], -0.25, 0.98), nh = nen + N.nham * (1 - nen); /* mí lúc thư giãn hơi sụp (xep), cơ mặt làm nheo hay trợn, rồi mới tới nháy */ N.so2[sg > 0 ? 4 : 5] = nh; dat('miT' + S, quayQuanh(nh * 0.62 - gy * (gy < 0 ? 0.94 : 0.66) * (1 - nh * 0.8), 0, x, 0, 0)); /* nhìn xuống: mí trên hạ gần bằng góc mắt; thiếu là trông trợn */ dat('miD' + S, quayQuanh(-max(0, nh) * 0.06 - gy * (gy < 0 ? 0.36 : 0.14) - d, 0, x, 0, 0)); dat('mat' + S, quayQuanh(-gy, gx - hoi * sg, x, 0, 0));
      _l.makeTranslation(N.be * 0.0034 * sg, 0, -N.be * 0.0018); dat('khoe' + S, _l); dat('may' + S, _l.identity()); // khoé: bè, tròn môi khi nói; cười và nhướn mày do trường cơ lo
    }
    dat('ham', quayQuanh(max(N.ham, w[HAM]), 0, 0, -14, -70)); for (let i = 0; i < 24; i++) N.co[i] = w[i]; for (let i = 0; i < 16; i++) { o[X.so * 16 + i] = N.so[i]; o[X.so2 * 16 + i] = N.so2[i]; } o.set(N.co, X.net * 16);
  }

  function hien(N, bac) {
    const L = N.R.bac[bac], v = vatLieu(); if (!N.so) dungXuong(N);
    if (!N.me) {
      N.sk = new BoDau((o) => tinhXuong(N, o));
      N.me = [v.dau, v.toc].map((m, i) => { const me = new THREE.SkinnedMesh(i ? (L.toc || L.dau) : L.dau, m); me.bindMode = 'detached'; me.bind(N.sk, new THREE.Matrix4()); me.name = i ? 'qh-toc' : 'qh-dau'; me.userData.qhDau = true; me.receiveShadow = true; me.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.5, 0), 0.62); me.raycast = () => {}; N.ch.obj.add(me); return me; });
      if (N.R.so) { const E = N.R.F.elements, s = hypot(E[4], E[5], E[6]), y = (Y) => (E[5] * Y + E[13]) / s; N.me[0].userData.so = { rong: N.R.so.rong, sau: N.R.so.sau, dinhY: y(N.R.so.dinh), taiY: y(-0.0155) }; } // cho phụ kiện đội đầu: mét, trục của xương Head
    }
    N.me[0].geometry = L.dau; N.me[0].visible = true; if (L.toc) { N.me[1].geometry = L.toc; N.me[1].visible = true; } else N.me[1].visible = false;
    const b = bong && bac < 3 && (N.luoi[0]?.castShadow ?? true); N.me[0].castShadow = N.me[1].castShadow = b; if (N.bac !== bac) st.doiBac++; N.bac = bac; N.cu = false; deoDo(N);
  }

  // ----- mắt và nét mặt
  const gn = [0, 0, 1, 0], gocNhin = (N, P) => { _p.copy(P).applyMatrix4(_a.multiplyMatrices(N.ch.obj.matrixWorld, N.dau).invert()); gn[0] = atan2(_p.x, _p.z); gn[1] = atan2(_p.y, hypot(_p.x, _p.z)); gn[2] = _p.length(); return gn; }; // góc từ đầu tới điểm P (thế giới)
  const thuNhin = (N, P) => { if (!N.dau) return false; const g = gocNhin(N, P); return g[2] > 0.05 && abs(g[0]) < 0.62 && abs(g[1]) < 0.45; }; // P có nằm trong tầm đảo mắt không
  const dauNguoi = (o) => _q.setFromMatrixPosition(_l.multiplyMatrices(o.ch.obj.matrixWorld, o.dau));
  function songMat(N, dt) {
    const r = N.r, m = N.mat, n = N.nhay; // nháy: khép 75 ms, giữ 40 ms, mở 170 ms
    if (n.t < 0) { n.sau -= dt; if (n.sau <= 0) { n.t = 0; n.dai = 0.85 + r() * 0.4; st.nhay++; } }
    else { n.t += dt / n.dai; const p = n.t; N.nham = p < 0.075 ? p / 0.075 : p < 0.115 ? 1 : p < 0.285 ? 1 - mem(0, 1, (p - 0.115) / 0.17) : 0; if (p >= 0.285) { n.t = -1; N.nham = 0; n.sau = r() < 0.13 ? 0.09 + r() * 0.12 : max(0.7, logn(r, N.nhip, 0.55)); } }
    m.giu -= dt; if (m.giu <= 0 && N.dau) { // điểm nhìn mới, tính trong THẾ GIỚI: người xem, người bên cạnh, chỗ bất kỳ, nhìn xuống
      const k = r(); m.theo = 0; m.ai = null; if (k < (N.d < 4 ? 0.58 : 0.34) && thuNhin(N, camera.position)) m.theo = 1;
      if (!m.theo && k < 0.78) { let b = null, bd = 25; for (const o of nguoi) if (o !== N && o.bac >= 0 && o.dau) { const q = o.ch.obj.position.distanceToSquared(N.ch.obj.position); if (q < bd && r() < 0.7) { bd = q; b = o; } } if (b && thuNhin(N, dauNguoi(b))) { m.theo = 2; m.ai = b; } }
      if (!m.theo) { // hướng nhìn lấy theo đường chân trời là chính: đầu đang cúi thì mắt ngước lên, không sụp mí
        _l.multiplyMatrices(N.ch.obj.matrixWorld, N.dau); const E = _l.elements, d = hypot(E[8], E[9], E[10]) || 1, ya = atan2(E[8], E[10]) + kep(chuan0(r) * 0.17, -0.42, 0.42), pi = Math.asin(kep(E[9] / d, -1, 1)) * 0.3 + (r() < 0.2 ? -0.22 - r() * 0.14 : chuan0(r) * 0.07 - 0.02), l = 1.5 + r() * 6; m.P.set(E[12] + sin(ya) * cos(pi) * l, E[13] + sin(pi) * l, E[14] + cos(ya) * cos(pi) * l); }
      const g = gocNhin(N, m.theo === 1 ? camera.position : m.theo === 2 ? dauNguoi(m.ai) : m.P), nhay = hypot(kep(g[0], -0.42, 0.42) - m.gx, kep(g[1], -0.34, 0.30) - m.gy); m.vai = 0; m.den = 0.022 + nhay * 0.10; m.x0 = m.gx; m.y0 = m.gy; m.giu = kep(logn(r, 1.25, 0.7), 0.22, 7); st.liec++; if (nhay > 0.30 && n.t < 0 && r() < 0.45) n.sau = 0;
    }
    if (N.dau) { const g = gocNhin(N, m.theo === 1 ? camera.position : m.theo === 2 && m.ai.dau ? dauNguoi(m.ai) : m.P); if (g[2] > 0.05) { m.tx = kep(g[0], -0.42, 0.42); m.ty = kep(g[1], -0.34, 0.30); m.tu2 = kep(1 / max(g[2], 0.4), 0, 1.4); if (abs(g[0]) > 0.75 && m.vai >= 1) m.giu = min(m.giu, 0.12); } } // đầu cử động thì mắt vẫn khoá vào điểm nhìn (phản xạ tiền đình – mắt)
    if (m.vai < 1) { m.vai = min(1, m.vai + dt / m.den); const k = mem(0, 1, m.vai); m.gx = m.x0 + (m.tx - m.x0) * k; m.gy = m.y0 + (m.ty - m.y0) * k; } m.tu += (m.tu2 - m.tu) * min(1, dt * 9);
    m.rung -= dt; if (m.rung <= 0) { m.rung = 0.25 + r() * 0.9; m.rx = chuan0(r) * 0.0055; m.ry = chuan0(r) * 0.004; } // vi giật mắt
  }

  // ----- miệng nói. Tiếng Việt đơn âm, 4–5,5 tiếng một giây: mỗi tiếng một độ mở, một độ bè hoặc tròn môi; chừng một phần tư số tiếng khép hẳn môi (m, b, p, v); hết câu thì nghỉ.
  const NOI = /^(talk\d?|chat|hawk)$/;
  function tiengMoi(N, r, M) {
    if (M.tieng <= 0) { if (M.daNoi) { M.daNoi = false; M.nghi = kep(logn(r, 0.42, 0.55), 0.14, 2.4); return; } M.tieng = 2 + Math.floor(r() * 5 + r() * 5); M.daNoi = true; M.cau++; }
    M.tieng--; M.t = kep(M.t - M.dai, 0, 0.06); /* phần dư sang tiếng sau: máy 20 hình/giây vẫn nói đúng nhịp */ M.dai = kep(logn(r, M.nhip, 0.24), 0.11, 0.42) * (M.tieng ? 1 : 1.35); M.dong = r() < 0.24 ? 0 : 0.009 + r() * 0.018; M.a = M.to * (0.030 + 0.085 * r() ** 1.4); M.be = r() < 0.34 ? -0.4 - r() * 0.6 : r() * 0.7; st.tieng++;
  }
  function songMieng(N, dt) {
    const r = N.r, M = N.mieng; let mo = N.moNen, be = 0; M.xem -= dt; M.con = max(0, M.con - dt); if (M.xem <= 0) { M.xem = 0.16 + r() * 0.12; const c = N.ch.clipNow?.(); M.ten = c ? c[0] : ''; M.clip = NOI.test(M.ten); } M.ho = M.khep = 0;
    if (M.clip || M.con > 0) { st.noi++; if (M.nghi > 0) M.nghi -= dt; else { M.t += dt; if (M.t >= M.dai) tiengMoi(N, r, M); if (M.nghi <= 0) { const k = sin(PI * kep(M.t / M.dai) ** 0.85) ** 0.8; mo = max(mo * 0.6, M.dong + (M.a - M.dong) * k); be = M.be * k; M.ho = kep(M.a * k * 9); M.khep = M.dong ? 0 : (1 - k) ** 2; } } } else { M.t = 9; M.tieng = 0; M.daNoi = false; }
    N.ham += (mo - N.ham) * (1 - exp(-dt * 30)); N.be += (be - N.be) * (1 - exp(-dt * 13));
  }
  /** Bậc xa nhất (đầu dưới 27 điểm ảnh) không có khoang miệng: nét mặt thôi chạy và trả dần về nghỉ, không thì ai đang cười hay đang nháy mà lùi xa sẽ đông cứng */
  function veNghi(N, dt) { const w = N.net.w; if (w[0] < 0.004 && N.ham < 1e-3 && !N.nham) return; const k = exp(-dt * 6); for (let i = 0; i < w.length; i++) w[i] *= k; if (w[0] < 0.004) w[0] = 0; N.ham *= k; N.be *= k; N.nham = 0; N.nhay.t = -1; for (const d of N.net.dot) d.on = false; st.veNghi++; }
  /** Bong bóng thoại hiện ở (x, z): người đứng gần đó nhất mấp máy môi theo số tiếng trong câu (render3d.js › showBubble gọi mỗi khung) */
  const loiCu = new WeakSet(); function noiO(b, x, z) {
    if (!b || loiCu.has(b)) return; loiCu.add(b); const chu = String(b.text || '').match(/[\p{L}\p{N}]+/gu); if (!chu) return; let g = null, gd = 2.3 ** 2; for (const N of nguoi) { const e = N.ch.obj.matrixWorld.elements, d = (e[12] - x) ** 2 + (e[14] - z) ** 2; if (N.trong && N.ch.obj.visible && d < gd) { gd = d; g = N; } } if (g) { g.mieng.con = min(7, 0.2 + chu.length * g.mieng.nhip * 1.15); st.loi++; }
  }

  // ----- nét mặt: gom hoàn cảnh cho bộ não (nguoi-net.js)
  const nang = { d: new THREE.Vector3(0, 1, 0), k: 0 }, bc = { P: 0, A: 0, clip: '', noi: false, cau: 0, nhin: false, d: 9, choi: 0, x: 0, z: 0, ho: 0, khep: 0 };
  function songNetMat(N, dt) {
    const M = N.mieng, S = N.net; if (S.xem <= dt) { const m = N.ch.mood?.(); bc.P = m?.P ?? 0.15; bc.A = m?.A ?? 0.35; } const E = N.ch.obj.matrixWorld.elements; bc.x = E[12]; bc.z = E[14]; bc.d = N.d; bc.clip = M.ten; bc.noi = M.clip || M.con > 0; bc.cau = M.cau; bc.ho = M.ho; bc.khep = M.khep; bc.nhin = N.mat.theo === 1 && N.mat.vai >= 1; bc.choi = 0;
    if (nang.k > 0 && N.dau) { const F = _l.multiplyMatrices(N.ch.obj.matrixWorld, N.dau).elements, l = hypot(F[8], F[9], F[10]) || 1; bc.choi = nang.k * kep(((F[8] * nang.d.x + F[9] * nang.d.y + F[10] * nang.d.z) / l - 0.35) * 1.7); } songNet(S, dt, bc);
  }

  const macMoi = (N) => { if (nep) for (const m of N.luoi) if (nep.cu(m)) { nep.vao(N.R.id, m); chungMa(m); } }; // vật liệu vừa thay (lưới gần, ảnh 2048, nhuộm lại): mặc ảnh nếp, dùng khoá chung
  /**
   * render3d.js › hâm nóng: lưới gần vừa gắn vào nhân vật, chưa biên dịch, chưa đẩy ảnh lên card → bỏ khuôn mặt cũ, mặc ảnh nếp vải luôn (nguoi-nep.js).
   * Trả false = «khoan biên dịch»: nhân vật vừa tạo, chưa đăng ký. characters.js hâm nóng rồi mới gọi ganNguoi; dịch lúc này là dịch bản có khuôn mặt cũ, chưa có ảnh nếp, vài mili giây sau bỏ (đo 24/12: 5 chương trình, 17 giây CPU).
   * ganNguoi gọi lại `ham` ngay khi đăng ký xong. Chỉ hoãn khi có cổng vẽ không chờ (vật chưa xong shader thì hiện sau một nhịp).
   */
  function truocNong(obj) { const N = theoGoc.get(obj); if (!N) return !(hoan && obj.userData?.hqChar && !boQua.has(obj)); timLuoi(N); macMoi(N); return true; }
  const boQua = new WeakSet(), ham = (obj) => { boQua.add(obj); st.hamLai = (st.hamLai || 0) + 1; warmObject(obj).catch((e) => console.warn('[quanghoc] hâm nóng nhân vật:', e?.message)); }; // boQua: đã qua ganNguoi, kể cả mô hình không có đầu mới → biên dịch bình thường
  /** render3d.js vẽ nháp lúc nhân vật chưa qua khung nào: characters.js có thể vừa trả lưới gốc (áo ngồi của Sư Phụ) */
  const soat = () => { for (const N of nguoi) N.luoi.forEach(boKhuon); };

  const xep = []; let tick = 0;
  const trongCanh = (N) => { let p = N.ch.obj; if (N.cha === p.parent && N.trong != null) return N.trong; N.cha = p.parent; while (p.parent) p = p.parent; return (N.trong = p === scene); };
  /** Mỗi khung, sau khi nhân vật đã cập nhật động tác, trước khi vẽ. */
  function khung(dt) {
    tick++; troi(min(dt, 0.1)); giao(); const f = renderer.domElement.height / (2 * Math.tan(camera.fov * PI / 360)); xep.length = 0; st.hien.fill(0); st.dauCu = 0; st.noi = 0; st.tris = 0; st.hangCho = hang.size + (dangLam ? 1 : 0);
    nep?.khung(dt); let nganVai = 1; for (const N of nguoi) {
      macMoi(N); // ảnh 2048 vừa về, áo vừa nhuộm màu khác: vật liệu mới, thay ảnh trước khi vẽ
      if (!trongCanh(N) || !N.ch.obj.visible) { N.px = 0; if (!N.cu) veDauCu(N); continue; } N.luoi.forEach(boKhuon);
      if ((N.nhuom || nep) && N.cu && nganVai && tick >= N.vaiAt) { N.vaiAt = tick + 45 + Math.floor(N.r() * 30); timLuoi(N); for (const m of N.luoi) if (!gocCua(m.geometry) && !coVai(m.geometry)) { if (!nganVai) { N.vaiAt = tick + 1; break; } nganVai = 0; ganVai(m.geometry, N.R.id, N.R.B, undefined, m.skeleton.bones); } } // người còn đầu cũ: chỉ nhuộm áo, tăng độ nhám ở chỗ là vải
      const e = N.hd.matrixWorld.elements; _w.set(e[12], e[13], e[14]); N.d = _w.distanceTo(camera.position); N.px = CAO_DAU * f / max(N.d, 0.15); if (N.px > DAY || !N.cu) xep.push(N); else st.dauCu++;
    }
    xep.sort((a, b) => b.px - a.px); let to = 0, catK = 0; nganCat = 2;
    for (const N of xep) {
      if (!N.player && tick >= (N.doAt || 0)) { N.doAt = tick + 40 + Math.floor(N.r() * 20); soatDo(N); }
      const px = N.px, cu = N.bac; let R = N.R, b = 0; while (b < 4 && px < NGUONG[b] * heSo * (cu >= 0 && cu <= b ? 0.86 : 1)) b++; if (b === 0 && to >= toiDa) b = 1; if (b === 0) to++;
      if (N.Rsau) { const k = min(b, 3), Q = N.Rsau; xin(Q, k, px + 3); if (Q.bac[k]) { N.R = R = Q; N.Rsau = null; if (N.so && Q.D.rau) N.so[7] = max(N.so[7], 0.6); N.bac = -1; } }
      if (b > 3) { xin(R, 3, px); if (!N.cu && traGocDuoc(N)) veDauCu(N); if (N.cu) { st.dauCu++; continue; } b = 3; }
      if (!R.bac[2] && !R.bac[b]) xin(R, 2, px + 1); xin(R, b, px); let c = b; if (!R.bac[c]) { c = -1; for (const k of [b + 1, b - 1, b + 2, b - 2, b + 3]) if (R.bac[k]) { c = k; break; } }
      if (R.B.boc && !R.vo) { xin(R, 1, px + 2); c = -1; } if (c < 0 || !sanSang || R.hong) { if (!N.cu) veDauCu(N); st.dauCu++; continue; }
      if (!N.luoi.length || tick - N.luoiAt > 40) { timLuoi(N); N.luoiAt = tick + Math.floor(N.r() * 12); }
      const k = matCat(N, !N.cu || catK < 2); if (N.cu && k === 1) catK++; // mỗi khung tối đa hai người đổi đầu; người còn lại vẫn được gửi biên dịch trước
      if (k < 1) { if (k < 0) R.hong = true; if (!N.cu) veDauCu(N); st.dauCu++; continue; }
      if (k > 1) { if (N.me) for (const m of N.me) m.visible = false; N.bac = -1; st.choThan++; continue; } // thân chưa vẽ được: giấu cả đầu, lát nữa hiện cùng lúc
      if (N.bac !== c || !N.me) hien(N, c); st.hien[c]++; st.tris += R.bac[c].tris; { const t = min(dt, 0.1); if (c < 3) { songMat(N, t); songMieng(N, t); songNetMat(N, t); } else veNghi(N, t); } khungDau(N); for (const m of N.me) m.boundingSphere.center.setFromMatrixPosition(N.dau);
    }
  }
  H = { gan, ham }; for (const ch of cho) gan(ch); cho.clear();
  return { gan, ham, khung, soat, noiO, hamNong, truocNong, nep, nguoi, rig, stats: st, vatLieu, /** nắng chói: hướng tới mặt trời, 0…1 (index.js › applyTime) */ datNang(d, k) { nang.d.copy(d); nang.k = k; }, /** máy yếu: đầu người lùi bậc sớm hơn */ haBac(n) { heSo = n ? 1.7 : 1; toiDa = n ? Math.min(1, TOI_DA) : TOI_DA; }, dispose() { tho?.terminate(); nep?.dispose(); H = null; } };
}
