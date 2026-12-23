// ============================================================================
//  QUANG HỌC › THỢ TRỒNG CÂY (chạy trong Worker): khung cành, lưới mọi biến thể, ảnh lá, ảnh vỏ của MỘT loài.
//  Vào: { id, kind, se, size, lite, n, la, vo } — ra: { id, cay: [{ near, mid, ww, stats }], la: byte RGBA đã lật sẵn | null, vo: byte RGBA | null, ms }
//  Trước nằm ở luồng chính: 22 loài × 3 biến thể chặn 2,2 giây lúc vào game (đo 23/12 bằng Profiler) — phần nặng nhất của Quang Học.
//  Luồng chính chỉ còn đẩy mảng lên card và chụp ảnh xa (moc.js). Không có Worker thì moc.js tự gọi các hàm này ở luồng chính.
// ============================================================================
import { KIND, growTree } from './moc-gen.js';
import { veLa, veVo } from './moc-tex.js';

export function trong({ kind, se, size, lite, n, la, vo }) {
  const t0 = performance.now(), K = KIND[kind], cay = []; for (let v = 0; v < n; v++) cay.push(growTree(kind, v + 1, { lite }));
  let L = null; if (la && typeof OffscreenCanvas !== 'undefined') { const g = new OffscreenCanvas(size, size).getContext('2d', { willReadFrequently: true }); if (g) { veLa(g, kind, K, se, size, true); L = g.getImageData(0, 0, size, size).data; } }
  return { cay, la: L, vo: vo ? veVo(K.bark) : null, ms: performance.now() - t0 };
}
const chuyen = (o) => [...o.cay.flatMap((c) => [c.near, c.mid]).flatMap((m) => [m.p, m.n, m.u, m.m, m.b, m.i]), ...(o.la ? [o.la] : []), ...(o.vo ? [o.vo] : [])].map((a) => a.buffer);

if (typeof WorkerGlobalScope !== 'undefined' && globalThis instanceof WorkerGlobalScope) globalThis.onmessage = (e) => { const id = e.data?.id; try { const o = trong(e.data); globalThis.postMessage({ id, ...o }, chuyen(o)); } catch (x) { globalThis.postMessage({ id, loi: String(x?.stack || x).slice(0, 600) }); } };
