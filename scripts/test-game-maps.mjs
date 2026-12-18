// ============================================================================
//  BẢN ĐỒ THEO VỊ TRÍ (src/game/interior-map) — test node THUẦN (không three, không trình duyệt):
//    node scripts/test-game-maps.mjs
//  A. nhận diện cấp: 265 khuôn viên · 836/836 tầng · lầu tiên phủ · phòng lưới · ngoài mọi thứ
//  B. cảnh: hình khối hữu hạn + nằm trong lô · LOD · mặt bằng tầng · đồ theo chủ nhà · fitView
//  C. nextState (chống rung)             D. renderer với ngữ cảnh giả (không mã thô, nhãn chống chồng)
//  E. i18n: mọi khoá có mục EXACT ở vi / en / zh   F. điểm nối map-ui.js (bản đã móc phục từ bộ nhớ)
//  G. bản đồ nhỏ chỉ vẽ lại khi khoá đổi   H. CSS tĩnh
//  Thiết kế: docs/designs/BAN-DO-BIET-PHU-VA-TANG-2026-11-25.md
// ============================================================================
import { register } from 'node:module';
register('./interior-map-node-loader.mjs', import.meta.url);        // map-ui.js ĐÃ MÓC trong bộ nhớ cho mục F
import { readFileSync } from 'node:fs';
import { estates } from '../src/game/mansions.js';
import { levelPoint } from '../src/game/estate-levels.js';
import { roomSpecs, exitOf, setHomeProvider, setRoomSpots, clearRoomSpots } from '../src/game/rooms.js';
import { changeEstateSlot, ESTATE_REMOVED } from '../src/game/estate-decor.js';
import { LEVELS, FH } from '../src/game/tienphu/tower.js';
import { FLOOR_THEMES } from '../src/game/tienphu/styles.js';
import { ITEM } from '../src/game/items.js';
import * as I from '../src/game/i18n.js';
import { EN_UI } from '../src/game/i18n/en-ui.js';
import { ZH_UI } from '../src/game/i18n/zh-ui.js';
import * as M from '../src/game/interior-map/model.js';
import * as R from '../src/game/interior-map/renderer.js';
import { K, TPL, floorLabel, towerFloorLabel, floorsText, sizeText } from '../src/game/interior-map/strings.js';
import { interiorMap } from '../src/game/interior-map/index.js';

let bad = 0, good = 0;
const check = (name, ok, note = '') => { console.log(`${ok ? '✅' : '❌'} ${name}${note ? ' — ' + note : ''}`); if (ok) good++; else bad++; };
const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const VN = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i;
const CJK = /[\u3400-\u9fff]/;

// ---------------------------------------------------------------- ngữ cảnh canvas giả: ghi lại lệnh
const cityBg = (g) => g.log.some((l) => l[0] === 'fillRect' && l[1] === '#2b3626');     // nền bản đồ thành phố của map-ui.js
const blitsOf = (g) => g.log.filter((l) => l[0] === 'drawImage').length;
const r3 = (v) => Math.round(v * 1000) / 1000;
function rec() {
  const log = [];
  const g = { log, fillStyle: '', strokeStyle: '', lineWidth: 1, font: '', textAlign: '', textBaseline: '', lineCap: '', lineJoin: '',
    save() {}, restore() {}, setTransform() {}, beginPath() {}, closePath() {}, clip() {}, clearRect() {},
    translate(x, y) { log.push(['translate', r3(x), r3(y)]); }, rotate(a) { log.push(['rotate', r3(a)]); },
    moveTo(x, y) { log.push(['moveTo', r3(x), r3(y)]); }, lineTo(x, y) { log.push(['lineTo', r3(x), r3(y)]); },
    arc(x, y, rr) { log.push(['arc', r3(x), r3(y), r3(rr)]); }, ellipse(x, y, a, b) { log.push(['ellipse', r3(x), r3(y), r3(a), r3(b)]); }, rect(x, y, w, h) { log.push(['rect', r3(x), r3(y), r3(w), r3(h)]); },
    fill() { log.push(['fill', g.fillStyle]); }, stroke() { log.push(['stroke', g.strokeStyle, g.lineWidth]); },
    fillRect(x, y, w, h) { log.push(['fillRect', g.fillStyle, r3(x), r3(y), r3(w), r3(h)]); }, strokeRect(x, y, w, h) { log.push(['strokeRect', g.strokeStyle, r3(x), r3(y), r3(w), r3(h)]); },
    fillText(t, x, y) { log.push(['fillText', String(t), r3(x), r3(y)]); }, strokeText(t) { log.push(['strokeText', String(t)]); },
    measureText(t) { return { width: String(t).length * (parseFloat(g.font) || 12) * 0.62 }; },
    setLineDash(a) { log.push(['setLineDash', a.join(',')]); },
    drawImage(cv, ...a) { log.push(['drawImage', cv ? cv.width : 0, cv ? cv.height : 0, ...a.map(r3)]); } };
  return g;
}
const fakeCanvas = () => { const cv = { width: 0, height: 0, _g: null, getContext() { return (cv._g ||= rec()); } }; return cv; };
const texts = (g) => g.log.filter((l) => l[0] === 'fillText').map((l) => l[1]);

const E = estates(), city = E.filter((m) => !m.heaven), tien = E.filter((m) => m.heaven);
const groundsOf = (m) => ({ level: 1, h: m.h, lot: m, floorKnown: true });
const EN = await I.loadLangPack('en'), ZH = await I.loadLangPack('zh');      // gói ngôn ngữ phải có trước khi vẽ (tx)

// ================================================================ A. nhận diện cấp
console.log('— A. nhận diện cấp');
check('265 khuôn viên: 16 biệt phủ + 240 biệt thự + 9 tiên phủ', E.length === 265 && city.filter((m) => m.kind === 'phu').length === 16 && city.filter((m) => m.kind === 'villa').length === 240 && tien.length === 9, `${E.length} khuôn viên`);
let floors = 0;
for (const m of city) for (const v of m.layout.levels || []) floors += v.floors.length;
check('836 tầng trên 256 khuôn viên trong thành (khớp dữ liệu)', floors === 836 && city.every((m) => m.layout.levels?.length >= 1), `${floors} tầng / ${city.length} khuôn viên`);

let gateOk = 0, inOk = 0;
for (const m of E) {
  if (M.detectWhere({ x: m.gate.x, z: m.gate.z, y3: 0 }).level === 0 && !M.covers({ x: m.gate.x, z: m.gate.z })) gateOk++;
  const l = m.toWorld(0, m.D / 2 - 1.5), w = M.detectWhere({ x: l.x, z: l.z, y3: m.heaven ? 0.3 : 0 });
  if (w.level === 1 && w.h === m.h && w.floorKnown) inOk++;
}
check('điểm cổng của 265 khuôn viên → cấp 0 (covers false); lùi 1,5 m vào trong → cấp 1', gateOk === 265 && inOk === 265, `${gateOk}/${inOk}`);

let okSpawn = 0, noY = 0, guessed = 0, nanOk = 0;
const spawnOf = (m, v, f) => levelPoint(m, v, f.portal.spawnX, f.portal.spawnZ);
for (const m of city) for (const v of m.layout.levels) for (const f of v.floors) {
  const p = spawnOf(m, v, f), w = M.detectWhere({ x: p.x, z: p.z, y3: f.y + 0.06, h: 0 });
  if (w.level === 2 && w.kind === 'building' && w.id === v.id && w.floorI === f.i && w.floorKnown && w.h === m.h && w.floorY === f.y) okSpawn++;
  const w2 = M.detectWhere({ x: p.x, z: p.z });
  if (w2.level === 1 && w2.floorKnown === false) noY++; else if (w2.level === 2) guessed++;
  for (const badY of [NaN, undefined, Infinity, 'x']) if (M.detectWhere({ x: p.x, z: p.z, y3: badY }).level !== 2) nanOk++;
}
check('836/836 điểm spawn (có y3) → đúng công trình + đúng tầng', okSpawn === 836, `${okSpawn}/836`);
check('không có y3 → 836/836 chỉ ra khuôn viên (floorKnown: false); không bao giờ ra tầng sai', noY === 836 && guessed === 0, `${noY}/836`);
check('y3 là NaN / undefined / Infinity / chuỗi → coi như chưa biết, không đoán tầng', nanOk === 836 * 4, `${nanOk}/3344`);

const m0 = city.find((m) => m.h === 0), main = m0.layout.levels.find((v) => v.id === 'main');
const seen = new Set(main.floors.map((f) => { const p = spawnOf(m0, main, f); return M.detectWhere({ x: p.x, z: p.z, y3: f.y + 0.06 }).floorI; }));
check('cùng một (x, z), 4 giá trị y3 → 4 tầng khác nhau (Chính Đường · Chu Tước Phủ, 4 tầng)', seen.size === 4 && main.floors.length === 4, [...seen].join(','));
{
  const top = main.floors[main.floors.length - 1], p = spawnOf(m0, main, top);
  check('đứng trên nóc nhà (cao hơn tầng trên cùng) → cấp 1, không phải tầng trong nhà', M.detectWhere({ x: p.x, z: p.z, y3: top.y + top.h + 1 }).level === 1);
  const low = main.floors[0], inq = m0.toWorld(main.b.x, main.b.z + main.b.d / 2 - 0.3);
  check('trong lòng dấu chân nhà nhưng thấp hơn sàn 0,36 m → cấp 1; đủ cao độ sàn → tầng trệt', M.detectWhere({ x: inq.x, z: inq.z, y3: 0 }).level === 1 && M.detectWhere({ x: inq.x, z: inq.z, y3: low.y }).floorI === 0);
}

let twOk = 0, deckOk = 0;
for (const m of tien) {
  const sp = m.tp.tower.spec, c = m.toWorld(m.tp.tower.x, m.tp.tower.z);
  for (let k = 0; k <= LEVELS; k++) {
    const w = M.detectWhere({ x: c.x, z: c.z, y3: sp.podium.y + k * FH + 0.1 });
    if (w.level === 2 && w.kind === 'tien-tower' && w.floorI === k && w.floorY === (k < LEVELS ? sp.floors[k].y : sp.deck.y)) twOk++;
    if (k === LEVELS && w.floorName === K.deck) deckOk++;
  }
}
let hallOk = 0, nHalls = 0;
for (const m of tien) for (const b of m.tp.buildings) {
  nHalls++;
  const p = m.toWorld(b.x, b.z);
  const w = M.detectWhere({ x: p.x, z: p.z, y3: b.plinth + 0.1 });
  if (w.level === 2 && w.kind === 'tien-hall' && w.id === b.id) hallOk++;
  if (M.detectWhere({ x: p.x, z: p.z, y3: b.plinth + 7 }).level === 1) hallOk++;
}
check('lầu tiên phủ: 9 phủ × 11 tầng (10 tầng + Vọng Đài) đều ra đúng tầng', twOk === 99 && deckOk === 9, `${twOk}/99`);
check(`sảnh tiên phủ: điểm gốc ${nHalls} điện → sơ đồ sảnh đúng điện; đứng trên mái → cấp 1`, hallOk === nHalls * 2, `${hallOk}/${nHalls * 2}`);
check('trong lầu tiên phủ mà chưa biết cao độ → chỉ ra khuôn viên', tien.every((m) => { const c = m.toWorld(m.tp.tower.x, m.tp.tower.z), w = M.detectWhere({ x: c.x, z: c.z }); return w.level === 1 && w.floorKnown === false; }));

const RS = roomSpecs();
let rOk = 0;
for (const r of RS) {
  const w = M.detectWhere({ x: r.origin.x, z: r.origin.z });
  if (w.level === 3 && w.room?.key === r.key) rOk++;
  const e = exitOf(r); if (M.detectWhere({ x: e.x, z: e.z }).level === 3) rOk++;
}
check('8.608 phòng lưới: tâm phòng + lối ra → cấp 3 đúng phòng', RS.length === 8608 && rOk === 8608 * 2, `${RS.length} phòng · ${rOk}/17216`);

check('ngoài mọi thứ: (0, 0) với / không y3, input rỗng → cấp 0; covers false', M.detectWhere({ x: 0, z: 0 }).level === 0 && M.detectWhere({ x: 0, z: 0, y3: 5 }).level === 0 && M.detectWhere(null).level === 0 && M.detectWhere({ x: NaN, z: 0 }).level === 0 && M.detectWhere({ x: 0, z: 'a' }).level === 0 && !M.covers(null) && !M.covers({}) && !M.covers({ x: 0, z: 0 }));
check('covers(player) nhận cả hàm lẫn object', interiorMap().covers(() => ({ x: m0.x, z: m0.z })) && !interiorMap().covers(() => ({ x: 0, z: 0 })));

let fr = 0;
for (const m of E) {
  const c = Math.cos(m.ry), s = Math.sin(m.ry);
  for (const [a, b] of [[1, 1], [1, -1], [-1, -1], [-1, 1]]) {
    const lx = a * (m.W / 2 - 2), lz = b * (m.D / 2 - 2), p = m.toWorld(lx, lz), w = M.detectWhere({ x: p.x, z: p.z, y3: m.heaven ? 0.3 : 0 });
    if (w.level === 1 && Math.abs(w.fx - (c * lx + s * lz)) < 1e-6 && Math.abs(w.fz - (-s * lx + c * lz)) < 1e-6 && Math.abs(w.fx - (p.x - m.x)) < 1e-6 && Math.abs(w.fz - (p.z - m.z)) < 1e-6) fr++;
  }
  const sc = M.sceneFor(groundsOf(m)), c2 = Math.abs(Math.cos(m.ry)), s2 = Math.abs(Math.sin(m.ry)), hx = c2 * m.W / 2 + s2 * m.D / 2, hz = s2 * m.W / 2 + c2 * m.D / 2;
  if (Math.abs(sc.bounds.x1 - 1 - hx) < 1e-6 && Math.abs(sc.bounds.z1 - 1 - hz) < 1e-6 && sc.rot === m.ry) fr++;
}
check('khung cấp 1 = trục thế giới: 265 × 4 góc lô trùng m.toWorld; khung cảnh = hộp bao của lô xoay', fr === 265 * 5, `${fr}/1325`);

// ================================================================ B. cảnh
console.log('— B. cảnh');
const KNOWN = new Set(['rect', 'poly', 'ellipse', 'dot', 'line', 'hatch', 'path', 'door', 'gate', 'ring', 'badge', 'icon', 'item', 'spot']);
function scanFinite(o, out, path) {
  if (typeof o === 'number') { if (!Number.isFinite(o)) out.push(path); return; }
  if (o && typeof o === 'object') for (const k of Object.keys(o)) scanFinite(o[k], out, `${path}.${k}`);
}
function pointsOf(p) {
  if (p.k === 'poly') return p.pts.map((q) => [q.x, q.z]);
  if (p.k === 'path') return p.pts;
  if (p.k === 'line') return [[p.x0, p.z0], [p.x1, p.z1]];
  if (p.k === 'rect' || p.k === 'hatch' || p.k === 'icon') {
    const c = Math.cos(p.ry || 0), s = Math.sin(p.ry || 0), hw = (p.w || 0) / 2, hd = (p.d || 0) / 2;
    return [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]].map(([a, b]) => [p.x + c * a + s * b, p.z - s * a + c * b]);
  }
  return [[p.x, p.z]];
}
const nonFinite = [], outside = [], unknownKind = [], empty = [];
for (const m of E) {
  const sc = M.sceneFor(groundsOf(m)), c = Math.cos(m.ry), s = Math.sin(m.ry);
  scanFinite(sc.prims, nonFinite, `lot${m.h}`); scanFinite(sc.labels, nonFinite, `lot${m.h}.labels`); scanFinite(sc.hit, nonFinite, `lot${m.h}.hit`);
  for (const p of sc.prims) {
    if (!KNOWN.has(p.k)) unknownKind.push(`${m.h}:${p.k}`);
    const pts = pointsOf(p);
    for (const [fx, fz] of pts) { const lx = c * fx - s * fz, lz = s * fx + c * fz; if (Math.abs(lx) > m.W / 2 + 0.85 || Math.abs(lz) > m.D / 2 + 0.85) outside.push(`${m.h}:${p.role || p.k}@${lx.toFixed(1)},${lz.toFixed(1)}`); }   // góc chỉ lố tối đa nửa bề dày tường rào (0,8 m)
    { const [fx, fz] = pts.reduce((acc, q) => [acc[0] + q[0] / pts.length, acc[1] + q[1] / pts.length], [0, 0]), lx = c * fx - s * fz, lz = s * fx + c * fz; if (Math.abs(lx) > m.W / 2 + 0.05 || Math.abs(lz) > m.D / 2 + 0.05) outside.push(`${m.h}:TÂM ${p.role || p.k}@${lx.toFixed(1)},${lz.toFixed(1)}`); }
  }
  if (sc.prims.length < 5 || sc.list.length < 1 || sc.hit.length < 1) empty.push(m.h);
}
check('265 cảnh khuôn viên: mọi số hữu hạn (không NaN / Infinity)', nonFinite.length === 0, nonFinite.slice(0, 3).join(' ') || '0 lỗi');
check('265 cảnh khuôn viên: tâm mọi hình khối nằm trong lô; góc chỉ lố tối đa nửa bề dày tường rào (0,85 m)', outside.length === 0, `${outside.length} ngoài: ${outside.slice(0, 4).join(' · ')}`);
check('cảnh chỉ dùng loại hình khối đã biết; mỗi lô có ≥ 5 hình khối, danh sách công trình, vùng chạm', unknownKind.length === 0 && empty.length === 0, unknownKind.slice(0, 3).join(' ') + empty.slice(0, 3).join(','));

const big = tien.find((m) => m.h === 288), sb = M.sceneFor(groundsOf(big));
const lodLow = sb.prims.filter((p) => (p.lod || 0) <= 0.3).length;
check('tiên phủ lớn nhất (Hạo Thiên Phủ, h 288) ≈ 1.150 hình khối; LOD < 0,35 px/m còn < 80', sb.prims.length >= 1100 && sb.prims.length <= 1300 && lodLow < 80, `${sb.prims.length} → ${lodLow}`);
const lot0 = M.sceneFor(groundsOf(m0));
check('biệt thự nhỏ (h 16) < 30 hình khối; Chu Tước Phủ có nhà, tháp, đình, nước, cổng, rào, lối', M.sceneFor(groundsOf(city.find((m) => m.h === 16))).prims.length < 30 && ['main', 'wing', 'tower', 'pav', 'water', 'gate', 'fence', 'path', 'mound', 'tree'].every((role) => lot0.prims.some((p) => p.role === role)));

let wallsMin = 1e9, doorBad = 0, upMiss = 0, downMiss = 0, portalBad = 0, slotBad = 0, headerBad = 0, fNonFinite = [];
const icons = (sc) => sc.prims.filter((p) => p.k === 'icon');
for (const m of city) for (const v of m.layout.levels) for (const f of v.floors) {
  const sc = M.sceneFor(M.previewWhere(m, 'building', v.id, f.i));
  scanFinite(sc.prims, fNonFinite, `floor${m.h}/${v.id}/${f.i}`);
  wallsMin = Math.min(wallsMin, sc.prims.filter((p) => p.k === 'line' && p.role === 'wall').length);
  const doors = sc.prims.filter((p) => p.k === 'door');
  if (f.i === 0 ? !doors.some((d) => d.out > 0 && Math.abs(d.w - 2.4) < 0.01) : doors.some((d) => d.out > 0)) doorBad++;   // cửa trước: chỉ tầng trệt, rộng 2,4 m
  if ((f.i === 0 && !!v.b.back) !== doors.some((d) => d.out < 0)) doorBad++;                                                // cửa sau: chỉ tầng trệt, khi và chỉ khi b.back
  const up = sc.prims.some((p) => p.k === 'badge' && p.up), down = sc.prims.some((p) => p.k === 'badge' && !p.up);
  if (f.i < v.floors.length - 1 && !up) upMiss++;
  if (f.i > 0 && !down) downMiss++;
  if (sc.prims.some((p) => p.k === 'ring') !== v.floors.length > 1) portalBad++;
  if (icons(sc).length !== f.slots.length) slotBad++;
  if (sc.prims.some((p) => p.k === 'line' && p.role === 'wall' && Math.abs(p.z0 - v.b.d / 2) < 0.01 && Math.abs(p.x0) < 1.3 && Math.abs(p.x1) < 1.3)) headerBad++;   // lanh tô không bị vẽ thành vách kín cửa
}
check('836 mặt bằng tầng: mọi số hữu hạn, vạch vách ≥ 4 nét', fNonFinite.length === 0 && wallsMin >= 4, `ít nhất ${wallsMin} nét vách`);
check('cửa trước chỉ ở tầng trệt (2,4 m); cửa sau khi và chỉ khi nhà có cửa sau', doorBad === 0, `${doorBad} sai`);
check('thang: có LÊN ở mọi tầng trừ tầng nóc, có XUỐNG ở mọi tầng trừ tầng trệt', upMiss === 0 && downMiss === 0, `${upMiss}/${downMiss} thiếu`);
check('cổng dịch chuyển chỉ ở công trình nhiều tầng; lanh tô trên cửa không vẽ thành vạch', portalBad === 0 && headerBad === 0, `${portalBad}/${headerBad} sai`);
check('đồ nội thất vẽ đúng số món của dữ liệu (chưa có chủ nhà bài trí)', slotBad === 0, `${slotBad} sai`);

// đồ theo trạng thái thật của chủ nhà
{
  const f = main.floors[1], base = M.sceneFor(M.previewWhere(m0, 'building', 'main', 1)), n0 = icons(base).length;
  const rm = f.slots[3], ov = f.slots[5], s0 = f.slots[0];
  const at = (sc, sl) => icons(sc).find((p) => Math.abs(p.x - sl.x) < 1e-9 && Math.abs(p.z - sl.z) < 1e-9);
  setHomeProvider(() => ({ opts: changeEstateSlot('', rm.index, ESTATE_REMOVED), slotKinds: { [ov.index]: 'bed' }, items: [] }));
  const sc2 = M.sceneFor(M.previewWhere(m0, 'building', 'main', 1));
  check('chủ nhà cất 1 món → bản đồ vẽ ít đúng 1 món; đổi loại 1 món → icon đổi loại; khoá cảnh đổi', icons(sc2).length === n0 - 1 && !at(sc2, rm) && at(sc2, ov)?.kind === 'bed' && at(base, ov)?.kind !== 'bed' && sc2.key !== base.key, `${n0} → ${icons(sc2).length}`);
  setHomeProvider(() => ({ opts: '', slotKinds: null, items: [{ i: Object.keys(ITEM)[0], k: f.k, x: s0.x, z: s0.z, u: 1, r: 0 }] }));
  const sc3 = M.sceneFor(M.previewWhere(m0, 'building', 'main', 1));
  check('chủ nhà bày món đè lên ô đồ → ô đó ẩn, món đã bày hiện (như mansion3d.computeSuppressedSlots)', icons(sc3).length === n0 - 1 && !at(sc3, s0) && sc3.prims.some((p) => p.k === 'item' && p.x === s0.x && p.z === s0.z) && sc3.hit.some((h) => h.kind === 'item'));
  setHomeProvider(() => ({ mode: 'sale', items: [], couplet: 0 }));
  check('trả về như cũ → cảnh giống cảnh gốc (cùng khoá cache)', M.sceneFor(M.previewWhere(m0, 'building', 'main', 1)) === base);
}

let tws = 0; const twBad = [];
for (const m of tien) for (let k = 0; k <= LEVELS; k++) {
  const sc = M.sceneFor({ level: 2, h: m.h, lot: m, kind: 'tien-tower', id: 'tower', floorI: k }), spec = m.tp.tower.spec;
  scanFinite(sc.prims, twBad, `tower${m.h}/${k}`);
  const walls = sc.prims.filter((p) => p.k === 'line' && p.role === 'wall').length, gal = k < LEVELS && spec.floors[k].gal;
  const want = k === LEVELS ? 0 : spec.n + ((k === 0 || gal) ? 1 : 0) + (gal ? 1 : 0);
  const up = sc.prims.some((p) => p.k === 'badge' && p.up), down = sc.prims.some((p) => p.k === 'badge' && !p.up), pad = sc.prims.some((p) => p.k === 'ring' && p.tone === 'magic');
  const podiumSteps = sc.prims.some((p) => p.k === 'line' && p.role === 'step' && p.z0 > spec.floors[0].a);
  if (walls !== want || up !== k < LEVELS || down !== k > 0 || !pad || sc.floors.length !== 11 || sc.rot !== m.ry || sc.floorI !== k || podiumSteps !== k === 0) twBad.push(`${m.h}/${k}: vách ${walls}/${want}`);
  else tws++;
}
check('lầu tiên phủ: 9 × 11 mặt bằng — vách đa giác đúng đặc tả, cửa trước / sau, LÊN / XUỐNG, thang phép, Vọng Đài không vách', tws === 99 && twBad.length === 0, twBad.slice(0, 3).join(' · ') || '99/99');
check('Vọng Đài = tầng thứ 11 của lầu tiên phủ (10 tầng + Vọng Đài)', M.previewWhere(tien[0], 'tien-tower', 'tower', 99).floorI === LEVELS && M.sceneFor(M.previewWhere(tien[0], 'tien-tower', 'tower', 99)).deck === true);
check('sảnh tiên phủ vẽ SƠ ĐỒ (dấu chân + nền / bậc), không có vách', (() => { const z = tien[0].halls[0], sc = M.sceneFor(M.previewWhere(tien[0], 'tien-hall', z.id)); return sc.kind === 'tien-hall' && sc.prims.some((p) => p.role === 'foot') && !sc.prims.some((p) => p.role === 'wall') && sc.labels.some((l) => l.text === K.schematic); })());

// phòng lưới
{
  const shop = RS.find((r) => r.key === 'shop:0'), sc = M.sceneFor({ level: 3, room: shop });
  const room = sc.prims.find((p) => p.role === 'room'), door = sc.prims.find((p) => p.k === 'door');
  const baseOk = room && room.w === shop.w && room.d === shop.d && door && door.z === shop.d / 2 && door.out === 1 && !sc.prims.some((p) => p.k === 'spot') && sc.labels.some((l) => l.text === K.exit);
  setRoomSpots(shop.key, [{ id: 'owner', kind: 'owner', name: 'Thầy A', verb: 'Hỏi', x: shop.origin.x, z: shop.origin.z - 2, r: 1.1 }, { id: 'w:1', kind: 'ware', name: 'Bình B', verb: 'Xem', x: shop.origin.x + 4, z: shop.origin.z + 2, r: 0.8 }]);
  const sc2 = M.sceneFor({ level: 3, room: shop });
  clearRoomSpots(shop.key);
  const sc3 = M.sceneFor({ level: 3, room: shop });
  check('phòng lưới: viền phòng + lối ra ở +z; điểm tương tác hiện khi nội thất đã dựng, thêm / bớt là khoá cảnh đổi', !!baseOk && sc2 !== sc && sc2.prims.filter((p) => p.k === 'spot').length === 2 && sc2.hit.length === 2 && sc3 !== sc2 && !sc3.prims.some((p) => p.k === 'spot'));
}
const fits = (sc, w, h) => { const v = M.fitView(sc, w, h, 12), X = (x) => w / 2 + (x - v.cx) * v.s, Y = (z) => h / 2 + (z - v.cz) * v.s; return v.s > 0 && X(sc.bounds.x0) >= 11.5 && X(sc.bounds.x1) <= w - 11.5 && Y(sc.bounds.z0) >= 11.5 && Y(sc.bounds.z1) <= h - 11.5; };
const samples = [lot0, sb, M.sceneFor(groundsOf(city.find((m) => m.h === 16))), M.sceneFor(M.previewWhere(m0, 'building', 'main', 2)), M.sceneFor(M.previewWhere(tien[0], 'tien-tower', 'tower', 3)), M.sceneFor({ level: 3, room: RS[0] })];
check('fitView: cảnh vừa khung ở 132×132 · 960×720 · 390×470 (khuôn viên, tiên phủ, biệt thự, mặt bằng, lầu, phòng)', [[132, 132], [960, 720], [390, 470]].every(([w, h]) => samples.every((sc) => fits(sc, w, h))));
check('previewWhere: xem trước đúng công trình / tầng, kẹp tầng lầu, id lạ → null; where giả không có toạ độ người chơi', M.previewWhere(m0, 'building', 'main', 2).floorI === 2 && M.previewWhere(m0, 'building', 'nope', 0) === null && M.previewWhere(tien[0], 'tien-tower', 'tower', 99).floorI === LEVELS && M.previewWhere(m0, 'building', 'main', 1).fx === undefined);

// ================================================================ C. nextState
console.log('— C. nextState');
const G = groundsOf(m0);
const P1 = { ...spawnOf(m0, main, main.floors[1]), y3: main.floors[1].y + 0.06 }, P2 = { ...spawnOf(m0, main, main.floors[2]), y3: main.floors[2].y + 0.06 };   // «người chơi» đứng ở điểm spawn cổng tầng 2 / tầng 3
const F1 = M.detectWhere(P1), F2 = M.detectWhere(P2);
const same = M.nextState({ where: F1, pending: null }, F1);
check('cùng nơi (y nguyên) → changed false, redraw false', same.changed === false && same.redraw === false && same.where === F1);
const up = M.nextState({ where: F1, pending: null }, F2);
check('đổi tầng trong cùng công trình → nhận ngay, đúng 1 lần redraw', up.changed && up.redraw && up.where.floorI === 2 && up.pending === null && M.nextState(up, F2).redraw === false);
const glitch = M.nextState({ where: G, pending: null }, F1);
check('1 mẫu lấp lánh đơn lẻ (sát mép vách, cùng lô) → KHÔNG đổi cảnh', glitch.changed === false && glitch.redraw === false && glitch.where === G && glitch.pending === F1);
const other = M.nextState(glitch, G);
check('mẫu thứ hai khác mẫu chờ → vẫn giữ cảnh cũ, không nhấp nháy', other.changed === false && other.redraw === false && other.where === G);
const second = M.nextState(glitch, F1);
check('2 mẫu liên tiếp giống nhau → nhận, đúng 1 lần redraw', second.changed && second.redraw && second.where === F1 && M.nextState(second, F1).redraw === false);
check('ra khỏi lô / sang lô khác / vào phòng → nhận ngay (không kề nhau, không thể là nhiễu)', M.nextState({ where: F1, pending: null }, { level: 0 }).changed && M.nextState({ where: F1, pending: null }, groundsOf(city[1])).changed && M.nextState({ where: F1, pending: null }, { level: 3, room: RS[0] }).changed && M.nextState(null, G).changed);
check('chống rung chỉ áp cho khuôn viên ↔ trong nhà CÙNG lô (nhà lô khác nhận ngay)', M.nextState({ where: G, pending: null }, M.previewWhere(city[1], 'building', 'main', 0)).changed === true);

// ================================================================ D. renderer
console.log('— D. renderer');
const RAW = /^(pond|lotus|pool|canal|parterre|zen|lawn|stone|brick|gravel|wood|ellipse|rect|hedge|fountain|rock)$/i;
let rawHit = [], diacEn = 0, diacZh = 0, noCjk = 0, viBad = 0;
for (const m of E) {
  const sc = M.sceneFor(groundsOf(m)), v = M.fitView(sc, 976, 720, 24);
  for (const lang of ['vi', 'en', 'zh']) {
    const g = rec(); R.drawScene(g, sc, v, { lang });
    for (const t of texts(g)) {
      if (RAW.test(t.trim())) rawHit.push(`${lang}:${t}`);
      if (lang === 'en' && (VN.test(t) || CJK.test(t))) diacEn++;
      if (lang === 'zh' && VN.test(t)) diacZh++;
      if (lang === 'zh' && !CJK.test(t)) noCjk++;
      if (lang === 'vi' && CJK.test(t)) viBad++;
    }
  }
}
check('renderer: không fillText mã thô (pond / stone / ellipse…) ở cả 3 ngôn ngữ — 265 cảnh', rawHit.length === 0, rawHit.slice(0, 4).join(' · ') || '0 mã thô');
check('tiếng Anh không sót dấu Việt / chữ Hán; tiếng Trung có chữ Hán, không sót chữ Việt; tiếng Việt không lẫn chữ Hán', diacEn === 0 && diacZh === 0 && noCjk === 0 && viBad === 0, `en ${diacEn} · zh ${diacZh}/${noCjk} · vi ${viBad}`);
{
  const g1 = rec(); R.drawScene(g1, lot0, { cx: 0, cz: 0, s: 0.3, w: 132, h: 132 }, { lang: 'vi' });
  const g2 = rec(); R.drawScene(g2, lot0, { cx: 0, cz: 0, s: 0.3, w: 600, h: 600 }, { lang: 'vi' });
  check('bản đồ nhỏ (mini) không vẽ nhãn; tỉ lệ quá nhỏ không vẽ nhãn (chữ không bao giờ < 12 px)', texts(g1).length === 0 && texts(g2).length === 0 && g1.log.length > 5);
  const g3 = rec(); R.drawScene(g3, lot0, M.fitView(lot0, 976, 720, 24), { lang: 'vi' });
  const t3 = texts(g3);
  check('bản đồ lớn Chu Tước Phủ: đủ tên 3 nhà + tháp + đình + cổng chính + cổng phụ (biệt phủ có cửa hậu)', ['Chính Đường', 'Đông Sương', 'Tây Sương', 'Vọng Tiên Lâu', 'Thủy Tạ Ngự Hồ', K.mainGate].every((n) => t3.includes(n)) && t3.includes(K.sideGate), t3.join(' | ').slice(0, 120));
  const g4 = rec(); R.drawScene(g4, lot0, { cx: 0, cz: 0, s: 1.5, w: 600, h: 600 }, { lang: 'vi' });
  check('nhãn không vừa chỗ để thì bỏ (chống đè nhau)', !texts(g4).includes('Đông Sương') && !texts(g4).includes('Chính Đường'), texts(g4).join(' | ').slice(0, 80) || '(không nhãn)');
}
{
  const gLow = rec(), gHi = rec();
  R.drawScene(gLow, sb, { cx: 0, cz: 0, s: 0.2, w: 132, h: 132 }, { mini: true, lang: 'vi' });
  R.drawScene(gHi, sb, { cx: 0, cz: 0, s: 1.3, w: 900, h: 900 }, { mini: true, lang: 'vi' });
  const nLow = gLow.log.length, nHi = gHi.log.length;
  check('LOD theo tỉ lệ: Hạo Thiên Phủ ở 0,2 px/m < 320 lệnh, ở 1,3 px/m gấp > 4 lần (cây + đèn trở lại)', nLow < 320 && nHi > 4 * nLow, `${nLow} → ${nHi}`);
  const gView = rec(); R.drawScene(gView, sb, { cx: 0, cz: 0, s: 1.3, w: 900, h: 900, }, { mini: true, lang: 'vi' });
  check('cắt theo khung nhìn: vẫn 1.225 hình khối nhưng chỉ vẽ phần thấy (pan sang góc lô → ít lệnh hơn)', (() => { const gPan = rec(); R.drawScene(gPan, sb, { cx: 250, cz: 250, s: 1.3, w: 300, h: 300 }, { mini: true, lang: 'vi' }); return gPan.log.length < gView.log.length / 2 && gView.log.length > 1000; })(), `${gView.log.length} lệnh toàn cảnh → ${(() => { const gPan = rec(); R.drawScene(gPan, sb, { cx: 250, cz: 250, s: 1.3, w: 300, h: 300 }, { mini: true, lang: 'vi' }); return gPan.log.length; })()}`);
}
let f2, v;
{
  f2 = M.sceneFor(M.previewWhere(m0, 'building', 'main', 1)); v = M.fitView(f2, 976, 720, 40);
  const vs = v.s * 1.5, gv = rec(), ge = rec(), gz = rec();
  R.drawScene(gv, f2, { ...v, s: vs }, { lang: 'vi' }); R.drawScene(ge, f2, { ...v, s: vs }, { lang: 'en' }); R.drawScene(gz, f2, { ...v, s: vs }, { lang: 'zh' });
  const tv = texts(gv), te = texts(ge), tz = texts(gz), t0 = texts((() => { const g = rec(); R.drawScene(g, M.sceneFor(M.previewWhere(m0, 'building', 'main', 0)), { ...v, s: vs }, { lang: 'vi' }); return g; })());
  check('mặt bằng tầng 2: có cả LÊN và XUỐNG + cổng dịch chuyển, đổi theo ngôn ngữ', tv.includes(K.up) && tv.includes(K.down) && tv.includes(K.portal) && te.includes('UP') && te.includes('DOWN') && te.includes('Teleport portal') && tz.includes('上行') && tz.includes('传送门'), `${tv.join('|')} / ${te.join('|')} / ${tz.join('|')}`);
  check('tầng trệt có CỬA VÀO + CỬA SAU; tầng 2 không có cửa ra ngoài', t0.includes(K.door) && t0.includes(K.backDoor) && !tv.includes(K.door) && !tv.includes(K.backDoor), t0.join('|'));
  check('sàn mặt bằng sáng, vạch vạch mực đậm (tương phản cao ở bản đồ nhỏ 112 px)', gv.log.some((l) => l[0] === 'fillRect' && l[1] === R.C.slab) && gv.log.some((l) => l[0] === 'stroke' && l[1] === R.C.ink) && gv.log.some((l) => l[0] === 'fill' && l[1] === R.C.up) && gv.log.some((l) => l[0] === 'fill' && l[1] === R.C.down));
}
{
  const g = rec(); R.drawYou(g, 100, 100, 0, 1); const tip = g.log[0];
  const g2 = rec(); R.drawYou(g2, 100, 100, Math.PI / 2, 2); const tip2 = g2.log[0];
  check('mũi tên «bạn đang ở đây»: h = 0 mũi chỉ +z (xuống màn hình), h = π/2 mũi chỉ +x — cùng quy ước map-ui.js', tip[1] === 100 && tip[2] === 108 && tip2[1] === 116 && Math.abs(tip2[2] - 100) < 1e-6);
  const g3 = rec(); R.drawHighlight(g3, { cx: 0, cz: 0, s: 10, w: 100, h: 100 }, { x: 1, z: 1, hw: 1, hd: 1 });
  R.drawDecor(g3, lot0, { cx: 0, cz: 0, s: 10, w: 976, h: 720 }, { lang: 'en' });
  const g4 = rec(); R.drawDecor(g4, f2, { cx: 0, cz: 0, s: 0.01, w: 20, h: 20 }, { lang: 'en' });
  check('viền chọn + la bàn + thước tỉ lệ vẽ được; la bàn Anh ghi N; khung quá nhỏ bỏ trang trí', g3.log.some((l) => l[0] === 'setLineDash') && texts(g3).includes('N') && g3.log.some((l) => l[0] === 'fillText' && /^\d+ m$/.test(l[1])) && g4.log.length === 0, texts(g3).join('|'));
}
{
  const vw = M.fitView(sb, 976, 720, 24), g = rec(), N = 20, t0 = performance.now();
  for (let i = 0; i < N; i++) R.drawScene(g, sb, vw, { lang: 'vi' });
  const ms = (performance.now() - t0) / N;
  console.log(`   (đo) dựng lớp tĩnh Hạo Thiên Phủ 976×720: ${ms.toFixed(2)} ms/lần — ngữ cảnh giả, chỉ để tham khảo)`);
  check('dựng lớp tĩnh cảnh lớn nhất (Hạo Thiên Phủ, 976×720) < 8 ms — ngữ cảnh giả', ms < 8, `${ms.toFixed(2)} ms/lần`);
}

// ================================================================ E. i18n
console.log('— E. i18n');
const keys = Object.values(K);
const missEn = keys.filter((k) => !has(EN_UI, k)), missZh = keys.filter((k) => !has(ZH_UI, k));
const packMiss = keys.filter((k) => !has(EN.exact, k) || !has(ZH.exact, k) || EN.exact[k] !== EN_UI[k] || ZH.exact[k] !== ZH_UI[k]);
const badEn = keys.filter((k) => has(EN_UI, k) && (VN.test(EN_UI[k]) || CJK.test(EN_UI[k]) || !EN_UI[k].trim()));
const badZh = keys.filter((k) => has(ZH_UI, k) && (VN.test(ZH_UI[k]) || !CJK.test(ZH_UI[k])));
const sameKey = keys.filter((k) => has(EN_UI, k) && EN_UI[k] === k);
check(`mọi khoá giao diện của module (${keys.length} khoá K) có mục EXACT trong en-ui.js và zh-ui.js, gói ngôn ngữ dùng đúng mục đó`, missEn.length === 0 && missZh.length === 0 && packMiss.length === 0, [...new Set([...missEn, ...missZh, ...packMiss])].slice(0, 6).join(' · ') || `${keys.length}/${keys.length}`);
check('bản Anh không còn tiếng Việt / chữ Hán / rỗng; bản Trung có chữ Hán, không còn tiếng Việt', badEn.length === 0 && badZh.length === 0, [...badEn, ...badZh].slice(0, 5).map((k) => `${k}→${EN_UI[k] || ZH_UI[k]}`).join(' · ') || 'sạch');
check('không khoá nào bị «dịch» thành chính nó', sameKey.length === 0, sameKey.slice(0, 4).join(' · '));
const tplBad = Object.entries(TPL).filter(([, t]) => !(t.vi && t.en && t.zh)).map(([k]) => k);
check(`bảng số động TPL (${Object.keys(TPL).length}) đủ vi / en / zh`, tplBad.length === 0, tplBad.join(','));
check('nhãn tầng: vi «Tầng trệt / Tầng 3» · en «Ground Floor / Floor 3» · zh「一层 / 第3层」; nóc lầu tiên phủ = Vọng Đài', floorLabel(0, 'vi') === 'Tầng trệt' && floorLabel(2, 'vi') === 'Tầng 3' && floorLabel(0, 'en') === 'Ground Floor' && floorLabel(2, 'en') === 'Floor 3' && floorLabel(2, 'zh') === '第3层' && towerFloorLabel(10, 'vi') === 'Vọng Đài' && towerFloorLabel(10, 'en') === 'Viewing Terrace' && towerFloorLabel(0, 'zh') === '第1层');
check('số tầng / kích thước: 1 floor · 4 floors · 4 层 · 144 × 112 米', floorsText(1, 'en') === '1 floor' && floorsText(4, 'en') === '4 floors' && floorsText(4, 'zh') === '4 层' && floorsText(4, 'vi') === '4 tầng' && sizeText(144, 112, 'zh') === '144 × 112 米' && sizeText(144.04, 112, 'en') === '144 × 112 m');
// tên dữ liệu mà module vẽ
const names = new Set(), villaNames = new Set();
for (const m of E) {
  const sc = M.sceneFor(groundsOf(m));
  if (m.kind === 'villa') villaNames.add(m.name); else names.add(m.name);
  for (const l of sc.labels) if (l.text) names.add(l.text);
  for (const it of sc.list) names.add(it.name);
  if (!m.heaven) for (const vv of m.layout.levels) { names.add(vv.b.name); for (const f of vv.floors) names.add(f.name); }
}
for (const t of FLOOR_THEMES) names.add(t.name);
const dataMiss = [...names].filter((n) => !has(EN.exact, n) || !has(ZH.exact, n));
const villaBad = [...villaNames].filter((n) => I.tx(n, 'en') === n || I.tx(n, 'zh') === n || VN.test(I.tx(n, 'en')));
check(`tên dữ liệu khuôn viên / nhà / tầng / đình / lầu tiên phủ (${names.size} chuỗi) có mục EXACT ở en + zh`, dataMiss.length === 0, dataMiss.slice(0, 8).join(' · ') || `${names.size}/${names.size}`);
check(`240 tên biệt thự «… Uyển số N» được dịch (mẫu có sẵn của game) ở en + zh`, villaBad.length === 0, villaBad.slice(0, 3).join(' · ') || `${villaNames.size}/240`);
check('nhãn nơi đang đứng: vi / en / zh không lẫn ngôn ngữ', !VN.test(M.whereLabel(F1, 'en')) && !VN.test(M.sceneSub(lot0, 'en')) && CJK.test(M.whereLabel(F1, 'zh')) && M.whereLabel(F1, 'vi') === 'Chính Đường · Tầng 2' && M.whereLabel(G, 'vi') === 'Chu Tước Phủ' && M.whereLabel({ level: 0 }, 'vi') === '', `${M.whereLabel(F1, 'en')} · ${M.whereLabel(F1, 'zh')} · ${M.sceneSub(lot0, 'zh')}`);

// ================================================================ F. điểm nối map-ui.js (bản đã móc phục từ bộ nhớ)
console.log('— F. điểm nối map-ui.js');
const ORIG = await import('../src/game/map-ui.js?orig=1'), HOOKED = await import('../src/game/map-ui.js');
{
  const view = { cx: 0, cz: 0, s: 0.55, w: 132, h: 132 }, opt = { player: { x: 0, z: 0, h: 0, y3: 0 }, others: [], pin: null, questPin: null, inHeaven: false, curRoomKey: null, canFly: false, mini: true, layers: new Set() };
  const gA = rec(), gB = rec(); ORIG.drawMap(gA, { ...view }, { ...opt }); HOOKED.drawMap(gB, { ...view }, { ...opt });
  check('người chơi ở (0, 0): drawMap(mini) SAU MÓC phát đúng danh sách lệnh như TRƯỚC (bản đồ thành phố không đổi)', JSON.stringify(gA.log) === JSON.stringify(gB.log) && gB.log.length > 200, `${gA.log.length} lệnh`);
  const gC = rec(), gD = rec(), bigV = { cx: 0, cz: 0, s: 0.9, w: 960, h: 720 };
  ORIG.drawMap(gC, { ...bigV }, { ...opt, mini: false }); HOOKED.drawMap(gD, { ...bigV }, { ...opt, mini: false });
  check('bản đồ lớn thành phố (không mini) ở (0, 0): không đổi gì', JSON.stringify(gC.log) === JSON.stringify(gD.log) && gD.log.length > 500);
  const gE = rec(), gE0 = rec(); HOOKED.drawMap(gE, { ...view }, { ...opt, player: undefined }); ORIG.drawMap(gE0, { ...view }, { ...opt, player: undefined });
  check('không có player → không uỷ quyền, không lỗi (như bản gốc)', cityBg(gE) && gE.log.length > 100 && JSON.stringify(gE.log) === JSON.stringify(gE0.log));

  const IM = interiorMap(), p = m0.toWorld(0, 30), gp = { x: p.x, z: p.z, y3: 0, h: 0.4 };
  check('covers: trong khuôn viên true, ngoài false; levelOf: biệt phủ = 1, tầng 2 = 2, (0, 0) = 0, phòng = 3', IM.covers(gp) && !IM.covers({ x: 0, z: 0 }) && IM.levelOf(gp) === 1 && IM.levelOf(P1) === 2 && IM.levelOf({ x: 0, z: 0 }) === 0 && IM.levelOf({ x: RS[0].origin.x, z: RS[0].origin.z }) === 3);
  check('isOpen false khi chưa mở; close() không ném lỗi', IM.isOpen() === false && IM.close() === undefined);

  globalThis.document = { createElement: () => fakeCanvas(), documentElement: {}, querySelector: () => null };
  const gF = rec(), gG = rec();
  HOOKED.drawMap(gF, { cx: p.x, cz: p.z, s: 0.55, w: 132, h: 132 }, { player: gp, mini: true });
  ORIG.drawMap(gG, { cx: p.x, cz: p.z, s: 0.55, w: 132, h: 132 }, { player: gp, mini: true, layers: new Set() });
  check('trong khuôn viên: bản đồ nhỏ SAU MÓC không vẽ thành phố — dán 1 lớp tĩnh + mũi tên vàng; bản GỐC vẫn vẽ thành phố', !cityBg(gF) && blitsOf(gF) === 1 && gF.log.some((l) => l[0] === 'fill' && l[1] === R.C.gold) && cityBg(gG), `${gF.log.length} lệnh: ${gF.log.map((l) => l[0]).join(',')}`);
  const roomP = { x: RS[0].origin.x, z: RS[0].origin.z, h: 0 }, gH = rec();
  check('trong phòng lưới: drawMap(mini) cũng uỷ quyền (không còn ô trống)', blitsOf(gH) === 0 && HOOKED.drawMap(gH, { cx: roomP.x, cz: roomP.z, s: 0.55, w: 132, h: 132 }, { player: roomP, mini: true }) === undefined && blitsOf(gH) === 1 && !cityBg(gH));
  const gI = rec(); HOOKED.drawMap(gI, { cx: 0, cz: 0, s: 0.55, w: 132, h: 132 }, { player: { x: 0, z: 0, h: 0 }, mini: true, layers: new Set() });
  check('ra khỏi khuôn viên / phòng → drawMap(mini) vẽ lại thành phố như cũ', cityBg(gI) && blitsOf(gI) === 0);
  const gJ = rec(); HOOKED.drawMap(gJ, { cx: p.x, cz: p.z, s: 0.9, w: 960, h: 720 }, { player: gp, mini: false, layers: new Set() });
  check('bản đồ thành phố lớn (không mini) không bị uỷ quyền — nhánh openMapScreen mới lo', cityBg(gJ) && blitsOf(gJ) === 0);
}

// ================================================================ G. bản đồ nhỏ chỉ vẽ lại khi khoá đổi
console.log('— G. bản đồ nhỏ');
{
  const IM = interiorMap(), g = rec(), S = () => IM.stats();
  IM.resetStats();
  const p = m0.toWorld(0, 30), base = { x: p.x, z: p.z, y3: 0, h: 0.4 };
  const pl = (dx, extra) => ({ ...base, x: base.x + dx, ...extra });
  const out = {};
  check('drawMini trả true trong khuôn viên; có đúng 1 lần dán lớp tĩnh + mũi tên', IM.drawMini(g, base, 132, 132) === true && blitsOf(g) === 1 && g.log.some((l) => l[0] === 'fill' && l[1] === R.C.gold));
  const a = S();
  g.log.length = 0; IM.drawMini(g, base, 132, 132); const b = S();
  check('đứng yên, không xoay: lần gọi sau KHÔNG vẽ gì (0 lệnh canvas)', b.miniDraws === a.miniDraws && b.miniStatic === a.miniStatic && g.log.length === 0, `${a.miniDraws} lần vẽ · ${g.log.length} lệnh`);
  g.log.length = 0; IM.drawMini(g, pl(0, { h: base.h + 0.12 }), 132, 132);
  check('xoay nhẹ trong cùng cung 30° → không vẽ', g.log.length === 0 && S().miniDraws === a.miniDraws);
  g.log.length = 0; IM.drawMini(g, pl(0, { h: base.h + 0.5 }), 132, 132);
  check('xoay sang cung 30° khác → vẽ đúng 1 lần, KHÔNG dựng lại lớp tĩnh', g.log.length > 0 && S().miniDraws === a.miniDraws + 1 && S().miniStatic === a.miniStatic, `${g.log.length} lệnh`);
  g.log.length = 0; IM.drawMini(g, pl(0, { h: base.h + 0.5 }), 132, 132); IM.drawMini(g, pl(0, { h: base.h + 0.5 }), 132, 132);
  check('giữ nguyên hướng mới → lại không vẽ', g.log.length === 0);
  // ô 1 px: tìm ngưỡng dịch chuyển world-x làm đổi ô
  const w0 = IM.whereOf(base), v0 = M.fitView(M.sceneFor(w0), 132, 132, 20), c0 = M.posCell(v0, w0.fx, w0.fz, out), hNow = base.h + 0.5;
  let dEdge = 0, dSame = 0.2;
  for (let d = 0.05; d < 8; d += 0.05) { const c1 = M.posCell(v0, w0.fx + d, w0.fz, {}); if (c1.x !== c0.x || c1.y !== c0.y) { dEdge = d; break; } if (d + 0.15 < 8) dSame = d; }
  const dChange = dEdge + 0.12;   // chắc chắn sang ô (tránh sai số dấu phẩy ngay mép ô)
  const d0 = S().miniDraws;
  g.log.length = 0; IM.drawMini(g, pl(dSame, { h: hNow }), 132, 132);
  check(`đi ${dSame.toFixed(2)} m nhưng chưa sang ô 1 px → không vẽ`, g.log.length === 0 && S().miniDraws === d0);
  g.log.length = 0; IM.drawMini(g, pl(dChange, { h: hNow }), 132, 132);
  check(`đi ${dChange.toFixed(2)} m sang ô 1 px khác → vẽ đúng 1 lần, KHÔNG dựng lại lớp tĩnh`, S().miniDraws === d0 + 1 && S().miniStatic === a.miniStatic && blitsOf(g) === 1, `${g.log.length} lệnh`);
  // vào nhà (kề nhau → cần 2 mẫu), rồi lên tầng (đổi tầng → nhận ngay)
  const pf = (f) => { const q = spawnOf(m0, main, f); return { x: q.x, z: q.z, y3: f.y + 0.06, h: hNow }; };   // giữ nguyên hướng: chỉ đổi chỗ / tầng
  const s1 = S(); IM.drawMini(g, pf(main.floors[1]), 132, 132);
  check('bước vào nhà (khuôn viên → tầng, hai nơi kề nhau): mẫu đầu chưa đổi cảnh (chống rung)', S().miniDraws === s1.miniDraws && S().miniStatic === s1.miniStatic);
  IM.drawMini(g, pf(main.floors[1]), 132, 132);
  const s2 = S();
  check('mẫu thứ hai → đổi sang mặt bằng tầng: đúng 1 lần vẽ + 1 lần dựng lớp tĩnh + 1 lần dựng cảnh', s2.miniDraws === s1.miniDraws + 1 && s2.miniStatic === s1.miniStatic + 1 && s2.sceneBuilds === s1.sceneBuilds + 1 && IM.levelOf(pf(main.floors[1])) === 2 && IM.whereOf(pf(main.floors[1])).floorI === 1);
  IM.drawMini(g, pf(main.floors[2]), 132, 132);
  const s3 = S();
  check('LÊN LẦU (tầng 2 → tầng 3): đổi ngay sau 1 mẫu — đúng 1 lần vẽ + 1 lần dựng', s3.miniDraws === s2.miniDraws + 1 && s3.miniStatic === s2.miniStatic + 1 && IM.whereOf(pf(main.floors[2])).floorI === 2);
  await I.setLang('en', { persist: false });
  const s4 = S(); IM.drawMini(g, pf(main.floors[2]), 132, 132);
  check('đổi ngôn ngữ → nhịp sau vẽ lại đúng 1 lần', S().miniDraws === s4.miniDraws + 1 && S().miniStatic === s4.miniStatic + 1);
  await I.setLang('vi', { persist: false });
  IM.drawMini(g, pf(main.floors[2]), 132, 132);
  check('đứng ngoài khuôn viên: drawMini trả false (nhường lại cho bản đồ thành phố)', IM.drawMini(g, { x: 0, z: 0, h: 0 }, 132, 132) === false && IM.drawMini(g, null, 132, 132) === false);
  const s5 = S(), otherLot = city.find((m) => m.h === 16), po = otherLot.toWorld(0, otherLot.D / 2 - 1.5);
  const wOther = IM.whereOf({ x: po.x, z: po.z, y3: 0 });
  IM.drawMini(g, { x: po.x, z: po.z, y3: 0, h: 0 }, 132, 132);
  check('vào khuôn viên khác → hiện đúng khuôn viên mới ngay mẫu đầu (không giữ cảnh cũ)', S().miniDraws === s5.miniDraws + 1 && wOther.level === 1 && wOther.h === 16);
  const s6 = S();
  globalThis.devicePixelRatio = 3;
  g.log.length = 0; IM.drawMini(g, { x: po.x + 0.5, z: po.z, y3: 0, h: 0 }, 132, 132);
  globalThis.devicePixelRatio = 1;
  const lay = g.log.find((l) => l[0] === 'drawImage');
  check('DPR 3 → canvas ngoài màn hình chỉ 264 px (trần DPR 2), dựng lại lớp tĩnh 1 lần', S().miniStatic === s6.miniStatic + 1 && lay && lay[1] === 264 && lay[2] === 264 && lay[5] === 132 && lay[6] === 132, lay ? lay.join(',') : 'không có drawImage');
  IM.drawMini(g, { x: 0, z: 0 }, 132, 132);
  check('tối đa 2 canvas ngoài màn hình; bản đồ lớn chưa mở → 0 canvas lớn', IM.stats().offscreen.max === 2 && IM.stats().offscreen.mini === 1 && IM.stats().offscreen.big === 0 && IM.isOpen() === false, JSON.stringify(IM.stats().offscreen));
}
// ================================================================ H. CSS tĩnh
console.log('— H. CSS');
{
  const css = readFileSync(new URL('../src/game/interior-map/interior-map.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const rules = [];
  let i = 0;
  const read = (media) => {
    while (i < css.length) {
      while (i < css.length && /\s/.test(css[i])) i++;
      if (i >= css.length || css[i] === '}') { i++; return; }
      let j = i;
      while (j < css.length && !'{;}'.includes(css[j])) j++;
      const pre = css.slice(i, j).trim();
      if (css[j] === '{') { i = j + 1; if (pre.startsWith('@')) read(media ? `${media} ${pre}` : pre); else { let k = i; while (k < css.length && css[k] !== '}') k++; rules.push({ media, sel: pre, decls: css.slice(i, k) }); i = k + 1; } }
      else i = j + 1;
    }
  };
  read(null);
  const scoped = rules.every((r) => r.sel.split(',').every((s) => /^\.hq-mapfull\.hq-imap\b|^\.hq-imap-/.test(s.trim())));
  const nums = (re) => [...css.matchAll(re)].map((m) => parseFloat(m[1]));
  const sizes = [...nums(/font-size:\s*([\d.]+)px/g), ...nums(/font:\s*(?:\d+ )?([\d.]+)px/g)];
  const coarse = rules.filter((r) => r.media && /pointer:\s*coarse/.test(r.media));
  const narrow = rules.filter((r) => r.media && /max-width:\s*760px/.test(r.media));
  check('mọi selector nằm dưới .hq-mapfull.hq-imap / .hq-imap- (không rò ra ngoài .hq-root)', scoped, `${rules.length} quy tắc`);
  check('chữ ≥ 12 px', sizes.length > 0 && Math.min(...sizes) >= 12, `nhỏ nhất ${Math.min(...sizes)} px`);
  check('không animation / transition (an toàn prefers-reduced-motion)', !/animation\s*:|transition\s*:|@keyframes/.test(css));
  check('màn cảm ứng: mọi nút ≥ 44 px; chuột: nút breadcrumb ≥ 38 px; nút phóng 44 × 44', coarse.length === 1 && /\.hq-imap-row/.test(coarse[0].sel) && /\.hq-imap-tab/.test(coarse[0].sel) && /\.hq-imap-crumbs \.hq-btn/.test(coarse[0].sel) && /min-height:\s*44px/.test(coarse[0].decls) && /\.hq-imap-crumbs \.hq-btn\s*\{[^}]*min-height:\s*38px/.test(css) && /\.hq-imap-zoom \.hq-btn\s*\{[^}]*width:\s*44px/.test(css));
  check('điện thoại ≤ 760 px: canvas trên (≤ 470 px) + bảng dưới cuộn được (pan-y), tab tầng cuộn ngang (pan-x)', narrow.length >= 2 && /--imap-cv:\s*min\(56vh,\s*470px\)/.test(css) && /\.hq-imap-side\s*\{[^}]*touch-action:\s*pan-y/.test(css) && /touch-action:\s*pan-x/.test(css) && narrow.some((r) => /\.hq-imap-side/.test(r.sel)) && narrow.some((r) => /\.hq-imap-cv/.test(r.sel)));
  check('máy tính: canvas chừa cột 304 px bên phải', /--imap-side:\s*304px/.test(css) && /\.hq-mapfull\.hq-imap\s*>\s*\.hq-imap-cv\s*\{[^}]*right:\s*var\(--imap-side\)/.test(css));
}

console.log(bad ? `❌ ${bad} kiểm tra trượt (${good} đạt)` : `✅ đủ ${good} kiểm tra bản đồ theo vị trí`);
process.exit(bad ? 1 : 0);
