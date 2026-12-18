// ============================================================================
//  test-game-charfix.mjs — CỔNG KIỂM SAU KHI ĐỔI GLB nhân vật (pipeline sửa lưới Blender, docs/designs/NHAN-VAT-SUA-BLENDER-2026-11-25.md).
//   · Node: rig / clip / IBM / node bất biến giữa bản gốc (backup) và public/models — gọi char-verify, bắt buộc PASS;
//     rig đã kéo dài tay + IK (có output/flora-char-2026-11-25/backup-arms/<rig>/) → gọi char-arm-verify --ik với bản gốc TRƯỚC khi kéo dài (hợp đồng mới);
//   · Trong game (Playwright chromium headless D3D11 1280×720), từng rig: tạo nhân vật, đợi lưới gần rồi kiểm
//       T1 lưới gần có đúng 12 morph theo TÊN + THỨ TỰ · T2 số tam giác lưới gần ≤ hạn
//       T3 dữ liệu morph THẬT (> 0) ở bậc gần VÀ bậc xa  · T4 đổi bậc: 14,8 m → gần, 18,4 m → xa (vẫn 12 morph), về 14,8 m → gần
//       T5 chớp mắt: _blinkSet(1) → 1, _blinkSet(0) → 0     · T6 đặt mq_jaw_wide = 1 → ảnh hưởng 1 ở cả hai bậc
//       T7 0 lỗi console / page (loại nhiễu proxy API)
//
//    node scripts/test-game-charfix.mjs [--rigs hero_m,npc_nu] [--port 5305] [--skip-game] [--tris-max 15500]
//  --rigs mặc định = mọi rig đã có thư mục backup (tức đã swap). Server: dev server ĐANG CHẠY ở --port (mặc định 5305) — chỉ ĐỌC.
//  Thoát 0 khi mọi kiểm tra PASS. Ảnh chi tiết chụp riêng bằng scripts/char-shots.mjs.
// ============================================================================
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const flag = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const BKROOT = path.resolve(ROOT, 'output/flora-char-2026-11-25/backup');
const RIGS = (flag('--rigs', '') ? flag('--rigs', '').split(',') : fs.readdirSync(BKROOT).filter((d) => fs.existsSync(path.join(BKROOT, d, d + '.lod.glb')))).map((s) => s.trim()).filter(Boolean);
const PORT = +flag('--port', 5305), SKIP_GAME = args.includes('--skip-game'), TRIS_MAX = +flag('--tris-max', 15500);
const CHARFIX = path.resolve(ROOT, 'output/flora-char-2026-11-25/charfix');
const gatesOf = (rig) => { try { return JSON.parse(fs.readFileSync(path.join(CHARFIX, rig, 'gates.json'), 'utf8')); } catch { return {}; } };
const MORPHS = ['mq_face_long', 'mq_jaw_wide', 'mq_chin_taper', 'mq_chin_round', 'mq_cheek_high', 'mq_cheek_full', 'mq_brow_bone', 'mq_eye_wide', 'mq_eye_narrow', 'mq_nose_bridge', 'mq_nose_round', 'mq_lip_full'];
let failed = 0, total = 0;
function check(name, ok, detail) { total++; if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + detail : ''}`); }
if (!RIGS.length) { console.error('thiếu --rigs (chưa có rig nào trong ' + BKROOT + ')'); process.exit(2); }

// ------------------------------------------------------------------ 1. Node: rig/clip bất biến
// Rig đã KÉO DÀI TAY + nướng lại clip bằng IK (có thư mục output/flora-char-2026-11-25/backup-arms/<rig>/ — bản gốc TRƯỚC khi kéo dài) đi hợp đồng
// kiểm mới: char-arm-verify --ik (đỉnh ngoài nhánh tay từng bit · IBM · 4 node tịnh tiến ×k · clip chỉ 6 xương tay được đổi theo hợp đồng IK).
// Rig khác giữ char-verify như cũ. hằng số k lấy từ charfix/arms/<rig>/arms.json (hoặc ik-report.json) — không ghi cứng.
const ARMSBK = path.resolve(ROOT, 'output/flora-char-2026-11-25/backup-arms');
const readJson = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
for (const rig of RIGS) {
  const armOrig = path.join(ARMSBK, rig);
  if (fs.existsSync(path.join(armOrig, rig + '.lod.glb'))) {
    const armsDir = path.join(CHARFIX, 'arms', rig), rep = path.join(armsDir, 'ik-report.json');
    const k = readJson(path.join(armsDir, 'arms.json'))?.k ?? readJson(rep)?.k ?? null;
    const cmd = ['scripts/char-arm-verify.mjs', '--rig', rig, '--ik', '--orig', armOrig, '--new', 'public/models'];
    if (k != null && Number.isFinite(+k)) cmd.push('--k', String(k));
    if (fs.existsSync(rep)) cmd.push('--ik-report', rep);
    const r = spawnSync(process.execPath, cmd, { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
    const last = (r.stdout || '').trim().split('\n').filter(Boolean).pop() || (r.stderr || '').slice(-160);
    check(`${rig}: char-arm-verify --ik public/models ↔ bản gốc trước khi kéo dài tay (đỉnh ngoài nhánh tay, IBM, node, hợp đồng clip IK, morph, dung lượng)`, r.status === 0, last);
    continue;
  }
  const r = spawnSync(process.execPath, ['scripts/char-verify.mjs', '--rig', rig, '--orig', path.join(BKROOT, rig), '--new', 'public/models'], { cwd: ROOT, encoding: 'utf8' });
  const last = (r.stdout || '').trim().split('\n').filter(Boolean).pop() || (r.stderr || '').slice(-160);
  check(`${rig}: char-verify public/models ↔ bản gốc (rig, IBM, node, clip, morph, dung lượng)`, r.status === 0, last);
}

// ------------------------------------------------------------------ 2. Trong game
if (!SKIP_GAME) {
  const browser = await chromium.launch({ headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push('pageerror: ' + String(e.message).slice(0, 200)));
  page.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text().slice(0, 200)); });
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
  await page.waitForTimeout(2000);
  const out = await page.evaluate(async (rigs) => {
    const res = performance.getEntriesByType('resource').map((e) => e.name);
    const url = res.find((u) => /\/src\/game\/characters\.js/.test(u)) || '/src/game/characters.js';
    const PC = await import(res.find((u) => /\/src\/game\/facegen\/apply-face\.js/.test(u)) || '/src/game/facegen/apply-face.js');
    const C = await import(url);
    const R = window.__hq.renderer, V3 = R.camera.position.constructor;
    const pch = PC.playerCharacter?.();
    const base = pch ? pch.obj.position.clone() : new V3(0, 0, 0);
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const out = [];
    for (const rig of rigs) {
      const o = { rig, errors: [] };
      try {
        globalThis.__charLod = false;
        const ch = await C.createCharacter(rig);
        ch.obj.position.set(base.x + 2 + 2.5 * out.length, base.y, base.z + 1.5); R.scene.add(ch.obj);
        for (let i = 0; i < 900 && ch.lodState().nearState !== 'ready'; i++) { ch.update(0.05); await sleep(100); }
        o.nearState = ch.lodState().nearState; o.tiered = ch.lodState().tiered;
        ch.update(0.05);                                            // một khung nữa để tier() hiện lưới gần (lưới nạp xong mới tính là «gần»)
        o.showNear = ch.lodState().near;
        const vis = () => { const a = []; ch.obj.traverse((m) => { if (m.isSkinnedMesh && m.visible) a.push(m); }); return a; };
        const amp = (m) => { if (!m.morphTargetDictionary || !m.geometry.morphAttributes.position) return null; let mx = 0; for (const i of Object.values(m.morphTargetDictionary)) { const a = m.geometry.morphAttributes.position[i]; if (!a) continue; for (let v = 0; v < a.count; v++) mx = Math.max(mx, Math.abs(a.getX(v)), Math.abs(a.getY(v)), Math.abs(a.getZ(v))); } return mx; };
        const nearM = vis()[0], farM = (() => { let f = null; ch.obj.traverse((m) => { if (!f && m.isSkinnedMesh && !m.visible) f = m; }); return f; })();
        o.names = nearM?.morphTargetDictionary ? Object.keys(nearM.morphTargetDictionary) : [];
        o.nearTris = nearM?.geometry?.index ? nearM.geometry.index.count / 3 : 0;
        o.ampNear = nearM ? amp(nearM) : null; o.ampFar = farM ? amp(farM) : null;
        // đổi bậc theo khoảng cách tới VIEWER
        globalThis.__charLod = true;
        const tier = (d) => { C.setViewer(new V3(ch.obj.position.x + d, ch.obj.position.y + 0.9, ch.obj.position.z)); ch.update(0.016); const m = vis()[0]; return { near: ch.lodState().near, tris: m ? m.geometry.index.count / 3 : 0, morphs: m?.morphTargetDictionary ? Object.keys(m.morphTargetDictionary).length : 0 }; };
        o.lod = { at14_8: tier(14.8), at18_4: tier(18.4), back14_8: tier(14.8) };
        // chớp mắt + ảnh hưởng morph qua đổi bậc
        ch.setFace({ morphs: { mq_jaw_wide: 1 } });
        const inf = () => vis().map((m) => (m.morphTargetDictionary && m.morphTargetInfluences ? m.morphTargetInfluences[m.morphTargetDictionary.mq_jaw_wide] : null));
        o.infNear = tier(14.8).near ? inf() : null;
        const farT = tier(18.4); o.infFar = farT.near ? null : inf();
        tier(14.8);
        ch._blinkSet(1); ch.update(0); o.blink1 = ch.blinkState(); ch._blinkSet(0); ch.update(0); o.blink0 = ch.blinkState(); ch._blinkSet(null);
        ch.setFace({ morphs: {} });
        globalThis.__charLod = false;
        C.setViewer(R.camera.position);
        ch.dispose(); R.scene.remove(ch.obj);
      } catch (e) { o.errors.push(String(e?.message || e).slice(0, 240)); }
      out.push(o);
    }
    return out;
  }, RIGS);
  for (const o of out) {
    const namesOk = JSON.stringify(o.names) === JSON.stringify(MORPHS);
    check(`${o.rig}: vào game, lưới gần nạp xong và đang hiện`, !o.errors.length && o.nearState === 'ready' && o.showNear === true, o.errors.join(' | ') || `nearState ${o.nearState} · tiered ${o.tiered} · đang hiện lưới gần: ${o.showNear}`);
    check(`${o.rig}: T1 lưới gần có 12 morph đúng tên + thứ tự`, namesOk, namesOk ? 'mq_face_long … mq_lip_full' : `có ${o.names.length}: ${o.names.slice(0, 4).join(' ')}…`);
    // hạn tam giác theo rig: --tris-max (buộc tay) > gates.json của rig (hero_f: lưới gốc 51 508 tam giác, hạn 54 500) > 15 500
    const lim = flag('--tris-max', '') ? TRIS_MAX : (gatesOf(o.rig).trisMax || TRIS_MAX);
    check(`${o.rig}: T2 tam giác lưới gần ≤ ${lim}${!flag('--tris-max', '') && gatesOf(o.rig).trisMax ? ' [gates.json]' : ''}`, o.nearTris > 0 && o.nearTris <= lim, `${o.nearTris} tam giác`);
    check(`${o.rig}: T3 dữ liệu morph thật ở bậc gần VÀ bậc xa (> 0)`, o.ampNear > 0 && o.ampFar > 0, `gần ${o.ampNear?.toFixed(4)} · xa ${o.ampFar?.toFixed(4)} (đơn vị chuẩn hoá)`);
    const L = o.lod || {};
    check(`${o.rig}: T4 đổi bậc 14,8 m GẦN → 18,4 m XA (12 morph) → 14,8 m GẦN`, L.at14_8?.near && !L.at18_4?.near && L.at18_4?.morphs === 12 && L.back14_8?.near,
      `14,8m ${L.at14_8?.near ? 'gần' : 'xa'} ${L.at14_8?.tris}t · 18,4m ${L.at18_4?.near ? 'gần' : 'xa'} ${L.at18_4?.tris}t/${L.at18_4?.morphs} morph · về 14,8m ${L.back14_8?.near ? 'gần' : 'xa'}`);
    check(`${o.rig}: T5 chớp mắt _blinkSet 1 → 1, 0 → 0`, o.blink1 === 1 && o.blink0 === 0, `1 → ${o.blink1} · 0 → ${o.blink0}`);
    check(`${o.rig}: T6 mq_jaw_wide = 1 giữ qua đổi bậc (gần ${JSON.stringify(o.infNear)} · xa ${JSON.stringify(o.infFar)})`, (o.infNear || []).length > 0 && o.infNear.every((v) => v === 1) && (o.infFar || []).length > 0 && o.infFar.every((v) => v === 1), '');
  }
  await browser.close();
  const NOISE = /favicon|net::ERR_|WebSocket|ws:\/\/|status of 5\d\d|Failed to load resource|ERR_BLOCKED_BY_CLIENT/;
  const real = errs.filter((e) => !NOISE.test(e));
  check('T7 vào game 0 lỗi console / page', real.length === 0, real.length ? real.slice(0, 3).join(' | ') : `${errs.length} dòng nhiễu proxy API đã loại`);
}
console.log(`\n${failed ? 'FAIL' : 'PASS'} — ${total - failed}/${total} kiểm tra đạt (test-game-charfix: ${RIGS.join(', ')}${SKIP_GAME ? ', chỉ Node' : ''}, cổng ${PORT})`);
process.exit(failed ? 1 : 0);
