// Vạt dưới rig master khi ngồi — morph sửa theo dáng (characters.js › buildCorr, manifest MESHY-CREDIT §7.15).
// Đo trên CÙNG một khung dáng, sửa TẮT / BẬT (setRobeCorr), cả lưới xa (.lod) lẫn gần:
//  · gãy khúc: số cặp mặt kề trong vùng váy có góc gập > 45° và p95 góc gập (vị trí SAU skin, kể cả morph);
//  · xuyên đùi: số đỉnh váy nằm trong trụ đùi (khoảng cách tới đoạn hông → gối < bán kính đo ở dáng đứng, p10);
//  · logic: đứng = bản gốc, ngồi = bản sửa, gục bàn = gốc, tắt = không sửa; bộ đếm built / apply; thời gian dựng.
// Ảnh A/B: output/meshy-integrate-2026-12-18/sit/robe-corr.jpg. Tham số dò: argv[2] JSON → globalThis.__corrP.
import { chromium } from 'playwright'; import sharp from 'sharp';
const OUT = 'output/meshy-integrate-2026-12-18/sit';
const b = await chromium.launch({ headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const page = await (await b.newContext({ viewport: { width: 900, height: 900 } })).newPage();
const CP = process.argv[2]; if (CP) await page.addInitScript((j) => { globalThis.__corrP = JSON.parse(j); }, CP);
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
  const tick = (n = 4) => { for (let k = 0; k < n; k++) ch.update(0.01); ch.obj.updateMatrixWorld(true); };
  const which = () => meshes.map((m) => (m.geometry.userData.corrIdx !== undefined ? 'sửa' : m.geometry === m.userData.geo1 ? 'vá' : m.geometry === m.userData.geo0 ? 'gốc' : '?')).join('/');
  // vùng váy theo lưới gốc (cùng chỉ số đỉnh cho mọi bản geometry)
  const prep = meshes.map((o) => {
    const g = o.userData.geo0, P = g.attributes.position, ix = g.index; if (!g.boundingBox) g.computeBoundingBox();
    const bb = g.boundingBox, H = bb.max.y - bb.min.y, inS = (i) => { const y = (P.getY(i) - bb.min.y) / H; return y > 0.14 && y < 0.52; };
    const key = (i) => `${Math.round(P.getX(i) * 2e4)},${Math.round(P.getY(i) * 2e4)},${Math.round(P.getZ(i) * 2e4)}`;
    const edges = new Map(), tris = [];
    for (let t = 0; t < ix.count; t += 3) { const a = ix.getX(t), b2 = ix.getX(t + 1), c = ix.getX(t + 2); if (!(inS(a) && inS(b2) && inS(c))) continue; const ti = tris.length; tris.push([a, b2, c]); for (const [u, v] of [[a, b2], [b2, c], [c, a]]) { const k = [key(u), key(v)].sort().join('|'); (edges.get(k) || edges.set(k, []).get(k)).push(ti); } }
    const pairs = [...edges.values()].filter((x) => x.length === 2);
    const sv = [...new Set(tris.flat())];
    return { o, tris, pairs, sv };
  });
  const bones = meshes[0].skeleton.bones, bn = (n) => bones.find((x) => x.name === n);
  const thighs = [['LeftUpLeg', 'LeftLeg'], ['RightUpLeg', 'RightLeg']].map(([a, b2]) => [bn(a), bn(b2)]);
  const v = new THREE.Vector3(), A = new THREE.Vector3(), B = new THREE.Vector3(), cl = new THREE.Vector3(), seg = new THREE.Line3();
  const posed = (o, ids) => { o.skeleton.update(); const m = new Map(); for (const i of ids) { o.getVertexPosition(i, v); m.set(i, v.clone().applyMatrix4(o.matrixWorld)); } return m; };
  const thighD = (p) => Math.min(...thighs.map(([h, k]) => { h.getWorldPosition(A); k.getWorldPosition(B); seg.set(A, B); seg.closestPointToPoint(p, true, cl); return cl.distanceTo(p); }));
  const measure = (rad) => prep.map(({ o, tris, pairs, sv }) => {
    const X = posed(o, sv), N = tris.map(([a, b2, c]) => new THREE.Vector3().subVectors(X.get(b2), X.get(a)).cross(new THREE.Vector3().subVectors(X.get(c), X.get(a))).normalize());
    const ang = pairs.map(([p, q]) => Math.acos(Math.max(-1, Math.min(1, N[p].dot(N[q])))) * 180 / Math.PI).sort((x, y) => x - y);
    const inside = rad ? [...X.values()].filter((p) => thighD(p) < rad[0]).length : 0;
    // giãn: cạnh váy dài > 1,5× lúc nghỉ (rách / kéo căng); xoè: bề ngang váy (theo trục ngang nhân vật) phần dưới hông
    let st15 = 0, ne = 0, ei = 0; const Lr = (o.userData.__Lref ||= []), first = !Lr.length; // chiều dài tham chiếu = dáng đứng (lần đo đầu)
    for (const [a, b2, c] of tris) for (const [u, w] of [[a, b2], [b2, c], [c, a]]) { const d = X.get(u).distanceTo(X.get(w)); if (first) Lr.push(d); const L = Lr[ei++]; if (L < 1e-5) continue; ne++; if (d > 1.5 * L) st15++; }
    const hips = bn('Hips').getWorldPosition(new THREE.Vector3()), side = new THREE.Vector3(1, 0, 0).transformDirection(ch.obj.matrixWorld);
    const lat = [...X.values()].filter((p) => p.y < hips.y).map((p) => p.clone().sub(hips).dot(side)).sort((x, y) => x - y);
    const spread = lat.length ? lat[Math.floor(lat.length * 0.98)] - lat[Math.floor(lat.length * 0.02)] : 0;
    const hd = ['LeftHand', 'RightHand'].map((h) => { const hp = bn(h).getWorldPosition(new THREE.Vector3()); let d = 9; for (const p of X.values()) d = Math.min(d, p.distanceTo(hp)); return +d.toFixed(3); });
    return { hand: hd, n45: ang.filter((x) => x > 45).length, p95: +ang[Math.floor(ang.length * 0.95)].toFixed(1), inside, st15, ne, spread: +spread.toFixed(3), dT: [...X.values()].map(thighD) };
  });
  const res = { stats0: { ...C.robeCorrStats } };
  // bán kính trụ đùi: p10 khoảng cách đỉnh váy → trục đùi ở dáng đứng (váy chưa gập)
  ch.unseat(); ch.setBase('idle'); tick(30);
  const st = measure(null); const rad = st.map((s) => { const d = s.dT.filter((x) => x < 0.25).sort((x, y) => x - y); return d[Math.floor(d.length * 0.1)] || 0.05; });
  res.rad = rad.map((x) => +x.toFixed(3)); res.logic = { dung: which() };
  const pose = async (n) => { ch.setBase('sit'); ch.sitStyle(n); for (let k = 0; k < 50; k++) { ch.chairSit(0.45, k * 0.05); ch.update(0.05); } for (let k = 0; k < 30 && which() !== 'sửa/sửa'; k++) { await new Promise((res) => setTimeout(res, 170)); ch.update(0.001); } ch.obj.updateMatrixWorld(true); };
  res.off = {}; res.on = {};
  for (const n of ['sit', 'sit2', 'doze']) {
    await pose(n); res.logic[n] = which();
    // A/B công bằng: CÙNG một khung (không update giữa hai lần đo) — đổi geometry trực tiếp
    const c = measure(rad); const keep = meshes.map((m) => m.geometry); meshes.forEach((m) => { m.geometry = m.userData.geo1; }); const a = measure(rad); meshes.forEach((m, k) => { m.geometry = keep[k]; });
    C.setRobeCorr(false); tick(1); res.logic[n + 'Tat'] = which(); C.setRobeCorr(true); tick(1);
    res.off[n] = a.map((x) => ({ ...x, dT: undefined })); res.on[n] = c.map((x) => ({ ...x, dT: undefined }));
  }
  ch.sitStyle('deskdoze'); for (let k = 0; k < 30; k++) { ch.chairSit(0.45, k * 0.05); ch.update(0.05); } res.logic.gucBan = which();
  // ảnh A/B: 3 góc × tắt / bật, dáng sit
  await pose('sit'); const shots = []; const gl = window.__hq.renderer.webgl;
  for (const on of [false, true]) { C.setRobeCorr(on); tick(1); for (const [nm, cp] of [['chinh dien', [0, 0.75, 3.2]], ['3/4', [2.3, 0.75, 2.3]], ['ben', [3.2, 0.75, 0.3]]]) { const cam = new THREE.PerspectiveCamera(30, 1, 0.05, 50); const bx = new THREE.Box3().setFromObject(ch.obj), cc = bx.getCenter(new THREE.Vector3()); cam.position.set(cc.x + cp[0], cc.y + cp[1] - 0.75, cc.z + cp[2]); cam.lookAt(cc.x, cc.y - 0.2, cc.z); gl.setRenderTarget(null); gl.render(sc, cam); shots.push({ on, nm, img: gl.domElement.toDataURL('image/jpeg', 0.9) }); } }
  C.setRobeCorr(true); ch.unseat(); ch.setBase('idle'); tick(10); res.logic.dungLai = which();
  res.stats = { ...C.robeCorrStats }; ch.dispose();
  return { ...res, shots };
});
const tiles = []; for (const s of r.shots) { const ib = Buffer.from(s.img.split(',')[1], 'base64'), md = await sharp(ib).metadata(), c = Math.min(md.width, md.height); tiles.push(await sharp(ib).extract({ left: (md.width - c) >> 1, top: (md.height - c) >> 1, width: c, height: c }).resize(400, 400).composite([{ input: Buffer.from(`<svg width="400" height="24"><rect width="400" height="24" fill="#000a"/><text x="6" y="17" font-size="15" fill="#ff0" font-family="Arial">master ngồi · ${s.nm} · sửa váy ${s.on ? 'BẬT' : 'TẮT'}</text></svg>`), top: 0, left: 0 }]).jpeg().toBuffer()); }
await sharp({ create: { width: 1200, height: 800, channels: 3, background: '#000' } }).composite(tiles.map((t, i) => ({ input: t, left: (i % 3) * 400, top: Math.floor(i / 3) * 400 }))).jpeg({ quality: 88 }).toFile(`${OUT}/robe-corr.jpg`);
delete r.shots; console.log(JSON.stringify({ ...r, errs }));
const K = ['sit', 'sit2', 'doze'], sm = (o, f2) => K.reduce((a, k) => a + o[k].reduce((x, y) => x + f2(y), 0), 0);
const chk = (ok, t) => console.log((ok ? 'ĐẠT ' : 'TRƯỢT') + '  ' + t);
chk(r.stats.built >= 2 && r.stats.verts > 0, `dựng morph sửa cho cả lưới xa + gần (${r.stats.built} bản, ${r.stats.verts} đỉnh, ${r.stats.ms.toFixed(0)} ms tổng)`);
console.log(`(thông tin) cặp mặt gập > 45°: ${sm(r.off, (x) => x.n45)} → ${sm(r.on, (x) => x.n45)} · p95 ${K.map((k) => r.off[k].map((x, m) => `${x.p95}→${r.on[k][m].p95}`).join(' ')).join(' · ')}`);
chk(K.every((k) => r.on[k].every((x, m) => x.spread <= 0.8 * r.off[k][m].spread)), `vạt không xoè ngang: bề ngang váy dưới hông giảm ≥ 20 % mọi kiểu ngồi / lưới (${K.map((k) => r.off[k].map((x, m) => `${x.spread}→${r.on[k][m].spread}`).join(' ')).join(' · ')} m)`);
chk(sm(r.on, (x) => x.st15) <= sm(r.off, (x) => x.st15) + 0.015 * sm(r.on, (x) => x.ne), `không rách / kéo căng (thêm ≤ 1,5 % số cạnh): cạnh giãn > 1,5× dáng đứng ${sm(r.off, (x) => x.st15)} → ${sm(r.on, (x) => x.st15)} (trên ${sm(r.on, (x) => x.ne)} cạnh)`);
chk(sm(r.on, (x) => x.inside) <= 0.5 * sm(r.off, (x) => x.inside), `xuyên đùi giảm ≥ 50 %: đỉnh váy trong trụ đùi ${sm(r.off, (x) => x.inside)} → ${sm(r.on, (x) => x.inside)}`);
const hds = (o) => K.map((k) => o[k][1].hand); console.log(`(thông tin) tay → vải gần nhất (lưới gần, trái/phải, m): tắt ${JSON.stringify(hds(r.off))} · bật ${JSON.stringify(hds(r.on))}`);
chk(K.every((k) => Math.min(...r.on[k][1].hand) <= Math.max(0.06, Math.min(...r.off[k][1].hand) + 0.02)), `bàn tay gần lòng vẫn đặt trên vải (6 pha / clip + ghim vải dưới tay): ${K.map((k) => `${Math.min(...r.off[k][1].hand)}→${Math.min(...r.on[k][1].hand)}`).join(' · ')} m`);
chk(r.stats.pinned > 0, `cổng ghim dưới tay chạy thật (pinned ${r.stats.pinned})`);
chk(r.logic.dung === 'gốc/gốc' && K.every((k) => r.logic[k] === 'sửa/sửa' && r.logic[k + 'Tat'] === 'vá/vá') && r.logic.gucBan === 'gốc/gốc' && r.logic.dungLai === 'gốc/gốc', `đổi bản đúng: ${JSON.stringify(r.logic)}`);
chk(r.stats.apply > 0, `cổng bật ảnh hưởng morph chạy thật (apply ${r.stats.apply})`);
chk(r.stats.ms / Math.max(1, r.stats.built) < 200, `dựng một lần / (lưới, clip): trung bình ${(r.stats.ms / Math.max(1, r.stats.built)).toFixed(0)} ms`);
chk(r.errs?.length === 0 || errs.length === 0, '0 lỗi trang');
await b.close();
