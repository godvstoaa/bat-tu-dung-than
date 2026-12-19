// Vạt áo trước rig master (characters.js › robeFix, manifest MESHY-CREDIT §7.12): đo RIÊNG vùng vạt trước (cao 0,42–0,82 thân,
// nửa trước) — số cạnh giãn > 2× trung vị — ở 6 dáng, bản vá TẮT / BẬT (setRobeFix), cả lưới xa (.lod) lẫn lưới gần; ảnh A/B ngồi.
import { chromium } from 'playwright'; import sharp from 'sharp';
const OUT = 'output/meshy-integrate-2026-12-18/sit';
const b = await chromium.launch({ headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const page = await (await b.newContext({ viewport: { width: 900, height: 900 } })).newPage();
const RP = process.argv[2]; if (RP) await page.addInitScript((j) => { globalThis.__robeP = JSON.parse(j); }, RP);
const errs = []; page.on('pageerror', (e) => errs.push(e.message.slice(0, 200)));
await page.goto('http://localhost:5180/game.html', { waitUntil: 'domcontentloaded', timeout: 240000 });
await page.waitForSelector('#hq-gate button', { timeout: 120000 });
if (await page.$('#hq-gate input[name=date]')) { const vis = await page.$eval('#hq-gate input[name=date]', (e) => e.offsetParent !== null).catch(() => false); if (vis) { await page.fill('#hq-gate input[name=date]', '1994-05-12'); await page.click('#hq-gate button[type=submit]'); } }
const go = page.locator('#hq-gate button', { hasText: /Mặc phẩm phục|Bước qua cổng/ }); await go.first().waitFor({ timeout: 30000 }); await go.first().click();
await page.waitForFunction(() => document.getElementById('hq-loading')?.hidden, null, { timeout: 240000 });
const r = await page.evaluate(async () => {
  const f = (re) => performance.getEntriesByType('resource').map((e) => e.name).find((u) => re.test(u));
  const C = await import(f(/\/src\/game\/characters\.js/) || '/src/game/characters.js'), THREE = await import(f(/\/deps\/three\.js/));
  const sc = new THREE.Scene(); sc.background = new THREE.Color(0x3a3530); sc.add(new THREE.HemisphereLight(0xfff2e0, 0x504030, 1.6)); const dl = new THREE.DirectionalLight(0xffffff, 2.2); dl.position.set(2, 4, 3); sc.add(dl);
  const ch = await C.createCharacter('master'); sc.add(ch.obj);
  C.setViewer(new THREE.Vector3(0, 1.5, 1.5));
  for (let i = 0; i < 90 && !(ch.has('deskdoze') && ch.lodState().nearState === 'ready'); i++) { ch.update(0.05); await new Promise((res) => setTimeout(res, 1000)); }
  const meshes = []; ch.obj.traverse((o) => { if (o.isSkinnedMesh) meshes.push(o); });
  const va = new THREE.Vector3(), vb = new THREE.Vector3(), ra = new THREE.Vector3(), rb = new THREE.Vector3();
  const prep = meshes.map((o) => { const g = o.userData.geo0 || o.geometry, P = g.attributes.position, ix = g.index; if (!g.boundingBox) g.computeBoundingBox(); const bb = g.boundingBox, H = bb.max.y - bb.min.y, zm = (bb.min.z + bb.max.z) / 2;
    const inB = (i) => { const y = (P.getY(i) - bb.min.y) / H; return y > 0.42 && y < 0.82 && P.getZ(i) > zm; }; const inS = (i) => { const y = (P.getY(i) - bb.min.y) / H; return y > 0.2 && y < 0.5 && !inB(i); }; const E = [], A = [], S = [];
    for (let t = 0; t < ix.count; t += 3) for (let e = 0; e < 3; e++) { const i = ix.getX(t + e), j = ix.getX(t + (e + 1) % 3); (inB(i) && inB(j) ? E : A).push([i, j]); if (inS(i) && inS(j)) S.push([i, j]); }
    return { o, P, E, S, A: A.filter((_, k) => k % 7 === 0) }; });
  const len = (o, P, i, j) => { ra.fromBufferAttribute(P, i); rb.fromBufferAttribute(P, j); const L = ra.distanceTo(rb); if (L < 1e-5) return null; o.getVertexPosition(i, va); o.getVertexPosition(j, vb); return va.distanceTo(vb) / L; };
  const band = () => prep.map(({ o, P, E: E0, S, A }) => { const E = globalThis.__skirt ? S : E0; const md = A.map(([i, j]) => len(o, P, i, j)).filter((x) => x != null).sort((x, y) => x - y)[A.length >> 1]; let n2 = 0, nc = 0; for (const [i, j] of E) { const v = len(o, P, i, j); if (v == null) continue; if (v / md > 2) n2++; else if (v / md < 0.4) nc++; } globalThis.__comp = (globalThis.__comp || []); globalThis.__comp.push(nc); return n2; });
  const pose = (n, ph = 0) => { if (n === 'idle' || n === 'walk') { ch.unseat(); ch.setBase(n); for (let k = 0; k < 30 + ph * 7; k++) ch.update(0.05); } else { ch.setBase('sit'); ch.sitStyle(n); for (let k = 0; k < 40; k++) { ch.chairSit(0.45, k * 0.05); ch.update(0.05); } } ch.obj.updateMatrixWorld(true); };
  const res = { meshes: meshes.map((o) => o.geometry.attributes.position.count), stats: { ...C.robeFixStats } }, shots = [];
  const gl = window.__hq.renderer.webgl;
  // A/B chính xác: CÙNG một khung dáng, đo tắt rồi bật (bộ não chọn clip đứng ngẫu nhiên → so hai lần chạy khác nhau là so nhiễu)
  const setG = (k) => { for (const m of meshes) m.geometry = m.userData[k] || m.userData.geo0; };
  // A/B trọng số: đặt geometry trực tiếp (không update → bộ não không đổi clip giữa hai lần đo)
  const ab = () => { const keep = meshes.map((m) => m.geometry); setG('geo0'); const x = band(); setG('geo1'); const y = band(); meshes.forEach((m, k) => { m.geometry = keep[k]; }); return [x, y]; };
  // logic đổi bản lúc chạy: danh tính geometry theo trạng thái
  const which = () => meshes.map((m) => (m.geometry === m.userData.geo1 || m.geometry.userData.corrSrc === m.userData.geo1 ? 'vá' : m.geometry === m.userData.geo0 ? 'gốc' : '?')).join('/');
  const tick = () => { for (let k = 0; k < 4; k++) ch.update(0.01); };
  res.logic = {}; ch.unseat(); ch.setBase('idle'); tick(); res.logic.dung = which();
  ch.setBase('sit'); ch.sitStyle('sit'); ch.chairSit(0.45, 0); tick(); res.logic.ngoi = which();
  ch.sitStyle('deskdoze'); ch.chairSit(0.45, 0); tick(); res.logic.gucBan = which();
  C.setRobeFix(false); ch.sitStyle('sit'); ch.chairSit(0.45, 0); tick(); res.logic.tatToanCuc = which(); C.setRobeFix(true);
  res.tat = {}; res.bat = {};
  res.comp = {}; for (const n of ['sit', 'sit2', 'doze']) { pose(n); const keep = meshes.map((m) => m.geometry); globalThis.__comp = []; setG('geo0'); band(); const c0 = globalThis.__comp.slice(); globalThis.__comp = []; setG('geo1'); band(); res.comp[n] = [c0, globalThis.__comp.slice()]; meshes.forEach((m, k) => { m.geometry = keep[k]; }); }
  for (const n of ['idle', 'sit', 'sit2', 'deskdoze', 'doze']) { const W = [[0, 0], [0, 0]]; for (let rep = 0; rep < (n === 'idle' ? 3 : 1); rep++) { pose(n, rep); ab().forEach((v, k) => v.forEach((q, m) => { W[k][m] += q; })); } res.tat[n] = W[0]; res.bat[n] = W[1]; }
  { const W = [[0, 0], [0, 0]]; for (let ph = 0; ph < 6; ph++) { pose('walk', ph); ab().forEach((v, k) => v.forEach((q, m) => { W[k][m] += q; })); } res.tat.walk = W[0]; res.bat.walk = W[1]; }
  // vùng váy (vạt dưới quanh hông)
  globalThis.__skirt = true; res.skirtT = {}; res.skirtB = {};
  res.skirtC = {}; for (const n of ['idle', 'sit', 'sit2', 'doze']) { pose(n); const keep = meshes.map((m) => m.geometry); globalThis.__comp = []; setG('geo0'); res.skirtT[n] = band(); const c0 = globalThis.__comp.reduce((a, b2) => a + b2, 0); globalThis.__comp = []; setG('geo1'); res.skirtB[n] = band(); res.skirtC[n] = [c0, globalThis.__comp.reduce((a, b2) => a + b2, 0)]; meshes.forEach((m, k) => { m.geometry = keep[k]; }); }
  globalThis.__skirt = false;
  pose('sit');
  for (const on of [false, true]) { C.setRobeFix(on); ch.update(1e-6); for (const [nm, cp] of [['chinh dien', [0, 0.75, 3.2]], ['ben', [3.2, 0.75, 0.3]]]) { const cam = new THREE.PerspectiveCamera(32, 1, 0.05, 50); cam.position.set(...cp); const bx = new THREE.Box3().setFromObject(ch.obj), cc = bx.getCenter(new THREE.Vector3()); cam.position.add(new THREE.Vector3(cc.x, cc.y - 0.75, cc.z)); cam.lookAt(cc.x, cc.y - 0.15, cc.z); gl.setRenderTarget(null); gl.render(sc, cam); shots.push({ on, nm, img: gl.domElement.toDataURL('image/jpeg', 0.88) }); } }
  C.setRobeFix(true); res.stats2 = { ...C.robeFixStats }; ch.dispose();
  return { ...res, shots };
});
const tiles = []; for (const s of r.shots) { const ib = Buffer.from(s.img.split(',')[1], 'base64'), md = await sharp(ib).metadata(), c = Math.min(md.width, md.height); tiles.push(await sharp(ib).extract({ left: (md.width - c) >> 1, top: (md.height - c) >> 1, width: c, height: c }).resize(400, 400).composite([{ input: Buffer.from(`<svg width="400" height="24"><rect width="400" height="24" fill="#000a"/><text x="6" y="17" font-size="15" fill="#ff0" font-family="Arial">master ngồi · ${s.nm} · vá ${s.on ? 'BẬT' : 'TẮT'}</text></svg>`), top: 0, left: 0 }]).jpeg().toBuffer()); }
await sharp({ create: { width: 800, height: 800, channels: 3, background: '#000' } }).composite(tiles.map((t, i) => ({ input: t, left: (i >> 1) * 400, top: (i % 2) * 400 }))).jpeg({ quality: 86 }).toFile(`${OUT}/robe-ab.jpg`);
delete r.shots; console.log(JSON.stringify({ ...r, errs }));
const sum = (row, ks) => ks.reduce((a, k) => a + row[k].reduce((x, y) => x + y, 0), 0), SITS = ['sit', 'sit2', 'doze']; // gục bàn: lúc chạy dùng bản gốc
const chk = (ok, t) => console.log((ok ? 'ĐẠT ' : 'TRƯỢT') + '  ' + t);
chk(r.stats2.meshes >= 2 && r.stats.verts > 0, `bản vá dựng cho cả lưới xa + gần (${r.stats.meshes} lưới, ${r.stats.verts} đỉnh)`);
chk(sum(r.bat, SITS) <= 0.7 * sum(r.tat, SITS), `vạt trước, 3 kiểu ngồi dùng bản vá: cạnh giãn > 2× giảm ≥ 30 % (${sum(r.tat, SITS)} → ${sum(r.bat, SITS)})`);
chk(SITS.every((k) => r.bat[k].every((v, m) => v <= r.tat[k][m])), 'không kiểu ngồi nào xấu đi, cả lưới xa lẫn gần');
chk(r.logic.dung === 'gốc/gốc' && r.logic.ngoi === 'vá/vá' && r.logic.gucBan === 'gốc/gốc' && r.logic.tatToanCuc === 'gốc/gốc', `đổi bản đúng trạng thái: đứng ${r.logic.dung} · ngồi ${r.logic.ngoi} · gục bàn ${r.logic.gucBan} · tắt ${r.logic.tatToanCuc} (đứng / đi dùng bản gốc = giữ nguyên tuyệt đối)`);
chk(r.stats2.swaps > 0, `cổng đổi bản chạy thật (swaps ${r.stats2.swaps})`);
const cs = (k) => r.comp[k].map((a) => a.reduce((x, y) => x + y, 0)); const C0 = ['sit', 'sit2', 'doze'].reduce((a, k) => a + cs(k)[0], 0), C1 = ['sit', 'sit2', 'doze'].reduce((a, k) => a + cs(k)[1], 0);
chk(C1 <= 1.15 * C0 + 20, `cạnh nén gập < 0,4× không tăng quá 15 % (${C0} → ${C1})`);
const SK = ['sit', 'sit2', 'doze'], st = (o) => SK.reduce((a, k) => a + o[k][0] + o[k][1], 0);
console.log(`(thông tin, vùng váy tắt k2 = 0) vạt dưới giãn ${st(r.skirtT)} → ${st(r.skirtB)}`); if (0) chk(st(r.skirtB) <= 0.5 * st(r.skirtT), `vạt dưới quanh hông khi ngồi: cạnh giãn > 2× giảm ≥ 50 % (${st(r.skirtT)} → ${st(r.skirtB)})`);
if (0) chk(SK.reduce((a, k) => a + r.skirtC[k][1], 0) <= 1.15 * SK.reduce((a, k) => a + r.skirtC[k][0], 0) + 20, `vạt dưới: cạnh nén gập không tăng quá 15 % (${SK.reduce((a, k) => a + r.skirtC[k][0], 0)} → ${SK.reduce((a, k) => a + r.skirtC[k][1], 0)})`);
chk(errs.length === 0, '0 lỗi trang');
await b.close();
