// ============================================================================
//  outfit-r2-probe.mjs — ĐO + CHỤP cho VÒNG 2 sửa trang phục (26/11/2026). CHỈ ĐỌC game (mọi thay đổi trong bộ nhớ trang;
//  chặn /ws, /api, LLM). Cùng một script chạy 2 lần với cùng camera: HQ_TAG=before (mã cũ) và HQ_TAG=after (mã đã sửa /
//  đã móc) → ghép trước|sau. Nhân vật người chơi lấy bằng `playerCharacter()` (facegen/apply-face.js), không tìm theo vị trí.
//
//  HQ_PART=npc,player,trail,hand   HQ_TAG=before|after   HQ_URL (mặc định http://127.0.0.1:5305/game.html)
//  HQ_OUT (mặc định output/flora-char-2026-11-25/audit/outfits/shots-r2/<TAG>)
//    npc    : cụm thử 8 rig lơ lửng 12 m — từng món mũ/tóc/râu × 3 tư thế: (1) đóng băng ở tư thế đứng im t=0 → số đo hình học
//             món đồ so với hộp đầu + ảnh cận; (2) quay đầu VỀ PHÍA camera 55° + cúi 10°; (3) quay đầu LÌA camera 55° (quay đầu
//             nhân tạo, cộng sau hoạt ảnh mỗi khung, không cộng dồn) → sai số «theo đầu» = góc giữa hướng món thật và hướng món
//             nếu quay đúng theo xương Head.
//    player : hero_m / hero_f — mũ/trâm ở 3 tư thế (đứng im · đang chạy · ngồi bồ đoàn) + số đo theo đầu; hero_f thêm búi
//             mặc định, vòng lá; y_menh với Dụng thần Hỏa.
//    trail  : vệt mây / vệt lửa — chạy trên đất + bay thật (phím F của game, nhấc 18 m), desktop 3 góc + điện thoại 390×844;
//             lôi quang — đứng im (3 góc + 3 khung chớp liên tiếp) + điện thoại.
//    hand   : đồ cầm tay khi bay (Ngự Kiếm FS2).
//  Camera cận dùng tiêu cự hẹp (fov 15–24°) để đầu/món đồ lấp khung; fov của game không bị ghi đè (chỉ ghi vào ma trận chiếu).
//  KHÔNG trả Object3D qua page.evaluate (tuần tự hoá cả lưới → trang chết vì hết bộ nhớ): cụm thử trả SỐ THỨ TỰ.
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
const TAG = process.env.HQ_TAG || 'before';
const PART = (process.env.HQ_PART || 'npc,player,trail,hand').split(',').filter(Boolean);
const OUT = path.resolve(ROOT, process.env.HQ_OUT || 'output/flora-char-2026-11-25/audit/outfits/shots-r2', TAG);
const has = (p) => PART.includes(p);
const TURN = Number(process.env.HQ_TURN || 55);                        // góc quay đầu nhân tạo (độ) — vòng 3 dùng 50
const ONLY = (process.env.HQ_ONLY || '').split(',').filter(Boolean);   // giới hạn món (vd HQ_ONLY=npc_hat_scholar,trail_may)

const ROWS = { A: ['hero_m', 'master', 'npc_merchant', 'npc_lao'], B: ['hero_f', 'npc_villager', 'npc_ba', 'npc_nu'] };
const NPC = [ // [món, khoá gear, hàng rig]
  ['npc_hat_scholar', 'head', 'AB'], ['npc_hat_official', 'head', 'AB'], ['npc_hat_guard', 'head', 'AB'], ['npc_hat_daoist', 'head', 'AB'],
  ['npc_hat_conical', 'head', 'A'], ['npc_hair_ribbon', 'head', 'AB'], ['npc_beard_goatee', 'face', 'A'], ['npc_beard_long', 'face', 'A'],
  ['npc_hat_veiled', 'head', 'AB'],                                        // vòng 3: mũ mạng
];
const PL_HEAD = ['non_la', 'dao_quan', 'khan_tran', 'tram_ngoc'];
const TRAILS = (process.env.HQ_TRAILS || 'trail_may,trail_lua,aura_set').split(',').filter(Boolean);   // HQ_TRAILS=trail_menh để soi vệt bản mệnh
const HANDS = ['den_long_tay', 'quat_giay', 'phat_tran'];

async function passGate(page) {
  await page.waitForSelector('#hq-gate button', { timeout: 180000 });
  if (await page.$('#hq-gate input[name=date]')) {
    const vis = await page.$eval('#hq-gate input[name=date]', (e) => e.offsetParent !== null).catch(() => false);
    if (vis) { await page.fill('#hq-gate input[name=date]', '1994-05-12'); await page.click('#hq-gate button[type=submit]'); }
  }
  const go = page.locator('#hq-gate button', { hasText: /Mặc phẩm phục|Bước qua cổng/ });
  await go.first().waitFor({ timeout: 60000 }); await go.first().click();
  // màn «Đang trồng rừng» hiện ra SAU khi bấm → kiểm ngay lúc đó sẽ tưởng đã ẩn; đợi cho nó ẩn ỔN ĐỊNH (2 lần cách 1,5 s)
  await page.waitForTimeout(1500);
  for (let k = 0; k < 60; k++) {
    await page.waitForFunction(() => !!window.__hq?.renderer && document.getElementById('hq-loading')?.hidden === true, null, { timeout: 240000 });
    await page.waitForTimeout(1500);
    if (await page.evaluate(() => !!window.__hq?.renderer && document.getElementById('hq-loading')?.hidden === true && document.getElementById('hq-gate')?.hidden === true)) break;
  }
}

async function install() {
  const W = await import('/src/game/world.js');
  const CHM = await import('/src/game/facegen/apply-face.js');
  const CH = await import('/src/game/characters.js');
  const CS = await import('/src/game/cosmetics.js');
  const NG = await import('/src/game/npc-gear3d.js');
  const H = window.__hq, R = H.renderer, cam = R.camera;
  const V = cam.position.constructor, Q = cam.quaternion.constructor, DEG = Math.PI / 180;
  const A = (window.__r2 = { spec: null, root: null, st: [], frozen: false, hidden: [], hudHidden: [], keep: null });
  Object.assign(A, { CH, CS, NG, V, Q, DEG, W });
  A.hero = () => { const c = CHM.playerCharacter(); return c && c.obj && c.obj.parent ? c.obj : null; };
  const st = document.createElement('style');
  st.textContent = '.hq-stage, #hq-game, .hq-root, #hq-host { height: 100vh !important; max-height: 100vh !important; min-height: 100vh !important; } #hq-canvas { position: fixed !important; inset: 0 !important; width: 100vw !important; height: 100vh !important; }';
  document.head.appendChild(st);
  window.dispatchEvent(new Event('resize'));
  // HUD nằm trong cùng nhánh với canvas (div.hq-stage/nav.hq-dock dưới main#hq-host) → ẩn từng phần tử, bỏ qua tổ tiên của canvas
  A.hud = (show) => {
    for (const e of A.hudHidden) { if (show) e.style.removeProperty('visibility'); else e.style.setProperty('visibility', 'hidden', 'important'); }
    if (show) { A.hudHidden = []; return; }
    const cv = document.querySelector('#hq-canvas'); if (!cv) return;
    const host = cv.closest('main') || cv.parentElement;
    for (const e of host.querySelectorAll('*')) { if (e.contains(cv) || e.tagName === 'SCRIPT' || e.tagName === 'STYLE' || A.hudHidden.includes(e)) continue; e.style.setProperty('visibility', 'hidden', 'important'); A.hudHidden.push(e); }
  };
  A.hud(false);
  A.playerWorld = () => { const p = W.tileToWorld(H.player.x, H.player.y); return { x: p.x, z: p.z, tx: H.player.x, ty: H.player.y }; };
  const bones = new WeakMap();
  A.bones = (root) => { let b = bones.get(root); if (!b) { b = {}; root.traverse((c) => { if (c.isBone && !(c.name in b)) b[c.name] = c; }); bones.set(root, b); } return b; };
  const wp = new V();
  const wpos = (root, name) => { const b = A.bones(root)[name]; return b ? b.getWorldPosition(wp).clone() : null; };
  A.frame = (n = 1) => new Promise((res) => { let k = 0; const f = () => (++k >= n ? res(k) : requestAnimationFrame(f)); requestAnimationFrame(f); });
  A.tw = (n, cap) => new Promise((res) => { const t0 = performance.now(); let k = 0; const f = () => (++k >= n || performance.now() - t0 > cap ? res(k) : requestAnimationFrame(f)); requestAnimationFrame(f); });
  A.wait = (ms) => new Promise((res) => setTimeout(res, ms));
  // tiêu cự hẹp cho ảnh cận: fov của game giữ nguyên trong cam.fov, chỉ ma trận chiếu dùng fov của đề bài
  const KIND_FOV = { head: 15, hand: 18, body: 24 };
  const origUPM = cam.updateProjectionMatrix.bind(cam);
  cam.updateProjectionMatrix = function () { const f = cam.fov; if (A.spec && A.spec.kind && KIND_FOV[A.spec.kind]) cam.fov = KIND_FOV[A.spec.kind]; origUPM(); cam.fov = f; };
  function compute(sp) {
    const root = sp.root || A.root; if (!root) return null;
    let x, y, z; const h = root.rotation.y;
    if (sp.kind === 'head') { const p = wpos(root, 'Head'); if (!p) return null; x = p.x; y = p.y + (sp.dy ?? 0.10); z = p.z; }
    else if (sp.kind === 'hand') { const p = wpos(root, 'RightHand'); if (!p) return null; x = p.x; y = p.y + 0.10; z = p.z; }
    else { const hp = wpos(root, 'Hips') || root.position.clone(); const hd = wpos(root, 'Head'); x = root.position.x; y = hd ? (hp.y + hd.y) / 2 + (sp.dy || 0) : root.position.y + 0.9; z = root.position.z; }
    const th = sp.theta * DEG, D = sp.dist, pi = sp.pitch * DEG;
    const fx = Math.sin(h), fz = Math.cos(h), rx = Math.cos(h), rz = -Math.sin(h);
    const dx = fx * Math.cos(th) + rx * Math.sin(th), dz = fz * Math.cos(th) + rz * Math.sin(th);
    return { pos: [x + dx * D * Math.cos(pi), y + D * Math.sin(pi), z + dz * D * Math.cos(pi)], look: [x, y, z] };
  }
  const orig = cam.updateMatrixWorld;
  cam.updateMatrixWorld = function (force) {
    if (A.spec) { const c = compute(A.spec); if (c) { cam.position.set(c.pos[0], c.pos[1], c.pos[2]); cam.updateMatrix(); cam.matrixWorld.copy(cam.matrix); cam.lookAt(c.look[0], c.look[1], c.look[2]); cam.updateMatrix(); cam.matrixWorld.copy(cam.matrix); if (KIND_FOV[A.spec.kind]) cam.updateProjectionMatrix(); } }
    return orig.call(this, force);
  };
  A.set = (sp, root) => { if (typeof root === 'number') root = A.st[root] ? A.st[root].ch.obj : null; A.root = root || A.hero(); A.spec = sp; if (!sp) { R.setDebugCam(null); cam.updateProjectionMatrix(); return; } const c = compute(sp); if (c) R.setDebugCam({ pos: c.pos, look: c.look }); A.hud(false); };
  A.cleanHud = () => { document.querySelectorAll('.hq-toast, .hq-tut, .hq-digest, .hq-bubble, .hq-travel').forEach((e) => e.remove()); };
  // tia sét: bản ĐÃ MÓC (createBoltFx) chớp ngẫu nhiên 50–140 ms → giữ nguyên một khung đang sáng để chụp; bản CŨ (LineSegments
  // 1 px, chỉ hiện khi sin(t·7,3) > 0,2) → ép hiện mỗi khung ngay trước khi vẽ (kịch bản cũ vẫn ghi lại vị trí ngẫu nhiên mỗi khung)
  A.boltHold = () => {
    const g = R.scene.getObjectByName('giatri'); if (!g) return 'không có giatri';
    let b = null; g.traverse((o) => { if (!b && o.userData && o.userData.outfitBolt) b = o; });
    if (b) { const orig = b.userData.outfitBolt; const st = { held: false }; A._bolt = { b, orig, st }; b.userData.outfitBolt = (t, on) => { if (st.held) return; orig(t, on); if (b.children.filter((c) => c.visible).length >= 8) st.held = true; }; return 'giữ khung sáng (bản mới)'; }
    let ls = null; g.traverse((o) => { if (!ls && o.isLineSegments) ls = o; });
    if (ls) { A._bolt = { b: ls }; R.scene.onBeforeRender = () => { ls.visible = true; }; return 'ép hiện mỗi khung (bản cũ 1 px)'; }
    return 'không thấy tia sét';
  };
  A.boltRelease = () => { if (R.scene.onBeforeRender) R.scene.onBeforeRender = () => {}; const x = A._bolt; if (!x) return; if (x.st) x.st.held = false; };
  // giữ món đang thử sống (nút «Thử 20 giây» của game chỉ giữ 20 s; headless có lúc rất chậm)
  let keepN = 0; (function keepTick() { if (A.keep && (++keepN % 8) === 0) { try { H.api.previewCos(A.keep.slot, A.keep.id); } catch (e) { /* ignore */ } } requestAnimationFrame(keepTick); })();
  // --- «băng chuyền» chạy qua lại quanh một điểm: giữ phím game, lật hướng khi chạm giới hạn hoặc đâm vào vật chắn (đứng yên > 14 khung)
  A.p0 = null; A.tread = null; A.treadTok = null; A.leg = 0; A.K = ['d', 'u'];
  A.runStart = (axis = 'z', half = 7) => {
    A.runEnd();
    A.p0 = A.playerWorld(); A.axis = axis; A.TREAD_HALF = half; A.leg = 1; A.stall = 0; A.lastD = null; A.flips = 0;
    const K = (A.K = axis === 'x' ? ['r', 'l'] : ['d', 'u']);
    const along = (p) => (axis === 'x' ? p.x - A.p0.x : p.z - A.p0.z);
    H.keys.add(K[0]);
    const token = (A.treadTok = {});
    A.tread = (async () => {
      while (A.treadTok === token) {
        const d = along(A.playerWorld());
        A.stall = A.lastD != null && Math.abs(d - A.lastD) < 0.004 ? A.stall + 1 : 0;
        A.lastD = d;
        if ((A.leg > 0 && (d > half || A.stall > 14)) || (A.leg < 0 && (d < -half || A.stall > 14))) {
          H.keys.delete(K[A.leg > 0 ? 0 : 1]); A.leg = -A.leg; H.keys.add(K[A.leg > 0 ? 0 : 1]); A.stall = 0; A.flips++;
        }
        await A.frame(1);
      }
      if (A.treadTok === token) { H.keys.delete(K[0]); H.keys.delete(K[1]); }
    })();
    return A.p0;
  };
  A.treadInfo = () => { const p = A.playerWorld(); return A.p0 ? { leg: A.leg, dx: +(p.x - A.p0.x).toFixed(2), dz: +(p.z - A.p0.z).toFixed(2), keys: [...H.keys].join(''), flips: A.flips, moving: !!H.player.moving } : null; };
  /** đợi tới lúc đang di chuyển TIẾN, cách tâm 0,4–2,6 m (khung hình chụp rơi vào giữa chặng tiến); tối đa capMs */
  A.treadArm = async (capMs = 3000) => {
    if (!A.tread) A.runStart();
    const t0 = performance.now();
    for (let i = 0; i < 600 && performance.now() - t0 < capMs; i++) {
      const t = A.treadInfo(); const d = A.axis === 'x' ? t.dx : t.dz;
      if (t.leg === 1 && d > 0.4 && d < 2.6) return t;
      await A.frame(1);
    }
    return A.treadInfo();
  };
  A.runEnd = async () => { const t = A.tread; A.treadTok = null; A.tread = null; A.leg = 0; H.keys.delete('r'); H.keys.delete('l'); H.keys.delete('d'); H.keys.delete('u'); if (t) await t.catch(() => {}); return { ok: true }; };
  // bay ĐÚNG cách của game (phím F: nhấc 18 m); nếu phím không ăn thì cờ trực tiếp
  A.fly = async (on) => { H.state.vip = { until: Date.now() + 86400000 }; if (!!H.player.flying !== on) { document.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyF', key: 'f', bubbles: true })); await A.wait(300); if (!!H.player.flying !== on) H.player.flying = on; } await A.wait(on ? 2600 : 1500); await A.tw(8, 3000); return { flying: !!H.player.flying, alt: H.player.alt }; };
  // --- số đo ---
  const qAng = (a, b) => { const d = a.clone().multiply(b.clone().invert()); return +(2 * Math.acos(Math.min(1, Math.abs(d.w))) / DEG).toFixed(2); };
  A.qAng = qAng;
  const inGear = (m) => { for (let p = m; p; p = p.parent) if (p.name === 'hq-npc-gear') return true; return false; };   // đồ NPC đeo (mũ/râu) — không tính vào tóc/da
  const eachVert = (obj, fn, skipGear = false) => { const v = new V(); obj.traverse((m) => { if (skipGear && inGear(m)) return; if (m.isSkinnedMesh) { if (!m.visible) return; m.skeleton.update(); } else if (!m.isMesh) return; const pos = m.geometry.attributes.position, step = Math.max(1, Math.floor(pos.count / 2600)); for (let i = 0; i < pos.count; i += step) { if (m.isSkinnedMesh) m.getVertexPosition(i, v); else v.fromBufferAttribute(pos, i); fn(v.applyMatrix4(m.matrixWorld)); } }); };
  const inv4 = new (cam.matrix.constructor)();
  const r3 = (x) => +x.toFixed(3), c1 = (x) => +x.toFixed(1);
  /** hình học món đồ NPC + hộp đầu trong KHUNG NHÂN VẬT (đứng im t=0), tất cả so với xương Head: x = phải, y = lên, z = trước */
  A.npcFit = (root, id) => {
    root.updateMatrixWorld(true); inv4.copy(root.matrixWorld).invert();
    const b0 = A.bones(root); const hl = b0.Head.getWorldPosition(new V()).applyMatrix4(inv4);
    const hv = []; eachVert(root, (w) => { hv.push(w.clone().applyMatrix4(inv4)); }, true);
    let top = -1e9; for (const v of hv) { const dx = v.x - hl.x, dz = v.z - hl.z; if (Math.abs(dx) < 0.16 && Math.abs(dz) < 0.16 && v.y - hl.y > 0.02 && v.y - hl.y < 0.5 && v.y > top) top = v.y; }
    let n = 0, cx = 0, cz = 0, front = -1e9, back = 1e9, chin = 1e9, brow = -1e9;
    for (const v of hv) {
      const dx = v.x - hl.x, dz = v.z - hl.z, dy = v.y - hl.y, r2 = dx * dx + dz * dz;
      if (dy > 0.02 && dy < 0.5 && v.y > top - 0.025 && r2 < 0.0121) { n++; cx += v.x; cz += v.z; }               // tâm đỉnh trục: trung bình các đỉnh cách đỉnh tóc < 2,5 cm
      if (dy > -0.12 && dy < 0.24 && r2 < 0.0081) { if (v.z > front) front = v.z; if (v.z < back) back = v.z; }        // hộp đầu quanh trục xương: mép trước / sau
      if (dy > 0.02 && dy < 0.09 && r2 < 0.0081 && v.z > brow) brow = v.z;                                               // trán
    }
    if (front > -1e8) for (const v of hv) { const dx = v.x - hl.x, dz = v.z - hl.z, dy = v.y - hl.y; if (dx * dx + dz * dz < 0.0025 && dy > -0.17 && dy < 0.03 && v.z > front - 0.03 && v.y < chin) chin = v.y; }   // đáy cằm
    const Hh = { headHCm: b0.head_end ? c1(b0.head_end.getWorldPosition(new V()).applyMatrix4(inv4).distanceTo(hl) * 100) : null, hairTopCm: top > -1e8 ? c1((top - hl.y) * 100) : null, crownXZ: n ? [r3(cx / n - hl.x), r3(cz / n - hl.z)] : null, frontCm: front > -1e8 ? c1((front - hl.z) * 100) : null, backCm: back < 1e8 ? c1((back - hl.z) * 100) : null, browCm: brow > -1e8 ? c1((brow - hl.z) * 100) : null, chinCm: chin < 1e8 ? c1((chin - hl.y) * 100) : null };
    const grp = root.getObjectByName('hq-npc-gear'); const part = grp && grp.children.find((c) => c.name === 'gear_' + id);
    const P = { ok: !!part };
    if (part) {
      const o = part.getWorldPosition(new V()).applyMatrix4(inv4); P.originCm = [c1((o.x - hl.x) * 100), c1((o.y - hl.y) * 100), c1((o.z - hl.z) * 100)]; P.scale = part.scale.toArray().map(r3);
      const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9]; let rim = 1e9;
      eachVert(part, (w) => { const v = w.applyMatrix4(inv4); const a = [v.x, v.y, v.z]; for (let k = 0; k < 3; k++) { if (a[k] < mn[k]) mn[k] = a[k]; if (a[k] > mx[k]) mx[k] = a[k]; } if ((v.x - o.x) ** 2 + (v.z - o.z) ** 2 < 0.0081 && v.y < rim) rim = v.y; });
      P.bboxCm = [mn[0] - hl.x, mn[1] - hl.y, mn[2] - hl.z, mx[0] - hl.x, mx[1] - hl.y, mx[2] - hl.z].map((x) => c1(x * 100));   // [trái, đáy, sau, phải, đỉnh, trước]
      P.rimAboveHairCm = top > -1e8 && rim < 1e8 ? c1((rim - top) * 100) : null;                                      // mép TRONG của mũ (điểm thấp nhất trong bán kính 9 cm quanh trục món) − đỉnh tóc
    }
    return { head: Hh, part: P };
  };
  /** mốc đầu do npc-gear3d.js đo (đỉnh sọ / miệng / búi), đổi về khung nhân vật, cm so với xương Head */
  A.probeMarks = (root) => {
    const pr = A.NG.getHeadProbe ? A.NG.getHeadProbe(root) : null; if (!pr) return null;
    const b = A.bones(root).Head, hq = b.getWorldQuaternion(new Q()); const r1 = (x) => +x.toFixed(1);
    const at = (l) => l.clone().applyQuaternion(hq).multiplyScalar(100).toArray().map(r1);
    return { crown: at(pr.crownL), mouth: at(pr.mouthL), knot: pr.knotL ? at(pr.knotL) : null, headW: r1(pr.headW * 100), verts: pr.verts, big: !!pr.big,
      centre: at(pr.centreL), browAbs: r1((pr.centreL.dot(pr.upL) + pr.browU) * 100), bandAbs: r1((pr.centreL.dot(pr.upL) + pr.bandU) * 100), outline: Array.isArray(pr.band?.pts) ? pr.band.pts.length : 0, bandR: r1(pr.band.rx * 100), alt: pr.alt === true };
  };
  A.gearQ = (root, id) => { const grp = root.getObjectByName('hq-npc-gear'); const part = grp && grp.children.find((c) => c.name === 'gear_' + id); return part ? part.getWorldQuaternion(new Q()) : null; };
  A.headQ = (root) => A.bones(root).Head.getWorldQuaternion(new Q());
  A.headYaw = (root) => { const b = A.bones(root); if (!b.headfront || !b.Head) return 0; const h = b.Head.getWorldPosition(new V()); const d = b.headfront.getWorldPosition(new V()).sub(h); d.applyQuaternion(root.getWorldQuaternion(new Q()).invert()); return Math.atan2(d.x, d.z); };
  /** món head của NGƯỜI CHƠI (nhóm «outfit»): (quaternion, đáy − đỉnh tóc) */
  A.plHead = () => {
    const root = A.hero(); if (!root) return null; const g = R.scene.children.find((o) => o.name === 'outfit'); const hp = g && g.children[0]; if (!hp) return null;
    root.updateMatrixWorld(true); inv4.copy(root.matrixWorld).invert();
    const hl = A.bones(root).Head.getWorldPosition(new V()).applyMatrix4(inv4);
    let top = -1e9; eachVert(root, (w) => { const v = w.applyMatrix4(inv4); if (Math.abs(v.x - hl.x) < 0.16 && Math.abs(v.z - hl.z) < 0.16 && v.y - hl.y > 0.02 && v.y - hl.y < 0.5 && v.y > top) top = v.y; });
    hp.updateMatrixWorld(true); let mnY = 1e9; eachVert(hp, (w) => { const v = w.applyMatrix4(inv4); if (v.y < mnY) mnY = v.y; });
    return { q: hp.getWorldQuaternion(new Q()), hq: A.headQ(root), gapCm: top > -1e8 ? c1((mnY - top) * 100) : null, head: hl.toArray().map(r3) };
  };
  // --- cụm thử NPC ---
  A.hidePlayer = (on) => { for (const o of A.hidden) o.visible = true; A.hidden = []; if (!on) return; for (const o of R.scene.children) if ((o === A.hero() || o.name === 'outfit' || o.name === 'giatri' || o.name === 'giatri-trail') && o.visible) { o.visible = false; A.hidden.push(o); } };
  A.stBuild = async (list) => {
    A.hidePlayer(true);
    for (const s of A.st) { R.scene.remove(s.ch.obj); s.ch.dispose(); }
    A.st = []; const out = [];
    for (const d of list) {
      let ch = null;
      try { ch = await CH.createCharacter(d.rig, { gear: d.gear || null }); } catch (e) { out.push({ err: String(e && e.stack || e).slice(0, 400) }); continue; }
      if (!ch) { out.push(null); continue; }
      ch.obj.position.set(d.x, R.groundY(d.x, d.z, 1) + 12, d.z); R.scene.add(ch.obj); A.st.push({ ch, rig: d.rig, id: d.id, turn: null, ref: null, qPureLocal: null }); out.push(A.st.length - 1);   // CHỈ trả số thứ tự
    }
    const near = (o) => { let ok = false; o.traverse((c) => { if (!ok && c.isSkinnedMesh && c.visible) { const g = c.geometry; if ((g.index ? g.index.count : g.attributes.position.count) / 3 > 6000) ok = true; } }); return ok; };
    const tB = performance.now();
    const gearReady = (s) => !!s.ch.obj.getObjectByName('hq-npc-gear')?.children.length;
    for (let i = 0; i < 3000 && performance.now() - tB < 45000 && !A.st.every((s) => near(s.ch.obj) && gearReady(s)); i++) { await A.frame(1); if (i % 20 === 0) for (const s of A.st) s.ch.update(0.016); }
    for (let i = 0; i < 30; i++) { for (const s of A.st) s.ch.update(0.016); } await A.tw(10, 2500);
    return out;
  };
  A.headDir = (o) => { const b = A.bones(o); if (!b.headfront || !b.Head) return null; const d = b.headfront.getWorldPosition(new V()).sub(b.Head.getWorldPosition(new V())); return d.applyQuaternion(o.getWorldQuaternion(new Q()).invert()).normalize(); };
  // đóng băng ở khung ĐỨNG IM THẰNG của hoạt ảnh: quét 41 mốc thời gian của clip, chọn mốc có hướng đầu gần TRUNG BÌNH nhất (t=0 nhiều rig
  // đang gục đầu; ~1,2 s nhiều rig đang nhìn nghiêng) → tư thế đứng im tự nhiên, tất định theo rig
  A.stFreeze = () => {
    A.frozen = true;
    for (const s of A.st) {
      s.turn = null; const n = s.ch.clipNow(); const a = n && s.ch.actions[n[0]];
      if (a && a.getClip) {
        const dur = a.getClip().duration || 1, dirs = [];
        for (let k = 0; k <= 40; k++) { a.time = dur * k / 40; s.ch.update(0); s.ch.update(0); s.ch.obj.updateMatrixWorld(true); dirs.push(A.headDir(s.ch.obj)); }
        const mean = new V(); for (const d of dirs) if (d) mean.add(d); if (mean.lengthSq() > 1e-6) { mean.normalize(); let bi = 0, bs = 1e9; dirs.forEach((d, k) => { if (!d) return; const sc = 1 - d.dot(mean); if (sc < bs) { bs = sc; bi = k; } }); a.time = dur * bi / 40; }
      }
      s.ch.update(0); s.ch.update(0); s.ch.obj.updateMatrixWorld(true);
      s.ref = { h: A.headQ(s.ch.obj), g: A.gearQ(s.ch.obj, s.id) }; const hb = s.ch.bone('Head'); s.qPureLocal = hb ? hb.quaternion.clone() : null;
    }
  };
  A.stResume = () => { A.frozen = false; };
  // quay đầu khi đang đóng băng: cộng quay vào Head → update(0) để đồ NPC theo đầu → cộng lại (mixer ghi lại tư thế t=0)
  A.turnFrozen = (yaw, pitch = 0, roll = 0) => {
    for (const s of A.st) {
      const b = s.ch.bone('Head'); if (!b || !s.qPureLocal) continue;
      s.turn = yaw == null ? null : new Q().setFromEuler(new (cam.rotation.constructor)(pitch * DEG, yaw * DEG, roll * DEG, 'YXZ'));
      b.quaternion.copy(s.qPureLocal); A.applyTurn(s);                 // cộng quay vào tư thế GỐC (mixer có ghi đè gì đi nữa cũng bỏ)
      s.ch.update(0);                                                   // đồ NPC theo đầu đã quay
      b.quaternion.copy(s.qPureLocal); A.applyTurn(s);                 // mixer vừa ghi lại tư thế gốc → cộng lại
    }
  };
  // sai số «theo đầu»: góc giữa hướng món ĐÓNG và hướng món PHẢI CÓ (xương Head quay từ tư thế gốc đi bao nhiêu thì món quay bấy nhiêu)
  A.followErr = (root, id, ref) => (ref && ref.g && A.gearQ(root, id) && A.headQ(root) ? A.qAng(A.gearQ(root, id), A.headQ(root).multiply(ref.h.clone().invert()).multiply(ref.g)) : null);
  // quay đầu nhân tạo (độ: cúi/ngửa, ngang, nghiêng) quanh trục của nhân vật — cộng SAU hoạt ảnh mỗi khung
  A.setTurn = (yaw, pitch = 0, roll = 0) => { for (const s of A.st) s.turn = yaw == null ? null : new Q().setFromEuler(new (cam.rotation.constructor)(pitch * DEG, yaw * DEG, roll * DEG, 'YXZ')); };
  A.applyTurn = (s) => {
    const b = s.ch.bone('Head'); if (!b || !s.turn) return;
    const P = (b.parent || b).getWorldQuaternion(new Q()); const Aw = s.turn.clone().premultiply(s.ch.obj.getWorldQuaternion(new Q()));
    const L = P.clone().invert().multiply(Aw).multiply(P);          // invert() sửa tại chỗ → phải nhân bản trước khi nối P gốc
    b.quaternion.premultiply(L); b.updateMatrixWorld(true);
  };
  let last = performance.now();
  (function tick() { const now = performance.now(); const dt = Math.min(0.1, (now - last) / 1000); last = now; if (!A.frozen) for (const s of A.st) { try { s.ch.update(dt); } catch (e) { /* ignore */ } } requestAnimationFrame(tick); })();
  return 'ok';
}

const browser = await chromium.launch({ headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] });
const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
await context.addInitScript(() => { const Orig = window.WebSocket; window.WebSocket = function (url, p) { if (p === 'vite-hmr' || p === 'vite-ping') throw new Error('outfit-r2: HMR suppressed'); return p === undefined ? new Orig(url) : new Orig(url, p); }; for (const k of ['CONNECTING', 'OPEN', 'CLOSING', 'CLOSED']) window.WebSocket[k] = Orig[k]; });
for (const p of ['/ws/**', '/api/**', '/zai/**', '/bigmodel/**', '/deepseek/**', '/openai/**', '/nvidia/**', '/groq/**']) await context.route(`**${p}`, (r) => r.abort().catch(() => {})).catch(() => {});
await context.addInitScript(() => { try { localStorage.setItem('huyenquan:quality', 'high'); localStorage.removeItem('huyenquan:autoLow'); } catch (e) { /* ignore */ } });
const page = await context.newPage();
const errs = [];
page.on('pageerror', (e) => errs.push('pageerror: ' + e.message.slice(0, 300)));
page.on('crash', () => { errs.push('CRASH: renderer của trang bị sập'); console.log('CRASH: renderer của trang bị sập'); });
page.on('close', () => console.log('TRANG ĐÓNG'));
page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|WebSocket|HMR suppressed/i.test(m.text())) errs.push('console: ' + m.text().slice(0, 200)); });
const T0 = Date.now();
for (let attempt = 0; ; attempt++) { try { await page.goto(URL_, { waitUntil: 'domcontentloaded', timeout: 150000 }); break; } catch (e) { if (attempt) throw e; console.log('nạp trang chậm — thử lại'); } }
await passGate(page);
await page.evaluate(() => { globalThis.__charLod = false; document.querySelectorAll('.hq-tut, .hq-digest, .hq-toast, .hq-bubble, .hq-travel').forEach((e) => e.remove()); });
await page.evaluate(install);
fs.mkdirSync(OUT, { recursive: true });
const rows = [];
const JL = path.join(OUT, 'metrics.jsonl');
const rec = (o) => { rows.push(o); fs.appendFileSync(JL, JSON.stringify(o) + String.fromCharCode(10)); }; // ghi số đo TĂNG DẦN
const done = (...names) => names.every((nm) => { try { return fs.statSync(path.join(OUT, nm + '.jpg')).size > 20000; } catch (e) { return false; } });
const flatness = async (f) => { try { const s = await sharp(f).stats(); return Math.max(...s.channels.slice(0, 3).map((c) => c.stdev)); } catch (e) { return 0; } };
async function shot(name, spec, root, settle = 3) {
  const f = path.join(OUT, `${name}.jpg`);
  for (let k = 0; k < 5; k++) {
    await page.evaluate(([sp, r]) => { window.__r2.cleanHud(); window.__r2.set(sp, r); }, [spec, root ?? null]);
    if (settle > 0) await page.evaluate((n) => window.__r2.tw(n, 4000), settle);
    await page.screenshot({ path: f, type: 'jpeg', quality: 90 });
    if ((await flatness(f)) >= 2.5) break;
    await page.evaluate(() => window.__r2.tw(8, 3000));
  }
}
const HC = (theta, dist = 1.15, pitch = 4, dy = 0.10) => ({ kind: 'head', theta, dist, pitch, dy });
const BODY = (theta, dist = 4.6, pitch = 20, dy = 0) => ({ kind: 'body', theta, dist, pitch, dy });
const HAND = (theta, dist = 1.6, pitch = 12) => ({ kind: 'hand', theta, dist, pitch });
const ev = (fn, arg) => page.evaluate(fn, arg);
// chờ n khung HOẶC tối đa capMs — máy đang bị tiến trình khác chiếm CPU: chờ đủ số khung sẽ treo gần như không tiến
const frames = (n, capMs = 4000) => ev(([k, c]) => window.__r2.tw(k, c), [n, capMs]);
const state = (patch) => ev((p) => { const A = window.__r2, H = window.__hq; const w = A.CS.wardrobe(H.state); A.keep = null; for (const [s, i] of Object.entries(p)) { if (i == null) { if (A.CS.DEFAULT_EQUIP[s]) w.equipped[s] = A.CS.DEFAULT_EQUIP[s]; else delete w.equipped[s]; } else { if (!w.owned.includes(i)) w.owned.push(i); w.equipped[s] = i; } } H.api.previewCos('frame', 'khung_tron'); }, patch);
const wear = (slot, id) => ev(([s, i]) => { const A = window.__r2; A.keep = i == null ? null : { slot: s, id: i }; if (i == null) window.__hq.api.previewCos('frame', 'khung_tron'); else window.__hq.api.previewCos(s, i); }, [slot, id]);
const home = () => ev(async () => { const A = window.__r2, H = window.__hq; H.keys.clear(); await A.runEnd(); if (H.player.flying) await A.fly(false); if (H.player.sitting) H.api.standUp(); await A.frame(4); H.api.travel(3, 43, 'audit'); await A.wait(2600); await A.tw(16, 4000); H.renderer.setDebugHour(10); H.renderer.setView({ yaw: 0 }); A.cleanHud(); });
const fly = (on) => ev((o) => window.__r2.fly(o), on);
const waitHero = () => ev(async () => { const A = window.__r2; const t0 = performance.now(); while (performance.now() - t0 < 45000) { await A.frame(1); const h = A.hero(); if (h) { let near = false; h.traverse((c) => { if (!near && c.isSkinnedMesh && c.visible) { const g = c.geometry; if ((g.index ? g.index.count : g.attributes.position.count) / 3 > 6000) near = true; } }); if (near) break; } } for (let i = 0; i < 30; i++) await A.frame(1); });
const mobShot = async (name, n = 14) => { await page.setViewportSize({ width: 390, height: 844 }); await frames(n); await ev(() => { window.__r2.set(null); window.__r2.hud(true); window.__r2.cleanHud(); }); await frames(10); await page.screenshot({ path: path.join(OUT, `${name}.jpg`), type: 'jpeg', quality: 90 }); await ev(() => { window.__r2.hud(false); }); await page.setViewportSize({ width: 1280, height: 720 }); await frames(10); };

// ------------------------------------------------------------------ THỬ measureHeadBind TRỰC TIẾP từng rig (HQ_PART=probetest)
if (has('probetest')) {
  const info = await ev(async (list) => {
    const A = window.__r2, NG = A.NG, V = A.V, Q = A.Q;
    await A.stBuild(list);
    const out = [];
    for (const s of A.st) {
      s.ch.obj.updateMatrixWorld(true);
      const b = A.bones(s.ch.obj).Head, hp = b.getWorldPosition(new V()), hq = b.getWorldQuaternion(new Q());
      const r1 = (x) => +x.toFixed(1);
      const meshes = []; s.ch.obj.traverse((o) => { if (o.isSkinnedMesh && o.skeleton) meshes.push(o); });
      for (const m of meshes) {
        m.updateMatrixWorld(true);
        const pr = NG.measureHeadBind(m, 'Head');
        const at = (l) => l.clone().applyQuaternion(hq).multiplyScalar(100).toArray().map(r1);
        out.push({ rig: s.rig, vis: m.visible, verts: m.geometry.attributes.position.count, ok: !!pr, fail: NG.measureHeadBind.lastFail, crown: pr ? at(pr.crownL) : null, mouth: pr ? at(pr.mouthL) : null, knot: pr && pr.knotL ? at(pr.knotL) : null, headW: pr ? r1(pr.headW * 100) : null, v3: pr ? { browU: r1(pr.browU * 100), bandU: r1(pr.bandU * 100), band: Object.fromEntries(Object.entries(pr.band).map(([k, v]) => [k, typeof v === 'number' ? r1(v * 100) : v])), uTop: r1(pr.crownL.dot(pr.upL) * 100), centreUp: r1(pr.centreL.dot(pr.upL) * 100), centreFwd: r1(pr.centreL.dot(pr.fwdL) * 100), knotTopU: r1(pr.knotTopU * 100), mouthUp: r1(pr.mouthL.dot(pr.upL) * 100), mouthFwd: r1(pr.mouthL.dot(pr.fwdL) * 100) } : null, rawCrown: pr ? pr.crownL.toArray().map((x) => +(x * 100).toFixed(1)) : null, rawMouth: pr ? pr.mouthL.toArray().map((x) => +(x * 100).toFixed(1)) : null, up: pr ? pr.upL.toArray().map((x) => +x.toFixed(2)) : null, yaw: +(Math.atan2(2 * (hq.x * hq.w + hq.y * hq.z), 1 - 2 * (hq.y * hq.y + hq.z * hq.z)) * 180 / Math.PI).toFixed(0), pitch: +(Math.asin(Math.max(-1, Math.min(1, 2 * (hq.x * hq.z - hq.w * hq.y)))) * 180 / Math.PI).toFixed(0), ws: m.getWorldScale(new V()).toArray().map(r1) });
        // [vòng 3] soi MẶT thô (so mốc với hình học thật): ứng viên «mũi» nhô trước nhất trong dải tìm mũi · tâm hộp sọ theo trung vị
        // (trước, ngang) của các đỉnh ngay dưới đỉnh sọ · trung vị ngang của dải mặt dưới (cằm–miệng). Toạ độ (lên, trước, ngang) cm theo xương.
        if (pr) {
          const hb = m.skeleton.bones.find((x) => x && x.name === 'Head') || b;                  // cùng một đối tượng xương với phép đo
          const E = pr.upL, F = pr.fwdL, Rr = new V().crossVectors(E, F).normalize(), uT = pr.crownL.dot(E), nF = pr.centreL.dot(F) + 0.10;
          const hP = hb.getWorldPosition(new V()), hR = hb.getWorldQuaternion(new Q()).invert(), P = m.geometry.attributes.position, v = new V();      // world → khung xương Head (MÉT, không nhân scale xương — như measureHeadBind)
          const cand = [], top = { f: [], r: [] }, low = [], dbg = { nHead: 0, dyMin: 9, dyMax: -9 }, prof = {};
          const stp = Math.max(1, Math.floor(P.count / 9000)), si = m.geometry.attributes.skinIndex, sw = m.geometry.attributes.skinWeight;
          const kids = new Set(); for (const q = [hb]; q.length;) { const x = q.pop(); kids.add(x); for (const c of x.children) q.push(c); }
          const isHead = (i) => { let w = 0; for (let k = 0; k < 4; k++) { const bo = m.skeleton.bones[si.getComponent(i, k)]; if (bo && kids.has(bo)) w += sw.getComponent(i, k); } return w >= 0.5; };
          for (let i = 0; i < P.count; i += stp) {
            if (!isHead(i)) continue; dbg.nHead++;
            m.getVertexPosition(i, v); v.applyMatrix4(m.matrixWorld).sub(hP).applyQuaternion(hR);
            { const d0 = v.dot(E); if (d0 < dbg.dyMin) dbg.dyMin = d0; if (d0 > dbg.dyMax) dbg.dyMax = d0; }
            const dy = v.dot(E), f = v.dot(F), r = v.dot(Rr); if (Math.hypot(f, r) > 0.25 || dy < -0.20 || dy > 0.46) continue;
            if (Math.abs(r) < 0.035 && dy > -0.12 && dy < 0.14) { cand.push([+(dy * 100).toFixed(1), +(f * 100).toFixed(1), +(r * 100).toFixed(1)]); const pb = Math.floor(dy * 100); (prof[pb] ||= []).push([f, r, dy]); }
            if (dy > uT - 0.07 && dy < uT - 0.01 && Math.hypot(f, r) < 0.15) { top.f.push(f); top.r.push(r); }
            if (f > nF - 0.045 && f < nF - 0.015 && dy > uT - 0.30 && dy < uT - 0.11) low.push(r);
          }
          cand.sort((x, y) => y[1] - x[1]);
          const med = (a) => { if (!a.length) return null; a.sort((x, y) => x - y); return +(a[Math.floor(a.length / 2)] * 100).toFixed(1); };
          out[out.length - 1].face = { noseCand: cand.slice(0, 6), nCand: cand.length, skullMidF: med(top.f), skullMidR: med(top.r), nTop: top.f.length, faceMidR: med(low), nLow: low.length, dbg: { nHead: dbg.nHead, dyMin: r1(dbg.dyMin * 100), dyMax: r1(dbg.dyMax * 100) },
            prof: Object.keys(prof).map(Number).sort((x, y) => x - y).map((pb) => { const a = prof[pb].sort((x, y) => y[0] - x[0]); return pb + ':' + Math.round(a[0][0] * 100) + '/' + Math.round(a[Math.floor(a.length * 0.02)][0] * 100) + '/' + (a[0][1] * 100).toFixed(0) + '/' + a.length; }).join(' ') };
        }
      }
    }
    return out;
  }, [...ROWS.A, ...ROWS.B].map((rig, i) => ({ rig, id: null, gear: null, x: 3 + (i % 8 - 3.5) * 1.05, z: 39.6 })));
  for (const i of info) console.log('PT', JSON.stringify(i));
}

// ------------------------------------------------------------------ CHẨN ĐOÁN hệ toạ độ bind của rig (HQ_PART=probediag)
if (has('probediag')) {
  const info = await ev(async (list) => {
    const A = window.__r2, V = A.V, Q = A.Q;
    const out = [];
    await A.stBuild(list);
    const r3 = (x) => +x.toFixed(3);
    for (const s of A.st) {
      let best = null; s.ch.obj.traverse((o) => { if (o.isSkinnedMesh && o.skeleton && (!best || o.geometry.attributes.position.count > best.geometry.attributes.position.count)) best = o; });
      if (!best) { out.push({ rig: s.rig, err: 'no skinned mesh' }); continue; }
      const sk = best.skeleton, bones = sk.bones, hi = bones.indexOf(A.bones(s.ch.obj).Head);
      const chain = []; for (let p = best; p && p !== s.ch.obj.parent; p = p.parent) chain.push(p.name || p.type + (p.isBone ? '(bone)' : ''));
      const ibm = hi >= 0 ? sk.boneInverses[hi].clone().invert() : null;
      const p0 = ibm ? new V().setFromMatrixPosition(ibm) : null;
      const q0 = ibm ? new Q().setFromRotationMatrix(ibm) : null;
      // đỉnh theo trọng số Head ≥ 0.5
      const pos = best.geometry.attributes.position, si = best.geometry.attributes.skinIndex, sw = best.geometry.attributes.skinWeight, B = best.bindMatrix;
      const cB = new V(), cR = new V(), mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9]; let n = 0; const v = new V(), v2 = new V();
      const kids = new Set(); const addKids = (b) => { kids.add(b); b.children.forEach(addKids); }; if (hi >= 0) addKids(bones[hi]);
      for (let i = 0; i < pos.count; i++) {
        let w = 0; for (let k = 0; k < 4; k++) { const bi = si.getComponent(i, k); if (bones[bi] && kids.has(bones[bi])) w += sw.getComponent(i, k); }
        if (w < 0.5) continue;
        v.fromBufferAttribute(pos, i); cR.add(v); v2.copy(v).applyMatrix4(B); cB.add(v2); n++;
        const a2 = [v.x, v.y, v.z]; for (let k = 0; k < 3; k++) { if (a2[k] < mn[k]) mn[k] = a2[k]; if (a2[k] > mx[k]) mx[k] = a2[k]; }
      }
      if (n) { cR.multiplyScalar(1 / n); cB.multiplyScalar(1 / n); }
      const names = ['LeftHand', 'RightHand', 'head_end', 'headfront', 'neck'].map((nm) => { const i = bones.findIndex((b) => b && b.name === nm); if (i < 0) return nm + ':—'; const p = new V().setFromMatrixPosition(sk.boneInverses[i].clone().invert()); return nm + ':' + p.toArray().map(r3).join(','); });
      const hnow = A.bones(s.ch.obj).Head.getWorldPosition(new V()), hw = s.ch.obj.getWorldPosition(new V());
      const scl = []; for (let p = best; p; p = p.parent) scl.push(`${p.name || p.type}:local ${p.scale.toArray().map(r3).join(',')}·world ${p.getWorldScale(new V()).toArray().map(r3).join(',')}`);
      const hb = A.bones(s.ch.obj).Head; const ib = sk.boneInverses[hi] ? sk.boneInverses[hi].clone().invert() : null; const bd = new V(); if (ib) ib.decompose(new V(), new Q(), bd);
      const diag = (m) => [m.elements[0], m.elements[5], m.elements[10]].map(r3).join(',');
      out.push({ rig: s.rig, scales: scl, headWorld: hb.getWorldScale(new V()).toArray().map(r3), headBindScale: bd.toArray().map(r3), meshMwDiag: diag(best.matrixWorld), rootMwDiag: diag(s.ch.obj.matrixWorld), mesh: best.name, verts: pos.count, chain: chain.join('<'), bindIsIdentity: B.equals(B.clone().identity()), p0: p0 ? p0.toArray().map(r3) : null, q0: q0 ? q0.toArray().map(r3) : null, headVerts: n, centroidRaw: cR.toArray().map(r3), centroidB: cB.toArray().map(r3), bboxRawMin: mn.map(r3), bboxRawMax: mx.map(r3), bones: names, headNowRelRoot: hnow.sub(hw).toArray().map(r3) });
    }
    return out;
  }, [...ROWS.A, ...ROWS.B].map((rig, i) => ({ rig, id: null, gear: null, x: 3 + (i % 8 - 3.5) * 1.05, z: 39.6 })));
  for (const i of info) console.log('PD', JSON.stringify(i));
}

// ------------------------------------------------------------------ HÌNH DẠNG CÁC MÓN ĐỒ NPC TRONG GLB (HQ_PART=gearinfo): hộp trong toạ độ riêng + mặt cắt mép
if (has('gearinfo')) {
  const info = await ev(async () => {
    const AM = await import('/src/game/assets.js');
    const g = await AM.loadModel('npc-gear-aaa');
    const out = [];
    if (!g || !g.scene) return [{ err: 'không tải được npc-gear-aaa' }];
    g.scene.updateMatrixWorld(true);
    const inv = g.scene.matrixWorld.clone().invert();
    g.scene.traverse((o) => {
      if (!o.isMesh || !o.name) return;
      o.geometry.computeBoundingBox(); const bb = o.geometry.boundingBox;
      const M = g.scene.matrix.clone().multiplyMatrices(inv, o.matrixWorld);   // node món → toạ độ scene của glb
      const pos = o.geometry.attributes.position, step = Math.max(1, Math.floor(pos.count / 6000)), v = new (window.__r2.V)();
      let mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9]; const bins = []; for (let i = 0; i < 9; i++) bins.push({ front: 1e9, all: 1e9, n: 0 });
      for (let i = 0; i < pos.count; i += step) { v.fromBufferAttribute(pos, i).applyMatrix4(M); const a = [v.x, v.y, v.z]; for (let k = 0; k < 3; k++) { if (a[k] < mn[k]) mn[k] = a[k]; if (a[k] > mx[k]) mx[k] = a[k]; } const r = Math.hypot(v.x, v.z); const b = Math.floor(r / 0.03); if (b >= 0 && b < 9) { bins[b].n++; if (v.z > -0.02 && v.y < bins[b].front) bins[b].front = v.y; if (v.y < bins[b].all) bins[b].all = v.y; } }
      const r3 = (x) => +x.toFixed(3);
      o.geometry.computeBoundingBox(); const lb = o.geometry.boundingBox; const lp = o.position.toArray().map(r3), lq = o.quaternion.toArray().map(r3); const pe = new (window.__r2.cam?.rotation?.constructor || Object)();  out.push({ name: o.name, verts: pos.count, nodePos: lp, nodeQuat: lq, nodeScale: o.scale.toArray().map(r3), localMin: lb.min.toArray().map(r3), localMax: lb.max.toArray().map(r3), min: mn.map(r3), max: mx.map(r3), profile: bins.map((b) => (b.n ? `${r3(b.front)}/${r3(b.all)}n${b.n}` : '-')).join(' ') });
    });
    return out;
  });
  for (const i of info) console.log('GEAR', JSON.stringify(i));
}
// ------------------------------------------------------------------ CHẨN ĐOÁN quay đầu (HQ_PART=diag)
if (has('diag')) {
  const roots = await ev(async (l) => { const A = window.__r2; await A.frame(1); return A.stBuild(l); }, ROWS.A.map((rig, i) => ({ rig, id: null, gear: null, x: 3 + (i - 1.5) * 1.05, z: 39.6 })));
  await ev(() => window.__r2.stFreeze()); await frames(4);
  const d = await ev(() => {
    const A = window.__r2, Q = A.Q, V = A.V; const r3 = (x) => +x.toFixed(3), a1 = (x) => +x.toFixed(1);
    const out = [];
    for (const s of A.st) {
      const o = s.ch.obj, b = A.bones(o), hd = b.Head; o.updateMatrixWorld(true);
      const inv = o.matrixWorld.clone().invert();
      const loc = (bone) => { if (!bone) return null; const v = bone.getWorldPosition(new V()); return { inRoot: v.clone().applyMatrix4(inv).toArray().map(r3), parent: bone.parent && bone.parent.name, rel: v.clone().sub(hd.getWorldPosition(new V())).toArray().map(r3) }; };
      const nose = () => { let best = -1e9, p = null; const v = new V(); o.traverse((m) => { if (!m.isSkinnedMesh || !m.visible) return; m.skeleton.update(); const pos = m.geometry.attributes.position; const step = Math.max(1, Math.floor(pos.count / 3000)); for (let i = 0; i < pos.count; i += step) { m.getVertexPosition(i, v); const w = v.applyMatrix4(m.matrixWorld).applyMatrix4(inv); const hl = hd.getWorldPosition(new V()).applyMatrix4(inv); const dy = w.y - hl.y, dx = w.x - hl.x, dz = w.z - hl.z; if (dy > -0.02 && dy < 0.06 && dx * dx + dz * dz < 0.04 && w.z > best) { best = w.z; p = w.clone(); } } }); return p; };
      const r = { rig: s.rig, headQ0: A.headQ(o).toArray().map(r3), head_end: loc(b.head_end), headfront: loc(b.headfront), neck: loc(b.neck), nose0: (nose() || new V()).toArray().map(r3) };
      out.push(r);
    }
    A.turnFrozen(55, 0);
    for (const k of Object.keys(A.st)) { const s = A.st[k], o = s.ch.obj, b = A.bones(o), hd = b.Head; o.updateMatrixWorld(true);
      const inv = o.matrixWorld.clone().invert();
      const hw = hd.getWorldPosition(new V()).applyMatrix4(inv).toArray().map(r3);
      out[k].headQ1 = A.headQ(o).toArray().map(r3); out[k].dqDeg = A.qAng(A.headQ(o), new Q().fromArray(out[k].headQ0)); out[k].headPos0_1 = [out[k].nose0, hw];
      out[k].headfront1 = b.headfront ? b.headfront.getWorldPosition(new V()).applyMatrix4(inv).toArray().map(r3) : null;
      out[k].nose1 = (() => { let best = -1e9, p = null; const v = new V(); const hl = hd.getWorldPosition(new V()).applyMatrix4(inv); const hy = (out[k].nose0[1] + (out[k].headfront ? out[k].headfront.inRoot[1] : out[k].nose0[1])) / 2; o.traverse((m) => { if (!m.isSkinnedMesh || !m.visible) return; m.skeleton.update(); const pos = m.geometry.attributes.position; const step = Math.max(1, Math.floor(pos.count / 3000)); for (let i = 0; i < pos.count; i += step) { m.getVertexPosition(i, v); const w = v.applyMatrix4(m.matrixWorld).applyMatrix4(inv); const d = w.clone().sub(hl); if (d.length() < 0.26 && d.y > -0.04 && d.y < 0.08) { const fwd = new V(0, 0, 1).applyQuaternion(new Q().fromArray(out[k].headQ1).multiply(new Q().fromArray(out[k].headQ0).invert())); if (w.dot(fwd) > best) { best = w.dot(fwd); p = w.clone(); } } } }); return p ? p.toArray().map(r3) : null; })();
    }
    return out;
  });
  for (const r of d) console.log('DIAG', JSON.stringify(r));
}

// ------------------------------------------------------------------ NPC
if (has('npc')) {
  for (const [id, slot, rowsSel] of NPC) {
    if (ONLY.length && !ONLY.includes(id)) continue;
    for (const row of rowsSel.split('')) {
      const rigs = ROWS[row];
      if (rigs.every((r) => done(`npc__${id}__${r}__stand`, `npc__${id}__${r}__turnin`, `npc__${id}__${r}__turnout`))) continue;
      // khung hình theo loại món: mũ (cao, rộng) nhìn Head + 19 cm từ 2,4 m · râu nhìn Head + 2 cm từ 1,9 m (thấy cằm) · đồ tóc 2,0 m
      const CAM = slot === 'face' ? HC(18, 1.9, 5, 0.02) : id === 'npc_hat_veiled' ? HC(18, 3.0, 7, 0.0) : id.startsWith('npc_hat') ? HC(18, 2.4, 6, 0.19) : HC(18, 2.0, 5, 0.12);   // mũ mạng: voan rủ xuống ngực → khung rộng, nhìn ngang đầu
      const roots = await ev(async (l) => { const A = window.__r2; await A.frame(1); return A.stBuild(l); }, rigs.map((rig, i) => ({ rig, id, gear: { [slot]: id, tone: 0 }, x: (row === 'A' ? 3 : 16) + (i - 1.5) * 1.05, z: 39.6 })));
      const e0 = roots.find((x) => x == null || (typeof x === 'object' && x.err));
      if (e0) { const msg = e0 && e0.err ? e0.err : 'createCharacter trả null'; rec({ part: 'npc', id, row, err: msg }); console.log(`LỖI dựng ${id} hàng ${row}: ${msg.split(String.fromCharCode(10)).slice(0, 3).join(' | ')}`); continue; }
      await ev(() => { window.__r2.setTurn(null); window.__r2.stFreeze(); }); await frames(4);
      const fits = [], turn = [];
      for (let i = 0; i < 4; i++) {
        const m = await ev((r) => { const A = window.__r2, s = A.st[r]; return { fit: A.npcFit(s.ch.obj, s.id), yaw: +(A.headYaw(s.ch.obj) * 180 / Math.PI).toFixed(1), refOk: !!(s.ref && s.ref.g), marks: A.probeMarks(s.ch.obj) }; }, roots[i]);
        await shot(`npc__${id}__${rigs[i]}__stand`, CAM, roots[i]);
        fits.push(m.fit); turn.push({ yaw0: m.yaw, marks: m.marks }); rec({ part: 'npc', id, rig: rigs[i], pose: 'stand', fit: m.fit, yaw: m.yaw, refOk: m.refOk, marks: m.marks });
      }
      // 2 tư thế quay đầu (nhân tạo, đóng băng ở t=0): VỀ PHÍA camera 55° + cúi 10° · LÌA camera 55°
      for (const [pose, yaw, pitch] of [['turnin', TURN, TURN * 0.18], ['turnout', -TURN, 0]]) {
        await ev(([y, p]) => { const A = window.__r2; A.turnFrozen(y, p); }, [yaw, pitch]); await frames(6);
        for (let i = 0; i < 4; i++) {
          const m = await ev((r) => { const A = window.__r2, s = A.st[r], o = s.ch.obj; return { yaw: +(A.headYaw(o) * 180 / Math.PI).toFixed(1), err: A.followErr(o, s.id, s.ref) }; }, roots[i]);
          await shot(`npc__${id}__${rigs[i]}__${pose}`, CAM, roots[i], 1);
          const m2 = await ev((r) => { const A = window.__r2, s = A.st[r]; return { yaw: +(A.headYaw(s.ch.obj) * 180 / Math.PI).toFixed(1), err: A.followErr(s.ch.obj, s.id, s.ref) }; }, roots[i]);
          turn[i][pose] = { cmd: [yaw, pitch], yawNow: m2.yaw, followErrDeg: Math.max(m.err ?? 0, m2.err ?? 0) };
          rec({ part: 'npc', id, rig: rigs[i], pose, cmd: [yaw, pitch], yawNow: m2.yaw, followErrDeg: m2.err, followErrPreShot: m.err });
        }
      }
      for (let i = 0; i < 4; i++) {
        const f = fits[i], P = f.part, Hh = f.head;
        const mk = turn[i].marks, line0 = mk ? `mốc đo [phải,lên,trước] cm: đỉnh sọ ${JSON.stringify(mk.crown)} · miệng ${JSON.stringify(mk.mouth)} · búi ${JSON.stringify(mk.knot)} · rộng đầu ${mk.headW} cm (${mk.verts} đỉnh${mk.big ? ', lưới gần' : ''}) · [v3] tâm sọ ${JSON.stringify(mk.centre)} · vành mắt ${mk.browAbs} · tâm dải ${mk.bandAbs} cm trên xương · viền ${mk.outline} cung, nửa rộng ${mk.bandR} · lưới thay thế ${mk.alt}` : 'KHÔNG ĐO ĐƯỢC ĐẦU';
        const line = P.ok ? `mép mũ−đỉnh tóc ${String(P.rimAboveHairCm).padStart(6)} cm · tâm món [phải,lên,trước] ${JSON.stringify(P.originCm)} · hộp [trái,đáy,sau,phải,đỉnh,trước] ${JSON.stringify(P.bboxCm)}` : 'KHÔNG CÓ MÓN';
        console.log(`${id.padEnd(17)} ${rigs[i].padEnd(13)} ${line0} || mép−tóc ${P.ok ? P.rimAboveHairCm : '—'} cm · đầu: xương ${Hh.headHCm} cm · đỉnh tóc ${String(Hh.hairTopCm).padStart(5)} cm · tâm trục ${JSON.stringify(Hh.crownXZ)} · trước/sau ${Hh.frontCm}/${Hh.backCm} · trán ${Hh.browCm} · cằm ${Hh.chinCm} || ${line} || quay vào ${Math.round(turn[i].turnin.yawNow - turn[i].yaw0)}° (ra lệnh +55; lỗi ${turn[i].turnin.followErrDeg}°) · quay lià ${Math.round(turn[i].turnout.yawNow - turn[i].yaw0)}° (ra lệnh −55; lỗi ${turn[i].turnout.followErrDeg}°)`);
      }
    }
  }
  await ev(() => window.__r2.hidePlayer(false));
}

// ------------------------------------------------------------------ NGƯỜI CHƠI
if (has('player')) {
  for (const rig of ['hero_m', 'hero_f']) {
    await home();
    await ev(async (r) => { const H = window.__hq; H.state.player.look = r; H.player.look = r; }, rig);
    await waitHero();
    const items = rig === 'hero_f' ? [...PL_HEAD, 'bun_ngoc', 'quan_la'] : PL_HEAD;
    await state({ head: null, back: null, hand: null });
    for (const id of items) {
      if (done(`pl__${rig}__${id}__idle`, `pl__${rig}__${id}__run`, `pl__${rig}__${id}__sit`)) continue;
      await wear('head', id === 'bun_ngoc' ? null : id); await waitHero(); await frames(8);   // đổi món → game dựng lại nhân vật: chờ lưới gần về rồi mới đo
      const CID = id === 'non_la' ? HC(-35, 2.7, 7, 0.24) : HC(-35, 1.25, 5);                 // nón lá cao 24 cm → khung rộng hơn
      const CRUN = id === 'non_la' ? HC(-90, 2.7, 6, 0.24) : HC(-90, 1.45, 4);
      const m = await ev(() => { const A = window.__r2; const a = A.plHead(); A.plRef = { q0h: a.hq.clone(), q0g: a.q.clone() }; return { gap: a.gapCm }; });
      // sai số theo đầu khi đứng im (tối đa 40 khung / 4 s)
      const followIdle = await ev(async () => { const A = window.__r2, q = A.plRef; let mx = 0; for (let i = 0; i < 40; i++) { await A.frame(1); const a = A.plHead(); if (!a) continue; mx = Math.max(mx, A.qAng(a.q, a.hq.clone().multiply(q.q0h.clone().invert()).multiply(q.q0g))); } return mx; }, m);
      await shot(`pl__${rig}__${id}__idle`, CID);
      // đang chạy (đầu gục về trước): băng chuyển chạy qua lại, chụp giữa chặng tiến
      await ev(() => window.__r2.runStart('z', 6)); await ev(() => window.__r2.treadArm(3500));
      const run = await ev(async () => { const A = window.__r2, q = A.plRef; let mx = 0, pitchMax = 0; for (let i = 0; i < 10; i++) { await A.frame(1); const a = A.plHead(); if (!a) continue; mx = Math.max(mx, A.qAng(a.q, a.hq.clone().multiply(q.q0h.clone().invert()).multiply(q.q0g))); const h = a.hq; pitchMax = Math.max(pitchMax, Math.abs(Math.asin(Math.max(-1, Math.min(1, 2 * (h.x * h.w + h.y * h.z)))) * 180 / Math.PI)); } return { err: mx, pitch: +pitchMax.toFixed(1), t: A.treadInfo() }; }, m);
      await shot(`pl__${rig}__${id}__run`, CRUN, null, 1);
      const runInfo = await ev(() => { const a = window.__r2.plHead(); return { gap: a.gapCm, t: window.__r2.treadInfo() }; });
      await ev(() => window.__r2.runEnd()); await frames(8);
      rec({ part: 'player', rig, id, gapIdleCm: m.gap, followIdleDeg: followIdle, gapRunCm: runInfo.gap, followRunDeg: run.err, headPitchRunDeg: run.pitch, tread: runInfo.t });
      console.log(`${rig} ${id.padEnd(10)} đứng: khe ${String(m.gap).padStart(5)} cm · sai số theo đầu khi đứng im ${followIdle}° · đang chạy (đầu nghiêng tối đa ${run.pitch}°): khe ${runInfo.gap} cm · sai số theo đầu ${run.err}° · ${JSON.stringify(runInfo.t)}`);
    }
    // ngồi bồ đoàn (cúi đầu cầm chén)
    await ev(async () => { const H = window.__hq, A = window.__r2; if (H.player.sitting) H.api.standUp(); await A.frame(3); await H.api.sitAtGroup('tra_1', { quiet: true }); await A.tw(30, 4000); await A.wait(2500); await A.tw(15, 3000); A.cleanHud(); });
    for (const id of items) { if (done(`pl__${rig}__${id}__sit`)) continue; await wear('head', id === 'bun_ngoc' ? null : id); await waitHero(); await frames(6); await shot(`pl__${rig}__${id}__sit`, id === 'non_la' ? HC(-35, 2.8, 9, 0.2) : HC(-35, 1.3, 8)); }
    await ev(async () => { window.__hq.api.standUp(); await window.__r2.tw(20, 3000); });
    // y_menh với Dụng thần Hỏa (so với bản hiện tại)
    await home();
    const oldRobe = await ev(() => { const H = window.__hq; const o = H.state.player.robe; H.state.player.robe = '火'; H.player.robe = '火'; return o; });
    await wear('head', null); await state({ robe: null, head: null, back: null, hand: null }); await waitHero(); await frames(20);
    await shot(`pl__${rig}__ymenh-hoa__front`, BODY(0, 4.4, 14)); await shot(`pl__${rig}__ymenh-hoa__q34`, BODY(-40, 4.4, 14));
    await ev((o) => { const H = window.__hq; H.state.player.robe = o; H.player.robe = o; }, oldRobe); await waitHero();
  }
}

// ------------------------------------------------------------------ VỆT BƯỚC / VỆT BAY + LÔI QUANG
if (has('trail')) {
  await home();
  await ev(() => { const H = window.__hq; H.state.player.look = 'hero_m'; H.player.look = 'hero_m'; }); await waitHero();
  for (const id of TRAILS) {
    if (ONLY.length && !ONLY.includes(id)) continue;
    const isAura = id.startsWith('aura');
    if (isAura ? done(`fx__${id}__mob`, `fx__${id}__stand-high`) : done(`fx__${id}__ground-side`, `fx__${id}__fly-side`, `fx__${id}__mob-ground`, `fx__${id}__mob-fly`)) continue;
    await state(isAura ? { aura: id, head: null, back: null, hand: null, trail: null } : { trail: id, mount: 'kiem', aura: 'aura_menh', head: null, back: null, hand: null });
    await frames(10);
    if (isAura) {
      await shot(`fx__${id}__stand-high`, BODY(-30, 5.0, 34)); await shot(`fx__${id}__stand-top`, BODY(-20, 5.4, 58)); await shot(`fx__${id}__stand-side`, BODY(-90, 4.8, 6));
      const bh = await ev(() => window.__r2.boltHold()); rec({ part: 'trail', id, bolt: bh }); console.log(`lôi quang ${TAG}: ${bh}`);
      await frames(3);
      for (let k = 1; k <= 3; k++) { if (k === 2) await ev(() => window.__r2.boltRelease()); await shot(`fx__${id}__bolt${k}`, BODY(-30, 4.6, 30), null, k === 1 ? 1 : 0); }   // khung 1: tia đang sáng; khung 2–3: nhịp chớp thật
      await mobShot(`fx__${id}__mob`);
    } else {
      // (1) chạy trên đất: vệt bước sau lưng
      await ev(() => window.__r2.runStart('z', 7)); await ev(() => window.__r2.treadArm(3500));
      await shot(`fx__${id}__ground-side`, BODY(-90, 6.4, 12, -0.12), null, 4);     // nhìn thấp hơn: vệt nằm ở chân
      await shot(`fx__${id}__ground-q34`, BODY(-135, 6.4, 16, -0.12), null, 3);
      await mobShot(`fx__${id}__mob-ground`, 6); await frames(12);
      await ev(() => window.__r2.runEnd()); await frames(6);
      // (2) bay thật có tiến
      const fl = await fly(true); rec({ part: 'trail', id, fly: fl });
      await ev(() => window.__r2.runStart('z', 16)); await ev(() => window.__r2.treadArm(4000));
      await shot(`fx__${id}__fly-side`, BODY(-90, 7.2, 12, -0.30), null, 4);     // khi bay vệt thấp hơn chân 0,5 m
      await shot(`fx__${id}__fly-behind`, BODY(150, 6.8, 24, -0.30), null, 3);
      await shot(`fx__${id}__fly-top`, BODY(180, 7.8, 52, -0.25), null, 3);
      await mobShot(`fx__${id}__mob-fly`, 6); await frames(12);
      const ti = await ev(() => ({ t: window.__r2.treadInfo(), fs: window.__hq.player.fs, alt: window.__hq.player.alt }));
      await ev(() => window.__r2.runEnd()); await frames(3);
      await shot(`fx__${id}__hover`, BODY(-90, 7.2, 12, -0.30), null, 2);   // vừa ngừng tiến: vệt còn tan
      await fly(false);
      rec({ part: 'trail', id, flyMove: ti });
      console.log(`trail ${id}: bay ${JSON.stringify(fl)} · di chuyển khi bay ${JSON.stringify(ti)}`);
    }
  }
  await state({ trail: null, aura: null, mount: null });
}

// ------------------------------------------------------------------ ĐỒ CẦM TAY KHI BAY
if (has('hand')) {
  await home();
  await ev(() => { const H = window.__hq; H.state.player.look = 'hero_m'; H.player.look = 'hero_m'; }); await waitHero();
  await state({ head: null, back: null, hand: null, mount: 'kiem' });
  const fl = await fly(true); rec({ part: 'hand', fly: fl }); console.log('bay:', JSON.stringify(fl));
  for (const id of HANDS) {
    if (ONLY.length && !ONLY.includes(id)) continue;
    if (done(`fly__${id}__hand-back`, `fly__${id}__hand-front`, `fly__${id}__body`)) continue;
    await wear('hand', id); await frames(10);
    await shot(`fly__${id}__hand-back`, HAND(160, 1.5, 14), null, 2); await shot(`fly__${id}__hand-front`, HAND(20, 1.5, 14), null, 1); await shot(`fly__${id}__body`, BODY(-40, 5.0, 5), null, 1);
  }
  await wear('hand', null);
  await fly(false);
  await state({ mount: null });
}
fs.writeFileSync(path.join(OUT, 'metrics.json'), JSON.stringify({ tag: TAG, url: URL_, parts: PART, rows, errs: errs.slice(0, 12), elapsedS: +((Date.now() - T0) / 1000).toFixed(1) }, null, 1));
console.log(`DONE outfit-r2-probe tag=${TAG} parts=${PART.join(',')} → ${path.relative(ROOT, OUT)} · errs ${errs.length} · ${((Date.now() - T0) / 1000).toFixed(0)} s`);
await browser.close();
