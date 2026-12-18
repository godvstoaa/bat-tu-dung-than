// ============================================================================
//  outfit-probe.mjs — ĐO + CHỤP trang phục NGƯỜI CHƠI bằng đúng đối tượng nhân vật của người chơi (26/11/2026).
//  CHỈ ĐỌC game: không mua, không lưu, không gửi mạng (chặn /ws, /api, LLM); mọi thay đổi chỉ trong bộ nhớ trang.
//
//  Vì sao có file này: các script chụp hôm 25/11 tìm «hero» = nhân vật có xương Head gần vị trí người chơi theo (x,z)
//  → khoá nhầm ông chủ quầy đứng ở điểm xuất phát; mọi ảnh ghi nhãn hero_f đều là ảnh NPC đó. Bản này lấy
//  `playerCharacter()` của src/game/facegen/apply-face.js (nhân vật do createCharacter(..., { player: true }) đăng ký).
//
//  In ra: mỗi món × rig → khoảng cách (cm) từ ĐÁY món tới ĐỈNH TÓC (đỉnh lưới nhân vật quanh trục xương Head):
//    > +2 cm = món nổi lơ lửng · −2…+2 cm = tựa vào tóc · < −2 cm = ôm/che xuống dưới đỉnh tóc.
//    Cùng lúc in: điểm gắn cách xương Head bao nhiêu cm, và đáy từng bộ phận của món (theo loại hình học).
//  Chạy:   node scripts/outfit-probe.mjs            (cần server dev: HQ_URL, mặc định http://127.0.0.1:5305/game.html)
//    HQ_TAG=before|after  HQ_WHAT=head,hand,robe  HQ_RIGS=hero_m,hero_f  HQ_OUT=<thư mục ảnh>  (mặc định …/audit/outfits/shots-fix)
// ============================================================================
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const sharp = require('sharp');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const URL_ = process.env.HQ_URL || 'http://127.0.0.1:5305/game.html';
const TAG = process.env.HQ_TAG || 'after';
const WHAT = (process.env.HQ_WHAT || 'head,hand,robe').split(',').filter(Boolean);
const RIGS = (process.env.HQ_RIGS || 'hero_m,hero_f').split(',').filter(Boolean);
const OUT = path.resolve(ROOT, process.env.HQ_OUT || 'output/flora-char-2026-11-25/audit/outfits/shots-fix', TAG);
const VIEW = { width: 1280, height: 720 };

const HEADS = ['default', 'tram_go', 'dao_quan', 'quan_la', 'kim_quan', 'dau_lap', 'tram_ngoc', 'quan_sen', 'khan_tran', 'non_la', 'ngoc_quan'];
const HANDS = ['quat_giay', 'phat_tran', 'den_long_tay', 'la_ban_tay', 'quat_long', 'trang_hat'];
const ROBES = ['y_menh', 'y_bach', 'y_tu', 'y_moc', 'y_hoa', 'y_tho', 'y_kim', 'y_thuy', 'y_tien_thanh', 'y_tien_lam', 'y_tu_tien'];

async function passGate(page) {
  await page.waitForSelector('#hq-gate button', { timeout: 180000 });
  if (await page.$('#hq-gate input[name=date]')) {
    const vis = await page.$eval('#hq-gate input[name=date]', (e) => e.offsetParent !== null).catch(() => false);
    if (vis) { await page.fill('#hq-gate input[name=date]', '1994-05-12'); await page.click('#hq-gate button[type=submit]'); }
  }
  const go = page.locator('#hq-gate button', { hasText: /Mặc phẩm phục|Bước qua cổng/ });
  await go.first().waitFor({ timeout: 60000 }); await go.first().click();
  await page.waitForFunction(() => document.getElementById('hq-loading')?.hidden === true, null, { timeout: 240000 });
  await page.waitForFunction(() => !!window.__hq?.renderer, null, { timeout: 60000 });
}

/** trợ giúp chạy TRONG TRANG: camera bám xương (đặt ngay trước khi vẽ) + số đo hình học */
async function install() {
  const W = await import('/src/game/world.js');
  const CHM = await import('/src/game/facegen/apply-face.js');
  const H = window.__hq, R = H.renderer, cam = R.camera;
  const V = cam.position.constructor, DEG = Math.PI / 180;
  const A = (window.__outfitProbe = { spec: null, root: null });
  A.hero = () => { const c = CHM.playerCharacter(); return c && c.obj && c.obj.parent ? c.obj : null; };
  // khung full 1280×720 + ẩn HUD (visibility:hidden — canvas vẫn vẽ)
  const st = document.createElement('style');
  st.textContent = '.hq-stage, #hq-game, .hq-root, #hq-host { height: 100vh !important; max-height: 100vh !important; min-height: 100vh !important; } #hq-canvas { position: fixed !important; inset: 0 !important; width: 100vw !important; height: 100vh !important; }';
  document.head.appendChild(st);
  window.dispatchEvent(new Event('resize'));
  const hide = (e) => { e.style.setProperty('visibility', 'hidden', 'important'); };
  const cv = document.querySelector('#hq-canvas') || document.querySelector('canvas');
  for (const c of document.body.children) { if (c === cv || c.contains(cv) || c.tagName === 'SCRIPT' || c.tagName === 'STYLE') continue; hide(c); }
  const bones = new WeakMap();
  A.bones = (root) => { let b = bones.get(root); if (!b) { b = {}; root.traverse((c) => { if (c.isBone && !(c.name in b)) b[c.name] = c; }); bones.set(root, b); } return b; };
  const wp = new V();
  const wpos = (root, name) => { const b = A.bones(root)[name]; return b ? b.getWorldPosition(wp).clone() : null; };
  A.frame = (n = 1) => new Promise((res) => { let k = 0; const f = () => (++k >= n ? res(k) : requestAnimationFrame(f)); requestAnimationFrame(f); });
  function compute(sp) {
    const root = A.root; if (!root) return null;
    let x, y, z; const h = root.rotation.y;
    if (sp.kind === 'head') { const p = wpos(root, 'Head'); x = p.x; y = p.y + 0.10; z = p.z; }
    else if (sp.kind === 'hand') { const p = wpos(root, 'RightHand'); x = p.x; y = p.y + 0.10; z = p.z; }
    else if (sp.kind === 'back') { const p = wpos(root, 'Spine02'); x = p.x; y = p.y + 0.16; z = p.z; }
    else { const hp = wpos(root, 'Hips') || root.position.clone(); const hd = wpos(root, 'Head'); x = root.position.x; y = hd ? (hp.y + hd.y) / 2 : root.position.y + 0.9; z = root.position.z; }
    const th = sp.theta * DEG, D = sp.dist, pi = sp.pitch * DEG;
    const fx = Math.sin(h), fz = Math.cos(h), rx = Math.cos(h), rz = -Math.sin(h);
    const dx = fx * Math.cos(th) + rx * Math.sin(th), dz = fz * Math.cos(th) + rz * Math.sin(th);
    return { pos: [x + dx * D * Math.cos(pi), y + D * Math.sin(pi), z + dz * D * Math.cos(pi)], look: [x, y, z] };
  }
  const orig = cam.updateMatrixWorld;
  cam.updateMatrixWorld = function (force) {
    if (A.spec) { const c = compute(A.spec); if (c) { cam.position.set(c.pos[0], c.pos[1], c.pos[2]); cam.updateMatrix(); cam.matrixWorld.copy(cam.matrix); cam.lookAt(c.look[0], c.look[1], c.look[2]); cam.updateMatrix(); cam.matrixWorld.copy(cam.matrix); } }
    return orig.call(this, force);
  };
  A.set = (sp) => { A.root = A.hero(); A.spec = sp; if (!sp) { R.setDebugCam(null); return; } const c = compute(sp); if (c) R.setDebugCam({ pos: c.pos, look: c.look }); };
  A.playerWorld = () => { const p = W.tileToWorld(H.player.x, H.player.y); return { x: p.x, z: p.z }; };
  /** đỉnh tóc + hộp của từng bộ phận món head */
  A.measureHead = () => {
    const root = A.hero(); if (!root) return null;
    const b = A.bones(root); const hb = b.Head; if (!hb) return null;
    hb.getWorldPosition(wp); const head = wp.toArray();
    let top = -1e9, n = 0; const v = new V();
    root.traverse((m) => {
      if (!m.isSkinnedMesh || !m.visible) return;
      const pos = m.geometry.attributes.position, step = Math.max(1, Math.floor(pos.count / 3000));
      for (let i = 0; i < pos.count; i += step) { m.getVertexPosition(i, v); v.applyMatrix4(m.matrixWorld); if (Math.abs(v.x - head[0]) < 0.16 && Math.abs(v.z - head[2]) < 0.16 && v.y > head[1] + 0.02 && v.y < head[1] + 0.5 && v.y > top) { top = v.y; } n++; }
    });
    const g = R.scene.children.find((o) => o.name === 'outfit'); const hp = g && g.children[0];
    const r3 = (x) => +x.toFixed(4);
    const out = { head: head.map(r3), hairTop: r3(top), parts: [] };
    if (hp) {
      hp.updateMatrixWorld(true);
      const o = hp.getWorldPosition(new V()); out.anchor = o.toArray().map(r3);
      let mnY = 1e9, mxY = -1e9;
      hp.traverse((m) => {
        if (!m.isMesh) return;
        m.updateMatrixWorld(true);
        const pos = m.geometry.attributes.position; let a = 1e9, bmax = -1e9; const step = Math.max(1, Math.floor(pos.count / 400));
        for (let i = 0; i < pos.count; i += step) { v.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld); if (v.y < a) a = v.y; if (v.y > bmax) bmax = v.y; }
        mnY = Math.min(mnY, a); mxY = Math.max(mxY, bmax);
        out.parts.push({ geo: m.geometry.type, minY: r3(a), maxY: r3(bmax) });
      });
      out.minY = r3(mnY); out.maxY = r3(mxY);
    }
    return out;
  };
  /** hộp bao thế giới của phần「slot」đang gắn (tay / lưng) */
  A.measureSlot = (slot, idx) => {
    if (!A.root) A.root = A.hero();
    const g = R.scene.children.find((o) => o.name === 'outfit'); const part = g && g.children[idx]; if (!part) return null;
    part.updateMatrixWorld(true); const v = new V(); const o = part.getWorldPosition(new V());
    let mnX = 1e9, mxX = -1e9, mnY = 1e9, mxY = -1e9, mnZ = 1e9, mxZ = -1e9; const geos = [];
    part.traverse((m) => { if (!m.isMesh) return; m.updateMatrixWorld(true); geos.push(m.geometry.type); const pos = m.geometry.attributes.position; const step = Math.max(1, Math.floor(pos.count / 200)); for (let i = 0; i < pos.count; i += step) { v.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld); mnX = Math.min(mnX, v.x); mxX = Math.max(mxX, v.x); mnY = Math.min(mnY, v.y); mxY = Math.max(mxY, v.y); mnZ = Math.min(mnZ, v.z); mxZ = Math.max(mxZ, v.z); } });
    const hq = new (cam.quaternion.constructor)().setFromAxisAngle(new V(0, 1, 0), -A.root.rotation.y);
    const rel = (p) => { const d = p.clone().sub(o).applyQuaternion(hq); return [+d.x.toFixed(3), +d.y.toFixed(3), +d.z.toFixed(3)]; };
    const lo = rel(new V(mnX, mnY, mnZ)), hi = rel(new V(mxX, mxY, mxZ));
    // độ lớn hộp theo trục quay đầu (không phụ thuộc góc quay)
    const size = [+(mxX - mnX).toFixed(3), +(mxY - mnY).toFixed(3), +(mxZ - mnZ).toFixed(3)];
    return { origin: o.toArray().map((x) => +x.toFixed(3)), size, fwdLo: lo[2], fwdHi: hi[2], down: lo[1], geos };
  };
  /** hình dáng đầu theo cao độ (so với xương Head, trong khung nhân vật, +z = trước mặt): để đặt vòng khăn trán */
  A.measureBand = () => {
    const root = A.hero(); if (!root) return null;
    const hb = A.bones(root).Head; hb.getWorldPosition(wp); const hl = root.worldToLocal(wp.clone());
    const rows = {}; const v = new V();
    root.traverse((m) => {
      if (!m.isSkinnedMesh || !m.visible) return;
      const pos = m.geometry.attributes.position, step = Math.max(1, Math.floor(pos.count / 2500));
      for (let i = 0; i < pos.count; i += step) { m.getVertexPosition(i, v); root.worldToLocal(v.applyMatrix4(m.matrixWorld)); const dy = v.y - hl.y; if (dy < 0.045 || dy > 0.135 || Math.abs(v.x - hl.x) > 0.2 || Math.abs(v.z - hl.z) > 0.2) continue; const k = (Math.round(dy * 100)).toString(); const r = (rows[k] ||= { fwd: -9, back: 9, halfW: 0 }); r.fwd = Math.max(r.fwd, v.z - hl.z); r.back = Math.min(r.back, v.z - hl.z); r.halfW = Math.max(r.halfW, Math.abs(v.x - hl.x)); }
    });
    const out = {}; for (const k of Object.keys(rows).sort((a, b) => a - b)) out[k] = { fwd: +rows[k].fwd.toFixed(3), back: +rows[k].back.toFixed(3), halfW: +rows[k].halfW.toFixed(3) };
    return out;
  };
  A.fanCanvas = () => {
    const g = R.scene.children.find((o) => o.name === 'outfit'); if (!g) return null;
    let data = null, info = null;
    g.traverse((m) => { const map = m.material && m.material.map; if (!data && map && map.image && map.image.tagName === 'CANVAS') { data = map.image.toDataURL('image/png'); const uv = m.geometry.attributes.uv; let u0 = 9, u1 = -9, v0 = 9, v1 = -9; for (let i = 0; i < uv.count; i++) { u0 = Math.min(u0, uv.getX(i)); u1 = Math.max(u1, uv.getX(i)); v0 = Math.min(v0, uv.getY(i)); v1 = Math.max(v1, uv.getY(i)); } info = { w: map.image.width, h: map.image.height, uv: [+u0.toFixed(3), +u1.toFixed(3), +v0.toFixed(3), +v1.toFixed(3)] }; } });
    return { data, info };
  };
  // «Thử 20 giây» của game chỉ giữ món 20 s; trình duyệt headless lúc mới vào game có lúc < 2 fps → món bị thu hồi trước khi chụp.
  // Món đang giữ: gọi lại previewCos mỗi 8 khung cho tới khibị xoá (setKeep(null)).
  A.keep = null; let keepN = 0;
  (function keepTick() { if (A.keep && (++keepN % 8) === 0) { try { H.api.previewCos(A.keep.slot, A.keep.id); } catch (e) { /* ignore */ } } requestAnimationFrame(keepTick); })();
  return 'ok';
}

const browser = await chromium.launch({ headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] });
const context = await browser.newContext({ viewport: VIEW });
await context.addInitScript(() => { const Orig = window.WebSocket; window.WebSocket = function (url, p) { if (p === 'vite-hmr' || p === 'vite-ping') throw new Error('outfit-probe: HMR suppressed'); return p === undefined ? new Orig(url) : new Orig(url, p); }; for (const k of ['CONNECTING', 'OPEN', 'CLOSING', 'CLOSED']) window.WebSocket[k] = Orig[k]; });
for (const p of ['/ws/**', '/api/**', '/zai/**', '/bigmodel/**', '/deepseek/**', '/openai/**', '/nvidia/**', '/groq/**']) await context.route(`**${p}`, (r) => r.abort().catch(() => {})).catch(() => {});
await context.addInitScript(() => { try { localStorage.setItem('huyenquan:quality', 'high'); localStorage.removeItem('huyenquan:autoLow'); } catch (e) { /* ignore */ } });
const page = await context.newPage();
const errs = [];
page.on('pageerror', (e) => errs.push('pageerror: ' + e.message.slice(0, 200)));
page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|WebSocket|HMR suppressed/i.test(m.text())) errs.push('console: ' + m.text().slice(0, 200)); });
const T0 = Date.now();
await page.goto(URL_, { waitUntil: 'domcontentloaded' });
await passGate(page);
await page.evaluate(() => { globalThis.__charLod = false; document.querySelectorAll('.hq-tut, .hq-digest, .hq-toast, .hq-bubble, .hq-travel').forEach((e) => e.remove()); });
await page.evaluate(install);
fs.mkdirSync(OUT, { recursive: true });
const rows = [];
const flatness = async (f) => { try { const s = await sharp(f).stats(); return Math.max(...s.channels.slice(0, 3).map((c) => c.stdev)); } catch (e) { return 0; } };
async function shot(name, spec, settle = 3) {
  const f = path.join(OUT, `${name}.jpg`);
  await page.evaluate(() => { document.querySelectorAll('.hq-toast, .hq-tut, .hq-digest, .hq-bubble, .hq-travel').forEach((e) => e.remove()); }); // thông báo «Đang thử…» của tủ đồ không được chụp vào khung

  for (let k = 0; k < 5; k++) { await page.evaluate((sp) => window.__outfitProbe.set(sp), spec); await page.evaluate((n) => window.__outfitProbe.frame(n), settle); await page.screenshot({ path: f, type: 'jpeg', quality: 90 }); if ((await flatness(f)) >= 2.5) break; await page.evaluate(() => window.__outfitProbe.frame(8)); }
}
const BODY = (theta, dist = 4.0, pitch = 14) => ({ kind: 'body', theta, dist, pitch });
const HEAD = (theta, dist = 1.25, pitch = 5) => ({ kind: 'head', theta, dist, pitch });
const HAND = (theta, dist = 1.05, pitch = 12) => ({ kind: 'hand', theta, dist, pitch });
const state = (patch) => page.evaluate((p) => { const H = window.__hq; const CS = window.__outfitProbe.CS; const w = CS.wardrobe(H.state); for (const [s, i] of Object.entries(p)) { if (i == null) { if (CS.DEFAULT_EQUIP[s]) w.equipped[s] = CS.DEFAULT_EQUIP[s]; else delete w.equipped[s]; } else { if (!w.owned.includes(i)) w.owned.push(i); w.equipped[s] = i; } } window.__outfitProbe.keep = null; H.api.previewCos('frame', 'khung_tron'); }, patch);
await page.evaluate(async () => { window.__outfitProbe.CS = await import('/src/game/cosmetics.js'); });
const settle = (ms = 1500) => page.evaluate(async (ms) => { const A = window.__outfitProbe; const t0 = performance.now(); let n = 0; while (performance.now() - t0 < ms || n < 6) { await A.frame(1); n++; if (performance.now() - t0 > 5000) break; } }, ms);
const waitHero = () => page.evaluate(async () => { const A = window.__outfitProbe; const t0 = performance.now(); while (performance.now() - t0 < 45000) { await A.frame(1); const h = A.hero(); if (h) { let near = false; h.traverse((c) => { if (!near && c.isSkinnedMesh && c.visible) { const g = c.geometry; if ((g.index ? g.index.count : g.attributes.position.count) / 3 > 6000) near = true; } }); if (near) break; } } for (let i = 0; i < 40; i++) await A.frame(1); return !!A.hero(); });

for (const rig of RIGS) {
  await page.evaluate(async (r) => { const H = window.__hq; H.api.travel(3, 43, 'audit'); H.state.player.look = r; H.player.look = r; H.renderer.setDebugHour(10); H.renderer.setView({ yaw: 0 }); }, rig);
  await page.evaluate(() => new Promise((r) => setTimeout(r, 2600)));
  if (!(await waitHero())) { console.log('KHÔNG thấy nhân vật người chơi', rig); continue; }
  if (WHAT.includes('band')) {
    const b = await page.evaluate(() => window.__outfitProbe.measureBand());
    rows.push({ rig, slot: 'band', shape: b });
    console.log(`${rig} hình dáng đầu (cm trên Head → trước / sau / nửa rộng, m): ${JSON.stringify(b)}`);
  }
  if (WHAT.includes('debug')) {
    // chẩn đoán: vị trí THẬT của phần hand so với xương tay + toạ độ màn hình của từng bộ phận + ảnh camera chơi
    await page.evaluate(() => { window.__outfitProbe.keep = { slot: 'hand', id: 'den_long_tay' }; window.__hq.api.previewCos('hand', 'den_long_tay'); });
    await page.evaluate(() => window.__outfitProbe.frame(30));
    const d = await page.evaluate(() => {
      const A = window.__outfitProbe, H = window.__hq, R = H.renderer, cam = R.camera, V = cam.position.constructor;
      A.set(null); A.frame(3);
      const root = A.hero(); const hand = A.bones(root).RightHand.getWorldPosition(new V());
      const g = R.scene.children.find((o) => o.name === 'outfit'); const out = { groupVisible: g.visible, hand: hand.toArray().map((x) => +x.toFixed(3)), heroPos: root.position.toArray().map((x) => +x.toFixed(3)), rotY: +root.rotation.y.toFixed(2), parts: [] };
      const scr = (p) => { const q = p.clone().project(cam); return [Math.round((q.x + 1) / 2 * 1280), Math.round((1 - q.y) / 2 * 720)]; };
      g.traverse((m) => { if (!m.isMesh) return; const c = new V(); m.geometry.computeBoundingSphere(); c.copy(m.geometry.boundingSphere.center).applyMatrix4(m.matrixWorld); out.parts.push({ geo: m.geometry.type, vis: m.visible, parentVis: m.parent.visible, world: c.toArray().map((x) => +x.toFixed(3)), screen: scr(c), r: +m.geometry.boundingSphere.radius.toFixed(3), distToHand: +c.distanceTo(hand).toFixed(3) }); });
      out.handScreen = scr(hand);
      return out;
    });
    console.log(`${rig} DEBUG den_long_tay (camera chơi): ` + JSON.stringify(d));
    await page.screenshot({ path: path.join(OUT, `${rig}__debug-lantern-playcam.jpg`), type: 'jpeg', quality: 90 });
  }
  if (WHAT.includes('head')) {
    await state({ head: null, back: null, hand: null });
    for (const id of HEADS) {
      await page.evaluate((i) => { const A = window.__outfitProbe; A.keep = i === 'default' ? null : { slot: 'head', id: i }; if (i === 'default') window.__hq.api.previewCos('head', null); else window.__hq.api.previewCos('head', i); }, id);
      await settle(1200);
      const m = await page.evaluate(() => window.__outfitProbe.measureHead());
      const gap = m && m.minY != null ? +(((m.minY - m.hairTop) * 100).toFixed(1)) : null;
      const anchor = m && m.anchor ? +(((m.anchor[1] - m.head[1]) * 100).toFixed(1)) : null;
      const hairRel = m ? +(((m.hairTop - m.head[1]) * 100).toFixed(1)) : null;
      rows.push({ rig, slot: 'head', id, gapCm: gap, anchorCm: anchor, hairTopCm: hairRel, minY: m?.minY, parts: m?.parts });
      console.log(`${rig} head ${id.padEnd(10)} đáy món − đỉnh tóc = ${String(gap).padStart(6)} cm · điểm gắn − xương Head = ${String(anchor).padStart(5)} cm · đỉnh tóc − Head = ${hairRel} cm`);
      await shot(`${rig}__head-${id}__body-q34`, BODY(-40, 3.2, 14));
      await shot(`${rig}__head-${id}__close-q34`, HEAD(-40));
      await shot(`${rig}__head-${id}__close-side`, HEAD(-90));
    }
  }
  if (WHAT.includes('hand')) {
    await state({ head: null, back: null, hand: null });
    for (const id of HANDS) {
      await page.evaluate((i) => { const A = window.__outfitProbe; A.keep = { slot: 'hand', id: i }; window.__hq.api.previewCos('hand', i); }, id);
      await settle(1500);
      const n = await page.evaluate (() => { const g = window.__hq.renderer.scene.children.find((o) => o.name === 'outfit'); return g.children.length; });
      const m = await page.evaluate((i) => window.__outfitProbe.measureSlot('hand', i), n - 1);
      rows.push({ rig, slot: 'hand', id, box: m });
      console.log(`${rig} hand ${id.padEnd(12)} cỡ hộp (x,y,z m) = ${m ? m.size.join(' × ') : '?'} · tiến trước = ${m ? [m.fwdLo, m.fwdHi].join('..') : '?'} m · hạ xuống = ${m ? m.down : '?'} m`);
      await shot(`${rig}__hand-${id}__close-q34`, HAND(-40));
      await shot(`${rig}__hand-${id}__mid-q34`, HAND(-40, 2.2, 8));
      if (id === 'quat_giay') { const fc = await page.evaluate(() => window.__outfitProbe.fanCanvas()); if (fc && fc.data) { fs.writeFileSync(path.join(OUT, `${rig}__fan-canvas.png`), Buffer.from(fc.data.split(',')[1], 'base64')); rows.push({ rig, slot: 'fan-canvas', info: fc.info }); console.log(`   canvas quạt: ${JSON.stringify(fc.info)}`); } }
    }
    await page.evaluate(() => { window.__outfitProbe.keep = null; window.__hq.api.previewCos('hand', null); });
  }
  if (WHAT.includes('robe')) {
    for (const id of ROBES) {
      await state({ head: null, back: null, hand: null, robe: id === 'y_menh' ? null : id });
      await waitHero();
      await shot(`${rig}__robe-${id}__body-front`, BODY(0, 4.0, 14));
      await shot(`${rig}__robe-${id}__body-q34b`, BODY(140, 4.0, 14));
    }
    await state({ robe: null });
    await waitHero();
  }
}
fs.writeFileSync(path.join(OUT, 'metrics.json'), JSON.stringify({ tag: TAG, url: URL_, rows, errs: errs.slice(0, 10), elapsedS: +((Date.now() - T0) / 1000).toFixed(1) }, null, 1));
console.log(`DONE outfit-probe tag=${TAG} → ${path.relative(ROOT, OUT)} · ${rows.length} dòng · errs ${errs.length} · ${((Date.now() - T0) / 1000).toFixed(0)} s`);
await browser.close();
