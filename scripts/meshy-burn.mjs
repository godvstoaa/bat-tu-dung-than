// ============================================================================
//  Đợt đốt credit Meshy 12/2026 — docs/MESHY-CREDIT-2026-12-MANIFEST.md
//  Danh sách: assets-meshy/manifest-2026-12.json · trạng thái: assets-meshy/state-2026-12.json
//  Khoá: MESHY_API_KEY trong .env.meshy (git bỏ qua). KHÔNG đưa khoá vào bundle game.
//
//  node scripts/meshy-burn.mjs balance
//  node scripts/meshy-burn.mjs pump [id…]        đẩy mỗi tài sản lên một bậc khi bậc trước xong (chạy lặp lại)
//                                                preview → (duyệt) → refine → rig → anim → tải về
//  node scripts/meshy-burn.mjs approve <id…>      duyệt preview (đã xem thumbs) → cho phép refine
//  node scripts/meshy-burn.mjs reject <id> "lý do" bỏ preview, lần pump sau tạo preview mới
//  node scripts/meshy-burn.mjs status            bảng trạng thái + credit đã tiêu
//
//  Mọi task id ghi ngay vào state → chạy lại không tạo trùng (không mất credit).
// ============================================================================
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIR = path.join(ROOT, 'assets-meshy');
const RAW = path.join(DIR, 'raw-2026-12');
const THUMB = path.join(ROOT, 'output', 'meshy-burn-2026-12-17', 'thumbs');
const STATE = path.join(DIR, 'state-2026-12.json');
const API = 'https://api.meshy.ai';

function key() {
  if (process.env.MESHY_API_KEY) return process.env.MESHY_API_KEY;
  const m = /MESHY_API_KEY=(\S+)/.exec(fs.readFileSync(path.join(ROOT, '.env.meshy'), 'utf8'));
  if (!m) throw new Error('Thiếu MESHY_API_KEY (.env.meshy)');
  return m[1];
}
const manifest = JSON.parse(fs.readFileSync(path.join(DIR, 'manifest-2026-12.json'), 'utf8'));
const state = fs.existsSync(STATE) ? JSON.parse(fs.readFileSync(STATE, 'utf8')) : {};
const save = () => fs.writeFileSync(STATE, JSON.stringify(state, null, 2));
const byId = Object.fromEntries(manifest.assets.map((a) => [a.id, a]));

async function api(method, url, body) {
  for (let attempt = 0; attempt < 5; attempt++) {
    const res = await fetch(API + url, { method, headers: { Authorization: `Bearer ${key()}`, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
    if (res.status === 429) { await new Promise((r) => setTimeout(r, 6000 * (attempt + 1))); continue; }
    const text = await res.text();
    if (!res.ok) throw new Error(`${method} ${url} → ${res.status} ${text.slice(0, 300)}`);
    return text ? JSON.parse(text) : {};
  }
  throw new Error('429 lặp lại');
}
async function download(url, file) {
  if (fs.existsSync(file)) return;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`tải ${file} → ${res.status}`);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, Buffer.from(await res.arrayBuffer()));
  console.log(`  ↓ ${path.relative(ROOT, file)} ${(fs.statSync(file).size / 1048576).toFixed(2)} MB`);
}
const log = (s, ...m) => console.log(`${s.padEnd(16)}`, ...m);
const done = (t) => t?.status === 'SUCCEEDED';
const failed = (t) => t?.status === 'FAILED' || t?.status === 'CANCELED';
const fullPrompt = (a) => `${a.prompt}. ${a.kind === 'biped' ? manifest.styleChar : manifest.styleAnimal}`;

// một task: tạo nếu chưa có, cập nhật trạng thái nếu đang chạy. Trả về đối tượng task (hoặc null nếu vừa tạo / đang chạy)
async function step(s, name, getUrl, create) {
  if (!s[name]) { const r = await create(); s[name] = { id: r.result, at: Date.now() }; save(); return { created: true }; }
  if (done(s[name])) return s[name];
  const t = await api('GET', getUrl(s[name].id));
  Object.assign(s[name], { status: t.status, progress: t.progress, credits: t.consumed_credits, result: t.result, model_urls: t.model_urls, thumbnail_url: t.thumbnail_url, error: t.task_error?.message || null });
  save();
  return s[name];
}

async function pumpModel(a) {
  const s = (state[a.id] ||= {});
  if (s.rejected) { (s.history ||= []).push({ preview: s.preview, why: s.rejected }); delete s.preview; delete s.rejected; delete s.approved; save(); }
  // 1. preview (lưới)
  let t = await step(s, 'preview', (id) => `/openapi/v2/text-to-3d/${id}`, () => {
    const prompt = fullPrompt(a);
    if (prompt.length > 800) throw new Error(`${a.id}: prompt ${prompt.length} > 800`);
    return api('POST', '/openapi/v2/text-to-3d', {
      mode: 'preview', prompt, ai_model: 'latest', should_remesh: true, topology: 'triangle',
      target_polycount: a.kind === 'biped' ? 30000 : 20000, target_formats: ['glb'], origin_at: 'bottom',
      ...(a.kind === 'biped' ? { pose_mode: 'a-pose' } : {}),
    });
  });
  if (t.created) return log(a.id, '+ preview', s.preview.id);
  if (failed(t)) return log(a.id, '✗ preview', t.error);
  if (!done(t)) return log(a.id, '… preview', t.status, t.progress + '%');
  const th = path.join(THUMB, `${a.id}.preview.${s.history?.length || 0}.png`);
  if (t.thumbnail_url) await download(t.thumbnail_url, th);
  if (!s.approved && !process.env.AUTO) return log(a.id, '? chờ duyệt', path.relative(ROOT, th));
  // 2. refine (texture PBR 2K)
  t = await step(s, 'refine', (id) => `/openapi/v2/text-to-3d/${id}`, () => api('POST', '/openapi/v2/text-to-3d', {
    mode: 'refine', preview_task_id: s.preview.id, enable_pbr: true, texture_resolution: '2k',
    texture_prompt: fullPrompt(a).slice(0, 600), target_formats: ['glb'], origin_at: 'bottom', ai_model: 'latest',
  }));
  if (t.created) return log(a.id, '+ refine', s.refine.id);
  if (failed(t)) return log(a.id, '✗ refine', t.error);
  if (!done(t)) return log(a.id, '… refine', t.status, t.progress + '%');
  if (t.thumbnail_url) await download(t.thumbnail_url, path.join(THUMB, `${a.id}.refine.png`));
  if (t.model_urls?.glb) await download(t.model_urls.glb, path.join(RAW, `${a.id}.textured.glb`));
  // 3. rig
  t = await step(s, 'rig', (id) => `/openapi/v1/rigging/${id}`, () => api('POST', '/openapi/v1/rigging', a.kind === 'biped'
    ? { input_task_id: s.refine.id, height_meters: a.height || 1.7 }
    : { input_task_id: s.refine.id, animation_type: 'quadruped' }));
  if (t.created) return log(a.id, '+ rig', s.rig.id);
  if (failed(t)) return log(a.id, '✗ rig', t.error);
  if (!done(t)) return log(a.id, '… rig', t.status, t.progress + '%');
  const r = t.result || {};
  if (r.rigged_character_glb_url) await download(r.rigged_character_glb_url, path.join(RAW, `${a.id}.rigged.glb`));
  for (const k of ['walking_glb_url', 'running_glb_url']) if (r.basic_animations?.[k]) await download(r.basic_animations[k], path.join(RAW, `${a.id}.${k.split('_')[0]}.glb`));
  // 4. động tác (quadruped / biped có anims)
  if (!a.anims?.length) return log(a.id, '✓ xong (rig)');
  return pumpAnim(s, a.id, s.rig.id, a.anims, a.id);
}

async function pumpAnim(s, label, rigId, ids, file) {
  {
    const t = await step(s, 'anim', (id) => `/openapi/v1/animations/${id}`, () => api('POST', '/openapi/v1/animations', ids.length === 1 ? { rig_task_id: rigId, action_id: ids[0] } : { rig_task_id: rigId, action_ids: ids.slice(0, 10) }));
    if (t.created) return log(label, '+ anim', s.anim.id, `${ids.length} động tác`);
    if (failed(t)) return log(label, '✗ anim', t.error);
    if (!done(t)) return log(label, '… anim', t.status, t.progress + '%');
    const u = t.result?.animation_glb_url;
    if (u) await download(u, path.join(RAW, `${file}.anim.glb`));
    return log(label, '✓ xong', `${ids.length} động tác`);
  }
}

async function pumpSet(a) {
  const s = (state[a.id] ||= {});
  const rig = state[a.rigOf]?.rig;
  if (!a.noRig && !done(rig)) return log(a.id, '… chờ rig', a.rigOf);
  if (a.kind === 'animset') return pumpAnim(s, a.id, rig.id, a.anims, a.id);
  // motion: text-to-motion (prime) → áp lên rig
  const t = await step(s, 'motion', (id) => `/openapi/v1/text-to-motion/${id}`, () => api('POST', '/openapi/v1/text-to-motion', { prompt: a.prompt, mode: 'prime', duration: a.duration }));
  if (t.created) return log(a.id, '+ motion', s.motion.id);
  if (failed(t)) return log(a.id, '✗ motion', t.error);
  if (!done(t)) return log(a.id, '… motion', t.status, t.progress + '%');
  if (t.result?.motion_url) await download(t.result.motion_url, path.join(RAW, `${a.id}.motion.${t.result.motion_format || 'fbx'}`));
  if (a.noRig) return log(a.id, '✓ xong (chỉ FBX — ghép xương miễn phí bằng scripts/blender/motion-to-rig.py)');
  const t2 = await step(s, 'anim', (id) => `/openapi/v1/animations/${id}`, () => api('POST', '/openapi/v1/animations', { rig_task_id: rig.id, motion_task_id: s.motion.id }));
  if (t2.created) return log(a.id, '+ áp lên rig', s.anim.id);
  if (failed(t2)) return log(a.id, '✗ áp', t2.error);
  if (!done(t2)) return log(a.id, '… áp', t2.status, t2.progress + '%');
  if (t2.result?.animation_glb_url) await download(t2.result.animation_glb_url, path.join(RAW, `${a.id}.anim.glb`));
  return log(a.id, '✓ xong');
}

function spent() {
  let n = 0;
  for (const s of Object.values(state)) for (const k of ['preview', 'refine', 'rig', 'anim', 'motion']) n += s[k]?.credits || 0;
  return n;
}

const [cmd, ...args] = process.argv.slice(2);
try {
  if (cmd === 'balance') console.log(await api('GET', '/openapi/v1/balance'));
  else if (cmd === 'pump') {
    const list = args.length ? args.map((i) => byId[i]).filter(Boolean) : manifest.assets;
    for (const a of list) {
      try { await (a.kind === 'animset' || a.kind === 'motion' ? pumpSet(a) : pumpModel(a)); } catch (e) { log(a.id, '✗', e.message); }
    }
    console.log('credit đã ghi nhận:', spent());
  } else if (cmd === 'approve') { for (const i of args) (state[i] ||= {}).approved = true; save(); console.log('duyệt', args.join(' ')); }
  else if (cmd === 'reject') { (state[args[0]] ||= {}).rejected = args[1] || 'không đạt'; save(); console.log('bỏ', args[0]); }
  else if (cmd === 'status') {
    for (const a of manifest.assets) { const s = state[a.id] || {}; console.log(a.id.padEnd(16), ['preview', 'refine', 'rig', 'motion', 'anim'].map((k) => s[k] ? `${k}:${s[k].status || 'mới'}` : '').filter(Boolean).join(' '), s.approved ? '[duyệt]' : ''); }
    console.log('credit đã ghi nhận:', spent());
  } else console.log('Lệnh: balance | pump | approve | reject | status');
} catch (e) { console.error('✗', e.message); process.exit(1); }
