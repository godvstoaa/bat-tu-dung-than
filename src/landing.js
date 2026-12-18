// ═══ [LANDING v4 — Imperial Studio] Thiên Thời 12 giờ + Âm lịch + Trích dẫn cổ pháp 3 tầng + Marquee song ngữ ═══
import { Solar } from 'lunar-javascript';
import { huangdao12 } from './engine/huangdao.js';
import { luckyHours } from './engine/lucky-hours.js';
import { analyzeDaySpecial } from './engine/zheri-stars.js';
import { REMEDY_QUOTES } from './engine/remedy-fate.js';
import { CLASSICAL_BOOKS, renderCitationBox, resolveRemedyCitation } from './ui/classical-citations.js';

const _ZODIAC = { 子: 'Tý · 鼠', 丑: 'Sửu · 牛', 寅: 'Dần · 虎', 卯: 'Mão · 兔', 辰: 'Thìn · 龍', 巳: 'Tỵ · 蛇', 午: 'Ngọ · 馬', 未: 'Mùi · 羊', 申: 'Thân · 猴', 酉: 'Dậu · 雞', 戌: 'Tuất · 狗', 亥: 'Hợi · 豬' };

function _esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function _injectStyles() {
  if (document.getElementById('ld-styles')) return;
  const st = document.createElement('style');
  st.id = 'ld-styles';
  st.textContent = `
  .ld-hero-band{position:relative;border:1px solid color-mix(in srgb,var(--gold,#d6b25e) 32%,transparent);border-radius:12px;padding:18px 20px;background:linear-gradient(165deg,color-mix(in srgb,var(--gold,#d6b25e) 7%,var(--surface-2,#1a1720)),var(--surface-1,#14121a));overflow:hidden}
  .ld-hero-band::before{content:'';position:absolute;inset:0;background:radial-gradient(540px 180px at 84% -25%,color-mix(in srgb,var(--gold,#d6b25e) 12%,transparent),transparent);pointer-events:none}
  .ld-title{font-size:15.5px;font-weight:700;color:var(--gold-pale,#f8edd0);letter-spacing:.6px;display:flex;align-items:center;gap:8px;flex-wrap:wrap}
  .ld-title .zh{font-size:17px;color:var(--gold-bright,#f2dc96);opacity:.92}
  .ld-date{margin-left:auto;font-size:11.5px;font-weight:500;color:var(--silk-muted,#a69672);font-variant-numeric:tabular-nums}
  .ld-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin-top:12px}
  .ld-tile{background:var(--surface-1,#14121a);border:1px solid color-mix(in srgb,var(--gold,#d6b25e) 22%,transparent);border-radius:9px;padding:11px 8px;text-align:center;transition:transform .16s var(--ease-out,ease),border-color .16s}
  .ld-tile:hover{transform:translateY(-2px);border-color:color-mix(in srgb,var(--gold,#d6b25e) 55%,transparent)}
  .ld-big{font-size:16.5px;font-weight:700;color:var(--gold-bright,#f2dc96);line-height:1.25}
  .ld-zh-big{font-family:'Noto Serif SC',serif;font-size:22px;font-weight:700;color:var(--gold-bright,#f2dc96);line-height:1.2}
  .ld-sub{font-size:11.5px;color:var(--silk-muted,#a69672);margin-top:4px;line-height:1.35}
  .ld-hours{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:6px;margin-top:10px}
  .ld-h{border-radius:8px;padding:6px 4px;text-align:center;font-size:10.5px;line-height:1.35;border:1px solid transparent;cursor:pointer;font-family:inherit;position:relative;overflow:hidden;transition:border-color .15s,transform .15s,box-shadow .15s}
  .ld-h:hover{transform:translateY(-2px)}
  .ld-h.is-selected{box-shadow:0 0 0 2px var(--gold-bright,#f2dc96),0 8px 18px -8px rgba(214,178,94,.45)}
  .ld-hour-detail{margin-top:9px;padding:10px 13px;border-radius:9px;background:color-mix(in srgb,var(--gold,#d6b25e) 7%,var(--surface-1,#14121a));border:1px solid color-mix(in srgb,var(--gold,#d6b25e) 28%,transparent);display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px 14px;font-size:12px;color:var(--silk,#ede3cc);animation:fx-fade-up .22s ease-out}
  .ld-hd-main{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
  .ld-hd-zhi{font-family:'Noto Serif SC',serif;font-size:17px;font-weight:700;color:var(--gold-bright,#f2dc96)}
  .ld-hd-badge{padding:2px 8px;border-radius:99px;font-size:10.5px;font-weight:700}
  .ld-hd-badge.cat{background:rgba(92,196,137,.18);color:#9ee3bc;border:1px solid rgba(92,196,137,.4)}
  .ld-hd-badge.hung{background:rgba(235,116,89,.18);color:#f3a896;border:1px solid rgba(235,116,89,.4)}
  .ld-hd-badge.binh{background:color-mix(in srgb,var(--gold,#d6b25e) 16%,transparent);color:var(--gold-pale,#f8edd0);border:1px solid color-mix(in srgb,var(--gold,#d6b25e) 35%,transparent)}
  .ld-hd-tip{font-size:11.5px;color:var(--silk-dim,#d4c7a4)}
  .ld-h.cat{background:rgba(92,196,137,.12);border-color:rgba(92,196,137,.36);color:#9ee3bc}
  .ld-h.hung{background:rgba(235,116,89,.11);border-color:rgba(235,116,89,.34);color:#f3a896}
  .ld-h.binh{background:color-mix(in srgb,var(--gold,#d6b25e) 7%,transparent);border-color:color-mix(in srgb,var(--gold,#d6b25e) 22%,transparent);color:var(--silk-dim,#d4c7a4)}
  .ld-h.now{outline:2px solid var(--gold-bright,#f2dc96);outline-offset:1px;box-shadow:0 0 12px color-mix(in srgb,var(--gold,#d6b25e) 28%,transparent)}
  .ld-h b{display:block;font-family:'Noto Serif SC',serif;font-size:13.5px;margin-bottom:1px}
  .ld-quote-wrap{margin-top:14px}
  .ld-marquee{overflow:hidden;margin-top:14px;border-top:1px solid color-mix(in srgb,var(--gold,#d6b25e) 14%,transparent);border-bottom:1px solid color-mix(in srgb,var(--gold,#d6b25e) 14%,transparent);padding:7px 0}
  .ld-marquee-inner{display:inline-block;white-space:nowrap;animation:ld-scroll 42s linear infinite;font-size:12px;color:var(--silk-muted,#a69672);will-change:transform}
  .ld-marquee.is-offscreen .ld-marquee-inner{animation-play-state:paused}
  .ld-marquee-inner b{color:var(--gold-bright,#f2dc96);margin-left:14px;font-family:'Noto Serif SC',serif}
  .ld-marquee-inner span.ld-mq-vi{color:var(--silk-dim,#d8ccb0);margin:0 12px 0 4px;font-size:11.5px}
  @keyframes ld-scroll{from{transform:translateX(0)}to{transform:translateX(-50%)}}
  .ld-cta{margin-top:14px;text-align:center;background:linear-gradient(135deg,color-mix(in srgb,var(--gold,#d6b25e) 12%,transparent),color-mix(in srgb,var(--cinnabar,#b84232) 7%,transparent));border:1px solid color-mix(in srgb,var(--gold,#d6b25e) 34%,transparent);border-radius:10px;padding:13px 16px}
  .ld-stats{display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin-top:12px}
  .ld-chip{padding:4px 11px;border-radius:14px;font-size:11px;border:1px solid color-mix(in srgb,var(--gold,#d6b25e) 26%,transparent);color:var(--gold-pale,#f8edd0);background:color-mix(in srgb,var(--gold,#d6b25e) 6%,transparent)}
  @media (max-width:720px){
    .ld-grid{grid-template-columns:repeat(2,minmax(0,1fr))}
    .ld-hours{grid-template-columns:repeat(4,minmax(0,1fr))}
  }
  @media (max-width:380px){
    .ld-hero-band{padding:14px 12px}
    .ld-hours{grid-template-columns:repeat(3,minmax(0,1fr))}
  }
  @media (prefers-reduced-motion:reduce){
    .ld-marquee-inner{animation:none}
    .ld-tile:hover{transform:none}
  }
  `;
  document.head.appendChild(st);
}

export function initLanding({ onSample } = {}) {
  if (typeof document === 'undefined') return;
  const formCard = document.querySelector('.form-card');
  if (!formCard || document.getElementById('landing-live')) return;
  _injectStyles();

  const now = new Date();
  const y = now.getFullYear(), mo = now.getMonth() + 1, da = now.getDate(), hNow = now.getHours();
  const solar = Solar.fromDate(now);
  const lunar = solar.getLunar();
  const dayGZ = lunar.getDayInGanZhi();
  const dayZhi = dayGZ[1];
  const dayAnimal = _ZODIAC[dayZhi] || '';
  const yearAnimal = _ZODIAC[lunar.getYearInGanZhi()[1]] || '';
  const lunarZh = `${lunar.getMonthInChinese()}月${lunar.getDayInChinese()}`;
  const lunarNum = `${lunar.getDay()}/${Math.abs(lunar.getMonth())}${lunar.getMonth() < 0 ? ' nhuận' : ''}`;

  let hd = null;
  try { hd = huangdao12(y, mo, da); } catch (_) {}

  let hours = [];
  try { hours = (luckyHours(y, mo, da).hours || []).slice(0, 12); } catch (_) {}
  const curZhi = ['子','丑','丑','寅','寅','卯','卯','辰','辰','巳','巳','午','午','未','未','申','申','酉','酉','戌','戌','亥','亥','子'][hNow] || '';

  let specialStr = '';
  try {
    const ds = analyzeDaySpecial(y, mo, da);
    specialStr = (ds.special || []).map((x) => x.typeVi || x.type).slice(0, 3).join(' · ');
  } catch (_) {}

  let quote = null;
  try { quote = REMEDY_QUOTES[(y * 372 + mo * 31 + da) % REMEDY_QUOTES.length]; } catch (_) {}
  const resolvedQuote = resolveRemedyCitation(quote);
  const quoteHtml = resolvedQuote
    ? renderCitationBox({
        han: resolvedQuote.han,
        hv: resolvedQuote.hv,
        vi: resolvedQuote.vi,
        source: `${resolvedQuote.source} · trích dẫn đổi mỗi ngày`,
        badge: 'Danh ngôn cổ pháp hôm nay',
      })
    : '';

  const marqueeItems = CLASSICAL_BOOKS.map((b) => `<b>${_esc(b.han)}</b><span class="ld-mq-vi">${_esc(b.hv)}</span>✦`).join(' ');

  const card = document.createElement('section');
  card.className = 'card landing-card';
  card.id = 'landing-live';

  const HOUR_RANGE = {
    子: 'Tý (23:00–01:00)', 丑: 'Sửu (01:00–03:00)', 寅: 'Dần (03:00–05:00)', 卯: 'Mão (05:00–07:00)',
    辰: 'Thìn (07:00–09:00)', 巳: 'Tỵ (09:00–11:00)', 午: 'Ngọ (11:00–13:00)', 未: 'Mùi (13:00–15:00)',
    申: 'Thân (15:00–17:00)', 酉: 'Dậu (17:00–19:00)', 戌: 'Tuất (19:00–21:00)', 亥: 'Hợi (21:00–23:00)',
  };

  const renderHourDetail = (h) => {
    if (!h) return '';
    const tone = h.tone === 'cat' ? 'cat' : h.tone === 'hung' ? 'hung' : 'binh';
    const roadTxt = h.road === 'yellow' ? '☀ Hoàng Đạo · Cát giờ' : h.road === 'black' ? '☾ Hắc Đạo · Nên thận trọng' : '· Bình hòa';
    const advice = tone === 'cat'
      ? 'Thuận khởi sự, ký kết, xuất hành, trao đổi quan trọng.'
      : tone === 'hung'
        ? 'Tránh quyết định mạo hiểm hay tranh cãi; ưu tiên việc tĩnh, rà soát hồ sơ.'
        : 'Ổn định cho công việc thường nhật, học tập và chuẩn bị kế hoạch.';
    return `<div class="ld-hd-main">
      <span class="ld-hd-zhi">${_esc(h.zhi)}</span>
      <b>Giờ ${_esc(HOUR_RANGE[h.zhi] || h.zhi)}</b>
      <span class="ld-hd-badge ${tone}">${_esc(roadTxt)}</span>
      <span class="ld-hd-tip">Thần trực: <b>${_esc(h.deityVi || '—')}</b>${h.officerVi ? ` · Trực <b>${_esc(h.officerVi)}</b>` : ''}</span>
    </div>
    <div class="ld-hd-tip">💡 ${_esc(advice)}</div>`;
  };

  const initIdx = Math.max(0, hours.findIndex((h) => h.zhi === curZhi));
  const hourTile = (h, idx) => {
    const tone = h.tone === 'cat' ? 'cat' : h.tone === 'hung' ? 'hung' : 'binh';
    const isNow = h.zhi === curZhi;
    const isSel = idx === initIdx;
    return `<button type="button" class="ld-h ${tone}${isNow ? ' now' : ''}${isSel ? ' is-selected' : ''}" data-hour-idx="${idx}" aria-pressed="${isSel ? 'true' : 'false'}" title="${_esc(h.deityVi || '')} · ${_esc(h.officerVi || '')}直"><b>${_esc(h.zhi)}</b>${_esc((h.deityVi || '').slice(0, 5))}<br>${h.road === 'yellow' ? '☀' : h.road === 'black' ? '☾' : '·'} ${_esc(h.officerVi || '')}</button>`;
  };

  card.innerHTML = `
    <div class="ld-hero-band">
      <div class="ld-title">🌟 THIÊN THỜI HÔM NAY <span class="zh">今日天時</span>
        <span class="ld-date">${_esc(solar.toYmd())}</span>
      </div>
      <div class="ld-grid">
        <div class="ld-tile"><div class="ld-zh-big">${_esc(dayGZ)}</div><div class="ld-sub">Ngày ${_esc(dayAnimal)}</div></div>
        <div class="ld-tile"><div class="ld-zh-big">${_esc(lunarZh)}</div><div class="ld-sub">ÂL ${_esc(lunarNum)} · năm ${_esc(lunar.getYearInGanZhi())} (${_esc(yearAnimal.split(' · ')[0])})</div></div>
        <div class="ld-tile"><div class="ld-big">${hd ? _esc(hd.deityVi) : '—'}</div><div class="ld-sub">${hd ? (hd.road === 'yellow' ? '☀ Hoàng Đạo — CÁT' : '☾ Hắc Đạo — HẠN') : ''}</div></div>
        <div class="ld-tile"><div class="ld-big">${_esc(hd && hd.domain ? hd.domain : '—')}</div><div class="ld-sub">Ưu thế hôm nay</div></div>
      </div>
      ${specialStr ? `<div class="hint" style="margin-top:8px;font-size:12px">✨ Cát tinh: <b style="color:var(--gold-bright,#f2dc96)">${_esc(specialStr)}</b></div>` : ''}
      <div class="ld-sub" style="margin-top:11px;font-size:11.5px">⏳ 12 giờ hôm nay · chạm ô giờ để xem gợi ý nhanh</div>
      <div class="ld-hours">${hours.map(hourTile).join('')}</div>
      <div class="ld-hour-detail" id="ld-hour-detail" aria-live="polite">${renderHourDetail(hours[initIdx])}</div>
      <div class="ld-quote-wrap">${quoteHtml}</div>
      <div class="ld-cta">
        <div style="font-size:14.5px;font-weight:700;color:var(--gold-pale,#f8edd0)">✨ Xem thử Bản Đồ Mệnh Trực Quan (3 giây)</div>
        <div class="hint" style="font-size:11.5px;margin:4px 0 11px">Tranh Linh Tượng · Tinh Bàn 60 FPS · Sơn Thủy Vận Đồ 80 năm · Ít chữ dễ hiểu</div>
        <button type="button" class="btn-primary" id="landing-sample" style="height:auto;padding:10px 24px">🚀 Mở lá số mẫu</button>
      </div>
      <div class="ld-stats">
        <span class="ld-chip">🎨 10 Tranh Linh Tượng</span>
        <span class="ld-chip">🪐 Tinh Bàn 60 FPS</span>
        <span class="ld-chip">⛰ Sơn Thủy Vận Đồ</span>
        <span class="ld-chip">🏛 Cổ Pháp 3 Tầng</span>
      </div>
      <div class="ld-marquee"><div class="ld-marquee-inner">${marqueeItems} ${marqueeItems}</div></div>
    </div>`;

  formCard.insertAdjacentElement('afterend', card);

  const hourDetailEl = card.querySelector('#ld-hour-detail');
  card.querySelectorAll('.ld-h[data-hour-idx]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.hourIdx);
      card.querySelectorAll('.ld-h[data-hour-idx]').forEach((b) => {
        const active = b === btn;
        b.classList.toggle('is-selected', active);
        b.setAttribute('aria-pressed', active ? 'true' : 'false');
      });
      if (hourDetailEl && hours[idx]) {
        hourDetailEl.innerHTML = renderHourDetail(hours[idx]);
      }
    });
  });

  const sampleBtn = card.querySelector('#landing-sample');
  if (sampleBtn && typeof onSample === 'function') {
    sampleBtn.addEventListener('click', () => {
      const dEl = document.getElementById('date');
      const tEl = document.getElementById('time');
      const g = document.getElementById('g-nam');
      if (dEl) dEl.value = '1990-06-15';
      if (tEl) tEl.value = '10:00';
      if (g) g.checked = true;
      onSample();
    });
  }
}
