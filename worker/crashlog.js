// ============================================================================
//  NHẬT KÝ SẬP TỪ MÁY NGƯỜI CHƠI — POST /api/crashlog (docs/IOS-DICH-CHUYEN-MANIFEST.md §15)
//  Game (src/game/crashlog.js) tự gửi nhật ký của lần sập trước khi mở lại trang — người chơi khỏi phải sao chép.
//  Lưu ADMIN_KV khoá «crash:<ISO thời gian>:<ngẫu nhiên>», hạn 30 ngày. Đọc: npx wrangler kv key list --binding ADMIN_KV
//  --prefix crash: --remote · npx wrangler kv key get --binding ADMIN_KV "<khoá>" --remote
//  Chống lạm dụng: chỉ POST JSON ≤ 24 KB đúng dạng nhật ký, chuỗi bị cắt ngắn, 20 lần / giờ / IP. Không lưu IP (chỉ mã nước).
// ============================================================================
const MAX_BYTES = 24 * 1024, PER_HOUR = 20, TTL = 30 * 86400;
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
const str = (v, n) => (typeof v === 'string' ? v.slice(0, n) : '');

export async function handleCrashlog(request, env, ip) {
  if (request.method !== 'POST') return json({ ok: false, err: 'method' }, 405);
  if (!env.ADMIN_KV) return json({ ok: false, err: 'kv' }, 503);
  const origin = request.headers.get('Origin');
  if (origin && new URL(origin).host !== new URL(request.url).host) return json({ ok: false, err: 'origin' }, 403);
  const len = Number(request.headers.get('Content-Length') || 0);
  if (len > MAX_BYTES) return json({ ok: false, err: 'size' }, 413);
  // giới hạn theo IP mỗi giờ (lỗi KV → cho qua: nhật ký chỉ để chẩn đoán)
  const rk = 'crashrl:' + ip + ':' + Math.floor(Date.now() / 3600000);
  try {
    const n = parseInt((await env.ADMIN_KV.get(rk)) || '0', 10);
    if (n >= PER_HOUR) return json({ ok: false, err: 'rate' }, 429);
    await env.ADMIN_KV.put(rk, String(n + 1), { expirationTtl: 3700 });
  } catch (e) { /* */ }
  let body;
  try { const t = await request.text(); if (t.length > MAX_BYTES) return json({ ok: false, err: 'size' }, 413); body = JSON.parse(t); } catch (e) { return json({ ok: false, err: 'json' }, 400); }
  const p = body?.prev, c = body?.cur || {};
  if (!p || !Array.isArray(p.crumbs)) return json({ ok: false, err: 'shape' }, 400);
  const rec = {
    at: new Date().toISOString(), country: request.cf?.country || '',
    prev: { t0: Number(p.t0) || 0, ua: str(p.ua, 200), crumbs: p.crumbs.slice(-150).map((x) => str(x, 240)) },
    cur: { t0: Number(c.t0) || 0, bundle: str(c.bundle, 60), saveOk: !!c.saveOk },
  };
  const key = `crash:${rec.at}:${Math.random().toString(36).slice(2, 6)}`;
  try { await env.ADMIN_KV.put(key, JSON.stringify(rec), { expirationTtl: TTL }); } catch (e) { return json({ ok: false, err: 'store' }, 503); }
  return json({ ok: true, key });
}
