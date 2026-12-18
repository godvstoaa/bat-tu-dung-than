// ============================================================================
//  src/ui/visual-sanctuary.js — BẢN ĐỒ MỆNH TRỰC QUAN & SƠN THỦY VẬN ĐỒ (60 FPS)
//  Giải quyết triệt để 2 bài toán lớn:
//    1. «App quá nhiều chữ»: Chế độ mặc định ✨ Trực quan · Ít chữ giúp người dùng
//       hiểu ngay bản thân, 5 trụ cột cuộc đời, vận 80 năm và hành động hôm nay
//       chỉ qua tranh Linh Tượng, Thiên Bàn Sống, Đồng Hồ Cung Tròn & câu chốt ≤ 22 từ;
//       thu gọn êm ái các đoạn luận dài bên dưới sau nút «📖 Xem luận giải chi tiết».
//    2. «Đồ họa thực sự WOW»:
//       - Tranh Lụa Khắc Vàng 10 Nhật Chủ (archetype-art.js)
//       - Thiên Bàn Ngũ Hành Sống (#astral-canvas) chạy 60 FPS với luồng hạt ánh sáng
//         Sinh/Khắc/Dụng Thần tương tác trực tiếp (tự tắt rAF khi cuộn qua -> 0 idle CPU)
//       - Bức tranh toàn cảnh «Sơn Thủy Vận Đồ 80 Năm» (千里江山運圖) có đỉnh núi vàng
//         ngọc biến thiên theo chính điểm Đại Vận + đèn trời Khổng Minh tương tác.
// ============================================================================

import { GAN, ZHI, WX_VI, TEN_GOD_VI } from '../engine/constants.js';
import { WX_REMEDY } from '../engine/remedy.js';
import { analyzeWealthStar } from '../engine/wealth-star.js';
import { analyzeCareerStar } from '../engine/career-star.js';
import { analyzeSpouseStar } from '../engine/spouse-star.js';
import { analyzeHealth } from '../engine/health-analysis.js';
import { WX_PAL } from './battu-graphics.js';
import { getArchetypeInfo, renderArchetypeSvg } from './archetype-art.js';
import { ensureCardVisible } from './studio-shell.js';

const _esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
));

const FRIENDLY_MODE_KEY = 'bazi-friendly-mode';
const WX_ORDER = ['木', '火', '土', '金', '水'];
const WX_GEN = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };

// Các thẻ biểu đồ trực quan / thẻ trích dẫn cốt lõi KHÔNG thu gọn để luôn sắc nét & tương thích 100% kiểm thử
const DIGEST_EXEMPT_IDS = new Set([
  'verdict', 'pillars', 'wuxing', 'five-dim-radar', 'sensitivity',
  'month-calendar', 'decade-curve', 'reasoning-hero', 'classic',
  'qianli', 'remedy', 'remedy-fate', 'chenggu', 'sanshishu',
  'heluo', 'guiguzi', 'qiuqian', 'library', 'amta',
]);

let _astralCleanup = null;
let _friendlyOn = true;

export function isFriendlyMode() {
  return _friendlyOn;
}

export function setFriendlyMode(on, { persist = true } = {}) {
  _friendlyOn = !!on;
  if (typeof document !== 'undefined') {
    document.body.classList.toggle('mode-friendly', _friendlyOn);
    document.querySelectorAll('[data-friendly-toggle]').forEach((btn) => {
      const targetMode = btn.getAttribute('data-friendly-toggle');
      if (targetMode === 'toggle') {
        btn.setAttribute('aria-pressed', _friendlyOn ? 'true' : 'false');
        btn.innerHTML = _friendlyOn
          ? '✨ <span class="tb-cite-prefix">Chế độ: </span>Ít chữ'
          : '📜 <span class="tb-cite-prefix">Chế độ: </span>Chuyên sâu';
      } else {
        const active = (targetMode === 'friendly' && _friendlyOn) || (targetMode === 'deep' && !_friendlyOn);
        btn.classList.toggle('is-active', active);
        btn.setAttribute('aria-selected', active ? 'true' : 'false');
      }
    });
  }
  if (persist) {
    try { localStorage.setItem(FRIENDLY_MODE_KEY, _friendlyOn ? '1' : '0'); } catch (_) {}
  }
}

export function initFriendlyModeControls() {
  if (typeof document === 'undefined') return;
  let saved = '1';
  try {
    const raw = localStorage.getItem(FRIENDLY_MODE_KEY);
    if (raw === '0' || raw === '1') saved = raw;
  } catch (_) {}
  setFriendlyMode(saved !== '0', { persist: false });

  const tbBtn = document.getElementById('friendly-mode-btn');
  if (tbBtn && tbBtn.dataset.bound !== '1') {
    tbBtn.dataset.bound = '1';
    tbBtn.addEventListener('click', () => setFriendlyMode(!_friendlyOn));
  }
}

// ----------------------------------------------------------------------------
// 1. TÍNH 5 TRỤ CỘT CUỘC ĐỜI BẰNG TIẾNG VIỆT ĐỜI THƯỜNG (<= 22 TỪ / THẺ)
// ----------------------------------------------------------------------------
function _computeFiveDomains(R) {
  const yong = R.yong || {};
  const synScore = Math.round(Number(R.synthesis?.score) || 60);
  const dungVi = WX_VI[yong.primary] || 'Thổ';
  const hyVi = WX_VI[yong.xi] || '';
  const rem = WX_REMEDY[yong.primary] || {};

  // 1. Tài Lộc
  let wScore = synScore;
  let wBadge = 'Ổn định';
  let wLine = 'Tích lũy bền qua chuyên môn vững; ưu tiên quản trị dòng tiền rõ ràng.';
  let wChips = [`Hành trợ tài: ${dungVi}`, 'Tích lũy đều', 'Tránh nóng vội'];
  try {
    const ws = analyzeWealthStar(R);
    wScore = Math.max(32, Math.min(95, Math.round(
      54 + (ws.isYong ? 18 : 0) - (ws.isJi ? 12 : 0)
      + (ws.bodyCanHold ? 10 : -4)
      + (ws.strength === 'vượng' ? 8 : ws.strength === 'vừa' ? 4 : -2),
    )));
    wBadge = wScore >= 74 ? 'Tài khí vượng' : wScore >= 56 ? 'Tích lũy bền' : 'Cần giữ chặt ví';
    wLine = ws.isYong && ws.bodyCanHold
      ? 'Dòng tiền sáng và có sức giữ của — thuận mở rộng nguồn thu theo năng lực.'
      : !ws.bodyCanHold
        ? 'Cơ hội tiền bạc có sẵn nhưng dễ hao nếu ôm đồm — hợp tích sản an toàn, đi cùng cộng sự.'
        : 'Tài lộc tăng trưởng chắc chắn từ tay nghề thực chất, hạn chế đầu cơ lướt sóng.';
    wChips = [
      ws.strength === 'vượng' ? '💎 Sao Tài sáng' : '🌱 Tài tự thân',
      ws.bodyCanHold ? '🛡 Giữ của tốt' : '⚖ Ưu tiên an toàn',
      `🧭 Hướng ${dungVi}`,
    ];
  } catch (_) {}

  // 2. Sự Nghiệp
  let cScore = synScore;
  let cBadge = 'Vững tiến';
  let cLine = `Phát huy tốt nhất ở môi trường trọng năng lực; hợp ngành mang khí ${dungVi}.`;
  let cChips = [`Hợp hành ${dungVi}`, 'Chuyên môn sâu', 'Quý nhân trợ'];
  try {
    const cs = analyzeCareerStar(R);
    cScore = Math.max(35, Math.min(96, Math.round(
      56 + (cs.isYong ? 16 : 0) - (cs.isJi ? 10 : 0)
      + (cs.hasSeal ? 9 : 0) + (cs.bodyStrong ? 7 : 0),
    )));
    cBadge = cScore >= 75 ? 'Đường quan rộng' : cScore >= 57 ? 'Vững chuyên môn' : 'Tự thân lập nghiệp';
    const topJobs = ((rem.career || '').split(',').slice(0, 2).map((s) => s.trim()).filter(Boolean).join(', ')) || 'chuyên môn sâu';
    cLine = cs.bodyStrong
      ? `Đủ bản lĩnh gánh vác vị trí dẫn dắt; rất hợp mảng ${topJobs}.`
      : `Hợp phát triển chiều sâu chuyên môn và có cố vấn đồng hành trong mảng ${topJobs}.`;
    cChips = [
      cs.hasSeal ? '🎓 Có quý nhân nâng' : '🚀 Tự lực vươn lên',
      `💼 ${topJobs.split(',')[0]}`,
      `★ Dụng ${dungVi}`,
    ];
  } catch (_) {}

  // 3. Tình Duyên
  let mScore = 64;
  let mBadge = 'Êm ấm';
  let mLine = 'Trọng sự chân thành và thấu hiểu; chọn người đồng điệu sẽ giữ lửa bền lâu.';
  let mChips = ['Chân thành', 'Lắng nghe', `Hợp khí ${dungVi}`];
  try {
    const sp = analyzeSpouseStar(R);
    mScore = Math.max(34, Math.min(95, Math.round(
      58 + (sp.palaceStable ? 14 : -10) + (sp.isYong ? 14 : 0) - (sp.isJi ? 10 : 0),
    )));
    mBadge = mScore >= 74 ? 'Cung duyên sáng' : mScore >= 55 ? 'Hòa hợp bền' : 'Cần nhường nhịn';
    mLine = sp.palaceStable && sp.isYong
      ? 'Bạn đời là quý nhân mang lại bình yên và trợ lực lớn cho cuộc sống.'
      : !sp.palaceStable
        ? 'Cảm xúc sâu đậm nhưng dễ va chạm lời nói — càng lắng nghe chậm rãi càng bền chặt.'
        : `Duyên lành nở đẹp khi hai người biết sẻ chia; hợp người mang nhiều khí ${dungVi}${hyVi ? ' / ' + hyVi : ''}.`;
    mChips = [
      sp.palaceStable ? '🏡 Cung hôn nhân yên' : '💬 Cần đối thoại êm',
      `💞 Hợp mệnh ${dungVi}`,
      sp.isYong ? '🌟 Vượng phu/thê' : '🌿 Chậm mà chắc',
    ];
  } catch (_) {}

  // 4. Sức Khỏe & Năng Lượng
  let hScore = 68;
  let hBadge = 'Cân bằng';
  let hLine = `Ngủ nghỉ điều độ và bổ sung năng lượng hành ${dungVi} để cơ thể luôn thanh nhẹ.`;
  let hChips = [`Bồi hành ${dungVi}`, 'Ngủ trước 23h', 'Vận động đều'];
  try {
    const ha = analyzeHealth(R);
    const weakPct = Number(ha.weakest?.pct || 12);
    hScore = Math.max(38, Math.min(92, Math.round(56 + Math.min(24, weakPct * 1.4))));
    hBadge = hScore >= 72 ? 'Nền khí tốt' : hScore >= 56 ? 'Cần dưỡng đều' : 'Chú ý nghỉ ngơi';
    const shortOrgan = (ha.weakest?.organs || 'tạng phủ').split(',')[0].trim();
    const shortFood = (ha.remedyFoods || '').split(',').slice(0, 2).map((s) => s.trim()).join(', ');
    hLine = `Lưu ý chăm sóc ${shortOrgan}; hợp dùng thêm ${shortFood || 'thực phẩm thanh đạm'} mỗi tuần.`;
    hChips = [
      `🌿 Chăm ${shortOrgan}`,
      `🍵 Bổ ${ha.remedyVi || dungVi}`,
      '🧘 Giữ tâm tĩnh',
    ];
  } catch (_) {}

  // 5. Nhịp Cải Vận & Năm Hiện Tại — O(1) instant read từ R.yong + R.liunian (0ms blocking!)
  const curLn = (R.liunian || []).find((l) => l.isNow) || (R.liunian || [])[0] || null;
  const lnScore = curLn?.score != null ? Math.round(Number(curLn.score)) : synScore;
  const tScore = Math.max(32, Math.min(95, Math.round(lnScore > 20 ? lnScore : 58 + lnScore * 4.5)));
  const favDir = (rem.direction || 'Đông').split(',')[0].trim();
  const favCol = (rem.color || 'Vàng ấm').split(',')[0].trim();
  const tBadge = curLn?.rating || (tScore >= 64 ? 'Nhịp thuận' : 'Điềm tĩnh');
  const tLine = `Ưu tiên hướng ${favDir}, sắc ${favCol} và thói quen bồi hành ${dungVi} để giữ vận sáng mỗi ngày.`;
  const tChips = [
    `🧭 Hướng ${favDir}`,
    `🎨 Màu ${favCol}`,
    `🔢 Số ${rem.number || '5'}`,
  ];

  return [
    { key: 'wealth', icon: '💰', title: 'Tài Lộc', score: wScore, badge: wBadge, line: wLine, chips: wChips, color: '#f0c862', jump: '#verdict', ask: 'Phân tích ngắn gọn dễ hiểu về Tài Lộc, cách giữ tiền và thời điểm vượng tài nhất của tôi?' },
    { key: 'career', icon: '🏛', title: 'Sự Nghiệp', score: cScore, badge: cBadge, line: cLine, chips: cChips, color: '#70c4ff', jump: '#five-dim-radar', ask: 'Tôi hợp làm nghề gì nhất, làm chủ hay làm chuyên gia sẽ phát triển mạnh hơn?' },
    { key: 'love', icon: '💕', title: 'Tình Duyên', score: mScore, badge: mBadge, line: mLine, chips: mChips, color: '#f68ca6', jump: '#marriage-out', ask: 'Chuyện tình cảm và hôn nhân của tôi có điểm gì đẹp, cần lưu ý gì để hạnh phúc bền lâu?' },
    { key: 'health', icon: '🌿', title: 'Sức Khỏe', score: hScore, badge: hBadge, line: hLine, chips: hChips, color: '#64d89b', jump: '#wuxing', ask: 'Cơ thể tôi cần lưu ý tạng phủ nào và thói quen ăn uống nghỉ ngơi nào hợp mệnh nhất?' },
    { key: 'today', icon: '🧭', title: 'Hôm Nay', score: tScore, badge: tBadge, line: tLine, chips: tChips, color: '#f4a26b', jump: '#daily-briefing', ask: 'Hôm nay và tuần này tôi nên ưu tiên làm việc gì, tránh điều gì để thuận lợi nhất?' },
  ];
}

function _radialGaugeSvg(score, hex, uid) {
  const r = 27;
  const circ = 2 * Math.PI * r;
  const clamped = Math.max(8, Math.min(100, score));
  const off = circ * (1 - clamped / 100);
  return `<svg class="vs-dom-ring" viewBox="0 0 68 68" width="62" height="62" aria-hidden="true">
    <defs>
      <linearGradient id="${uid}" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#fff4d2"/>
        <stop offset="65%" stop-color="${hex}"/>
        <stop offset="100%" stop-color="#c99b3b"/>
      </linearGradient>
    </defs>
    <circle cx="34" cy="34" r="${r}" fill="none" stroke="rgba(255,255,255,0.08)" stroke-width="5"/>
    <circle cx="34" cy="34" r="${r}" fill="none" stroke="url(#${uid})" stroke-width="5.2" stroke-linecap="round"
      stroke-dasharray="${circ.toFixed(1)}" stroke-dashoffset="${off.toFixed(1)}" transform="rotate(-90 34 34)"/>
    <text x="34" y="34.5" text-anchor="middle" dominant-baseline="central" font-size="15" font-weight="700" fill="#f9efd8">${score}</text>
  </svg>`;
}

// ----------------------------------------------------------------------------
// 2. BỨC TRANH TOÀN CẢNH «SƠN THỦY VẬN ĐỒ 80 NĂM» (千里江山運圖)
// ----------------------------------------------------------------------------
function _buildShanshuiData(R) {
  const nowYear = new Date().getFullYear();
  const birthYear = R.chart?.input?.year || (nowYear - 30);
  const curAge = Math.max(0, nowYear - birthYear);
  const dayun = (R.dayun || []).slice(0, 8);
  const ratingBase = (r) => /Đại cát/i.test(r) ? 84 : /Cát/i.test(r) ? 73 : /Hơi thuận/i.test(r) ? 65 : /Hơi kỵ|nghịch/i.test(r) ? 44 : /Hung|Kỵ/i.test(r) ? 34 : 56;

  const items = dayun.map((d, idx) => {
    const sNum = Number(d.score);
    const rawScore = Number.isFinite(sNum) && Math.abs(sNum) <= 15
      ? Math.max(26, Math.min(94, Math.round(58 + sNum * 5.5)))
      : (Number.isFinite(sNum) && sNum > 15 ? Math.round(sNum) : ratingBase(d.rating || ''));
    const isNow = curAge >= d.startAge && curAge < d.startAge + 10;
    const ganWx = GAN[d.gan]?.wx || '土';
    const zhiWx = ZHI[d.zhi]?.wx || '土';
    const godVi = d.zhiGod && TEN_GOD_VI[d.zhiGod] ? TEN_GOD_VI[d.zhiGod] : (TEN_GOD_VI[d.ganGod] || 'Chuyển vận');
    const isGood = rawScore >= 64 || /Cát|thuận/i.test(d.rating || '');
    const isLow = rawScore < 46 || /Hung|kỵ|nghịch/i.test(d.rating || '');

    const skyLine = isGood
      ? `Núi cao đón nắng (${rawScore}/100) — vận ${godVi} nâng đỡ mạnh, dễ mở rộng vị thế và tài chính.`
      : isLow
        ? `Thung lũng dưỡng khí (${rawScore}/100) — giai đoạn chậm lại để bồi gốc, giữ sức và tích lũy an toàn.`
        : `Sườn non êm ả (${rawScore}/100) — nhịp vận ${godVi} ổn định, làm chắc từng bước đều có thành quả.`;

    const doLine = /Tài/.test(godVi)
      ? 'Tích sản, tối ưu dòng tiền và nắm bắt cơ hội kinh doanh thực chất.'
      : /Quan|Sát/.test(godVi)
        ? 'Xây dựng uy tín, nhận trách nhiệm rõ ràng và nâng tầm vị thế nghề nghiệp.'
        : /Ấn/.test(godVi)
          ? 'Học thêm kỹ năng mới, lấy chứng chỉ, mở lòng đón quý nhân chỉ đường.'
          : /Thực|Thương/.test(godVi)
            ? 'Bung sức sáng tạo, làm sản phẩm riêng và chia sẻ giá trị ra cộng đồng.'
            : 'Mở rộng mạng lưới bạn đồng hành uy tín và củng cố nội lực cá nhân.';

    const avoidLine = isLow
      ? 'Tránh vay mượn mạo hiểm, nhảy việc bốc đồng hoặc tranh chấp hơn thua.'
      : 'Tránh chủ quan quá đà khi thuận lợi; luôn trích quỹ dự phòng dài hạn.';

    return {
      idx,
      ganZhi: d.ganZhi || '—',
      startAge: d.startAge,
      endAge: d.startAge + 9,
      startYear: d.startYear || (birthYear + d.startAge),
      score: rawScore,
      rating: d.rating || (isGood ? 'Cát' : isLow ? 'Cần thủ' : 'Bình hòa'),
      godVi,
      ganWx,
      zhiWx,
      isNow,
      isGood,
      isLow,
      skyLine,
      doLine,
      avoidLine,
    };
  });

  const activeIdx = Math.max(0, items.findIndex((x) => x.isNow));
  return { items, activeIdx, curAge, nowYear };
}

function _renderShanshuiSvg(items, selectedIdx) {
  if (!items.length) return '';
  const W = 920, H = 228;
  const padL = 56, padR = 56, topY = 38, baseY = 188;
  const spanW = W - padL - padR;
  const n = items.length;
  const xOf = (i) => n === 1 ? W / 2 : padL + (i * spanW) / (n - 1);
  const yOf = (s) => baseY - (Math.max(18, Math.min(98, s)) / 100) * (baseY - topY);

  const pts = items.map((it, i) => ({ x: xOf(i), y: yOf(it.score), it, i }));

  // Smooth monotone cubic Bezier ridge for the main Qinglu mountain silhouette
  const buildSpline = (arr, yShift = 0, scaleY = 1) => {
    const mapped = arr.map((p) => ({
      x: p.x,
      y: Math.min(baseY + 8, Math.max(20, baseY - (baseY - p.y) * scaleY + yShift)),
    }));
    let d = `M 0,${baseY + 14} L ${mapped[0].x.toFixed(1)},${mapped[0].y.toFixed(1)}`;
    for (let i = 0; i < mapped.length - 1; i++) {
      const p1 = mapped[i], p2 = mapped[i + 1];
      const dx = (p2.x - p1.x) * 0.42;
      d += ` C ${(p1.x + dx).toFixed(1)},${p1.y.toFixed(1)} ${(p2.x - dx).toFixed(1)},${p2.y.toFixed(1)} ${p2.x.toFixed(1)},${p2.y.toFixed(1)}`;
    }
    const strokeOnly = d.replace(/^M 0,[\d.]+ L /, 'M ');
    const area = `${d} L ${W},${mapped[mapped.length - 1].y.toFixed(1)} L ${W},${H} L 0,${H} Z`;
    return { area, stroke: strokeOnly };
  };

  const farLayer = buildSpline(pts, -16, 0.74);
  const mainLayer = buildSpline(pts, 0, 1.0);
  const foreLayer = buildSpline(pts, 28, 0.48);

  // Sunlit Gold-Foil Mountain Ridge Shading Facets (金碧山脊皴法) + Peak Pavilion
  let peakIdx = 0;
  pts.forEach((p, idx) => { if (p.it.score > pts[peakIdx].it.score) peakIdx = idx; });
  const ridgeFacets = pts.map(({ x, y }, i) => {
    const nx = i < pts.length - 1 ? (x + pts[i + 1].x) * 0.5 : x + 36;
    const ny = Math.min(baseY, y + 48);
    return `<polygon points="${x.toFixed(1)},${y.toFixed(1)} ${(x + 28).toFixed(1)},${ny.toFixed(1)} ${(x - 6).toFixed(1)},${(ny + 8).toFixed(1)}" fill="url(#ss-gold-facet)" opacity="0.34"/>
      <line x1="${x.toFixed(1)}" y1="${y.toFixed(1)}" x2="${nx.toFixed(1)}" y2="${baseY}" stroke="rgba(255,240,188,0.12)" stroke-width="1"/>`;
  }).join('');

  const pk = pts[peakIdx];
  const pavilionSvg = pk ? `<g transform="translate(${pk.x.toFixed(1)}, ${(pk.y - 6).toFixed(1)})" opacity="0.88" pointer-events="none">
    <path d="M-11,-4 Q0,-13 11,-4 Z" fill="#fae29c"/>
    <line x1="-6" y1="-4" x2="-6" y2="2" stroke="#fae29c" stroke-width="1.2"/>
    <line x1="6" y1="-4" x2="6" y2="2" stroke="#fae29c" stroke-width="1.2"/>
  </g>` : '';

  const nodesSvg = pts.map(({ x, y, it, i }) => {
    const sel = i === selectedIdx;
    const col = it.isGood ? '#70e2a6' : it.isLow ? '#f59882' : '#f3d88b';
    return `<g class="vs-ss-peak${sel ? ' is-selected' : ''}" data-ss-idx="${i}" role="button" tabindex="0" aria-label="Đại vận ${it.startAge}-${it.endAge} tuổi: ${it.ganZhi}, ${it.score} điểm">
      ${sel ? `
        <line x1="${x.toFixed(1)}" y1="${(y - 26).toFixed(1)}" x2="${x.toFixed(1)}" y2="${baseY}" stroke="#fae29c" stroke-width="1.3" stroke-dasharray="3 3" opacity="0.82"/>
        <circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="15" fill="${col}" opacity="0.24"/>
        <g transform="translate(${x.toFixed(1)}, ${(y - 26).toFixed(1)})">
          <rect x="-26" y="-12" width="52" height="19" rx="9.5" fill="#17131e" stroke="#fae29c" stroke-width="1.2"/>
          <text x="0" y="-2" text-anchor="middle" dominant-baseline="central" font-size="10.5" font-weight="700" fill="#fae29c">${it.score}đ</text>
        </g>` : ''}
      <circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${sel ? 7 : 5}" fill="${col}" stroke="#120f18" stroke-width="2"/>
      <text x="${x.toFixed(1)}" y="${H - 23}" text-anchor="middle" font-family="'Noto Serif SC',serif" font-size="12.5" font-weight="700" fill="${sel ? '#fff2cc' : '#d6c8a8'}">${_esc(it.ganZhi)}</text>
      <text x="${x.toFixed(1)}" y="${H - 8}" text-anchor="middle" font-size="10.5" font-weight="${sel ? '700' : '500'}" fill="${sel ? '#f5d98a' : '#9c8f73'}">${it.startAge}–${it.endAge}t${it.isNow ? ' ★' : ''}</text>
    </g>`;
  }).join('');

  return `<svg class="vs-shanshui-svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Bức tranh Sơn Thủy Vận Đồ 80 năm">
    <defs>
      <linearGradient id="ss-sky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#0b1020"/>
        <stop offset="62%" stop-color="#142338"/>
        <stop offset="100%" stop-color="#1d3344"/>
      </linearGradient>
      <linearGradient id="ss-mtn-main" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#3ca47a" stop-opacity="0.82"/>
        <stop offset="52%" stop-color="#1c5b52" stop-opacity="0.88"/>
        <stop offset="100%" stop-color="#0d1b26" stop-opacity="0.96"/>
      </linearGradient>
      <linearGradient id="ss-mtn-far" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#5887a8" stop-opacity="0.28"/>
        <stop offset="100%" stop-color="#101d2c" stop-opacity="0.05"/>
      </linearGradient>
      <linearGradient id="ss-gold-ridge" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stop-color="#cfa64b"/>
        <stop offset="50%" stop-color="#fff0bc"/>
        <stop offset="100%" stop-color="#cfa64b"/>
      </linearGradient>
      <linearGradient id="ss-gold-facet" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#ffe8a3" stop-opacity="0.85"/>
        <stop offset="100%" stop-color="#2c7a64" stop-opacity="0"/>
      </linearGradient>
      <radialGradient id="ss-moon" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="#fff4cf" stop-opacity="0.92"/>
        <stop offset="45%" stop-color="#f2cf78" stop-opacity="0.32"/>
        <stop offset="100%" stop-color="#f2cf78" stop-opacity="0"/>
      </radialGradient>
    </defs>

    <rect width="${W}" height="${H}" rx="12" fill="url(#ss-sky)"/>
    <circle cx="812" cy="48" r="42" fill="url(#ss-moon)"/>
    <circle cx="812" cy="48" r="15" fill="#fff5d6" opacity="0.9"/>

    <!-- Subtle golden stars -->
    <g fill="#faecc8" opacity="0.55">
      <circle cx="94" cy="34" r="1.2"/><circle cx="186" cy="24" r="1.5"/><circle cx="312" cy="38" r="1.1"/>
      <circle cx="468" cy="26" r="1.4"/><circle cx="618" cy="34" r="1.2"/><circle cx="718" cy="22" r="1.5"/>
    </g>

    <!-- Distant misty mountains -->
    <path d="${farLayer.area}" fill="url(#ss-mtn-far)"/>

    <!-- Main Qinglu emerald-jade mountain body + sunlit facets + golden rim -->
    <path d="${mainLayer.area}" fill="url(#ss-mtn-main)"/>
    ${ridgeFacets}
    <path d="${mainLayer.stroke}" fill="none" stroke="url(#ss-gold-ridge)" stroke-width="2.6" stroke-linecap="round"/>
    ${pavilionSvg}

    <!-- Drifting Valley Cloud Ribbons (雲海) -->
    <path d="M48 164C142 150 236 174 342 158C446 142 548 172 664 156C748 144 824 162 886 154" fill="none" stroke="rgba(255,244,212,0.22)" stroke-width="2" stroke-linecap="round"/>

    <!-- Foreground misty river & dark base for crisp labels -->
    <path d="${foreLayer.area}" fill="rgba(10, 14, 22, 0.76)"/>
    <line x1="24" y1="${baseY + 2}" x2="${W - 24}" y2="${baseY + 2}" stroke="rgba(242, 220, 150, 0.22)" stroke-width="1"/>

    ${nodesSvg}
  </svg>`;
}

// ----------------------------------------------------------------------------
// 3. THIÊN BÀN NGŨ HÀNH SỐNG 60 FPS (#astral-canvas — GPU OFFSCREEN SPRITES)
// ----------------------------------------------------------------------------
const _SPRITE_CACHE = {};
function _getOrbSprite(key, hex, size = 38) {
  const k = `${key}:${size}`;
  if (_SPRITE_CACHE[k]) return _SPRITE_CACHE[k];
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const gctx = c.getContext('2d');
  const half = size / 2;
  const g = gctx.createRadialGradient(half, half, 0, half, half, half);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.28, hex);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  gctx.fillStyle = g;
  gctx.fillRect(0, 0, size, size);
  _SPRITE_CACHE[k] = c;
  return c;
}

function _mountAstralCanvas(canvas, captionEl, R, { onSelectPillar, onAskExpert } = {}) {
  if (_astralCleanup) { _astralCleanup(); _astralCleanup = null; }
  if (!canvas || !R) return;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const dm = R.chart?.dayMaster || {};
  const pillars = R.chart?.pillars || {};
  const yong = R.yong || {};
  const wxPct = R.wx?.pct || {};
  const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const W = 480, H = 356;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  const cx = W / 2, cy = H / 2;

  const sprites = {};
  for (const w of WX_ORDER) sprites[w] = _getOrbSprite(w, WX_PAL[w].hex, 36);
  const goldSprite = _getOrbSprite('gold', '#fae094', 42);

  // Build interactive nodes: Center DM + 4 Pillars + 5 Elements (70px radial separation -> 0 label overlap!)
  const dmWx = dm.wx || '土';
  const nodes = [];

  nodes.push({
    id: 'dm',
    kind: 'dm',
    x: cx,
    y: cy,
    r: 25,
    zh: dm.gan || '命',
    sub: 'Bản thân',
    wx: dmWx,
    hex: (WX_PAL[dmWx] || WX_PAL['土']).hex,
    caption: `🌟 Nhật Chủ ${dm.gan || ''} (${dm.vi || ''}): Trái tim của lá số — mọi dòng sáng xanh/vàng đang tiếp thêm sinh lực cho bạn.`,
  });

  const pilDefs = [
    ['year', 'Năm', -135, 'Gốc rễ gia đình & tuổi nhỏ (0–15t)'],
    ['month', 'Tháng', -45, 'Mùa sinh quyết định môi trường sự nghiệp (16–30t)'],
    ['day', 'Ngày', 45, 'Nội tâm & người bạn đời đồng hành (31–45t)'],
    ['time', 'Giờ', 135, 'Thành quả hậu vận & con cái về sau (46t+)'],
  ];
  for (const [key, lbl, deg, desc] of pilDefs) {
    const p = pillars[key] || {};
    const rad = (deg * Math.PI) / 180;
    const gWx = GAN[p.gan]?.wx || '土';
    const isYong = gWx === yong.primary || (ZHI[p.zhi]?.wx === yong.primary);
    nodes.push({
      id: 'pil-' + key,
      kind: 'pillar',
      pillarKey: key,
      x: cx + 68 * Math.cos(rad),
      y: cy + 68 * Math.sin(rad),
      r: 18.5,
      zh: (p.gan || '') + (p.zhi || ''),
      sub: 'Trụ ' + lbl,
      wx: gWx,
      hex: (WX_PAL[gWx] || WX_PAL['土']).hex,
      isYong,
      caption: `🏛 Trụ ${lbl} (${p.gan || ''}${p.zhi || ''}): ${desc}${isYong ? ' — ★ mang sẵn năng lượng Dụng Thần quý giá!' : '.'}`,
    });
  }

  WX_ORDER.forEach((w, idx) => {
    const rad = ((-90 + idx * 72) * Math.PI) / 180;
    const pct = Math.round(Number(wxPct[w]) || 0);
    const isDung = w === yong.primary;
    const isHy = w === yong.xi;
    const isKy = w === yong.ji;
    const roleTxt = isDung
      ? '★ DỤNG THẦN (Nguồn năng lượng tốt nhất bạn nên bồi đắp mỗi ngày)'
      : isHy
        ? '♥ HỶ THẦN (Nguồn trợ lực tốt thứ hai cho bạn)'
        : isKy
          ? '⚠ KỴ THẦN (Năng lượng dư — nên tiết chế để giữ cân bằng)'
          : 'Năng lượng điều hòa tự nhiên trong lá số';
    nodes.push({
      id: 'wx-' + w,
      kind: 'wx',
      wx: w,
      x: cx + 142 * Math.cos(rad),
      y: cy + 136 * Math.sin(rad),
      r: Math.max(15.5, Math.min(22.5, 14.5 + pct * 0.15)),
      zh: w,
      sub: `${WX_VI[w]} ${pct}%`,
      pct,
      isDung,
      isHy,
      isKy,
      hex: WX_PAL[w].hex,
      caption: `${isDung ? '★' : isHy ? '♥' : isKy ? '⚠' : '●'} Hành ${WX_VI[w]} chiếm ${pct}%: ${roleTxt}.`,
    });
  });

  const nodeById = Object.fromEntries(nodes.map((n) => [n.id, n]));

  // Energy streams (Quadratic Beziers)
  const streams = [];
  // 1. Dụng & Hỷ flowing directly into Center DM!
  if (yong.primary && nodeById['wx-' + yong.primary]) {
    const src = nodeById['wx-' + yong.primary];
    streams.push({
      from: src, to: nodeById.dm,
      cx: (src.x + cx) / 2 + (src.y - cy) * 0.24,
      cy: (src.y + cy) / 2 - (src.x - cx) * 0.24,
      hex: '#fae094', sprite: goldSprite, count: 4, speed: 0.34, width: 2.2, kind: 'dung',
    });
  }
  if (yong.xi && nodeById['wx-' + yong.xi]) {
    const src = nodeById['wx-' + yong.xi];
    streams.push({
      from: src, to: nodeById.dm,
      cx: (src.x + cx) / 2 - (src.y - cy) * 0.22,
      cy: (src.y + cy) / 2 + (src.x - cx) * 0.22,
      hex: '#76e4ac', sprite: sprites['木'], count: 3, speed: 0.26, width: 1.6, kind: 'hy',
    });
  }
  // 2. Five-Element generative outer cycle
  for (const w of WX_ORDER) {
    const a = nodeById['wx-' + w];
    const b = nodeById['wx-' + WX_GEN[w]];
    if (a && b) {
      streams.push({
        from: a, to: b,
        cx: (a.x + b.x) / 2 + (cx - (a.x + b.x) / 2) * (-0.18),
        cy: (a.y + b.y) / 2 + (cy - (a.y + b.y) / 2) * (-0.18),
        hex: a.hex, sprite: sprites[w], count: 2, speed: 0.16, width: 1.0, kind: 'cycle',
      });
    }
  }
  // 3. Connect 4 Pillars to their corresponding Element
  for (const k of ['year', 'month', 'day', 'time']) {
    const pn = nodeById['pil-' + k];
    const wn = pn && nodeById['wx-' + pn.wx];
    if (pn && wn) {
      streams.push({
        from: wn, to: pn,
        cx: (wn.x + pn.x) / 2,
        cy: (wn.y + pn.y) / 2,
        hex: pn.hex, sprite: sprites[pn.wx], count: 1, speed: 0.2, width: 1.0, kind: 'pil',
      });
    }
  }

  let selectedId = 'wx-' + (yong.primary || dmWx);
  if (!nodeById[selectedId]) selectedId = 'dm';
  let hoverId = null;

  const updateCaption = (id) => {
    const n = nodeById[id] || nodeById.dm;
    if (!captionEl || !n) return;
    const actionBtn = n.kind === 'pillar'
      ? `<button type="button" class="vs-cap-btn" data-cap-pil="${n.pillarKey}">Soi sâu ${n.sub} →</button>`
      : `<button type="button" class="vs-cap-btn" data-cap-ask="1">✨ Hỏi Chuyên Gia</button>`;
    captionEl.innerHTML = `<span class="vs-cap-txt">${_esc(n.caption)}</span>${actionBtn}`;
    captionEl.querySelector('[data-cap-pil]')?.addEventListener('click', () => {
      if (typeof onSelectPillar === 'function') onSelectPillar(n.pillarKey, { scroll: true });
    });
    captionEl.querySelector('[data-cap-ask]')?.addEventListener('click', () => {
      if (typeof onAskExpert === 'function') {
        onAskExpert(`Giải thích thật dễ hiểu vai trò của ${n.sub} (${n.zh}) trong lá số của tôi và cách ứng dụng hàng ngày?`);
      }
    });
  };
  updateCaption(selectedId);

  let rafId = 0;
  let visible = true;
  let startMs = performance.now();

  const renderFrame = (now) => {
    rafId = 0;
    const t = (now - startMs) * 0.001;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);

    // Subtle deep-cosmos radial glow at center
    const bgGrad = ctx.createRadialGradient(cx, cy, 8, cx, cy, 158);
    bgGrad.addColorStop(0, 'rgba(242, 212, 132, 0.14)');
    bgGrad.addColorStop(0.55, 'rgba(32, 46, 76, 0.16)');
    bgGrad.addColorStop(1, 'rgba(10, 12, 20, 0)');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    // Concentric astrolabe rings
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(t * 0.045);
    ctx.strokeStyle = 'rgba(236, 205, 132, 0.22)';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(0, 0, 140, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([3, 5]);
    ctx.beginPath(); ctx.arc(0, 0, 68, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    for (let i = 0; i < 36; i++) {
      const a = (i * Math.PI) / 18;
      const r0 = i % 3 === 0 ? 152 : 156;
      ctx.strokeStyle = i % 3 === 0 ? 'rgba(242,216,148,0.38)' : 'rgba(242,216,148,0.16)';
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
      ctx.lineTo(Math.cos(a) * 161, Math.sin(a) * 161);
      ctx.stroke();
    }
    ctx.restore();

    const focusId = hoverId || selectedId;

    // Draw Bezier streams + flowing light motes
    for (const st of streams) {
      const related = !focusId || focusId === 'dm' || st.from.id === focusId || st.to.id === focusId;
      ctx.save();
      ctx.strokeStyle = st.hex;
      ctx.globalAlpha = related ? (st.kind === 'dung' ? 0.72 : 0.42) : 0.11;
      ctx.lineWidth = related ? st.width : 0.8;
      ctx.beginPath();
      ctx.moveTo(st.from.x, st.from.y);
      ctx.quadraticCurveTo(st.cx, st.cy, st.to.x, st.to.y);
      ctx.stroke();

      if (!reduced && related) {
        ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < st.count; i++) {
          const u = (t * st.speed + i / st.count) % 1;
          const inv = 1 - u;
          const px = inv * inv * st.from.x + 2 * inv * u * st.cx + u * u * st.to.x;
          const py = inv * inv * st.from.y + 2 * inv * u * st.cy + u * u * st.to.y;
          const sz = st.kind === 'dung' ? 15 : 11;
          ctx.globalAlpha = Math.sin(u * Math.PI) * 0.92;
          ctx.drawImage(st.sprite, px - sz / 2, py - sz / 2, sz, sz);
        }
      }
      ctx.restore();
    }

    // Draw interactive nodes
    for (const n of nodes) {
      const isAct = n.id === focusId;
      const pulse = reduced ? 1 : (1 + Math.sin(t * 2.4 + n.x * 0.02) * 0.045);
      const r = n.r * (isAct ? 1.1 : pulse);

      // Outer halo for Dung Than / Active / DM
      if (n.isDung || n.kind === 'dm' || isAct) {
        const sp = n.isDung || n.kind === 'dm' ? goldSprite : (sprites[n.wx] || goldSprite);
        const glowSz = r * 3.1;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = isAct ? 0.58 : 0.36;
        ctx.drawImage(sp, n.x - glowSz / 2, n.y - glowSz / 2, glowSz, glowSz);
        ctx.restore();
      }

      ctx.save();
      ctx.fillStyle = n.kind === 'dm' ? '#1e1624' : '#121520';
      ctx.strokeStyle = (n.isDung || isAct) ? '#fff0be' : n.hex;
      ctx.lineWidth = (n.isDung || isAct) ? 2.2 : 1.5;
      ctx.beginPath();
      ctx.arc(n.x, n.y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Dung badge crown
      if (n.isDung) {
        ctx.fillStyle = '#fae094';
        ctx.font = '700 9.5px "Be Vietnam Pro", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('★ DỤNG', n.x, n.y - r - 6);
      }

      ctx.fillStyle = n.kind === 'dm' ? '#fff3cc' : n.hex;
      ctx.font = `700 ${n.kind === 'dm' ? 19 : n.kind === 'pillar' ? 13 : 14}px "Noto Serif SC", serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(n.zh, n.x, n.y);

      ctx.fillStyle = isAct ? '#fff4d6' : '#cfc3a6';
      ctx.font = '600 10px "Be Vietnam Pro", sans-serif';
      ctx.fillText(n.sub, n.x, n.y + r + 11);
      ctx.restore();
    }

    if (visible && !document.hidden && !reduced && loopArmed) {
      rafId = requestAnimationFrame(renderFrame);
    }
  };

  let loopArmed = false;
  let armTimer = 0;
  const startLoop = () => {
    if (!rafId && visible && !document.hidden && loopArmed) {
      rafId = requestAnimationFrame(renderFrame);
    }
  };
  const stopLoop = () => {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
  };

  // Hit testing in logical canvas coordinates
  const hitNode = (clientX, clientY) => {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    const lx = ((clientX - rect.left) / rect.width) * W;
    const ly = ((clientY - rect.top) / rect.height) * H;
    for (let i = nodes.length - 1; i >= 0; i--) {
      const n = nodes[i];
      const dx = lx - n.x, dy = ly - n.y;
      if (dx * dx + dy * dy <= (n.r + 8) * (n.r + 8)) return n;
    }
    return null;
  };

  const onMove = (e) => {
    const hit = hitNode(e.clientX, e.clientY);
    const nextId = hit ? hit.id : null;
    canvas.style.cursor = hit ? 'pointer' : 'default';
    if (nextId !== hoverId) {
      hoverId = nextId;
      if (hoverId) updateCaption(hoverId);
      if (reduced) renderFrame(performance.now());
    }
  };
  const onLeave = () => {
    if (hoverId) {
      hoverId = null;
      canvas.style.cursor = 'default';
      updateCaption(selectedId);
      if (reduced) renderFrame(performance.now());
    }
  };
  const onClick = (e) => {
    const hit = hitNode(e.clientX, e.clientY);
    if (hit) {
      selectedId = hit.id;
      updateCaption(selectedId);
      if (reduced) renderFrame(performance.now());
    }
  };

  canvas.addEventListener('pointermove', onMove, { passive: true });
  canvas.addEventListener('pointerleave', onLeave, { passive: true });
  canvas.addEventListener('click', onClick);

  let io = null;
  if (typeof IntersectionObserver !== 'undefined') {
    io = new IntersectionObserver((entries) => {
      for (const ent of entries) {
        visible = ent.isIntersecting;
        if (visible) startLoop();
        else stopLoop();
      }
    }, { rootMargin: '60px 0px', threshold: 0.01 });
    io.observe(canvas);
  }

  const onVis = () => {
    if (document.hidden) stopLoop();
    else if (visible) startLoop();
  };
  document.addEventListener('visibilitychange', onVis);

  // Paint crisp first frame immediately, then arm continuous 60 FPS particle stream 140ms later after layout settles
  renderFrame(performance.now());
  if (!reduced) {
    armTimer = window.setTimeout(() => {
      loopArmed = true;
      startLoop();
    }, 140);
  }

  _astralCleanup = () => {
    if (armTimer) clearTimeout(armTimer);
    loopArmed = false;
    stopLoop();
    if (io) io.disconnect();
    document.removeEventListener('visibilitychange', onVis);
    canvas.removeEventListener('pointermove', onMove);
    canvas.removeEventListener('pointerleave', onLeave);
    canvas.removeEventListener('click', onClick);
  };
}

// ----------------------------------------------------------------------------
// 4. THU GỌN CHỮ THÔNG MINH (SMART DIGEST) & THANH LỌC CHỦ ĐỀ THỊ GIÁC
// ----------------------------------------------------------------------------
export function applyFriendlyDigest() {
  if (typeof document === 'undefined') return;

  // 1. Gọn hóa #quick-summary (12 ô chữ dài -> hiện 3 ô cốt lõi trên 1 hàng + nút mở 9 ô còn lại)
  const qs = document.getElementById('quick-summary');
  const qsGrid = qs?.querySelector('.qs-grid');
  if (qsGrid && !qs.querySelector('.fd-qs-btn')) {
    const tiles = Array.from(qsGrid.querySelectorAll('.qs-tile'));
    if (tiles.length > 3) {
      tiles.slice(3).forEach((t) => t.classList.add('fd-extra-item'));
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'fd-more-btn fd-qs-btn';
      btn.innerHTML = `📖 Xem thêm ${tiles.length - 3} ghi chú chi tiết ▾`;
      btn.addEventListener('click', () => {
        const exp = qs.classList.toggle('fd-card-expanded');
        btn.innerHTML = exp ? '▴ Thu gọn ghi chú nhanh' : `📖 Xem thêm ${tiles.length - 3} ghi chú chi tiết ▾`;
      });
      qs.appendChild(btn);
    }
  }

  // 2. Gắn khung thu gọn mượt cho các thẻ nhiều đoạn văn phía trên mặt nước (không đụng thẻ biểu đồ/trích dẫn)
  const cards = document.querySelectorAll('#result > .card');
  cards.forEach((card) => {
    if (card.dataset.fdChecked === '1') return;
    if (typeof card.__lazyRender === 'function') return; // đợi hydrate mới xét
    const innerWithId = card.querySelector('[id]');
    const innerId = innerWithId?.id || card.id || '';
    if (DIGEST_EXEMPT_IDS.has(innerId)) {
      card.dataset.fdChecked = '1';
      return;
    }
    if (card.querySelector('svg, canvas, .cite-tri, .vd3d-wrap, .tuzu-3d, .wx-foil-wrap, input, select')) {
      card.dataset.fdChecked = '1';
      return;
    }
    const textLen = (card.textContent || '').trim().length;
    if (textLen > 240 && !card.querySelector('.fd-more-btn')) {
      card.classList.add('fd-digest-card');
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'fd-more-btn';
      btn.innerHTML = '📖 Đọc toàn bộ luận giải cổ pháp ▾';
      btn.addEventListener('click', () => {
        const exp = card.classList.toggle('fd-card-expanded');
        btn.innerHTML = exp ? '▴ Thu gọn bớt chữ' : '📖 Đọc toàn bộ luận giải cổ pháp ▾';
      });
      card.appendChild(btn);
    }
    card.dataset.fdChecked = '1';
  });
}

// ----------------------------------------------------------------------------
// 5. RENDER TOÀN KHU TRƯNG BÀY #visual-sanctuary
// ----------------------------------------------------------------------------
export function renderVisualSanctuary(R, { onOpenAi, onAskExpert, onSelectPillar, onFilterTopic } = {}) {
  const host = document.getElementById('visual-sanctuary');
  if (!host || !R) return;

  const dm = R.chart?.dayMaster || {};
  const arch = getArchetypeInfo(dm.gan);
  const syn = R.synthesis || {};
  const score = Math.max(0, Math.min(100, Math.round(Number(syn.score) || 60)));
  const stRatio = Math.max(6, Math.min(94, Math.round((R.strength?.ratio ?? 0.5) * 100)));
  const dungVi = WX_VI[R.yong?.primary] || 'Thổ';
  const hyVi = WX_VI[R.yong?.xi] || '';

  const balanceHuman = stRatio >= 55
    ? `Nội lực dồi dào (${stRatio}%) — hợp xả năng lượng ra hành động & sáng tạo (${dungVi}${hyVi ? ' · ' + hyVi : ''}).`
    : stRatio <= 42
      ? `Nội lực thiên nhu (${stRatio}%) — phát huy cực tốt khi có điểm tựa, đội ngũ & nạp thêm hành ${dungVi}${hyVi ? ' · ' + hyVi : ''}.`
      : `Nội lực cân bằng hiếm có (${stRatio}%) — linh hoạt tiến thoái, tiếp thêm hành ${dungVi} càng thăng hoa.`;

  const domains = _computeFiveDomains(R);
  const ss = _buildShanshuiData(R);
  let curSsIdx = ss.activeIdx;

  const buildSsStoryHtml = (it) => {
    if (!it) return '';
    return `
      <div class="vs-ss-story-card">
        <span class="vs-ss-kicker">🌤 Khí vận ${it.startAge}–${it.endAge} tuổi (${it.startYear}–${it.startYear + 9})</span>
        <p>${_esc(it.skyLine)}</p>
      </div>
      <div class="vs-ss-story-card">
        <span class="vs-ss-kicker">🎯 Việc thuận nhất nên ưu tiên</span>
        <p>${_esc(it.doLine)}</p>
      </div>
      <div class="vs-ss-story-card">
        <span class="vs-ss-kicker">🛡 Điều cần giữ mình</span>
        <p>${_esc(it.avoidLine)}</p>
      </div>`;
  };

  host.innerHTML = `
    <div class="vs-shell">
      <!-- Mode & Welcome Ribbon -->
      <div class="vs-topbar">
        <div class="vs-welcome">
          <span class="vs-eyebrow">✦ BẢN ĐỒ MỆNH TRỰC QUAN</span>
          <span class="vs-welcome-sub">Hiểu trọn bản thân & vận trình bằng hình ảnh — không lo ngợp chữ</span>
        </div>
        <div class="vs-mode-switch" role="tablist" aria-label="Chọn phong cách đọc lá số">
          <button type="button" class="vs-mode-pill${_friendlyOn ? ' is-active' : ''}" data-friendly-toggle="friendly" role="tab" aria-selected="${_friendlyOn ? 'true' : 'false'}">✨ Trực quan · Ít chữ</button>
          <button type="button" class="vs-mode-pill${!_friendlyOn ? ' is-active' : ''}" data-friendly-toggle="deep" role="tab" aria-selected="${!_friendlyOn ? 'true' : 'false'}">📜 Chuyên sâu · Cổ pháp</button>
        </div>
      </div>

      <!-- Stage 1: Spirit Archetype Mural + 60 FPS Living Celestial Astrolabe -->
      <div class="vs-hero-grid">
        <article class="vs-panel vs-spirit-panel">
          <div class="vs-art-col">
            ${renderArchetypeSvg(dm.gan)}
          </div>
          <div class="vs-bio-col">
            <div class="vs-kicker-row">
              <span class="vs-kicker">LINH TƯỢNG BẢN MỆNH</span>
              <span class="vs-score-pill"><b>${score}</b>/100 · ${_esc(syn.gradeVi || 'Khá Tốt')}</span>
            </div>
            <h2 class="vs-arch-title">${_esc(arch.vi)} · <span>${_esc(arch.title)}</span></h2>
            <p class="vs-arch-tagline">${_esc(arch.tagline)}</p>

            <div class="vs-trait-list">
              <div class="vs-trait"><span>Khí chất</span><b>${_esc(arch.vibe)}</b></div>
              <div class="vs-trait"><span>Trời phú</span><b>${_esc(arch.gift)}</b></div>
              <div class="vs-trait"><span>Giữ mình</span><b>${_esc(arch.blindspot)}</b></div>
            </div>

            <div class="vs-balance-box">
              <div class="vs-bal-head">
                <span>☯ Cân bằng Nội Lực</span>
                <b>Bổ trợ chính: Hành ${_esc(dungVi)}</b>
              </div>
              <div class="vs-bal-track" aria-hidden="true">
                <i class="vs-bal-fill" style="width:${stRatio}%"></i>
                <span class="vs-bal-dot" style="left:${stRatio}%"></span>
              </div>
              <p class="vs-bal-note">${_esc(balanceHuman)}</p>
            </div>
          </div>
        </article>

        <article class="vs-panel vs-astral-panel">
          <div class="vs-panel-head">
            <div>
              <span class="vs-kicker">THIÊN BÀN DÒNG KHÍ SỐNG · 60 FPS</span>
              <h3 class="vs-panel-title">Tinh Bàn Tứ Trụ & Ngũ Hành Tương Tác</h3>
            </div>
            <span class="vs-live-badge">● Chạm các sao để soi</span>
          </div>
          <div class="vs-canvas-wrap">
            <canvas id="astral-canvas" class="vs-astral-canvas" width="480" height="356" aria-label="Thiên bàn tương tác Tứ Trụ và Ngũ Hành"></canvas>
          </div>
          <div class="vs-astral-caption" id="vs-astral-caption" aria-live="polite"></div>
        </article>
      </div>

      <!-- Stage 2: 5 Life Domains Visual Radial Deck -->
      <div class="vs-domains-wrap">
        <div class="vs-sec-head">
          <span class="vs-kicker">5 TRỤ CỘT CUỘC ĐỜI · ĐỌC NHANH TRONG 10 GIÂY</span>
          <span class="vs-sec-hint">Bấm vào từng thẻ để xem biểu đồ chi tiết hoặc hỏi riêng Chuyên Gia</span>
        </div>
        <div class="vs-domains-grid">
          ${domains.map((d, idx) => `
            <article class="vs-dom-card" style="--dom-c:${d.color}">
              <div class="vs-dom-top">
                ${_radialGaugeSvg(d.score, d.color, `vs-g-${idx}`)}
                <div class="vs-dom-meta">
                  <div class="vs-dom-name">${d.icon} ${_esc(d.title)}</div>
                  <span class="vs-dom-badge">${_esc(d.badge)}</span>
                </div>
              </div>
              <p class="vs-dom-line">${_esc(d.line)}</p>
              <div class="vs-dom-chips">
                ${d.chips.map((ch) => `<span>${_esc(ch)}</span>`).join('')}
              </div>
              <div class="vs-dom-actions">
                <button type="button" class="vs-dom-btn" data-vs-jump="${d.jump}">Xem sâu →</button>
                <button type="button" class="vs-dom-btn vs-dom-btn-ask" data-vs-ask="${_esc(d.ask)}">✨ Hỏi Thầy</button>
              </div>
            </article>`).join('')}
        </div>
      </div>

      <!-- Stage 3: Panoramic Shanshui 80-Year Life Landscape Scrubber -->
      ${ss.items.length ? `
      <div class="vs-panel vs-shanshui-panel" id="vs-shanshui">
        <div class="vs-panel-head">
          <div>
            <span class="vs-kicker">SƠN THỦY VẬN ĐỒ · HÀNH TRÌNH 80 NĂM <span class="zh">千里江山運圖</span></span>
            <h3 class="vs-panel-title">Đỉnh Núi & Thung Lũng Cuộc Đời — Chạm Từng Thập Niên Để Xem</h3>
          </div>
          <button type="button" class="vs-cap-btn" data-vs-jump="#decade-curve">Biểu đồ học thuật →</button>
        </div>
        <div class="vs-shanshui-stage" id="vs-shanshui-stage">
          ${_renderShanshuiSvg(ss.items, curSsIdx)}
        </div>
        <div class="vs-ss-pills" role="tablist" aria-label="Chọn thập niên Đại Vận">
          ${ss.items.map((it, i) => `
            <button type="button" class="vs-ss-pill${i === curSsIdx ? ' is-active' : ''}${it.isNow ? ' is-now' : ''}" data-ss-pill="${i}" role="tab" aria-selected="${i === curSsIdx ? 'true' : 'false'}">
              <b>${it.startAge}–${it.endAge}t</b>
              <span>${_esc(it.ganZhi)} · ${it.score}đ</span>
            </button>`).join('')}
        </div>
        <div class="vs-ss-story" id="vs-ss-story" aria-live="polite">
          ${buildSsStoryHtml(ss.items[curSsIdx])}
        </div>
      </div>` : ''}

      <!-- Stage 4: Quick Topic Filter Pills -->
      <div class="vs-topic-bar" id="vs-topic-bar" role="toolbar" aria-label="Lọc nhanh chủ đề bạn quan tâm">
        <span class="vs-topic-lbl">🔍 Chọn điều bạn muốn xem:</span>
        <button type="button" class="vs-topic-pill is-active" data-topic-q="">✨ Tất cả</button>
        <button type="button" class="vs-topic-pill" data-topic-q="tài lộc">💰 Tiền bạc</button>
        <button type="button" class="vs-topic-pill" data-topic-q="sự nghiệp">🏛 Sự nghiệp</button>
        <button type="button" class="vs-topic-pill" data-topic-q="hôn nhân">💕 Tình duyên</button>
        <button type="button" class="vs-topic-pill" data-topic-q="hôm nay">📅 Hôm nay</button>
        <button type="button" class="vs-topic-pill" data-topic-q="phong thủy">🧭 Phong thủy</button>
        <button type="button" class="vs-topic-pill vs-topic-expert" id="vs-open-expert">✨ Nhờ Chuyên Gia luận riêng</button>
      </div>
    </div>`;

  host.classList.remove('hidden');

  // Wire Friendly / Deep mode pills
  host.querySelectorAll('[data-friendly-toggle]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const m = btn.getAttribute('data-friendly-toggle');
      setFriendlyMode(m === 'friendly');
    });
  });

  // Mount 60 FPS Living Astrolabe Canvas
  const canvas = host.querySelector('#astral-canvas');
  const captionEl = host.querySelector('#vs-astral-caption');
  _mountAstralCanvas(canvas, captionEl, R, { onSelectPillar, onAskExpert });

  // Wire Shanshui Scrubber interactive peaks & pills
  const stageEl = host.querySelector('#vs-shanshui-stage');
  const storyEl = host.querySelector('#vs-ss-story');
  const selectDecade = (idx) => {
    if (!ss.items[idx]) return;
    curSsIdx = idx;
    if (stageEl) {
      stageEl.innerHTML = _renderShanshuiSvg(ss.items, curSsIdx);
      bindStagePeaks();
    }
    host.querySelectorAll('[data-ss-pill]').forEach((b) => {
      const act = Number(b.getAttribute('data-ss-pill')) === curSsIdx;
      b.classList.toggle('is-active', act);
      b.setAttribute('aria-selected', act ? 'true' : 'false');
    });
    if (storyEl) storyEl.innerHTML = buildSsStoryHtml(ss.items[curSsIdx]);
  };
  function bindStagePeaks() {
    stageEl?.querySelectorAll('[data-ss-idx]').forEach((g) => {
      g.addEventListener('click', () => selectDecade(Number(g.getAttribute('data-ss-idx'))));
      g.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          selectDecade(Number(g.getAttribute('data-ss-idx')));
        }
      });
    });
  }
  bindStagePeaks();
  host.querySelectorAll('[data-ss-pill]').forEach((btn) => {
    btn.addEventListener('click', () => selectDecade(Number(btn.getAttribute('data-ss-pill'))));
  });

  // Wire Domain Jump & Ask Expert buttons
  host.querySelectorAll('[data-vs-jump]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const sel = btn.getAttribute('data-vs-jump');
      const target = sel ? document.querySelector(sel) : null;
      if (target) {
        const card = target.closest('.card') || target;
        if (typeof card.__lazyRender === 'function') card.__lazyRender();
        ensureCardVisible(card, () => {
          if (typeof window.__baziUpdateVis === 'function') window.__baziUpdateVis();
        });
        card.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });
  });

  host.querySelectorAll('[data-vs-ask]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const q = btn.getAttribute('data-vs-ask');
      if (q && typeof onAskExpert === 'function') onAskExpert(q);
      else if (typeof onOpenAi === 'function') onOpenAi();
    });
  });

  host.querySelector('#vs-open-expert')?.addEventListener('click', () => {
    if (typeof onOpenAi === 'function') onOpenAi();
  });

  // Wire Topic Filter Bar -> drives #card-search cleanly!
  host.querySelectorAll('[data-topic-q]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const q = btn.getAttribute('data-topic-q') || '';
      host.querySelectorAll('[data-topic-q]').forEach((b) => b.classList.toggle('is-active', b === btn));
      if (typeof onFilterTopic === 'function') onFilterTopic(q);
    });
  });
}
