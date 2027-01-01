// ============================================================================
//  WP3 — TOOL log_error NÓI THẬT + PROMPT KHÔNG ÉP MODEL TỰ VIẾT «ĐÃ LOG».
//  Bối cảnh (sự cố prod 28/12/2026): tool log_error cũ fetch fire-and-forget
//  .catch(()=>{}) rồi trả logged:true + note «Lỗi đã được log» VÔ ĐIỀU KIỆN
//  (429/413/mạng chết vẫn báo đã log) — tab admin «Nhật Ký Lỗi Tự Ghi» trống;
//  SYSTEM_PROMPT ra lệnh model «OUTPUT block [LỖI ĐÃ GHI NHẬN]» → model chỉ viết
//  chữ «Đã log → admin sẽ fix» mà KHÔNG gọi tool; lượt khác áp «Tài đảng Sát
//  thành hổ» lên lá THÂN VƯỢNG dù brief có đủ Thân vượng + Dụng Kim (không có
//  bảng tiền điều kiện công thức trong prompt).
//  Test đi qua ĐIỂM VÀO THẬT: execTool (dispatcher mà vòng askAI dùng) và
//  askAI nguyên vòng tool (fetch/SSE giả, KHÔNG mạng, KHÔNG gọi API AI thật).
//  Chạy: node scripts/test-ai-log-error.mjs
// ============================================================================
import assert from 'node:assert/strict';
import { execTool, askAI, AI_TOOLS, SYSTEM_PROMPT } from '../src/engine/ai.js';
import { buildChartFacts } from '../src/engine/chart-facts.js';
import { analyze } from '../src/engine/chart.js';

let passed = 0;
const fails = [];
const test = async (name, fn) => {
  try { await fn(); passed++; console.log('  ✓', name); }
  catch (e) { fails.push(`${name} → ${e.message}`); console.log('  ✗', name, '\n   ', e.stack.split('\n').slice(0, 4).join('\n    ')); process.exitCode = 1; }
};

const R = analyze(1990, 5, 15, 8, 30, 'nam', 2026);
const ARGS = { wrong_claim: 'Ấn mỏng', user_correction: 'Đinh ở 3/4 trụ gồm tàng can', root_cause: 'bỏ sót tàng can', correct_analysis: 'Ấn vượng 3 trụ' };
const LOG_URL = '/api/log-error';

// --- giả môi trường: fetch + navigator.sendBeacon (khôi phục trong finally) ---
const withEnv = async (fetchImpl, beacon, fn) => {
  const realFetch = globalThis.fetch;
  const hadBeacon = typeof globalThis.navigator?.sendBeacon;
  const beaconCalls = [];
  globalThis.fetch = fetchImpl;
  if (beacon) globalThis.navigator.sendBeacon = (url, blob) => { beaconCalls.push({ url, blob }); return true; };
  else if (hadBeacon !== 'undefined') { try { delete globalThis.navigator.sendBeacon; } catch (_) {} }
  try { return await fn(beaconCalls); }
  finally {
    globalThis.fetch = realFetch;
    if (hadBeacon === 'undefined') { try { delete globalThis.navigator.sendBeacon; } catch (_) {} }
  }
};

// --- SSE giả đúng shape streamRound đọc (src/engine/ai.js) ---
const enc = new TextEncoder();
const sseResponse = (deltas) => new Response(new ReadableStream({
  start(c) {
    for (const d of deltas) c.enqueue(enc.encode('data: ' + JSON.stringify({ id: 'm', choices: [{ index: 0, delta: d }] }) + '\n\n'));
    c.enqueue(enc.encode('data: [DONE]\n\n'));
    c.close();
  },
}), { status: 200 });
const contentDelta = (t) => ({ content: t });
const toolDelta = (id, name, argsJson) => ({ tool_calls: [{ index: 0, id, function: { name, arguments: argsJson } }] });

// [MISSING-BOX 2/1/2027] khối két chart-facts ĐÚNG engine (buildChartFacts của lá R ở trên) —
// từ 1/1 câu trả lời KHÔNG có két kích hoạt vòng tự sửa 1 lần (ai.js nhánh missing_box) → các
// mock test KỲ VỌNG đúng N request phải trả kèm két để không đếm thừa lượt (T5 «đúng 1 request»).
const factsBox = () => {
  const F = buildChartFacts(R);
  return '\n\n```chart-facts\n{ "dung": "' + ((F.dung && (F.dung.primaryVi || F.dung.primary)) || 'null') + '"'
    + ', "vuongNhieu": "' + ((F.vuongNhieu && F.vuongNhieu.level) || 'null') + '"'
    + ', "truNgay": "' + ((Array.isArray(F.tru) && F.tru[2] && (F.tru[2].han || F.tru[2].viet)) || 'null') + '"'
    + ', "ky": null'
    + ', "daiVanHienTai": ' + (F.daiVanHienTai ? '"' + (F.daiVanHienTai.han || F.daiVanHienTai.viet) + '"' : 'null') + ' }\n```';
};

// fetch giả định tuyến: /chat/completions → SSE theo kịch bản các round; /api/log-error → theo cài đặt
const makeChatFetch = ({ rounds, logStatus = 200, logBody = { ok: true, id: 'le-9' }, logReject = false, onLog }) => {
  let round = 0, logCalls = 0;
  return (url, init = {}) => {
    const u = String(url);
    if (u.includes('/chat/completions')) {
      const evs = rounds[Math.min(round, rounds.length - 1)];
      round++;
      return Promise.resolve(sseResponse(evs));
    }
    if (u.includes(LOG_URL)) {
      logCalls++;
      if (onLog) onLog({ url: u, init, call: logCalls });
      if (logReject) return Promise.reject(new Error('network down'));
      return Promise.resolve(new Response(JSON.stringify(logBody), { status: logStatus, headers: { 'Content-Type': 'application/json' } }));
    }
    return Promise.reject(new Error('fetch giả: URL lạ ' + u));
  };
};

const CFG = { enabled: true, endpoint: '/zai/api/paas/v4', model: 'glm-5.3-flash', apiKey: '', preset: 'zai-proxy' };
const Q = 'Thầy xem giúp con đại vận hiện tại có nên chuyển việc không'; // không trivial, không synthesis → round 1 bật tools

// ============================================================================
//  T1-T4 + timeout — qua execTool (dispatcher thật mà vòng askAI gọi)
// ============================================================================
await test('T1: fetch OK 200 → kết quả tool nói «đã ghi nhận», sent:true via:fetch, có id, KHÔNG còn logged:true vô điều kiện', async () => {
  let captured;
  await withEnv(async (url, init) => { captured = { url: String(url), init }; return new Response(JSON.stringify({ ok: true, id: 'le-123' }), { status: 200 }); }, null, async () => {
    const r = await execTool('log_error', ARGS, R);
    assert.equal(captured.url, LOG_URL, 'phải POST đúng /api/log-error');
    assert.equal(captured.init.method, 'POST');
    assert.ok(captured.init.body.includes('wrong_claim'), 'body phải mang đủ báo cáo lỗi');
    assert.equal(r.sent, true);
    assert.equal(r.via, 'fetch');
    assert.equal(r.id, 'le-123', 'phải trả về id server cấp để UI trích');
    assert.equal(r.logged, undefined, 'không được giữ trường logged:true vô điều kiện cũ');
    assert.ok(/đã được ghi nhận/.test(r.note), 'note thành công phải nói «Lỗi đã được ghi nhận (id …)»');
  });
});

await test('T2: fetch chết + sendBeacon có và trả true → VẪN gửi được (via:beacon), báo đã ghi nhận', async () => {
  await withEnv(async () => { throw new Error('network down'); }, true, async (beaconCalls) => {
    const r = await execTool('log_error', ARGS, R);
    assert.equal(r.sent, true);
    assert.equal(r.via, 'beacon');
    assert.equal(beaconCalls.length, 1);
    assert.equal(beaconCalls[0].url, LOG_URL);
    assert.ok(/đã được ghi nhận/.test(r.note));
    assert.equal(r.logged, undefined);
  });
});

await test('T3: fetch chết + KHÔNG có sendBeacon → sent:false via:none, KHÔNG logged:true, note cấm model nói «đã log» với user', async () => {
  await withEnv(async () => { throw new Error('network down'); }, false, async () => {
    const r = await execTool('log_error', ARGS, R);
    assert.equal(r.sent, false, 'phải có cờ sent:false');
    assert.equal(r.via, 'none');
    assert.equal(r.logged, undefined, 'KHÔNG được chứa logged:true khi chưa gửi được');
    assert.ok(/GỬI THẤT BẠI/.test(r.note), 'note phải nói GỬI THẤT BẠI');
    assert.ok(/KHÔNG nói rằng đã log|KHÔNG nói với người dùng rằng lỗi đã được ghi/.test(r.note), 'note phải cấm model khoe «đã log» với user');
    assert.ok(/ghi nhận ý kiến và sẽ điều chỉnh câu trả lời/.test(r.note), 'note phải chỉ model nói thật: chỉ ghi nhận ý kiến');
  });
});

await test('T4: fetch trả 429 / 413 / 500 (không beacon) → như T3 (sent:false, không logged:true, note GỬI THẤT BẠI)', async () => {
  for (const st of [429, 413, 500]) {
    await withEnv(async () => new Response('rate limited', { status: st }), false, async () => {
      const r = await execTool('log_error', ARGS, R);
      assert.equal(r.sent, false, `status ${st}: sent phải false`);
      assert.equal(r.via, 'none', `status ${st}: via none`);
      assert.equal(r.logged, undefined, `status ${st}: không logged:true`);
      assert.ok(/GỬI THẤT BẠI/.test(r.note), `status ${st}: note phải GỬI THẤT BẠI`);
    });
  }
});

await test('T4b: fetch TREO → timeout 6s của riêng log_error cắt (AbortController cục bộ, không đụng signal user)', async () => {
  let captured;
  const hangFetch = (url, init = {}) => new Promise((resolve, reject) => {
    captured = { url: String(url), signal: init.signal };
    init.signal.addEventListener('abort', () => reject(new DOMException('This operation was aborted', 'AbortError')));
  });
  const realST = globalThis.setTimeout;
  globalThis.setTimeout = (f, ms, ...a) => realST(f, ms >= 1000 ? 30 : ms, ...a); // co 6000ms → 30ms cho test nhanh, khôi phục ngay
  try {
    await withEnv(hangFetch, false, async () => {
      const r = await execTool('log_error', ARGS, R);
      assert.equal(r.sent, false);
      assert.equal(r.via, 'none');
      assert.ok(captured.signal.aborted, 'timeout phải abort fetch qua AbortController cục bộ');
    });
  } finally { globalThis.setTimeout = realST; }
});

// ============================================================================
//  T5 — prompt qua hàm DỰNG THẬT mảng tin nhắn/body (askAI → buildBody thật):
//  chạy askAI với fetch giả BẮT NGUYÊN body request → system/user thật đi qua
// ============================================================================
await test('T5: bắt nguyên body request (buildBody thật) — không lệnh OUTPUT block; có FORMULA_PRECONDITIONS + instruction log_error mới', async () => {
  const captured = [];
  await withEnv((url, init = {}) => {
    const u = String(url);
    if (u.includes('/chat/completions')) { captured.push(JSON.parse(init.body)); return Promise.resolve(sseResponse([contentDelta('Thầy nghe con.'), contentDelta(factsBox())])); }
    return Promise.reject(new Error('URL lạ ' + u));
  }, false, async () => {
    const out = await askAI(Q, R, CFG, {});
    assert.equal(out.source, 'ai');
    assert.equal(captured.length, 1, 'đúng 1 request chat');
    const raw = JSON.stringify(captured[0]);
    assert.ok(!raw.includes('[LỖI ĐÃ GHI NHẬN]'), 'KHÔNG còn lệnh OUTPUT block [LỖI ĐÃ GHI NHẬN] trong system prompt');
    assert.ok(!raw.includes('OUTPUT block'), 'KHÔNG còn chữ OUTPUT block');
    assert.ok(raw.includes('GỌI TOOL log_error'), 'phải còn ra lệnh GỌI TOOL log_error');
    assert.ok(raw.includes('KHÔNG TỰ VIẾT'), 'phải cấm model tự viết «đã log»');
    assert.ok(raw.includes('Tài đảng Sát thành hổ') || raw.includes('财党杀'), 'phải có tiền điều kiện «Tài đảng Sát thành hổ»');
    assert.ok(/Tài đảng Sát[^\n]*thân nhược|thân nhược[^\n]*Tài đảng Sát|财党杀[^\n]*Thân[ ]?[Nn]hược/i.test(raw), 'tiền điều kiện Tài đảng Sát phải GẮN với thân nhược');
    assert.ok(raw.includes('FORMULA_PRECONDITIONS'), 'phải có bảng FORMULA_PRECONDITIONS');
    assert.ok(raw.includes('Tài đa thân nhược'), 'phải có tiền điều kiện «Tài đa thân nhược»');
    assert.ok(raw.includes('Thương quan kiến quan'), 'phải có tiền điều kiện «Thương quan kiến quan»');
    assert.equal(captured[0].temperature, 0.55, 'temperature giữ 0.55');
    assert.ok(!('max_tokens' in captured[0]), 'KHÔNG được thêm max_tokens');
    assert.ok(captured[0].stream === true);
  });
});

// ============================================================================
//  T6 — meta.errorReport qua vòng tool THẬT của askAI (mock stream trả tool_call log_error)
// ============================================================================
await test('T6: vòng tool gọi log_error (fetch OK) → askAI trả meta.errorReport {sent:true, via:"fetch", id} + detail có tool:log_error', async () => {
  const logCalls = [];
  await withEnv(makeChatFetch({
    rounds: [
      [toolDelta('call_1', 'log_error', JSON.stringify(ARGS))],
      [contentDelta('Thầy đã ghi nhận ý kiến của con.'), contentDelta(factsBox())],
    ],
    onLog: (x) => logCalls.push(x),
  }), false, async () => {
    const out = await askAI(Q, R, CFG, {});
    assert.equal(out.source, 'ai', 'phải trả lời AI không fallback: ' + JSON.stringify(out.meta || {}));
    assert.equal(out.meta.detail[0], 'tool:log_error', 'round 1 phải là vòng tool log_error');
    assert.equal(logCalls.length, 1, 'tool phải POST /api/log-error đúng 1 lần');
    assert.ok(out.meta.errorReport, 'meta phải có errorReport cho UI');
    assert.deepEqual(out.meta.errorReport, { sent: true, via: 'fetch', id: 'le-9' });
  });
});

await test('T6b: vòng tool log_error gửi THẤT BẠI (500, không beacon) → meta.errorReport {sent:false, via:"none"} — UI biết mà không khoe', async () => {
  await withEnv(makeChatFetch({
    rounds: [
      [toolDelta('call_1', 'log_error', JSON.stringify(ARGS))],
      [contentDelta('Thầy đã ghi nhận ý kiến của con.'), contentDelta(factsBox())],
    ],
    logStatus: 500,
  }), false, async () => {
    const out = await askAI(Q, R, CFG, {});
    assert.equal(out.source, 'ai');
    assert.deepEqual(out.meta.errorReport, { sent: false, via: 'none' });
  });
});

await test('T6c: hỏi thường KHÔNG gọi log_error → meta KHÔNG có errorReport (không nhiễu UI)', async () => {
  await withEnv(makeChatFetch({ rounds: [[contentDelta('Trả lời thường.'), contentDelta(factsBox())]] }), false, async () => {
    const out = await askAI(Q, R, CFG, {});
    assert.equal(out.source, 'ai');
    assert.equal(out.meta.errorReport, undefined);
  });
});

await test('T7: tool log_error vẫn đăng ký trong AI_TOOLS với required wrong_claim+root_cause (không mất spec)', async () => {
  const t = AI_TOOLS.find((x) => x?.function?.name === 'log_error');
  assert.ok(t, 'log_error phải còn trong AI_TOOLS');
  assert.deepEqual(t.function.parameters.required, ['wrong_claim', 'root_cause']);
});

// ============================================================================
//  T8-T12 [F1a/F1b — kính soát 30/12/2026] beacon native + beacon-sau-413 + cap 16KB
// ============================================================================
await test('T8 [F1a] app NATIVE (Capacitor, đúng điều kiện _resolveNativeUrl đọc): fetch chết + beacon → beacon phải POST URL ĐÃ RESOLVE tuyệt đối, không còn URL tương đối gốc WebView', async () => {
  const realWindow = globalThis.window;
  globalThis.window = { Capacitor: { isNativeAvailable: () => true } }; // window.Capacitor.isNativeAvailable() === true → resolve
  try {
    await withEnv(async () => { throw new Error('network down'); }, true, async (beaconCalls) => {
      const r = await execTool('log_error', ARGS, R);
      assert.equal(beaconCalls.length, 1, 'fetch chết → phải thử beacon');
      assert.equal(beaconCalls[0].url, 'https://battu.god8.shop/api/log-error',
        `beacon phải dùng URL đã qua _resolveNativeUrl (nhận: ${beaconCalls[0].url}) — URL tương đối POST vào capacitor://localhost không bao giờ tới server`);
      assert.equal(r.sent, true);
      assert.equal(r.via, 'beacon');
      assert.ok(/đã được ghi nhận/.test(r.note));
    });
  } finally { if (realWindow === undefined) { try { delete globalThis.window; } catch (_) {} } else globalThis.window = realWindow; }
});

await test('T9 [F1b] fetch trả 413 (worker/admin.js:409 cap 16KB TỪ CHỐI) + beacon CÓ → KHÔNG được rơi sang beacon, sent:false, note GỬI THẤT BẠI', async () => {
  await withEnv(async () => new Response('payload quá lớn', { status: 413 }), true, async (beaconCalls) => {
    const r = await execTool('log_error', ARGS, R);
    assert.equal(beaconCalls.length, 0, `server 413 dứt khoát → KHÔNG beacon (nhận: ${beaconCalls.length} lần — beacon gửi lại cùng body >cap, sendBeacon chỉ «queued» → sent:true NÓI DỐI)`);
    assert.equal(r.sent, false);
    assert.equal(r.via, 'none');
    assert.ok(/GỬI THẤT BẠI/.test(r.note), 'note phải GỬI THẤT BẠI');
  });
});

await test('T10 [F1b] fetch trả 429 / 500 + beacon CÓ → như 413 (không beacon, sent:false)', async () => {
  for (const st of [429, 500]) {
    await withEnv(async () => new Response('no', { status: st }), true, async (beaconCalls) => {
      const r = await execTool('log_error', ARGS, R);
      assert.equal(beaconCalls.length, 0, `status ${st}: không beacon`);
      assert.equal(r.sent, false, `status ${st}: sent false`);
      assert.equal(r.via, 'none', `status ${st}: via none`);
      assert.ok(/GỬI THẤT BẠI/.test(r.note), `status ${st}: note GỬI THẤT BẠI`);
    });
  }
});

await test('T11 [F1b] hồi quy: fetch OK 200 + beacon CÓ → KHÔNG gọi beacon (đường vui không gửi kép)', async () => {
  await withEnv(async () => new Response(JSON.stringify({ ok: true, id: 'le-ok' }), { status: 200 }), true, async (beaconCalls) => {
    const r = await execTool('log_error', ARGS, R);
    assert.equal(beaconCalls.length, 0, 'gửi được rồi thì không beacon nữa');
    assert.equal(r.sent, true);
    assert.equal(r.via, 'fetch');
  });
});

await test('T12 [F1b] body ~20KB (model dài dòng) → payload gửi đi (fetch LẪN beacon) ≤16KB và JSON VẪN HỢP LỆ', async () => {
  const big = 'x'.repeat(10 * 1024);
  const BIG = { wrong_claim: big, user_correction: 'sửa', root_cause: 'bỏ sót', correct_analysis: big };
  const bytes = (s) => new TextEncoder().encode(s).length;
  const okJSON = (s) => { try { const j = JSON.parse(s); return !!(j && typeof j === 'object' && j.wrong_claim); } catch (_) { return false; } };
  // (a) đường fetch: body gửi đi ≤16KB
  let sentBody = '';
  await withEnv(async (url, init = {}) => { sentBody = init.body || ''; return new Response(JSON.stringify({ ok: true, id: 'big-1' }), { status: 200 }); }, true, async () => {
    const r = await execTool('log_error', BIG, R);
    assert.equal(r.sent, true);
  });
  assert.ok(bytes(sentBody) <= 16384, `payload fetch phải ≤16KB trước khi gửi (nhận: ${bytes(sentBody)}B — worker/admin.js:409 sẽ 413)`);
  assert.ok(okJSON(sentBody), 'cắt xong body phải còn là JSON hợp lệ (server parse được)');
  // (b) đường beacon (fetch chết): blob gửi đi ≤16KB
  await withEnv(async () => { throw new Error('network down'); }, true, async (beaconCalls) => {
    const r = await execTool('log_error', BIG, R);
    assert.equal(r.sent, true);
    assert.equal(r.via, 'beacon');
    assert.equal(beaconCalls.length, 1);
    const blobText = await beaconCalls[0].blob.text();
    assert.ok(bytes(blobText) <= 16384, `payload beacon phải ≤16KB (nhận: ${bytes(blobText)}B)`);
    assert.ok(okJSON(blobText), 'beacon body phải JSON hợp lệ');
  });
});

console.log(fails.length ? `\n${fails.length} test TRƯỢT:` : '');
for (const f of fails) console.log('  - ' + f);
console.log(fails.length ? `\n${passed} test đạt, ${fails.length} trượt` : `\n${passed} test đạt`);
process.exit(fails.length ? 1 : 0);
