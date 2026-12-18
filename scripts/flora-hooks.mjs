// ============================================================================
//  ĐIỂM MÓC của hệ cỏ mới vào file mà phiên khác đang giữ (WORK_RULES §2/§3 — world3d.js).
//  File này KHÔNG tự sửa file lõi. Nó chỉ biết 3 việc:
//    node scripts/flora-hooks.mjs --check                          mỗi móc đã nằm trong file chưa
//    node scripts/flora-hooks.mjs --print                          in thay thế của từng móc
//    node scripts/flora-hooks.mjs --apply --i-hold-the-row         áp thật (chỉ ai đang giữ dòng «Thế giới AAA» §1)
//  và xuất plugin Vite cho server KIỂM RIÊNG (scripts/flora-vite.config.mjs): phục bản đã móc trong Bộ NHỚ,
//  không ghi đĩa — để nghiệm thu ảnh trước / sau mà không đụng file của người khác.
//  Thiết kế: docs/designs/CO-THAT-VA-NHAN-VAT-BLENDER-2026-11-25.md §6.
// ============================================================================
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

/** Mỗi móc: tìm NGUYÊN VĂN một dòng đang có, thay bằng dòng mới. Không tìm thấy → báo, không đoán. */
export const HOOKS = [
  { id: 'A1', file: 'src/game/world3d.js', title: 'import createFlora', required: true,
    find: "import { tickWind, windifyForest, sweepCityWind, applyWindV2, windDepthMat } from './fx-foliage.js';",
    replace: "import { tickWind, windifyForest, sweepCityWind, applyWindV2, windDepthMat } from './fx-foliage.js';\nimport { createFlora } from './flora/flora.js'; // hệ cỏ Blender — docs/designs/CO-THAT-VA-NHAN-VAT-BLENDER-2026-11-25.md" },
  { id: 'A2', file: 'src/game/world3d.js', title: 'gọi createFlora thay createGrassFX (cùng chữ ký, cùng giá trị trả)', required: true,
    find: "const grass = createGrassFX(scene, { quality, sample: grassSample, version: solidCount });",
    replace: "const grass = createFlora(scene, { quality, sample: grassSample, version: solidCount });" },
  { id: 'B', file: 'src/game/world3d.js', title: 'cỏ xa: cùng tông với cỏ gần + biến thiên theo mảng (bỏ một màu phẳng sáng gấp đôi)', required: false,
    find: "alb = mix(alb, mix(vec3(0.227, 0.353, 0.118), vec3(0.416, 0.541, 0.180), gDry), gFar);",
    replace: "alb = mix(alb, mix(vec3(0.085, 0.135, 0.040), vec3(0.200, 0.235, 0.080), gDry) * (0.80 + 0.40 * macro2), gFar);" },
  { id: 'C', file: 'src/game/world3d.js', title: 'dốc đứng: cỏ + đất nhường cho đá triplanar mượt theo pháp tuyến đỉnh + pháp tuyến tam giác + nhiễu địa hình (không răng cưa 3,5 m)', required: false,
    find: "  w[3] = (wRoad + wWalk * 0.95) * 2.4;",
    replace: "  w[3] = (wRoad + wWalk * 0.95) * 2.4;\n  // DỐC ĐỨNG & VÁCH ĐÁ HỮU CƠ: pha pháp tuyến đỉnh mượt (65%) với pháp tuyến hình học từng tam giác (35%) + nhiễu địa hình\n  // macro/macro2 để xoá răng cưa tam giác 3,5 m trên sườn núi, đồng thời giữ 100% đá triplanar cho vách dựng đứng & viền chống nứt\n  // (abs(gGN.y) < 0,52 → wShear = 1,0). Không tốn thêm texture lookup; mọi hằng số GLSL đều là số thực. [flora C v2]\n  vec3 gGN = normalize(cross(dFdx(vWP), dFdy(vWP)));\n  float gNy = mix(abs(normalize(vWN).y), abs(gGN.y), 0.35) + (macro - 0.5) * 0.14 + (macro2 - 0.5) * 0.08;\n  float wSlope = max(1.0 - smoothstep(0.58, 0.84, gNy), 1.0 - smoothstep(0.32, 0.52, abs(gGN.y))) * (1.0 - wRoad) * (1.0 - wWalk);\n  w[2] += wSlope * (w[0] * 1.2 + w[1] * 0.6); w[0] *= 1.0 - wSlope; w[1] *= 1.0 - wSlope * 0.7;" },
];

/** Áp các móc được chọn vào mã nguồn. Trả về mã mới + trạng thái từng móc (có sẵn / áp / không tìm thấy). */
export function applyHooks(source, ids = null) {
  let out = source;
  const state = {};
  const nl = source.includes('\r\n') ? '\r\n' : '\n'; // file CRLF → dòng thêm vào cũng CRLF
  for (const h of HOOKS) {
    if (ids && !ids.includes(h.id)) continue;
    const put = h.replace.replace(/\n/g, nl);
    if (source.includes(put)) state[h.id] = 'có sẵn'; // dòng mới đã nằm trong file (kể cả khi dòng mới chứa luôn dòng gốc)
    else if (!source.includes(h.find)) state[h.id] = 'KHÔNG THẤY DÒNG GỐC';
    else { out = out.replace(h.find, put); state[h.id] = 'áp'; }
  }
  return { source: out, state };
}

export const hookIdsFromEnv = (env = process.env) => {
  const v = (env.FLORA_HOOKS || 'A1,A2').trim();
  return v.toLowerCase() === 'none' ? [] : v.split(',').map((s) => s.trim()).filter(Boolean);
};

/** Plugin Vite: phục file đã móc trong bộ nhớ (server kiểm riêng). Không ghi file nào. */
export function vitePlugin(ids = hookIdsFromEnv()) {
  const want = new Map();
  for (const h of HOOKS) if (ids.includes(h.id)) want.set(h.file, [...(want.get(h.file) || []), h.id]);
  const norm = (p) => p.split('?')[0].replace(/\\/g, '/').toLowerCase();
  return {
    name: 'flora-hooks', enforce: 'pre',
    load(id) {
      const p = norm(id), hit = [...want.keys()].find((f) => p.endsWith('/' + f) || p === norm(join(ROOT, f)));
      if (!hit) return null;
      const src = readFileSync(join(ROOT, hit), 'utf8'), r = applyHooks(src, want.get(hit));
      const bad = Object.entries(r.state).filter(([, s]) => s === 'KHÔNG THẤY DÒNG GỐC').map(([k]) => k);
      if (bad.length) console.warn(`[flora-hooks] không thấy dòng gốc của móc ${bad.join(', ')} trong ${hit} — phục nguyên bản`);
      return r.source;
    },
  };
}

if (process.argv[1] && norm0(process.argv[1]) === norm0(fileURLToPath(import.meta.url))) {
  const ids = hookIdsFromEnv();
  if (process.argv.includes('--apply')) {
    if (!process.argv.includes('--i-hold-the-row')) { console.error('Từ chối: chỉ ai đang giữ dòng «Thế giới AAA» ở WORK_RULES §1 mới được --apply (thêm cờ --i-hold-the-row).'); process.exit(2); }
    for (const f of new Set(HOOKS.filter((h) => ids.includes(h.id)).map((h) => h.file))) {
      const p = join(ROOT, f), r = applyHooks(readFileSync(p, 'utf8'), ids);
      writeFileSync(p, r.source); console.log(f, JSON.stringify(r.state));
    }
  } else {
    let missing = 0;
    for (const f of new Set(HOOKS.filter((h) => ids.includes(h.id)).map((h) => h.file))) {
      const r = applyHooks(readFileSync(join(ROOT, f), 'utf8'), ids);
      for (const h of HOOKS.filter((x) => ids.includes(x.id) && x.file === f)) {
        const s = r.state[h.id];
        console.log(`${h.id} ${h.required ? 'bắt buộc' : 'tuỳ chọn'} · ${h.title} → ${s}`);
        if (s !== 'có sẵn') missing++;
        if (process.argv.includes('--print') && s !== 'có sẵn') console.log(`   - ${h.find}\n   + ${h.replace}`);
      }
    }
    console.log(missing ? `${missing} móc chưa áp` : 'đủ móc');
    if (process.argv.includes('--check')) process.exit(missing ? 1 : 0);
  }
}
function norm0(p) { return p.replace(/\\/g, '/').toLowerCase(); }
