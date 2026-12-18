// Kiểm H5 (IMPLEMENTATION-HANDOFF) — dock hẹp 360/375/390 trên pointer:fine + thẻ tân thủ
// không đè minimap, vùng chạm ≥38px. Thiết kế: docs/designs/UI-GOALS-DESIGN.md §A (A1/A2/A3),
// nghiệm thu T3–T6. Test TĨNH: đọc src/game/game.css + src/game/markup.js + src/game/main.js,
// suy hình học từ CSS (không cần browser — browser chỉ dùng cho nghiệm thu T3/T4 sau này).
// Chạy: node scripts/test-css-narrow.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

let passed = 0;
const test = (name, fn) => { try { fn(); passed++; console.log('✓', name); } catch (e) { console.error('✗', name, '\n ', e.message); process.exitCode = 1; } };

const css = readFileSync(new URL('../src/game/game.css', import.meta.url), 'utf8');
const gameHtml = readFileSync(new URL('../game.html', import.meta.url), 'utf8');
const sagaCss = readFileSync(new URL('../src/game/saga.css', import.meta.url), 'utf8');
const titlesCss = readFileSync(new URL('../src/game/titles.css', import.meta.url), 'utf8');
const mountjs = readFileSync(new URL('../src/game/mount.js', import.meta.url), 'utf8');
const markup = readFileSync(new URL('../src/game/markup.js', import.meta.url), 'utf8');
const mainjs = readFileSync(new URL('../src/game/main.js', import.meta.url), 'utf8');

// ---- parser CSS tối giản: rule thường + @media/@keyframes lồng nhau, bỏ comment ----------
function parseCss(text) {
  const src = text.replace(/\/\*[\s\S]*?\*\//g, '');
  const rules = [];
  let i = 0;
  const readBlock = (media) => {
    while (i < src.length) {
      while (i < src.length && /\s/.test(src[i])) i++;
      if (i >= src.length) return;
      if (src[i] === '}') { i++; return; }
      let j = i;
      while (j < src.length && src[j] !== '{' && src[j] !== ';' && src[j] !== '}') j++;
      const prelude = src.slice(i, j).trim();
      if (src[j] === '{') {
        i = j + 1;
        if (prelude.startsWith('@')) readBlock(media ? `${media} ${prelude}` : prelude); // @media/@keyframes/@supports
        else {
          let k = i;
          while (k < src.length && src[k] !== '}') k++;
          const decls = {};
          for (const d of src.slice(i, k).split(';')) {
            const m = d.match(/^\s*([a-zA-Z-]+)\s*:\s*(.+?)\s*$/);
            if (m) decls[m[1].toLowerCase()] = m[2];
          }
          rules.push({ media: media || null, sel: prelude, decls });
          i = k + 1;
        }
      } else i = j + 1; // @import/đóng block lạ — bỏ
    }
  };
  readBlock(null);
  return rules;
}
const rules = parseCss(css);

// Gom giá trị 1 thuộc tính theo thứ tự file (rule sau thắng), chọn selector khớp
// `match` và KHÔNG nằm trong @media pointer:coarse (tránh dính rule quạt .hq-fan).
function resolve(prop, match) {
  let out = null;
  for (const r of rules) {
    if (r.media && /pointer:\s*coarse/.test(r.media)) continue;
    if (!r.sel.split(',').some((s) => match(s.trim()))) continue;
    if (r.decls[prop] !== undefined) out = r.decls[prop];
  }
  return out;
}
const px = (v) => (v == null ? null : Number(parseFloat(v))); // '76px' → 76
// Tính giá trị min(...)/calc(...)/Npx/Nvw theo viewport vw (env() = 0).
function evalLen(v, vw) {
  const one = (t) => {
    t = t.trim();
    if (t === '100%') return vw;
    if (/px$/.test(t)) return Number(parseFloat(t));
    if (/vw$/.test(t)) return (parseFloat(t) / 100) * vw;
    if (/env\(/.test(t)) return 0;
    if (/calc\(/.test(t)) {
      const inner = t.replace(/^calc\(/, '').replace(/\)$/, '');
      const val = inner.replace(/100%/g, String(vw)).replace(/([0-9.]+)px/g, '$1').replace(/env\([^)]*\)/g, '0');
      return Function(`"use strict";return (${val})`)();
    }
    return null;
  };
  if (v == null) return null;
  if (/^min\(/.test(v)) {
    const inner = v.slice(4, -1);
    const parts = [];
    let depth = 0, cur = '';
    for (const ch of inner) {
      if (ch === '(') depth++;
      if (ch === ')') depth--;
      if (ch === ',' && depth === 0) { parts.push(cur); cur = ''; } else cur += ch;
    }
    parts.push(cur);
    return Math.min(...parts.map((p) => evalLen(p, vw)).filter((x) => x != null));
  }
  return one(v);
}

// ---- sự kiện nền (markup.js:41-48) ---------------------------------------------------------
const navMatch = markup.match(/<nav class="hq-dock"[\s\S]*?<\/nav>/);
const dockBtns = navMatch ? (navMatch[0].match(/class="hq-dbtn"/g) || []).length : 0;
const btnMinW = px(resolve('min-width', (s) => /^\.hq-dbtn$/.test(s)));
const gap = px(resolve('gap', (s) => s === '.hq-dock'));
const padShorthand = (resolve('padding', (s) => s === '.hq-dock') || '').split(/\s+/);
const padX = padShorthand.length >= 2 ? px(padShorthand[1]) : px(padShorthand[0]); // [dọc, ngang] | [tất cả]

const VIEWPORTS = [360, 375, 390];

test('Sự kiện: dock có 6 nút .hq-dbtn trong nav .hq-dock (markup.js)', () => {
  assert.equal(dockBtns, 6, 'bất biến UI-GOALS-DESIGN §A: không đổi số lượng nút dock trên fine pointer');
});

test('Hình học: 6 nút (min-width 76 + gap 6 + padding 10×2) tràn 360/375/390 — cuộn là bắt buộc', () => {
  assert.ok(btnMinW != null && gap != null && padX != null, 'phải đọc được min-width/gap/padding từ game.css');
  const minContent = dockBtns * btnMinW + (dockBtns - 1) * gap + 2 * padX; // 6×76+5×6+20 = 506 > đo Browser Use 496 (H5)
  for (const vw of VIEWPORTS) assert.ok(minContent > vw, `tại ${vw}px cần tối thiểu ${minContent}px`);
});

test('.hq-game vẫn overflow:hidden → nội dung tràn chỉ thoát được nếu TỰ dock cuộn', () => {
  const ov = resolve('overflow', (s) => s === '.hq-game');
  assert.equal(ov, 'hidden', 'game.css .hq-game phải giữ overflow:hidden (ancestor cắt mọi tràn)');
});

test('KEY — Dock (fine pointer, không .hq-fan) phải là scroll-container: overflow-x auto|scroll', () => {
  // Chấp nhận selector .hq-dock hoặc .hq-dock:not(.hq-fan); loại rule quạt .hq-dock.hq-fan
  // (nằm trong @media pointer:coarse) và mọi media coarse (đã lọc ở resolve).
  const ovx = resolve('overflow-x', (s) => /^\.hq-dock(:not\(\.hq-fan\))?$/.test(s))
    ?? resolve('overflow', (s) => /^\.hq-dock(:not\(\.hq-fan\))?$/.test(s))?.split(/\s+/)[0];
  assert.ok(ovx === 'auto' || ovx === 'scroll', `overflow-x của .hq-dock phải là auto|scroll, đang: ${ovx ?? 'không khai báo (mặc định visible)'} — 6 nút 506px > 360px sẽ bị .hq-game cắt, chuột lẫn Tab không tới được nút 5–6`);
});

test('KEY — 6 nút truy cập được ở 360/375/390: dock cuộn được ⇒ nút ngoài viewport vào được bằng scroll/focus', () => {
  const ovx = resolve('overflow-x', (s) => /^\.hq-dock(:not\(\.hq-fan\))?$/.test(s));
  const minContent = dockBtns * btnMinW + (dockBtns - 1) * gap + 2 * padX;
  for (const vw of VIEWPORTS) {
    if (minContent > vw) assert.ok(ovx === 'auto' || ovx === 'scroll', `tại ${vw}px: tràn ${minContent}px nhưng dock không cuộn được`);
  }
});

test('Không hồi quy quạt coarse: rule .hq-dock.hq-fan vẫn nằm trong @media (pointer: coarse)', () => {
  const fan = rules.find((r) => /^\.hq-dock\.hq-fan$/.test(r.sel) && r.media && /pointer:\s*coarse/.test(r.media));
  assert.ok(fan, 'game.css phải giữ block .hq-dock.hq-fan trong @media (pointer: coarse) — bất biến P16/T6');
});

// ---- thẻ tân thủ vs minimap (UI-GOALS-DESIGN §A3, nghiệm thu T5) -----------------------------
const tutLeft = evalLen(resolve('left', (s) => s === '.hq-tut'), 0) ?? 0;
const tutTopRaw = resolve('top', (s) => s === '.hq-tut') || '';
const tutTop = Number((tutTopRaw.match(/([0-9.]+)px/) || [0, 0])[1]); // calc(Npx + env(...)) → N (env=0)
const tutWidthVal = resolve('width', (s) => s === '.hq-tut') ?? resolve('max-width', (s) => s === '.hq-tut');
// minimap-wrap: top 8 · right 8 · circle 112×112 · gap 4 · nhãn .hq-pin-txt max-width 150 (cột phải lấy trần 150)
const mmTop = evalLen(resolve('top', (s) => s === '.hq-minimap-wrap'), 0) ?? 0;
const mmRight = evalLen(resolve('right', (s) => s === '.hq-minimap-wrap'), 0) ?? 0;
const mmCircle = evalLen((rules.find((r) => r.sel === '.hq-minimap-wrap .hq-minimap') || { decls: {} }).decls.width, 0) ?? 112;
const mmGap = evalLen((rules.find((r) => /^\.hq-minimap-wrap$/.test(r.sel)) || { decls: {} }).decls.gap, 0) ?? 4;
const pinFont = evalLen((rules.find((r) => r.sel === '.hq-pin-txt') || { decls: {} }).decls['font-size'], 0) ?? 11.5;
const pinPad = evalLen(((rules.find((r) => r.sel === '.hq-pin-txt') || { decls: {} }).decls.padding || '2px').split(/\s+/)[0], 0) ?? 2;
const mmColW = Math.max(mmCircle, 150); // cột phải = trần max-width nhãn pin (thận trọng)
const mmBottom = mmTop + mmCircle + mmGap + (pinFont * 1.4 + 2 * pinPad + 2); // nền + nhãn

test('KEY — Thẻ tân thủ không đè minimap tại 360/375/390 (giao 2 hình chữ nhật = ∅)', () => {
  assert.ok(tutWidthVal, 'phải đọc được width/max-width của .hq-tut');
  for (const vw of VIEWPORTS) {
    const w = evalLen(tutWidthVal, vw);
    assert.ok(w != null, `không tính được bề rộng thẻ tại ${vw}px (${tutWidthVal})`);
    const tutR = tutLeft + w, mmL = vw - mmRight - mmColW;
    const hOverlap = tutR - mmL, vOverlap = mmBottom - tutTop; // >0 nghĩa là chồng
    assert.ok(hOverlap <= 0 || vOverlap <= 0,
      `tại ${vw}px: thẻ [${tutLeft}..${tutR}] × [${tutTop}..] đè cột minimap [${mmL}..${vw - mmRight}] × [${mmTop}..${mmBottom.toFixed(0)}] — chồng ngang ${hOverlap.toFixed(1)}px, dọc ${vOverlap.toFixed(1)}px`);
  }
});

test('Vùng chạm thẻ tân thủ ≥38px (pointer:coarse): nút .hq-tut .hq-btn và toggle tiêu đề', () => {
  const btnMinH = px(resolve('min-height', (s) => s === '.hq-tut .hq-btn'));
  if (btnMinH != null) assert.ok(btnMinH >= 38, `.hq-tut .hq-btn min-height ${btnMinH}px < 38px`);
  else { // không khai báo min-height → tính hạ giới từ padding+font (hạ giới line-height 1.2)
    const p = (resolve('padding', (s) => s === '.hq-tut .hq-btn') || '4px 9px').split(/\s+/);
    const f = evalLen(resolve('font-size', (s) => s === '.hq-tut .hq-btn'), 0) ?? 13;
    const h = f * 1.2 + 2 * (px(p[0]) ?? 0) + 2;
    assert.ok(h >= 38, `.hq-tut .hq-btn chỉ cao ≈${h.toFixed(1)}px < 38px (padding ${p[0]}, font ${f}px)`);
  }
  const tgMinH = px(resolve('min-height', (s) => /^\.hq-tut > b/.test(s) || /^\.hq-tut b$/.test(s)));
  assert.ok(tgMinH != null && tgMinH >= 38, `toggle tiêu đề thẻ (<b role=button>) cần min-height ≥38px, đang ${tgMinH ?? 'không khai báo'}`);
});

test('KEY — main.js có xử lý bàn phím/cuộn chủ động cho dock hẹp (A2: focusin + scrollIntoView)', () => {
  assert.ok(/focusin/.test(mainjs), 'main.js thiếu listener focusin cho .hq-dock (UI-GOALS-DESIGN §A2)');
  assert.ok(/scrollIntoView/.test(mainjs), 'main.js thiếu scrollIntoView khi nút nhận focus (UI-GOALS-DESIGN §A2)');
});

// ---- SAGA HUD (.hq-qtrack), 8-slot .hq-dock.hq-fan.open & Sổ tay 4 tab (saga.css) ------------
const sagaRules = parseCss(sagaCss);
const combinedRules = [...rules, ...sagaRules];

function resolveSaga(prop, match, { vw = 360, coarse = false } = {}) {
  let out = null;
  for (const r of sagaRules) {
    if (r.media) {
      if (/pointer:\s*coarse/.test(r.media) && !coarse) continue;
      const maxM = r.media.match(/max-width:\s*([0-9.]+)px/);
      if (maxM && vw > Number(maxM[1])) continue;
      const minM = r.media.match(/min-width:\s*([0-9.]+)px/);
      if (minM && vw < Number(minM[1])) continue;
    }
    if (!r.sel.split(',').some((s) => match(s.trim()))) continue;
    if (r.decls[prop] !== undefined) out = r.decls[prop];
  }
  return out;
}

test('SAGA — mount.js nạp ./saga.css và 100% selector trong saga.css được gói dưới .hq-root', () => {
  assert.ok(/import\s+['"]\.\/saga\.css['"]/.test(mountjs), 'mount.js bắt buộc import ./saga.css');
  assert.ok(sagaRules.length >= 25, 'saga.css phải có đầy đủ các quy tắc giao diện');
  for (const r of sagaRules) {
    for (const sel of r.sel.split(',').map((s) => s.trim()).filter(Boolean)) {
      assert.ok(sel.startsWith('.hq-root') || sel === '.hq-sr-only', `Selector "${sel}" trong saga.css thiếu tiền tố .hq-root`);
    }
  }
});

test('SAGA — .hq-qtrack không đè minimap, không đè .hq-tut/.hq-career-hud & 0px tràn ngang tại 360/375/390px', () => {
  const isQtrack = (s) => s === '.hq-root .hq-qtrack';
  const qtLeft = evalLen(resolveSaga('left', isQtrack), 360) ?? 0;
  const qtTop = evalLen(resolveSaga('top', isQtrack), 360) ?? 0;
  assert.equal(resolveSaga('position', isQtrack), 'absolute');
  assert.ok(qtLeft >= 0 && qtTop >= 0);

  for (const vw of VIEWPORTS) {
    const wRaw = resolveSaga('width', isQtrack, { vw });
    const mwRaw = resolveSaga('max-width', isQtrack, { vw });
    const qtW = Math.min(evalLen(wRaw, vw) ?? Infinity, evalLen(mwRaw, vw) ?? Infinity);
    assert.ok(Number.isFinite(qtW) && qtW > 120, `không tính được bề rộng .hq-qtrack tại ${vw}px`);
    const qtRight = qtLeft + qtW;
    assert.ok(qtRight <= vw, `tại ${vw}px: .hq-qtrack tràn phải (${qtRight}px > ${vw}px)`);

    const mmL = vw - mmRight - mmColW;
    const hOverlap = qtRight - mmL;
    assert.ok(
      hOverlap <= 0,
      `tại ${vw}px: .hq-qtrack [${qtLeft}..${qtRight}] chồng ngang lên cột minimap [${mmL}..${vw - mmRight}] (${hOverlap.toFixed(1)}px)`,
    );
  }

  // Tự ẩn khi .hq-tut đang mở rộng hoặc .hq-career-working; tự lùi xuống khi .hq-career-hud hiện
  const hideTut = sagaRules.find((r) => r.sel.includes('.hq-tut:not([hidden]):not(.mini)') && /none/.test(r.decls.display || ''));
  assert.ok(hideTut, '.hq-qtrack phải tự ẩn khi thẻ tân thủ .hq-tut đang mở rộng');
  const hideWorking = sagaRules.find((r) => r.sel.includes('.hq-career-working') && r.sel.includes('.hq-qtrack') && /none/.test(r.decls.display || ''));
  assert.ok(hideWorking, '.hq-qtrack phải tự ẩn khi .hq-career-working');
  const shiftCareer = sagaRules.find((r) => r.sel.includes('.hq-career-hud:not([hidden])') && r.decls.top);
  assert.ok(shiftCareer && px(shiftCareer.decls.top) >= 60, '.hq-qtrack phải lùi xuống >= 60px khi .hq-career-hud đang hiển thị');
});

function parseTranslatePair(val) {
  const m = String(val || '').match(/translate\(\s*([-+0-9.]+)px\s*,\s*([-+0-9.]+)px\s*\)/);
  return m ? { dx: Number(m[1]), dy: Number(m[2]) } : null;
}

test('SAGA — 8-slot .hq-dock.hq-fan.open: khoảng cách tâm đôi một >= 60px & 0px tràn khung nhìn tại 360/375/390px', () => {
  for (const leftHanded of [false, true]) {
    const slots = [];
    for (let idx = 1; idx <= 8; idx++) {
      let tf = null;
      for (const r of combinedRules) {
        if (!r.media || !/pointer:\s*coarse/.test(r.media)) continue;
        for (const rawSel of r.sel.split(',').map((s) => s.trim())) {
          const hasLeft = rawSel.includes('.hq-left');
          if (hasLeft !== leftHanded) continue;
          if (rawSel.endsWith(`.hq-dock.hq-fan.open .hq-dbtn:nth-child(${idx})`) && r.decls.transform) {
            tf = r.decls.transform;
          }
        }
      }
      const pt = parseTranslatePair(tf);
      assert.ok(pt, `Thiếu tọa độ translate(x, y) cho .hq-dock.hq-fan.open nút thứ ${idx} (left=${leftHanded})`);
      slots.push({ idx, ...pt });
    }

    // Khoảng cách tâm-tới-tâm giữa mọi cặp nút trong 8 ô >= 60px (và cách nút mở quạt gốc (0,0) >= 60px)
    for (let i = 0; i < slots.length; i++) {
      const distOrigin = Math.hypot(slots[i].dx, slots[i].dy);
      assert.ok(distOrigin >= 60, `Nút quạt #${slots[i].idx} quá gần nút gốc (0,0): ${distOrigin.toFixed(2)}px < 60px`);
      for (let j = i + 1; j < slots.length; j++) {
        const d = Math.hypot(slots[i].dx - slots[j].dx, slots[i].dy - slots[j].dy);
        assert.ok(
          d >= 60,
          `Xung đột vòng quạt (left=${leftHanded}): nút #${slots[i].idx} (${slots[i].dx},${slots[i].dy}) và nút #${slots[j].idx} (${slots[j].dx},${slots[j].dy}) chỉ cách ${d.toFixed(2)}px < 60px`,
        );
      }
    }

    // 0px tràn ngang & dọc cho vòng tròn 56×56px tại 360 / 375 / 390 × 640
    const vh = 640;
    const btnSize = 56;
    const edgeOffset = 16;
    for (const vw of VIEWPORTS) {
      for (const sl of slots) {
        const baseLeft = leftHanded ? edgeOffset : (vw - edgeOffset - btnSize);
        const baseTop = vh - edgeOffset - btnSize;
        const left = baseLeft + sl.dx;
        const right = left + btnSize;
        const top = baseTop + sl.dy;
        const bottom = top + btnSize;
        assert.ok(
          left >= 0 && right <= vw && top >= 0 && bottom <= vh,
          `Tràn khung nhìn tại ${vw}×${vh} (left=${leftHanded}) ở nút #${sl.idx}: [${left}..${right}] × [${top}..${bottom}]`,
        );
      }
    }
  }
});

test('SAGA — Sổ tay 4 tab (.hq-saga-tab) đạt min-height >= 44px, min-width >= 44px & font-size >= 12px', () => {
  const isTab = (s) => s === '.hq-root .hq-saga-tab';
  const tabMinH = px(resolveSaga('min-height', isTab));
  const tabMinW = px(resolveSaga('min-width', isTab));
  const tabFont = px(resolveSaga('font-size', isTab));
  assert.ok(tabMinH != null && tabMinH >= 44, `.hq-saga-tab min-height phải >= 44px (đang ${tabMinH})`);
  assert.ok(tabMinW != null && tabMinW >= 44, `.hq-saga-tab min-width phải >= 44px (đang ${tabMinW})`);
  assert.ok(tabFont != null && tabFont >= 12, `.hq-saga-tab font-size phải >= 12px (đang ${tabFont})`);

  const tabsColsNarrow = resolveSaga('grid-template-columns', (s) => s === '.hq-root .hq-saga-tabs', { vw: 360 });
  const tabsColsWide = resolveSaga('grid-template-columns', (s) => s === '.hq-root .hq-saga-tabs', { vw: 480 });
  assert.ok(/repeat\(2/.test(tabsColsNarrow || ''), 'Dưới 440px thanh 4 tab phải chia lưới 2 cột');
  assert.ok(/repeat\(4/.test(tabsColsWide || ''), 'Từ 440px trở lên thanh 4 tab hiển thị 4 cột');

  // Mọi khai báo font-size trong saga.css đều >= 12px
  for (const r of sagaRules) {
    if (r.decls['font-size']) {
      const fsPx = px(r.decls['font-size']);
      if (fsPx != null && Number.isFinite(fsPx)) {
        assert.ok(fsPx >= 12, `Rule "${r.sel}" có font-size ${fsPx}px < 12px`);
      }
    }
  }
});

test('MOBILE FRAME — khóa double-tap zoom trên khung trình duyệt, giữ nguyên zoom 3D (#hq-canvas) & bản đồ', () => {
  const vp = gameHtml.match(/<meta\s+name="viewport"\s+content="([^"]+)"/i)?.[1] || '';
  assert.ok(/maximum-scale=1(?:\.0)?/i.test(vp), `game.html viewport thiếu maximum-scale=1.0 (${vp})`);
  assert.ok(/user-scalable=no/i.test(vp), `game.html viewport thiếu user-scalable=no (${vp})`);

  assert.equal(resolve('touch-action', (s) => s === 'body.hq'), 'manipulation', 'body.hq phải có touch-action: manipulation');
  assert.equal(resolve('touch-action', (s) => s === '.hq-root'), 'manipulation', '.hq-root phải có touch-action: manipulation');
  assert.equal(resolve('touch-action', (s) => s === '.hq-root *'), 'manipulation', '.hq-root * phải có touch-action: manipulation');
  assert.equal(resolve('touch-action', (s) => s === '#hq-canvas'), 'none', '#hq-canvas phải giữ touch-action: none cho zoom/xoay 3D');
  assert.equal(resolve('touch-action', (s) => s === '.hq-mapfull canvas'), 'none', '.hq-mapfull canvas phải giữ touch-action: none cho chụm/kéo bản đồ');
  assert.equal(resolve('touch-action', (s) => s === '.hq-mg canvas'), 'none', '.hq-mg canvas phải giữ touch-action: none cho mini-game');

  const coarseInput = rules.find((r) => r.media && /pointer:\s*coarse/.test(r.media) && r.sel.includes('textarea') && px(r.decls['font-size']) >= 16);
  assert.ok(coarseInput, 'Cần rule font-size >= 16px cho input/select/textarea trong @media (pointer: coarse) để chặn iOS auto-zoom');

  assert.ok(/installMobileFrameZoomLock/.test(mountjs), 'mount.js phải cài installMobileFrameZoomLock');
  assert.ok(/gesturestart/.test(mountjs), 'mount.js phải chặn sự kiện gesturestart của iOS Safari');
  assert.ok(/dblclick/.test(mountjs), 'mount.js phải chặn dblclick mặc định trên khung');
  assert.ok(/#hq-canvas/.test(mountjs), 'mount.js phải loại trừ #hq-canvas khỏi chặn chụm 2 ngón');
});

// ---- HỆ THỐNG DANH HIỆU (.hq-titles & .hq-title-badge trong src/game/titles.css) -------------
const titlesRules = parseCss(titlesCss);
function resolveTitles(prop, match, { vw = 360, coarse = false } = {}) {
  let out = null;
  for (const r of titlesRules) {
    if (r.media) {
      if (/pointer:\s*coarse/.test(r.media) && !coarse) continue;
      const maxM = r.media.match(/max-width:\s*([0-9.]+)px/);
      if (maxM && vw > Number(maxM[1])) continue;
      const minM = r.media.match(/min-width:\s*([0-9.]+)px/);
      if (minM && vw < Number(minM[1])) continue;
    }
    if (!r.sel.split(',').some((s) => match(s.trim()))) continue;
    if (r.decls[prop] !== undefined) out = r.decls[prop];
  }
  return out;
}

test('TITLES — mount.js nạp ./titles.css, 100% selector gói dưới .hq-root, 0px tràn ngang cho .hq-titles & .hq-title-badge tại 360/375/390px', () => {
  assert.ok(/import\s+['"]\.\/titles\.css['"]/.test(mountjs), 'mount.js bắt buộc import ./titles.css');
  assert.ok(titlesRules.length >= 25, 'titles.css phải có đầy đủ quy tắc cho Đài Danh Hiệu và huy hiệu trên đầu');
  for (const r of titlesRules) {
    for (const sel of r.sel.split(',').map((s) => s.trim()).filter(Boolean)) {
      assert.ok(sel.startsWith('.hq-root'), `Selector "${sel}" trong titles.css thiếu tiền tố .hq-root`);
    }
  }

  for (const vw of VIEWPORTS) {
    // .hq-titles & các khối con co giãn theo minmax(0, 1fr) + min-width: 0 + max-width: 100% => 0px tràn ngang
    assert.equal(resolveTitles('grid-template-columns', (s) => s === '.hq-root .hq-titles', { vw }), 'minmax(0, 1fr)');
    assert.equal(resolveTitles('min-width', (s) => s === '.hq-root .hq-titles', { vw }), '0');
    assert.equal(resolveTitles('max-width', (s) => s === '.hq-root .hq-titles', { vw }), '100%');
    assert.equal(resolveTitles('grid-template-columns', (s) => s === '.hq-root .hq-titles-grid', { vw }), 'minmax(0, 1fr)');
    assert.equal(resolveTitles('min-width', (s) => s === '.hq-root .hq-title-card', { vw }), '0');
    assert.equal(resolveTitles('max-width', (s) => s === '.hq-root .hq-title-card', { vw }), '100%');

    // Thanh lọc nhóm .hq-titles-tabs là scroll-container nội bộ => không đẩy tràn panel cha
    const tabsOvx = resolveTitles('overflow-x', (s) => s === '.hq-root .hq-titles-tabs', { vw });
    assert.ok(tabsOvx === 'auto' || tabsOvx === 'scroll', `.hq-titles-tabs phải có overflow-x auto|scroll tại ${vw}px`);
    assert.equal(resolveTitles('max-width', (s) => s === '.hq-root .hq-titles-tabs', { vw }), '100%');

    // Huy hiệu trên đầu .hq-title-badge kẹp max-width <= khung nhìn và cắt ellipsis => 0px tràn ngang
    const badgeMaxW = evalLen(resolveTitles('max-width', (s) => s.endsWith('.hq-title-badge'), { vw }), vw);
    assert.ok(badgeMaxW != null && badgeMaxW <= vw - 24, `tại ${vw}px: .hq-title-badge max-width ${badgeMaxW}px quá rộng gây tràn ngang`);
    assert.equal(resolveTitles('overflow', (s) => s.endsWith('.hq-title-badge'), { vw }), 'hidden');
    assert.equal(resolveTitles('text-overflow', (s) => s.endsWith('.hq-title-badge'), { vw }), 'ellipsis');
  }
});

test('TITLES — toàn bộ nút bấm & tab (.hq-titles-act-btn, .hq-titles-tab, .hq-title-equip-btn, .hq-yc-tabs .hq-tab) đạt >= 44px & cỡ chữ >= 12px trên 360/375/390px', () => {
  const interactiveTargets = [
    ['.hq-titles-act-btn', (s) => s === '.hq-root .hq-titles-act-btn'],
    ['.hq-titles-tab', (s) => s === '.hq-root .hq-titles-tab'],
    ['.hq-title-equip-btn', (s) => s === '.hq-root .hq-title-equip-btn'],
    ['.hq-yc-tabs .hq-tab', (s) => s === '.hq-root .hq-yc-tabs .hq-tab'],
  ];

  for (const vw of VIEWPORTS) {
    for (const [label, match] of interactiveTargets) {
      const minH = px(resolveTitles('min-height', match, { vw }));
      const minW = px(resolveTitles('min-width', match, { vw }));
      const fs = px(resolveTitles('font-size', match, { vw }));
      assert.ok(minH != null && minH >= 44, `tại ${vw}px: ${label} min-height ${minH}px < 44px`);
      assert.ok(minW != null && minW >= 44, `tại ${vw}px: ${label} min-width ${minW}px < 44px`);
      assert.ok(fs != null && fs >= 12, `tại ${vw}px: ${label} font-size ${fs}px < 12px`);
    }
  }

  const badgeFs = px(resolveTitles('font-size', (s) => s.endsWith('.hq-title-badge')));
  assert.ok(badgeFs != null && badgeFs >= 12, `.hq-title-badge font-size ${badgeFs}px < 12px`);

  for (const r of titlesRules) {
    if (r.decls['font-size']) {
      const fsPx = px(r.decls['font-size']);
      if (fsPx != null && Number.isFinite(fsPx)) {
        assert.ok(fsPx >= 12, `Rule "${r.sel}" trong titles.css có font-size ${fsPx}px < 12px`);
      }
    }
  }

  // HUD #hq-who / .hq-who-title trên màn hẹp <= 520px & pointer: coarse tại 360x640:
  // không bị bóp thành '…' hoặc cao 24px, giữ .hq-hud gọn trên .hq-stage (không đè .hq-qtrack)
  const whoDisp360 = resolveTitles('display', (s) => s === '.hq-root .hq-who', { vw: 360, coarse: true });
  const whoWrap360 = resolveTitles('flex-wrap', (s) => s === '.hq-root .hq-who', { vw: 360, coarse: true });
  assert.equal(whoDisp360, 'flex', '.hq-who trên màn hẹp cần display: flex');
  assert.equal(whoWrap360, 'wrap', '.hq-who trên màn hẹp cần flex-wrap: wrap để không bóp nghẹt .hq-who-title');

  for (const vw of VIEWPORTS) {
    const whoTitleMinH = px(resolveTitles('min-height', (s) => s === '.hq-root .hq-who-title', { vw, coarse: true }));
    const whoTitleMinW = px(resolveTitles('min-width', (s) => s === '.hq-root .hq-who-title', { vw, coarse: true }));
    const whoTitleMaxW = evalLen(resolveTitles('max-width', (s) => s === '.hq-root .hq-who-title', { vw, coarse: true }), vw);
    assert.ok(whoTitleMinH != null && whoTitleMinH >= 36, `tại ${vw}px coarse: .hq-who-title min-height ${whoTitleMinH}px < 36px`);
    assert.ok(whoTitleMinW != null && whoTitleMinW >= 80, `tại ${vw}px coarse: .hq-who-title min-width ${whoTitleMinW}px quá hẹp dễ cụt chữ`);
    assert.ok(whoTitleMaxW != null && whoTitleMaxW >= 140 && whoTitleMaxW <= vw, `tại ${vw}px coarse: .hq-who-title max-width ${whoTitleMaxW}px không hợp lệ`);
  }
});

console.log(`\n${passed} test đạt${process.exitCode ? ' — CÓ LỖI' : ''}`);
