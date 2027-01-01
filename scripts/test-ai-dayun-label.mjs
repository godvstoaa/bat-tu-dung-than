// ============================================================================
//  language: Node ESM | file: scripts/test-ai-dayun-label.mjs | target: src/engine/ai.js — vùng dựng brief đại vận (dayunStr/gejuDayunBrief)
//  [GÓI 1 PHASE 2] Cấu trúc trả lời đại vận chống phản biện chéo: mỗi dòng MỘT verdict chính
//  «TỔNG: <rating>», hai khung tách lời giải (Dụng thần = chính, 格局 = phụ ±1-2 ĐÃ cộng vào TỔNG),
//  không còn nhãn rời trái chiều (Hung|★格局喜|⚠WORSENS) không lời giải. CHỈ đổi chữ — FREEZE SỐ.
//  T1 lá 28/12 (nữ 20/11/2007 11:45, 2026): Giáp Dần/Ất Mão Hung + ★格局喜 + ⚠WORSENS cùng dòng.
//  T2 corpus ≥500 lá: 0 dòng ≥2 từ rating; 0 dòng có tag 格局 mà thiếu «khung 格局 (phụ)».
//  T3 FREEZE: số + rating từng dòng đại vận so với HEAD (git show, file tạm NGOÀI repo).
//  T4 checkNeo 3 response thật (ev-1406/1432/1439): điểm với brief mới == điểm với brief HEAD.
//  T5 độ dài brief mới ≤ 115% bản HEAD.
//  [G1-PHASE 2b] T6 lưu niên corpus ≥300 lá: 0 dòng ≥2 nhãn trái chiều (★格局喜|⚠格局忌 inline cũ).
//  T7 «THÁNG NAY»: 0 tag ★格局喜/⚠格局忌 cạnh rating.
//  T8 SYSTEM_PROMPT (body system thật) bỏ lệnh «TRÍCH tags ★格局喜/⚠格局忌/★RESCUES/⚠WORSENS»,
//    có lệnh verdict TỔNG mới; body user (brief thật) không còn token ★格局喜/⚠格局忌.
//  T9 luận cục bộ ≥200 lá (composeAnswer — cùng điểm vào askAI localFallback ai.js:2841):
//    0 dòng ★RESCUES cạnh ⚠WORSENS; 0 token ★RESCUES/⚠WORSENS.
//  T10 FREEZE số lưu niên/tháng nay/luận cục bộ so với HEAD (git show → file tạm NGOÀI repo):
//    chỉ chữ đổi — số (rating/delta/tuổi/can-chi/tỉ lệ) giữ nguyên.
//  Chạy: node scripts/test-ai-dayun-label.mjs
// ============================================================================
import assert from 'node:assert/strict';
import { execSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { analyze } from '../src/engine/chart.js';
import { buildChartBrief, SYSTEM_PROMPT } from '../src/engine/ai.js';
import { composeAnswer } from '../src/engine/nlg.js';
import { computeLiuyue, liuyueMonthFor } from '../src/engine/liuyue.js';
import { checkNeo } from '../src/engine/neo-checker.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO = join(HERE, '..');
const TMP = 'C:/Users/User/.zcode/tmp-aierr/g1';
mkdirSync(TMP, { recursive: true });

// --- bản HEAD (điểm quay lại Phase 1) ra file tạm NGOÀI repo, rewrite import thành absolute ---
//   - import tương đối ('./x.js', '../x.js') → absolute vào src của repo
//   - import package trần (vd 'lunar-javascript') → resolve theo node_modules của repo (import.meta.resolve
//     chạy trong file test NẰM TRONG repo nên thấy node_modules; file tạm ngoài repo thì không)
const repoUrl = pathToFileURL(REPO).href;
const headPath = join(TMP, 'head-ai.mjs');
{
  const src = execSync('git show HEAD:src/engine/ai.js', { cwd: REPO, encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 });
  let patched = src;
  for (const spec of [...new Set([...patched.matchAll(/from '([a-z@][^']*)'/g)].map((m) => m[1]))]) {
    patched = patched.split(`from '${spec}'`).join(`from '${import.meta.resolve(spec)}'`);
  }
  patched = patched.replace(/from '\.\.\//g, `from '${repoUrl}/src/`).replace(/from '\.\//g, `from '${repoUrl}/src/engine/`);
  writeFileSync(headPath, patched, 'utf8');
}
const oldAi = await import(pathToFileURL(headPath).href);
const oldBrief = (R) => oldAi.buildChartBrief(R);
const newBrief = (R) => buildChartBrief(R);

// --- helper ---
const RATING_WORDS = ['Đại cát', 'Cát', 'Hơi thuận', 'Hơi nghịch', 'Đại hung', 'Hung', 'Bình hòa', 'Bình', 'Hơi kỵ']; // + thang lưu niên (pattern-quality.js:1018-1023) & lưu nguyệt (:1100-1105)
const ratingWordsIn = (s) => {
  const found = RATING_WORDS.filter((w) => s.includes(w));
  return found.filter((w) => !found.some((o) => o !== w && o.includes(w))); // bỏ substring («Đại cát» đếm 1, không đếm thêm «Cát»)
};
// Dòng đại vận = block «ĐẠI VẬN:» (dòng 1 = vận 1, 7 dòng sau = vận 2-8). KHÔNG quét cả brief —
//   các block khác (vd brief-extender.js:356 «TÀI TINH … timing=壬子[7-16t:Hơi nghịch]») cũng dùng
//   token [N-Nt:rating] của riêng nó, ngoài phạm vi Phase 2 này.
const dayunLines = (brief) => {
  const all = brief.split('\n');
  const idx = all.findIndex((l) => l.startsWith('ĐẠI VẬN:'));
  if (idx < 0) return [];
  return all.slice(idx, idx + 8).filter((l, k) => (k === 0 ? /\[\d+-\d+t/.test(l) : /\[\d+-\d+t\] TỔNG:/.test(l)));
};
const OPENING = 'Xếp hạng CHÍNH theo Dụng thần; 格局 (cách cục) là tầng cộng thêm ±1–2, ĐÃ nằm trong điểm TỔNG — không phải kết luận thứ hai.';

let pass = 0;
const fails = [];
const check = async (name, fn) => {
  try { await fn(); pass++; console.log(`  ✓ ${name}`); }
  catch (e) { fails.push(`${name} → ${e.message}`); console.log(`  ✗ ${name} → ${e.stack.split('\n').slice(0, 3).join(' | ')}`); }
};

// --- T1: lá 28/12 (nữ 20/11/2007 11:45, năm 2026) ---------------------------
const R1 = analyze(2007, 11, 20, 11, 45, 'nữ', 2026);
const b1 = newBrief(R1);
const lines1 = dayunLines(b1);
await check('T1a [đỏ trước] dòng đại vận lá 28/12: đủ 8 dòng trong block «ĐẠI VẬN:», MỌI dòng có «TỔNG:» — bản cũ 8 vận dính 1 dòng Hung|★格局喜|⚠WORSENS không TỔNG', async () => {
  assert.equal(lines1.length, 8, `block ĐẠI VẬN phải có đúng 8 dòng vận (thấy ${lines1.length})`);
  const bad = lines1.filter((l) => !l.includes('TỔNG:'));
  assert.equal(bad.length, 0, `${bad.length} dòng đại vận thiếu «TỔNG:» — ví dụ: ${JSON.stringify((bad[0] || '').slice(0, 120))}`);
});
await check('T1b [đỏ trước] KHÔNG còn nhãn xếp chồng cũ «[..t:<rating>|★格局喜|…WORSENS]» trong brief', async () => {
  assert.ok(!/\[\d+-\d+t:[^|\]]*\|(★格局喜|⚠格局忌|WORSENS|RESCUES)/.test(b1), 'còn nhãn rời cạnh rating không lời giải (định dạng cũ)');
});
await check('T1c [đỏ trước] KHÔNG còn chữ «WORSENS» (thay bằng lời giải «mang bệnh nhỏ của cách nhưng lợi cách cục»)', async () => {
  assert.ok(!b1.includes('WORSENS'), 'vẫn còn nhãn ⚠WORSENS rời');
});
await check('T1d Giáp Dần + Ất Mão (ca cùng ★thuận + ⚠bệnh): TỔNG: Hung + verdict 格局 nói rõ bệnh nhỏ/lợi cách', async () => {
  for (const name of ['Giáp Dần', 'Ất Mão']) {
    const l = lines1.find((x) => x.includes(name));
    assert.ok(l, `thiếu dòng ${name}`);
    assert.ok(l.includes('TỔNG: Hung'), `${name}: phải «TỔNG: Hung» (thấy: ${JSON.stringify(l.slice(0, 100))})`);
    assert.ok(l.includes('khung Dụng thần (chính)'), `${name}: thiếu khung Dụng thần`);
    assert.ok(l.includes('khung 格局 (phụ)'), `${name}: thiếu khung 格局 (phụ)`);
    assert.ok(l.includes('đã cộng vào điểm TỔNG'), `${name}: thiếu chú thích delta đã cộng`);
    assert.ok(/thuận cách.*bệnh nhỏ của cách|bệnh nhỏ của cách.*thuận cách/.test(l), `${name}: ca ★thuận + ⚠bệnh phải được lời giải, không để 2 nhãn trái chiều`);
    assert.equal(ratingWordsIn(l).length, 1, `${name}: đúng MỘT từ rating (thấy: ${ratingWordsIn(l).join(',')})`);
  }
});
await check('T1e gejuDayunBrief mở đầu bằng dòng phân tầng Dụng thần (chính) / 格局 (phụ)', async () => {
  assert.ok(b1.includes(OPENING), 'thiếu dòng mở đầu «Xếp hạng CHÍNH theo Dụng thần; …»');
});

// --- corpus dùng chung T2/T3/T5: ≥500 lá, deterministic ----------------------
const CORPUS = 500;
const charts = [];
for (let i = 0; i < CORPUS; i++) {
  charts.push({
    y: 1985 + (i % 10), m: 1 + (i % 12), d: 1 + ((i * 7) % 28), h: (i * 3) % 24, mi: (i * 17) % 60, g: i % 2 ? 'nam' : 'nữ',
  });
}
const ck = (c) => `${c.y}|${c.m}|${c.d}|${c.h}|${c.mi}|${c.g}`;
// cache brief HEAD (không bao giờ đổi — HEAD đóng băng) ra NGOÀI repo để chạy lại nhanh
const cachePath = join(TMP, 'head-briefs.json');
const cache = existsSync(cachePath) ? JSON.parse(readFileSync(cachePath, 'utf8')) : {};
console.log(`  … corpus ${CORPUS} lá (cache HEAD: ${Object.keys(cache).length}/${CORPUS})`);
const t0 = Date.now();
const corpus = charts.map((c, i) => {
  const R = analyze(c.y, c.m, c.d, c.h, c.mi, c.g, 2026);
  const bn = newBrief(R);
  let bo = cache[ck(c)];
  if (bo === undefined) { bo = oldBrief(R); cache[ck(c)] = bo; }
  if (i % 100 === 99) console.log(`    … ${i + 1}/${CORPUS} (${((Date.now() - t0) / 1000).toFixed(0)}s)`);
  return { R, bn, bo };
});
writeFileSync(cachePath, JSON.stringify(cache));
console.log(`  … corpus xong ${(Date.now() - t0) / 1000}s`);

// --- T2: bất biến nhãn trên corpus ------------------------------------------
await check('T2a corpus 500 lá: 0 dòng đại vận có ≥2 từ rating khác nhau (một verdict chính)', async () => {
  let bad = 0, ex = '';
  for (const { bn } of corpus) for (const l of dayunLines(bn)) {
    const w = ratingWordsIn(l);
    if (w.length >= 2) { bad++; ex = ex || `${w.join(',')} @ ${l.slice(0, 80)}`; }
  }
  assert.equal(bad, 0, `${bad} dòng có ≥2 từ rating — ví dụ ${ex}`);
});
await check('T2b corpus 500 lá: 0 dòng có tag 格局 mà thiếu chữ «khung 格局 (phụ)»', async () => {
  let bad = 0, ex = '';
  for (const { bn } of corpus) for (const l of dayunLines(bn)) {
    if (/格局/.test(l) && !l.includes('khung 格局 (phụ)')) { bad++; ex = ex || l.slice(0, 100); }
  }
  assert.equal(bad, 0, `${bad} dòng có 格局 nhưng không lời giải khung phụ — ví dụ ${ex}`);
});
await check('T2c corpus 500 lá: mọi dòng có khung 格局 (phụ) đều kèm «đã cộng vào điểm TỔNG»', async () => {
  let bad = 0;
  for (const { bn } of corpus) for (const l of dayunLines(bn)) {
    if (l.includes('khung 格局 (phụ)') && !l.includes('đã cộng vào điểm TỔNG')) bad++;
  }
  assert.equal(bad, 0, `${bad} dòng thiếu chú thích delta đã cộng vào TỔNG`);
});

// --- T3: FREEZE SỐ + rating so với HEAD --------------------------------------
await check('T3 FREEZE số + rating từng dòng đại vận so với HEAD (tuổi/can-chi/rating giữ nguyên; số thêm vào CHỈ là delta đã công bố)', async () => {
  let checked = 0;
  for (const { R, bn, bo } of corpus) {
    const oldDayunLine = (bo.split('\n').find((l) => l.startsWith('ĐẠI VẬN:')) || '');
    const oldTokens = (oldDayunLine.match(/\[\d+-\d+t:[^\]]*\]/g) || []); // bản cũ: cả 8 vận nằm trên MỘT dòng «ĐẠI VẬN: …»
    const newLines = dayunLines(bn); // bản mới: mỗi vận một dòng
    assert.equal(newLines.length, oldTokens.length, `số dòng đại vận đổi: ${oldTokens.length} → ${newLines.length}`);
    const dys = (R.dayun || []).slice(0, 8);
    for (let i = 0; i < oldTokens.length; i++) {
      const ot = oldTokens[i];
      const nl = newLines[i];
      const ratingOld = (ot.match(/^\[(\d+)-(\d+)t:([^|\]]+)/) || [])[3];
      const ratingNew = (nl.match(/TỔNG: ([^—]+?) — khung Dụng thần/) || [])[1];
      assert.ok(ratingOld && ratingNew, `không trích được rating (${ratingOld} vs ${ratingNew}) @ ${nl.slice(0, 60)}`);
      assert.equal(ratingNew.trim(), ratingOld.trim(), `rating đổi: «${ratingOld}» → «${ratingNew}» @ ${nl.slice(0, 60)}`);
      const numsOld = (ot.match(/\d+/g) || []).map(Number);
      const numsNew = (nl.match(/\d+/g) || []).map(Number);
      // numsOld phải là DÃY CON theo thứ tự của numsNew (không mất/sai số tuổi)
      let j = 0;
      for (const n of numsNew) { if (j < numsOld.length && numsOld[j] === n) j++; }
      assert.equal(j, numsOld.length, `mất/đổi số cũ ${JSON.stringify(numsOld)} @ ${nl.slice(0, 70)} (còn khớp ${j}/${numsOld.length})`);
      // số THÊM vào chỉ được là |gejuDelta| của chính vận đó (chú thích «<±delta>, đã cộng vào điểm TỔNG»)
      const allowed = new Set([Math.abs(dys[i]?.gejuDelta || 0)]);
      const used = [...numsNew];
      for (const n of numsOld) { const k = used.indexOf(n); if (k >= 0) used.splice(k, 1); }
      for (const x of used) assert.ok(allowed.has(x), `số thêm lạ ${x} (cho phép chỉ ${[...allowed]}) @ ${nl.slice(0, 70)}`);
      checked++;
    }
  }
  console.log(`    … so ${checked} dòng đại vận trên ${corpus.length} lá`);
});

// --- T4: checkNeo 3 response thật — điểm với brief mới == với brief HEAD -----
await check('T4 checkNeo (ev-1406/ev-1432/ev-1439) + brief mới cho CÙNG điểm như brief HEAD (50/50/100)', async () => {
  const R90 = analyze(1990, 5, 15, 8, 30, 'nam', 2026);
  const bOld = oldBrief(R90), bNew = newBrief(R90);
  const want = { 'ev-1406': 50, 'ev-1432': 50, 'ev-1439': 100 };
  for (const f of Object.keys(want)) {
    const j = JSON.parse(readFileSync(`C:/Users/User/.zcode/tmp-aierr/${f}.json`, 'utf8'));
    const resp = j.data?.response ?? j.response ?? j;
    const sOld = checkNeo(resp, bOld).score;
    const sNew = checkNeo(resp, bNew).score;
    assert.equal(sNew, sOld, `${f}: điểm đổi ${sOld} → ${sNew}`);
    assert.equal(sNew, want[f], `${f}: điểm neo đổi ${sNew} ≠ ${want[f]}`);
  }
});

// --- T5: độ dài brief ---------------------------------------------------------
await check('T5 độ dài brief mới ≤ 115% bản HEAD (in mẫu lá 28/12)', async () => {
  const { R: R1b, bn: b1o, bo: b1old } = { R: R1, bn: b1, bo: oldBrief(R1) };
  console.log(`    … lá 28/12: HEAD ${b1old.length} → mới ${b1o.length} chữ (${((b1o.length / b1old.length - 1) * 100).toFixed(1)}%)`);
  let maxGrow = 0;
  for (const { bn, bo } of corpus) maxGrow = Math.max(maxGrow, bn.length / bo.length);
  console.log(`    … corpus: tăng dài tối đa ${(100 * (maxGrow - 1)).toFixed(1)}%`);
  assert.ok(b1o.length <= b1old.length * 1.15, `lá 28/12 dài quá 15%: ${b1old.length} → ${b1o.length}`);
  assert.ok(maxGrow <= 1.15, `corpus có lá dài quá 15% (x${maxGrow.toFixed(3)})`);
});

// ============================================================================
//  [G1-PHASE 2b] T6-T10 — lưu niên / THÁNG NAY / SYSTEM_PROMPT / luận cục bộ: MỘT verdict
//  adjustLiunianByGeju (pattern-quality.js:1034, gọi chart.js:1017) và adjustLiuyueByGeju
//  (pattern-quality.js:1114, gọi liuyue.js:198) ĐÃ cộng delta cách cục vào score rồi đánh lại
//  rating → mọi khung 格局 ghi «đã cộng vào điểm TỔNG». CHỈ đổi chữ — FREEZE SỐ (T10).
// ============================================================================
const CONFLICT_PAIRS = [
  ['★格局喜', '⚠格局忌'], ['★thuận cách', '⚠bệnh cách'], ['★CÁCH THUẬN', '⚠CÁCH NGHỊCH'], ['★RESCUES', '⚠WORSENS'],
];
const lineConflicts = (l) => CONFLICT_PAIRS.filter(([a, b]) => l.includes(a) && l.includes(b)).length;
// Dòng lưu niên: neo đúng block «LƯU NIÊN (đại vận đang hành)» — KHÔNG nhầm các section khác
//   cùng đầu «LƯU NIÊN» (round-3 extender «LƯU NIÊN 2026 丙午:…», TỨ HÓA, PHI TINH…).
//   Bản mới mỗi năm 1 dòng «2026(丙戌) TỔNG: …»; bản cũ (đỏ) cả 10 năm nằm trên MỘT dòng
//   «LƯU NIÊN (đại vận đang hành): 2026(丙戌:Cát|★格局喜) …» → trả nguyên dòng đó.
const LN_HEAD = 'LƯU NIÊN (đại vận đang hành'; // khớp cả bản cũ «…hành): …» lẫn bản mới «…hành — MỘT verdict TỔNG/năm):»
const liunianLines = (brief) => {
  const all = brief.split('\n');
  const idx = all.findIndex((l) => l.startsWith(LN_HEAD));
  if (idx < 0) return [];
  const out = [];
  for (let k = idx + 1; k < all.length && /^\d{4}\(/.test(all[k]); k++) out.push(all[k]);
  return out.length ? out : [all[idx]];
};
const monthLine = (brief) => brief.split('\n').find((l) => l.includes('THÁNG NAY (lưu nguyệt)')) || '';

// bản nlg HEAD ra file tạm NGOÀI repo (cùng cách head-ai.mjs) — dùng cho T9/T10 freeze luận cục bộ
const headNlgPath = join(TMP, 'head-nlg.mjs');
{
  const src = execSync('git show HEAD:src/engine/nlg.js', { cwd: REPO, encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 });
  let patched = src;
  for (const spec of [...new Set([...patched.matchAll(/from '([a-z@][^']*)'/g)].map((m) => m[1]))]) {
    patched = patched.split(`from '${spec}'`).join(`from '${import.meta.resolve(spec)}'`);
  }
  patched = patched.replace(/from '\.\.\//g, `from '${repoUrl}/src/`).replace(/from '\.\//g, `from '${repoUrl}/src/engine/`);
  writeFileSync(headNlgPath, patched, 'utf8');
}
const oldNlg = await import(pathToFileURL(headNlgPath).href);
const newNlg = { composeAnswer }; // bản chạy hiện tại — cùng điểm vào localFallback (ai.js:2841 composeAnswer(question, R))
const NLG_Q = 'dai van luu nien bao gio doi'; // detectIntent → isTiming → composer có pTiming (nlg.js:1287)
const localLines = (mod, R) => { const b = mod.composeAnswer(NLG_Q, R); return [b.lead || '', ...(b.paragraphs || [])]; };
// [THÁNG NAY 2/1/2027] tra tháng «bây giờ» qua liuyueMonthFor (MỘT nguồn với brief) — trước đây
//   computeLiuyue(R, new Date().getFullYear()) theo năm dương → cửa sổ 1/1→小寒 find(ganZhi nhãn) trượt
//   (nhãn 庚子 chỉ có trong chuỗi năm trước) → cmF null → cho phép số thêm sai (cgd=0).
const computeLiuyueSafe = (R) => { try { return (liuyueMonthFor(R, new Date(), R.patternQuality).lm || {}).months || []; } catch (_) { return []; } };

// --- T6: lưu niên — một verdict/năm, 0 dòng ≥2 nhãn trái chiều ----------------
await check('T6 corpus 500 lá (≥300 yêu cầu): 0 dòng LƯU NIÊN có ≥2 nhãn trái chiều + mỗi năm đúng 1 từ rating (đỏ: dòng cũ gom cả ★格局喜 lẫn ⚠格局忌)', async () => {
  let redOld = 0, bad = 0, ex = '', exR = 0, tot = 0;
  for (const { bn, bo } of corpus) {
    for (const l of liunianLines(bo)) if (lineConflicts(l) > 0) redOld++;
    const nls = liunianLines(bn); // chống pass-hụt: quét hụt block → 0 dòng → khẳng định tổng số dòng
    tot += nls.length;
    for (const l of nls) {
      if (lineConflicts(l) > 0) { bad++; ex = ex || l.slice(0, 90); }
      const years = (l.match(/\d{4}\(/g) || []).length;
      if (years > 1) { exR++; ex = ex || `gom ${years} năm/dòng: ${l.slice(0, 70)}`; }
      if (ratingWordsIn(l).length !== 1) { bad++; ex = ex || `rating ${ratingWordsIn(l).join(',')}: ${l.slice(0, 70)}`; }
    }
  }
  console.log(`    … bằng chứng đỏ: ${redOld} dòng bản HEAD mang ≥2 nhãn trái chiều`);
  assert.ok(tot >= corpus.length * 8, `quét hụt block LƯU NIÊN — chỉ thấy ${tot} dòng mới trên ${corpus.length} lá`);
  assert.equal(bad, 0, `${bad} dòng lưu niên vi phạm — ví dụ: ${ex || exR}`);
});

// --- T7: THÁNG NAY ------------------------------------------------------------
await check('T7 corpus 500 lá: dòng THÁNG NAY không còn tag ★格局喜/⚠格局忌 cạnh rating, đúng 1 từ rating (đỏ: 45/300 lá cũ mang tag)', async () => {
  let redOld = 0, bad = 0, ex = '';
  for (const { bn, bo } of corpus) {
    const o = monthLine(bo);
    if (o && /★格局喜|⚠格局忌/.test(o)) redOld++;
    const n = monthLine(bn);
    if (!n) { bad++; ex = ex || 'mất dòng THÁNG NAY'; continue; }
    if (/★格局喜|⚠格局忌/.test(n)) { bad++; ex = ex || n.slice(0, 110); }
    if (lineConflicts(n) > 0) { bad++; ex = ex || n.slice(0, 110); }
    if (ratingWordsIn(n).length !== 1) { bad++; ex = ex || `rating ${ratingWordsIn(n).join(',')}: ${n.slice(0, 90)}`; }
  }
  console.log(`    … bằng chứng đỏ: ${redOld}/${corpus.length} dòng THÁNG NAY bản HEAD mang tag cũ`);
  assert.equal(bad, 0, `${bad} dòng THÁNG NAY vi phạm — ví dụ: ${ex}`);
});

// --- T8: body system (SYSTEM_PROMPT thật) + body user (brief thật) -------------
await check('T8 SYSTEM_PROMPT: bỏ lệnh «TRÍCH tags ★格局喜/⚠格局忌/★RESCUES/⚠WORSENS», CÓ lệnh verdict TỔNG mới; brief (body user) không còn ★格局喜/⚠格局忌', async () => {
  assert.ok(!SYSTEM_PROMPT.includes('TRÍCH tags ★格局喜'), 'SYSTEM_PROMPT còn lệnh cũ «TRÍCH tags ★格局喜 …»');
  assert.ok(!SYSTEM_PROMPT.includes('TRÍCH tags'), 'SYSTEM_PROMPT còn lệnh «TRÍCH tags» kiểu cũ');
  assert.ok(SYSTEM_PROMPT.includes('verdict TỔNG'), 'SYSTEM_PROMPT thiếu lệnh mới «verdict TỔNG»');
  assert.ok(SYSTEM_PROMPT.includes('khung Dụng thần (chính)') && SYSTEM_PROMPT.includes('khung 格局 (phụ)'), 'SYSTEM_PROMPT thiếu lệnh nêu 2 khung');
  assert.ok(SYSTEM_PROMPT.includes('KHÔNG tự chế'), 'SYSTEM_PROMPT thiếu cấm tự chế tag');
  let bad = 0, ex = '';
  for (const { bn } of corpus) {
    // scan đúng các block Phase 2b sửa (LƯU NIÊN + THÁNG NAY + ĐẠI VẬN); section HÔM NAY/LIỆU NGÀY
    //   (dailyBriefing — lưu nhật cấp ngày, hệ riêng) ngoài phạm vi gói này.
    const scan = [...dayunLines(bn), ...liunianLines(bn), monthLine(bn)].join('\n');
    const m = scan.match(/★格局喜|⚠格局忌/);
    if (m) { bad++; ex = ex || m[0]; }
  }
  assert.equal(bad, 0, `${bad} brief còn token ★格局喜/⚠格局忌 ở block timing (thấy: ${ex})`);
});

// --- T9: luận cục bộ (composeAnswer — điểm vào localFallback thật) -------------
// tính MỘT lần cho cả T9 + T10c (composeAnswer pTiming nặng — quét yingqi/decade 2 lần/lá)
const localCache = corpus.map(({ R }) => ({ R, o: localLines(oldNlg, R), n: localLines(newNlg, R) }));
await check('T9 corpus 500 lá (≥200 yêu cầu) luận cục bộ: 0 dòng ★RESCUES cạnh ⚠WORSENS + 0 token ★RESCUES/⚠WORSENS (đỏ: pTiming cũ in cả 2)', async () => {
  let pair = 0, tok = 0, ex = '', redOld = 0;
  for (const { o, n } of localCache) {
    for (const l of o) if (l.includes('★RESCUES') || l.includes('⚠WORSENS')) redOld++;
    for (const l of n) {
      if (l.includes('★RESCUES') && l.includes('⚠WORSENS')) { pair++; ex = ex || l.slice(0, 90); }
      if (l.includes('★RESCUES') || l.includes('⚠WORSENS')) { tok++; }
    }
  }
  console.log(`    … bằng chứng đỏ: ${redOld} dòng luận cục bộ bản HEAD in ★RESCUES/⚠WORSENS`);
  assert.equal(pair, 0, `${pair} dòng có ★RESCUES cạnh ⚠WORSENS — ví dụ: ${ex}`);
  assert.equal(tok, 0, `${tok} dòng còn in token ★RESCUES/⚠WORSENS`);
});

// --- T10: FREEZE số lưu niên + THÁNG NAY + luận cục bộ so với HEAD --------------
await check('T10 FREEZE: lưu niên (năm/can-chi/rating/★nay) + THÁNG NAY (rating) + luận cục bộ (tuổi vận) giữ nguyên số so với HEAD — chỉ chữ đổi; số thêm CHỈ là |gejuDelta|', async () => {
  const numsOf = (s) => (s.match(/\d+/g) || []).map(Number);
  const subIn = (small, big) => { let j = 0; for (const n of big) { if (j < small.length && small[j] === n) j++; } return j === small.length; };
  let checked = 0;
  for (const { R, bn, bo } of corpus) {
    const dys = R.dayun || [];
    const li = R.liunian || [];
    const lms = (() => { try { return computeLiuyueSafe(R); } catch (_) { return []; } })();
    // (a) lưu niên: năm/can-chi/rating/★nay + số (tuổi năm) nguyên trạng; số thêm chỉ |gejuDelta|
    const oldToks = [...((bo.split('\n').find((l) => l.startsWith(LN_HEAD)) || '').matchAll(/(\d{4})\(([^()]+):([^)]*)\)/g))];
    const newLines = liunianLines(bn).filter((l) => /^\d{4}\(/.test(l));
    assert.ok(oldToks.length >= 8 && newLines.length >= 8, `lưu niên quá ít dòng: cũ ${oldToks.length} mới ${newLines.length}`);
    assert.equal(newLines.length, oldToks.length, `số năm lưu niên đổi: ${oldToks.length} → ${newLines.length}`);
    for (let i = 0; i < oldToks.length; i++) {
      const [, y, gzOld, tailOld] = oldToks[i];
      const nl = newLines[i];
      assert.ok(nl.startsWith(`${y}(`), `đổi năm: ${y} → ${nl.slice(0, 20)}`);
      assert.ok(nl.includes(`${gzOld})`), `đổi can-chi ${gzOld} @ ${nl.slice(0, 30)}`);
      const rOld = tailOld.split('|')[0].replace('★nay', '').trim(); // bản cũ: «Bình★nay|★格局喜» → rating trước '|'
      const rNew = ((nl.match(/TỔNG: ([^—]+?)( ★nay)? — khung/) || [])[1] || '').trim();
      assert.equal(rNew, rOld, `rating lưu niên ${y} đổi: «${rOld}» → «${rNew}»`);
      assert.equal(nl.includes('★nay'), tailOld.includes('★nay'), `★nay đổi @ năm ${y}`);
      const allowed = new Set([Math.abs(li.find((x) => String(x.year) === y)?.gejuDelta || 0)]);
      const nNew = numsOf(nl), nOld = numsOf(`${y}(${gzOld}:${tailOld})`);
      assert.ok(subIn(nOld, nNew), `mất/đổi số cũ ${JSON.stringify(nOld)} @ năm ${y}: ${nl.slice(0, 70)}`);
      const used = [...nNew];
      for (const n of nOld) { const k = used.indexOf(n); if (k >= 0) used.splice(k, 1); }
      for (const x of used) assert.ok(allowed.has(x), `số thêm lạ ${x} @ năm ${y} (cho phép ${[...allowed]})`);
      checked++;
    }
    // (b) THÁNG NAY: cùng MỘT từ rating; số cũ ⊆ số mới; số thêm chỉ |gejuDelta| tháng này
    //     [THÁNG NAY 2/1/2027] dòng THÁNG NAY phụ thuộc NGÀY (curYear + chuỗi liuyue theo năm dương);
    //     cache HEAD ghim ngày cũ → từ 1/1 tới trước 小寒 hai bên lấy khác chuỗi năm (庚子 vs 壬子) —
    //     NỢ «hai can-chi cùng một dòng» đang được vá (T12). Freeze số/chữ chỉ áp dụng khi hai bên
    //     CÙNG trụ tháng rating; trong cửa sổ lệch trụ → ghim hợp đồng MỘT NGUỒN mới (nhãn = rating).
    const oM = monthLine(bo), nM = monthLine(bn);
    assert.ok(oM && nM, 'mất dòng THÁNG NAY khi freeze');
    const gzNewM = (nM.match(/= ([^\s(]+) \(/) || [])[1] || '';
    const rOldGZ = (oM.match(/rating ([^\s(]+) \(/) || [])[1] || '';
    const rNewGZ = (nM.match(/rating ([^\s(]+) \(/) || [])[1] || '';
    // ghim đúng tháng hiện tại: ganZhi ngay sau «= » trong tiền tố (KHÔNG dò cả dòng —
    //   ghi chú «tháng CÁT: tháng Thìn (壬辰)…» chứa ganZhi tháng KHÁC sẽ làm find nhầm tháng)
    const _mgz = gzNewM || (oM.match(/= ([^\s(]+) \(/) || [])[1] || '';
    const cmF = lms.find((m) => m.ganZhi === _mgz) || null;
    const cgd = Math.abs(cmF?.gejuDelta || 0);
    assert.equal(rNewGZ, gzNewM, `THÁNG NAY hai nguồn trên cùng một dòng (nhãn ${gzNewM} vs rating ${rNewGZ}) — hợp đồng MỘT NGUỒN`);
    if (rOldGZ && rNewGZ && rOldGZ !== rNewGZ) {
      // cửa sổ ranh giới năm: rating đổi trụ là ĐÚNG (vá NỢ) — bỏ freeze chữ/số so cache cũ theo ngày
      console.log(`    … THÁNG NAY cửa sổ ranh giới năm (rating cũ ${rOldGZ} → mới ${rNewGZ}) — ghim hợp đồng một nguồn, bỏ freeze theo cache ngày cũ`);
    } else {
      const rwO = ratingWordsIn(oM), rwN = ratingWordsIn(nM);
      assert.equal(rwO.length, 1, `dòng cũ THÁNG NAY có ${rwO.length} từ rating`);
      assert.equal(rwN.length, 1, `dòng mới THÁNG NAY có ${rwN.length} từ rating (cũ: ${rwO.join(',')})`);
      assert.equal(rwN[0], rwO[0], `rating THÁNG NAY đổi: «${rwO.join(',')}» → «${rwN.join(',')}»`);
      assert.ok(subIn(numsOf(oM), numsOf(nM)), `THÁNG NAY mất/đổi số cũ: ${oM.slice(0, 90)}`);
      const usedM = [...numsOf(nM)];
      for (const n of numsOf(oM)) { const k = usedM.indexOf(n); if (k >= 0) usedM.splice(k, 1); }
      for (const x of usedM) assert.ok(x === cgd, `THÁNG NAY số thêm lạ ${x} (cho phép ${cgd})`);
    }
    // (c) luận cục bộ: dòng «Đại vận CÁT:» / «Đại vận cần THẬN TRỌNG:» — số cũ ⊆ số mới (chữ đổi, tuổi/giữ nguyên)
    const cached = localCache[corpus.findIndex((c) => c.R === R)];
    for (const key of ['Đại vận CÁT:', 'Đại vận cần THẬN TRỌNG:']) {
      const oL = cached.o.find((l) => l.includes(key)) || '';
      const nL = cached.n.find((l) => l.includes(key)) || '';
      if (!oL && !nL) continue;
      assert.ok(oL && nL, `mất dòng «${key}» khi freeze (cũ ${!!oL} / mới ${!!nL})`);
      assert.ok(subIn(numsOf(oL), numsOf(nL)), `«${key}» mất/đổi số cũ ${JSON.stringify(numsOf(oL))} → ${nL.slice(0, 80)}`);
    }
  }
  console.log(`    … freeze so ${checked} dòng lưu niên + THÁNG NAY + luận cục bộ trên ${corpus.length} lá`);
});

// ============================================================================
//  [VÒNG SỬA G4 31/12] T11 — dòng «LUẬN VẬN NĂM HIỆN TẠI» hai khung nói đúng sự thật:
//  điểm vận năm theo phân tích sâu CHƯA gồm tầng 格局; khung 格局 (phụ, chưa cộng vào điểm này).
//  analyzeLiunianDeep KHÔNG cộng tầng geju (liunian-pro.js:384-397, d:0 «thông tin») — bản cũ in
//  rating cạnh ★THUẬN CÁCH/⚠GHÉT CÁCH trái chiều không lời giải (đo kính: 459/1920 lá ≈ 23,9%).
//  CHỈ đổi chữ — FREEZE SỐ (rating + score + delta từng trường phái giữ nguyên).
// ============================================================================
const LV_HEAD = 'LUẬN VẬN NĂM HIỆN TẠI';
const lunvanLine = (brief) => {
  const all = brief.split('\n');
  const i = all.findIndex((l) => l.startsWith(LV_HEAD));
  return i >= 0 ? (all[i + 1] || '') : '';
};
await check('T11 [G4-D] corpus 500 lá: dòng LUẬN VẬN NĂM có tag 格局 (★THUẬN CÁCH/⚠GHÉT CÁCH) phải nói rõ «CHƯA gồm tầng 格局 / chưa cộng vào điểm này» — không còn rating cạnh nhãn trái chiều không lời giải (đỏ: bản cũ thiếu chữ «chưa cộng»)', () => {
  let redOld = 0, bad = 0, ex = '', exOld = '', tot = 0, tagged = 0;
  const numsOf = (s) => (s.match(/\d+/g) || []).map(Number);
  const subIn = (small, big) => { let j = 0; for (const nn of big) { if (j < small.length && small[j] === nn) j++; } return j === small.length; };
  for (const { bn, bo } of corpus) {
    const o = lunvanLine(bo), nn = lunvanLine(bn);
    if (o && /(★THUẬN CÁCH|⚠GHÉT CÁCH)/.test(o) && !o.includes('chưa cộng')) { redOld++; exOld = exOld || o.slice(0, 110); }
    if (!nn) { bad++; ex = ex || 'mất dòng LUẬN VẬN NĂM HIỆN TẠI @ ' + ck(charts[corpus.findIndex((c) => c.bn === bn)] || {}); continue; }
    tot++;
    if (/(★THUẬN CÁCH|⚠GHÉT CÁCH)/.test(nn)) {
      tagged++;
      if (!nn.includes('chưa cộng')) { bad++; ex = ex || 'thiếu «chưa cộng»: ' + nn.slice(0, 110); }
      if (!/CHƯA gồm tầng 格局/.test(nn)) { bad++; ex = ex || 'thiếu «CHƯA gồm tầng 格局»: ' + nn.slice(0, 110); }
      if (!nn.includes('khung 格局 (phụ, chưa cộng vào điểm này)')) { bad++; ex = ex || 'thiếu khung 格局 (phụ, chưa cộng vào điểm này): ' + nn.slice(0, 110); }
    }
    // FREEZE: rating đúng 1 từ + số cũ ⊆ số mới (year + score giữ nguyên; chữ mới KHÔNG thêm số lạ)
    //   [THÁNG NAY 2/1/2027] dòng LUẬN VẬN NĂM in năm curYear (Date-dependent) — cache HEAD ghim năm
    //   cũ → từ 1/1 hai bên lệch năm in ra (2026 vs 2027) — lệch NĂM = cache stale theo ngày, KHÔNG
    //   phải lệch code → bỏ freeze số/rating cho lá đó (giữ nguyên các assert chữ «chưa cộng»).
    const yOldL = (o.match(/Năm (\d{4})/) || [])[1] || '';
    const yNewL = (nn.match(/Năm (\d{4})/) || [])[1] || '';
    const sameYear = !!yOldL && !!yNewL && yOldL === yNewL;
    const rw = ratingWordsIn(nn);
    if (rw.length !== 1) { bad++; ex = ex || 'số từ rating ' + rw.join(',') + ': ' + nn.slice(0, 90); }
    const oRating = ratingWordsIn(o);
    if (oRating.length === 1 && rw.length === 1 && rw[0] !== oRating[0] && sameYear) { bad++; ex = ex || 'rating đổi «' + oRating[0] + '» → «' + rw[0] + '»: ' + nn.slice(0, 90); }
    if (sameYear && !subIn(numsOf(o), numsOf(nn))) { bad++; ex = ex || 'mất/đổi số cũ ' + JSON.stringify(numsOf(o)) + ' → ' + JSON.stringify(numsOf(nn)) + ': ' + nn.slice(0, 90); }
  }
  console.log(`    … bằng chứng đỏ: ${redOld}/${corpus.length} dòng LUẬN VẬN NĂM bản HEAD có tag trái chiều mà thiếu «chưa cộng» — ví dụ: ${JSON.stringify(exOld)}`);
  console.log(`    … dòng mới có tag 格局: ${tagged}/${tot}`);
  assert.ok(redOld > 0, 'corpus không tái hiện được lỗi bản cũ (cần ≥1 dòng HEAD có tag mà thiếu «chưa cộng») — nới corpus');
  assert.ok(tagged > 0, 'corpus không có dòng mới mang tag 格局 để kiểm chữ «chưa cộng»');
  assert.equal(bad, 0, `${bad} dòng LUẬN VẬN NĂM vi phạm — ví dụ: ${ex}`);
});

// ============================================================================
//  [THÁNG NAY 2/1/2027 — nhóm mới T12] cửa sổ ranh giới năm dương lịch (1/1 → 小寒 ~5/1):
//  nhãn «THÁNG NAY (lưu nguyệt)» lấy trụ tháng theo TIẾT KHÍ (EightChar — còn thuộc chuỗi năm
//  trước) trong khi rating «tháng này» lấy chuỗi liuyue theo NĂM DƯƠNG LỊCH hiện hành → CÙNG MỘT
//  dòng in hai can-chi khác nhau (vd 2/1/2027: «= 庚子 (Canh Tý) — rating 壬子 …») và tool
//  analyze_month «tháng này» trả 壬子 — AI tự mâu thuẫn. T12 ghim hợp đồng MỘT NGUỒN: nhãn =
//  rating = dòng lệnh «PHẢI dùng … lưu nguyệt X» = tool = trụ tháng EightChar của «bây giờ»,
//  ở CẢ HAI phía ranh giới. Fake Date 2 mốc: 2027-01-02 10:00 (trước 小寒 — tái hiện NỢ) và
//  2027-01-20 (sau 小寒 — hồi quy không phá cửa sổ thường).
// ============================================================================
const withFakeDate = async (iso, fn) => {
  const Real = Date;
  const FAKE = new Real(iso);
  class FakeDate extends Real {
    constructor(...a) { if (a.length === 0) super(FAKE.getTime()); else super(...a); }
    static now() { return FAKE.getTime(); }
  }
  globalThis.Date = FakeDate;
  try { return await fn(); } finally { globalThis.Date = Real; }
};
const labelGzOf = (line) => (line.match(/= ([^\s(]+) \(/) || [])[1] || '';
const ratingGzOf = (line) => (line.match(/rating ([^\s(]+) \(/) || [])[1] || '';
await check('T12 [THÁNG NAY một nguồn] fake Date 2027-01-02 (trước 小寒) + 2027-01-20 (sau), ≥100 lá/mốc: nhãn «THÁNG NAY», rating cùng dòng, dòng lệnh «PHẢI dùng … lưu nguyệt X» và tool analyze_month «tháng này» — CẢ BỐN cùng MỘT can-chi, khớp trụ tháng EightChar của bây giờ', async () => {
  const { execTool } = await import('../src/engine/ai.js');
  const { Solar: SS12 } = await import('lunar-javascript');
  for (const iso of ['2027-01-02T10:00:00', '2027-01-20T10:00:00']) {
    let checked = 0;
    let expGZ = '';
    await withFakeDate(iso, () => {
      const fakeNow = new Date();
      const _s1 = SS12.fromYmdHms(fakeNow.getFullYear(), fakeNow.getMonth() + 1, fakeNow.getDate(), 12, 0, 0).getLunar().getEightChar();
      expGZ = _s1.getMonthGan() + _s1.getMonthZhi();
      for (const c of charts.slice(0, 120)) {
        const R = analyze(c.y, c.m, c.d, c.h, c.mi, c.g, 2026);
        const brief = newBrief(R);
        const mLine = brief.split('\n').find((l) => l.includes('THÁNG NAY (lưu nguyệt)')) || '';
        assert.ok(mLine, `${iso}: mất dòng THÁNG NAY`);
        assert.equal(labelGzOf(mLine), expGZ, `${iso}: nhãn THÁNG NAY = ${labelGzOf(mLine)} ≠ trụ tháng EightChar ${expGZ}`);
        assert.equal(ratingGzOf(mLine), expGZ, `${iso}: rating cùng dòng = ${ratingGzOf(mLine)} ≠ nhãn ${expGZ} — hai nguồn (dòng: ${mLine.slice(0, 110)})`);
        const cmdGZ = (brief.match(/PHẢI dùng \d{4} và lưu nguyệt ([^\s(]+)/) || [])[1] || '';
        assert.equal(cmdGZ, expGZ, `${iso}: dòng lệnh PHẢI dùng lưu nguyệt ${cmdGZ} ≠ ${expGZ}`);
        const am = execTool('analyze_month', {}, R);
        assert.equal(am.ganZhi, expGZ, `${iso}: analyze_month «tháng này» trả ${am.ganZhi} ≠ ${expGZ}`);
        checked++;
      }
    });
    assert.ok(checked >= 100, `${iso}: chỉ kiểm ${checked} lá (<100)`);
    console.log(`    … ${iso}: ${checked} lá — «THÁNG NAY» một nguồn ${expGZ} ✓`);
  }
});

// ============================================================================
//  [nhãn tháng trước 小寒 2/1/2027 — nhóm T13] ĐÚNG NGÀY TIẾT hai nguồn lệch một bậc:
//  liuyueMonthFor lấy idx từ Lunar.getMonthZhi() CẤP NGÀY (lật cả ngày tiết) trong khi nhãn
//  curMonthGZ lấy EightChar.getMonthZhi() CẤP GIỜ-TIẾT (lật đúng giây tiết) → vd 5/1/2027
//  (小寒 22:09): Lunar ngày 5/1 đã là 丑/辛丑 trong khi EightChar 12:00 còn 庚子 → cùng một
//  dòng in «THÁNG NAY = 庚子 — rating 辛丑» và tool «tháng này» trả 辛丑. T13 ghim hợp đồng
//  MỘT NGUỒN tại ranh giới tiết: idx phải lấy từ getEightChar().getMonthZhi() — CÙNG nguồn +
//  CÙNG quy ước 12:00 với nhãn (ai.js nowSolar ghim 12:00). 6 mốc × ≥60 lá: 2027-01-05 12:00
//  (trước 小寒) + 23:00, 2027-07-07 12:00 (trước 小暑 15:37) + 23:30, 2026-11-07 12:00
//  (trước 立冬) + 23:00 — nhãn = rating = dòng lệnh = analyze_month = trụ EightChar(12:00).
// ============================================================================
await check('T13 [ngày tiết một nguồn] fake Date 6 mốc trưa/đêm của 3 ngày tiết (小寒 5/1/2027, 小暑 7/7/2027, 立冬 7/11/2026) × ≥60 lá: nhãn THÁNG NAY = rating = dòng lệnh = analyze_month = trụ tháng EightChar(12:00) của chính mốc — hết lệch một bậc đúng ngày tiết', async () => {
  const { execTool } = await import('../src/engine/ai.js');
  const { Solar: SS13 } = await import('lunar-javascript');
  // ghim ranh giới GIỜ-TIẾT của EightChar (sự thật thư viện, không phụ thuộc vá):
  const ecAt = (y, m, d, h) => { const e = SS13.fromYmdHms(y, m, d, h, 0, 0).getLunar().getEightChar(); return e.getMonthGan() + e.getMonthZhi(); };
  assert.equal(ecAt(2027, 1, 5, 12), '庚子', 'EightChar 12:00 trước 小寒 22:09 phải còn 庚子');
  assert.equal(ecAt(2027, 1, 5, 23), '辛丑', 'EightChar cấp giờ-tiết phải lật đúng giây tiết — 23:00 sau 小寒 22:09 = 辛丑');
  for (const iso of ['2027-01-05T12:00:00', '2027-01-05T23:00:00', '2027-07-07T12:00:00', '2027-07-07T23:30:00', '2026-11-07T12:00:00', '2026-11-07T23:00:00']) {
    let checked = 0;
    let expGZ = '';
    await withFakeDate(iso, () => {
      const fakeNow = new Date();
      // trụ tháng engine của chính mốc — cùng quy ước với nhãn (12:00 của ngày fake)
      const _s13 = SS13.fromYmdHms(fakeNow.getFullYear(), fakeNow.getMonth() + 1, fakeNow.getDate(), 12, 0, 0).getLunar().getEightChar();
      expGZ = _s13.getMonthGan() + _s13.getMonthZhi();
      for (const c of charts.slice(0, 60)) {
        const R = analyze(c.y, c.m, c.d, c.h, c.mi, c.g, 2026);
        const brief = newBrief(R);
        const mLine = brief.split('\n').find((l) => l.includes('THÁNG NAY (lưu nguyệt)')) || '';
        assert.ok(mLine, `${iso}: mất dòng THÁNG NAY`);
        assert.equal(labelGzOf(mLine), expGZ, `${iso}: nhãn THÁNG NAY = ${labelGzOf(mLine)} ≠ trụ tháng EightChar ${expGZ}`);
        assert.equal(ratingGzOf(mLine), expGZ, `${iso}: rating cùng dòng = ${ratingGzOf(mLine)} ≠ nhãn ${expGZ} — ngày tiết hai nguồn (dòng: ${mLine.slice(0, 110)})`);
        const cmdGZ = (brief.match(/PHẢI dùng \d{4} và lưu nguyệt ([^\s(]+)/) || [])[1] || '';
        assert.equal(cmdGZ, expGZ, `${iso}: dòng lệnh PHẢI dùng lưu nguyệt ${cmdGZ} ≠ ${expGZ}`);
        const am = execTool('analyze_month', {}, R);
        assert.equal(am.ganZhi, expGZ, `${iso}: analyze_month «tháng này» trả ${am.ganZhi} ≠ ${expGZ}`);
        checked++;
      }
    });
    assert.ok(checked >= 60, `${iso}: chỉ kiểm ${checked} lá (<60)`);
    console.log(`    … ${iso}: ${checked} lá — một nguồn ${expGZ} ✓`);
  }
});

console.log(fails.length ? `\n${fails.length} test TRƯỢT:` : '');
for (const f of fails) console.log('  - ' + f);
console.log(fails.length ? `\n${pass} test đạt, ${fails.length} trượt` : `\n${pass} test đạt`);
process.exit(fails.length ? 1 : 0);
