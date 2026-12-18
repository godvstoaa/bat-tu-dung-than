// ============================================================================
//  ĐIỂM MÓC của «outfit-fix vòng 2» (26/11/2026) vào file KHÔNG được sửa trực tiếp trong đợt này (WORK_RULES §2/§3 —
//  render3d.js, effects.js). File này KHÔNG tự sửa file đó. Nó chỉ biết:
//    node scripts/outfit-hooks.mjs --check                            mỗi móc còn dòng gốc / đã áp sẵn
//    node scripts/outfit-hooks.mjs --print                            in thay thế của từng móc
//    node scripts/outfit-hooks.mjs --apply --i-hold-the-row           áp thật (chỉ ai đang giữ dòng §1 mới được)
//  và xuất plugin Vite cho server KIỂM RIÊNG: phục bản đã móc trong BỘ NHỚ, không ghi đĩa — nghiệm thu ảnh trước khi áp.
//  Mỗi móc tìm NGUYÊN VĂN đúng MỘT đoạn đang có đúng MỘT lần; không thấy / lặp → báo, không đoán.
//  Mọi hàm mới nằm trong src/game/accessories.js (createTrailFx · createBoltFx) — file được phép sửa của đợt này.
//    OUTFIT_HOOKS=all (mặc định) · none · danh sách id phẩy (vd E1,E2,E3,E4)
// ============================================================================
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

const IMP = "import { buildMount, disposeObject, createTrailFx, createBoltFx } from './accessories.js'; // [outfit] vệt bước + tia sét (scripts/outfit-hooks.mjs)";

export const HOOKS = [
  // ---- effects.js — vệt bước: ghi điểm theo QUÃNG ĐƯỜNG + hòa dần đầu/cuối, thay cho 40 điểm ghi theo khung --------
  { id: 'E1', file: 'src/game/effects.js', title: 'import createTrailFx / createBoltFx từ accessories.js', required: true,
    find: "import { buildMount, disposeObject } from './accessories.js';",
    replace: IMP },
  { id: 'E2', file: 'src/game/effects.js', title: 'vệt = pool sprite theo quãng đường (thay THREE.Points 40 điểm ghi mỗi khung)', required: true,
    find: "const trail = new THREE.Points(tg, trailMat);",
    replace: "const trail = createTrailFx(skins.trail, TS ? TS.color : '#' + color.getHexString()); // [outfit] mỗi món một kiểu vệt (theo id món), điểm phát theo MÉT đi được, mờ dần đầu/cuối" },
  { id: 'E3', file: 'src/game/effects.js', title: 'update(): vệt mới tự cập nhật; vệt cũ giữ trong nhánh else', required: true,
    find: "trail.visible = on.has('trail') && (moving || flying);",
    replace: "trail.visible = on.has('trail') && (moving || flying);\n      if (trail.userData.outfitTrail) trail.userData.outfitTrail(dt, t, world, trail.visible, flying); else { // [outfit]" },
  { id: 'E4', file: 'src/game/effects.js', title: 'đóng nhánh else của khối cập nhật vệt cũ', required: true,
    find: "tg.attributes.position.needsUpdate = true;",
    replace: "tg.attributes.position.needsUpdate = true;\n      } // [outfit] hết nhánh else" },
  // ---- effects.js — lôi quang: tia sét DÀY (dải billboard), nhấp nháy riêng từng tia ~18 Hz, thay GL line 1 px --------
  { id: 'E5', file: 'src/game/effects.js', title: 'tia sét = createBoltFx (thay LineSegments 1 px)', required: true,
    find: "bolts = add(new THREE.LineSegments(bg, bm));",
    replace: "bolts = add(createBoltFx('#d9c4ff')); // [outfit] 3 tia sét dải dày ~3 cm, mỗi tia tự chớp" },
  { id: 'E6', file: 'src/game/effects.js', title: 'bolt mới luôn được phép hiện (từng tia tự chớp)', required: true,
    find: "bolts.visible = motes.visible && Math.sin(t * 7.3) > 0.2;",
    replace: "bolts.visible = motes.visible && (bolts.userData.outfitBolt ? true : Math.sin(t * 7.3) > 0.2); // [outfit]" },
  { id: 'E7', file: 'src/game/effects.js', title: 'bolt mới tự cập nhật; bolt cũ giữ trong nhánh else', required: true,
    find: "const a = bolts.geometry.attributes.position.array; let k = 0;",
    replace: "if (bolts.userData.outfitBolt) bolts.userData.outfitBolt(t, motes.visible); else { // [outfit]\n          const a = bolts.geometry.attributes.position.array; let k = 0;" },
  { id: 'E8', file: 'src/game/effects.js', title: 'đóng nhánh else của khối bolt cũ', required: true,
    find: "bolts.geometry.attributes.position.needsUpdate = true;",
    replace: "bolts.geometry.attributes.position.needsUpdate = true;\n          } // [outfit] hết nhánh else" },
  // ---- render3d.js (tuỳ chọn) --------------------------------------------------------------------------
  { id: 'R1', file: 'src/game/render3d.js', title: 'tuỳ chọn — đang bay mà có đồ cầm tay: vẫn giữ tư thế tay phải cầm đồ (trước: bỏ «hold» khi bay → món chìm sau lưng / trong tay áo, nhìn như tay trống)', required: false,
    find: "if (!p.sitting && cos.hand && avState.walk < 0.3 && !p.flying) hero.hold(t);",
    replace: "if (!p.sitting && cos.hand && avState.walk < 0.3 && (!p.flying || !!cos.hand)) hero.hold(t); // [outfit] bay có cầm đồ: vẫn đưa tay phải cầm" },
];

/** Áp các móc được chọn vào mã nguồn. Trả mã mới + trạng thái từng móc (có sẵn / áp / không thấy / lặp). */
export function applyHooks(source, ids = null, file = null) {
  let out = source;
  const state = {};
  const nl = source.includes('\r\n') ? '\r\n' : '\n';
  for (const h of HOOKS) {
    if (ids && !ids.includes(h.id)) continue;
    if (file && h.file !== file) continue;
    const put = h.replace.replace(/\n/g, nl);
    if (source.includes(put)) { state[h.id] = 'có sẵn'; continue; }
    const n = source.split(h.find).length - 1;
    if (n !== 1) { state[h.id] = n === 0 ? 'KHÔNG THẤY DÒNG GỐC' : `DÒNG GỐC LẶP ${n} LẦN`; continue; }
    out = out.replace(h.find, () => put);
    state[h.id] = 'áp';
  }
  return { source: out, state };
}

export function hookIdsFromEnv(env = process.env) {
  const v = (env.OUTFIT_HOOKS || 'all').trim().toLowerCase();
  if (v === 'none') return [];
  if (v === '' || v === 'all') return HOOKS.map((h) => h.id);
  return v.split(',').map((s) => s.trim().toUpperCase()).filter((id) => HOOKS.some((h) => h.id === id));
}

/** Plugin Vite: phục file đã móc trong BỘ NHỚ (server kiểm riêng). Không ghi file nào. */
export function vitePlugin(ids = hookIdsFromEnv()) {
  const want = new Map();
  for (const h of HOOKS) if (ids.includes(h.id)) want.set(h.file, [...(want.get(h.file) || []), h.id]);
  const norm = (p) => p.split('?')[0].replace(/\\/g, '/').toLowerCase();
  return {
    name: 'outfit-hooks', enforce: 'pre',
    load(id) {
      const p = norm(id), hit = [...want.keys()].find((f) => p.endsWith('/' + f) || p === norm(join(ROOT, f)));
      if (!hit) return null;
      const src = readFileSync(join(ROOT, hit), 'utf8'), r = applyHooks(src, want.get(hit), hit);
      const bad = Object.entries(r.state).filter(([, s]) => s !== 'có sẵn' && s !== 'áp').map(([k, s]) => `${k}: ${s}`);
      if (bad.length) console.warn(`[outfit-hooks] ${hit} — ${bad.join(' · ')} — phục nguyên bản`);
      return r.source;
    },
  };
}

function norm0(p) { return p.replace(/\\/g, '/').toLowerCase(); }
if (process.argv[1] && norm0(process.argv[1]) === norm0(fileURLToPath(import.meta.url))) {
  const ids = hookIdsFromEnv();
  if (process.argv.includes('--apply')) {
    if (!process.argv.includes('--i-hold-the-row')) { console.error('Từ chối: chỉ ai đang giữ dòng file ở WORK_RULES §1 mới được --apply (thêm cờ --i-hold-the-row).'); process.exit(2); }
    for (const f of new Set(HOOKS.filter((h) => ids.includes(h.id)).map((h) => h.file))) {
      const p = join(ROOT, f), r = applyHooks(readFileSync(p, 'utf8'), ids, f);
      if (Object.values(r.state).some((s) => s === 'áp')) writeFileSync(p, r.source);
      console.log(f, JSON.stringify(r.state));
    }
  } else {
    let missing = 0;
    for (const h of HOOKS) {
      if (!ids.includes(h.id)) continue;
      const r = applyHooks(readFileSync(join(ROOT, h.file), 'utf8'), [h.id], h.file), s = r.state[h.id];
      console.log(`${h.id} ${h.required ? 'bắt buộc' : 'tuỳ chọn'} · ${h.file} · ${h.title} → ${s}`);
      if (s !== 'có sẵn') missing++;
      if (process.argv.includes('--print') && s !== 'có sẵn') console.log(`   - ${h.find}\n   + ${h.replace.replace(/\n/g, '\n   + ')}`);
    }
    console.log(missing ? `${missing} móc chưa áp` : 'đã móc');
    if (process.argv.includes('--check')) process.exit(missing ? 1 : 0);
  }
}
