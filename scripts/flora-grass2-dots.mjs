// ============================================================================
//  A/B «ĐỐM TỐI LI TI TRÊN THẢM» — tìm hệ nào sinh đốm (việc «Cỏ giống thật» đợt 2, hồi quy 26/11/2026).
//  Đứng ở một điểm chụp (mặc định tiên-283), lần lượt TẮT MỖI HỆ trong trang rồi chụp 3 camera; sau mỗi
//  lần chụp trả lại đúng trạng thái gốc. Không sửa file game — mọi công tắc chỉ nằm trong trang.
//    QUALITY=high ONLY=tien-283 node scripts/flora-grass2-dots.mjs http://127.0.0.1:5320/game.html <thư mục ra>
//  Ra: <điều kiện>-<camera>.png (cỡ gốc) · z-<điều kiện>-<camera>.png (cắt ×3 một vùng cố định) · dots.json:
//  số ĐỐM TỐI CÔ LẬP (điểm ảnh tối hơn hẳn quanh nó — loại phần thân lá / bóng lớn) trong vùng cỏ của từng ảnh.
//  Công tắc thêm (chẩn đoán gốc): nomip = texture lá thật bỏ mip · notex = lá thật bỏ texture (màu xanh).
// ============================================================================
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
import sharp from 'sharp';
import { SHOTS } from './flora-shots.mjs';

const argv = process.argv.slice(2);
const URL_ = argv.find((a) => a.startsWith('http')) || 'http://127.0.0.1:5320/game.html';
const OUT = argv.find((a) => !a.startsWith('http')) || 'output/flora-char-2026-11-25/grass2/dots/ab';
const ONLY = (process.env.ONLY || 'tien-283').split(',').filter(Boolean);
const HOUR = Number(process.env.HOUR || 10), QUALITY = process.env.QUALITY || 'high';
const CONDS = (process.env.CONDS || 'base,noflora,nocards,noblades,noflowers,nocover,noshadow,nomip,notex').split(',');
mkdirSync(OUT, { recursive: true });

// ---- vùng đo (loại HUD, thẻ hướng dẫn, la bàn, nhân vật, thanh máu) + vùng cắt ×3 — toạ độ ảnh 1280×720
const CAMS = {
  game: { roi: [300, 250, 850, 360], ex: [[590, 320, 110, 150], [540, 495, 200, 40]], crop: [380, 240, 300, 128] },
  low: { roi: [150, 200, 980, 410], ex: [[560, 90, 180, 400], [540, 495, 200, 40]], crop: [120, 330, 300, 128] },
  macro: { roi: [150, 200, 980, 410], ex: [[430, 60, 410, 390], [540, 495, 200, 40]], crop: [300, 380, 300, 128] },
};

const browser = await chromium.launch({ headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] });
const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
await context.addInitScript((q) => { try { localStorage.setItem('huyenquan:quality', q); localStorage.removeItem('huyenquan:autoLow'); } catch (e) { /* ignore */ } }, QUALITY);
const page = await context.newPage();
const errs = [];
page.on('pageerror', (e) => errs.push('pageerror: ' + e.message.slice(0, 200)));
page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|WebSocket/.test(m.text())) errs.push('console: ' + m.text().slice(0, 200)); });
await page.goto(URL_, { waitUntil: 'domcontentloaded', timeout: 120000 }); // lần nạp đầu của server mới: Vite tối ưu lại phụ thuộc
await page.waitForSelector('#hq-gate button', { timeout: 120000 });
if (await page.$('#hq-gate input[name=date]')) {
  const vis = await page.$eval('#hq-gate input[name=date]', (e) => e.offsetParent !== null).catch(() => false);
  if (vis) { await page.fill('#hq-gate input[name=date]', '1994-05-12'); await page.click('#hq-gate button[type=submit]'); }
}
const go = page.locator('#hq-gate button', { hasText: /Mặc phẩm phục|Bước qua cổng/ });
await go.first().waitFor({ timeout: 30000 }); await go.first().click();
await page.waitForFunction(() => !!window.__hq?.renderer && document.getElementById('hq-loading')?.hidden === true, null, { timeout: 240000 });
await page.evaluate((h) => window.__hq.renderer.setDebugHour?.(h), HOUR);
await page.waitForTimeout(3000);
const clean = () => page.evaluate(() => document.querySelectorAll('.hq-tut, .hq-digest, .hq-toast').forEach((e) => e.remove()));

// ---- công tắc trong trang
await page.evaluate(() => {
  const F = window.__flora, R = window.__hq.renderer;
  const st = { cover: [], sun: [] };
  R.scene.traverse((o) => {
    if (o.isInstancedMesh && o.material && /^(shrub_card|shrub_stem|lfm_|rock_pebble|vc$)/.test(o.material.name || '')) st.cover.push(o);
    if (o.isDirectionalLight && o.castShadow) st.sun.push(o);
  });
  st.parts = (F && F.__dbg && F.__dbg.parts) || [];
  st.mat = F && F.__dbg && F.__dbg.mats ? F.__dbg.mats.blade : null;
  st.map0 = st.mat ? st.mat.map : null;
  st.min0 = st.map0 ? st.map0.minFilter : null;
  st.side0 = st.mat ? st.mat.side : null;
  st.nrm0 = st.parts.map((p) => { const a = p.kind === 'blade' ? p.mesh.geometry.getAttribute('normal') : null; return a ? { attr: a, arr: a.array.slice() } : null; });
  window.__dots = {
    st,
    reset() {
      if (F) F.setEnabled(true);
      for (const p of st.parts) p.mesh.visible = true;
      if (F && F.flowers) F.flowers.visible = true;
      for (const o of st.cover) o.visible = true;
      for (const s of st.sun) s.castShadow = true;
      if (st.mat && st.map0 && st.mat.map !== st.map0) { st.mat.map = st.map0; st.mat.color.setRGB(1, 1, 1); st.mat.needsUpdate = true; }
      if (st.map0 && st.map0.minFilter !== st.min0) { st.map0.minFilter = st.min0; st.map0.needsUpdate = true; }
      if (st.mat && st.mat.side !== st.side0) { st.mat.side = st.side0; st.mat.needsUpdate = true; }
      for (const k of st.nrm0) if (k && k.attr.array.some((v, i) => v !== k.arr[i])) { k.attr.array.set(k.arr); k.attr.needsUpdate = true; }
      if (st.hourSet) { window.__hq.renderer.setDebugHour?.(st.hour0); st.hourSet = false; }
    },
    apply(c) {
      const F = window.__flora, s = window.__dots.st;
      if (c === 'noflora' && F) F.setEnabled(false);
      if (c === 'nocards' || c === 'noblades' || c === 'noflowers') {
        const kind = c === 'nocards' ? 'card' : c === 'noblades' ? 'blade' : 'flower';
        for (const p of s.parts) if (p.kind === kind) p.mesh.visible = false;
        if (kind === 'flower' && F.flowers) F.flowers.visible = false;
      }
      if (c === 'nocover') for (const o of s.cover) o.visible = false;
      if (c === 'noshadow') for (const l of s.sun) l.castShadow = false;
      if (c === 'nomip' && s.map0) { s.map0.minFilter = 1006; s.map0.magFilter = 1006; s.map0.generateMipmaps = false; s.map0.needsUpdate = true; } // THREE.LinearFilter
      // --- thí nghiệm tìm CƠ CHẾ (chỉ trong trang): pháp tuyến lá đều hướng lên / chỉ vẽ mặt trước / đổi góc nắng
      if (c === 'normup') for (const k of s.nrm0) if (k) { const a = k.attr; for (let i = 0; i < a.count; i++) a.setXYZ(i, 0, 1, 0); a.needsUpdate = true; }
      if (c === 'frontside' && s.mat) { s.mat.side = 0; s.mat.needsUpdate = true; }
      if (c && c.startsWith('hour')) { const h = Number(c.slice(4)); if (!s.hourSet) s.hour0 = 10; s.hourSet = true; window.__hq.renderer.setDebugHour?.(h); }
      if (c === 'notex' && s.mat) { s.mat.map = null; s.mat.color.setRGB(0.12, 0.20, 0.045); s.mat.needsUpdate = true; }
    },
  };
});
const info = await page.evaluate(() => { const s = window.__dots.st; return { parts: s.parts.map((p) => `${p.kind}:${p.node || p.name || ''}:${p.mesh.geometry.instanceCount}`), cover: s.cover.length, sun: s.sun.length, map: s.map0 ? `${s.map0.image?.width}x${s.map0.image?.height} minFilter ${s.map0.minFilter} mips ${s.map0.mipmaps?.length ?? 'auto'}` : null, alphaTest: s.mat ? s.mat.alphaTest : null }; });
console.log('TRANG', JSON.stringify(info));

// ---- đếm đốm tối cô lập
async function countDots(file, cam) {
  const { data, info: im } = await sharp(file).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = im.width, H = im.height, L = new Float32Array(W * H);
  for (let i = 0; i < W * H; i++) L[i] = 0.2126 * data[i * 3] + 0.7152 * data[i * 3 + 1] + 0.0722 * data[i * 3 + 2];
  const [x0, y0, w, h] = CAMS[cam].roi, ex = CAMS[cam].ex;
  const inside = (x, y) => { if (x < x0 || y < y0 || x >= x0 + w || y >= y0 + h) return false; for (const [a, b, c2, d] of ex) if (x >= a && x < a + c2 && y >= b && y < b + d) return false; return true; };
  // trung bình 15×15 bằng bảng tích lũy
  const R = 7, sat = new Float64Array((W + 1) * (H + 1));
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) sat[(y + 1) * (W + 1) + x + 1] = sat[(y + 1) * (W + 1) + x] + L[y * W + x];
  for (let x = 0; x <= W; x++) for (let y = 0; y < H; y++) sat[(y + 1) * (W + 1) + x] += sat[y * (W + 1) + x];
  const box = (x, y) => { const a = Math.max(0, x - R), b = Math.max(0, y - R), c2 = Math.min(W - 1, x + R), d = Math.min(H - 1, y + R); return (sat[(d + 1) * (W + 1) + c2 + 1] - sat[b * (W + 1) + c2 + 1] - sat[(d + 1) * (W + 1) + a] + sat[b * (W + 1) + a]) / ((c2 - a + 1) * (d - b + 1)); };
  const dark = new Uint8Array(W * H);
  let n = 0, sr = 0, sg = 0, sb = 0;
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    if (!inside(x, y)) continue;
    const i = y * W + x, m = box(x, y);
    if (L[i] < 0.72 * m && L[i] < 120) dark[i] = 1;
  }
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const i = y * W + x;
    if (!dark[i]) continue;
    let nb = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) nb += dark[i + dy * W + dx];
    if (nb <= 2) { n++; sr += data[i * 3]; sg += data[i * 3 + 1]; sb += data[i * 3 + 2]; }
  }
  return { dots: n, rgb: n ? [sr / n, sg / n, sb / n].map((v) => +v.toFixed(0)) : null };
}

const results = [];
for (const s of SHOTS) {
  if (!ONLY.includes(s.id)) continue;
  const v = await page.evaluate(async (s) => {
    const R = window.__hq.renderer, gy = (x, z, y = 1) => (R.groundY ? R.groundY(x, z, y) : 0);
    const M = await import('/src/game/mansions.js'), W = await import('/src/game/world.js');
    let x, z;
    if (s.at.start) { const q = W.tileToWorld(W.START.x, W.START.y); x = q.x; z = q.z; }
    else if (s.at.estate != null) { const q = M.estateByH(s.at.estate).toWorld(s.at.local[0], s.at.local[1]); x = q.x; z = q.z; }
    else { x = s.at.x; z = s.at.z; }
    const g = gy(x, z, s.at.y ?? 1), [dx, dz] = s.dir || [0, 1];
    const back = (dist, up) => { const cx = x - dx * dist, cz = z - dz * dist; return [cx, Math.max(g, gy(cx, cz, s.at.y ?? 1)) + up, cz]; };
    return { x, z, g, cams: { low: { pos: back(4, 1), look: [x, g + 0.25, z] }, macro: { pos: back(1.6, 0.5), look: [x, g + 0.05, z] } } };
  }, s);
  await page.evaluate(([x, z]) => window.__hq.api.travel(x, z, 'chụp'), [v.x, v.z]);
  await page.waitForTimeout(s.waitMs || 9000);
  await clean();
  for (const cond of CONDS) {
    await page.evaluate((c) => { window.__dots.reset(); window.__dots.apply(c); }, cond);
    await page.waitForTimeout(900);
    for (const cam of ['game', 'low', 'macro']) {
      await page.evaluate((c) => window.__hq.renderer.setDebugCam(c), cam === 'game' ? null : v.cams[cam]);
      await page.waitForTimeout(1300); await clean();
      const file = `${OUT}/${s.id}-${cond}-${cam}.png`;
      await page.screenshot({ path: file });
      await page.waitForTimeout(300);
      await page.screenshot({ path: file });               // chụp hai lần: khung WebGL đầu phiên thi thoả ra đen
      const c = await countDots(file, cam);
      const [cx, cy, cw, ch] = CAMS[cam].crop;
      await sharp(file).extract({ left: cx, top: cy, width: cw, height: ch }).resize(cw * 3, ch * 3, { kernel: 'nearest' }).png().toFile(`${OUT}/z-${s.id}-${cond}-${cam}.png`);
      results.push({ id: s.id, cond, cam, file, ...c });
      console.log(`${s.id} ${cond.padEnd(9)} ${cam.padEnd(5)} đốm ${String(c.dots).padStart(5)} màu ${JSON.stringify(c.rgb)}`);
    }
    await page.evaluate(() => window.__hq.renderer.setDebugCam(null));
  }
  await page.evaluate(() => window.__dots.reset());
}
writeFileSync(`${OUT}/dots.json`, JSON.stringify({ url: URL_, quality: QUALITY, hour: HOUR, info, results, errs }, null, 1));
console.log(`xong ${results.length} ảnh · ${errs.length} lỗi · ${OUT}`);
await browser.close();
