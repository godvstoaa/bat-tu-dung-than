// ============================================================================
//  SERVER KIỂM RIÊNG của «Đạo Diễn Va Chạm»: y như vite.config.js của repo, chỉ thêm một plugin phục bản ĐÃ MÓC
//  trong bộ nhớ (scripts/impact-hooks.mjs) cho fx-juice.js · main.js · render3d.js · audio.js. Không ghi file của ai.
//    node node_modules/vite/bin/vite.js --config scripts/impact-vite.config.mjs --host 127.0.0.1 --port 5313 --strictPort
//    IMPACT_HOOKS=all (mặc định) · core (8 móc bắt buộc) · F1,F2,M1 · none  (tắt)
//  Trong trang: window.__impact (chỉ 127.0.0.1 / DEV) — API gọi tay + stats(). Tắt cả hệ: game.html?impact=off
// ============================================================================
import base from '../vite.config.js';
import { vitePlugin } from './impact-hooks.mjs';

export default async (env) => {
  const cfg = await base(env);
  return { ...cfg, plugins: [vitePlugin(), ...(cfg.plugins || [])] };
};
