// ============================================================================
//  SERVER KIỂM RIÊNG của bản đồ theo vị trí: y như vite.config.js của repo, chỉ thêm một plugin phục
//  `src/game/map-ui.js` + `src/game/main.js` ĐÃ MÓC trong bộ nhớ (scripts/interior-map-hooks.mjs).
//  Không ghi file của người khác. Cổng riêng của việc này: 5314 (WORK_RULES §1).
//    node node_modules/vite/bin/vite.js --config scripts/interior-map-vite.config.mjs --host 127.0.0.1 --port 5314 --strictPort
//    INTERIOR_MAP_HOOKS=U1,U2,U3,M1,M2,M3  (mặc định: tất cả) · INTERIOR_MAP_HOOKS=none  tắt
// ============================================================================
import base from '../vite.config.js';
import { vitePlugin } from './interior-map-hooks.mjs';

export default async (env) => {
  const cfg = await base(env);
  return { ...cfg, plugins: [vitePlugin(), ...(cfg.plugins || [])] };
};
