// ============================================================================
//  Loader Node: phục `src/game/map-ui.js` / `src/game/main.js` ĐÃ MÓC trong bộ nhớ cho test node thuần
//  (scripts/test-game-maps.mjs gọi module.register trước khi import) — cùng applyHooks với plugin Vite,
//  nên test kiểm đúng đoạn mã phiên chủ sẽ áp. URL có `?orig=` → phục NGUYÊN BẢN (để so sánh trước / sau).
//    import { register } from 'node:module'; register('./interior-map-node-loader.mjs', import.meta.url);
// ============================================================================
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { applyHooks, HOOKS } from './interior-map-hooks.mjs';

const FILES = new Map();
for (const h of HOOKS) FILES.set(h.file, [...(FILES.get(h.file) || []), h.id]);   // file → các móc của riêng file đó

export async function load(url, context, next) {
  if (!url.startsWith('file:')) return next(url, context);
  const [clean, query] = url.split('?');
  const hit = [...FILES.keys()].find((f) => clean.endsWith('/' + f) || clean.endsWith('/' + f.replace(/\//g, '\\')));
  if (!hit) return next(url, context);
  const src = readFileSync(fileURLToPath(clean), 'utf8');
  if (query && query.startsWith('orig=')) { // «bản gốc» = file thật có gỡ ngược các móc ĐÃ ÁP (cây chính đã nối điểm móc từ 25/11 23:05) — để test so trước / sau vẫn đúng
    let orig = src;
    for (const id of FILES.get(hit)) {
      const h = HOOKS.find((x) => x.id === id), rep = h.replace.replace(/\r?\n/g, src.includes('\r\n') ? '\r\n' : '\n');
      if (orig.includes(rep)) orig = orig.split(rep).join(h.find);
    }
    return { source: orig, format: 'module', shortCircuit: true };
  }
  const r = applyHooks(src, FILES.get(hit)), bad = Object.entries(r.state).filter(([, s]) => s === 'KHÔNG THẤY DÒNG GỐC').map(([k]) => k);
  if (bad.length) throw new Error(`[interior-map-node-loader] móc ${bad.join(', ')} không thấy dòng gốc trong ${hit} — chạy: node scripts/interior-map-hooks.mjs --print`);
  return { source: r.source, format: 'module', shortCircuit: true };
}
