// ============================================================================
//  KIỂM ĐIỂM MÓC của bản đồ theo vị trí (scripts/interior-map-hooks.mjs): áp đúng một lần, không đoán
//  khi dòng gốc đã trôi, file CRLF giữ CRLF, từ chối --apply khi không có cờ, mã sau móc vẫn hợp lệ.
//    node scripts/test-game-interior-map-hooks.mjs
// ============================================================================
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { applyHooks, HOOKS, ROOT, ALL_IDS, hookIdsFromEnv, vitePlugin } from './interior-map-hooks.mjs';

let bad = 0;
const check = (name, ok, note = '') => { console.log(`${ok ? '✅' : '❌'} ${name}${note ? ' — ' + note : ''}`); if (!ok) bad++; };
const by = (id) => HOOKS.find((h) => h.id === id);
const read = (f) => readFileSync(join(ROOT, f), 'utf8');

// 1. chuỗi mẫu LF — 3 móc map-ui.js
const U = ['U1', 'U2', 'U3'].map(by);
const fixture = ['// đầu file', U[0].find, "import { SKY_UP } from './world.js';", 'function giữa() {}', 'export function drawMap(g, view, opt = {}) {', U[1].find, '}', U[2].find, "  const ov = document.createElement('div'); ov.className = 'hq-mapfull';", '}'].join('\n');
const r1 = applyHooks(fixture, ['U1', 'U2', 'U3']);
check('áp cả 3 móc map-ui.js trên chuỗi mẫu', U.every((h) => r1.source.includes(h.replace.replace(/\n/g, '\n'))), JSON.stringify(r1.state));
check('mỗi móc thêm đúng 1 dòng (3 móc → +3 dòng)', r1.source.split('\n').length === fixture.split('\n').length + 3);
check('móc U2 giữ nguyên dòng gốc sau dòng mới', r1.source.includes('\n' + U[1].find + '\n}'));
const r1b = applyHooks(r1.source, ['U1', 'U2', 'U3']);
check('idempotent — áp lần hai không đổi gì', r1b.source === r1.source && Object.values(r1b.state).every((s) => s === 'có sẵn'), JSON.stringify(r1b.state));
const onlyU1 = applyHooks(fixture, ['U1']);
check('chọn móc: U2 / U3 không được áp khi không chọn', onlyU1.source.includes(U[0].replace) && !onlyU1.source.includes('covers(opt.player)') && !onlyU1.source.includes('cityOnly'));

// 2. chuỗi mẫu CRLF — 3 móc main.js
const M = ['M1', 'M2', 'M3'].map(by);
const lf = ['import * as S from "./state.js";', M[0].find, 'function f() {', M[1].find, M[2].find + " g.fillRect(0, 0, N, N); return; }", '}'].join('\n');
const crlf = lf.replace(/\n/g, '\r\n');
const r2 = applyHooks(crlf, ['M1', 'M2', 'M3']);
check('file CRLF: áp đủ 3 móc main.js', Object.values(r2.state).every((s) => s === 'áp'), JSON.stringify(r2.state));
check('file CRLF: dòng thêm vào cũng CRLF, không lẫn LF', (r2.source.match(/\n/g) || []).length === (r2.source.match(/\r\n/g) || []).length && r2.source.includes('\r\n' + M[0].replace.split('\n')[1].split(' //')[0]));
const r2b = applyHooks(r2.source, ['M1', 'M2', 'M3']);
check('file CRLF: idempotent', r2b.source === r2.source && Object.values(r2b.state).every((s) => s === 'có sẵn'), JSON.stringify(r2b.state));
const r2lf = applyHooks(lf, ['M1', 'M2', 'M3']);
check('file LF: cùng 3 móc, dòng thêm vào LF', r2lf.source.includes('\n' + M[0].replace.split('\n')[1].split(' //')[0]) && !r2lf.source.includes('\r'));

// 3. dòng gốc đã trôi → không đoán
const drifted = fixture.replace('openMapScreen(root, ctx) {', 'openMapScreen(root, ctx, opts) {');
const r3 = applyHooks(drifted, ['U1', 'U2', 'U3']);
check('dòng gốc đã đổi → báo KHÔNG THẤY, giữ nguyên phần còn lại', r3.state.U3 === 'KHÔNG THẤY DÒNG GỐC' && r3.state.U1 === 'áp' && r3.state.U2 === 'áp' && !r3.source.includes('cityOnly'));
const r4 = applyHooks('let x = 1;', ALL_IDS);
check('file không liên quan → nguyên bản', r4.source === 'let x = 1;' && Object.values(r4.state).every((s) => s === 'KHÔNG THẤY DÒNG GỐC'));
check('mỗi móc find đúng MỘT dòng (khớp cả LF lẫn CRLF)', HOOKS.every((h) => !h.find.includes('\n')));

// 4. nội dung móc đúng hợp đồng API của src/game/interior-map/index.js
const idx = read('src/game/interior-map/index.js');
check('index.js xuất interiorMap() với covers / drawMini / open / close / isOpen / stats / levelOf', /export const interiorMap = \(\) => API/.test(idx) && ['covers', 'drawMini', 'open', 'close', 'isOpen', 'stats', 'levelOf'].every((k) => new RegExp(`^  (?:${k}[:,]|${k}\\(|function ${k}\\()`, 'm').test(idx)));
check('index.js KHÔNG nạp tĩnh CSS / controller (nạp động → chạy được trong node)', !/import ['"]\.\/interior-map\.css['"]/.test(idx) && !/import \* as .+ from ['"]\.\/controller\.js['"]/.test(idx) && /import\(['"]\.\/controller\.js['"]\)/.test(idx));
const ctl = read('src/game/interior-map/controller.js');
check('controller.js nạp tĩnh interior-map.css; lớp phủ mang đủ hq-mapfull + hq-imap', /import ['"]\.\/interior-map\.css['"];/.test(ctl) && /'hq-mapfull hq-imap'/.test(ctl));
check('móc U1 / M1 import từ ./interior-map/index.js (file có mặt)', ['U1', 'M1'].every((id) => by(id).replace.includes("from './interior-map/index.js';")));
check('móc U2: chỉ uỷ quyền khi opt.mini + covers(player), rồi return', by('U2').replace.includes('if (opt.mini && interiorMap().covers(opt.player)) { interiorMap().drawMini(g, opt.player, view.w, view.h); return; }'));
check('móc U3: chữ ký openMapScreen(root, ctx, cityOnly = false) + nhánh covers → open', by('U3').replace.startsWith('export function openMapScreen(root, ctx, cityOnly = false) {') && by('U3').replace.includes('if (!cityOnly && interiorMap().covers(') && by('U3').replace.includes('return interiorMap().open(root, { player:') && by('U3').replace.includes('openMapScreen(root, ctx, true)'));
check('móc M2: trường cao độ tên y3, không thêm `y` (map-ui đọc player.y cho ghim Saga)', by('M2').replace.includes('y3: player.phys?.y3 ?? null') && !/[, {]y: /.test(by('M2').replace) && !by('M2').replace.includes('player.y3'));
check('móc M3: không tô đen khi interiorMap().covers(me)', by('M3').replace === 'if (me.x > ROOM_X0 - 40 && !meHeaven && !interiorMap().covers(me)) {');

// 5. file thật: hoặc còn dòng gốc (chưa nối), hoặc đã có dòng mới (đã nối) — khác đi là móc đã trôi
for (const h of HOOKS) {
  const real = read(h.file);
  check(`${h.file} · móc ${h.id} chưa trôi`, real.includes(h.find) || real.includes(h.replace.replace(/\n/g, real.includes('\r\n') ? '\r\n' : '\n')), real.includes(h.replace) ? 'đã áp' : 'chưa áp (còn dòng gốc)');
}
check('mỗi dòng find xuất hiện đúng 1 lần trong file thật khi CHƯA nối (thay đúng chỗ, không nhầm chỗ khác); đã nối thì dòng gốc biến mất (hoặc còn 1 lần với móc chỉ thêm dòng)', HOOKS.every((h) => { const s = read(h.file), applied = s.includes(h.replace.replace(/\r?\n/g, s.includes('\r\n') ? '\r\n' : '\n')), n = s.split(h.find).length - 1; return applied ? n <= 1 : n === 1; }));

// 6. mã thật sau móc vẫn hợp lệ (node --check bản .mjs ghi ra thư mục tạm)
const dir = mkdtempSync(join(tmpdir(), 'hq-imap-hooks-'));
try {
  for (const f of ['src/game/map-ui.js', 'src/game/main.js']) {
    const out = join(dir, f.replace(/[\\/]/g, '__') + '.mjs');
    writeFileSync(out, applyHooks(read(f), ALL_IDS).source);
    const r = spawnSync(process.execPath, ['--check', out], { encoding: 'utf8' });
    check(`${f} đã móc: cú pháp hợp lệ (node --check)`, r.status === 0, (r.stderr || '').trim().split('\n').slice(-1)[0]?.slice(0, 90));
  }
} finally { rmSync(dir, { recursive: true, force: true }); }

// 7. plugin Vite: phục bản đã móc từ bộ nhớ cho đúng file, null cho file khác
const plug = vitePlugin(['U1', 'U2', 'U3']);
const served = plug.load('C:/x/app/src/game/map-ui.js');
check('plugin Vite: phục map-ui.js đã móc trong bộ nhớ', typeof served === 'string' && served.includes('covers(opt.player)') && served.includes('cityOnly = false'));
check('plugin Vite: file khác → null (không can thiệp)', plug.load('C:/x/app/src/game/main.js') === null && plug.load('C:/x/app/src/game/world3d.js') === null);
check('plugin Vite: INTERIOR_MAP_HOOKS=none → tắt hết', vitePlugin(hookIdsFromEnv({ INTERIOR_MAP_HOOKS: 'none' })).load('C:/x/app/src/game/map-ui.js') === null && hookIdsFromEnv({}).length === ALL_IDS.length);
check('plugin Vite: mặc định đủ 6 móc', ALL_IDS.length === 6 && HOOKS.every((h) => h.required));

// 8. --apply không cờ → từ chối (exit 2), file thật không đổi
const me = fileURLToPath(import.meta.url);
const before = HOOKS.map((h) => read(h.file));
const deny = spawnSync(process.execPath, [me.replace(/test-game-interior-map-hooks\.mjs$/, 'interior-map-hooks.mjs'), '--apply'], { encoding: 'utf8' });
check('--apply thiếu cờ → từ chối (exit 2)', deny.status === 2 && /Từ chối/.test(deny.stderr || ''), (deny.stderr || '').trim().slice(0, 90));
check('file thật không bị đổi sau lần từ chối', HOOKS.every((h, i) => read(h.file) === before[i]));

console.log(bad ? `❌ ${bad} kiểm tra trượt` : `✅ đủ ${23 + HOOKS.length * 2} kiểm tra điểm móc`);
process.exit(bad ? 1 : 0);
