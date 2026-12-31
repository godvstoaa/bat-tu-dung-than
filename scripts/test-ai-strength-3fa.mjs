// ============================================================================
//  scripts/test-ai-strength-3fa.mjs — WP1 kiểm thử HOÀ GIẢI verdict 3 pháp ↔ tổng hợp
//  Lỗi: strength3Fa (3 pháp cổ) và analyzeStrength (tổng hợp, quyết Dụng Thần) từng
//  mâu thuẫn hướng verdict trên ~1750/5712 lá → brief AI (ai.js:404-405) in hai dòng
//  kề nhau trái chiều, UI (main.js renderStrength3Fa) in summary thô cho người chơi.
//  Fix: strength3Fa hoà giải CHỮ theo verdict cha R.strength (không đổi phép đo nào).
//  Test qua điểm vào thật analyze() (selftest.mjs:5) + buildChartBrief thật của ai.js.
//  Chạy: node scripts/test-ai-strength-3fa.mjs   (exit 0 = pass)
//  Nội dung:
//    T1 lá 20/11/2007 11:45 nữ (nhóm 992 — mâu thuẫn trần): brief MỘT hướng verdict,
//       dòng 3-fa không còn kết luận «Thân nhược.», reconciled=true, phép đo y nguyên.
//    T2 lá 18/2/1990 12:00 nam (nhóm 230 — strong=false && count>=2): verdict «Thân
//       nhược» khớp cha + câu hoà giải ngược, reconciled=true.
//    T3 lá đồng hướng (strong=true && count>=2 + strong=false && count<=1): chữ Y
//       NGUYÊN baseline (ghi cứng từ chạy HEAD), reconciled=false.
//    T3b lá nhóm 528 («mạnh do Ấn», yinRoot>=1.5): note giữ nguyên TỪNG CHỮ, verdict
//       đi trước theo hướng cha, reconciled=true.
//    T4 FREEZE PHÉP ĐO: corpus phân tầng (1990 × tháng[2,5,8,11] × ngày × 12 giờ × 2
//       giới) chạy 2 lần — bản gốc (git show HEAD, xuất file tạm NGOÀI repo) và bản
//       mới — snapshot {deLenh,deDia,deShi,root,biCount,yinRoot,count,note,strong,
//       yong.primary} từng lá → 0 khác biệt; đếm + in số lá reconciled=true.
//    T5 thời gian: corpus bản mới không chậm hơn bản gốc quá 20% (+sàn noise 250ms).
// ============================================================================
import { analyze } from '../src/engine/chart.js';
import { strength3Fa } from '../src/engine/strength-3fa.js';
import { execFileSync } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';

const WT = path.dirname(path.dirname(fileURLToPath(import.meta.url))); // gốc worktree
const TMP = 'C:/Users/User/.zcode/tmp-aierr/wp1';
const REF = 2026;

let FAILS = 0, PASSES = 0;
const assert = (cond, msg) => { if (!cond) { FAILS++; console.log('  ❌ FAIL:', msg); } else { PASSES++; console.log('  ✓', msg); } };
const section = (t) => console.log('\n################## ' + t + ' ##################');

// ---- nạp ai.js (builder khác đang sửa dở thì chờ 60s, tối đa 3 lần) ----------
async function loadBriefBuilder() {
  for (let i = 1; i <= 3; i++) {
    try { return (await import('../src/engine/ai.js')).buildChartBrief; }
    catch (e) {
      console.log(`  (import ai.js thất bại lần ${i}/3 — có thể builder khác đang sửa dở: ${e.message})`);
      if (i < 3) await new Promise((r) => setTimeout(r, 60000));
    }
  }
  return null;
}

// ---- nạp BẢN GỐC strength-3fa.js từ git HEAD vào file tạm NGOÀI repo ---------
// (import './constants.js'/'./tonggen.js' được viết lại thành URL tuyệt đối trỏ vào
//  src/engine/ của worktree — chỉ sửa BẢN SAO, không đụng file trong repo)
async function loadOriginal3Fa() {
  const head = execFileSync('git', ['-C', WT, 'show', 'HEAD:src/engine/strength-3fa.js'], { encoding: 'utf8' });
  const engineUrl = pathToFileURL(path.join(WT, 'src', 'engine') + path.sep).href;
  const patched = head.replace(/from '\.\//g, `from '${engineUrl}`);
  mkdirSync(TMP, { recursive: true });
  const tmpFile = path.join(TMP, 'orig-strength-3fa.mjs');
  writeFileSync(tmpFile, patched);
  return await import(pathToFileURL(tmpFile).href);
}

// ============================ T1 — nhóm 992 ==================================
section('T1. Lá 20/11/2007 11:45 nữ — nhóm mâu thuẫn trần (strong=true, count=0)');
const R1 = analyze(2007, 11, 20, 11, 45, 'nữ', REF);
const s1 = strength3Fa(R1);
const oldSum1 = 'Nhật Chủ Thổ: Thân nhược. không đạt pháp nào trong 3 pháp. (得令=✗, 得地=✗, 得势=✗).';
assert(R1.strength.strong === true && R1.strength.effRatio === 0.567 && R1.yong.primary === '金', 'T1 [freeze cha] strong=true, effRatio=0.567, Dụng Kim (không đổi)');
assert(s1.deLenh === false && s1.deDia === false && s1.deShi === false && s1.count === 0, 'T1 [freeze đo] deLenh✗ deDia✗ deShi✗ count=0');
assert(s1.root === 0.63 && s1.yinRoot === 1.47 && s1.biCount === 1, 'T1 [freeze đo] root=0.63, yinRoot=1.47, biCount=1');
assert(s1.note === '', 'T1 [freeze note] note rỗng y như baseline (yinRoot 1.47 < 1.5)');
assert(s1.reconciled === true, 'T1 reconciled=true (verdict 3-fa được hoà giải theo cha)');
assert(/^Nhật Chủ Thổ: Thân vượng/.test(s1.summary), 'T1 summary MỞ ĐẦU «Thân vượng» khớp cha (cũ: ' + oldSum1 + ')');
assert(!/Thân nhược/i.test(s1.summary), 'T1 summary KHÔNG còn «Thân nhược.» làm kết luận');
assert(/chẩn đoán 0\/3 pháp/.test(s1.summary) && /得令=✗/.test(s1.summary), 'T1 giữ chẩn đoán «0/3 pháp» + cờ 得令/得地/得势 như dữ kiện phụ');
{
  // [F1] câu «chủ yếu từ Ấn» chỉ được dùng khi Ấn THỰC SỰ thống trị: score[Ấn] > score[DM]
  // (bảng điểm R.wx.score — cùng nguồn analyzeStrength dùng). T1: Thổ 2.63 > Hỏa 2.47 →
  // Ấn KHÔNG thống trị → phải rơi câu tổng quát trung thực, KHÔNG được bịa «chủ yếu từ Ấn».
  const anScore = R1.wx && R1.wx.score ? R1.wx.score[s1.yinWx] : undefined;
  const dmScore = R1.wx && R1.wx.score ? R1.wx.score[s1.dmWx] : undefined;
  assert(typeof anScore === 'number' && typeof dmScore === 'number' && anScore <= dmScore,
    `T1 [dữ kiện] score Ấn(火)=${anScore} ≤ score DM(土)=${dmScore} → Ấn không thống trị`);
  assert(!/chủ yếu từ Ấn/.test(s1.summary), 'T1 KHÔNG bịa «chủ yếu từ Ấn» khi Ấn không thống trị [F1]');
  assert(/căn nhánh\/trung khí/.test(s1.summary), 'T1 rơi câu tổng quát trung thực (căn nhánh/trung khí + phép tổng hợp)');
}
{
  // [F1 — tái hiện kính soát] lá 19/1/1993 07:00 nam: Kim 2.78 > Thổ(Ấn) 1.75 → sức mạnh
  // chủ yếu từ nhóm Kim, KHÔNG phải Ấn → cấm câu «chủ yếu từ Ấn (Thổ)… (yinRoot 1.48)».
  const R1b = analyze(1993, 1, 19, 7, 0, 'nam', REF);
  const s1b = strength3Fa(R1b);
  assert(R1b.wx.score[s1b.dmWx] > R1b.wx.score[s1b.yinWx], 'F1 [dữ kiện] 1993-1-19: score DM(金) > score Ấn(土) — Ấn không thống trị');
  assert(!/chủ yếu từ Ấn/.test(s1b.summary), 'F1 lá 19/1/1993 07:00 nam: summary KHÔNG chứa «chủ yếu từ Ấn»');
  assert(s1b.reconciled === true && s1b.count <= 1, 'F1 lá 19/1/1993 vẫn là nhánh hoà giải (1) — chỉ đổi CÂU giải thích');
}
assert(R1.chart.pillars.year.gan + R1.chart.pillars.year.zhi === '丁亥' && R1.chart.pillars.day.gan + R1.chart.pillars.day.zhi === '戊午', 'T1 đúng lá 丁亥…戊午 戊午');
{
  const buildChartBrief = await loadBriefBuilder();
  if (!buildChartBrief) {
    assert(false, 'T1 brief: không nạp được ai.js sau 3 lần chờ — không kiểm được brief');
  } else {
    let brief = '';
    try { brief = buildChartBrief(R1); } catch (e) { assert(false, 'T1 brief crash: ' + e.message); }
    if (brief) {
      const vuong = brief.split('\n').find((l) => l.startsWith('VƯỢNG SUY'));
      const why = brief.split('\n').find((l) => l.includes('WHY VƯỢNG SUY'));
      assert(vuong && /Thân vượng/.test(vuong), 'T1 brief dòng VƯỢNG SUY nói «Thân vượng»');
      assert(why && /Thân vượng/.test(why) && !/Thân nhược/i.test(why), 'T1 brief dòng 3-fa (WHY) cùng hướng «Thân vượng», hết «Thân nhược.»');
      assert((brief.match(/Thân nhược/g) || []).length === 0, 'T1 cả brief chỉ MỘT hướng verdict (0 lần «Thân nhược», baseline: 1)');
    }
  }
}
{
  const s1b = strength3Fa(R1);
  assert(s1b.summary === s1.summary && s1b.reconciled === s1.reconciled, 'T1 deterministic (2 lần gọi cùng kết quả)');
}

// ============================ T2 — nhóm 230 ==================================
section('T2. Lá 18/2/1990 12:00 nam — nhóm ngược (strong=false, count=2)');
const R2 = analyze(1990, 2, 18, 12, 0, 'nam', REF);
const s2 = strength3Fa(R2);
assert(R2.strength.strong === false && /Thân nhược/.test(R2.strength.level), 'T2 [freeze cha] strong=false, level «Thân nhược»');
assert(s2.count === 2 && s2.deLenh === true && s2.deDia === true && s2.deShi === false, 'T2 [freeze đo] 2/3 pháp (đắc lệnh + đắc địa), deShi✗');
assert(s2.root === 1.74 && s2.biCount === 0 && s2.yinRoot === 0, 'T2 [freeze đo] root=1.74, biCount=0, yinRoot=0');
assert(s2.reconciled === true, 'T2 reconciled=true (nhánh đối xứng nhược)');
assert(/^Nhật Chủ Mộc: Thân nhược/.test(s2.summary), 'T2 summary MỞ ĐẦU «Thân nhược» khớp cha');
assert(!/Thân mạnh/.test(s2.summary), 'T2 summary KHÔNG còn kết luận «Thân mạnh (chính thống)»');
assert(/2\/3/.test(s2.summary) && /得令=✓/.test(s2.summary), 'T2 giữ chẩn đoán «2/3 pháp đọc mạnh» như dữ kiện phụ');
assert(/tổng hợp/.test(s2.summary) && /nhược/.test(s2.summary), 'T2 có câu hoà giải ngược: phép tổng hợp chấm nhược');
{
  // [F2] mệnh đề Dụng Thần theo SỰ THẬT của R.yong: lá T2 có Dụng=水 ∈ nhóm trợ thân {木(DM), 水(Ấn)}
  // → «hướng trợ thân»; lá 30/1/1993 09:00 nam có Dụng=火 (override Điều Hậu — chart.js:612-613)
  // → «bị … đè», cấm «vẫn theo hướng thân nhược».
  const troThan = [s2.dmWx, s2.yinWx];
  assert(troThan.includes(R2.yong.primary), 'T2 [dữ kiện] Dụng(' + R2.yong.primary + ') ∈ nhóm trợ thân {DM,Ấn}');
  assert(/hướng trợ thân/.test(s2.summary), 'T2 nhánh (2) Dụng trợ thân → mệnh đề «hướng trợ thân» [F2]');
  assert(!/vẫn theo hướng thân nhược/.test(s2.summary), 'T2 không còn mệnh đề cứng «vẫn theo hướng thân nhược» sai lệch [F2]');

  const R2b = analyze(1993, 1, 30, 9, 0, 'nam', REF);
  const s2b = strength3Fa(R2b);
  assert(R2b.strength.strong === false && s2b.count >= 2, 'F2 [dữ kiện] 1993-1-30 09:00 thuộc nhánh (2): strong=false && count>=2');
  assert(R2b.yong.primary === '火' && !(R2b.chart.dayMaster.wx === '火' || s2b.yinWx === '火'), 'F2 [dữ kiện] Dụng=火 ngoài nhóm trợ thân (DM=金, Ấn=土) — override Điều Hậu');
  assert(/bị Điều Hậu \/ cách cục đặc biệt đè/.test(s2b.summary), 'F2 lá 30/1/1993: summary chứa mệnh đề «bị Điều Hậu / cách cục đặc biệt đè»');
  assert(!/vẫn theo hướng thân nhược/.test(s2b.summary), 'F2 lá 30/1/1993: KHÔNG chứa «vẫn theo hướng thân nhược»');
  assert(!/Dụng Thần theo Phù Ức hướng trợ thân/.test(s2b.summary), 'F2 lá 30/1/1993: KHÔNG nói «hướng trợ thân» (sai sự thật)');
}

// ==================== T3 — lá đồng hướng, chữ y nguyên =======================
section('T3. Lá đồng hướng — verdict/summary GIỮ NGUYÊN so với BẢN GỐC (git HEAD), reconciled=false');
{
  // [F4] so trực tiếp với module gốc (không so chuỗi ghi cứng tự gõ — chống «cả hai cùng sai»)
  const orig = await loadOriginal3Fa();
  const khop = (tag, y, m, d, h, g) => {
    const R = analyze(y, m, d, h, 0, g, REF);
    const sn = strength3Fa(R), so = orig.strength3Fa(R);
    assert(sn.summary === so.summary && sn.verdict === so.verdict, `${tag} verdict+summary Y NGUYÊN bản gốc (${y}-${m}-${d} ${h}h ${g})`);
    assert(sn.reconciled === false, `${tag} reconciled=false`);
    return R;
  };
  khop('T3a (đồng hướng mạnh)', 1990, 2, 2, 0, 'nam');
  khop('T3b (đồng hướng nhược)', 1990, 2, 1, 0, 'nam');

  // [F4] quét mẫu ≥200 lá đồng hướng — CỠ đối chiếu orig ↔ mới, sai 1 lá là fail
  let aligned = 0, mism = 0;
  for (const g of ['nam', 'nữ']) {
    for (const m of [2, 5, 8, 11]) {
      for (let d = 1; d <= 10 && aligned < 300; d++) {
        for (let h = 0; h <= 11; h++) {
          let R; try { R = analyze(1990, m, d, h, 0, g, REF); } catch { continue; }
          const so = orig.strength3Fa(R), sn = strength3Fa(R);
          const isAligned = (R.strength.strong === true && so.count >= 2) || (R.strength.strong === false && so.count <= 1);
          if (!isAligned) continue;
          aligned++;
          if (sn.summary !== so.summary || sn.verdict !== so.verdict || sn.note !== so.note || sn.driver !== so.driver) mism++;
        }
      }
      if (aligned >= 300) break;
    }
  }
  assert(aligned >= 200, `T3 quét ${aligned} lá đồng hướng (cần ≥200)`);
  assert(mism === 0, `T3 ${aligned} lá đồng hướng: 0 lá lệch verdict/summary/note/driver so với bản gốc`);
}

// ==================== T3d — [F3] R.strength thiếu trường strong =====================
section('T3d. R.strength = {} (không có strong) → rơi nhánh (3), verdict/summary Y HỆT bản gốc');
{
  const orig = await loadOriginal3Fa();
  const Rbase = analyze(1990, 2, 18, 12, 0, 'nam', REF); // lá có count=2 — trước fix `!!undefined`=false sai rơi nhánh (2)
  const R3e = Object.assign({}, Rbase, { strength: {} }); // bản sao nông — strength3Fa chỉ đọc
  const sn = strength3Fa(R3e), so = orig.strength3Fa(R3e);
  assert(sn.verdict === so.verdict && sn.summary === so.summary, 'F3 R.strength={} → verdict/summary y hệt bản gốc (strict === true/false)');
  assert(sn.reconciled === false, 'F3 R.strength={} → reconciled=false');
}

// ==================== T3c — nhóm 528 «mạnh do Ấn» ============================
section('T3c. Lá nhóm «mạnh do Ấn» (strong=true, count<=1, yinRoot>=1.5) — note giữ TỪNG CHỮ');
{
  const R528 = analyze(1990, 2, 4, 1, 0, 'nam', REF);
  const s528 = strength3Fa(R528);
  assert(R528.strength.strong === true && s528.count <= 1 && s528.yinRoot >= 1.5, 'T3c đúng nhóm: strong, count<=1, yinRoot>=1.5 (thực tế ' + s528.count + '/' + s528.yinRoot + ')');
  assert(s528.reconciled === true, 'T3c reconciled=true (528 lá cũ nằm trong hoà giải)');
  assert(s528.note === ' → «mạnh do Ấn» (căn 1.7): mạnh nhưng dễ thụ động/phụ thuộc/ít quyết đoán, cần khắc phục bằng Dụng (Tài/Thực) thúc đẩy hành động.',
    'T3c note GIỮ NGUYÊN TỪNG CHỮ (selftest #47/#49 phụ thuộc)');
  assert(/^Nhật Chủ Kim: Thân vượng/.test(s528.summary), 'T3c verdict đi TRƯỚC theo hướng cha «Thân vượng»');
  assert(s528.summary.includes(s528.note), 'T3c summary vẫn chứa nguyên note «mạnh do Ấn»');
  assert(!/Thân NHƯỢC/.test(s528.summary), 'T3c hết kiểu verdict cũ «Thân NHƯỢC (theo 3 pháp) nhưng…»');
}

// ==================== T4 — FREEZE PHÉP ĐO trên corpus ========================
section('T4. FREEZE corpus phân tầng: bản gốc (git HEAD) ↔ bản mới — 0 khác biệt phép đo');
{
  const orig = await loadOriginal3Fa();
  const MONTHS = [2, 5, 8, 11];
  // phân tầng: tháng [2,5,8,11] × ngày × giờ 0..11 × 2 giới — chọn 15 hoặc 30 ngày/lá theo tốc độ đo thực tế
  const t0 = Date.now();
  for (let i = 0; i < 48; i++) analyze(1990, 2, (i % 15) + 1, i % 12, 0, i % 2 ? 'nam' : 'nữ', REF);
  const perLá = (Date.now() - t0) / 48;
  const DAYS = perLá * 5760 < 55000 ? 30 : 15; // 2880 lá/lượt (2 lượt = 5760 lá phân tích) — giữ tổng < ~60 s
  console.log(`  (đo nhanh ~${(perLá * 1000).toFixed(0)}ms/1000 lá → corpus ${DAYS} ngày/tháng × 4 tháng × 12 giờ × 2 giới = ${DAYS * 4 * 12 * 2} lá × 2 lượt)`);

  const runPass = (mod, tag) => {
    const snap = new Map();
    let n = 0, rec = 0, skipped = 0, tS3 = 0; // tS3: đồng hồ RIÊNG cho strength3Fa (tách khỏi analyze/GC)
    let recVuong = 0, anSent = 0, recNhuoc = 0, biDe = 0; // [F5] thống kê câu giải thích theo nhánh
    const t = Date.now();
    for (const gender of ['nam', 'nữ']) {
      for (const m of MONTHS) {
        for (let d = 1; d <= DAYS; d++) {
          for (let h = 0; h <= 11; h++) {
            let R;
            try { R = analyze(1990, m, d, h, 0, gender, REF); } catch (e) { skipped++; continue; } // ngày không tồn tại (vd 29-30/2) — bỏ qua, không phải lá
            const t0 = performance.now();
            const s = mod.strength3Fa(R);
            tS3 += performance.now() - t0;
            snap.set(`${gender}|${m}|${d}|${h}`, JSON.stringify([s.deLenh, s.deDia, s.deShi, s.root, s.biCount, s.yinRoot, s.count, s.note, R.strength.strong, R.strength.effRatio, R.yong.primary]));
            if (s.reconciled === true) {
              rec++;
              if (R.strength.strong) { recVuong++; if (/chủ yếu từ Ấn/.test(s.summary)) anSent++; }
              else { recNhuoc++; if (/bị Điều Hậu/.test(s.summary)) biDe++; }
            }
            n++;
          }
        }
      }
    }
    const ms = Date.now() - t;
    console.log(`  lượt ${tag}: ${n} lá (bỏ ${skipped} ngày vô hiệu), tổng ${ms}ms, riêng strength3Fa ${tS3.toFixed(0)}ms, reconciled=true: ${rec} lá (${(100 * rec / n).toFixed(1)}%)`);
    return { snap, ms, tS3, n, rec, recVuong, anSent, recNhuoc, biDe };
  };

  const A = runPass(orig, 'GỐC (HEAD)');
  const B = runPass({ strength3Fa }, 'MỚI');

  let diff = 0, firstDiffs = [];
  for (const [k, v] of A.snap) {
    if (B.snap.get(k) !== v) {
      diff++;
      if (firstDiffs.length < 5) firstDiffs.push(`${k}: gốc=${v} mới=${B.snap.get(k)}`);
    }
  }
  assert(A.snap.size === B.snap.size && A.snap.size === A.n, 'T4 corpus đủ lá cả 2 lượt (' + A.n + ')');
  assert(diff === 0, 'T4 FREEZE: 0 khác biệt {deLenh,deDia,deShi,root,biCount,yinRoot,count,note,strong,effRatio,yong} trên ' + A.n + ' lá' + (firstDiffs.length ? ' — vd: ' + firstDiffs.join(' | ') : ''));
  assert(B.rec > 0, 'T4 bản mới có hoà giải: ' + B.rec + ' lá reconciled=true (corpus mẫu ' + A.n + ' lá)');
  console.log(`  → số lá đổi summary (nhóm hoà giải) trong corpus mẫu: ${B.rec}/${A.n} lá`);
  // [F5] thống kê câu giải thích sau sửa — in số ĐO THẬT, không ghi theo hằng số
  console.log(`  → nhánh (1) vượng: ${B.recVuong} lá, nhận câu «chủ yếu từ Ấn»: ${B.anSent} (${(100 * B.anSent / B.recVuong).toFixed(1)}%) — chỉ khi score[Ấn] > score[DM]`);
  console.log(`  → nhánh (2) nhược: ${B.recNhuoc} lá, mệnh đề «bị Điều Hậu / cách cục đè»: ${B.biDe} (${(100 * B.biDe / B.recNhuoc).toFixed(1)}%), «hướng trợ thân»: ${B.recNhuoc - B.biDe}`);

  // ---- T5 gộp vào đây: thời gian chạy thật 2 lượt vừa đo --------------------
  section('T5. Thời gian: strength3Fa bản mới không chậm hơn bản gốc quá 20% (+sàn noise)');
  console.log(`  strength3Fa: gốc ${A.tS3.toFixed(0)}ms — mới ${B.tS3.toFixed(0)}ms — chênh ${((B.tS3 - A.tS3) / A.tS3 * 100).toFixed(1)}% (tổng lượt: gốc ${A.ms}ms, mới ${B.ms}ms)`);
  assert(B.tS3 - A.tS3 <= A.tS3 * 0.2 + 100, 'T5 hiệu năng đạt (mới ≤ gốc +20% + 100ms noise)');
}

// ============================ TỔNG KẾT =======================================
console.log(`\n============================== KẾT QUẢ: ${PASSES} ✓ / ${FAILS} ❌ =============================`);
process.exit(FAILS ? 1 : 0);
