// ============================================================================
//  ĐIỂM MÓC của «Đạo Diễn Va Chạm» (src/game/impact/*) vào file đang bị phiên khác giữ (WORK_RULES §2/§3 —
//  fx-juice.js, main.js, render3d.js, audio.js). File này KHÔNG tự sửa file đó. Nó chỉ biết 3 việc:
//    node scripts/impact-hooks.mjs --check                          mỗi móc còn dòng gốc / đã áp sẵn
//    node scripts/impact-hooks.mjs --print                          in thay thế của từng móc
//    node scripts/impact-hooks.mjs --apply --i-hold-the-row         áp thật (chỉ ai đang giữ các dòng §1 mới được)
//  và xuất plugin Vite cho server KIỂM RIÊNG (scripts/impact-vite.config.mjs): phục bản đã móc trong BỘ NHỚ,
//  không ghi đĩa — nghiệm thu ảnh trước khi áp. Mỗi móc tìm NGUYÊN VĂN đúng MỘT dòng đang có; không thấy → báo, không đoán.
//    IMPACT_HOOKS=all (mặc định) · core (chỉ 8 móc bắt buộc) · danh sách id phẩy · none
//  Thiết kế: output/flora-char-2026-11-25/design/impact/impact-design.md §9.
//  Tắt cả hệ khi đã áp: mở game.html?impact=off (mọi hàm impact* trả về ngay, hiệu ứng cũ chạy lại).
// ============================================================================
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const IMP = "from './impact/impact.js'; // [impact] Đạo Diễn Va Chạm — src/game/impact/* (tắt: ?impact=off)";

export const HOOKS = [
  // ---- fx-juice.js (bắt buộc) -------------------------------------------------------------------------
  { id: 'F1', file: 'src/game/fx-juice.js', title: 'import Đạo Diễn + xuất lại impactPose cho render3d', required: true,
    find: "import * as AU from './audio.js';",
    replace: "import * as AU from './audio.js';\nimport { createImpact, impactLand, impactCamFx, impactSquash, impactPose, impactLantern, impactUpdate, impactDispose } " + IMP + "\nexport { impactPose }; // [impact] render3d.js gọi FXJ.impactPose()" },
  { id: 'F2', file: 'src/game/fx-juice.js', title: 'land(): Đạo Diễn nhận cú đáp trước (chất nền × cấp; nước không bụi đất)', required: true,
    find: "export function land(x, y, z, vy, { heavy = false } = {}) {",
    replace: "export function land(x, y, z, vy, { heavy = false } = {}) {\n  if (impactLand(x, y, z, vy, heavy)) return; // [impact] đã nhận → bỏ bụi đất + thump cũ (tắt ?impact=off → chạy bản cũ)" },
  { id: 'F3', file: 'src/game/fx-juice.js', title: 'applyCamFx(): lò xo tắt dần có hướng thay rung trắng', required: true,
    find: "export function applyCamFx(camera, dt) {",
    replace: "export function applyCamFx(camera, dt) {\n  if (impactCamFx(camera, dt)) return; // [impact] lò xo k=900 ζ=0,6 theo hướng va chạm + FOV theo cấp" },
  { id: 'F4', file: 'src/game/fx-juice.js', title: 'sitDip(): nhân nén / duỗi người theo cú đáp', required: true,
    find: "export function sitDip() { return 0.82 + 0.18 * SPRING.s; }",
    replace: "export function sitDip() { return impactSquash() * (0.82 + 0.18 * SPRING.s); } // [impact] nén trục Y khi đáp, duỗi khi bật nhảy" },
  { id: 'F5', file: 'src/game/fx-juice.js', title: 'createJuice(): tạo pool decal + mảnh vỡ + hạt', required: true,
    find: "  const r = rng(2026);",
    replace: "  const r = rng(2026);\n  createImpact(scene, { quality, camera, ripple }); // [impact] pool decal / mảnh vỡ / hạt (tự tắt ?impact=off)" },
  { id: 'F6', file: 'src/game/fx-juice.js', title: 'update(): Đạo Diễn chạy mỗi khung (hết hạn, dấu chân, gió rít)', required: true,
    find: "      const { px, py, pz, heading, walking, sitting, night, wade } = ctx;",
    replace: "      const { px, py, pz, heading, walking, sitting, night, wade } = ctx;\n      impactUpdate(dt, t, ctx); // [impact] mỗi khung" },
  { id: 'F7', file: 'src/game/fx-juice.js', title: 'dispose(): nhả decal / mảnh vỡ / hạt', required: true,
    find: "      scene.remove(dust, leaves);",
    replace: "      scene.remove(dust, leaves);\n      impactDispose(); // [impact] nhả geometry / material / texture của Đạo Diễn" },
  { id: 'F8', file: 'src/game/fx-juice.js', title: 'tuỳ chọn — đèn lồng giật mạnh khi có cú sập / đâm trong 4 m', required: false,
    find: "        if ((px - wx) ** 2 + (pz - wz) ** 2 < 1.5 * 1.5) L.amp = 1;",
    replace: "        if ((px - wx) ** 2 + (pz - wz) ** 2 < 1.5 * 1.5) L.amp = 1;\n        if (impactLantern(wx, wz)) L.amp = 1.7; // [impact] xung có hướng khi va chạm gần đèn" },
  // ---- main.js (bắt buộc) -----------------------------------------------------------------------------
  { id: 'M1', file: 'src/game/main.js', title: 'import quan sát viên', required: true,
    find: "import * as FXJ from './fx-juice.js'; // (sinh vật & juice) hook động tác: đáp đất, đệm bồ đoàn lún",
    replace: "import * as FXJ from './fx-juice.js'; // (sinh vật & juice) hook động tác: đáp đất, đệm bồ đoàn lún\nimport { impactObserve } " + IMP },
  { id: 'M2', file: 'src/game/main.js', title: 'freeStep(): rung máy theo cấp (T0 không rung) + quan sát viên mỗi bước vật lý', required: true,
    find: "    if (preAir && !P.air && preVy < -4) { FXJ.land(P.x, P.y3, P.z, preVy, { heavy: false }); buzz('medium'); } // bụi vòng nở + rung camera + thump",
    replace: "    if (preAir && !P.air && preVy < -4) FXJ.land(P.x, P.y3, P.z, preVy, { heavy: false }); // [impact] bụi / rung camera / thump / rung máy theo chất nền × cấp (T0 không rung máy)\n    impactObserve(P, { dx: dxW, dz: dzW, mag, preAir, preVy }, dt); // [impact] quan sát viên: trượt dốc · đâm · trần · vào nước · bật nhảy · rơi" },
  { id: 'M3', file: 'src/game/main.js', title: 'tuỳ chọn — bỏ «hạ từ bay» nổ giữa không trung (P2)', required: false,
    find: "      if (fsPrev === 5 && flight.s === 0) { FXJ.land(w0.x, player.phys?.y3 ?? 0, w0.z, -9, { heavy: true }); buzz('heavy'); } }",
    replace: "      if (fsPrev === 5 && flight.s === 0) FXJ.land(w0.x, player.phys?.y3 ?? 0, w0.z, -9, { heavy: true }); } // [impact] FXJ.land chỉ nhận khi thật sự đứng đất; cú chạm đất thật do quan sát viên phát" },
  // ---- render3d.js (tuỳ chọn) -------------------------------------------------------------------------
  { id: 'R1', file: 'src/game/render3d.js', title: 'tuỳ chọn — thế gập gối / chống tay / ô đầu / thế rơi (chưa có móc: chỉ nén trục Y)', required: false,
    find: "      } else if (p.boat && myBoat?.userData.type === 'do') hero.seat('tea', t);",
    replace: "      } else if (FXJ.impactPose()) hero.pose(FXJ.impactPose(), t); // [impact] Đạo Diễn Va Chạm: thế đáp đất / đâm / đụng trần / rơi\n      else if (p.boat && myBoat?.userData.type === 'do') hero.seat('tea', t);" },
  // ---- audio.js (tuỳ chọn): GHI CUỐI FILE — chưa áp thì va chạm im lặng (không tự tạo AudioContext) --------
  { id: 'A1', file: 'src/game/audio.js', title: 'tuỳ chọn — mượn AudioContext + cờ âm thanh (chưa áp: va chạm không kêu)', required: false, append: true,
    replace: "// [impact] Đạo Diễn Va Chạm mượn AudioContext + cờ «âm thanh bật» của game — không tạo AudioContext riêng\nexport const impactAudio = { ctx: () => (enabled ? ctx() : null) };" },
];

/** Áp các móc được chọn vào mã nguồn. Trả mã mới + trạng thái từng móc (có sẵn / áp / không tìm thấy). */
export function applyHooks(source, ids = null, file = null) {
  let out = source;
  const state = {};
  const nl = source.includes('\r\n') ? '\r\n' : '\n';      // file CRLF → dòng thêm vào cũng CRLF
  for (const h of HOOKS) {
    if (ids && !ids.includes(h.id)) continue;
    if (file && h.file !== file) continue;
    const put = h.replace.replace(/\n/g, nl);
    if (source.includes(put)) { state[h.id] = 'có sẵn'; continue; }     // dòng mới đã nằm trong file
    if (h.append) { out = out.replace(/\s*$/, '') + nl + put + nl; state[h.id] = 'áp'; continue; }
    const n = source.split(h.find).length - 1;
    if (n !== 1) { state[h.id] = n === 0 ? 'KHÔNG THẤY DÒNG GỐC' : `DÒNG GỐC LẶP ${n} LẦN`; continue; }
    out = out.replace(h.find, () => put);                              // () => không hiểu $… trong chuỗi thay
    state[h.id] = 'áp';
  }
  return { source: out, state };
}

export const CORE = 'F1,F2,F3,F4,F5,F6,F7,M1,M2';
export function hookIdsFromEnv(env = process.env) {
  const v = (env.IMPACT_HOOKS || 'all').trim().toLowerCase();
  if (v === 'none') return [];
  if (v === '' || v === 'all') return HOOKS.map((h) => h.id);
  if (v === 'core') return CORE.split(',');
  return v.split(',').map((s) => s.trim().toUpperCase()).filter((id) => HOOKS.some((h) => h.id === id));
}

/** Plugin Vite: phục file đã móc trong bộ nhớ (server kiểm riêng). Không ghi file nào. */
export function vitePlugin(ids = hookIdsFromEnv()) {
  const want = new Map();
  for (const h of HOOKS) if (ids.includes(h.id)) want.set(h.file, [...(want.get(h.file) || []), h.id]);
  const norm = (p) => p.split('?')[0].replace(/\\/g, '/').toLowerCase();
  return {
    name: 'impact-hooks', enforce: 'pre',
    load(id) {
      const p = norm(id), hit = [...want.keys()].find((f) => p.endsWith('/' + f) || p === norm(join(ROOT, f)));
      if (!hit) return null;
      const src = readFileSync(join(ROOT, hit), 'utf8'), r = applyHooks(src, want.get(hit), hit);
      const bad = Object.entries(r.state).filter(([, s]) => s !== 'có sẵn' && s !== 'áp').map(([k, s]) => `${k}: ${s}`);
      if (bad.length) console.warn(`[impact-hooks] ${hit} — ${bad.join(' · ')} — phục nguyên bản`);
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
      if (process.argv.includes('--print') && s !== 'có sẵn') console.log(`   - ${h.find || '(ghi cuối file)'}\n   + ${h.replace.replace(/\n/g, '\n   + ')}`);
    }
    console.log(missing ? `${missing} móc chưa áp` : 'đủ móc');
    if (process.argv.includes('--check')) process.exit(missing ? 1 : 0);
  }
}
