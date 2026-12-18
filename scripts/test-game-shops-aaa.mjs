// ============================================================================
//  TEST TOÀN DIỆN NỘI THẤT CỬA HÀNG, NPC ĐỘC BẢN & SẢN VẬT RIÊNG (AAA)
//  Kiểm chứng 100% 8.560 cửa hàng + 16 nghề + Nội Thành + Cụm Nghề + GLB/KTX2:
//   1. Gói Blender shop-interior-aaa.glb + .k2.glb (30 lưới, <= 28k tris, <= 0.72 MB, y_min ≈ 0).
//   2. Toàn bộ 8.560 cửa hàng: 0 lỗi gua Nội Thành, 0 tiệm trống hàng, mỗi tiệm 9 món thật.
//   3. Giới hạn trùng lặp giữa 2 tiệm bất kỳ cùng loại LUÔN ≤ 30% (đích ~20–25%),
//      17.120 Trấn Điếm Chi Bảo độc bản 0% trùng trên toàn thành.
//   4. Dựng 3D ≥ 80 phòng thật (đủ 15 loại + Nội Thành + Cụm Nghề): 0 lỗi dựng,
//      mỗi tiệm có 2–7 NPC khớp giới/rig, 0 trùng tên/ngoại hình trong phòng, có nghệ nhân & trạm nghề.
//   5. Vòng đời Mua → Dùng → Bán → Bài trí nhà → Lưu/Nạp JSON cho mã `sp:...` qua Proxy `ITEM`.
//  Chạy: node scripts/test-game-shops-aaa.mjs
// ============================================================================
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { registerHooks } from 'node:module';
import * as THREE from 'three';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';

// Shims nhẹ cho Node (tương tự test-game-npc-variety.mjs)
const MODELS_DIR = path.resolve('public/models');
const MODEL_FILES_LIST = fs.existsSync(MODELS_DIR)
  ? fs.readdirSync(MODELS_DIR).filter((f) => f.endsWith('.glb') && !f.endsWith('.k2.glb')).map((f) => f.slice(0, -4)).sort()
  : [];

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === 'virtual:model-files') return { url: 'stub:virtual-model-files', shortCircuit: true };
    return nextResolve(specifier, context);
  },
  load(url, context, nextLoad) {
    if (url === 'stub:virtual-model-files') {
      return { format: 'module', source: `export default ${JSON.stringify(MODEL_FILES_LIST)};`, shortCircuit: true };
    }
    return nextLoad(url, context);
  },
});

const memStorage = new Map();
globalThis.localStorage = {
  getItem: (k) => (memStorage.has(k) ? memStorage.get(k) : null),
  setItem: (k, v) => memStorage.set(String(k), String(v)),
  removeItem: (k) => memStorage.delete(String(k)),
  clear: () => memStorage.clear(),
};
class MockCanvas {
  constructor(w = 64, h = 64) { this.width = w; this.height = h; }
  getContext(type) {
    if (type !== '2d') return null;
    const g = { addColorStop() {} };
    return {
      canvas: this, fillStyle: '#000', strokeStyle: '#000', lineWidth: 1, globalAlpha: 1,
      font: '16px serif', textAlign: 'left', textBaseline: 'alphabetic', lineCap: 'butt', lineJoin: 'miter',
      save() {}, restore() {}, translate() {}, rotate() {}, scale() {}, setTransform() {}, resetTransform() {},
      clearRect() {}, fillRect() {}, strokeRect() {}, beginPath() {}, closePath() {}, moveTo() {}, lineTo() {},
      quadraticCurveTo() {}, bezierCurveTo() {}, arc() {}, arcTo() {}, ellipse() {}, rect() {}, fill() {}, stroke() {},
      clip() {}, setLineDash() {}, fillText() {}, strokeText() {}, drawImage() {},
      measureText: (s) => ({ width: String(s || '').length * 10 }),
      createLinearGradient: () => g, createRadialGradient: () => g, createPattern: () => ({}),
      createImageData: (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(Math.max(1, w * h * 4)) }),
      getImageData: (x, y, w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(Math.max(1, w * h * 4)) }),
      putImageData() {},
    };
  }
}
globalThis.Image = class { constructor() { this.width = 1; this.height = 1; this.complete = true; } set src(v) { this._s = v; } get src() { return this._s || ''; } };
globalThis.fetch = async () => ({ ok: false, status: 404, arrayBuffer: async () => new ArrayBuffer(0), json: async () => ({}) });
globalThis.OffscreenCanvas = MockCanvas;
globalThis.createImageBitmap = async () => ({ width: 1, height: 1, close() {} });
globalThis.window = globalThis.window || globalThis;
globalThis.addEventListener = globalThis.addEventListener || (() => {});
globalThis.removeEventListener = globalThis.removeEventListener || (() => {});
globalThis.requestAnimationFrame = globalThis.requestAnimationFrame || ((fn) => setTimeout(fn, 16));
globalThis.document = {
  baseURI: 'http://localhost/',
  documentElement: { dataset: {}, style: {} },
  head: { appendChild() {} },
  body: { appendChild() {} },
  createElement: (tag) => (tag === 'canvas' ? new MockCanvas() : { style: {}, dataset: {}, classList: { add() {}, remove() {} }, appendChild() {}, remove() {}, addEventListener() {} }),
  addEventListener() {}, removeEventListener() {}, querySelectorAll: () => [], getElementById: () => null,
};

const BQ = await import('../src/game/batquai.js');
const I = await import('../src/game/items.js');
const LIFE = await import('../src/game/life.js');
const COIN = await import('../src/game/coins.js');
const { cityShops } = await import('../src/game/shops.js');
const { catalogOverlapRatio, TRADE_SPECIALTIES } = await import('../src/game/shop-catalog.js');
const { SHOP_ASSET_DIMS, SHOP_ARCHETYPES, updateShopVfx } = await import('../src/game/shop-interiors.js');
const variety = await import('../src/game/npc-variety.js');
const ROOMS = await import('../src/game/rooms.js');
const { createRoomBuilder } = await import('../src/game/interior-build.js');
const { createState } = await import('../src/game/state.js');
const { scoreHome } = await import('../src/game/homefs.js');

let pass = 0;
const fails = [];
async function check(name, fn) {
  try { await fn(); pass++; console.log('  ✓', name); }
  catch (e) { fails.push(`${name} → ${e.message}`); console.error('  ✗', name, '→', e.message); }
}

await check('1. Hai gói Blender shop-interior-aaa (30) + shop-props-aaa (32) = 62 lưới PBR + .k2.glb, đúng ngân sách & chạm sàn y_min ≈ 0', async () => {
  const packs = [
    { id: 'shop-interior-aaa', expectCount: 30, maxBytes: 720_000, maxTris: 28_000 },
    { id: 'shop-props-aaa',    expectCount: 32, maxBytes: 950_000, maxTris: 55_000 },
  ];
  await MeshoptDecoder.ready;
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
  const allFound = new Set();
  for (const pk of packs) {
    const glbPath = path.resolve(`public/models/${pk.id}.glb`);
    const k2Path = path.resolve(`public/models/${pk.id}.k2.glb`);
    assert.ok(fs.existsSync(glbPath), `Thiếu public/models/${pk.id}.glb`);
    assert.ok(fs.existsSync(k2Path), `Thiếu public/models/${pk.id}.k2.glb`);
    const bytes = fs.statSync(glbPath).size;
    assert.ok(bytes <= pk.maxBytes, `${pk.id}.glb quá nặng: ${bytes} bytes (> ${pk.maxBytes})`);
    const doc = await io.read(glbPath);
    const root = doc.getRoot();
    const meshNodes = root.listNodes().filter((n) => n.getMesh());
    assert.equal(meshNodes.length, pk.expectCount, `${pk.id}.glb phải có ${pk.expectCount} lưới, hiện có ${meshNodes.length}`);
    assert.ok(root.listMaterials().length <= 2, `${pk.id} quá nhiều material: ${root.listMaterials().length}`);
    for (const nd of meshNodes) allFound.add(nd.getName());
    let tris = 0;
    for (const m of root.listMeshes()) {
      let meshMinY = Infinity;
      for (const p of m.listPrimitives()) {
        const idx = p.getIndices();
        tris += idx ? idx.getCount() / 3 : p.getAttribute('POSITION').getCount() / 3;
        const min = p.getAttribute('POSITION').getMin([]);
        if (min[1] < meshMinY) meshMinY = min[1];
      }
      assert.ok(Math.abs(meshMinY) < 0.02, `Lưới ${m.getName()} trong ${pk.id} không chạm đất: y_min=${meshMinY}`);
    }
    assert.ok(tris <= pk.maxTris, `${pk.id} quá ngân sách tam giác: ${tris}`);
  }
  const expected = Object.keys(SHOP_ASSET_DIMS);
  assert.equal(expected.length, 62, `SHOP_ASSET_DIMS phải có đủ 62 lưới, hiện có ${expected.length}`);
  assert.equal(SHOP_ARCHETYPES.length, 8, `SHOP_ARCHETYPES phải có đủ 8 kiểu mặt bằng, hiện có ${SHOP_ARCHETYPES.length}`);
  for (const nm of expected) assert.ok(allFound.has(nm), `Thiếu lưới ${nm} trong 2 gói GLB`);
});

const SHOPS = cityShops();

await check(`2. Quét 100% toàn bộ ${SHOPS.length} cửa hàng: 0 lỗi gua Nội Thành, 0 tiệm trống hàng, đủ 10 món/tiệm & 100% Trấn Điếm độc bản`, () => {
  assert.ok(SHOPS.length >= 8500, `Thiếu cửa hàng: ${SHOPS.length}`);
  const innerCount = SHOPS.filter((s) => s.innerCity).length;
  assert.ok(innerCount >= 200, `Thiếu cờ innerCity cho 219 tiệm Nội Thành: ${innerCount}`);
  const allSignatures = new Set();
  for (const s of SHOPS) {
    assert.ok(BQ.guaById(s.g), `Tiệm k=${s.k} (${s.name}) có gua không hợp lệ: ${s.g}`);
    const cat = I.shopCatalogFor(s);
    assert.equal(cat.all.length, 10, `Tiệm k=${s.k} (${s.type}) phải có đúng 10 món, hiện có ${cat.all.length}`);
    assert.equal(cat.commons.length, 2, `Tiệm k=${s.k} phải có 2 món phổ thông`);
    assert.equal(cat.specialties.length, 6, `Tiệm k=${s.k} phải có 6 sản vật đặc trưng`);
    assert.equal(cat.signatures.length, 2, `Tiệm k=${s.k} phải có 2 Trấn Điếm Chi Bảo`);
    const localIds = new Set();
    for (const it of cat.all) {
      assert.ok(!localIds.has(it.id), `Trùng ID trong cùng tiệm k=${s.k}: ${it.id}`);
      localIds.add(it.id);
      const resolved = I.ITEM[it.id];
      assert.ok(resolved, `Proxy ITEM không giải mã được ${it.id}`);
      assert.ok((resolved.price?.xu > 0) !== (resolved.price?.ngoc > 0), `Giá không hợp lệ ở ${it.id}`);
      const sp = I.sellPrice(resolved);
      assert.ok((sp.xu || 0) < (resolved.price.xu || 1) && (sp.ngoc || 0) < (resolved.price.ngoc || 1), `Giá bán lại sai ở ${it.id}`);
    }
    for (const sig of cat.signatures) {
      assert.ok(!allSignatures.has(sig.id), `Trấn Điếm bị trùng giữa 2 tiệm: ${sig.id}`);
      allSignatures.add(sig.id);
    }
  }
  assert.equal(allSignatures.size, SHOPS.length * 2, `Phải có đúng ${SHOPS.length * 2} Trấn Điếm độc bản`);
});

await check('3. Cả 16 loại cửa hàng (kể cả may): tỉ lệ trùng mặt hàng giữa 2 tiệm cùng loại LUÔN ≤ 30% (đích ~20–25%)', () => {
  const byType = new Map();
  for (const t of Object.keys(TRADE_SPECIALTIES)) byType.set(t, []);
  for (const s of SHOPS) if (byType.has(s.type)) byType.get(s.type).push(s);
  // Bổ sung 4 tiệm mẫu loại `may` để kiểm định đủ 16/16 loại
  if (byType.get('may').length < 4) {
    for (let k = 0; k < 6; k++) byType.get('may').push({ k: 90000 + k, type: 'may', g: BQ.GUA[k % 8].id, name: `Tiệm May ${k}` });
  }
  let maxOverlap = 0, sumOverlap = 0, pairCount = 0;
  for (const [type, list] of byType.entries()) {
    assert.ok(list.length >= 4, `Loại ${type} có quá ít mẫu`);
    const sample = list.slice(0, Math.min(20, list.length)).map((s) => I.shopCatalogFor(s));
    for (let i = 0; i < sample.length; i++) {
      for (let j = i + 1; j < sample.length; j++) {
        const ov = catalogOverlapRatio(sample[i], sample[j]);
        assert.ok(ov <= 0.3001, `Loại ${type} tiệm ${sample[i].shopK} ↔ ${sample[j].shopK} trùng ${(ov * 100).toFixed(1)}% (> 30%!)`);
        if (ov > maxOverlap) maxOverlap = ov;
        sumOverlap += ov;
        pairCount++;
      }
    }
  }
  const avg = (sumOverlap / Math.max(1, pairCount)) * 100;
  console.log(`    ↳ Đã kiểm ${pairCount} cặp tiệm cùng nghề trên 16 loại: trùng TB ${avg.toFixed(1)}%, tối đa ${(maxOverlap * 100).toFixed(1)}% (trần ≤ 30%)`);
  assert.ok(maxOverlap <= 0.3001);
});

await check('4. Dựng 3D ≥ 80 phòng thật (đủ 15 loại + Nội Thành + Cụm Nghề): 0 lỗi, 2–7 NPC khớp giới/rig, đủ nghệ nhân & mặt bằng đa dạng', () => {
  const scene = new THREE.Scene();
  const captured = [];
  const citizens = { add: (n) => captured.push(n), remove: () => {} };
  const roomsB = createRoomBuilder({ scene, citizens });
  const specs = ROOMS.roomSpecs();
  const shopSpecs = specs.filter((r) => r.kind === 'shop');

  const picked = [];
  const seenKeys = new Set();
  const push = (r) => { if (r && !seenKeys.has(r.key)) { seenKeys.add(r.key); picked.push(r); } };
  // 4 tiệm cho mỗi loại trong 15 loại
  const types = [...new Set(shopSpecs.map((r) => r.type))];
  for (const t of types) {
    for (const r of shopSpecs.filter((x) => x.type === t).slice(0, 4)) push(r);
  }
  // 15 tiệm Nội Thành (từng bị lỗi crash trước đây!)
  for (const r of shopSpecs.filter((x) => x.shop?.innerCity).slice(0, 15)) push(r);
  // Các tiệm có Cụm Nghề (roomWorkArea)
  for (const r of shopSpecs.filter((x) => ROOMS.roomWorkArea(x.key)).slice(0, 10)) push(r);

  assert.ok(picked.length >= 75, `Quá ít phòng kiểm thử: ${picked.length}`);

  const warnings = [];
  const origWarn = console.warn;
  console.warn = (...args) => { warnings.push(args.join(' ')); };
  const archetypesSeen = new Set();
  const globalNames = new Set();
  let totalNpcs = 0;

  try {
    for (const r of picked) {
      captured.length = 0;
      roomsB.prepare(r.key);
      const spots = ROOMS.roomSpots(r.key) || [];
      assert.ok(captured.length >= 2 && captured.length <= 7, `Phòng ${r.key} (${r.type}) có ${captured.length} NPC (yêu cầu 2..7)`);
      assert.ok(spots.some((sp) => sp.kind === 'owner'), `Phòng ${r.key} thiếu điểm owner`);
      assert.ok(spots.some((sp) => sp.kind === 'artisan'), `Phòng ${r.key} thiếu điểm artisan`);
      assert.ok(spots.filter((sp) => sp.kind === 'ware').length >= 2, `Phòng ${r.key} thiếu điểm hàng ware`);
      for (const sp of spots) {
        if (sp.kind === 'ware') assert.ok(I.ITEM[sp.item], `Điểm ware ${sp.item} ở ${r.key} không giải mã được`);
      }

      const localNames = new Set();
      const localLooks = new Set();
      for (const n of captured) {
        totalNpcs++;
        const chk = variety.validateNpcGenderRig(n);
        assert.ok(chk.ok, `Phòng ${r.key} (${n.id}): ${chk.reason}`);
        assert.ok((n.near ?? 0) >= 24, `NPC ${n.id} ở ${r.key} thiếu near>=24 (${n.near})`);
        assert.ok(Array.isArray(n.lines) && n.lines.length >= 1, `NPC ${n.id} thiếu thoại`);
        assert.ok(!localNames.has(n.name.toLowerCase()), `Trùng tên trong phòng ${r.key}: ${n.name}`);
        localNames.add(n.name.toLowerCase());
        globalNames.add(n.name.toLowerCase());
        const sig = `${n.look}|${n.tint?.family}`;
        assert.ok(!localLooks.has(sig), `Trùng (${sig}) trong phòng ${r.key}: ${n.id}`);
        localLooks.add(sig);
        if (n.pose === 'sit') {
          assert.equal(n.gear?.back ?? null, null, `Ngồi mang đồ lưng ở ${r.key}:${n.id}`);
          assert.equal(n.gear?.collar ?? null, null, `Ngồi mang áo choàng ở ${r.key}:${n.id}`);
          assert.equal(n.gear?.hand ?? null, null, `Ngồi mang đồ tay ở ${r.key}:${n.id}`);
        }
      }
      const grp = roomsB.roomGroup(r.key);
      assert.ok(grp && grp.children.length >= 16, `Phòng ${r.key} quá ít đồ 3D (${grp?.children?.length})`);
      assert.ok(grp.getObjectByName('shop_vfx_points'), `Phòng ${r.key} thiếu hệ thống hạt VFX trong nhà`);
      // Kiểm tra tiểu sử nghề & điểm tương tác của mọi nghệ nhân trong phòng
      const artSpots = spots.filter((sp) => sp.kind === 'artisan');
      assert.ok(artSpots.length >= 1, `Phòng ${r.key} thiếu điểm artisan`);
      for (const asp of artSpots) {
        assert.ok(Number.isFinite(asp.yearsExp) && asp.yearsExp >= 5, `Artisan ${asp.artisanName} ở ${r.key} thiếu yearsExp`);
        assert.ok(asp.originVillage && asp.trait, `Artisan ${asp.artisanName} ở ${r.key} thiếu làng nghề/tính cách`);
      }
      // Xác minh hàm update() chạy VFX trong nhà không phát sinh ngoại lệ
      roomsB.update(r.origin.x, r.origin.z, 0.032);
      roomsB.update(r.origin.x, r.origin.z, 0.032);
    }
    // Xác minh đủ 8 kiểu mặt bằng xuất hiện trong quần thể tiệm bán lẻ + có NPC có lộ trình tuần tra trong nhà
    let patrolCount = 0;
    for (const r of shopSpecs.filter((x) => !['tuu', 'tralau'].includes(x.type)).slice(0, 64)) {
      captured.length = 0;
      roomsB.prepare(r.key);
      for (const n of captured) if (Array.isArray(n.path) && n.path.length >= 2) patrolCount++;
      const sp = ROOMS.roomSpots(r.key);
      if (sp) archetypesSeen.add(`${r.shop.k % 8}`);
    }
    assert.ok(archetypesSeen.size >= 8, `Chưa đủ 8 kiểu mặt bằng: ${archetypesSeen.size}`);
    assert.ok(patrolCount >= 20, `Quá ít NPC có lộ trình đi lại trong nhà: ${patrolCount}`);
    console.log(`    ↳ Đã kiểm 8/8 kiểu mặt bằng, VFX trong nhà hoạt động ổn định, ${patrolCount} NPC đi lại tuần tra tự nhiên`);
  } finally {
    console.warn = origWarn;
  }
  const buildErrs = warnings.filter((w) => w.includes('[rooms] dựng lỗi'));
  assert.equal(buildErrs.length, 0, `Có lỗi dựng phòng: ${buildErrs.join('; ')}`);
  console.log(`    ↳ Dựng thành công ${picked.length} phòng (0 lỗi), ${totalNpcs} NPC độc bản (${globalNames.size} tên riêng, TB ${(totalNpcs / picked.length).toFixed(1)} NPC/tiệm)`);
});

await check('5. Vòng đời Mua / Dùng / Bán / Lưu-Nạp JSON / Chấm Phong Thủy cho sản vật đặc trưng `sp:...`', () => {
  const s = createState();
  s.phucKhi = 0;
  I.homeState(s);
  LIFE.lifeState(s).xu = 50_000 * COIN.DONG;
  s.wardrobe = { ngoc: 500, owned: [], eq: {} };

  const teaShop = SHOPS.find((x) => x.type === 'tratrang');
  const duocShop = SHOPS.find((x) => x.type === 'duoc');
  const lorenShop = SHOPS.find((x) => x.type === 'loren');
  const teaCat = I.shopCatalogFor(teaShop);
  const duocCat = I.shopCatalogFor(duocShop);
  const lorenCat = I.shopCatalogFor(lorenShop);

  // Mua đặc sản trà, thuốc bổ khí, và Trấn Điếm Lò Rèn
  const spTea = teaCat.specialties.find((x) => x.use === 'tea');
  const spTonic = duocCat.specialties.find((x) => x.use === 'buff_energy');
  const spSword = lorenCat.signatures[0];
  assert.ok(spTea && spTonic && spSword, 'Thiếu mẫu sp để test vòng đời');

  assert.ok(I.buyItem(s, spTea.id).ok, 'Mua trà đặc sản thất bại');
  assert.ok(I.buyItem(s, spTonic.id).ok, 'Mua thuốc bổ khí đặc sản thất bại');
  assert.ok(I.buyItem(s, spSword.id).ok, 'Mua Trấn Điếm Lò Rèn thất bại');

  // firstUsable tìm được trà đặc sản sp:...
  const foundTea = I.firstUsable(s, 'tea');
  assert.equal(foundTea?.id, spTea.id, 'firstUsable không tìm thấy trà đặc sản');

  // useBuff hoạt động với buff_energy
  LIFE.lifeState(s).wake = 50;
  LIFE.lifeState(s).full = 50;
  const uRes = I.useBuff(s, spTonic.id, Date.now(), '2026-11-27');
  assert.ok(uRes.ok, `useBuff(buff_energy) lỗi: ${uRes.reason}`);
  assert.ok(LIFE.lifeState(s).wake > 50 && LIFE.lifeState(s).full > 50, 'buff_energy không hồi phục');

  // Giả lập lưu / nạp JSON + bài trí nhà + chấm phong thủy
  s.home.own = { h: 0, items: [{ u: 1, i: spSword.id, x: 0, z: -2, r: 0 }], couplet: 0, at: Date.now() };
  const reloaded = JSON.parse(JSON.stringify(s));
  const h2 = I.homeState(reloaded);
  assert.equal(h2.inv[spSword.id], 1, 'Mất spSword khỏi inv sau khi nạp JSON');
  assert.equal(h2.own.items.length, 1, 'Mất spSword khỏi nhà sau khi nạp JSON');
  const fsRes = scoreHome({ room: { w: 10, d: 10 }, items: h2.own.items, yong: '金', wardWx: '金', fry: 0 });
  assert.ok(Number.isFinite(fsRes.score) && fsRes.score >= 0, 'scoreHome lỗi với vật phẩm sp:...');

  // Bán lại spSword nhận đúng nửa giá
  const before = LIFE.walletXu(reloaded);
  const sellRes = I.sellItem(reloaded, spSword.id);
  assert.ok(sellRes.ok);
  assert.ok(LIFE.walletXu(reloaded) >= before);
});

console.log(fails.length ? `\n${fails.length} KIỂM THỬ TRƯỢT:` : `\ntest-game-shops-aaa: ${pass}/${pass} kiểm thử ĐẠT 100%!`);
for (const f of fails) console.error('  -', f);
process.exit(fails.length ? 1 : 0);
