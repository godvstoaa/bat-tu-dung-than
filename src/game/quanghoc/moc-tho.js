// ============================================================================
//  QUANG HỌC › THỢ TRỒNG CÂY (chạy trong Worker): khung cành, lưới mọi biến thể, ảnh lá, ảnh vỏ của MỘT loài.
//  Vào: { id, kind, se, size, lite, n, la, vo } — ra: { id, cay: [{ near, mid, ww, stats }], la: byte RGBA đã lật sẵn | null, bu: hệ số giữ độ phủ của 11 mức thu nhỏ, vo: byte RGBA | null, ms }
//  Nén BC3, làm sau khi đã vào game: { id, nen: { la: [kind, se, size] } } (vẽ lại ảnh lá, khỏi giữ bản thô 4 MB) hoặc { id, nen: { D, w, h, srgb } } (ảnh cây xa vừa chụp trên card) → { id, muc: các mức, ms }
//  Trước nằm ở luồng chính: 22 loài × 3 biến thể chặn 2,2 giây lúc vào game (đo 23/12 bằng Profiler) — phần nặng nhất của Quang Học.
//  Luồng chính chỉ còn đẩy mảng lên card và chụp ảnh xa (moc.js). Không có Worker thì moc.js tự gọi các hàm này ở luồng chính.
// ============================================================================
import { KIND, growTree } from './moc-gen.js';
import { anhLaByte, buPhu, veVo } from './moc-tex.js';
import { nenAnh } from './nen.js';

const anhLa = (kind, se, size, that) => (typeof OffscreenCanvas === 'undefined' ? null : anhLaByte(kind, KIND[kind], se, size, that));
export function trong({ kind, se, size, lite, n, la, vo }) {
  const t0 = performance.now(), K = KIND[kind], cay = []; for (let v = 0; v < n; v++) cay.push(growTree(kind, v + 1, { lite }));
  const D = la ? anhLa(kind, se, size) : null;
  return { cay, la: D, bu: D && buPhu(D, size), vo: vo ? veVo(K.bark, lite ? 128 : 256) : null, ms: performance.now() - t0 };
}
const chuyen = (o) => [...o.cay.flatMap((c) => [c.near, c.mid]).flatMap((m) => [m.p, m.n, m.u, m.m, m.b, m.i]), ...(o.la ? [o.la] : []), ...(o.vo ? [o.vo] : [])].map((a) => a.buffer);

if (typeof WorkerGlobalScope !== 'undefined' && globalThis instanceof WorkerGlobalScope) globalThis.onmessage = (e) => { const id = e.data?.id, a = e.data?.nen; try { if (a) { const t0 = performance.now(), D = a.la ? anhLa(...a.la, true) : a.D, muc = nenAnh(D, a.w || a.la[2], a.h || a.la[2], !!a.la || a.srgb); globalThis.postMessage({ id, muc, D: a.la ? null : D, ms: performance.now() - t0 }, [...muc.map((m) => m.data.buffer), ...(a.la ? [] : [D.buffer])]); return; } const o = trong(e.data); globalThis.postMessage({ id, ...o }, chuyen(o)); } catch (x) { globalThis.postMessage({ id, loi: String(x?.stack || x).slice(0, 600) }); } };
