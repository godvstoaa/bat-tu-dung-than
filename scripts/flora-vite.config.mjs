// ============================================================================
//  SERVER KIỂM RIÊNG của hệ cỏ mới: y như vite.config.js của repo, chỉ thêm một plugin phục
//  `src/game/world3d.js` ĐÃ MÓC trong bộ nhớ (scripts/flora-hooks.mjs). Không ghi file của người khác.
//    node node_modules/vite/bin/vite.js --config scripts/flora-vite.config.mjs --host 127.0.0.1 --port 5306 --strictPort
//    FLORA_HOOKS=A1,A2      (mặc định) · FLORA_HOOKS=A1,A2,B   thêm móc «cỏ xa» · FLORA_HOOKS=none  tắt
// ============================================================================
import base from '../vite.config.js';
import { vitePlugin } from './flora-hooks.mjs';

export default async (env) => {
  const cfg = await base(env);
  return { ...cfg, plugins: [vitePlugin(), ...(cfg.plugins || [])] };
};
