// ============================================================================
//  QUANG HỌC › THỢ GIẢI ẢNH NẾP VẢI (chạy trong Worker; không có Worker thì gọi thẳng `giai` ở luồng chính).
//  Vào: { k, url, co } — tệp WebP xám khổ 2,5R × R do scripts/quanghoc-nep.mjs ghi: ô nx (R×R) · ô ny (R×R) · ô độ hở nếp (R/2 × R/2).
//  Ra: RGBA8 co × co: R, G độ dốc · B độ hở (0 đáy nếp, 1 đỉnh nếp) · A = nx² + ny². Card màn hình lấy trung bình cả bốn kênh khi thu nhỏ,
//  nên ở mọi mức mip: A − (R² + G²) = phương sai độ dốc còn lại trong một điểm ảnh → shader cộng vào độ nhám (Toksvig 2005, LEAN 2010):
//  vải ở xa mờ dần thành mặt nhám chứ không phẳng bóng lại như nhựa.
//  Cùng thợ này còn nhận việc { dang: số, … }: độ đổi trọng số xương của một lưới (nguoi-phap.js).
// ============================================================================
import { lamDang } from './nguoi-phap.js';

/** D: điểm ảnh RGBA của tệp (chỉ đọc kênh đỏ), W: bề rộng tệp, R: cạnh ô nx */
export function dongGoi(D, W, R, co) {
  const s = R / co, n = s * s, o = new Uint8Array(co * co * 4), h = R >> 1, ho = (x, y) => D[(y * W + 2 * R + x) * 4];
  for (let y = 0, q = 0; y < co; y++) for (let x = 0; x < co; x++, q += 4) {
    let a = 0, b = 0, c = 0; for (let j = 0; j < s; j++) for (let i = 0, p = ((y * s + j) * W + x * s) * 4; i < s; i++, p += 4) { let u = D[p] / 127.5 - 1.00392157, v = D[p + R * 4] / 127.5 - 1.00392157; const l = u * u + v * v; if (l > 0.9) { const k = Math.sqrt(0.9 / l); u *= k; v *= k; } a += u; b += v; c += Math.min(l, 0.9); } // 128 = đúng 0 · nén WebP ở mép mảnh ảnh có khi đẩy (nx, ny) dài quá 1
    const fx = Math.min(Math.max((x + 0.5) * s / 2 - 0.5, 0), h - 1), fy = Math.min(Math.max((y + 0.5) * s / 2 - 0.5, 0), h - 1), x0 = fx | 0, y0 = fy | 0, x1 = x0 < h - 1 ? x0 + 1 : x0, y1 = y0 < h - 1 ? y0 + 1 : y0, u = fx - x0, v = fy - y0;
    o[q] = Math.round(a / n * 127.5 + 127.5); o[q + 1] = Math.round(b / n * 127.5 + 127.5); o[q + 2] = Math.round((ho(x0, y0) * (1 - u) + ho(x1, y0) * u) * (1 - v) + (ho(x0, y1) * (1 - u) + ho(x1, y1) * u) * v); o[q + 3] = Math.min(255, Math.round(c / n * 255));
  }
  return o;
}

export async function giai({ k, url, co }) {
  const r = await fetch(url); if (!r.ok) throw new Error(`${r.status} ${url}`); const b0 = await r.blob(), t0 = performance.now();
  const b = await createImageBitmap(b0, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }), W = b.width, R = b.height; if (W !== R * 2.5) throw new Error(`ảnh nếp sai khổ ${W}×${R}`);
  const cv = typeof OffscreenCanvas === 'undefined' ? Object.assign(document.createElement('canvas'), { width: W, height: R }) : new OffscreenCanvas(W, R), c = cv.getContext('2d', { willReadFrequently: true, alpha: false }); c.drawImage(b, 0, 0); b.close();
  const D = c.getImageData(0, 0, W, R).data; cv.width = cv.height = 0; const co2 = Math.min(co, R), data = dongGoi(D, W, R, co2); return { k, co: co2, data, ms: performance.now() - t0 };
}

function lamViec(d) { let o; try { o = lamDang(d); } catch (x) { globalThis.postMessage({ dang: d.dang, loi: String(x?.message || x).slice(0, 200) }); return; } o.dang = d.dang; globalThis.postMessage(o, [o.T.buffer, o.B.buffer, ...(o.X ? [o.X.buffer] : [])]); }
if (typeof WorkerGlobalScope !== 'undefined' && globalThis instanceof WorkerGlobalScope) globalThis.onmessage = (e) => e.data.dang ? lamViec(e.data) : giai(e.data).then((o) => globalThis.postMessage(o, [o.data.buffer]), (x) => globalThis.postMessage({ k: e.data?.k, loi: String(x?.message || x).slice(0, 200) }));
