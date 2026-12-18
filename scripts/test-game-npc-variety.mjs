// ============================================================================
//  TEST TOÀN DIỆN HỆ THỐNG ĐA DẠNG HOÁ NPC (NPC Độc Bản AAA)
//  Kiểm: npc-gear-aaa.glb, 64 bảng màu, 0 trùng tên / 0 lệch giới tính-rig,
//  0 trùng chữ ký thị giác, 0 nhân bản không gian < 35 m, phòng nội thất (ngồi
//  không xuyên ghế), 25 phủ, Saga, 30 ngày khách án & 3 ngôn ngữ vi/en/zh.
//  Chạy: node scripts/test-game-npc-variety.mjs
// ============================================================================
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { registerHooks } from 'node:module';
import * as THREE from 'three';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';

// Shims nhẹ cho môi trường Node khi nạp room builder & i18n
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
  addEventListener() {},
  removeEventListener() {},
  querySelectorAll: () => [],
  getElementById: () => null,
};

const variety = await import('../src/game/npc-variety.js');
const { citizenList } = await import('../src/game/batquai.js');
const { makeWalkers } = await import('../src/game/cityblocks.js');
const { walkers4 } = await import('../src/game/city4.js');
const { estates, mansionNpcs } = await import('../src/game/mansions.js');
const { cityShops } = await import('../src/game/shops.js');
const { makeNpc } = await import('../src/game/npc.js');
const { SAGA_WORLD_NPCS } = await import('../src/game/saga-world.js');
const ROOMS = await import('../src/game/rooms.js');
const { createRoomBuilder } = await import('../src/game/interior-build.js');
const { setLang, tx } = await import('../src/game/i18n.js');

const EXPECTED_GEARS = [
  'npc_hat_conical', 'npc_hat_veiled', 'npc_hat_scholar', 'npc_hat_merchant', 'npc_hat_waiter',
  'npc_hat_guard', 'npc_hat_daoist', 'npc_hat_official', 'npc_hair_jadebun', 'npc_hair_ribbon',
  'npc_beard_long', 'npc_beard_goatee', 'npc_shawl_collar', 'npc_cloak_straw',
  'npc_back_basket', 'npc_back_scrolls', 'npc_back_sword', 'npc_back_gourd', 'npc_back_umbrella',
  'npc_hand_fan', 'npc_hand_whisk', 'npc_hand_lantern', 'npc_hand_abacus', 'npc_hand_spear',
];

let pass = 0;
const fails = [];
async function check(name, fn) {
  try {
    await fn();
    pass++;
    console.log('  ✓', name);
  } catch (e) {
    fails.push(`${name}: ${e.message}`);
    console.error('  ✗', name, '→', e.message);
  }
}

await check('GLB phụ kiện npc-gear-aaa.glb + .k2.glb đạt chuẩn ngân sách (24 món, <= 18k tris, <= 0.50 MB)', async () => {
  const glbPath = path.resolve('public/models/npc-gear-aaa.glb');
  const k2Path = path.resolve('public/models/npc-gear-aaa.k2.glb');
  assert.ok(fs.existsSync(glbPath), 'Thiếu public/models/npc-gear-aaa.glb');
  assert.ok(fs.existsSync(k2Path), 'Thiếu public/models/npc-gear-aaa.k2.glb cho iOS');
  const bytes = fs.statSync(glbPath).size;
  assert.ok(bytes <= 500_000, `npc-gear-aaa.glb quá nặng: ${bytes} bytes`);
  await MeshoptDecoder.ready;
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
  const doc = await io.read(glbPath);
  const root = doc.getRoot();
  const meshNames = new Set(root.listNodes().filter((n) => n.getMesh()).map((n) => n.getName()));
  for (const g of EXPECTED_GEARS) assert.ok(meshNames.has(g), `Thiếu món phụ kiện ${g} trong GLB`);
  assert.ok(root.listMaterials().length <= 2, `Quá nhiều material: ${root.listMaterials().length}`);
  let tris = 0;
  for (const m of root.listMeshes()) for (const p of m.listPrimitives()) {
    const idx = p.getIndices();
    tris += idx ? idx.getCount() / 3 : p.getAttribute('POSITION').getCount() / 3;
  }
  assert.ok(tris <= 18000, `Tam giác quá cao: ${tris}`);
});

await check('64 bảng màu 8 họ hợp lệ (S <= 0.78, V 0.22..0.88) & không trùng ID', () => {
  assert.equal(variety.NPC_PALETTES.length, 64);
  const ids = new Set(variety.NPC_PALETTES.map((p) => p.id));
  assert.equal(ids.size, 64);
  for (const p of variety.NPC_PALETTES) {
    assert.ok(p.primary[1] <= 0.78 && p.primary[2] >= 0.22 && p.primary[2] <= 0.88, `Màu primary lỗi ở ${p.id}`);
    assert.ok(p.accent[1] <= 0.78 && p.accent[2] >= 0.22 && p.accent[2] <= 0.88, `Màu accent lỗi ở ${p.id}`);
  }
});

const cits = citizenList();
const outerOld = makeWalkers();
const outerV4 = walkers4();
const worldAll = [...cits, ...outerOld, ...outerV4];

await check(`Toàn bộ ${worldAll.length} NPC ngoài trời: 0 trùng tên, 0 lệch giới/rig, 0 trùng chữ ký thị giác`, () => {
  assert.ok(worldAll.length >= 450, `Số NPC quá ít: ${worldAll.length}`);
  const seenNames = new Map();
  const seenVis = new Map();
  for (const n of worldAll) {
    const nk = String(n.name || '').trim().toLowerCase();
    assert.ok(nk.length >= 3, `Tên rỗng ở ${n.id}`);
    assert.ok(!seenNames.has(nk), `Trùng tên "${n.name}": ${seenNames.get(nk)} ↔ ${n.id}`);
    seenNames.set(nk, n.id);

    const chk = variety.validateNpcGenderRig(n);
    assert.ok(chk.ok, `${n.id}: ${chk.reason}`);
    assert.ok(Array.isArray(n.lines) && n.lines.length >= 1, `Thiếu thoại ở ${n.id}`);

    const vs = variety.visualSignature(n);
    assert.ok(!seenVis.has(vs), `Trùng chữ ký thị giác ${vs}: ${seenVis.get(vs)} ↔ ${n.id}`);
    seenVis.set(vs, n.id);
  }
});

await check('Không có 2 NPC ngoài trời nào dùng cùng (rig + họ màu) trong bán kính 35 m', () => {
  const cell = 35;
  const grid = new Map();
  for (const n of worldAll) {
    const gx = Math.floor((n.x || 0) / cell), gz = Math.floor((n.z || 0) / cell);
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
      const list = grid.get(`${gx + dx},${gz + dz}`);
      if (!list) continue;
      for (const m of list) {
        if (Math.hypot((n.x || 0) - (m.x || 0), (n.z || 0) - (m.z || 0)) < 35) {
          assert.ok(
            !(n.look === m.look && n.tint?.family === m.tint?.family),
            `Nhân bản trong 35 m: ${n.id}(${n.name},${n.look},${n.tint?.family}) ↔ ${m.id}(${m.name})`,
          );
        }
      }
    }
    const k = `${gx},${gz}`;
    let list = grid.get(k);
    if (!list) grid.set(k, (list = []));
    list.push(n);
  }
});

await check('25 biệt phủ & tiên phủ (sale / own / visit): 0 trùng tên gia nhân, 0 lệch giới/rig', () => {
  const manors = estates().filter((u) => u.kind === 'phu');
  assert.equal(manors.length, 25);
  for (const mode of ['sale', 'own', 'visit']) {
    const names = new Set();
    for (const m of manors) {
      const staff = mansionNpcs(m, { mode, owner: 'Gia Chủ Minh' });
      const roomKeys = new Set();
      for (const s of staff) {
        const chk = variety.validateNpcGenderRig(s);
        assert.ok(chk.ok, `Phủ ${m.h} ${mode} ${s.id}: ${chk.reason}`);
        const nk = s.name.toLowerCase();
        assert.ok(!names.has(nk), `Trùng tên gia nhân "${s.name}" ở mode=${mode}`);
        names.add(nk);
        const rk = `${s.look}|${s.tint?.family}`;
        assert.ok(!roomKeys.has(rk), `Phủ ${m.h} có 2 gia nhân trùng (${rk})`);
        roomKeys.add(rk);
      }
    }
  }
});

await check('~8.560 cửa hàng (shops.js): 0 trùng tên chủ tiệm trên toàn thành', () => {
  const shops = cityShops();
  assert.ok(shops.length >= 8000);
  const used = new Set();
  for (const s of shops) {
    const k = s.owner.toLowerCase();
    assert.ok(!used.has(k), `Trùng tên chủ tiệm: ${s.owner} (${s.k})`);
    used.add(k);
  }
});

await check('40 phòng nội thất thật (tửu lâu, trà lâu, các loại tiệm, điện thờ): 0 lệch giới, 0 trùng trong phòng, khách ngồi không mang đồ lưng', () => {
  const scene = new THREE.Scene();
  const captured = [];
  const citizens = { add: (n) => captured.push(n), remove: () => {} };
  const roomsB = createRoomBuilder({ scene, citizens });
  const specs = ROOMS.roomSpecs();
  const sample = [
    ...specs.filter((r) => r.kind === 'shop' && r.type === 'tuu').slice(0, 12),
    ...specs.filter((r) => r.kind === 'shop' && r.type === 'tralau').slice(0, 12),
    ...specs.filter((r) => r.kind === 'shop' && ['moc', 'gom', 'may', 'den', 'loren', 'thuhoa', 'duoc', 'namon', 'tientrang', 'dichtram'].includes(r.type)).slice(0, 10),
    ...specs.filter((r) => r.kind === 'temple').slice(0, 6),
  ];
  assert.ok(sample.length >= 30);
  for (const r of sample) {
    captured.length = 0;
    roomsB.prepare(r.key);
    const localNames = new Set();
    const localLooks = new Set();
    for (const n of captured) {
      const chk = variety.validateNpcGenderRig(n);
      assert.ok(chk.ok, `Phòng ${r.key} (${n.id}): ${chk.reason}`);
      assert.ok(!localNames.has(n.name.toLowerCase()), `Trùng tên trong phòng ${r.key}: ${n.name}`);
      localNames.add(n.name.toLowerCase());
      const sig = `${n.look}|${n.tint?.family}`;
      assert.ok(!localLooks.has(sig), `Trùng (${sig}) trong phòng ${r.key}: ${n.id}`);
      localLooks.add(sig);
      if (n.pose === 'sit') {
        assert.equal(n.gear?.back ?? null, null, `Khách ngồi mang đồ sau lưng ở ${r.key}:${n.id}`);
        assert.equal(n.gear?.collar ?? null, null, `Khách ngồi mang áo choàng vai ở ${r.key}:${n.id}`);
        assert.equal(n.gear?.hand ?? null, null, `Khách ngồi mang đạo cụ tay ở ${r.key}:${n.id}`);
      }
    }
  }
});

await check('11 nhân vật cốt truyện Saga & 30 ngày × 3 khách Giải Án: khớp giới tính/tuổi/rig 100%', () => {
  const sagaLooks = new Set();
  for (const s of SAGA_WORLD_NPCS) {
    const chk = variety.validateNpcGenderRig(s);
    assert.ok(chk.ok, `Saga ${s.id}: ${chk.reason}`);
    const sig = `${s.look}|${variety.gearSignature(s.gear)}`;
    assert.ok(!sagaLooks.has(sig), `Saga trùng phụ kiện+rig ở ${s.id}: ${sig}`);
    sagaLooks.add(sig);
  }
  for (let d = 1; d <= 30; d++) {
    const daySeen = new Set();
    for (let slot = 0; slot < 3; slot++) {
      const client = makeNpc(`2026-11-${String(d).padStart(2, '0')}|${slot}|testplayer`);
      const app = variety.buildCaseClientAppearance(client, slot);
      const chk = variety.validateNpcGenderRig({ name: client.fullName, role: client.job, gender: client.gender, look: app.look });
      assert.ok(chk.ok, `Case ngày ${d} khe ${slot}: ${chk.reason}`);
      const sig = `${app.look}|${app.tint.paletteId}`;
      assert.ok(!daySeen.has(sig), `Ngày ${d} trùng ngoại hình khách: ${sig}`);
      daySeen.add(sig);
    }
  }
});

await check('Đa ngôn ngữ vi / en / zh cho toàn bộ thoại mới, vai mới & tên sinh ngẫu nhiên (0 rò chữ Việt)', async () => {
  const VN_DIACRITIC_RE = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđÀÁẠẢÃÂẦẤẬẨẪĂẰẮẶẲẴÈÉẸẺẼÊỀẾỆỂỄÌÍỊỈĨÒÓỌỎÕÔỒỐỘỔỖƠỜỚỢỞỠÙÚỤỦŨƯỪỨỰỬỮỲÝỴỶỸĐ]/;
  const CJK_RE = /[\u3400-\u9FFF]/;
  const sampleTexts = [
    ...Object.values(variety.ROLE_BARKS).flat(),
    ...cits.slice(0, 33).flatMap((n) => [n.name, n.role, ...n.lines]),
    ...outerOld.slice(0, 20).map((n) => n.name),
    ...outerV4.slice(0, 20).map((n) => n.name),
    'Phục vụ tửu lâu', 'Khách trà tửu', 'Thực khách',
  ];
  await setLang('en');
  for (const s of sampleTexts) {
    const out = tx(s);
    assert.ok(!VN_DIACRITIC_RE.test(out), `EN còn dấu Việt cho "${s}" -> "${out}"`);
    assert.ok(!CJK_RE.test(out), `EN có chữ Hán cho "${s}" -> "${out}"`);
  }
  await setLang('zh');
  for (const s of sampleTexts) {
    const out = tx(s);
    assert.ok(!VN_DIACRITIC_RE.test(out), `ZH còn dấu Việt cho "${s}" -> "${out}"`);
    assert.ok(!/[A-Za-z]/.test(out), `ZH còn chữ Latin cho "${s}" -> "${out}"`);
  }
  await setLang('vi');
});

console.log(fails.length ? `\n${fails.length} KIỂM THỬ TRƯỢT:` : `\ntest-game-npc-variety: ${pass} kiểm thử ĐẠT 100%!`);
process.exit(fails.length ? 1 : 0);
