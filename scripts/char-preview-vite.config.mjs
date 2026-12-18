// ============================================================================
//  SERVER KIỂM RIÊNG cho pipeline sửa lưới nhân vật (scripts/char-*.mjs): y như vite.config.js của repo, chỉ thêm
//  một plugin phục `/models/<rig>*.glb` từ một thư mục ỨNG VIÊN (biến môi trường CHAR_PREVIEW_DIR) — để xem nhân vật
//  đã sửa TRONG GAME thật mà không ghi đè file trong public/models (WORK_RULES §1: GLB thật chỉ đổi ở bước cuối).
//  Không sửa file của người khác. Docs: docs/designs/NHAN-VAT-SUA-BLENDER-2026-11-25.md.
//
//    CHAR_PREVIEW_DIR=<thư mục ứng viên> node node_modules/vite/bin/vite.js --config scripts/char-preview-vite.config.mjs \
//        --host 127.0.0.1 --port 5309 --strictPort
//    CHAR_PREVIEW_RIGS=hero_m        (mặc định)  tiền tố rig được phục từ thư mục ứng viên
//    CHAR_PREVIEW_ALWAYS=1           (mặc định 0) mọi request lấy bản ứng viên
//
//  Một server — hai «nguồn» để chụp ảnh so sánh (scripts/char-shots.mjs):
//    · request KHÔNG kèm header  `x-char-preview: candidate` → Vite phục file trong public/models như thường (BẢN GỐC);
//    · request CÓ header (Playwright extraHTTPHeaders)     → trả file cùng tên trong thư mục ứng viên (BẢN MỚI).
//  Log server in MỖI file được phục từ ứng viên một lần kèm dung lượng (bằng chứng «model sizes served»).
//
//  Lưu ý: `virtual:model-files` (danh sách file GLB có thật) được tính LÚC KHỞI ĐỘNG từ public/models — thư mục
//  ứng viên chỉ được phục cho những tên ĐÃ có trong public/models (đúng quy tắc: đổi lưới, không thêm file mới).
// ============================================================================
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIR = process.env.CHAR_PREVIEW_DIR ? path.resolve(process.env.CHAR_PREVIEW_DIR) : null;
const RIGS = (process.env.CHAR_PREVIEW_RIGS || 'hero_m').split(',').map((s) => s.trim()).filter(Boolean);
const HDR = (process.env.CHAR_PREVIEW_HEADER || 'x-char-preview').toLowerCase();
const ALWAYS = process.env.CHAR_PREVIEW_ALWAYS === '1';

/** Plugin: chặn request `/models/<rig>*.glb` có header đánh dấu và trả file cùng tên trong thư mục ứng viên (thiếu → cho Vite phục bình thường). */
export function charPreviewPlugin(dir = DIR, rigs = RIGS, { header = HDR, always = ALWAYS, log = console.log } = {}) {
  const seen = new Set();
  return {
    name: 'char-preview', enforce: 'pre',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const m = /^\/models\/([^/?#]+\.glb)(?:[?#].*)?$/.exec(req.url || '');
        if (!m || !dir || !rigs.some((r) => m[1].startsWith(r))) return next();
        const ask = String(req.headers[header] || '').toLowerCase();
        if (!always && ask !== 'candidate' && ask !== '1') return next();
        const file = path.join(dir, m[1]);
        if (!fs.existsSync(file)) return next();
        const st = fs.statSync(file);
        res.setHeader('Content-Type', 'model/gltf-binary');
        res.setHeader('Content-Length', st.size);
        res.setHeader('Cache-Control', 'no-store');
        if (!seen.has(m[1])) { seen.add(m[1]); log(`[char-preview] phục bản ỨNG VIÊN /models/${m[1]}  ${st.size} B  (từ ${dir})`); }
        fs.createReadStream(file).pipe(res);
      });
    },
    served: () => [...seen],
  };
}

export default async (env) => {
  const base = await (await import('../vite.config.js')).default(env);
  // cache deps riêng trong Temp: không ghi lại node_modules/.vite (dùng chung với server 5305 của phiên chính).
  // TẮT watch + HMR: phiên chính đang sửa src/ liên tục → trang đo không bị nạp lại giữa chừng (mất window.__nv), chụp đúng cây nguồn lúc mở trang.
  const cfg = { ...base, cacheDir: process.env.CHAR_PREVIEW_CACHE || path.join(os.tmpdir(), 'hq-charfix-vite-cache'),
    server: { ...(base.server && typeof base.server === 'object' ? base.server : {}), watch: null, hmr: false }, plugins: [charPreviewPlugin(), ...(base.plugins || [])] };
  if (DIR) console.log(`[char-preview] bật: /models/{${RIGS.join(',')}}*.glb có header «${HDR}: candidate» lấy từ ${DIR}${ALWAYS ? ' (mọi request)' : ''}; request thường → public/models`);
  return cfg;
};
