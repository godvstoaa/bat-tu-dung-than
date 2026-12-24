// ============================================================================
//  QUANG HỌC › CẦU CHÌ — máy này có dùng lớp mới không, và tự lùi khi máy không chạy nổi (docs/QUANG-HOC-MANIFEST.md §10.6)
//  · iPhone, iPad: chưa nghiệm thu trên máy thật nên mặc định TẮT (WORK_RULES §5.4). Thử bằng ?qh=on.
//  · Máy khác: mặc định BẬT. Ba việc sau thì về cách vẽ cũ trong 7 ngày rồi thử lại:
//      shader  — trình điều khiển từ chối một chương trình (vật đó sẽ vô hình);
//      ngucanh — mất ngữ cảnh đồ hoạ dù đã ở mức thấp;
//      sap     — hai lần liền trang bị đóng khi đang hiện (hệ điều hành thu hồi bộ nhớ: không có sự kiện nào báo).
//  · ?qh=on, ?qh=off luôn thắng. Không ghi được localStorage (chế độ riêng tư) thì không lùi, không tải lại: không thể lặp vô hạn.
//  Mô-đun không đụng three, không đụng DOM lúc nạp: ca kiểm chạy được bằng node.
// ============================================================================
export const LUI = 'huyenquan:qhlui', SONG = 'huyenquan:qhsong', HAN = 7 * 864e5, SO_SAP = 2;

const doc = (kho, k) => { try { return kho.getItem(k); } catch (e) { return null; } };
const ghi = (kho, k, v) => { try { if (v === null) kho.removeItem(k); else kho.setItem(k, v); return doc(kho, k) === v; } catch (e) { return false; } };

/** Đang trong hạn lùi? Trả lí do hoặc ''. Dấu hỏng, dấu ở tương lai (đổi giờ máy) coi như không có. */
export function dangLui(kho, gio) {
  try { const o = JSON.parse(doc(kho, LUI) || 'null'); return o && o.t <= gio && gio - o.t < HAN ? String(o.vi || '?') : ''; } catch (e) { return ''; }
}

/** Một lần duy nhất, lúc nạp trang: { bat, vi }. */
export function quyet({ qh = null, ios = false, kho = null, gio = Date.now() } = {}) {
  if (qh === 'off') return { bat: false, vi: 'qh=off' };
  if (qh === 'on') return { bat: true, vi: 'qh=on' };
  if (ios) return { bat: false, vi: 'iphone' };
  if (!kho) return { bat: true, vi: '' };
  if ((+doc(kho, SONG) || 0) >= SO_SAP) { ghi(kho, SONG, null); ghi(kho, LUI, JSON.stringify({ t: gio, vi: 'sap' })); }
  const vi = dangLui(kho, gio);
  return vi ? { bat: false, vi: 'lui:' + vi } : { bat: true, vi: '' };
}

/** Ghi dấu lùi. true: đã ghi được và trước đó chưa có dấu còn hạn, tức tải lại trang một lần là đổi được cách vẽ. */
export function lui(kho, vi, gio = Date.now()) {
  if (!kho || dangLui(kho, gio)) return false;
  return ghi(kho, LUI, JSON.stringify({ t: gio, vi }));
}

/** Dấu «đang chạy»: đặt khi trang đang hiện, xoá khi rời trang hoặc ẩn. Lần sau còn dấu = lần trước bị giết giữa chừng. Trả hàm gỡ. */
export function canhSong({ kho, win, tl }) {
  const truoc = +doc(kho, SONG) || 0, dat = () => ghi(kho, SONG, String(truoc + 1)), xoa = () => ghi(kho, SONG, null);
  const an = () => (tl.visibilityState === 'hidden' ? xoa() : dat());
  if (tl.visibilityState !== 'hidden') dat();
  win.addEventListener('pagehide', xoa); win.addEventListener('pageshow', an); tl.addEventListener('visibilitychange', an);
  return () => { win.removeEventListener('pagehide', xoa); win.removeEventListener('pageshow', an); tl.removeEventListener('visibilitychange', an); xoa(); };
}
