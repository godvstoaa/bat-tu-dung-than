// ============================================================================
//  language: Node ESM (mjs) | file: scripts/test-ai-stream-guard.mjs | target: src/engine/ai.js — askAI/streamRound
//  [WP6] GUARD TEST 5 lỗi (H1/H2/H6/H7/H9) qua askAI THẬT + fetch GIẢ (không mạng, không gọi AI thật):
//    H1 — 503 phải đọc body: free_disabled → lỗi HTTP thường (retry bỏ tools 1 lần → fallback why='error');
//         ai_disabled / free_ai_disabled → why='ai_off' (hồi quy giữ nguyên); 503 body rác → why='error'.
//    H2 — timeout hệ thống kiểu TTFT (timer nổ, user CHƯA hủy, chưa byte nào) → KHÔNG escalate-retry,
//         fallback ngay why='timeout'; TTFT phải = 95000ms (đứng sau deadline-tới-headers 90s của worker);
//         user bấm Dừng → vẫn rethrow AbortError như cũ.
//    H6 — SSE: chunk cuối không '\n' / không [DONE] / ký tự đa-byte cắt ở ranh giới cuối → không mất token.
//    H7 — hết trần vòng khi round cuối là tool-round → _bail KHÔNG được nhặt câu trả lời CŨ trong history.
//    H9 — thiếu AbortSignal.any (Safari cũ/WebView) → vẫn hỏi AI online được; abort giữa stream → dừng như cũ.
//    T6 — bất biến: không max_tokens, temperature 0.55, không hẹn giờ TỔNG mới, TTFT=95000, AbortSignal.any có guard.
//  Chạy: node scripts/test-ai-stream-guard.mjs
// ============================================================================
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { askAI } from '../src/engine/ai.js';
import { analyze } from '../src/engine/chart.js';

const R = analyze(1990, 5, 15, 8, 30, 'nam', 2026);
const cfg = { enabled: true, endpoint: 'https://mock.test/v4', model: 'glm-4.6', apiKey: 'k-test', preset: 'custom' };
const Q = 'Vận năm 2026 của tôi thế nào?'; // không trivial, không synthesis, không crisis
const enc = new TextEncoder();
const realFetch = globalThis.fetch;

let pass = 0;
const fails = [];
const check = async (name, fn) => {
  try { await fn(realFetch); pass++; console.log(`  ✓ ${name}`); }
  catch (e) { fails.push(`${name} → ${e.message}`); console.log(`  ✗ ${name} → ${e.stack.split('\n').slice(0, 3).join(' | ')}`); }
  finally { globalThis.fetch = realFetch; }
};

// SSE Response từ mảng chunk (mỗi phần tử = bytes thô trên dây)
const sseResponse = (chunks, delayMs = 0) => new Response(new ReadableStream({
  async start(c) {
    for (const ch of chunks) {
      c.enqueue(typeof ch === 'string' ? enc.encode(ch) : ch);
      if (delayMs) await new Promise((r) => setTimeout(r, delayMs));
    }
    c.close();
  },
}), { status: 200, headers: { 'Content-Type': 'text/event-stream' } });
const sseLine = (delta) => 'data: ' + JSON.stringify({ choices: [{ delta }] }) + '\n\n';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// co timer thật (TTFT 95000 / idle 45000-90000) xuống 30ms để test nhanh — khôi phục ngay trong finally
const shrinkTimers = async (fn) => {
  const real = globalThis.setTimeout;
  globalThis.setTimeout = (f, ms, ...a) => real(f, ms >= 10000 ? 30 : ms, ...a);
  try { return await fn(); } finally { globalThis.setTimeout = real; }
};
const restoreFetch = (real) => { globalThis.fetch = real; };

// --- T1 (H1): 503 phải đọc body, phân loại theo error.type -------------------
async function run503(body) {
  let calls = 0;
  globalThis.fetch = async () => { calls++; return new Response(body, { status: 503, headers: { 'Content-Type': 'application/json' } }); };
  const res = await askAI(Q, R, cfg, {});
  return { res, calls };
}
await check('T1a [H1] 503 free_disabled (backend chết, KHÔNG phải admin tắt) → why=error, error khớp /HTTP 503/', async (real) => {
  const { res, calls } = await run503('{"error":{"message":"Tất cả free backend đều thất bại — thử lại sau.","type":"free_disabled"}}');
  restoreFetch(real);
  assert.equal(res.source, 'local');
  assert.equal(res.meta.why, 'error', `free_disabled phải đi đường lỗi HTTP thường (nhận: why=${res.meta.why})`);
  assert.match(String(res.meta.error), /HTTP 503/, `meta.error phải còn nguyên chữ HTTP 503 (nhận: ${res.meta.error})`);
  assert.ok(!String(res.meta.error || '').includes('bị tắt bởi quản trị viên'), 'không được dán nhãn admin tắt cho backend chết');
  assert.ok(calls >= 1 && calls <= 2, `free_disabled retry bỏ tools đúng 1 lần (calls=${calls})`);
});
await check('T1b [H1] hồi quy: 503 ai_disabled (admin tắt toàn cục) → why=ai_off, KHÔNG retry', async (real) => {
  const { res, calls } = await run503('{"error":{"message":"AI đang bị TẮT bởi quản trị viên.","type":"ai_disabled"}}');
  restoreFetch(real);
  assert.equal(res.source, 'local');
  assert.equal(res.meta.why, 'ai_off');
  assert.match(String(res.meta.error), /bị tắt bởi quản trị viên/);
  assert.equal(calls, 1, 'aiDisabled → fallback NGAY, không retry');
});
await check('T1c [H1] hồi quy: 503 free_ai_disabled (admin tắt riêng free) → why=ai_off', async (real) => {
  const { res } = await run503('{"error":{"message":"AI free đang bị TẮT bởi quản trị viên.","type":"free_ai_disabled"}}');
  restoreFetch(real);
  assert.equal(res.source, 'local');
  assert.equal(res.meta.why, 'ai_off');
});
await check('T1d [H1] 503 body KHÔNG phải JSON → đường lỗi HTTP thường (why=error)', async (real) => {
  const { res } = await run503('service unavailable');
  restoreFetch(real);
  assert.equal(res.source, 'local');
  assert.equal(res.meta.why, 'error', `503 rác không đọc được type → why=error (nhận: ${res.meta.why})`);
  assert.match(String(res.meta.error), /HTTP 503/);
});

// --- T2 (H2): timeout hệ thống kiểu TTFT vs user Dừng ------------------------
const hangFetch = () => (url, init = {}) => new Promise((resolve, reject) => {
  const t = setTimeout(() => resolve(sseResponse([sseLine({ content: 'Câu trả lời ĐẦY ĐỦ từ model.' }), 'data: [DONE]\n\n'])), 60000); // headers chỉ tới 60s — trước đó timer TTFT phải nổ trước
  const rej = () => { clearTimeout(t); reject(new DOMException('This operation was aborted', 'AbortError')); };
  if (init.signal?.aborted) return rej(); // fetch thật: signal ĐÃ abort trước khi gọi → reject NGAY
  init.signal?.addEventListener('abort', rej);
});
await check('T2a [H2] fetch treo headers (timer TTFT nổ, user chưa hủy) → đúng 1 fetch, why=timeout, không chờ kép', async (real) => {
  let calls = 0;
  globalThis.fetch = (url, init = {}) => { calls++; return hangFetch()(url, init); };
  const t0 = Date.now();
  const res = await shrinkTimers(() => askAI(Q, R, cfg, { signal: new AbortController().signal }));
  const dur = Date.now() - t0;
  restoreFetch(real);
  assert.equal(calls, 1, `timeout TTFT KHÔNG được escalate-retry (fetch=${calls})`);
  assert.equal(res.source, 'local');
  assert.equal(res.meta.why, 'timeout', `phải có nhãn timeout riêng (nhận: why=${res.meta.why})`);
  assert.match(String(res.meta.error), /Timeout chờ chữ đầu/);
  // co TTFT xuống 30ms: chờ kép (2× TTFT + retry) của code cũ ra ~2 lượt chờ; bound 2s chặn mọi chờ kép, không flaky
  assert.ok(dur < 2000, `tổng thời gian phải < 2× TTFT (co 30ms) — nhận ${dur}ms`);
  assert.ok(String(res.text).includes('quá chậm') && String(res.text).includes('Hỏi lại'), 'thông điệp user phải nêu AI chậm + cách thử lại');
});
await check('T2b [H2] hồi quy: user bấm Dừng giữa chờ → vẫn rethrow AbortError (không fallback)', async (real) => {
  globalThis.fetch = hangFetch();
  const ac = new AbortController();
  setTimeout(() => ac.abort(), 150);
  let thrown = null;
  const t0 = Date.now();
  try { await askAI(Q, R, cfg, { signal: ac.signal }); } catch (e) { thrown = e; }
  restoreFetch(real);
  assert.ok(thrown, 'user cancel phải throw (main.js bắt card lỗi, không fallback)');
  assert.equal(thrown.name, 'AbortError');
  assert.ok(Date.now() - t0 < 5000, 'throw ngay khi user abort, không chờ thêm');
});

// --- T3 (H6): chunk cuối không xuống dòng / đa-byte cắt ranh giới cuối -------
await check('T3a [H6] chunk cuối không \\n không [DONE] → text khớp từng ký tự với model gửi', async (real) => {
  let streamed = '';
  globalThis.fetch = async () => sseResponse([sseLine({ content: 'Vận năm' }), sseLine({ content: ' 2026' }), 'data: ' + JSON.stringify({ choices: [{ delta: { content: ' rất thịnh.' } }] })]);
  const res = await askAI(Q, R, cfg, { onToken: (_d, full) => { streamed = full; } });
  restoreFetch(real);
  assert.equal(res.source, 'ai');
  assert.equal(streamed, 'Vận năm 2026 rất thịnh.', `onToken phải nhận đủ token cuối (nhận: ${JSON.stringify(streamed)})`);
  assert.equal(res.text, 'Vận năm 2026 rất thịnh.', `text trả về phải khớp model (nhận: ${JSON.stringify(res.text)})`);
  assert.equal(res.meta.why, 'ok');
});
await check('T3b [H6] ký tự «ế» (3 byte) cắt đôi ở ranh giới chunk CUỐI → đủ chữ, không ký tự thay thế', async (real) => {
  let streamed = '';
  const lineFull = 'data: ' + JSON.stringify({ choices: [{ delta: { content: 'Tiếng Việt' } }] });
  const cut = lineFull.indexOf('ế');
  const part1 = enc.encode(lineFull.slice(0, cut));                       // ...content:"Ti
  const mid = enc.encode(lineFull.slice(cut, cut + 1));                   // «ế» 3 byte
  const p2a = mid.slice(0, 2), p2b = mid.slice(2);                        // 2 byte + 1 byte
  const part3 = enc.encode(lineFull.slice(cut + 1));                      // ng Việt"}} — KHÔNG \n
  globalThis.fetch = async () => sseResponse([sseLine({ content: 'Xin chào: ' }), new Uint8Array([...part1, ...p2a]), new Uint8Array([...p2b, ...part3])]);
  const res = await askAI(Q, R, cfg, { onToken: (_d, full) => { streamed = full; } });
  restoreFetch(real);
  assert.equal(res.text, 'Xin chào: Tiếng Việt', `text phải đủ, không mất «ế» (nhận: ${JSON.stringify(res.text)})`);
  assert.ok(!res.text.includes('\uFFFD'), 'không được có ký tự thay thế U+FFFD');
  assert.equal(streamed, 'Xin chào: Tiếng Việt');
});
await check('T3c [H6] hồi quy: cùng stream CÓ \\n + [DONE] → vẫn khớp (đường cũ không vỡ)', async (real) => {
  globalThis.fetch = async () => sseResponse([sseLine({ content: 'Vận năm' }), sseLine({ content: ' 2026' }), 'data: ' + JSON.stringify({ choices: [{ delta: { content: ' rất thịnh.' } }] }) + '\n\ndata: [DONE]\n\n']);
  const res = await askAI(Q, R, cfg, {});
  restoreFetch(real);
  assert.equal(res.text, 'Vận năm 2026 rất thịnh.');
});

// --- T4 (H7): hết trần vòng với history cũ → không bao giờ trả câu cũ --------
await check('T4 [H7] 6 tool-round hết trần + history có câu trả lời CŨ → source=local, KHÔNG nhặt câu cũ', async (real) => {
  const QT = 'Năm 2026 vận thế của tôi thế nào?'; // topic keyword → toolsOn
  const toolRound = (n) => sseResponse([
    'data: ' + JSON.stringify({ choices: [{ delta: { tool_calls: [{ index: 0, id: 'call_' + n, type: 'function', function: { name: 'analyze_year', arguments: '{"year":2026}' } }] } }] }) + '\n\n',
    'data: [DONE]\n\n',
  ]);
  let calls = 0;
  globalThis.fetch = async () => { calls++; return toolRound(calls); };
  const res = await askAI(QT, R, cfg, {
    history: [{ role: 'user', content: 'Câu cũ' }, { role: 'assistant', content: 'ĐÂY LÀ CÂU TRẢ LỜI CŨ TỪ LƯỢT HỎI TRƯỚC.' }],
  });
  restoreFetch(real);
  assert.equal(calls, 6, `phải chạy đủ 6 tool-round rồi mới bail (calls=${calls})`);
  assert.equal(res.source, 'local', `KHÔNG được trả câu cũ của lượt trước làm câu mới (source=${res.source})`);
  assert.ok(!String(res.text).includes('ĐÂY LÀ CÂU TRẢ LỜI CŨ'), 'text tuyệt đối không chứa câu cũ từ history');
  assert.match(String(res.meta.bailed || ''), /vượt quá số vòng tối đa/);
  assert.equal(res.meta.why, 'error');
});

// --- T5 (H9): thiếu AbortSignal.any vẫn chạy được ----------------------------
await check('T5a [H9] AbortSignal.any=undefined + có signal → vẫn hỏi AI online được (source=ai, text đúng)', async (real) => {
  const realAny = AbortSignal.any;
  let sigSeen = null;
  globalThis.fetch = async (url, init = {}) => { sigSeen = init.signal; return sseResponse([sseLine({ content: 'Trả lời AI trực tuyến.' }), 'data: [DONE]\n\n']); };
  AbortSignal.any = undefined;
  let res = null, thrown = null;
  try { res = await askAI(Q, R, cfg, { signal: new AbortController().signal }); }
  catch (e) { thrown = e; }
  finally { AbortSignal.any = realAny; restoreFetch(real); }
  assert.ok(!thrown, `không được văng TypeError khi thiếu AbortSignal.any (nhận: ${thrown && thrown.message})`);
  assert.equal(res.source, 'ai', `AI online phải chạy được trên thiết bị cũ (source=${res.source}, error=${res.meta && res.meta.error})`);
  assert.equal(res.text, 'Trả lời AI trực tuyến.');
  assert.ok(sigSeen, 'fetch vẫn phải nhận signal để user Dừng còn hoạt động');
});
await check('T5b [H9] hồi quy: abort signal GIỮA stream → dừng, rethrow AbortError như cũ', async (real) => {
  let ctrl = null;
  globalThis.fetch = (url, init = {}) => {
    if (init.signal?.aborted) return Promise.reject(new DOMException('This operation was aborted', 'AbortError')); // fetch thật: reject NGAY
    return new Promise((resolve) => {
      const stream = new ReadableStream({
        async start(c) {
          ctrl = c;
          c.enqueue(enc.encode(sseLine({ content: 'Phần đầu ' })));
          try { await sleep(250); c.enqueue(enc.encode(sseLine({ content: 'phần sau.' }))); c.close(); } catch (_) {}
        },
      });
      init.signal?.addEventListener('abort', () => { try { ctrl.error(new DOMException('This operation was aborted', 'AbortError')); } catch (_) {} });
      resolve(new Response(stream, { status: 200, headers: { 'Content-Type': 'text/event-stream' } }));
    });
  };
  const ac = new AbortController();
  setTimeout(() => ac.abort(), 100); // giữa stream: chunk 1 đã tới, chunk 2 chưa
  let thrown = null;
  try { await askAI(Q, R, cfg, { signal: ac.signal }); } catch (e) { thrown = e; }
  restoreFetch(real);
  assert.ok(thrown, 'abort giữa stream phải dừng (throw)');
  assert.equal(thrown.name, 'AbortError');
});

await check('T5c [H9+H2] thiếu AbortSignal.any + user Dừng giữa stream → vẫn dừng đúng (rethrow AbortError)', async (real) => {
  const realAny = AbortSignal.any;
  let ctrl = null;
  globalThis.fetch = (url, init = {}) => {
    if (init.signal?.aborted) return Promise.reject(new DOMException('This operation was aborted', 'AbortError'));
    return new Promise((resolve) => {
      const stream = new ReadableStream({
        async start(c) {
          ctrl = c;
          c.enqueue(enc.encode(sseLine({ content: 'Phần đầu ' })));
          try { await sleep(250); c.enqueue(enc.encode(sseLine({ content: 'phần sau.' }))); c.close(); } catch (_) {}
        },
      });
      init.signal?.addEventListener('abort', () => { try { ctrl.error(new DOMException('This operation was aborted', 'AbortError')); } catch (_) {} });
      resolve(new Response(stream, { status: 200, headers: { 'Content-Type': 'text/event-stream' } }));
    });
  };
  AbortSignal.any = undefined;
  const ac = new AbortController();
  setTimeout(() => ac.abort(), 100);
  let thrown = null;
  try { await askAI(Q, R, cfg, { signal: ac.signal }); } catch (e) { thrown = e; }
  finally { AbortSignal.any = realAny; restoreFetch(real); }
  assert.ok(thrown, 'user Dừng phải dừng stream cả khi thiếu AbortSignal.any');
  assert.equal(thrown.name, 'AbortError');
});

// --- T6 (bất biến nguồn) ------------------------------------------------------
await check('T6 [bất biến] không max_tokens; temperature 0.55; TTFT=95000 (không 75000); guard AbortSignal.any; không hẹn giờ TỔNG mới', async () => {
  const src = readFileSync(new URL('../src/engine/ai.js', import.meta.url), 'utf8');
  const mtLines = src.split('\n').filter((l) => l.includes('max_tokens'));
  assert.equal(mtLines.length, 1, `max_tokens chỉ được tồn tại duy nhất ở ping testAIConnection có sẵn (thấy ${mtLines.length})`);
  assert.ok(mtLines[0].includes("'ping'"), 'max_tokens ngoài ping testAIConnection là vi phạm (cấm thêm vào body chat)');
  // [LOW kính B vòng 2] ràng buộc CHÉO: TTFT client phải đọc từ nguồn VÀ đứng sau hạn tới headers của worker
  //   (worker/index.js freeRoute + functions/_proxy.js) — ai nâng hạn worker quá TTFT hoặc hạ TTFT thì test đỏ
  const wIdx = readFileSync(new URL('../worker/index.js', import.meta.url), 'utf8');
  const mW = wIdx.match(/setTimeout\(function \(\) \{ ac\.abort\(\); \}, (\d+)\)/);
  const wProxy = readFileSync(new URL('../functions/_proxy.js', import.meta.url), 'utf8');
  const mP = wProxy.match(/fetchWithTimeout\(target, init, (\d+)\)/);
  assert.ok(mW && mP, 'phải đọc được hạn tới headers từ nguồn (worker/index.js + functions/_proxy.js)');
  const workerHeaders = Math.max(+mW[1], +mP[1]);
  const mT = src.match(/_ttftFired = _ttft; _ac\.abort\(\); \}, (\d+)\)/);
  assert.ok(mT, 'phải đọc được TTFT client từ nguồn ai.js');
  assert.ok(+mT[1] > workerHeaders, `TTFT client ${mT[1]}ms phải ĐỨNG SAU hạn tới headers worker ${workerHeaders}ms — ngược lại headers không kịp về, client cắt oan rồi retry đúp`);
  assert.match(src, /temperature: 0\.55/, 'temperature phải giữ 0.55');
  assert.ok(src.includes('95000'), 'TTFT phải = 95000ms (đứng sau deadline headers 90s của worker)');
  assert.ok(!src.includes('75000'), 'không còn TTFT 75000');
  assert.match(src, /typeof AbortSignal\.any === 'function'/, 'AbortSignal.any phải có guard typeof');
  assert.ok(!/Date\.now\(\)\s*-\s*_tStart\s*>\s*\d+/.test(src), 'cấm bail thời gian TỔNG theo _tStart');
  assert.ok(!/totalMs\s*>\s*\d+/.test(src), 'cấm bail thời gian TỔNG theo totalMs');
});

// --- T8/T8b (HIGH kính D): abort giữa lúc đọc body lỗi → phải REJECT, không fallback nhiễm lịch sử
const slow503 = () => (url, init = {}) => {
  if (init.signal?.aborted) return Promise.reject(Object.assign(new Error('The operation was aborted'), { name: 'AbortError' })); // fetch thật: signal đã abort → reject NGAY
  return new Promise((resolve) => {
    let c = null;
    const stream = new ReadableStream({
      start(controller) {
        c = controller;
        controller.enqueue(enc.encode('service unavailable — body đọc chậm')); // không close → res.text() chờ (cửa sổ abort)
      },
    });
    init.signal?.addEventListener('abort', () => { try { c.error(Object.assign(new Error('The operation was aborted'), { name: 'AbortError' })); } catch (_) {} });
    resolve(new Response(stream, { status: 503 }));
  });
};
const settle = (p) => p.then((r) => ({ resolved: true, source: r.source, why: r.meta && r.meta.why }), (e) => ({ resolved: false, name: e && e.name, msg: String(e && e.message).slice(0, 60) }));
await check('T8 [HIGH kính D] abort giữa lúc đọc body 503 (trivial, toolsOn=false) → askAI phải REJECT AbortError, KHÔNG resolve fallback (fallback làm main.js push Q/A lá cũ vào lịch sử lá MỚI)', async (real) => {
  globalThis.fetch = slow503();
  const ac = new AbortController();
  const p = settle(askAI('Cảm ơn thầy', R, cfg, { signal: ac.signal })); // trivial → toolsOn=false, không retry bua cứu
  await sleep(120); // đang await res.text() — cửa sổ abort (run() chart_change / user Dừng)
  ac.abort();
  const out = await p;
  restoreFetch(real);
  assert.equal(out.resolved, false, `askAI phải REJECT sau abort (nhận: RESOLVE ${JSON.stringify(out)})`);
  assert.equal(out.name, 'AbortError', `phải là AbortError đúng danh tính (nhận: ${out.name}: ${out.msg || ''})`);
});
await check('T8b [HIGH kính D] biến thể toolsOn=true: user Dừng đúng cửa sổ đọc body 503 → cũng REJECT AbortError (≤2 fetch, không retry đuổi theo abort)', async (real) => {
  let calls = 0;
  globalThis.fetch = (url, init = {}) => { calls++; return slow503()(url, init); };
  const ac = new AbortController();
  const p = settle(askAI('Tìm hoa của tôi thế nào trong năm nay', R, cfg, { signal: ac.signal })); // 'nam' keyword → toolsOn
  await sleep(120);
  ac.abort();
  const out = await p;
  restoreFetch(real);
  assert.equal(out.resolved, false, `phải reject (nhận: ${JSON.stringify(out)})`);
  assert.equal(out.name, 'AbortError');
  assert.ok(calls <= 2, `abort rồi thì không leo thang retry thêm (fetch=${calls})`);
});
await check('T9 [LOW kính D] onToken ném giữa stream → reader.cancel() phải được gọi (không tải xác chết + không mở stream thứ hai vô nghĩa)', async (real) => {
  let cancels = 0;
  globalThis.fetch = async () => new Response(new ReadableStream({
    start(c) {
      c.enqueue(enc.encode(sseLine({ content: 'đoạn 1 ' })));
      try { c.enqueue(enc.encode(sseLine({ content: 'đoạn 2' }))); } catch (_) {}
      // không close — mô phỏng body vẫn đang tải không ai đọc
    },
    cancel() { cancels++; },
  }), { status: 200, headers: { 'Content-Type': 'text/event-stream' } });
  let settled = null;
  try { settled = await askAI(Q, R, cfg, { onToken: () => { throw new Error('UI đóng'); } }); } catch (e) { settled = { thrown: e && e.name }; }
  restoreFetch(real);
  assert.ok(cancels >= 1, `reader.cancel phải được gọi khi callback user ném giữa stream (nhận: ${cancels})`);
});

// --- T7 (F3): rule 15b phải có NGOẠI LỆ 调候 của 伤官见官 ---------------------
await check('T7 [F3] rule 15b (qua hàm dựng body thật của askAI) có ngoại lệ 调候: 金水伤官喜见官 / 木火伤官 gặp Quan đúng lúc là CẬT', async (real) => {
  let body = null;
  globalThis.fetch = async (url, init = {}) => { body = JSON.parse(init.body); return sseResponse([sseLine({ content: 'Thầy nghe.' }), 'data: [DONE]\n\n']); };
  const res = await askAI(Q, R, cfg, {});
  restoreFetch(real);
  assert.equal(res.source, 'ai', `phải trả lời AI được (source=${res.source}, error=${res.meta && res.meta.error})`);
  const sys = (body.messages || []).filter((m) => m.role === 'system').map((m) => m.content).join('\n');
  assert.ok(sys.includes('伤官见官'), 'tiền điều kiện 伤官见官 phải còn trong rule 15b');
  assert.ok(sys.includes('金水伤官喜见官'), 'THIẾU ngoại lệ cổ điển 调候 «金水伤官喜见官» — tiền điều kiện hiện viết cứng thiếu ngoại lệ');
  assert.ok(sys.includes('木火伤官'), 'THIẾU ngoại lệ «木火伤官官要旺» gặp Quan đúng lúc điều hậu là CẬT');
});

console.log(fails.length ? `\n${fails.length} test TRƯỢT:` : '');
for (const f of fails) console.log('  - ' + f);
console.log(fails.length ? `\n${pass} test đạt, ${fails.length} trượt` : `\n${pass} test đạt`);
process.exit(fails.length ? 1 : 0);
