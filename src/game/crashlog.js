import { getLocale } from './i18n.js';
// ============================================================================
//  NHẬT KÝ SẬP (docs/IOS-DICH-CHUYEN-MANIFEST.md §9) — iPhone (Safari) tự tải lại trang mỗi lần dịch chuyển; hai lần sửa theo
//  giả thuyết đo trên Chrome máy bàn không đỡ. Thu bằng chứng từ chính máy sập:
//   · crumb(s): ghi bước (dịch chuyển, nạp vùng, dựng phủ, biên dịch…) vào localStorage NGAY (WebKit chuyển ghi sang tiến trình lưu
//     trữ riêng → còn lại kể cả khi tiến trình trang bị iOS giết);
//   · nhịp sống mỗi giây trong 40 s sau dịch chuyển: số khung đã vẽ, khung dài nhất, hình / texture / shader / lưới trong cảnh —
//     nhịp ngừng trước khi chết = luồng chính treo (vòng lặp); nhịp đều tới phút cuối = bị đóng vì bộ nhớ / GPU;
//   · mất ngữ cảnh WebGL, lỗi JS, rời trang bình thường (pagehide) đều ghi lại.
//  Lần mở sau: phiên trước không kết thúc bình thường → hiện bảng «Nhật ký lần sập trước» (sao chép / đóng).
// ============================================================================
const KEY = 'huyenquan:crashlog', PREV = 'huyenquan:crashlog:prev';
const S = { t0: Date.now(), ua: navigator.userAgent.slice(0, 140), crumbs: [], end: null };
let dirty = false;
const now = () => ((Date.now() - S.t0) / 1000).toFixed(1);
// GHI KHÔNG ĐƯỢC THÌ PHẢI BIẾT (2026-11-23): người chơi gửi lại đúng nhật ký cũ hai lần — nghi bộ lưu của trang (~5 MB, chung với bản lưu
// game) đầy nên phiên mới không ghi đè được, lỗi bị nuốt im lặng. Giờ: lỗi → bỏ bản sao cũ (PREV), cắt bớt dòng, ghi lại; bảng hiện kết quả.
let saveErr = null, saveOk = 0;
function save() {
  dirty = false;
  for (let tries = 0; tries < 3; tries++) {
    try { localStorage.setItem(KEY, JSON.stringify(S)); saveOk++; saveErr = null; return; }
    catch (e) {
      saveErr = `${e?.name || 'lỗi'}`;
      try { localStorage.removeItem(PREV); } catch (e2) { /* */ }
      if (tries === 1) S.crumbs.splice(0, Math.max(0, S.crumbs.length - 30));
    }
  }
}
const storeKB = () => { let n = 0; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); n += (k.length + (localStorage.getItem(k) || '').length) * 2; } } catch (e) { /* */ } return Math.round(n / 1024); };
/** ghi một bước; quan trọng (dịch chuyển, mất ngữ cảnh, lỗi) thì lưu ngay, còn lại gộp theo nhịp */
export function crumb(s, important = false) {
  S.crumbs.push(`${now()}s ${s}`);
  if (S.crumbs.length > 120) S.crumbs.splice(0, S.crumbs.length - 120);
  if (important) save(); else dirty = true;
}
// trong cửa sổ sau dịch chuyển: mọi crumb đều lưu ngay (đó là lúc sập)
let hot = 0;
export const hotCrumb = (s) => { if (Date.now() < hot) { crumb(s); save(); } };
// việc lặp nhiều lần mỗi giây (biên dịch shader, ô đồ phố…): chỉ đếm, in gộp trong dòng nhịp
const counts = new Map();
export const hotCount = (k) => { if (Date.now() < hot) counts.set(k, (counts.get(k) || 0) + 1); };

// ---- phiên trước
let prev = null;
try {
  const raw = localStorage.getItem(KEY);
  if (raw) { const p = JSON.parse(raw); if (p && !p.end) prev = p; }
  localStorage.removeItem(PREV); // bản sao cũ (bản trước lưu thêm) — chiếm chỗ vô ích
} catch (e) { /* */ }
save();
// tải lại DO mất ngữ cảnh (render3d tự location.reload) vẫn tính là sập → không đánh dấu kết thúc bình thường
addEventListener('pagehide', () => { if (!S.crumbs.some((c) => /MẤT NGỮ CẢNH/.test(c))) S.end = 'pagehide'; crumb('rời trang'); save(); });
addEventListener('error', (e) => crumb(`LỖI KỊCH BẢN ${String(e.message).slice(0, 120)} @${String(e.filename || '').split('/').pop()}:${e.lineno}`, true));
addEventListener('unhandledrejection', (e) => crumb(`LỖI TÁC VỤ ${String(e.reason?.message || e.reason).slice(0, 120)}`, true));
document.addEventListener('visibilitychange', () => crumb(`ẩn/hiện: ${document.visibilityState}`, true));

// ---- nhịp sống
let stats = null, frames = 0, worst = 0, lastF = 0;
/** render3d gán hàm trả số đo đồ họa / cảnh (gọi mỗi giây trong cửa sổ nóng) */
export function setStatsProvider(fn) { stats = fn; }
export function frameTick() { const t = performance.now(); if (lastF) worst = Math.max(worst, t - lastF); lastF = t; frames++; }
let beat = 0;
setInterval(() => {
  if (dirty) save();
  if (document.hidden) return; // ở nền rAF dừng: nhịp «0 khung» mỗi 5 s đẩy dòng «ẩn/hiện: hidden» ra khỏi vùng đệm 120 dòng → tab bị dọn ở nền bị báo nhầm là sập (nhật ký 2026-11-25 15:08, Android)
  // ngoài cửa sổ nóng: vẫn ghi nhịp mỗi 5 s (lần 3: iPhone chết mà nhật ký chỉ có «vào 3D» — không biết chết lúc nào, làm gì)
  if (Date.now() >= hot && (++beat % 5 !== 0 || !stats)) return;
  let st = ''; try { st = stats ? stats() : ''; } catch (e) { st = 'lỗi thông số'; }
  const c = [...counts].map(([k, n]) => `${k} ×${n}`).join(', '); counts.clear();
  crumb(`nhịp: ${frames} khung, khung dài nhất ${Math.round(worst)} ms · ${st}${c ? ' · ' + c : ''}${posS ? ' · @' + posS : ''}`); save();
  frames = 0; worst = 0;
}, 1000);
/** gọi khi bắt đầu dịch chuyển: mở cửa sổ ghi dày 40 s */
// mọi đường dịch chuyển (xe ngựa, đi miễn phí, trạm, cửa, hồi sinh…) đều đi qua đây: vị trí nhảy > 150 m giữa hai khung
let px0 = null, pz0 = null, posS = '';
export function posTick(x, z) {
  posS = `${Math.round(x)},${Math.round(z)}`;
  if (px0 !== null && Math.hypot(x - px0, z - pz0) > 150 && Date.now() >= hot) travelStart(`nhảy vị trí ${Math.round(px0)},${Math.round(pz0)} → ${Math.round(x)},${Math.round(z)}`);
  px0 = x; pz0 = z;
}
export function travelStart(label) { hot = Date.now() + 40000; frames = 0; worst = 0; crumb(`DỊCH CHUYỂN → ${label}`, true); }

// ---- TỰ GỬI VỀ MÁY CHỦ (người chơi 2026-11-23: «tự gửi log về server, copy mệt») — POST /api/crashlog → worker/crashlog.js (KV)
let sent = null, panel = null; // sent: null đang gửi · true · chuỗi lỗi
const isCrash = (p) => { const vis = p.crumbs.filter((c) => /ẩn\/hiện/.test(c)).pop(); return !(vis && /hidden/.test(vis) && !p.crumbs.some((c) => /MẤT NGỮ CẢNH/.test(c))); };
function showSent() { const el = panel?.querySelector('[data-sent]'); if (el) el.textContent = sent === true ? '✓ Đã tự gửi về máy chủ — không cần sao chép' : sent ? `✗ Chưa gửi được (${sent}) — hãy bấm Sao chép` : 'Đang gửi về máy chủ…'; }
if (prev && isCrash(prev)) {
  const bundle = ([...document.scripts].map((x) => x.src).find((u) => /\/game-[^/]+\.js/.test(u)) || '').split('/').pop() || '?';
  fetch('/api/crashlog', { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ prev: { t0: prev.t0, ua: prev.ua, crumbs: prev.crumbs.slice(-150) }, cur: { t0: S.t0, bundle, saveOk: !!saveOk } }) })
    .then((r) => { sent = r.ok ? true : `lỗi ${r.status}`; }, () => { sent = 'lỗi mạng'; })
    .then(() => { crumb(`gửi nhật ký lần sập trước: ${sent === true ? 'được' : sent}`, true); showSent(); });
}
// ---- bảng nhật ký lần trước
export function showPrevious() {
  if (!prev) return;
  // thẻ bị iOS đóng khi đang ở nền (chuyển ứng dụng) không phải sập
  const vis = prev.crumbs.filter((c) => /ẩn\/hiện/.test(c)).pop();
  if (vis && /hidden/.test(vis) && !prev.crumbs.some((c) => /MẤT NGỮ CẢNH/.test(c))) return;
  const lost = prev.crumbs.some((c) => /MẤT NGỮ CẢNH/.test(c));
  const why = lost ? 'Mất ngữ cảnh đồ họa ba chiều (bộ xử lý đồ họa của trình duyệt) → trò chơi tự tải lại'
    : 'Trang bị đóng giữa chừng (hệ điều hành đóng thẻ, không có báo trước)';
  const d = document.createElement('div');
  d.style.cssText = 'position:fixed;inset:8px;z-index:99999;background:#14111ce8;color:#eee;border:1px solid #c9a24a;border-radius:10px;padding:10px;font:12px/1.35 ui-monospace,monospace;display:flex;flex-direction:column;gap:6px';
  const bundle = ([...document.scripts].map((x) => x.src).find((u) => /\/game-[^/]+\.js/.test(u)) || '').split('/').pop() || '?';
  const text = `Nhật ký lần sập trước\nNguyên nhân: ${why}\nMáy: ${prev.ua}\nMở lúc: ${new Date(prev.t0).toLocaleString(getLocale())}\n— phiên hiện tại: mở ${new Date(S.t0).toLocaleString(getLocale())}, bản ${bundle}, ghi nhật ký ${saveOk ? 'ĐƯỢC' : 'KHÔNG ĐƯỢC (' + saveErr + ')'}, bộ lưu trang ${storeKB()} KB\n\n${prev.crumbs.slice(-45).join('\n')}`;
  d.innerHTML = '<b style="font:600 14px system-ui;color:#f0c86a">Nhật ký lần sập trước</b><span data-sent style="font:600 13px system-ui;color:#9fd29f"></span>';
  panel = d; showSent();
  const pre = document.createElement('pre'); pre.style.cssText = 'flex:1;overflow:auto;margin:0;white-space:pre-wrap'; pre.textContent = text; d.appendChild(pre);
  const row = document.createElement('div'); row.style.cssText = 'display:flex;gap:8px';
  const btn = (t, f) => { const b = document.createElement('button'); b.textContent = t; b.style.cssText = 'flex:1;padding:10px;border-radius:8px;border:1px solid #c9a24a;background:#2a2233;color:#f0c86a;font:600 14px system-ui'; b.onclick = f; row.appendChild(b); return b; };
  const copy = btn('Sao chép', async () => { try { await navigator.clipboard.writeText(text); copy.textContent = 'Đã sao chép'; } catch (e) { copy.textContent = 'Không sao chép được — hãy chụp màn hình'; } });
  btn('Đóng', () => d.remove());
  d.appendChild(row);
  document.body.appendChild(d);
  pre.scrollTop = pre.scrollHeight; // bước cuối trước lúc sập ở dưới cùng — hiện sẵn
}
