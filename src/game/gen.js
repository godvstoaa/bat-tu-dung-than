// ============================================================================
//  Gọi Web Worker sinh thủ tục (gen.worker.js). Không có Worker / Worker lỗi (trình duyệt cũ,
//  thiếu OffscreenCanvas…) → tự chạy tại chỗ trên luồng chính, kết quả y hệt.
//  Lớp cỏ 0 của kết cấu mặt đất lấy từ tile bake Blender (ground-tile.js), tải trên luồng chính rồi gửi sang Worker.
// ============================================================================
import { DataUtils } from 'three';
import { groundLayersData, paveData, waterNormalData, setGenerator } from './ground-tex.js';
import { chunkData, treeList, depthData, flowData } from './terrain-mesh.js';
import { groundTile, turfTileSync } from './ground-tile.js';

const LOCAL = {
  ground: ([S, tile]) => groundLayersData(S, tile),
  pave: ([o]) => paveData(o),
  water: ([S]) => waterNormalData(S),
  chunk: ([cx, cz, seg]) => chunkData(cx, cz, seg),
  trees: () => treeList(),
  depth: ([DEP]) => ({ data: depthData(DEP, DataUtils.toHalfFloat), DEP }),
  flow: ([N]) => ({ data: flowData(N), N }),
};

// Máy từ 12 luồng: ba thợ (ô địa hình · kết cấu đất, nước, độ sâu · vị trí cây); từ 8 luồng: hai. Trước đây kết cấu đất, hàng trăm ô đồi, độ sâu nước, dòng chảy, vị trí cây xếp chung một hàng dù chẳng cái nào cần cái nào
// → màn nạp chờ tổng thời gian của tất cả. Ô địa hình luôn đi cùng MỘT thợ nên bản mới của một ô vẫn luôn tới sau bản cũ. Điện thoại, máy yếu: một thợ như cũ.
const NHAN = globalThis.navigator?.hardwareConcurrency || 4, SO_THO = NHAN < 8 || /iPhone|iPad|Android/i.test(globalThis.navigator?.userAgent || '') ? 1 : NHAN < 12 ? 2 : 3;
const thoCua = (op) => (op === 'chunk' ? 0 : Math.min(SO_THO - 1, op === 'trees' ? 2 : 1));
const worker = [null, null, null], nghi = [0, 0, 0]; let broken = typeof Worker === 'undefined';
/** Thợ phụ hết việc 4 giây thì nghỉ (mỗi thợ rảnh giữ khoảng 20 MB); có việc mới thì getWorker mở lại. Thợ 0 đắp ô địa hình suốt lúc chơi nên ở lại như bản cũ. */
const choNghi = (k) => { if (!k || [...waiting.values()].some((w) => thoCua(w.op) === k)) return; clearTimeout(nghi[k]); nghi[k] = setTimeout(() => { if (![...waiting.values()].some((w) => thoCua(w.op) === k)) { worker[k]?.terminate(); worker[k] = null; } }, 4000); };
let seq = 0;
const waiting = new Map();

function getWorker(op) {
  if (broken) return null;
  const k = thoCua(op);
  if (!worker[k]) {
    try {
      const W = (worker[k] = new Worker(new URL('./gen.worker.js', import.meta.url), { type: 'module' }));
      W.onmessage = (e) => {
        const { id, res, err } = e.data, w = waiting.get(id);
        if (!w) return;
        waiting.delete(id);
        if (err) { console.warn('[gen] worker lỗi, chạy tại chỗ:', w.op, err); w.resolve(LOCAL[w.op](w.args)); } else w.resolve(res);
        choNghi(k);
      };
      W.onerror = (e) => {
        console.warn('[gen] worker hỏng, chuyển về luồng chính:', e.message || e);
        broken = true; worker.fill(null);
        for (const [, w] of waiting) w.resolve(LOCAL[w.op](w.args));
        waiting.clear();
      };
    } catch (e) { broken = true; worker.fill(null); }
  }
  return worker[k];
}

// tile cỏ bake Blender (ground-tile.js): tải + giải mã MỘT lần trên luồng chính, bắt đầu ngay lúc nạp mô-đun.
// Job 'ground' chờ nó rồi gửi [S, tile] sang Worker; không có / hỏng / thiếu API → tile = null → lớp 0 về procedural cũ.
// Trong lúc 'ground' còn chờ tile, việc gửi sau nó tạm giữ rồi gửi tiếp theo đúng thứ tự — Worker vẫn làm 'ground'
// xếp trước như bản cũ (nếu để nó rơi xuống cuối hàng, màn nạp phải chờ thêm).
const tileP = groundTile();
let groundWaiting = false;
const held = [];
const flush = () => { for (const post of held.splice(0)) post(); };

/** gen('chunk', cx, cz, seg) → Promise<kết quả> */
export function gen(op, ...args) {
  if (op === 'ground') {
    const tile = turfTileSync();                                   // undefined = tile còn đang tải
    if (tile !== undefined) return send(op, [args[0], tile]);
    groundWaiting = true;
    return tileP.then((t) => { groundWaiting = false; const p = send(op, [args[0], t]); flush(); return p; });
  }
  if (!groundWaiting || thoCua(op) !== thoCua('ground')) return send(op, args);
  return new Promise((resolve) => held.push(() => resolve(send(op, args))));
}
function send(op, args) {
  const w = getWorker(op);
  if (!w) return new Promise((r) => setTimeout(() => r(LOCAL[op](args)), 0));
  return new Promise((resolve) => {
    const id = ++seq;
    waiting.set(id, { resolve, op, args });
    w.postMessage({ id, op, args });
  });
}
export const genBusy = () => waiting.size;

// vật liệu đá (ground-tex.js › stoneMaterial) sinh kết cấu qua Worker
setGenerator((op, o) => gen(op, o));
