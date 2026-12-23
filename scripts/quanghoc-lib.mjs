// ============================================================================
//  QUANG HỌC — thư viện chụp / đo trong game thật (docs/QUANG-HOC-MANIFEST.md §7)
//  Mọi ảnh nghiệm thu chụp bằng CAMERA CỦA GAME hoặc setDebugCam đứng ngoài địa hình, đọc danh sách lỗi trước khi tin ảnh.
// ============================================================================
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

export const BASE = process.env.QH_URL || 'http://127.0.0.1:5196/game.html';

// Điểm nhìn chuẩn: (x, z[, y]) mét thế giới; cam: yaw/pitch/dist của camera game, hoặc eye/look tuyệt đối (y tính từ nền tại x,z khi rel=true)
export const VIEWS = {
  sonmon: { x: 0, z: 34, cam: { yaw: 0, pitch: 0.32, dist: 15 } },
  sonmon_cao: { x: 0, z: 40, eye: [58, 34, 96], look: [0, 6, -14] },
  pho: { x: 300, z: 2060, cam: { yaw: 1.2, pitch: 0.26, dist: 13 } },
  pho_doc: { x: 300, z: 2060, cam: { yaw: -1.57, pitch: 0.16, dist: 9 } },
  thanh_cao: { x: 300, z: 2060, eye: [470, 95, 2230], look: [180, 0, 1960] },
  hauson: { x: -52, z: -156, cam: { yaw: 0.9, pitch: 0.24, dist: 13 } },
  hosen: { x: 77, z: 123, cam: { yaw: 0.8, pitch: 0.3, dist: 14 } },
  // tầm mắt người chơi ở từng loại cảnh (yaw 0 = nhìn về −z)
  dailo: { x: 5, z: 560, cam: { yaw: 0, pitch: 0.13, dist: 9 } },
  phothay: { x: 70, z: 290, cam: { yaw: 1.57, pitch: 0.14, dist: 8 } },
  cho: { x: 60, z: 640, cam: { yaw: 0.9, pitch: 0.18, dist: 9 } },
  bosong: { x: 40, z: 1292, cam: { yaw: 2.7, pitch: 0.14, dist: 9 } },
  cau: { x: 6, z: 1330, cam: { yaw: -1.2, pitch: 0.16, dist: 9 } },
  ho: { x: 930, z: 728, cam: { yaw: -1.57, pitch: 0.14, dist: 9 } },
  rung: { x: -2600, z: 900, cam: { yaw: 0.6, pitch: 0.12, dist: 9 } },
  nui: { x: -2086, z: -2010, cam: { yaw: 0.3, pitch: 0.16, dist: 11 } },
  thienban: { x: 0, z: 205, y: 460, cam: { yaw: 0, pitch: 0.16, dist: 12 } },
  cuutrong: { x: 5526, z: 2055, y: 0, cam: { yaw: 0, pitch: 0.16, dist: 14 } },
  vuon: { x: 82, z: 118, cam: { yaw: -0.9, pitch: 0.34, dist: 7 } },
  chinhdien: { x: 4591, z: 9, cam: { yaw: 0, pitch: 0.16, dist: 8 } },
  vanmenh: { x: 4991, z: 26, cam: { yaw: 0, pitch: 0.14, dist: 7 } },
  vanxuong: { x: 4691, z: 6, cam: { yaw: 0.3, pitch: 0.16, dist: 7 } },
  tiem: { x: 4346, z: -226.5, cam: { yaw: 0, pitch: 0.16, dist: 6 } },
  tiem2: { x: 4526, z: -225.5, cam: { yaw: 0.4, pitch: 0.16, dist: 6 } },
  tiem3: { x: 4496, z: -226, cam: { yaw: -0.4, pitch: 0.16, dist: 6 } },
  nharieng: { x: 5306, z: -3768.6, cam: { yaw: 0.2, pitch: 0.16, dist: 4 } },
  nhatuhop: { x: 5366, z: -3768.6, cam: { yaw: 0.2, pitch: 0.16, dist: 4 } },
  mieu: { x: 6026, z: -3793, cam: { yaw: 0, pitch: 0.16, dist: 7 } },
  mieu2: { x: 6506, z: -3793, cam: { yaw: 0, pitch: 0.16, dist: 7 } },
  mieu3: { x: 6536, z: -3793, cam: { yaw: 0.3, pitch: 0.16, dist: 7 } },
  // ngự kiếm: fly = cao độ giữ nguyên trong lúc chụp
  bay: { x: 5, z: 560, fly: 110, cam: { yaw: 0, pitch: 0.24, dist: 14 } },
  bay_cao: { x: -300, z: 1500, fly: 260, cam: { yaw: 0.35, pitch: 0.30, dist: 14 } },
  bay_thap: { x: 300, z: 700, fly: 42, cam: { yaw: 0.8, pitch: 0.20, dist: 12 } },
  bay_ho: { x: 700, z: 980, fly: 80, cam: { yaw: -0.75, pitch: 0.20, dist: 14 } },
  // khu biệt thự, biệt phủ nhìn ngoài tầm dựng chi tiết (biệt thự 110 m, phủ 240 m)
  bt_hai: { x: -640, z: 1800, eye: [-600, 34, 1770], look: [-790, 4, 2020] },
  bt_luc: { x: -1240, z: -1290, eye: [-1200, 46, -1230], look: [-1460, 0, -1330] },
  bt_tung: { x: 960, z: -1300, eye: [1010, 40, -1260], look: [800, 0, -1520] },
  phu_nam: { x: 0, z: 1640, eye: [0, 60, 1640], look: [0, 6, 1942] },
  phu_dong: { x: 1640, z: 0, eye: [1640, 60, 0], look: [1942, 6, 0] },
  toancanh: { x: 0, z: 1180, eye: [160, 120, 1500], look: [0, 30, 0] },
  nguoi: { x: 24, z: 52, cam: { yaw: 0.6, pitch: 0.08, dist: 3.2 } },
};

export async function launch({ uncapped = false, w = 1600, h = 900, mobile = false } = {}) {
  const args = ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu-rasterization', '--enable-webgl-developer-extensions'];
  if (uncapped) args.push('--disable-frame-rate-limit', '--disable-gpu-vsync');
  const browser = await chromium.launch({ headless: true, args });
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: mobile, isMobile: mobile });
  return { browser, ctx };
}

/** Vào game bằng giao diện thật; trả { page, errs }. q: chuỗi truy vấn (vd 'qh=off'); quality: low|mid|high */
export async function enter(ctx, { q = '', quality = 'high', hour = 10 } = {}) {
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push('pageerror: ' + (e.stack || e.message).slice(0, 500)));
  page.on('console', (m) => { const t = m.text(); if (m.type() === 'error' && !/auth|\/ws|WebSocket|500|502|504|Failed to load resource/i.test(t)) errs.push('console: ' + t.slice(0, 900)); if (/THREE\.WebGLProgram|shader error|context (lost|restored)|GPU stall|lost context/i.test(t) && m.type() !== 'error') errs.push('gl: ' + t.slice(0, 900)); if (m.type() === 'warning' && /\[(landmarks|city|dress|quanghoc)|lỗi|TypeError|ReferenceError|is not/i.test(t)) errs.push('warn: ' + t.slice(0, 700)); }); // [landmarks]: cả một vùng (nhà phố, tường thành) dựng hỏng chỉ để lại cảnh báo
  page.on('requestfailed', (r) => { if (!/\/ws|api\//.test(r.url())) errs.push('mạng: ' + r.url().slice(-120) + ' ' + (r.failure()?.errorText || '')); }); page.on('response', (r) => { if (r.status() >= 400 && !/api\/|auth/.test(r.url())) errs.push(`http ${r.status()}: ` + r.url().slice(-140)); });
  await page.addInitScript((ql) => { try { if (ql) localStorage.setItem('huyenquan:quality', ql); localStorage.setItem('huyenquan:tut', 'done'); } catch (e) { /* */ } }, quality);
  const t0 = Date.now();
  await page.goto(BASE + (q ? '?' + q : ''), { waitUntil: 'domcontentloaded', timeout: 120000 });
  await page.waitForSelector('#hq-gate button', { timeout: 60000 });
  if (await page.$('#hq-gate input[name=date]')) {
    const vis = await page.$eval('#hq-gate input[name=date]', (e) => e.offsetParent !== null).catch(() => false);
    if (vis) { await page.fill('#hq-gate input[name=date]', '1994-05-12'); await page.click('#hq-gate button[type=submit]'); }
  }
  const go = page.locator('#hq-gate button', { hasText: /Mặc phẩm phục|Bước qua cổng/ });
  await go.first().waitFor({ timeout: 30000 }); await go.first().click();
  // renderer chỉ có sau khi 3D dựng xong; #hq-loading ẩn sẵn trước cú bấm nên phải chờ CẢ HAI
  const hong = (async () => { for (;;) { await new Promise((r) => setTimeout(r, 500)); if (errs.some((e) => /3D không khởi tạo được/.test(e))) throw new Error('3D không khởi tạo được'); if (page.isClosed() || errs.xong) return; } })(); hong.catch(() => {}); // hỏng thì dừng ngay, không chờ hết giờ
  await Promise.race([page.waitForFunction(() => window.__hq?.renderer?.mode === '3d' && document.getElementById('hq-loading')?.hidden, null, { timeout: 180000, polling: 250 }), hong.then(() => new Promise(() => {}))]).catch(async (e) => { console.log('không vào được cảnh; lỗi trang:', errs.slice(0, 6)); await page.screenshot({ path: 'output/enter-fail.png' }); throw e; });
  errs.xong = true; const enterMs = Date.now() - t0;
  await page.evaluate((h) => { window.__hq?.renderer?.setDebugHour?.(h); }, hour);
  await page.addStyleTag({ content: '.hq-tut,.hq-digest,.hq-toast,.hq-label,.hq-bubble,.hq-hud,.hq-minimap-wrap,.hq-saga-track,.hq-panel,.hq-travel,.hq-near,.hq-joy,.hq-lowq{visibility:hidden!important}' });
  await hideHud(page);
  return { page, errs, enterMs };
}
export const hideHud = (page) => page.evaluate(() => {
  const cv = document.querySelector('canvas#hq-canvas') || document.querySelector('.hq-stage canvas') || document.querySelector('canvas');
  let keep = cv; const set = new Set(); while (keep) { set.add(keep); keep = keep.parentElement; }
  const root = cv.closest('.hq-root') || document.body;
  root.querySelectorAll('*').forEach((e) => { if (!set.has(e) && !e.contains(cv)) e.style.setProperty('visibility', 'hidden', 'important'); });
});
/** Tới điểm nhìn: dịch chuyển (nếu xa) rồi đặt camera; settle: ms chờ dựng vùng */
export async function goto(page, v, { settle = 9000, hour = null } = {}) {
  await page.evaluate(([x, z, y]) => { const p = window.__hq; const w = p.__at; if (!w || Math.hypot(w[0] - x, w[1] - z) > 4) { p.api.travel(x, z, 'Quang Học', y != null ? { targetY: y } : {}); p.__at = [x, z]; p.__moved = true; } else p.__moved = false; }, [v.x, v.z, v.y ?? null]);
  await page.evaluate((h) => { clearInterval(window.__qhBay); const p = window.__hq.player; if (h == null) { if (window.__qhBay) { p.flying = false; p.alt = 0; if (p.phys) p.phys.y3 = null; } window.__qhBay = 0; return; } const f = () => { const P = p.phys || (p.phys = {}); p.flying = true; P.y3 = h; p.alt = h; P.vy = 0; }; f(); window.__qhBay = setInterval(f, 40); }, v.fly ?? null);
  const moved = await page.evaluate(() => window.__hq.__moved);
  if (hour != null) await page.evaluate((h) => window.__hq.renderer.setDebugHour(h), hour);
  await page.waitForTimeout(moved ? settle : 300);
  await setCam(page, v);
  await hideHud(page);
  await page.waitForTimeout(moved ? 1200 : 700);
}
export const setCam = (page, v) => page.evaluate((v) => {
  const R = window.__hq.renderer;
  // camera soi đặt SAU bước cắt nhà theo hướng nhìn → quay luôn camera người chơi cùng hướng, nếu không nhà ngoài nón nhìn cũ sẽ mất khỏi ảnh
  if (v.eye) { R.setDebugCam({ pos: v.eye, look: v.look }); R.cam.yaw = R.cam.yawGoal = Math.atan2(v.eye[0] - v.look[0], v.eye[2] - v.look[2]); R.cam.dist = 6; }
  else { R.setDebugCam(null); const c = v.cam || {}; if (c.yaw != null) c.yaw, R.cam.yaw = R.cam.yawGoal = c.yaw; if (c.pitch != null) R.cam.pitch = c.pitch; if (c.dist != null) R.cam.dist = c.dist; }
}, v);
export const setHour = (page, h) => page.evaluate((h) => window.__hq.renderer.setDebugHour(h), h);
export const shoot = async (page, path) => { mkdirSync(path.replace(/[^/]+$/, ''), { recursive: true }); await page.screenshot({ path, type: 'jpeg', quality: 90 }); };

/** Đo khung: thời gian thật giữa hai khung + ms GPU (EXT_disjoint_timer_query_webgl2) trong `ms` mili giây */
export const measure = (page, ms = 5000) => page.evaluate((ms) => new Promise((res) => {
  const R = window.__hq.renderer, r = R.webgl, gl = r.getContext(), ext = gl.getExtension('EXT_disjoint_timer_query_webgl2');
  const ts = [], gpu = [], pend = []; let cur = null, last = performance.now(); const t0 = last;
  const tick = () => {
    const n = performance.now(); ts.push(n - last); last = n;
    if (ext) {
      if (cur) { gl.endQuery(ext.TIME_ELAPSED_EXT); pend.push(cur); cur = null; }
      while (pend.length && gl.getQueryParameter(pend[0], gl.QUERY_RESULT_AVAILABLE)) { const q = pend.shift(); if (!gl.getParameter(ext.GPU_DISJOINT_EXT)) gpu.push(gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6); gl.deleteQuery(q); }
      if (n - t0 < ms && pend.length < 8) { cur = gl.createQuery(); gl.beginQuery(ext.TIME_ELAPSED_EXT, cur); }
    }
    if (n - t0 < ms + 400) requestAnimationFrame(tick); else { const s = (a) => a.slice().sort((x, y) => x - y), P = (a, k) => a.length ? +a[Math.min(a.length - 1, Math.floor(a.length * k))].toFixed(2) : null; const a = s(ts), g = s(gpu);
      res({ n: ts.length, fps: +(1000 / (ts.reduce((x, y) => x + y, 0) / ts.length)).toFixed(1), p50: P(a, 0.5), p95: P(a, 0.95), gpuN: g.length, gpu10: P(g, 0.1), gpu50: P(g, 0.5), gpu95: P(g, 0.95), ...(({ calls, tris }) => ({ calls, tris }))(R.frameStats?.() || {}), tex: r.info.memory.textures, geo: r.info.memory.geometries, progs: r.info.programs?.length }); }
  };
  requestAnimationFrame(tick);
}), ms);
/** Đo thẳng giá một khung: vẽ liền n khung rồi ép GPU trả kết quả. Trả [ms CPU gửi lệnh, ms trọn khung]. Dùng khi trang đã tạm dừng vòng lặp (ab).
 *  Đồng hồ GPU (measure) tính cả lúc GPU chờ CPU nên vô nghĩa khi nghẽn ở CPU (đo 23/12: tắt phần nào cũng ra 16,5 ms). */
export const veDo = (page, n = 5) => page.evaluate((n) => {
  const R = window.__hq.renderer, r = R.webgl, gl = r.getContext(), b = new Uint8Array(4), sy = () => { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, b); r.state.bindFramebuffer?.(gl.FRAMEBUFFER, null); }, ve = () => { if (R.composer) R.composer.render(); else if (R.qh) R.qh.veThang(); else r.render(R.scene, R.camera); };
  ve(); sy(); const t0 = performance.now(); for (let i = 0; i < n; i++) ve(); const t1 = performance.now(); sy(); return [(t1 - t0) / n, (performance.now() - t0) / n];
}, n);
