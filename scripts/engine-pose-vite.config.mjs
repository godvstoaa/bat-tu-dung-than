// ============================================================================
//  engine-pose-vite.config.mjs — SERVER KIỂM RIÊNG của việc B «tỉ lệ tay · tư thế thủ tục» (cổng 5345).
//  Y như scripts/char-preview-vite.config.mjs (CHỈ ĐỌC — không sửa file người khác), khác đúng 1 điểm: phục ứng viên
//  của CẢ 4 rig, mỗi rig từ thư mục ứng viên riêng của nó:
//      output/flora-char-2026-11-25/charfix/arms/<rig>/candid/
//  Không ghi gì vào public/models. Request có header `x-char-preview: candidate` → bản ỨNG VIÊN; không header → public/models (BẢN GỐC).
//
//    node node_modules/vite/bin/vite.js --config scripts/engine-pose-vite.config.mjs --host 127.0.0.1 --port 5345 --strictPort
//    ENGINE_POSE_CAND=<gốc thư mục ứng viên>   (mặc định: output/flora-char-2026-11-25/charfix/arms)
//    ENGINE_POSE_RIGS=npc_nu,npc_villager,npc_ba,hero_f
//
//  Tắt watch + HMR, cache deps riêng trong Temp (không ghi node_modules/.vite dùng chung với server 5305).
// ============================================================================
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { charPreviewPlugin } from './char-preview-vite.config.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CAND = process.env.ENGINE_POSE_CAND ? path.resolve(process.env.ENGINE_POSE_CAND) : path.join(ROOT, 'output/flora-char-2026-11-25/charfix/arms');
const RIGS = (process.env.ENGINE_POSE_RIGS || 'npc_nu,npc_villager,npc_ba,hero_f').split(',').map((s) => s.trim()).filter(Boolean);

export default async (env) => {
  const base = await (await import('../vite.config.js')).default(env);
  const plugins = [];
  for (const r of RIGS) {
    const dir = path.join(CAND, r, 'candid');
    plugins.push(charPreviewPlugin(dir, [r]));
  }
  console.log(`[engine-pose] phục bản ỨNG VIÊN có header «x-char-preview: candidate» cho ${RIGS.join(', ')} từ ${CAND}/<rig>/candid`);
  return { ...base, cacheDir: process.env.ENGINE_POSE_CACHE || path.join(os.tmpdir(), 'hq-engine-pose-vite-cache'),
    server: { ...(base.server && typeof base.server === 'object' ? base.server : {}), watch: null, hmr: false }, plugins: [...plugins, ...(base.plugins || [])] };
};
