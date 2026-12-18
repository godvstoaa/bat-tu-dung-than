// ============================================================================
//  SERVER KIỂM RIÊNG cho việc «đốm tối trên thảm» (hồi quy 26/11/2026): y như vite.config.js của repo, chỉ thêm một
//  middleware phục `public/models/flora-grass.glb` TỪ MỘT FILE KHÁC khi file cờ `output/flora-char-2026-11-25/grass2/dots/fix/USE_VARIANT`
//  có mặt — để so «lá gốc | lá biến thể» trong game mà KHÔNG ghi file của người khác (flora-grass.glb thuộc phiên chính).
//    node node_modules/vite/bin/vite.js --config scripts/flora-dots.vite.config.mjs --host 127.0.0.1 --port 5321 --strictPort
//  Biến thể mặc định: grass2/dots/fix/flora-grass.glb (đổi bằng FLORA_GRASS_GLB=<đường dẫn>). Không có file cờ → phục file gốc.
// ============================================================================
import base from '../vite.config.js';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve } from 'node:path';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const FLAG = join(ROOT, 'output/flora-char-2026-11-25/grass2/dots/fix/USE_VARIANT');
const VARIANT = resolve(process.env.FLORA_GRASS_GLB || join(ROOT, 'output/flora-char-2026-11-25/grass2/dots/fix/flora-grass.glb'));

function variantPlugin() {
  let served = 0;
  return {
    name: 'flora-dots-variant', apply: 'serve',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const u = (req.url || '').split('?')[0];
        if (!/\/models\/flora-grass\.glb$/.test(u) || !existsSync(FLAG)) return next();
        const buf = readFileSync(VARIANT);
        served++;
        console.log(`[flora-dots] phục BIẾN THỂ ${VARIANT} (${buf.length} B, lần ${served}) thay flora-grass.glb`);
        res.setHeader('Content-Type', 'model/gltf-binary');
        res.setHeader('Content-Length', String(buf.length));
        res.setHeader('Cache-Control', 'no-store');
        res.end(buf);
      });
    },
  };
}

export default async (env) => {
  const cfg = await base(env);
  return { ...cfg, plugins: [variantPlugin(), ...(cfg.plugins || [])] };
};
