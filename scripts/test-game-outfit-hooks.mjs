// ============================================================================
//  test-game-outfit-hooks.mjs — CỔNG KIỂM cho các móc «outfit-fix vòng 2» (scripts/outfit-hooks.mjs). Chạy bằng Node.
//   T1 mỗi móc còn thấy ĐÚNG MỘT lần dòng gốc trong file (hoặc đã áp sẵn) — không đoán, không áp lệch
//   T2 áp vào bản sao: mọi móc trạng thái «áp»; áp lần hai → tất cả «có sẵn» (không lặp, không nhân đôi)
//   T3 mã đã móc vẫn hợp lệ (node --check) cho từng file; và KHÔNG ghi lên file thật (so md5 trước/sau)
//   T4 hàm mà móc gọi đã có trong accessories.js: createTrailFx · createBoltFx (kiểu function), chạy được trong Node
//   T5 CLI: --check thoát 1 khi chưa áp, 0 khi đã áp (mô phỏng trên thư mục tạm) · --apply thiếu cờ → thoát 2, không ghi gì
//   T6 plugin Vite: load() trả bản đã móc cho effects.js / render3d.js, null cho file khác
//  Chạy: node scripts/test-game-outfit-hooks.mjs     — thoát 0 khi mọi kiểm tra PASS.
// ============================================================================
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';
import { HOOKS, ROOT, applyHooks, hookIdsFromEnv, vitePlugin } from './outfit-hooks.mjs';

const require = createRequire(import.meta.url);
const SELF = fileURLToPath(import.meta.url);
let total = 0, failed = 0;
const check = (name, ok, detail) => { total++; if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + detail : ''}`); };
const md5 = (f) => require('crypto').createHash('md5').update(fs.readFileSync(f)).digest('hex');
const srcOf = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const FILES = [...new Set(HOOKS.map((h) => h.file))];

// ---- T1 -------------------------------------------------------------------------------------------------
{
  const bad = [];
  for (const h of HOOKS) { const s = applyHooks(srcOf(h.file), [h.id], h.file).state[h.id]; if (!['áp', 'có sẵn'].includes(s)) bad.push(`${h.id}: ${s}`); }
  check(`T1 ${HOOKS.length} móc: mỗi móc thấy đúng một lần dòng gốc (hoặc đã áp sẵn) trong ${FILES.join(', ')}`, bad.length === 0, bad.length ? bad.join(' · ') : HOOKS.map((h) => `${h.id} ${h.required ? 'bắt buộc' : 'tuỳ chọn'}`).join(' · '));
}
// ---- T2 + T3: áp trên bản sao trong thư mục tạm -----------------------------------------------------------
{
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'hq-outfit-hooks-'));
  const all = hookIdsFromEnv({ OUTFIT_HOOKS: 'all' });
  const once = FILES.map((f) => applyHooks(srcOf(f), all, f));
  const okOnce = once.every((r, i) => Object.values(r.state).every((s) => s === 'áp' || s === 'có sẵn') && Object.keys(r.state).length === HOOKS.filter((h) => h.file === FILES[i]).length);
  const twice = once.map((r, i) => applyHooks(r.source, all, FILES[i]));
  const okTwice = twice.every((r) => Object.values(r.state).every((s) => s === 'có sẵn'));
  check('T2 áp vào bản sao: mọi móc «áp»; áp lần hai → toàn bộ «có sẵn» (không nhân đôi)', okOnce && okTwice, once.map((r, i) => `${path.basename(FILES[i])} ${Object.values(r.state).filter((s) => s === 'áp').length}/${Object.keys(r.state).length} áp`).join(' · '));
  const syntax = FILES.map((f, i) => {
    const out = path.join(tmp, path.basename(f).replace(/\.js$/, '.hooked.mjs'));
    fs.writeFileSync(out, once[i].source);
    // import tương đối './x.js' vẫn hợp lệ để --check (chỉ kiểm cú pháp, không nạp)
    const r = spawnSync(process.execPath, ['--check', out], { encoding: 'utf8' });
    return { f, ok: r.status === 0, msg: (r.stderr || '').split('\n').filter(Boolean).slice(0, 3).join(' | ') };
  });
  check('T3 mã đã móc hợp lệ cú pháp (node --check) cho từng file', syntax.every((s) => s.ok), syntax.map((s) => `${path.basename(s.f)} ${s.ok ? 'OK' : 'LỖI ' + s.msg}`).join(' · '));
  const before = FILES.map(md5);
  // T5: CLI trên thư mục tạm có cấu trúc như repo (copy 2 file + hooks)
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'hq-outfit-cli-'));
  // «bản gốc» = file thật có gỡ ngược các móc ĐÃ ÁP (cây chính đã nối điểm móc từ 26/11 18:45) — T5 mô phỏng từ trạng thái CHƯA áp
  const origOf = (f) => { let s = srcOf(f); const crlf = s.includes('\r\n'); for (const h of HOOKS.filter((x) => x.file === f)) { const rep = h.replace.replace(/\r?\n/g, crlf ? '\r\n' : '\n'); if (s.includes(rep)) s = s.split(rep).join(h.find); } return s; };
  const allIds = hookIdsFromEnv({ OUTFIT_HOOKS: 'all' });
  for (const f of FILES) { fs.mkdirSync(path.dirname(path.join(tmpRoot, f)), { recursive: true }); fs.writeFileSync(path.join(tmpRoot, f), origOf(f)); }
  fs.mkdirSync(path.join(tmpRoot, 'scripts'), { recursive: true });
  fs.copyFileSync(SELF, path.join(tmpRoot, 'scripts', 'test-game-outfit-hooks.mjs'));
  fs.copyFileSync(path.join(ROOT, 'scripts/outfit-hooks.mjs'), path.join(tmpRoot, 'scripts', 'outfit-hooks.mjs'));
  const run = (args) => spawnSync(process.execPath, [path.join(tmpRoot, 'scripts', 'outfit-hooks.mjs'), ...args], { encoding: 'utf8' });
  const c0 = run(['--check']), a0 = run(['--apply']);
  const untouched = FILES.every((f, i) => md5(path.join(ROOT, f)) === before[i]) && FILES.every((f) => fs.readFileSync(path.join(tmpRoot, f), 'utf8') === origOf(f));
  const a1 = run(['--apply', '--i-hold-the-row']);
  const applied = FILES.every((f, i) => fs.readFileSync(path.join(tmpRoot, f), 'utf8') === applyHooks(origOf(f), allIds, f).source);
  const c1 = run(['--check']), a2 = run(['--apply', '--i-hold-the-row']);
  const stable = FILES.every((f, i) => fs.readFileSync(path.join(tmpRoot, f), 'utf8') === once[i].source);
  check('T5 CLI: --check thoát 1 khi chưa áp · --apply thiếu cờ → thoát 2 và KHÔNG ghi · --apply --i-hold-the-row áp đúng = applyHooks · --check thoát 0 khi đã áp · áp lần hai không đổi · file THẬT của repo không bị ghi', c0.status === 1 && a0.status === 2 && untouched && a1.status === 0 && applied && c1.status === 0 && a2.status === 0 && stable, `--check ${c0.status} → ${c1.status} · --apply thiếu cờ ${a0.status} · áp ${a1.status}/${a2.status} · file repo nguyên vẹn: ${FILES.every((f, i) => md5(path.join(ROOT, f)) === before[i])}`);
  fs.rmSync(tmp, { recursive: true, force: true }); fs.rmSync(tmpRoot, { recursive: true, force: true });
}
// ---- T4: hàm trong accessories.js -----------------------------------------------------------------------
{
  const drawn = [];
  const ctx = new Proxy({}, { get: (_, k) => (k === 'canvas' ? null : (...a) => { if (k === 'fillText') drawn.push(a[0]); return { addColorStop() {} }; }), set: () => true });
  const canvas = () => ({ width: 300, height: 150, tagName: 'CANVAS', style: {}, getContext: () => ctx });
  const el = () => ({ style: {}, setAttribute() {}, appendChild() {}, classList: { add() {} }, dataset: {} });
  globalThis.document = { createElement: (t) => (t === 'canvas' ? canvas() : el()), createElementNS: () => el(), documentElement: el(), body: el(), head: el(), addEventListener() {}, removeEventListener() {} };
  globalThis.window = globalThis; globalThis.navigator ??= { language: 'vi' };
  try { globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} }; } catch (e) { /* có sẵn */ }
  const AC = await import(pathToFileURL(path.join(ROOT, 'src/game/accessories.js')).href);
  const THREE = require('three');
  const okFn = typeof AC.createTrailFx === 'function' && typeof AC.createBoltFx === 'function';
  let detail = 'thiếu hàm', okRun = false;
  if (okFn) {
    // số ngẫu nhiên XÁC ĐỊNH (mulberry32) để test ổn định — tia sét chớp ngẫu nhiên từng con
    const rnd = Math.random; let seed = 20261126;
    Math.random = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    try {
      const vis = (g) => g.children.filter((c) => c.visible).length;
      const trail = AC.createTrailFx('trail_lua', '#ff7a2a');
      const a = new THREE.Vector3(0, 0, 0), b = new THREE.Vector3(0, 0, 0.31);
      trail.userData.outfitTrail(0.016, 0, a, true); trail.userData.outfitTrail(0.016, 0.016, b, true);
      const alive = vis(trail);                                        // ≥ 2 hạt / 0,31 m (cách nhau 16 cm; sinh hạt NGAY khi bắt đầu đi)
      const still = trail.visible;                                     // còn vệt ngay sau khi dừng (hòa dần, không tắt đột ngột)
      const fade = []; for (let i = 0; i < 14; i++) { trail.userData.outfitTrail(0.1, 0.1 * (i + 1), b, false); fade.push(vis(trail)); }
      const gone = trail.children.every((c) => !c.visible) && !trail.visible;
      const fades = fade[0] >= alive - 1 && fade.some((n, i) => i > 0 && n < fade[i - 1]);   // số hạt giảm dần rồi hết
      const idle = AC.createTrailFx('trail_may', '#ffffff'); idle.userData.outfitTrail(0.016, 0, a, true); for (let i = 0; i < 20; i++) idle.userData.outfitTrail(0.016, i * 0.016, a, true);
      const idleNone = vis(idle) === 0;                                // đứng yên: không phát hạt
      const may = AC.createTrailFx('trail_may', '#ffffff'); for (let i = 0; i < 30; i++) may.userData.outfitTrail(0.016, i * 0.016, new THREE.Vector3(0, 0, i * 0.08), true);
      const puffs = vis(may);                                          // đi 2,4 m → từng cụm mây rời nhau (cách 36 cm), không phải 1 đường liền
      const meanY = (g) => { const v = g.children.filter((c) => c.visible); return v.length ? v.reduce((s, c) => s + c.position.y, 0) / v.length : NaN; };
      const gr = AC.createTrailFx('trail_may', '#ffffff'), fl = AC.createTrailFx('trail_may', '#ffffff');
      for (let i = 0; i < 12; i++) { const w = new THREE.Vector3(0, 2, i * 0.1); gr.userData.outfitTrail(0.016, i * 0.016, w, true, false); fl.userData.outfitTrail(0.016, i * 0.016, w, true, true); }
      const flyDrop = meanY(gr) - meanY(fl);                           // đang bay: vệt thấp hơn chân 0,5 m (như vệt cũ)
      const bolt = AC.createBoltFx('#d9c4ff'); const lits = []; for (let i = 0; i < 240; i++) { bolt.userData.outfitBolt(0.016 * (i + 1), true); lits.push(vis(bolt)); }
      const maxLit = Math.max(...lits), minLit = Math.min(...lits), kinds = new Set(lits).size, allOn = lits.filter((n) => n === bolt.children.length).length;
      for (let i = 0; i < 80; i++) bolt.userData.outfitBolt(4 + 0.05 * i, false); const dark = vis(bolt) === 0;
      okRun = alive >= 2 && still && fades && gone && idleNone && puffs >= 4 && puffs < may.children.length && flyDrop > 0.4 && flyDrop < 0.6 && maxLit >= 8 && minLit === 0 && kinds >= 3 && allOn < lits.length / 4 && dark;
      detail = `vệt lửa: ${alive} hạt / 0,31 m · còn vệt sau khi dừng: ${still ? 'có' : 'không'} · tan dần ${fade.join('→')} · đứng yên: ${idleNone ? 'không phát' : 'VẪN PHÁT'} hạt · vệt mây: ${puffs}/${may.children.length} cụm sau 2,4 m · bay thấp hơn chạy ${flyDrop.toFixed(2)} m · tia sét: ${bolt.children.length} dải, chớp ${minLit}…${maxLit} dải (${kinds} trạng thái, cùng sáng hết ${allOn}/${lits.length} khung), tắt khi hết linh khí: ${dark ? 'đúng' : 'KHÔNG'}`;
    } finally { Math.random = rnd; }
  }
  check('T4 accessories.js có createTrailFx + createBoltFx, chạy được trong Node (vệt phát hạt ngay khi bắt đầu đi, theo quãng đường; hòa dần khi dừng; đứng yên không phát; bay thì thấp hơn 0,5 m; 3 tia sét chớp riêng từng tia)', okFn && okRun, detail);
}
// ---- T6: plugin Vite ------------------------------------------------------------------------------------
{
  const pl = vitePlugin(hookIdsFromEnv({ OUTFIT_HOOKS: 'all' }));
  const p = (f) => path.join(ROOT, f).replace(/\\/g, '/');
  const a = pl.load(p('src/game/effects.js')), b = pl.load(p('src/game/render3d.js') + '?t=1'), c = pl.load(p('src/game/accessories.js'));
  const ok = typeof a === 'string' && a.includes('createTrailFx(skins.trail') && a.includes('outfitTrail(dt, t, world, trail.visible, flying)') && a.includes('outfitBolt(t, motes.visible)') && typeof b === 'string' && b.includes('(!p.flying || !!cos.hand)') && c === null && pl.name === 'outfit-hooks';
  check('T6 plugin Vite: phục bản đã móc cho effects.js + render3d.js trong bộ nhớ, không đụng file khác', ok, `effects.js ${typeof a === 'string' ? a.length : a} · render3d.js ${typeof b === 'string' ? b.length : b} · accessories.js → ${c}`);
}

console.log(`\nKẾT QUẢ test-game-outfit-hooks: ${total - failed}/${total} PASS`);
process.exit(failed ? 1 : 0);
