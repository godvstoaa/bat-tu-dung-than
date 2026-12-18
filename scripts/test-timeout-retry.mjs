// ============================================================================
//  TEST GIỐC CHỜ UPSTREAM (thuần Node, KHÔNG mạng): helper fetchWithTimeout (worker/llm.js,
//  functions/_proxy.js) cắt đúng hạn + hủy timer đủ cả nhánh thành/lỗi; sendEmail OTP chết
//  upstream → 502 send_failed KHÔNG tự gửi lại (at-most-once, tránh nhận 2 OTP); Google
//  callback chết upstream / JSON hỏng → về game.html?auth=fail; proxy /zai chết → 502 JSON
//  shape nguyên; deadline proxy chỉ tính TỚI HEADERS (body stream sau headers không cắt).
//  Chạy: node scripts/test-timeout-retry.mjs
// ============================================================================
import assert from 'node:assert/strict';
import { fetchWithTimeout, llmBackends } from '../worker/llm.js';
import { handleAuth } from '../worker/auth.js';
import { makeProxy, fetchWithTimeout as proxyFetchWithTimeout } from '../functions/_proxy.js';

let pass = 0;
const fails = [];
const check = async (name, fn) => {
  const realFetch = globalThis.fetch;
  try { await fn(realFetch); pass++; console.log(`  ✓ ${name}`); }
  catch (e) { fails.push(`${name} → ${e.message}`); console.log(`  ✗ ${name} → ${e.stack.split('\n').slice(0, 3).join(' | ')}`); }
  finally { globalThis.fetch = realFetch; }
};

// fetch giả: treo mãi, chỉ dậy khi bị hủy qua signal (mô phỏng upstream chết thật)
const hangFetch = (log) => (url, init = {}) => new Promise((resolve, reject) => {
  log.captured = { url, init, signal: init.signal };
  init.signal.addEventListener('abort', () => reject(new DOMException('This operation was aborted', 'AbortError')));
});
const errFetch = (log, err = new Error('network down')) => (url, init = {}) => { log.captured = { url, init, signal: init.signal }; return Promise.reject(err); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// co timer thật ≥10s (deadline auth 10s / proxy 90s) xuống 30ms để test nhanh, khôi phục ngay trong finally
const shrinkTimers = async (fn) => {
  const real = globalThis.setTimeout;
  globalThis.setTimeout = (f, ms, ...a) => real(f, ms >= 10000 ? 30 : ms, ...a);
  try { return await fn(); } finally { globalThis.setTimeout = real; }
};

await check('fetchWithTimeout (llm.js): truyền nguyên url + init xuống fetch, trả Response', async () => {
  const log = {};
  globalThis.fetch = async (url, init) => { log.captured = { url, init }; return new Response('pong'); };
  const res = await fetchWithTimeout('https://api.example/x', { method: 'POST', body: '{"a":1}' }, 500);
  assert.equal(log.captured.url, 'https://api.example/x');
  assert.equal(log.captured.init.method, 'POST');
  assert.equal(log.captured.init.body, '{"a":1}');
  assert.ok(log.captured.init.signal, 'phải có signal chống treo');
  assert.equal(await res.text(), 'pong');
});

await check('fetchWithTimeout: upstream treo → đúng hạn bị hủy, ném AbortError', async () => {
  const log = {};
  globalThis.fetch = hangFetch(log);
  await assert.rejects(() => fetchWithTimeout('https://api.example/x', {}, 60), (e) => e.name === 'AbortError');
  assert.ok(log.captured.signal.aborted, 'signal phải đã abort');
});

await check('fetchWithTimeout: nhánh THÀNH CÔNG có clearTimeout — chờ quá hạn mà signal không abort (không timer ma)', async () => {
  const log = {};
  globalThis.fetch = async (url, init) => { log.captured = { url, init, signal: init.signal }; return new Response('ok'); };
  const res = await fetchWithTimeout('https://api.example/x', {}, 60);
  assert.equal(await res.text(), 'ok');
  await sleep(180); // quá hạn chờ 60ms
  assert.equal(log.captured.signal.aborted, false);
});

await check('fetchWithTimeout: nhánh LỖI (fetch ném sớm) có clearTimeout — không timer ma', async () => {
  const log = {};
  globalThis.fetch = errFetch(log);
  await assert.rejects(() => fetchWithTimeout('https://api.example/x', {}, 60), /network down/);
  await sleep(180);
  assert.equal(log.captured.signal.aborted, false, 'timer phải bị hủy ở nhánh catch');
});

// --- auth: OTP email -------------------------------------------------------
const authEnv = () => ({
  ACCOUNTS: {
    idFromName: (n) => ({ n }),
    get: () => ({
      otpSend: async () => ({ ok: true, code: '654321' }),
      takeOAuthState: async (s) => (s === 'st1' ? { v: 'verifier-123', link: null } : null),
      putOAuthState: async () => {},
      login: async () => ({ ok: true, uid: 'u1', isNew: false }),
      createSession: async () => ({ sid: 's1', maxAge: 2592000 }),
      me: async () => ({ uid: 'u1', name: 'An' }),
    }),
  },
  RESEND_API_KEY: 're_test', MAIL_FROM: 'Huyền Quán <no-reply@test.dev>',
  GOOGLE_CLIENT_ID: 'cid', GOOGLE_CLIENT_SECRET: 'sec',
});
const otpRequest = () => new Request('https://hq.test/api/auth/otp/send', {
  method: 'POST',
  headers: { Origin: 'https://hq.test', 'Content-Type': 'application/json' },
  body: JSON.stringify({ kind: 'email', key: 'an.nguyen@gmail.com' }),
});
const googleCallbackRequest = () => new Request('https://hq.test/api/auth/google/callback?code=abc&state=st1', { headers: { Origin: 'https://hq.test' } });
const idToken = () => {
  const b64 = (o) => btoa(JSON.stringify(o)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const now = Math.floor(Date.now() / 1000);
  return `${b64({ alg: 'RS256', typ: 'JWT' })}.${b64({ aud: 'cid', iss: 'https://accounts.google.com', exp: now + 3600, sub: 'g-123', given_name: 'An' })}.sig`;
};

await check('auth OTP: máy chủ gửi mail ném lỗi → 502 send_failed (shape nguyên), CHỈ 1 lượt fetch (không tự gửi lại)', async () => {
  const log = {}; let calls = 0;
  globalThis.fetch = async (...a) => { calls++; return errFetch(log)(...a); };
  const res = await handleAuth(otpRequest(), authEnv(), new URL('https://hq.test/api/auth/otp/send'));
  assert.equal(res.status, 502);
  assert.deepEqual(await res.json(), { ok: false, err: 'send_failed' });
  assert.equal(calls, 1, 'at-most-once: hết giờ/mạng lỗi tuyệt đối KHÔNG gửi lại (tránh nhận 2 OTP)');
});

await check('auth OTP: máy chủ gửi mail TREO → hết 10s bị hủy → vẫn 502 send_failed', async () => {
  const log = {};
  globalThis.fetch = hangFetch(log);
  const res = await shrinkTimers(() => handleAuth(otpRequest(), authEnv(), new URL('https://hq.test/api/auth/otp/send')));
  assert.equal(res.status, 502);
  assert.deepEqual(await res.json(), { ok: false, err: 'send_failed' });
  assert.ok(log.captured.signal.aborted, 'deadline 10s phải đã cắt fetch');
});

await check('auth google callback: máy chủ token ném lỗi → 302 về game.html?auth=fail (nhánh lỗi sẵn có)', async () => {
  const log = {};
  globalThis.fetch = errFetch(log);
  const res = await handleAuth(googleCallbackRequest(), authEnv(), new URL('https://hq.test/api/auth/google/callback?code=abc&state=st1'));
  assert.equal(res.status, 302);
  assert.ok(res.headers.get('Location').endsWith('game.html?auth=fail'));
});

await check('auth google callback: token OK nhưng JSON hỏng (tr.json() ném) → 302 auth=fail', async () => {
  globalThis.fetch = async () => new Response('{không phải json', { status: 200, headers: { 'Content-Type': 'application/json' } });
  const res = await handleAuth(googleCallbackRequest(), authEnv(), new URL('https://hq.test/api/auth/google/callback?code=abc&state=st1'));
  assert.equal(res.status, 302);
  assert.ok(res.headers.get('Location').endsWith('game.html?auth=fail'));
});

await check('auth google callback: TREO → hết 10s bị hủy → 302 auth=fail', async () => {
  const log = {};
  globalThis.fetch = hangFetch(log);
  const res = await shrinkTimers(() => handleAuth(googleCallbackRequest(), authEnv(), new URL('https://hq.test/api/auth/google/callback?code=abc&state=st1')));
  assert.equal(res.status, 302);
  assert.ok(res.headers.get('Location').endsWith('game.html?auth=fail'));
  assert.ok(log.captured.signal.aborted);
});

await check('auth google callback: đường VUI không hồi quy — token+id_token chuẩn → 302 auth=ok, cookie phiên', async () => {
  globalThis.fetch = async (url) => {
    assert.equal(url, 'https://oauth2.googleapis.com/token');
    return new Response(JSON.stringify({ id_token: idToken() }), { status: 200 });
  };
  const res = await handleAuth(googleCallbackRequest(), authEnv(), new URL('https://hq.test/api/auth/google/callback?code=abc&state=st1'));
  assert.equal(res.status, 302);
  assert.ok(res.headers.get('Location').endsWith('game.html?auth=ok'));
  assert.match(res.headers.get('Set-Cookie') || '', /hq_sid=s1/);
});

// --- proxy /zai (functions/_proxy.js) ---------------------------------------
await check('proxy /zai: upstream ném lỗi → giữ nguyên nhánh 502 JSON "proxy fetch failed" + CORS', async () => {
  globalThis.fetch = errFetch({});
  const res = await makeProxy('https://api.z.ai')({
    request: new Request('https://hq.test/zai/api/paas/v4/chat/completions', { method: 'POST', headers: { Authorization: 'Bearer k', 'Content-Type': 'application/json' }, body: '{}' }),
    params: { path: ['api', 'paas', 'v4', 'chat', 'completions'] }, env: {},
  });
  assert.equal(res.status, 502);
  const j = await res.json();
  assert.match(j.error.message, /^proxy fetch failed: /);
  assert.equal(res.headers.get('Access-Control-Allow-Origin'), 'https://hq.test');
});

await check('proxy /zai: deadline chỉ tính TỚI HEADERS — body stream đến sau headers vẫn trọn vẹn [NO-CUT]', async () => {
  const log = {};
  globalThis.fetch = async (url, init) => {
    log.captured = { url, init, signal: init.signal };
    const stream = new ReadableStream({
      start(c) { setTimeout(() => { c.enqueue(new TextEncoder().encode('chunk2')); c.close(); }, 200); }, // chunk đến sau headers 200ms — vượt deadline co 30ms
    });
    return new Response(stream, { status: 200, headers: { 'Content-Type': 'text/event-stream' } });
  };
  const res = await shrinkTimers(() => makeProxy('https://api.z.ai')({
    request: new Request('https://hq.test/zai/v4/chat/completions', { method: 'POST', body: '{}' }),
    params: { path: ['v4', 'chat', 'completions'] }, env: {},
  }));
  assert.equal(res.status, 200, 'fetch trả (có headers) → deadline resolve, không 502');
  assert.equal(await res.text(), 'chunk2', 'body stream sau headers không bị cắt dù deadline đã qua');
  assert.equal(log.captured.signal.aborted, false, 'timer bị hủy ngay khi fetch trả');
});

await check('proxy /zai: TREO → hết hạn (90s, test co 30ms) bị hủy → 502 JSON', async () => {
  const log = {};
  globalThis.fetch = hangFetch(log);
  const res = await shrinkTimers(() => makeProxy('https://api.z.ai')({
    request: new Request('https://hq.test/zai/v4/chat/completions', { method: 'POST', body: '{}' }),
    params: { path: ['v4', 'chat', 'completions'] }, env: {},
  }));
  assert.equal(res.status, 502);
  assert.match((await res.json()).error.message, /proxy fetch failed/);
  assert.ok(log.captured.signal.aborted);
});

await check('proxy fetchWithTimeout (_proxy.js): treo → ném AbortError; thành công → không timer ma', async () => {
  const log = {};
  globalThis.fetch = hangFetch(log);
  await assert.rejects(() => proxyFetchWithTimeout('https://x.test/', {}, 50), (e) => e.name === 'AbortError');
  globalThis.fetch = async (url, init) => { log.captured = { signal: init.signal }; return new Response('ok'); };
  await proxyFetchWithTimeout('https://x.test/', {}, 50);
  await sleep(160);
  assert.equal(log.captured.signal.aborted, false);
});

await check('deadline sẵn có KHÔNG đổi: llm.js tryBackends mặc định 20s, freeRoute 90s (nguồn đọc file, test hồi quy gián tiếp qua llmBackends)', async () => {
  // freeRoute (worker/index.js:82) vẫn 90000ms — kiểm bằng regex trên mã nguồn để chẳng ai nâng/hạ âm thầm
  const { readFileSync } = await import('node:fs');
  const idx = readFileSync(new URL('../worker/index.js', import.meta.url), 'utf8');
  assert.match(idx, /setTimeout\(function \(\) \{ ac\.abort\(\); \}, 90000\)/, 'freeRoute phải giữ deadline 90s');
  const llm = readFileSync(new URL('../worker/llm.js', import.meta.url), 'utf8');
  assert.match(llm, /timeoutMs = 20000/, 'tryBackends phải giữ mặc định 20s');
  const proxy = readFileSync(new URL('../functions/_proxy.js', import.meta.url), 'utf8');
  assert.match(proxy, /fetchWithTimeout\(target, init, 90000\)/, 'proxy phải dùng fetchWithTimeout 90s');
  const auth = readFileSync(new URL('../worker/auth.js', import.meta.url), 'utf8');
  assert.match(auth, /, 10000\)/, 'auth phải dùng deadline 10s cho cả sendEmail lẫn google token');
});

console.log(fails.length ? `\n${fails.length} test TRƯỢT:` : '');
for (const f of fails) console.log('  - ' + f);
console.log(fails.length ? `\n${pass} test đạt, ${fails.length} trượt` : `\n${pass} test đạt`);
process.exit(fails.length ? 1 : 0);
