// ============================================================================
//  KIỂM ĐIỂM MÓC của hệ cỏ mới (scripts/flora-hooks.mjs): áp đúng một lần, không đoán khi dòng gốc
//  đã trôi, và từ chối --apply khi không có cờ xác nhận đang giữ dòng file.
//    node scripts/test-game-flora-hooks.mjs
// ============================================================================
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { applyHooks, HOOKS, ROOT } from './flora-hooks.mjs';

let bad = 0;
const check = (name, ok, note = '') => { console.log(`${ok ? '✅' : '❌'} ${name}${note ? ' — ' + note : ''}`); if (!ok) bad++; };
const by = (id) => HOOKS.find((h) => h.id === id);

// 1. áp trên chuỗi mẫu
const A1 = by('A1'), A2 = by('A2'), B = by('B'), C = by('C'), ALL = ['A1', 'A2', 'B', 'C'];
const fixture = ['// đầu file', A1.find, 'function giữa() {}', A2.find, 'void main() {', B.find, C.find, '}'].join('\n');
const r1 = applyHooks(fixture, ALL);
check('áp cả 4 móc trên chuỗi mẫu', r1.source.includes(A1.replace) && r1.source.includes(A2.replace) && r1.source.includes(B.replace) && r1.source.includes(C.replace), JSON.stringify(r1.state));
check('móc A1 thêm đúng 1 dòng import (và chỉ A1 + C thêm dòng: C thêm 7 dòng shader)', r1.source.split('\n').length === fixture.split('\n').length + 1 + (C.replace.split('\n').length - 1) && A1.replace.split('\n').length === 2);
check('idempotent — áp lần hai không đổi gì', applyHooks(r1.source).source === r1.source && Object.values(applyHooks(r1.source).state).every((s) => s === 'có sẵn'));
const onlyA = applyHooks(fixture, ['A1', 'A2']);
check('chọn móc: B / C không được áp khi không chọn', !onlyA.source.includes(B.replace) && !onlyA.source.includes(C.replace) && onlyA.source.includes(A2.replace));
// móc C (dốc đứng + vách đá hữu cơ): giữ dòng gốc + 7 dòng thêm, mọi hằng số GLSL là số thực (hằng nguyên → shader không biên dịch, cỏ biến mất im lặng — hồi quy 25/11)
const cLines = C.replace.split('\n');
check('móc C: dòng gốc giữ nguyên + 7 dòng thêm (chú thích ×3 · pháp tuyến hình học · gNy pha vWN/macro · wSlope · dồn trọng số), dùng cả đạo hàm màn hình lẫn pháp tuyến mượt, không có số nguyên đứng riêng trong biểu thức GLSL',
  cLines[0] === C.find && cLines.length === 8 && /vec3 gGN = normalize\(cross\(dFdx\(vWP\), dFdy\(vWP\)\)\);/.test(C.replace) && /float gNy = mix\(abs\(normalize\(vWN\)\.y\), abs\(gGN\.y\), 0\.35\)/.test(C.replace) && /float wSlope = max\(1\.0 - smoothstep\(0\.58, 0\.84, gNy\), 1\.0 - smoothstep\(0\.32, 0\.52, abs\(gGN\.y\)\)\) \* \(1\.0 - wRoad\) \* \(1\.0 - wWalk\);/.test(C.replace) && cLines.slice(4).join('\n').match(/[(,;]\s*\d+\s*[,;)]/) === null,
  cLines.slice(4).map((l) => l.trim().slice(0, 60)).join(' ¦ '));
// 2. dòng gốc đã trôi → không đoán
const drifted = fixture.replace('createGrassFX(scene', 'createGrassFX( scene');
const r2 = applyHooks(drifted, ['A1', 'A2']);
check('dòng gốc đã đổi → báo KHÔNG THẤY, giữ nguyên phần còn lại', r2.state.A2 === 'KHÔNG THẤY DÒNG GỐC' && r2.state.A1 === 'áp' && !r2.source.includes(A2.replace));
const bad2 = applyHooks('let x = 1;', ['A1']);
check('file không liên quan → nguyên bản', bad2.source === 'let x = 1;' && bad2.state.A1 === 'KHÔNG THẤY DÒNG GỐC');
// 3. file thật: hoặc còn dòng gốc (chưa nối), hoặc đã có dòng mới (đã nối) — khác đi là móc đã trôi
const real = readFileSync(join(ROOT, 'src/game/world3d.js'), 'utf8');
for (const h of HOOKS) check(`world3d.js · móc ${h.id} chưa trôi`, real.includes(h.find) || real.includes(h.replace), real.includes(h.replace) ? 'đã áp' : 'chưa áp (còn dòng gốc)');
// 4. --apply không cờ → từ chối (exit 2), file thật không đổi
const me = fileURLToPath(import.meta.url);
const deny = spawnSync(process.execPath, [me.replace(/test-game-flora-hooks\.mjs$/, 'flora-hooks.mjs'), '--apply'], { encoding: 'utf8' });
check('--apply thiếu cờ → từ chối (exit 2)', deny.status === 2 && /Từ chối/.test(deny.stderr || ''), (deny.stderr || '').trim().slice(0, 80));
check('file thật không bị đổi sau lần từ chối', readFileSync(join(ROOT, 'src/game/world3d.js'), 'utf8') === real);

console.log(bad ? `❌ ${bad} kiểm tra trượt` : `✅ đủ ${13 + HOOKS.length} kiểm tra điểm móc`);
process.exit(bad ? 1 : 0);
