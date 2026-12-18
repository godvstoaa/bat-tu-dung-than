// ============================================================================
//  ĐIỂM MÓC của bản đồ theo vị trí (src/game/interior-map) vào file mà phiên khác đang giữ
//  (WORK_RULES §2/§3 — map-ui.js, main.js). File này KHÔNG tự sửa file lõi. Nó chỉ biết 3 việc:
//    node scripts/interior-map-hooks.mjs --check                          mỗi móc đã nằm trong file chưa
//    node scripts/interior-map-hooks.mjs --print                          in thay thế của từng móc
//    node scripts/interior-map-hooks.mjs --apply --i-hold-the-row         áp thật (chỉ ai đang giữ dòng §1 của việc này)
//  và xuất plugin Vite cho server KIỂM RIÊNG (scripts/interior-map-vite.config.mjs): phục bản đã móc trong Bộ
//  NHỚ, không ghi đĩa — để nghiệm thu trong game mà không đụng file của người khác.
//  Thiết kế: docs/designs/BAN-DO-BIET-PHU-VA-TANG-2026-11-25.md
// ============================================================================
import { readFileSync, writeFileSync, mkdirSync, copyFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const DOC = 'docs/designs/BAN-DO-BIET-PHU-VA-TANG-2026-11-25.md';
export const NOTE = ` // bản đồ theo vị trí (khuôn viên / tầng / phòng) — ${DOC}`;

/**
 * Mỗi móc: tìm NGUYÊN VĂN một dòng đang có, thay bằng dòng mới. Không tìm thấy → báo, không đoán.
 * `find` luôn là MỘT dòng (không chứa xuống dòng) nên khớp cả file LF lẫn CRLF; `replace` có thể nhiều dòng.
 */
export const HOOKS = [
  { id: 'U1', file: 'src/game/map-ui.js', title: 'import interiorMap', required: true,
    find: "import { estates } from './mansions.js';",
    replace: `import { estates } from './mansions.js';\nimport { interiorMap } from './interior-map/index.js';${NOTE}` },
  { id: 'U2', file: 'src/game/map-ui.js', title: 'drawMap: trong khuôn viên / phòng lưới → bản đồ nhỏ uỷ quyền cho interiorMap rồi return', required: true,
    find: "  const D = mapData(), { cx, cz, s, w, h } = view;",
    replace: "  if (opt.mini && interiorMap().covers(opt.player)) { interiorMap().drawMini(g, opt.player, view.w, view.h); return; } // trong khuôn viên / phòng lưới: bản đồ theo vị trí (interior-map)\n  const D = mapData(), { cx, cz, s, w, h } = view;" },
  { id: 'U3', file: 'src/game/map-ui.js', title: 'openMapScreen: trong khuôn viên / phòng lưới → mở bản đồ theo vị trí (cityOnly = quay về bản đồ thành phố)', required: true,
    find: "export function openMapScreen(root, ctx) {",
    replace: "export function openMapScreen(root, ctx, cityOnly = false) {\n  if (!cityOnly && interiorMap().covers(typeof ctx.player === 'function' ? ctx.player() : ctx.player)) return interiorMap().open(root, { player: typeof ctx.player === 'function' ? ctx.player : () => ctx.player, openCity: () => openMapScreen(root, ctx, true) }); // trong khuôn viên / phòng lưới: bản đồ theo vị trí (interior-map)" },
  { id: 'M1', file: 'src/game/main.js', title: 'import interiorMap', required: true,
    find: "import { estateByH, mansionAt } from './mansions.js';",
    replace: `import { estateByH, mansionAt } from './mansions.js';\nimport { interiorMap } from './interior-map/index.js';${NOTE}` },
  { id: 'M2', file: 'src/game/main.js', title: 'meWorld(): thêm cao độ chân y3 — tên trường PHẢI là `y3` (map-ui.js đọc `player.y` cho ghim Saga)', required: true,
    find: "  const meWorld = () => { const w = tileToWorld(player.x, player.y); return { x: w.x, z: w.z, h: player.h || 0 }; };",
    replace: "  const meWorld = () => { const w = tileToWorld(player.x, player.y); return { x: w.x, z: w.z, h: player.h || 0, y3: player.phys?.y3 ?? null }; };" },
  { id: 'M3', file: 'src/game/main.js', title: 'minimap: không tô đen khi ở chỗ bản đồ theo vị trí vẽ được (phòng lưới)', required: true,
    find: "if (me.x > ROOM_X0 - 40 && !meHeaven) {",
    replace: "if (me.x > ROOM_X0 - 40 && !meHeaven && !interiorMap().covers(me)) {" },
];

/** Áp các móc được chọn vào mã nguồn. Trả về mã mới + trạng thái từng móc (có sẵn / áp / không tìm thấy). */
export function applyHooks(source, ids = null) {
  let out = source;
  const state = {};
  const nl = source.includes('\r\n') ? '\r\n' : '\n'; // file CRLF → dòng thêm vào cũng CRLF
  for (const h of HOOKS) {
    if (ids && !ids.includes(h.id)) continue;
    const put = h.replace.replace(/\n/g, nl);
    if (source.includes(put)) state[h.id] = 'có sẵn'; // dòng mới đã nằm trong file (kể cả khi dòng mới chứa luôn dòng gốc)
    else if (!source.includes(h.find)) state[h.id] = 'KHÔNG THẤY DÒNG GỐC';
    else { out = out.replace(h.find, () => put); state[h.id] = 'áp'; }
  }
  return { source: out, state };
}

export const ALL_IDS = HOOKS.map((h) => h.id);
export const hookIdsFromEnv = (env = process.env) => {
  const v = (env.INTERIOR_MAP_HOOKS || ALL_IDS.join(',')).trim();
  return v.toLowerCase() === 'none' ? [] : v.split(',').map((s) => s.trim()).filter(Boolean);
};

/** Plugin Vite: phục file đã móc trong bộ nhớ (server kiểm riêng). Không ghi file nào. */
export function vitePlugin(ids = hookIdsFromEnv()) {
  const want = new Map();
  for (const h of HOOKS) if (ids.includes(h.id)) want.set(h.file, [...(want.get(h.file) || []), h.id]);
  const norm = (p) => p.split('?')[0].replace(/\\/g, '/').toLowerCase();
  return {
    name: 'interior-map-hooks', enforce: 'pre',
    load(id) {
      const p = norm(id), hit = [...want.keys()].find((f) => p.endsWith('/' + f) || p === norm(join(ROOT, f)));
      if (!hit) return null;
      const src = readFileSync(join(ROOT, hit), 'utf8'), r = applyHooks(src, want.get(hit));
      const bad = Object.entries(r.state).filter(([, s]) => s === 'KHÔNG THẤY DÒNG GỐC').map(([k]) => k);
      if (bad.length) console.warn(`[interior-map-hooks] không thấy dòng gốc của móc ${bad.join(', ')} trong ${hit} — phục nguyên bản`);
      return r.source;
    },
  };
}

if (process.argv[1] && norm0(process.argv[1]) === norm0(fileURLToPath(import.meta.url))) {
  const ids = hookIdsFromEnv();
  const files = [...new Set(HOOKS.filter((h) => ids.includes(h.id)).map((h) => h.file))];
  if (process.argv.includes('--apply')) {
    if (!process.argv.includes('--i-hold-the-row')) { console.error('Từ chối: chỉ ai đang giữ dòng việc «bản đồ biệt phủ / tầng» ở WORK_RULES §1 mới được --apply (thêm cờ --i-hold-the-row).'); process.exit(2); }
    let failed = 0;
    for (const f of files) {
      const p = join(ROOT, f), src = readFileSync(p, 'utf8');
      const mine = ids.filter((id) => HOOKS.find((h) => h.id === id)?.file === f); // CHỈ các móc của file này — móc file khác all vào đây thì luôn «không thấy dòng gốc» và chặn ghi cả hai file
      const r = applyHooks(src, mine);   // đọc lại NGAY trước khi ghi (§4.5)
      const todo = Object.values(r.state).filter((s) => s === 'áp').length;
      const bad = Object.entries(r.state).filter(([, s]) => s === 'KHÔNG THẤY DÒNG GỐC').map(([k]) => k);
      if (bad.length) { failed++; console.error(`${f}: KHÔNG ghi — móc ${bad.join(', ')} không thấy dòng gốc (file đã trôi, đọc lại rồi neo lại móc):`, JSON.stringify(r.state)); continue; }
      if (!todo) { console.log(f, JSON.stringify(r.state), '— đã có sẵn đủ'); continue; }
      const dir = join(ROOT, 'output/flora-char-2026-11-25/maps/backup');
      mkdirSync(dir, { recursive: true });
      copyFileSync(p, join(dir, f.replace(/[\\/]/g, '__') + '.' + new Date().toISOString().replace(/[:.]/g, '-') + '.bak'));
      writeFileSync(p, r.source); console.log(f, JSON.stringify(r.state), `— đã áp ${todo} móc (bản gốc lưu output/flora-char-2026-11-25/maps/backup/)`);
    }
    process.exit(failed ? 1 : 0);
  } else {
    let missing = 0;
    for (const f of files) {
      const r = applyHooks(readFileSync(join(ROOT, f), 'utf8'), ids);
      for (const h of HOOKS.filter((x) => ids.includes(x.id) && x.file === f)) {
        const s = r.state[h.id];
        console.log(`${h.id} ${h.required ? 'bắt buộc' : 'tuỳ chọn'} · ${h.file} · ${h.title} → ${s}`);
        if (s !== 'có sẵn') missing++;
        if (process.argv.includes('--print') && s !== 'có sẵn') console.log(`   - ${h.find}\n   + ${h.replace}`);
      }
    }
    console.log(missing ? `${missing} móc chưa áp` : 'đủ móc');
    if (process.argv.includes('--check')) process.exit(missing ? 1 : 0);
  }
}
function norm0(p) { return p.replace(/\\/g, '/').toLowerCase(); }
