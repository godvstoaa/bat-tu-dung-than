// ============================================================================
//  MÀN CHỜ KHI VÀO GAME (FEEDBACK_LOG 25/11: «load lâu, màn loading cứng và xấu»).
//  Thay ô đặc một dòng chữ bằng la bàn Bát Quái + 8 nấc tiến trình + lời nhẫn thay đổi. MỌI chuyển động
//  chỉ dùng transform / opacity (lớp compositor) nên vẫn chạy khi luồng chính bị chặn 3–27 s lúc dựng cảnh
//  (đo 25/11: desktop chờ 15,3 s, điện thoại mô phỏng 80 s — output/flora-char-2026-11-25/loading/).
//  KHÔNG đổi luật của game: `#hq-loading` vẫn là nguồn sự thật (game tự ghi chữ, tự ẩn, tự hiện nút khi lỗi);
//  lớp này chỉ che lên và lấy lại chữ qua MutationObserver. Trong `#hq-loading` có nút → tự né ra.
//  Cú bấm «bước qua cổng» bị chặn lại đúng 2 khung hình: kịp VẼ màn chờ trước khi create3D chặn luồng chính.
// ============================================================================
import './loading.css';
import { tx } from '../i18n.js';

const TRI = ['☰', '☱', '☲', '☳', '☴', '☵', '☶', '☷']; // Càn · Đoài · Ly · Chấn · Tốn · Khảm · Cấn · Khôn
// chữ màn nạp của game → nấc thứ mấy (1…8). Văn bản lạ (ngôn ngữ khác) → tiến thêm một nấc, không lùi.
const STAGES = [
  [/núi sông|mountain|山川|山水/i, 2], [/trồng rừng|forest|树|林/i, 3], [/địa hình quanh bạn|terrain|地形/i, 4],
  [/sơn môn|son mon|山门/i, 5], [/va chạm|collision|碰撞/i, 5], [/ánh sáng|light|光/i, 6], [/sắp xong|almost|即将|快/i, 8],
  [/dựng huyền quán|building|huyền quán|玄观/i, 1],
];
const TIPS = [
  'Lá số vẽ người, người vẽ lại vận mình.',
  'Tọa sơn hướng thủy: sau lưng có núi, trước mặt có nước.',
  'Dụng thần là hành cần bổ; Kỵ thần là hành nên giữ mình.',
  'Trong thành Bát Quái, mỗi phủ một thế đất, một cách cục.',
];
const dial = () => {
  const tri = TRI.map((t, i) => `<text class="fx-tri" x="100" y="27" transform="rotate(${i * 45} 100 100)">${t}</text>`).join('');
  const dots = TRI.map((_, i) => { const a = (i * 45 - 90) * Math.PI / 180; return `<i style="--x:${(Math.cos(a) * 112).toFixed(1)}px;--y:${(Math.sin(a) * 112).toFixed(1)}px"></i>`; }).join('');
  return `<div class="hq-loadfx-dial"><svg viewBox="0 0 200 200" aria-hidden="true">
    <g class="fx-ring"><circle class="fx-line" cx="100" cy="100" r="88"/><circle class="fx-line thin" cx="100" cy="100" r="64"/>${tri}</g>
    <g class="fx-yin"><circle class="fx-yy" cx="100" cy="100" r="45"/><path class="fx-dark" d="M100 55a45 45 0 0 1 0 90a22.5 22.5 0 0 1 0-45a22.5 22.5 0 0 0 0-45z"/><circle class="fx-dark" cx="100" cy="77.5" r="7"/><circle class="fx-light" cx="100" cy="122.5" r="7"/></g>
    </svg><div class="hq-loadfx-dots">${dots}</div></div>`;
};

/** Gắn màn chờ mới. `root` = `.hq-root` (cha của cả cổng và game) để hiện được ngay cả lúc game còn ẩn.
 *  Công tắc tắt (đo A/B và chốt an toàn): `?loadfx=off` hoặc localStorage `huyenquan:loadfx` = `off`. */
export function installLoadingExperience(root) {
  const game = root.querySelector('.hq-game'), ld = game?.querySelector('#hq-loading');
  if (!game || !ld) return null;
  if (/loadfx=off/.test(location.search) || (() => { try { return localStorage.getItem('huyenquan:loadfx') === 'off'; } catch (e) { return false; } })()) return null;
  const fx = document.createElement('div');
  fx.className = 'hq-loadfx'; fx.hidden = true; fx.setAttribute('role', 'status');
  fx.innerHTML = `<div class="hq-loadfx-bg" aria-hidden="true"><i></i><i></i><i></i></div>
    <div class="hq-loadfx-card">${dial()}<h2 class="hq-loadfx-brand">${tx('Huyền Quán')}</h2><p class="hq-loadfx-stage"></p>
    <p class="hq-loadfx-tips" aria-hidden="true">${TIPS.map((t) => `<span>${tx(t)}</span>`).join('')}</p><small class="hq-loadfx-count"></small></div>`;
  root.append(fx);
  const stageEl = fx.querySelector('.hq-loadfx-stage'), countEl = fx.querySelector('.hq-loadfx-count'), dots = [...fx.querySelectorAll('.hq-loadfx-dots i')];
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  let lit = 0, lastText = '', hideTimer = 0, replaying = false;
  const setStage = (text) => {
    if (!text || text === lastText) return;
    const hit = STAGES.find(([re]) => re.test(text));
    lit = Math.max(lit, hit ? hit[1] : Math.min(8, lit + 1));
    lastText = text;
    dots.forEach((d, i) => { d.classList.toggle('on', i < lit); d.classList.toggle('now', i === lit - 1 && lit < 8); });
    stageEl.classList.remove('swap'); void stageEl.offsetWidth; // khởi động lại hiệu ứng chữ
    stageEl.classList.add('swap'); stageEl.textContent = text;
    countEl.textContent = `${lit} / ${dots.length}`;
  };
  const show = () => { clearTimeout(hideTimer); fx.hidden = false; fx.classList.remove('is-out'); game.classList.add('loadfx'); };
  const hide = () => {
    if (fx.hidden || fx.classList.contains('is-out')) return;
    fx.classList.add('is-out'); game.classList.remove('loadfx');
    hideTimer = setTimeout(() => { fx.hidden = true; }, 700); // cùng nhịp mờ dần .65 s của #hq-loading
  };
  const sync = () => {
    if (ld.querySelector('button, a, input')) { hide(); return; } // game tự báo lỗi / thử lại → nhường chỗ
    if (ld.hidden || ld.classList.contains('hq-fadeout')) { hide(); return; }
    show(); setStage((ld.textContent || '').trim());
  };
  new MutationObserver(sync).observe(ld, { attributes: true, attributeFilter: ['hidden', 'class'], childList: true, characterData: true, subtree: true });
  sync();
  // chặn cú bấm vào cổng: vẽ màn chờ trước (2 khung hình) rồi phát lại cú bấm cho game
  const isEnter = (b) => !!b && (b.id === 'hq-enter' || b.id === 'hq-wear' || /bước qua cổng|enter the gate|跨过|進門|进门/i.test(b.textContent || ''));
  root.querySelector('.hq-gate')?.addEventListener('click', (e) => {
    const b = e.target.closest?.('button');
    if (replaying || !isEnter(b)) return;
    e.preventDefault(); e.stopImmediatePropagation();
    lastText = ''; lit = 0; show(); setStage('');
    requestAnimationFrame(() => requestAnimationFrame(() => { replaying = true; try { b.click(); } finally { replaying = false; } }));
  }, true);
  return { show, hide, setStage, get lit() { return lit; } };
}
