// ============================================================================
//  TEST FACEGEN — khuôn mặt sinh từ Bát Tự + giới tính (spec: output/flora-char-2026-11-25/design/facegen-spec.md §8).
//  Chạy: node scripts/test-game-facegen.mjs   (hoặc: npm run test:game:facegen) — Node thuần, không server, không GLB.
//  Triết lý `npm run accuracy`: ánh xạ phải TRUNG THÀNH bảng KB (src/engine/* — CHỈ ĐỌC: so từng chữ, không sửa engine).
//  · 6 lá số vàng: 甲 vượng → face_long > 0,4 · 戊 → jaw_wide > chin_taper · 癸 nữ → lip_full ≥ 0,45 · Kim ≥ 25 % & Thủy ≥ 25 %
//    → skinShift < 0 · Kỵ Kim → nose_bridge âm · không có lá số → mọi morph = 0  (mỗi lá: bảng thuần + LÁ SỐ THẬT qua analyze())
//  · định tuyệt đối · biên · giới tính mặc định · NPC 1.000 seed ≥ 99 % chữ ký độc bản · describeFace · apply-face (lưới giả)
//  · 12 morph tên + thứ tự cố định (morph-count invariance) · LOD: hai bậc cùng influences.
//  · Điều kiện THẬT chứ không phải giả định: chartOf() đúng như game (stations.js), GLTFLoader + three r170 thật (GLB dựng trong bộ nhớ).
//  · RÂU chỉ thành thật qua gear có sẵn — NPC «khai râu» ⇔ «đang mang râu theo lá số»; người chơi chưa nối gear → không khai.
// ============================================================================
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { analyze, buildChart } from '../src/engine/chart.js';
import { assessAppearance } from '../src/engine/appearance-engine.js';
import * as FG from '../src/game/facegen/facegen.js';
import * as AF from '../src/game/facegen/apply-face.js';
import * as NV from '../src/game/npc-variety.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const TOKEN = /GAN_|WX_|BEAUTY_|CUNG_/;
// chartOf THẬT của game (src/game/stations.js — cổng vào #hq-gate và main.js › applyIncarnation đều đi qua đây). Nạp động và
// tắt log trong lúc nạp: stations.js kéo theo nhiều module game có log lúc khởi tạo.
const STATIONS = await (async () => { const l = console.log, w = console.warn, e = console.error; console.log = console.warn = console.error = () => {}; try { return await import('../src/game/stations.js'); } catch (x) { return { error: x }; } finally { console.log = l; console.warn = w; console.error = e; } })();

// Bảng KB trong appearance-engine.js là const RIÊNG (không export) → đọc nguồn, bóc nguyên văn literal để đối chiếu
function kbTables() {
  const src = read('src/engine/appearance-engine.js');
  const grab = (name) => {
    const a = src.indexOf(`const ${name} = {`);
    const b = src.indexOf('\n};', a);
    assert.ok(a >= 0 && b > a, `không tìm thấy bảng ${name} trong appearance-engine.js`);
    return (0, eval)('(' + src.slice(a + `const ${name} = `.length, b + 2) + ')');
  };
  return { GAN_APPEARANCE: grab('GAN_APPEARANCE'), WX_APPEARANCE_MOD: grab('WX_APPEARANCE_MOD'), BEAUTY_COMBOS: grab('BEAUTY_COMBOS') };
}
const KB = kbTables();
const json = (v) => JSON.stringify(v);
const vecOf = (f) => FG.faceMorphVector(f);
const pairsOk = (m) => Object.values(FG.FACE_AXES).every(([a, b]) => !(Math.abs(m[a]) > 0 && Math.abs(m[b]) > 0));
const inRange = (f) => vecOf(f).every((x) => Number.isFinite(x) && x >= -1 && x <= 1) && Number.isFinite(f.skinShift) && f.skinShift >= -0.1 && f.skinShift <= 0.1;

// 700 lá số THẬT (analyze() của engine, 1990-01-01 → 1991-11-30, đủ 10 can × 2 giới × mọi giờ) — đối chiếu ánh xạ với KB
const REAL = [];
for (let i = 0; i < 700; i++) {
  const d = new Date(1990, 0, 1 + i); d.setHours((i * 7) % 24, (i * 13) % 60, 0, 0);
  const gender = (i * 3 + 1) % 2 ? 'nam' : 'nữ';
  try {
    REAL.push({ R: analyze(d.getFullYear(), d.getMonth() + 1, d.getDate(), d.getHours(), d.getMinutes(), gender, 2026), gender, key: `k${i}`, day: buildChart(d.getFullYear(), d.getMonth() + 1, d.getDate(), d.getHours(), d.getMinutes(), gender) });
  } catch (e) { /* ngày/giờ engine không nhận → bỏ */ }
}
const faceOf = (c) => FG.faceFromAnalyze(c.R, c.gender, c.key);

// lưới giả (không cần three): chỉ những trường apply-face đụng tới
let uid = 0;
const mkMesh = (dict, extra = {}) => { const n = dict ? Object.keys(dict).length : 0; return { isMesh: true, uuid: `m${++uid}`, geometry: { uuid: `g${++uid}` }, morphTargetInfluences: dict ? new Array(n).fill(0) : undefined, morphTargetDictionary: dict, ...extra }; };
const mkRoot = (children) => { const r = { isObject3D: true, userData: {}, children, traverse(fn) { const walk = (o) => { fn(o); for (const c of o.children || []) walk(c); }; walk(r); } }; return r; };
const P1 = FG.faceFromChart({ dayGan: '戊', wxPct: { 木: 10, 火: 20, 土: 50, 金: 15, 水: 5 }, yongPrimary: '金', yongJi: '火', strengthLevel: 'Thân quá vượng', gods: { quansa: 1, thucan: 0, thuong: 0 } }, 'nam', '1994-5-12-12-0-nam');
const P2 = FG.faceFromChart({ dayGan: '甲' }, 'nữ', 'p2');
const quiet = (fn) => { const w = console.warn; console.warn = () => {}; try { return fn(); } finally { console.warn = w; } }; // không in cảnh báo [facegen] cố ý vào log test

let pass = 0; const fails = [];
function check(name, fn) {
  try { fn(); pass++; console.log('✅', name); }
  catch (e) { fails.push(name); console.error('❌', name, '→', String(e.message).split('\n')[0].slice(0, 300)); }
}
async function checkAsync(name, fn) {
  try { await fn(); pass++; console.log('✅', name); }
  catch (e) { fails.push(name); console.error('❌', name, '→', String(e.message).split('\n')[0].slice(0, 300)); }
}

// GLB tối giản dựng TRONG BỘ NHỚ (0 mạng, 0 file) để nạp bằng GLTFLoader THẬT của three r170 — cùng loader assets.js dùng.
// HỢP ĐỒNG GLB cho agent Blender (mặt chỉ hiện khi đủ cả 3): ① primitives[].targets có N shape key ·
// ② meshes[].extras.targetNames = N tên (KHÔNG phải node.extras) · ③ tên đúng mq_* và số tên = số target.
function miniGlb({ targets = 2, names = ['blink', 'mq_jaw_wide'], namesAt = 'mesh' } = {}) {
  const pad4 = (n) => (n + 3) & ~3, views = [], accs = []; let bin = Buffer.alloc(0);
  const push = (arr, comp) => { // accessor VECn float32 + min/max (glTF bắt buộc min/max cho POSITION)
    const off = pad4(bin.length), b = Buffer.from(new Float32Array(arr).buffer);
    bin = Buffer.concat([bin, Buffer.alloc(off - bin.length), b]); views.push({ buffer: 0, byteOffset: off, byteLength: b.length });
    const min = [], max = []; for (let c = 0; c < comp; c++) { const col = []; for (let i = c; i < arr.length; i += comp) col.push(arr[i]); min.push(Math.min(...col)); max.push(Math.max(...col)); }
    accs.push({ bufferView: views.length - 1, componentType: 5126, count: arr.length / comp, type: `VEC${comp}`, min, max });
    return accs.length - 1;
  };
  const pos = [0, 0, 0, 1, 0, 0, 0, 1, 0], prim = { attributes: { POSITION: push(pos, 3) }, material: 0, targets: [] };
  for (let t = 0; t < targets; t++) prim.targets.push({ POSITION: push(pos.map((v, i) => (i % 3 === 0 ? 0.01 * (t + 1) : 0)), 3) });
  const node = { mesh: 0 }, meshDef = { primitives: [prim] };
  if (names) { if (namesAt === 'mesh') meshDef.extras = { targetNames: names }; else node.extras = { targetNames: names }; }
  const json = { asset: { version: '2.0' }, scene: 0, scenes: [{ nodes: [0] }], nodes: [node], materials: [{ pbrMetallicRoughness: { metallicFactor: 0, roughnessFactor: 1 } }], meshes: [meshDef], bufferViews: views, accessors: accs, buffers: [{ byteLength: 0 }] };
  bin = Buffer.concat([bin, Buffer.alloc(pad4(bin.length) - bin.length)]); json.buffers = [{ byteLength: bin.length }];
  const j = Buffer.from(JSON.stringify(json)), jl = pad4(j.length), head = Buffer.alloc(12), cj = Buffer.alloc(8), cb = Buffer.alloc(8);
  head.write('glTF', 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(12 + 8 + jl + 8 + bin.length, 8);
  cj.writeUInt32LE(jl, 0); cj.write('JSON', 4); cb.writeUInt32LE(bin.length, 0); cb.write('BIN\0', 4);
  return Buffer.concat([head, cj, j, Buffer.alloc(jl - j.length, 0x20), cb, bin]);
}
const loadGlb = (buf) => new Promise((res, rej) => new GLTFLoader().parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), '', res, rej));

// ---------------------------------------------------------------------------
// 1. KB — ánh xạ trung thành bảng nguồn quyền uy
// ---------------------------------------------------------------------------
check('KB chép nguyên văn: GAN_FACE = GAN_APPEARANCE · WX_FACE_MOD = WX_APPEARANCE_MOD · FACE_BEAUTY = BEAUTY_COMBOS (10 can, 5 hành, 5 tổ hợp)', () => {
  for (const g of Object.keys(KB.GAN_APPEARANCE)) assert.ok(json({ ...FG.GAN_FACE[g] }) === json(KB.GAN_APPEARANCE[g]), `GAN_APPEARANCE.${g} lệch KB`);
  assert.equal(Object.keys(FG.GAN_FACE).length, 10);
  assert.ok(json(JSON.parse(json(FG.WX_FACE_MOD))) === json(KB.WX_APPEARANCE_MOD), 'WX_APPEARANCE_MOD lệch KB');
  assert.ok(json(JSON.parse(json(FG.FACE_BEAUTY))) === json(KB.BEAUTY_COMBOS), 'BEAUTY_COMBOS lệch KB');
});

check(`Adapter faceFromAnalyze: cùng nhận định HÀNH CHỦ ĐỘA / quá mạnh-yếu / nhan sắc với assessAppearance trên ${REAL.length} lá thật (ngưỡng 40 % · 15 % · 25 %)`, () => {
  assert.ok(REAL.length >= 690, `quá ít lá thật tính được: ${REAL.length}`);
  for (const c of REAL) {
    const f = faceOf(c), a = assessAppearance(c.R, c.R);
    assert.equal(f.info.dominant, a.elementBalance.dominant, `${c.key}: hành chủ đạo`);
    assert.ok(Math.abs(f.info.dominantPct - a.elementBalance.dominantPct) < 1e-9, `${c.key}: % hành chủ đạo`);
    assert.equal(f.info.modType, a.elementBalance.modType, `${c.key}: loại modifier`);
    assert.equal(f.info.gan, a.dayMaster, `${c.key}: nhật chủ`);
    for (const b of ['jinShui', 'muHuo', 'muJin']) assert.equal(f.info.beauty.includes(b), a.beauty.some((s) => s.startsWith(KB.BEAUTY_COMBOS[b].name)), `${c.key}: nhan sắc ${b}`);
  }
});

check('Adapter bóc ĐÚNG trường của analyze(): dayMaster.gan · wx.pct · yong.primary/ji · strength.level · 3 can ganGod (3 lá thật, đối chiếu tay từng trường)', () => {
  const cases = [[1994, 5, 12, 12, 0, 'nam'], [1985, 11, 3, 23, 30, 'nữ'], [2001, 2, 8, 5, 45, 'nam']];
  for (const [y, m, d, h, mi, g] of cases) {
    const R = analyze(y, m, d, h, mi, g, 2026), F = FG.chartFieldsOf(R);
    assert.equal(F.dayGan, R.chart.dayMaster.gan);
    for (const w of FG.WUXING) assert.equal(F.wxPct[w], R.wx.pct[w]);
    assert.equal(F.yongPrimary, R.yong.primary); assert.equal(F.yongJi, R.yong.ji);
    assert.equal(F.strengthLevel, R.strength.level);
    const gods = { quansa: 0, thucan: 0, thuong: 0 };
    for (const k of ['year', 'month', 'time']) {
      const gd = R.chart.pillars[k].ganGod;
      if (['正官', '七殺'].includes(gd)) gods.quansa++; else if (['食神', '正印', '偏印'].includes(gd)) gods.thucan++; else if (['傷官', '正財', '偏財'].includes(gd)) gods.thuong++;
    }
    assert.ok(json(F.gods) === json(gods), 'đếm thập thần');
  }
  const A = analyze(1994, 5, 12, 12, 0, 'nam', 2026);
  assert.equal(json(FG.faceFromChart(FG.chartFieldsOf(A), 'nam', 's')), json(FG.faceFromChart(FG.chartFieldsOf(A), 'nam', 's')), 'cùng lá → cùng giá trị');
});

check('chartOf THẬT của game (stations.js › chartOf — cổng vào + applyIncarnation): bóc đúng từng trường trên 4 lá thật, cùng kết quả với analyze()', () => {
  assert.ok(STATIONS.chartOf, `không nạp được stations.js: ${STATIONS.error?.message || ''}`);
  const cases = [[1994, 5, 12, 12, 0, 'nam'], [1985, 11, 3, 23, 30, 'nữ'], [2001, 2, 8, 5, 45, 'nam'], [1970, 8, 20, 6, 30, 'nam']];
  const levels = new Set();
  for (const [y, m, d, h, mi, g] of cases) {
    const R = STATIONS.chartOf({ year: y, month: m, day: d, hour: h, minute: mi, gender: g }), F = FG.chartFieldsOf(R);
    assert.equal(F.dayGan, R.chart.dayMaster.gan, `${y}-${m}-${d}: dayMaster.gan`);                      // đường dẫn THẬT: chart.dayMaster.gan
    for (const w of FG.WUXING) assert.equal(F.wxPct[w], R.wx.pct[w], `${y}-${m}-${d}: wx.pct.${w}`);     // wx.pct
    assert.equal(F.yongPrimary, R.yong.primary); assert.equal(F.yongJi, R.yong.ji);                      // yong.primary / ji
    assert.equal(F.strengthLevel, R.strength.level); levels.add(R.strength.level);                      // strength.level
    for (const k of ['year', 'month', 'time']) assert.ok(['正官', '七殺', '食神', '正印', '偏印', '傷官', '正財', '偏財', '比肩', '劫財'].includes(R.chart.pillars[k].ganGod), `pillars.${k}.ganGod`);
    const a = FG.faceFromAnalyze(R, g, 'k'), b = FG.faceFromAnalyze(analyze(y, m, d, h, mi, g, new Date().getFullYear()), g, 'k');
    assert.equal(json(a), json(b), `${y}-${m}-${d}: chartOf ≡ analyze`); assert.ok(inRange(a) && pairsOk(a.morphs));
    const sentences = FG.describeFace(a); assert.equal(sentences.length, a.rules.length + (a.type ? 1 : 0), 'mỗi rule một câu');
    for (const x of sentences) assert.ok(TOKEN.test(x), `câu thiếu token rule: ${x}`);
  }
  assert.ok(levels.size >= 1 && [...levels].every((x) => typeof x === 'string' && x.length > 0), 'strength.level là chuỗi của engine'); // chartOf tính theo năm hiện tại → không ghim mức
  // «Thân trung hòa» (mức thứ 5 của engine) → không thêm rule vượng / nhược, không ném lỗi
  const mid = FG.faceFromChart({ dayGan: '庚', strengthLevel: 'Thân trung hòa (cân bằng — Dụng theo cách cục)' }, 'nam', 'm');
  assert.ok(!mid.rules.some((r) => r.startsWith('STRENGTH')), json(mid.rules));
});

check('Ngày can thuần (dayGanOf) = engine buildChart trên 1.500 ngày ngẫu nhiên 1900–2099 (gồm giờ Tý 23:xx → ngày hôm sau)', () => {
  let seed = 20261125; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  let n = 0;
  for (let i = 0; i < 1500; i++) {
    const y = 1900 + Math.floor(rnd() * 200), m = 1 + Math.floor(rnd() * 12), d = 1 + Math.floor(rnd() * 28), h = Math.floor(rnd() * 24), mi = Math.floor(rnd() * 60);
    const c = buildChart(y, m, d, h, mi, 'nam'), dp = FG.dayGanOf(y, m, d, h);
    assert.ok(dp && dp.gan === c.dayMaster.gan && dp.zhi === c.dayZhi, `${y}-${m}-${d} ${h}h: ${dp?.gan}${dp?.zhi} ≠ ${c.dayGan}${c.dayZhi}`);
    n++;
  }
  assert.equal(n, 1500);
  assert.equal(FG.dayGanOf(1994, 2, 30, 1), null, 'ngày không có thật → null');
  assert.equal(FG.dayGanOf('a', 5, 1), null);
});

// ---------------------------------------------------------------------------
// 2. 12 morph — tên + thứ tự cố định (morph-count invariance)
// ---------------------------------------------------------------------------
check('12 morph TÊN + THỨ TỰ CỐ ĐỊNH (FACE_MORPHS): mọi bộ mặt đủ 12 khoá đúng thứ tự, không thừa — mọi rig dùng chung 1 shader program', () => {
  assert.deepEqual([...FG.FACE_MORPHS], ['mq_face_long', 'mq_jaw_wide', 'mq_chin_taper', 'mq_chin_round', 'mq_cheek_high', 'mq_cheek_full', 'mq_brow_bone', 'mq_eye_wide', 'mq_eye_narrow', 'mq_nose_bridge', 'mq_nose_round', 'mq_lip_full']);
  assert.equal(new Set(FG.FACE_MORPHS).size, 12);
  for (const g of Object.keys(FG.GAN_FACE)) for (const gender of ['nam', 'nữ', null, 'không rõ']) {
    const f = FG.faceFromChart({ dayGan: g }, gender, `s|${g}`);
    assert.deepEqual(Object.keys(f.morphs), [...FG.FACE_MORPHS], `${g}/${gender}`);
    assert.equal(vecOf(f).length, 12);
  }
  for (const c of REAL) assert.deepEqual(Object.keys(faceOf(c).morphs), [...FG.FACE_MORPHS], c.key);
  assert.deepEqual(Object.keys(FG.faceFromChart(null, null).morphs), [...FG.FACE_MORPHS]);
});

// ---------------------------------------------------------------------------
// 3. Định tuyệt đối + biên
// ---------------------------------------------------------------------------
check('Định tuyệt đối: 100 lần cùng đầu vào → cùng output (người chơi · NPC · lá thật · trung tính · describeFace)', () => {
  const player = { look: 'hero_m', birth: { y: 1994, m: 5, d: 12, h: 12, mi: 0, gender: 'nam' }, yong: { primary: '金', accent: '', ji: '火' } };
  const inputs = [
    () => FG.faceForPlayer(player),
    () => FG.faceFromChart(FG.syntheticChartForNpc('npc|77', 44), 'nữ', 'npc|77'),
    () => faceOf(REAL[123]),
    () => FG.faceFromChart(null, 'nữ', 's'),
    () => FG.faceFromChart({}, null),
  ];
  for (const gen of inputs) {
    const a = gen();
    for (let i = 0; i < 100; i++) assert.equal(json(gen()), json(a));
    const t = json(FG.describeFace(a)); for (let i = 0; i < 100; i++) assert.equal(json(FG.describeFace(a)), t);
  }
});

check('Biên: 10.000 bộ mặt (lá tổng hợp + lá thật + đầu vào rác) — không NaN/undefined, morph ∈ [−1, 1], skinShift ∈ [−0.1, 0.1], cặp đối nhau không cùng khác 0', () => {
  const faces = REAL.map(faceOf);
  for (let i = 0; i < 9000; i++) faces.push(FG.faceFromChart(FG.syntheticChartForNpc(`b|${i}`, (i * 7) % 90), i % 3 ? (i % 2 ? 'nam' : 'nữ') : undefined, `b|${i}`));
  for (const bad of [null, undefined, 0, 'x', [], {}, { dayGan: 'XX' }, { dayGan: '甲', wxPct: { 木: NaN, 火: 'x' }, gods: null, yongPrimary: 5, yongJi: {}, strengthLevel: 3 },
    { dayGan: '庚', wxPct: { 木: -5, 火: 1e9 }, gods: { quansa: 'a', thucan: -3, thuong: 99 }, yongJi: '水', age: -40 }, { dayGan: '癸', wxPct: { 水: 1e-9 }, age: 'già' }]) faces.push(FG.faceFromChart(bad, 'maybe', 42));
  for (const f of faces) {
    assert.ok(inRange(f), `ngoài biên: ${json(f.morphs)} skin=${f.skinShift}`);
    assert.ok(pairsOk(f.morphs), `cặp đối nhau cùng bật: ${json(f.morphs)}`);
    for (const [a, b] of Object.values(FG.FACE_AXES)) assert.ok(Math.abs(f.morphs[a] - f.morphs[b]) <= 1, 'tổng trục > 1');
    assert.ok(Array.isArray(f.rules) && f.rules.every((r) => typeof r === 'string'), 'rules');
    assert.ok(f.beard === null || f.beard === 'long' || f.beard === 'goatee', `beard lạ: ${f.beard}`);
    assert.ok(Object.isFrozen(f) && Object.isFrozen(f.morphs), 'bộ mặt phải đóng băng (dùng chung theo tham chiếu)');
    assert.match(FG.faceKey(f), /^[0-9a-f]{26}$/, 'faceKey 26 hex');
  }
});

// ---------------------------------------------------------------------------
// 4. SÁU LÁ SỐ VÀNG (spec §8.3) — mỗi lá: bảng thuần + LÁ SỐ THẬT
// ---------------------------------------------------------------------------
const JIA = REAL.filter((c) => c.R.chart.dayMaster.gan === '甲' && /vượng/.test(c.R.strength.level));
const WU = REAL.filter((c) => c.R.chart.dayMaster.gan === '戊');
const GUI = REAL.filter((c) => c.R.chart.dayMaster.gan === '癸' && c.gender === 'nữ');
const JINSHUI = REAL.filter((c) => c.R.wx.pct['金'] >= 25 && c.R.wx.pct['水'] >= 25);
const JIKIM = REAL.filter((c) => c.R.yong.ji === '金');
const KY = analyze(1985, 11, 3, 23, 30, 'nữ', 2026); // lá thật: nhật chủ 丁, Kỵ thần Kim

check(`GOLDEN 1 — 甲 vượng → mq_face_long > 0,4 (GAN_APPEARANCE.甲 «mặt dài»): bảng thuần + ${JIA.length} lá thật`, () => {
  for (const lv of ['Thân vượng', 'Thân quá vượng']) {
    const f = FG.faceFromChart({ dayGan: '甲', wxPct: { 木: 42, 火: 20, 土: 14, 金: 12, 水: 12 }, yongPrimary: '金', yongJi: '火', strengthLevel: lv, gods: { quansa: 2, thucan: 0, thuong: 0 } }, 'nam', 'gia1');
    assert.ok(f.morphs.mq_face_long > 0.4, `face_long = ${f.morphs.mq_face_long}`);
    assert.ok(f.rules.includes('GAN_甲') && f.rules.includes('STRENGTH.quaVuong') === (lv === 'Thân quá vượng'), json(f.rules));
  }
  assert.ok(JIA.length >= 10, `quá ít lá thật 甲 vượng: ${JIA.length}`);
  for (const c of JIA) assert.ok(faceOf(c).morphs.mq_face_long > 0.4, `${c.key}: face_long = ${faceOf(c).morphs.mq_face_long}`);
  for (const g of ['nam', 'nữ', null]) assert.ok(FG.faceFromChart({ dayGan: '甲' }, g, 'g').morphs.mq_face_long > 0.4);
});

check(`GOLDEN 2 — 戊 → mq_jaw_wide > mq_chin_taper (GAN_APPEARANCE.戊 «hàm to»): bảng thuần + ${WU.length} lá thật (gồm 1994-05-12 12:00)`, () => {
  for (const g of ['nam', 'nữ', null]) {
    const m = FG.faceFromChart({ dayGan: '戊', yongJi: '土' }, g, 'gia2').morphs; // Kỵ Thổ đẩy cằm thon — hàm vẫn thắng
    assert.ok(m.mq_jaw_wide > m.mq_chin_taper, `${g}: jaw ${m.mq_jaw_wide} / taper ${m.mq_chin_taper}`);
  }
  const m = FG.faceFromChart(FG.chartFieldsOf(analyze(1994, 5, 12, 12, 0, 'nam', 2026)), 'nam', '1994-5-12-12-0-nam').morphs;
  assert.ok(m.mq_jaw_wide > m.mq_chin_taper && m.mq_nose_round > 0.3, `1994-05-12: ${json(m)}`);
  assert.ok(WU.length >= 40, `quá ít lá thật 戊: ${WU.length}`);
  for (const c of WU) { const x = faceOf(c).morphs; assert.ok(x.mq_jaw_wide > x.mq_chin_taper, `${c.key} (${c.gender}): jaw ${x.mq_jaw_wide} / taper ${x.mq_chin_taper}`); }
});

check(`GOLDEN 3 — 癸 nữ → mq_lip_full ≥ 0,45 (GAN_APPEARANCE.癸 «môi đầy» + tướng nữ): bảng thuần + ${GUI.length} lá thật`, () => {
  const f = FG.faceFromChart({ dayGan: '癸', wxPct: { 木: 8, 火: 14, 土: 16, 金: 12, 水: 50 }, strengthLevel: 'Thân vượng', yongPrimary: '火', yongJi: '水' }, 'nữ', 'gia3');
  assert.ok(f.morphs.mq_lip_full >= 0.45, `lip_full = ${f.morphs.mq_lip_full}`);
  assert.ok(f.rules.includes('GENDER.nữ') && !f.rules.some((r) => r.startsWith('BEARD')), 'nữ không râu');
  const m = FG.faceFromChart({ dayGan: '癸', wxPct: { 木: 24, 火: 24, 土: 24, 金: 24, 水: 4 }, strengthLevel: 'Thân quá nhược', yongPrimary: '金', yongJi: '水' }, 'nữ', 'gia3b').morphs;
  assert.ok(m.mq_lip_full >= 0.45, `trường hợp xấu nhất (Thủy quá yếu + Kỵ Thủy): lip_full = ${m.mq_lip_full}`);
  assert.ok(GUI.length >= 30, `quá ít lá thật 癸 nữ: ${GUI.length}`);
  for (const c of GUI) assert.ok(faceOf(c).morphs.mq_lip_full >= 0.45, `${c.key}: lip_full = ${faceOf(c).morphs.mq_lip_full}`);
});

check(`GOLDEN 4 — Kim ≥ 25 % & Thủy ≥ 25 % → skinShift < 0 (Kim Thủy phùng «da trắng ẩm»): bảng thuần + ${JINSHUI.length} lá thật`, () => {
  for (const dayGan of Object.keys(FG.GAN_FACE)) {
    const f = FG.faceFromChart({ dayGan, wxPct: { 木: 10, 火: 10, 土: 30, 金: 25, 水: 25 } }, 'nam', 'gia4');
    assert.ok(f.skinShift < 0, `${dayGan}: skinShift = ${f.skinShift}`);
    assert.ok(f.rules.includes('BEAUTY_COMBOS.jinShui'), json(f.rules));
  }
  const hot = FG.faceFromChart({ dayGan: '丙', wxPct: { 木: 25, 火: 40, 金: 17.5, 水: 17.5, 土: 0 }, strengthLevel: 'Thân vượng' }, 'nam', 'gia4b');
  assert.ok(hot.skinShift > 0, `Hỏa quá mạnh → da ấm: ${hot.skinShift}`);
  assert.ok(JINSHUI.length >= 15, `quá ít lá thật Kim Thủy: ${JINSHUI.length}`);
  for (const c of JINSHUI) assert.ok(faceOf(c).skinShift < 0, `${c.key}: skinShift = ${faceOf(c).skinShift}`);
});

check(`GOLDEN 5 — Kỵ Kim → mq_nose_bridge ÂM (WX_APPEARANCE_MOD.金.tooMuch × 0,5): bảng thuần + lá thật 1985-11-03 23:30 nữ + ${JIKIM.length} lá Kỵ Kim đều hạ sống mũi`, () => {
  for (const dayGan of ['乙', '丁', '癸', '甲']) {
    const m = FG.faceFromChart({ dayGan, yongPrimary: '木', yongJi: '金' }, 'nam', 'gia5').morphs;
    assert.ok(m.mq_nose_bridge < 0, `${dayGan}: nose_bridge = ${m.mq_nose_bridge}`);
  }
  assert.equal(KY.chart.dayMaster.gan, '丁'); assert.equal(KY.yong.ji, '金');
  const kf = FG.faceFromAnalyze(KY, 'nữ', '1985-11-3-23-30-nữ');
  assert.ok(kf.morphs.mq_nose_bridge < 0, `lá thật: nose_bridge = ${kf.morphs.mq_nose_bridge}`);
  assert.ok(kf.rules.includes('JI_金'), json(kf.rules));
  assert.ok(JIKIM.length >= 60, `quá ít lá thật Kỵ Kim: ${JIKIM.length}`);
  for (const c of JIKIM) { // mọi lá Kỵ Kim: sống mũi THẤP HƠN cùng lá đó khi bỏ Kỵ (cùng seed → cùng jitter)
    const hasJi = faceOf(c).morphs.mq_nose_bridge, noJi = FG.faceFromAnalyze({ ...c.R, yong: { ...c.R.yong, ji: '' } }, c.gender, c.key).morphs.mq_nose_bridge;
    assert.ok(hasJi < noJi, `${c.key}: ${hasJi} không thấp hơn ${noJi}`);
  }
});

check('GOLDEN 6 — KHÔNG có lá số → mọi morph = 0 (null / {} / rác / nhật chủ lạ); biết giới + seed → chỉ jitter ≤ 0,12, không tướng; không ném lỗi', () => {
  for (const bad of [null, undefined, {}, { dayGan: 'X' }, { wxPct: { 木: 50 }, yongPrimary: '火', strengthLevel: 'Thân vượng', gods: { quansa: 3, thucan: 3, thuong: 3 }, age: 60 }, 'lá số', 7]) {
    const f = FG.faceFromChart(bad, null, 's');
    assert.ok(vecOf(f).every((x) => x === 0), `morph ≠ 0: ${json(f.morphs)}`);
    assert.equal(f.skinShift, 0); assert.equal(f.beard, null); assert.equal(f.type, null); assert.equal(f.rules.length, 0);
    assert.deepEqual(FG.describeFace(f), ['Tướng sẽ định khi lập lá số']);
  }
  for (const g of ['nam', 'nữ']) {
    const f = FG.faceFromChart(null, g, `s|${g}`);
    assert.ok(vecOf(f).every((x) => Math.abs(x) <= 0.12), `jitter > 0,12: ${json(f.morphs)}`);
    assert.ok(pairsOk(f.morphs) && f.skinShift === 0 && f.beard === null && f.rules.length === 0);
    assert.ok(vecOf(f).some((x) => x !== 0), 'có giới + seed → phải có nét riêng (không thành sinh đôi)');
  }
  assert.ok(vecOf(FG.faceFromChart(null, 'nam')).every((x) => x === 0), 'không seed → không jitter');
});

check('Default: giới tính thiếu (có lá số) → tướng NAM mặc định như rig hero_m, KHÔNG râu, không crash — spec §8.4', () => {
  for (const g of [null, undefined, '', 'không rõ', 'x']) {
    const f = FG.faceFromChart({ dayGan: '庚', age: 50 }, g, 'd1');
    assert.ok(f.rules.includes('GENDER_default'), json(f.rules));
    assert.ok(!f.rules.some((r) => r.startsWith('BEARD')), 'giới không rõ → không râu');
    assert.equal(f.morphs.mq_brow_bone, FG.faceFromChart({ dayGan: '庚', age: 50 }, 'nam', 'd1').morphs.mq_brow_bone, 'tướng giới = nam');
  }
  assert.ok(FG.faceFromChart({ dayGan: '庚', age: 50 }, 'nam', 'd2').rules.includes('BEARD.long'), 'nam · 50 tuổi · can Kim → râu dài');
  assert.ok(FG.faceFromChart({ dayGan: '己', age: 50 }, 'nữ', 'd3').beard === null && FG.faceFromChart({ dayGan: '己', age: 20 }, 'nam', 'd4').beard === null && FG.faceFromChart({ dayGan: '己', age: 50 }, 'nam', 'd5').beard === 'goatee');
  for (const g of ['nữ', 'nu', 'female', 'F', '女', 0]) assert.equal(FG.normalizeGender(g), 'nữ');
  for (const g of ['nam', 'male', 'M', '男', 1]) assert.equal(FG.normalizeGender(g), 'nam');
});

// ---------------------------------------------------------------------------
// 5. Người chơi (hồ sơ đã lưu) · NPC (lá số tổng hợp)
// ---------------------------------------------------------------------------
check('faceForPlayer: ngày can = engine · đầu thai (incarnation) ưu tiên ngày sinh thật · Kỵ Kim hạ sống mũi · hồ sơ trống → trung tính', () => {
  const base = { look: 'hero_f', birth: { y: 1994, m: 5, d: 12, h: 12, mi: 0, gender: 'nữ', hourUnknown: false }, yong: { primary: '金', accent: '', ji: '火' } };
  assert.equal(FG.playerChartFields(base).dayGan, buildChart(1994, 5, 12, 12, 0, 'nữ').dayMaster.gan);
  const f1 = FG.faceForPlayer(base);
  assert.ok(f1.rules.includes('GAN_戊') && f1.rules.includes('YONG_金') && f1.rules.includes('JI_火') && f1.rules.includes('GENDER.nữ'), json(f1.rules));
  assert.equal(f1, f1); assert.equal(json(FG.faceForPlayer(base)), json(f1), 'định theo hồ sơ');
  const p2 = { ...base, incarnation: { year: 1985, month: 11, day: 3, hour: 23, minute: 30, gender: 'nữ', fictional: true }, yong: { primary: '木', accent: '火', ji: '金' } };
  const f2 = FG.faceForPlayer(p2), F2 = FG.playerChartFields(p2);
  assert.equal(F2.dayGan, '丁', '23:30 → ngày can hôm sau (cùng quy ước engine)');
  assert.equal(json(f2), json(FG.faceFromChart(F2, 'nữ', '1985-11-3-23-30|nữ')), 'cùng MỘT hàm faceFromChart; hạt = khóa sinh của lá số đang dùng');
  assert.ok(f2.morphs.mq_nose_bridge < 0 && json(f2.morphs) !== json(f1.morphs), 'đổi lá → đổi mặt');
  const noHour = { ...base, birth: { ...base.birth, hourUnknown: true } };
  assert.equal(FG.playerChartFields(noHour).dayGan, buildChart(1994, 5, 12, 12, 0, 'nữ').dayMaster.gan);
  for (const bad of [null, undefined, {}, { look: 'hero_m' }, { birth: { y: 'x' } }, { birth: { y: 1994, m: 2, d: 30 } }, { incarnation: { year: 1994 } }]) {
    const f = FG.faceForPlayer(bad);
    assert.ok(inRange(f) && pairsOk(f.morphs), 'không ném lỗi với hồ sơ thiếu');
  }
  assert.equal(FG.playerGender({ look: 'hero_f' }), 'nữ'); assert.equal(FG.playerGender({ look: 'hero_m' }), 'nam');
  assert.ok(vecOf(FG.faceForPlayer({ look: 'hero_m' })).every((x) => x === 0), 'không rõ ngày sinh → trung tính (không hạt thì không bịa nét riêng)');
  // RÂU: lá số «kêu» râu (1994-05-12 nam: nhật chủ 戊, ≥ 28 tuổi) nhưng rig hero chưa nhận gear → mặt người chơi KHÔNG khai râu
  const bm = { look: 'hero_m', birth: { y: 1994, m: 5, d: 12, h: 12, mi: 0, gender: 'nam' } }, raw = FG.faceFromChart(FG.playerChartFields(bm), FG.playerGender(bm), '1994-5-12-12-0|nam'); // cùng hạt với faceForPlayer
  assert.equal(raw.beard, 'long', 'lá số vẫn giữ lời «râu dài» cho lần nối gear người chơi');
  const pf = FG.faceForPlayer(bm);
  assert.equal(pf.beard, null, 'rig hero chưa nhận gear râu → beard = null'); assert.ok(!pf.rules.some((r) => r.startsWith('BEARD')), json(pf.rules));
  assert.ok(!FG.describeFace(pf).some((x) => /Râu/.test(x)), 'mô tả không được nói «râu» về nhân vật không râu');
  assert.equal(json(pf.morphs), json(raw.morphs), 'bỏ lời râu không đổi morph'); assert.equal(pf.skinShift, raw.skinShift);
  // faceWithoutBeard: chỉ bỏ beard + rule BEARD.*, mọi thứ khác giữ nguyên (tham chiếu), kết quả đóng băng
  const nb = FG.faceWithoutBeard(raw);
  assert.equal(nb.beard, null); assert.ok(!nb.rules.some((r) => r.startsWith('BEARD')) && nb.rules.length === raw.rules.length - 1, json(nb.rules));
  assert.equal(nb.morphs, raw.morphs); assert.equal(nb.skinShift, raw.skinShift); assert.equal(nb.type, raw.type); assert.ok(Object.isFrozen(nb) && Object.isFrozen(nb.rules));
  assert.equal(FG.faceWithoutBeard(nb), nb, 'mặt vốn không râu → trả lại đúng đối tượng'); assert.equal(FG.faceWithoutBeard(null), null);
});

check('Lá số tổng hợp cho NPC: RẺ (10.000 lá < 1,5 s — không chạy analyze), định theo seed, đúng dạng chartFields', () => {
  const t = performance.now();
  let s = 0;
  for (let i = 0; i < 10000; i++) s += FG.syntheticChartForNpc(`n|${i}`, (i * 7) % 80).wxPct['木'];
  const ms = performance.now() - t;
  assert.ok(ms < 1500, `quá chậm: ${ms.toFixed(0)} ms / 10.000 lá`);
  assert.equal(json(FG.syntheticChartForNpc('a', 30)), json(FG.syntheticChartForNpc('a', 30)));
  for (let i = 0; i < 400; i++) {
    const c = FG.syntheticChartForNpc(`c|${i}`, 20 + i % 50), sum = FG.WUXING.reduce((a, w) => a + c.wxPct[w], 0);
    assert.ok(Object.keys(FG.GAN_FACE).includes(c.dayGan) && Math.abs(sum - 100) < 0.5 && c.gods.quansa + c.gods.thucan + c.gods.thuong <= 3 && Object.values(c.gods).every((x) => x >= 0 && x <= 3), json(c)); // 3 can: Tỷ Kiếp không thuộc 3 nhóm
    assert.ok(FG.WUXING.includes(c.yongPrimary) && FG.WUXING.includes(c.yongJi) && c.yongPrimary !== c.yongJi, json(c));
    assert.ok(['Thân vượng', 'Thân quá vượng', 'Thân nhược', 'Thân quá nhược'].includes(c.strengthLevel));
  }
  assert.equal(FG.syntheticChartForNpc('a').age, 30);
});

check('Hình mặt (type) ∈ 6 chữ FACE_READING §2 · mặt trung tính / mặt phẳng không gán hình · chữ Điền cho 戊, chữ Do cho 己/癸', () => {
  for (const k of Object.keys(FG.FACE_TYPES)) assert.match(k, /^(dien|do|giap|dung|muc|than)$/);
  const seen = new Set();
  for (let i = 0; i < 1500; i++) { const f = FG.faceFromChart(FG.syntheticChartForNpc(`t|${i}`), i % 2 ? 'nam' : 'nữ', `t|${i}`); assert.ok(f.type === null || FG.FACE_TYPES[f.type], `type lạ: ${f.type}`); seen.add(f.type); }
  for (const k of ['dien', 'do', 'giap', 'dung', 'muc', 'than']) assert.ok(seen.has(k), `không bao giờ ra hình mặt ${k}`);
  assert.equal(FG.faceFromChart(null, null).type, null);
  assert.equal(FG.faceFromChart({ dayGan: '戊' }, 'nam', 'x').type, 'dien');
  for (const g of ['己', '癸']) assert.equal(FG.faceFromChart({ dayGan: g }, 'nữ', 'x').type, 'do', g);
});

// ---------------------------------------------------------------------------
// 6. describeFace
// ---------------------------------------------------------------------------
check('describeFace: MỌI câu chứa token rule (GAN_/WX_/BEAUTY_/CUNG_), TRÍCH đúng nguyên văn KB; chưa lập số → «Tướng sẽ định khi lập lá số»', () => {
  REAL.slice(0, 250).map(faceOf).forEach((f) => {
    const s = FG.describeFace(f);
    assert.ok(s.length >= 2 && s.length === f.rules.length + (f.type ? 1 : 0), `${f.info.gan}: ${s.length} câu / ${f.rules.length} rule`);
    for (const x of s) assert.ok(TOKEN.test(x), `câu thiếu token rule: ${x}`);
    assert.ok(s[0].includes(KB.GAN_APPEARANCE[f.info.gan].face) && s[0].includes(`GAN_APPEARANCE.${f.info.gan}`), s[0]);
    if (f.info.modType && f.info.modType !== 'balanced') assert.ok(s.some((x) => x.includes(KB.WX_APPEARANCE_MOD[f.info.dominant][f.info.modType])), 'thiếu nguyên văn modifier');
    if (f.info.modType === 'balanced') assert.ok(s.some((x) => x.includes(KB.WX_APPEARANCE_MOD[f.info.dominant].balanced)), 'thiếu nguyên văn «cân»');
    for (const b of f.info.beauty) assert.ok(s.some((x) => x.includes(`BEAUTY_COMBOS.${b}`) && x.includes(KB.BEAUTY_COMBOS[b].name)), `thiếu ${b}`);
  });
  const d = FG.faceFromChart({ dayGan: '甲', wxPct: { 木: 44, 火: 22, 土: 12, 金: 11, 水: 11 }, yongPrimary: '金', yongJi: '木', strengthLevel: 'Thân vượng', gods: { quansa: 2, thucan: 1, thuong: 0 }, age: 40 }, 'nam', 'desc');
  const s = FG.describeFace(d);
  for (const tok of ['GAN_APPEARANCE.甲', 'WX_APPEARANCE_MOD.木.tooMuch', 'WX_APPEARANCE_MOD.金.balanced', 'WX_APPEARANCE_MOD.木.tooMuch × 0.5', 'GAN_APPEARANCE.build', 'CUNG_官禄', 'CUNG_相貌']) assert.ok(s.some((x) => x.includes(tok)), `thiếu ${tok}: ${json(s)}`);
  assert.ok(!s.some((x) => x.includes('CUNG_福德')), 'không có Thực Ấn ≥ 2 → không được bịa câu');
});

check('describeFace — PHỦ ĐỦ (chặn hồi quy «rule có mà không có câu»): MỌI rule id facegen sinh ra đều có câu; không câu trùng; không id lạ', () => {
  const seen = new Map(); let n = 0, tooLittle = 0;
  const push = (f, tag) => {
    n++; const s = FG.describeFace(f);
    assert.equal(s.length, f.rules.length + (f.type ? 1 : 0), `${tag}: ${f.rules.length} rule → ${s.length} câu · rules = ${json(f.rules)}`);
    assert.equal(new Set(s).size, s.length, `${tag}: câu trùng`);
    for (const x of s) assert.ok(TOKEN.test(x) && x.length > 20, `${tag}: câu thiếu token rule / quá ngắn: ${x}`);
    for (const r of f.rules) seen.set(r, (seen.get(r) || 0) + 1);
    if (f.info?.modType === 'tooLittle') tooLittle++;
  };
  // vét 10 can × 3 giới × 5 hành chủ đạo × 3 mức × 5 Dụng thần (Kỵ = hành cách 2) × 5 mức vượng suy × 4 bộ thập thần × 2 tuổi (quay vòng)
  const LV = ['Thân vượng', 'Thân quá vượng', 'Thân nhược', 'Thân quá nhược', 'Thân trung hòa (cân bằng — Dụng theo cách cục)'];
  const GODSETS = [{ quansa: 2, thucan: 0, thuong: 0 }, { quansa: 0, thucan: 2, thuong: 0 }, { quansa: 0, thucan: 0, thuong: 2 }, { quansa: 0, thucan: 0, thuong: 0 }];
  for (const gan of Object.keys(FG.GAN_FACE)) for (const gender of ['nam', 'nữ', null]) for (const dom of FG.WUXING) for (const kind of ['tooMuch', 'tooLittle', 'balanced']) for (const yp of FG.WUXING) {
    const pct = {}; for (const w of FG.WUXING) pct[w] = 20;
    if (kind === 'tooMuch') { pct[dom] = 46; for (const w of FG.WUXING) if (w !== dom) pct[w] = 13.5; }
    else if (kind === 'tooLittle') { pct[dom] = 10; for (const w of FG.WUXING) if (w !== dom) pct[w] = 22.5; } // max ≤ 15 % KHÔNG thể xảy ra khi 5 hành tổng 100
    else { pct[dom] = 26; for (const w of FG.WUXING) if (w !== dom) pct[w] = 18.5; } // cân: dom dẫn đầu nhẹ 26 % (20/20/20/20/20 thì Mộc luôn thắng hoà)
    push(FG.faceFromChart({ dayGan: gan, wxPct: pct, yongPrimary: yp, yongJi: FG.WUXING[(FG.WUXING.indexOf(yp) + 2) % 5], strengthLevel: LV[n % 5], gods: GODSETS[n % 4], age: n % 2 ? 20 : 50 }, gender, `full|${gan}`), `${gan}/${gender}/${dom}.${kind}`);
  }
  for (const [a, b] of [['金', '水'], ['木', '火'], ['木', '金']]) { // 3 tổ hợp nhan sắc (đủ ngưỡng 25 % của cả hai hành)
    const pct = {}; for (const w of FG.WUXING) pct[w] = w === a || w === b ? 30 : 40 / 3;
    push(FG.faceFromChart({ dayGan: '丙', wxPct: pct }, 'nam', `beauty|${a}${b}`), `beauty ${a}+${b}`);
  }
  const expected = new Set([
    ...Object.keys(FG.GAN_FACE).map((g) => `GAN_${g}`),
    ...FG.WUXING.flatMap((w) => ['tooMuch', 'tooLittle', 'balanced'].map((k) => `WX_${w}.${k}`)),
    ...['jinShui', 'muHuo', 'muJin'].map((b) => `BEAUTY_COMBOS.${b}`),
    ...FG.WUXING.flatMap((w) => [`YONG_${w}`, `JI_${w}`]),
    ...['vuong', 'quaVuong', 'nhuoc', 'quaNhuoc'].map((k) => `STRENGTH.${k}`),
    ...['quansa', 'thucan', 'thuong'].map((k) => `GODS.${k}`),
    'GENDER.nam', 'GENDER.nữ', 'GENDER_default', 'BEARD.long', 'BEARD.goatee',
  ]);
  const unknown = [...seen.keys()].filter((r) => !expected.has(r));
  assert.ok(!unknown.length, `rule id LẠ (không trong danh sách — nhiều khả năng gõ sai): ${json(unknown)}`);
  // GHI CHÚ KIẾN THỨC: «hành chủ đạo ≤ 15 %» không thể xảy ra (5 hành tổng 100 → hành cao nhất luôn ≥ 20 %) — engine assessAppearance
  // cũng vậy, facegen đi đúng theo nó. 5 id WX_*.tooLittle vì thế KHÔNG sinh ra từ lá thật; vẫn phải có câu nếu ai đó đưa rule đó vào.
  assert.equal(tooLittle, 0, 'hành chủ đạo ≤ 15 % không thể xảy ra trên đầu vào hợp lệ');
  for (const w of FG.WUXING) { const s = FG.describeFace({ rules: [`WX_${w}.tooLittle`], info: { dominant: w, dominantPct: 12 }, morphs: {}, type: null }); assert.equal(s.length, 1); assert.ok(s[0].includes(KB.WX_APPEARANCE_MOD[w].tooLittle) && s[0].includes('QUÁ YẾU'), `${w}: ${json(s)}`); }
  const missing = [...expected].filter((r) => !seen.has(r) && !/\.tooLittle$/.test(r));
  assert.ok(!missing.length, `rule id không bao giờ sinh ra từ đầu vào hợp lệ: ${json(missing)}`);
  assert.ok(seen.get('GENDER_default') > 0 && seen.get('BEARD.goatee') > 0 && seen.get('BEARD.long') > 0 && seen.get('GODS.thuong') > 0, json([...seen]));
  console.log(`     · ${n.toLocaleString('en-US')} bộ mặt · ${seen.size} rule id có câu (5 id tooLittle kiểm bằng tay)`);
});

// ---------------------------------------------------------------------------
// 7. apply-face (lưới giả) + đăng ký nhân vật người chơi
// ---------------------------------------------------------------------------
check('apply-face: lưới CÓ dictionary → đúng influence theo TÊN (không theo thứ tự), kẹp theo số lớp có thật, không đụng morph lạ', () => {
  const m = mkMesh({ blink: 0, mq_lip_full: 1, mq_jaw_wide: 2, mq_face_long: 3, Viseme_AA: 4 });
  m.morphTargetInfluences[0] = 0.33; m.morphTargetInfluences[4] = 0.8;
  const root = mkRoot([{ isBone: true, children: [m] }]);
  const r = AF.applyFace(root, { morphs: { mq_face_long: 0.5, mq_jaw_wide: -0.25, mq_lip_full: 0.75, mq_chin_taper: 9 } }, 'hero_m');
  assert.deepEqual(m.morphTargetInfluences.slice(), [0.33, 0.75, -0.25, 0.5, 0.8]);
  assert.equal(r.meshes, 1); assert.equal(r.dicts, 1); assert.equal(r.withFace, 1); assert.equal(r.values, 3);
  assert.equal(m.morphTargetInfluences.length, 5, 'không đổi số lớp morph');
  assert.equal(root.userData.hqFaceSig.length, 26);
  const short = mkMesh({ mq_face_long: 7, mq_eye_wide: 0 });
  assert.doesNotThrow(() => AF.applyFace(short, P1, 'x'));
  assert.equal(short.morphTargetInfluences[0], P1.morphs.mq_eye_wide, 'chỉ ghi chỉ số trong khoảng số lớp có thật');
});

check('apply-face: lưới KHÔNG có morph (GLB hiện tại) → no-op an toàn, console.warn ĐÚNG MỘT lần mỗi (rig, geometry), không ném lỗi', () => {
  const plain = mkMesh(undefined), empty = mkMesh(undefined); delete empty.morphTargetDictionary;
  const named = mkMesh({ blink: 0, jawOpen: 1 }), noInf = mkMesh({ mq_lip_full: 0, mq_eye_wide: 1 }); delete noInf.morphTargetInfluences;
  const root = mkRoot([mkRoot([plain]), mkRoot([{ isMesh: false, children: [empty, named] }]), noInf]);
  const seen = []; const orig = console.warn; console.warn = (...a) => { seen.push(a.join(' ')); };
  const before = AF.faceStats();
  try {
    for (let i = 0; i < 6; i++) {
      const r = AF.applyFace(root, P1, 'npc_lao');
      assert.equal(r.meshes, 4); assert.equal(r.dicts, 1); assert.equal(r.withFace, 0);
    }
  } finally { console.warn = orig; }
  assert.equal(seen.length, 4, `cảnh báo phải đúng 4 (4 geometry khác nhau, mỗi cái 1 lần): ${json(seen)}`);
  assert.ok(seen.every((s) => s.startsWith('[facegen] npc_lao')), json(seen));
  const st = AF.faceStats();
  assert.equal(st.characters - before.characters, 1, 'một gốc nhân vật');
  assert.equal(st.calls - before.calls, 6);
  assert.equal(AF.applyFace(null, P1, 'x').meshes, 0); assert.equal(AF.applyFace(root, null, 'x').meshes, 0);
  assert.equal(AF.applyFace(root, { skinShift: 1 }, 'x').meshes, 0, 'không có morphs → không duyệt');
  assert.equal(AF.faceStats().calls - before.calls, 6, 'chỉ 6 lần gọi hợp lệ được đếm');
  const throwing = { traverse() { throw new Error('boom'); } };
  quiet(() => assert.equal(AF.applyFace(throwing, P1).meshes, 0, 'traverse ném lỗi → không lan'));
});

check('LOD (spec §4): lưới xa (bản sao) + lưới gần (dictionary chép từ lưới nguồn) → applyFace ghi HAI bậc CÙNG influences theo tên; đổi mặt → cả hai đổi', () => {
  const src = mkMesh({ mq_face_long: 0, mq_jaw_wide: 1, blink: 2 });
  const far = mkMesh({ ...src.morphTargetDictionary });                       // cloneSkinned: Mesh.copy chép dictionary + influences
  const near = mkMesh(undefined); near.morphTargetInfluences = [0, 0, 0];    // new SkinnedMesh(geometry): influences mới, chưa có tên
  near.morphTargetDictionary = src.morphTargetDictionary;                     // characters.loadNear: chép lại tên
  assert.equal(near.morphTargetDictionary.mq_jaw_wide, 1);
  const root = mkRoot([mkRoot([far]), mkRoot([near])]);
  AF.applyFace(root, P1, 'hero_m');
  assert.deepEqual(near.morphTargetInfluences.slice(), far.morphTargetInfluences.slice());
  assert.equal(far.morphTargetInfluences[0], P1.morphs.mq_face_long); assert.equal(far.morphTargetInfluences[1], P1.morphs.mq_jaw_wide); assert.equal(far.morphTargetInfluences[2], 0);
  AF.applyFace(root, P2, 'hero_m');
  assert.deepEqual(near.morphTargetInfluences.slice(), far.morphTargetInfluences.slice());
  assert.equal(near.morphTargetInfluences[0], P2.morphs.mq_face_long, 'đổi mặt → lưới gần theo kịp');
});

await checkAsync('HỢP ĐỒNG GLB (three r170 + GLTFLoader THẬT, GLB dựng trong bộ nhớ): đủ shape key + meshes[].extras.targetNames → mặt hiện; lệch 1 trong 3 → loader bỏ tên, mặt KHÔNG hiện; LOD bằng lớp three thật', async () => {
  const meshOf = (g) => { let m = null; g.scene.traverse((o) => { if (o.isMesh && !m) m = o; }); return m; };
  const load = async (opt) => meshOf(await loadGlb(miniGlb(opt)));
  const zeros = () => new Array(12).fill(0), seen = [], ow = console.warn; console.warn = (...a) => { seen.push(a.join(' ')); };
  try {
    const ok = await load({ targets: 12, names: [...FG.FACE_MORPHS] });
    assert.deepEqual(AF.applyFace(ok, P1, 'glb'), { meshes: 1, dicts: 1, withFace: 1, unnamed: 0, values: 12 }, 'GLB đúng hợp đồng: ghi đủ 12 morph');
    assert.deepEqual([...ok.morphTargetInfluences], vecOf(P1), 'influences theo đúng THỨ TỰ FACE_MORPHS');
    assert.equal(AF.applyFace(ok, { morphs: { mq_face_long: 0.5 } }, 'glb').values, 12, 'thiếu khoá → khoá đó ghi 0 (mặt mới không giữ morph của mặt cũ)');
    assert.equal(ok.morphTargetInfluences[ok.morphTargetDictionary.mq_face_long], 0.5); assert.equal(ok.morphTargetInfluences.reduce((a, b) => a + Math.abs(b), 0), 0.5, '11 khoá còn lại = 0');
    // ba cách GLB hay sai → không hiện mặt, không ném lỗi, không ghi giá trị nào
    for (const [label, opt] of [['thiếu targetNames', { targets: 12, names: null }], ['số tên ≠ số target', { targets: 12, names: FG.FACE_MORPHS.slice(0, 11) }], ['tên đặt ở node.extras', { targets: 12, names: FG.FACE_MORPHS, namesAt: 'node' }]]) {
      const m = await load(opt);
      assert.equal(m.morphTargetInfluences.length, 12, `${label}: loader vẫn dựng 12 influence`);
      assert.deepEqual(Object.keys(m.morphTargetDictionary).sort(), [...Array(12).keys()].map(String).sort(), `${label}: dictionary chỉ còn tên SỐ`);
      assert.equal(AF.applyFace(m, P1, 'glb-sai').withFace, 0, `${label}: không ghi được morph nào`);
    }
    // GLB KHÔNG có shape key (= toàn bộ GLB hiện tại) → no-op an toàn: 0 dictionary, 0 giá trị
    assert.deepEqual(AF.applyFace(await load({ targets: 0, names: null }), P1, 'glb-khong-morph'), { meshes: 1, dicts: 0, withFace: 0, unnamed: 0, values: 0 });
  } finally { console.warn = ow; }
  assert.ok(seen.filter((s) => /\[facegen\] glb-sai/.test(s)).length === 3, `cảnh báo [facegen] đúng 1 lần mỗi GLB sai: ${json(seen)}`);
  assert.equal(seen.filter((s) => /\[facegen\] glb-khong-morph/.test(s)).length, 1, 'GLB không có morph → cảnh báo đúng 1 lần');
  assert.ok(seen.some((s) => /Invalid extras\.targetNames length/.test(s)), 'GLTFLoader tự cảnh báo khi số tên lệch');
  assert.equal(seen.filter((s) => /\[facegen\] glb:/.test(s)).length, 0, 'GLB đúng hợp đồng → không cảnh báo');
  // LOD đúng như characters.js: bậc xa = cloneSkinned(g.scene) · bậc gần = new SkinnedMesh(src.geometry, mats) + chép dictionary
  const g = await loadGlb(miniGlb({ targets: 12, names: [...FG.FACE_MORPHS] })), src = meshOf(g);
  const sk = new THREE.SkinnedMesh(src.geometry, src.material); sk.morphTargetDictionary = src.morphTargetDictionary; sk.morphTargetInfluences = src.morphTargetInfluences;
  const bone = new THREE.Bone(); sk.add(bone); sk.bind(new THREE.Skeleton([bone]));
  const scene = new THREE.Group(); scene.add(sk);
  const a = meshOf({ scene: cloneSkinned(scene) }), b = meshOf({ scene: cloneSkinned(scene) }), near = new THREE.SkinnedMesh(src.geometry, src.material.clone());
  assert.equal(near.morphTargetInfluences.length, 12, 'r170: lưới gần tự có influence = 0 theo số lớp của geometry');
  assert.ok(Object.keys(near.morphTargetDictionary).every((k) => /^\d+$/.test(k)), '…nhưng dictionary chỉ là tên SỐ → quên chép là mất mặt sau khi đổi LOD');
  if (src.morphTargetDictionary) near.morphTargetDictionary = src.morphTargetDictionary; // = dòng chép trong characters.loadNear
  const root = new THREE.Group(); root.add(near, a); AF.applyFace(root, P1, 'hero_m');
  assert.deepEqual([...near.morphTargetInfluences], [...a.morphTargetInfluences], 'hai bậc CÙNG influences'); assert.deepEqual([...a.morphTargetInfluences], vecOf(P1));
  assert.deepEqual([...b.morphTargetInfluences], zeros(), 'bản sao khác không bị lan (influences là mảng RIÊNG từng bản sao)'); assert.deepEqual([...src.morphTargetInfluences], zeros(), 'lưới nguồn trong cache assets không bị đụng');
  AF.applyFace(root, P2, 'hero_m'); assert.deepEqual([...near.morphTargetInfluences], vecOf(P2), 'đổi mặt → lưới gần theo kịp');
});

check('applyFaceToLive + refacePlayer: nhân vật có setFace → gọi setFace; gốc Object3D → chỉ morph; thiếu nhân vật / thiếu mặt → false, không lỗi; đăng ký nhân vật người chơi (kể cả nhánh đua)', () => {
  const calls = []; const hero = { id: 'hero_m', setFace: (p) => { calls.push(p); return p; } };
  assert.equal(AF.refacePlayer(P1), false, 'chưa có nhân vật người chơi → false, không lỗi');
  AF.setPlayerCharacter(hero);
  assert.equal(AF.playerCharacter(), hero);
  assert.equal(AF.refacePlayer(P1), true); assert.equal(calls[0], P1);
  assert.equal(AF.refacePlayer(null), false); assert.equal(AF.applyFaceToLive(null, P1), false); assert.equal(AF.applyFaceToLive(hero, null), false);
  const boom = { setFace() { throw new Error('mesh hỏng'); } };
  quiet(() => assert.equal(AF.applyFaceToLive(boom, P1), false, 'setFace ném lỗi → không lan'));
  const m = mkMesh({ mq_lip_full: 0 }); const root = mkRoot([m]);
  assert.equal(AF.applyFaceToLive({ id: 'npc_nu', obj: root }, P1), true); assert.equal(m.morphTargetInfluences[0], P1.morphs.mq_lip_full);
  assert.equal(AF.applyFaceToLive(root, P1), true);
  const v = AF.faceVersion(); AF.refacePlayer(P2);                           // đầu thai XẢY RA trong lúc nhân vật mới còn đang tải
  const calls2 = []; AF.setPlayerCharacter({ id: 'hero_m', setFace: (p) => calls2.push(p) }, v);
  assert.equal(calls2[0], P2, 'nhánh đua: mặt mới nhất thắng');
  AF.refacePlayer(P1); const v3 = AF.faceVersion(); const calls3 = []; // nhân vật tạo xong với mặt đã tính SAU lần đầu thai gần nhất
  AF.setPlayerCharacter({ setFace: (p) => calls3.push(p) }, v3);
  assert.equal(calls3.length, 0, 'mặt đã tính SAU lần đầu thai → không đè');
  assert.equal(AF.faceStats().players, 3, 'mỗi lần tạo nhân vật người chơi đếm đúng 1');
});

// ---------------------------------------------------------------------------
// 8. npc-variety — mặt đi cùng tint, chữ ký, thiên hướng vóc dáng
// ---------------------------------------------------------------------------
const GENDER_OK = (n) => NV.RIG_META[n.look].gender === n.gender;

check('enrichNpc: gắn tint.face (12 morph đúng thứ tự) · da theo lá số trong biên · chiều cao / bề ngang trong range RIG_META · tên / giới tính / rig đúng', () => {
  const dir = NV.createVarietyDirector();
  const roles = ['Người đi đường', 'Chủ đò', 'Thợ mộc', 'Lang trung', 'Thủ thư', 'Tiểu nhị', 'Làm vườn', 'Học trò', 'Đạo sĩ'];
  let n = 0;
  for (let i = 0; i < 400; i++) {
    const raw = { id: `e_${i}`, role: roles[i % roles.length], x: (i % 20) * 120, z: Math.floor(i / 20) * 120, age: 12 + (i * 7) % 70 };
    const out = dir.enrichNpc(raw, { seed: `e|${i}`, assignName: true });
    const f = out.tint.face, meta = NV.RIG_META[out.look];
    assert.ok(f && f.morphs, 'thiếu tint.face'); assert.deepEqual(Object.keys(f.morphs), [...FG.FACE_MORPHS]);
    const cf = FG.faceFromChart(FG.syntheticChartForNpc(`e|${i}`, raw.age), out.gender, `e|${i}`); // lá «gọi» râu → chỉ giữ lời râu khi gear mặc đúng món đó
    assert.equal(json(f), json(out.gear.face === `npc_beard_${cf.beard}` ? cf : FG.faceWithoutBeard(cf)), 'mặt định theo seed + giới tính + tuổi');
    assert.equal(out.tint.skinShift, f.skinShift); assert.ok(inRange(f));
    assert.ok(out.height >= meta.height[0] && out.height <= meta.height[1], `${out.id}: cao ${out.height} ngoài ${meta.height}`);
    assert.ok(out.build.x >= meta.build[0] && out.build.x <= meta.build[1], `${out.id}: bề ngang ${out.build.x} ngoài ${meta.build}`);
    assert.ok(GENDER_OK(out) && NV.validateNpcGenderRig(out).ok && out.name.length >= 3 && out.lines.length >= 1);
    n++;
  }
  assert.equal(n, 400);
  const keep = dir.enrichNpc({ id: 'k1', role: 'Người đi đường', gender: 'nam', look: 'npc_merchant', height: 1.5, build: { x: 1.3, z: 1.2 }, tint: { paletteId: 'ind_1', primary: [0.6, 0.52, 0.4], accent: [0.1, 0.56, 0.68], skinShift: 0.04 } }, { seed: 'k1', forceLook: true });
  assert.equal(keep.height, 1.5, 'chiều cao người gọi đặt rõ → giữ'); assert.equal(keep.build.x, 1.3);
  assert.equal(keep.tint.skinShift, 0.04, 'tint.skinShift người gọi đưa vào → được ưu tiên'); assert.ok(keep.tint.face, 'vẫn có mặt');
});

check('enrichNpc: dòng rút ngẫu nhiên KHÔNG đổi so với trước khi có mặt — hem / clip đi bộ / nhịp / tốc độ / chào đúng như bản cũ; chiều cao bề ngang chỉ LỆCH THEO lá số', () => {
  for (const [i, look] of ['npc_merchant', 'npc_villager', 'npc_lao', 'hero_f', 'npc_ba', 'hero_m'].entries()) {
    const seed = `old|${i}`, meta = NV.RIG_META[look];
    const n = NV.createVarietyDirector().enrichNpc({ id: seed, role: 'Người đi đường', gender: meta.gender, look, x: 40 * i, z: -90 }, { seed, forceLook: true, assignName: true });
    // dựng lại đúng thứ tự rút của bản cũ: bảng màu → cao → bề ngang x → bề ngang z → sắc da → hem → clip đi → nhịp → tốc độ → chào
    const r = NV.seededRng(seed), f = n.tint.face;
    const pal = r(); const oldH = meta.height[0] + r() * (meta.height[1] - meta.height[0]); const oldB = meta.build[0] + r() * (meta.build[1] - meta.build[0]);
    const rBz = r(), oldBz = +(oldB * (0.96 + rBz * 0.08)).toFixed(3), oldSkin = +((r() - 0.5) * 0.14).toFixed(3), hem = +((r() - 0.5) * 0.14).toFixed(3);
    const clips = (look === 'npc_lao' || look === 'npc_ba') ? ['walk', 'walk2', 'walk4', 'walk5'] : ['walk', 'walk2', 'walk3', 'walk5'];
    const walkClip = clips[Math.floor(r() * clips.length)], animRate = +(0.86 + r() * 0.28).toFixed(3), walkSpeed = +(0.90 + r() * 0.32).toFixed(3);
    // NGUYÊN VĂN biểu thức của enrichNpc (ngắn mạch: lần rút 2 chỉ xảy ra khi lần 1 ≥ 0,45 — y như bundle đã deploy);
    // ghi lại thành 2 phép rút riêng cho rõ: đây là HÀNH VI CÓ SẴN, test không được «sửa» nó thành 1 lần rút.
    const g1 = r(); const greetClip = g1 < 0.45 ? 'bow' : (r() < 0.8 ? 'wave' : 'agree');
    assert.equal(n.tint.hem, hem, `${look}: hem`); assert.equal(n.walkClip, walkClip, `${look}: clip đi`); assert.equal(n.animRate, animRate, `${look}: nhịp`);
    assert.equal(n.walkSpeed, walkSpeed, `${look}: tốc độ`); assert.equal(n.greetClip, greetClip, `${look}: chào`);
    assert.equal(n.build.z, +(n.build.x * (0.96 + rBz * 0.08)).toFixed(3), `${look}: bề ngang z (cùng hệ số 0,96–1,04 của bề ngang x)`);
    assert.ok(n.tint.skinShift !== oldSkin || f.skinShift === oldSkin, `sắc da: lá số ${f.skinShift} / rút ngẫu nhiên cũ ${oldSkin}`);
    assert.ok((f.bias.h > 0 && n.height >= +oldH.toFixed(3) - 1e-9) || (f.bias.h < 0 && n.height <= +oldH.toFixed(3) + 1e-9) || (f.bias.h === 0 && n.height === +oldH.toFixed(3)), `${look}: cao ${n.height} / cũ ${oldH.toFixed(3)} / thiên ${f.bias.h}`);
    assert.ok((f.bias.b > 0 && n.build.x >= +oldB.toFixed(3) - 1e-9) || (f.bias.b < 0 && n.build.x <= +oldB.toFixed(3) + 1e-9) || (f.bias.b === 0 && n.build.x === +oldB.toFixed(3)), `${look}: bề ngang ${n.build.x} / cũ ${oldB.toFixed(3)} / thiên ${f.bias.b}`);
    if (f.bias.h === 0) assert.equal(n.height, +oldH.toFixed(3), 'can không thiên → cao y như cũ');
    assert.notEqual(n.tint.skinShift, undefined); assert.ok(n.tint.skinShift === f.skinShift, 'sắc da = theo lá số');
  }
});

check('Thiên hướng GAN_APPEARANCE (spec §2, dòng cuối) — lệch MỀM, luôn trong range RIG_META, KHÔNG dồn cứng ở biên range, đơn điệu theo sức thiên (30.000 NPC)', () => {
  const dir = NV.createVarietyDirector(), g = { h: { hi: [], lo: [], edge: 0, all: 0 }, b: { hi: [], lo: [], edge: 0, all: 0 } }, by = { h: new Map(), b: new Map() };
  for (let i = 0; i < 30000; i++) {
    const n = dir.enrichNpc({ id: `b_${i}`, role: 'Người đi đường', x: (i % 200) * 70, z: Math.floor(i / 200) * 70 }, { seed: `b|${i}`, assignName: true });
    const m = NV.RIG_META[n.look], f = n.tint.face;
    for (const [k, v, rg] of [['h', n.height, m.height], ['b', n.build.x, m.build]]) {
      assert.ok(Number.isFinite(v) && v >= rg[0] - 1e-9 && v <= rg[1] + 1e-9, `${n.id}: ${k} = ${v} ngoài range RIG_META ${rg}`); // KẸP trong range RIG_META
      const t = (v - rg[0]) / (rg[1] - rg[0]); g[k].all++;
      if (v <= rg[0] + 1e-9 || v >= rg[1] - 1e-9) g[k].edge++;                                                        // đứng ĐÚNG ở biên range
      (f.bias[k] > 0 ? g[k].hi : f.bias[k] < 0 ? g[k].lo : []).push(t);
      if (!by[k].has(f.bias[k])) by[k].set(f.bias[k], []);
      by[k].get(f.bias[k]).push(t);
    }
  }
  const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
  for (const k of ['h', 'b']) {
    assert.ok(g[k].hi.length > 3000 && g[k].lo.length > 2000, `quá ít mẫu ${k}`);
    assert.ok(mean(g[k].hi) > 0.6 && mean(g[k].lo) < 0.45, `${k}: thiên dương ${mean(g[k].hi).toFixed(3)} / thiên âm ${mean(g[k].lo).toFixed(3)} (0,5 = không thiên)`);
    // không dồn cứng: tỉ lệ đứng ĐÚNG ở biên range phải ở mức làm tròn tự nhiên (đều → 0,8–1,8 % vì 3 chữ số lẻ; bản «cộng rồi kẹp」 để lại ~33 %)
    assert.ok(g[k].edge / g[k].all < 0.025, `${k}: ${(100 * g[k].edge / g[k].all).toFixed(2)} % NPC đứng đúng ở biên range (dồn cứng)`);
    const ks = [...by[k].keys()].sort((p, q) => q - p), mus = ks.map((b) => mean(by[k].get(b))), tbl = json(ks.map((b, q) => [b, +mus[q].toFixed(3)]));
    for (let j = 1; j < mus.length; j++) assert.ok(mus[j] < mus[j - 1] - 1e-6, `${k}: trung bình vị trí phải GIẢM dần khi thiên âm tăng — ${tbl}`);
    if (by[k].has(0)) assert.ok(Math.abs(mean(by[k].get(0)) - 0.5) < 0.05, `${k}: b = 0 phải ≈ giữa range — ${tbl}`);
  }
});

check('NPC 1.000 seed: ≥ 99 % visualSignature độc bản (gộp MẶT vào chữ ký) · không NPC nào trùng khuôn mặt · 35 m không trùng (rig + họ màu)', () => {
  const dir = NV.createVarietyDirector(), sig = new Map(), fk = new Map(), cell = new Map();
  const roles = ['Người đi đường', 'Chủ đò', 'Thợ mộc', 'Lang trung', 'Thủ thư', 'Tiểu nhị', 'Làm vườn', 'Học trò'];
  for (let i = 0; i < 1000; i++) {
    const x = (i % 40) * 55, z = Math.floor(i / 40) * 55;
    const n = dir.enrichNpc({ id: `fg_${i}`, role: roles[i % roles.length], x, z, age: 12 + (i * 7) % 70 }, { seed: `fg|${i}`, assignName: true });
    const s = NV.visualSignature(n), k = FG.faceKey(n.tint.face);
    assert.ok(s.endsWith(k), 'chữ ký phải chứa khuôn mặt');
    assert.ok(!sig.has(s), `trùng chữ ký ${sig.get(s)} ↔ ${n.id}`); sig.set(s, n.id);
    assert.ok(!fk.has(k), `trùng khuôn mặt ${fk.get(k)} ↔ ${n.id}`); fk.set(k, n.id);
    const cx = Math.floor(x / 35), cz = Math.floor(z / 35);
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) for (const m of cell.get(`${cx + dx},${cz + dz}`) || []) {
      if (Math.hypot(m.x - x, m.z - z) < 35) assert.ok(!(m.look === n.look && m.family === n.tint.family), `nhân bản 35 m: ${m.id} ↔ ${n.id}`);
    }
    cell.set(`${cx},${cz}`, [...(cell.get(`${cx},${cz}`) || []), { id: n.id, x, z, look: n.look, family: n.tint.family }]);
  }
  // nhân bản thật sự (cùng rig + màu + phụ kiện + bề ngang) chỉ khác MẶT → chữ ký khác nhau
  const a = { look: 'npc_villager', tint: { paletteId: 'ind_1', face: FG.faceFromChart({ dayGan: '甲' }, 'nữ', 'q') }, gear: { head: null, face: null, collar: null, back: null, hand: null }, build: { x: 1, z: 1 } };
  const b = { ...a, tint: { ...a.tint, face: FG.faceFromChart({ dayGan: '癸' }, 'nữ', 'w') } };
  assert.notEqual(NV.visualSignature(a), NV.visualSignature(b), 'hai NPC giống nhau mọi thứ trừ mặt → không được trùng chữ ký');
  const noFace = { look: 'npc_villager', tint: { paletteId: 'ind_1' }, gear: a.gear, build: a.build };
  assert.equal(NV.visualSignature(noFace), 'npc_villager|ind_1|0|0|0|0|0|20', 'NPC không có mặt → chữ ký như bản cũ');
});

check('buildCaseClientAppearance: 3 khách Giải Án có mặt theo lá số tổng hợp + da theo lá số, rig / bảng màu / phụ kiện như trước', () => {
  for (let d = 1; d <= 30; d++) for (let slot = 0; slot < 3; slot++) {
    const key = `2026-11-${String(d).padStart(2, '0')}|${slot}|testplayer`, gender = slot === 1 ? 'nữ' : 'nam';
    const app = NV.buildCaseClientAppearance({ key, gender, age: 22 + slot * 9, job: 'Khách phương xa' }, slot), meta = NV.RIG_META[app.look];
    assert.ok(app.tint.face?.morphs, 'thiếu mặt'); assert.deepEqual(Object.keys(app.tint.face.morphs), [...FG.FACE_MORPHS]);
    const cf = FG.faceFromChart(FG.syntheticChartForNpc(`case|${key}`, 22 + slot * 9), gender, `case|${key}`);
    assert.equal(json(app.tint.face), json(app.gear.face === `npc_beard_${cf.beard}` ? cf : FG.faceWithoutBeard(cf)), 'mặt theo lá số tổng hợp (+ râu đúng điều đang mang)');
    assert.equal(app.tint.skinShift, app.tint.face.skinShift);
    assert.equal(meta.gender, gender, 'rig đúng giới'); assert.equal(NV.NPC_PALETTES[(NV.hashStr(`case|${key}`) + slot * 21) % NV.NPC_PALETTES.length].id, app.tint.paletteId, 'bảng màu như cũ');
    assert.ok(app.height >= meta.height[0] && app.height <= meta.height[1] && app.build.x >= meta.build[0] && app.build.x <= meta.build[1]);
  }
});

check('Râu theo lá số → GEAR CÓ SẴN (không thêm shader): nam · Kim/Thổ · ≥ 28 tuổi mang đúng món npc_beard_* khi vai + rig cho phép; không gắn được → KHÔNG khai râu; gear người gọi đặt rõ luôn thắng; nữ 0 râu (4.000 NPC)', () => {
  const dir = NV.createVarietyDirector(), ROLES = ['Người đi đường', 'Chủ đò', 'Thợ mộc', 'Lang trung', 'Thủ thư', 'Tiểu nhị', 'Làm vườn', 'Học trò', 'Đạo sĩ', 'Người gác cổng', 'Thương nhân', 'Khách phương xa'];
  let claimed = 0, wore = 0; const dist = new Map();
  for (let i = 0; i < 4000; i++) {
    const n = dir.enrichNpc({ id: `br_${i}`, role: ROLES[i % ROLES.length], x: (i % 80) * 90, z: Math.floor(i / 80) * 90, age: 18 + (i * 7) % 60 }, { seed: `br|${i}`, assignName: true });
    const f = n.tint.face, male = NV.RIG_META[n.look].gender === 'nam';
    if (f.beard) { claimed++; assert.ok(male && n.gear.face === `npc_beard_${f.beard}`, `${n.id} (${n.look}, ${n.role}): khai râu ${f.beard} nhưng gear = ${n.gear.face}`); } // khai râu ⇔ đang mang đúng món
    assert.ok(!f.rules.some((r) => r.startsWith('BEARD')) || f.beard, `${n.id}: còn rule BEARD trong khi beard = null`);
    for (const x of FG.describeFace(f)) assert.ok(!/Râu/.test(x) || f.beard, `${n.id}: mô tả nhắc râu nhưng nhân vật không mang râu theo lá số`);
    if (male && n.gear.face?.startsWith('npc_beard_')) { // mọi chiếc râu (kể cả rút theo vai có sẵn) vẫn hợp rig + mũ
      wore++; dist.set(n.gear.face, (dist.get(n.gear.face) || 0) + 1);
      assert.ok(!(n.look === 'hero_m' && n.gear.face === 'npc_beard_long') && !(n.look === 'npc_lao' && n.gear.face === 'npc_beard_goatee') && n.gear.head !== 'npc_hat_veiled', `${n.id}: ${n.gear.face} không hợp rig ${n.look} / mũ ${n.gear.head}`);
    } else if (male) assert.equal(n.gear.face ?? null, null, `${n.id}: gear.face lạ: ${n.gear.face}`);
  }
  assert.ok(claimed > 150 && wore > claimed, `quá ít: khai ${claimed} / mang ${wore}`);
  assert.ok([...dist.keys()].every((k) => k === 'npc_beard_long' || k === 'npc_beard_goatee'), json([...dist]));
  // NỮ: 0 râu, 0 lời râu (kể cả rig nữ mang tên / vai «nam»)
  for (let i = 0; i < 800; i++) {
    const n = NV.createVarietyDirector().enrichNpc({ id: `bf_${i}`, role: ROLES[i % ROLES.length], gender: i % 2 ? 'nữ' : (i % 3 ? 'nam' : 'nữ'), x: (i % 40) * 90, z: Math.floor(i / 40) * 90, age: 30 + i % 50 }, { seed: `bf|${i}`, assignName: true });
    if (n.gender !== 'nữ') continue;
    assert.equal(n.gear.face ?? null, null, `${n.id}: nữ mang gear ${n.gear.face}`); assert.equal(n.tint.face.beard, null); assert.ok(!n.tint.face.rules.some((r) => r.startsWith('BEARD') || r === 'GENDER.nam' || r === 'GENDER_default'), json(n.tint.face.rules));
  }
  // gear người gọi đặt rõ (nhân vật kịch bản Saga…) → không đè; lá «kêu» râu mà không mang → không khai
  let forced = null;
  for (let k = 0; k < 200 && !forced; k++) {
    if (!FG.faceFromChart(FG.syntheticChartForNpc(`forced|${k}`, 50), 'nam', `forced|${k}`).beard) continue;
    forced = NV.createVarietyDirector().enrichNpc({ id: `forced|${k}`, role: 'Thương nhân', gender: 'nam', look: 'npc_merchant', age: 50, x: 9000, z: 9000, gear: { head: null, face: null, collar: null, back: null, hand: null, tone: 2 } }, { seed: `forced|${k}`, forceLook: true, assignName: true });
  }
  assert.ok(forced, 'không tìm được lá có râu');
  assert.equal(forced.gear.face, null, 'gear người gọi đặt rõ luôn thắng'); assert.equal(forced.tint.face.beard, null, 'không mang râu → không khai râu'); assert.ok(!forced.tint.face.rules.some((r) => r.startsWith('BEARD')));
  for (let d = 1; d <= 30; d++) for (const s of [0, 1, 2]) { // khách Giải Án: cùng hợp đồng
    const app = NV.buildCaseClientAppearance({ key: `2026-11-${String(d).padStart(2, '0')}|${s}|p`, gender: s === 1 ? 'nữ' : 'nam', age: 40 + s * 5, job: 'Khách phương xa' }, s);
    assert.ok(!app.tint.face.beard || app.gear.face === `npc_beard_${app.tint.face.beard}`, 'khách Giải Án: khai râu ⇔ mang đúng món');
  }
});

check('seededRng / hashStr của facegen = cùng dãy số với npc-variety.seededRng / hashStr (không import để tránh vòng import)', () => {
  for (const s of ['face|1994-5-12', 'npcchart|x', '', 'a', 7, 0, '🎉']) {
    const a = NV.seededRng(s), b = FG.seededRng(s);
    for (let i = 0; i < 50; i++) assert.equal(a(), b(), `seed ${s}`);
    assert.equal(NV.hashStr(s), FG.hashStr(s));
  }
});

// ---------------------------------------------------------------------------
// 9. Cấu trúc móc (đọc nguồn — chặn hồi quy «quên chép dictionary sau LOD»)
// ---------------------------------------------------------------------------
check('THUẦN: facegen.js + apply-face.js không import three / engine / state, không đụng DOM (chỉ globalThis.__faceStats để đo)', () => {
  for (const p of ['src/game/facegen/facegen.js', 'src/game/facegen/apply-face.js']) {
    const src = read(p);
    const code = src.replace(/\/\/.*$/gm, '');
    assert.ok(!/^\s*import\s+[^;]*from\s+['"](three|\.\.\/engine|\.\/state|three\/)/m.test(code), `${p}: import cấm`);
    if (p.endsWith('facegen.js')) assert.ok(!/^\s*import\s/m.test(code), 'facegen.js phải import 0');
    assert.ok(!/\bdocument\.|\bwindow\.|\bnavigator\.|\blocation\b/.test(code), `${p}: đụng DOM`);
  }
});

check('characters.js: createCharacter nhận face / player · copy morphTargetDictionary trong loadNear · tier() đồng bộ influences TRƯỚC khi toggle visible · có setFace · KHÔNG import state.js', () => {
  const src = read('src/game/characters.js');
  assert.match(src, /rate = null, face = null, player = false \} = \{\}\) \{/);
  assert.match(src, /if \(src\.morphTargetDictionary\) m\.morphTargetDictionary = src\.morphTargetDictionary;/);
  assert.match(src, /setFace, face: \(\) => faceP,/);
  assert.match(src, /if \(player\) setPlayerCharacter\(ch, seenVer\);/);
  assert.ok(!/from '\.\/state\.js'/.test(src), 'characters.js không được import state.js');
  const tier = src.slice(src.indexOf('  function tier(d) {'), src.indexOf('  function unseat()'));
  const iSync = tier.indexOf('if (faceP) applyFace(root, faceP, id);'), iNear = tier.indexOf('for (const m of near) m.visible = want;'), iFar = tier.indexOf('for (const m of skinned) m.visible = !want;');
  assert.ok(iSync > 0 && iSync < iNear && iNear < iFar, 'applyFace phải đứng trước khi đổi lưới hiện');
  const near = src.slice(src.indexOf('  function loadNear() {'), src.indexOf('  function tier(d) {'));
  assert.ok(near.indexOf('m.morphTargetDictionary = src.morphTargetDictionary') > near.indexOf('new THREE.SkinnedMesh(src.geometry, mats)'), 'chép dictionary SAU khi dựng lưới gần');
});

check('Móc: main.js › applyIncarnation gọi refacePlayer(faceForPlayer(state.player)) · render3d ensureHero truyền face + player · package.json có test:game:facegen', () => {
  const main = read('src/game/main.js');
  const fn = main.slice(main.indexOf('  function applyIncarnation(chart) {'), main.indexOf('  function chooseChart(charts)'));
  assert.match(fn, /try \{ refacePlayer\(faceForPlayer\(state\.player\)\); \} catch/);
  assert.ok(fn.indexOf('refacePlayer(faceForPlayer(state.player))') > fn.indexOf('incarnation: chart }'), 'phải gọi SAU khi state.player có lá số mới');
  assert.match(main, /import \{ refacePlayer \} from '\.\/facegen\/apply-face\.js';/);
  const r3 = read('src/game/render3d.js');
  assert.match(r3, /createCharacter\(look, \{ tint: robeTint\(robe, accent, robeItem\), face: faceForPlayer\(pl\), player: true \}\)/);
  assert.match(r3, /ensureHero\(p\.look \|\| 'hero_m', p\.robe, p\.accent, cos\.robe, S\.state\?\.player\)/);
  assert.equal(JSON.parse(read('package.json')).scripts['test:game:facegen'], 'node scripts/test-game-facegen.mjs');
});

const total = pass + fails.length;
if (fails.length) {
  console.error(`\ntest-game-facegen: THẤT BẠI ${fails.length}/${total} — sửa các dòng ❌ ở trên rồi chạy lại: node scripts/test-game-facegen.mjs`);
  process.exit(1);
}
console.log(`\ntest-game-facegen: ${pass}/${total} kiểm thử ĐẠT 100% (KB trung thành · ${REAL.length} lá số thật · 1.000 NPC)`);
process.exit(0);
