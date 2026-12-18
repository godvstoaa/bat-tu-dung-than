// ============================================================================
//  char-arm-swap.mjs — ĐỔI FILE THẬT của đợt «TỈ LỆ TAY» (27/11) giữa public/models ↔ bản ứng viên có IK, CÓ bản lưu và quay về.
//  Chỉ đụng các file `public/models/<rig>.*.glb` của đúng các rig cho trong --rig. KHÔNG bao giờ ghi vào
//  `output/flora-char-2026-11-25/backup/<rig>/` (bản gốc vòng 1 của pipeline sửa lưới).
//    node scripts/char-arm-swap.mjs status [--rig a,b]                 so md5: public/models ↔ ứng viên ↔ bản lưu (không ghi gì)
//    node scripts/char-arm-swap.mjs apply   --rig npc_nu,hero_f         lưu file hiện tại → backup-arms/<rig>/ rồi chép ứng viên vào
//    node scripts/char-arm-swap.mjs rollback --rig npc_nu               chép ngược từ backup-arms/<rig>/ (khôi phục đúng byte trước khi đổi)
//  Ứng viên = output/flora-char-2026-11-25/charfix/arms/<rig>/candid-ik/ (bộ file đầy đủ do scripts/char-arms.mjs + char-arm-ik.mjs xuất).
//  Mỗi lần apply / rollback ghi thêm một dòng vào charfix/arms/swapped.md (thời gian, rig, md5 trước → sau).
//  An toàn: apply từ chối khi đã có backup-arms/<rig>/ (đã apply rồi) trừ khi --force; rollback từ chối khi chưa có bản lưu;
//  mọi lần chép xong đều kiểm lại md5; file ứng viên thiếu (bộ không đầy đủ so với public) → từ chối trước khi ghi gì.
// ============================================================================
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PUB = path.join(ROOT, 'public/models');
const ARMS = path.join(ROOT, 'output/flora-char-2026-11-25/charfix/arms');
const BK = path.join(ROOT, 'output/flora-char-2026-11-25/backup-arms');
const LOG = path.join(ARMS, 'swapped.md');
const KNOWN = ['npc_nu', 'npc_villager', 'npc_ba', 'hero_f'];
const args = process.argv.slice(2);
const cmd = args[0];
const flag = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const rigs = (flag('--rig', '') || KNOWN.join(',')).split(',').map((s) => s.trim()).filter(Boolean);
if (!['status', 'apply', 'rollback'].includes(cmd)) { console.error('lệnh phải là status | apply | rollback'); process.exit(2); }
for (const r of rigs) if (!KNOWN.includes(r)) { console.error(`rig lạ «${r}» — chỉ cho: ${KNOWN.join(', ')}`); process.exit(2); }

const md5 = (f) => crypto.createHash('md5').update(fs.readFileSync(f)).digest('hex');
const pubFiles = (rig) => fs.readdirSync(PUB).filter((n) => n.startsWith(rig + '.') && n.endsWith('.glb')).sort();
const candFiles = (rig) => { const d = path.join(ARMS, rig, 'candid-ik'); return fs.existsSync(d) ? fs.readdirSync(d).filter((n) => n.endsWith('.glb')).sort() : []; };
const stamp = () => new Date().toISOString().replace('T', ' ').slice(0, 19) + ' UTC';
const log = (line) => { fs.appendFileSync(LOG, `\n- ${stamp()} ${line}\n`); };

if (cmd === 'status') {
  for (const rig of rigs) {
    const pf = pubFiles(rig), cf = candFiles(rig), bkd = path.join(BK, rig);
    console.log(`\n${rig}: public ${pf.length} file · ứng viên ${cf.length} file · bản lưu: ${fs.existsSync(bkd) ? 'CÓ (đã apply)' : 'chưa'}`);
    for (const n of pf) {
      const pm = md5(path.join(PUB, n));
      const cm = cf.includes(n) ? md5(path.join(ARMS, rig, 'candid-ik', n)) : null;
      const bm = fs.existsSync(path.join(bkd, n)) ? md5(path.join(bkd, n)) : null;
      const hasBk = fs.existsSync(bkd);
      const state = !cm ? 'KHÔNG có trong ứng viên (giữ nguyên)' : cm === pm ? (hasBk && bm !== pm ? '= ỨNG VIÊN (đã đổi)' : 'giống ứng viên (file không đổi trong đợt này)') : bm && bm === pm ? '= BẢN LƯU (chưa đổi / đã quay về)' : hasBk ? 'KHÁC cả ứng viên lẫn bản lưu — KIỂM TAY' : '= GỐC, khác ứng viên (chưa đổi)';
      console.log(`  ${n.padEnd(26)} ${pm.slice(0, 12)}  ${state}`);
    }
    const missing = pf.filter((n) => !cf.includes(n));
    if (missing.length) console.log(`  ⚠ ứng viên THIẾU: ${missing.join(', ')}`);
  }
  process.exit(0);
}

let bad = 0;
for (const rig of rigs) {
  const bkd = path.join(BK, rig);
  if (cmd === 'apply') {
    const pf = pubFiles(rig), cf = candFiles(rig);
    const missing = pf.filter((n) => !cf.includes(n));
    if (!cf.length || missing.length) { console.log(`❌ ${rig}: từ chối — ứng viên thiếu (${missing.join(', ') || 'thư mục trống'})`); bad++; continue; }
    if (fs.existsSync(bkd) && !args.includes('--force')) { console.log(`❌ ${rig}: từ chối — đã có bản lưu ${path.relative(ROOT, bkd)} (đã apply rồi). Dùng rollback trước, hoặc --force để ghi đè bản lưu.`); bad++; continue; }
    // kiểm trước khi ghi: ứng viên phải là rig đúng (tên file) và khớp bản ghi md5 của lần chạy TẤT ĐỊNH mới nhất
    // (md5.<tiền tố>-run1.txt == md5.<tiền tố>-run2.txt; mỗi bước của pipeline — ik, t5, t5g, t5h… — có một tiền tố)
    const recs = fs.readdirSync(path.join(ARMS, rig)).map((n) => ({ n, m: /^md5\.(.+)-run([12])\.txt$/.exec(n) })).filter((x) => x.m);
    const byPre = {}; for (const x of recs) (byPre[x.m[1]] ??= {})[x.m[2]] = { f: path.join(ARMS, rig, x.n), t: fs.statSync(path.join(ARMS, rig, x.n)).mtimeMs };
    const newest = Object.keys(byPre).filter((p) => byPre[p][2]).sort((a, b) => byPre[b][2].t - byPre[a][2].t)[0];
    const detOk = !!newest && byPre[newest][1] && fs.readFileSync(byPre[newest][1].f, 'utf8') === fs.readFileSync(byPre[newest][2].f, 'utf8');
    if (!detOk) { console.log(`❌ ${rig}: từ chối — chưa có bản ghi tất định (run1 == run2) của lần chạy mới nhất`); bad++; continue; }
    {
      const want = new Map(fs.readFileSync(byPre[newest][2].f, 'utf8').split(/\r?\n/).map((l) => l.trim()).filter(Boolean).map((l) => { const p = l.split(/\s+/).filter(Boolean); return [p.slice(1).join(' ').replace(/^\*/, '').replace(/\\/g, '/'), p[0]]; }));
      const pathOf = (n) => [...want.keys()].find((k) => k === n || k.endsWith('/' + n));
      const diff = cf.filter((n) => { const k = pathOf(n); return !k || want.get(k) !== md5(path.join(ARMS, rig, 'candid-ik', n)); });
      if (diff.length) { console.log(`❌ ${rig}: từ chối — ứng viên khác md5 bản ghi tất định ${newest}: ${diff.join(', ')}`); bad++; continue; }
    }
    fs.mkdirSync(bkd, { recursive: true });
    const before = [], after = [];
    for (const n of pf) { const src = path.join(PUB, n); fs.copyFileSync(src, path.join(bkd, n)); before.push([n, md5(src)]); }
    fs.writeFileSync(path.join(bkd, 'md5.txt'), before.map(([n, m]) => `${m}  ${n}`).join('\n') + '\n');
    let ok = true;
    for (const n of cf) {
      const src = path.join(ARMS, rig, 'candid-ik', n), dst = path.join(PUB, n);
      if (!pf.includes(n)) { console.log(`  (${rig}) bỏ qua file lạ trong ứng viên: ${n}`); continue; }
      fs.copyFileSync(src, dst);
      const m = md5(dst); after.push([n, m]);
      if (m !== md5(src)) { ok = false; console.log(`  ❌ ${rig}/${n}: md5 sau khi chép không khớp ứng viên`); }
    }
    const bytes = (list) => list.reduce((a, [n]) => a + fs.statSync(path.join(PUB, n)).size, 0);
    log(`APPLY ${rig}: ${pf.length} file · ${bytes(before).toLocaleString('en-US')} → ${bytes(after).toLocaleString('en-US')} byte · bản lưu \`output/flora-char-2026-11-25/backup-arms/${rig}/\` · md5: ${before.map(([n, m]) => `${n} ${m.slice(0, 8)}→${after.find((x) => x[0] === n)[1].slice(0, 8)}`).join(' · ')}`);
    console.log(`${ok ? '✅' : '❌'} ${rig}: đã đổi ${after.length} file (bản lưu: output/flora-char-2026-11-25/backup-arms/${rig}/)`);
    if (!ok) bad++;
  } else {
    // rollback
    if (!fs.existsSync(bkd)) { console.log(`❌ ${rig}: không có bản lưu ${path.relative(ROOT, bkd)} — chưa apply nên không có gì để quay về`); bad++; continue; }
    const rec = new Map(fs.readFileSync(path.join(bkd, 'md5.txt'), 'utf8').split(/\r?\n/).map((l) => l.trim().split(/\s+/).filter(Boolean)).filter((p) => p.length >= 2).map((p) => [p[1], p[0]]));
    let ok = true; const lines = [];
    for (const [n, m] of rec) {
      const src = path.join(bkd, n), dst = path.join(PUB, n);
      if (md5(src) !== m) { ok = false; console.log(`  ❌ ${rig}/${n}: bản lưu hỏng md5`); continue; }
      const was = fs.existsSync(dst) ? md5(dst) : null;
      fs.copyFileSync(src, dst);
      if (md5(dst) !== m) { ok = false; console.log(`  ❌ ${rig}/${n}: md5 sau khi chép không khớp bản lưu`); }
      lines.push(`${n} ${(was || '--------').slice(0, 8)}→${m.slice(0, 8)}`);
    }
    log(`ROLLBACK ${rig}: khôi phục ${rec.size} file từ \`backup-arms/${rig}/\` · md5: ${lines.join(' · ')}`);
    console.log(`${ok ? '✅' : '❌'} ${rig}: đã quay về ${rec.size} file như trước khi đổi`);
    if (!ok) bad++;
  }
}
process.exit(bad ? 1 : 0);
