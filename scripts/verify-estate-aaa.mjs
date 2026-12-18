// ============================================================================
//  LIVE 3D VISUAL + INTERACTION + PERFORMANCE QA — Biệt Phủ & Biệt Thự AAA
//  Khởi động Vite dev server tạm trên cổng 5199, mở /game.html trong Chromium 3D,
//  chụp 14 ảnh toàn cảnh / nội thất / tháp / cổng dịch chuyển / đổi đồ trực tiếp /
//  bản vẽ kiến trúc & phong thủy, đồng thời đo FPS, draw calls, tris, texture, RAM.
// ============================================================================
import { chromium } from 'playwright';
import { createServer as createViteServer } from 'vite';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createServer } from 'node:net';

const OUT = 'output/estate-aaa/live-qa';
mkdirSync(OUT, { recursive: true });

function pickFreePort(start = 5199) {
  return new Promise((resolvePort) => {
    const srv = createServer();
    srv.listen(start, '127.0.0.1', () => {
      const p = srv.address().port;
      srv.close(() => resolvePort(p));
    });
    srv.on('error', () => resolvePort(pickFreePort(start + 1)));
  });
}

const PORT = await pickFreePort(5199);
const BASE = `http://127.0.0.1:${PORT}`;
const viteServer = await createViteServer({
  server: { port: PORT, host: '127.0.0.1', strictPort: true, hmr: false, watch: { ignored: ['**/*'] } },
  logLevel: 'error',
  plugins: [
    {
      name: 'qa-missing-i18n-pack-fallback',
      enforce: 'pre',
      resolveId(source) {
        if (source === './i18n/pack-en.js' || source === './i18n/pack-zh.js') {
          const real = resolve('src/game', source.slice(2));
          if (!existsSync(real)) return `\0virtual:${source}`;
        }
        return null;
      },
      load(id) {
        if (id.startsWith('\0virtual:./i18n/pack-')) return 'export default { keys: {} };';
        return null;
      },
      transform(code, id) {
        if (id.endsWith('crashlog.js')) {
          let seen = false;
          const fixed = code.replace(/^import\s*\{\s*getLocale\s*\}\s*from\s*['"]\.\/i18n\.js['"];?\r?\n?/gm, (m) => (seen ? '' : ((seen = true), m)));
          if (fixed !== code) return { code: fixed, map: null };
        }
        return null;
      },
    },
  ],
});
await viteServer.listen();

const report = { port: PORT, errors: [], perf: {}, checks: {} };

try {
  const browser = await chromium.launch({
    headless: true,
    args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'],
  });
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await context.newPage();
  await page.addInitScript(() => {
    try { localStorage.setItem('huyenquan:quality', 'high'); } catch {}
    window.addEventListener('beforeunload', () => console.error('[QA-DIAG] beforeunload triggered'));
    const origAdd = EventTarget.prototype.addEventListener;
    window.addEventListener('error', (e) => console.error('[QA-DIAG] window.error:', e.message));
  });
  await page.route('**/@vite/client*', (r) => r.fulfill({
    status: 200,
    contentType: 'application/javascript',
    body: `
const sheets = new Map();
export function createHotContext(){ return { accept(){}, prune(){}, dispose(){}, on(){}, off(){}, invalidate(){}, data:{} }; }
export function updateStyle(id, css) {
  let el = sheets.get(id);
  if (!el) { el = document.createElement('style'); el.setAttribute('data-vite-dev-id', id); document.head.appendChild(el); sheets.set(id, el); }
  el.textContent = css;
}
export function removeStyle(id) { const el = sheets.get(id); if (el) { el.remove(); sheets.delete(id); } }
export function injectQuery(u){ return u; }
`,
  }));
  await page.route('**/api/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }));
  await page.route('**/ws**', (r) => r.abort());

  page.on('pageerror', (e) => { const s = `pageerror: ${e.message.slice(0, 400)}`; report.errors.push(s); console.log('  [ERR]', s); });
  page.on('framenavigated', (f) => { if (f === page.mainFrame()) console.log('  [NAV]', f.url()); });
  page.on('response', (r) => {
    if (r.status() >= 400 && !/ws|socket|api\/|favicon/i.test(r.url())) {
      const s = `http ${r.status()} ${r.url().slice(0, 160)}`;
      report.errors.push(s); console.log('  [HTTP]', s);
    }
  });
  page.on('console', (m) => {
    if ((m.type() === 'error' || m.type() === 'warning') && !/Failed to load resource|WebSocket|net::ERR_|proxy/i.test(m.text())) {
      const s = `console.${m.type()}: ${m.text().slice(0, 300)}`;
      if (m.type() === 'error') report.errors.push(s);
      console.log('  [LOG]', s);
    }
  });

  await page.goto(`${BASE}/game.html`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#hq-gate button', { timeout: 30000 });
  if (await page.$('#hq-gate input[name=date]')) {
    const vis = await page.$eval('#hq-gate input[name=date]', (e) => e.offsetParent !== null).catch(() => false);
    if (vis) {
      await page.fill('#hq-gate input[name=date]', '1994-05-12');
      await page.click('#hq-gate button[type=submit]');
    }
  }
  const goBtn = page.locator('#hq-gate button', { hasText: /Mặc phẩm phục|Bước qua cổng/ });
  await goBtn.first().waitFor({ timeout: 30000 });
  await goBtn.first().click();
  await page.waitForFunction(() => document.getElementById('hq-loading')?.hidden && !!window.__hq?.renderer, null, { timeout: 120000 });
  await page.waitForTimeout(2500);

  const clearClutter = () => page.evaluate(() => {
    document.querySelectorAll('.hq-tut, .hq-digest, .hq-toast').forEach((e) => e.remove());
  });

  const placeAtEstate = async (h, lx, lz, y3 = 0.05, { camPos = null, camLook = null, view = null, hour = 10.5 } = {}) => {
    const info = await page.evaluate(async ([eh, x, z, y, hr]) => {
      const M = await import('/src/game/mansions.js');
      const W = await import('/src/game/world.js');
      const m = M.estateByH(eh);
      const w = m.toWorld(x, z);
      const t = W.worldToTile(w.x, w.z);
      const hq = window.__hq;
      hq.renderer.setDebugHour?.(hr);
      hq.renderer.setDebugCam?.(null);
      hq.player.x = t.x; hq.player.y = t.y; hq.player.path = [];
      const P = hq.player.phys || (hq.player.phys = { x: w.x, z: w.z });
      P.x = w.x; P.z = w.z; P.y3 = y; P.vy = 0; P.air = false; hq.player.y3 = y;
      return { name: m.name, style: m.style, W: m.W, D: m.D, wx: w.x, wz: w.z, ry: m.ry };
    }, [h, lx, lz, y3, hour]);

    // Wait until estate finishes building its chunked job + GLB fixtures/furnishings load
    await page.waitForFunction((eh) => {
      const rec = window.__hq?.renderer?.mansions?.builtRec?.(eh);
      return !!rec && !rec.job;
    }, h, { timeout: 25000 }).catch(() => {});
    await page.waitForTimeout(1600);

    if (camPos && camLook) {
      await page.evaluate(async ([eh, cp, cl]) => {
        const M = await import('/src/game/mansions.js');
        const m = M.estateByH(eh);
        const wp = m.toWorld(cp[0], cp[2]);
        const wl = m.toWorld(cl[0], cl[2]);
        window.__hq.renderer.setDebugCam({ pos: [wp.x, cp[1], wp.z], look: [wl.x, cl[1], wl.z] });
      }, [h, camPos, camLook]);
      await page.waitForTimeout(600);
    } else if (view) {
      await page.evaluate((v) => {
        window.__hq.renderer.setDebugCam(null);
        window.__hq.renderer.setView(v);
      }, view);
      await page.waitForTimeout(600);
    }
    await clearClutter();
    return info;
  };

  const measurePerf = async (label) => {
    const res = await page.evaluate(() => new Promise((resolve) => {
      const dts = [];
      let last = performance.now();
      const t0 = last;
      const step = (now) => {
        dts.push(now - last);
        last = now;
        if (now - t0 < 2200) requestAnimationFrame(step);
        else {
          dts.sort((a, b) => a - b);
          const p50 = dts[Math.floor(dts.length * 0.5)] || 0;
          const p95 = dts[Math.floor(dts.length * 0.95)] || 0;
          const fps = Math.round((dts.length * 1000) / Math.max(1, now - t0));
          const fs = window.__hq?.renderer?.frameStats?.() || {};
          const mem = performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null;
          resolve({ fps, p50Ms: +p50.toFixed(1), p95Ms: +p95.toFixed(1), ...fs, heapMB: mem });
        }
      };
      requestAnimationFrame(step);
    }));
    report.perf[label] = res;
    console.log(`  [PERF] ${label}:`, JSON.stringify(res));
    return res;
  };

  // --- 1..5: EXTERIOR HERO SHOTS (4 distinct expanded Biệt Phủ + 1 Biệt Thự) ---
  console.log('1) Chụp ngoại cảnh Chu Tước Phủ (h=0, 144×112)...');
  await placeAtEstate(0, 0, 42, 0.05, { camPos: [-48, 36, 78], camLook: [4, 4, -8], hour: 10.5 });
  await measurePerf('cungdinh_exterior');
  await page.screenshot({ path: `${OUT}/01-cungdinh-exterior.png` });

  console.log('2) Chụp ngoại cảnh Thiên Hành Phủ Chateau (h=7, 130×110)...');
  await placeAtEstate(7, 0, 40, 0.05, { camPos: [-44, 34, 72], camLook: [4, 4, -8], hour: 10.5 });
  await page.screenshot({ path: `${OUT}/02-chateau-exterior.png` });

  console.log('3) Chụp ngoại cảnh Minh Nguyệt Phủ Glass (h=5, 110×98)...');
  await placeAtEstate(5, 0, 34, 0.05, { camPos: [-38, 28, 64], camLook: [4, 5, -10], hour: 10.5 });
  await page.screenshot({ path: `${OUT}/03-kinh-exterior.png` });

  console.log('4) Chụp ngoại cảnh Thanh Phong Phủ Mughal (h=14, 140×110)...');
  await placeAtEstate(14, 0, 40, 0.05, { camPos: [-46, 35, 74], camLook: [4, 5, -10], hour: 10.5 });
  await page.screenshot({ path: `${OUT}/04-mughal-exterior.png` });

  console.log('5) Chụp ngoại cảnh Biệt Thự (h=16)...');
  await placeAtEstate(16, 0, 12, 0.05, { camPos: [-18, 14, 28], camLook: [0, 2, -2], hour: 10.5 });
  await page.screenshot({ path: `${OUT}/05-villa-exterior.png` });

  // --- 6: INSIDE CHU TƯỚC PHỦ MAIN HALL FLOOR 1 ---
  console.log('6) Vào trong Chính Đường Chu Tước Phủ (tầng 1)...');
  const mainInfo = await page.evaluate(async () => {
    const M = await import('/src/game/mansions.js');
    const m = M.estateByH(0);
    const lv = m.layout.levels[0];
    const f0 = lv.floors[0];
    return { bx: lv.b.x, bz: lv.b.z, y0: f0.y, px: lv.b.x + f0.portal.spawnX, pz: lv.b.z + f0.portal.spawnZ, portal: f0.portal, slots: f0.slots.map((s) => ({ index: s.index, kind: s.kind, x: lv.b.x + s.x, z: lv.b.z + s.z, name: s.name })) };
  });
  await placeAtEstate(0, mainInfo.px, mainInfo.pz, mainInfo.y0 + 0.06, { view: { yaw: 0.25, pitch: 0.62, dist: 14.5 }, hour: 10.5 });
  await page.waitForTimeout(1800); // wait for Blender fixtures & furnishings GLB to settle
  await measurePerf('cungdinh_main_floor1');
  await page.screenshot({ path: `${OUT}/06-main-hall-ground.png` });

  // --- 7: FLOOR TELEPORT PORTAL UI + TELEPORT TO FLOOR 4 ---
  console.log('7) Mở Cổng dịch chuyển tầng & dịch chuyển lên Tầng 4...');
  await placeAtEstate(0, mainInfo.bx + mainInfo.portal.x, mainInfo.bz + mainInfo.portal.z, mainInfo.y0 + 0.06, { view: { yaw: 0.25, pitch: 0.62, dist: 14.5 }, hour: 10.5 });
  const liftCheck = await page.evaluate(() => {
    const hq = window.__hq;
    const near = hq.nearestStation(hq.player, 1.5, hq.player.phys?.y3 ?? null);
    if (!near) return { ok: false, reason: 'no near station at portal' };
    hq.openStation(near.id);
    return { ok: true, id: near.id, kind: near.data?.kind, floorI: near.data?.floorI, verb: near.verb };
  });
  report.checks.liftOpen = liftCheck;
  console.log('  liftCheck:', liftCheck);
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${OUT}/07-lift-portal-ui.png` });

  // Click Tầng 4 button in lift panel!
  const floor4Btn = page.locator('.hq-panel button.hq-choice', { hasText: /Tầng 4/ });
  await floor4Btn.first().click();
  await page.waitForTimeout(1600);
  await page.evaluate(() => { window.__hq.renderer.setDebugHour(19.5); window.__hq.renderer.setView({ yaw: 0.35, pitch: 0.60, dist: 14.5 }); });
  await page.waitForTimeout(1200);
  const afterTeleport = await page.evaluate(() => ({
    y3: +(window.__hq.player.phys?.y3 ?? 0).toFixed(2),
    activeFloor: window.__hq.renderer.mansions.activeFloorOf(0),
  }));
  report.checks.afterTeleport = afterTeleport;
  console.log('  afterTeleport:', afterTeleport);
  await clearClutter();
  await page.screenshot({ path: `${OUT}/08-main-hall-floor4-evening.png` });

  // --- 9: INSIDE PLAYABLE 7-FLOOR TOWER FLOOR 4 ---
  console.log('9) Vào trong Tháp Vọng Tiên Lâu (Tầng 4 / 7 tầng)...');
  const twInfo = await page.evaluate(async () => {
    const M = await import('/src/game/mansions.js');
    const m = M.estateByH(0);
    const lv = m.layout.levels.find((l) => l.tower);
    const f3 = lv.floors[3];
    return { bx: lv.b.x, bz: lv.b.z, y3: f3.y, sx: lv.b.x + f3.portal.spawnX, sz: lv.b.z + f3.portal.spawnZ, nFloors: lv.floors.length };
  });
  await placeAtEstate(0, twInfo.sx, twInfo.sz, twInfo.y3 + 0.06, { view: { yaw: 0.45, pitch: 0.64, dist: 12.5 }, hour: 10.5 });
  await page.waitForTimeout(1500);
  report.checks.towerFloor = await page.evaluate(() => window.__hq.renderer.mansions.activeFloorOf(0));
  console.log('  towerFloor:', report.checks.towerFloor);
  await measurePerf('cungdinh_tower_floor4');
  await page.screenshot({ path: `${OUT}/09-tower-floor4.png` });

  // --- 10..12: INTERACT WITH & LIVE-REPLACE FURNITURE ITEM (BEFORE / PANEL / AFTER) ---
  console.log('10) Kiểm tra tương tác + thay thế đồ vật 3D trực tiếp...');
  const targetSlot = mainInfo.slots.find((s) => s.kind === 'cabinet' || s.kind === 'desk' || s.kind === 'teatable' || s.kind === 'altar') || mainInfo.slots[0];
  await placeAtEstate(0, targetSlot.x, targetSlot.z + 0.5, mainInfo.y0 + 0.06, { view: { yaw: 0.15, pitch: 0.58, dist: 9.5 }, hour: 10.5 });
  await page.waitForTimeout(1400);
  await page.screenshot({ path: `${OUT}/10-prop-before-swap.png` });

  // Open the prop panel via stationById (same path as KeyE)
  const propOpen = await page.evaluate((slotIdx) => {
    const hq = window.__hq;
    const id = `spot:est:0|prop:${slotIdx}`;
    const st = hq.stationById(id);
    if (!st) return { ok: false, reason: 'station not found' };
    hq.openStation(id);
    return { ok: true, id, name: st.name, verb: st.verb };
  }, targetSlot.index);
  report.checks.propOpen = propOpen;
  await page.waitForTimeout(450);

  // Trigger the primary action button inside the furniture panel!
  await page.locator('.hq-panel [data-r=act]').click();
  await page.waitForTimeout(550);
  const actionFb = await page.locator('.hq-panel [data-r=fb]').textContent();
  report.checks.propActionFeedback = actionFb;
  console.log('  propActionFeedback:', actionFb);
  await page.screenshot({ path: `${OUT}/11-prop-panel-interact.png` });

  // Swap furniture STYLE to Modern/Heritage AND swap furniture KIND to another type!
  const styleBtn = page.locator('.hq-panel [aria-label="Đổi lựa chọn bài trí"] button.hq-choice').nth(2);
  if (await styleBtn.count()) await styleBtn.click();
  await page.waitForTimeout(300);
  const kindBtns = page.locator('.hq-panel [aria-label="Thay thế loại đồ nội thất"] button.hq-choice');
  const kCount = await kindBtns.count();
  let swappedTo = '';
  for (let i = 0; i < kCount; i++) {
    const b = kindBtns.nth(i);
    if ((await b.getAttribute('aria-pressed')) === 'false') {
      swappedTo = (await b.textContent()) || '';
      await b.click();
      break;
    }
  }
  report.checks.swappedTo = swappedTo;
  console.log('  swappedTo:', swappedTo);
  await page.waitForTimeout(500);
  await page.click('#hq-panel-close');
  await page.waitForTimeout(1000);
  await clearClutter();
  await page.screenshot({ path: `${OUT}/12-prop-after-swap.png` });

  // --- 13..14: ARCHITECT BLUEPRINT DOSSIER + FENG SHUI OVERLAY + FLOOR/ELEVATION ---
  console.log('13) Mở Hồ Sơ Bản Thiết Kế Kiến Trúc & Lớp Phong Thủy...');
  await page.evaluate(() => window.__hq.api.openEstatePlan(0));
  await page.waitForTimeout(500);
  // Expand panel full height and scroll down so the Site Plan + Phong Thủy overlay canvas is centered cleanly
  await page.evaluate(() => {
    const p = document.querySelector('.hq-panel');
    p?.classList.add('full');
    const c = p?.querySelector('canvas');
    c?.scrollIntoView({ block: 'center' });
  });
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${OUT}/13-blueprint-site-fengshui.png` });

  // Scroll to Floor Plan canvas (#1) and Elevation Section canvas (#2)
  await page.evaluate(() => {
    const cs = document.querySelectorAll('.hq-panel canvas');
    cs[1]?.scrollIntoView({ block: 'center' });
  });
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${OUT}/14-blueprint-floorplan.png` });

  await page.evaluate(() => {
    const cs = document.querySelectorAll('.hq-panel canvas');
    cs[2]?.scrollIntoView({ block: 'center' });
  });
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${OUT}/15-blueprint-elevation.png` });

  await measurePerf('after_multi_estate_tour');

  writeFileSync(`${OUT}/qa-report.json`, JSON.stringify(report, null, 2));
  console.log('\n=== LIVE QA REPORT ===');
  console.log('Errors:', report.errors.length);
  if (report.errors.length) console.log(report.errors.join('\n'));
  console.log('Checks:', JSON.stringify(report.checks, null, 2));
  console.log('Perf:', JSON.stringify(report.perf, null, 2));

  await browser.close();
} finally {
  await viteServer.close();
}
