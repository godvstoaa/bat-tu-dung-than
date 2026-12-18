// ============================================================================
//  LIVE 3D PLAYWRIGHT COLLISION & VISUAL PROOF SUITE
//  Runs the real 3D game in headless Chromium (D3D11, 1280x720, QUALITY=high)
//  and verifies real MO.moveFree walking, window.__hq.walkTo click-to-walk,
//  and THREE.Box3 alignment on rendered scene objects across all 8 regions.
// ============================================================================
import { chromium } from 'playwright';
import { createServer as createViteServer } from 'vite';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createServer } from 'node:net';

const OUT = 'output/collision-audit';
mkdirSync(OUT, { recursive: true });

// CRITICAL SAFETY: hard 180s timeout so the script can NEVER hang
const hardTimeout = setTimeout(() => {
  console.error('TIMEOUT (180s guard triggered)');
  process.exit(2);
}, 180_000);
hardTimeout.unref?.();

function pickFreePort(start = 5230) {
  return new Promise((resolvePort) => {
    const srv = createServer();
    srv.listen(start, '127.0.0.1', () => {
      const p = srv.address().port;
      srv.close(() => resolvePort(p));
    });
    srv.on('error', () => resolvePort(pickFreePort(start + 1)));
  });
}

const PORT = await pickFreePort(5230);
const BASE = `http://127.0.0.1:${PORT}`;

let viteServer = null;
let browser = null;
let exitCode = 1;

const report = {
  port: PORT,
  startedAt: new Date().toISOString(),
  errors: [],
  httpErrors: [],
  perf: {},
  checks: [],
  screenshots: [],
};

function recordCheck(group, name, pass, detail = {}) {
  const rec = { group, name, pass: !!pass, detail };
  report.checks.push(rec);
  console.log(`  [${pass ? 'PASS' : 'FAIL'}] (${group}) ${name} :: ${JSON.stringify(detail)}`);
  return pass;
}

try {
  viteServer = await createViteServer({
    server: { port: PORT, host: '127.0.0.1', strictPort: true, hmr: false, watch: { ignored: ['**/*'] } },
    logLevel: 'error',
    plugins: [
      {
        name: 'qa-i18n-isolation-stub',
        enforce: 'pre',
        resolveId(source, importer) {
          if (source === '/@qa-three.js') return '\0virtual:qa-three';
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
          if (id === '\0virtual:qa-three') return "export * from 'three';";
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

  browser = await chromium.launch({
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

  page.on('pageerror', (e) => {
    const s = `pageerror: ${e.message.slice(0, 300)}`;
    report.errors.push(s);
    console.log('  [ERR]', s);
  });
  page.on('response', (r) => {
    if (r.status() >= 400 && !/ws|socket|api\/|favicon/i.test(r.url())) {
      const s = `http ${r.status()} ${r.url().slice(0, 180)}`;
      report.httpErrors.push(s);
      console.log('  [HTTP]', s);
    }
  });
  page.on('console', (m) => {
    if (m.type() === 'error' && !/Failed to load resource|WebSocket|net::ERR_|proxy/i.test(m.text())) {
      const s = `console.error: ${m.text().slice(0, 300)}`;
      report.errors.push(s);
      console.log('  [ERR]', s);
    }
  });

  console.log(`Booting live 3D game at ${BASE}/game.html (QUALITY=high)...`);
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
  await page.waitForFunction(() => document.getElementById('hq-loading')?.hidden && !!window.__hq?.renderer, null, { timeout: 90000 });
  await page.waitForTimeout(1800);

  // Flush any queued footprint rasterization jobs from boot
  await page.evaluate(async () => {
    const C = await import('/src/game/collide.js');
    C.flushFootprints();
    await C.footprintIdle();
  });

  // Install shared live 3D helpers inside page context
  await page.evaluate(async () => {
    const THREE = await import('/@qa-three.js');
    const W = await import('/src/game/world.js');
    const MO = await import('/src/game/motion.js');
    const OB = await import('/src/game/obstacles.js');
    const C = await import('/src/game/collide.js');
    const T = await import('/src/game/terrain.js');
    const HV = await import('/src/game/heaven.js');

    const TILE_STEP = 0.125;
    const TILE_DIAG = [
      [Math.SQRT1_2, Math.SQRT1_2], [Math.SQRT1_2, -Math.SQRT1_2],
      [-Math.SQRT1_2, Math.SQRT1_2], [-Math.SQRT1_2, -Math.SQRT1_2],
    ];

    window.__qa = {
      THREE, W, MO, OB, C, T, HV,
      clearClutter() {
        document.querySelectorAll('.hq-tut, .hq-digest, .hq-toast, .hq-travel, .hq-bark').forEach((e) => e.remove());
      },
      place(x, z, y3 = null, hour = 10.5) {
        const hq = window.__hq;
        hq.renderer.setDebugHour?.(hour);
        hq.renderer.setDebugCam?.(null);
        const t = W.worldToTile(x, z);
        hq.player.x = t.x; hq.player.y = t.y; hq.player.path = []; hq.player.flying = false;
        const py = y3 != null ? y3 : MO.groundHeight(x, z);
        const P = hq.player.phys || (hq.player.phys = { x, z });
        P.x = x; P.z = z; P.y3 = py; P.vy = 0; P.air = false; P.climb = null; P.swim = false; P.stamina = 100; P.jumps = 0;
        hq.player.y3 = py;
        return { x: P.x, z: P.z, y3: P.y3 };
      },
      // Exact mirror of main.js sweepTileMove for interior/prison rooms (x > ROOM_X0 - 40 && !inHeaven)
      walkRoomLine(x0, z0, x1, z1, { maxSteps = 240, stepM = 0.2, y3 = 0.05 } = {}) {
        const hq = window.__hq;
        this.place(x0, z0, y3);
        const p = hq.player;
        const total = Math.hypot(x1 - x0, z1 - z0) || 1;
        const ux = (x1 - x0) / total, uz = (z1 - z0) / total;
        const stepTile = stepM / 1.6;
        let steps = 0;
        for (let iter = 0; iter < maxSteps; iter++) {
          const curW = W.tileToWorld(p.x, p.y);
          const proj = (curW.x - x0) * ux + (curW.z - z0) * uz;
          if (proj >= total - 0.15) break;
          const dx = ux * stepTile, dy = uz * stepTile;
          const dist = Math.hypot(dx, dy);
          const n = Math.max(1, Math.ceil(dist / TILE_STEP));
          const sx = dx / n, sy = dy / n, sLen = Math.hypot(sx, sy);
          let blocked = false;
          for (let i = 0; i < n; i++) {
            const nx = p.x + sx, ny = p.y + sy;
            if (!W.blockedAt(nx, ny, p)) { p.x = nx; p.y = ny; continue; }
            let slid = false;
            if (Math.abs(sx) > 1e-8 && Math.abs(sy) > 1e-8) {
              if (!W.blockedAt(nx, p.y, p)) { p.x = nx; slid = true; }
              else if (!W.blockedAt(p.x, ny, p)) { p.y = ny; slid = true; }
            }
            if (!slid) {
              const passable = [];
              for (const [tx, ty] of TILE_DIAG) {
                const dot = sx * tx + sy * ty;
                if (dot <= sLen * 0.15) continue;
                const p1 = Math.max(dot, 0.14), p2 = (0.5 * Math.SQRT2) / 1.6;
                if (!W.blockedAt(p.x + tx * p1, p.y + ty * p1, p) || !W.blockedAt(p.x + tx * p2, p.y + ty * p2, p)) passable.push([tx, ty, dot]);
              }
              if (passable.length === 1) {
                const [tx, ty, dot] = passable[0];
                if (!W.blockedAt(p.x + tx * dot, p.y + ty * dot, p)) { p.x += tx * dot; p.y += ty * dot; slid = true; }
                else if (!W.blockedAt(p.x, p.y + ty * dot, p)) { p.y += ty * dot; slid = true; }
                else if (!W.blockedAt(p.x + tx * dot, p.y, p)) { p.x += tx * dot; slid = true; }
              }
            }
            if (!slid) { blocked = true; break; }
          }
          steps++;
          if (blocked) break;
        }
        const fw = W.tileToWorld(p.x, p.y);
        if (p.phys) { p.phys.x = fw.x; p.phys.z = fw.z; p.phys.y3 = y3; }
        p.y3 = y3;
        const proj = (fw.x - x0) * ux + (fw.z - z0) * uz;
        const perp = Math.abs(-(fw.x - x0) * uz + (fw.z - z0) * ux);
        const distToGoal = Math.hypot(fw.x - x1, fw.z - z1);
        return {
          mode: 'roomTileSweep',
          x0: +x0.toFixed(2), z0: +z0.toFixed(2), x1: +x1.toFixed(2), z1: +z1.toFixed(2),
          finalX: +fw.x.toFixed(2), finalZ: +fw.z.toFixed(2),
          yStart: +y3.toFixed(2), yEnd: +(MO.groundHeight(fw.x, fw.z, y3)).toFixed(2),
          total: +total.toFixed(2), proj: +proj.toFixed(2), perp: +perp.toFixed(2),
          distToGoal: +distToGoal.toFixed(2), steps,
        };
      },
      walkLine(x0, z0, x1, z1, { y3 = null, sprint = false, maxSteps = 220, dt = 0.05, speed = 5.6, allowSwim = false, probePt = null } = {}) {
        // Inside interior / prison rooms (x > ROOM_X0 - 40 && !inHeaven), the real game uses sweepTileMove!
        if (x0 > T.ROOM_X0 - 40 && !HV.inHeaven(x0, z0)) {
          return this.walkRoomLine(x0, z0, x1, z1, { maxSteps, y3: y3 ?? 0.05 });
        }
        const hq = window.__hq;
        this.place(x0, z0, y3);
        const p = hq.player.phys;
        if (allowSwim) {
          const wh = MO.waterHere(x0, z0, p.y3);
          if (wh) { p.y3 = wh.level - 1.0; p.swim = true; p.vy = 0; }
        }
        const total = Math.hypot(x1 - x0, z1 - z0) || 1;
        const ux = (x1 - x0) / total, uz = (z1 - z0) / total;
        const yStart = p.y3;
        let steps = 0, swimSeen = !!p.swim;
        let minProbeDist = probePt ? Math.hypot(p.x - probePt[0], p.z - probePt[1]) : null;
        for (let i = 0; i < maxSteps; i++) {
          const projNow = (p.x - x0) * ux + (p.z - z0) * uz;
          if (projNow >= total - 0.15) break;
          const prevX = p.x, prevZ = p.z;
          MO.moveFree(p, { dx: ux, dz: uz, mag: 1, sprint, canClimb: false }, dt, speed);
          if (p.swim) swimSeen = true;
          if (probePt) minProbeDist = Math.min(minProbeDist, Math.hypot(p.x - probePt[0], p.z - probePt[1]));
          steps++;
          if (!allowSwim && Math.hypot(p.x - prevX, p.z - prevZ) < 1e-4) break;
        }
        const t = W.worldToTile(p.x, p.z);
        hq.player.x = t.x; hq.player.y = t.y; hq.player.y3 = p.y3;
        const proj = (p.x - x0) * ux + (p.z - z0) * uz;
        const perp = Math.abs(-(p.x - x0) * uz + (p.z - z0) * ux);
        const distToGoal = Math.hypot(p.x - x1, p.z - z1);
        return {
          mode: 'moveFree',
          x0: +x0.toFixed(2), z0: +z0.toFixed(2), x1: +x1.toFixed(2), z1: +z1.toFixed(2),
          finalX: +p.x.toFixed(2), finalZ: +p.z.toFixed(2),
          yStart: +yStart.toFixed(2), yEnd: +p.y3.toFixed(2),
          total: +total.toFixed(2), proj: +proj.toFixed(2), perp: +perp.toFixed(2),
          distToGoal: +distToGoal.toFixed(2), swim: swimSeen, steps,
          minProbeDist: minProbeDist != null ? +minProbeDist.toFixed(2) : null,
        };
      },
      walkToCheck(x0, z0, x1, z1, { y3 = null } = {}) {
        this.place(x0, z0, y3);
        const hq = window.__hq;
        const t1 = W.worldToTile(x1, z1);
        hq.walkTo({ x: t1.x, y: t1.y });
        const path = (hq.player.path || []).map((pt) => {
          const w = W.tileToWorld(pt.x, pt.y);
          return { x: +w.x.toFixed(2), z: +w.z.toFixed(2) };
        });
        const last = path.length ? path[path.length - 1] : null;
        hq.player.path = [];
        return {
          len: path.length,
          last,
          distEndToGoal: last ? +Math.hypot(last.x - x1, last.z - z1).toFixed(2) : null,
          goalBlocked: OB.blockedByBuilding(x1, z1, y3),
          endBlocked: last ? OB.blockedByBuilding(last.x, last.z, y3) : false,
        };
      },
      findBoxNear(x, z, yRef, maxDist, nameFilter = null) {
        const scene = window.__hq.renderer.scene;
        scene.updateMatrixWorld(true);
        const box = new THREE.Box3();
        const center = new THREE.Vector3();
        const size = new THREE.Vector3();
        const re = nameFilter ? new RegExp(nameFilter, 'i') : null;
        let best = null, bestD = maxDist;
        scene.traverse((o) => {
          if (!o.visible) return;
          if (re && !re.test(o.name || '')) return;
          if (!re && !o.isMesh && !o.isGroup) return;
          if (re && o.children.length === 0 && !o.isMesh) return;
          box.setFromObject(o);
          if (box.isEmpty()) return;
          box.getCenter(center);
          box.getSize(size);
          if (size.x > 300 || size.z > 300) return;
          if (yRef != null && (box.max.y < yRef - 2 || box.min.y > yRef + 12)) return;
          const d = Math.hypot(center.x - x, center.z - z);
          if (d < bestD) {
            bestD = d;
            best = {
              name: o.name || o.type,
              min: [+box.min.x.toFixed(2), +box.min.y.toFixed(2), +box.min.z.toFixed(2)],
              max: [+box.max.x.toFixed(2), +box.max.y.toFixed(2), +box.max.z.toFixed(2)],
              center: [+center.x.toFixed(2), +center.y.toFixed(2), +center.z.toFixed(2)],
              size: [+size.x.toFixed(2), +size.y.toFixed(2), +size.z.toFixed(2)],
              dist: +d.toFixed(2),
            };
          }
        });
        return best;
      },
      setCam(pos, look, hour = 10.5) {
        window.__hq.renderer.setDebugHour?.(hour);
        window.__hq.renderer.setDebugCam({ pos, look });
      },
    };
  });

  const snap = async (filename, pos, look, hour = 10.5, waitMs = 550) => {
    await page.evaluate(([p, l, hr]) => {
      window.__qa.setCam(p, l, hr);
      window.__qa.clearClutter();
    }, [pos, look, hour]);
    await page.waitForTimeout(waitMs);
    const full = `${OUT}/${filename}`;
    await page.screenshot({ path: full });
    report.screenshots.push(full);
    console.log(`  [SHOT] ${full}`);
  };

  const measurePerf = async (label) => {
    const res = await page.evaluate(() => new Promise((resolve) => {
      const dts = [];
      let last = performance.now();
      const t0 = last;
      const step = (now) => {
        dts.push(now - last);
        last = now;
        if (now - t0 < 1500) requestAnimationFrame(step);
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

  const waitFootprints = () => page.evaluate(async () => {
    const C = await import('/src/game/collide.js');
    C.flushFootprints();
    await C.footprintIdle();
  });

  // ==========================================================================
  // 1) SƠN MÔN & LIÊU XÁ
  // ==========================================================================
  console.log('\n=== 1) SƠN MÔN & LIÊU XÁ ===');
  await measurePerf('01_courtyard_boot');

  const sec1 = await page.evaluate(async () => {
    const LP = await import('/src/game/lifeplaces.js');
    const qa = window.__qa;
    const out = {};

    // Liêu Xá (bq_inn): DORM at (44, 89), solid X in [39.85, 48.35], Z in [81.62, 96.38]
    const dormBox = qa.findBoxNear(LP.DORM.x, LP.DORM.z, 0, 6);
    out.dormBox = dormBox;
    out.dormWalk = qa.walkLine(35.5, 89, 44.0, 89);
    out.dormWalkTo = qa.walkToCheck(35.5, 89, 44.0, 89);
    out.dormWalkToEndBlocked = out.dormWalkTo.last ? qa.OB.blockedByBuilding(out.dormWalkTo.last.x, out.dormWalkTo.last.z) : false;

    // Sơn Môn side arch (x = -6.6) PASS vs pier (x = -3.65) STOP
    // Note: avenue lantern post sits at (-6.5, 74.0), so start cleanly in front of arch at z = 72.2
    out.sonmonSideArch = qa.walkLine(-6.6, 72.2, -6.6, 59.5);
    out.sonmonSideArchWalkTo = qa.walkToCheck(-6.6, 72.2, -6.6, 59.5);
    out.sonmonPier = qa.walkLine(-3.65, 72.5, -3.65, 63.0);

    // masterDais column (-4.6, -8.1, y=4.25) & screen (0, -13.2, y=4.25)
    out.daisCol = qa.walkLine(-4.6, -6.2, -4.6, -9.2, { y3: 4.25, probePt: [-4.6, -8.1] });
    out.daisScreen = qa.walkLine(0, -11.7, 0, -14.2, { y3: 4.25 });

    // teaPavilion front-right column (-36.7, 23.45, r=0.36) & back rail (-40.4, 21.4)
    out.teaColBlocked = qa.OB.blockedByBuilding(-36.7, 23.45, 0.32);
    out.teaCol = qa.walkLine(-36.7, 25.5, -36.7, 22.0, { y3: 0.05, probePt: [-36.7, 23.45] });
    out.teaRail = qa.walkLine(-40.4, 22.6, -40.4, 19.5, { y3: 0.34 });

    // Leave player right against Liêu Xá west wall for shot 01
    qa.walkLine(35.5, 89, 44.0, 89);
    return out;
  });

  recordCheck('1-SonMon', 'Liêu Xá (bq_inn) wall blocks walk & aligns with rendered Box3',
    sec1.dormWalk.proj > 2.5 && sec1.dormWalk.finalX < 40.3 && sec1.dormWalk.finalX > 38.2 && (!sec1.dormBox || Math.abs(sec1.dormWalk.finalX - sec1.dormBox.min[0]) < 2.2),
    { proj: sec1.dormWalk.proj, finalX: sec1.dormWalk.finalX, boxMinX: sec1.dormBox?.min?.[0], boxName: sec1.dormBox?.name });
  recordCheck('1-SonMon', 'Liêu Xá walkTo click-to-walk never lands inside solid wall',
    sec1.dormWalkTo.goalBlocked && !sec1.dormWalkToEndBlocked && (!sec1.dormWalkTo.last || sec1.dormWalkTo.last.x < 39.85 || sec1.dormWalkTo.last.x > 48.35),
    { ...sec1.dormWalkTo, endBlocked: sec1.dormWalkToEndBlocked });
  await snap('01-lieuxa-blocked.png', [29.5, 6.5, 97.5], [42.0, 2.6, 89.0]);

  recordCheck('1-SonMon', 'Sơn Môn side arch (x=-6.6) passes cleanly (moveFree + walkTo)',
    sec1.sonmonSideArch.distToGoal < 0.5 && sec1.sonmonSideArchWalkTo.len > 0 && sec1.sonmonSideArchWalkTo.distEndToGoal < 0.8,
    { moveFree: { finalZ: sec1.sonmonSideArch.finalZ, dist: sec1.sonmonSideArch.distToGoal }, walkTo: sec1.sonmonSideArchWalkTo });
  recordCheck('1-SonMon', 'Sơn Môn pier (x=-3.65) stops player cleanly',
    sec1.sonmonPier.proj > 1.0 && sec1.sonmonPier.finalZ > 69.5,
    { proj: sec1.sonmonPier.proj, finalZ: sec1.sonmonPier.finalZ, targetZ: 63.0 });
  recordCheck('1-SonMon', 'masterDais column stops player cleanly',
    sec1.daisCol.finalZ > -8.0 && sec1.daisCol.yEnd >= 4.0,
    { finalZ: sec1.daisCol.finalZ, yEnd: sec1.daisCol.yEnd });
  recordCheck('1-SonMon', 'masterDais screen stops player cleanly',
    sec1.daisScreen.finalZ > -13.1 && sec1.daisScreen.yEnd >= 4.0,
    { finalZ: sec1.daisScreen.finalZ, yEnd: sec1.daisScreen.yEnd });
  recordCheck('1-SonMon', 'teaPavilion column & back railing block player cleanly (never enters column)',
    sec1.teaColBlocked && sec1.teaCol.minProbeDist >= 0.54 && sec1.teaRail.finalZ > 21.5,
    { colBlocked: sec1.teaColBlocked, colMinDist: sec1.teaCol.minProbeDist, colPerp: sec1.teaCol.perp, railFinalZ: sec1.teaRail.finalZ });

  await page.evaluate(() => window.__qa.place(-6.6, 67.0, 0.45));
  await snap('02-sonmon-courtyard.png', [-13.5, 7.5, 80.5], [-3.0, 2.8, 63.0]);

  // ==========================================================================
  // 2) INNER CITY BÁT QUÁI THÀNH
  // ==========================================================================
  console.log('\n=== 2) INNER CITY BÁT QUÁI THÀNH ===');
  const sec2 = await page.evaluate(async () => {
    const BQ = await import('/src/game/batquai.js');
    const CW = await import('/src/game/archcity/citywall.js');
    const qa = window.__qa;
    const out = {};

    // 2a. Inner Corner Tower rotated stone corner (16×16 m OBB at octVertices()[0])
    const v0 = BQ.octVertices()[0];
    const ryC = Math.atan2(v0.x, v0.z) + Math.PI / 4;
    const c = Math.cos(ryC), s = Math.sin(ryC);
    const toWC = (lx, lz) => ({ x: v0.x + lx * c + lz * s, z: v0.z - lx * s + lz * c });
    const toLC = (wx, wz) => { const dx = wx - v0.x, dz = wz - v0.z; return { x: dx * c - dz * s, z: dx * s + dz * c }; };
    // Approach straight at the rotated corner (local diagonal (1,1) from (13, 13) -> (4, 4); stone corner is at (8.3, 8.3) dist 11.74m, well outside r=6.8m!)
    const aC = toWC(13.0, 13.0), bC = toWC(4.0, 4.0);
    qa.place(aC.x, aC.z);
    out.cornerBox = qa.findBoxNear(v0.x, v0.z, 0, 12, 'cornertower');
    out.cornerWalk = qa.walkLine(aC.x, aC.z, bC.x, bC.z);
    const finLC = toLC(out.cornerWalk.finalX, out.cornerWalk.finalZ);
    out.cornerLocalFinal = { x: +finLC.x.toFixed(2), z: +finLC.z.toFixed(2), maxCoord: +Math.max(Math.abs(finLC.x), Math.abs(finLC.z)).toFixed(2), rad: +Math.hypot(finLC.x, finLC.z).toFixed(2) };

    // 2b. One of the 13 lib_courtyard houses in inner districts
    let houseInfo = null;
    for (const g of BQ.GUA) {
      const D = BQ.DISTRICTS[g.id];
      if (D?.houses?.length) {
        const [u, v] = D.houses[0];
        const w = BQ.toWorld(g, u, v);
        const ryH = BQ.faceAvenue(g, v);
        houseInfo = { gua: g.id, x: w.x, z: w.z, ry: ryH, hw: BQ.HOUSE_S * 0.495, hd: BQ.HOUSE_S * 0.328 };
        break;
      }
    }
    const ch = Math.cos(houseInfo.ry), sh = Math.sin(houseInfo.ry);
    const toWH = (lx, lz) => ({ x: houseInfo.x + lx * ch + lz * sh, z: houseInfo.z - lx * sh + lz * ch });
    const toLH = (wx, wz) => { const dx = wx - houseInfo.x, dz = wz - houseInfo.z; return { x: dx * ch - dz * sh, z: dx * sh + dz * ch }; };
    const aH = toWH(0, houseInfo.hd + 3.5), bH = toWH(0, 0);
    out.courtyardWalk = qa.walkLine(aH.x, aH.z, bH.x, bH.z);
    out.courtyardLocalFinal = toLH(out.courtyardWalk.finalX, out.courtyardWalk.finalZ);
    out.courtyardMeta = houseInfo;

    // 2c. Cảnh Môn (li inner gate) pier vs side arch
    const li = BQ.guaById('li');
    const gp = BQ.toWorld(li, BQ.OCT_A, 0);
    const gry = BQ.faceAxis(li, true);
    const gw = BQ.gateWidth(li);
    const gInfo = CW.cityGateTower({ W: gw, D: 14, H: BQ.WALL_H, big: gw >= 60 }).info;
    const cg = Math.cos(gry), sg = Math.sin(gry);
    const toWG = (lx, lz) => ({ x: gp.x + lx * cg + lz * sg, z: gp.z - lx * sg + lz * cg });
    const toLG = (wx, wz) => { const dx = wx - gp.x, dz = wz - gp.z; return { x: dx * cg - dz * sg, z: dx * sg + dz * cg }; };
    const sideArch = gInfo.arches.find((a) => Math.abs(a.cx) > 1);
    const pier = gInfo.piers[1]; // pier between left side arch and center arch
    const pierMx = (pier[0] + pier[1]) / 2;
    const aSA = toWG(sideArch.cx, 12), bSA = toWG(sideArch.cx, -12);
    const aP = toWG(pierMx, 12), bP = toWG(pierMx, -4);
    out.canhMonSideArch = qa.walkLine(aSA.x, aSA.z, bSA.x, bSA.z);
    out.canhMonPier = qa.walkLine(aP.x, aP.z, bP.x, bP.z);
    out.canhMonPierLocal = toLG(out.canhMonPier.finalX, out.canhMonPier.finalZ);
    out.canhMonCenter = gp;
    out.cornerPos = v0;
    out.cornerCam = { pos: toWC(22, 22), look: v0 };
    // Position player right at rotated corner stop for visual proof
    qa.walkLine(aC.x, aC.z, bC.x, bC.z);
    return out;
  });

  recordCheck('2-BatQuai', 'Inner Corner Tower (16×16m) rotated stone corner stops player',
    sec2.cornerLocalFinal.maxCoord >= 7.6 && sec2.cornerLocalFinal.rad >= 9.0,
    { local: sec2.cornerLocalFinal, box: sec2.cornerBox?.size });
  recordCheck('2-BatQuai', `Inner lib_courtyard house (${sec2.courtyardMeta.gua}) front wall stops player`,
    sec2.courtyardLocalFinal.z >= sec2.courtyardMeta.hd - 0.6,
    { localZ: +sec2.courtyardLocalFinal.z.toFixed(2), hd: +sec2.courtyardMeta.hd.toFixed(2) });
  recordCheck('2-BatQuai', 'Cảnh Môn side arch passes cleanly',
    sec2.canhMonSideArch.distToGoal < 0.5,
    { distToGoal: sec2.canhMonSideArch.distToGoal, proj: sec2.canhMonSideArch.proj });
  recordCheck('2-BatQuai', 'Cảnh Môn pier stops player cleanly',
    sec2.canhMonPierLocal.z >= 6.5,
    { pierLocalZ: +sec2.canhMonPierLocal.z.toFixed(2) });

  await snap('03-batquai-corner-courtyard.png',
    [sec2.cornerCam.pos.x, 12.5, sec2.cornerCam.pos.z],
    [sec2.cornerPos.x, 4.5, sec2.cornerPos.z]);

  // ==========================================================================
  // 3) OUTER CITY — WARD PLAZA, PAIFANG, PAVILION, PAGODA, KIOSK, STALL, STREET HOUSE, WATERGATE, OUTER GATE
  // ==========================================================================
  console.log('\n=== 3) OUTER CITY — WARD PLAZA, KIOSK, WATERGATE & OUTER GATE ===');
  const outerPick = await page.evaluate(async () => {
    const L = await import('/src/game/citylayout.js');
    const C4 = await import('/src/game/city4.js');
    const SQ = await import('/src/game/street-quarter-plan.js');
    // Pick a ward plaza cell in outer/middle city with passes (lib_paifang) + pavilion + shop stalls
    let wardPick = null;
    for (const cid of L.cityCells()) {
      const C = L.cell(cid);
      const sq = C?.courts?.find((ct) => ct.square && ct.passes?.length > 0);
      if (sq) {
        const cx = sq.poly.reduce((a, p) => a + p.x, 0) / 4;
        const cz = sq.poly.reduce((a, p) => a + p.z, 0) / 4;
        if (Math.hypot(cx, cz) > 380 && Math.hypot(cx, cz) < 1600) {
          wardPick = { cid, cx, cz, ward: sq.ward, pass: sq.passes[0] };
          break;
        }
      }
    }
    // Market pagoda plaza (plaza-trung-li)
    const mp = L.plazas().find((p) => p.id.startsWith('plaza-trung'));
    const P0 = mp.polys[0];
    const mpc = { x: P0.reduce((a, q) => a + q.x, 0) / 4, z: P0.reduce((a, q) => a + q.z, 0) / 4 };
    const mpCell = L.cellsInRange(mpc.x, mpc.z, 20)[0];
    // Craft kiosk
    const kiosks = SQ.planStreetQuarters().kiosks;
    const kiosk = kiosks.find((k) => k.cell === wardPick?.cid) || kiosks[0];
    // Shop front awning stall + regular street house inside wardPick cell
    const rHouses = C4.renderHouses().filter((h) => String(h.key).split(':')[0] === wardPick.cid);
    const awningShop = rHouses.find((h) => (h.use === 'shop' || h.use === 'fortune') && SQ.dressHash(`${h.key}|aw`) % 4 === 0 && h.f >= 5.5) || null;
    const plainHouse = rHouses.find((h) => h.use !== 'shop' && h.use !== 'fortune' && h.f >= 5.5) || rHouses[0];
    return { wardPick, mp: { id: mp.id, c: mpc, cell: mpCell }, kiosk, awningShop, plainHouse };
  });

  // Teleport to Ward Plaza and wait for citydress cell + ward pailou pillar solid to finish building!
  await page.evaluate(([x, z]) => window.__qa.place(x, z), [outerPick.wardPick.cx, outerPick.wardPick.cz]);
  await page.waitForFunction(async ([cid, pass]) => {
    const L = await import('/src/game/citylayout.js');
    const g = window.__hq?.renderer?.scene?.getObjectByName(`dress:${cid}`);
    if (!g) return false;
    const gx = pass.x - pass.nx * (L.CITY.COURT_INSET + 1), gz = pass.z - pass.nz * (L.CITY.COURT_INSET + 1);
    const pry = Math.atan2(pass.nx, pass.nz), pc = Math.cos(pry), psn = Math.sin(pry);
    const px = gx + 2.4 * pc, pz = gz - 2.4 * psn;
    return window.__qa.OB.blockedByBuilding(px, pz);
  }, [outerPick.wardPick.cid, outerPick.wardPick.pass], { timeout: 30000 }).catch(() => {});
  await page.waitForTimeout(900);
  await measurePerf('02_outer_city_ward_plaza');

  const sec3a = await page.evaluate(async (pick) => {
    const L = await import('/src/game/citylayout.js');
    const SQ = await import('/src/game/street-quarter-plan.js');
    const qa = window.__qa;
    const out = {};

    // Ward pailou (procedural 4-pillar archcity/gates.js: pillars at sx = -4.2, -2.4, +2.4, +4.2; center arch |x| < 1.92)
    const ps = pick.wardPick.pass;
    const gx = ps.x - ps.nx * (L.CITY.COURT_INSET + 1);
    const gz = ps.z - ps.nz * (L.CITY.COURT_INSET + 1);
    const pry = Math.atan2(ps.nx, ps.nz);
    const pc = Math.cos(pry), psn = Math.sin(pry);
    const toWP = (lx, lz) => ({ x: gx + lx * pc + lz * psn, z: gz - lx * psn + lz * pc });
    const toLP = (wx, wz) => { const dx = wx - gx, dz = wz - gz; return { x: dx * pc - dz * psn, z: dx * psn + dz * pc }; };
    const aArch = toWP(0, 4.5), bArch = toWP(0, -4.5);
    const pilCenter = toWP(2.4, 0);
    const aPil = toWP(2.4, 4.5), bPil = toWP(2.4, -2.5);
    out.paifangArch = qa.walkLine(aArch.x, aArch.z, bArch.x, bArch.z);
    out.paifangPillar = qa.walkLine(aPil.x, aPil.z, bPil.x, bPil.z, { probePt: [pilCenter.x, pilCenter.z] });
    out.paifangPillarSolid = qa.OB.blockedByBuilding(pilCenter.x, pilCenter.z);
    out.paifangPillarWalkTo = qa.walkToCheck(aPil.x, aPil.z, pilCenter.x, pilCenter.z);
    out.paifangPillarLocal = toLP(out.paifangPillar.finalX, out.paifangPillar.finalZ);
    out.paifangCenter = { x: gx, z: gz, pry };

    // Ward plaza open walkable pavilion (bq_herb_pav / bq_music_pav):
    // walk up front stairs into open center (PASSES!) and walk from center into back railing/column (STOPS!)
    const face = pry;
    const pavId = SQ.dressHash(pick.wardPick.ward) & 1 ? 'bq_herb_pav' : 'bq_music_pav';
    const fc = Math.cos(face), fs = Math.sin(face);
    const toWV = (lx, lz) => ({ x: pick.wardPick.cx + lx * fc + lz * fs, z: pick.wardPick.cz - lx * fs + lz * fc });
    const toLV = (wx, wz) => { const dx = wx - pick.wardPick.cx, dz = wz - pick.wardPick.cz; return { x: dx * fc - dz * fs, z: dx * fs + dz * fc }; };
    const aPavIn = toWV(0, 10.5), bPavIn = toWV(0, 0);
    out.wardPavEnter = qa.walkLine(aPavIn.x, aPavIn.z, bPavIn.x, bPavIn.z);
    const pavDeckY = qa.MO.groundHeight(pick.wardPick.cx, pick.wardPick.cz, 2.0);
    const aPavBack = toWV(0, 0), bPavBack = toWV(0, -10.5);
    out.wardPav = qa.walkLine(aPavBack.x, aPavBack.z, bPavBack.x, bPavBack.z, { y3: pavDeckY + 0.04 });
    out.wardPavLocal = toLV(out.wardPav.finalX, out.wardPav.finalZ);
    out.wardPavMeta = { pavId, deckY: +pavDeckY.toFixed(2) };

    // Craft kiosk
    const k = pick.kiosk;
    const kx = k.x + Math.sin(k.ry) * SQ.KIOSK.solidZ, kz = k.z + Math.cos(k.ry) * SQ.KIOSK.solidZ;
    const aK = { x: k.x + Math.sin(k.ry) * 3.0, z: k.z + Math.cos(k.ry) * 3.0 };
    out.kioskWalk = qa.walkLine(aK.x, aK.z, kx, kz);
    out.kioskDist = +Math.hypot(out.kioskWalk.finalX - kx, out.kioskWalk.finalZ - kz).toFixed(2);

    // Shop front awning stall (if present in this cell)
    if (pick.awningShop) {
      const h = pick.awningShop;
      const nx = Math.sin(h.ry), nz = Math.cos(h.ry);
      const ax = h.x + nx * h.hd, az = h.z + nz * h.hd;
      const scx = ax + nx * 0.95, scz = az + nz * 0.95;
      out.shopStall = qa.walkLine(scx + nx * 2.5, scz + nz * 2.5, scx - nx * 0.5, scz - nz * 0.5);
      out.shopStallStopDist = +((out.shopStall.finalX - scx) * nx + (out.shopStall.finalZ - scz) * nz).toFixed(2);
    }

    // Street house front wall
    const sh = pick.plainHouse;
    const snx = Math.sin(sh.ry), snz = Math.cos(sh.ry);
    const stx = Math.cos(sh.ry), stz = -Math.sin(sh.ry);
    // Offset slightly off door center (+1.8m along frontage) so we hit solid front masonry
    const offX = stx * Math.min(1.8, sh.hw * 0.45), offZ = stz * Math.min(1.8, sh.hw * 0.45);
    out.streetHouse = qa.walkLine(sh.x + offX + snx * (sh.hd + 3.2), sh.z + offZ + snz * (sh.hd + 3.2), sh.x + offX, sh.z + offZ);
    out.streetHouseFrontProj = +((out.streetHouse.finalX - sh.x) * snx + (out.streetHouse.finalZ - sh.z) * snz).toFixed(2);
    out.streetHouseHd = +sh.hd.toFixed(2);

    // Position player right in front of ward pailou pillar stone pedestal for shot 04; low-angle camera showing pailou + player + pavilion
    const pilFront = toWP(2.4, 1.35);
    qa.walkLine(aPil.x, aPil.z, pilFront.x, pilFront.z);
    const camPass = toWP(-2.2, 8.5);
    out.shot04Cam = {
      pos: [camPass.x, 4.2, camPass.z],
      look: [gx * 0.7 + pick.wardPick.cx * 0.3, 2.6, gz * 0.7 + pick.wardPick.cz * 0.3],
    };
    return out;
  }, outerPick);

  await snap('04-outer-city-plaza-paifang.png', sec3a.shot04Cam.pos, sec3a.shot04Cam.look);

  // Market pagoda check (plaza-trung-*)
  await page.evaluate(([x, z]) => window.__qa.place(x, z + 24), [outerPick.mp.c.x, outerPick.mp.c.z]);
  await page.waitForFunction(([cid, cx, cz]) => {
    const g = window.__hq?.renderer?.scene?.getObjectByName(`dress:${cid}`);
    return !!g && window.__qa.OB.blockedByBuilding(cx, cz);
  }, [outerPick.mp.cell, outerPick.mp.c.x, outerPick.mp.c.z], { timeout: 30000 }).catch(() => {});
  await page.waitForTimeout(600);

  const sec3Pagoda = await page.evaluate(async (mp) => {
    const SQ = await import('/src/game/street-quarter-plan.js');
    const qa = window.__qa;
    const pagId = SQ.dressHash(mp.id) & 1 ? 'bq_pagoda' : 'lib_pagoda_red';
    const thd = pagId === 'bq_pagoda' ? 17.5 : 12.5;
    const res = qa.walkLine(mp.c.x, mp.c.z + thd + 4.5, mp.c.x, mp.c.z);
    return { pagId, thd, res, stopOff: +(res.finalZ - mp.c.z).toFixed(2) };
  }, outerPick.mp);

  recordCheck('3-OuterCity', 'Ward pailou center arch passes cleanly',
    sec3a.paifangArch.distToGoal < 0.5,
    { distToGoal: sec3a.paifangArch.distToGoal });
  recordCheck('3-OuterCity', 'Ward pailou pillar blocks player cleanly (never penetrates, walkTo blocked)',
    sec3a.paifangPillarSolid
      && sec3a.paifangPillarWalkTo.goalBlocked && !sec3a.paifangPillarWalkTo.endBlocked
      && sec3a.paifangPillar.minProbeDist >= 0.65
      && (sec3a.paifangPillarLocal.z >= 0.8 || sec3a.paifangPillar.perp >= 0.65),
    {
      pillarSolid: sec3a.paifangPillarSolid,
      minDistToPillar: sec3a.paifangPillar.minProbeDist,
      perpDrift: sec3a.paifangPillar.perp,
      pillarLocalZ: +sec3a.paifangPillarLocal.z.toFixed(2),
      walkToGoalBlocked: sec3a.paifangPillarWalkTo.goalBlocked,
    });
  recordCheck('3-OuterCity', `Ward plaza open pavilion (${sec3a.wardPavMeta.pavId}) back rail/column stops player cleanly`,
    sec3a.wardPav.proj > 1.0 && sec3a.wardPav.distToGoal > 2.0 && sec3a.wardPavLocal.z > -8.5,
    { proj: sec3a.wardPav.proj, localZ: +sec3a.wardPavLocal.z.toFixed(2), deckY: sec3a.wardPavMeta.deckY, enterDist: sec3a.wardPavEnter.distToGoal });
  recordCheck('3-OuterCity', `Market pagoda (${sec3Pagoda.pagId}) stops player cleanly`,
    sec3Pagoda.stopOff >= sec3Pagoda.thd - 0.5,
    { stopOff: sec3Pagoda.stopOff, thd: sec3Pagoda.thd });
  recordCheck('3-OuterCity', 'Craft kiosk stops player cleanly',
    sec3a.kioskDist >= 0.65 && sec3a.kioskWalk.distToGoal > 0.6,
    { kioskDist: sec3a.kioskDist });
  if (sec3a.shopStall) {
    recordCheck('3-OuterCity', 'Shop front stall/awning stops player cleanly',
      sec3a.shopStallStopDist >= 0.4,
      { stopDistFromStallCenter: sec3a.shopStallStopDist });
  }
  recordCheck('3-OuterCity', 'Street house front wall stops player cleanly',
    sec3a.streetHouseFrontProj >= sec3a.streetHouseHd - 1.2,
    { frontProj: sec3a.streetHouseFrontProj, hd: sec3a.streetHouseHd });

  // 3b. Watergate (arch PASS vs stone pier STOP) & Outer Gate (arch PASS vs pier STOP)
  const sec3b = await page.evaluate(async () => {
    const BR = await import('/src/game/bridges.js');
    const BQ = await import('/src/game/batquai.js');
    const CB = await import('/src/game/cityblocks.js');
    const L = await import('/src/game/citylayout.js');
    const CW = await import('/src/game/archcity/citywall.js');
    const qa = window.__qa;
    const out = {};

    // Watergate: use exact citywall/cityblocks3d frame (g, A, archVs/pierVs) so we hit the exact masonry pier + end abutment!
    const wg = BR.waterGates()[0];
    const f = BR.waterGateFrame(wg);
    const bays = BR.waterGateBays(f.wAlong);
    const midArchOff = bays.centers[Math.floor(bays.n / 2)];
    const pierOff = bays.n >= 3
      ? (bays.centers[0] + bays.centers[1]) / 2
      : bays.centers[0] - bays.s / 2 - bays.p / 2;
    const ptWG = (u, v) => ({ x: wg.x + f.nx * u + f.tx * v, z: wg.z + f.nz * u + f.tz * v });
    // Check river flow along f.nx, f.nz so we swim WITH current through arch!
    const wh = qa.MO.waterHere(wg.x, wg.z, -6.5);
    const flowDot = wh ? (wh.flow.x * f.nx + wh.flow.z * f.nz) : 1;
    const dir = flowDot >= 0 ? 1 : -1;
    const aArch = ptWG(-13 * dir, midArchOff), bArch = ptWG(13 * dir, midArchOff);
    out.wgArch = qa.walkLine(aArch.x, aArch.z, bArch.x, bArch.z, { y3: -6.8, allowSwim: true, sprint: true, maxSteps: 360 });
    out.wgArchFinalU = +((out.wgArch.finalX - wg.x) * f.nx + (out.wgArch.finalZ - wg.z) * f.nz).toFixed(2);
    // Test hitting the intermediate stone pier (2.0 m wide with cutwaters) + outer abutment pier (wide masonry wall beside arch 0)
    const pierCenter = ptWG(-0.35, pierOff);
    const aPier = ptWG(-10 * dir, pierOff), bPier = ptWG(3 * dir, pierOff);
    out.wgPierCenterBlocked = qa.OB.blockedByBuilding(pierCenter.x, pierCenter.z, -6.5);
    out.wgPier = qa.walkLine(aPier.x, aPier.z, bPier.x, bPier.z, { y3: -6.8, allowSwim: true, sprint: true, maxSteps: 220, probePt: [pierCenter.x, pierCenter.z] });
    out.wgPierFinalU = +(((out.wgPier.finalX - wg.x) * f.nx + (out.wgPier.finalZ - wg.z) * f.nz) * dir).toFixed(2);
    // Outer stone abutment (just outside the first arch, wider masonry pier)
    const abutOff = bays.centers[0] - bays.s / 2 - bays.p - 1.5;
    const aAbut = ptWG(-10 * dir, abutOff), bAbut = ptWG(4 * dir, abutOff);
    out.wgAbut = qa.walkLine(aAbut.x, aAbut.z, bAbut.x, bAbut.z, { y3: -6.8, allowSwim: true, sprint: true, maxSteps: 180 });
    out.wgAbutFinalU = +(((out.wgAbut.finalX - wg.x) * f.nx + (out.wgAbut.finalZ - wg.z) * f.nz) * dir).toFixed(2);
    out.wgDir = dir;
    out.wgMeta = { id: wg.id, x: wg.x, z: wg.z, nBays: bays.n, bayW: +bays.s.toFixed(2) };
    out.wgShot = {
      pos: [ptWG(-28 * dir, midArchOff + 14).x, 12.0, ptWG(-28 * dir, midArchOff + 14).z],
      look: [wg.x, 1.5, wg.z],
    };

    // Outer Gate (li South Outer Gate at CITY.A + 2.4)
    const li = BQ.guaById('li');
    const oc = BQ.toWorld(li, L.CITY.A + 2.4, 0);
    const ory = BQ.faceAxis(li, true);
    const ogt = CW.outerGateTower({ W: CB.OUTER_GATE_W * 1.45, D: 18, H: 33.5 }).info;
    const cs = Math.cos(ory), sn = Math.sin(ory);
    const toWO = (lx, lz) => ({ x: oc.x + lx * cs + lz * sn, z: oc.z - lx * sn + lz * cs });
    const toLO = (wx, wz) => { const dx = wx - oc.x, dz = wz - oc.z; return { x: dx * cs - dz * sn, z: dx * sn + dz * cs }; };
    const aOA = toWO(0, 16), bOA = toWO(0, -16);
    const oPier = ogt.piers[1];
    const oPierMx = (oPier[0] + oPier[1]) / 2;
    const aOP = toWO(oPierMx, 16), bOP = toWO(oPierMx, -4);
    out.outerGateArch = qa.walkLine(aOA.x, aOA.z, bOA.x, bOA.z);
    out.outerGatePier = qa.walkLine(aOP.x, aOP.z, bOP.x, bOP.z);
    out.outerGatePierLocal = toLO(out.outerGatePier.finalX, out.outerGatePier.finalZ);
    // Leave player swimming at watergate pier for shot 05
    qa.walkLine(aPier.x, aPier.z, bPier.x, bPier.z, { y3: -6.8, allowSwim: true, sprint: true, maxSteps: 180 });
    return out;
  });

  recordCheck('3-OuterCity', `Watergate (${sec3b.wgMeta.id}) arch passes by swimming`,
    sec3b.wgArch.swim && sec3b.wgArch.proj > 18 && sec3b.wgArchFinalU * sec3b.wgDir > 6,
    { proj: sec3b.wgArch.proj, finalU: sec3b.wgArchFinalU, swim: sec3b.wgArch.swim });
  recordCheck('3-OuterCity', `Watergate (${sec3b.wgMeta.id}) stone pier & abutment block swimmer`,
    sec3b.wgPierCenterBlocked && sec3b.wgPier.minProbeDist >= 1.1 && sec3b.wgAbutFinalU < -3.0,
    { pierSolid: sec3b.wgPierCenterBlocked, minDistToPier: sec3b.wgPier.minProbeDist, pierPerpDrift: sec3b.wgPier.perp, abutFinalU: sec3b.wgAbutFinalU });
  recordCheck('3-OuterCity', 'Outer Gate (Ly) center arch passes cleanly',
    sec3b.outerGateArch.distToGoal < 0.5,
    { distToGoal: sec3b.outerGateArch.distToGoal });
  recordCheck('3-OuterCity', 'Outer Gate (Ly) pier stops player cleanly',
    sec3b.outerGatePierLocal.z >= 8.5,
    { pierLocalZ: +sec3b.outerGatePierLocal.z.toFixed(2) });

  await snap('05-outer-gate-watergate.png', sec3b.wgShot.pos, sec3b.wgShot.look);

  // ==========================================================================
  // 4) RIVER BRIDGE (Nam Môn Đại Kiều)
  // ==========================================================================
  console.log('\n=== 4) RIVER BRIDGE (Nam Môn Đại Kiều) ===');
  const bridgeInfo = await page.evaluate(async () => {
    const BR = await import('/src/game/bridges.js');
    const b = BR.riverBridges().find((x) => x.id === 'cau-namon');
    window.__qa.place(b.x, b.z, b.H + 0.1);
    return { id: b.id, x: b.x, z: b.z, ax: b.ax, az: b.az, L: b.L, W: b.W, H: b.H };
  });
  await page.waitForFunction((b) => {
    const qa = window.__qa;
    const g = qa.MO.groundHeight(b.x, b.z, b.H + 0.5);
    const railX = b.x + (b.W / 2 - 0.13) * b.az;
    const railZ = b.z - (b.W / 2 - 0.13) * b.ax;
    return g >= b.H - 0.5 && qa.OB.blockedByBuilding(railX, railZ, b.H + 0.2);
  }, bridgeInfo, { timeout: 20000 }).catch(() => {});
  await page.waitForTimeout(800);

  const sec4 = await page.evaluate(async () => {
    const BR = await import('/src/game/bridges.js');
    const qa = window.__qa;
    const b = BR.riverBridges().find((x) => x.id === 'cau-namon');
    const along = (t) => ({ x: b.x + b.ax * t, z: b.z + b.az * t });
    const ptArch = (c, lx, lz) => ({ x: c.x + b.az * lx + b.ax * lz, z: c.z - b.ax * lx + b.az * lz });
    const localN = (x, z) => (x - b.x) * b.az - (z - b.z) * b.ax; // +n along (+az, -ax) matches ptArch lx
    const out = {};

    // 4a. Walk onto bridge deck (ramp from -L-3 to -L+30)
    const pStart = along(-b.L - 3), pRamp = along(-b.L + 30);
    out.ontoDeck = qa.walkLine(pStart.x, pStart.z, pRamp.x, pRamp.z, { maxSteps: 280 });

    // 4b. Left & Right bridge railings (at t = 22)
    const cR = along(22), yR = BR.deckTop(b, 22) + 0.05;
    const r0 = ptArch(cR, b.W / 2 - 3.5, 0), r1 = ptArch(cR, b.W / 2 + 2.5, 0);
    out.railRight = qa.walkLine(r0.x, r0.z, r1.x, r1.z, { y3: yR });
    out.railRightN = +localN(out.railRight.finalX, out.railRight.finalZ).toFixed(2);
    const l0 = ptArch(cR, -(b.W / 2 - 3.5), 0), l1 = ptArch(cR, -(b.W / 2 + 2.5), 0);
    out.railLeft = qa.walkLine(l0.x, l0.z, l1.x, l1.z, { y3: yR });
    out.railLeftN = +localN(out.railLeft.finalX, out.railLeft.finalZ).toFixed(2);

    // 4c. Mid-bridge pavilion pillar (t = 0, lx = 5.2, lz = 1.9)
    const cMid = along(0), yMid = BR.deckTop(b, 0) + 0.05;
    const mp0 = ptArch(cMid, 2.2, 1.9), mp1 = ptArch(cMid, 6.8, 1.9);
    out.pavPillar = qa.walkLine(mp0.x, mp0.z, mp1.x, mp1.z, { y3: yMid });
    out.pavPillarN = +localN(out.pavPillar.finalX, out.pavPillar.finalZ).toFixed(2);

    // 4d. End gatehouse pier/wing (t = b.L - 6, lx = 6.0, lz = 0)
    const cGate = along(b.L - 6), yGate = BR.deckTop(b, b.L - 10) + 0.05;
    const eg0 = ptArch(cGate, 6.0, -4.0), eg1 = ptArch(cGate, 6.0, 4.0);
    out.endGateWall = qa.walkLine(eg0.x, eg0.z, eg1.x, eg1.z, { y3: yGate });
    out.endGateT = +((out.endGateWall.finalX - b.x) * b.ax + (out.endGateWall.finalZ - b.z) * b.az).toFixed(2);

    // 4e. Center roadway straight through mid-bridge pavilion & end gatehouse
    const pmA = along(-12), pmB = along(12);
    out.centerPav = qa.walkLine(pmA.x, pmA.z, pmB.x, pmB.z, { y3: yMid, maxSteps: 220 });
    const pgA = along(b.L - 14), pgB = along(b.L + 2);
    out.centerGate = qa.walkLine(pgA.x, pgA.z, pgB.x, pgB.z, { y3: BR.deckTop(b, b.L - 14) + 0.05, maxSteps: 220 });

    // Place player on center roadway approaching mid-bridge pavilion for shot 06
    const pView = along(-10);
    qa.place(pView.x, pView.z, yMid);
    const camP = ptArch(along(-24), 11, 0), camL = ptArch(along(2), 0, 0);
    out.shot06 = { pos: [camP.x, yMid + 7.5, camP.z], look: [camL.x, yMid + 2.5, camL.z] };
    out.halfW = b.W / 2;
    out.gateTargetT = b.L - 6;
    return out;
  });

  recordCheck('4-Bridge', 'Walk onto Nam Môn Đại Kiều deck passes smoothly',
    sec4.ontoDeck.distToGoal < 0.6 && sec4.ontoDeck.yEnd > sec4.ontoDeck.yStart + 0.5,
    { distToGoal: sec4.ontoDeck.distToGoal, yStart: sec4.ontoDeck.yStart, yEnd: sec4.ontoDeck.yEnd });
  recordCheck('4-Bridge', 'Right bridge railing stops player (never falls off)',
    sec4.railRightN < sec4.halfW - 0.1 && sec4.railRight.yEnd >= 3.5,
    { finalN: sec4.railRightN, halfW: sec4.halfW, yEnd: sec4.railRight.yEnd });
  recordCheck('4-Bridge', 'Left bridge railing stops player (never falls off)',
    sec4.railLeftN > -(sec4.halfW - 0.1) && sec4.railLeft.yEnd >= 3.5,
    { finalN: sec4.railLeftN, halfW: sec4.halfW, yEnd: sec4.railLeft.yEnd });
  recordCheck('4-Bridge', 'Mid-bridge pavilion pillar stops player cleanly',
    sec4.pavPillarN < 5.0,
    { finalN: sec4.pavPillarN, pillarN: 5.2 });
  recordCheck('4-Bridge', 'End gatehouse wing/pier stops player cleanly',
    sec4.endGateT < sec4.gateTargetT - 0.3,
    { finalT: sec4.endGateT, gateT: sec4.gateTargetT });
  recordCheck('4-Bridge', 'Center roadway straight through mid-bridge pavilion passes cleanly',
    sec4.centerPav.distToGoal < 0.5,
    { distToGoal: sec4.centerPav.distToGoal });
  recordCheck('4-Bridge', 'Center roadway straight through end gatehouse passes cleanly',
    sec4.centerGate.distToGoal < 0.6,
    { distToGoal: sec4.centerGate.distToGoal });

  await snap('06-river-bridge-pavilion.png', sec4.shot06.pos, sec4.shot06.look);

  // ==========================================================================
  // 5) SKY DISTRICT «THIÊN BÀN» (y = 460 m)
  // ==========================================================================
  console.log('\n=== 5) SKY DISTRICT «THIÊN BÀN» (y = 460 m) ===');
  await page.evaluate(async () => {
    const T = await import('/src/game/terrain.js');
    window.__qa.place(0, 205, T.SKY_Y + 0.05);
  });
  await page.waitForFunction(() => window.__qa.OB.blockedByBuilding(0, 0, 460), null, { timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(1000);

  const sec5 = await page.evaluate(async () => {
    const T = await import('/src/game/terrain.js');
    const W = await import('/src/game/world.js');
    const qa = window.__qa;
    const Y = T.SKY_Y;
    const out = {};

    // 5a. sky_palace south face (center (20, -13), hd = 94 => south face z = 81)
    out.skyPalace = qa.walkLine(20, 88, 20, 72, { y3: Y + 0.05 });

    // 5b. lib_dien_dai at (-170, -40), ryD = atan2(170, 40), hd = 11.8
    const ryD = Math.atan2(170, 40);
    const cd = Math.cos(ryD), sd = Math.sin(ryD);
    const toWD = (lx, lz) => ({ x: -170 + lx * cd + lz * sd, z: -40 - lx * sd + lz * cd });
    const toLD = (wx, wz) => { const dx = wx + 170, dz = wz + 40; return { x: dx * cd - dz * sd, z: dx * sd + dz * cd }; };
    const dA = toWD(0, 17), dB = toWD(0, 6);
    out.dienDai = qa.walkLine(dA.x, dA.z, dB.x, dB.z, { y3: Y + 0.05 });
    out.dienDaiLocal = toLD(out.dienDai.finalX, out.dienDai.finalZ);

    // 5c. lib_nam_mon pier (x = 8.3, z = 225, hd = 4.0) STOP vs center arch (x = 0) PASS
    out.namMonPier = qa.walkLine(8.3, 216, 8.3, 228, { y3: Y + 0.05 });
    out.namMonArch = qa.walkLine(0, 216, 0, 234, { y3: Y + 0.05 });

    // 5d. Island balustrade ring (radius 47.8 * 520 / 264 = 94.15m, test at angle 60 deg away from mouths)
    const R = 47.8 * (520 / 264);
    const th = Math.PI / 3;
    const bx0 = Math.sin(th) * (R - 4.5), bz0 = Math.cos(th) * (R - 4.5);
    const bx1 = Math.sin(th) * (R + 4.5), bz1 = Math.cos(th) * (R + 4.5);
    out.balustrade = qa.walkLine(bx0, bz0, bx1, bz1, { y3: Y + 0.05 });
    out.balustradeR = +Math.hypot(out.balustrade.finalX, out.balustrade.finalZ).toFixed(2);
    out.balustradeRingR = +R.toFixed(2);

    // 5e. villa_daisanh door (-139, -33, y=460) reachability (moveFree + walkTo + nearestStation)
    const doorSt = window.__hq.stationById('door_villa_daisanh');
    const doorSpotW = doorSt ? W.tileToWorld(doorSt.spot.x, doorSt.spot.y) : { x: -139, z: -31.1 };
    out.villaDoorBlocked = qa.OB.blockedByBuilding(doorSpotW.x, doorSpotW.z, Y);
    out.villaDoorWalk = qa.walkLine(doorSpotW.x + 10, doorSpotW.z, doorSpotW.x, doorSpotW.z, { y3: Y + 0.05 });
    out.villaDoorWalkTo = qa.walkToCheck(doorSpotW.x + 8, doorSpotW.z, doorSpotW.x, doorSpotW.z, { y3: Y + 0.05 });
    qa.place(doorSpotW.x, doorSpotW.z, Y + 0.05);
    const nearSt = window.__hq.nearestStation(window.__hq.player, 2.0, Y);
    out.villaDoorStation = nearSt?.id || null;

    // Place player near Nam Môn at y=460 looking north toward sky_palace for shot 07
    qa.place(8.3, 219.5, Y + 0.05);
    return out;
  });

  recordCheck('5-Sky460', 'sky_palace exterior wall stops player cleanly at y=460m',
    sec5.skyPalace.finalZ >= 80.2 && Math.abs(sec5.skyPalace.yEnd - 460) < 1.0,
    { finalZ: sec5.skyPalace.finalZ, yEnd: sec5.skyPalace.yEnd });
  recordCheck('5-Sky460', 'lib_dien_dai exterior wall stops player cleanly at y=460m',
    sec5.dienDaiLocal.z >= 11.4 && Math.abs(sec5.dienDai.yEnd - 460) < 1.0,
    { localZ: +sec5.dienDaiLocal.z.toFixed(2), yEnd: sec5.dienDai.yEnd });
  recordCheck('5-Sky460', 'lib_nam_mon pier stops player cleanly at y=460m',
    sec5.namMonPier.finalZ <= 221.5,
    { finalZ: sec5.namMonPier.finalZ });
  recordCheck('5-Sky460', 'lib_nam_mon center arch passes cleanly at y=460m',
    sec5.namMonArch.distToGoal < 0.5 && Math.abs(sec5.namMonArch.yEnd - 460) < 1.0,
    { distToGoal: sec5.namMonArch.distToGoal, yEnd: sec5.namMonArch.yEnd });
  recordCheck('5-Sky460', 'Sky Island balustrade ring stops player cleanly at y=460m',
    sec5.balustradeR <= sec5.balustradeRingR + 0.5 && Math.abs(sec5.balustrade.yEnd - 460) < 1.0,
    { finalR: sec5.balustradeR, ringR: sec5.balustradeRingR, yEnd: sec5.balustrade.yEnd });
  recordCheck('5-Sky460', 'villa_daisanh door is reachable (moveFree + walkTo + nearestStation)',
    !sec5.villaDoorBlocked && sec5.villaDoorWalk.distToGoal < 0.5 && sec5.villaDoorStation === 'door_villa_daisanh',
    { blocked: sec5.villaDoorBlocked, walkDist: sec5.villaDoorWalk.distToGoal, walkTo: sec5.villaDoorWalkTo, station: sec5.villaDoorStation });

  await snap('07-sky-district-460m.png', [24, 474, 248], [0, 468, 175]);

  // ==========================================================================
  // 6) BIỆT PHỦ (h=0 Cung Đình, h=5 Kính, h=7 Chateau, h=11 Tudor, h=12 Thái, h=14 Mughal) & BIỆT THỰ (h=16)
  // ==========================================================================
  console.log('\n=== 6) BIỆT PHỦ & BIỆT THỰ ===');

  const visitEstate = async (h, lx = 0, lz = 18, y3 = 0.05) => {
    const info = await page.evaluate(async ([eh, x, z, y]) => {
      const M = await import('/src/game/mansions.js');
      const m = M.estateByH(eh);
      const w = m.toWorld(x, z);
      window.__qa.place(w.x, w.z, y);
      return { h: m.h, name: m.name, style: m.style, kind: m.kind, W: m.W, D: m.D };
    }, [h, lx, lz, y3]);
    await page.waitForFunction((eh) => {
      const rec = window.__hq?.renderer?.mansions?.builtRec?.(eh);
      return !!rec && !rec.job;
    }, h, { timeout: 25000 }).catch(() => {});
    await page.waitForTimeout(1100);
    return info;
  };

  // --- 6A: h=0 Cung Đình (gate, garden, furniture, sprint stairs, floor 2 upper wall & stair guard, playable tower) ---
  const est0 = await visitEstate(0, 0, 26, 0.05);
  console.log(`  Testing h=0 (${est0.name} · ${est0.style})...`);

  const sec6h0Garden = await page.evaluate(async () => {
    const M = await import('/src/game/mansions.js');
    const qa = window.__qa;
    const m = M.estateByH(0);
    const hd = m.D / 2;
    const W = (lx, lz) => m.toWorld(lx, lz);
    const L = (wx, wz) => M.toLocal(m, wx, wz);
    const out = {};

    // Gatehouse center arch PASS (moveFree + walkTo) vs pier/wing STOP
    const gA = W(0, hd + 4.0), gB = W(0, hd - 10.5);
    out.gateArch = qa.walkLine(gA.x, gA.z, gB.x, gB.z);
    out.gateArchWalkTo = qa.walkToCheck(gA.x, gA.z, gB.x, gB.z);
    const pA = W(5.0, hd + 3.0), pB = W(5.0, hd - 5.0);
    out.gatePier = qa.walkLine(pA.x, pA.z, pB.x, pB.z);
    out.gatePierLocal = L(out.gatePier.finalX, out.gatePier.finalZ);
    out.hd = hd;

    // Garden lectern
    const lec = M.estateLecternPos(m);
    const lecA = W(lec.x + 2.4, lec.z), lecB = W(lec.x - 1.0, lec.z);
    out.lectern = qa.walkLine(lecA.x, lecA.z, lecB.x, lecB.z);
    out.lecternStopX = +(L(out.lectern.finalX, out.lectern.finalZ).x - lec.x).toFixed(2);

    // Garden lantern
    const lt = m.layout.accents.lanterns[0];
    const ltA = W(lt.x + 2.2, lt.z), ltB = W(lt.x - 1.0, lt.z);
    out.lantern = qa.walkLine(ltA.x, ltA.z, ltB.x, ltB.z);
    out.lanternStopX = +(L(out.lantern.finalX, out.lantern.finalZ).x - lt.x).toFixed(2);

    // Garden urn
    const urn = m.layout.accents.urns[0];
    const urnA = W(urn.x + 2.2, urn.z), urnB = W(urn.x - 1.0, urn.z);
    out.urn = qa.walkLine(urnA.x, urnA.z, urnB.x, urnB.z);
    out.urnStopX = +(L(out.urn.finalX, out.urn.finalZ).x - urn.x).toFixed(2);

    // Pavilion column/wall (h=0 octagonal waterpav)
    const pv = m.layout.pavs[0];
    const pvA = W(pv.x, pv.z), pvB = W(pv.x, pv.z - pv.d / 2 - 1.5);
    out.pavWall = qa.walkLine(pvA.x, pvA.z, pvB.x, pvB.z, { y3: 0.52 });
    out.pavWallStopZ = +(L(out.pavWall.finalX, out.pavWall.finalZ).z - pv.z).toFixed(2);

    // Pond bridge railing
    const wp = M.waterParts(m).find((p) => p.bridge);
    const cz = (wp.bridge.z0 + wp.bridge.z1) / 2;
    const brA = W(0, cz), brB = W(wp.bridge.w / 2 + 2.0, cz);
    out.bridgeRail = qa.walkLine(brA.x, brA.z, brB.x, brB.z, { y3: 0.48 });
    out.bridgeRailLocalX = +L(out.bridgeRail.finalX, out.bridgeRail.finalZ).x.toFixed(2);
    out.bridgeHalfW = wp.bridge.w / 2;

    // Position player right on pond bridge looking across garden & gatehouse for shot 08
    qa.place(brA.x, brA.z, 0.48);
    const camP = W(-22, hd - 16), camL = W(0, cz + 8);
    out.shot08 = { pos: [camP.x, 12.5, camP.z], look: [camL.x, 2.5, camL.z] };
    return out;
  });

  recordCheck('6-Estate', 'h=0 Cung Đình gatehouse center arch passes (moveFree + walkTo)',
    sec6h0Garden.gateArch.distToGoal < 0.5 && sec6h0Garden.gateArchWalkTo.len > 0 && sec6h0Garden.gateArchWalkTo.distEndToGoal < 0.8,
    { moveFree: sec6h0Garden.gateArch.distToGoal, walkTo: sec6h0Garden.gateArchWalkTo });
  recordCheck('6-Estate', 'h=0 Cung Đình gatehouse pier/wing stops player cleanly',
    sec6h0Garden.gatePierLocal.z >= sec6h0Garden.hd - 1.2,
    { localZ: +sec6h0Garden.gatePierLocal.z.toFixed(2), hd: sec6h0Garden.hd });
  recordCheck('6-Estate', 'h=0 Garden lectern stops player cleanly',
    sec6h0Garden.lecternStopX >= 0.4,
    { stopOffsetX: sec6h0Garden.lecternStopX });
  recordCheck('6-Estate', 'h=0 Garden lantern stops player cleanly',
    sec6h0Garden.lanternStopX >= 0.35,
    { stopOffsetX: sec6h0Garden.lanternStopX });
  recordCheck('6-Estate', 'h=0 Garden urn stops player cleanly',
    sec6h0Garden.urnStopX >= 0.45,
    { stopOffsetX: sec6h0Garden.urnStopX });
  recordCheck('6-Estate', 'h=0 Pavilion railing/wall stops player cleanly',
    sec6h0Garden.pavWallStopZ > -3.1 && sec6h0Garden.pavWall.distToGoal > 1.0,
    { stopOffsetZ: sec6h0Garden.pavWallStopZ, distToGoal: sec6h0Garden.pavWall.distToGoal });
  recordCheck('6-Estate', 'h=0 Pond bridge railing stops player cleanly (never falls in pond)',
    sec6h0Garden.bridgeRailLocalX < sec6h0Garden.bridgeHalfW && sec6h0Garden.bridgeRail.yEnd >= 0.4,
    { localX: sec6h0Garden.bridgeRailLocalX, halfW: sec6h0Garden.bridgeHalfW, yEnd: sec6h0Garden.bridgeRail.yEnd });

  await snap('08-estate-gate-garden.png', sec6h0Garden.shot08.pos, sec6h0Garden.shot08.look);

  // Move inside h=0 Main Hall Floor 1 so interior + Blender furniture (`estate-props.js`) render!
  const main0 = await page.evaluate(async () => {
    const M = await import('/src/game/mansions.js');
    const { levelPoint } = await import('/src/game/estate-levels.js');
    const m = M.estateByH(0), lv = m.layout.levels[0], f0 = lv.floors[0];
    const p = levelPoint(m, lv, f0.portal.spawnX, f0.portal.spawnZ);
    window.__qa.place(p.x, p.z, f0.y + 0.06);
    return { y: f0.y };
  });
  // Wait for rendered estate-prop:* meshes inside est:0!
  await page.waitForFunction(() => {
    const g = window.__hq?.renderer?.scene?.getObjectByName('est:0');
    if (!g) return false;
    let found = false;
    g.traverse((o) => { if (o.userData?.estateProp) found = true; });
    return found;
  }, null, { timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(900);
  await measurePerf('03_estate_h0_interior_floor1');

  const sec6h0Interior = await page.evaluate(async () => {
    const M = await import('/src/game/mansions.js');
    const { levelPoint } = await import('/src/game/estate-levels.js');
    const qa = window.__qa;
    const THREE = qa.THREE;
    const m = M.estateByH(0), lv = m.layout.levels[0], f0 = lv.floors[0], f1 = lv.floors[1];
    const out = {};

    // Find an actual rendered Blender furniture mesh (`estate-prop:*`) on Floor 0
    const estG = window.__hq.renderer.scene.getObjectByName('est:0');
    estG.updateMatrixWorld(true);
    let propObj = null, propSlot = null, propBox = null;
    for (const sl of f0.slots) {
      if (!sl.use) continue;
      let match = null;
      estG.traverse((o) => {
        if (!match && o.userData?.estateProp && o.userData.slotIndex === sl.index) match = o;
      });
      if (match) {
        const bx = new THREE.Box3().setFromObject(match);
        if (!bx.isEmpty()) { propObj = match; propSlot = sl; propBox = bx; break; }
      }
    }
    if (propSlot && propBox) {
      const pUse = levelPoint(m, lv, propSlot.use.x, propSlot.use.z);
      const pCen = levelPoint(m, lv, propSlot.x, propSlot.z);
      out.furnWalk = qa.walkLine(pUse.x, pUse.z, pCen.x, pCen.z, { y3: f0.y + 0.05 });
      const bCenter = propBox.getCenter(new THREE.Vector3());
      const bSize = propBox.getSize(new THREE.Vector3());
      const distToBoxCenter = Math.hypot(out.furnWalk.finalX - bCenter.x, out.furnWalk.finalZ - bCenter.z);
      // Measure signed distance from player final point to rendered Box3 (0 = touching surface, >0 = outside box!)
      const dxOut = Math.max(propBox.min.x - out.furnWalk.finalX, 0, out.furnWalk.finalX - propBox.max.x);
      const dzOut = Math.max(propBox.min.z - out.furnWalk.finalZ, 0, out.furnWalk.finalZ - propBox.max.z);
      out.furnInfo = {
        name: propObj.name, kind: propSlot.kind,
        boxSize: [+bSize.x.toFixed(2), +bSize.y.toFixed(2), +bSize.z.toFixed(2)],
        distToBoxCenter: +distToBoxCenter.toFixed(2),
        outsideBoxDist: +Math.hypot(dxOut, dzOut).toFixed(2),
        insideBox: dxOut === 0 && dzOut === 0,
      };
    }

    // Climb stairs at SPRINT speed to Floor 2!
    const st = lv.stairs[0];
    const stStart = levelPoint(m, lv, st.route[0].x, st.route[0].z);
    qa.place(stStart.x, stStart.z, f0.y + 0.05);
    const p = window.__hq.player.phys;
    const yBefore = +p.y3.toFixed(2);
    for (const wp of st.route) {
      const q = levelPoint(m, lv, wp.x, wp.z);
      for (let i = 0; i < 240; i++) {
        const dx = q.x - p.x, dz = q.z - p.z, dd = Math.hypot(dx, dz);
        if (dd < 0.22) break;
        p.stamina = 100; // keep full sprint all the way up
        qa.MO.moveFree(p, { dx: dx / dd, dz: dz / dd, mag: 1, sprint: true, canClimb: false }, 0.05, 5.6);
      }
    }
    out.sprintClimb = { yBefore, yAfter: +p.y3.toFixed(2), targetY: +f1.y.toFixed(2) };

    // Floor 2: Upper wall STOP (walk into back upper wall at z = -lv.b.d/2)
    const uw0 = levelPoint(m, lv, 0, -lv.b.d / 2 + 2.5);
    const uw1 = levelPoint(m, lv, 0, -lv.b.d / 2 - 2.5);
    out.upperWall = qa.walkLine(uw0.x, uw0.z, uw1.x, uw1.z, { y3: f1.y + 0.05 });
    const uwFin = M.toLocal(m, out.upperWall.finalX, out.upperWall.finalZ);
    out.upperWallDist = +((uwFin.z - lv.b.z) - (-lv.b.d / 2)).toFixed(2);

    // Floor 2: Stair guard STOP (walk from slab side into guard toward stairwell hole)
    const gd = f1.guards[0];
    const hole = f1.hole;
    if (gd && hole) {
      // Pick direction perpendicular to guard toward hole center
      const horiz = gd.w >= gd.d;
      const dirX = horiz ? 0 : Math.sign(hole.x - gd.x) || 1;
      const dirZ = horiz ? Math.sign(hole.z - gd.z) || 1 : 0;
      const gStart = levelPoint(m, lv, gd.x - dirX * 1.4, gd.z - dirZ * 1.4);
      const gEnd = levelPoint(m, lv, gd.x + dirX * 1.8, gd.z + dirZ * 1.8);
      out.stairGuard = qa.walkLine(gStart.x, gStart.z, gEnd.x, gEnd.z, { y3: f1.y + 0.05 });
      out.stairGuardKeptY = Math.abs(out.stairGuard.yEnd - f1.y) < 0.25;
    }

    // Re-place player on Floor 1 right against the Blender furniture for shot 09
    if (propSlot) {
      const pUse = levelPoint(m, lv, propSlot.use.x, propSlot.use.z);
      const pCen = levelPoint(m, lv, propSlot.x, propSlot.z);
      qa.walkLine(pUse.x, pUse.z, pCen.x, pCen.z, { y3: f0.y + 0.05 });
    }
    return out;
  });

  // Use player-following cutaway view on Floor 1 so cutaway walls open cleanly for shot 09!
  await page.evaluate(() => {
    window.__hq.renderer.setDebugCam(null);
    window.__hq.renderer.setView({ yaw: 0.35, pitch: 0.62, dist: 12.5 });
    window.__qa.clearClutter();
  });
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${OUT}/09-estate-interior-furniture.png` });
  report.screenshots.push(`${OUT}/09-estate-interior-furniture.png`);
  console.log(`  [SHOT] ${OUT}/09-estate-interior-furniture.png`);

  recordCheck('6-Estate', 'h=0 Main Hall Floor 1 rendered Blender furniture stops player at Box3 edge',
    !!sec6h0Interior.furnInfo && !sec6h0Interior.furnInfo.insideBox && sec6h0Interior.furnInfo.outsideBoxDist <= 0.65 && sec6h0Interior.furnWalk.distToGoal > 0.25,
    sec6h0Interior.furnInfo || { missing: true });
  recordCheck('6-Estate', 'h=0 Climb stairs at SPRINT speed to Floor 2 smoothly without self-blocking',
    sec6h0Interior.sprintClimb.yAfter >= sec6h0Interior.sprintClimb.targetY - 0.15,
    sec6h0Interior.sprintClimb);
  recordCheck('6-Estate', 'h=0 Floor 2 upper wall stops player cleanly',
    sec6h0Interior.upperWallDist >= 0.05 && sec6h0Interior.upperWall.distToGoal > 1.8,
    { distInsideWall: sec6h0Interior.upperWallDist, yEnd: sec6h0Interior.upperWall.yEnd });
  recordCheck('6-Estate', 'h=0 Floor 2 stair guard stops player (never falls into stairwell)',
    !!sec6h0Interior.stairGuard && sec6h0Interior.stairGuardKeptY && sec6h0Interior.stairGuard.distToGoal > 0.8,
    { distToGoal: sec6h0Interior.stairGuard?.distToGoal, keptY: sec6h0Interior.stairGuardKeptY, yEnd: sec6h0Interior.stairGuard?.yEnd });

  // Helper to test estate gatehouse + playable tower on multiple styles!
  const testEstateGateAndTower = async (h, { testTower = true, testFurniture = false, testPavWall = false, shotTower = false } = {}) => {
    const info = await visitEstate(h, 0, 12, 0.05);
    const res = await page.evaluate(async ([eh, doTower, doFurn, doPav]) => {
      const M = await import('/src/game/mansions.js');
      const { levelPoint } = await import('/src/game/estate-levels.js');
      const qa = window.__qa;
      const m = M.estateByH(eh);
      const hd = m.D / 2;
      const W = (lx, lz) => m.toWorld(lx, lz);
      const L = (wx, wz) => M.toLocal(m, wx, wz);
      const out = { style: m.style, kind: m.kind, name: m.name };

      // Gatehouse center arch PASS vs pier STOP
      const depthIn = m.kind === 'villa' ? 4.5 : 10.5;
      const gA = W(0, hd + 3.5), gB = W(0, hd - depthIn);
      out.gateArch = qa.walkLine(gA.x, gA.z, gB.x, gB.z);
      // Style-matched pier X offset (strictly inside solid pier/wing from mansions.js addGatehouseColliders)
      const pierXByStyle = {
        kinh: -6.8, chateau: 4.7, tudor: 5.65, thai: 5.0, mughal: 6.5, diatrunghai: 2.0,
      };
      const px = pierXByStyle[m.style] ?? (m.layout.gate.w / 2 + 1.0);
      const pA = W(px, hd + 3.0), pB = W(px, hd - 5.5);
      out.gatePier = qa.walkLine(pA.x, pA.z, pB.x, pB.z);
      out.gatePierProj = out.gatePier.proj;

      // Optional pavilion wall check (e.g. kinh modern glass pavilion)
      if (doPav && m.layout.pavs?.length) {
        const pv = m.layout.pavs[0];
        const pa = W(pv.x - 0.6, pv.z + 1.2), pb = W(pv.x - 0.6, pv.z - pv.w / 2 - 1.0);
        out.pavWall = qa.walkLine(pa.x, pa.z, pb.x, pb.z, { y3: 0.52 });
      }

      // Optional Main Hall Floor 1 furniture check
      if (doFurn && m.layout.levels?.[0]) {
        const lv = m.layout.levels[0], f0 = lv.floors[0];
        const sl = f0.slots.find((s) => s.use);
        if (sl) {
          const u = levelPoint(m, lv, sl.use.x, sl.use.z);
          const c = levelPoint(m, lv, sl.x, sl.z);
          out.furnWalk = qa.walkLine(u.x, u.z, c.x, c.z, { y3: f0.y + 0.05 });
        }
      }

      // Playable Tower: front doorway PASSES, outer wall STOPS at exact exterior face!
      if (doTower) {
        const tlv = m.layout.levels.find((lv) => lv.tower);
        if (tlv) {
          const tb = tlv.b, tf0 = tlv.floors[0];
          const dOut = levelPoint(m, tlv, 0, tb.d / 2 + 3.4);
          const dIn = levelPoint(m, tlv, 0, tb.d / 2 - 2.0);
          out.towerDoor = qa.walkLine(dOut.x, dOut.z, dIn.x, dIn.z, { y3: 0.05 });
          const dFin = M.toLocal(m, out.towerDoor.finalX, out.towerDoor.finalZ);
          out.towerDoorLocalZ = +(dFin.z - tb.z).toFixed(2);
          out.towerHalfD = +(tb.d / 2).toFixed(2);

          // East outer wall at local (tb.w/2, 0): test BOTH on plinth deck (y3 = tf0.y + 0.02, hits exact tower wall face)
          // AND from ground outside plinth (y3 = 0.05, hits plinth step at tb.w/2 + 1.2)
          const wDeck = levelPoint(m, tlv, tb.w / 2 + 1.05, 0);
          const wIn = levelPoint(m, tlv, 0, 0);
          out.towerWall = qa.walkLine(wDeck.x, wDeck.z, wIn.x, wIn.z, { y3: tf0.y + 0.02 });
          const wFin = M.toLocal(m, out.towerWall.finalX, out.towerWall.finalZ);
          out.towerWallLocalX = +(wFin.x - tb.x).toFixed(2);
          out.towerHalfW = +(tb.w / 2).toFixed(2);
          const wGnd = levelPoint(m, tlv, tb.w / 2 + 2.6, 0);
          out.towerPlinth = qa.walkLine(wGnd.x, wGnd.z, wIn.x, wIn.z, { y3: 0.05 });
          out.towerPlinthLocalX = +(M.toLocal(m, out.towerPlinth.finalX, out.towerPlinth.finalZ).x - tb.x).toFixed(2);
          // Leave player right inside tower doorway for shot 10 if requested
          const camP = levelPoint(m, tlv, 11, tb.d / 2 + 12);
          const camL = levelPoint(m, tlv, 0, tb.d / 2 - 0.5);
          out.towerShot = { pos: [camP.x, 7.5, camP.z], look: [camL.x, 4.0, camL.z] };
          qa.place(dIn.x, dIn.z, tf0.y + 0.05);
        }
      }
      return out;
    }, [h, testTower, testFurniture, testPavWall]);

    recordCheck('6-Estate', `h=${h} (${info.style}) gatehouse center arch passes`,
      res.gateArch.distToGoal < 0.55,
      { distToGoal: res.gateArch.distToGoal });
    recordCheck('6-Estate', `h=${h} (${info.style}) gatehouse pier/wing stops player`,
      res.gatePier.distToGoal > 1.8,
      { proj: res.gatePierProj, distToGoal: res.gatePier.distToGoal });
    if (testPavWall && res.pavWall) {
      recordCheck('6-Estate', `h=${h} (${info.style}) pavilion wall stops player`,
        res.pavWall.distToGoal > 1.2,
        { distToGoal: res.pavWall.distToGoal });
    }
    if (testFurniture && res.furnWalk) {
      recordCheck('6-Estate', `h=${h} (${info.style}) Main Hall Floor 1 furniture stops player`,
        res.furnWalk.distToGoal > 0.3,
        { distToGoal: res.furnWalk.distToGoal });
    }
    if (testTower && res.towerDoor) {
      recordCheck('6-Estate', `h=${h} (${info.style}) Playable Tower front doorway passes cleanly`,
        res.towerDoor.distToGoal < 0.55 && res.towerDoorLocalZ <= res.towerHalfD - 1.3,
        { localZ: res.towerDoorLocalZ, halfD: res.towerHalfD, yEnd: res.towerDoor.yEnd });
      recordCheck('6-Estate', `h=${h} (${info.style}) Playable Tower outer wall stops at exact exterior face`,
        res.towerWallLocalX >= res.towerHalfW + 0.15 && res.towerWallLocalX <= res.towerHalfW + 0.7 && res.towerPlinthLocalX >= res.towerHalfW + 1.0,
        { wallLocalX: res.towerWallLocalX, halfW: res.towerHalfW, plinthLocalX: res.towerPlinthLocalX });
    }
    if (shotTower && res.towerShot) {
      await snap('10-estate-tower-doorway.png', res.towerShot.pos, res.towerShot.look);
    }
    return res;
  };

  // Test h=0 tower, h=5 Kính, h=7 Chateau (shot 10), h=11 Tudor, h=12 Thái, h=14 Mughal, h=16 Biệt Thự!
  const h0Tower = await page.evaluate(async () => {
    const M = await import('/src/game/mansions.js');
    const { levelPoint } = await import('/src/game/estate-levels.js');
    const qa = window.__qa;
    const m = M.estateByH(0);
    const tlv = m.layout.levels.find((lv) => lv.tower);
    const tb = tlv.b, tf0 = tlv.floors[0];
    const dOut = levelPoint(m, tlv, 0, tb.d / 2 + 3.4);
    const dIn = levelPoint(m, tlv, 0, tb.d / 2 - 2.0);
    const towerDoor = qa.walkLine(dOut.x, dOut.z, dIn.x, dIn.z, { y3: 0.05 });
    const dFin = M.toLocal(m, towerDoor.finalX, towerDoor.finalZ);
    const wDeck = levelPoint(m, tlv, tb.w / 2 + 1.05, 0);
    const wIn = levelPoint(m, tlv, 0, 0);
    const towerWall = qa.walkLine(wDeck.x, wDeck.z, wIn.x, wIn.z, { y3: tf0.y + 0.02 });
    const wFin = M.toLocal(m, towerWall.finalX, towerWall.finalZ);
    const wGnd = levelPoint(m, tlv, tb.w / 2 + 2.6, 0);
    const towerPlinth = qa.walkLine(wGnd.x, wGnd.z, wIn.x, wIn.z, { y3: 0.05 });
    const pFin = M.toLocal(m, towerPlinth.finalX, towerPlinth.finalZ);
    return {
      towerDoor, towerDoorLocalZ: +(dFin.z - tb.z).toFixed(2), towerHalfD: +(tb.d / 2).toFixed(2),
      towerWall, towerWallLocalX: +(wFin.x - tb.x).toFixed(2), towerHalfW: +(tb.w / 2).toFixed(2),
      towerPlinthLocalX: +(pFin.x - tb.x).toFixed(2),
    };
  });
  recordCheck('6-Estate', 'h=0 (cungdinh) Playable Tower front doorway passes cleanly',
    h0Tower.towerDoor.distToGoal < 0.55 && h0Tower.towerDoorLocalZ <= h0Tower.towerHalfD - 1.3,
    { localZ: h0Tower.towerDoorLocalZ, halfD: h0Tower.towerHalfD, yEnd: h0Tower.towerDoor.yEnd });
  recordCheck('6-Estate', 'h=0 (cungdinh) Playable Tower outer wall stops at exact exterior face',
    h0Tower.towerWallLocalX >= h0Tower.towerHalfW + 0.15 && h0Tower.towerWallLocalX <= h0Tower.towerHalfW + 0.7 && h0Tower.towerPlinthLocalX >= h0Tower.towerHalfW + 1.0,
    { wallLocalX: h0Tower.towerWallLocalX, halfW: h0Tower.towerHalfW, plinthLocalX: h0Tower.towerPlinthLocalX });

  await testEstateGateAndTower(5, { testTower: true, testPavWall: true });
  await testEstateGateAndTower(7, { testTower: true, testFurniture: true, shotTower: true });
  await testEstateGateAndTower(11, { testTower: false }); // Tudor
  await testEstateGateAndTower(12, { testTower: false }); // Thai (index 12)
  await testEstateGateAndTower(14, { testTower: false }); // Mughal
  await testEstateGateAndTower(16, { testTower: false, testFurniture: true }); // Villa h=16

  // ==========================================================================
  // 7) CỬU TRỌNG THIÊN (Nam Thiên Môn + Plaza Lantern + Tiên Phủ)
  // ==========================================================================
  console.log('\n=== 7) CỬU TRỌNG THIÊN ===');
  const hInfo = await page.evaluate(async () => {
    const H = await import('/src/game/heaven.js');
    const L = H.heavenLayout();
    window.__qa.place(L.arrive.x, L.arrive.z, 0.05);
    return { cx: H.HEAVEN.cx, cz: H.HEAVEN.cz, gate: L.gate, arrive: L.arrive };
  });
  await page.waitForFunction(() => {
    const rec = window.__hq?.renderer?.mansions?.builtRec?.(283);
    return !!rec && !rec.job;
  }, null, { timeout: 25000 }).catch(() => {});
  await page.waitForTimeout(1200);
  await measurePerf('04_heaven_cuu_trong_thien');

  const sec7 = await page.evaluate(async () => {
    const H = await import('/src/game/heaven.js');
    const { TP_D } = await import('/src/game/tienphu/plan.js');
    const qa = window.__qa;
    const L = H.heavenLayout();
    const out = {};

    // Nam Thiên Môn pillar (gate.x + 5.05, gate.z - 1.5, hd=3.8) STOP vs center arch (gate.x) PASS
    out.gatePillar = qa.walkLine(L.gate.x + 5.05, L.gate.z - 9.0, L.gate.x + 5.05, L.gate.z + 2.0, { y3: 0.05 });
    out.gateArch = qa.walkLine(L.gate.x, L.gate.z - 9.0, L.gate.x, L.gate.z + 7.0, { y3: 0.05 });

    // Plaza stone lantern (r = 0.85) STOP
    const lt = H.plazaLanterns(L.gate)[0];
    out.lantern = qa.walkLine(lt.x - 3.2, lt.z, lt.x + 1.5, lt.z, { y3: 0.05 });
    out.lanternStopDist = +(lt.x - out.lantern.finalX).toFixed(2);

    // Quân Thiên Tiên Phủ front wall (cz + TP_D/2, away from center gate at x = cx + 25)
    const wallZ = H.HEAVEN.cz + TP_D / 2;
    out.tienPhuWall = qa.walkLine(H.HEAVEN.cx + 25, wallZ + 6.5, H.HEAVEN.cx + 25, wallZ - 4.0, { y3: 0.05 });
    out.tienPhuWallZ = wallZ;

    // Place player near Nam Thiên Môn & stone lantern for shot 11
    qa.place(lt.x - 1.8, lt.z, 0.05);
    out.shot11 = {
      pos: [L.gate.x - 18, 9.5, L.gate.z - 24],
      look: [L.gate.x, 3.8, L.gate.z - 2],
    };
    return out;
  });

  recordCheck('7-Heaven', 'Nam Thiên Môn pillar stops player cleanly',
    sec7.gatePillar.finalZ <= hInfo.gate.z - 5.0,
    { finalZ: sec7.gatePillar.finalZ, pillarNorthFace: +(hInfo.gate.z - 5.3).toFixed(2) });
  recordCheck('7-Heaven', 'Nam Thiên Môn center arch passes cleanly',
    sec7.gateArch.distToGoal < 0.5,
    { distToGoal: sec7.gateArch.distToGoal });
  recordCheck('7-Heaven', 'Plaza stone lantern stops player cleanly',
    sec7.lanternStopDist >= 0.9,
    { stopDistFromCenter: sec7.lanternStopDist });
  recordCheck('7-Heaven', 'Quân Thiên Tiên Phủ perimeter wall stops player cleanly',
    sec7.tienPhuWall.finalZ >= sec7.tienPhuWallZ - 0.5,
    { finalZ: sec7.tienPhuWall.finalZ, wallZ: sec7.tienPhuWallZ });

  await snap('11-heaven-gate-lantern.png', sec7.shot11.pos, sec7.shot11.look);

  // ==========================================================================
  // 8) THIÊN LAO PRISON & INTERIOR ROOMS (Chính Điện Tam Thanh + Dynamic tuu Tavern)
  // ==========================================================================
  console.log('\n=== 8) THIÊN LAO PRISON & INTERIOR ROOMS ===');

  // --- 8a. Thiên Lao Prison ---
  const sec8Prison = await page.evaluate(async () => {
    const P = await import('/src/game/prison.js');
    const qa = window.__qa;
    const sp = P.jailSpawn();
    qa.place(sp.x, sp.z, 0.05);
    const out = {};

    const c0 = P.CELLS[0];
    // Cell bars (left bar wing at c0.x - 2.225, z = c0.z + c0.d/2) STOP
    const barZ = c0.z + c0.d / 2;
    out.cellBars = qa.walkLine(c0.x - 2.225, barZ + 3.0, c0.x - 2.225, c0.z, { y3: 0.05 });
    // Cell doorway (center c0.x, width 2.1m) PASS (tileSweep + walkTo)
    out.cellDoor = qa.walkLine(c0.x, barZ + 3.0, c0.x, c0.z, { y3: 0.05 });
    out.cellDoorWalkTo = qa.walkToCheck(c0.x, barZ + 3.0, c0.x, c0.z, { y3: 0.05 });
    // SW Watchtower STOP
    const wtX = P.JAIL.x - (P.JAIL.w / 2 - 1.5), wtZ = P.JAIL.z + (P.JAIL.d / 2 - 1.5);
    out.watchtower = qa.walkLine(wtX + 4.5, wtZ - 0.8, wtX, wtZ - 0.8, { y3: 0.05 });
    out.wtEastFace = +(wtX + 1.5).toFixed(2);
    // Warden Desk STOP
    const deskZ = P.JAIL.z + P.JAIL.d / 2 - 5.2;
    out.desk = qa.walkLine(P.JAIL.x, deskZ - 3.0, P.JAIL.x, deskZ + 1.2, { y3: 0.05 });
    out.deskNorthFace = +(deskZ - 0.6).toFixed(2);
    // Law Stele STOP
    const steleZ = P.JAIL.z + P.JAIL.d / 2 - 5.0;
    out.stele = qa.walkLine(P.JAIL.x - 12, steleZ - 3.0, P.JAIL.x - 12, steleZ + 1.2, { y3: 0.05 });
    out.steleNorthFace = +(steleZ - 0.28).toFixed(2);

    out.barZ = barZ;
    // Place player right in front of cell bars for shot 12
    qa.walkLine(c0.x - 2.225, barZ + 3.0, c0.x - 2.225, c0.z, { y3: 0.05 });
    out.shot12 = {
      pos: [P.JAIL.x - 6, 8.5, P.JAIL.z + 8],
      look: [c0.x + 2, 2.2, barZ - 1],
    };
    return out;
  });

  recordCheck('8-Prison', 'Thiên Lao cell bars stop player cleanly (walked up & stopped)',
    sec8Prison.cellBars.proj > 1.0 && sec8Prison.cellBars.finalZ >= sec8Prison.barZ + 0.1,
    { proj: sec8Prison.cellBars.proj, finalZ: sec8Prison.cellBars.finalZ, barZ: sec8Prison.barZ });
  recordCheck('8-Prison', 'Thiên Lao cell doorway passes cleanly (tileSweep + walkTo)',
    sec8Prison.cellDoor.distToGoal < 0.5 && sec8Prison.cellDoorWalkTo.len > 0 && sec8Prison.cellDoorWalkTo.distEndToGoal < 0.6,
    { tileSweep: sec8Prison.cellDoor.distToGoal, walkTo: sec8Prison.cellDoorWalkTo });
  recordCheck('8-Prison', 'Thiên Lao watchtower stops player cleanly',
    sec8Prison.watchtower.proj > 1.0 && sec8Prison.watchtower.finalX >= sec8Prison.wtEastFace - 0.1,
    { proj: sec8Prison.watchtower.proj, finalX: sec8Prison.watchtower.finalX, eastFace: sec8Prison.wtEastFace });
  recordCheck('8-Prison', 'Thiên Lao warden desk stops player cleanly',
    sec8Prison.desk.proj > 1.0 && sec8Prison.desk.finalZ <= sec8Prison.deskNorthFace + 0.1,
    { proj: sec8Prison.desk.proj, finalZ: sec8Prison.desk.finalZ, northFace: sec8Prison.deskNorthFace });
  recordCheck('8-Prison', 'Thiên Lao law stele stops player cleanly',
    sec8Prison.stele.proj > 1.0 && sec8Prison.stele.finalZ <= sec8Prison.steleNorthFace + 0.1,
    { proj: sec8Prison.stele.proj, finalZ: sec8Prison.stele.finalZ, northFace: sec8Prison.steleNorthFace });

  await snap('12-prison-bars.png', sec8Prison.shot12.pos, sec8Prison.shot12.look);

  // --- 8b. Fixed Temple Room (Chính Điện Tam Thanh) ---
  await page.evaluate(async () => {
    const W = await import('/src/game/world.js');
    const r = W.ROOMS.find((x) => x.id === 'chinhdien');
    window.__qa.place(r.origin.x, r.origin.z + r.d / 2 - 3.2, 0.05);
  });
  await page.waitForFunction(() => !!window.__hq?.renderer?.scene?.getObjectByName('room-chinhdien'), null, { timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(1100);

  const sec8Temple = await page.evaluate(async () => {
    const W = await import('/src/game/world.js');
    const qa = window.__qa;
    const r = W.ROOMS.find((x) => x.id === 'chinhdien');
    const ox = r.origin.x, oz = r.origin.z, hw = r.w / 2, hd = r.d / 2;
    const out = { ox, oz, hw, hd };

    // N, S, W, E perimeter walls — walk straight into each wall, MUST actually move & stop before wall (never cloud void!)
    // Use x = ox + 11.5 (between altar right edge +10.75 and column row at +12.8) for clear run to North wall
    out.wallN = qa.walkLine(ox + 11.5, oz - hd + 4.5, ox + 11.5, oz - hd - 4, { y3: 0.05 });
    out.wallS = qa.walkLine(ox, oz + hd - 3.5, ox, oz + hd + 4, { y3: 0.05 });
    out.wallW = qa.walkLine(ox - hw + 3.5, oz + 5, ox - hw - 4, oz + 5, { y3: 0.05 });
    out.wallE = qa.walkLine(ox + hw - 3.5, oz + 5, ox + hw + 4, oz + 5, { y3: 0.05 });

    // Offering table left & right ends (aw = 21.5, az = -10.4, tz = -6.2, tw/2 = 5.91)
    const aw = Math.max(8, r.deities.length * 6.5 + 2);
    const tz = -hd + 3.6 + 4.2;
    const endX = aw * 0.55 / 2 - 0.9; // ~5.0m (near left/right ends)
    out.tableLeft = qa.walkLine(ox - endX, oz + tz + 2.8, ox - endX, oz + tz - 1.6, { y3: 0.05 });
    out.tableRight = qa.walkLine(ox + endX, oz + tz + 2.8, ox + endX, oz + tz - 1.6, { y3: 0.05 });
    out.tableSouthFace = +(oz + tz + 0.7).toFixed(2);

    out.roomBox = qa.findBoxNear(ox, oz, 0, 5, '^room-chinhdien$');
    // Leave player right against offering table left end for shot 13
    qa.walkLine(ox - endX, oz + tz + 2.8, ox - endX, oz + tz - 1.6, { y3: 0.05 });
    out.shot13 = {
      pos: [ox + 6, 4.8, oz + hd - 4.5],
      look: [ox - 1.5, 2.2, oz + tz - 2.0],
    };
    return out;
  });

  recordCheck('8-Temple', 'Chính Điện Tam Thanh North wall stops player (walked up, no cloud-void escape)',
    sec8Temple.wallN.proj > 2.5 && sec8Temple.wallN.finalZ > sec8Temple.oz - sec8Temple.hd && sec8Temple.wallN.yEnd >= -0.1,
    { proj: sec8Temple.wallN.proj, finalZ: sec8Temple.wallN.finalZ, wallZ: sec8Temple.oz - sec8Temple.hd, yEnd: sec8Temple.wallN.yEnd });
  recordCheck('8-Temple', 'Chính Điện Tam Thanh South wall stops player (walked up, no cloud-void escape)',
    sec8Temple.wallS.proj > 1.5 && sec8Temple.wallS.finalZ < sec8Temple.oz + sec8Temple.hd && sec8Temple.wallS.yEnd >= -0.1,
    { proj: sec8Temple.wallS.proj, finalZ: sec8Temple.wallS.finalZ, wallZ: sec8Temple.oz + sec8Temple.hd, yEnd: sec8Temple.wallS.yEnd });
  recordCheck('8-Temple', 'Chính Điện Tam Thanh West wall stops player (walked up, no cloud-void escape)',
    sec8Temple.wallW.proj > 1.5 && sec8Temple.wallW.finalX > sec8Temple.ox - sec8Temple.hw && sec8Temple.wallW.yEnd >= -0.1,
    { proj: sec8Temple.wallW.proj, finalX: sec8Temple.wallW.finalX, wallX: sec8Temple.ox - sec8Temple.hw, yEnd: sec8Temple.wallW.yEnd });
  recordCheck('8-Temple', 'Chính Điện Tam Thanh East wall stops player (walked up, no cloud-void escape)',
    sec8Temple.wallE.proj > 1.5 && sec8Temple.wallE.finalX < sec8Temple.ox + sec8Temple.hw && sec8Temple.wallE.yEnd >= -0.1,
    { proj: sec8Temple.wallE.proj, finalX: sec8Temple.wallE.finalX, wallX: sec8Temple.ox + sec8Temple.hw, yEnd: sec8Temple.wallE.yEnd });
  recordCheck('8-Temple', 'Chính Điện offering table LEFT end stops player cleanly',
    sec8Temple.tableLeft.proj > 1.0 && sec8Temple.tableLeft.finalZ >= sec8Temple.tableSouthFace - 0.1,
    { proj: sec8Temple.tableLeft.proj, finalZ: sec8Temple.tableLeft.finalZ, southFace: sec8Temple.tableSouthFace });
  recordCheck('8-Temple', 'Chính Điện offering table RIGHT end stops player cleanly',
    sec8Temple.tableRight.proj > 1.0 && sec8Temple.tableRight.finalZ >= sec8Temple.tableSouthFace - 0.1,
    { proj: sec8Temple.tableRight.proj, finalZ: sec8Temple.tableRight.finalZ, southFace: sec8Temple.tableSouthFace });

  await snap('13-interior-temple-wall.png', sec8Temple.shot13.pos, sec8Temple.shot13.look);

  // --- 8c. Dynamic `tuu` Tavern Room (4 perimeter walls + booth screen) ---
  const tuuMeta = await page.evaluate(async () => {
    const RM = await import('/src/game/rooms.js');
    const qa = window.__qa;
    const tuus = RM.roomSpecs().filter((r) => r.kind === 'shop' && r.type === 'tuu');
    // Prepare up to 5 tuu rooms until we find one with style < 2 (west-wall booth screens)
    let chosen = tuus[0];
    for (const r of tuus.slice(0, 6)) {
      window.__hq.renderer.prepareRoom(r.key);
      const hw = r.w / 2, hd = r.d / 2;
      const zs = [-2.6, 0.9, 4.4].filter((z) => z < hd - 2.4);
      const lastBoothZ = zs[zs.length - 1] + 1.75;
      if (qa.OB.blockedByBuilding(r.origin.x - hw + 1.25, r.origin.z + lastBoothZ, 0.05)) {
        chosen = r;
        break;
      }
    }
    const inn = RM.insideOf(chosen);
    window.__qa.place(inn.x, inn.z, 0.05);
    return { key: chosen.key, title: chosen.title, origin: chosen.origin, w: chosen.w, d: chosen.d };
  });
  await page.waitForFunction((k) => !!window.__hq?.renderer?.scene?.getObjectByName(`room:${k}`), tuuMeta.key, { timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(1100);

  const sec8Tuu = await page.evaluate(async (meta) => {
    const qa = window.__qa;
    const ox = meta.origin.x, oz = meta.origin.z, hw = meta.w / 2, hd = meta.d / 2;
    const out = { ox, oz, hw, hd };

    // Find clear furniture-free approach lanes to each of the 4 walls so player walks directly into each perimeter wall!
    const nX = !qa.OB.blockedByBuilding(ox + 3.4, oz - hd + 3.5, 0.05) ? ox + 3.4 : ox;
    out.wallN = qa.walkLine(nX, oz - hd + 3.5, nX, oz - hd - 3.5, { y3: 0.05 });
    out.wallS = qa.walkLine(ox, oz + hd - 2.6, ox, oz + hd + 3.5, { y3: 0.05 });
    const findSideLane = (sign) => {
      const p = window.__hq.player;
      const blockedW = (wx, wz) => {
        const t = qa.W.worldToTile(wx, wz);
        return qa.W.blockedAt(t.x, t.y, p);
      };
      let best = null;
      for (let zOff = -hd + 1.0; zOff <= hd - 1.0; zOff += 0.2) {
        const z = oz + zOff;
        let reach = null;
        for (let d = 0.75; d <= 2.6; d += 0.15) {
          if (!blockedW(ox + sign * (hw - d), z)) { reach = d; break; }
        }
        if (reach == null || reach > 1.35) continue;
        let startDist = reach;
        for (let d = reach + 0.15; d <= 3.2; d += 0.15) {
          if (blockedW(ox + sign * (hw - d), z)) break;
          startDist = d;
        }
        const run = startDist - reach;
        if (!best || run > best.run) best = { z, startDist: +startDist.toFixed(2), reach: +reach.toFixed(2), run: +run.toFixed(2) };
      }
      if (best && best.run >= 1.1) return best;
      // If wall is lined with booths/furniture (e.g. tuu style < 2 West wall), walk straight toward wall from open aisle
      for (let zOff = hd - 1.2; zOff >= -hd + 1.2; zOff -= 0.3) {
        const z = oz + zOff;
        if (!blockedW(ox + sign * (hw - 3.8), z) && !blockedW(ox + sign * (hw - 3.0), z)) {
          return { z, startDist: 3.8, reach: 1.8, run: 2.0, boothLined: true };
        }
      }
      return { z: oz + hd - 1.2, startDist: 3.8, reach: 1.8, run: 2.0, boothLined: true };
    };
    const wLane = findSideLane(-1), eLane = findSideLane(1);
    out.wallW = qa.walkLine(ox - hw + wLane.startDist, wLane.z, ox - hw - 3.5, wLane.z, { y3: 0.05 });
    out.wallE = qa.walkLine(ox + hw - eLane.startDist, eLane.z, ox + hw + 3.5, eLane.z, { y3: 0.05 });
    // Also verify the bare West perimeter wall itself is solid along its entire length
    out.westPerimeterSolid = [-5, -2, 1, 4, 6.5].every((zOff) => {
      const t = qa.W.worldToTile(ox - hw + 0.15, oz + zOff);
      return qa.W.blockedAt(t.x, t.y, window.__hq.player);
    });
    out.wLane = wLane;
    out.eLane = eLane;

    // Booth screen check (west-wall booth screens at x = -hw + 1.25, or fallback center divider)
    const zs = [-2.6, 0.9, 4.4].filter((z) => z < hd - 2.4);
    const boothZs = [...zs.map((z) => z - 1.75), zs[zs.length - 1] + 1.75];
    const lastBoothZ = boothZs[boothZs.length - 1];
    const hasBooth = qa.OB.blockedByBuilding(ox - hw + 1.25, oz + lastBoothZ, 0.05);
    if (hasBooth) {
      out.screenMode = 'booth_west';
      // Walk along X from aisle (ox - hw + 3.0) straight into the booth screen at ox - hw + 1.25!
      out.screenWalk = qa.walkLine(ox - hw + 3.0, oz + lastBoothZ, ox - hw + 0.4, oz + lastBoothZ, { y3: 0.05 });
      out.screenStopGap = +(out.screenWalk.finalX - (ox - hw + 1.25)).toFixed(2);
      out.shot14 = {
        pos: [ox + 2.8, 3.8, oz + hd - 2.2],
        look: [ox - hw + 1.4, 1.4, oz + lastBoothZ - 1.0],
      };
    } else {
      out.screenMode = 'center_divider';
      const sx = ox - (hw - 3.6);
      out.screenWalk = qa.walkLine(sx, oz + 2.3, sx, oz - 0.8, { y3: 0.05 });
      out.screenStopGap = +(out.screenWalk.finalZ - (oz + 0.6)).toFixed(2);
      out.shot14 = {
        pos: [ox + 3.2, 3.8, oz + hd - 2.0],
        look: [sx, 1.4, oz + 0.6],
      };
    }
    return out;
  }, tuuMeta);

  recordCheck('8-Tavern', `Dynamic tuu (${tuuMeta.key}) North wall stops player`,
    sec8Tuu.wallN.proj > 1.0 && sec8Tuu.wallN.finalZ > sec8Tuu.oz - sec8Tuu.hd && sec8Tuu.wallN.yEnd >= -0.1,
    { proj: sec8Tuu.wallN.proj, finalZ: sec8Tuu.wallN.finalZ, wallZ: sec8Tuu.oz - sec8Tuu.hd, yEnd: sec8Tuu.wallN.yEnd });
  recordCheck('8-Tavern', `Dynamic tuu (${tuuMeta.key}) South wall stops player`,
    sec8Tuu.wallS.proj > 1.0 && sec8Tuu.wallS.finalZ < sec8Tuu.oz + sec8Tuu.hd && sec8Tuu.wallS.yEnd >= -0.1,
    { proj: sec8Tuu.wallS.proj, finalZ: sec8Tuu.wallS.finalZ, wallZ: sec8Tuu.oz + sec8Tuu.hd, yEnd: sec8Tuu.wallS.yEnd });
  recordCheck('8-Tavern', `Dynamic tuu (${tuuMeta.key}) West wall stops player`,
    sec8Tuu.westPerimeterSolid && sec8Tuu.wallW.proj > 1.0 && sec8Tuu.wallW.finalX > sec8Tuu.ox - sec8Tuu.hw && sec8Tuu.wallW.yEnd >= -0.1,
    { westPerimeterSolid: sec8Tuu.westPerimeterSolid, proj: sec8Tuu.wallW.proj, finalX: sec8Tuu.wallW.finalX, wallX: sec8Tuu.ox - sec8Tuu.hw, yEnd: sec8Tuu.wallW.yEnd, boothLined: !!sec8Tuu.wLane?.boothLined });
  recordCheck('8-Tavern', `Dynamic tuu (${tuuMeta.key}) East wall stops player`,
    sec8Tuu.wallE.proj > 1.0 && sec8Tuu.wallE.finalX < sec8Tuu.ox + sec8Tuu.hw && sec8Tuu.wallE.yEnd >= -0.1,
    { proj: sec8Tuu.wallE.proj, finalX: sec8Tuu.wallE.finalX, wallX: sec8Tuu.ox + sec8Tuu.hw, yEnd: sec8Tuu.wallE.yEnd });
  recordCheck('8-Tavern', `Dynamic tuu (${tuuMeta.key}) booth/divider screen (${sec8Tuu.screenMode}) stops player`,
    sec8Tuu.screenWalk.proj > 0.4 && sec8Tuu.screenStopGap >= 0.05 && sec8Tuu.screenWalk.distToGoal > 0.7,
    { mode: sec8Tuu.screenMode, proj: sec8Tuu.screenWalk.proj, stopGap: sec8Tuu.screenStopGap, distToGoal: sec8Tuu.screenWalk.distToGoal });

  await snap('14-interior-tavern-screen.png', sec8Tuu.shot14.pos, sec8Tuu.shot14.look);

  // ==========================================================================
  // 9) TELEMETRY & SUMMARY
  // ==========================================================================
  recordCheck('9-Runtime', 'Zero JS console/page errors',
    report.errors.length === 0,
    { count: report.errors.length, errors: report.errors });
  recordCheck('9-Runtime', 'Zero HTTP 4xx/5xx errors',
    report.httpErrors.length === 0,
    { count: report.httpErrors.length, httpErrors: report.httpErrors });

  const passed = report.checks.filter((c) => c.pass).length;
  const failed = report.checks.filter((c) => !c.pass);
  report.summary = { total: report.checks.length, passed, failed: failed.length, screenshots: report.screenshots.length };
  writeFileSync(`${OUT}/live3d-report.json`, JSON.stringify(report, null, 2));

  console.log('\n============================================================');
  console.log(`LIVE 3D COLLISION AUDIT COMPLETE: ${passed}/${report.checks.length} PASSED (${failed.length} FAILED)`);
  console.log(`Screenshots saved: ${report.screenshots.length}`);
  console.log(`JS Errors: ${report.errors.length} | HTTP Errors: ${report.httpErrors.length}`);
  console.log('Perf:', JSON.stringify(report.perf));
  if (failed.length) {
    console.log('\nFAILURES:');
    for (const f of failed) console.log(`  - (${f.group}) ${f.name}: ${JSON.stringify(f.detail)}`);
  }
  console.log('============================================================');

  exitCode = failed.length === 0 ? 0 : 1;
} catch (err) {
  console.error('FATAL:', err);
  report.fatal = String(err?.stack || err);
  writeFileSync(`${OUT}/live3d-report.json`, JSON.stringify(report, null, 2));
  exitCode = 1;
} finally {
  clearTimeout(hardTimeout);
  await browser?.close().catch(() => {});
  await viteServer?.close().catch(() => {});
  process.exit(exitCode);
}
