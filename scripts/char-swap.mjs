// ============================================================================
//  char-swap.mjs — ĐỔI 7 file GLB THẬT của một rig sang bản ứng viên (sau khi ứng viên xanh mọi cổng), hoặc QUAY LẠI bản gốc.
//  Chỉ đụng `<rig>*.glb` của đúng rig đó trong public/models. Không ghi đè backup đã có. Docs:
//  docs/designs/NHAN-VAT-SUA-BLENDER-2026-11-25.md §3 (bước 3.5).
//
//    node scripts/char-swap.mjs --rig hero_m apply      // ① chứng minh ứng viên ② backup gốc (một lần) ③ chép ④ chứng minh lại ⑤ ghi md5
//    node scripts/char-swap.mjs --rig hero_m rollback   // chép ngược từ backup → so md5 (một lệnh)
//    node scripts/char-swap.mjs --rig hero_m status
//
//  Thư mục mặc định: --models public/models · --cand output/flora-char-2026-11-25/charfix/<rig>/candidate
//                    --backup output/flora-char-2026-11-25/backup/<rig>   (file ghi: …/charfix/<rig>/swapped.txt)
//  Sau khi đã swap, dựng lại rig ấy phải lấy GỐC từ backup: node scripts/char-build.mjs --rig <id> --models <thư mục backup>
// ============================================================================
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const flag = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const RIG = flag('--rig', 'hero_m'), CMD = args.includes('apply') ? 'apply' : args.includes('rollback') ? 'rollback' : 'status';
const MODELS = path.resolve(ROOT, flag('--models', 'public/models'));
const CHARFIX = path.resolve(ROOT, flag('--charfix', 'output/flora-char-2026-11-25/charfix'));
const CAND = path.resolve(ROOT, flag('--cand', path.join(CHARFIX, RIG, 'candidate')));
const BACKUP = path.resolve(ROOT, flag('--backup', path.join(ROOT, 'output/flora-char-2026-11-25/backup', RIG)));
const LOGF = path.join(CHARFIX, RIG, 'swapped.txt');
let VARIANTS = ['', '.lod', '.hd', '.anim', '.k2', '.hd.k2', '.lod.k2'];
const md5 = (f) => crypto.createHash('md5').update(fs.readFileSync(f)).digest('hex');
const die = (m) => { console.error('DỪNG — ' + m); process.exit(2); };
const pub = (v) => path.join(MODELS, RIG + v + '.glb'), bak = (v) => path.join(BACKUP, RIG + v + '.glb'), cnd = (v) => path.join(CAND, RIG + v + '.glb');
// bộ file theo ĐÚNG rig: chỉ biến thể có file thật trong public/models hoặc backup (npc_nu chỉ có 5: near, lod, hd, anim, lod.k2)
VARIANTS = VARIANTS.filter((v) => fs.existsSync(pub(v)) || fs.existsSync(bak(v)));
const extra = () => ['', '.lod', '.hd', '.anim', '.k2', '.hd.k2', '.lod.k2'].filter((v) => fs.existsSync(cnd(v)) && !VARIANTS.includes(v));

function verify(origDir, newDir, label) {
  console.log(`\n— chứng minh rig/clip bất biến (${label}): ${origDir} → ${newDir}`);
  const r = spawnSync(process.execPath, ['scripts/char-verify.mjs', '--rig', RIG, '--orig', origDir, '--new', newDir, '--json', path.join(CHARFIX, RIG, 'verify.json')], { cwd: ROOT, stdio: 'inherit' });
  if (r.status !== 0) die(`char-verify FAIL (${label}) — không đổi file nào`);
}
const stamp = () => new Date().toISOString().replace('T', ' ').slice(0, 19) + ' UTC';

if (CMD === 'status') {
  const hasB = fs.existsSync(BACKUP);
  for (const v of VARIANTS) {
    const p = pub(v); if (!fs.existsSync(p)) { console.log(`${(RIG + v + '.glb').padEnd(22)} KHÔNG CÓ trong public/models`); continue; }
    const m = md5(p), st = fs.statSync(p);
    const b = hasB && fs.existsSync(bak(v)) ? md5(bak(v)) : null, c = fs.existsSync(cnd(v)) ? md5(cnd(v)) : null;
    console.log(`${(RIG + v + '.glb').padEnd(22)} ${String(st.size).padStart(10)} B  md5 ${m.slice(0, 10)}  ${b === m ? '= GỐC (backup)' : c === m ? '= ỨNG VIÊN (đã swap)' : !hasB ? '= chưa có backup (coi là GỐC)' : '= KHÁC cả gốc lẫn ứng viên'}`);
  }
  process.exit(0);
}

if (CMD === 'rollback') {
  if (!fs.existsSync(BACKUP)) die(`chưa có backup: ${BACKUP}`);
  for (const v of VARIANTS) { if (!fs.existsSync(bak(v))) die(`backup thiếu ${RIG + v}.glb`); }
  for (const v of VARIANTS) fs.copyFileSync(bak(v), pub(v));
  let bad = 0;
  for (const v of VARIANTS) if (md5(pub(v)) !== md5(bak(v))) bad++;
  fs.mkdirSync(path.dirname(LOGF), { recursive: true });
  fs.appendFileSync(LOGF, `\n[${stamp()}] ROLLBACK → chép ngược ${VARIANTS.length} file từ ${BACKUP}; md5 trùng backup: ${VARIANTS.length - bad}/${VARIANTS.length}\n`);
  console.log(bad ? `ROLLBACK XONG nhưng ${bad} file md5 chưa khớp backup` : `ROLLBACK XONG — ${VARIANTS.length}/${VARIANTS.length} file trùng md5 bản gốc`);
  process.exit(bad ? 1 : 0);
}

// ---------------------------------------------------------------- apply
for (const v of VARIANTS) if (!fs.existsSync(cnd(v))) die(`thiếu file ứng viên ${cnd(v)}`);
for (const v of VARIANTS) if (!fs.existsSync(pub(v))) die(`public/models không có ${RIG + v}.glb`);
const hadBackup = VARIANTS.every((v) => fs.existsSync(bak(v)));
if (!hadBackup && fs.existsSync(BACKUP) && fs.readdirSync(BACKUP).length) die(`thư mục backup đã có file nhưng thiếu biến thể: ${BACKUP} — không đoán`);
if (!hadBackup) {
  fs.mkdirSync(BACKUP, { recursive: true });
  for (const v of VARIANTS) fs.copyFileSync(pub(v), bak(v));
  console.log(`① backup bản gốc → ${BACKUP} (${VARIANTS.length} file)`);
} else {
  // đã có backup: public/models phải là bản GỐC hoặc đã là bản ỨNG VIÊN; khác cả hai → có người khác đổi, dừng
  const stray = VARIANTS.filter((v) => md5(pub(v)) !== md5(bak(v)) && md5(pub(v)) !== md5(cnd(v)));
  if (stray.length) die(`public/models khác cả gốc lẫn ứng viên ở: ${stray.join(', ')} — không đè lên`);
  console.log(`① backup đã có (${BACKUP}) — giữ nguyên`);
}
if (extra().length) console.log(`⚠ ứng viên có ${extra().length} file KHÔNG thuộc bộ của rig này (bản gốc không có): ${extra().map((v) => RIG + v + '.glb').join(', ')} — KHÔNG swap`);
verify(BACKUP, CAND, 'gốc ↔ ứng viên');
const before = {};
for (const v of VARIANTS) before[v] = { md5: md5(bak(v)), bytes: fs.statSync(bak(v)).size };
for (const v of VARIANTS) fs.copyFileSync(cnd(v), pub(v));
console.log(`③ đã chép ${VARIANTS.length} file ${CAND} → ${MODELS}`);
const post = spawnSync(process.execPath, ['scripts/char-verify.mjs', '--rig', RIG, '--orig', BACKUP, '--new', MODELS], { cwd: ROOT, stdio: 'inherit' });
if (post.status !== 0) {                                       // chứng minh lại FAIL → tự quay về bản gốc
  for (const v of VARIANTS) fs.copyFileSync(bak(v), pub(v));
  die('char-verify sau khi chép FAIL — đã tự ROLLBACK về bản gốc');
}
const lines = [`SWAP ${RIG} — ${stamp()}`, `ứng viên: ${CAND}`, `bản gốc: ${BACKUP}`, `public/models: ${MODELS}`, 'chứng minh rig/clip bất biến (char-verify): PASS trước và sau khi chép', '',
  'biến thể'.padEnd(22) + 'byte trước → sau'.padEnd(26) + 'md5 trước (bản gốc)                 md5 sau (public/models)', ''];
for (const v of VARIANTS) {
  const f = pub(v), s = fs.statSync(f).size, m = md5(f);
  lines.push(`${(RIG + v + '.glb').padEnd(22)}${(`${before[v].bytes} → ${s}`).padEnd(26)}${before[v].md5}  ${m}${m === before[v].md5 ? '  (không đổi)' : ''}`);
}
lines.push('', `quay lại bản gốc: node scripts/char-swap.mjs --rig ${RIG} rollback`, '');
fs.mkdirSync(path.dirname(LOGF), { recursive: true });
fs.writeFileSync(LOGF, lines.join('\n'));
console.log(`\nSWAP XONG ${RIG} — ${VARIANTS.length} file đã đổi, chứng minh PASS. Ghi ${LOGF}`);
