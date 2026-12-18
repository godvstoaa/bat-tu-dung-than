// ============================================================================
//  WAVE 2 LIVE 3D QA — Đa Phong Cách (Á Đông / Âu Cổ / Đương Đại / Biệt Thự),
//  Tương Tác Tiểu Cảnh, Leo Thang Thật Trong 3D & So Sánh Hiệu Năng Draw Calls
// ============================================================================
import { chromium } from 'playwright';
import { createServer as createViteServer } from 'vite';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createServer } from 'node:net';

const OUT = 'output/estate-aaa/live-qa-wave2';
mkdirSync(OUT, { recursive: true });

function pickFreePort(start = 5210) {
  return new Promise((resolvePort) => {
    const srv = createServer();
    srv.listen(start, '127.0.0.1', () => {
      const p = srv.address().port;
      srv.close(() => resolvePort(p));
    });
    srv.on('error', () => resolvePort(pickFreePort(start + 1)));
  });
}

const PORT = await pickFreePort(5210);
const BASE = `http://127.0.0.1:${PORT}`;
const viteServer = await createViteServer({
  server: { port: PORT, host: '127.0.0.1', strictPort: true, hmr: false, watch: { ignored: ['**/*'] } },
  logLevel: 'error',
  plugins: [
    {
      name: 'qa-i18n-isolation-stub',
      enforce: 'pre',
      resolveId(source, importer) {
        // Không chạm vào nhánh i18n song song: tự cung cấp stub rỗng trong bộ nhớ nếu tệp i18n chưa tồn tại trên đĩa
        if (importer && importer.replace(/\\/g, '/').includes('/src/game/i18n/') && source.startsWith('./') && source.endsWith('.js')) {
          const real = resolve('src/game/i18n', source.slice(2));
          if (!existsSync(real)) return `\0virtual:i18n:${source}`;
        }
        if (source.startsWith('./i18n/') && source.endsWith('.js')) {
          const real = resolve('src/game', source.slice(2));
          if (!existsSync(real)) return `\0virtual:i18n:${source}`;
        }
        return null;
      },
      load(id) {
        if (id.startsWith('\0virtual:i18n:')) return 'export default {}; export const KEYS = {}; export const PHRASES = {}; export const LEXICON = {};';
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
  await page.addInitScript(() => {
    try { localStorage.setItem('huyenquan:quality', 'high'); } catch {}
  });

  page.on('pageerror', (e) => { const s = `pageerror: ${e.message.slice(0, 300)}`; report.errors.push(s); console.log('  [ERR]', s); });
  page.on('response', (r) => {
    if (r.status() >= 400 && !/ws|socket|api\/|favicon/i.test(r.url())) {
      const s = `http ${r.status()} ${r.url().slice(0, 160)}`;
      report.errors.push(s); console.log('  [HTTP]', s);
    }
  });
  page.on('console', (m) => {
    if (m.type() === 'error' && !/Failed to load resource|WebSocket|net::ERR_|proxy/i.test(m.text())) {
      const s = `console.error: ${m.text().slice(0, 300)}`;
      report.errors.push(s); console.log('  [ERR]', s);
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
  await page.waitForTimeout(2200);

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
      return { name: m.name, style: m.style, W: m.W, D: m.D };
    }, [h, lx, lz, y3, hour]);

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
      await page.waitForTimeout(550);
    } else if (view) {
      await page.evaluate((v) => {
        window.__hq.renderer.setDebugCam(null);
        window.__hq.renderer.setView(v);
      }, view);
      await page.waitForTimeout(550);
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

  const mainFloorInfo = (h, fi = 0) => page.evaluate(async ([eh, floorIdx]) => {
    const M = await import('/src/game/mansions.js');
    const m = M.estateByH(eh);
    const lv = m.layout.levels[0];
    const f = lv.floors[Math.min(floorIdx, lv.floors.length - 1)];
    return {
      name: m.name, style: m.style, bx: lv.b.x, bz: lv.b.z,
      y: f.y, sx: lv.b.x + f.portal.spawnX, sz: lv.b.z + f.portal.spawnZ,
      px: lv.b.x + f.portal.x, pz: lv.b.z + f.portal.z,
      nFloors: lv.floors.length,
      slots: f.slots.map((s) => ({ index: s.index, kind: s.kind, x: lv.b.x + s.x, z: lv.b.z + s.z, name: s.name })),
      stair0: lv.stairs[0]?.route || [],
    };
  }, [h, fi]);

  // 1) Á ĐÔNG — Chu Tước Phủ (h=0) Chính Đường tầng 1 ngày & đêm + đo hiệu năng SAU tối ưu!
  console.log('1) Á Đông — Chu Tước Phủ (h=0) tầng 1 ngày & đêm + đo draw calls...');
  const asian0 = await mainFloorInfo(0, 0);
  await placeAtEstate(0, asian0.sx, asian0.sz, asian0.y + 0.06, { view: { yaw: 0.25, pitch: 0.62, dist: 14.5 }, hour: 10.5 });
  await page.waitForTimeout(1600);
  await measurePerf('cungdinh_main_floor1_optimized');
  await page.screenshot({ path: `${OUT}/w2-01-asian-main-day.png` });

  await page.evaluate(() => window.__hq.renderer.setDebugHour(19.8));
  await page.waitForTimeout(900);
  await page.screenshot({ path: `${OUT}/w2-02-asian-main-night.png` });

  // 2) LIVE STAIR CLIMBING IN 3D (Tầng 1 → Tầng 2 trên Chu Tước Phủ Chính Đường bằng moveFree thật!)
  console.log('2) Leo cầu thang bộ thật trong 3D (Tầng 1 → Tầng 2)...');
  const climbRes = await page.evaluate(async () => {
    const M = await import('/src/game/mansions.js');
    const W = await import('/src/game/world.js');
    const MO = await import('/src/game/motion.js');
    const { levelPoint } = await import('/src/game/estate-levels.js');
    const m = M.estateByH(0), lv = m.layout.levels[0], st = lv.stairs[0];
    const hq = window.__hq;
    const p = hq.player.phys;
    const yBefore = +p.y3.toFixed(2);
    const startPt = levelPoint(m, lv, st.route[0].x, st.route[0].z);
    p.x = startPt.x; p.z = startPt.z; p.y3 = lv.floors[0].y + 0.05; p.vy = 0; p.air = false;
    for (const wp of st.route) {
      const q = levelPoint(m, lv, wp.x, wp.z);
      for (let i = 0; i < 240; i++) {
        const dx = q.x - p.x, dz = q.z - p.z, dd = Math.hypot(dx, dz);
        if (dd < 0.22) break;
        MO.moveFree(p, { dx: dx / dd, dz: dz / dd, mag: 1 }, 0.05, 5.6);
      }
    }
    const t = W.worldToTile(p.x, p.z);
    hq.player.x = t.x; hq.player.y = t.y; hq.player.y3 = p.y3;
    return { yBefore, yAfter: +p.y3.toFixed(2), targetY: +lv.floors[1].y.toFixed(2) };
  });
  await page.evaluate(() => { window.__hq.renderer.setDebugHour(10.5); window.__hq.renderer.setView({ yaw: 0.3, pitch: 0.62, dist: 14.0 }); });
  await page.waitForTimeout(1000);
  const floorAfterClimb = await page.evaluate(() => window.__hq.renderer.mansions.activeFloorOf(0));
  report.checks.liveStairClimb = { ...climbRes, activeFloor: floorAfterClimb };
  console.log('  liveStairClimb:', JSON.stringify(report.checks.liveStairClimb));
  await clearClutter();
  await page.screenshot({ path: `${OUT}/w2-07-live-stair-climb-floor2.png` });

  // 3) TƯƠNG TÁC TIỂU CẢNH SÂN VƯỜN (est_plan, est_pav, est_water, est_lantern ban đêm)
  console.log('3) Kiểm tra tương tác tiểu cảnh sân vườn (Bàn bản vẽ, Đình, Nước, Đèn vườn)...');
  await placeAtEstate(0, 0, 26, 0.05, { camPos: [-28, 18, 48], camLook: [0, 2, 10], hour: 20.0 });
  const yardChecks = await page.evaluate(() => {
    const hq = window.__hq;
    const spots = hq.roomSpots('est:0');
    const out = {};
    for (const kind of ['est_pav', 'est_water', 'est_lantern', 'est_plan']) {
      const sp = spots.find((s) => s.kind === kind);
      out[kind] = sp ? { found: true, id: sp.id, verb: sp.verb } : { found: false };
      if (sp && kind !== 'est_plan') hq.openStation(`spot:est:0|${sp.id}`);
    }
    return out;
  });
  report.checks.yardInteractions = yardChecks;
  console.log('  yardInteractions:', JSON.stringify(yardChecks));
  await page.waitForTimeout(800);
  await clearClutter();
  await page.screenshot({ path: `${OUT}/w2-08-courtyard-night-lanterns.png` });

  // 4) ÂU CỔ — Thiên Hành Phủ Château (h=7) Chính Đường tầng 1 (Cổng vòm đá, cột Ionic, thảm Aubusson, đồ gỗ óc chó!)
  console.log('4) Âu Cổ — Thiên Hành Phủ Château (h=7) tầng 1...');
  const west0 = await mainFloorInfo(7, 0);
  await placeAtEstate(7, west0.sx, west0.sz, west0.y + 0.06, { view: { yaw: 0.35, pitch: 0.62, dist: 14.0 }, hour: 10.5 });
  await page.waitForTimeout(1600);
  await measurePerf('chateau_main_floor1');
  await page.screenshot({ path: `${OUT}/w2-03-western-chateau-interior.png` });

  // 5) ĐƯƠNG ĐẠI — Minh Nguyệt Phủ Glass (h=5) Chính Đường tầng 1 (Cổng travertine–đồng, đồ Bauhaus!)
  console.log('5) Đương Đại — Minh Nguyệt Phủ Glass (h=5) tầng 1...');
  const mod0 = await mainFloorInfo(5, 0);
  await placeAtEstate(5, mod0.sx, mod0.sz, mod0.y + 0.06, { view: { yaw: 0.35, pitch: 0.62, dist: 13.5 }, hour: 10.5 });
  await page.waitForTimeout(1600);
  await measurePerf('kinh_main_floor1');
  await page.screenshot({ path: `${OUT}/w2-04-modern-kinh-interior.png` });

  // 6) BIỆT THỰ 3 TẦNG — Hải Vân Uyển số 1 (h=16) Tầng 1 → Dịch chuyển Tầng 3 + Tương tác đồ!
  console.log('6) Biệt Thự 3 tầng (h=16) tầng 1 → dịch chuyển tầng 3...');
  const villa0 = await mainFloorInfo(16, 0);
  await placeAtEstate(16, villa0.sx, villa0.sz, villa0.y + 0.06, { view: { yaw: 0.45, pitch: 0.62, dist: 10.5 }, hour: 10.5 });
  await page.waitForTimeout(1600);
  await measurePerf('villa_h16_floor1');
  await page.screenshot({ path: `${OUT}/w2-05-villa-interior-floor1.png` });

  // Open Villa Floor Teleport Portal and jump to top floor!
  await page.evaluate(() => {
    const hq = window.__hq;
    const spots = hq.roomSpots('est:16');
    const lift0 = spots.find((s) => s.kind === 'est_lift' && s.floorI === 0);
    if (lift0) hq.openStation(`spot:est:16|${lift0.id}`);
  });
  await page.waitForTimeout(450);
  const topVillaBtn = page.locator('.hq-panel button.hq-choice').last();
  if (await topVillaBtn.count()) await topVillaBtn.click();
  await page.waitForTimeout(1300);
  report.checks.villaTopFloor = await page.evaluate(() => ({
    y3: +(window.__hq.player.phys?.y3 ?? 0).toFixed(2),
    activeFloor: window.__hq.renderer.mansions.activeFloorOf(16),
  }));
  console.log('  villaTopFloor:', JSON.stringify(report.checks.villaTopFloor));
  await clearClutter();
  await page.screenshot({ path: `${OUT}/w2-06-villa-interior-floor3.png` });

  // 7) TƯƠNG TÁC CƠ HỌC (Tủ mở cánh / Giá sách cổ thư) + ĐỒNG BỘ MÃ `k`
  console.log('7) Kiểm tra tương tác cơ học (tủ / tàng thư) & mã hóa slotKinds...');
  const mechCheck = await page.evaluate(async () => {
    const DC = await import('/src/game/estate-decor.js');
    const hq = window.__hq;
    const spots = hq.roomSpots('est:16');
    const fl = hq.renderer.mansions.activeFloorOf(16);
    const prop = spots.find((s) => s.kind === 'est_prop' && s.floorI === (fl?.floorI ?? 0));
    let actRes = null;
    if (prop) actRes = hq.renderer.mansions.actEstateProp(16, prop.buildingId, prop.slotIndex);
    const enc = DC.encodeEstateKinds ? DC.encodeEstateKinds({ 0: 'teatable', 3: 'bookshelf', 7: 'altar' }) : null;
    const dec = enc && DC.decodeEstateKinds ? DC.decodeEstateKinds(enc) : null;
    return { prop: prop?.name, actRes, enc, dec };
  });
  report.checks.mechAndKinds = mechCheck;
  console.log('  mechAndKinds:', JSON.stringify(mechCheck));

  await measurePerf('wave2_after_all_estates');
  writeFileSync(`${OUT}/qa-wave2-report.json`, JSON.stringify(report, null, 2));
  console.log('\n=== WAVE 2 LIVE QA SUMMARY ===');
  console.log('Errors:', report.errors.length);
  if (report.errors.length) console.log(report.errors.join('\n'));
  console.log('Perf:', JSON.stringify(report.perf, null, 2));

  await browser.close();
} finally {
  await viteServer.close();
}
