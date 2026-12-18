// Cloudflare Worker — serve static app + proxy LLM + admin + anti-scraping + anti-abuse.
import { makeProxy } from '../functions/_proxy.js';
import { handleAdminRoute, isAiEnabled, isFreeAiEnabled, logFreeUsage, logEvent, adminPath } from './admin.js';
import { kvGetSafe, kvPutSafe } from './kv-safe.js'; // [kv-safe] KV ném lỗi ⇒ hành xử như KV miss, không ném ra fetch
import { logErr } from './log.js'; // [harden-worker-structured-log] log 1 dòng JSON tại các catch
import { MAX_ROOMS } from '../src/game/protocol.js';
import { pickZaiModel, gameModelOnly } from '../src/game/ai-model.js';

// Durable Object phòng Huyền Quán MMO (binding QUAN trong wrangler.jsonc)
export { TownShard } from './quan-room.js';
export { Estate } from './estate.js';
export { Accounts } from './accounts.js';
export { Guild } from './guild.js';
export { Economy } from './economy.js';
import { handleAuth } from './auth.js';
import { handleNpcChat } from './npc-chat.js';
import { handleCrashlog } from './crashlog.js'; // nhật ký sập từ máy người chơi (docs/IOS-DICH-CHUYEN-MANIFEST.md §15)

const PROXIES = [
  ['/zai', 'https://api.z.ai'],
  ['/groq', 'https://api.groq.com'],
  ['/nvidia', 'https://integrate.api.nvidia.com'],
  ['/openai', 'https://api.openai.com'],
  ['/deepseek', 'https://api.deepseek.com'],
  ['/bigmodel', 'https://open.bigmodel.cn'],
];

// [loop 1351] Anti-scraping — block known scraper/bot UA (KHÔNG block Googlebot/Bingbot)
const SCRAPER_RE = /scrapy|python-requests|python\/|wget|httpclient|java\/|go-http-client|okhttp|phantomjs|selenium|puppeteer|headless|curl\/|jakarta|httpunit|nutch|heritrix/i;
// Allow legit crawlers (SEO)
const GOOD_BOT_RE = /googlebot|bingbot|slurp|duckduckbot|baiduspider|yandexbot|facebookexternalhit/i;

function clientIP(request) {
  // [AUDIT FIX] bỏ fallback X-Forwarded-For (spoof nếu worker lộ ra ngoài CF)
  return request.headers.get('CF-Connecting-IP') || 'unknown';
}

// [AUDIT FIX C3] Restrict CORS — trước đây * → bất kỳ site nào cũng drain AI quota
const ALLOWED_ORIGINS = /^(https:\/\/battu\.god8\.shop|https:\/\/battu\.maz-elements0\.workers\.dev|capacitor:\/\/localhost|ionic:\/\/localhost|http:\/\/(?:localhost|127\.0\.0\.1):\d+)$/;
function corsOrigin(request) {
  const o = request.headers.get('Origin') || '';
  return ALLOWED_ORIGINS.test(o) ? o : 'https://battu.god8.shop';
}

// [loop 1355] security headers cho main app HTML (HSTS/nosniff/Referrer/X-Frame — zero breakage risk).
//   KHÔNG thêm CSP strict ở đây vì app có inline script → CSP có thể gây trắng trang (bug từng gặp).
//   CSP strict chỉ áp dụng cho admin dashboard (nơi chứa token + user data).
function withSecurityHeaders(res) {
  const ct = res.headers.get('Content-Type') || '';
  if (ct.indexOf('text/html') < 0) return res; // chỉ inject cho HTML document, không mỗi asset
  const h = new Headers(res.headers);
  h.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  h.set('X-Content-Type-Options', 'nosniff');
  h.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  h.set('X-Frame-Options', 'SAMEORIGIN');
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers: h });
}

// [spa-fallback-guard] trang thay thế khi ASSETS.fetch ném exception — 503 HTML tối thiểu người dùng
//   đọc được (request navigation từ trình duyệt), không cache, có Retry-After.
function spaUnavailable() {
  return new Response('<!doctype html><html lang="vi"><meta charset="utf-8"><title>Bảo trì — Bát Tự</title><body style="font-family:system-ui,sans-serif;background:#f6f2e9;color:#3a2f22;margin:0"><div style="max-width:28rem;margin:15vh auto 0;text-align:center"><h1>Hệ thống đang bảo trì</h1><p>Không tải được trang. Vui lòng thử lại sau ít phút.</p></div>', { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Retry-After': '30', 'Cache-Control': 'no-store' } });
}

// [loop 1376] FREE model pool — multi-backend gateway. Z.ai Coding Plan (glm-5.3) là PRIMARY,
//   admin thêm free provider keys (Groq/NVIDIA...) vào ai:config.freePool làm FALLBACK khi z.ai
//   fail (401/429/500/timeout). Ai cũng dùng được (key server-side, user không cần key).
async function freeRoute(request, env, ctx, ip, aiCfg) {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: { 'Access-Control-Allow-Origin': corsOrigin(request), 'Access-Control-Allow-Methods': 'GET,POST,OPTIONS', 'Access-Control-Allow-Headers': 'authorization, content-type' } });
  // [AUDIT FIX] chỉ nhận POST (trước đây GET cũng POST /chat/completions → 503 rác)
  if (request.method !== 'POST') return new Response(JSON.stringify({ error: { message: 'method not allowed' } }), { status: 405, headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': corsOrigin(request) } });
  let bodyObj = {};
  try { bodyObj = await request.json(); } catch (e) { try { bodyObj = JSON.parse(await request.text()); } catch (_) {} }
  const pool = Array.isArray(aiCfg && aiCfg.freePool) ? aiCfg.freePool.filter(function (p) { return p && p.apiKey && p.endpoint && p.model; }) : [];
  // [cloudflare-gỡ] z.ai Coding Plan (glm-5.3) là DEFAULT/PRIMARY — nhanh, ổn, hỗ trợ tool-use.
  //   Pool (Groq/NVIDIA/...) chỉ là FALLBACK khi z.ai fail. (Trước đây cf-glm default; Groq từng
  //   đứng đầu pool nhưng key chết 403/413 → mọi request fail ở Groq trước khi tới z.ai.)
  var poolBackends = pool.map(function (p) { return { name: p.name || 'pool', endpoint: String(p.endpoint).replace(/\/$/, ''), model: String(p.model), apiKey: String(p.apiKey), stripTools: true }; });
  // Mô hình theo yêu cầu client trong danh sách cho phép (ai-model.js): app gửi glm-5.3, game gửi glm-5.3-flash.
  //   Trước 16/11 proxy ép mọi yêu cầu về glm-5.3 — game xin flash vẫn chạy 5.3. Game xin flash thì CHỈ chạy flash:
  //   không rơi sang pool mô hình khác (Groq/NVIDIA) khi z.ai lỗi — chỉ nhận mục pool khai đúng mô hình đó
  //   (cùng luật worker/llm.js › llmBackends).
  var zaiModel = pickZaiModel(bodyObj && bodyObj.model);
  var zaiBackend = aiCfg.zaiKey ? [{ name: 'z.ai-paid', endpoint: 'https://api.z.ai/api/coding/paas/v4', model: zaiModel, apiKey: String(aiCfg.zaiKey), stripTools: false }] : [];
  if (gameModelOnly(zaiModel)) poolBackends = poolBackends.filter(function (p) { return gameModelOnly(p.model.replace(/^.*\//, '')); });
  const backends = [].concat(zaiBackend, poolBackends); // z.ai TRƯỚC, pool fallback
  for (let i = 0; i < backends.length; i++) {
    const b = backends[i];
    if (!b.apiKey) continue;
    var ac = new AbortController();
    var timer = setTimeout(function () { ac.abort(); }, 90000); // [NO-CUT] 90s tới headers — brief 20K tokens cần process; stream body SAU headers không bị timer này (fetch đã resolve)
    try {
      bodyObj.model = b.model;
      // [cloudflare-gỡ] z.ai coding plan làm PRIMARY. Giữ nguyên thinking (frontend gửi
      //   thinking:{enabled} → z.ai reasoning) — coding plan glm-5.3 thinking ~6s/call, chấp nhận
      //   được, chất lượng luận giải tốt hơn no-thinking. Chỉ strip tools cho POOL (Groq/NVIDIA)
      //   vì payload tools lớn → HTTP 413; z.ai-paid giữ tools (tool-use đầy đủ).
      // [AUDIT FIX] dùng cờ nội bộ stripTools (trước đây so tên 'z.ai-paid' → admin đặt pool entry
      //   trùng tên là vô hiệu hóa strip → 413).
      var bodySend = Object.assign({}, bodyObj);
      if (b.stripTools) { delete bodySend.tools; delete bodySend.tool_choice; }
      const res = await fetch(b.endpoint + '/chat/completions', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + b.apiKey }, body: JSON.stringify(bodySend), signal: ac.signal });
      clearTimeout(timer);
      if (res.status === 200 && res.body) {
        if (env.ADMIN_KV) logFreeUsage(env, ip, 200, b.name).catch(function () {});
        // [loop 1395] BỎ tee/server-side capture — gây backpressure → BodyStreamBuffer aborted.
        //   Frontend đã log full response (loop 1387). Trả response TRỰC TIẾP → không tee.
        // [AUDIT FIX] bỏ header X-Free-Backend (lộ backend name cho client)
        return new Response(res.body, { status: 200, headers: { 'Content-Type': res.headers.get('Content-Type') || 'text/event-stream', 'Access-Control-Allow-Origin': corsOrigin(request), 'Cache-Control': 'no-store' } });
      }
      if (env.ADMIN_KV) logFreeUsage(env, ip, res.status, b.name).catch(function () {});
    } catch (e) {
      clearTimeout(timer);
      if (env.ADMIN_KV) logFreeUsage(env, ip, 0, b.name).catch(function () {});
    }
  }
  return new Response(JSON.stringify({ error: { message: 'Tất cả free backend đều thất bại — thử lại, hoặc admin thêm key ở «AI Config».', type: 'free_disabled' } }), { status: 503, headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': corsOrigin(request), 'Cache-Control': 'no-store' } });
}

// [harden-fetch-top-catch] Thân fetch nguyên vẹn (mọi guard/rate-limit/đường thành công giữ
//   nguyên, thụt lề giữ nguyên để diff tối thiểu) tách thành handleFetch; export ›fetch bên dưới
//   bọc try/catch LƯỚI AN TOÀN CUỐI.
async function handleFetch(request, env, ctx) {
    const url = new URL(request.url);
    const ua = request.headers.get('User-Agent') || '';
    const ip = clientIP(request);

    // === [loop 1351] ANTI-SCRAPING + ANTI-ABUSE ===

    // 0a) IP blacklist check (admin có thể block IP qua /admin/api/block)
    // [kv-safe] KV ném lỗi ⇒ như key-missing → không block (fail-open; block-list chỉ thêm chặn, không thêm mở)
    if (env.ADMIN_KV) {
      const blocked = await kvGetSafe(env.ADMIN_KV, 'block:' + ip);
      if (blocked === '1') {
        return new Response('Access denied.', { status: 403, headers: { 'Content-Type': 'text/plain' } });
      }
    }

    // 0a') Huyền Quán MMO — WebSocket /ws/quan?room=N → Durable Object TownShard «town-N»
    if (url.pathname === '/ws/quan') {
      if (request.headers.get('Upgrade') !== 'websocket') return new Response('Expected websocket', { status: 426 });
      const origin = request.headers.get('Origin');
      if (origin && !ALLOWED_ORIGINS.test(origin)) return new Response('Forbidden origin', { status: 403 });
      if (!env.QUAN) return new Response('MMO chưa bật', { status: 503 });
      const room = Math.max(0, Math.min(MAX_ROOMS - 1, parseInt(url.searchParams.get('room') || '0', 10) || 0));
      return env.QUAN.get(env.QUAN.idFromName('town-' + room)).fetch(request);
    }

    // 0b) Block scraper UAs — CHỈ cho main site (KHÔNG cho /api/ /admin/ — admin dùng curl/CLI OK)
    const ap = adminPath(env);
    const isAdminOrApi = url.pathname.startsWith('/api/') || url.pathname === '/' + ap || url.pathname.startsWith('/' + ap + '/') || url.pathname.startsWith('/admin');
    if (!isAdminOrApi && SCRAPER_RE.test(ua) && !GOOD_BOT_RE.test(ua)) {
      return new Response('Forbidden', { status: 403 });
    }

    // 0c) Global rate-limit: 120 req/phút/IP (CHỈ cho main site, không /api/ /admin/ /assets/)
    // [kv-safe] get lỗi → count 0 (thông qua, như miss), put lỗi → bỏ qua — ngưỡng 120 giữ nguyên
    if (env.ADMIN_KV && !isAdminOrApi && url.pathname !== '/favicon.ico' && !url.pathname.startsWith('/assets/')) {
      const rlKey = 'grl:' + ip + ':' + Math.floor(Date.now() / 60000);
      const rlCount = parseInt((await kvGetSafe(env.ADMIN_KV, rlKey)) || '0', 10);
      if (rlCount >= 120) {
        return new Response('Rate limited. Thử lại sau 1 phút.', { status: 429, headers: { 'Retry-After': '60' } });
      }
      await kvPutSafe(env.ADMIN_KV, rlKey, String(rlCount + 1), { expirationTtl: 120 });
    }

    // 1) Admin + logging routes
    // [AUDIT FIX] route MỌI /api/* về handleAdminRoute (trước đây chỉ các path đã biết →
    //   /api/unknown rơi xuống SPA fallback trả HTML 200; giờ 405 JSON từ admin.js)
    // [AUDIT FIX ẨN PANEL] khi ADMIN_PATH được cấu hình → /admin cũ trả 404 (scanner không tìm thấy),
    //   panel chỉ ở /<ADMIN_PATH> (vd /panel-7xK2mQ9p)
    if (env.ADMIN_PATH && (url.pathname === '/admin' || url.pathname.startsWith('/admin/'))) {
      return new Response('Not found', { status: 404, headers: { 'Content-Type': 'text/plain', 'Cache-Control': 'no-store' } });
    }
    // tài khoản người chơi (đăng nhập không mật khẩu) + bản lưu đám mây — worker/auth.js
    if (url.pathname.startsWith('/api/auth/') || url.pathname === '/api/save') return handleAuth(request, env, url);
    // NPC hội thoại bằng LLM (P6) — cần đăng nhập, hạn mức / ngày, giới hạn 30 lượt / phút / IP như các route AI khác
    if (url.pathname === '/api/crashlog') return handleCrashlog(request, env, ip);
    if (url.pathname === '/api/npc/chat') {
      // [kv-safe] get lỗi → count 0, put lỗi → bỏ qua — ngưỡng 30/phút/IP giữ nguyên, KV ném lỗi không chặn chat
      if (env.ADMIN_KV) { const k = 'npcrl:' + ip + ':' + Math.floor(Date.now() / 60000), n = parseInt((await kvGetSafe(env.ADMIN_KV, k)) || '0', 10); if (n >= 30) return new Response(JSON.stringify({ ok: false, err: 'rate' }), { status: 429, headers: { 'Content-Type': 'application/json' } }); await kvPutSafe(env.ADMIN_KV, k, String(n + 1), { expirationTtl: 120 }); }
      // [npc-chat-unguarded-kv-do] handler ném lỗi (KV outage trong isAiEnabled admin.js:114, DO Accounts chưa
      // sẵn sàng ở sessionOf) ⇒ JSON 503 {ok:false} thay vì 500 trần không JSON — client npc-chat-ui.js coi
      // res.ok=false là «mất kết nối», trả câu mẫu, không vỡ UI.
      try { return await handleNpcChat(request, env); } catch (e) { logErr('npc/chat', e, { route: '/api/npc/chat' }); return new Response(JSON.stringify({ ok: false, err: 'error' }), { status: 503, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } }); }
    }
    if (url.pathname.startsWith('/api/') || url.pathname === '/' + ap || url.pathname.startsWith('/' + ap + '/')) {
      return handleAdminRoute(request, env, url);
    }


    // 2) proxy LLM API
    for (const [prefix, host] of PROXIES) {
      if (url.pathname === prefix || url.pathname.startsWith(prefix + '/')) {
        // [AUDIT FIX] per-IP AI budget riêng (30/phút/IP) — mỗi call đốt quota trả phí admin;
        //   global 120/min quá lỏng để chống drain từ server-side (không cần Origin).
        if (env.ADMIN_KV) {
          // [kv-safe] get lỗi → count 0, put lỗi → bỏ qua — ngưỡng 30/phút/IP giữ nguyên
          const ark = 'airl:' + ip + ':' + Math.floor(Date.now() / 60000);
          const arc = parseInt((await kvGetSafe(env.ADMIN_KV, ark)) || '0', 10);
          if (arc >= 30) return new Response(JSON.stringify({ error: { message: 'AI quota giới hạn 30 call/phút/IP — thử lại sau.' } }), { status: 429, headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': corsOrigin(request), 'Retry-After': '60', 'Cache-Control': 'no-store' } });
          await kvPutSafe(env.ADMIN_KV, ark, String(arc + 1), { expirationTtl: 120 });
        }
        if (!(await isAiEnabled(env))) {
          return new Response(JSON.stringify({ error: { message: 'AI đang bị TẮT bởi quản trị viên.', type: 'ai_disabled' } }), { status: 503, headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': corsOrigin(request), 'Cache-Control': 'no-store' } });
        }
        const sub = url.pathname.slice(prefix.length);
        const params = { path: sub.split('/').filter(Boolean) };
        if (prefix === '/zai') {
          // FREE pool gateway: KHÔNG có admin custom key → freeRoute (pool Groq/NVIDIA + z.ai)
          let adminKey = null, aiCfg = {};
          try { aiCfg = JSON.parse((await env.ADMIN_KV.get('ai:config')) || '{}'); adminKey = aiCfg.apiKey || null; } catch (e) {}
          if (!adminKey) {
            if (!(await isFreeAiEnabled(env))) return new Response(JSON.stringify({ error: { message: 'Model free đang bị TẮT.', type: 'free_ai_disabled' } }), { status: 503, headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': corsOrigin(request), 'Cache-Control': 'no-store' } });
            return await freeRoute(request, env, ctx, ip, aiCfg);
          }
          // admin custom key (single backend — forward tới z.ai với key admin)
          const headers = new Headers(request.headers);
          if (!headers.get('Authorization') && adminKey) headers.set('Authorization', `Bearer ${adminKey}`);
          request = new Request(request, { headers });
          return makeProxy(host)({ request, params, env });
        }
        return makeProxy(host)({ request, params, env });
      }
    }

    // 3) static assets (SPA fallback) — [R49] Cache-Control cho /assets/ (immutable 1 năm)
    // [spa-fallback-guard] ASSETS.fetch ném exception (hạ tầng asset chết) → 503 text/HTML tối thiểu
    //   thay vì ném ra fetch (Error 1101; trình duyệt đang chờ tài liệu thì nhận HTML, không phải JSON).
    //   Chọn 503 ngay, không retry: ASSETS chết thì thử lại ngay cũng chết — đơn giản, đo được.
    let res;
    try { res = withSecurityHeaders(await env.ASSETS.fetch(request)); }
    catch (e) { return spaUnavailable(); }
    if (res.status === 404) {
      try { return withSecurityHeaders(await env.ASSETS.fetch(new Request(new URL('/index.html', url), request))); }
      catch (e) { return spaUnavailable(); }
    }
    // [R49 OPTIMIZE] /assets/*.js + *.css có hash → immutable cache 1 năm
    if (url.pathname.startsWith('/assets/')) {
      const headers = new Headers(res.headers);
      headers.set('Cache-Control', 'public, max-age=31536000, immutable');
      return new Response(res.body, { status: res.status, headers });
    }
    // [R49 OPTIMIZE] PNG/WebP → cache 1 ngày
    if (/\.(png|webp|jpg|jpeg|gif|svg)$/.test(url.pathname)) {
      const headers = new Headers(res.headers);
      headers.set('Cache-Control', 'public, max-age=86400');
      return new Response(res.body, { status: res.status, headers });
    }
    // [R49 OPTIMIZE] fonts → immutable 1 năm
    if (/\.(woff2?|ttf|eot)$/.test(url.pathname)) {
      const headers = new Headers(res.headers);
      headers.set('Cache-Control', 'public, max-age=31536000, immutable');
      return new Response(res.body, { status: res.status, headers });
    }
    return res;
}

// [harden-fetch-top-catch] Lưới an toàn CUỐI cho mọi đường fetch: một throw nào không ai bắt
//   (hạ tầng chết thật — ASSETS/DO down, bug nổ, upgrade /ws/quan DO throw) trước đây nổ ra
//   runtime → 500 opaque; giờ log MỘT dòng ngữ cảnh (route + e.message + dòng đầu stack,
//   khớp harden-worker-structured-log) rồi trả 503 JSON {ok:false, err:'retry'} + Retry-After: 2 —
//   client đã tự retry backoff khi kết nối đứt (src/game/net.js:120-134 — retry ≤6, 1.5s→30s).
//   KHÔNG đổi bất kỳ đường trả thành công nào. Phân tầng lỗi: KV THOẢNG → 'hành xử như KV miss'
//   là việc harden-kv-best-effort-guard (worker/kv-safe.js); throw nổ trong DO callback WS
//   (không đi qua fetch này) là việc harden-ws-do-handler-guard — lớp này chỉ khép
//   lỗi uncaught→500 thành 503 có kiểm soát.
export default {
  async fetch(request, env, ctx) {
    try {
      return await handleFetch(request, env, ctx);
    } catch (e) {
      let route = String(request && request.url);
      try { route = new URL(route).pathname; } catch (_) {}
      // [harden-worker-structured-log] log MỘT dòng JSON {lvl,scope,msg,stack≤500,route} — tra `wrangler tail --format json` truy được ngay theo scope/route
      logErr('fetch', e, { route });
      return new Response(JSON.stringify({ ok: false, err: 'retry' }), { status: 503, headers: { 'Content-Type': 'application/json', 'Retry-After': '2', 'Cache-Control': 'no-store' } });
    }
  },
};

// [REMOVED] VIP redeem/vip-gen + PLANS — gỡ hệ thống payment cho App Store (app free).

