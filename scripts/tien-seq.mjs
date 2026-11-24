// ĐI LIỀN NHIỀU TIÊN PHỦ (docs/IOS-DICH-CHUYEN-MANIFEST.md §20): nhật ký máy thật 2026-11-24 04:53 (bản KTX2) — phủ 290 → 287 → 291 trong
// 40 s, chết lúc phủ thứ ba «vào cảnh». Giả lập iPhone đi đúng chuỗi đó; sau mỗi chặng ép dọn rác rồi đo: tiến trình trang + GPU,
// heap JS, số canvas / ImageBitmap còn sống (tổng điểm ảnh), hình / texture của renderer. Nền tăng dần qua từng phủ = bộ nhớ đệm không dọn.
//   URL=http://localhost:5244/game.html PTS="5526,2386 4918,1142 6134,2358 -24,223" WAIT=30 node scripts/tien-seq.mjs
import { chromium, devices } from 'playwright';
import { execSync } from 'child_process';
const browser = await chromium.launch({ headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-precise-memory-info'] });
const ctx = await browser.newContext({ ...devices['iPhone 13 Pro'], viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true });
const page = await ctx.newPage();
// GL=1: đếm byte GPU THẬT đang sống (bộ đệm + texture) bằng móc WebGL2 — không phụ thuộc bộ cấp phát của tiến trình GPU Chrome
if (process.env.GL) await page.addInitScript(() => {
  const P = WebGL2RenderingContext.prototype, B = new Map(), T = new Map(), G = (globalThis.__gl = { B, T });
  const bound = new WeakMap(); // gl → { [target]: buffer }, texture đang gắn theo đơn vị
  const st = (gl) => { let s = bound.get(gl); if (!s) bound.set(gl, (s = { buf: {}, tex: {}, unit: 0 })); return s; };
  const bb = P.bindBuffer; P.bindBuffer = function (t, b) { st(this).buf[t] = b; return bb.call(this, t, b); };
  const bd = P.bufferData; P.bufferData = function (t, d, ...r) { const b = st(this).buf[t]; if (b) B.set(b, typeof d === 'number' ? d : d?.byteLength || 0); return bd.call(this, t, d, ...r); };
  const db = P.deleteBuffer; P.deleteBuffer = function (b) { B.delete(b); return db.call(this, b); };
  const at = P.activeTexture; P.activeTexture = function (u) { st(this).unit = u; return at.call(this, u); };
  const bt = P.bindTexture; P.bindTexture = function (t, x) { st(this).tex[st(this).unit + ':' + t] = x; return bt.call(this, t, x); };
  const cur = (gl, t) => st(gl).tex[st(gl).unit + ':' + t];
  const bpp = (f) => ({ 0x93B0: 1, 0x93D0: 1, 0x8E8C: 1, 0x8E8D: 1, 0x83F1: 0.5, 0x83F3: 1, 0x9274: 0.5, 0x9278: 1, 0x8C43: 4, 0x8058: 4, 0x881A: 8, 0x8814: 16, 0x822E: 4, 0x8229: 1, 0x8D62: 2 }[f] ?? 4);
  const ts = P.texStorage2D; P.texStorage2D = function (t, lv, f, w, h) { const x = cur(this, t); if (x) T.set(x, Math.round(w * h * bpp(f) * (lv > 1 ? 1.33 : 1) * (t === 0x8513 ? 6 : 1))); return ts.call(this, t, lv, f, w, h); };
  const ts3 = P.texStorage3D; P.texStorage3D = function (t, lv, f, w, h, d) { const x = cur(this, t); if (x) T.set(x, Math.round(w * h * d * bpp(f) * (lv > 1 ? 1.33 : 1))); return ts3.call(this, t, lv, f, w, h, d); };
  const ti = P.texImage2D; P.texImage2D = function (t, lv, f, ...r) { const x = cur(this, t); if (x && lv === 0) { const w = typeof r[0] === 'number' ? r[0] : r[r.length - 1]?.width || 0, h = typeof r[1] === 'number' ? r[1] : r[r.length - 1]?.height || 0; T.set(x, Math.max(T.get(x) || 0, Math.round(w * h * bpp(f) * 1.33))); } return ti.apply(this, [t, lv, f, ...r]); };
  const dt = P.deleteTexture; P.deleteTexture = function (x) { T.delete(x); return dt.call(this, x); };
});
// TRACK=1: mảng ≥ 64 KB tạo sau Sơn Môn — ghi ngăn xếp lúc tạo + WeakRef → cuối cùng (sau dọn rác) cộng cái CÒN SỐNG theo nơi tạo
if (process.env.TRACK) await page.addInitScript(() => {
  const C = (globalThis.__live = { on: false, list: [] });
  for (const T of [Float32Array, Float64Array, Uint32Array, Uint16Array, Uint8Array, Int8Array, Int16Array, Int32Array, Uint8ClampedArray]) {
    globalThis[T.name] = new Proxy(T, { construct(t, a) {
      const r = Reflect.construct(t, a);
      if (C.on && r.byteLength >= 65536 && !(a[0] instanceof ArrayBuffer)) {
        const s = (new Error().stack || '').split('\n').slice(2, 7).map((x) => x.trim().replace(/^at /, '').replace(/\(?https?:\/\/[^/]+\/(assets\/)?/, '').replace(/\)$/, '')).filter((x) => !/three\.module|three\.core|BufferGeometryUtils|BufferAttribute|BufferGeometry\./.test(x)).slice(0, 3).join(' ← ');
        C.list.push([s, r.byteLength, new WeakRef(r.buffer)]);
      }
      return r;
    } });
  }
});
const bcdp = await browser.newBrowserCDPSession();
const cdp = await ctx.newCDPSession(page);
const mem = async () => {
  const { processInfo } = await bcdp.send('SystemInfo.getProcessInfo');
  const pick = (t) => processInfo.filter((p) => p.type === t).map((p) => p.id);
  const q = (ids) => (ids.length ? Math.max(...execSync(`powershell -NoProfile -Command "Get-Process -Id ${ids.join(',')} | ForEach-Object { $_.PrivateMemorySize64 }"`).toString().trim().split('\n').map((b) => Math.round(Number(b) / 1e6))) : 0);
  return { r: q(pick('renderer')), g: q(pick('GPU')) };
};
// số đối tượng còn sống theo nguyên mẫu (CDP queryObjects — chỉ đối tượng đạt tới được) + tổng điểm ảnh
// đối tượng three còn sống (theo nguyên mẫu lấy từ chính cảnh) + tổng byte mảng của BufferAttribute (gồm mảng đọc ngược từ GPU)
async function three() {
  const kinds = { geo: 'g', attr: 'a', mesh: 'm', mat: 't', tex: 'x' }, out = {};
  for (const [k, w] of Object.entries(kinds)) {
    const { result: proto } = await cdp.send('Runtime.evaluate', { objectGroup: 'q', expression: `(() => { let r = null; window.__hq.renderer.scene.traverse((o) => { if (r) return; if (o.isMesh && o.geometry && o.material && !Array.isArray(o.material)) { const g = o.geometry, a = g.attributes.position, m = o.material, t = Object.values(m).find((v) => v && v.isTexture && !v.isCompressedTexture && !v.isDataTexture && !v.isCanvasTexture); r = ({ g: Object.getPrototypeOf(Object.getPrototypeOf(g)) === Object.prototype ? Object.getPrototypeOf(g) : Object.getPrototypeOf(g), a: a.isInterleavedBufferAttribute ? null : (a.constructor.name === 'BufferAttribute' ? Object.getPrototypeOf(a) : Object.getPrototypeOf(Object.getPrototypeOf(a))), m: Object.getPrototypeOf(Object.getPrototypeOf(o)) , t: (() => { let p = m; while (Object.getPrototypeOf(p) && Object.getPrototypeOf(p).constructor.name !== 'EventDispatcher') p = Object.getPrototypeOf(p); return p; })(), x: t ? (() => { let p = t; while (Object.getPrototypeOf(p) && Object.getPrototypeOf(p).constructor.name !== 'EventDispatcher') p = Object.getPrototypeOf(p); return p; })() : null })['${w}']; } }); return r; })()` });
    if (!proto.objectId) { out[k] = '?'; continue; }
    const { objects } = await cdp.send('Runtime.queryObjects', { prototypeObjectId: proto.objectId, objectGroup: 'q' });
    const { result } = await cdp.send('Runtime.callFunctionOn', { objectId: objects.objectId, objectGroup: 'q', functionDeclaration: `function () { let n = 0, b = 0; for (const o of this) { n++; if ('${k}' === 'attr') b += o.array?.byteLength || 0; if ('${k}' === 'geo' && o.index) b += 0; } return '${k}' === 'attr' ? n + ':' + Math.round(b / 1e6) + 'MB' : String(n); }`, returnByValue: true });
    out[k] = result.value;
  }
  await cdp.send('Runtime.releaseObjectGroup', { objectGroup: 'q' });
  return out;
}
async function live(ctor) {
  const { result: proto } = await cdp.send('Runtime.evaluate', { expression: `${ctor}.prototype`, objectGroup: 'q' });
  const { objects } = await cdp.send('Runtime.queryObjects', { prototypeObjectId: proto.objectId, objectGroup: 'q' });
  const { result } = await cdp.send('Runtime.callFunctionOn', { objectId: objects.objectId, objectGroup: 'q', functionDeclaration: 'function () { let n = 0, px = 0; for (const o of this) { n++; px += (o.width || 0) * (o.height || 0); } return n + ":" + Math.round(px * 4 / 1e6); }', returnByValue: true });
  await cdp.send('Runtime.releaseObjectGroup', { objectGroup: 'q' });
  return result.value;
}
await page.goto(process.env.URL, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('#hq-gate button', { timeout: 90000 });
if (await page.$('#hq-gate input[name=date]')) { const vis = await page.$eval('#hq-gate input[name=date]', (e) => e.offsetParent !== null).catch(() => false); if (vis) { await page.fill('#hq-gate input[name=date]', '1994-05-12'); await page.click('#hq-gate button[type=submit]'); } }
const go = page.locator('#hq-gate button', { hasText: /Mặc phẩm phục|Bước qua cổng/ }); await go.first().waitFor({ timeout: 60000 }); await go.first().click();
await page.waitForFunction(() => document.getElementById('hq-loading')?.hidden, null, { timeout: 180000 });
await page.waitForTimeout(8000);
let peak = 0;
const stage = async (label) => {
  await cdp.send('HeapProfiler.collectGarbage'); await page.waitForTimeout(1500);
  const m = await mem(); peak = Math.max(peak, m.r + m.g);
  const i = await page.evaluate(() => { const r = window.__hq.renderer, R = r.renderer || r.gl || r.webgl; const sum = (m) => { let b = 0; for (const v of m?.values() || []) b += v; return Math.round(b / 1e6); }; return [Math.round(performance.memory.usedJSHeapSize / 1e6), R?.info?.memory?.geometries, R?.info?.memory?.textures + (globalThis.__gl ? ` · GL đệm ${globalThis.__gl.B.size}:${sum(globalThis.__gl.B)}MB tex ${globalThis.__gl.T.size}:${sum(globalThis.__gl.T)}MB` : '')]; });
  const crumbs = await page.evaluate(() => (JSON.parse(localStorage.getItem('huyenquan:crashlog') || '{}').crumbs || []).filter((c) => /gỡ phủ|vào cảnh|dựng phu/.test(c)).slice(-3).join(' | '));
  console.log(`${label.padEnd(16)} trang ${String(m.r).padStart(5)}  GPU ${String(m.g).padStart(5)}  tổng ${String(m.r + m.g).padStart(5)}  heap ${String(i[0]).padStart(4)}  hình ${i[1]}  tex ${i[2]}  canvas ${await live('HTMLCanvasElement')}  bitmap ${await live('ImageBitmap')}  three ${JSON.stringify(await three())} rb ${JSON.stringify(await page.evaluate(() => globalThis.__gpuFree))}`);
};
await stage('Sơn Môn');
// SAMPLE=1: lấy mẫu cấp phát từ đây — cuối cùng (sau dọn rác) chỉ còn đối tượng SỐNG → hàm nào cấp phát phần bộ nhớ bị giữ lại
if (process.env.SAMPLE) await cdp.send('HeapProfiler.startSampling', { samplingInterval: 32768 });
if (process.env.TRACK) await page.evaluate(() => { __live.on = true; });
for (const p of (process.env.PTS || '5526,2386 4918,1142 6134,2358 -24,223').split(/\s+/)) {
  const [x, z] = p.split(',').map(Number);
  await page.evaluate(([x, z]) => window.__hq.api.travel(x, z, 'đo'), [x, z]);
  for (let t = 0; t < Number(process.env.WAIT || 30); t += 5) { await page.waitForTimeout(5000); const m = await mem(); peak = Math.max(peak, m.r + m.g); }
  await stage(`@${p}`);
}
console.log('đỉnh trang+GPU', peak);
if (process.env.TRACK) {
  await cdp.send('HeapProfiler.collectGarbage'); await page.waitForTimeout(1000); await cdp.send('HeapProfiler.collectGarbage');
  const r = await page.evaluate(() => { const m = new Map(), seen = new Set(); let all = 0, alive = 0; for (const [s, b, w] of __live.list) { all += b; const buf = w.deref(); if (!buf || seen.has(buf)) continue; seen.add(buf); alive += buf.byteLength; m.set(s, (m.get(s) || 0) + buf.byteLength); } return { all, alive, top: [...m].sort((a, b) => b[1] - a[1]).slice(0, 30) }; });
  console.log(`--- mảng ≥64 KB tạo sau Sơn Môn: ${Math.round(r.all / 1e6)} MB, CÒN SỐNG ${Math.round(r.alive / 1e6)} MB — theo nơi tạo:`);
  for (const [s, b] of r.top) console.log(String((b / 1e6).toFixed(1)).padStart(7), s.slice(0, 240));
}
if (process.env.SAMPLE) {
  await cdp.send('HeapProfiler.collectGarbage');
  const { profile } = await cdp.send('HeapProfiler.getSamplingProfile');
  const agg = new Map(), self = new Map();
  const fr = (c) => `${c.functionName || '(vô danh)'}@${(c.url || '').split('/').pop()}:${c.lineNumber + 1}`;
  const lib = (c) => /three\.module|three\.core|BufferGeometryUtils|GLTFLoader|meshopt/.test(c.url) || !c.url;
  const walk = (nd, path) => {
    const p2 = [...path, nd.callFrame];
    if (nd.selfSize) {
      const own = p2.filter((c) => !lib(c)).slice(-3).map(fr).join(' ← ');
      agg.set(own, (agg.get(own) || 0) + nd.selfSize);
      const f = fr(p2.filter((c) => !lib(c)).slice(-1)[0] || nd.callFrame); self.set(f, (self.get(f) || 0) + nd.selfSize);
    }
    for (const c of nd.children || []) walk(c, p2);
  };
  walk(profile.head, []);
  const top = (m, n) => [...m].sort((a, b) => b[1] - a[1]).slice(0, n);
  console.log('--- bộ nhớ SỐNG cấp phát sau Sơn Môn, theo hàm gần nhất ngoài three (MB):');
  for (const [k, v] of top(self, 25)) console.log(String((v / 1e6).toFixed(1)).padStart(7), k);
  console.log('--- theo chuỗi 3 hàm:');
  for (const [k, v] of top(agg, 25)) console.log(String((v / 1e6).toFixed(1)).padStart(7), k.slice(0, 230));
}
await browser.close();
