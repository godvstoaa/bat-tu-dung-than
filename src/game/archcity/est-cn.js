// ============================================================================
//  HỌ TRUNG HOA / GIANG NAM / HANOK cho biệt phủ (docs/BIET-PHU-MANIFEST.md §3.1) — bộ dựng tiên phủ cn.js (CHỈ import)
//  + vật liệu lặp theo mét (archcity/mats.js). Dựng ĐÚNG KHUÔN LÔ (estatekit.js):
//   · lưới cột = w × d (vách trên chu vi), gian giữa ≥ 4,6 m có cửa bức bàn mở 2 cánh giữa (≥ 2,3 m thông thủy)
//   · nền (w + 2,4) × (d + 2,4) cao b.plinth, bậc giữa trước (và sau nếu back), lan can đá khi nền ≥ 1 m
//   · nhà 2 tầng (b.floors > 1): cnLou (tầng dưới h1, tầng trên h2, hành lang lan can) — mái hiên cao ≈ b.h
//  Phong cách: cungdinh — cột son, ngói lưu ly xanh, đấu củng, 5 linh vật; giangnam — vách vôi trắng, cột gỗ sẫm,
//  ngói xám mỏng, đầu đao vểnh mạnh (Tô Châu); hanok — vách vôi trắng khung gỗ nâu sáng, ngói xám, mái yết sơn cong
//  hiền, không đấu củng, nền đá thô.
// ============================================================================
import * as THREE from 'three';
import { Acc, boxB, box, slabXY, beam, lathe, polyRoof, roofProfile, ridgeGeo, V } from '../tienphu/arch/kit.js';
import { cnHall, cnLou, cnMats, cnPavilion, cnRoof, platform, balustrade, geshanBay, column, dougongRow } from '../tienphu/arch/cn.js';
import { archMats, retex, consolidate, tiled } from './mats.js';

const ST = {
  cungdinh: { tile: 'Green', dk: 0.075, beasts: 5, lift: 0.55, fly: 0.2, over: {}, base: 'marble' },
  // nhà dân / sĩ phu: không thải họa cung đình (xà, đấu, cửa) — gỗ mộc, cửa song gỗ sẫm giấy trắng
  giangnam: { tile: 'Gray', dk: 0, beasts: 0, lift: 1.0, fly: 0.3, over: () => ({ col: wood(), beam: wood(), beam2: wood(), gold: wood(), door: doorTint('#8a7466'), dougongB: wood(), dougong: wood(), plaster: archMats().plasterWhite, brick: archMats().plasterWhite }), base: 'stone' },
  hanok: { tile: 'Gray', dk: 0, beasts: 0, lift: 0.6, fly: 0.24, over: () => ({ col: woodL(), beam: woodL(), beam2: woodL(), gold: woodL(), door: doorTint('#b59c80'), dougongB: woodL(), dougong: woodL(), plaster: archMats().plasterWhite, brick: archMats().plasterWhite }), base: 'stone' },
};
let WD = null, WL = null;
const wood = () => (WD ||= tiled('plank', '#4a3324', { rough: 0.9 }));      // cột gỗ sẫm Giang Nam
const woodL = () => (WL ||= tiled('plank', '#9a7650', { rough: 0.95 }));    // gỗ thông mộc Hanok
const DT = new Map();
/** cửa song (texture canvas của cnMats: khung son + giấy) nhuộm màu gỗ — retex không đụng khoá 'door' nên thay vật liệu trực tiếp */
const doorTint = (c) => { if (!DT.has(c)) { const m = cnMats().door.clone(); m.color.set(c); DT.set(c, m); } return DT.get(c); };
const overOf = (id) => (typeof ST[id].over === 'function' ? ST[id].over() : ST[id].over);

/** chia bề rộng W thành n gian lẻ: gian giữa c (≥ 4,6 cho cửa 2,4 m), các gian còn lại thu dần 6 % mỗi bậc ra hồi */
export function fitBays(W, { target = 4.4, cMin = 4.6, cMax = 6.2 } = {}) {
  let n = Math.max(3, Math.round(W / target)); if (n % 2 === 0) n += W / n > target ? 1 : -1; n = Math.max(3, n);
  const c = Math.min(cMax, Math.max(cMin, (W / n) * 1.12)), ci = (n - 1) / 2;
  const wts = Array.from({ length: n }, (_, i) => (i === ci ? 0 : 1 - 0.06 * Math.abs(i - ci))), sw = wts.reduce((a, b) => a + b, 0);
  return wts.map((w, i) => (i === ci ? c : ((W - c) * w) / sw));
}
/** chép hình của src sang dst, bỏ hình mà drop(key, hộp bao) trả true (đục khe cửa sau trong vách gạch của cnLou) */
function mergeInto(dst, src, drop = () => false) {
  for (const [key, list] of src.parts) for (const geo of list) { geo.computeBoundingBox(); if (!drop(key, geo.boundingBox)) dst.add(key, geo); }
  dst.plats.push(...src.plats);
}
const finish = (styleId) => (g) => { retex(g, overOf(styleId)); return consolidate(g); };
const matsOf = () => ({ ...cnMats(), ...archMats() });

/** nền (w + 2,4) × (d + 2,4) + bậc giữa + lan can đá (nền ≥ 1 m) — khớp mansionSolids plats (archkit.plinth cũ) */
function basePlinth(acc, b, styleId) {
  const PW = b.w + 2.4, PD = b.d + 2.4, h = b.plinth, sw = Math.min(6, b.w * 0.3);
  const stairs = [{ side: 1, cx: 0, w: sw }]; if (b.back) stairs.push({ side: -1, cx: 0, w: sw });
  platform(acc, { W: PW, D: PD, h, stairs });
  if (h >= 1 && styleId === 'cungdinh') { // bạch ngọc lan can quanh mép nền, chừa lối bậc
    const e = 0.25, x0 = -PW / 2 + e, x1 = PW / 2 - e, z0 = -PD / 2 + e, z1 = PD / 2 - e, g = sw / 2 + 0.3;
    balustrade(acc, [[-g, z1], [x0, z1], [x0, z0], ...(b.back ? [[-g, z0]] : [[x1, z0]]), ...(b.back ? [] : [[x1, z1], [g, z1]])], h, { h: 1.0, step: 1.9 });
    if (b.back) { balustrade(acc, [[g, z1], [x1, z1], [x1, z0], [g, z0]], h, { h: 1.0, step: 1.9 }); }
  }
}

function hall(styleId, S, b, opt = {}) {
  const st = ST[styleId], villa = !!opt.villa, acc = new Acc(), V = villa ? (opt.variant | 0) % 3 : 0;
  basePlinth(acc, b, styleId);
  // biến thể biệt thự: 0 — lầu 3 gian yết sơn · 1 — nhà 1 tầng cao, mái ngạnh sơn (硬山, tường hồi gạch lên tận mái) ·
  // 2 — lầu 5 gian hẹp, mái vũ điện (庑殿) thấp hiền
  const bays = fitBays(b.w, villa ? (V === 2 ? { target: 2.5, cMin: 3.0, cMax: 3.2 } : { target: 3.8, cMin: 4.0, cMax: 4.6 }) : {}), D = b.d, ci = (bays.length - 1) / 2;
  const roof = { type: V === 1 ? 'gable' : V === 2 ? 'hip' : 'xieshan', tile: st.tile, beasts: villa ? 0 : st.beasts, ridgeH: villa ? 0.55 : b.id === 'main' ? 1.0 : 0.75, lift: V === 2 ? st.lift * 0.6 : st.lift, fly: st.fly };
  const dk = villa || b.id !== 'main' ? 0 : st.dk; // đấu củng chỉ ở chính đường (nhà ở phụ không có — đúng lệ, và nhẹ)
  const common = { bays, D, plinth: b.plinth, noPlatform: true, dagong: dk, colD: Math.min(0.62, 0.075 * Math.max(...bays)), frontDoors: 'center1', roof };
  const two = (b.floors || 1) > 1 && V !== 1;
  let r;
  if (two) {
    // b.h = cao hiên trên nền: tầng dưới ~45 %, tầng trên ~35 % (phần còn lại: sàn + đấu củng + xà)
    const h1 = Math.max(3.4, b.h * 0.44), h2 = Math.max(2.9, b.h * 0.34);
    const ciw = bays[ci], yRoof = b.plinth + h1 + h2 + 0.25;
    const drop = (key, bb) => (b.back && key === 'brick' && bb.max.z < -D / 2 + 1.2 && bb.min.x > -ciw / 2 - 0.05 && bb.max.x < ciw / 2 + 0.05 && bb.min.y < b.plinth + h1 * 0.6)
      || (V === 2 && key === 'wood' && bb.max.y > yRoof); // mái vũ điện thấp: trụ / xà gồ khung mái (dựng cho yết sơn) đâm thủng mái → bỏ (khuất trong mái)
    r = cnLou({ ...common, h1, h2, colH: h2 }); mergeInto(acc, r.acc, drop);
    if (b.back) geshanBay(acc, -ciw / 2 + 0.15, ciw / 2 - 0.15, -D / 2, b.plinth, h1 - 0.9, 4, true);  // cửa hậu mở (khe va chạm mặt sau)
  } else {
    r = cnHall({ ...common, acc, colH: villa ? 4.3 : Math.max(3.6, b.h * 0.62), backDoors: false });
  }
  return { acc, mats: matsOf(), post: finish(styleId), info: { ...r.info, kind: 'est-cn' } };
}

/** tháp Thanh Long: cungdinh / giangnam — bảo tháp lâu các bát giác rỗng tầng trệt mở cửa +z; hanok — Chung Lâu 5 tầng mái giwa */
function tower(styleId, S, t) {
  if (styleId === 'hanok') {
    const acc = new Acc(), W0 = Math.min(9.6, t.w), D0 = Math.min(9.6, t.d);
    basePlinth(acc, { w: W0, d: D0, plinth: 0.54, back: false }, styleId);
    // 5 tầng thu dần lên cao (tổng ~24 m) khớp 5 tầng chơi được trong estate-tower-levels.js
    const tiers = [
      { w: W0, d: D0, h: 4.0, over: 1.35 },
      { w: W0 * 0.88, d: D0 * 0.88, h: 3.7, over: 1.25 },
      { w: W0 * 0.76, d: D0 * 0.76, h: 3.5, over: 1.15 },
      { w: W0 * 0.64, d: D0 * 0.64, h: 3.3, over: 1.05 },
      { w: W0 * 0.52, d: D0 * 0.52, h: 3.1, over: 1.0 },
    ];
    let y = 0.54;
    tiers.forEach((tr, ti) => {
      const hw = tr.w / 2, hd = tr.d / 2, rCol = 0.22 - ti * 0.015;
      // 4 cột góc + cột giữa các mặt (tầng 0 bỏ cột giữa mặt +z để thông cửa 2,6 m, đặt 2 trụ khung cửa hai bên)
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) column(acc, sx * hw, sz * hd, y, tr.h, rCol * 2);
      for (const s of [-1, 1]) {
        if (ti > 0 || s < 0) column(acc, 0, s * hd, y, tr.h, rCol * 1.8);
        column(acc, s * hw, 0, y, tr.h, rCol * 1.8);
      }
      if (ti === 0) for (const sx of [-1, 1]) column(acc, sx * 1.35, hd, y, tr.h, rCol * 1.6);
      // xà đầu cột + vách tường vôi tầng giữa (tầng 0 mở cửa +z rộng 2,6 m; tầng đỉnh thoáng treo chuông đồng)
      for (const sz of [-1, 1]) acc.add('beam', boxB(tr.w + 0.4, 0.28, 0.28, 0, y + tr.h - 0.28, sz * hd));
      for (const sx of [-1, 1]) acc.add('beam', boxB(0.28, 0.28, tr.d + 0.4, sx * hw, y + tr.h - 0.28, 0));
      if (ti === 0) {
        const sideW = (tr.w - 2.6) / 2;
        for (const sx of [-1, 1]) acc.add('brick', boxB(sideW, tr.h - 0.3, 0.28, sx * (1.3 + sideW / 2), y, hd));
        acc.add('brick', boxB(2.6, Math.max(0.2, tr.h - 0.3 - 2.8), 0.28, 0, y + 2.8, hd));
        acc.add('brick', boxB(tr.w, tr.h - 0.3, 0.28, 0, y, -hd));
        for (const sx of [-1, 1]) acc.add('brick', boxB(0.28, tr.h - 0.3, tr.d, sx * hw, y, 0));
      } else if (ti < 4) {
        for (const sz of [-1, 1]) acc.add('brick', boxB(tr.w - 0.3, tr.h - 0.4, 0.22, 0, y, sz * (hd - 0.15)));
        for (const sx of [-1, 1]) acc.add('brick', boxB(0.22, tr.h - 0.4, tr.d - 0.3, sx * (hw - 0.15), y, 0));
        for (const sz of [-1, 1]) geshanBay(acc, -tr.w * 0.26, tr.w * 0.26, sz * (hd - 0.04), y + 0.7, tr.h - 1.4, 3, false);
      }
      // mái giwa từng tầng (tầng đỉnh mái yết sơn có chóp bảo đỉnh)
      cnRoof(acc, { W: tr.w, D: tr.d, yCol: y + tr.h, over: tr.over, roof: { type: ti === 4 ? 'xieshan' : 'hip', tile: 'Gray', ridgeH: ti === 4 ? 0.65 : 0.35, lift: 0.62, fly: 0.24 }, wallT: 0.2 });
      y += tr.h + 0.35;
    });
    const bell = new THREE.LatheGeometry([[0.001, 0], [0.72, 0], [0.76, 0.14], [0.6, 0.58], [0.55, 1.25], [0.38, 1.48], [0.001, 1.55]].map(([x, yy]) => new THREE.Vector2(x, yy)), 16);
    bell.translate(0, y - 2.6, 0); acc.add('gold', bell);
    return { acc, mats: matsOf(), post: finish(styleId), info: { kind: 'bell-pagoda5' } };
  }
  // Bảo tháp bát giác lâu các (cungdinh 7 tầng ngói lưu ly xanh / giangnam 5 tầng ngói xám):
  // Tầng 0 rỗng (apothem a0 = 4,8 m → lòng 9,6 × 9,6 m khớp estate-tower-levels.js), nền 0,54 m + cửa mở 2,6 × 2,8 m mặt +z.
  const acc = new Acc(), n = 8, a0 = Math.min(t.w, t.d) / 2, tiers = styleId === 'cungdinh' ? 7 : 5;
  const tile = styleId === 'cungdinh' ? 'Green' : 'Gray', wall = styleId === 'cungdinh' ? 'brick' : 'plaster';
  const dk = 0.115, shrink = styleId === 'cungdinh' ? 0.08 : 0.095, h0 = 4.4, h = Math.max(2.9, (t.h - 0.54 - h0 - 4.4) / (tiers - 1));
  const R = (a) => a / Math.cos(Math.PI / n);
  const vert = (a, k) => { const th = (2 * Math.PI * k) / n + Math.PI / n; return [Math.cos(th) * R(a), Math.sin(th) * R(a)]; };
  const poly = (a, y, thk, key) => {
    const pv = Array.from({ length: n }, (_, k) => vert(a, k));
    const g = new THREE.ExtrudeGeometry(new THREE.Shape(pv.map(([x, z]) => new THREE.Vector2(x, -z))), { depth: thk, bevelEnabled: false });
    g.rotateX(-Math.PI / 2); g.translate(0, y, 0); acc.add(key, g);
  };
  // Đế tu di bát giác cao 0,54 m + bậc trước rộng 3,2 m
  const pb = a0 + 1.2;
  poly(pb, 0, 0.36, 'stone'); poly(pb - 0.12, 0.36, 0.18, 'marble');
  for (let i = 0; i < 3; i++) acc.add('stone', boxB(3.2, 0.54 * (i + 1) / 3, 0.32, 0, 0, pb + 0.32 * (3 - i - 0.5)));
  let y = 0.54, top = y;
  for (let ti = 0; ti < tiers; ti++) {
    const a = a0 * (1 - shrink * ti), hh = ti === 0 ? h0 : h, over = Math.max(0.95, 1.55 - 0.08 * ti);
    const bodyH = hh - 0.6;
    if (ti === 0) {
      // Tầng 0 rỗng: 8 đoạn tường chu vi dày 0,34 m, mặt trước (+z) mở cửa 2,6 × 2,8 m thông suốt
      const wt = 0.34, doorW = 2.6, doorH = 2.8;
      for (let k = 0; k < n; k++) {
        const [ax, az] = vert(a - 0.12, (k + n - 1) % n), [bx, bz] = vert(a - 0.12, k);
        const mx = (ax + bx) / 2, mz = (az + bz) / 2, len = Math.hypot(bx - ax, bz - az);
        const ry = Math.atan2(-(bz - az), bx - ax);
        const isFront = mz > a * 0.85 && Math.abs(mx) < 0.5;
        if (isFront) {
          const sw = Math.max(0.2, (len - doorW) / 2);
          for (const sx of [-1, 1]) acc.add(wall, boxB(sw, bodyH, wt, sx * (doorW / 2 + sw / 2), y, mz));
          acc.add(wall, boxB(doorW, Math.max(0.2, bodyH - doorH), wt, 0, y + doorH, mz));
          for (const sx of [-1, 1]) {
            acc.add('col', boxB(0.18, doorH, wt + 0.08, sx * (doorW / 2 + 0.09), y, mz));
            acc.add('door', boxB(0.08, doorH - 0.08, doorW / 2 - 0.15, sx * (doorW / 2 - 0.08), y + 0.04, mz - (doorW / 4 + 0.15)));
          }
          acc.add('beam', boxB(doorW + 0.36, 0.22, wt + 0.1, 0, y + doorH, mz));
        } else {
          const g = box(len + 0.14, bodyH, wt, mx, y + bodyH / 2, mz, ry);
          acc.add(wall, g);
        }
      }
      poly(a - 0.15, y + bodyH - 0.18, 0.18, 'wood');
    } else {
      poly(a - 0.1, y, bodyH, wall);
    }
    for (let k = 0; k < n; k++) { const [x, z] = vert(a, k); column(acc, x, z, y, bodyH, 0.34); }
    for (let k = 0; k < n; k++) {
      const [ax, az] = vert(a, (k + n - 1) % n), [bx, bz] = vert(a, k), mx = (ax + bx) / 2, mz = (az + bz) / 2;
      const L = Math.hypot(mx, mz), len = Math.hypot(bx - ax, bz - az), ry = Math.atan2(bx - ax, bz - az) + Math.PI / 2;
      const isFront0 = ti === 0 && mz > a * 0.85 && Math.abs(mx) < 0.5;
      acc.add(k % 2 ? 'beam' : 'beam2', beam(V(ax, y + hh - 0.85, az), V(bx, y + hh - 0.85, bz), 0.30, 0.42));
      if (!isFront0 && k % 2 === 0) acc.add('door', box(Math.min(1.6, len * 0.5), Math.min(2.3, hh - 1.2), 0.12, mx * 1.01, y + Math.min(2.3, hh - 1.2) / 2 + 0.05, mz * 1.01, ry));
      dougongRow(acc, ax, az, bx, bz, y + hh - 0.62, mx / L, mz / L, dk, 11 * dk * 1.6, k);
    }
    const yc = y + hh - 0.62 + 10.6 * dk + 0.15, ae = a + over, last = ti === tiers - 1, aN = last ? 0 : a0 * (1 - shrink * (ti + 1));
    const run = last ? ae : ae - aN + 0.2;
    const prof = roofProfile(run, last ? [[over, 0.32], 0.6, 0.9, 1.15] : [[over, 0.32], 0.5], 0, 12);
    const r = polyRoof({ n, ae, yE: yc - over * 0.25, prof, lift: 0.45, ribW: 0.13, rib: 0.42 });
    acc.add(`tile${tile}`, r.tiles); if (r.ribs) acc.add(`rib${tile}`, r.ribs); acc.add(`ridge${tile}`, r.eaveEdge);
    for (const pts of r.ridges) acc.add(`ridge${tile}`, ridgeGeo(pts, 0.24, 0.24));
    if (!last) { poly(aN + 0.25, r.top - 0.3, 0.45, 'wood'); y = r.top + 0.15; }
    else { acc.add('gold', lathe([[0.7, 0], [0.55, 0.3], [0.35, 0.5], [0.5, 0.9], [0.48, 1.3], [0.2, 1.6], [0.32, 1.9], [0.24, 2.3], [0.3, 2.7], [0.12, 3.1], [0.16, 3.4], [0.001, 4.2]], 0, r.top - 0.2, 0, 12)); top = r.top + 4; }
  }
  return { acc, mats: matsOf(), post: finish(styleId), info: { kind: 'pagoda', tiers, top } };
}

/** đình bên mặt nước: bát giác (octa) / vuông một vành mái, ghế lan can, bảo đỉnh */
function pav(styleId, S, pv) {
  const st = ST[styleId], n = pv.octa ? 8 : 4, a = Math.min(2.7, Math.min(pv.w, pv.d) / 2 - 0.8);
  const r = cnPavilion({ n, a, colH: Math.max(3.2, pv.h), colD: 0.32, plinth: 0.5, tiers: styleId === 'cungdinh' ? 2 : 1, over: 1.2, tile: st.tile, dagong: 0, lift: st.lift });
  return { acc: r.acc, mats: matsOf(), post: finish(styleId), info: r.info };
}

/** cổng: phủ — môn lâu 3 gian (cửa giữa mở, 2 gian bên tường gạch + cửa sổ), mặt trước sát tường rào; biệt thự — cổng
 *  trụ gạch có mái ngói nhỏ (thùy hoa môn giản lược). Gốc = tâm khe cổng trên đường tường rào; nhà cổng lùi vào trong (−z). */
function gate(styleId, S, g) {
  const st = ST[styleId], acc = new Acc();
  if (g.villa) { // môn tráo (門罩): hai trụ vôi + mi đá + mũ ngói nhỏ hai mái vươn 0,5 m — kiểu cổng nhà Giang Nam / Hanok
    const w = g.w, ph = 2.9;
    for (const sx of [-1, 1]) { acc.add('brick', boxB(0.7, ph + 0.5, 0.8, sx * (w / 2 + 0.35), 0, 0)); acc.add('stone', boxB(0.8, 0.45, 0.9, sx * (w / 2 + 0.35), 0, 0)); }
    acc.add('stone', boxB(w + 1.4, 0.32, 0.8, 0, ph, 0));                       // mi cửa đá
    acc.add('col', boxB(w + 0.2, 0.18, 0.5, 0, ph - 0.18, 0));                  // xà cửa
    for (const sx of [-1, 1]) acc.add('marble', boxB(0.12, ph - 0.2, 0.86, sx * (w / 2 - 0.02), 0, 0)); // bó khung đá
    cnRoof(acc, { W: w + 1.4, D: 0.8, yCol: ph + 0.75, over: 0.5, roof: { type: 'gable', tile: st.tile, ridgeH: 0.28, lift: 0, fly: 0.1 }, wallT: 0.1 });
    return { acc, mats: matsOf(), post: finish(styleId), info: { kind: 'gate-v' } };
  }
  const bays = [Math.max(3.2, (g.w + 9 - 4.6) / 2), 4.6, Math.max(3.2, (g.w + 9 - 4.6) / 2)], D = 6.2;
  const r = cnHall({ acc, bays, D, plinth: 0.9, noPlatform: true, colH: 4.6, colD: 0.42, dagong: 0, frontDoors: 'center1', backDoors: false, roof: { type: 'xieshan', tile: st.tile, ridgeH: 0.7, beasts: styleId === 'cungdinh' ? 3 : 0, lift: st.lift, fly: st.fly } });
  // cổng là lối đi: đục vách sau gian giữa bằng cách dựng lại phần sau mở — cnHall đã đặt gạch; thay bằng nền + bậc hai phía
  const W = bays.reduce((a, b) => a + b, 0);
  platform(acc, { W: W + 1.6, D: D + 1.6, h: 0.9, stairs: [{ side: 1, cx: 0, w: 4.0 }, { side: -1, cx: 0, w: 4.0 }] });
  for (const k of acc.parts.keys()) for (const geo of acc.parts.get(k)) geo.translate(0, 0, -D / 2 - 0.8);
  // khe xuyên gian giữa (bỏ gạch / cửa ở vách sau giữa — đã dựng trong cnHall): lọc lại
  const ci = bays[1] / 2;
  for (const key of ['brick', 'door']) { const L = acc.parts.get(key); if (!L) continue; acc.parts.set(key, L.filter((geo) => { geo.computeBoundingBox(); const bb = geo.boundingBox; return !(bb.max.z < -D - 0.3 && bb.min.x > -ci - 0.05 && bb.max.x < ci + 0.05 && bb.min.y < 0.9 + 3.6); })); }
  // cửa giữa mở hẳn (bỏ hai cánh còn lại của bức bàn giữa mặt trước)
  { const L = acc.parts.get('door'); acc.parts.set('door', L.filter((geo) => { geo.computeBoundingBox(); const bb = geo.boundingBox; return !(Math.abs((bb.min.z + bb.max.z) / 2 + 0.8) < 0.3 && bb.min.x > -ci && bb.max.x < ci && bb.max.y < 0.9 + 3.8); })); }
  return { acc, mats: matsOf(), post: finish(styleId), info: { ...r.info, kind: 'gate' } };
}

export const FAMILY = { hall, tower, pav, gate };
