// Thử công tắc iPhone + cầu chì trên bản đã dựng, bằng trình duyệt thật: QH_URL=… node scripts/quanghoc-cauchi.mjs <nhóm>
// nhóm: ip (iPhone) · may (máy tính thường, hỏng shader lúc nạp) · choi (hỏng shader lúc chơi) · mat (mất ngữ cảnh ở mức thấp) · sap (hai lần sập)
import { mkdirSync } from 'node:fs'; import { launch, enter, BASE } from './quanghoc-lib.mjs';
const nhom = process.argv[2], D = 'output/cauchi'; mkdirSync(D, { recursive: true });
let hong = 0; const dung = (ten, ok, them = '') => { if (!ok) hong++; console.log(`${ok ? '✓' : '✗'} ${ten}${them ? ' — ' + them : ''}`); };
const doc = (p) => p.evaluate(() => { const R = window.__hq?.renderer, q = R?.qh?.report?.(); let nk = ''; try { nk = localStorage.getItem('huyenquan:crashlog') || ''; } catch (e) { /* */ } const v = nk.match(/vào 3D: [^"]*?(Quang Học|cách vẽ cũ \([^)]*\))/g); return { qh: !!R?.qh, cauChi: q?.cauChi || null, lui: localStorage.getItem('huyenquan:qhlui'), song: localStorage.getItem('huyenquan:qhsong'), muc: document.documentElement.dataset.hqQuality, ghi: v ? v[v.length - 1] : '' }; });
const demNap = (page) => { let n = 0; page.on('domcontentloaded', () => n++); return () => n; };
const IP = { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1', viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true };
const vao = async (ctx, o) => { const S = await enter(ctx, o); await S.page.waitForTimeout(2500); return { ...S, errs: S.errs.filter((e) => !/\[facegen\]|X3577/.test(e)), r: await doc(S.page) }; };

if (nhom === 'ip') {
  const B = await launch(); 
  for (const [q, bat] of [['', false], ['qh=on', true]]) {
    const c = await B.browser.newContext(IP), S = await vao(c, { q, quality: '' }); await S.page.screenshot({ path: `${D}/ip-${bat ? 'on' : 'macdinh'}.jpg`, type: 'jpeg', quality: 82 });
    dung(`iPhone ${q || 'mặc định'}: lớp mới ${bat ? 'bật' : 'tắt'}`, S.r.qh === bat, JSON.stringify(S.r)); dung(`iPhone ${q || 'mặc định'}: 0 lỗi, vào ${(S.enterMs / 1000).toFixed(1)} s`, S.errs.length === 0, S.errs.slice(0, 2).join(' | ').slice(0, 300)); await c.close();
  }
  await B.browser.close();
}
if (nhom === 'may') {
  const B = await launch(), S = await vao(B.ctx, {}); dung('máy tính: lớp mới bật, không dấu lùi, đang canh', S.r.qh && S.r.cauChi.vi === '' && S.r.cauChi.shaderHong === 0 && !S.r.lui && S.r.song === '1', JSON.stringify(S.r)); dung(`máy tính: 0 lỗi, vào ${(S.enterMs / 1000).toFixed(1)} s`, S.errs.length === 0, S.errs.slice(0, 2).join(' | ').slice(0, 300));
  await S.page.goto(BASE.replace('/game.html', '/privacy.html')); const sau = await S.page.evaluate(() => localStorage.getItem('huyenquan:qhsong')); dung('rời trang bình thường: hết dấu', sau === null, String(sau)); await S.page.close();
  // hỏng shader lúc nạp: chèn #error vào đúng một chương trình có mã của lớp mới
  const c = await B.browser.newContext({ viewport: { width: 1600, height: 900 } }); await c.addInitScript(() => { const P = WebGL2RenderingContext.prototype, g = P.shaderSource; let n = 0; P.shaderSource = function (s, t) { if (!n && /\bqhVn\b|\bqhNv\b/.test(t) && /MeshStandard|STANDARD/.test(t)) { n++; t = t.replace(/void main\(\) ?\{/, '#error thu cau chi\nvoid main() {'); window.__hongMot = true; } return g.call(this, s, t); }; });
  const p0 = await c.newPage(), dem = demNap(p0); c.newPage = async () => p0; 
  // trang tự tải lại một lần trong lúc nạp: bấm cổng lần hai
  let bam = 0; const tuBam = setInterval(async () => { try { const b = p0.locator('#hq-gate button', { hasText: /Mặc phẩm phục|Bước qua cổng/ }).first(); if (dem() >= 2 && !bam && await b.isVisible()) { bam++; await b.click(); } } catch (e) { /* đang chuyển trang */ } }, 700);
  const T = await vao(c, {}); clearInterval(tuBam); dung('hỏng shader lúc nạp: tự tải lại đúng một lần rồi vào bằng cách cũ', dem() === 2 && !T.r.qh && /"vi":"shader"/.test(T.r.lui || '') && /lui:shader/.test(T.r.ghi), `${dem()} lần nạp · ${JSON.stringify(T.r)}`); await p0.screenshot({ path: `${D}/hong-nap.jpg`, type: 'jpeg', quality: 80 });
  await B.browser.close();
}
if (nhom === 'choi') {
  const B = await launch(), S = await vao(B.ctx, {}), dem = demNap(S.page);
  await S.page.evaluate(() => { const R = window.__hq.renderer.webgl, gl = R.getContext(), mk = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); return x; }; const v = mk(gl.VERTEX_SHADER, '#version 300 es\nvoid main(){ gl_Position = vec4(0.); }'), f = mk(gl.FRAGMENT_SHADER, '#version 300 es\n#error thu\n'), p = gl.createProgram(); gl.attachShader(p, v); gl.attachShader(p, f); gl.linkProgram(p); R.debug.onShaderError(gl, p, v, f); });
  await S.page.waitForTimeout(3000); const r = await doc(S.page); dung('hỏng shader lúc đang chơi: không tải lại, chỉ ghi dấu cho lần sau', dem() === 0 && r.qh && r.cauChi.shaderHong === 1 && r.cauChi.daLui === 'shader' && /"vi":"shader"/.test(r.lui), `${dem()} · ${JSON.stringify(r)}`); await S.page.close();
  const T = await vao(B.ctx, {}); dung('lần vào sau: cách cũ, 0 lỗi', !T.r.qh && T.errs.length === 0, JSON.stringify(T.r) + T.errs.slice(0, 2).join('|').slice(0, 200)); await T.page.close();
  const U = await vao(B.ctx, { q: 'qh=on' }); dung('?qh=on thắng dấu lùi, không canh, không lùi hộ', U.r.qh && U.r.cauChi.vi === 'qh=on' && U.r.song === null, JSON.stringify(U.r)); await B.browser.close();
}
if (nhom === 'mat') {
  const B = await launch(), S = await vao(B.ctx, { quality: 'low' }), dem = demNap(S.page); dung('mức thấp: lớp mới bật', S.r.qh && S.r.muc === 'low', JSON.stringify(S.r));
  await S.page.evaluate(() => window.__hq.renderer.webgl.forceContextLoss()); await S.page.waitForTimeout(5000); const l = await S.page.evaluate(() => localStorage.getItem('huyenquan:qhlui')); dung('mất ngữ cảnh ở mức thấp: tải lại một lần, có dấu', dem() === 1 && /"vi":"ngucanh"/.test(l || ''), `${dem()} · ${l}`); await S.page.close();
  const T = await vao(B.ctx, { quality: 'low' }), dem2 = demNap(T.page); dung('vào lại bằng cách cũ', !T.r.qh, JSON.stringify(T.r)); await T.page.evaluate(() => window.__hq.renderer.webgl.forceContextLoss()); await T.page.waitForTimeout(4000);
  const thu = await T.page.evaluate(() => [...document.querySelectorAll('.hq-loading')].map((e) => e.textContent).join('|')); dung('mất nữa khi đã vẽ cách cũ: hiện lời nhắn, không tải lại vòng tròn', dem2() === 0 && /Máy hết bộ nhớ đồ họa/.test(thu), `${dem2()} · ${thu.slice(0, 120)}`); await B.browser.close();
}
if (nhom === 'sap') {
  const B = await launch(); await B.ctx.addInitScript(() => setInterval(() => { for (const b of document.querySelectorAll('button')) if (b.textContent === 'Đóng' && /Nhật ký lần sập trước/.test(b.parentElement?.parentElement?.textContent || '')) b.click(); }, 300)); // bảng nhật ký che nút vào: đóng như người chơi
  for (let i = 1; i <= 2; i++) { const p = await B.ctx.newPage(); p.on('crash', () => console.log('  trang bị giết lần', i)); await p.goto(BASE); await p.waitForSelector('#hq-gate button', { timeout: 60000 }); if (await p.$eval('#hq-gate input[name=date]', (e) => e.offsetParent !== null).catch(() => false)) { await p.fill('#hq-gate input[name=date]', '1994-05-12'); await p.click('#hq-gate button[type=submit]'); } const go = p.locator('#hq-gate button', { hasText: /Mặc phẩm phục|Bước qua cổng/ }).first(); await go.waitFor(); await go.click(); await p.waitForFunction((n) => localStorage.getItem('huyenquan:qhsong') === String(n), i, { timeout: 90000 }); await p.waitForTimeout(1500); await p.goto('chrome://crash').catch(() => {}); await p.close().catch(() => {}); }
  const S = await vao(B.ctx, {}); dung('hai lần sập liền: lần ba vẽ bằng cách cũ, 0 lỗi', !S.r.qh && /"vi":"sap"/.test(S.r.lui || '') && S.errs.length === 0, JSON.stringify(S.r) + S.errs.slice(0, 2).join('|').slice(0, 200)); await B.browser.close();
}
console.log(hong ? `HỎNG ${hong}` : 'ĐẠT HẾT'); process.exit(hong ? 1 : 0);
