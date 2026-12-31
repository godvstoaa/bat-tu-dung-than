// ============================================================================
//  worker/admin.js — Admin analytics + AI kill-switch (loop 1351)
//  - POST /api/event  → log visit/chart/ai_question (public, captures IP/geo)
//  - GET  /admin?token=X → dashboard HTML (auth via ADMIN_TOKEN secret)
//  - GET  /admin/api/stats → JSON {aiEnabled, totals, uniqueIps, events}
//  - POST /admin/api/ai {enabled:bool} → toggle AI global
//  - isAiEnabled(env) → KV 'ai:enabled' (default true)
//  Storage: ADMIN_KV. Dashboard dùng DOM/textContent (XSS-safe — user data escape tự động).
// ============================================================================
import { kvGetSafe, kvPutSafe } from './kv-safe.js'; // [kv-safe] KV ném lỗi ⇒ như KV miss; telemetry lỗi = mất mẫu, không 400/500
import { logErr } from './log.js'; // [harden-worker-structured-log] log 1 dòng JSON tại các catch route
import { renderAdminDashboard } from './admin-ui.js'; // Executive Admin Command Center UI (5 tabs, XSS-safe DOM, CSP-clean)
const TTL_EVENT = 60 * 60 * 24 * 90; // 90 ngày

function json(data, status = 200, extra = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET,POST,OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type,X-Admin-Token', ...extra },
  });
}
function clientIP(request) {
  // [AUDIT FIX] bỏ fallback X-Forwarded-For — nếu worker lộ ra ngoài Cloudflare, attacker tự đặt XFF
  //   → bypass IP block + rate-limit (spoof). Chỉ tin CF-Connecting-IP.
  return request.headers.get('CF-Connecting-IP') || 'unknown';
}

// [AUDIT FIX] so sánh token constant-time (SHA-256 → XOR) — trước đây `!==` leak timing qua network
async function safeEqual(a, b) {
  try {
    const enc = new TextEncoder();
    const [da, db] = await Promise.all([
      crypto.subtle.digest('SHA-256', enc.encode(String(a))),
      crypto.subtle.digest('SHA-256', enc.encode(String(b))),
    ]);
    const ba = new Uint8Array(da), bb = new Uint8Array(db);
    let diff = 0;
    for (let i = 0; i < ba.length; i++) diff |= ba[i] ^ bb[i];
    return diff === 0;
  } catch (e) { return String(a) === String(b); }
}

// [AUDIT FIX] cắt chuỗi động trước khi ghi KV — chống events:log vượt 25MB (KV value limit)
const _S = (v, n) => String(v == null ? '' : v).slice(0, n);
// [AUDIT FIX] cap tổng kích thước 1 event (data JSON) — đặc biệt ai_chat response AI dài
// [FIX 2] GIỮ NGUYÊN array (không stringify) — trước đây detail (array) thành JSON string
//   → admin showChat gọi detail.join() crash → click log AI không hiện modal
function _capEventData(data) {
  const d = data || {};
  const out = {};
  for (const k of Object.keys(d)) {
    const v = d[k];
    if (typeof v === 'string') {
      if (k === 'response' || k === 'q' || k === 'text' || k === 'question') out[k] = _S(v, 16000); // [FIX] log ĐỦ câu trả lời AI dài
      else out[k] = _S(v, 300);
    } else if (Array.isArray(v)) {
      if (k === 'neoConflicts') out[k] = v.slice(0, 10).map((x) => { try { return _S(JSON.stringify(x), 200); } catch (e) { return '{}'; } }); // [NEO] conflict objects stringify gọn
      else out[k] = v.slice(0, 20).map((x) => (typeof x === 'string' ? _S(x, 300) : x));
    } else if (v && typeof v === 'object') {
      try { out[k] = _S(JSON.stringify(v), 500); } catch (e) { out[k] = '[unserializable]'; }
    } else out[k] = v;
  }
  return out;
}

// [loop 1365] parseUA — rút device label từ User-Agent (OS/browser/type/brand Android).
//   UA chuẩn không含 model iPhone (chỉ «iPhone»), nên iOS chỉ ra OS+browser. Android có brand.
export function parseUA(ua) {
  if (!ua) return { label: '?', os: '?', browser: '?', type: '?', brand: '' };
  const u = ua.toLowerCase();
  let os = 'Unknown';
  if (/iphone/.test(u)) os = 'iOS';
  else if (/ipad/.test(u)) os = 'iPadOS';
  else if (/android/.test(u)) os = 'Android';
  else if (/windows nt 1/.test(u)) os = 'Windows';
  else if (/mac os x|macintosh/.test(u)) os = 'macOS';
  else if (/linux/.test(u)) os = 'Linux';
  let browser = 'Other';
  if (/edg\//.test(u)) browser = 'Edge';
  else if (/opr\/|opera/.test(u)) browser = 'Opera';
  else if (/samsungbrowser/.test(u)) browser = 'Samsung Internet';
  else if (/crios|chrome/.test(u)) browser = 'Chrome';
  else if (/firefox/.test(u)) browser = 'Firefox';
  else if (/safari/.test(u)) browser = 'Safari';
  let type = 'Desktop';
  if (/iphone/.test(u)) type = 'Phone';
  else if (/ipad/.test(u)) type = 'Tablet';
  else if (/android/.test(u)) type = /mobile/.test(u) ? 'Phone' : 'Tablet';
  let brand = '';
  if (os === 'Android') {
    if (/sm-|samsung|galaxy/.test(u)) brand = 'Samsung';
    else if (/xiaomi|redmi|mi\s\d|pocophin/.test(u)) brand = 'Xiaomi';
    else if (/oppo|cph\d/.test(u)) brand = 'OPPO';
    else if (/vivo/.test(u)) brand = 'Vivo';
    else if (/huawei|honor/.test(u)) brand = 'Huawei';
    else if (/realme/.test(u)) brand = 'Realme';
    else if (/nokia/.test(u)) brand = 'Nokia';
  }
  const icon = type === 'Phone' ? '📱' : type === 'Tablet' ? '📲' : '💻';
  return { label: icon + ' ' + (brand ? brand + ' ' : '') + os + ' · ' + browser, os, browser, type, brand, icon };
}

// [loop 1355] Admin audit log — accountability: ghi mọi action admin làm (toggle/block/clear/...)
//   để truy vết «ai đã đổi gì, khi nào, từ IP nào». Cap 200, TTL 90 ngày.
async function auditLog(env, request, action, detail) {
  if (!env.ADMIN_KV) return;
  const ip = clientIP(request);
  const ts = Date.now();
  let log = [];
  try { log = JSON.parse((await env.ADMIN_KV.get('audit:log')) || '[]'); } catch (e) {}
  log.unshift({ ts, action, ip, detail: detail || {} });
  if (log.length > 200) log.length = 200;
  await env.ADMIN_KV.put('audit:log', JSON.stringify(log), { expirationTtl: TTL_EVENT });
}

export async function isAiEnabled(env) {
  if (!env.ADMIN_KV) return true;
  // [kv-safe] KV ném lỗi ⇒ như key-missing → null → rơi default enabled (không đổi ngữ nghĩa kill-switch)
  const v = await kvGetSafe(env.ADMIN_KV, 'ai:enabled');
  return v === null || v === '1' || v === 'true';
}

// [loop 1357] Free glm-5.2 model toggle — riêng biệt với kill-switch AI toàn cục.
//   «ai cũng dùng được» = free pool (Groq/NVIDIA + z.ai, key admin set server-side). Admin có thể tắt.
export async function isFreeAiEnabled(env) {
  if (!env.ADMIN_KV) return true;
  // [kv-safe] KV ném lỗi ⇒ như key-missing → null → rơi default enabled
  const v = await kvGetSafe(env.ADMIN_KV, 'ai:free_enabled');
  return v === null || v === '1' || v === 'true';
}

// [loop 1378 MOAT] Feedback flywheel — user rate 👍/👎 câu trả lời → dataset chart↔outcome
//   độc quyền (không model nào có). Cộng dồn theo thời gian → refine engine/KB.
export async function logFeedback(env, ip, body) {
  if (!env.ADMIN_KV) return true;
  const rating = body && body.rating === 'good' ? 'good' : 'bad';
  const ts = Date.now();
  // [FIX throttle] best-effort như countLlm (worker/llm.js:11-19): KV throttle → nuốt lỗi, vẫn
  //   return true — telemetry flywheel không được trả 400 cho user qua /api/feedback (admin.js:337).
  try {
    for (const k of ['cnt:feedback', 'cnt:feedback_' + rating]) {
      const cur = parseInt((await env.ADMIN_KV.get(k)) || '0', 10);
      await env.ADMIN_KV.put(k, String(cur + 1));
    }
    let log = []; try { log = JSON.parse((await env.ADMIN_KV.get('feedback:log')) || '[]'); } catch (e) {}
    log.unshift({ ts, rating, ip, q: String((body && body.q) || '').slice(0, 150), chartHash: String((body && body.chartHash) || '').slice(0, 32), source: (body && body.source) || '', aspect: (body && body.aspect) || '' });
    if (log.length > 500) log.length = 500;
    await env.ADMIN_KV.put('feedback:log', JSON.stringify(log));
  } catch (e) { /* throttle → mất mẫu feedback, không chặn phản hồi user */ }
  return true;
}

// [loop 1357] Track usage free model — đếm calls (ok/err) + per-IP + per-day + recent log.
//   Call count là metric quota thực tế của free pool (Groq/NVIDIA/z.ai...).
export async function logFreeUsage(env, ip, status, backend) {
  if (!env.ADMIN_KV) return;
  const ok = status >= 200 && status < 300;
  const ts = Date.now();
  const be = backend || 'z.ai';
  // [FIX throttle] best-effort như countLlm (worker/llm.js:11-19): KV throttle → nuốt lỗi — đo
  //   lượng gọi free không được làm hỏng lượt gọi AI trên đường public (freeRoute index.js:96-105).
  try {
    for (const k of ['cnt:free_calls', ok ? 'cnt:free_ok' : 'cnt:free_err']) {
      const cur = parseInt((await env.ADMIN_KV.get(k)) || '0', 10);
      await env.ADMIN_KV.put(k, String(cur + 1));
    }
    const day = new Date(ts).toISOString().slice(0, 10);
    let agg = {}; try { agg = JSON.parse((await env.ADMIN_KV.get('dayagg:' + day)) || '{}'); } catch (e) {}
    agg.free_calls = (agg.free_calls || 0) + 1;
    if (!ok) agg.free_err = (agg.free_err || 0) + 1;
    await env.ADMIN_KV.put('dayagg:' + day, JSON.stringify(agg), { expirationTtl: TTL_EVENT });
    let log = []; try { log = JSON.parse((await env.ADMIN_KV.get('free:log')) || '[]'); } catch (e) {}
    log.unshift({ ts, ip, status, backend: be });
    if (log.length > 200) log.length = 200;
    await env.ADMIN_KV.put('free:log', JSON.stringify(log));
  } catch (e) { /* throttle → mất mẫu đo, không chặn lượt gọi */ }
}

export async function logEvent(env, request, type, data) {
  if (!env.ADMIN_KV) return true;
  const ip = clientIP(request);
  // [loop 1351] rate-limit: max 30 events/phút/IP (anti-spam flood KV). KV approx (eventual-consistent).
  // [FIX throttle] get/put throttle (KV 429) phải best-effort — trước đây ném lỗi → /api/event trả
  //   400 cho user TRƯỚC khi log được gì. Nhân pattern countLlm (worker/llm.js): đo lường/throttle
  //   không được làm hỏng lượt gọi. Rate-limit vẫn nghiệm đúng khi KV khoẻ (return false → 429).
  try {
    const rlKey = 'rl:' + ip + ':' + Math.floor(Date.now() / 60000);
    const rlCount = parseInt((await env.ADMIN_KV.get(rlKey)) || '0', 10);
    if (rlCount >= 30) return false; // rate-limited → silent drop
    await env.ADMIN_KV.put(rlKey, String(rlCount + 1), { expirationTtl: 120 });
  } catch (e) { /* throttle → cứ log tiếp, không chặn */ }
  const ua = (request.headers.get('User-Agent') || '').slice(0, 200);
  const country = (request.cf && request.cf.country) || '';
  const city = (request.cf && request.cf.city) || '';
  const ts = Date.now();
  // [AUDIT FIX] cap 1500 events NHƯNG phải tính theo KÍCH THƯỚC: 1500 × chat-response 50-150KB
  //   vượt 25MB KV value limit → /api/event 500 cho mọi visitor, analytics chết (đã xảy ra thực tế).
  //   - data đã được cắt (response/q → 4000 chars)
  //   - tổng serialized vượt ~1.5MB → tự cắt bớt events cũ ngay (self-heal, không cần admin clear)
  const capped = _capEventData(data);
  // [FIX throttle] đọc events:log best-effort: get throttle (KV 429) → mất mẫu event này NHƯNG
  //   KHÔNG được ghi đè events:log bằng log rỗng (chỉ mất mẫu, giữ nguyên history). Hành vi
  //   corrupt → reset (self-heal) của bản ghi JSON hỏng giữ nguyên như trước.
  let log = [];
  let logWrite = true;
  try {
    const logRaw = await env.ADMIN_KV.get('events:log');
    let brokenRaw = null;
    try { log = logRaw ? JSON.parse(logRaw) : []; } catch (e) { brokenRaw = logRaw; } // JSON hỏng
    // [FIX ai-admin-log-salvage-nonarray] JSON HỢP LỆ nhưng KHÔNG phải mảng ({}, null, "x", 0) —
    //   trước đây parse thành công → log.some/unshift ném TypeError → /api/event trả 400 cho MỌI
    //   request VÀ blob không bao giờ được ghi đè (brick vĩnh viễn đến khi sửa KV tay). Coi như
    //   hỏng → rơi vào cùng nhánh salvage bên dưới.
    if (!Array.isArray(log)) { brokenRaw = logRaw; log = []; }
    if (brokenRaw != null) {
      // [FIX ai-admin-log-salvage] blob hỏng KHÔNG được mất trắng: trước đây log=[] rồi put đè bên
      //   dưới ⇒ toàn bộ history (vd 1498 sự kiện) biến mất chỉ còn 1 event mới. Giờ lưu NGUYÊN VĂN
      //   blob cũ vào events:log:broken:<ts>:<rand> (best-effort, TTL 90 ngày như các khoá log khác
      //   — admin có thể đối soát/khôi phục) TRƯỚC khi events:log bị ghi đè. Hậu tố rand chống trùng
      //   khoá khi 2 lần văng cùng 1 ms (như id err:* của /api/log-error). [LOW-3 round-2]
      //   [FIX ai-admin-log-salvage-putfail] put salvage ném lỗi → đặt logWrite=false GIỮ blob cũ
      //   trong KV (đừng put đè mất trắng) — lần sự kiện kế sẽ thử salvage lại. [LOW-1 round-2]
      // [FIX ai-admin-log-salvage-dedupe] tên khoá theo HASH NỘI DUNG (12 hex đầu SHA-256, qua
      //   crypto.subtle — fallback ts:rand nếu runtime thiếu): cùng blob salvage 2 lần → cùng 1
      //   khoá, 2 request salvage đồng thời không nhân bản khoá. [LOW round-3]
      let _bk = null;
      try { const _h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(brokenRaw)); _bk = Array.from(new Uint8Array(_h).slice(0, 6)).map((b) => b.toString(16).padStart(2, '0')).join(''); } catch (e3) {}
      if (!_bk) _bk = ts + ':' + Math.random().toString(36).slice(2, 8); // fallback runtime thiếu crypto.subtle
      try { await env.ADMIN_KV.put('events:log:broken:' + _bk, brokenRaw, { expirationTtl: TTL_EVENT }); }
      catch (e2) { logWrite = false; }
      log = []; // corrupt → reset (self-heal) — event mới ghi lần này hoặc lần sự kiện kế
    }
  } catch (e) { logWrite = false; /* throttle → bỏ qua ghi bản ghi này */ }
  const isNewIp = logWrite && type === 'visit' && !log.some((e) => e.ip === ip);
  if (logWrite) {
    log.unshift({ ts, type, ip, ua, country, city, data: capped });
    const MAX_EST = 1_500_000; // ~1.5MB ước lượng (an toàn dưới 25MB kể cả JSON overhead × lịch sử)
    while (log.length > 1500 || (log.length > 100 && JSON.stringify(log).length > MAX_EST)) log.pop();
    try {
      await env.ADMIN_KV.put('events:log', JSON.stringify(log));
    } catch (e) {
      // [AUDIT FIX] self-heal: vẫn vượt → giữ 300 events mới nhất, thử lại 1 lần
      try { while (log.length > 300) log.pop(); await env.ADMIN_KV.put('events:log', JSON.stringify(log)); } catch (e2) {}
    }
  }
  // [visitor-finder] profile bền vững — chart identity (dob|time|gender) sống qua events:log rollover + đổi IP.
  //   Chỉ upsert khi chart có name → admin tìm theo tên dài hạn.
  //   [AUDIT FIX PRIVACY] thêm TTL 90 ngày (trước đây vĩnh viễn — khớp policy "lưu tối đa 90 ngày").
  if (type === 'chart' && data && data.name) {
    try {
      const pk = 'vprof:' + String(data.dob || '?') + '|' + String(data.time || 'na') + '|' + String(data.gender || '?');
      await env.ADMIN_KV.put(pk, JSON.stringify({ name: String(data.name).slice(0, 40), dob: data.dob || '', time: data.time || '', gender: data.gender || '', ip: ip, score: data.score != null ? data.score : null, grade: data.grade || '', patternQ: data.patternQ || '', yong: data.yong || '', lastTs: ts }), { expirationTtl: TTL_EVENT });
    } catch (e) {}
  }
  // [loop 1361] test events (data.test/audit/xss) — log vào events:log (cho raw endpoint check)
  //   NHƯNG KHÔNG đếm cnt:/dayagg → không inflate production stats. Chống audit/test pollute.
  const isTest = data && (data.test || data.audit || data.xss);
  if (!isTest) {
    // [loop 1352] dayagg:<date> — 1 JSON key thay cho 3 key daily:day:type cũ (ít KV op hơn,
    //   richer, TTL 90 ngày cho long-term trend). events:log chỉ giữ recent 1500.
    // [FIX throttle] best-effort như countLlm (worker/llm.js:11-19): throttle 429 → nuốt lỗi,
    //   chỉ mất mẫu thống kê — không được ném ra /api/event (trước đây → 400 cho user).
    try {
      const day = new Date(ts).toISOString().slice(0, 10);
      let agg = {};
      try { agg = JSON.parse((await env.ADMIN_KV.get('dayagg:' + day)) || '{}'); } catch (e) {}
      agg[type] = (agg[type] || 0) + 1;
      agg.all = (agg.all || 0) + 1;
      await env.ADMIN_KV.put('dayagg:' + day, JSON.stringify(agg), { expirationTtl: TTL_EVENT });
      const _cntKeys = ['cnt:' + type, 'cnt:all'];
      // [FIX admin-ai-kpi-window] đếm all-time lượt chat HOÀN TẤT (source !== 'error') — tử số
      //   aiSuccessRate; cùng khối best-effort với cnt:ai_chat, KV lỗi → mất mẫu, không chặn user.
      if (type === 'ai_chat' && data && data.source !== 'error') _cntKeys.push('cnt:ai_chat_ok');
      for (const k of _cntKeys) {
        const cur = parseInt((await env.ADMIN_KV.get(k)) || '0', 10);
        await env.ADMIN_KV.put(k, String(cur + 1));
      }
    } catch (e) { /* đo lường không được làm hỏng lượt gọi — bỏ qua */ }
  }
  // [loop 1351] Telegram alert cho chart/ai_question/error (fire-and-forget, không block)
  if (type === 'chart' || type === 'ai_question' || type === 'error') {
    notifyTelegram(env, { ts, type, ip, ua, country, city, data: data || {} }).catch(function () {});
  }
  if (isNewIp) {
    notifyTelegram(env, { ts, type: 'new_visitor', ip, ua: '', country, city, data: data || {} }).catch(function () {});
  }
  return true;
}

// [loop 1351] Telegram notification — admin nhận alert ngay khi user lập lá số / hỏi AI
// [AUDIT FIX PRIVACY] giảm PII trên kênh bên thứ ba: bỏ IP + DOB đầy đủ, chỉ giữ quốc gia + đoạn
//   ngắn (full content vẫn ở KV nội bộ). Không bỏ vì admin cần alert nhanh; đủ ẩn danh hóa.
async function notifyTelegram(env, event) {
  if (!env.ADMIN_KV) return;
  const token = await env.ADMIN_KV.get('notify:tg_token');
  const chatId = await env.ADMIN_KV.get('notify:tg_chat');
  if (!token || !chatId) return;
  var msg = '🔔 <b>' + event.type + '</b>\n';
  msg += '🌍 ' + (event.country || '?') + (event.city ? ' / ' + event.city : '') + '\n';
  if (event.type === 'chart' && event.data) msg += '📊 Lá số (năm/g.tính): ' + String(event.data.year || event.data.dob || '?').slice(0, 30) + ' / ' + String(event.data.gender || '?') + '\n';
  if (event.type === 'ai_question' && event.data) msg += '💬 Hỏi: ' + String(event.data.q || '').slice(0, 150) + '\n';
  if (event.type === 'error' && event.data) msg += '⚠ Lỗi: ' + String(event.data.msg || '').slice(0, 150) + '\n';
  if (event.type === 'new_visitor') msg = '🆕 <b>Visitor mới!</b>\n';
  msg += '⏰ ' + new Date(event.ts).toLocaleString('vi-VN');
  try {
    const r = await fetch('https://api.telegram.org/bot' + token + '/sendMessage', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: chatId, text: msg, parse_mode: 'HTML' }),
    });
    if (!r.ok) { try { await env.ADMIN_KV.put('notify:tg_fail', String(await r.text()).slice(0, 300)); } catch (e) {} }
  } catch (e) { try { await env.ADMIN_KV.put('notify:tg_fail', String(e && e.message || 'fetch fail').slice(0, 300)); } catch (e2) {} }
}

async function adminNotifyConfig(env, request) {
  const body = await request.json().catch(() => ({}));
  if (body.tg_token) await env.ADMIN_KV.put('notify:tg_token', String(body.tg_token));
  if (body.tg_chat) await env.ADMIN_KV.put('notify:tg_chat', String(body.tg_chat));
  if (body.disable) { await env.ADMIN_KV.delete('notify:tg_token'); await env.ADMIN_KV.delete('notify:tg_chat'); }
  const token = await env.ADMIN_KV.get('notify:tg_token');
  await auditLog(env, request, 'notify_config', { enabled: !!token });
  return json({ ok: true, enabled: !!token });
}

// [loop 1351] AI config — admin kiểm soát sâu AI (mode/endpoint/apiKey/model)
async function adminAiConfigSet(env, request) {
  const body = await request.json().catch(() => ({}));
  const config = {};
  if (body.mode) config.mode = String(body.mode); // 'off' | 'free' | 'custom'
  if (body.endpoint) config.endpoint = String(body.endpoint);
  if (body.apiKey) config.apiKey = String(body.apiKey);
  else if (body.mode === 'free') config.apiKey = ''; // [loop 1393] mode=free → clear apiKey (freeRoute path)
  if (body.model) config.model = String(body.model);
  if (body.zaiKey) config.zaiKey = String(body.zaiKey); // [loop 1384] z.ai paid key (last resort)
  if (body.disable) { await env.ADMIN_KV.delete('ai:config'); return json({ ok: true, config: { mode: 'free' } }); }
  // merge với config cũ
  let old = {};
  try { old = JSON.parse((await env.ADMIN_KV.get('ai:config')) || '{}'); } catch (e) {}
  const merged = Object.assign({}, old, config);
  await env.ADMIN_KV.put('ai:config', JSON.stringify(merged));
  // nếu mode='off' → cũng set ai:enabled=0 (kill-switch cũ tương thích)
  if (merged.mode === 'off') await env.ADMIN_KV.put('ai:enabled', '0');
  else await env.ADMIN_KV.put('ai:enabled', '1');
  await auditLog(env, request, 'ai_config', { mode: merged.mode, hasKey: !!merged.apiKey, model: merged.model || '', endpoint: merged.endpoint || '' });
  return json({ ok: true, config: Object.assign({}, merged, { apiKey: merged.apiKey ? '***' + merged.apiKey.slice(-4) : '', zaiKey: merged.zaiKey ? '***' + String(merged.zaiKey).slice(-4) : '' }) });
}

async function adminAiConfigGet(env) {
  let config = {};
  try { config = JSON.parse((await env.ADMIN_KV.get('ai:config')) || '{}'); } catch (e) {}
  const masked = Object.assign({}, config, { apiKey: config.apiKey ? '***' + config.apiKey.slice(-4) : '', zaiKey: config.zaiKey ? '***' + String(config.zaiKey).slice(-4) : '' });
  // [loop 1376] freePool — mask key mỗi backend (admin-only, không public)
  if (Array.isArray(masked.freePool)) masked.freePool = masked.freePool.map(function (p) { return Object.assign({}, p, { apiKey: p.apiKey ? '***' + String(p.apiKey).slice(-4) : '' }); });
  return json({ config: masked });
}

// [loop 1376] free pool — admin quản lý nhiều free backend (NVIDIA/Groq/...). Server-side key,
//   user không cần key («ai cũng dùng được»). freeRoute (index.js) thử pool + z.ai fallback.
async function adminFreePoolSet(env, request) {
  const body = await request.json().catch(() => ({}));
  let old = {}; try { old = JSON.parse((await env.ADMIN_KV.get('ai:config')) || '{}'); } catch (e) {}
  const oldPool = Array.isArray(old.freePool) ? old.freePool : [];
  const newPool = Array.isArray(body.pool) ? body.pool : [];
  const mergedPool = newPool.filter(function (p) { return p && p.endpoint && p.model; }).map(function (p, i) {
    const oldEntry = oldPool[i] || oldPool.find(function (o) { return o.endpoint === p.endpoint; });
    return { name: String(p.name || '').slice(0, 40), endpoint: String(p.endpoint).slice(0, 200), model: String(p.model).slice(0, 80), apiKey: p.apiKey ? String(p.apiKey) : (oldEntry ? oldEntry.apiKey : '') };
  }).filter(function (p) { return p.apiKey; });
  old.freePool = mergedPool;
  await env.ADMIN_KV.put('ai:config', JSON.stringify(old));
  await auditLog(env, request, 'free_pool', { count: mergedPool.length, names: mergedPool.map(function (p) { return p.name; }) });
  return json({ ok: true, pool: mergedPool.map(function (p) { return Object.assign({}, p, { apiKey: p.apiKey ? '***' + String(p.apiKey).slice(-4) : '' }); }) });
}

export async function handleAdminRoute(request, env, url) {
  let path = url.pathname;
  const method = request.method;
  if (method === 'OPTIONS') return new Response(null, { status: 204, headers: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET,POST,OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type,X-Admin-Token' } });

  if (path === '/api/event' && method === 'POST') {
    try {
      // [AUDIT FIX] cap body size — chống attacker POST payload khổng lồ (KV bloat / memory)
      const raw = await request.text();
      if (raw.length > 64 * 1024) return json({ ok: false, err: 'payload quá lớn (>64KB)' }, 413);
      const body = JSON.parse(raw || '{}');
      const type = ['visit', 'chart', 'ai_question', 'ai_chat', 'error', 'click'].includes(body && body.type) ? body.type : 'other';
      const ok = await logEvent(env, request, type, body && body.data);
      return json(ok ? { ok: true } : { ok: false, err: 'rate_limited (max 30/phút/IP)' }, ok ? 200 : 429);
    } catch (e) { logErr('admin:/api/event', e); return json({ ok: false, err: e.message }, 400); } // [harden-worker-structured-log]
  }
  // [loop 1378 MOAT] /api/feedback — public, log 👍/👎 (data flywheel)
  if (path === '/api/feedback' && method === 'POST') {
    // [AUDIT FIX] throttle 30/phút/IP như logEvent (trước đây không giới hạn → KV write-quota abuse)
    // [FIX throttle] cặp get/put throttle phải best-effort: cặp này nằm NGOÀI try phía dưới nên
    //   ném lỗi khi KV 429 → worker 500 (không rơi vào catch 400). Nhân pattern countLlm (llm.js).
    try {
      const _rlk = 'rl:' + clientIP(request) + ':' + Math.floor(Date.now() / 60000);
      const _rlc = parseInt((env.ADMIN_KV && await env.ADMIN_KV.get(_rlk)) || '0', 10);
      if (_rlc >= 30) return json({ ok: false, err: 'rate_limited' }, 429);
      if (env.ADMIN_KV) await env.ADMIN_KV.put(_rlk, String(_rlc + 1), { expirationTtl: 120 });
    } catch (e) { /* throttle → cho qua, telemetry không chặn user */ }
    try { const raw = await request.text(); if (raw.length > 16 * 1024) return json({ ok: false }, 413); const body = JSON.parse(raw || '{}'); await logFeedback(env, clientIP(request), body); return json({ ok: true }); }
    catch (e) { logErr('admin:/api/feedback', e); return json({ ok: false }, 400); } // [harden-worker-structured-log]
  }
  // [R46] /api/log-error — AI tự log lỗi khi luận SAI (public POST → lưu KV 30 ngày)
  if (path === '/api/log-error' && method === 'POST') {
    // [AUDIT FIX] throttle như logEvent — trước đây tạo key KV MỚI mỗi request không giới hạn
    // [FIX ai-admin-log-throttle] bucket RIÊNG 'elrl:' — trước đây dùng chung 'rl:' với /api/event +
    //   /api/feedback: phiên hỏi AI dày (mỗi lượt log ai_question/ai_chat) cạn bucket 30/phút/IP
    //   chung ⇒ log-error tự ghi của AI bị 429 nuốt im. Cap 30/phút/IP giữ nguyên cho bucket mới.
    // [FIX admin-public-kv-uncatch] throttle best-effort như /api/feedback: cặp get/put nằm NGOÀI
    //   try phía dưới nên KV hỏng sẽ ném lỗi ra ngoài route → worker 500. Bọc guard riêng:
    //   KV lỗi → cho qua (telemetry không chặn user), không exception thoát route.
    try {
      const _elrk = 'elrl:' + clientIP(request) + ':' + Math.floor(Date.now() / 60000);
      const _elc = parseInt((env.ADMIN_KV && await env.ADMIN_KV.get(_elrk)) || '0', 10);
      if (_elc >= 30) return json({ ok: false, err: 'rate_limited' }, 429);
      if (env.ADMIN_KV) await env.ADMIN_KV.put(_elrk, String(_elc + 1), { expirationTtl: 120 });
    } catch (e) { /* throttle → cho qua */ }
    try {
      const raw = await request.text();
      if (raw.length > 16 * 1024) return json({ ok: false, err: 'payload quá lớn' }, 413);
      const body = JSON.parse(raw || '{}');
      const id = 'err:' + Date.now() + ':' + Math.random().toString(36).slice(2, 8);
      const entry = JSON.stringify({ ..._capEventData(body), ts: new Date().toISOString(), ip: clientIP(request) });
      if (env.ADMIN_KV) await env.ADMIN_KV.put(id, entry, { expirationTtl: 86400 * 30 });
      return json({ ok: true, id });
    } catch (e) { logErr('admin:/api/log-error', e); return json({ ok: false, error: e.message }, 500); } // [harden-worker-structured-log]
  }
  // [loop 1380] /api/inbox — user poll tin nhắn admin inject (can thiệp chat real-time)
  // [FIX admin-public-kv-uncatch] client poll route public này mỗi vài giây — KV hỏng (get/delete
  //   throw) phải trả {message:null} (client src/main.js coi message:null là no-op) thay vì
  //   exception thoát route thành uncaught-500 HTML.
  if (path === '/api/inbox' && method === 'GET') {
    try {
      const sid = url.searchParams.get('sid');
      if (!sid || !env.ADMIN_KV) return json({ message: null });
      const key = 'inbox:' + String(sid).slice(0, 64);
      const raw = await env.ADMIN_KV.get(key);
      if (raw) {
        await env.ADMIN_KV.delete(key); // one-shot delivery
        try { return json({ message: JSON.parse(raw) }); } catch (e) { return json({ message: null }); }
      }
      return json({ message: null });
    } catch (e) { return json({ message: null }); }
  }

  // [loop 1351] GET /api/ai-config (public) — frontend biết AI config admin đặt
  if (path === '/api/ai-config' && method === 'GET') {
    let config = {};
    try { const raw = env.ADMIN_KV ? await env.ADMIN_KV.get('ai:config') : null; config = raw ? JSON.parse(raw) : {}; } catch (e) {}
    // [FIX admin-public-kv-uncatch] isFreeAiEnabled đọc KV có thể throw (KV hỏng) → mặc định bật
    //   (true, đúng default khi chưa có KV). Guard ở điểm gọi — không sửa isFreeAiEnabled vì nó
    //   còn được dùng ở đường /zai (index.js), giữ nguyên hành vi của route đó.
    let freeEnabled = true;
    try { freeEnabled = await isFreeAiEnabled(env); } catch (e) {}
    return json({ mode: config.mode || 'free', endpoint: config.endpoint || '', hasKey: !!(config.apiKey || config.zaiKey || (Array.isArray(config.freePool) && config.freePool.length)), model: config.model || '', freeEnabled });
  }

  // [AUDIT FIX] /api/* không khớp route → 405 JSON (trước đây rơi xuống SPA fallback trả HTML 200,
  //   che giấu lỗi client + sai status code)
  if (path.startsWith('/api/')) return json({ ok: false, err: 'method not allowed' }, 405);

  // [AUDIT FIX] admin panel ẨN — env.ADMIN_PATH (wrangler secret) → /<path> thay vì /admin công khai
  //   (scanner không biết panel ở đâu; token vẫn là lớp bảo vệ chính). Mặc định 'admin' khi chưa đặt.
  const ap = adminPath(env);
  // [FIX] normalize trailing slash — run_worker_first:false + html_handling:auto-trailing-slash
  //   redirect /panel → /panel/ → path mismatch → dashboard không render
  if (path.endsWith('/') && path.length > 1) path = path.replace(/\/+$/, '');
  const apDash = '/' + ap + '/';
  if (path === '/' + ap || path === apDash.slice(0, -1) || path.startsWith(apDash)) {
    // POST /<path>/setup {token, key} — bootstrap 1 lần. [AUDIT FIX] trước đây AI-anonymous claim race:
    //   deploy mới chưa ai setup → kẻ đầu tiên hit /admin/setup chiếm panel (đọc PII, tắt AI, chèn chat).
    //   Nay BẮT BUỘC khớp secret ADMIN_SETUP_KEY (wrangler secret put ADMIN_SETUP_KEY <key>); chưa đặt → đóng.
    if (path === apDash + 'setup' && method === 'POST') {
      if (!env.ADMIN_SETUP_KEY) return json({ ok: false, err: 'Admin chưa kích hoạt: chạy `wrangler secret put ADMIN_SETUP_KEY <key>` rồi POST /' + ap + '/setup {key, token}.' }, 403);
      const _sip = clientIP(request);
      const _sk = 'setup:' + _sip + ':' + Math.floor(Date.now() / 300000);
      const _sc = parseInt((env.ADMIN_KV && await env.ADMIN_KV.get(_sk)) || '0', 10);
      if (_sc >= 5) return json({ ok: false, err: 'Quá nhiều lần thử — chờ 5 phút.' }, 429);
      if (env.ADMIN_KV) await env.ADMIN_KV.put(_sk, String(_sc + 1), { expirationTtl: 300 });
      const existing = env.ADMIN_TOKEN || (env.ADMIN_KV && await env.ADMIN_KV.get('admin:token'));
      if (existing) return json({ ok: false, err: 'Token đã đặt rồi — dùng /' + ap + '?token=<token>' }, 403);
      const body = await request.json().catch(() => ({}));
      if (String(body && body.key) !== env.ADMIN_SETUP_KEY) return json({ ok: false, err: 'Setup key sai.' }, 403);
      const t = body && body.token && String(body.token).length >= 8 ? String(body.token) : null;
      if (!t) return json({ ok: false, err: 'Cần body {token: "..."} độ dài ≥ 8 ký tự' }, 400);
      if (env.ADMIN_KV) await env.ADMIN_KV.put('admin:token', t);
      await auditLog(env, request, 'admin_token_bootstrap', { from: _sip });
      return json({ ok: true, msg: 'Đã đặt. Mở /' + ap + '?token=<token>' });
    }
    const ck = (request.headers.get('Cookie') || '').match(/btu_admin=([^;]+)/);
    const token = request.headers.get('X-Admin-Token') || url.searchParams.get('token') || (ck ? decodeURIComponent(ck[1]) : '') || '';
    const expected = env.ADMIN_TOKEN || (env.ADMIN_KV && await env.ADMIN_KV.get('admin:token')) || '';
    if (!expected) return json({ ok: false, err: 'Chưa đặt token admin. Cấu hình ADMIN_SETUP_KEY rồi POST /' + ap + '/setup {key, token} lần đầu.', needSetup: true }, 401);
    if (!(await safeEqual(token, expected))) {
      // [loop 1351] rate-limit failed auth (chống brute-force token): 10 fail / 5ph / IP
      const fk = 'fail:' + clientIP(request);
      const fc = parseInt((env.ADMIN_KV && await env.ADMIN_KV.get(fk)) || '0', 10);
      if (fc >= 10) return new Response('Too many failed attempts — thử lại sau 5 phút', { status: 429 });
      if (env.ADMIN_KV) await env.ADMIN_KV.put(fk, String(fc + 1), { expirationTtl: 300 });
      return new Response('Unauthorized', { status: 401 });
    }
    // [loop 1364] auth thành công → clear fail counter IP này (user hợp lệ không bị lock cumulate)
    if (env.ADMIN_KV) env.ADMIN_KV.delete('fail:' + clientIP(request)).catch(function () {});
    // [loop 1364] session cookie — auth lần đầu (URL/header token) → set cookie HttpOnly+Secure.
    //   Reload /<path> (URL đã strip token khỏi history) vẫn work qua cookie. URL sạch + reload OK.
    if (path === '/' + ap || path === apDash.slice(0, -1)) {
      const _d = adminDashboard(env);
      const _h = new Headers(_d.headers);
      _h.append('Set-Cookie', 'btu_admin=' + encodeURIComponent(expected) + '; Path=/' + ap + '; HttpOnly; Secure; SameSite=Strict; Max-Age=86400');
      return new Response(_d.body, { status: _d.status, headers: _h });
    }
    // Hàng đợi duyệt báo cáo vi phạm của phòng nhiều người (VC-037): GET danh sách, POST {id} đánh dấu đã xử lý
    if (path === apDash + 'api/mmo-reports' && env.ADMIN_KV) {
      let q = []; try { q = JSON.parse((await env.ADMIN_KV.get('mmo:reports')) || '[]'); } catch (e) { q = []; }
      if (method === 'POST') {
        const b = await request.json().catch(() => ({}));
        const it = q.find((x) => x.id === String(b.id || ''));
        if (!it) return json({ ok: false, err: 'Không có báo cáo này.' }, 404);
        it.done = true; it.doneAt = Date.now(); it.note = String(b.note || '').slice(0, 200);
        await env.ADMIN_KV.put('mmo:reports', JSON.stringify(q), { expirationTtl: 30 * 86400 });
        await auditLog(env, request, 'mmo_report_done', { id: it.id });
        return json({ ok: true });
      }
      return json({ ok: true, open: q.filter((x) => !x.done).length, reports: q });
    }
    if (path === apDash + 'api/stats') { try { return await adminStats(env, url); } catch (e) { logErr('admin:/api/stats', e); return json({ error: e.message }, 500); } } // [harden-worker-structured-log] scope strip prefix ẩn apDash
    // Kinh tế Phần II (§20.3): dòng tiền bơm / hút, giá tham chiếu, quán; hàng đợi duyệt lời luận thầy mệnh lý (§14.4 lớp 2)
    // [FIX admin-public-kv-uncatch] DO Economy (RPC ec.call) lỗi/treo → shape thành JSON {ok:false} 502
    //   thay vì exception thoát route thành 500 HTML. Chỉ reshape lỗi — KHÔNG đổi tham số/ý nghĩa
    //   ec.call, route vẫn token-gated nguyên trạng, không đụng worker/economy.js.
    if (path === apDash + 'api/econ' && env.ECONOMY) {
      const ec = env.ECONOMY.get(env.ECONOMY.idFromName('economy'));
      try {
        if (method === 'POST') { const b = await request.json().catch(() => ({})); return json(await ec.call('dv_review', '_admin', { id: String(b.id || ''), fraud: !!b.fraud }, { admin: true })); }
        const [stats, queue] = await Promise.all([ec.call('stats', '_admin', {}, { admin: true }), ec.call('dv_review', '_admin', {}, { admin: true })]);
        return json({ ok: true, stats, queue: queue.queue || [] });
      } catch (e) { return json({ ok: false, err: e && e.message ? String(e.message) : 'economy unavailable' }, 502); }
    }
    // [R46] admin xem error log (AI tự log khi luận sai)
    if (path === apDash + 'api/error-log' && method === 'GET') {
      try {
        const list = env.ADMIN_KV ? await env.ADMIN_KV.list({ prefix: 'err:', limit: 100 }) : { keys: [] };
        const errors = [];
        for (const k of list.keys) { const v = await env.ADMIN_KV.get(k.name); if (v) errors.push(JSON.parse(v)); }
        return json({ count: errors.length, errors: errors.sort((a, b) => (b.ts || '').localeCompare(a.ts || '')) });
      } catch (e) { logErr('admin:/api/error-log', e); return json({ error: e.message }, 500); } // [harden-worker-structured-log]
    }
    // [NEO-CHECKER] admin xem neo accuracy stats — aggregate từ events:log (+ baseline KV)
    if (path === apDash + 'api/neo-stats' && method === 'GET') {
      try {
        const logRaw = env.ADMIN_KV ? await env.ADMIN_KV.get('events:log') : null;
        let baseline = null;
        try { const bRaw = env.ADMIN_KV ? await env.ADMIN_KV.get('neo:baseline') : null; if (bRaw) baseline = JSON.parse(bRaw); } catch (e) {}
        let events = []; try { events = logRaw ? JSON.parse(logRaw) : []; } catch (e) {}
        const chats = events.filter((e) => e.type === 'ai_chat' && e.data && e.data.source === 'ai' && e.data.neoScore != null);
        // [CHIP_SOFT 31/12] KPI neo thống nhất với chip user thấy — main.js _neoDisp:
        //   hasRedFlag = hard.some(c => c && c.severity === 'critical'), đếm «điểm lệch» theo HARD.
        //   Sự kiện có neoConflictsHard (mảng) → redFlag/conflicts/conflictTypes theo HARD +
        //   softConflicts (số soft); sự kiện CŨ (chỉ neoHasRedFlag/neoConflicts) → logic cũ nguyên vẹn.
        const scored = chats.map((e) => {
          const d = e.data || {};
          const hard = Array.isArray(d.neoConflictsHard) ? d.neoConflictsHard : null;
          const soft = Array.isArray(d.neoConflictsSoft) ? d.neoConflictsSoft : [];
          return {
            ts: e.ts, ip: e.ip, score: d.neoScore,
            redFlag: hard ? hard.some((c) => c && c.severity === 'critical') : !!d.neoHasRedFlag,
            q: (d.q || '').slice(0, 100),
            conflicts: hard || d.neoConflicts || [],
            softConflicts: hard ? soft.length : undefined, // undefined → JSON bỏ field (sự kiện cũ không có)
            checked: d.neoChecked || 0,
          };
        });
        const scores = scored.map((x) => x.score).filter((x) => x != null);
        const avg = scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : null;
        const dist = { ge90: scores.filter((x) => x >= 90).length, '70_89': scores.filter((x) => x >= 70 && x < 90).length, lt70: scores.filter((x) => x < 70).length };
        const redFlags = scored.filter((x) => x.redFlag);
        const now = Date.now(); const trend = [];
        for (let i = 6; i >= 0; i--) { const dStart = now - i * 86400000; const dEnd = dStart - 86400000; const dayScores = scored.filter((x) => x.ts <= dStart && x.ts > dEnd).map((x) => x.score); trend.push({ day: new Date(dStart).toISOString().slice(0, 10), avg: dayScores.length ? Math.round(dayScores.reduce((a, b) => a + b, 0) / dayScores.length) : null, count: dayScores.length }); }
        const confTypes = {};
        for (const x of scored) for (const c of x.conflicts) { try { const co = typeof c === 'string' ? JSON.parse(c) : c; if (co && co.type) confTypes[co.type] = (confTypes[co.type] || 0) + 1; } catch (e) {} }
        return json({ totalScored: scored.length, avgScore: avg, distribution: dist, redFlagCount: redFlags.length, trend, conflictTypes: confTypes, recentConflicts: scored.filter((x) => x.conflicts.length).slice(0, 20), baseline: baseline });
      } catch (e) { logErr('admin:/api/neo-stats', e); return json({ error: e.message }, 500); } // [harden-worker-structured-log]
    }
    if (path === apDash + 'api/ai' && method === 'POST') return adminToggleAi(env, request);
    if (path === apDash + 'api/ai-free' && method === 'POST') return adminToggleFreeAi(env, request);
    if (path === apDash + 'api/free-test' && method === 'POST') { try { return await adminFreeTest(env, request); } catch (e) { logErr('admin:/api/free-test', e); return json({ ok: false, err: e.message }, 500); } } // [harden-worker-structured-log]
    if (path === apDash + 'api/token' && method === 'POST') return adminChangeToken(env, request);
    if (path === apDash + 'api/export' && method === 'GET') return adminExport(env);
    // [REALTIME 3s] endpoint NHẸ cho poll realtime bảng «Sự kiện gần đây»: đọc THẲNG KV events:log
    //   (KHÔNG qua cache:stats → event mới thấy NGAY, không cần nocache), trả đúng lite mapping
    //   của /api/stats (:eventsLite) nhưng KHÔNG KPI / KHÔNG byIp / KHÔNG toàn bộ log.
    //   Lý do tồn tại: trước đây setInterval(load,3000) fetch cả events:log multi-MB → Chrome treo
    //   ([AUDIT FIX PERF]). Endpoint này chỉ slice ≤200 events → payload ~vài chục KB, an toàn poll 3s.
    if (path === apDash + 'api/events/recent' && method === 'GET') {
      try {
        let limit = parseInt(url.searchParams.get('limit') || '100', 10);
        if (!Number.isFinite(limit) || limit <= 0) limit = 100;
        if (limit > 200) limit = 200;
        const logRaw = env.ADMIN_KV ? await env.ADMIN_KV.get('events:log') : null;
        let events = []; try { events = logRaw ? JSON.parse(logRaw) : []; } catch (e) { events = []; } // corrupt → trả rỗng (self-heal như các route đọc log khác)
        const recent = events.slice(0, limit).map(function (e) {
          return { ts: e.ts, type: e.type, ip: e.ip, country: e.country, city: e.city, data: e.data || {} };
        });
        return json({ ok: true, now: Date.now(), events: recent });
      } catch (e) { logErr('admin:/api/events/recent', e); return json({ ok: false, err: e.message }, 500); } // [harden-worker-structured-log]
    }
    if (path === apDash + 'api/events' && method === 'GET') {
      const type = url.searchParams.get('type');
      const limit = Math.min(parseInt(url.searchParams.get('limit') || '200', 10), 200);
      const logRaw = env.ADMIN_KV ? await env.ADMIN_KV.get('events:log') : null;
      let events = []; try { events = logRaw ? JSON.parse(logRaw) : []; } catch (e) {}
      const filtered = type ? events.filter((e) => e.type === type) : events;
      return json({ events: filtered.slice(0, limit), total: filtered.length });
    }
    // [loop 1365] visitor detail — click IP → load HẾT data 1 visitor (timeline/charts/chats/device, không cap)
    if (path === apDash + 'api/visitor' && method === 'GET') {
      const ip = url.searchParams.get('ip');
      if (!ip) return json({ ok: false, err: 'Cần ?ip=' }, 400);
      const logRaw = env.ADMIN_KV ? await env.ADMIN_KV.get('events:log') : null;
      let events = []; try { events = logRaw ? JSON.parse(logRaw) : []; } catch (e) {}
      const ipEvents = events.filter(function (e) { return e.ip === ip; });
      if (!ipEvents.length) return json({ ok: false, err: 'Không có data cho IP ' + ip }, 404);
      ipEvents.sort(function (a, b) { return a.ts - b.ts; });
      const last = ipEvents[ipEvents.length - 1];
      const charts = ipEvents.filter(function (e) { return e.type === 'chart'; }).map(function (e) { return e.data || {}; });
      const questions = ipEvents.filter(function (e) { return e.type === 'ai_question'; }).map(function (e) { return (e.data && e.data.q) || ''; });
      const chats = ipEvents.filter(function (e) { return e.type === 'ai_chat'; }).map(function (e) { return { ts: e.ts, q: (e.data && e.data.q) || '', response: (e.data && e.data.response) || '', source: (e.data && e.data.source) || '', durationMs: (e.data && e.data.durationMs) || null, rounds: (e.data && e.data.rounds) || 0, bailed: (e.data && e.data.bailed) || null }; });
      const visits = ipEvents.filter(function (e) { return e.type === 'visit'; }).length;
      const clicks = ipEvents.filter(function (e) { return e.type === 'click'; }).map(function (e) { return { id: (e.data && e.data.id) || '', ts: e.ts }; });
      const refEv = ipEvents.find(function (e) { return e.type === 'visit' && e.data && e.data.ref; });
      var sidEv = ipEvents.filter(function (e) { return e.data && e.data.sid; }).slice(-1)[0];
      return json({ ok: true, ip: ip, sid: (sidEv && sidEv.data && sidEv.data.sid) || '', country: last.country || '', city: last.city || '', ua: last.ua || '', device: parseUA(last.ua), firstTs: ipEvents[0].ts, lastTs: last.ts, count: ipEvents.length, visits: visits, referrer: (refEv && refEv.data && refEv.data.ref) || '', charts: charts, questions: questions, chats: chats, clicks: clicks, timeline: ipEvents.map(function (e) { return { ts: e.ts, type: e.type, data: e.data || {} }; }) });
    }
    if (path === apDash + 'api/notify' && method === 'POST') return adminNotifyConfig(env, request);
    if (path === apDash + 'api/ai-config' && method === 'POST') return adminAiConfigSet(env, request);
    if (path === apDash + 'api/free-pool' && method === 'POST') return adminFreePoolSet(env, request);
    // [loop 1380] admin inject message vào chat user (can thiệp real-time)
    if (path === apDash + 'api/inject' && method === 'POST') {
      const body = await request.json().catch(() => ({}));
      if (!body.sid || !body.text) return json({ ok: false, err: 'Cần {sid, text}' }, 400);
      if (!env.ADMIN_KV) return json({ ok: false, err: 'no store' }, 500);
      const msg = { ts: Date.now(), text: String(body.text).slice(0, 2000), from: 'admin' };
      await env.ADMIN_KV.put('inbox:' + String(body.sid).slice(0, 64), JSON.stringify(msg), { expirationTtl: 3600 });
      await auditLog(env, request, 'inject_msg', { sid: String(body.sid).slice(0, 16), len: msg.text.length });
      return json({ ok: true, msg: 'Đã gửi — user sẽ thấy trong chat (poll 8s)' });
    }
    if (path === apDash + 'api/ai-config' && method === 'GET') { try { return await adminAiConfigGet(env); } catch (e) { logErr('admin:/api/ai-config', e); return json({ error: e.message }, 500); } } // [harden-worker-structured-log]
    if (path === apDash + 'api/clear' && method === 'POST') {
      if (env.ADMIN_KV) {
        await env.ADMIN_KV.delete('events:log');
        await env.ADMIN_KV.delete('cache:stats');
        await env.ADMIN_KV.delete('cache:vdata');
        await env.ADMIN_KV.delete('free:log');
        for (const k of ['cnt:visit','cnt:chart','cnt:ai_question','cnt:ai_chat','cnt:error','cnt:all','cnt:free_calls','cnt:free_ok','cnt:free_err']) await env.ADMIN_KV.delete(k);
        // [loop 1352] cleanup dayagg + legacy daily:type keys (list + batch delete)
        for (const prefix of ['dayagg:', 'daily:', 'vnote:', 'vprof:']) {
          let cursor = undefined;
          do {
            const ls = await env.ADMIN_KV.list({ prefix, limit: 1000, cursor });
            await Promise.all(ls.keys.map((k) => env.ADMIN_KV.delete(k.name)));
            cursor = ls.list_complete ? undefined : ls.cursor;
          } while (cursor);
        }
      }
      await auditLog(env, request, 'clear_data', {});
      return json({ ok: true, msg: 'Events + counters + dayagg cleared' });
    }
    // [loop 1369] xóa events của 1 IP (dọn test pollution / spammer data hỏng)
    if (path === apDash + 'api/events-delete' && method === 'POST') {
      const body = await request.json().catch(() => ({}));
      if (!body.ip) return json({ ok: false, err: 'Cần {ip}' }, 400);
      if (!env.ADMIN_KV) return json({ ok: false, err: 'no store' }, 500);
      const logRaw = await env.ADMIN_KV.get('events:log');
      let evs = []; try { evs = logRaw ? JSON.parse(logRaw) : []; } catch (e) {}
      const before = evs.length;
      evs = evs.filter((e) => e.ip !== body.ip);
      const removed = before - evs.length;
      await env.ADMIN_KV.put('events:log', JSON.stringify(evs));
      await env.ADMIN_KV.delete('cache:stats');
      await env.ADMIN_KV.delete('vnote:' + body.ip); // [visitor-finder] dọn ghi chú theo IP luôn
      await auditLog(env, request, 'events_delete', { ip: body.ip, removed });
      return json({ ok: true, removed, msg: 'Đã xóa ' + removed + ' events của ' + body.ip });
    }
    // [visitor-finder] note + tag per visitor — bộ nhớ dài hạn admin «ai là ai». Lưu/xóa vnote:<ip>.
    if (path === apDash + 'api/note' && method === 'POST') {
      const body = await request.json().catch(() => ({}));
      const ip = String((body && body.ip) || '').slice(0, 64);
      if (!ip) return json({ ok: false, err: 'Cần {ip}' }, 400);
      const note = String((body && body.note) || '').slice(0, 500);
      const tags = Array.isArray(body && body.tags) ? body.tags.filter((t) => typeof t === 'string' && t.trim()).map((t) => t.trim().slice(0, 20)).slice(0, 10) : [];
      if (!note && !tags.length) await env.ADMIN_KV.delete('vnote:' + ip);
      // [AUDIT FIX PRIVACY] TTL 90 ngày cho ghi chú (khớp policy) — trước đây vĩnh viễn
      else await env.ADMIN_KV.put('vnote:' + ip, JSON.stringify({ note: note, tags: tags, ts: Date.now() }), { expirationTtl: TTL_EVENT });
      await env.ADMIN_KV.delete('cache:stats'); // note mới phải phản ánh ngay (bypass cache 60s)
      await env.ADMIN_KV.delete('cache:vdata'); // [PERF] rebuild vdata cache để note/tag mới hiện ngay
      await auditLog(env, request, 'visitor_note', { ip: ip, hasNote: !!note, tagCount: tags.length });
      return json({ ok: true });
    }
    if (path === apDash + 'api/block' && method === 'POST') {
      const body = await request.json().catch(() => ({}));
      if (body.ip && body.block) { await env.ADMIN_KV.put('block:' + body.ip, '1'); await auditLog(env, request, 'ip_block', { ip: body.ip, block: true }); return json({ ok: true, msg: 'Blocked ' + body.ip }); }
      if (body.ip && !body.block) { await env.ADMIN_KV.delete('block:' + body.ip); await auditLog(env, request, 'ip_block', { ip: body.ip, block: false }); return json({ ok: true, msg: 'Unblocked ' + body.ip }); }
      if (body.list) { const ks = await env.ADMIN_KV.list({ prefix: 'block:' }); return json({ blocked: ks.keys.map((k) => k.name.slice(6)) }); }
      return json({ ok: false, err: 'Cần {ip, block:true/false} hoặc {list:true}' }, 400);
    }
    if (path === apDash + 'api/audit' && method === 'GET') {
      let log = []; try { log = JSON.parse((await env.ADMIN_KV.get('audit:log')) || '[]'); } catch (e) {}
      return json({ audit: log });
    }
    return new Response('Not found', { status: 404 });
  }
  return null;
}

async function adminStats(env, url) {
  const nocache = url && url.searchParams.get('nocache');
  if (!nocache && env.ADMIN_KV) { const cached = await env.ADMIN_KV.get('cache:stats'); if (cached) { try { return json(JSON.parse(cached)); } catch (e) {} } }
  // [PERF FIX] đọc song song isAiEnabled + events:log
  const [ai, logRaw] = await Promise.all([
    isAiEnabled(env),
    env.ADMIN_KV ? env.ADMIN_KV.get('events:log') : Promise.resolve(null),
  ]);
  let events = [];
  try { events = logRaw ? JSON.parse(logRaw) : []; } catch (e) {}
  // [loop 1361] lọc test events (data.test/audit/xss + q chứa 'audit test') ra khỏi stats
  //   — production sạch. (Raw /admin/api/events vẫn trả tất cả, cho audit self-check.)
  events = events.filter((e) => !(e.data && (e.data.test || e.data.audit || e.data.xss || (typeof e.data.q === 'string' && e.data.q.indexOf('audit test') >= 0))));
  // [PERF FIX] đọc 6 counters song song + get helper cho free/feedback (500 fix)
  const _cnt = env.ADMIN_KV ? await Promise.all([
    env.ADMIN_KV.get('cnt:visit'), env.ADMIN_KV.get('cnt:chart'), env.ADMIN_KV.get('cnt:ai_question'),
    env.ADMIN_KV.get('cnt:ai_chat'), env.ADMIN_KV.get('cnt:error'), env.ADMIN_KV.get('cnt:all'),
    env.ADMIN_KV.get('cnt:ai_chat_ok'), // [FIX admin-ai-kpi-window] all-time ok-chats — tử số cùng cửa sổ all-time với mẫu số
  ]) : [null,null,null,null,null,null,null];
  const totals = { visit: parseInt(_cnt[0]||'0',10), chart: parseInt(_cnt[1]||'0',10), ai_question: parseInt(_cnt[2]||'0',10), ai_chat: parseInt(_cnt[3]||'0',10), error: parseInt(_cnt[4]||'0',10), all: parseInt(_cnt[5]||'0',10), ai_chat_ok: parseInt(_cnt[6]||'0',10) };
  const get = async (k) => parseInt((env.ADMIN_KV ? await env.ADMIN_KV.get(k) : null) || '0', 10);
  const ips = new Set(events.map((e) => e.ip));
  // [loop 1351] byIp — group events theo visitor (đúng nhu cầu «người nào xem gì hỏi gì»)
  const byIp = {};
  for (const e of events) {
    const ip = e.ip || '?';
    if (!byIp[ip]) byIp[ip] = { ip, country: e.country || '', city: e.city || '', ua: (e.ua || '').slice(0, 80), device: parseUA(e.ua).label, count: 0, visits: 0, charts: [], questions: [], chats: [], timeline: [], firstTs: e.ts, lastTs: 0 };
    const g = byIp[ip];
    g.count++;
    g.timeline.push({ ts: e.ts, type: e.type, data: e.data || {} });
    if (e.type === 'visit') g.visits++;
    else if (e.type === 'chart') g.charts.push(e.data || {});
    else if (e.type === 'ai_question') g.questions.push((e.data && e.data.q) || '');
    else if (e.type === 'ai_chat') g.chats.push({ q: (e.data && e.data.q) || '', response: (e.data && e.data.response) || '', source: (e.data && e.data.source) || '', durationMs: (e.data && e.data.durationMs) || null, rounds: (e.data && e.data.rounds) || 0, bailed: (e.data && e.data.bailed) || null, detail: (e.data && e.data.detail) || null, ts: e.ts });
    if (e.ts > g.lastTs) g.lastTs = e.ts;
    if (e.ts < g.firstTs) g.firstTs = e.ts;
  }
  const byIpArr = Object.values(byIp).sort((a, b) => b.lastTs - a.lastTs).map(function(v) {
    // [loop 1351 perf] truncate timeline to last 15 events (reduce response size)
    if (v.timeline && v.timeline.length > 15) v.timeline = v.timeline.slice(0, 15);
    return v;
  });
  // [visitor-finder] load notes (vnote:<ip>) + durable profiles (vprof:<chartkey>) + tag cloud;
  //   đính kèm note/tags/name/returning vào mỗi byIp entry (cho filter/search client-side).
  let notesMap = {}, profiles = [], tagCloud = [];
  if (env.ADMIN_KV) {
    // [PERF] cache 30s (cache:vdata) — dashboard poll stats mỗi 3s nocache=1; nếu list+get tất cả
    //   notes/profiles mỗi lần → chậm (hồi quy tốc độ). notes đổi hiếm → cache an toàn. Note save
    //   busts cache:vdata; chart+name upsert vprof: → hiện trong ≤30s (cache miss rebuild).
    let vdata = null;
    try { const _c = await env.ADMIN_KV.get('cache:vdata'); if (_c) vdata = JSON.parse(_c); } catch (e) {}
    if (!vdata) {
      const [nl, pl] = await Promise.all([ env.ADMIN_KV.list({ prefix: 'vnote:', limit: 1000 }), env.ADMIN_KV.list({ prefix: 'vprof:', limit: 1000 }) ]);
      const nRaw = await Promise.all(nl.keys.map((k) => env.ADMIN_KV.get(k.name)));
      nl.keys.forEach((k, i) => { try { notesMap[k.name.slice(6)] = JSON.parse(nRaw[i] || '{}'); } catch (e) {} });
      const pRaw = await Promise.all(pl.keys.map((k) => env.ADMIN_KV.get(k.name)));
      pl.keys.forEach((k, i) => { try { const p = JSON.parse(pRaw[i] || '{}'); if (p && p.name) profiles.push(p); } catch (e) {} });
      const _tc = {};
      for (const nip in notesMap) (notesMap[nip].tags || []).forEach((t) => { _tc[t] = (_tc[t] || 0) + 1; });
      tagCloud = Object.entries(_tc).map(([t, n]) => ({ tag: t, count: n })).sort((a, b) => b.count - a.count);
      try { await env.ADMIN_KV.put('cache:vdata', JSON.stringify({ notesMap: notesMap, profiles: profiles, tagCloud: tagCloud }), { expirationTtl: 30 }); } catch (e) {}
    } else {
      notesMap = vdata.notesMap || {}; profiles = vdata.profiles || []; tagCloud = vdata.tagCloud || [];
    }
  }
  byIpArr.forEach((v) => {
    const n = notesMap[v.ip] || {};
    v.note = n.note || ''; v.tags = n.tags || []; v.noteTs = n.ts || 0;
    const namedChart = (v.charts || []).find((c) => c && c.name);
    v.name = namedChart ? namedChart.name : '';
    v.returning = new Date(v.firstTs).toISOString().slice(0, 10) !== new Date(v.lastTs).toISOString().slice(0, 10);
  });
  profiles.sort((a, b) => (b.lastTs || 0) - (a.lastTs || 0));
  // [loop 1351] top countries (geo distribution)
  const ctry = {};
  for (const e of events) { const c = e.country || '?'; ctry[c] = (ctry[c] || 0) + 1; }
  const topCountries = Object.entries(ctry).map(([c, n]) => ({ country: c, count: n })).sort((a, b) => b.count - a.count);
  // top AI questions (insight mối quan tâm user)
  const qmap = {};
  for (const e of events) { if (e.type === 'ai_question' && e.data && e.data.q) { const q = String(e.data.q).slice(0, 80); qmap[q] = (qmap[q] || 0) + 1; } }
  const topQuestions = Object.entries(qmap).map(([q, n]) => ({ q, count: n })).sort((a, b) => b.count - a.count).slice(0, 10);
  // [loop 1351] top clicks — feature nào được dùng nhiều nhất
  const clickMap = {};
  for (const e of events) { if (e.type === 'click' && e.data && e.data.id) { clickMap[e.data.id] = (clickMap[e.data.id] || 0) + 1; } }
  const topClicks = Object.entries(clickMap).map(([id, n]) => ({ id, count: n })).sort((a, b) => b.count - a.count).slice(0, 10);
  // [loop 1351] top referrers — nguồn traffic (FB/Google/direct)
  const refmap = {};
  for (const e of events) {
    if (e.type === 'visit' && e.data) {
      var ref = e.data.ref || '';
      try { ref = new URL(ref).hostname.replace(/^www\./, ''); } catch (_) { ref = ref ? ref.slice(0, 50) : '(direct)'; }
      ref = ref || '(direct)';
      refmap[ref] = (refmap[ref] || 0) + 1;
    }
  }
  const topReferrers = Object.entries(refmap).map(([r, n]) => ({ referrer: r, count: n })).sort((a, b) => b.count - a.count).slice(0, 10);
  // [loop 1351] referrer conversion — traffic source nào convert tốt nhất (visit → chart)
  const refConv = {};
  for (const ip in byIp) {
    const v = byIp[ip];
    const visitEv = v.timeline && v.timeline.find((t) => t.type === 'visit' && t.data && t.data.ref);
    let ref = '(direct)';
    if (visitEv && visitEv.data.ref) { try { ref = new URL(visitEv.data.ref).hostname.replace(/^www\./, ''); } catch (_) { ref = visitEv.data.ref.slice(0, 30); } }
    if (!refConv[ref]) refConv[ref] = { visits: 0, charts: 0, questions: 0 };
    refConv[ref].visits++;
    if (v.charts.length > 0) refConv[ref].charts++;
    if (v.questions.length > 0) refConv[ref].questions++;
  }
  const referrerConversion = Object.entries(refConv).map(([r, d]) => ({ referrer: r, visits: d.visits, charts: d.charts, questions: d.questions, chartRate: d.visits ? Math.round((d.charts / d.visits) * 100) : 0 })).sort((a, b) => b.visits - a.visits);
  // [loop 1351] device breakdown
  const devCount = { iPhone: 0, Android: 0, Windows: 0, Mac: 0, iPad: 0, other: 0 };
  for (const e of events) {
    const ua = (e.ua || '').toLowerCase();
    if (/iphone/.test(ua)) devCount.iPhone++;
    else if (/ipad/.test(ua)) devCount.iPad++;
    else if (/android/.test(ua)) devCount.Android++;
    else if (/windows/.test(ua)) devCount.Windows++;
    else if (/mac/.test(ua)) devCount.Mac++;
    else devCount.other++;
  }
  const devices = Object.entries(devCount).filter(([, n]) => n > 0).map(([d, n]) => ({ device: d, count: n })).sort((a, b) => b.count - a.count);
  // [loop 1351] hourly activity (giờ VN — UTC+7) — biết giờ user active nhất
  const hourly = new Array(24).fill(0);
  for (const e of events) {
    if (e.type === 'visit' && !/bot|crawl|spider|facebookexternalhit|googleweblight|preview|semrush|ahrefs|dataforseo|pingdom|uptime/i.test(e.ua || '')) {
      const h = (new Date(e.ts).getUTCHours() + 7) % 24;
      hourly[h]++;
    }
  }
  // [loop 1351] session tracking — group events per IP (gap >30min = new session)
  const ipTs = {}; const ipDays = {};
  for (const e of events) { const ip = e.ip || '?'; if (!ipTs[ip]) ipTs[ip] = []; ipTs[ip].push(e.ts); const d2 = new Date(e.ts).toISOString().slice(0,10); if (!ipDays[ip]) ipDays[ip] = new Set(); ipDays[ip].add(d2); }
  let totalSessions = 0; const dur = [];
  for (const ip of Object.keys(ipTs)) {
    const arr = ipTs[ip].sort((a, b) => a - b);
    let start = arr[0], prev = arr[0];
    for (let i = 1; i < arr.length; i++) {
      if (arr[i] - prev > 30 * 60 * 1000) { totalSessions++; dur.push(prev - start); start = arr[i]; }
      prev = arr[i];
    }
    totalSessions++; dur.push(prev - start);
  }
  const avgSessionMin = dur.length ? Math.round(dur.reduce((a, b) => a + b, 0) / dur.length / 60000) : 0;
  // [loop 1351 perf] daily — tính TỪ events (0 KV gets thêm)
  const dailyMap = {};
  for (let i = 6; i >= 0; i--) { const d = new Date(Date.now() - i * 86400000).toISOString().slice(0, 10); dailyMap[d] = { date: d, visit: 0, chart: 0, ai_question: 0 }; }
  for (const e of events) { const d = new Date(e.ts).toISOString().slice(0, 10); if (dailyMap[d]) { if (e.type === 'visit') dailyMap[d].visit++; else if (e.type === 'chart') dailyMap[d].chart++; else if (e.type === 'ai_question') dailyMap[d].ai_question++; } }
  const daily = Object.values(dailyMap);
  // [loop 1352] 30-day trend từ dayagg (retention dài — events:log chỉ giữ recent 1500).
  //   Promise.all → 30 KV get song song (stats cached 60s nên chấp nhận được).
  const trend30 = [];
  for (let i = 29; i >= 0; i--) trend30.push(new Date(Date.now() - i * 86400000).toISOString().slice(0, 10));
  const trendRaw = await Promise.all(trend30.map((d) => env.ADMIN_KV.get('dayagg:' + d)));
  const trend = trend30.map(function (d, i) {
    var a = {}; try { a = trendRaw[i] ? JSON.parse(trendRaw[i]) : {}; } catch (e) {}
    return { date: d, visit: a.visit || 0, chart: a.chart || 0, ai_question: a.ai_question || 0, ai_chat: a.ai_chat || 0, error: a.error || 0, all: a.all || 0, free_calls: a.free_calls || 0, free_err: a.free_err || 0 };
  });
  // [loop 1352] AI latency — durationMs aggregation (admin thấy AI chậm hay nhanh).
  //   156589ms (2.6 phút) là outlier nghiêm trọng — trước đây invisible.
  //   [FIX admin-ai-kpi-error-source] tách lượt ai_chat LỖI (source:'error' — Dừng/đổi lá/lỗi)
  //   khỏi KPI hoàn tất + độ trễ: trước đây đếm thô mọi nguồn → 2 lượt abort 0,8s phóng «tỉ lệ
  //   hoàn tất AI» lên >100% (cnt:ai_chat gộp lỗi) và kéo avg/P95 xuống như AI nhanh lên.
  //   Tính từ events trong blob (cnt:ai_chat không phân biệt nguồn); aiErrors = số lượt lỗi trong
  //   cửa sổ events (blob 1500) để admin thấy riêng.
  const aiChatsOk = events.filter((e) => e.type === 'ai_chat' && (!e.data || e.data.source !== 'error'));
  const aiErrors = events.reduce((n, e) => (e.type === 'ai_chat' && e.data && e.data.source === 'error' ? n + 1 : n), 0);
  const durs = aiChatsOk.filter((e) => e.data && e.data.durationMs).map((e) => e.data.durationMs);
  const dSorted = durs.slice().sort((a, b) => a - b);
  const aiLatency = durs.length ? {
    count: durs.length,
    avgMs: Math.round(durs.reduce((a, b) => a + b, 0) / durs.length),
    p95Ms: dSorted[Math.min(dSorted.length - 1, Math.floor(dSorted.length * 0.95))],
    maxMs: dSorted[dSorted.length - 1],
    bailCount: events.filter((e) => e.type === 'ai_chat' && e.data && e.data.bailed).length,
  } : null;
  // [loop 1357] free glm-5.2 usage stats (calls ok/err + today + top IP + recent)
  let freeLog = []; try { freeLog = JSON.parse((await env.ADMIN_KV.get('free:log')) || '[]'); } catch (e) {}
  const freeByIp = {};
  for (const fe of freeLog) { if (fe.ip) freeByIp[fe.ip] = (freeByIp[fe.ip] || 0) + 1; }
  const freeTopIps = Object.entries(freeByIp).map(([ip, n]) => ({ ip, count: n })).sort((a, b) => b.count - a.count).slice(0, 10);
  const _todayStr = new Date().toISOString().slice(0, 10);
  const freeUsage = {
    enabled: await isFreeAiEnabled(env),
    calls: await get('cnt:free_calls'),
    ok: await get('cnt:free_ok'),
    err: await get('cnt:free_err'),
    today: (trend.find((t) => t.date === _todayStr) || {}).free_calls || 0,
    topIps: freeTopIps,
  };
  // [loop 1366] Mệnh cách aggregate — tổng hợp «số mệnh» tập thể những người lập lá số.
  //   score từ R.synthesis.score (0-100) — frontend log khi submit chart.
  const scored = events.filter((e) => e.type === 'chart' && e.data && e.data.score != null);
  const scores = scored.map((e) => e.data.score);
  const sSorted = scores.slice().sort((a, b) => a - b);
  const dGrades = {}, dPat = {}, dFort = {};
  let strongCnt = 0, yongMap = {};
  scored.forEach((e) => {
    if (e.data.grade) dGrades[e.data.grade] = (dGrades[e.data.grade] || 0) + 1;
    if (e.data.patternQ) dPat[e.data.patternQ] = (dPat[e.data.patternQ] || 0) + 1;
    if (e.data.fortune) dFort[e.data.fortune] = (dFort[e.data.fortune] || 0) + 1;
    if (e.data.strong) strongCnt++;
    if (e.data.yong) yongMap[e.data.yong] = (yongMap[e.data.yong] || 0) + 1;
  });
  const destiny = scores.length ? {
    count: scores.length,
    avg: Math.round(scores.reduce((a, b) => a + b, 0) / scores.length),
    min: sSorted[0], max: sSorted[sSorted.length - 1],
    median: sSorted[Math.floor(sSorted.length / 2)],
    p25: sSorted[Math.min(sSorted.length - 1, Math.floor(sSorted.length * 0.25))],
    p75: sSorted[Math.min(sSorted.length - 1, Math.floor(sSorted.length * 0.75))],
    strongRate: Math.round((strongCnt / scores.length) * 100),
    grades: Object.entries(dGrades).map(([g, n]) => ({ grade: g, count: n })).sort((a, b) => b.count - a.count),
    patternQs: Object.entries(dPat).map(([q, n]) => ({ q, count: n })).sort((a, b) => b.count - a.count),
    fortunes: Object.entries(dFort).map(([f, n]) => ({ f, count: n })).sort((a, b) => b.count - a.count).slice(0, 5),
    yongs: Object.entries(yongMap).map(([y, n]) => ({ y, count: n })).sort((a, b) => b.count - a.count),
    histogram: [0, 1, 2, 3, 4].map(function (b) { var lo = b * 20, hi = (b + 1) * 20; var cnt = scores.filter(function (s) { return b === 4 ? (s >= lo && s <= 100) : (s >= lo && s < hi); }).length; return { bucket: lo + '-' + (b === 4 ? 100 : hi), count: cnt }; }),
    top: scored.map((e) => ({ dob: e.data.dob, gender: e.data.gender, score: e.data.score, grade: e.data.grade })).sort((a, b) => b.score - a.score).slice(0, 5),
    bottom: scored.map((e) => ({ dob: e.data.dob, gender: e.data.gender, score: e.data.score, grade: e.data.grade })).sort((a, b) => a.score - b.score).slice(0, 5),
  } : null;
  // [loop 1351] conversion funnel: visitor → chart → AI question (% engagement)
  const funnel = {
    visitors: byIpArr.length,
    chartUsers: byIpArr.filter((v) => v.charts.length > 0).length,
    aiUsers: byIpArr.filter((v) => v.questions.length > 0).length,
  };
  // [loop 1351] engagement: bounce rate (% visitor chỉ 1 event rồi đi) + avg events
  const bounceCount = byIpArr.filter((v) => v.count <= 1).length;
  const loadTimes = events.filter((e) => e.type === 'visit' && e.data && e.data.loadMs).map((e) => e.data.loadMs);
  const avgLoadMs = loadTimes.length ? Math.round(loadTimes.reduce((a, b) => a + b, 0) / loadTimes.length) : 0;
  const engagement = {
    bounceRate: byIpArr.length ? Math.round((bounceCount / byIpArr.length) * 100) : 0,
    avgEvents: byIpArr.length ? (events.length / byIpArr.length).toFixed(1) : '0',
    avgCharts: byIpArr.length ? (totals.chart / byIpArr.length).toFixed(1) : '0',
    avgLoadMs: avgLoadMs,
    sessions: totalSessions,
    avgSessionMin: avgSessionMin,
    // [FIX admin-ai-kpi-window] tử số = counter ALL-TIME cnt:ai_chat_ok (cùng cửa sổ all-time với
    //   mẫu số cnt:ai_question — trước đây tử số là cửa sổ blob 1500 → site chạy lâu tỉ lệ rơi về 0).
    //   Counter chưa tồn tại (deploy lần đầu, _cnt[6] null) → null («—» trên dashboard) thay vì 0%.
    aiSuccessRate: (totals.ai_question > 0 && _cnt[6] != null) ? Math.round((totals.ai_chat_ok / totals.ai_question) * 100) : null,
    aiErrors: aiErrors, // [FIX admin-ai-kpi-error-source] field MỚI — lượt ai_chat source:'error' trong cửa sổ
    returningVisitors: Object.values(ipDays).filter((s) => s.size > 1).length,
  };
  const fiveMinAgo = Date.now() - 5 * 60 * 1000;
  const activeNow = new Set(events.filter((e) => e.ts > fiveMinAgo).map((e) => e.ip)).size;
  const BOT_RE = /bot|crawl|spider|facebookexternalhit|googleweblight|preview|semrush|ahrefs|dataforseo|pingdom|uptime/i;
  let botCount = 0; const realIps = new Set();
  for (const e of events) { if (BOT_RE.test(e.ua || '')) botCount++; else if (e.ip) realIps.add(e.ip); }
  // [PERF FIX] chỉ gửi 200 sự kiện gần nhất — giữ NGUYÊN response đầy đủ trong mỗi ai_chat.
  const eventsLite = events.slice(0, 200).map(function (e) {
    return { ts: e.ts, type: e.type, ip: e.ip, country: e.country, city: e.city, data: e.data || {} };
  });
  // [loop 1378 MOAT] feedback flywheel — data độc quyền chart↔outcome
  const fbTotal = await get('cnt:feedback');
  const fbGood = await get('cnt:feedback_good');
  const feedback = { total: fbTotal, good: fbGood, bad: await get('cnt:feedback_bad'), rate: fbTotal ? Math.round((fbGood / fbTotal) * 100) : null };
  let feedbackLog = []; try { feedbackLog = JSON.parse((await env.ADMIN_KV.get('feedback:log')) || '[]'); } catch (e) {}
  // [loop 1388] device fingerprint — group theo sid (cùng thiết bị = cùng sid), detect nhiều IP
  const bySid = {};
  for (const e of events) {
    const sid = e.data && e.data.sid;
    if (!sid || sid === 'sid-anon') continue;
    if (!bySid[sid]) bySid[sid] = { sid, ips: {}, count: 0, firstTs: e.ts, lastTs: 0, ua: e.ua || '', country: e.country || '', city: e.city || '' };
    const g = bySid[sid];
    g.count++;
    if (e.ip) g.ips[e.ip] = (g.ips[e.ip] || 0) + 1;
    if (e.ts > g.lastTs) g.lastTs = e.ts;
    if (e.ts < g.firstTs) g.firstTs = e.ts;
  }
  const deviceGroups = Object.values(bySid).map(function (v) {
    var ipArr = Object.entries(v.ips).map(function (kv) { return { ip: kv[0], count: kv[1] }; }).sort(function (a, b) { return b.count - a.count; });
    return { sid: v.sid.slice(0, 20), ips: ipArr, ipCount: ipArr.length, count: v.count, firstTs: v.firstTs, lastTs: v.lastTs, device: parseUA(v.ua).label, country: v.country, city: v.city };
  }).sort(function (a, b) { return b.ipCount - a.ipCount || b.lastTs - a.lastTs; }).slice(0, 50);
  const result = { aiEnabled: ai, totals, uniqueIps: ips.size, realUniqueIps: realIps.size, bots: botCount, activeNow, funnel, engagement, events: eventsLite, byIp: byIpArr, daily, trend, aiLatency, freeUsage, freeRecent: freeLog.slice(0, 30), feedback, feedbackRecent: feedbackLog.slice(0, 30), destiny, deviceGroups, topCountries, topQuestions, topReferrers, referrerConversion, devices, hourly, topClicks, notes: notesMap, profiles, tagCloud };
  if (env.ADMIN_KV) await env.ADMIN_KV.put('cache:stats', JSON.stringify(result), { expirationTtl: 60 });
  return json(result);
}

async function adminToggleAi(env, request) {
  const body = await request.json().catch(() => ({}));
  const enabled = body && body.enabled ? '1' : '0';
  await env.ADMIN_KV.put('ai:enabled', enabled);
  await auditLog(env, request, 'ai_toggle', { enabled: enabled === '1' });
  return json({ ok: true, aiEnabled: enabled === '1' });
}

// [loop 1357] toggle free glm-5.2 model (riêng với kill-switch AI toàn cục)
async function adminToggleFreeAi(env, request) {
  const body = await request.json().catch(() => ({}));
  const enabled = body && body.enabled ? '1' : '0';
  await env.ADMIN_KV.put('ai:free_enabled', enabled);
  await auditLog(env, request, 'free_ai_toggle', { enabled: enabled === '1' });
  return json({ ok: true, freeEnabled: enabled === '1' });
}

// [loop 1360] Test free glm-5.2 — Worker gọi thật Z.ai (key admin set trong ai:config.zaiKey,
//   server-side, non-stream, max_tokens 20) → báo status + timing + preview. Rẻ (1 call nhỏ).
async function adminFreeTest(env, request) {
  const t0 = Date.now();
  let aiCfg = {}; try { aiCfg = JSON.parse((await env.ADMIN_KV.get('ai:config')) || '{}'); } catch (e) {}
  const key = aiCfg.zaiKey || aiCfg.apiKey || '';
  if (!key) return json({ ok: false, err: 'Chưa set Z.ai key (ai:config.zaiKey) — không test được' });
  const url = 'https://api.z.ai/api/coding/paas/v4/chat/completions';
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key },
      body: JSON.stringify({ model: 'glm-5.2', messages: [{ role: 'user', content: 'Trả lời đúng 1 chữ «OK».' }], stream: false, max_tokens: 20 }),
    });
    const durationMs = Date.now() - t0;
    const text = await res.text();
    let preview = '', tokens = null;
    try { const j = JSON.parse(text); preview = (j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content) || ''; tokens = (j.usage && j.usage.total_tokens) || null; } catch (e) { preview = text.slice(0, 120); }
    await auditLog(env, request, 'free_test', { status: res.status, durationMs });
    return json({ ok: res.ok, status: res.status, durationMs, preview: preview.slice(0, 120), tokens });
  } catch (e) {
    return json({ ok: false, err: e.message, durationMs: Date.now() - t0 });
  }
}

async function adminChangeToken(env, request) {
  const body = await request.json().catch(() => ({}));
  const t = body && body.new && String(body.new).length >= 8 ? String(body.new) : null;
  if (!t) return json({ ok: false, err: 'Cần body {new: "..."} độ dài ≥ 8 ký tự' }, 400);
  // [AUDIT FIX] khi env.ADMIN_TOKEN (secret) tồn tại, KV admin:token bị BỎ QUA khi đọc (secret ưu tiên)
  //   → đổi token KV = no-op gây nhầm tưởng. Báo rõ thay vì im lặng.
  if (env.ADMIN_TOKEN) return json({ ok: false, err: 'Token đang lấy từ secret ADMIN_TOKEN (ưu tiên hơn KV) — muốn đổi: `wrangler secret put ADMIN_TOKEN <new>`.' }, 400);
  if (env.ADMIN_KV) await env.ADMIN_KV.put('admin:token', t);
  await auditLog(env, request, 'token_change', {}); // KHÔNG log giá trị token mới
  return json({ ok: true, msg: 'Token đã đổi. Dùng /' + adminPath(env) + '?token=<new>' });
}

async function adminExport(env) {
  if (!env.ADMIN_KV) return new Response('no store', { status: 500 });
  const logRaw = await env.ADMIN_KV.get('events:log');
  let events = [];
  try { events = logRaw ? JSON.parse(logRaw) : []; } catch (e) {}
  // [AUDIT FIX] chống CSV formula injection — cell bắt đầu = + - @ (hoặc tab/CR) → prefix '
  const esc = (s) => {
    let v = String(s == null ? '' : s);
    if (/^[=+\-@\t\r]/.test(v)) v = "'" + v;
    return '"' + v.replace(/"/g, '""') + '"';
  };
  const rows = [['timestamp', 'type', 'ip', 'country', 'city', 'ua', 'data'].join(',')];
  for (const e of events) {
    rows.push([new Date(e.ts).toISOString(), e.type, e.ip, e.country || '', e.city || '', e.ua || '', JSON.stringify(e.data || {})].map(esc).join(','));
  }
  return new Response(rows.join('\n'), { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="batu-events.csv"' } });
}

// [AUDIT FIX] admin panel ẨN — env.ADMIN_PATH (wrangler secret) quyết định đường dẫn panel
//   (vd ADMIN_PATH=panel-7xK2mQ9p → https://domain/panel-7xK2mQ9p). Mặc định 'admin' khi chưa đặt.
//   Sanitize: chỉ [a-zA-Z0-9_-], ≤40 ký tự, không slash.
export function adminPath(env) {
  const p = String((env && env.ADMIN_PATH) || '').replace(/[^a-zA-Z0-9_-]/g, '');
  return p ? p.slice(0, 40) : 'admin';
}

function adminDashboard(env) {
  return renderAdminDashboard(adminPath(env));
}
