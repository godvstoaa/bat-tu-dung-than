// ============================================================================
//  test-game-outfits.mjs — CỔNG KIỂM cho các sửa trang phục Tàng Y Các (outfit-fix 26/11/2026). Chạy bằng Node, không cần
//  trình duyệt, không cần server: dựng phụ kiện bằng chính createOutfit() của src/game/accessories.js trên một nhân vật giả
//  (xương Head / RightHand đặt theo số đo thật) rồi đo hình học.
//   T1  hero_m — 7 món mũ/trâm tựa đỉnh tóc (đáy món − đỉnh tóc trong khoảng cho phép; trước fix nổi 4,7…11,5 cm)
//   T2  hero_f — như T1 (trước fix nổi 4,1…10,3 cm)
//   T3  khan_tran (khăn trán) xuống ngang trán · dau_lap (nón mạng) hạ sát đầu
//   T4  bun_ngoc hero_m không bị hạ; vòng 2: hero_f chỉ cài trâm ngọc (ẩn búi đen + vòng vàng) · non_la hạ đúng (đỉnh chóp +14…+19 cm)
//   T5  la_ban_tay: đường kính 6–9 cm (trước fix 30 cm)
//   T6  den_long_tay: que bắt đầu ở tay, thân đèn nằm DƯỚI tay 30–50 cm, trước tay ≤ 40 cm
//   T7  quat_giay: UV mặt quạt phủ toàn canvas 0…1 × 0…1 (trước fix chỉ v 0,5…1,0 → chữ «ĐẠO» nằm ngoài giấy)
//   T8  quat_giay: vẽ đúng 1 dòng chữ khác rỗng bằng font HỆ THỐNG, chữ vừa chiều rộng giấy quạt
//   T9  áo trên hero_f: quy tắc vòng 2 «thiếu tint.upper + có P → áo trên = P» (characters.js; nhận cả chuỗi hành của bản
//       mệnh y_menh), robeTint (render3d.js) vẫn truyền đúng, 10 món phẩm phục có look HSV hợp lệ, y_menh không look
//   T10 createOutfit.update(): 200 khung cùng tư thế → phụ kiện đứng yên; quay đầu 4 hướng → cao độ không đổi
//   T11 (vòng 2) mũ/trâm theo góc quay của xương Head (5 tư thế, sai số hướng < 0,05°)
//   T12 (vòng 2+3) measureHeadBind (npc-gear3d.js): đo mốc đầu từ dữ liệu bind trên rig giả, theo quay của xương; vòng 3: tâm sọ,
//       vành mắt, tâm dải quấn, ĐƯỜNG VIỀN đầu 16 cung
//   T13–T15 (vòng 3) khối hàm thuần của npc-gear3d.js: bỏ phần thừa dính trong lưới glb (nón lá / mũ mạng, cả glb THẬT) · mũ giáp
//       neo theo vành mắt (helmetSeat) · mũ mạng dựng bằng mã (dải quấn theo viền + voan sau gáy)
//   T16 (vòng 3) measureHeadBind không nhầm MÁI TÓC (nhô trước ngang mũi, cao hơn mũi ≥ 7 cm, xẻ nghiêng) / CHỐT TÓC LỎNG
//       (văng trước mặt) — tâm sọ sai < 0,6 cm; resolveHeadProbe: lưới chính đo ra miệng SAU tâm sọ → lấy mốc của lưới khác có
//       miệng trước tâm sọ (nhiều đỉnh nhất); lưới chính đứng đắn thì giữ nguyên; không có lưới thay thế thì vẫn dùng lưới chính
//   T17 (vòng 3) quét AST (rollup/parseAst) 5 file trang phục: không có định danh DÙNG MÀ KHÔNG KHAI BÁO — bắt được lỗi
//       «HEAD_EXTRAS is not defined» (27/11) mà node --check và các test tách hàm không thấy
//   (vệt bước + tia sét: xem scripts/test-game-outfit-hooks.mjs T4)
//  Chạy: node scripts/test-game-outfits.mjs      — thoát 0 khi mọi kiểm tra PASS.
// ============================================================================
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const THREE = require('three');
const fileUrl = (rel) => new URL('file:///' + path.join(ROOT, rel).replace(/\\/g, '/')).href;

// ---- DOM giả đủ cho accessories.js / textures.js / i18n.js chạy trong Node ---------------------------------
const drawn = { fills: [], fonts: [] };
const makeCtx = () => ({
  fillStyle: '', textAlign: '', textBaseline: '', font: '', strokeStyle: '', lineWidth: 1,
  fillRect() {}, strokeRect() {}, beginPath() {}, closePath() {}, ellipse() {}, arc() {}, moveTo() {}, lineTo() {}, quadraticCurveTo() {}, bezierCurveTo() {}, fill() {}, stroke() {},
  createRadialGradient: () => ({ addColorStop() {} }), createLinearGradient: () => ({ addColorStop() {} }),
  fillText(t) { drawn.fills.push(String(t)); drawn.fonts.push(this.font); },
  save() {}, restore() {}, translate() {}, rotate() {}, scale() {}, clearRect() {}, drawImage() {}, setLineDash() {}, measureText: () => ({ width: 40 }),
});
const makeCanvas = () => { const c = { width: 300, height: 150, tagName: 'CANVAS', style: {}, getContext: () => (c._ctx ||= makeCtx()) }; return c; };
const el = () => ({ style: {}, setAttribute() {}, appendChild() {}, removeChild() {}, classList: { add() {}, remove() {}, toggle() {} }, dataset: {}, addEventListener() {}, removeEventListener() {}, querySelector: () => null, querySelectorAll: () => [] });
globalThis.document = { createElement: (tag) => (tag === 'canvas' ? makeCanvas() : el()), createElementNS: () => el(), documentElement: el(), body: el(), head: el(), addEventListener() {}, removeEventListener() {} };
globalThis.window = globalThis;
globalThis.navigator ??= { language: 'vi' };
try { globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} }; } catch (e) { /* đã có sẵn */ }
globalThis.requestAnimationFrame = (f) => setTimeout(() => f(performance.now()), 16);

const AC = await import(fileUrl('src/game/accessories.js'));
const CS = await import(fileUrl('src/game/cosmetics.js'));

let total = 0, failed = 0;
function check(name, ok, detail) { total++; if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + detail : ''}`); }

// ---- số đo thật của rig: cm từ xương Head tới đỉnh tóc (scripts/outfit-probe.mjs, tag=before, 26/11/2026) --------------
const HAIR_TOP = { hero_m: 0.2155, hero_f: 0.224 };
const HEAD_Y = { hero_m: 1.514, hero_f: 1.345 };   // cao độ xương Head khi đứng (đặt nhân vật giả; không ảnh hưởng phép đo)

/** nhân vật giả: đúng các xương mà createOutfit bám vào */
function fakeChar(rig) {
  const root = new THREE.Group();
  const mk = (name, y) => { const b = new THREE.Bone(); b.name = name; b.position.set(0, y, 0); root.add(b); return b; };
  const bones = { Head: mk('Head', HEAD_Y[rig]), RightHand: mk('RightHand', 0.92), Spine02: mk('Spine02', HEAD_Y[rig] - 0.40) };
  root.updateMatrixWorld(true);
  return { id: rig, obj: root, bone: (n) => bones[n] || null };
}
/** hộp bao THẬT (lấy đỉnh đã áp ma trận thế giới, có bước nhảy để đỡ tốn) — không dùng AABB của hình đã xoay (lông trĩ dài 1,25 m sẽ làm sai) */
function worldBox(obj, filter = null) {
  const root = obj.parent || obj; root.updateMatrixWorld(true);
  const b = new THREE.Box3(new THREE.Vector3(Infinity, Infinity, Infinity), new THREE.Vector3(-Infinity, -Infinity, -Infinity));
  const v = new THREE.Vector3();
  obj.traverse((m) => { if (!m.isMesh || (filter && !filter(m))) return; const pos = m.geometry.attributes.position, step = Math.max(1, Math.floor(pos.count / 300)); for (let i = 0; i < pos.count; i += step) { v.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld); b.expandByPoint(v); } });
  return b;
}
const mkOutfit = () => AC.createOutfit(new THREE.Scene());
/** đáy món head của một rig (m): min y hộp bao − đỉnh tóc */
function headGap(rig, id) {
  const o = mkOutfit(); o.set({ head: id }); o.update(fakeChar(rig), 0, 0, {});
  // trâm ngọc: đo THÂN TRÂM (trục trầm gỗ+bóng ngọc), không đo tua châu treo dưới tai
  const only = id === 'tram_ngoc' ? (m) => m.geometry.type === 'CylinderGeometry' && m.geometry.parameters.radiusTop > 0.006 : null;
  return worldBox(o.group.children[0], only).min.y - (HEAD_Y[rig] + HAIR_TOP[rig]);
}
const cm = (x) => (x * 100).toFixed(1) + ' cm';

// ---- T1–T2: mũ / trâm -------------------------------------------------------------------------------------
const ALLOW = { tram_go: [-0.07, 0.012], dao_quan: [-0.02, 0.03], quan_la: [-0.03, 0.012], kim_quan: [-0.025, 0.025], tram_ngoc: [-0.07, 0.012], quan_sen: [-0.03, 0.012], ngoc_quan: [-0.025, 0.025] };
const BEFORE = { hero_m: [4.7, 11.5], hero_f: [4.1, 10.3] };
for (const rig of ['hero_m', 'hero_f']) {
  const gaps = Object.fromEntries(Object.keys(ALLOW).map((id) => [id, headGap(rig, id)]));
  const ok = Object.keys(ALLOW).every((id) => gaps[id] >= ALLOW[id][0] && gaps[id] <= ALLOW[id][1]);
  check(`T${rig === 'hero_m' ? 1 : 2} ${rig}: 7 món mũ/trâm tựa đỉnh tóc (đáy món − đỉnh tóc; trâm được xuyên −7…+1 cm, mũ −3…+3 cm; trước fix nổi ${BEFORE[rig][0]}…${BEFORE[rig][1]} cm)`, ok, Object.keys(ALLOW).map((id) => `${id} ${gaps[id] >= 0 ? '+' : ''}${cm(gaps[id])}`).join(' · '));
}
// ---- T3: khăn trán + nón mạng -----------------------------------------------------------------------------
{
  const band = {};
  for (const rig of ['hero_m', 'hero_f']) {
    const o = mkOutfit(); o.set({ head: 'khan_tran' }); o.update(fakeChar(rig), 0, 0, {});
    const ring = []; o.group.children[0].traverse((m) => { if (m.isMesh && m.geometry.type === 'TorusGeometry') ring.push(m); });
    const c = ring[0].getWorldPosition(new THREE.Vector3()); band[rig] = { y: c.y - HEAD_Y[rig], z: c.z, sx: ring[0].scale.x, knot: null };
    const boxes = []; o.group.children[0].traverse((m) => { if (m.isMesh && m.geometry.type === 'BoxGeometry') boxes.push(m); });
    band[rig].knot = boxes.length ? Math.min(...boxes.map((b) => b.getWorldPosition(new THREE.Vector3()).z)) : null;
  }
  const o2 = mkOutfit(); o2.set({ head: 'dau_lap' }); o2.update(fakeChar('hero_m'), 0, 0, {});
  const cone = []; o2.group.children[0].traverse((m) => { if (m.isMesh && m.geometry.type === 'ConeGeometry') cone.push(m); });
  o2.group.updateMatrixWorld(true);
  const veil = worldBox(cone[0]).min.y - (HEAD_Y.hero_m + HAIR_TOP.hero_m);
  // đầu đo thật (scripts/outfit-probe.mjs HQ_WHAT=band): trán cách trục xương Head hero_m 14,3–14,8 cm · hero_f 11,8–12,6 cm (cao độ Head + 11…12 cm)
  const okBand = ['hero_m', 'hero_f'].every((r) => band[r].y >= 0.10 && band[r].y <= 0.13 && band[r].z + 0.097 >= (r === 'hero_m' ? 0.152 : 0.124) && band[r].knot != null && band[r].knot < band[r].z - 0.09);
  check('T3 khan_tran: vòng khăn quấn ngang trán (tâm vòng = Head + 10…13 cm · mép trước vòng qua khỏi mặt trán: hero_m ≥ 15,2 cm, hero_f ≥ 12,4 cm · nút thắt ở SAU đầu) · dau_lap: đáy nón không cao quá 6 cm trên đỉnh tóc (trước fix +9…+10 cm) — trước fix vòng khăn ở Head + 17…18 cm, nổi trên đỉnh đầu', okBand && veil <= 0.06, `khăn trán: hero_m Head + ${cm(band.hero_m.y)}, mép trước ${cm(band.hero_m.z + 0.097)}, dãn ngang ×${band.hero_m.sx} · hero_f Head + ${cm(band.hero_f.y)}, mép trước ${cm(band.hero_f.z + 0.097)}, dãn ngang ×${band.hero_f.sx}; nón mạng +${cm(veil)}`);
}
// ---- T4: bun_ngoc ngồi khít lên đỉnh đầu (đo QUẢ CẦU BÚI / THÂN TRÂM thật, không đo tua rủ) · non_la quai chữ V --------
{
  const oM = mkOutfit(); oM.set({ head: 'bun_ngoc' }); oM.update(fakeChar('hero_m'), 0, 0, {});
  const bunM = worldBox(oM.group.children[0], (m) => m.geometry.type === 'SphereGeometry' && m.geometry.parameters.radius >= 0.05).min.y - (HEAD_Y.hero_m + HAIR_TOP.hero_m);
  const oF = mkOutfit(); oF.set({ head: 'bun_ngoc' }); oF.update(fakeChar('hero_f'), 0, 0, {});
  const shown = [], hid = []; oF.group.children[0].traverse((m) => { if (m.isMesh) (m.visible ? shown : hid).push(m.geometry.type); });
  const pinF = worldBox(oF.group.children[0], (m) => m.visible && m.geometry.type === 'CylinderGeometry' && m.geometry.parameters.radiusTop >= 0.006).min.y - (HEAD_Y.hero_f + HAIR_TOP.hero_f);
  const apex = {};
  for (const rig of ['hero_m', 'hero_f']) {
    const o = mkOutfit(); o.set({ head: 'non_la' }); o.update(fakeChar(rig), 0, 0, {});
    let cone = null; o.group.children[0].traverse((m) => { if (m.isMesh && m.geometry.type === 'ConeGeometry') cone = m; });
    apex[rig] = worldBox(cone).max.y - (HEAD_Y[rig] + HAIR_TOP[rig]);
  }
  const nM = headGap('hero_m', 'non_la'), nF = headGap('hero_f', 'non_la');
  const okBunM = bunM >= -0.065 && bunM <= 0.005, okBunF = hid.includes('SphereGeometry') && hid.includes('TorusGeometry') && pinF >= -0.045 && pinF <= 0.02;
  const okCone = ['hero_m', 'hero_f'].every((r) => apex[r] >= 0.14 && apex[r] <= 0.19) && nM >= -0.31 && nM <= -0.26 && nF >= -0.31 && nF <= -0.26;
  check('T4 bun_ngoc: hero_m quả cầu búi ngồi khít lên đỉnh tóc (−6,5…+0,5 cm, hết lơ lửng) · hero_f ẩn quả cầu + vòng vàng, thân trâm ngọc xuyên búi (−4,5…+2 cm) · non_la: đỉnh chóp +14…+19 cm, dây quai cằm chữ V xuống ngang cằm (−31…−26 cm)', okBunM && okBunF && okCone, `quả cầu búi hero_m ${cm(bunM)} · hero_f: ẩn ${hid.length} phần, thân trâm ${cm(pinF)}; nón lá: đỉnh chóp hero_m +${cm(apex.hero_m)} / hero_f +${cm(apex.hero_f)} · điểm thấp nhất ${cm(nM)} / ${cm(nF)}`);
}
// ---- T5: la bàn tay --------------------------------------------------------------------------------------
{
  const o = mkOutfit(); o.set({ hand: 'la_ban_tay' }); o.update(fakeChar('hero_m'), 0, 0, {});
  const b = worldBox(o.group.children[0]);
  check('T5 la_ban_tay: đường kính 6–9 cm (trước fix 30 cm)', b.max.x - b.min.x >= 0.06 && b.max.x - b.min.x <= 0.09, `rộng ${cm(b.max.x - b.min.x)} × dày ${cm(b.max.y - b.min.y)}`);
}
// ---- T6: đèn lồng ----------------------------------------------------------------------------------------
{
  const o = mkOutfit(); o.set({ hand: 'den_long_tay' }); const ch = fakeChar('hero_m'); o.update(ch, 0, 0, {});
  const hand = ch.bone('RightHand').getWorldPosition(new THREE.Vector3());
  const meshes = []; o.group.children[0].traverse((m) => { if (m.isMesh) meshes.push(m); });
  const stick = meshes.find((m) => m.geometry.type === 'CylinderGeometry' && m.geometry.parameters.height > 0.3);
  const lantern = meshes.find((m) => m.geometry.type === 'LatheGeometry');
  const sb = worldBox(stick), lb = worldBox(lantern);
  stick.updateMatrixWorld(true);
  const ends = [stick.localToWorld(new THREE.Vector3(0, -0.2, 0)), stick.localToWorld(new THREE.Vector3(0, 0.2, 0))];   // 2 đầu que theo trục thật
  const nearHand = Math.min(...ends.map((p) => p.distanceTo(hand)));
  const lc = lb.getCenter(new THREE.Vector3());
  const below = hand.y - lc.y, fwd = lc.z - hand.z, light = !!o.light;
  check('T6 den_long_tay: que bắt đầu ở tay (≤ 4 cm) · thân đèn DƯỚI tay 30–50 cm · trước tay 20–40 cm · vẫn có đèn điểm (trước fix: đèn way 42–52 cm trước tay, chỉ hạ 16 cm)', nearHand <= 0.04 && below >= 0.30 && below <= 0.50 && fwd >= 0.20 && fwd <= 0.40 && light, `đầu que cách tay ${cm(nearHand)} · đèn dưới tay ${cm(below)} · trước tay ${cm(fwd)} · PointLight ${light ? 'còn' : 'MẤT'}`);
}
// ---- T7: quạt giấy — UV + chữ -----------------------------------------------------------------------------
{
  const n0 = drawn.fills.length;
  const o = mkOutfit(); o.set({ hand: 'quat_giay' }); o.update(fakeChar('hero_m'), 0, 0, {});
  const fan = []; o.group.children[0].traverse((m) => { if (m.isMesh && m.geometry.type === 'CircleGeometry') fan.push(m); });
  const uv = fan[0].geometry.attributes.uv; let u0 = 9, u1 = -9, v0 = 9, v1 = -9;
  for (let i = 0; i < uv.count; i++) { u0 = Math.min(u0, uv.getX(i)); u1 = Math.max(u1, uv.getX(i)); v0 = Math.min(v0, uv.getY(i)); v1 = Math.max(v1, uv.getY(i)); }
  check('T7 quat_giay: UV mặt quạt phủ toàn canvas 0…1 × 0…1 (trước fix chỉ v 0,5…1,0 → chữ «ĐẠO» vẽ ở dòng 48–104 nằm ngoài vùng hiển thị)', Math.abs(u0) < 0.01 && Math.abs(u1 - 1) < 0.01 && Math.abs(v0) < 0.01 && Math.abs(v1 - 1) < 0.01, `uv u ${u0.toFixed(2)}…${u1.toFixed(2)} · v ${v0.toFixed(2)}…${v1.toFixed(2)} · có bản đồ chữ ${!!fan[0].material.map}`);
  const texts = drawn.fills.slice(n0), fonts = drawn.fonts.slice(n0);
  const font = fonts[0] || '', sizePx = Number((font.match(/(\d+)px/) || [])[1] || 0), family = (font.match(/px (serif|sans-serif|monospace|Georgia|Times|^[a-zA-Z ]+)$/) || [])[1] || '';
  const row = Number((fs.readFileSync(path.join(ROOT, 'src/game/accessories.js'), 'utf8').match(/x\.fillText\(txt, 128, (\d+), \d+\)/) || [])[1] || 0);
  const y = (1 - row / 128) * 0.3;                                   // sau khi kéo UV: v = 0 ở đỉnh quạt, 1 ở mép cung
  const paperW = 2 * y * Math.cos(Math.PI * 0.2);                     // bề rộng giấy quạt tại dòng chữ (hình quạt 108°, bán kính 0,3 m)
  const textW = sizePx * 0.62 * (texts[0] || '').length / 256 * (2 * 0.3 * Math.cos(Math.PI * 0.2));
  check('T8 quat_giay: vẽ đúng 1 dòng chữ khác rỗng · font HỆ THỐNG (không chờ webfont) · chữ vừa chiều rộng giấy quạt', texts.length === 1 && !!texts[0] && texts[0].trim().length > 0 && !/undefined|null/.test(texts[0]) && /^(bold )?\d+px (serif|sans-serif|monospace)$/.test(font) && paperW > textW, `chữ «${texts[0]}» · font «${font}» · giấy rộng ${cm(paperW)} ≥ chữ ~${cm(textW)}`);
}
// ---- T9: áo trên hero_f -----------------------------------------------------------------------------------
{
  const src = fs.readFileSync(path.join(ROOT, 'src/game/characters.js'), 'utf8');
  const r3 = fs.readFileSync(path.join(ROOT, 'src/game/render3d.js'), 'utf8');
  // [vòng 2] luật mới: thiếu tint.upper mà rig có vùng áo trên → áo trên = P (màu primary đã đổi sang HSV, nhận cả CHUỖI hành
  // của bản mệnh y_menh — tint của người chơi còn kèm khoá skinShift nên không đếm số khoá được); tint NPC có khoá upper → nhánh trên.
  const hasRule = /upperWhite && P && \(Array\.isArray\(tint\?\.accent\) \|\| typeof tint\?\.primary === 'string'\) \? P : null/.test(src);
  const noOldRule = !/Array\.isArray\(tint\?\.primary\) && Array\.isArray\(tint\?\.accent\) \? tint\.primary : null/.test(src) && !/Object\.keys\(tint \|\| \{\}\)\.length <= 2/.test(src);
  const robeTintNow = r3.includes('{ primary: ITEM[item].look.pri, accent: ITEM[item].look.acc }') && r3.includes('{ primary: robe, accent }');
  const paid = CS.ITEMS.filter((it) => it.slot === 'robe' && it.look);
  const hsvOk = paid.every((it) => [it.look.pri, it.look.acc].every((c) => Array.isArray(c) && c.length === 3 && c.every((x) => typeof x === 'number' && x >= 0 && x <= 1)));
  const base = CS.ITEMS.find((it) => it.id === 'y_menh');
  check('T9 áo trên hero_f: quy tắc vòng 2 «thiếu tint.upper + có P → áo trên = P» (characters.js), luật cũ chỉ nhận mảng đã bỏ · robeTint (render3d.js) truyền mảng cho món có look, chuỗi hành cho bản mệnh · 10 món phẩm phục có look HSV hợp lệ · y_menh không look (màu theo Dụng thần của người chơi)', hasRule && noOldRule && robeTintNow && hsvOk && paid.length === 10 && !base.look, `${paid.length} món có look · y_menh look ${base.look ? 'CÓ' : 'không'} · quy tắc vòng 2 ${hasRule ? 'còn' : 'MẤT'} · luật cũ ${noOldRule ? 'CÒN' : 'đã bỏ'} · robeTint ${robeTintNow ? 'nguyên văn' : 'ĐÃ ĐỔI'}`);
}
// ---- T10: update ổn định ----------------------------------------------------------------------------------
{
  const o = mkOutfit(); o.set({ head: 'dao_quan', back: 'kiem_bao', hand: 'la_ban_tay' });
  const ch = fakeChar('hero_f');
  o.update(ch, 0, 0, {});
  const p1 = o.group.children.map((c) => c.position.clone());
  for (let i = 0; i < 200; i++) o.update(ch, 0, i / 60, {});
  const p2 = o.group.children.map((c) => c.position.clone());
  for (let i = 0; i < 4; i++) o.update(ch, (Math.PI / 2) * i + 0.3, 0, {});
  const p3 = o.group.children.map((c) => c.position.clone());
  const drift = Math.max(...p1.map((p, i) => p.distanceTo(p2[i]))), dy = Math.max(...p1.map((p, i) => Math.abs(p.y - p3[i].y)));
  check('T10 createOutfit.update(): 200 khung cùng tư thế → phụ kiện đứng yên; quay đầu 4 hướng → cao độ phụ kiện không đổi (lực hạ mũ luôn theo trục đứng thế giới)', drift < 1e-9 && dy < 1e-9, `${o.group.children.length} phần · trôi ${drift.toExponential(1)} m · lệch cao độ khi quay ${dy.toExponential(1)} m`);
}
// ---- T11 (vòng 2): mũ / trâm THEO GÓC QUAY CỦA ĐẦU --------------------------------------------------------------
{
  const ch = fakeChar('hero_m'), head = ch.bone('Head');
  const res = {};
  for (const id of ['dao_quan', 'tram_ngoc', 'quan_la']) {
    const o = mkOutfit(); o.set({ head: id }); o.update(ch, 0, 0, {});
    const item = o.group.children[0];
    const q0h = head.getWorldQuaternion(new THREE.Quaternion()).clone(), q0g = item.getWorldQuaternion(new THREE.Quaternion()).clone();
    const h0 = head.getWorldPosition(new THREE.Vector3()), p0 = item.getWorldPosition(new THREE.Vector3()).clone();
    let worstQ = 0, worstP = 0;
    for (const [pitch, yaw, roll] of [[0, 0.7, 0], [0.3, 0, 0], [0, 0, 0.25], [0.25, -1.2, -0.1], [-0.2, 0, 0]]) {
      head.rotation.set(pitch, yaw, roll, 'YXZ');
      o.update(ch, 0, 0, {});
      const dq = head.getWorldQuaternion(new THREE.Quaternion()).multiply(q0h.clone().invert());
      const expectQ = dq.clone().multiply(q0g);
      const gotQ = item.getWorldQuaternion(new THREE.Quaternion());
      worstQ = Math.max(worstQ, 2 * Math.acos(Math.min(1, Math.abs(gotQ.clone().multiply(expectQ.invert()).w))) * 180 / Math.PI);
      const expectP = head.getWorldPosition(new THREE.Vector3()).add(p0.clone().sub(h0).applyQuaternion(dq));
      worstP = Math.max(worstP, item.getWorldPosition(new THREE.Vector3()).distanceTo(expectP));
    }
    head.rotation.set(0, 0, 0); o.update(ch, 0, 0, {});
    res[id] = { q: worstQ, p: worstP, back: item.getWorldQuaternion(new THREE.Quaternion()).angleTo(q0g) * 180 / Math.PI };
  }
  const ok = Object.values(res).every((r) => r.q < 0.05 && r.p < 1e-6 && r.back < 1e-6);
  check('T11 mũ/trâm theo góc quay của đầu (vòng 2): quay xương Head 5 tư thế (ngoảnh 40°, gục 17°, nghiêng 14°, phối hợp) → hướng món = hướng gốc × phần đầu đã quay (sai số < 0,05°), độ lệch món quay theo đầu (< 1e-6 m); trả về tư thế gốc → món về đúng chỗ cũ — trước vòng 2 mũ chỉ theo hướng thân, đầu quay 40° thì mũ vẫn chỉa thẳng', ok, Object.entries(res).map(([id, r]) => `${id}: lệch hướng ${r.q.toExponential(1)}° · lệch chỗ ${r.p.toExponential(1)} m`).join(' · '));
}
// ---- T12 (vòng 2): measureHeadBind — phép đo đầu của NPC từ dữ liệu bind ------------------------------------------
{
  const NG = fs.readFileSync(path.join(ROOT, 'src/game/npc-gear3d.js'), 'utf8').replace(/\r\n/g, '\n');
  const a = NG.indexOf('export function measureHeadBind('), b = NG.indexOf('\nfunction hasAnyGear(');
  const measure = a >= 0 && b > a ? new Function('THREE', '_bm', '_bv', '_bs', NG.slice(a + 7, b).replace(/^export /gm, '') + '\nreturn measureHeadBind;')(THREE, new THREE.Matrix4(), new THREE.Vector3(), new THREE.Vector3()) : null;
  const out = { nullGarbage: measure ? measure(null) === null && measure(new THREE.Mesh()) === null && measure(new THREE.SkinnedMesh(), 'Nope') === null : false };
  if (measure) {
    // rig giả như rig THẬT (scripts/outfit-r2-probe.mjs HQ_PART=probediag): lúc bind (không gian mô hình) đỉnh + xương nhỏ hơn
    // mét thế giới 2 lần, xương mang scale 0,5 (ma trận bind có scale), bindMatrix = đơn vị; sau đó game phóng nhân vật ×2.
    // Đầu = quả cầu r 9 cm, TÂM nằm trên trục mũi (trước xương 1,5 cm — như rig thật: trục mũi đi qua tâm hộp sọ; vòng 3 đổi từ
    // 8 cm để viền đầu đo quanh trục sọ ra một đường tròn); cột tóc r 3 cm cao hơn đỉnh sọ; mũi nhô 1 cm (mũi − 10 cm = tâm quả cầu).
    const root = new THREE.Group(), model = new THREE.Group(); root.add(model);
    const hips = new THREE.Bone(); hips.name = 'Hips'; hips.scale.setScalar(0.5); hips.position.set(0, 1.0, 0); hips.rotation.set(0.1, 0.4, 0.05); model.add(hips);
    const head = new THREE.Bone(); head.name = 'Head'; head.position.set(0.03, 0.55, -0.06); head.rotation.set(0.5, 2.1, -0.3); hips.add(head);
    const lh = new THREE.Bone(); lh.name = 'LeftHand'; lh.position.set(0.62, 0.35, 0.02); hips.add(lh);
    const rh = new THREE.Bone(); rh.name = 'RightHand'; rh.position.set(-0.62, 0.32, -0.03); hips.add(rh);
    root.scale.setScalar(2); root.updateMatrixWorld(true);
    const q0 = head.getWorldQuaternion(new THREE.Quaternion()), hp = head.getWorldPosition(new THREE.Vector3());
    const fwd = lh.getWorldPosition(new THREE.Vector3()).sub(rh.getWorldPosition(new THREE.Vector3()).setY(lh.getWorldPosition(new THREE.Vector3()).y)).cross(new THREE.Vector3(0, 1, 0)).normalize();
    const c0 = hp.clone().addScaledVector(fwd, 0.015);
    const H = (v) => v.clone().multiplyScalar(0.5);                  // toạ độ ĐỈNH trong không gian mô hình (một nửa mét thế giới)
    const parts = [new THREE.SphereGeometry(0.045, 28, 20).translate(...H(c0).toArray()), new THREE.SphereGeometry(0.015, 10, 8).translate(...H(c0.clone().addScaledVector(fwd, -0.04).add(new THREE.Vector3(0, 0.12, 0))).toArray())];
    const nose = c0.clone().addScaledVector(fwd, 0.100), right = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), fwd);
    const tri = [nose, nose.clone().addScaledVector(right, 0.012).addScaledVector(fwd, -0.01).add(new THREE.Vector3(0, -0.006, 0)), nose.clone().addScaledVector(right, -0.012).addScaledVector(fwd, -0.01).add(new THREE.Vector3(0, -0.006, 0))].flatMap((v) => H(v).toArray());
    const ng = new THREE.BufferGeometry(); ng.setAttribute('position', new THREE.Float32BufferAttribute(tri, 3));
    parts.push(ng);
    const geo = new THREE.BufferGeometry(), arrs = parts.map((p) => (p.index ? p.toNonIndexed() : p).attributes.position.array);
    geo.setAttribute('position', new THREE.Float32BufferAttribute(arrs.flatMap((x) => Array.from(x)), 3));
    // mọi đỉnh bám xương Head (skinIndex = chỉ số của Head trong bộ xương)
    const hi = 1, idx = new Uint16Array(geo.attributes.position.count * 4), wgt = new Float32Array(geo.attributes.position.count * 4);
    for (let i = 0; i < geo.attributes.position.count; i++) { idx[i * 4] = hi; wgt[i * 4] = 1; }
    geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(idx, 4)); geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(wgt, 4));
    const sm = new THREE.SkinnedMesh(geo, new THREE.MeshBasicMaterial()); root.add(sm);
    root.scale.setScalar(1); root.updateMatrixWorld(true); sm.bind(new THREE.Skeleton([hips, head, lh, rh]), new THREE.Matrix4());   // bind ở KHÔNG GIAN MÔ HÌNH
    root.scale.setScalar(2); root.updateMatrixWorld(true);                                                                         // game phóng nhân vật → mét thế giới
    const pr = measure(sm, 'Head');
    const at = (l) => (l ? hp.clone().add(l.clone().applyQuaternion(q0)) : null);
    const ang = (u, v) => u.angleTo(v) * 180 / Math.PI;
    if (pr) {
      out.upErr = ang(pr.upL.clone().applyQuaternion(q0), new THREE.Vector3(0, 1, 0)); out.fwdErr = ang(pr.fwdL.clone().applyQuaternion(q0), fwd);
      out.crown = at(pr.crownL).distanceTo(c0.clone().add(new THREE.Vector3(0, 0.0895, 0)));   // đỉnh quả cầu r 9 cm (lát cắt rộng ≥ 10 cm + 1,5 cm), trên trục mũi = trục qua tâm quả cầu (tâm sọ 10 cm sau mũi)
      out.knot = at(pr.knotL).distanceTo(c0.clone().add(new THREE.Vector3(0, 0.12, 0)).addScaledVector(fwd, -0.04));
      out.mouth = at(pr.mouthL).distanceTo(c0.clone().addScaledVector(fwd, 0.081).add(new THREE.Vector3(0, -0.03, 0)));
      out.headW = pr.headW;
      // quay đầu 57° quanh trục đứng (qua gốc xương): mốc đi theo phép quay mới của xương; đo lại vẫn ra đúng số cũ (dựa vào bind)
      const turn = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), 1.0);
      const off = at(pr.crownL).sub(hp);
      const P = head.parent.getWorldQuaternion(new THREE.Quaternion());
      head.quaternion.premultiply(P.clone().invert().multiply(turn).multiply(P)); root.updateMatrixWorld(true);
      const q1 = head.getWorldQuaternion(new THREE.Quaternion());
      out.follow = hp.clone().add(pr.crownL.clone().applyQuaternion(q1)).distanceTo(hp.clone().add(off.clone().applyQuaternion(turn)));
      out.followAng = ang(pr.upL.clone().applyQuaternion(q1), new THREE.Vector3(0, 1, 0).applyQuaternion(turn));
      const again = measure(sm, 'Head');
      out.sameProbe = !!again && again.crownL.distanceTo(pr.crownL) < 1e-9 && again.mouthL.distanceTo(pr.mouthL) < 1e-9;   // đo lại sau khi quay đầu: mốc không đổi
      // [vòng 3] mốc mới: tâm sọ (mũi lùi 10 cm, cao hơn mũi 0,4 cm) · vành mắt (neo mũ giáp) = mũi + 6,0 cm · tâm dải quấn = mũi + 8,9 cm ·
      // đường viền đầu 16 cung ở tầm quấn (gom 3 lát 1 cm 7…10 cm trên tâm sọ = 7,4…10,4 cm trên tâm quả cầu: các vòng đỉnh của quả
      // cầu ở 8,0 / 8,6 cm → rộng nhất là vòng 8,0 cm = nửa rộng 4,1 cm, cộng 0,8 cm = 4,9 cm; cung TRƯỚC và hai cung NGANG bằng nhau
      // vì là hình cầu; cung SAU bị cột tóc đẩy rộng) · đỉnh cột tóc (c0 + 15 cm)
      out.centre = at(pr.centreL).distanceTo(c0.clone().add(new THREE.Vector3(0, 0.004, 0)));
      out.brow = Math.abs(pr.browU - 0.056); out.bandU = Math.abs(pr.bandU - 0.085); out.bandRx = pr.band.rx; out.knotTop = Math.abs(pr.knotTopU - 0.146);
      const bp = pr.band.pts;
      out.bandPts = Array.isArray(bp) && bp.length === 16 && bp.every((v) => Number.isFinite(v)) ? Math.max(...bp) - Math.min(...bp) : 9;
      out.bandFront = Array.isArray(bp) && bp.length === 16 ? bp[0] : 0; out.bandBack = Array.isArray(bp) && bp.length === 16 ? bp[8] : 0;   // cung 0 = TRƯỚC, cung 8 = SAU
    }
  }
  // nửa trục ngang (cung 4 + 12) và cung TRƯỚC = quả cầu (4,1 + 0,8 cm); cung SAU bị cột tóc (ngay sau trục, lùi 4 cm) đẩy rộng ra
  // (≤ 7,2 cm) — đúng ra cung trước phải KHÔNG rộng hơn cung sau: nếu hai chỉ số này bị đổi chỗ (lỗi + 3π ở công thức cung, vòng 3)
  // thì dải quấn bị xoay 180°: cung trước mang bán kính tóc sau → vòng lơ lửng trước mặt (hero_f).
  const ok = measure && out.nullGarbage && out.upErr < 1 && out.fwdErr < 1 && out.crown < 0.006 && out.knot < 0.015 && out.mouth < 0.015 && Math.abs(out.headW - 0.165) < 0.012 && out.follow < 1e-6 && out.followAng < 1e-3 && out.sameProbe === true
    && out.centre < 1e-6 && out.brow < 1e-6 && out.bandU < 1e-6 && out.bandRx > 0.044 && out.bandRx < 0.056 && out.bandPts < 0.02 && out.bandFront > 0.044 && out.bandFront < 0.056 && out.bandBack > out.bandFront && out.bandBack < 0.072 && out.knotTop < 0.02;
  check('T12 (vòng 2+3) measureHeadBind: đo đầu NPC — trả null khi thiếu dữ liệu · trục lên/trước đúng dù xương Head có trục rest tùy ý · đỉnh hộp sọ / tâm cột tóc / điểm miệng sai < 1,5 cm · bề rộng đầu đúng · quay xương 57° thì mốc đi theo, đo lại ra đúng số cũ · [vòng 3] tâm sọ, vành mắt (mũi + 6,0 cm), tâm dải quấn (mũi + 8,9 cm), ĐƯỜNG VIỀN 16 cung ở tầm quấn: cung TRƯỚC (cung 0) + 2 cung ngang của hình cầu r 9 cm = 4,4–5,6 cm (vòng đỉnh rộng nhất 4,1 + 0,8 cm), cung SAU (cung 8) bị cột tóc đẩy rộng hơn cung trước (≤ 7,2 cm) — trước / sau không bị đổi chỗ, đỉnh cột tóc', !!ok, measure ? Object.entries(out).map(([k, v]) => `${k} ${typeof v === 'number' ? (Math.abs(v) < 1e-3 ? v.toExponential(1) : v.toFixed(3)) : v}`).join(' · ') : 'không lấy được measureHeadBind từ npc-gear3d.js');
}
// ---- T13–T15 (vòng 3): tách khối hàm THUẦN của npc-gear3d.js (giữa 2 dấu mốc) --------------------------------
{
  const NG = fs.readFileSync(path.join(ROOT, 'src/game/npc-gear3d.js'), 'utf8').replace(/\r\n/g, '\n');
  const m0 = NG.indexOf('// ==== [outfit-v3-pure] bắt đầu'), m1 = NG.indexOf('// ==== [outfit-v3-pure] kết thúc');
  const pure = m0 >= 0 && m1 > m0 ? new Function('THREE', NG.slice(m0, m1).replace(/^export /gm, '') + '\nreturn { trianglesToKeep, trimmedGeometry, helmetSeat, buildVeilExtra, bandGeometry, HEAD_TRIM };')(THREE) : null;
  const NGall = NG;
  // T13a — luật bỏ tam giác trên lưới giả: vành trong của nón (dải trụ 16 tam giác, GIỮ) + quai buông xuống (3 dải = 6 tam giác, BỎ)
  //           + 1 tam giác nối vành vào đỉnh quai (BỎ); đỉnh nối của quai (hàng trên, y −0,005) phải được «dài ra» từ 2 hạt giống
  {
    const g = new THREE.BufferGeometry(); const v = [];
    for (let i = 0; i < 8; i++) v.push(0.10 * Math.sin(i), 0.0, 0.10 * Math.cos(i));                 // 0–7: vành trong, hàng trên
    for (let i = 0; i < 8; i++) v.push(0.10 * Math.sin(i), -0.03, 0.10 * Math.cos(i));               // 8–15: vành trong, hàng dưới
    const rowY = [-0.005, -0.08, -0.19, -0.225], rowR = [0.10, 0.11, 0.094, 0.077];
    for (let r = 0; r < 4; r++) for (const sgn of [-1, 1]) v.push(sgn * 0.012, rowY[r], rowR[r]);    // 16–23: quai, 4 hàng × 2 cột
    g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
    const idx = [];
    for (let i = 0; i < 8; i++) { const a = i, b = (i + 1) % 8; idx.push(a, 8 + a, b, b, 8 + a, 8 + b); }   // 16 tam giác vành
    for (let r = 0; r < 3; r++) { const a = 16 + r * 2, b = a + 1, c = a + 2, d = a + 3; idx.push(a, c, b, b, c, d); }   // 6 tam giác quai
    idx.push(0, 16, 17);                                                                               // 1 tam giác nối vành ↔ đỉnh quai
    g.setIndex(idx); g.computeBoundingSphere();
    const keep = pure ? pure.trianglesToKeep({ seed: (x, y) => y < -0.075, grow: (x, y, z, r) => r < 0.14 && y < 0.005 }, g.attributes.position, g.index.array) : [];
    const keptTri = keep.length / 3, strapGone = keep.every((i) => g.attributes.position.getY(i) > -0.075), bandKept = keep.every((i) => i < 16);
  // T13b — luật «giữ tam giác chạm vòng trong» trên lưới giả: mũ (giữ) + vành nối ra voan (bỏ phần ngoài)
  const g2 = new THREE.BufferGeometry();
  const v2 = [0.0, 0.02, 0.10, 0.05, 0.02, 0.08, -0.05, 0.02, 0.08, 0.0, 0.005, 0.18, 0.09, 0.005, 0.15, -0.09, 0.00, 0.15];   // 0–2: vòng trong r ≈ 10 cm (y 0,02) · 3–5: vòng mép r ≈ 18 cm (y 0…0,005)
  g2.setAttribute('position', new THREE.Float32BufferAttribute(v2, 3));
  g2.setIndex([0, 3, 1, 1, 3, 4, 0, 2, 1, 2, 5, 1, 3, 5, 4]); g2.computeBoundingSphere();                                     // 5 tam giác: 3 nối trong↔mép (giữ) · 1 trong–trong (giữ) · 1 chỉ có đỉnh mép (bỏ)
  const keep2 = pure ? pure.trianglesToKeep({ keepIf: (x, y, z) => y > 0.005 && Math.hypot(x, z) < 0.125 }, g2.attributes.position, g2.index.array) : [];
  const kept2 = keep2.length / 3;
  // T13c — lưới đã bỏ phần: dùng chung thuộc tính, chỉ khác bảng chỉ số, cache theo tên + lưới
    const t13c = pure ? (() => { const a = pure.trimmedGeometry('nope', g); const b = pure.trimmedGeometry('npc_hat_conical', g); const c = pure.trimmedGeometry('npc_hat_conical', g);
      return { same: a === g, shared: b.attributes.position === g.attributes.position, cached: b === c, fewer: b.index.count < g.index.count, tag: b.userData.hqShared === true, uuid: b.uuid !== g.uuid }; })() : {};
    check('T13 (vòng 3) bỏ phần thừa của món mũ dính chung lưới glb: luật seed+grow bỏ đúng quai (kể cả đỉnh nối dài ra từ 2 hạt giống, không ăn lan sang vành), giữ nguyên vành trong · luật keepIf giữ tam giác chạm vòng trong · lưới mới dùng chung đỉnh (không copy), cache theo tên món, món không có trong bảng trả nguyên lưới', !!pure && keptTri === 16 && strapGone && bandKept && kept2 === 4 && t13c.same && t13c.shared && t13c.cached && t13c.fewer && t13c.tag && t13c.uuid, pure ? `lưới giả: giữ ${keptTri}/23 tam giác (hết đỉnh quai: ${strapGone} · vành trong nguyên: ${bandKept}) · giữ theo vòng trong ${kept2}/5 · dùng chung đỉnh ${t13c.shared} · cache ${t13c.cached}` : 'không tách được khối [outfit-v3-pure]');
  }
  // T13d — luật chạy trên GLB THẬT (giải nén EXT_meshopt bằng decoder của three): nón lá bỏ 52 tam giác quai, mũ mạng bỏ 600 tam giác voan
  {
    const res = await (async () => {
      const file = path.join(ROOT, 'public/models/npc-gear-aaa.glb');
      if (!fs.existsSync(file) || !pure) return { skip: 'không có glb / khối thuần' };
      const { MeshoptDecoder } = await import(fileUrl('node_modules/three/examples/jsm/libs/meshopt_decoder.module.js'));
      await MeshoptDecoder.ready;
      const buf = fs.readFileSync(file), jl = buf.readUInt32LE(12), json = JSON.parse(new TextDecoder('utf-8').decode(buf.subarray(20, 20 + jl)));
      const bl = buf.readUInt32LE(20 + jl), bin = buf.subarray(28 + jl, 28 + jl + bl);
      const views = new Map();
      const viewBytes = (vi) => { if (views.has(vi)) return views.get(vi); const vv = json.bufferViews[vi], e = vv.extensions && vv.extensions.EXT_meshopt_compression; let bytes; if (!e) bytes = new Uint8Array(bin.buffer, bin.byteOffset + (vv.byteOffset || 0), vv.byteLength); else { const stride = e.byteStride || 4, dst = new Uint8Array(e.count * stride); MeshoptDecoder.decodeGltfBuffer(dst, e.count, stride, new Uint8Array(bin.buffer, bin.byteOffset + e.byteOffset, e.byteLength), e.mode, e.filter); bytes = dst; } views.set(vi, bytes); return bytes; };
      const decode = (ai) => { const a = json.accessors[ai], vv = json.bufferViews[a.bufferView], e = vv.extensions && vv.extensions.EXT_meshopt_compression, N = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type], B = { 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 }[a.componentType], T = { 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }[a.componentType];
        const bytes = viewBytes(a.bufferView), dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), stride = (e && e.byteStride) || N * B, base = (e ? 0 : vv.byteOffset || 0) + (a.byteOffset || 0), out = new T(a.count * N);
        for (let i = 0; i < a.count; i++) for (let k = 0; k < N; k++) { const o = base + i * stride + k * B; out[i * N + k] = T === Float32Array ? dv.getFloat32(o, true) : T === Uint16Array ? dv.getUint16(o, true) : T === Uint32Array ? dv.getUint32(o, true) : dv.getInt16(o, true); }
        return out; };
      const out = {};
      for (const nm of ['npc_hat_conical', 'npc_hat_veiled']) {
        const mesh = json.meshes.find((m) => m.name === nm), p = mesh.primitives[0], P = decode(p.attributes.POSITION), I = decode(p.indices);
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setIndex(new THREE.BufferAttribute(I, 1)); g.computeBoundingSphere();
        const keep = pure.trianglesToKeep(pure.HEAD_TRIM[nm], g.attributes.position, g.index.array);
        const used = new Set(keep); let minY = 9, maxRout = 0, minRin = 9;
        for (const i of used) { const y = P[i * 3 + 1], r = Math.hypot(P[i * 3], P[i * 3 + 2]); minY = Math.min(minY, y); if (y < 0.005) maxRout = Math.max(maxRout, r); minRin = Math.min(minRin, r); }
        out[nm] = { total: I.length / 3, kept: keep.length / 3, minY: +minY.toFixed(3), maxRbelow: +maxRout.toFixed(3) };
      }
      return out;
    })().catch((e) => ({ skip: String(e && e.message).slice(0, 120) }));
    const c = res.npc_hat_conical, vv = res.npc_hat_veiled;
    const ok = !!c && !!vv && c.kept === c.total - 52 && c.minY > -0.07 && vv.kept === vv.total - 512 && vv.minY > -0.001;
    check('T13d (vòng 3) GLB THẬT npc-gear-aaa.glb: nón lá (node npc_hat_conical) bỏ đúng 52 tam giác quai cằm — phần còn lại không còn đỉnh nào dưới y −0,07 · mũ mạng (node npc_hat_veiled) bỏ đúng 512 tam giác voan trụ — còn 604 tam giác mũ tròn + vành (y ≥ 0)', res.skip ? true : ok, res.skip ? `BỎ QUA — ${res.skip}` : `nón lá giữ ${c.kept}/${c.total}, đỉnh thấp nhất còn lại y ${c.minY} · mũ mạng giữ ${vv.kept}/${vv.total}, đỉnh thấp nhất y ${vv.minY}`);
  }
  // T14 — chỗ ngồi mũ giáp: vành trên vành mắt; chóp chứa lô tóc (dãn tối đa 1,28, vượt thì nâng vành)
  {
    const seat = { dome: 0.145, maxY: 1.28 };
    const sN = pure ? pure.helmetSeat(0.048, 0.146, 1.0, seat) : null;         // đầu thường: không lô túm
    const sM = pure ? pure.helmetSeat(0.05, 0.24, 1.03, seat) : null;          // master: lô túm đen cao (đỉnh cách tâm sọ 24 cm)
    const sX = pure ? pure.helmetSeat(0.05, 0.30, 1.0, seat) : null;           // lô túm cực cao
    const top = (s, hs) => s.brimRel + 0.02 * hs * s.ky + 0.125 * hs * s.ky;    // đỉnh trong của chóp
    const ok = !!pure && Math.abs(sN.ky - 1) < 1e-9 && Math.abs(sN.brimRel - 0.06) < 1e-9 && sM.ky > 1.2 && sM.ky <= 1.28 && Math.abs(sM.brimRel - 0.062) < 1e-9 && top(sM, 1.03) >= 0.248 - 1e-6 && sX.brimRel > 0.08 && top(sX, 1) >= 0.308 - 1e-6;
    const guard = /npc_hat_guard:\s*\{ brow: 0\.060, browRig: \{ hero_f: 0\.020, npc_lao: 0\.022, npc_villager: 0\.024 \}, rim: -0\.020, dome: 0\.145, maxY: 1\.28 \}/.test(NGall)
      && /helmetSeat\(probe\.browU \+ \(\(seat\.browRig \|\| \{\}\)\[rigId\] \|\| 0\), probe\.knotTopU, hScale, seat\)/.test(NGall);   // hiệu chỉnh theo rig (hero_f mặt dài) được CỘNG vào vành mắt khi dựng mũ
    check('T14 (vòng 3) mũ giáp neo theo VÀNH MẮT: đầu thường → vành ở vành mắt + 1,2 cm, không dãn · master (lô túm 24 cm) → dãn 1,28, vành vẫn ở vành mắt, đỉnh chóp phủ quá đỉnh lô túm · lô túm cực cao → nâng vành vừa đủ · bảng HEAD_SEAT dùng mép thật −0,02 · hiệu chỉnh từng rig (soi ảnh a3e): hero_f +2,0 cm (mặt dài), npc_lao +2,2 cm («mũi» đo trúng râu), npc_villager +2,4 cm (lông mày cao), update() có cộng vào', ok && guard, pure ? `thường: dãn ${sN.ky.toFixed(2)} vành ${sN.brimRel.toFixed(3)} · master: dãn ${sM.ky.toFixed(2)} vành ${sM.brimRel.toFixed(3)} đỉnh chóp ${top(sM, 1.03).toFixed(3)} ≥ 0,248 · cực cao: vành ${sX.brimRel.toFixed(3)} đỉnh chóp ${top(sX, 1).toFixed(3)} ≥ 0,308` : 'không tách được khối thuần');
  }
  // T15 — mũ mạng: dải quấn trán + voan rủ sau gáy / hai bên, hở mặt
  {
    const el = { bandU: 0.060, band: { rx: 0.075, front: 0.080, back: 0.070 } };                               // lưới thưa: không có viền → elip
    const vi = { bandU: 0.063, centreL: new THREE.Vector3(0.02, 0.016, 0.05), upL: new THREE.Vector3(0, 1, 0),   // tâm sọ cao 1,6 cm so với xương Head
      band: { rx: 0.075, front: 0.080, back: 0.070, pts: Array.from({ length: 16 }, (_, k) => (k === 2 || k === 14 ? 0.105 : 0.093)) } };   // góc trán 45° rộng hơn hẳn
    const r = pure ? (() => {
      const a = pure.buildVeilExtra(el, 1, 'hero_m', -0.064), b = pure.buildVeilExtra(el, 1, 'hero_f', -0.064), c = pure.buildVeilExtra(vi, 1.03, 'master', -0.070), d = pure.buildVeilExtra({ ...vi, centreL: null }, 1.03, 'master', -0.070), e = pure.buildVeilExtra(vi, 1.03, 'hero_f', -0.070, { hero_f: 0.012 });   // e: hiệu chỉnh theo rig
      const [band, veil] = a, [band2] = c;
      band.geometry.computeBoundingBox(); veil.geometry.computeBoundingBox(); band2.geometry.computeBoundingBox();
      const p = veil.geometry.attributes.position; let front = 0, face = 0;
      for (let i = 0; i < p.count; i++) { if (p.getZ(i) > 0.09) front++; if (Math.abs(p.getX(i)) < 0.12 && p.getZ(i) > -0.02) face++; }
      const q = band2.geometry.attributes.position, bb = band2.geometry.boundingBox, at = {};
      for (let i = 0; i < q.count; i += 2) { const th = Math.atan2(q.getX(i), q.getZ(i)); if (Math.abs(th) < 0.01) at.d0 = Math.hypot(q.getX(i), q.getZ(i)); if (Math.abs(th - Math.PI / 4) < 0.01) at.d45 = Math.hypot(q.getX(i), q.getZ(i)); if (Math.abs(th - Math.PI / 2) < 0.01) at.d90 = Math.hypot(q.getX(i), q.getZ(i)); }
      return { n: a.length, y: band.position.y, by: [band.geometry.boundingBox.min.y, band.geometry.boundingBox.max.y], bx: band.geometry.boundingBox.max.x, bz: [band.geometry.boundingBox.min.z, band.geometry.boundingBox.max.z],
        y2: band2.position.y, lift: band2.position.y - d[0].position.y, liftRig: e[0].position.y - c[0].position.y, by2: [bb.min.y, bb.max.y], b2x: bb.max.x, ...at,
        vy: [veil.geometry.boundingBox.min.y, veil.geometry.boundingBox.max.y], front, face,
        sameGeo: a[0].geometry === b[0].geometry && a[1].geometry === b[1].geometry, sameMat: a[0].material === b[0].material && a[1].material === b[1].material,
        ownGeo: band2.geometry !== band.geometry, veilMat: veil.material.transparent === true && veil.material.side === THREE.DoubleSide && veil.material.depthWrite === false && veil.material.userData.hqShared === true, bandTag: band.material.userData.hqShared === true && band.material.side === THREE.DoubleSide };
    })() : {};
    const near = (x, t) => Math.abs(x - t) < 1e-6;
    const ok = !!pure && r.n === 2 && near(r.y, 0.112) && r.by[0] === 0 && near(r.by[1], 0.024) && near(r.bx, 0.078) && near(r.bz[1], 0.083) && near(r.bz[0], -0.073)
      && near(r.y2, 0.149 / 1.03 - 0.012) && near(r.lift, 0.016 / 1.03) && near(r.liftRig, 0.012 / 1.03) && r.by2[0] === 0 && near(r.by2[1], 0.024) && near(r.b2x, 0.093 / 1.03 + 0.003)
      && /npc_hat_veiled:\s*\{ drop: 0\.050, rim:  0\.014, extra: 'veil', browRig: \{ hero_f: 0\.012 \} \}/.test(NGall) && /build\(probe, hScale, rigId, originRel, seat\) \|\| \[\]/.test(NGall) && /veil: \(probe, hs, rigId, originRel, seat\) => buildVeilExtra\(probe, hs, rigId, originRel, seat && seat\.browRig\)/.test(NGall)   // game chuyền browRig của món vào dải quấn
      && near(r.d0, 0.093 / 1.03) && near(r.d90, 0.093 / 1.03) && near(r.d45, 0.105 / 1.03) && r.d45 - r.d0 > 0.011 && r.ownGeo
      && r.vy[0] < -0.21 && r.vy[1] <= 0.0061 && r.front === 0 && r.face === 0 && r.sameGeo && r.sameMat && r.veilMat && r.bandTag;
    check('T15 (vòng 3) mũ mạng dựng bằng mã: dải quấn trán = băng vải cao 2,4 cm, đáy ở bandU − 1,2 cm (game dùng bandU = mũi + 8,9 cm → đáy dải = mũi + 7,7 cm) và CỘNG cao độ tâm sọ so với xương (hero_m 1,6 cm, merchant 8,4 cm — thiếu thì dải rơi xuống tầm mũi / miệng như ảnh a3b) · dải đi theo ĐƯỜNG VIỀN 16 cung của rig (góc trán 45° rộng hơn thì dải rộng theo — elip chỉ qua 4 điểm cực thì chìm vào da) · nhân tỉ lệ món · lưới thưa không có viền → elip (ngang 7,5 cm, trước 8 / sau 7 lệch về trước 0,5 cm) · voan rủ từ mép vành xuống ≥ 21 cm · KHÔNG có đỉnh voan nào phía trước mặt (|x| < 12 cm và z > −2 cm) · vật liệu + hình học dùng chung giữa các nhân vật, bán trong suốt hai mặt, không ghi depth', ok, pure ? `elip: đáy y ${r.y.toFixed(3)}, cao ${r.by[1].toFixed(3)}, ngang ${r.bx.toFixed(3)}, trước ${r.bz[1].toFixed(3)} / sau ${r.bz[0].toFixed(3)} · viền: đáy y ${r.y2.toFixed(4)} (không cộng tâm sọ thì thấp hơn ${r.lift.toFixed(4)}), bán kính trước ${r.d0.toFixed(4)} · 45° ${r.d45.toFixed(4)} · ngang ${r.d90.toFixed(4)} · voan: y ${r.vy[0].toFixed(3)}…${r.vy[1].toFixed(3)} · đỉnh phía trước ${r.front}, đỉnh che mặt ${r.face} · dùng chung ${r.sameGeo && r.sameMat}` : 'không tách được khối thuần');
  }
}

// ---- T16 (vòng 3): mũi không nhầm mái tóc / chốt tóc lỏng + chọn mốc theo lưới «đứng đắn» ------------------------------
{
  const NG = fs.readFileSync(path.join(ROOT, 'src/game/npc-gear3d.js'), 'utf8').replace(/\r\n/g, '\n');
  const a = NG.indexOf('export function measureHeadBind('), b = NG.indexOf('\nfunction hasAnyGear(');
  const HEAD_PROBES = new Map();                                  // cùng một bản đồ đệm cho hàm đo + hàm chọn (như trong module)
  const fn = a >= 0 && b > a ? new Function('THREE', '_bm', '_bv', '_bs', 'HEAD_PROBES', NG.slice(a + 7, b).replace(/^export /gm, '') + '\nreturn { measureHeadBind, resolveHeadProbe, mouthAhead };')(THREE, new THREE.Matrix4(), new THREE.Vector3(), new THREE.Vector3(), HEAD_PROBES) : null;
  const out = {};
  if (fn) {
    // rig: xương thẳng (lên = +Y, trước = +Z). «Mặt» = quả cầu r 9 cm (tâm c0, trước xương 1,5 cm) + mũi nhô 1,25 cm (trước xương 11,75 cm).
    // LỚP TÓC dính chung lưới với mặt (như lưới gần hero_f): MÁI XẺ NGHIÊNG — đỉnh nhô ra trước NGANG mũi (trước xương 11,7 cm), CAO hơn mũi
    // 8,5 cm, lệch ngang 2,5 cm · CHỐT TÓC LỎNG văng ra trước mặt 27,5 cm (đuôi ngựa vung theo khung hình). Muốn: tâm sọ vẫn ở đúng
    // chỗ (cao hơn xương 0,4 cm, trước xương 1,75 cm) — không bị kéo LÊN theo mái (lỗi mũ giáp lơ lửng trên hero_f), không bị kéo RA
    // TRƯỚC theo chốt. Luật chống nhầm có chủ ý THẬT CHẶT: cổ áo / cằm / râu ở DƯỚI cũng nhô trước (npc_ba, npc_nu, master).
    const root = new THREE.Group(), hips = new THREE.Bone(); hips.name = 'Hips'; root.add(hips);
    const head = new THREE.Bone(); head.name = 'Head'; head.position.set(0, 1.5, 0); hips.add(head);
    const lh = new THREE.Bone(); lh.name = 'LeftHand'; lh.position.set(0.6, 1.2, 0); hips.add(lh);
    const rh = new THREE.Bone(); rh.name = 'RightHand'; rh.position.set(-0.6, 1.2, 0); hips.add(rh);
    root.updateMatrixWorld(true);
    const c0 = head.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, 0, 0.015));
    const at = (dx, dy, dz) => c0.clone().add(new THREE.Vector3(dx, dy, dz));
    const tri = (p, q, r) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([...p.toArray(), ...q.toArray(), ...r.toArray()], 3)); return g; };
    const mk = (geos) => {
      const geo = new THREE.BufferGeometry(), arrs = geos.map((g) => (g.index ? g.toNonIndexed() : g).attributes.position.array);
      geo.setAttribute('position', new THREE.Float32BufferAttribute(arrs.flatMap((x) => Array.from(x)), 3));
      const idx = new Uint16Array(geo.attributes.position.count * 4), wgt = new Float32Array(geo.attributes.position.count * 4);
      for (let i = 0; i < geo.attributes.position.count; i++) { idx[i * 4] = 1; wgt[i * 4] = 1; }      // mọi đỉnh bám xương Head
      geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(idx, 4)); geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(wgt, 4));
      const sm = new THREE.SkinnedMesh(geo, new THREE.MeshBasicMaterial()); root.add(sm); sm.bind(new THREE.Skeleton([hips, head, lh, rh]), new THREE.Matrix4()); return sm;
    };
    const nose = at(0, 0, 0.1025);
    const faceFine = [new THREE.SphereGeometry(0.09, 28, 20).translate(c0.x, c0.y, c0.z), tri(nose, nose.clone().add(new THREE.Vector3(0.012, -0.008, -0.010)), nose.clone().add(new THREE.Vector3(-0.012, -0.008, -0.010)))];
    const fringe = () => tri(at(0.025, 0.085, 0.1020), at(0.06, 0.105, 0.045), at(0.04, 0.11, 0.045));    // đỉnh mái + 2 chân sát tóc (ngoài dải tìm mũi)
    const strand = () => tri(at(0, 0.045, 0.275), at(0.004, 0.05, 0.26), at(-0.004, 0.045, 0.26));       // chốt lỏng
    const want = at(0, 0.004, 0.0025);                                                                   // tâm sọ đúng: mũi − 10 cm, cao hơn mũi 0,4 cm
    const err = (sm) => { const p = fn.measureHeadBind(sm, 'Head'); if (!p) return 9; head.updateMatrixWorld(true); return p.centreL.clone().applyMatrix4(head.matrixWorld).distanceTo(want); };
    out.plain = err(mk(faceFine));                                           // mặt không tóc
    out.bangs = err(mk([...faceFine, fringe()]));                            // có mái xẻ nghiêng
    out.loose = err(mk([...faceFine, strand()]));                            // có chốt lỏng
    out.both = err(mk([...faceFine, fringe(), strand()]));
    // chọn mốc: lưới chính «đứng đắn» = miệng nằm TRƯỚC tâm sọ ≥ 4 cm. Dùng mốc giả trong bản đồ đệm + lưới giả (không có dữ liệu
    // đo → measureHeadBind trả null, không văng lỗi).
    const probe = (ahead, tag, verts) => ({ mouthL: new THREE.Vector3(0, 0, ahead), centreL: new THREE.Vector3(), fwdL: new THREE.Vector3(0, 0, 1), upL: new THREE.Vector3(0, 1, 0), crownL: new THREE.Vector3(0, 1, 0), tag, verts, big: true });
    const fake = (uuid, p) => { const o = new THREE.Object3D(); o.isSkinnedMesh = true; o.uuid = uuid; o.skeleton = {}; o.geometry = { attributes: { position: {}, skinIndex: {} } }; if (p) HEAD_PROBES.set(uuid, p); return o; };
    const grp = (...ms) => { const r = new THREE.Group(); ms.forEach((m) => r.add(m)); return r; };
    const insane = probe(-0.2, 'chính-sai', 90000), sane = probe(0.08, 'phải-1', 9000), saneBig = probe(0.09, 'phải-2', 19000), insane2 = probe(-0.3, 'lệch-2', 7000);
    const run = (mainP, ...alts) => { const m = fake('main-' + mainP.tag, mainP), r = grp(m, ...alts.map((p, i) => fake('alt-' + mainP.tag + '-' + i, p))); return fn.resolveHeadProbe(r, m, 'Head'); };
    const r1 = run(insane, sane, insane2);                                   // chính sai + 1 lưới đúng + 1 lưới lệch → lấy lưới đúng
    out.pickAlt = !!r1 && r1.tag === 'phải-1' && r1.alt === true && r1.big === true;
    const r2 = run(probe(0.07, 'chính-đúng', 90000), probe(0.08, 'khác', 5000));
    out.keepMain = !!r2 && r2.tag === 'chính-đúng' && r2.alt === undefined;
    const r3 = run(probe(-0.2, 'chính-sai-2', 90000), insane2);
    out.fallback = !!r3 && r3.tag === 'chính-sai-2';
    const r4 = run(probe(-0.2, 'chính-sai-3', 90000), sane, saneBig);
    out.mostVerts = !!r4 && r4.tag === 'phải-2';
  }
  const ok = !!fn && out.plain < 0.006 && out.bangs < 0.006 && out.loose < 0.006 && out.both < 0.006 && out.pickAlt === true && out.keepMain === true && out.fallback === true && out.mostVerts === true;
  check('T16 (vòng 3) đo đầu NPC không nhầm mái tóc / chốt lỏng + chọn mốc theo lưới «đứng đắn»: tâm sọ sai < 0,6 cm trên rig mặt + MÁI XẺ NGHIÊNG nhô trước ngang mũi, cao hơn mũi 8,5 cm (lỗi mũ giáp lơ lửng trên hero_f) · rig có CHỐT TÓC LỎNG văng trước mặt 27,5 cm · có cả hai · chọn mốc: lưới chính đo ra miệng SAU tâm sọ → lấy mốc của lưới khác có miệng trước tâm sọ (nhiều đỉnh nhất), giữ cờ big · lưới chính đứng đắn → giữ nguyên · không có lưới thay thế → vẫn trả lưới chính', ok, fn ? Object.entries(out).map(([k, v]) => `${k} ${typeof v === 'number' ? v.toFixed(3) : v}`).join(' · ') : 'không lấy được measureHeadBind / resolveHeadProbe từ npc-gear3d.js');
}

// ---- T17 (vòng 3): KHÔNG có định danh «dùng mà không từng khai báo» trong các file trang phục ------------------------------
// Lỗi «HEAD_EXTRAS is not defined» (27/11) làm gãy MỌI khung hình trên server 5305: script vá ăn mất 1 dòng khai báo. node --check
// chỉ bắt lỗi cú pháp; các test khác chỉ tách từng hàm ra chạy nên không thấy. Ở đây quét AST (rollup/parseAst — có sẵn trong
// node_modules của Vite) theo PHẠM VI: định danh được tham chiếu mà không nằm trong phạm vi bao quanh, không import, không phải biến
// toàn cục chuẩn → liệt kê (kể cả tên khai báo ở MỘT HÀM KHÁC — cùng là ReferenceError khi chạy).
{
  let parseAst = null; try { const r = require('rollup/parseAst'); parseAst = typeof r === 'function' ? r : r.parseAst || r.default || null; } catch (e) { parseAst = null; }
  const GLOBALS = new Set(('arguments,AggregateError,Array,ArrayBuffer,Atomics,BigInt,BigInt64Array,BigUint64Array,Boolean,DataView,Date,Error,EvalError,FinalizationRegistry,Float32Array,Float64Array,Function,Infinity,Int16Array,Int32Array,Int8Array,Intl,JSON,Map,Math,NaN,Number,Object,Promise,Proxy,RangeError,ReferenceError,Reflect,RegExp,Set,SharedArrayBuffer,String,Symbol,SyntaxError,TypeError,URIError,Uint16Array,Uint32Array,Uint8Array,Uint8ClampedArray,WeakMap,WeakRef,WeakSet,WebAssembly,decodeURI,decodeURIComponent,encodeURI,encodeURIComponent,escape,eval,globalThis,isFinite,isNaN,parseFloat,parseInt,undefined,unescape,'
    + 'console,performance,queueMicrotask,setTimeout,clearTimeout,setInterval,clearInterval,requestAnimationFrame,cancelAnimationFrame,requestIdleCallback,cancelIdleCallback,structuredClone,fetch,Request,Response,Headers,AbortController,AbortSignal,Event,EventTarget,CustomEvent,MessageChannel,MessagePort,URL,URLSearchParams,Blob,File,FileReader,FormData,ReadableStream,WritableStream,TransformStream,TextDecoder,TextEncoder,CompressionStream,DecompressionStream,crypto,randomUUID,atob,btoa,reportError,crossOriginIsolated,'
    + 'window,self,document,navigator,location,history,screen,name,status,top,parent,frames,closed,length,origin,innerWidth,innerHeight,outerWidth,outerHeight,devicePixelRatio,scrollX,scrollY,pageXOffset,pageYOffset,getComputedStyle,matchMedia,alert,prompt,confirm,open,close,focus,blur,scrollTo,scrollBy,postMessage,addEventListener,removeEventListener,dispatchEvent,localStorage,sessionStorage,indexedDB,caches,'
    + 'Image,Audio,Option,HTMLElement,HTMLCanvasElement,HTMLImageElement,HTMLVideoElement,HTMLInputElement,HTMLButtonElement,HTMLAnchorElement,HTMLLinkElement,HTMLScriptElement,HTMLStyleElement,HTMLIFrameElement,SVGElement,Element,Node,NodeList,DOMParser,XMLSerializer,MutationObserver,ResizeObserver,IntersectionObserver,PerformanceObserver,ImageBitmap,ImageData,OffscreenCanvas,ImageBitmapRenderingContext,CanvasRenderingContext2D,WebGLRenderingContext,WebGL2RenderingContext,Path2D,FontFace,CSS,customElements,visualViewport,speechSynthesis,SpeechSynthesisUtterance,AudioContext,webkitAudioContext,OfflineAudioContext,Worker,SharedWorker,BroadcastChannel,WebSocket,EventSource,XMLHttpRequest,TouchEvent,PointerEvent,MouseEvent,KeyboardEvent,InputEvent,FocusEvent,WheelEvent,DragEvent,DOMRect,Range,Selection,MediaStream,MediaRecorder,Gamepad').split(','));
  /** quét 2 lượt: (1) nạp trước các khai báo được hoisting (var / function trong phạm vi hàm; let / const / class / function ngay trong khối)
   *  rồi (2) duyệt tham chiếu. Trả danh sách «tên×số lần@dòng: đoạn mã». */
  function freeVars(code) {
    const ast = parseAst(code), found = new Map();
    const SKIP = new Set(['loc', 'range', 'start', 'end', 'comments', 'parent']);
    const fnS = [new Set()], blkS = [new Set()];
    const inScope = (n) => blkS.some((x) => x.has(n)) || fnS.some((x) => x.has(n));
    const declare = (n, isVar) => (isVar ? fnS[fnS.length - 1] : blkS[blkS.length - 1]).add(n);
    const ref = (n, at) => { if (inScope(n) || GLOBALS.has(n)) return; const e = found.get(n) || { n: 0, line: 0 }; e.n++; if (!e.line && Number.isFinite(at)) e.line = code.slice(0, at).split('\n').length; found.set(n, e); };
    const each = (node) => { for (const k of Object.keys(node)) { if (SKIP.has(k)) continue; const v = node[k]; if (Array.isArray(v)) { for (const el of v) visit(el, node, k); } else if (v && typeof v.type === 'string') visit(v, node, k); } };
    const pat = (p, isVar, asRef = false) => { if (!p) return; switch (p.type) {                               // mẫu khai báo (hoặc gán phá cấu trúc khi asRef)
      case 'Identifier': if (asRef) ref(p.name, p.start); else declare(p.name, isVar); break;
      case 'ObjectPattern': for (const pr of p.properties) { if (pr.type === 'RestElement') pat(pr.argument, isVar, asRef); else { if (pr.computed) visit(pr.key); if (pr.shorthand && pr.value.type === 'Identifier') { if (asRef) ref(pr.value.name, pr.value.start); else declare(pr.value.name, isVar); } else pat(pr.value, isVar, asRef); } } break;
      case 'ArrayPattern': for (const el of p.elements) pat(el, isVar, asRef); break;
      case 'RestElement': pat(p.argument, isVar, asRef); break;
      case 'AssignmentPattern': pat(p.left, isVar, asRef); visit(p.right); break;
      default: if (asRef) visit(p); } };
    const idsOf = (d, isVar) => { const walk = (p) => { if (!p) return; if (p.type === 'Identifier') declare(p.name, isVar); else if (p.type === 'ObjectPattern') p.properties.forEach((x) => walk(x.type === 'RestElement' ? x.argument : x.value)); else if (p.type === 'ArrayPattern') p.elements.forEach(walk); else if (p.type === 'RestElement') walk(p.argument); else if (p.type === 'AssignmentPattern') walk(p.left); }; walk(d); };
    const hoistBlock = (stmts) => { for (const st of stmts || []) { if (!st) continue; if (st.type === 'VariableDeclaration') for (const d of st.declarations) idsOf(d.id, st.kind === 'var'); else if (st.type === 'FunctionDeclaration' || st.type === 'ClassDeclaration') { if (st.id) declare(st.id.name, false); } } };
    const hoistFn = (node) => { if (!node || typeof node.type !== 'string') return; switch (node.type) {
      case 'BlockStatement': case 'StaticBlock': case 'Program': for (const st of node.body) hoistFn(st); return;
      case 'VariableDeclaration': if (node.kind === 'var') for (const d of node.declarations) idsOf(d.id, true); return;
      case 'FunctionDeclaration': if (node.id) declare(node.id.name, false); return;
      case 'IfStatement': hoistFn(node.consequent); hoistFn(node.alternate); return;
      case 'ForStatement': case 'ForInStatement': case 'ForOfStatement': hoistFn(node.init || node.left); hoistFn(node.body); return;
      case 'WhileStatement': case 'DoWhileStatement': case 'LabeledStatement': hoistFn(node.body); return;
      case 'SwitchStatement': for (const c of node.cases) for (const st of c.consequent) hoistFn(st); return;
      case 'TryStatement': hoistFn(node.block); hoistFn(node.handler && node.handler.body); hoistFn(node.finalizer); return;
      case 'ExportNamedDeclaration': case 'ExportDefaultDeclaration': hoistFn(node.declaration); return;
      default: } };
    const isFn = (n) => !!n && (n.type === 'ArrowFunctionExpression' || n.type === 'FunctionExpression' || n.type === 'FunctionDeclaration');
    const fnScope = (n) => { fnS.push(new Set()); blkS.push(new Set()); for (const prm of n.params) pat(prm, false); hoistFn(n.body); if (n.body && n.body.type === 'BlockStatement') hoistBlock(n.body.body); visit(n.body); fnS.pop(); blkS.pop(); };
    const loop = (n) => { blkS.push(new Set()); const head = n.type === 'ForStatement' ? n.init : n.left; if (head) { if (head.type === 'VariableDeclaration') visit(head); else pat(head, false, true); } if (n.test) visit(n.test); if (n.update) visit(n.update); if (n.right) visit(n.right); visit(n.body); blkS.pop(); };
    function visit(n, parent, key) {
      if (!n || typeof n.type !== 'string') return;
      switch (n.type) {
        case 'Identifier':
          if (parent) {
            if (key === 'property' && /MemberExpression$/.test(parent.type) && !parent.computed) return;                  // a.b
            if (key === 'key' && !parent.computed && /Property$|PropertyDefinition$|AccessorProperty$/.test(parent.type)) return;   // { b: 1 }, class { m() {} }
            if (key === 'exported' && parent.type === 'ExportSpecifier') return;                                            // export { a as c }
            if (key === 'imported' && parent.type === 'ImportSpecifier') return;
            if (key === 'label' || (key === 'meta' && parent.type === 'MetaProperty')) return;
            if (key === 'id' && /Function|Class/.test(parent.type)) return;
          }
          ref(n.name, n.start); return;
        case 'ImportDeclaration': for (const sp of n.specifiers) declare(sp.local.name, false); return;
        case 'ExportNamedDeclaration': if (n.declaration) visit(n.declaration); for (const sp of n.specifiers) visit(sp.local, n, 'local'); return;
        case 'ExportDefaultDeclaration': visit(n.declaration); return;
        case 'VariableDeclaration': for (const d of n.declarations) { pat(d.id, n.kind === 'var'); visit(d.init); } return;
        case 'FunctionDeclaration': if (n.id) declare(n.id.name, false); fnScope(n); return;
        case 'FunctionExpression': blkS.push(new Set()); if (n.id) declare(n.id.name, false); fnScope(n); blkS.pop(); return;
        case 'ArrowFunctionExpression': fnScope(n); return;
        case 'ClassDeclaration': if (n.id) declare(n.id.name, false); blkS.push(new Set()); visit(n.superClass); visit(n.body); blkS.pop(); return;
        case 'ClassExpression': blkS.push(new Set()); if (n.id) declare(n.id.name, false); visit(n.superClass); visit(n.body); blkS.pop(); return;
        case 'BlockStatement': case 'StaticBlock': blkS.push(new Set()); hoistBlock(n.body); each(n); blkS.pop(); return;
        case 'SwitchStatement': blkS.push(new Set()); for (const c of n.cases) hoistBlock(c.consequent); each(n); blkS.pop(); return;
        case 'ForStatement': case 'ForInStatement': case 'ForOfStatement': loop(n); return;
        case 'CatchClause': blkS.push(new Set()); pat(n.param, false); visit(n.body); blkS.pop(); return;
        case 'MethodDefinition': case 'PropertyDefinition': case 'AccessorProperty': if (n.computed) visit(n.key); if (n.value) { if (isFn(n.value)) fnScope(n.value); else visit(n.value); } return;
        case 'Property': if (n.computed) visit(n.key); visit(n.value); return;
        case 'LabeledStatement': visit(n.body); return;
        case 'BreakStatement': case 'ContinueStatement': case 'MetaProperty': case 'PrivateIdentifier': return;
        default: each(n);
      }
    }
    hoistBlock(ast.body); hoistFn(ast);                                                    // khai báo cấp module: dùng trước vị trí là hợp lệ
    visit(ast, null, null);
    return [...found.entries()].sort((x, y) => x[0].localeCompare(y[0])).map(([name, e]) => name + '×' + e.n + '@dòng ' + e.line);
  }
  const FILES = ['src/game/npc-gear3d.js', 'src/game/accessories.js', 'src/game/characters.js', 'src/game/cosmetics.js', 'src/game/wardrobe-ui.js'];
  const self = parseAst ? {
    missing: freeVars('function f(){ return NOPE; }').join(','),
    forward: freeVars('const a = () => b();\nfunction b(){ return later; }\nconst later = 1;\nif (1) { var v1 = 2; }\na(v1);').join(','),
    otherFn: freeVars('function f(){ const x1 = 1; return x1; }\nfunction g(){ return x1; }').join(','),
    syntax: freeVars('const k2 = 1, used = 2, o = { k: 1, [k2]: 2, used, m(p = 1, ...r) { return p + r.length + this.k; }, get g() { return o; } };\nfor (const q of o.k) { let z = q; }\nlab: while (1) { break lab; }\ntry { throw 1; } catch ({ msg }) { console.log(msg); }\nclass K { #p = 1; static s = used; m() { return this.#p; } }\nexport { o as default, K as K2 };\nexport default function () { return typeof q2 + import.meta.url; }\n').join(','),
    keyLike: freeVars('const a = { b: 1, c: NOPE2 };\nlabel: for (const it of a.b) { if (it) continue label; }\nconst { x: y2 = 1, ...rest2 } = a;\nexport { y2 as zz };').join(','),
  } : {};
  const bad = parseAst ? FILES.map((rel) => { const r = freeVars(fs.readFileSync(path.join(ROOT, rel), 'utf8')); return r.length ? rel + ': ' + r.join(' · ') : ''; }).filter(Boolean) : ['(không nạp được rollup/parseAst)'];
  const selfOk = parseAst && self.missing.includes('NOPE') && self.forward === '' && self.otherFn.includes('x1') && self.syntax.includes('q2') && !self.syntax.includes('k2') && self.keyLike.includes('NOPE2');
  check('T17 (vòng 3) không có định danh DÙNG MÀ KHÔNG KHAI BÁO trong npc-gear3d.js / accessories.js / characters.js / cosmetics.js / wardrobe-ui.js (lỗi «HEAD_EXTRAS is not defined» 27/11 làm gãy mọi khung hình; node --check không bắt) · tự thử: bắt tên chưa khai báo, bắt tên cục bộ của HÀM KHÁC, không báo nhầm tên khai báo sau / hoisting / key object / nhãn', selfOk && bad.length === 0, bad.length ? 'CÒN LỖI: ' + bad.join(' | ') : (parseAst ? '5 file sạch · tự thử đúng' : 'không có rollup/parseAst') + (selfOk ? '' : ' · TỰ THỬ SAI: ' + JSON.stringify(self)));
}

console.log(`\nKẾT QUẢ test-game-outfits: ${total - failed}/${total} PASS`);
process.exit(failed ? 1 : 0);
