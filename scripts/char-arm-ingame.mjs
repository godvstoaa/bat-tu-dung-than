// ============================================================================
//  char-arm-ingame.mjs — G4 (bổ sung): ảnh NPC THẬT đúng rig ĐANG SỐNG trong game (đi / vẫy / cận cảnh) + đo độ dài xương tay ngay trong engine.
//  CHỈ ĐỌC model. Server: server kiểm riêng (scripts/char-preview-vite.config.mjs). Bản ứng viên chỉ được phục khi request kèm header.
//
//    node scripts/char-arm-ingame.mjs --port 5330 --rig npc_nu --out <thư mục> --tag after --header candidate [--k 1,5716]
//
//  Chọn NPC theo RIG (n.look === rig, không ngồi, ngoài trời), KHÔNG theo vị trí: window.__hq.renderer.citizens.list (mục n.ch = nhân vật sống,
//  n.moving = đang đi). Đưa người chơi tới gần cho NPC xuất hiện, rồi: đo xương (vai→khuỷu, khuỷu→cổ tay theo thế giới) · 8 khung khi NPC đi ·
//  gọi ch.play('wave') (API công khai của nhân vật) rồi chụp 5 khung · cận cảnh thân trên. Đọc danh sách lỗi trang TRƯỚC khi tin ảnh.
// ============================================================================
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const flag = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const PORT = +flag('--port', 5330), RIG = flag('--rig', 'npc_nu'), OUT = path.resolve(ROOT, flag('--out', '')), TAG = flag('--tag', 'after');
const HEADER = flag('--header', ''), KLAB = flag('--k', ''), NWALK = +flag('--walk-frames', '8'), VER = flag('--ver', 'v1');
if (!flag('--out')) { console.error('thiếu --out'); process.exit(2); }
fs.mkdirSync(OUT, { recursive: true });
const CLIP = { x: 140, y: 44, width: 1000, height: 610 };          // cắt bớt HUD hai bên
const report = { port: PORT, rig: RIG, tag: TAG, header: HEADER, started: new Date().toISOString(), shots: [], steps: [], failed: [], errors: [] };
const step = (s) => { report.steps.push(s); console.log('… ' + s); };
const browser = await chromium.launch({ headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] });
const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, extraHTTPHeaders: HEADER ? { 'x-char-preview': HEADER } : {} });
const page = await context.newPage();
const errs = [];
page.on('pageerror', (e) => errs.push('pageerror: ' + String(e.message).slice(0, 300)));
page.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text().slice(0, 300)); });
page.on('requestfailed', (r) => errs.push('requestfailed: ' + r.url().slice(0, 160) + ' ' + (r.failure()?.errorText || '')));
const isDark = async (buf) => { const st = await sharp(buf).stats(); return st.channels.slice(0, 3).reduce((a, c) => a + c.mean, 0) / 3 < 6; };
const snap = async () => { let buf; for (let i = 0; i < 5; i++) { buf = await page.screenshot({ type: 'jpeg', quality: 92, clip: CLIP }); if (!(await isDark(buf))) break; await page.waitForTimeout(350); } return buf; };
const shot = async (name) => { const f = path.join(OUT, `${TAG}_${name}-${VER}.jpg`); fs.writeFileSync(f, await snap()); report.shots.push(path.basename(f)); return f; };

try {
  await page.goto(`http://127.0.0.1:${PORT}/game.html`, { waitUntil: 'commit', timeout: 120000 });
  await page.waitForSelector('#hq-gate button', { timeout: 180000 });
  if (await page.$('#hq-gate input[name=date]')) {
    const vis = await page.$eval('#hq-gate input[name=date]', (e) => e.offsetParent !== null).catch(() => false);
    if (vis) { await page.fill('#hq-gate input[name=date]', '1994-05-12'); await page.click('#hq-gate button[type=submit]'); }
  }
  const go = page.locator('#hq-gate button', { hasText: /Mặc phẩm phục|Bước qua cổng/ });
  await go.first().waitFor({ timeout: 30000 });
  await go.first().click();
  await page.waitForFunction(() => !!window.__hq?.renderer && document.getElementById('hq-loading')?.hidden === true, null, { timeout: 240000 });
  report.loadedMs = Date.now() - Date.parse(report.started);
  await page.waitForTimeout(2500);
  await page.evaluate(() => document.querySelectorAll('.hq-tut, .hq-digest, .hq-toast').forEach((e) => e.remove()));

  // ---- chọn NPC theo RIG (không theo vị trí), đưa người chơi tới gần
  report.pick = await page.evaluate(async (rig) => {
    const hq = window.__hq, R = hq.renderer, C = R.citizens;
    if (!C || !C.list) return { error: 'window.__hq.renderer.citizens.list không có' };
    let TR = null; try { TR = await import('/src/game/terrain.js'); } catch { TR = null; }
    const all = C.list.filter((n) => n.look === rig), cands = all.filter((n) => n.pose !== 'sit' && !n.indoor).sort((a, b) => String(a.id).localeCompare(String(b.id)));
    const walkers = cands.filter((n) => Array.isArray(n.path) && n.path.length >= 2);          // người ĐI lại trên phố (có lối đi) — ưu tiên để chụp được «đi»
    const n = walkers[0] || cands[0];
    if (!n) return { error: `không có NPC ngoài trời nào dùng rig ${rig}`, total: C.list.length, same: all.length };
    const gy = (x, z) => (TR && R.groundY ? R.groundY(x, z, TR.heightAt(x, z) + 1) : TR ? TR.heightAt(x, z) : 0);
    window.__armNpc = { id: n.id };
    hq.api.travel(n.x + 2.4, n.z + 1.6, 'đo ảnh NPC kéo dài tay');
    return { id: n.id, name: n.name, role: n.role, look: n.look, sameRig: all.length, outdoorStanding: cands.length, walkers: walkers.length, isWalker: walkers.includes(n), list: C.list.length, x: +n.x.toFixed(1), z: +n.z.toFixed(1), near: n.near, gy: +gy(n.x, n.z).toFixed(2) };
  }, RIG);
  step('chọn NPC: ' + JSON.stringify(report.pick));
  if (report.pick.error) throw new Error(report.pick.error);
  await page.waitForTimeout(7000);
  // đợi NPC xuất hiện + lưới gần sẵn
  await page.waitForFunction(() => { const C = window.__hq.renderer.citizens, n = C?.list?.find((q) => q.id === window.__armNpc.id); return !!(n && n.ch && n.ch.lodState().nearState === 'ready'); }, null, { timeout: 120000 }).catch(() => {});
  globalThis.__charLodOff = true;
  await page.evaluate(() => { globalThis.__charLod = false; });     // ép bậc gần ở mọi khoảng cách (đo so sánh)

  // ---- đo xương ngay trong engine
  report.bones = await page.evaluate(async () => {
    const hq = window.__hq, R = hq.renderer, C = R.citizens, n = C.list.find((q) => q.id === window.__armNpc.id);
    if (!n || !n.ch) return { error: 'NPC không xuất hiện' };
    const ch = n.ch; ch.obj.updateMatrixWorld(true);
    let T3 = null; try { const res = performance.getEntriesByType('resource').map((e) => e.name); T3 = await import(res.find((u) => /\/deps\/three\.js/.test(u)) || 'three'); } catch { T3 = null; }
    const wp = (b) => { const o = ch.bone(b); if (!o) return null; const p = o.getWorldPosition(new o.position.constructor()); return [p.x, p.y, p.z]; };
    const d = (a, b) => (a && b ? +Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]).toFixed(4) : null);
    const L = { s: wp('LeftArm'), e: wp('LeftForeArm'), w: wp('LeftHand') }, Rr = { s: wp('RightArm'), e: wp('RightForeArm'), w: wp('RightHand') };
    const info = []; ch.obj.traverse((m) => { if (m.isSkinnedMesh && m.visible) info.push({ tris: m.geometry.index ? m.geometry.index.count / 3 : 0, verts: m.geometry.attributes.position.count, morphs: m.morphTargetDictionary ? Object.keys(m.morphTargetDictionary).length : 0 }); });
    return { id: n.id, name: n.name, look: n.look, active: n.active, moving: !!n.moving, clip: ch.clipNow(), lod: ch.lodState(), meshes: info, objScaleY: +ch.obj.scale.y.toFixed(4),
      left: { upper: d(L.s, L.e), fore: d(L.e, L.w) }, right: { upper: d(Rr.s, Rr.e), fore: d(Rr.s && Rr.e, Rr.w) }, shoulder: d(L.s, Rr.s), head: wp('Head'), hips: wp('Hips'),
      wrist: { L: L.w, R: Rr.w }, pos: ch.obj.position.toArray().map((x) => +x.toFixed(2)) };
  });
  step('xương trong engine: ' + JSON.stringify(report.bones));
  await page.evaluate(() => { const R = window.__hq.renderer; R.camera.fov = 34; R.camera.updateProjectionMatrix(); });
  const camFollow = (dist, lift, fv, lookH = 0.86) => page.evaluate(([dist, lift, fv, lookH]) => {
    const R = window.__hq.renderer, C = R.citizens, n = C.list.find((q) => q.id === window.__armNpc.id), ch = n && n.ch; if (!ch) return null;
    ch.obj.updateMatrixWorld(true);
    const p = ch.obj.position, ry = ch.obj.rotation.y, f = [Math.sin(ry), 0, Math.cos(ry)], r = [Math.cos(ry), 0, -Math.sin(ry)];   // hướng ngực +z cục bộ, phải +x cục bộ
    R.camera.fov = fv; R.camera.updateProjectionMatrix();
    const k = 0.62;   // 3-4 phía trước-phải
    R.setDebugCam({ pos: [p.x + (f[0] + r[0] * k) * dist, p.y + lookH + lift, p.z + (f[2] + r[2] * k) * dist], look: [p.x, p.y + lookH, p.z] });
    return { x: +p.x.toFixed(2), z: +p.z.toFixed(2), clip: ch.clipNow(), moving: !!n.moving };
  }, [dist, lift, fv, lookH]);
  // ---- khung khi NPC đi (theo sát, camera đặt theo chính NPC)
  report.walk = [];
  for (let i = 0; i < NWALK; i++) {
    const st = await camFollow(2.5, 0.42, 34, 0.84);
    await page.waitForTimeout(330);
    const f = await shot(`walk${i + 1}`);
    report.walk.push({ file: path.basename(f), ...st });
  }
  step('đi: ' + report.walk.map((w) => `${w.moving ? 'đi' : 'đứng'}/${w.clip}`).join(' · '));
  // ---- vẫy: gọi API công khai play('wave') của chính nhân vật NPC
  await page.evaluate(() => { const C = window.__hq.renderer.citizens, n = C.list.find((q) => q.id === window.__armNpc.id); if (n && n.ch) { n.ch.setBase && n.ch.setBase('idle'); n.ch.play('wave'); } });
  report.wave = [];
  for (let i = 0; i < 6; i++) {
    const st = await camFollow(2.3, 0.55, 32, 0.98);
    await page.waitForTimeout(300);
    const f = await shot(`wave${i + 1}`);
    report.wave.push({ file: path.basename(f), ...st });
  }
  step('vẫy: ' + report.wave.map((w) => w.clip).join(' · '));
  // ---- cận cảnh thân trên + 2 tay (camera trước, 1,5 m, fov 30)
  report.close = [];
  for (const [name, dist, lift, fv, lookH] of [['close', 1.5, 0.22, 30, 1.06], ['closeL', 1.5, 0.16, 28, 0.98], ['closeR', 1.5, 0.16, 28, 0.98]]) {
    if (name !== 'close') await page.evaluate((side) => { const R = window.__hq.renderer, C = R.citizens, n = C.list.find((q) => q.id === window.__armNpc.id), ch = n.ch; ch.obj.updateMatrixWorld(true); const b = ch.bone(side + 'Hand'), e = ch.bone(side + 'ForeArm'); const p = ch.obj.position; const bw = b.getWorldPosition(new b.position.constructor()), ew = e.getWorldPosition(new b.position.constructor()); const c = [(bw.x + ew.x) / 2, (bw.y + ew.y) / 2, (bw.z + ew.z) / 2]; const ry = ch.obj.rotation.y, f = [Math.sin(ry), 0, Math.cos(ry)], sgn = side === 'Left' ? 1 : -1, r = [Math.cos(ry) * sgn, 0, -Math.sin(ry) * sgn]; R.camera.fov = 28; R.camera.updateProjectionMatrix(); R.setDebugCam({ pos: [c[0] + (f[0] + r[0] * 0.55) * 0.95, c[1] + 0.12, c[2] + (f[2] + r[2] * 0.55) * 0.95], look: c }); }, name === 'closeL' ? 'Left' : 'Right');
    else { await camFollow(1.5, 0.22, 30, 1.06); await page.evaluate(() => { const R = window.__hq.renderer; R.camera.fov = 30; R.camera.updateProjectionMatrix(); }); }
    await page.waitForTimeout(420);
    const f = await shot(name);
    report.close.push({ file: path.basename(f) });
  }
  await page.evaluate(() => { const R = window.__hq.renderer; R.setDebugCam(null); globalThis.__charLod = true; });
} catch (e) {
  report.failed.push('fatal: ' + String(e?.message || e).slice(0, 400));
  console.log('LỖI ngắt: ' + String(e?.message || e).slice(0, 300));
  try { await shot('fatal'); } catch {}
}
try { report.modelFiles = await page.evaluate(() => performance.getEntriesByType('resource').filter((e) => /\.glb/.test(e.name)).map((e) => ({ file: e.name.replace(/^.*\/models\//, '').replace(/[?#].*$/, ''), bytes: e.encodedBodySize || e.transferSize || 0 }))); } catch {}
const NOISE = /favicon|net::ERR_|WebSocket|ws:\/\/|status of 5\d\d|Failed to load resource|ERR_BLOCKED_BY_CLIENT/;
report.errors = errs.filter((e) => !NOISE.test(e));
report.errorCount = report.errors.length; report.errorCountAll = errs.length;
await browser.close();
report.done = new Date().toISOString();
const RF = path.join(OUT, `${TAG}_report-${VER}.json`);
fs.writeFileSync(RF, JSON.stringify(report, null, 1));
console.log(JSON.stringify({ tag: TAG, header: HEADER, pick: report.pick, bones: report.bones && { left: report.bones.left, right: report.bones.right, shoulder: report.bones.shoulder, meshes: report.bones.meshes, clip: report.bones.clip, moving: report.bones.moving }, shots: report.shots.length, failed: report.failed, errors: report.errorCount, errorsAll: report.errorCountAll, errSample: report.errors.slice(0, 6), models: report.modelFiles }, null, 1));
process.exit(report.failed.length || report.errorCount ? 1 : 0);
