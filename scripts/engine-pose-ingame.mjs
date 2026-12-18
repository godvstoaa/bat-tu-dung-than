// ============================================================================
//  engine-pose-ingame.mjs — ảnh TRONG GAME THẬT của tư thế THỦ TỤC trên rig kéo dài tay — ba lượt trên server kiểm riêng (5345):
//    before = TRƯỚC: rig gốc trong public/models · mid = GIỮA: rig ỨNG VIÊN (header x-char-preview) + tư thế CHƯA sửa (tắt
//    __armPoseFix) · after = SAU: rig ứng viên + tư thế đã sửa. Mỗi lượt mở game MỘT lần rồi chụp mọi tư thế; chấm đỏ = cổ tay.
//  Tư thế gọi ĐÚNG API của nhân vật như nơi gọi trong game: ngồi thưởng trà / tĩnh tọa / ghế của người chơi đi đường THẬT
//  (player.sitting + seatPose → render3d gọi hero.seat mỗi khung, chén trà hiện theo tay); cầm đồ của NPC đi đường thật
//  (n.pose = 'hold'); thế bay / va chạm gọi hero.pose(P) ngay sau hero.update (đúng chỗ render3d gọi).
//  CHỈ ĐỌC: không ghi src, không ghi public/models. Đọc danh sách lỗi trang TRƯỚC khi tin ảnh.
//
//    node scripts/engine-pose-run.mjs -- node scripts/engine-pose-ingame.mjs --port 5345 --tag v3 --passes before   (rồi mid, rồi after)
//      → engine-pose-run.mjs tự dựng server 5345, chạy lệnh, TẮT server (mỗi lượt một trình duyệt; không để tiến trình nền)
//    node scripts/engine-pose-ingame.mjs --tag v1 --sheets                              ghép sheet-<tư thế>-<rig>.jpg (TRƯỚC | GIỮA | SAU)
//    tuỳ chọn: --rigs npc_nu,npc_villager,npc_ba,hero_f · --poses hold,seat_tea_sip
// ============================================================================
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ENGINE = path.join(ROOT, 'output/flora-char-2026-11-25/charfix/arms/engine');
const args = process.argv.slice(2);
const flag = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const PORT = +flag('--port', 5345);
const TAG = flag('--tag', 'v1');
const OUT = path.join(ENGINE, 'ingame', TAG);
const RIGS = flag('--rigs', 'npc_nu,npc_villager,npc_ba,hero_f').split(',').map((s) => s.trim()).filter(Boolean);
const ONLY = flag('--poses', 'all');
const CLIP = { x: 150, y: 50, width: 980, height: 600 }; // cắt bớt HUD hai bên
const PASS = {
  before: { header: false, fix: true, label: 'TRƯỚC · rig gốc (public/models)', short: 'TRƯỚC' },
  mid: { header: true, fix: false, label: 'GIỮA · rig ứng viên (tay kéo dài) — tư thế CHƯA sửa', short: 'GIỮA' },
  after: { header: true, fix: true, label: 'SAU · rig ứng viên + tư thế ĐÃ sửa', short: 'SAU' },
};
const POSE = {
  hold: { desc: 'hold(t) — cầm đồ: tay phải đưa lên trước ngực', kind: 'npcReal', cam: [2.4, 0.5, 32, 0.95] },
  seat_calm: { desc: "seat('calm') — ngồi đất xếp bằng, hai tay đặt lên gối", kind: 'seat', mode: 'calm', cam: [2.3, 0.1, 32, 0.55] },
  seat_tea_rest: { desc: "seat('tea') lúc hạ — chén trước lòng, tay trái trên gối", kind: 'seat', mode: 'tea', sip: 0, cam: [2.3, 0.1, 32, 0.55] },
  seat_tea_sip: { desc: "seat('tea') lúc nhấp — chén tới miệng", kind: 'seat', mode: 'tea', sip: 1, cam: [2.0, 0.18, 30, 0.62] },
  chair_sit: { desc: 'chairSit(0.45) — ngồi ghế (có clip «sit»: tay theo CLIP — phần của agent A)', kind: 'chair', cam: [2.4, 0.2, 32, 0.62] },
  fly_kiem_1: { desc: 'bay Ngự Kiếm 1 — hai tay để sau lưng (TỰ DO)', kind: 'fly', mount: 'kiem', s: 1, cam: [3.0, 0.55, 32, 0.95] },
  fly_kiem_2: { desc: 'bay Ngự Kiếm 2 — bắt kiếm quyết sau lưng (TỰ DO)', kind: 'fly', mount: 'kiem', s: 2, cam: [3.0, 0.55, 32, 0.95] },
  fly_kiem_4: { desc: 'bay Ngự Kiếm 4 — lao tới, kiếm chĩa lên trước (TỰ DO)', kind: 'fly', mount: 'kiem', s: 4, cam: [3.0, 0.55, 32, 0.95] },
  fly_dai_sen_1: { desc: 'bay Liên Hoa Đài 1 — ngồi xếp bằng, tay trên gối (TIẾP XÚC qua seat)', kind: 'fly', mount: 'dai_sen', s: 1, cam: [2.6, 0.1, 32, 0.6] },
  fly_dai_sen_2: { desc: 'bay Liên Hoa Đài 2 — tay kết ấn trước bụng (TỰ DO)', kind: 'fly', mount: 'dai_sen', s: 2, cam: [2.6, 0.1, 32, 0.6] },
  fly_ho_lo_bay_1: { desc: 'bay Hồ Lô 1 — ngồi cầm chén, tay kia buông (chén = TIẾP XÚC)', kind: 'fly', mount: 'ho_lo_bay', s: 1, cam: [2.6, 0.1, 32, 0.6] },
  fly_may_2: { desc: 'bay Cân Đẩu Vân 2 — chống nạnh, tay phải che mắt (che mắt = TIẾP XÚC)', kind: 'fly', mount: 'may', s: 2, cam: [2.4, 0.5, 30, 1.0] },
  fly_hac_4: { desc: 'bay Tiên Hạc 4 — cúi ôm cổ hạc (TỰ DO)', kind: 'fly', mount: 'hac', s: 4, cam: [2.8, 0.2, 32, 0.8] },
  fly_duc_3: { desc: 'bay Ngũ Hành Dực 3 — lao tới, tay ra sau (TỰ DO)', kind: 'fly', mount: 'duc', s: 3, cam: [3.0, 0.5, 32, 0.95] },
  fly_duc_4: { desc: 'bay Ngũ Hành Dực 4 — lao xuống, hai tay chỉ xuống (TỰ DO)', kind: 'fly', mount: 'duc', s: 4, cam: [3.0, 0.5, 32, 0.95] },
  fly_duc_5: { desc: 'bay Ngũ Hành Dực 5 — ngửa, hai tay dang (TỰ DO)', kind: 'fly', mount: 'duc', s: 5, cam: [3.0, 0.5, 32, 0.95] },
  imp_headHold: { desc: 'va chạm headHold — đụng trần, tay phải ôm đầu (TIẾP XÚC)', kind: 'imp', name: 'headHold', cam: [2.4, 0.45, 30, 0.98] },
  imp_braceWall: { desc: 'va chạm braceWall — đâm tường, hai tay đẩy tường (TIẾP XÚC)', kind: 'imp', name: 'braceWall', cam: [2.6, 0.35, 30, 0.85] },
  imp_brace: { desc: 'va chạm brace — kiễu sâu, tay phải chống xuống (TIẾP XÚC), tay trái vung sau (TỰ DO)', kind: 'imp', name: 'brace', cam: [2.8, 0.3, 32, 0.8] },
  imp_fall: { desc: 'va chạm fall — đang rơi, hai tay hất lên (TỰ DO)', kind: 'imp', name: 'fall', cam: [3.0, 0.5, 32, 0.95] },
  imp_kneeDeep: { desc: 'va chạm kneeDeep — gập gối sâu, hai tay xoè giữ thăng bằng (TỰ DO)', kind: 'imp', name: 'kneeDeep', cam: [2.8, 0.2, 32, 0.7] },
};
const LIST = { npc: ['hold', 'seat_calm', 'seat_tea_rest', 'seat_tea_sip', 'chair_sit'], hero: ['seat_tea_rest', 'seat_tea_sip', 'seat_calm', 'chair_sit', 'hold', 'fly_kiem_1', 'fly_kiem_2', 'fly_kiem_4', 'fly_dai_sen_1', 'fly_dai_sen_2', 'fly_ho_lo_bay_1', 'fly_may_2', 'fly_hac_4', 'fly_duc_3', 'fly_duc_4', 'fly_duc_5', 'imp_headHold', 'imp_braceWall', 'imp_brace', 'imp_fall', 'imp_kneeDeep'] };
const NOISE = /favicon|net::ERR_|WebSocket|ws:\/\/|status of 5\d\d|Failed to load resource|ERR_BLOCKED_BY_CLIENT/;
const cm = (x) => (x == null ? '—' : (x * 100).toFixed(1));
const d3 = (a, b) => (a && b ? Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) : null);

// ---------------------------------------------------------------- ghép sheet
if (args.includes('--sheets')) {
  fs.mkdirSync(OUT, { recursive: true });
  const data = {};
  for (const p of ['before', 'mid', 'after']) { const f = path.join(OUT, `data-${p}.json`); if (fs.existsSync(f)) data[p] = JSON.parse(fs.readFileSync(f, 'utf8')); }
  const CW = 640, CH = 392, PAD = 6, TOP = 40, BOT = 54;
  let made = 0;
  for (const rig of RIGS) for (const pose of (ONLY === 'all' ? Object.keys(POSE) : ONLY.split(','))) {
    const files = ['before', 'mid', 'after'].map((p) => path.join(OUT, `${p}_${rig}_${pose}.jpg`)).filter((f) => fs.existsSync(f));
    if (files.length < 2) continue;
    const comp = [];
    for (let i = 0; i < files.length; i++) comp.push({ input: await sharp(files[i]).resize(CW, CH, { fit: 'cover', position: 'centre' }).toBuffer(), left: PAD + i * (CW + PAD), top: TOP });
    const m = (p) => data[p]?.shots?.find((s) => s.rig === rig && s.pose === pose)?.m || null;
    const cell = (p, i) => { const x = m(p); if (!x) return ''; return `<text x="${PAD + i * (CW + PAD) + 6}" y="${TOP + CH + 20}" font-family="Segoe UI, Arial, sans-serif" font-size="15" fill="#ffd27a">cổ tay phải → đầu ${cm(d3(x.R, x.head))} cm · cao đất ${cm(x.R?.[1])} cm · hai tay cách ${cm(d3(x.R, x.L))} cm</text>`; };
    let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${PAD + files.length * (CW + PAD)}" height="${TOP + CH + BOT}">`;
    svg += `<text x="${PAD + 4}" y="18" font-family="Segoe UI, Arial, sans-serif" font-size="18" font-weight="700" fill="#ffffff">sheet-${pose}-${rig} · ${POSE[pose]?.desc || pose}</text>`;
    files.forEach((f, i) => { const p = path.basename(f).split('_')[0]; svg += `<text x="${PAD + i * (CW + PAD) + 6}" y="${TOP - 8}" font-family="Segoe UI, Arial, sans-serif" font-size="16" font-weight="700" fill="${p === 'mid' ? '#ff9a9a' : '#9fd8ff'}">${PASS[p].label}</text>`; });
    ['before', 'mid', 'after'].forEach((p, i) => { if (files.some((f) => path.basename(f).startsWith(p))) svg += cell(p, files.findIndex((f) => path.basename(f).startsWith(p))); });
    const out = path.join(ENGINE, `sheet-${pose}-${rig}.jpg`);
    await sharp({ create: { width: PAD + files.length * (CW + PAD), height: TOP + CH + BOT, channels: 3, background: '#111417' } }).composite([{ input: Buffer.from(svg + '</svg>'), left: 0, top: 0 }, ...comp]).jpeg({ quality: 86 }).toFile(out);
    made++; console.log(out.replace(ROOT + path.sep, ''));
  }
  console.log(`ghép ${made} sheet vào ${ENGINE}`);
  process.exit(0);
}

// ---------------------------------------------------------------- một lượt chụp
fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] });
let bad = 0;
try {
  for (const pass of flag('--passes', 'before,mid,after').split(',').map((s) => s.trim()).filter((p) => PASS[p])) {
    const info = PASS[pass];
    const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, extraHTTPHeaders: info.header ? { 'x-char-preview': 'candidate' } : {} });
    await context.addInitScript((q) => { try { localStorage.setItem('huyenquan:quality', q); localStorage.removeItem('huyenquan:autoLow'); } catch (e) { /* ignore */ } }, 'mid');
    if (!info.fix) await context.addInitScript(() => { globalThis.__armPoseFix = false; });
    const page = await context.newPage();
    const errs = [], warns = [];
    page.on('pageerror', (e) => errs.push('pageerror: ' + String(e.message).slice(0, 300)));
    page.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text().slice(0, 300)); else if (m.type() === 'warning' && /characters\]/.test(m.text())) warns.push(m.text().slice(0, 160)); });
    page.on('requestfailed', (r) => errs.push('requestfailed: ' + r.url().slice(0, 160) + ' ' + (r.failure()?.errorText || '')));
    const rec = { pass, label: info.label, header: info.header, fix: info.fix, started: new Date().toISOString(), shots: [], steps: [], failed: [] };
    const step = (s) => { rec.steps.push(s); console.log(`[${pass}] ${s}`); };
    try {
      const t0 = Date.now();
      await page.goto(`http://127.0.0.1:${PORT}/game.html`, { waitUntil: 'commit', timeout: 120000 });
      await page.waitForSelector('#hq-gate button', { timeout: 180000 });
      if (await page.$('#hq-gate input[name=date]')) {
        const vis = await page.$eval('#hq-gate input[name=date]', (e) => e.offsetParent !== null).catch(() => false);
        if (vis) { await page.fill('#hq-gate input[name=date]', '1994-05-12'); await page.click('#hq-gate button[type=submit]'); }
      }
      const go = page.locator('#hq-gate button', { hasText: /Mặc phẩm phục|Bước qua cổng/ });
      await go.first().waitFor({ timeout: 30000 });
      await go.first().click();
      await page.waitForFunction(() => !!window.__hq?.renderer && document.getElementById('hq-loading')?.hidden === true, null, { timeout: 300000 });
      rec.loadedMs = Date.now() - t0;
      step(`vào game sau ${rec.loadedMs} ms`);
      await page.waitForTimeout(2500);
      await page.evaluate(() => document.querySelectorAll('.hq-tut, .hq-digest, .hq-toast').forEach((e) => e.remove()));
      // «đạo diễn» trong trang: marker cổ tay + thư viện thế + wrapper
      rec.director = await page.evaluate(async () => {
        const hq = window.__hq, R = hq.renderer;
        const AF = await import('/src/game/facegen/apply-face.js'), FL = await import('/src/game/flight-poses.js'), IP = await import('/src/game/impact/impact-poses.js');
        let T3 = null; try { const res = performance.getEntriesByType('resource').map((e) => e.name); T3 = await import(res.find((u) => /\/deps\/three\.js/.test(u)) || 'three'); } catch (e) { T3 = null; }
        const D = { hq, R, AF, FL, IP, npc: null };
        if (T3) {
          const mk = () => { const m = new T3.Mesh(new T3.SphereGeometry(0.014, 14, 10), new T3.MeshBasicMaterial({ color: 0xff2020, depthTest: false, transparent: true, opacity: 0.92 })); m.renderOrder = 9999; m.frustumCulled = false; R.scene.add(m); return m; };
          D.marks = [mk(), mk()]; D.markCh = null;
          const tick = () => { const ch = D.markCh; for (let i = 0; i < 2; i++) { const b = ch && ch.bone(i ? 'LeftHand' : 'RightHand'); D.marks[i].visible = !!b; if (b) b.getWorldPosition(D.marks[i].position); } requestAnimationFrame(tick); };
          requestAnimationFrame(tick);
        }
        const mkB = (name) => { const B = IP.createPoseBlender(); if (name === 'fall') B.setFall(true); else B.play(name, 1e6); B.update(name === 'fall' ? 1 : 0); return B; };
        D.blender = {}; for (const n of ['headHold', 'braceWall', 'brace', 'fall', 'kneeDeep']) D.blender[n] = mkB(n);
        D.markCh = null;
        D.measure = (ch) => {
          ch.obj.updateMatrixWorld(true);
          const L = (n) => { const b = ch.bone(n); if (!b) return null; const p = b.getWorldPosition(new b.position.constructor()); return ch.obj.worldToLocal(p).toArray(); };
          const o = { R: L('RightHand'), L: L('LeftHand'), head: L('Head'), hips: L('Hips'), kneeR: L('RightLeg'), kneeL: L('LeftLeg'), elbowR: L('RightForeArm'), elbowL: L('LeftForeArm'), sip: globalThis.__sip ?? null };
          o.d = { headR: o.R && o.head ? Math.hypot(o.R[0] - o.head[0], o.R[1] - o.head[1], o.R[2] - o.head[2]) : null };
          return o;
        };
        D.cam = (ch, dist, lift, fv, lookH, k = 0.62, back = false) => {
          ch.obj.updateMatrixWorld(true);
          const p = ch.obj.position, ry = ch.obj.rotation.y, f = [Math.sin(ry), 0, Math.cos(ry)], r = [Math.cos(ry), 0, -Math.sin(ry)];
          const s = back ? -1 : 1;
          R.camera.fov = fv; R.camera.updateProjectionMatrix();
          R.setDebugCam({ pos: [p.x + (f[0] * s + r[0] * k) * dist, p.y + lookH + lift, p.z + (f[2] * s + r[2] * k) * dist], look: [p.x, p.y + lookH, p.z] });
        };
        window.__D = D;
        const ONCE = new Set(['bow', 'wave', 'hello', 'pick', 'agree', 'scratch', 'hip', 'listen', 'shrug', 'pickup', 'rub']); D.once = ONCE; // clip một lần: không ghim
        const wrap = (h) => {
          if (!h || h.__wrapped) return;
          h.__wrapped = true;
          const u = h.update, s = h.seat;
          // nền hoạt ảnh GHIM ở giữa chu kỳ (trừ clip một lần — phải chạy hết), để ba lượt chụp cùng một tư thế nền
          const pin = () => { for (const [k, a] of Object.entries(h.actions)) if (a.isRunning() && !ONCE.has(k)) a.time = 0.5 * a.getClip().duration; };
          h.update = (dt) => { pin(); u(dt); const f = globalThis.__heroPoseFn; if (f) f(h, performance.now() / 1000); };
          h.seat = (mode, t, y) => { const r = s(mode, t, y); globalThis.__sip = r; return r; };
        };
        setInterval(() => {
          const hq = D.hq;
          if (hq.player.look !== 'hero_f') hq.player.look = 'hero_f';
          if (D.seat) { hq.player.sitting = true; hq.player.seatPose = D.seat.pose; hq.player.seatY = D.seat.y; }
          const c = D.AF.playerCharacter();
          if (c && c.id === 'hero_f' && c !== D.hero) { wrap(c); D.hero = c; D.markCh = c; }
        }, 150);
        return { three: !!T3, marks: !!D.marks };
      });
      // ---- người chơi hero_f
      // chụp: đợi tư thế ổn → đặt camera theo hướng NHÂN VẬT lúc ấy → ghi số đo → chụp (nền hoạt ảnh được ghim ở wrapper: cùng thế nền ở cả ba lượt)
      const shoot = async (rig, pose, waitMs, cam) => {
        await page.waitForTimeout(waitMs);
        await page.evaluate(() => { document.querySelectorAll('.hq-tut, .hq-digest, .hq-toast, [class*="digest"], [class*="toast"], [class*="hq-prompt"], [class*="hq-tut"]').forEach((e) => { const r = e.getBoundingClientRect(); if (r.width > 40 && r.height > 20 && r.top > 20 && r.top < 640 && r.left > 120 && r.right < 1160) e.remove(); }); });
        await page.evaluate(([c, who]) => { const D = window.__D; D.cam(who === 'hero' ? D.hero : D.npc.ch, ...c); }, [cam, rig === 'hero_f' ? 'hero' : 'npc']);
        await page.waitForTimeout(140);
        const m = await page.evaluate(() => { const D = window.__D; return D.measure(D.markCh); });
        const f = path.join(OUT, `${pass}_${rig}_${pose}.jpg`);
        fs.writeFileSync(f, await page.screenshot({ type: 'jpeg', quality: 91, clip: CLIP }));
        rec.shots.push({ rig, pose, file: path.basename(f), m });
        console.log(`   ${pass} · ${rig} · ${pose}: cổ tay R → đầu ${cm(m.d.headR)} cm · cao đất ${cm(m.R?.[1])} cm`);
      };
      const setNpcPose = (src) => page.evaluate((s) => { globalThis.__npcPoseFn = s ? new Function('ch', 't', s) : null; }, src);
      const setHeroPose = (name) => page.evaluate((n) => {
        const D = window.__D, h = D.hero; if (!h) return;
        if (h.__unseatOff) { h.unseat = h.__unseat0; h.__unseatOff = false; }
        globalThis.__heroPoseFn = null;
        D.seat = null; D.hq.player.sitting = false; D.hq.player.seatPose = null;
        if (!n) return;
        const P = D.poses[n]; if (!P) return;
        if (P.kind === 'fly') {
          const p = D.FL.poseOf(P.mount, P.s);
          if (p.seat) { h.__unseat0 = h.unseat; h.unseat = () => {}; h.__unseatOff = true; } // thế có seat: game gọi hero.unseat() sau update → tạm vô hiệu
          globalThis.__heroPoseFn = (c) => c.pose(p, 1.0);   // t cố định: nhấp chén của seat('tea') luôn ở lúc hạ (so sánh được giữa các lượt)
        } else if (P.kind === 'imp') { const B = D.blender[P.name]; globalThis.__heroPoseFn = (c, t) => { const q = B.pose(0); if (q) c.pose(q, 0); }; }
        else if (P.kind === 'npcReal') globalThis.__heroPoseFn = (c, t) => c.hold(t);   // hold(t): đúng như render3d gọi ngay sau update
      }, name);

      if (RIGS.includes('hero_f')) {
        await page.evaluate((poses) => { window.__D.poses = poses; }, POSE);
        const sw = await page.evaluate(async () => {
          const D = window.__D, hq = D.hq;
          hq.player.look = 'hero_f';
          let h = null;
          for (let i = 0; i < 600 && !h; i++) { const c = D.AF.playerCharacter(); if (c && c.id === 'hero_f') h = c; else await new Promise((r) => setTimeout(r, 100)); }
          if (!h) return { error: 'không dựng được hero_f' };
          globalThis.__charLod = false;
          return { id: h.id, lod: h.lodState() };
        });
        step('hero_f: ' + JSON.stringify(sw));
        if (sw.error) throw new Error(sw.error);
        await page.waitForFunction(() => { const D = window.__D; return !!(D.hero && D.hero.lodState().nearState === 'ready'); }, null, { timeout: 90000 }).catch(() => {});
        for (const pose of (ONLY === 'all' ? LIST.hero : ONLY.split(','))) {
          const P = POSE[pose]; if (!P) continue;
          const cam = P.cam;
          const realSeat = P.kind === 'seat' || P.kind === 'chair';
          await setHeroPose(realSeat ? null : pose);
          if (realSeat) await page.evaluate(([kind, mode, y]) => { const D = window.__D, p = D.hq.player; const sp = kind === 'chair' ? 'chair' : mode === 'calm' ? 'cushion' : 'tea'; p.sitting = true; p.seatPose = sp; p.seatY = y; D.seat = { pose: sp, y }; }, [P.kind, P.mode, P.kind === 'chair' ? 0.45 : 0.14]);
          // đúng nhịp nhấp: chờ sip tới mức cần (ph 0..1 của chu kỳ 7,5 s) rồi chụp ngay
          if (P.kind === 'seat' && P.mode === 'tea') await page.waitForFunction((want) => { const s = globalThis.__sip; return typeof s === 'number' && (want ? s >= 0.999 : s <= 0.001); }, P.sip === 1, { timeout: 20000 }).catch(() => {});
          else if (!realSeat) await page.waitForFunction(() => { const D = window.__D, c = D.hero && D.hero.clipNow(); return !!(D.hero && D.hero.lodState().nearState === 'ready') && (!c || !D.once.has(c[0])); }, null, { timeout: 12000 }).catch(() => {}); // clip một lần (vẫy / cúi) chạy hết rồi mới chụp
          await shoot('hero_f', pose, P.kind === 'seat' ? 60 : 900, cam);
        }
        await page.evaluate(() => { const D = window.__D; globalThis.__heroPoseFn = null; D.hq.player.sitting = false; D.hq.player.seatPose = null; });
      }
      // ---- NPC theo rig
      for (const rig of RIGS.filter((r) => r !== 'hero_f')) {
        const pick = await page.evaluate(async (rig) => {
          const D = window.__D, hq = D.hq, R = D.R, C = R.citizens;
          if (!C || !C.list) return { error: 'window.__hq.renderer.citizens.list không có' };
          let TR = null; try { TR = await import('/src/game/terrain.js'); } catch { TR = null; }
          const all = C.list.filter((n) => n.look === rig), cands = all.filter((n) => n.pose !== 'sit' && !n.indoor).sort((a, b) => String(a.id).localeCompare(String(b.id)));
          const walkers = cands.filter((n) => Array.isArray(n.path) && n.path.length >= 2);
          const n = walkers[0] || cands[0];
          if (!n) return { error: `không có NPC ngoài trời nào dùng rig ${rig}`, total: C.list.length, same: all.length };
          const gy = (x, z) => (TR && R.groundY ? R.groundY(x, z, TR.heightAt(x, z) + 1) : TR ? TR.heightAt(x, z) : 0);
          hq.player.sitting = false; hq.player.seatPose = null;
          hq.api.travel(n.x + 2.0, n.z + 1.4, 'đo ảnh tư thế');
          return { id: n.id, name: n.name, role: n.role, look: n.look, sameRig: all.length, list: C.list.length, x: +n.x.toFixed(1), z: +n.z.toFixed(1), gy: +gy(n.x, n.z).toFixed(2), pose: n.pose };
        }, rig);
        step(`NPC ${rig}: ` + JSON.stringify(pick));
        if (pick.error) { rec.failed.push(pick.error); bad++; continue; }
        await page.waitForTimeout(5000);
        await page.waitForFunction((id) => { const n = window.__hq.renderer.citizens.list.find((q) => q.id === id); return !!(n && n.ch && n.ch.lodState().nearState === 'ready'); }, pick.id, { timeout: 120000 }).catch(() => {});
        const fr = await page.evaluate((id) => {
          const D = window.__D, n = D.R.citizens.list.find((q) => q.id === id);
          if (!n || !n.ch) return { error: 'NPC không xuất hiện' };
          const ch = n.ch;
          n.__pose0 = n.pose; n.wait = 1e9; n.moving = false; n.greeted = true;   // đứng yên nghỉ (nhánh «nghỉ ở đầu mút»), không chào; pose lạ để game không tự gọi hold()
          n.pose = 'stand';
          if (!ch.__wrapped) { ch.__wrapped = true; const u = ch.update, ONCE = window.__D.once; ch.update = (dt) => { for (const [k, a] of Object.entries(ch.actions)) if (a.isRunning() && !ONCE.has(k)) a.time = 0.5 * a.getClip().duration; u(dt); const f = globalThis.__npcPoseFn; if (f) f(ch, performance.now() / 1000); }; } // nền ghim giữa chu kỳ như hero (clip một lần vẫn chạy hết)
          D.npc = n; D.markCh = ch;
          return { lod: ch.lodState(), clip: ch.clipNow(), sit: ch.has('sit') };
        }, pick.id);
        step(`   sẵn: ` + JSON.stringify(fr));
        if (fr.error) { rec.failed.push(fr.error); bad++; continue; }
        // để clip chào một lần (cúi / vẫy — cúi cả thân trên) chạy hết rồi mới chụp
        await page.waitForFunction(() => { const D = window.__D, c = D.npc && D.npc.ch.clipNow(); return !!(D.npc && D.npc.ch.lodState().nearState === 'ready') && (!c || !['bow', 'wave', 'hello', 'pick', 'agree', 'scratch', 'hip', 'listen', 'shrug', 'pickup', 'rub'].includes(c[0])); }, null, { timeout: 60000 }).catch(() => {});
        await page.waitForTimeout(600);
        for (const pose of (ONLY === 'all' ? LIST.npc : ONLY.split(','))) {
          const P = POSE[pose]; if (!P) continue;
          await page.evaluate((src) => { const n = window.__D.npc; n.wait = 1e9; n.moving = false; globalThis.__npcPoseFn = src ? new Function('ch', 't', src) : null; }, P.kind === 'npcReal' ? 'ch.hold(t)' : P.kind === 'seat' ? `ch.seat('${P.mode}', ${P.sip === 1 ? 5.4 : 1.0})` : P.kind === 'chair' ? 'ch.chairSit(0.45, 1.0)' : null);
          await shoot(rig, pose, 1100, P.cam);
        }
        await setNpcPose(null);
        await page.evaluate(() => { const D = window.__D; if (D.npc) { D.npc.wait = 0; D.npc.pose = D.npc.__pose0; D.npc.ch.unseat(); } });
      }
      rec.glbs = await page.evaluate(() => performance.getEntriesByType('resource').filter((e) => /\.glb/.test(e.name) && /^(npc_nu|npc_villager|npc_ba|hero_f)\./.test(e.name.replace(/^.*\/models\//, '').replace(/[?#].*$/, ''))).map((e) => ({ file: e.name.replace(/^.*\/models\//, '').replace(/[?#].*$/, ''), bytes: e.encodedBodySize || e.transferSize || 0 })));
    } catch (e) {
      rec.failed.push('fatal: ' + String(e?.message || e).slice(0, 400)); bad++;
      console.log(`LỖI ngắt [${pass}]: ` + String(e?.message || e).slice(0, 300));
      try { fs.writeFileSync(path.join(OUT, `${pass}_fatal.jpg`), await page.screenshot({ type: 'jpeg', quality: 80 })); } catch { /* ignore */ }
    }
    rec.errors = errs.filter((e) => !NOISE.test(e));
    rec.warns = warns; // «mô hình chưa kéo dài → giữ tư thế cũ» = đúng ở lượt TRƯỚC (rig gốc), bất thường ở GIỮA / SAU
    rec.errorCount = rec.errors.length; if (rec.errorCount) bad++;
    rec.done = new Date().toISOString();
    // chụp bổ sung (--poses / --rigs hẹp) vào cùng nhãn: ghi đè đúng những tư thế đã chụp lại, giữ số đo của các tư thế kia
    const dfile = path.join(OUT, `data-${pass}.json`);
    if (fs.existsSync(dfile) && (flag('--poses', 'all') !== 'all' || RIGS.length < 4)) {
      const old = JSON.parse(fs.readFileSync(dfile, 'utf8'));
      for (const s of old.shots) if (!rec.shots.some((x) => x.rig === s.rig && x.pose === s.pose)) rec.shots.push(s);
      rec.errors = [...(old.errors || []), ...rec.errors]; rec.errorCount = rec.errors.length;
      rec.reshots = (old.reshots || 0) + 1;
    }
    fs.writeFileSync(dfile, JSON.stringify(rec, null, 1));
    console.log(`[${pass}] xong: ${rec.shots.length} ảnh · lỗi trang ${rec.errorCount}` + (rec.errorCount ? ' · ' + rec.errors.slice(0, 4).join(' | ') : '') + ` · cảnh báo「chưa kéo dài」${warns.length}` + ` · mô hình: ${(rec.glbs || []).map((g) => `${g.file}:${g.bytes}`).join(' ')}`);
    await context.close();
  }
} finally { await browser.close(); }
process.exit(bad ? 1 : 0);
