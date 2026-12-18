// ============================================================================
//  KIỂM VIỀN CHỐNG NỨT THEO ĐỘ LỆCH LOD (src/game/terrain-mesh.js › skirtDepths + chunkData) — 27/11/2026.
//  Lỗ hở nhìn xuyên ra nền xa ở vách núi Sơn Loa Đằng: viền thả cứng 10 m không che được khe giữa chunk mịn (72 ô) và
//  chunk thô (24 ô) nơi vách nhảy vài chục mét (tia qua khe chỉ trúng viền chunk thô bên kia: đỉnh đúng toạ độ ranh x = 1792,
//  một đỉnh thấp hơn đỉnh kia đúng 10 m, pháp tuyến thẳng đứng).
//    node scripts/test-game-terrain-skirt.mjs
// ============================================================================
import { chunkData, skirtDepths, SKIRT_MIN, SKIRT_PAD, CHUNK } from '../src/game/terrain-mesh.js';
import * as T from '../src/game/terrain.js';

let n = 0, bad = 0;
const check = (name, ok, note = '') => { n++; console.log(`${ok ? '✅' : '❌'} ${name}${note ? ' — ' + note : ''}`); if (!ok) bad++; };
const near = (a, b, e = 1e-6) => Math.abs(a - b) <= e;
const FLAT = SKIRT_MIN + SKIRT_PAD, cxOf = (x) => Math.floor((x + T.HALF) / CHUNK); // gốc chunk: x0 = −HALF + cx·CHUNK

// ---------- 1. hàm thuần skirtDepths ----------
const flat = skirtDepths(new Float32Array(25).fill(12), 24, null);
check('cạnh bằng phẳng: mọi đỉnh viền vẫn 10 m (+ 0,5 m dự phòng)', flat.length === 25 && flat.every((d) => near(d, FLAT)), `${flat[0]}`);
const flatSub = skirtDepths(new Float32Array(25).fill(12), 24, () => 12);
check('cạnh bằng phẳng, có mẫu giữa đoạn (bên mịn hơn cũng bằng): vẫn 10,5 m — không sâu thêm vô ích', flatSub.every((d) => near(d, FLAT)));
// (a) chunk bên THÔ hơn (mỗi 3 đỉnh): đỉnh của mình nhô 40 m trên đường thẳng nối hai đỉnh thô
const spike = Float32Array.from({ length: 13 }, (_, i) => (i % 3 === 1 ? 40 : 0)), ds = skirtDepths(spike, 12, null);
check('(a) bên thô hơn (tỉ lệ 3): đỉnh nhô 40 m trên cạnh thô → viền 40,5 m; đỉnh trùng đỉnh thô vẫn 10,5 m', near(ds[1], 40.5) && near(ds[4], 40.5) && near(ds[0], FLAT) && near(ds[3], FLAT) && near(ds[12], FLAT), [...ds].map((d) => d.toFixed(1)).join(' '));
const spike4 = Float32Array.from({ length: 17 }, (_, i) => (i % 4 === 2 ? 30 : 0)), d4 = skirtDepths(spike4, 16, null);
check('(a) bên thô hơn (tỉ lệ 4 — bậc high 32 ↔ 8): đỉnh nhô 30 m → viền 30,5 m', near(d4[2], 30.5) && near(d4[6], 30.5), `${d4[2]} · ${d4[6]}`);
const far = skirtDepths(Float32Array.from({ length: 9 }, (_, i) => (i % 3 === 1 ? 40 : 0)), 8, null);
check('chunk xa (8 ô) không có bậc thô hơn kề → không cộng độ lệch (a); không lấy mẫu → dốc thoải cũng không sâu thêm', far.length === 9 && far.every((d) => near(d, FLAT)), [...far].map((d) => d.toFixed(1)).join(' '));
// (b) chunk bên MỊN hơn: bề mặt mảnh tụt xuống dưới cạnh thẳng của mình
const base = new Float32Array(25).fill(20), dip = skirtDepths(base, 24, (t, f) => (t === 5 && near(f, 0.5) ? -5 : 20));
check('(b) bên mịn hơn: bề mặt mảnh tụt 25 m dưới cạnh thẳng ở đoạn [5, 6] → HAI đỉnh kề đều thả ≥ 25,5 m, đỉnh xa hơn không đổi', dip[5] >= 25.5 && dip[6] >= 25.5 && near(dip[4], FLAT) && near(dip[7], FLAT), `${dip[5]} · ${dip[6]}`);
const dipQ = skirtDepths(new Float32Array(25).fill(20), 24, (t, f) => (t === 2 && near(f, 0.25) ? -8 : 20));
check('(b) bên mịn hơn tỉ lệ 4: mẫu tại 1/4 cũng được lấy', dipQ[2] >= 28.5 && dipQ[3] >= 28.5, `${dipQ[2]}`);
const dipEnd = skirtDepths(base, 24, (t, f) => (t === 23 && near(f, 0.5) ? -3 : 20));
check('(b) đoạn cuối [23, 24]: đỉnh cuối chuỗi cũng thả theo', dipEnd[24] >= 23.5, `${dipEnd[24]}`);
const slope = skirtDepths(Float32Array.from({ length: 13 }, (_, i) => i * 5), 12, null);
check('dốc thẳng đều (không có mẫu): hai đầu mút trùng nhau → không sâu thêm (hồi quy: từng tính cả đầu mút)', slope.every((d) => near(d, FLAT)));
const both = skirtDepths(Float32Array.from({ length: 13 }, (_, i) => (i % 3 === 1 ? 40 : 0)), 12, (t, f) => (t === 6 && near(f, 0.5) ? -10 : 0));
check('(a) + (b) cùng lúc: đáy phải nằm dưới CẢ mức cạnh thô (0) lẫn điểm thấp của bề mặt mịn (−10) → 40 − (−10) = 50,5 m', near(both[7], 50.5) && both[6] >= 10.5 && both[8] >= 10.5, `${both[7]}`);
let subCalls = 0; skirtDepths(new Float32Array(25).fill(20), 24, () => { subCalls++; return 20; });
check('luôn lấy đủ 5 mẫu (1/4 · 1/3 · 1/2 · 2/3 · 3/4) mỗi đoạn, kể cả đoạn hai đầu ngang bằng (mép mesa cắt ngang giữa đoạn)', subCalls === 24 * 5, `${subCalls}`);
const mesa = skirtDepths(new Float32Array(25).fill(50), 24, (t, f) => (t === 9 && f > 0.3 && f < 0.7 ? -40 : 50));
check('(b) mesa: đoạn hai đầu cùng cao 50 nhưng giữa đoạn vạch xuống −40 → hai đỉnh kề thả ≥ 90,5 m (viền cũ 10 m để hở)', mesa[9] >= 90.5 && mesa[10] >= 90.5, `${mesa[9]} · ${mesa[10]}`);
check('mẫu giữa đoạn trả NaN → bỏ qua, không làm sâu âm hay NaN', (() => { const d = skirtDepths(Float32Array.from({ length: 25 }, (_, i) => i), 24, () => NaN); return d.every((v) => Number.isFinite(v) && near(v, FLAT)); })());

// ---------- 2. chunkData thật: viền của chunk dùng độ sâu tính được ----------
const seg = 24, d0 = chunkData(cxOf(0), cxOf(0), seg); // chunk chứa gốc toạ độ (sân Sơn Môn — phẳng)
const vs = seg + 1, ring = seg * 4, base0 = vs * vs;
// mỗi đỉnh viền n (= base0 + n) sao chép từ đỉnh vòng border[n]: drop = y(gốc) − y(viền). Đỉnh vòng của cạnh 0 là hàng j = 0
const dropsOf = (d, segL) => { const out = []; const vsl = segL + 1; for (let i = 0; i < segL; i++) out.push(d.pos[i * 3 + 1] - d.pos[(vsl * vsl + i) * 3 + 1]); return out; };
const dr0 = dropsOf(d0, seg);
check('chunkData: viền thả đúng theo độ sâu (cạnh 0: mỗi đỉnh ≥ 10,5 m)', dr0.every((x) => x >= FLAT - 1e-4 && Number.isFinite(x)), `min ${Math.min(...dr0).toFixed(2)} · max ${Math.max(...dr0).toFixed(2)} m`);
check('chunkData: báo skirtMax ≈ 10,5 ở khu sân phẳng', d0.skirtMax >= FLAT - 1e-4 && d0.skirtMax < 14, `${d0.skirtMax.toFixed(2)} m`);
// chunk mịn sát ranh x = 1792 (Sơn Loa Đằng, tia trúng viền chunk thô tại z = −2471) + chunk thô bên kia
const cxE = cxOf(1792 - 1), czE = cxOf(-2471);
const fine = chunkData(cxE, czE, 72), coarse = chunkData(cxE + 1, czE, 24);
check(`chunk mịn 72 ô (${cxE}, ${czE}) ở Sơn Loa Đằng: viền sâu hơn hẳn mức 10,5 m của địa hình bằng (che khe với chunk thô bên kia)`, fine.skirtMax > 13, `skirtMax ${fine.skirtMax.toFixed(1)} m · relief ${fine.relief.toFixed(0)} m`);
check('chunk thô 24 ô kề nó: viền cũng sâu hơn 10 m (che bề mặt mịn tụt xuống dưới cạnh thẳng)', coarse.skirtMax > 20, `skirtMax ${coarse.skirtMax.toFixed(1)} m`);
// chứng minh trực tiếp: ở ranh x = 1792, đáy viền chunk MỊN phải nằm dưới cạnh thẳng của chunk THÔ tại mọi đỉnh mịn của cạnh đó
{
  const stepF = CHUNK / 72, z0 = -T.HALF + czE * CHUNK;
  let worst = -Infinity, holesBefore = 0;
  for (let t = 0; t <= 72; t++) {
    const z = z0 + t * stepF, hF = fine.pos[(t * 73 + 72) * 3 + 1]; // đỉnh cạnh đông của chunk mịn: i = 72, j = t
    const jC = t / 3, j0 = Math.floor(jC), j1 = Math.min(24, j0 + 1), k = jC - j0;
    const hCoarseEdge = coarse.pos[(j0 * 25) * 3 + 1] * (1 - k) + coarse.pos[(j1 * 25) * 3 + 1] * k; // cạnh thô: i = 0, j = j0..j1 → đường thẳng
    const dev = hF - hCoarseEdge; if (dev > 10) holesBefore++; // viền cũ 10 m không phủ tới
    const skirtIdx = 73 * 73 + (72 + t) % 288; // đỉnh viền n = e·seg + t với e = 1 (cạnh i = seg đi +j)
    const bottom = fine.pos[skirtIdx * 3 + 1];
    worst = Math.max(worst, bottom - hCoarseEdge); // > 0 nghĩa là còn hở
  }
  check('ranh x = 1792: TRƯỚC đây có ≥ 1 đỉnh mịn nhô trên cạnh thô quá 10 m (nguyên nhân lỗ)', holesBefore > 0, `${holesBefore} đỉnh hở`);
  check('ranh x = 1792: SAU — đáy viền chunk mịn nằm dưới cạnh thô tại MỌI đỉnh của cạnh (khe được che; số = chỗ sát nhất)', worst < -0.4, `sát nhất ${(-worst).toFixed(1)} m`);
}
console.log(bad ? `❌ ${bad}/${n} kiểm tra trượt` : `✅ đủ ${n} kiểm tra viền chống nứt theo độ lệch LOD`);
process.exit(bad ? 1 : 0);
