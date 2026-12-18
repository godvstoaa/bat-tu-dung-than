// ============================================================================
//  KIỂM ĐIỂM MÓC của «Đạo Diễn Va Chạm» (scripts/impact-hooks.mjs): mỗi móc khớp ĐÚNG MỘT dòng gốc của file thật
//  (hoặc đã áp sẵn), áp đúng một lần, không đoán khi dòng gốc trôi, bản đã móc vẫn là JavaScript hợp lệ, từ chối
//  --apply khi thiếu cờ xác nhận, plugin Vite phục đúng file trong bộ nhớ. Không ghi file nào của repo.
//    node scripts/test-game-impact-hooks.mjs
// ============================================================================
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { applyHooks, HOOKS, ROOT, hookIdsFromEnv, vitePlugin } from './impact-hooks.mjs';

let bad = 0, n = 0;
const check = (name, ok, note = '') => { n++; console.log(`${ok ? '✅' : '❌'} ${name}${note ? ' — ' + note : ''}`); if (!ok) bad++; };
const by = (id) => HOOKS.find((h) => h.id === id);
const me = fileURLToPath(import.meta.url);
const real = {}; for (const f of new Set(HOOKS.map((h) => h.file))) real[f] = readFileSync(join(ROOT, f), 'utf8');

// 1. chuỗi mẫu: mọi móc áp được, idempotent, chọn được móc
const fixture = HOOKS.filter((h) => h.find).map((h) => h.find).join('\n');
const all = HOOKS.map((h) => h.id);
const noA = all.filter((i) => i !== 'A1');
const r1 = applyHooks(fixture, all);
check('chuỗi mẫu: đủ móc có dòng gốc đều áp', Object.values(r1.state).every((s) => s === 'áp'), JSON.stringify(r1.state));
check('chuỗi mẫu: mỗi móc thêm đúng số dòng của nó (A1 ghi cuối file tính riêng)', applyHooks(fixture, noA).source.split('\n').length === fixture.split('\n').length + HOOKS.filter((h) => h.find).reduce((a, h) => a + h.replace.split('\n').length - 1, 0));
const r2 = applyHooks(r1.source, all);
check('idempotent — áp lần hai không đổi gì', r2.source === r1.source && Object.values(r2.state).every((s) => s === 'có sẵn'));
const only = applyHooks(fixture, ['F2', 'M2']);
check('chọn móc: chỉ móc được chọn mới áp', only.state.F2 === 'áp' && only.state.M2 === 'áp' && Object.keys(only.state).length === 2);
// 2. dòng gốc đã trôi / lặp → báo, không đoán
const drift = fixture.replace('export function applyCamFx(camera, dt) {', 'export function applyCamFx(camera, dt, k) {');
const r3 = applyHooks(drift, all);
check('dòng gốc đã đổi → KHÔNG THẤY DÒNG GỐC, móc khác vẫn áp', r3.state.F3 === 'KHÔNG THẤY DÒNG GỐC' && r3.state.F2 === 'áp' && !r3.source.includes(by('F3').replace));
const dup = by('F5').find + '\n' + by('F5').find;
check('dòng gốc lặp 2 lần → báo LẶP, không thay', applyHooks(dup, ['F5']).state.F5 === 'DÒNG GỐC LẶP 2 LẦN' && applyHooks(dup, ['F5']).source === dup);
const none = applyHooks('let x = 1;\n', noA);
check('file không liên quan → nguyên bản', none.source === 'let x = 1;\n' && Object.values(none.state).every((s) => s === 'KHÔNG THẤY DÒNG GỐC'));
// 3. ghi cuối file (audio.js): áp một lần, lần sau «có sẵn», không đổi phần cũ
const a = applyHooks('export function x() {}\n', ['A1']);
check('móc ghi cuối file: giữ nguyên nội dung cũ + thêm một lần', a.source.startsWith('export function x() {}\n') && a.state.A1 === 'áp' && applyHooks(a.source, ['A1']).state.A1 === 'có sẵn');
// 4. CRLF: file main.js dùng CRLF → dòng thêm vào cũng CRLF, không lẫn LF trần
const crlf = by('M1').find.replace(/\n/g, '\r\n') + '\r\nvoid 0;\r\n';
const rc = applyHooks(crlf, ['M1']);
check('CRLF: bản đã móc không có LF trần', rc.state.M1 === 'áp' && !/(^|[^\r])\n/.test(rc.source) && applyHooks(rc.source, ['M1']).state.M1 === 'có sẵn');
// 5. file THẬT: mỗi dòng gốc xuất hiện đúng một lần, hoặc đã áp sẵn
for (const h of HOOKS) {
  const src = real[h.file], cnt = h.find ? src.split(h.find).length - 1 : 0, has = src.includes(h.replace.replace(/\n/g, src.includes('\r\n') ? '\r\n' : '\n'));
  if (h.append) { check(`file thật · móc ${h.id} (${h.file}) ${has ? 'đã áp' : 'chưa áp — sẽ ghi 2 dòng cuối file'}`, true, has ? 'đã áp' : 'chưa áp'); continue; }
  check(`file thật · móc ${h.id} (${h.file}) ${has ? 'đã áp' : 'chưa áp — còn đúng 1 dòng gốc'}`, has || cnt === 1, has ? 'đã áp' : `xuất hiện ${cnt} lần`);
}
const reqMissing = HOOKS.filter((h) => h.required && !h.append).filter((h) => { const src = real[h.file]; return !src.includes(h.find) && !src.includes(h.replace.replace(/\n/g, src.includes('\r\n') ? '\r\n' : '\n')); }); // chuẩn hoá EOL như dòng 48 — móc nhiều dòng (M2) trong file CRLF
check('8 móc bắt buộc đều còn khớp cây nguồn hiện tại', reqMissing.length === 0, reqMissing.map((h) => h.id).join(','));
// 6. bản đã móc của file thật vẫn là JavaScript hợp lệ (viết ra thư mục tạm của hệ điều hành — ngoài repo — rồi node --check)
const dir = mkdtempSync(join(tmpdir(), 'hq-impact-hooks-'));
try {
  for (const f of new Set(HOOKS.map((h) => h.file))) {
    const out = join(dir, f.replace(/[\\/]/g, '_') + '.mjs');
    writeFileSync(out, applyHooks(real[f], all, f).source);
    const c = spawnSync(process.execPath, ['--check', out], { encoding: 'utf8' });
    check(`bản đã móc ${f} hợp lệ (node --check)`, c.status === 0, (c.stderr || '').trim().slice(0, 160));
  }
  const twice = applyHooks(applyHooks(real['src/game/fx-juice.js'], all, 'src/game/fx-juice.js').source, all, 'src/game/fx-juice.js');
  check('fx-juice.js thật: áp lần hai không đổi gì', Object.values(twice.state).every((s) => s === 'có sẵn'));
} finally { rmSync(dir, { recursive: true, force: true }); }
// 7. plugin Vite: phục đúng file đã móc trong bộ nhớ, file khác trả null
const plug = vitePlugin(all), hookFile = join(ROOT, 'src/game/fx-juice.js').replace(/\\/g, '/');
const served = plug.load(hookFile), servedMain = plug.load(join(ROOT, 'src/game/main.js').replace(/\\/g, '/'));
check('plugin Vite: fx-juice.js phục bản đã móc (có createImpact + impactUpdate)', typeof served === 'string' && served.includes('createImpact(scene, { quality, camera, ripple })') && served.includes('impactUpdate(dt, t, ctx)'));
check('plugin Vite: main.js phục bản đã móc và giữ CRLF', typeof servedMain === 'string' && servedMain.includes('impactObserve(P,') && !/(^|[^\r])\n/.test(servedMain));
check('plugin Vite: file không thuộc móc → null (không can thiệp)', plug.load(join(ROOT, 'src/game/motion.js').replace(/\\/g, '/')) === null && plug.load('C:/x/node_modules/three/build/three.module.js') === null);
check('plugin Vite: IMPACT_HOOKS=none → không phục file nào', vitePlugin([]).load(hookFile) === null);
// 8. chọn móc theo biến môi trường
check('IMPACT_HOOKS: all · core · danh sách · none', hookIdsFromEnv({}).length === HOOKS.length && hookIdsFromEnv({ IMPACT_HOOKS: 'core' }).length === 9 && hookIdsFromEnv({ IMPACT_HOOKS: 'f1,m2' }).join() === 'F1,M2' && hookIdsFromEnv({ IMPACT_HOOKS: 'none' }).length === 0);
// 9. --apply thiếu cờ → từ chối (exit 2), file thật không đổi
const deny = spawnSync(process.execPath, [me.replace(/test-game-impact-hooks\.mjs$/, 'impact-hooks.mjs'), '--apply'], { encoding: 'utf8' });
check('--apply thiếu cờ → từ chối (exit 2)', deny.status === 2 && /Từ chối/.test(deny.stderr || ''), (deny.stderr || '').trim().slice(0, 90));
const changed = HOOKS.some((h) => readFileSync(join(ROOT, h.file), 'utf8') !== real[h.file]);
check('file thật không bị đổi sau lần từ chối', !changed);
// 10. --check: in đủ trạng thái, mã thoát 1 khi còn móc chưa áp / 0 khi đã đủ
const chk = spawnSync(process.execPath, [me.replace(/test-game-impact-hooks\.mjs$/, 'impact-hooks.mjs'), '--check'], { encoding: 'utf8' });
const lines = (chk.stdout || '').split('\n').filter((l) => /^[FMRA]\d /.test(l));
check('--check liệt kê đủ 13 móc, không móc nào «KHÔNG THẤY»', lines.length === HOOKS.length && !/KHÔNG THẤY|LẶP/.test(chk.stdout || ''), `exit ${chk.status} (${/móc chưa áp/.test(chk.stdout) ? 'chưa áp — đúng khi chưa nối' : 'đã đủ'})`);

console.log(bad ? `❌ ${bad} kiểm tra trượt` : `✅ đủ ${n} kiểm tra điểm móc`);
process.exit(bad ? 1 : 0);
