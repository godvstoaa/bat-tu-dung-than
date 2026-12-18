// ============================================================================
//  DÒ ĐƯỜNG NẠP ASSET BLENDER VA CHẠM TRONG GAME THẬT (chỉ đọc — không sửa game).
//  In ra: GLB public/models/impact-debris.glb có trong danh sách file lúc build không · gltf.asset.extras · các node
//  (tên · có texture không · texture có ảnh không) · kết quả window.__impact.upgradeAssets() · texture decal pool.
//    node scripts/impact-asset-probe.mjs [url] [--probe=1] [--feet=<tên-ảnh>]
//  (--probe=1: in thêm chi tiết từng node / thuộc tính · --feet: đặt 6 dấu giày qua API footstep() theo đường thẳng hướng +z
//   rồi chụp ảnh nhìn từ phía −z: mũi giày phải chỉ ĐỀ RA xa camera (kiểm chiều atlas trong game thật — harness «feet» của
//   impact-shots chưa đặt được vết nên không soi được))
// ============================================================================
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';
import { writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';

const argv = process.argv.slice(2);
const arg = (k, d) => { const a = argv.find((x) => x.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const URL_ = argv.find((a) => a.startsWith('http')) || 'http://127.0.0.1:5326/game.html';
const OUT = path.join(path.resolve(fileURLToPath(new URL('../', import.meta.url))), 'output/flora-char-2026-11-25/impact-blender/qa');
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
const errs = [];
page.on('pageerror', (e) => errs.push('pageerror: ' + e.message.slice(0, 300)));
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.type() + ': ' + m.text().slice(0, 300)); });
page.on('response', (r) => { const u = r.url(); if (/impact-debris/.test(u) || r.status() >= 400) errs.push('response: ' + u.replace(/^.*:\/\/[^/]+/, '') + ' ' + r.status() + ' ' + (r.headers()['content-type'] || '')); });
try {
  await page.goto(URL_, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#hq-gate button', { timeout: 180000 });
  if (await page.$('#hq-gate input[name=date]')) {
    const vis = await page.$eval('#hq-gate input[name=date]', (e) => e.offsetParent !== null).catch(() => false);
    if (vis) { await page.fill('#hq-gate input[name=date]', '1994-05-12'); await page.click('#hq-gate button[type=submit]'); }
  }
  const go = page.locator('#hq-gate button', { hasText: /Mặc phẩm phục|Bước qua cổng/ });
  await go.first().waitFor({ timeout: 60000 }); await go.first().click();
  await page.waitForFunction(() => !!window.__hq?.renderer && document.getElementById('hq-loading')?.hidden === true, null, { timeout: 300000 });
  await page.waitForTimeout(3500);                                                  // để setTimeout 2,5 s của impact.js tự chạy upgradeAssets
  const r = await page.evaluate(async (probe) => {
    const out = { impact: !!window.__impact };
    try {
      const A = await import('/src/game/assets.js');
      const g = await A.loadModelPrivate('impact-debris');
      out.loaded = !!g; out.assetKeys = g ? Object.keys(g.asset || {}) : null; out.extrasKeys = g && g.asset && g.asset.extras ? Object.keys(g.asset.extras) : null;
      out.atlasDoc = g && g.asset && g.asset.extras ? JSON.stringify(g.asset.extras.impact?.atlas).slice(0, 300) : null;
      out.nodes = [];
      if (g) g.scene.traverse((o) => { if (!o.isMesh) return; const t = o.material && o.material.map; out.nodes.push({ name: o.name, parent: o.parent && o.parent.name, geo: !!o.geometry, attrs: Object.keys(o.geometry.attributes).join('+'), posType: o.geometry.attributes.position.array.constructor.name + (o.geometry.attributes.position.normalized ? 'ⁿ' : ''), map: !!t, tex: t ? { isTexture: !!t.isTexture, isCompressed: !!t.isCompressedTexture, img: t.image ? (t.image.width + '×' + t.image.height + (t.image.data ? ' data' : '')) : String(t.image), flipY: t.flipY, cs: t.colorSpace, wrap: t.wrapS } : null }); });
      if (probe) out.raw = g ? JSON.stringify(g.asset).slice(0, 1200) : null;
    } catch (e) { out.loadErr = String(e && e.stack || e).slice(0, 400); }
    try { out.up = await window.__impact.upgradeAssets(); } catch (e) { out.upErr = String(e).slice(0, 300); }
    try {
      const d = window.__impact, m = d.fx.decals.mesh.material, s = d.stats();
      out.pool = { blending: m.blending, toneMapped: m.toneMapped, fog: m.fog, mapImg: m.map && m.map.image ? (m.map.image.width + '×' + m.map.image.height + (m.map.image.data ? ' data' : '')) : null, wrap: m.map && m.map.wrapS, cs: m.map && m.map.colorSpace, flipY: m.map && m.map.flipY, assets: s.assets, atlasReady: s.atlasReady, calls: s.calls, gpuBytes: s.gpuBytes };
      const f = d.fx.debris.fam.chip; out.chip = { tris: f.tris, n: f.geo.attributes.position.count, ext: f.ext.map((e) => +e[1].toFixed(3)) };
    } catch (e) { out.poolErr = String(e).slice(0, 300); }
    return out;
  }, argv.includes('--probe=1'));
  const feetArg = argv.find((a) => a.startsWith('--feet='));
  if (feetArg) {
    const info = await page.evaluate(async () => {
      const ok = await window.__hq.api.travel(2170, 0, 'feet');
      const T = await import('/src/game/terrain.js'), MO = await import('/src/game/motion.js'), SF = await import('/src/game/impact/impact-surface.js'), S = SF.makeSurface();
      const gy = (px, pz) => MO.groundHeight(px, pz, T.heightAt(px, pz) + 1);
      const kindAt = (px, pz) => { SF.impactSurfaceAt(px, pz, gy(px, pz), S); return S.kind; };
      let x = 2170, z = 0, h = 0, found = false;                                                           // tìm 4 bước liên tiếp (0,62 m) đều trên ĐẤT, tuỳ hướng
      search: for (const hh of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) for (let dx = -40; dx <= 40; dx += 0.5) for (let dz = -60; dz <= 60; dz += 0.5) {
        let good = true;
        for (let i = 0; i < 4; i++) { const sd = i % 2 ? 0.16 : -0.16; if (kindAt(2170 + dx + Math.sin(hh) * i * 0.62 + Math.cos(hh) * sd, dz + Math.cos(hh) * i * 0.62 + Math.sin(hh) * sd) !== 'dirt') { good = false; break; } }
        if (good) { x = 2170 + dx; z = dz; h = hh; found = true; break search; }
      }
      const g = gy(x, z), dxh = Math.sin(h), dzh = Math.cos(h), lx = Math.cos(h), lz = Math.sin(h), dec = window.__impact.fx.decals;
      const pl = window.__hq.player;                                                                       // đặt người chơi TRƯỚC (2,5 m phía sau vệt) — không dời sau khi đặt vết
      pl.phys.x = x; pl.phys.z = z - 2.5; pl.phys.y3 = gy(x, z - 2.5); pl.x = null; pl.path = [];
      window.__hq.renderer.setDebugHour?.(10);
      document.querySelectorAll('.hq-tut, .hq-digest, .hq-toast').forEach((e) => e.remove());
      const real = window.__impact.update; let frozen = false;                                             // đóng băng Đạo Diễn như impact-shots (ảnh chụp vết đều làm vậy)
      window.__impact.update = (dt, t, ctx) => real.call(window.__impact, frozen ? 0 : dt, frozen ? 5 : t, ctx);
      dec.update(60, 1e6, 1e6);
      const kinds = [];
      for (let i = 0; i < 4; i++) { const sd = i % 2 ? 0.16 : -0.16, px = x + dxh * i * 0.62 + lx * sd, pz = z + dzh * i * 0.62 + lz * sd; window.__impact.footstep(px, gy(px, pz), pz, h, !(i % 2)); kinds.push(kindAt(px, pz)); }
      frozen = true;
      const cx = x, cz = z + 0.93;                                                                        // camera NHẸNG thấp: nhìn vào mặt đất giữa các lá cỏ (nhìn thẳng xuống bị lá cỏ che)
      window.__hq.renderer.setDebugCam({ pos: [cx - 0.3, gy(cx, cz) + 1.5, cz - 2.2], look: [cx, gy(cx, cz), cz] });
      await new Promise((r) => setTimeout(r, 400));
      const M = dec.mesh.instanceMatrix.array;
      return { travel: ok, x, z, headingDeg: Math.round(h * 180 / Math.PI), g, kinds, aliveImpact: dec.aliveImpact, aliveFoot: dec.aliveFoot, count: dec.mesh.count, visible: dec.mesh.visible, slot0: Array.from(M.subarray(0, 16)).map((v) => +v.toFixed(2)), mapImg: dec.mesh.material.map.image && dec.mesh.material.map.image.width };
    });
    await page.waitForTimeout(900);
    const file = path.join(OUT, feetArg.slice(7));
    await page.screenshot({ path: file });
    console.log('dấu giày:', JSON.stringify(info), '→', file);
  }
  const report = { url: URL_, ...r, console: errs.slice(0, 30) };
  writeFileSync(path.join(OUT, 'asset-probe.json'), JSON.stringify(report, null, 1));
  console.log(JSON.stringify(report, null, 1));
} catch (e) {
  console.log('LỖI dò:', e.message.slice(0, 300), '\nconsole:', errs.slice(0, 20).join('\n'));
  process.exitCode = 1;
} finally { await browser.close(); }
