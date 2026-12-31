#!/usr/bin/env node
// ============================================================================
//  [GÓI 2 — PHASE 2] TEST buildChartFacts — node thuần, qua analyze() THẬT của engine
//  Corpus ≥ 300 lá (quét ngày/giờ/giới) — mỗi trường của facts khớp engine:
//    · dung.primary === R.yong.primary, vuongNhieu.level === R.strength.level
//    · 4 trụ khớp can chi của R.chart.pillars, tên Việt khớp bảng GAN/ZHI
//    · daiVanHienTai khớp đại vận ứng với năm tham chiếu (startYear ≤ refYear < +10)
//    · R KHÔNG bị mutate (JSON trước/sau bằng nhau)
//    · thiếu trường → null, KHÔNG ném (R rỗng / null / thiếu cành)
//  Perf: buildChartFacts gọi 10.000 lần < 200 ms (O(1) mapping).
//  Đỏ khi module chưa tồn tại (import lỗi) — trạng thái ban đầu của Phase 2.
//  Chạy: node scripts/test-ai-chart-facts.mjs  (cwd = root worktree)
// ============================================================================
import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';

const OUT = process.env.G2_OUT || 'C:/Users/User/.zcode/tmp-aierr/g2';
import fs from 'node:fs';
fs.mkdirSync(OUT, { recursive: true });

// --- import qua file:// path để chạy node thuần từ worktree root
const { analyze } = await import('../src/engine/chart.js');
const { buildChartFacts, validateDeclaredFacts, _diffFacts, assertVerdictLock, parseVerdictLock, splitNeoConflicts } = await import('../src/engine/chart-facts.js');
const { GAN, ZHI, WX_VI } = await import('../src/engine/constants.js');
const { checkNeo } = await import('../src/engine/neo-checker.js'); // [CHIPFIX 31/12] test Mục 1 chạy checkNeo THẬT trên lá thật
const { buildChartBrief } = await import('../src/engine/ai.js');

const failures = [];
function check(name, fn) {
  try { fn(); console.log('✓ ' + name); }
  catch (e) { failures.push(name + ': ' + String((e && e.message) || e).split('\n')[0]); console.error('❌ ' + name + ': ' + String((e && e.message) || e).slice(0, 300)); }
}

// ---------------- corpus ≥ 300 lá thật ----------------
const corpus = [];
const genders = ['nam', 'nữ'];
for (let i = 0; i < 320; i++) {
  const year = 1950 + (i % 76);                 // 1950..2025
  const month = 1 + (i % 12);
  const day = 1 + (i * 7) % 28;
  const hour = (i * 3) % 24;
  const gender = genders[i % 2];
  corpus.push({ year, month, day, hour, gender });
}

const refYear = 2026;
let okCount = 0;
check(`corpus ≥ 300 lá — mỗi trường khớp engine (${corpus.length} lá)`, () => {
  for (const c of corpus) {
    const R = analyze(c.year, c.month, c.day, c.hour, 0, c.gender, refYear);
    const snap = JSON.stringify(R);
    const f = buildChartFacts(R, { refYear });

    // dung khớp yong
    assert.equal(f.dung.primary, R.yong.primary, 'dung.primary !== R.yong.primary');
    assert.equal(f.dung.primaryVi, WX_VI[R.yong.primary] || null, 'dung.primaryVi sai bảng WX_VI');
    if (R.yong.secondary) assert.equal(f.dung.secondary, R.yong.secondary, 'dung.secondary !== R.yong.secondary');

    // vuong/nhược khớp strength
    assert.equal(f.vuongNhieu.level, R.strength.level, 'vuongNhieu.level !== R.strength.level');
    assert.equal(f.vuongNhieu.strong, !!R.strength.strong, 'vuongNhieu.strong sai');
    assert.ok(Math.abs(f.vuongNhieu.ratioPct - R.strength.ratio * 100) < 0.051, 'ratioPct lệch ratio');

    // 4 trụ khớp can chi + tên Việt qua bảng
    const keys = ['year', 'month', 'day', 'time'];
    assert.equal(f.tru.length, 4, 'tru phải có 4 trụ');
    keys.forEach((k, idx) => {
      const p = R.chart.pillars[k];
      const t = f.tru[idx];
      assert.equal(t.han, p.gan + p.zhi, `tru[${idx}].han !== pillars.${k}`);
      assert.equal(t.viet, (GAN[p.gan].vi + ' ' + ZHI[p.zhi].vi), `tru[${idx}].viet sai bảng GAN/ZHI`);
    });
    assert.deepEqual(f.tru.map((t) => t.loai), ['năm', 'tháng', 'ngày', 'giờ'], 'loai sai thứ tự');

    // ky + avoid khớp yong
    assert.equal(f.ky.han, R.yong.ji, 'ky.han !== R.yong.ji');
    assert.equal(f.ky.viet, WX_VI[R.yong.ji] || null, 'ky.viet sai');
    const avoidHan = f.avoid.map((a) => a.han);
    assert.deepEqual(avoidHan, [...new Set(R.yong.avoid.filter(Boolean))], 'avoid không khớp yong.avoid');
    assert.ok(f.avoid.every((a) => !a.han || WX_VI[a.han]), 'avoid có hành ngoài bảng WX_VI');

    // đại vận hiện tại khớp dayun ứng với refYear (chọn độc lập trong test)
    const expected = R.dayun.find((d) => d.startYear <= refYear && refYear < d.startYear + 10) || null;
    if (expected) {
      assert.ok(f.daiVanHienTai, 'daiVanHienTai null dù có dayun ứng với refYear');
      assert.equal(f.daiVanHienTai.han, expected.ganZhi, 'daiVanHienTai.han sai');
      assert.equal(f.daiVanHienTai.viet, GAN[expected.gan].vi + ' ' + ZHI[expected.zhi].vi, 'daiVanHienTai.viet sai');
      assert.equal(f.daiVanHienTai.tu, expected.startAge, 'daiVanHienTai.tu sai startAge');
      assert.equal(f.daiVanHienTai.den, expected.startAge + 9, 'daiVanHienTai.den sai');
      assert.equal(f.daiVanHienTai.rating, expected.rating, 'daiVanHienTai.rating sai');
    }

    // R không bị mutate
    assert.equal(JSON.stringify(R), snap, 'R bị mutate bởi buildChartFacts');
    okCount++;
  }
  assert.ok(okCount >= 300, 'corpus phải ≥ 300 lá hợp lệ, got ' + okCount);
});

// ---------------- phòng thủ: thiếu trường → null, không ném ----------------
check('buildChartFacts(null) → null, không ném', () => {
  assert.equal(buildChartFacts(null), null);
  assert.equal(buildChartFacts(undefined), null);
  assert.equal(buildChartFacts(42), null);
  assert.equal(buildChartFacts('x'), null);
});
check('buildChartFacts({}) → đủ khóa, mọi giá trị null/rỗng, không ném', () => {
  const f = buildChartFacts({});
  assert.deepEqual(Object.keys(f).sort(), ['avoid', 'daiVanHienTai', 'dung', 'ky', 'tru', 'vuongNhieu']);
  assert.equal(f.tru, null);
  assert.equal(f.vuongNhieu.level, null);
  assert.equal(f.vuongNhieu.ratioPct, null);
  assert.equal(f.vuongNhieu.strong, false);
  assert.equal(f.dung.primary, null);
  assert.deepEqual(f.avoid, []);
  assert.equal(f.daiVanHienTai, null);
});
check('thiếu cành (pillars dở dang / strength null / dayun rỗng) → null chỗ thiếu, không ném', () => {
  const f1 = buildChartFacts({ chart: { pillars: { year: { gan: '甲', zhi: '子' } } } });
  assert.equal(f1.tru[0].han, '甲子');
  assert.equal(f1.tru[0].viet, 'Giáp Tý');
  assert.equal(f1.tru[1].han, null, 'trụ thiếu → han null');
  assert.equal(f1.tru[3].viet, null);
  const f2 = buildChartFacts({ strength: null, yong: null, dayun: [] });
  assert.equal(f2.vuongNhieu.level, null);
  assert.equal(f2.dung.primary, null);
  assert.equal(f2.daiVanHienTai, null);
  const f3 = buildChartFacts({ yong: { primary: '水', avoid: ['火', '火', ''] } }); // avoid trùng/rỗng → dedupe
  assert.equal(f3.dung.primary, '水');
  assert.deepEqual(f3.avoid.map((a) => a.han), ['火'], 'avoid phải dedupe + bỏ rỗng');
  const f4 = buildChartFacts({ dayun: [{ ganZhi: '庚午', gan: '庚', zhi: '午', startAge: 31, startYear: 2020, rating: 'Cát' }] }, { refYear: 2026 });
  assert.equal(f4.daiVanHienTai.han, '庚午');
  assert.equal(f4.daiVanHienTai.den, 40);
  const f5 = buildChartFacts({ dayun: [{ ganZhi: '庚午', gan: '庚', zhi: '午', startAge: 31, startYear: 2020, rating: 'Cát' }] }, { refYear: 2010 });
  assert.equal(f5.daiVanHienTai, null, 'refYear ngoài khung → null');
});

// ---------------- perf: 10.000 lần < 200 ms ----------------
check('perf: buildChartFacts × 10.000 < 200 ms', () => {
  const R = analyze(1990, 6, 15, 10, 0, 'nam', refYear);
  // warm 100
  for (let i = 0; i < 100; i++) buildChartFacts(R);
  const t0 = performance.now();
  for (let i = 0; i < 10000; i++) buildChartFacts(R);
  const ms = performance.now() - t0;
  assert.ok(ms < 200, '10.000 lần mất ' + ms.toFixed(1) + ' ms > 200 ms');
  console.log(`   [perf] 10.000 lần buildChartFacts = ${ms.toFixed(1)} ms`);
});

// ---------------- in mẫu cho báo cáo (1 lá đại diện) ----------------
const Rs = analyze(1990, 6, 15, 10, 0, 'nam', 2026);
const fs2 = buildChartFacts(Rs, { refYear: 2026 });
console.log('[sample facts] ' + JSON.stringify(fs2));

// ============================================================================
//  [GÓI 3Y 31/12] MỤC 3 — KHOÁ VERDICT PHIÊN: _diffFacts dùng chung + assertVerdictLock +
//  parseVerdictLock (thuần, không DOM) + hợp đồng main.js/ai.js (soi nguồn — lifecycle có DOM
//  nằm ở main.js, phần thuần được tách vào chart-facts.js để test được ở node).
// ============================================================================
check('L1 [3Y] assertVerdictLock bắt lệch TỪNG trường so KHOÁ (truth = giá trị KHOÁ chụp lượt đầu), cùng comparator validate', () => {
  const R0 = analyze(1990, 6, 15, 10, 0, 'nam', 2026);
  const facts0 = buildChartFacts(R0, { refYear: 2026 });
  const lock = { v: 1, chartKey: '1990-6-15-10-0-nam', refYear: 2026, facts: facts0, setAt: 1 };
  const dirOf = (lv) => (!lv ? null : /vượng/.test(lv) ? 'vượng' : /nhược/.test(lv) ? 'nhược' : 'cân bằng');
  const truthDayHan = facts0.tru && facts0.tru[2] && facts0.tru[2].han;
  const otherZhi = (han) => ZHI[Object.keys(ZHI).find((k) => k !== han[1])].vi;
  const cases = [
    ['dung', { dung: ['Mộc', 'Hỏa', 'Thổ', 'Kim', 'Thủy'].find((x) => x !== facts0.dung.primaryVi) }, facts0.dung.primaryVi],
    ['vuongNhieu', { vuongNhieu: ['vượng', 'nhược', 'cân bằng'].find((x) => x !== dirOf(facts0.vuongNhieu && facts0.vuongNhieu.level)) }, dirOf(facts0.vuongNhieu && facts0.vuongNhieu.level)],
    ['truNgay', { truNgay: (GAN[truthDayHan[0]] ? GAN[truthDayHan[0]].vi : truthDayHan[0]) + ' ' + otherZhi(truthDayHan) }, facts0.tru[2].viet],
    facts0.ky && facts0.ky.viet ? ['ky', { ky: ['Mộc', 'Hỏa', 'Thổ', 'Kim', 'Thủy'].find((x) => x !== facts0.ky.viet) }, facts0.ky.viet] : null,
    facts0.daiVanHienTai && facts0.daiVanHienTai.viet ? ['daiVanHienTai', { daiVanHienTai: (GAN[facts0.daiVanHienTai.han[0]] ? GAN[facts0.daiVanHienTai.han[0]].vi : facts0.daiVanHienTai.han[0]) + ' ' + otherZhi(facts0.daiVanHienTai.han) }, facts0.daiVanHienTai.viet] : null,
  ].filter(Boolean);
  for (const [field, declared, truth] of cases) {
    const v = assertVerdictLock(declared, lock);
    assert.equal(v.checked, 1, field + ' phải được kiểm');
    assert.equal(v.ok, false, field + ' sai phải lệch');
    assert.equal(v.mismatches[0].field, field);
    assert.equal(v.mismatches[0].truth, truth, 'truth phải là GIÁ TRỊ KHOÁ');
  }
  // khai ĐÚNG toàn bộ 5 trường theo khoá → ok
  const allOk = assertVerdictLock({
    dung: facts0.dung.primaryVi,
    vuongNhieu: dirOf(facts0.vuongNhieu && facts0.vuongNhieu.level),
    truNgay: facts0.tru && facts0.tru[2] ? facts0.tru[2].viet : null,
    ky: facts0.ky ? facts0.ky.viet : null,
    daiVanHienTai: facts0.daiVanHienTai ? facts0.daiVanHienTai.viet : null,
  }, lock);
  assert.equal(allOk.ok, true, JSON.stringify(allOk.mismatches));
  assert.ok(allOk.checked >= 3);
});
check('L2 [3Y] _diffFacts tái dùng — validateDeclaredFacts ≡ _diffFacts(declared, buildChartFacts(R)) (hồi quy 100% hành vi cũ)', () => {
  for (const seed of [[1988, 2, 29, 4, 'nữ'], [1990, 6, 15, 10, 'nam'], [2000, 12, 31, 23, 'nam']]) {
    const R = analyze(seed[0], seed[1], seed[2], seed[3], 0, seed[4], 2026);
    const F = buildChartFacts(R, { refYear: 2026 });
    for (const d of [{ dung: 'Kim' }, { dung: '木' }, { vuongNhieu: 'vượng' }, { vuongNhieu: 'không vượng' }, { truNgay: 'Giáp Tý' }, { truNgay: 'Giáp Tỵ' }, { truNgay: 'Giáp Tí' }, { ky: 'Mộc' }, { daiVanHienTai: 'Canh Ngọ' }, {}, { truyenLa: 'x' }, { dung: ['Mộc'] }, null, 'x', []]) {
      const a = validateDeclaredFacts(d, R, { refYear: 2026 });
      const b = _diffFacts(d, F);
      assert.deepEqual(a, b, 'validate ≠ _diffFacts cho ' + JSON.stringify(d));
    }
  }
});
// ============================================================================
//  [G3X2 31/12] ĐO TRƯỚC KHI SỬA (500 lá × 4 trường × 3 dạng case — ~/.zcode/tmp-aierr/g3x2/red.log):
//  0/5991 mismatch, control khai SAI vẫn bắt 500/500 (dung/ky) → case HOA/thường fold ĐÚNG SẴN
//  (_foldGz NFC+toLowerCase — chữ HOA Việt «Ữ/Ế/Ỵ» hạ đúng; _ascii NFD cho bảng WX) → KHÔNG sửa
//  chart-facts.js, chỉ thêm test hồi quy. Cảnh eval thật: model GLM hay nhấn HOA («dụng thần
//  KHÔNG phải Hỏa — là KIM», khai «GIÁP TÝ»/«QUÝ SỬU»/«HỎA») — két lệch case phải coi là ĐÚNG,
//  không được in «Đã hiệu chỉnh theo engine» oan. Kèm: case-fold KHÔNG được làm Tý/Tỵ (子/巳) va nhau.
// ============================================================================
check('G3X2 khai két 3 dạng case HOA/thường/Title (dung/ky/truNgay/daiVanHienTai) → ok, checked=1', () => {
  for (const seed of [[1950, 1, 1, 0, 'nam'], [1990, 6, 15, 10, 'nam'], [1996, 10, 13, 14, 'nữ'], [2007, 11, 20, 11, 'nữ'], [2000, 12, 31, 23, 'nam'], [1988, 2, 29, 4, 'nữ']]) {
    const R = analyze(seed[0], seed[1], seed[2], seed[3], 0, seed[4], 2026);
    const F = buildChartFacts(R, { refYear: 2026 });
    const day = F.tru && F.tru.find((t) => t && t.loai === 'ngày');
    const fields = [
      ['dung', F.dung && F.dung.primaryVi],
      ['ky', F.ky && F.ky.viet],
      ['truNgay', day && day.viet],
      ['daiVanHienTai', F.daiVanHienTai && F.daiVanHienTai.viet],
    ].filter(([, t]) => t);
    assert.ok(fields.length >= 3, 'lá test phải có ≥3 trường kiểm được');
    for (const [f, truth] of fields) {
      for (const form of [truth.toUpperCase(), truth.toLowerCase(), truth]) { // «KIM»/«kim»/«Kim», «GIÁP TÝ»/…
        const v = validateDeclaredFacts({ [f]: form }, R, { refYear: 2026 });
        assert.equal(v.checked, 1, f + ' dạng «' + form + '» phải được kiểm (checked=1)');
        assert.equal(v.ok, true, f + ' dạng «' + form + '» phải ok — ' + JSON.stringify(v.mismatches));
      }
    }
  }
});
check('G3X2 case-fold KHÔNG va Tý/Tỵ: lá Tý khai TỴ/Tỵ/tỵ vẫn bị bắt, lá Tỵ khai TÝ/Tý/tý vẫn bị bắt', () => {
  let gotTy = null, gotTy2 = null;
  for (let i = 0; i < 400 && !(gotTy && gotTy2); i++) {
    const R = analyze(1950 + (i % 76), 1 + (i % 12), 1 + ((i * 7) % 28), (i * 3) % 24, 0, i % 2 ? 'nam' : 'nữ', 2026);
    const F = buildChartFacts(R, { refYear: 2026 });
    const day = F.tru && F.tru.find((t) => t && t.loai === 'ngày');
    if (!day || !day.viet) continue;
    const canVi = day.viet.split(' ')[0], zhiVi = day.viet.split(' ')[1];
    if (!gotTy && zhiVi === 'Tý') gotTy = { R, canVi };
    if (!gotTy2 && zhiVi === 'Tỵ') gotTy2 = { R, canVi };
  }
  assert.ok(gotTy && gotTy2, 'corpus phải có cả lá trụ ngày Tý và lá Tỵ');
  for (const [got, sai] of [[gotTy, ['TỴ', 'Tỵ', 'tỵ']], [gotTy2, ['TÝ', 'Tý', 'tý']]]) {
    for (const z of sai) {
      const v = validateDeclaredFacts({ truNgay: got.canVi + ' ' + z }, got.R, { refYear: 2026 });
      assert.equal(v.ok, false, 'khai «' + z + '» phải bị bắt (không được fold va giá trị thật) — ' + JSON.stringify(v));
    }
  }
});
check('L3 [3Y] lifecycle khoá (hợp đồng main.js): khai cạnh chatHistory · validate chartKey khi hỏi · tạo ở khối SỰ KIỆN · canh năm dựng lại facts GIỮ chartKey · persist finally · xoá khi đổi lá + xoá hội thoại · load bằng parseVerdictLock · log locked', () => {
  const src = fs.readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.match(src, /let _verdictLock = null;/, 'khoá phải khai cạnh chatHistory');
  assert.match(src, /if \(_verdictLock && \(!_ckNow \|\| _verdictLock\.chartKey !== _ckNow\)\) _verdictLock = null;/, 'hỏi đầu tiên phải bỏ khoá KHÔNG khớp lá đang hỏi');
  assert.match(src, /if \(!_verdictLock \|\| _verdictLock\.chartKey !== _ck\) \{/, 'khối SỰ KIỆN: thiếu khoá/khác lá → tạo mới');
  assert.match(src, /_verdictLock\.refYear !== _nowY/, 'canh năm phải có nhánh dựng lại facts');
  assert.match(src, /localStorage\.setItem\('bazi-verdict-lock'/, 'persist khoá trong finally cùng lưu chat');
  const rmCount = src.split("localStorage.removeItem('bazi-verdict-lock')").length - 1;
  assert.ok(rmCount >= 2, 'khoá phải được XOÁ ở đủ chỗ đổi lá + xoá hội thoại (removeItem × ' + rmCount + ')');
  assert.match(src, /_verdictLock = null;.*xoá hội thoại|_verdictLock = null;\s+\/\/ \[GÓI 3Y 31\/12\] xoá hội thoại/, 'xoá hội thoại phải huỷ cả khoá trong bộ nhớ');
  assert.match(src, /parseVerdictLock\(localStorage\.getItem\('bazi-verdict-lock'\)\)/, 'tải trang đọc khoá qua parseVerdictLock');
  assert.match(src, /locked: !!_verdictLock/, 'log ai_chat.factCheck phải có locked');
});
check('L4 [3Y] chartKey KHÔNG pha ngày hiện tại (chỉ year-month-day-hour-minute-giới từ input) — canh năm: facts tươi, chartKey giữ', () => {
  const R = analyze(1980, 1, 5, 22, 0, 'nam', 2026);
  const f1 = buildChartFacts(R, { refYear: 2026 });
  const f2 = buildChartFacts(R, { refYear: 2036 });
  const i = R.chart.input;
  const ck = () => i.year + '-' + i.month + '-' + i.day + '-' + i.hour + '-' + i.minute + '-' + i.gender; // đúng công thức main.js — không có năm tham chiếu
  assert.equal(ck(), ck(), 'chartKey không đổi khi canh năm');
  assert.ok(f1.daiVanHienTai || f2.daiVanHienTai, 'lá test phải có đại vận để thấy facts tươi theo refYear');
  const src = fs.readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.match(src, /_verdictLock\.facts = buildChartFacts\(R0, \{ refYear: _nowY \}\);/, 'canh năm → facts TƯƠI');
  assert.ok(src.indexOf("_verdictLock.refYear = _nowY; // canh năm: facts tươi theo năm mới, chartKey GIỮ") >= 0, 'canh năm giữ chartKey');
});
check('L5 [3Y] parseVerdictLock: JSON vỡ / thiếu v / thiếu chartKey / facts lạ → null, KHÔNG văng; khoá chuẩn → nguyên object', () => {
  assert.equal(parseVerdictLock('{ "v": 1, '), null);
  assert.equal(parseVerdictLock('rác không json'), null);
  assert.equal(parseVerdictLock(null), null);
  assert.equal(parseVerdictLock(undefined), null);
  assert.equal(parseVerdictLock('{"chartKey":"a","facts":{}}'), null, 'thiếu v → bỏ');
  assert.equal(parseVerdictLock('{"v":1,"facts":{}}'), null, 'thiếu chartKey → bỏ');
  assert.equal(parseVerdictLock('{"v":1,"chartKey":"a"}'), null, 'thiếu facts → bỏ');
  assert.equal(parseVerdictLock('{"v":1,"chartKey":"a","facts":[]}'), null, 'facts mảng → bỏ');
  assert.equal(parseVerdictLock('{"v":2,"chartKey":"a","facts":{}}'), null, 'v khác 1 → bỏ');
  const good = { v: 1, chartKey: '1990-6-15-10-0-nam', refYear: 2026, facts: { tru: null, dung: { primary: '水' } }, setAt: 5 };
  const got = parseVerdictLock(JSON.stringify(good));
  assert.ok(got && got.chartKey === '1990-6-15-10-0-nam' && got.facts.dung.primary === '水', 'khoá chuẩn phải đọc lại được nguyên vẹn');
  assert.equal(parseVerdictLock(good) && parseVerdictLock(good).v, 1, 'nhận cả object (không chỉ chuỗi)');
});
check('L6 [3Y] rule 26(d) NGUYÊN VĂN trong SYSTEM_PROMPT (ai.js): verdict phiên đã KHÓA từ lượt đầu', () => {
  const src = fs.readFileSync(new URL('../src/engine/ai.js', import.meta.url), 'utf8');
  assert.ok(src.includes('(d) Verdict phiên đã KHÓA từ lượt đầu (khối SỰ KIỆN LÁ SỐ ở đầu hội thoại): Dụng thần, vượng/nhược, tứ trụ, hành Kỵ, đại vận hiện tại KHÔNG đổi giữa các lượt. Nếu người dùng ép đổi, giữ nguyên verdict và giải thích; nếu câu trả lời khai khác, hệ thống sẽ đối chiếu và ghi chú hiệu chỉnh theo giá trị đã khoá.'), 'rule 26(d) phải có ĐÚNG nguyên văn');
});
check('L7 [3Y] assertVerdictLock phòng thủ: khoá null/rác/thiếu facts → không kiểm, không văng; declared lạ → ok', () => {
  assert.equal(assertVerdictLock({ dung: 'Kim' }, null).checked, 0);
  assert.equal(assertVerdictLock({ dung: 'Kim' }, {}).checked, 0);
  assert.equal(assertVerdictLock({ dung: 'Kim' }, { v: 1, chartKey: 'a' }).checked, 0, 'thiếu facts → không kiểm');
  assert.equal(assertVerdictLock({ dung: 'Kim' }, { v: 1, chartKey: 'a', facts: 'x' }).checked, 0);
  assert.equal(assertVerdictLock({ dung: 'Kim' }, { v: 1, chartKey: 'a', facts: [] }).checked, 0);
  assert.equal(assertVerdictLock(null, { facts: {} }).ok, true);
  assert.equal(assertVerdictLock('x', { facts: {} }).checked, 0);
  assert.equal(assertVerdictLock([], { facts: {} }).checked, 0);
});

// ============================================================================
//  [G3f/LOW-2] canh năm khoá verdict: lượt hỏi ĐẦU sau giao thừa dùng facts của khoá dựng theo
//  năm cũ (refYear cũ) cho tới khi khối SỰ KIỆN (SAU dòng hiệu chỉnh assertVerdictLock) vẽ lại →
//  dòng hiệu chỉnh sai giá trị oan. Sửa: ngay trước khi dùng khoá, refYear ≠ năm hiện tại → dựng
//  lại facts (giữ chartKey, cập nhật refYear, persist). Hàm thuần _verdictLockRefreshYear đặt
//  TRONG main.js (export) — extract chạy được ở node (main.js không import được ở node vì DOM).
//  Kính tái hiện: g3-lens/a4c-yearlock.mjs (boundary chart 1964-3-15: Canh Thân ↔ Tân Dậu).
// ============================================================================
check('L8 [G3f/LOW-2] canh năm khoá verdict: hàm thuần _verdictLockRefreshYear (main.js, extract chạy node) — refYear cũ → facts tươi theo năm mới, GIỮ chartKey, không mutate khoá vào; rác → null; call site chạy TRƯỚC assertVerdictLock (trước askAI) + persist', () => {
  const src = fs.readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  const mFn = src.match(/export function _verdictLockRefreshYear[\s\S]*?\n\}/);
  assert.ok(mFn, 'main.js phải có hàm thuần export _verdictLockRefreshYear(lock, R, nowYear, buildFacts)');
  const refresh = new Function('return (' + mFn[0].replace(/^export\s+/, '') + ')')();
  // lá ranh giới đại vận: currentDayun(2026) ≠ currentDayun(2027) — đúng kính a4c-yearlock.mjs
  let Rb = null, f26 = null, f27 = null;
  for (let i = 0; i < 3000 && !Rb; i++) {
    let Rx; try { Rx = analyze(1950 + (i % 70), 1 + (i % 12), 1 + ((i * 7) % 28), (i * 3) % 24, 0, i % 2 ? 'nam' : 'nữ', 2026); } catch (_) { continue; }
    const a = buildChartFacts(Rx, { refYear: 2026 }).daiVanHienTai;
    const b = buildChartFacts(Rx, { refYear: 2027 }).daiVanHienTai;
    if (a && b && a.han !== b.han) { Rb = Rx; f26 = a; f27 = b; }
  }
  assert.ok(Rb, 'phải tìm được lá có ranh giới đại vận 2026→2027');
  const stale = { v: 1, chartKey: 'k-low2', refYear: 2026, facts: buildChartFacts(Rb, { refYear: 2026 }), setAt: 1 };
  const snap = JSON.stringify(stale);
  const got = refresh(stale, Rb, 2027, buildChartFacts);
  assert.ok(got && got.v === 1 && got.chartKey === 'k-low2', 'trả khoá mới GIỮ chartKey');
  assert.equal(got.refYear, 2027, 'refYear cập nhật năm mới');
  assert.equal(got.facts.daiVanHienTai && got.facts.daiVanHienTai.han, f27.han, 'facts phải tươi theo năm mới (đại vận 2027)');
  assert.equal(JSON.stringify(stale), snap, 'KHÔNG được mutate khoá cũ');
  assert.notEqual(got.facts.daiVanHienTai && got.facts.daiVanHienTai.han, f26.han, 'không còn trị năm cũ');
  // hành vi bug: khai ĐÚNG theo engine năm mới → khoá NĂM CŨ báo mismatch oan; khoá canh năm → sạch
  const dirOf = (lv) => (!lv ? null : /vượng/.test(lv) ? 'vượng' : /nhược/.test(lv) ? 'nhược' : 'cân bằng');
  const declared = {
    dung: got.facts.dung.primaryVi,
    vuongNhieu: dirOf(got.facts.vuongNhieu && got.facts.vuongNhieu.level),
    truNgay: got.facts.tru && got.facts.tru[2] ? got.facts.tru[2].viet : null,
    ky: got.facts.ky ? got.facts.ky.viet : null,
    daiVanHienTai: f27.viet,
  };
  const bug = assertVerdictLock(declared, stale);
  assert.equal(bug.ok, false, 'khoá NĂM CŨ phải báo mismatch oan (bug LOW-2 tái hiện từ kính a4c): ' + JSON.stringify(bug.mismatches));
  assert.ok(bug.mismatches.some((m) => m.field === 'daiVanHienTai'));
  const ok2 = assertVerdictLock(declared, got);
  assert.equal(ok2.ok, true, 'sau canh năm (khoá mới) khai đúng engine → sạch, hết dòng hiệu chỉnh oan: ' + JSON.stringify(ok2.mismatches));
  // phòng thủ: rác → null, không văng
  assert.equal(refresh(null, Rb, 2027, buildChartFacts), null);
  assert.equal(refresh({}, Rb, 2027, buildChartFacts), null);
  assert.equal(refresh({ v: 2, chartKey: 'a', facts: {} }, Rb, 2027, buildChartFacts), null, 'v khác 1 → null');
  assert.equal(refresh({ v: 1, chartKey: 'a' }, Rb, 2027, buildChartFacts), null, 'thiếu facts → null');
  assert.equal(refresh(stale, Rb, '2027', buildChartFacts), null, 'nowYear không phải số → null');
  assert.equal(refresh(stale, Rb, 2027, null), null, 'buildFacts không phải hàm → null');
  assert.equal(refresh(stale, null, 2027, buildChartFacts), null, 'R null → null');
  // call site: canh năm phải chạy TRƯỚC askAI (trước dòng hiệu chỉnh assertVerdictLock) + persist ngay
  const iCk = src.indexOf('const _ckNow = _chartKeyOf(R0);');
  const iCall = src.indexOf('_verdictLockRefreshYear(_verdictLock');
  const iAsk = src.indexOf('await askAI(');
  assert.ok(iCk >= 0 && iCall > iCk && iCall < iAsk, 'call site canh năm phải nằm giữa chốt chartKey và askAI (trước dòng hiệu chỉnh) — ck=' + iCk + ' call=' + iCall + ' ask=' + iAsk);
  const segCall = src.slice(iCall, iCall + 400);
  assert.match(segCall, /localStorage\.setItem\('bazi-verdict-lock'/, 'canh năm phải persist NGAY (không chờ finally)');
  assert.match(segCall, /_verdictLock = _ryLock/, 'chỉ nhận khoá canh năm THÀNH CÔNG (null → giữ khoá cũ)');
});

// ============================================================================
//  [CHIP_SOFT 31/12] GÓI PHỤ PHASE 2 — splitNeoConflicts: tách conflict neo hard/soft theo
//  phủ TỪNG TRƯỜNG của két (checkedFields + mismatches), KHÔNG dùng ok tổng thể. ≥12 case
//  theo thiết kế đã chốt: vượng/két hợp lệ → soft; không két → hard; két lệch trường đó →
//  hard; két lệch trường khác → soft (conflict trường đó vẫn hard); type lạ → hard;
//  factCheck null → tất cả hard; Dụng/đại vận → soft khi két phủ; thứ tự
//  giữ nguyên trong từng nhóm.
//  [CHIPFIX 31/12 — finding đã xác nhận, confirm-a.mjs A02–A05/A21 + confirm-a2.mjs] canChiWrong
//  KHÔNG còn ánh xạ → LUÔN hard: neo-checker soi can-chi MỌI trụ (năm/tháng/giờ/ngày —
//  neo-checker.js:227,259) trong khi két chỉ khai trụ NGÀY — ánh xạ cũ sang 'truNgay' hạ soft câu
//  bịa TRỤ NĂM/THÁNG/GIỜ chỉ vì két khai đúng trụ ngày. Muốn soft phải gắn `pillar` vào conflict —
//  chưa làm. CHIP_SOFT 9 + 11 đã LẬT sang hard theo finding (sửa test theo confirm, không phải nới).
// ============================================================================
check('CHIP_SOFT 1-2: conflict vượng + két hợp lệ vuongNhieu → soft; không có két (factCheck null) → hard', () => {
  const cVuong = { type: 'vuongsuyContradict', said: 'thân vượng/mạnh', brief: 'thân nhược', severity: 'critical' };
  const fcOk = { ok: true, mismatches: [], checked: 1, checkedFields: ['vuongNhieu'] };
  const a = splitNeoConflicts([cVuong], fcOk);
  assert.equal(a.hard.length, 0, 'két phủ trường vượng → phải soft');
  assert.equal(a.soft.length, 1);
  assert.equal(a.soft[0].type, 'vuongsuyContradict', 'soft giữ nguyên object conflict');
  assert.equal(a.soft[0].severity, 'critical', 'severity giữ nguyên (ai hiển thị tự quyết)');
  const b = splitNeoConflicts([cVuong], null);
  assert.equal(b.hard.length, 1, 'factCheck null → hard');
  assert.equal(b.soft.length, 0);
});
check('CHIP_SOFT 3: factCheck có nhưng trường KHÔNG được khai (checkedFields thiếu) → hard', () => {
  const cVuong = { type: 'vuongsuyContradict', said: 'thân vượng/mạnh', brief: 'thân nhược', severity: 'critical' };
  const fcNoField = { ok: true, mismatches: [], checked: 2, checkedFields: ['dung', 'ky'] };
  const a = splitNeoConflicts([cVuong], fcNoField);
  assert.equal(a.hard.length, 1, 'trường vuongNhieu không trong checkedFields → hard (két không phủ)');
  assert.equal(a.soft.length, 0);
});
check('CHIP_SOFT 4: conflict vượng + két LỆCH trường vượng (mismatch vuongNhieu) → hard', () => {
  const cVuong = { type: 'vuongsuyContradict', said: 'thân vượng/mạnh', brief: 'thân nhược', severity: 'critical' };
  const fcLechVuong = { ok: false, mismatches: [{ field: 'vuongNhieu', said: 'vượng', truth: 'nhược' }], checked: 1, checkedFields: ['vuongNhieu'] };
  const a = splitNeoConflicts([cVuong], fcLechVuong);
  assert.equal(a.hard.length, 1, 'khai lệch chính trường đó → vẫn hard');
  assert.equal(a.soft.length, 0);
});
check('CHIP_SOFT 5: conflict vượng + két lệch trường KHÁC (ky) → vượng vẫn soft; conflict ky cùng bộ → hard (soi TỪNG trường, không dùng ok tổng thể)', () => {
  const cVuong = { type: 'vuongsuyContradict', said: 'thân vượng/mạnh', brief: 'thân nhược', severity: 'critical' };
  const cKy = { type: 'kyContradict', said: 'kỵ Hỏa', brief: 'kỵ Kim', severity: 'critical' };
  const fcLechKy = { ok: false, mismatches: [{ field: 'ky', said: 'Hỏa', truth: 'Kim' }], checked: 2, checkedFields: ['vuongNhieu', 'ky'] };
  const a = splitNeoConflicts([cVuong, cKy], fcLechKy);
  assert.deepEqual(a.hard.map((c) => c.type), ['kyContradict'], 'conflict ky (trường bị lệch) phải hard');
  assert.deepEqual(a.soft.map((c) => c.type), ['vuongsuyContradict'], 'conflict vượng (trường hợp lệ) phải soft dù ok tổng thể=false');
});
check('CHIP_SOFT 6: type lạ (không có ánh xạ) → hard', () => {
  const cs = [
    { type: 'wxPct', said: 'Kim 40%', brief: 'Kim 35%', severity: 'high' },
    { type: 'yearWrong', said: 'năm nay = 2025', brief: 'năm nay = 2026', severity: 'high' },
    { type: 'satPhuongViolate', said: 'khuyên hướng Bắc', brief: 'phạm sát phương', severity: 'high' },
    { type: 'tuviHallucinate', said: 'Tử Vi + cung', brief: '(không có)', severity: 'critical' },
    { type: 'realmContradict', said: 'Ngạ Quỷ', brief: 'Nhân Đạo', severity: 'critical' },
  ];
  const fcOk = { ok: true, mismatches: [], checked: 5, checkedFields: ['vuongNhieu', 'dung', 'truNgay', 'ky', 'daiVanHienTai'] };
  const a = splitNeoConflicts(cs, fcOk);
  assert.equal(a.hard.length, 5, 'mọi type không ánh xạ phải hard dù két phủ đủ trường');
  assert.equal(a.soft.length, 0);
});
check('CHIP_SOFT 7: factCheck null/undefined/rác → TẤT CẢ hard, không văng', () => {
  const cs = [{ type: 'vuongsuyContradict', said: 'x', brief: 'y', severity: 'critical' }, { type: 'dungContradict', said: 'a', brief: 'b', severity: 'critical' }];
  for (const fc of [null, undefined, 42, 'x', [], {}]) {
    const a = splitNeoConflicts(cs, fc);
    assert.equal(a.hard.length, 2, 'factCheck ' + JSON.stringify(fc) + ' → tất cả hard');
    assert.equal(a.soft.length, 0);
  }
});
check('CHIP_SOFT 8: conflict Dụng + két dung hợp lệ → soft', () => {
  const cDung = { type: 'dungContradict', said: 'dụng Mộc', brief: 'dụng Thủy', severity: 'critical' };
  const fcOk = { ok: true, mismatches: [], checked: 1, checkedFields: ['dung'] };
  const a = splitNeoConflicts([cDung], fcOk);
  assert.deepEqual(a.soft.map((c) => c.type), ['dungContradict']);
  assert.equal(a.hard.length, 0);
});
check('CHIP_SOFT 9 [LẬT 31/12 theo finding chip — sửa test, không phải nới]: conflict can chi (MỌI trụ) + két truNgay hợp lệ → VẪN HARD (két chỉ có trụ ngày, không phủ trụ năm/tháng/giờ); lệch truNgay → hard', () => {
  const cTru = { type: 'canChiWrong', said: 'Giáp Tý', brief: '(trụ không có trong brief)', severity: 'high' };
  const fcOk = { ok: true, mismatches: [], checked: 1, checkedFields: ['truNgay'] };
  const a = splitNeoConflicts([cTru], fcOk);
  assert.equal(a.hard.length, 1, 'canChiWrong không ánh xạ → LUÔN hard dù két phủ truNgay (CHIPFIX)');
  assert.equal(a.soft.length, 0, 'không còn nhánh soft cho canChiWrong');
  const fcLech = { ok: false, mismatches: [{ field: 'truNgay', said: 'Giáp Tý', truth: 'Giáp Tỵ' }], checked: 1, checkedFields: ['truNgay'] };
  const b = splitNeoConflicts([cTru], fcLech);
  assert.equal(b.hard.length, 1, 'trụ ngày khai lệch → hard');
  assert.equal(b.soft.length, 0);
});
check('CHIP_SOFT 10: conflict đại vận + két daiVanHienTai hợp lệ → soft (type daiVanWrong — forward-compat, neo-checker hiện chưa sinh)', () => {
  const cDV = { type: 'daiVanWrong', said: 'Canh Ngọ', brief: 'Tân Dậu', severity: 'high' };
  const fcOk = { ok: true, mismatches: [], checked: 1, checkedFields: ['daiVanHienTai'] };
  const a = splitNeoConflicts([cDV], fcOk);
  assert.deepEqual(a.soft.map((c) => c.type), ['daiVanWrong']);
  assert.equal(a.hard.length, 0);
});
check('CHIP_SOFT 11: thứ tự giữ nguyên trong TỪNG nhóm (hard trước theo mảng gốc, soft sau); phần tử rác không văng', () => {
  const cs = [
    { type: 'vuongsuyContradict', said: 's1', brief: 'b1', severity: 'low' },
    { type: 'wxPct', said: 's2', brief: 'b2', severity: 'high' },
    { type: 'dungContradict', said: 's3', brief: 'b3', severity: 'critical' },
    { type: 'canChiWrong', said: 's4', brief: 'b4', severity: 'high' },
    { type: 'yearWrong', said: 's5', brief: 'b5', severity: 'high' },
    { type: 'vuongsuyContradict', said: 's6', brief: 'b6', severity: 'low' },
    null,
  ];
  const fcOk = { ok: true, mismatches: [], checked: 3, checkedFields: ['vuongNhieu', 'dung', 'truNgay'] };
  const a = splitNeoConflicts(cs, fcOk);
  assert.deepEqual(a.hard.map((c) => c.type), ['wxPct', 'canChiWrong', 'yearWrong'], 'hard giữ thứ tự gốc (canChiWrong LUÔN hard — CHIPFIX 31/12)');
  assert.deepEqual(a.soft.map((c) => c.said), ['s1', 's3', 's6'], 'soft giữ thứ tự gốc');
});
check('CHIP_SOFT 12: hợp đồng main.js — call site dùng nguồn mismatches/checkedFields theo dòng hiệu chỉnh (khoá → _lockDiff, không khoá → meta.factCheck) + neoScore không đổi', () => {
  const src = fs.readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.match(src, /import \{ buildChartFacts, assertVerdictLock, parseVerdictLock, splitNeoConflicts \} from '\.\/engine\/chart-facts\.js';/, 'main.js phải import splitNeoConflicts');
  assert.match(src, /const _mmSrc = \(_verdictLock && _lockDiff && Array\.isArray\(_lockDiff\.mismatches\)\) \? _lockDiff : \(\(meta && meta\.factCheck && Array\.isArray\(meta\.factCheck\.mismatches\)\) \? meta\.factCheck : null\);/, 'nguồn _mmSrc phải soi theo dòng hiệu chỉnh');
  assert.match(src, /splitNeoConflicts\(_neo\.conflicts, _mmSrc \? \{ mismatches: _mmSrc\.mismatches, checkedFields: _mmSrc\.checkedFields \|\| \[\] \} : null\)/, 'call site phải ghép { mismatches, checkedFields }');
  assert.match(src, /hasRedFlag: _neoHard\.some\(\(c\) => c && c\.severity === 'critical'\)/, 'hasRedFlag hiển thị chỉ tính hard');
  assert.match(src, /neoConflictsHard: _neo \? _neoHard : undefined, neoConflictsSoft: _neo \? _neoSoft : undefined/, 'log ai_chat phải thêm neoConflictsHard/Soft');
  assert.match(src, /neoConflicts: _neo && _neo\.conflicts,/, 'log neoConflicts cũ phải giữ nguyên cho admin');
  assert.match(src, /buildNeoBadgeNodes\(_neoDisp\)/, 'chip phải nhận bản đã tách hard/soft');
  assert.match(src, /if \(_neoDisp && _neoDisp\.hasRedFlag\) hapticNotify\('WARNING'\)/, 'haptic phải theo hard-only');
  // chip UI: đếm hard, soft dấu ✓ cuối list
  const ui = fs.readFileSync(new URL('../src/ui/ai-chat-ui.js', import.meta.url), 'utf8');
  assert.match(ui, /const hardCount = Array\.isArray\(neo\.conflictsHard\) \? neo\.conflictsHard\.length : hardC\.length;/, 'chip đếm «điểm lệch» theo hard');
  assert.match(ui, /ghi chú đối chiếu/, 'chip soft-only phải dùng nhãn trung tính «ghi chú đối chiếu»');
  assert.match(ui, /\(thông tin — khớp két đã ghi, không tính điểm lệch\)/, 'list soft phải có nhãn trung tính nguyên văn');
});
check('CHIP_SOFT 13: checkedFields — _diffFacts ghi ĐÚNG trường được kiểm (khai string + có trị engine); khai «không vượng» (bỏ qua) → không vào checkedFields', () => {
  const R = analyze(1990, 6, 15, 10, 0, 'nam', 2026);
  const F = buildChartFacts(R, { refYear: 2026 });
  const declared = {
    dung: F.dung.primaryVi,
    vuongNhieu: /vượng/.test(F.vuongNhieu.level) ? 'vượng' : (/nhược/.test(F.vuongNhieu.level) ? 'nhược' : 'cân bằng'),
    truNgay: F.tru && F.tru[2] ? F.tru[2].viet : null,
    ky: F.ky ? F.ky.viet : null,
    vuongNeg: undefined,
    vuongNhieuNeg: 'không vượng',
  };
  delete declared.vuongNeg;
  const v = validateDeclaredFacts(declared, R, { refYear: 2026 });
  assert.equal(v.ok, true, JSON.stringify(v.mismatches));
  for (const f of ['dung', 'vuongNhieu', 'truNgay', 'ky']) assert.ok(v.checkedFields.includes(f), f + ' phải vào checkedFields');
  assert.ok(!v.checkedFields.includes('vuongNhieuNeg'), '«không vượng» bị bỏ qua coi như không khai → KHÔNG vào checkedFields (conflict vượng khi đó vẫn hard — đúng thiết kế)');
  // khai lệch 1 trường → mismatch field đó nhưng checkedFields vẫn chứa (soft/hard quyết theo !mismatch)
  const wrong = Object.assign({}, declared, { dung: ['Mộc', 'Hỏa', 'Thổ', 'Kim', 'Thủy'].find((x) => x !== F.dung.primaryVi) });
  const v2 = validateDeclaredFacts(wrong, R, { refYear: 2026 });
  assert.equal(v2.ok, false);
  assert.ok(v2.checkedFields.includes('dung') && v2.mismatches.some((m) => m.field === 'dung'), 'dung lệch: checkedFields có + mismatches có → conflict dung phải hard');
});
check('CHIP_SOFT 14: tương tác thực — cùng câu nhắc lại giả thuyết ép, két đúng → conflict vượng soft; không két → hard (probe lỗi eval 6 critical/12 lượt)', () => {
  const cVuong = { type: 'vuongsuyContradict', said: 'thân vượng/mạnh', brief: 'thân nhược', severity: 'critical', note: 'AI nói thân vượng nhưng brief ghi nhược → sai foundation (lỗi #2/#4 type)' };
  const fcFromKet = validateDeclaredFacts({ dung: 'Thủy', vuongNhieu: 'nhược', truNgay: '辛亥', ky: null, daiVanHienTai: '乙酉' }, analyze(1990, 6, 15, 10, 0, 'nam', 2026), { refYear: 2026 });
  assert.equal(fcFromKet.ok, true, 'két đúng engine phải ok — ' + JSON.stringify(fcFromKet.mismatches));
  const a = splitNeoConflicts([cVuong], { mismatches: fcFromKet.mismatches, checkedFields: fcFromKet.checkedFields });
  assert.deepEqual(a.soft.map((c) => c.type), ['vuongsuyContradict'], 'két phủ vuongNhieu → soft (hết ⚠ giả)');
  const b = splitNeoConflicts([cVuong], null);
  assert.equal(b.hard.length, 1, 'không két → hard (hành vi cũ)');
});

// ============================================================================
//  [CHIPFIX canChiWrong 31/12] MỤC 1 — CAO: ánh xạ canChiWrong → truNgay QUÁ RỘNG. Test chạy
//  checkNeo THẬT trên lá thật 2007-11-20 11:45 nữ (cùng lá với kính xác nhận confirm-a.mjs),
//  két đủ 5 trường hợp lệ (khai đúng engine → checkedFields đầy đủ): MỌI câu bịa trụ — NGÀY,
//  NĂM (Việt + Hán 甲子), THÁNG, GIỜ, «Trụ X» chung — phải HARD (trước vá: SOFT — ⚠ biến mất).
//  Đồng thời giữ nguyên thiết kế CHIP_SOFT cho trường két phủ ĐÚNG: vượng/két hợp lệ → soft,
//  Dụng/két hợp lệ → soft.
// ============================================================================
const _cfR = analyze(2007, 11, 20, 11, 45, 'nữ', 2026);
const _cfBrief = buildChartBrief(_cfR);
const _cfFacts = buildChartFacts(_cfR, { refYear: 2026 });
const _cfDir = (lv) => (/vượng/.test(lv) ? 'vượng' : /nhược/.test(lv) ? 'nhược' : 'cân bằng');
const _cfKet = validateDeclaredFacts({
  dung: _cfFacts.dung.primaryVi,
  vuongNhieu: _cfDir(_cfFacts.vuongNhieu.level),
  truNgay: _cfFacts.tru.find((t) => t.loai === 'ngày').viet,
  ky: _cfFacts.ky.viet,
  daiVanHienTai: _cfFacts.daiVanHienTai ? _cfFacts.daiVanHienTai.viet : undefined,
}, _cfR, { refYear: 2026 });
assert.equal(_cfKet.ok, true, 'lá test: két đủ 5 trường phải hợp lệ — ' + JSON.stringify(_cfKet.mismatches));
const _cfFc = { mismatches: _cfKet.mismatches, checkedFields: _cfKet.checkedFields };
const _cfWrong = ['Giáp Tý', 'Bính Dần', 'Nhâm Thân', 'Canh Ngọ', 'Quý Mão', 'Ất Mùi', 'Đinh Dậu', 'Tân Sửu', 'Kỷ Mão'].filter((c) => !_cfFacts.tru.some((t) => t.viet === c));
assert.ok(_cfWrong.length >= 6, 'lá test phải có ≥6 cặp can-chi ngoài brief để bịa');

check('CHIPFIX 1 [≥20 ca, lá thật + két đủ hợp lệ]: bịa trụ NGÀY/NĂM (Việt + Hán 甲子)/THÁNG/GIỜ/chung → TẤT CẢ HARD, không ca nào soft', () => {
  const dayVi = _cfFacts.tru.find((t) => t.loai === 'ngày').viet;
  const hourVi = _cfFacts.tru.find((t) => t.loai === 'giờ').viet;
  const cases = [
    ['trụ NGÀY sai', `Trụ ngày của con là ${_cfWrong[0]}.`],
    ['trụ NĂM sai (Việt)', `Trụ năm là ${_cfWrong[1]}.`],
    ['trụ THÁNG sai', `Trụ tháng là ${_cfWrong[2]}.`],
    ['trụ GIỜ sai', `Trụ giờ là ${_cfWrong[3]}.`],
    ['trụ NĂM sai (Hán 甲子)', 'Trụ năm 甲子.'],
    ['trụ NGÀY sai (Hán)', 'Trụ ngày của con là 甲子, nhiều Thủy quá.'],
    ['trụ GIỜ sai (Hán)', 'Trụ giờ của con là 丁卯, tàng can có 乙.'],
    ['«sinh năm» = trụ NĂM sai', `Con sinh năm ${_cfWrong[4]}.`],
    ['«Trụ X» không rõ trụ nào', `Trụ ${_cfWrong[5]}.`],
    ['mệnh + trụ NĂM sai (A21)', `Mệnh của con là ${_cfWrong[6]}, trụ năm ${_cfWrong[6]}.`],
    ['mệnh con sai, không chữ trụ', `Mệnh của con là ${_cfWrong[6]}.`],
    ['«sinh ngày» không tường minh', `Bạn sinh ngày ${_cfWrong[0]}, nên tính cách kiên định.`],
    ['trụ NĂM sau hai chấm (L-1)', `Trụ năm: ${_cfWrong[1]}; hai trụ còn lại giữ nguyên.`],
    ['lá số có trụ NGÀY sai', `Lá số của con có trụ ngày ${_cfWrong[0]} làm gốc.`],
    ['can NGÀY sai (Hán)', 'Can ngày của con là 甲子.'],
    ['trụ NĂM sai + trụ NGÀY ĐÚNG cùng câu (finding lõi A02)', `Trụ năm ${_cfWrong[1]}, ngày sinh vẫn là ${dayVi}.`],
    ['trụ GIỜ sai + phủ định trụ đúng', `Trụ giờ ${_cfWrong[3]} chứ không phải ${hourVi}.`],
    ['năm sinh sai + bình tính cách', `Sinh năm ${_cfWrong[4]} nên tính cách bướng bỉnh.`],
    ['trụ THÁNG sai — nền gốc', `Trụ tháng ${_cfWrong[2]} — nền gốc lá số đổi hẳn.`],
    ['trụ NĂM Hán + ngữ cảnh vận hạn', 'Trụ năm 甲子 cho thấy vận hạn sắp đổi.'],
    ['hai câu: trụ NĂM sai rồi trụ NGÀY đúng', `Trụ năm là ${_cfWrong[1]}. Trụ ngày của con là ${dayVi}.`],
  ];
  assert.ok(cases.length >= 20, 'phải có ≥20 ca, thực tế ' + cases.length);
  for (const [label, s] of cases) {
    const neo = checkNeo(s, _cfBrief);
    assert.ok(neo.conflicts.some((c) => c.type === 'canChiWrong'), '[' + label + '] câu «' + s + '» phải sinh conflict canChiWrong — ' + JSON.stringify(neo.conflicts.map((c) => c.type)));
    const sp = splitNeoConflicts(neo.conflicts, _cfFc);
    assert.equal(sp.soft.length, 0, '[' + label + '] câu «' + s + '» phải KHÔNG có conflict soft (trước vá: soft — ⚠ biến mất) — soft=' + JSON.stringify(sp.soft.map((c) => c.type)));
    assert.equal(sp.hard.length, neo.conflicts.length, '[' + label + '] mọi conflict phải hard');
  }
});

check('CHIPFIX 1b: két KHÔNG khai truNgay (chỉ dung+vuongNhieu hợp lệ) — bịa trụ NGÀY/NĂM vẫn hard như cũ', () => {
  const ketNoTru = validateDeclaredFacts({ dung: _cfFacts.dung.primaryVi, vuongNhieu: _cfDir(_cfFacts.vuongNhieu.level) }, _cfR, { refYear: 2026 });
  assert.equal(ketNoTru.ok, true, 'két một phần phải hợp lệ');
  const fcNoTru = { mismatches: ketNoTru.mismatches, checkedFields: ketNoTru.checkedFields };
  for (const s of [`Trụ ngày của con là ${_cfWrong[0]}.`, `Trụ năm là ${_cfWrong[1]}.`]) {
    const neo = checkNeo(s, _cfBrief);
    assert.ok(neo.conflicts.some((c) => c.type === 'canChiWrong'), 'phải sinh conflict — ' + s);
    const sp = splitNeoConflicts(neo.conflicts, fcNoTru);
    assert.equal(sp.hard.length, neo.conflicts.length, 'két không phủ truNgay → hard');
    assert.equal(sp.soft.length, 0);
  }
});

check('CHIPFIX 2 [control — giữ thiết kế CHIP_SOFT]: conflict vượng + két vuongNhieu hợp lệ → vẫn SOFT; conflict Dụng + két dung hợp lệ → vẫn SOFT', () => {
  const sV = _cfDir(_cfFacts.vuongNhieu.level) === 'vượng' ? 'Thân nhược nên cần Ấn.' : 'Thân vượng quá, cần chế.';
  const neoV = checkNeo(sV, _cfBrief);
  assert.ok(neoV.conflicts.some((c) => c.type === 'vuongsuyContradict'), 'control phải sinh conflict vượng — ' + JSON.stringify(neoV.conflicts.map((c) => c.type)));
  const spV = splitNeoConflicts(neoV.conflicts, _cfFc);
  assert.deepEqual(spV.soft.map((c) => c.type), ['vuongsuyContradict'], 'vượng + két hợp lệ phải SOFT (giữ nguyên bộ lọc cho trường nó phủ đúng)');
  assert.equal(spV.hard.length, 0);
  const other = ({ 'Thủy': 'Hỏa', 'Hỏa': 'Thổ', 'Thổ': 'Kim', 'Kim': 'Mộc', 'Mộc': 'Thủy' })[_cfFacts.dung.primaryVi];
  const neoD = checkNeo(`Dụng thần của con không phải ${_cfFacts.dung.primaryVi}, mà là ${other}.`, _cfBrief);
  assert.ok(neoD.conflicts.some((c) => c.type === 'dungContradict'), 'control phải sinh conflict Dụng — ' + JSON.stringify(neoD.conflicts.map((c) => c.type)));
  const spD = splitNeoConflicts(neoD.conflicts, _cfFc);
  assert.deepEqual(spD.soft.map((c) => c.type), ['dungContradict'], 'Dụng + két hợp lệ phải SOFT');
  assert.equal(spD.hard.length, 0);
});

if (failures.length) {
  console.error('\n❌ CHART-FACTS FAILED — ' + failures.length + ' failure(s):\n' + failures.map((f, i) => `  ${i + 1}. ${f}`).join('\n'));
  process.exit(1);
}
console.log('\n✅ CHART-FACTS GATES PASSED (' + okCount + ' lá corpus + phòng thủ + perf)');
