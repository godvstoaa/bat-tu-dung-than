// ============================================================================
//  char-shots.mjs — ẢNH NHÂN VẬT TRONG GAME THẬT cho pipeline sửa lưới (Playwright chromium headless, D3D11, 1280×720).
//  Chỉ ĐỌC: không ghi gì vào public/, không đụng file của người khác. Docs: docs/designs/NHAN-VAT-SUA-BLENDER-2026-11-25.md.
//
//    node scripts/char-shots.mjs --port 5391 --rig hero_m --out <thư mục ảnh> --tag candidate --header candidate [--mesh <.charmesh>]
//    node scripts/char-shots.mjs --port 5305 --rig hero_m --out <thư mục ảnh> --tag before          (không header → bản trong public/models)
//    [--only player,full,close,blink,morph,lod,pose,sit,keys,gear]   [--page /game.html]
//
//  Server: scripts/char-preview-vite.config.mjs. Header «x-char-preview: candidate» → server trả GLB từ thư mục ứng viên;
//  không header → bản gốc trong public/models.
//  Camera game có mặt cắt GẦN = 0,3 m → mọi cận cảnh đều đặt camera ≥ 0,42 m rồi THU HẸP góc nhìn (fov 15–34°) để phóng to
//  (đặt camera gần hơn sẽ cắt mất phần gần camera — bản v1 bị vậy ở ảnh mắt).
//  Mục ảnh (mỗi mục độc lập; lỗi một mục ghi vào <tag>_report.json, không làm hỏng mục khác):
//   player  người chơi THẬT (facegen đang áp morph): camera game, trước / bên / sau / 3-4, cận mặt + mắt + hai tay
//   full    bản sao rig (bậc gần ép bằng globalThis.__charLod=false): trước / bên / sau / 3-4 / camera game 10 m
//   close   cận tay (lòng từ dưới-ngoài, mu từ ngoài-trên, ngón cái) + mặt (chính diện, 3-4, mắt) qua renderer.setDebugCam
//   blink   _blinkSet(0) / _blinkSet(1) + blinkState
//   morph   12 morph chạy TRONG ENGINE (setFace → morphTargetInfluences), mỗi cái 1.0
//   lod     đổi bậc 14,6 → 17,5 → 18,4 → 17,5 → 14,8 m (trễ NEAR_IN 15 / NEAR_OUT 18), tự chọn hướng khuất ít (raycast)
//   pose    clip đi / vẫy (khung đóng băng) + cận tay đang vẫy
//   sit     ngồi GHẾ THẬT trong registry seating.js (chairSit như game)
//   keys    người chơi thật đi (W) + nhảy (Space) bằng phím
//   gear    phụ kiện đầu (npc_hat_scholar) + tay (npc_hand_fan, tư thế hold như NPC)
// ============================================================================
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const args = process.argv.slice(2);
const flag = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const PORT = +flag('--port', 5309), RIG = flag('--rig', 'hero_m');     // cổng của server char-preview (bị chiếm thì --port cổng khác, ví dụ 5391)
const OUT = path.resolve(flag('--out', 'output/charfix-shots'));
const TAG = flag('--tag', 'candidate');
const MESHF = flag('--mesh', '');
const HEADER = flag('--header', '');
const PAGE = flag('--page', '/game.html');
const ONLY = (flag('--only', '') || '').split(',').map((s) => s.trim()).filter(Boolean);
const OPTIN = new Set(['probe', 'probe2']);                       // mục soi (chẩn đoán) chỉ chạy khi gọi đích danh bằng --only
const want = (k) => (ONLY.length ? ONLY.includes(k) : !OPTIN.has(k));
fs.mkdirSync(OUT, { recursive: true });

const FOV = { hand: 27, face: 34, eyes: 15, gear: 30 };          // góc nhìn hẹp cho cận cảnh (camera.game = 45°)
const report = { port: PORT, rig: RIG, tag: TAG, header: HEADER, started: new Date().toISOString(), shots: [], steps: [], failed: [], errors: [], cam: {} };
const step = (s) => { report.steps.push(s); console.log('… ' + s); };
const browser = await chromium.launch({ headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, extraHTTPHeaders: HEADER ? { 'x-char-preview': HEADER } : {} });
const page = await context.newPage();
const errs = [];
page.on('pageerror', (e) => errs.push('pageerror: ' + String(e.message).slice(0, 300)));
page.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text().slice(0, 300)); });
page.on('requestfailed', (r) => errs.push('requestfailed: ' + r.url().slice(0, 160) + ' ' + (r.failure()?.errorText || '')));

const isDark = async (buf) => { const st = await sharp(buf).stats(); return st.channels.slice(0, 3).reduce((a, c) => a + c.mean, 0) / 3 < 6; };
/** Chụp 1 khung; nếu khung còn ĐEN (vòng lặp game chưa kịp vẽ camera mới) thì đợi 350 ms và chụp lại (tối đa 5 lần). */
const snap = async (clip, quality) => { let buf; for (let i = 0; i < 5; i++) { buf = await page.screenshot({ type: 'jpeg', quality, ...(clip ? { clip } : {}) }); if (!(await isDark(buf))) break; await page.waitForTimeout(350); } return buf; };
const shot = async (name, clip) => {
  const f = path.join(OUT, `${TAG}_${name}.jpg`);                        // JPEG: thư mục output/ không nằm trong .gitignore
  fs.writeFileSync(f, await snap(clip, 90));
  report.shots.push(path.basename(f));
  return f;
};
const shotZoom = async (name, clip, k = 3) => {
  const f = path.join(OUT, `${TAG}_${name}.jpg`);
  const buf = await snap(clip, 95);
  const { width, height } = await sharp(buf).metadata();
  await sharp(buf).resize(width * k, height * k, { kernel: 'cubic' }).jpeg({ quality: 92 }).toFile(f);
  report.shots.push(path.basename(f));
  return f;
};
const run = async (key, fn) => { if (!want(key)) return; try { await fn(); } catch (e) { const m = String(e?.message || e).slice(0, 400); report.failed.push(`${key}: ${m}`); console.log(`LỖI mục ${key}: ${m}`); } };
/** Đặt camera bằng đoạn mã trong trang, đợi một khung, ghi lại fov / near / vị trí camera thật để soát khung hình. */
const camSet = async (name, code, cExpr = 'N.ch') => {
  await page.evaluate(([code, cExpr]) => { const N = window.__nv; new Function('N', 'c', code)(N, eval(cExpr)); }, [code, cExpr]);
  await page.waitForTimeout(430);
  report.cam[name] = await page.evaluate(() => { const N = window.__nv; return { fov: +N.R.camera.fov.toFixed(1), near: N.R.camera.near, pos: N.R.camera.position.toArray().map((v) => +v.toFixed(2)) }; });
};

try {
  // ---- cổng vào game
  await page.goto(`http://127.0.0.1:${PORT}${PAGE}`, { waitUntil: 'commit', timeout: 120000 });   // lần đầu cache lạnh: đồ thị module lớn, không chờ domcontentloaded
  await page.waitForSelector('#hq-gate button', { timeout: 180000 });
  if (await page.$('#hq-gate input[name=date]')) {
    const vis = await page.$eval('#hq-gate input[name=date]', (e) => e.offsetParent !== null).catch(() => false);
    if (vis) { await page.fill('#hq-gate input[name=date]', '1994-05-12'); await page.click('#hq-gate button[type=submit]'); }
  }
  const go = page.locator('#hq-gate button', { hasText: /Mặc phẩm phục|Bước qua cổng/ });
  await go.first().waitFor({ timeout: 30000 });
  await go.first().click();
  // bẫy đo: phải có renderer VÀ màn nạp đã ẩn
  await page.waitForFunction(() => !!window.__hq?.renderer && document.getElementById('hq-loading')?.hidden === true, null, { timeout: 240000 });
  report.loadedMs = Date.now() - Date.parse(report.started);
  await page.waitForTimeout(2500);
  await page.evaluate(() => document.querySelectorAll('.hq-tut, .hq-digest, .hq-toast').forEach((e) => e.remove()));

  // ---- ra phố (điểm đầu đường đi NPC trong city4, như scripts/nhanvat-lodswitch.mjs) + ban ngày; bản sao rig đứng lệch 1,5 m khỏi người chơi
  const spot = await page.evaluate(async () => {
    let p = null;
    try { const C = await import('/src/game/city4.js'); const w = C.walkers4() || []; p = w[0]?.path?.[0] || w[0]; } catch { p = null; }
    if (!p || !Number.isFinite(p.x)) {
      const PC = await import('/src/game/facegen/apply-face.js'); const c = PC.playerCharacter?.(); const q = c ? c.obj.position : { x: 0, z: 0 };
      p = { x: q.x + 1.6, z: q.z + 1.6 };
    }
    window.__nvSpot = { x: p.x + 1.5, z: p.z }; return { x: p.x, z: p.z };
  });
  report.spot = spot;
  await page.evaluate(([x, z]) => window.__hq.api.travel(x, z, 'đo ảnh nhân vật'), [spot.x, spot.z]);
  await page.evaluate(() => { window.__hq?.renderer?.setDebugHour?.(10); });
  await page.waitForTimeout(9000);
  step(`ra phố (${spot.x.toFixed(1)}, ${spot.z.toFixed(1)})`);

  // ---- dữ liệu khung tay từ .charmesh (trục lòng bàn tay / ngón / ngón cái ở khung gắn da, cm Blender → glTF)
  const handAxes = {};
  if (MESHF && fs.existsSync(MESHF)) {
    const b = fs.readFileSync(MESHF); const len = b.readUInt32LE(4); const meta = JSON.parse(b.toString('utf8', 8, 8 + len));
    for (const h of meta.stats?.hands || []) handAxes[h.side] = { palm: [h.palm[0], h.palm[2], -h.palm[1]], axis: [h.axis[0], h.axis[2], -h.axis[1]], thumb: [h.thumb[0], h.thumb[2], -h.thumb[1]] };
    report.mesh = MESHF;
  }

  // ---- dựng bản sao rig trong cảnh + công cụ camera
  const setup = await page.evaluate(async ([rig, handAxes, fov]) => {
    const res = performance.getEntriesByType('resource').map((e) => e.name);
    const pick = (re, fallback) => res.find((u) => re.test(u)) || fallback;
    const C = await import(pick(/\/src\/game\/characters\.js/, '/src/game/characters.js'));
    let TR = null; try { TR = await import(pick(/\/src\/game\/terrain\.js/, '/src/game/terrain.js')); } catch { TR = null; }
    let PC = null; try { PC = await import(pick(/\/src\/game\/facegen\/apply-face\.js/, '/src/game/facegen/apply-face.js')); } catch { PC = null; }
    let T3 = null; try { T3 = await import(pick(/\/deps\/three\.js/, '/node_modules/.vite/deps/three.js')); } catch { T3 = null; }
    const R = window.__hq.renderer;
    const V3 = R.camera.position.constructor, Q = R.camera.quaternion.constructor, M4 = R.camera.matrixWorld.constructor;
    const groundY = (x, z) => (TR && R.groundY ? R.groundY(x, z, TR.heightAt(x, z) + 1) : TR ? TR.heightAt(x, z) : 0);
    const spot = window.__nvSpot, gy = groundY(spot.x, spot.z);
    globalThis.__charLod = false;                                   // ép bậc gần ở mọi khoảng cách (đo so sánh)
    const ch = await C.createCharacter(rig);
    ch.obj.position.set(spot.x, gy, spot.z); ch.obj.rotation.y = 0;
    R.scene.add(ch.obj);
    const tickers = [];
    let run = false, last = performance.now();
    const tick = () => { const now = performance.now(); const dt = Math.min((now - last) / 1000, 0.05); last = now; if (run) { ch.update(dt); for (const f of tickers) f(dt); } requestAnimationFrame(tick); };
    requestAnimationFrame(tick); run = true;
    const skelOf = (c, bone) => { let f = null; c.obj.traverse((o) => { if (!f && o.isSkinnedMesh && o.skeleton && o.skeleton.bones.indexOf(bone) >= 0) f = o; }); return f; };
    // hướng (khung gắn da, glTF: y lên, +z trước) của một xương → thế giới hiện tại (cách làm của scripts/nhanvat-blink.mjs)
    const dir = (c, boneName, v) => {
      const bone = c.bone(boneName); if (!bone) return null;
      c.obj.updateMatrixWorld(true);
      const sm = skelOf(c, bone); if (!sm) return null;
      const B = new M4().copy(sm.bindMatrix).multiply(new M4().copy(sm.skeleton.boneInverses[sm.skeleton.bones.indexOf(bone)]).invert());
      const qB = new Q(); B.decompose(new V3(), qB, new V3()); qB.invert();
      return new V3(v[0], v[1], v[2]).applyQuaternion(qB).applyQuaternion(bone.getWorldQuaternion(new Q())).normalize();
    };
    const wp = (c, boneName) => { c.obj.updateMatrixWorld(true); return c.bone(boneName).getWorldPosition(new V3()); };
    const under = (o, root) => { for (let p = o; p; p = p.parent) if (p === root) return true; return false; };
    const shown = (o) => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };
    const N = window.__nv = {
      ch, C, R, TR, PC, V3, Q, M4, spot, gy, groundY, fovBase: R.camera.fov, near: R.camera.near, wp, dir, under, shown,
      play(on) { run = on; },
      cam(pos, look) { R.setDebugCam({ pos: [pos.x, pos.y, pos.z], look: [look.x, look.y, look.z] }); },
      // camera cách `centre` một đoạn `dist` theo hướng `d` (nhìn về centre), nhấc thêm `lift`; fov > 0 → thu hẹp góc nhìn để phóng to
      camOff(centre, d, dist, lift = 0, fv = 0) {
        const p = centre.clone().addScaledVector(d, dist); p.y += lift;
        if (fv > 0) { R.camera.fov = fv; R.camera.updateProjectionMatrix(); }
        N.cam(p, centre);
      },
      fov(v) { R.camera.fov = v; R.camera.updateProjectionMatrix(); },
      free() { R.setDebugCam(null); N.fov(N.fovBase); },
      place(x, z, ry, y = null) { const yy = y == null ? groundY(x, z) : y; ch.obj.position.set(x, yy, z); ch.obj.rotation.y = ry; return yy; },
      // hướng ngực hiện tại của nhân vật (theo xương — không lệ thuộc obj.rotation)
      facing(c) { const v = dir(c, c.bone('Spine') ? 'Spine' : 'Hips', [0, 0, 1]) || new V3(Math.sin(c.obj.rotation.y), 0, Math.cos(c.obj.rotation.y)); v.y = 0; return v.normalize(); },
      // clip nền → chạy hết fade → đóng băng ở thời điểm t (ảnh lặp lại được)
      pose(name, t, base = null) {
        run = false; ch.unseat(); if (base) ch.setBase(base); ch.play(name);
        for (let i = 0; i < 8; i++) ch.update(0.05);
        const a = ch.actions[name]; if (a && Number.isFinite(t)) a.time = t;
        ch.update(0); ch.obj.updateMatrixWorld(true);
      },
      handOf(c, side) {
        const a = handAxes[side] || { palm: [side === 'Left' ? -0.82 : 0.82, -0.57, 0], axis: [0.55, -0.8, 0.2], thumb: [0, 0.1, 0.97] };
        const finger = dir(c, side + 'Hand', a.axis), palm = dir(c, side + 'Hand', a.palm), thumb = dir(c, side + 'Hand', a.thumb);
        const s = c.obj.scale.y || 1;
        const out = new V3(side === 'Left' ? 1 : -1, 0, 0).applyAxisAngle(new V3(0, 1, 0), c.obj.rotation.y);
        return { c: wp(c, side + 'Hand').addScaledVector(finger, 0.095 * s), palm, finger, thumb, out };
      },
      // đặt camera cận tay: view = palm (lòng, từ dưới-ngoài) | back (mu, từ ngoài-trên) | thumb (ngón cái)
      handCam(c, side, view) {
        const h = N.handOf(c, side); const up = new V3(0, 1, 0), dn = new V3(0, -1, 0);
        const d = view === 'palm' ? h.palm.clone().multiplyScalar(0.9).addScaledVector(dn, 1.3).addScaledVector(h.out, 0.55)
          : view === 'back' ? h.palm.clone().negate().addScaledVector(h.out, 0.9).addScaledVector(up, 0.45)
            : h.thumb.clone().addScaledVector(h.out, 0.5);
        N.camOff(h.c, d.normalize(), 0.46, 0, fov.hand);
      },
      faceOf(c) { const fwd = dir(c, 'Head', [0, 0, 1]), up = dir(c, 'Head', [0, 1, 0]); return { c: wp(c, 'Head').addScaledVector(up, 0.055), fwd, up }; },
      // đặt camera cận mặt: view = front | 3q | eyes
      faceCam(c, view) {
        const f = N.faceOf(c); const right = new V3().crossVectors(f.fwd, f.up).normalize();
        if (view === 'eyes') { N.camOff(f.c.clone().addScaledVector(f.fwd, 0.02), f.fwd, 0.46, 0, fov.eyes); return; }
        const d = view === '3q' ? f.fwd.clone().addScaledVector(right, 0.55).addScaledVector(f.up, 0.12).normalize() : f.fwd;
        N.camOff(f.c, d, 0.52, 0, fov.face);
      },
      // lưới skinned đang hiện của nhân vật
      vis(c) { const o = []; c.obj.updateMatrixWorld(true); c.obj.traverse((m) => { if (m.isSkinnedMesh && m.visible) o.push(m); }); return o; },
      info(c) {
        return { lod: c.lodState(), meshes: N.vis(c).map((m) => ({ tris: m.geometry.index ? m.geometry.index.count / 3 : m.geometry.attributes.position.count / 3, morphs: m.morphTargetDictionary ? Object.keys(m.morphTargetDictionary).length : 0, inf: m.morphTargetInfluences ? m.morphTargetInfluences.map((v) => +(+v).toFixed(3)) : [] })) };
      },
      // có vật cảnh (không phải nhân vật `skip`) chắn giữa `from` và `to` không — dùng THREE.Raycaster của chính game
      occl(from, to, skip) {
        if (!T3) return false;
        const d = to.clone().sub(from), dist = d.length(); const rc = new T3.Raycaster(); rc.set(from, d.normalize()); rc.far = dist - 0.3; rc.camera = R.camera;   // Sprite.raycast đòi có camera
        return rc.intersectObjects(R.scene.children, true).some((h) => !under(h.object, skip.obj) && shown(h.object));
      },
      pch: PC && PC.playerCharacter ? PC.playerCharacter() : null,
      make: async (opts) => { const c = await C.createCharacter(rig, opts); c.obj.position.set(spot.x, gy, spot.z); R.scene.add(c.obj); tickers.push((dt) => c.update(dt)); return c; },
    };
    if (N.pch && N.pch !== ch) N.pch.obj.visible = false;           // người chơi thật đứng sát đó → giấu khi chụp bản sao
    return { gy, id: ch.id, tiered: ch.lodState(), pch: N.pch ? N.pch.id : null, three: !!T3, near: R.camera.near, fov: R.camera.fov };
  }, [RIG, handAxes, FOV]);
  report.setup = setup;
  step(`vào game sau ${Math.round(report.loadedMs / 1000)} s; rig bản sao = ${setup.id} (tiered ${setup.tiered.tiered}); người chơi thật = ${setup.pch}; camera near ${setup.near} fov ${setup.fov}`);

  // đợi lưới gần của bản sao
  await page.waitForFunction(() => window.__nv?.ch?.lodState().nearState === 'ready', null, { timeout: 120000 }).catch(() => {});
  report.near = await page.evaluate(() => window.__nv.info(window.__nv.ch));
  step('bậc gần bản sao: ' + JSON.stringify(report.near));

  // ============================================== A. người chơi THẬT
  await run('player', async () => {
    const who = await page.evaluate(() => {
      const N = window.__nv;
      if (!N.pch || N.pch.id !== N.ch.id) return { ok: false, playerChar: N.pch ? N.pch.id : null };
      N.play(false); N.ch.obj.visible = false; N.pch.obj.visible = true; N.free(); return { ok: true, id: N.pch.id, face: N.pch.face() || null };
    });
    report.player = who;
    if (!who.ok) step(`người chơi thật dùng rig «${who.playerChar}» ≠ ${RIG} → mục player chụp bằng bản sao rig`);
    await page.waitForTimeout(1600);
    await shot('player_game_cam');
    const use = who.ok ? 'N.pch' : 'N.ch';
    const views = [['front', 'f'], ['side', 'r'], ['back', '-f'], ['3q', 'f+r*0.7']];
    for (const [name, k] of views) {
      await camSet('player_' + name, 'const p = c.obj.getWorldPosition(new N.V3()); const f = N.facing(c), r = new N.V3().crossVectors(f, new N.V3(0, 1, 0)).normalize(); const k = ' + JSON.stringify(k) +
        '; const m = { f, r, "-f": f.clone().negate(), "f+r*0.7": f.clone().addScaledVector(r, 0.7) }; N.camOff(new N.V3(p.x, p.y + 0.90, p.z), m[k].normalize(), 3.4, 0.22);', use);
      await shot(`player_${name}`);
    }
    for (const [name, code] of [['face', 'N.faceCam(c, "front");'], ['eyes', 'N.faceCam(c, "eyes");'], ['handL', 'N.handCam(c, "Left", "palm");'], ['handR', 'N.handCam(c, "Right", "back");']]) {
      await camSet('player_close_' + name, code, use);
      await shot(`player_close_${name}`);
    }
    report.playerMesh = await page.evaluate((use) => { const N = window.__nv, c = eval(use); return { info: N.info(c), face: c.face() || null, inf: N.vis(c).map((m) => (m.morphTargetInfluences ? Object.fromEntries(Object.keys(m.morphTargetDictionary).map((k) => [k, +m.morphTargetInfluences[m.morphTargetDictionary[k]].toFixed(3)])) : null)) }; }, use);
    await page.evaluate(() => { const N = window.__nv; N.free(); N.play(true); if (N.pch) N.pch.obj.visible = false; N.ch.obj.visible = true; });
  });

  // ============================================== B. toàn thân (bản sao, idle đóng băng)
  await run('full', async () => {
    await page.evaluate(() => { window.__nv.pose('idle', 0.37); window.__nv.place(window.__nv.spot.x, window.__nv.spot.z, 0); });
    const views = [['front', 0, 1], ['side', 1, 0], ['back', 0, -1], ['3q', 0.62, 0.78], ['game', 0, -1]];
    for (const [name, rx, fz] of views) {
      const game = name === 'game';
      await camSet('full_' + name, `const o = new N.V3(N.spot.x, N.gy + 0.92, N.spot.z); const d = new N.V3(${rx}, 0, ${fz}).normalize(); N.camOff(o, d, ${game ? '6.0' : '3.4'}, ${game ? '2.6' : '0.22'});`);
      await shot(`full_${name}`);
    }
  });

  // ============================================== C. cận tay / mặt (bản sao)
  const CLOSE = [['handL_palm', 'N.handCam(c, "Left", "palm");'], ['handL_back', 'N.handCam(c, "Left", "back");'], ['handL_thumb', 'N.handCam(c, "Left", "thumb");'],
    ['handR_palm', 'N.handCam(c, "Right", "palm");'], ['handR_back', 'N.handCam(c, "Right", "back");'], ['handR_thumb', 'N.handCam(c, "Right", "thumb");'],
    ['face_front', 'N.faceCam(c, "front");'], ['face_3q', 'N.faceCam(c, "3q");'], ['eyes', 'N.faceCam(c, "eyes");']];
  const closeCam = (name, code, cExpr = 'N.ch') => page.evaluate(() => { const N = window.__nv; N.place(N.spot.x, N.spot.z, 0); }).then(() => camSet(name, code, cExpr));
  await run('close', async () => {
    await page.evaluate(() => { const N = window.__nv; N.pose('idle', 0.37); N.ch._blinkSet(0); });
    for (const [name, code] of CLOSE) { await closeCam(name, code); await shot(`close_${name}`); }
    // soi bóng: cùng khung mắt với castShadow=false rồi receiveShadow=false (để phân biệt «vệt lạ» do bóng đổ hay do lưới)
    for (const [name, key] of [['nocast', 'castShadow'], ['norecv', 'receiveShadow']]) {
      await page.evaluate((key) => { window.__nv.ch.obj.traverse((o) => { if (o.isMesh) o[key] = false; }); }, key);
      await camSet('eyes_' + name, CLOSE[8][1]); await shot(`close_eyes_${name}`);
      await page.evaluate((key) => { window.__nv.ch.obj.traverse((o) => { if (o.isMesh) o[key] = true; }); }, key);
    }
  });

  // ============================================== D. chớp mắt
  await run('blink', async () => {
    await page.evaluate(() => { const N = window.__nv; N.pose('idle', 0.37); });
    await closeCam('blink', CLOSE[8][1]);
    report.blink = [];
    for (const [i, v] of [0, 1, 0].entries()) {
      const st = await page.evaluate((v) => { const N = window.__nv; N.ch._blinkSet(v); N.ch.update(0); return N.ch.blinkState(); }, v);
      await page.waitForTimeout(350);
      const name = i === 2 ? 'blink_0b' : `blink_${v}`;
      await shot(name);
      report.blink.push({ set: v, state: st, file: name + '.jpg' });
    }
    await page.evaluate(() => { window.__nv.ch._blinkSet(null); });
  });

  // ============================================== E. 12 morph chạy trong ENGINE
  await run('morph', async () => {
    await closeCam('morph', CLOSE[6][1]);
    report.morphs = await page.evaluate(() => {
      const N = window.__nv, ch = N.ch; let dict = null; N.vis(ch).forEach((m) => { if (!dict && m.morphTargetDictionary) dict = m.morphTargetDictionary; });
      return dict ? { order: Object.keys(dict) } : { error: 'lưới gần không có morphTargetDictionary' };
    });
    if (!report.morphs.error) {
      // chứng minh DỮ LIỆU morph thật sự vào được engine (accessor thưa → three.js): biên độ lớn nhất đọc từ geometry.morphAttributes, cả bậc gần lẫn xa
      report.morphs.engine = await page.evaluate(() => {
        const N = window.__nv, ch = N.ch, out = {};
        ch.obj.traverse((m) => {
          if (!m.isSkinnedMesh || !m.morphTargetDictionary) return;
          const tier = N.vis(ch).includes(m) ? 'near' : 'far', o = {};
          for (const [k, i] of Object.entries(m.morphTargetDictionary)) {
            const a = m.geometry.morphAttributes.position[i]; if (!a) continue;
            let mx = 0, nz = 0;
            for (let v = 0; v < a.count; v++) { const t = Math.max(Math.abs(a.getX(v)), Math.abs(a.getY(v)), Math.abs(a.getZ(v))); if (t > mx) mx = t; if (t > 0) nz++; }
            o[k] = { max: +mx.toFixed(4), nz };
          }
          out[tier] = { tris: m.geometry.index.count / 3, morphs: o };
        });
        return out;
      });
      for (const n of report.morphs.order) {
        const got = await page.evaluate((n) => { const N = window.__nv; N.ch.setFace({ morphs: { [n]: 1 } }); N.ch.update(0); return N.vis(N.ch).map((m) => (m.morphTargetInfluences ? +m.morphTargetInfluences[m.morphTargetDictionary[n]] : null)); }, n);
        (report.morphs.values ??= {})[n] = got;
        await page.waitForTimeout(300); await shot(`morph_${n}`);
      }
      await page.evaluate(() => { const N = window.__nv; N.ch.setFace({ morphs: {} }); N.ch.update(0); });
    }
    step('morph engine: ' + JSON.stringify(report.morphs.values || report.morphs));
  });

  // ============================================== F. đổi bậc LOD 14,6 → 17,5 → 18,4 → 17,5 → 14,8 m
  await run('lod', async () => {
    await page.evaluate(() => { const N = window.__nv; N.pose('idle', 0.37); N.ch.setFace({ morphs: { mq_jaw_wide: 1, mq_lip_full: 1 } }); N.ch.update(0); globalThis.__charLod = true; N.fov(N.fovBase); });
    // chọn hướng nhìn không bị cột / nhà / cây che (raycast từ camera tới ngực nhân vật)
    report.lodDir = await page.evaluate(() => {
      const N = window.__nv; const from = new N.V3(N.spot.x, N.gy + 1.0, N.spot.z);
      for (const d of [[0, 0, 1], [0, 0, -1], [1, 0, 0], [-1, 0, 0]]) {
        const v = new N.V3(...d); const to = from.clone().addScaledVector(v, 16.5); to.y += 0.05;
        if (!N.occl(from, to, N.ch)) return { dir: d };
      }
      return { dir: [1, 0, 0], note: '4 hướng đều có vật che — lấy trục +x' };
    });
    report.lod = [];
    for (const d of [14.6, 17.5, 18.4, 17.5, 14.8]) {
      await page.evaluate(([d, dir]) => {
        const N = window.__nv; N.play(false);
        const v = new N.V3(...dir); const p = new N.V3(N.spot.x, 0, N.spot.z).addScaledVector(v, d);
        const y = N.groundY(p.x, p.z);
        N.ch.obj.position.set(p.x, y, p.z); N.ch.obj.rotation.y = Math.atan2(-v.x, -v.z);   // quay mặt về camera
        const cam = new N.V3(N.spot.x, y + 0.95, N.spot.z);
        N.cam(cam, new N.V3(p.x, y + 0.95, p.z));
      }, [d, report.lodDir.dir]);
      await page.waitForTimeout(700);                                   // vòng lặp game áp camera, rồi ta chốt VIEWER = camera
      const st = await page.evaluate(() => {
        const N = window.__nv; N.C.setViewer(N.R.camera.position); N.ch.update(0.016); N.ch.obj.updateMatrixWorld(true);
        const w = N.ch.obj.getWorldPosition(new N.V3());
        const info = N.info(N.ch);
        return { dist: +(w.distanceTo(N.R.camera.position)).toFixed(2), near: info.lod.near, nearState: info.lod.nearState, meshes: info.meshes };
      });
      await page.waitForTimeout(350);
      const nm = `lod_${String(d).replace('.', '_')}_${st.near ? 'near' : 'far'}`;
      await shot(nm);
      await shotZoom(nm + '_x3', { x: 640 - 110, y: 360 - 125, width: 220, height: 250 });
      report.lod.push({ d, ...st, file: nm + '.jpg' });
    }
    await page.evaluate(() => { const N = window.__nv; globalThis.__charLod = false; N.ch.setFace({ morphs: {} }); N.place(N.spot.x, N.spot.z, 0); N.ch.update(0.016); });
    step('LOD (hướng ' + JSON.stringify(report.lodDir.dir) + '): ' + report.lod.map((s) => `${s.d}m→${s.near ? 'NEAR' : 'FAR'}(${s.meshes.map((m) => m.tris + 't/' + m.morphs + 'm').join('+')})`).join('  '));
  });

  // ============================================== G. clip đi / vẫy
  await run('pose', async () => {
    const full = (name, lift) => camSet(name, `N.place(N.spot.x, N.spot.z, 0.5); N.camOff(new N.V3(N.spot.x, N.gy + 0.92, N.spot.z), new N.V3(0.36, 0, 0.93), 3.3, ${lift});`);
    await page.evaluate(() => window.__nv.pose('walk', 0.9));
    await full('pose_walk', 0.22); await shot('pose_walk');
    await camSet('pose_walk_handL', 'N.handCam(c, "Left", "thumb");'); await shot('pose_walk_handL');
    await page.evaluate(() => window.__nv.pose('wave', 2.0));
    await full('pose_wave', 0.3); await shot('pose_wave');
    await camSet('pose_wave_handR', 'N.handCam(c, "Right", "palm");'); await shot('pose_wave_handR');
    report.pose = await page.evaluate(() => { const N = window.__nv; return { clip: N.ch.clipNow(), meshes: N.info(N.ch).meshes }; });
    await page.evaluate(() => window.__nv.pose('idle', 0.37));
  });

  // ============================================== H. ngồi GHẾ THẬT
  await run('sit', async () => {
    const find = () => page.evaluate(async () => {
      const N = window.__nv;
      const pick = async () => {
        const S = await import('/src/game/seating.js'); let best = null, n = 0;
        for (const g of S.listSeatGroups()) {
          n++;
          for (const s of (g.slots || [])) {
            if (!s || !Number.isFinite(s.seatY) || !Number.isFinite(s.x)) continue;
            const d = Math.hypot(s.x - N.spot.x, s.z - N.spot.z), good = g.pose === 'chair' || g.pose === 'bench', key = good ? d : d + 1e6;
            if (!best || key < best.key) best = { key, d, s: { x: s.x, y: s.y, z: s.z, facing: s.facing, seatY: s.seatY, standX: s.standX, standZ: s.standZ }, pose: g.pose, label: g.label, id: g.id };
          }
        }
        return best ? { ...best, groups: n } : null;
      };
      return pick();
    });
    let seat = await find();
    if (seat && seat.d > 28 && Number.isFinite(seat.s.standX)) {   // ghế gần nhất còn xa → đưa người chơi thật đến gần cho khu vực dựng xong rồi tìm lại
      await page.evaluate((s) => window.__hq.api.travel(s.standX, s.standZ, 'đo ghế'), seat.s);
      await page.waitForTimeout(8000);
      seat = await find();
    }
    report.seat = seat ? { label: seat.label, pose: seat.pose, id: seat.id, distFromSpot: +seat.d.toFixed(1), groups: seat.groups, slot: seat.s } : null;
    if (!seat) throw new Error('seating.js không có ghế nào trong registry');
    const mode = seat.pose === 'cushion' ? 'calm' : seat.pose === 'tea' ? 'tea' : 'chair';
    await page.evaluate(([s, mode]) => {
      const N = window.__nv; N.play(false);
      const y = N.groundY(s.x, s.z) + (s.y || 0);
      N.place(s.x, s.z, s.facing, y);
      N.ch.setBase('sit'); N.ch.play('sit');
      for (let i = 0; i < 10; i++) { N.ch.update(0.05); N.ch.seat(mode, 0.4, s.seatY); }
      N.ch.update(0); N.ch.obj.updateMatrixWorld(true);
    }, [seat.s, mode]);
    for (const [name, k, fv] of [['front', 0, 0], ['3q', 0.7, 0], ['hands', 0.35, FOV.face]]) {
      await camSet('sit_' + name, `const s = ${JSON.stringify(seat.s)}; const y = N.ch.obj.position.y; const f = N.facing(N.ch), r = new N.V3().crossVectors(f, new N.V3(0, 1, 0)).normalize();
        const o = ${name === 'hands' ? 'new N.V3(N.ch.obj.position.x, y + 0.42, N.ch.obj.position.z).addScaledVector(f, 0.30)' : 'new N.V3(s.x, y + 0.72, s.z)'};
        N.camOff(o, f.addScaledVector(r, ${k}).normalize(), ${name === 'hands' ? 1.0 : 2.5}, ${name === 'hands' ? 0.25 : 0.35}, ${fv});`);
      await shot(`sit_${name}`);
    }
    await page.evaluate(() => { const N = window.__nv; N.ch.unseat(); N.play(true); N.place(N.spot.x, N.spot.z, 0); N.free(); });
    step('ngồi ghế thật: ' + JSON.stringify({ label: seat.label, pose: seat.pose, seatY: seat.s.seatY, dist: +seat.d.toFixed(1) }));
  });

  // ============================================== K. soi «vệt tam giác sọc» trên mặt: vật cảnh gần đầu? đi theo nhân vật không?
  await run('probe', async () => {
    await page.evaluate(() => { const N = window.__nv; N.pose('idle', 0.37); N.ch._blinkSet(0); });
    report.nearHead = await page.evaluate(() => {
      const N = window.__nv, c = N.ch; c.obj.updateMatrixWorld(true);
      const h = N.wp(c, 'Head'), out = [];
      N.R.scene.traverse((o) => {
        if (o === c.obj || N.under(o, c.obj) || !(o.isMesh || o.isSprite || o.isPoints || o.isInstancedMesh || o.isLine)) return;
        const p = o.getWorldPosition(new N.V3()); const d = p.distanceTo(h);
        if (d < 1.2) out.push({ type: o.type, name: o.name || '', parent: o.parent?.name || '', d: +d.toFixed(2), vis: N.shown(o), n: o.geometry?.attributes?.position?.count ?? o.count ?? null, inst: o.isInstancedMesh ? o.count : null });
      });
      // con của nhân vật (không phải lưới da): phụ kiện / nhãn / FX gắn theo
      const kids = []; c.obj.traverse((o) => { if (!o.isSkinnedMesh && o !== c.obj && !o.isBone) kids.push({ type: o.type, name: o.name || '', parent: o.parent?.name || '', vis: o.visible, n: o.geometry?.attributes?.position?.count ?? o.count ?? null }); });
      return { scene: out.slice(0, 40), charChildren: kids.slice(0, 40) };
    });
    await closeCam('probe_hidden', CLOSE[8][1]);
    await page.evaluate(() => { window.__nv.ch.obj.visible = false; });
    await page.waitForTimeout(400); await shot('probe_eyes_hidden');
    await page.evaluate(() => { const N = window.__nv; N.ch.obj.visible = true; N.place(N.spot.x + 4.0, N.spot.z + 3.0, 0); });
    await closeCam('probe_moved', CLOSE[8][1]);
    await shot('probe_eyes_moved');
    await page.evaluate(() => window.__nv.place(window.__nv.spot.x, window.__nv.spot.z, 0));
    step('soi vệt: ' + JSON.stringify(report.nearHead).slice(0, 1500));
  });

  // ============================================== L. soi lưới da trong TƯ THẾ IDLE: tam giác nào bị KÉO DÃI so với tư thế gốc (gai / vệt sọc)?
  await run('probe2', async () => {
    await page.evaluate(() => { const N = window.__nv; N.pose('idle', 0.37); N.ch._blinkSet(0); });
    report.stretch = await page.evaluate(() => {
      const N = window.__nv, c = N.ch; c.obj.updateMatrixWorld(true);
      const m = N.vis(c)[0]; if (!m) return { error: 'không có lưới hiện' };
      const g = m.geometry, n = g.attributes.position.count, idx = g.index.array, si = g.attributes.skinIndex, sw = g.attributes.skinWeight;
      const bones = m.skeleton.bones, inv = m.skeleton.boneInverses, names = m.skeleton.bones.map((b) => b.name);
      const BM = bones.map((b, j) => new N.M4().copy(b.matrixWorld).multiply(inv[j]));
      const bm = new N.M4().copy(m.bindMatrix);
      const idle = new Float32Array(n * 3), dom = new Array(n);
      const v = new N.V3(), o = new N.V3();
      for (let i = 0; i < n; i++) {
        v.fromBufferAttribute(g.attributes.position, i).applyMatrix4(bm); o.set(0, 0, 0);
        let best = -1, bw = -1;
        for (let k = 0; k < 4; k++) { const j = si.getComponent(i, k), w = sw.getComponent(i, k); if (w > bw) { bw = w; best = j; } o.addScaledVector(v.clone().applyMatrix4(BM[j]), w); }
        idle[i * 3] = o.x; idle[i * 3 + 1] = o.y; idle[i * 3 + 2] = o.z; dom[i] = names[best] + ':' + bw.toFixed(2);
      }
      const area = (P, a, b, cc) => { const A = new N.V3(P[a * 3], P[a * 3 + 1], P[a * 3 + 2]), B = new N.V3(P[b * 3], P[b * 3 + 1], P[b * 3 + 2]), C = new N.V3(P[cc * 3], P[cc * 3 + 1], P[cc * 3 + 2]); return new N.V3().subVectors(B, A).cross(new N.V3().subVectors(C, A)).length() / 2; };
      const bindP = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { v.fromBufferAttribute(g.attributes.position, i).applyMatrix4(bm); bindP[i * 3] = v.x; bindP[i * 3 + 1] = v.y; bindP[i * 3 + 2] = v.z; }
      const out = [];
      for (let t = 0; t < idx.length; t += 3) {
        const a = idx[t], b = idx[t + 1], cc = idx[t + 2];
        const A0 = area(bindP, a, b, cc), A1 = area(idle, a, b, cc);
        if (A0 > 1e-12 && A1 / A0 > 1.6) out.push({ ratio: +(A1 / A0).toFixed(2), v: [a, b, cc], dom: [dom[a], dom[b], dom[cc]], at: [+bindP[a * 3].toFixed(3), +bindP[a * 3 + 1].toFixed(3), +bindP[a * 3 + 2].toFixed(3)] });
      }
      out.sort((x, y) => y.ratio - x.ratio);
      const cnt = {}; for (const e of out) for (const d of e.dom) cnt[d] = (cnt[d] || 0) + 1;
      return { tris: idx.length / 3, stretched: out.length, byJoint: cnt, top: out.slice(0, 14), bindScale: m.bindMatrix.elements.slice(0, 4).map((x) => +x.toFixed(5)) };
    });
    step('kéo dãn idle: ' + JSON.stringify(report.stretch).slice(0, 1200));
  });

  // ============================================== I. người chơi THẬT đi + nhảy (phím)
  await run('keys', async () => {
    await page.evaluate(() => { const N = window.__nv; N.ch.obj.visible = false; N.free(); if (N.pch) N.pch.obj.visible = true; if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); });
    await page.waitForTimeout(1500);
    const pos = () => page.evaluate(() => { const c = window.__nv.pch; if (!c) return null; const p = c.obj.position; return { x: p.x, y: p.y, z: p.z, clip: c.clipNow() }; });
    const p0 = await pos();
    await page.keyboard.down('KeyW');
    await page.waitForTimeout(1250);
    await shot('player_walk_keys');
    await page.keyboard.up('KeyW');
    const p1 = await pos();
    await page.waitForTimeout(700);
    const baseY = await pos();
    await page.keyboard.down('Space'); await page.waitForTimeout(110); await page.keyboard.up('Space');
    await page.waitForTimeout(380);
    const jumpY = await pos();
    await shot('player_jump_keys');
    report.keys = { walkFrom: p0, walkTo: p1, walked_m: p0 && p1 ? +Math.hypot(p1.x - p0.x, p1.z - p0.z).toFixed(2) : null, baseY: baseY?.y ?? null, jumpY: jumpY?.y ?? null, jumpUp: baseY && jumpY ? +(jumpY.y - baseY.y).toFixed(3) : null };
    await page.waitForTimeout(1500);
    await page.evaluate(() => { const N = window.__nv; N.ch.obj.visible = true; if (N.pch) N.pch.obj.visible = false; });
    step('phím: ' + JSON.stringify(report.keys));
  });

  // ============================================== J. phụ kiện đầu + tay
  await run('gear', async () => {
    await page.evaluate(async () => { const N = window.__nv; N.play(false); N.ch.obj.visible = false; window.__nvGear = await N.make({ gear: { head: 'npc_hat_scholar', hand: 'npc_hand_fan' } }); window.__nvGear.obj.rotation.y = 0; N.play(true); });
    await page.waitForFunction(() => { let n = 0; window.__nvGear?.obj.getObjectByName('hq-npc-gear')?.traverse((o) => { if (o.isMesh) n++; }); return n > 0; }, null, { timeout: 60000 }).catch(() => {});
    await page.waitForFunction(() => window.__nvGear?.lodState().nearState === 'ready', null, { timeout: 90000 }).catch(() => {});
    await page.waitForTimeout(2500);
    await page.evaluate(() => { const N = window.__nv; const g = window.__nvGear; g.setBase('idle'); g.play('idle'); for (let i = 0; i < 8; i++) { g.update(0.05); g.hold(0.8); } g.update(0); g.hold(0.8); g.obj.updateMatrixWorld(true); N.camOff(new N.V3(N.spot.x, N.gy + 1.0, N.spot.z), new N.V3(0.3, 0, 0.95), 3.0, 0.2); });
    await page.waitForTimeout(500); await shot('gear_full');
    await camSet('gear_head', 'N.camOff(N.wp(c, "Head").add(new N.V3(0, 0.04, 0)), new N.V3(0.25, 0.08, 1), 0.95, 0, ' + FOV.gear + ');', 'window.__nvGear');
    await shot('gear_head');
    await camSet('gear_hand', 'N.camOff(N.handOf(c, "Right").c, new N.V3(0.3, 0.5, 0.8), 0.75, 0, ' + FOV.gear + ');', 'window.__nvGear');
    await shot('gear_hand');
    report.gear = await page.evaluate(() => { const N = window.__nv, g = window.__nvGear; let n = 0; g.obj.getObjectByName('hq-npc-gear')?.traverse((o) => { if (o.isMesh) n++; }); const out = { gearMeshes: n, info: N.info(g) }; g.obj.visible = false; N.ch.obj.visible = true; N.fov(N.fovBase); return out; });
  });
} catch (e) {
  report.failed.push('fatal: ' + String(e?.message || e).slice(0, 400));
  console.log('LỖI ngắt: ' + String(e?.message || e).slice(0, 300));
  try { await shot('fatal'); } catch {}
}

// ---- file model đã phục (kèm dung lượng) + lỗi
try { report.modelFiles = await page.evaluate(() => performance.getEntriesByType('resource').filter((e) => /\.glb/.test(e.name)).map((e) => ({ file: e.name.replace(/^.*\/models\//, '').replace(/[?#].*$/, ''), bytes: e.encodedBodySize || e.transferSize || 0 }))); } catch {}
const NOISE = /favicon|net::ERR_|WebSocket|ws:\/\/|status of 5\d\d|Failed to load resource|ERR_BLOCKED_BY_CLIENT/;
report.errors = errs.filter((e) => !NOISE.test(e));
report.errorCount = report.errors.length;
report.errorCountAll = errs.length;
await browser.close();
// chạy lại một vài mục (--only) → GỘP vào báo cáo sẵn có của cùng thẻ (ảnh các mục khác không bị mất)
const RF = path.join(OUT, `${TAG}_report.json`);
let out = report;
if (ONLY.length && fs.existsSync(RF)) {
  const prev = JSON.parse(fs.readFileSync(RF, 'utf8'));
  out = { ...prev, ...report, shots: [...new Set([...(prev.shots || []), ...report.shots])], steps: [...(prev.steps || []), ...report.steps],
    failed: [...(prev.failed || []).filter((f) => !ONLY.some((k) => f.startsWith(k + ':'))), ...report.failed], errors: [...new Set([...(prev.errors || []), ...report.errors])], cam: { ...(prev.cam || {}), ...report.cam } };
  out.errorCount = out.errors.length;
}
fs.writeFileSync(RF, JSON.stringify(out, null, 1));
console.log(JSON.stringify({ tag: TAG, port: PORT, header: HEADER, shots: report.shots.length, failed: report.failed, errors: report.errorCount, errorsAll: report.errorCountAll, errSample: report.errors.slice(0, 6),
  near: report.near, blink: report.blink, lod: (report.lod || []).map((s) => `${s.d}m ${s.near ? 'NEAR' : 'FAR'} ${s.meshes.map((m) => m.tris + 't/' + m.morphs + 'm/inf' + m.inf.filter((v) => v).join(',')).join('+')}`), lodDir: report.lodDir,
  seat: report.seat && `${report.seat.label} (${report.seat.pose}, seatY ${report.seat.slot.seatY}, cách ${report.seat.distFromSpot} m)`, keys: report.keys, gear: report.gear && `${report.gear.gearMeshes} mesh phụ kiện`, models: report.modelFiles }, null, 1));
process.exit(0);
