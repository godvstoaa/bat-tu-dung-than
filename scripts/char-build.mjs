// ============================================================================
//  char-build.mjs — CHẠY CẢ DÂY SỬA MỘT RIG theo đúng thứ tự, dừng ngay ở bước đầu tiên hỏng (mã thoát ≠ 0):
//   1. Blender  gen_char_repair.py   → <work>/<rig>.charmesh   (tay có ngón + mặt + 12 morph; kèm ảnh nhanh)
//   2. node     char-inject.mjs      → <cand>/  7 biến thể (rig/clip/IBM gốc, chỉ đổi lưới; k2 qua ktx2-pack)
//   3. node     char-verify.mjs      → PASS/FAIL rig·clip bất biến (ghi <cand>/verify.json)
//   4. Blender  gen_char_look.py     → <work>/after/tiles   (sheet after, cùng tool với before)
//   5. Blender  gen_char_morphsheet.py → <work>/morphs/tiles (12 morph ở 1.0)
//   6. node     char-sheet.mjs       → <out>  (sheet after + so sánh trước|sau + morph)
//  KHÔNG ghi vào public/models. Ảnh in-game chạy riêng: scripts/char-shots.mjs (server char-preview-vite.config.mjs).
//
//    node scripts/char-build.mjs --rig hero_m [--models public/models] [--work <thư mục tạm>] [--cand <thư mục ứng viên>]
//         [--out <thư mục sheet>] [--tris-max 15500] [--hand-len 19.0,19.4] [--seed 3,7] [--lod-tris 4000]
//         [--face 0] (chỉ 12 morph, không sửa hình học mặt) [--no-k2] [--no-look] [--no-morph] [--no-sheet] [--samples 12]
//  BLENDER = đường dẫn blender.exe (mặc định C:/tools/blender/blender-5.2.4-windows-x64/blender.exe).
//  Sheet so sánh cần tiles TRƯỚC ở <work>/before/tiles (chạy 1 lần:
//    blender -b --python scripts/blender/gen_char_look.py -- --models public/models --out <work>/before/tiles --rigs <rig>).
// ============================================================================
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BLENDER = process.env.BLENDER || 'C:/tools/blender/blender-5.2.4-windows-x64/blender.exe';
const args = process.argv.slice(2);
const flag = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const no = (k) => args.includes(k);
// cờ chuyển thẳng cho char-inject (có mới truyền): --reorder 1 (sắp lại đỉnh / tam giác cho nén nhỏ — lưới dày hero_f),
// --lod-weldn 1 (hàn đỉnh bản xa bỏ pháp tuyến — mặt gãy góc), --nrm-bits 8 (pháp tuyến Int8 cho lưới rất dày), --lod-weld, --morph-cut, --meshopt-level
const PASS = ['--reorder', '--lod-weldn', '--nrm-bits', '--lod-weld', '--morph-cut', '--meshopt-level'].flatMap((k) => (args.includes(k) ? [k, args[args.indexOf(k) + 1]] : []));
const RIG = flag('--rig', 'hero_m'), MODELS = flag('--models', 'public/models');
const WORK = path.resolve(flag('--work', path.join(os.tmpdir(), 'hq-charfix')));
const CAND = path.resolve(flag('--cand', path.join(WORK, 'candid')));
const OUT = path.resolve(flag('--out', path.join(ROOT, 'output/flora-char-2026-11-25/charfix', RIG, 'after')));
const MESH = path.join(WORK, 'work', `${RIG}.charmesh`);
const t0 = Date.now();
const results = [];

function run(title, cmd, argv) {
  console.log(`\n===== [${results.length + 1}] ${title}`);
  const t = Date.now();
  const r = spawnSync(cmd, argv, { cwd: ROOT, stdio: 'inherit', shell: false });
  const ok = r.status === 0;
  results.push({ title, ok, seconds: +((Date.now() - t) / 1000).toFixed(1) });
  if (!ok) { console.log(`\nBUILD_FAIL ở bước «${title}» (mã ${r.status}${r.signal ? ', ' + r.signal : ''})`); process.exit(1); }
}

fs.mkdirSync(path.dirname(MESH), { recursive: true });
run('Blender: sửa lưới → .charmesh', BLENDER, ['-b', '--python', 'scripts/blender/gen_char_repair.py', '--', '--models', MODELS, '--rig', RIG, '--out', MESH,
  '--hands', flag('--hands', '1'), '--face', flag('--face', '1'), '--relief', flag('--relief', '1'), '--fair-iters', flag('--fair-iters', '60'), '--morphs', '1', '--tris-max', flag('--tris-max', '15500'), '--hand-len', flag('--hand-len', '19.0,19.4'), '--seed', flag('--seed', '3,7'), '--mirror-hand', flag('--mirror-hand', ''), '--palm-fix', flag('--palm-fix', ''),
  '--render', path.join(WORK, 'quick'), '--samples', flag('--samples', '12'), '--keep-old-normals', '1']);
run('node: chèn lưới vào GLB gốc → 7 biến thể', process.execPath, ['scripts/char-inject.mjs', '--rig', RIG, '--mesh', MESH, '--out', CAND, '--src', MODELS, '--lod-tris', flag('--lod-tris', '4000'), '--lod-error', flag('--lod-error', '0.05'), ...PASS, ...(no('--no-k2') ? [] : ['--k2'])]);
run('node: chứng minh rig/clip bất biến (PASS/FAIL)', process.execPath, ['scripts/char-verify.mjs', '--rig', RIG, '--orig', MODELS, '--new', CAND, '--json', path.join(CAND, 'verify.json')]);
if (!no('--no-look')) run('Blender: sheet after (gen_char_look.py)', BLENDER, ['-b', '--python', 'scripts/blender/gen_char_look.py', '--', '--models', CAND, '--out', path.join(WORK, 'after', 'tiles'), '--rigs', RIG]);
if (!no('--no-morph')) run('Blender: 12 morph ở 1.0 (gen_char_morphsheet.py)', BLENDER, ['-b', '--python', 'scripts/blender/gen_char_morphsheet.py', '--', '--models', MODELS, '--rig', RIG, '--mesh', MESH, '--out', path.join(WORK, 'morphs', 'tiles'), '--samples', flag('--samples', '12')]);
if (!no('--no-sheet')) {
  const before = path.join(WORK, 'before', 'tiles'), after = path.join(WORK, 'after', 'tiles');
  run('node: ghép sheet', process.execPath, ['scripts/char-sheet.mjs', '--rig', RIG, '--out', OUT, ...(fs.existsSync(before) && !no('--no-look') ? ['--tiles-before', before, '--tiles-after', after] : []),
    ...(no('--no-morph') ? [] : ['--morph', path.join(WORK, 'morphs', 'tiles')]), ...(flag('--suffix', '') ? ['--suffix', flag('--suffix', '')] : [])]);
}
console.log('\nBUILD_OK ' + JSON.stringify({ rig: RIG, mesh: MESH, cand: CAND, out: OUT, seconds: +((Date.now() - t0) / 1000).toFixed(1), steps: results }));
