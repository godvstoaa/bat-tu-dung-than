// ============================================================================
//  ĐÀI DANH HIỆU & HUY HIỆU TRÊN ĐẦU — giao diện xem trước, lọc nhóm & đeo 1 chạm.
//  100% dựng bằng phần tử DOM thuần (0 innerHTML, 0 XSS), chuẩn bàn phím WAI-ARIA,
//  vệ sinh từ vựng !FEATURES.divination (Apple 4.3b), 0 chữ Hán, 0 từ cấm tiếng Anh,
//  và đồng bộ nhãn đầu 60 FPS không cấp phát chuỗi trên đường nóng.
// ============================================================================

import { FEATURES, TEXT } from './features.js';
import { getLang, tx } from './i18n.js';
import {
  DEFAULT_TITLE_ID,
  titlesState,
  equipTitle,
  setShowOverhead,
  markTitleSeen,
  markAllTitlesSeen,
} from './titles-state.js';
import {
  TITLE_RARITY,
  TITLE_CATEGORIES,
  categoryText,
  sanitizeTitleVi as sanitizeTitleViBase,
  titleMetaByName,
  displayPeerTitle,
} from './titles-data.js';
import {
  evaluateTitles,
  activeTitle,
  listTitlesWithProgress,
} from './titles-core.js';

export const TITLE_WIRE_RETRY_MS = 1600;

export function sanitizeTitleVi(raw, divOn = Boolean(FEATURES.divination)) {
  return sanitizeTitleViBase(raw, Boolean(divOn));
}

function isHiddenAncestor(node, stopAt = null) {
  for (let cur = node; cur && cur !== stopAt; cur = cur.parentNode) {
    if (cur.hidden === true || cur.hasAttribute?.('hidden')) return true;
  }
  return false;
}

function isCrisisLocked(doc) {
  const d = doc || globalThis.document || null;
  if (!d) return false;
  const host = d.getElementById?.('hq-panel') || d;
  if (!host || typeof host.querySelectorAll !== 'function') return false;
  if (host.hidden === true || host.hasAttribute?.('hidden')) return false;
  const rows = host.querySelectorAll('.hq-crisis-btns');
  for (let i = 0; i < rows.length; i++) {
    if (!isHiddenAncestor(rows[i], host)) return true;
  }
  return false;
}

function mk(doc, tag, cls = '', text = null) {
  const n = doc.createElement(tag);
  if (cls) n.className = cls;
  if (text !== null && text !== undefined) n.textContent = String(text);
  return n;
}

function mkBtn(doc, cls, text, onClick = null) {
  const b = mk(doc, 'button', cls, text);
  b.type = 'button';
  b.setAttribute?.('type', 'button');
  if (typeof onClick === 'function') b.onclick = onClick;
  return b;
}

function setId(node, id) {
  node.id = id;
  node.setAttribute?.('id', id);
  return node;
}

function setHidden(node, hidden) {
  if (!node) return node;
  const on = Boolean(hidden);
  node.hidden = on;
  if (on) node.setAttribute?.('hidden', '');
  else node.removeAttribute?.('hidden');
  return node;
}

function setDisabled(node, disabled) {
  if (!node) return node;
  const on = Boolean(disabled);
  node.disabled = on;
  if (on) node.setAttribute?.('disabled', '');
  else node.removeAttribute?.('disabled');
  return node;
}

function setData(node, camelKey, val) {
  if (!node) return node;
  const s = String(val ?? '');
  if (node.dataset) node.dataset[camelKey] = s;
  const kebab = camelKey.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`);
  node.setAttribute?.(`data-${kebab}`, s);
  return node;
}

function rarityLabelOf(tier, fallback = '') {
  const r = TITLE_RARITY?.[tier];
  return r?.name || fallback || 'Phàm';
}

// ============================================================================
//  1. ĐỒNG BỘ NHÃN ĐẦU NHÂN VẬT 3D (0 cấp phát chuỗi khung thường, 0 XSS)
// ============================================================================

export function syncOverheadNameTag(el, playerName, rawTitle = '', rarity = 0, icon = '') {
  if (!el) return;
  const nameStr = typeof playerName === 'string' ? playerName : String(playerName ?? '');
  const titleStr = typeof rawTitle === 'string' ? rawTitle : String(rawTitle ?? '');
  const lang = getLang();
  const divOn = Boolean(FEATURES.divination);

  if (
    el._hqN === nameStr &&
    el._hqT === titleStr &&
    el._hqR === rarity &&
    el._hqI === icon &&
    el._hqL === lang &&
    el._hqD === divOn
  ) {
    return;
  }
  el._hqN = nameStr;
  el._hqT = titleStr;
  el._hqR = rarity;
  el._hqI = icon;
  el._hqL = lang;
  el._hqD = divOn;
  if (el.dataset) {
    el.dataset.name = nameStr;
    el.dataset.title = titleStr;
  }

  const doc = el.ownerDocument || globalThis.document;
  if (!doc || typeof doc.createElement !== 'function') return;

  let badgeEl = el._hqBadgeEl;
  let nameEl = el._hqNameEl;
  if (!nameEl) {
    el.textContent = '';
    el.setAttribute?.('data-hq-no-i18n', '1');
    badgeEl = doc.createElement('span');
    badgeEl.className = 'hq-title-badge r1';
    if (badgeEl.style) badgeEl.style.textShadow = 'none';
    setHidden(badgeEl, true);
    nameEl = doc.createElement('span');
    nameEl.className = 'hq-name-txt';
    nameEl.setAttribute?.('data-hq-no-i18n', '1');
    el.append(badgeEl, nameEl);
    el._hqBadgeEl = badgeEl;
    el._hqNameEl = nameEl;
  }

  if (nameEl.textContent !== nameStr) nameEl.textContent = nameStr;

  if (!titleStr) {
    setHidden(badgeEl, true);
    badgeEl.textContent = '';
    el._hqHasBadge = false;
    return;
  }

  const meta = titleMetaByName(titleStr, divOn);
  const localizedVi = meta ? meta.name : displayPeerTitle(titleStr, divOn);
  if (!localizedVi) {
    setHidden(badgeEl, true);
    badgeEl.textContent = '';
    el._hqHasBadge = false;
    return;
  }

  const effRarity = Math.max(1, Math.min(5, Number(rarity) || meta?.rarity || 1));
  const effIcon = icon || meta?.icon || '';
  const translated = tx(localizedVi, lang);
  const badgeTxt = effIcon ? `${effIcon} ${translated}` : translated;
  const cls = `hq-title-badge r${effRarity}`;

  if (badgeEl.className !== cls) badgeEl.className = cls;
  if (badgeEl.textContent !== badgeTxt) badgeEl.textContent = badgeTxt;
  setHidden(badgeEl, false);
  el._hqHasBadge = true;
}

// ============================================================================
//  2. ĐÀI DANH HIỆU — titlesBody(api, opts)
// ============================================================================

export function titlesBody(api, opts = {}) {
  const doc = opts?.doc || globalThis.document;
  if (!doc || typeof doc.createElement !== 'function') {
    throw new TypeError('titlesBody: cần môi trường DOM hợp lệ.');
  }

  const st = api?.state || {};
  titlesState(st);

  const resolveDivOn = () => {
    if (typeof opts?.divinationEnabled === 'boolean') {
      return Boolean(FEATURES.divination && opts.divinationEnabled);
    }
    if (typeof opts?.divination === 'boolean') {
      return Boolean(FEATURES.divination && opts.divination);
    }
    return Boolean(FEATURES.divination);
  };

  const buildEvalCtx = () => {
    const careerSummary = typeof opts?.getCareerSummary === 'function'
      ? opts.getCareerSummary()
      : (typeof api?.getCareerSummary === 'function' ? api.getCareerSummary() : null);
    const homeScore = typeof opts?.getHomeScore === 'function'
      ? opts.getHomeScore()
      : (typeof api?.getHomeScore === 'function' ? api.getHomeScore() : null);
    return {
      careerSummary: careerSummary || null,
      homeScore: Number.isFinite(homeScore) ? homeScore : null,
      divinationEnabled: resolveDivOn(),
    };
  };

  // Mở khóa đồng bộ khi mở bảng & giữ dấu "Mới" trong suốt phiên xem hiện tại
  const initCtx = buildEvalCtx();
  const newlyOnOpen = evaluateTitles(st, initCtx);
  const initialView = listTitlesWithProgress(st, initCtx);
  const sessionUnseen = new Set();
  for (let i = 0; i < initialView.items.length; i++) {
    const it = initialView.items[i];
    if (it.unlocked && !it.seen) sessionUnseen.add(it.id);
  }
  const markedCount = markAllTitlesSeen(st);
  if (newlyOnOpen.length > 0 || markedCount > 0) {
    api?.save?.();
  }

  const validCatIds = new Set(['all', 'unlocked']);
  for (let i = 0; i < TITLE_CATEGORIES.length; i++) {
    validCatIds.add(TITLE_CATEGORIES[i].id);
  }
  let activeCat = validCatIds.has(opts?.initialCategory) ? opts.initialCategory : 'all';

  const root = mk(doc, 'div', opts?.embedded ? 'hq-titles is-embedded' : 'hq-titles');
  setData(root, 'titlesCategory', activeCat);

  const heroBox = mk(doc, 'section', 'hq-titles-hero');
  const tablist = mk(doc, 'div', 'hq-titles-tabs');
  tablist.setAttribute('role', 'tablist');
  tablist.setAttribute('aria-label', 'Lọc nhóm danh hiệu');

  const panel = setId(mk(doc, 'section', 'hq-titles-panel'), 'hq-titles-list');
  panel.setAttribute('role', 'tabpanel');
  panel.tabIndex = 0;
  panel.setAttribute('tabindex', '0');

  root.append(heroBox, tablist, panel);

  function emitChange() {
    if (typeof api?.titleChanged === 'function') {
      api.titleChanged();
    } else {
      api?.save?.();
      api?.refreshHud?.();
    }
    if (typeof opts?.onStateChanged === 'function') {
      opts.onStateChanged();
    }
  }

  function renderHero(view, divOn) {
    heroBox.replaceChildren();

    const act = view.active || activeTitle(st, { divinationEnabled: divOn });
    const actRarity = Math.max(1, Math.min(5, Number(act?.rarity) || 1));
    const actIcon = act?.icon || '🎖';
    const actName = sanitizeTitleVi(act?.name || 'Khách Vãng Lai', divOn);
    const actRarityName = sanitizeTitleVi(act?.rarityName || rarityLabelOf(actRarity), divOn);
    const rawPlayerName = typeof st?.player?.name === 'string' ? st.player.name.trim() : '';

    const autoDefaultLabel = divOn ? 'Theo đạo hạnh mặc định' : 'Theo bậc tu học mặc định';
    const topRow = mk(doc, 'div', 'hq-titles-hero-top');
    const modeText = mk(
      doc,
      'span',
      'hq-titles-mode',
      act?.isAuto ? `🎖 Đang đeo · ${autoDefaultLabel}` : '🎖 Đang đeo · Đang cố định',
    );
    const counterBadge = mk(
      doc,
      'span',
      'hq-titles-counter',
      `${view.unlockedCount}/${view.totalCount} đã mở`,
    );
    setData(counterBadge, 'titlesCounter', `${view.unlockedCount}/${view.totalCount}`);
    topRow.append(modeText, counterBadge);

    // Khung xem trước trực tiếp bảng tên ([🎖 Danh hiệu] · Tên Nhân Vật + huy hiệu trên đầu)
    const previewBox = mk(doc, 'div', 'hq-titles-preview');
    previewBox.setAttribute('role', 'region');
    previewBox.setAttribute('aria-label', 'Xem trước bảng tên nhân vật');

    const stage = mk(
      doc,
      'div',
      view.showOverhead ? 'hq-titles-preview-stage' : 'hq-titles-preview-stage is-overhead-off',
    );
    const mockName = mk(doc, 'div', 'hq-titles-mock-name');
    const mockBadge = mk(doc, 'span', `hq-title-badge r${actRarity}`, `${actIcon} ${actName}`);
    setHidden(mockBadge, !view.showOverhead);
    const mockPlayerTxt = mk(doc, 'span', 'hq-titles-mock-name-txt', rawPlayerName || 'Lữ khách');
    if (rawPlayerName) mockPlayerTxt.setAttribute('data-hq-no-i18n', '1');
    mockName.append(mockBadge, mockPlayerTxt);
    stage.append(mockName);

    const inlineLine = mk(doc, 'div', 'hq-titles-inline-line');
    const inlinePill = mk(doc, 'span', `hq-title-inline-pill r${actRarity}`, `${actIcon} ${actName}`);
    const sep1 = mk(doc, 'span', 'hq-titles-inline-sep', '·');
    sep1.setAttribute('aria-hidden', 'true');
    const inlinePlayer = mk(doc, 'span', 'hq-titles-inline-player', rawPlayerName || 'Lữ khách');
    if (rawPlayerName) inlinePlayer.setAttribute('data-hq-no-i18n', '1');
    const inlineRarity = mk(doc, 'span', `hq-title-rarity r${actRarity}`, actRarityName);
    inlineLine.append(inlinePill, sep1, inlinePlayer, inlineRarity);

    previewBox.append(stage, inlineLine);

    const actions = mk(doc, 'div', 'hq-titles-hero-actions');
    const autoBtn = mkBtn(doc, 'hq-titles-act-btn', `✨ ${autoDefaultLabel}`, () => {
      if (isCrisisLocked(doc)) return;
      equipTitle(st, null);
      emitChange();
      api?.toast?.('Đã chuyển về danh hiệu mặc định tự động.');
      rerender(false);
    });
    setData(autoBtn, 'titlesAct', 'auto');
    autoBtn.setAttribute('aria-pressed', String(Boolean(act?.isAuto)));

    const overheadBtn = mkBtn(
      doc,
      'hq-titles-act-btn',
      view.showOverhead ? '👁 Hiện trên đầu: Bật' : '👁 Hiện trên đầu: Tắt',
      () => {
        if (isCrisisLocked(doc)) return;
        const next = setShowOverhead(st, !view.showOverhead);
        emitChange();
        api?.toast?.(next ? 'Đã bật hiển thị danh hiệu trên đầu nhân vật.' : 'Đã ẩn danh hiệu trên đầu nhân vật.');
        rerender(false);
      },
    );
    setData(overheadBtn, 'titlesAct', 'overhead');
    overheadBtn.setAttribute('role', 'switch');
    overheadBtn.setAttribute('aria-checked', String(Boolean(view.showOverhead)));

    actions.append(autoBtn, overheadBtn);
    heroBox.append(topRow, previewBox, actions);
  }

  function buildTabSpecs(view, divOn) {
    const specs = [
      {
        id: 'all',
        tabId: 'hq-titles-tab-all',
        label: '🎖 Tất cả',
        countText: `${view.unlockedCount}/${view.totalCount}`,
        desc: '',
      },
      {
        id: 'unlocked',
        tabId: 'hq-titles-tab-unlocked',
        label: '✓ Đã mở',
        countText: `${view.unlockedCount}`,
        desc: '',
      },
    ];

    const cats = Array.isArray(view.categories) && view.categories.length > 0
      ? view.categories
      : TITLE_CATEGORIES.map((c) => {
          const ct = categoryText(c, divOn);
          const matching = view.items.filter((it) => it.category === c.id);
          return {
            id: c.id,
            icon: c.icon,
            name: ct.name,
            desc: ct.desc,
            unlockedCount: matching.filter((it) => it.unlocked).length,
            totalCount: matching.length,
          };
        });

    for (let i = 0; i < cats.length; i++) {
      const cat = cats[i];
      const cleanCatName = sanitizeTitleVi(cat.name, divOn);
      specs.push({
        id: cat.id,
        tabId: `hq-titles-tab-${cat.id}`,
        label: `${cat.icon || '✦'} ${cleanCatName}`,
        countText: `${cat.unlockedCount}/${cat.totalCount}`,
        desc: sanitizeTitleVi(cat.desc || '', divOn),
      });
    }
    return specs;
  }

  function renderTabs(specs, focusActiveTab = false) {
    tablist.replaceChildren();
    const tabButtons = [];

    for (let i = 0; i < specs.length; i++) {
      const spec = specs[i];
      const isSel = spec.id === activeCat;
      const btn = setId(mkBtn(doc, 'hq-titles-tab hq-titles-filter', null, () => {
        if (isCrisisLocked(doc)) return;
        activeCat = spec.id;
        rerender(false);
      }), spec.tabId);
      btn.setAttribute('role', 'tab');
      btn.setAttribute('aria-selected', String(isSel));
      btn.setAttribute('aria-controls', 'hq-titles-list');
      btn.tabIndex = isSel ? 0 : -1;
      btn.setAttribute('tabindex', isSel ? '0' : '-1');
      setData(btn, 'titlesCat', spec.id);

      const labelSpan = mk(doc, 'span', '', spec.label);
      const countSpan = mk(doc, 'span', 'hq-titles-tab-count', spec.countText);
      btn.append(labelSpan, countSpan);

      if (isSel) {
        panel.setAttribute('aria-labelledby', spec.tabId);
      }
      tabButtons.push(btn);
      tablist.append(btn);
    }

    tablist.onkeydown = (e) => {
      if (isCrisisLocked(doc)) return;
      const curIdx = specs.findIndex((s) => s.id === activeCat);
      if (curIdx < 0) return;
      let nextIdx = -1;
      if (e.key === 'ArrowRight') nextIdx = (curIdx + 1) % specs.length;
      else if (e.key === 'ArrowLeft') nextIdx = (curIdx + specs.length - 1) % specs.length;
      else if (e.key === 'Home') nextIdx = 0;
      else if (e.key === 'End') nextIdx = specs.length - 1;
      if (nextIdx >= 0) {
        e.preventDefault?.();
        activeCat = specs[nextIdx].id;
        rerender(true);
      }
    };

    if (focusActiveTab) {
      const idx = specs.findIndex((s) => s.id === activeCat);
      const targetBtn = tabButtons[idx];
      if (targetBtn) {
        targetBtn.focus?.({ preventScroll: true });
        targetBtn.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
      }
    }
  }

  function renderCard(item, divOn) {
    const rarity = Math.max(1, Math.min(5, Number(item.rarity) || 1));
    const cleanName = sanitizeTitleVi(item.name, divOn);
    const cleanDesc = sanitizeTitleVi(item.desc || '', divOn);
    const cleanHint = sanitizeTitleVi(item.hint || '', divOn);
    const cleanCatName = sanitizeTitleVi(item.categoryName || '', divOn);
    const cleanRarityName = sanitizeTitleVi(item.rarityName || rarityLabelOf(rarity), divOn);

    const curVal = Number.isFinite(item.current)
      ? item.current
      : (Number.isFinite(item.cur) ? item.cur : (item.unlocked ? 1 : 0));
    const maxVal = Number.isFinite(item.target) && item.target > 0
      ? item.target
      : (Number.isFinite(item.max) && item.max > 0 ? item.max : 1);
    const pctVal = Number.isFinite(item.pct)
      ? Math.max(0, Math.min(100, Math.round(item.pct)))
      : Math.max(0, Math.min(100, Math.round((Math.min(curVal, maxVal) / maxVal) * 100)));
    const rawProg = item.progressText || `${curVal}/${maxVal}`;
    const cleanProgTxt = sanitizeTitleVi(rawProg, divOn);
    const progCounter = /\d+\s*\/\s*\d+/.test(cleanProgTxt) ? cleanProgTxt : `${curVal}/${maxVal}`;

    const cls = [
      'hq-title-card',
      `r${rarity}`,
      item.unlocked ? 'is-unlocked' : 'is-locked',
      item.isEquipped ? 'is-equipped' : '',
    ].filter(Boolean).join(' ');

    const card = mk(doc, 'article', cls);
    setData(card, 'titleId', item.id);

    const top = mk(doc, 'div', 'hq-title-card-top');
    const ic = mk(doc, 'span', 'hq-title-ic', item.icon || '🎖');
    ic.setAttribute('aria-hidden', 'true');

    const meta = mk(doc, 'div', 'hq-title-meta');
    const nameEl = mk(doc, 'strong', 'hq-title-name', cleanName);
    const badges = mk(doc, 'div', 'hq-title-badges');
    badges.append(mk(doc, 'span', `hq-title-rarity r${rarity}`, cleanRarityName));
    if (cleanCatName) {
      badges.append(mk(doc, 'span', 'hq-title-cat', cleanCatName));
    }
    if (item.unlocked && (!item.seen || sessionUnseen.has(item.id))) {
      badges.append(mk(doc, 'span', 'hq-title-new', 'Mới'));
    }
    meta.append(nameEl, badges);
    top.append(ic, meta);

    const bodyInfo = mk(doc, 'div', 'hq-title-meta');
    if (cleanDesc) {
      bodyInfo.append(mk(doc, 'p', 'hq-title-desc', cleanDesc));
    }
    if (!item.unlocked && cleanHint && cleanHint !== cleanDesc) {
      bodyInfo.append(mk(doc, 'p', 'hq-title-hint', `🔒 ${cleanHint}`));
    }

    const progWrap = mk(doc, 'div', 'hq-title-prog-wrap');
    const bar = mk(doc, 'div', 'hq-title-bar');
    bar.setAttribute('role', 'progressbar');
    bar.setAttribute('aria-valuemin', '0');
    bar.setAttribute('aria-valuemax', String(maxVal));
    bar.setAttribute('aria-valuenow', String(Math.min(curVal, maxVal)));
    bar.setAttribute('aria-label', cleanName);
    const fill = mk(doc, 'i', 'hq-title-bar-fill');
    fill.style.width = `${item.unlocked ? 100 : pctVal}%`;
    bar.append(fill);
    const progTxtEl = mk(doc, 'span', 'hq-title-prog-txt', progCounter);
    progWrap.append(bar, progTxtEl);

    const actRow = mk(doc, 'div', 'hq-title-card-act');
    if (item.unlocked && item.isEquipped) {
      const eqBtn = mkBtn(doc, 'hq-btn hq-title-equip-btn is-active', 'Đang đeo ✓', () => {
        if (isCrisisLocked(doc)) return;
        if (item.isPinned) {
          equipTitle(st, null);
          api?.toast?.('Đã chuyển về danh hiệu mặc định tự động.');
        } else {
          equipTitle(st, item.id);
          api?.toast?.(`Đã đeo danh hiệu «${cleanName}».`);
        }
        markTitleSeen(st, item.id);
        sessionUnseen.delete(item.id);
        emitChange();
        rerender(false);
      });
      setData(eqBtn, 'titleEquip', item.id);
      eqBtn.setAttribute('aria-pressed', 'true');
      actRow.append(eqBtn);
    } else if (item.unlocked) {
      const wearBtn = mkBtn(doc, 'hq-btn hq-primary hq-title-equip-btn', 'Đeo danh hiệu', () => {
        if (isCrisisLocked(doc)) return;
        if (equipTitle(st, item.id)) {
          markTitleSeen(st, item.id);
          sessionUnseen.delete(item.id);
          emitChange();
          api?.toast?.(`Đã đeo danh hiệu «${cleanName}».`);
          rerender(false);
        }
      });
      setData(wearBtn, 'titleEquip', item.id);
      wearBtn.setAttribute('aria-pressed', 'false');
      actRow.append(wearBtn);
    } else {
      const lockBtn = mkBtn(doc, 'hq-btn hq-title-equip-btn', `Chưa mở (${progCounter})`);
      setDisabled(lockBtn, true);
      setData(lockBtn, 'titleLocked', item.id);
      actRow.append(lockBtn);
    }

    card.append(top, bodyInfo, progWrap, actRow);
    return card;
  }

  function renderPanel(view, specs, divOn) {
    panel.replaceChildren();
    const curSpec = specs.find((s) => s.id === activeCat) || specs[0];
    if (curSpec?.desc) {
      panel.append(mk(doc, 'p', 'hq-titles-cat-desc', curSpec.desc));
    }

    let list = view.items;
    if (activeCat === 'unlocked') {
      list = view.items.filter((it) => it.unlocked);
    } else if (activeCat !== 'all') {
      list = view.items.filter((it) => it.category === activeCat);
    }

    if (list.length === 0) {
      panel.append(mk(doc, 'p', 'hq-titles-empty', 'Chưa có danh hiệu nào trong mục này.'));
      return;
    }

    const grid = mk(doc, 'div', 'hq-titles-grid');
    for (let i = 0; i < list.length; i++) {
      grid.append(renderCard(list[i], divOn));
    }
    panel.append(grid);
  }

  function rerender(focusActiveTab = false) {
    const divOn = resolveDivOn();
    const ctx = buildEvalCtx();
    const newly = evaluateTitles(st, ctx);
    if (newly.length > 0) api?.save?.();

    const view = listTitlesWithProgress(st, ctx);
    setData(root, 'titlesCategory', activeCat);
    const specs = buildTabSpecs(view, divOn);
    renderHero(view, divOn);
    renderTabs(specs, focusActiveTab);
    renderPanel(view, specs, divOn);
  }

  rerender(false);
  return root;
}

// ============================================================================
//  3. CẦU NỐI GỌN CHO MAIN.JS — createTitlesBridge(opts) (<= 9 dòng móc lõi)
// ============================================================================

export function createTitlesBridge({
  getState,
  getCareerSummary = null,
  getHomeScore = null,
  getAccount = null,
  getNet = null,
  getPanel = null,
  getApi = null,
  save = null,
  updateHud = null,
  toast = null,
  buzz = null,
  divinationEnabled = Boolean(FEATURES.divination),
  retryMs = TITLE_WIRE_RETRY_MS,
} = {}) {
  const safeRetryMs = Math.max(50, Number(retryMs) || TITLE_WIRE_RETRY_MS);
  let lastWireTitle = '';
  let lastSentAt = 0;
  let trailingWireTitle = null;
  let trailingTimer = null;
  let pendingCloudWireTitle = null;

  function evalCtx(extra = {}) {
    return {
      careerSummary: typeof getCareerSummary === 'function' ? getCareerSummary() : null,
      homeScore: extra.homeScore ?? (typeof getHomeScore === 'function' ? getHomeScore() : null),
      divinationEnabled: Boolean(FEATURES.divination && divinationEnabled),
      ...(extra.now !== undefined ? { now: extra.now } : {}),
    };
  }

  function clearTrailingTimer() {
    if (trailingTimer) {
      clearTimeout(trailingTimer);
      trailingTimer = null;
    }
  }

  function flushTrailing() {
    trailingTimer = null;
    if (!trailingWireTitle) return;
    const rem = safeRetryMs - (Date.now() - lastSentAt);
    if (rem > 0) {
      trailingTimer = setTimeout(flushTrailing, rem + 10);
      trailingTimer?.unref?.();
      return;
    }
    const w = trailingWireTitle;
    trailingWireTitle = null;
    lastSentAt = Date.now();
    const net = typeof getNet === 'function' ? getNet() : null;
    net?.setTitle?.(w);
  }

  function scheduleWireTitle(nextWire, { force = false } = {}) {
    if (!nextWire || (!force && nextWire === lastWireTitle)) return;
    lastWireTitle = nextWire;

    const acc = typeof getAccount === 'function' ? getAccount() : null;
    if (acc && typeof acc.loggedIn === 'function' && acc.loggedIn() && !acc.synced) {
      pendingCloudWireTitle = nextWire;
    } else if (acc?.synced) {
      pendingCloudWireTitle = null;
    }

    const now = Date.now();
    const elapsed = lastSentAt > 0 ? now - lastSentAt : safeRetryMs;
    if (elapsed >= safeRetryMs) {
      clearTrailingTimer();
      trailingWireTitle = null;
      lastSentAt = now;
      const net = typeof getNet === 'function' ? getNet() : null;
      net?.setTitle?.(nextWire);
      return;
    }

    trailingWireTitle = nextWire;
    clearTrailingTimer();
    trailingTimer = setTimeout(flushTrailing, Math.max(20, safeRetryMs - elapsed));
    trailingTimer?.unref?.();
  }

  function migrateVeteranBaseline() {
    const st = getState?.();
    if (!st || typeof st !== 'object') return null;
    const ts = titlesState(st);
    const unlockedKeys = Object.keys(ts.unlocked || {});
    const onlyDefault = unlockedKeys.length <= 1
      && (unlockedKeys.length === 0 || unlockedKeys[0] === DEFAULT_TITLE_ID);
    const ctx1 = evalCtx({ now: 1 });
    const hasExistingProgress = (Number(st.xp) || 0) > 0
      || (Number(st.phucKhi) || 0) > 0
      || (Array.isArray(st.profiles) && st.profiles.length > 0)
      || (Array.isArray(st.caseLog) && st.caseLog.length > 0)
      || Object.keys(st.achievements || {}).length > 0
      || Object.keys(st.saga?.done || {}).length > 0
      || Object.keys(st.saga?.claimed || {}).length > 0
      || Boolean(st.tutorial?.done || (Number(st.tutorial?.step) || 0) > 0)
      || Boolean(st.home?.own)
      || (Number(st.realm?.idx) || 0) > 0
      || (Number(st.incarnation?.n) || 0) > 0
      || (Number(st.ascended?.count) || 0) > 0
      || Boolean(st.life)
      || Boolean((ctx1.careerSummary?.totalCompleted || 0) > 0);

    if (onlyDefault && hasExistingProgress) {
      const migrated = evaluateTitles(st, ctx1);
      if (migrated.length > 0) markAllTitlesSeen(st);
    }
    const cur = activeTitle(st, evalCtx());
    lastWireTitle = cur.wireName;
    return cur;
  }

  function onAccountStateChange(accState) {
    const acc = accState && typeof accState.synced === 'boolean'
      ? accState
      : (typeof getAccount === 'function' ? getAccount() : null);
    if (acc?.synced && pendingCloudWireTitle) {
      const w = pendingCloudWireTitle;
      pendingCloudWireTitle = null;
      scheduleWireTitle(w, { force: true });
    }
  }

  function evaluateAndNotify(extra = {}) {
    const st = getState?.();
    if (!st) return [];
    const divOn = Boolean(FEATURES.divination && divinationEnabled);
    const newly = evaluateTitles(st, evalCtx(extra));
    if (newly.length === 1) {
      toast?.(`🎖 Danh hiệu mới: ${sanitizeTitleVi(newly[0].name, divOn)}`);
      buzz?.('heavy');
    } else if (newly.length > 1) {
      const first = sanitizeTitleVi(newly[0].name, divOn);
      toast?.(`🎖 Mở ${newly.length} danh hiệu mới: ${first}…`);
      buzz?.('heavy');
    }
    const cur = activeTitle(st, evalCtx(extra));
    if (newly.length > 0) save?.();
    scheduleWireTitle(cur.wireName);
    return newly;
  }

  function currentActive() {
    const st = getState?.();
    return activeTitle(st || {}, evalCtx());
  }

  function openTitles(initialCategory = 'all') {
    const panel = typeof getPanel === 'function' ? getPanel() : null;
    const api = typeof getApi === 'function' ? getApi() : null;
    if (!panel?.open || !api) return;
    panel.open({
      title: '🎖 Các Danh Hiệu',
      body: titlesBody(api, {
        initialCategory,
        divinationEnabled: Boolean(FEATURES.divination && divinationEnabled),
        getCareerSummary,
        getHomeScore,
      }),
    });
  }

  function titleChanged() {
    const st = getState?.();
    if (!st) return;
    save?.();
    updateHud?.();
    const cur = activeTitle(st, evalCtx());
    scheduleWireTitle(cur.wireName, { force: true });
  }

  function dispose() {
    clearTrailingTimer();
    trailingWireTitle = null;
    pendingCloudWireTitle = null;
  }

  return {
    migrateVeteranBaseline,
    evaluateAndNotify,
    onAccountStateChange,
    currentActive,
    openTitles,
    titleChanged,
    dispose,
  };
}
