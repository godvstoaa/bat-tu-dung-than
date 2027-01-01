// ============================================================================
//  language: Node ESM (mjs) | file: scripts/test-ai-repair.mjs | target:
//    src/engine/ai.js (askAI — vòng tự sửa đúng 1 lần, kích hoạt bằng lệch két JSON deterministic)
//    + src/main.js (re-stream bản sửa trong CÙNG bong bóng; log ai_chat thêm repair)
//  [GÓI 3Y 31/12] MỤC 2 — ket chart-facts lệch engine → askAI KHÔNG return ngay: push bản gốc
//    + lệnh sửa (liệt kê TỪNG dòng field: engine = truth (câu trả lời ghi said)), vòng kế stream
//    như thường (cùng gate), parse + validate lần 2, meta.repair = {attempt, mismatches(bản gốc), ok}.
//    Đúng MỘT lượt sửa: sửa vẫn lệch → return kèm factCheck lệch (UI tự in dòng hiệu chỉnh), KHÔNG lần 3.
//    [ĐỔI THEO QUYẾT USER 1/1/2027 — không phải nới test] Thiếu két (declared===null) → CŨNG TỰ SỬA
//    đúng 1 lần: push bản gốc + lệnh bổ sung két NGUYÊN VĂN «[THIẾU KÉT CHART-FACTS] …» kèm ĐÚNG 5
//    giá trị engine (buildChartFacts(R)); bản sửa vẫn thiếu két → trả BẢN SỬA + repair.ok=false,
//    reason='missing_box'; bản sửa rỗng → trả BẢN GỐC (reason='empty' như luật có); nhánh lệch két
//    giữ kind='mismatch'. Tổng ≤ 2 lần sinh cho một lần askAI; Abort (Dừng/đổi lá) giữa lượt sửa →
//    throw như lượt thường; bail giữa lượt sửa → trả bản gốc.
//    Bail giữa lượt sửa → trả bản GỐC + factCheck gốc. Trần giữ nguyên: step<6 && totalAttempts<9,
//    KHÔNG max_tokens, temperature 0.55, KHÔNG hẹn giờ tổng, cùng buildBody.
//  Mock fetch stream SSE như scripts/test-ai-stream-guard.mjs — KHÔNG mạng, KHÔNG gọi AI thật.
//  Chạy: node scripts/test-ai-repair.mjs
// ============================================================================
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { askAI } from '../src/engine/ai.js';
import { analyze } from '../src/engine/chart.js';
import { buildChartFacts } from '../src/engine/chart-facts.js';
import { GAN, ZHI, WX_VI } from '../src/engine/constants.js';

const R = analyze(1990, 5, 15, 8, 30, 'nam', 2026);
const F = buildChartFacts(R);
const cfg = { enabled: true, endpoint: 'https://mock.test/v4', model: 'glm-4.6', apiKey: 'k-test', preset: 'custom' };
const Q = 'Vận năm 2026 của tôi thế nào?'; // không trivial, không synthesis, không crisis
const enc = new TextEncoder();
const realFetch = globalThis.fetch;

// ---- giá trị engine thật của lá mẫu (test tự tính, không hardcode) ----------
const truthDungVi = F.dung.primaryVi;
const truthKyVi = F.ky && F.ky.viet ? F.ky.viet : null;
const truthDayViet = F.tru && F.tru[2] && F.tru[2].viet ? F.tru[2].viet : null;
const truthDayHan = F.tru && F.tru[2] ? F.tru[2].han : null;
const dirOf = (lv) => (!lv ? null : /vượng/.test(lv) ? 'vượng' : /nhược/.test(lv) ? 'nhược' : 'cân bằng');
const truthDir = dirOf(F.vuongNhieu && F.vuongNhieu.level);
const truthDaiViet = F.daiVanHienTai && F.daiVanHienTai.viet ? F.daiVanHienTai.viet : null;
const truthDaiHan = F.daiVanHienTai ? F.daiVanHienTai.han : null;
if (!truthDungVi || !truthDir || !truthDayViet) throw new Error('lá mẫu thiếu dữ liệu engine để dựng khối két');
const WRONG_WX = ['Mộc', 'Hỏa', 'Thổ', 'Kim', 'Thủy'].find((x) => x !== truthDungVi);
const WRONG_DIR = ['vượng', 'nhược', 'cân bằng'].find((x) => x !== truthDir);
const _otherZhiVi = (hanGz) => {
  const z0 = hanGz[1];
  const zk = Object.keys(ZHI).find((k) => k !== z0);
  return ZHI[zk].vi;
};
const wrongDayViet = (GAN[truthDayHan[0]] ? GAN[truthDayHan[0]].vi : truthDayHan[0]) + ' ' + _otherZhiVi(truthDayHan);
const wrongDaiViet = truthDaiHan && GAN[truthDaiHan[0]] ? GAN[truthDaiHan[0]].vi + ' ' + _otherZhiVi(truthDaiHan) : null;
const WRONG_KY_VI = truthKyVi ? ['Mộc', 'Hỏa', 'Thổ', 'Kim', 'Thủy'].find((x) => x !== truthKyVi) : null;
// [MISSING-BOX 1/1] 5 dòng giá trị engine trong lệnh bổ sung két — PHẢI cùng mapping với engine
//   (`_factsValueLines` trong ai.js): dung=primaryVi||primary · vuongNhieu=level · truNgay=viet||han
//   · ky=viet||han · daiVanHienTai=viet||han; thiếu → 'null'. Test (t)/(aa) đối chiếu từng dòng.
const vOf = (v) => (v == null ? 'null' : String(v));
const lineDung = 'dung: ' + vOf(F.dung && (F.dung.primaryVi || F.dung.primary));
const lineVuong = 'vuongNhieu: ' + vOf(F.vuongNhieu && F.vuongNhieu.level);
const lineTruNgay = 'truNgay: ' + vOf(F.tru && F.tru[2] && (F.tru[2].viet || F.tru[2].han));
const lineKy = 'ky: ' + vOf(F.ky && (F.ky.viet || F.ky.han));
const lineDai = 'daiVanHienTai: ' + vOf(F.daiVanHienTai && (F.daiVanHienTai.viet || F.daiVanHienTai.han));

// khối két 5 trường — truyền null cho trường không set
const box = (dung, vuongNhieu, truNgay, ky, daiVanHienTai) => '```chart-facts\n{ "dung": ' + JSON.stringify(dung)
  + ',\n  "vuongNhieu": ' + JSON.stringify(vuongNhieu)
  + ',\n  "truNgay": ' + JSON.stringify(truNgay)
  + ',\n  "ky": ' + JSON.stringify(ky)
  + ',\n  "daiVanHienTai": ' + JSON.stringify(daiVanHienTai) + ' }\n```';
const PRE_WRONG = 'Thầy xem lá rồi. Vận hôm nay thiếu ổn định.';   // prose bản GỐC (khai lệch)
const PRE_FIXED = 'Thầy xem kỹ lại lá. Vận hôm nay như sau.';      // prose bản SỬA (đã sửa giá trị)

const sseLine = (delta) => 'data: ' + JSON.stringify({ choices: [{ delta }] }) + '\n\n';
const sseResponse = (chunks) => new Response(new ReadableStream({
  async start(c) { for (const ch of chunks) c.enqueue(enc.encode(ch)); c.close(); },
}), { status: 200, headers: { 'Content-Type': 'text/event-stream' } });
const contentStream = (text) => sseResponse([sseLine({ content: text }), 'data: [DONE]\n\n']);
const toolRound = (n) => sseResponse([
  'data: ' + JSON.stringify({ choices: [{ delta: { tool_calls: [{ index: 0, id: 'call_' + n, type: 'function', function: { name: 'analyze_year', arguments: '{"year":2026}' } }] } }] }) + '\n\n',
  'data: [DONE]\n\n',
]);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let pass = 0;
const fails = [];
const check = async (name, fn) => {
  try { await fn(realFetch); pass++; console.log('  ✓ ' + name); }
  catch (e) { fails.push(name + ' → ' + e.message); console.log('  ✗ ' + name + ' → ' + String(e.stack || e).split('\n').slice(0, 3).join(' | ')); }
  finally { globalThis.fetch = realFetch; }
};

// ---- kịch bản fetch theo lượt: [{text|tool}] — quá kịch bản → văng (bắt lượt thừa) ----
const mkScripted = (seq, { bodies = null, statuses = null, onAfterCall = null } = {}) => {
  let i = 0;
  return async (url, init = {}) => {
    i++;
    if (bodies && init && init.body) bodies.push(JSON.parse(init.body));
    const step = seq[i - 1];
    if (!step) throw new Error('fetch gọi lượt ' + i + ' — kịch bản chỉ có ' + seq.length + ' lượt (không được có lượt sửa thừa)');
    if (onAfterCall && i === 1) { const r = step.text != null ? contentStream(step.text) : toolRound(i); onAfterCall(); return r; }
    if (step.tool) return toolRound(i);
    return contentStream(step.text);
  };
};

// --- (a) lệch dung → đúng 1 lượt sửa: model gọi đúng 2 lần, KHÔNG lần 3 -------
await check('(a) lệch dung → đúng 1 lượt sửa (2 lần gọi, không lần 3), meta.repair={attempt:1,ok:true}, detail có repair, onStatus «Đang hiệu chỉnh theo engine…»', async () => {
  const bodies = [], statuses = [];
  globalThis.fetch = mkScripted([
    { text: PRE_WRONG + '\n\n' + box(WRONG_WX, truthDir, truthDayViet, truthKyVi, truthDaiViet) },
    { text: PRE_FIXED + '\n\n' + box(truthDungVi, truthDir, truthDayViet, truthKyVi, truthDaiViet) },
  ], { bodies, statuses });
  const res = await askAI(Q, R, cfg, { onStatus: (s) => statuses.push(s) });
  assert.equal(res.source, 'ai');
  assert.equal(bodies.length, 2, 'phải gọi đúng 2 lần (gọi ' + bodies.length + ' lần — không được có lượt sửa thứ 2)');
  assert.ok(res.meta.repair, 'meta.repair phải có');
  assert.equal(res.meta.repair.attempt, 1);
  assert.equal(res.meta.repair.kind, 'mismatch', 'nhánh lệch két phải gắn kind="mismatch"');
  assert.equal(res.meta.repair.ok, true);
  assert.ok(Array.isArray(res.meta.repair.mismatches) && res.meta.repair.mismatches.length >= 1, 'repair.mismatches phải liệt kê mismatch bản GỐC');
  assert.equal(res.meta.repair.mismatches[0].field, 'dung');
  assert.ok((res.meta.detail || []).includes('repair'), 'meta.detail phải thêm «repair» (nhận: ' + JSON.stringify(res.meta.detail) + ')');
  assert.ok(statuses.includes('Đang hiệu chỉnh theo engine…'), 'onStatus phải báo «Đang hiệu chỉnh theo engine…» (nhận: ' + JSON.stringify(statuses) + ')');
  assert.equal(res.meta.factCheck && res.meta.factCheck.ok, true, 'factCheck phải là kết quả validate LẦN 2 (bản sửa đúng)');
});

// --- (b) bản sửa đúng → text = bản sửa, hết chữ sai ---------------------------
await check('(b) bản sửa ĐÚNG → text hiển thị = bản sửa (không còn chữ sai/không còn prose gốc), declaredFacts = két đã sửa, factCheck.ok=true', async () => {
  globalThis.fetch = mkScripted([
    { text: PRE_WRONG + '\n\n' + box(WRONG_WX, truthDir, truthDayViet, truthKyVi, truthDaiViet) },
    { text: PRE_FIXED + '\n\n' + box(truthDungVi, truthDir, truthDayViet, truthKyVi, truthDaiViet) },
  ]);
  const res = await askAI(Q, R, cfg, {});
  assert.equal(res.source, 'ai');
  assert.ok(res.text.includes(PRE_FIXED), 'text phải là BẢN SỬA (nhận: ' + JSON.stringify(res.text.slice(0, 120)) + ')');
  assert.ok(!res.text.includes(PRE_WRONG), 'bản gốc sai KHÔNG được còn trong text hiển thị');
  assert.ok(!res.text.includes(WRONG_WX), 'giá trị sai không được lọt text');
  assert.ok(!res.text.includes('chart-facts'), 'khối két không lọt text');
  assert.equal(res.meta.declaredFacts && res.meta.declaredFacts.dung, truthDungVi);
  assert.equal(res.meta.factCheck.ok, true);
  assert.deepEqual(res.meta.factCheck.mismatches, []);
  assert.equal(res.meta.repair.ok, true);
});

// --- (c) bản sửa VẪN sai → repair.ok=false, gọi 2 lần (KHÔNG lần 3) ----------
await check('(c) bản sửa vẫn sai → repair.ok=false, đúng 2 lần gọi (không sửa lần 2), factCheck lệch như hiện tại để UI vẽ dòng hiệu chỉnh', async () => {
  const bodies = [];
  globalThis.fetch = mkScripted([
    { text: PRE_WRONG + '\n\n' + box(WRONG_WX, truthDir, truthDayViet, truthKyVi, truthDaiViet) },
    { text: PRE_FIXED + '\n\n' + box(WRONG_WX, truthDir, truthDayViet, truthKyVi, truthDaiViet) },
  ], { bodies });
  const res = await askAI(Q, R, cfg, {});
  assert.equal(bodies.length, 2, 'sửa vẫn lệch → KHÔNG được gọi lần 3 (gọi ' + bodies.length + ')');
  assert.equal(res.meta.repair.attempt, 1);
  assert.equal(res.meta.repair.ok, false);
  assert.equal(res.meta.factCheck && res.meta.factCheck.ok, false, 'factCheck phải còn lệch (UI vẽ dòng hiệu chỉnh từ mismatches này)');
  assert.equal(res.meta.factCheck.mismatches[0] && res.meta.factCheck.mismatches[0].field, 'dung');
  assert.equal(res.meta.repair.mismatches[0] && res.meta.repair.mismatches[0].field, 'dung', 'repair.mismatches = mismatch của bản GỐC');
  assert.ok(res.text.includes(PRE_FIXED));
});

// --- (d) Dừng giữa lượt sửa → throw, không lượt 3 -----------------------------
await check('(d) user Dừng GIỮA lượt sửa (stream bản sửa) → rethrow AbortError, đúng 2 lần gọi, không lượt 3, không resolve fallback', async () => {
  let calls = 0, ctrl = null;
  globalThis.fetch = (url, init = {}) => {
    calls++;
    if (calls === 1) return Promise.resolve(contentStream(PRE_WRONG + '\n\n' + box(WRONG_WX, truthDir, truthDayViet, truthKyVi, truthDaiViet)));
    if (init.signal?.aborted) return Promise.reject(new DOMException('This operation was aborted', 'AbortError'));
    return new Promise((resolve) => {
      const stream = new ReadableStream({
        start(c) { ctrl = c; c.enqueue(enc.encode(sseLine({ content: PRE_FIXED }))); },
      });
      init.signal?.addEventListener('abort', () => { try { ctrl.error(new DOMException('This operation was aborted', 'AbortError')); } catch (_) {} });
      resolve(new Response(stream, { status: 200, headers: { 'Content-Type': 'text/event-stream' } }));
    });
  };
  const ac = new AbortController();
  const p = askAI(Q, R, cfg, { signal: ac.signal });
  let settled = null;
  p.then(() => { settled = { resolved: true }; }, (e) => { settled = { resolved: false, name: e && e.name }; });
  await sleep(120); // đang giữa stream bản sửa
  ac.abort();
  await sleep(80);
  globalThis.fetch = realFetch;
  assert.ok(settled, 'phải kết thúc sau abort');
  assert.equal(settled.resolved, false, 'Dừng giữa lượt sửa phải THROW (nhận: ' + JSON.stringify(settled) + ')');
  assert.equal(settled.name, 'AbortError');
  assert.equal(calls, 2, 'abort rồi → KHÔNG được có lượt 3 (calls=' + calls + ')');
});

// --- (e) đổi lá giữa lượt sửa (abort sau bản gốc) → huỷ, không resolve -------
await check('(e) đổi lá số giữa lượt sửa (abort ngay sau khi nhận bản gốc lệch) → huỷ cả lượt sửa (throw AbortError, KHÔNG resolve trả bản gốc/ bản sửa dở)', async () => {
  let calls = 0;
  const ac = new AbortController();
  globalThis.fetch = async (url, init = {}) => {
    calls++;
    if (calls === 1) {
      const wrong = PRE_WRONG + '\n\n' + box(WRONG_WX, truthDir, truthDayViet, truthKyVi, truthDaiViet);
      await contentStream(wrong).text();   // bản gốc về trọn (server xong)
      ac.abort();                           // user đổi lá ĐÚNG SAU đó, trước lượt sửa
      return contentStream(wrong);
    }
    if (init.signal?.aborted) return Promise.reject(new DOMException('This operation was aborted', 'AbortError'));
    return contentStream(PRE_FIXED + '\n\n' + box(truthDungVi, truthDir, truthDayViet, truthKyVi, truthDaiViet));
  };
  const p = askAI(Q, R, cfg, { signal: ac.signal });
  let thrown = null;
  try { await p; } catch (e) { thrown = e; }
  globalThis.fetch = realFetch;
  assert.ok(thrown, 'đổi lá giữa lượt sửa phải huỷ (throw) — resolve là nhiễm card lá mới');
  assert.equal(thrown.name, 'AbortError');
  assert.equal(calls, 2);
});

// --- (f) bail giữa lượt sửa (hết attempt) → trả bản GỐC + factCheck gốc ------
await check('(f) sửa lửng (5 vòng tool + lệch + sửa lại toàn tool) hết attempt → bail trả BẢN GỐC + factCheck gốc, repair.attempt=0 (không phải bản sửa dở)', async () => {
  let calls = 0;
  globalThis.fetch = async () => {
    calls++;
    if (calls <= 5) return toolRound(calls);        // 5 vòng tool
    if (calls === 6) return contentStream(PRE_WRONG + '\n\n' + box(WRONG_WX, truthDir, truthDayViet, truthKyVi, truthDaiViet)); // lệch → gửi lệnh sửa
    return toolRound(calls);                        // lượt sửa lại toàn tool → hết attempt
  };
  const res = await askAI(Q, R, cfg, {});
  globalThis.fetch = realFetch;
  assert.equal(calls, 9, 'trần 9 attempt giữ nguyên (calls=' + calls + ')');
  assert.equal(res.source, 'ai');
  assert.ok(String(res.meta.bailed || '').includes('vượt quá số vòng tối đa'), 'phải bail vì hết attempt (nhận: ' + res.meta.bailed + ')');
  assert.ok(res.text.includes(PRE_WRONG), 'bail giữa lượt sửa phải trả BẢN GỐC (nhận: ' + JSON.stringify(res.text.slice(0, 120)) + ')');
  assert.ok(!res.text.includes(PRE_FIXED), 'không được trả bản sửa dở');
  assert.equal(res.meta.factCheck && res.meta.factCheck.ok, false, 'factCheck GỐC (bản gốc lệch) phải còn nguyên');
  assert.ok(!res.meta.repair || !res.meta.repair.attempt, 'không được gắn repair thành công khi trả bản gốc');
});

// --- (g) [ĐỔI THEO QUYẾT USER 1/1 — lật từ «không két → không sửa»] không két → TỰ SỬA đúng 1 lượt
// (2 lần gọi), bản sửa có két khớp engine → repair={attempt:1, kind:'missing_box', ok:true},
// text hiển thị = bản sửa, không lọt khối thô, onStatus «Đang hiệu chỉnh theo engine…» -------------
await check('(g) [ĐỔI QUYẾT USER 1/1] KHÔNG có khối két → TỰ SỬA ĐÚNG 1 LƯỢT (2 lần gọi), bản sửa có két khớp engine → repair={attempt:1,kind:"missing_box",ok:true}, text = bản sửa, không lọt khối thô', async () => {
  const bodies = [], statuses = [];
  globalThis.fetch = mkScripted([
    { text: PRE_WRONG },
    { text: PRE_FIXED + '\n\n' + box(truthDungVi, truthDir, truthDayViet, truthKyVi, truthDaiViet) },
  ], { bodies });
  const res = await askAI(Q, R, cfg, { onStatus: (s) => statuses.push(s) });
  assert.equal(res.source, 'ai');
  assert.equal(bodies.length, 2, 'không két → phải có ĐÚNG 1 lượt bổ sung két (gọi ' + bodies.length + ' lần)');
  assert.ok(res.meta.repair, 'meta.repair phải có');
  assert.equal(res.meta.repair.attempt, 1);
  assert.equal(res.meta.repair.kind, 'missing_box');
  assert.equal(res.meta.repair.ok, true);
  assert.ok(res.text.includes(PRE_FIXED), 'text hiển thị phải là BẢN SỬA (nhận: ' + JSON.stringify(res.text.slice(0, 80)) + ')');
  assert.ok(!res.text.includes(PRE_WRONG), 'bản gốc không-két KHÔNG được còn trong text hiển thị');
  assert.ok(!res.text.includes('chart-facts'), 'khối két thô không được lọt text');
  assert.equal(res.meta.declaredFacts && res.meta.declaredFacts.dung, truthDungVi, 'declaredFacts = két của BẢN SỬA');
  assert.equal(res.meta.factCheck && res.meta.factCheck.ok, true, 'factCheck = validate BẢN SỬA');
  assert.ok(statuses.includes('Đang hiệu chỉnh theo engine…'), 'onStatus phải báo «Đang hiệu chỉnh theo engine…» (nhận: ' + JSON.stringify(statuses) + ')');
});

// --- (h) 5 vòng tool rồi lệch → lượt sửa vẫn chạy trong totalAttempts<9 ------
await check('(h) 5 vòng tool rồi lệch két → lượt sửa VẪN chạy (totalAttempts<9), sửa xong ok=true; và biến thể hết attempt → bail (kính f)', async () => {
  let calls = 0;
  globalThis.fetch = async () => {
    calls++;
    if (calls <= 5) return toolRound(calls);
    if (calls === 6) return contentStream(PRE_WRONG + '\n\n' + box(WRONG_WX, truthDir, truthDayViet, truthKyVi, truthDaiViet));
    if (calls === 7) return contentStream(PRE_FIXED + '\n\n' + box(truthDungVi, truthDir, truthDayViet, truthKyVi, truthDaiViet));
    throw new Error('gọi lượt ' + calls + ' — chỉ được 7');
  };
  const res = await askAI(Q, R, cfg, {});
  globalThis.fetch = realFetch;
  assert.equal(calls, 7, '5 vòng tool + 1 lệch + 1 sửa = 7 (calls=' + calls + ') — lượt sửa không bị trần step chặn');
  assert.equal(res.meta.repair.attempt, 1);
  assert.equal(res.meta.repair.ok, true);
  assert.ok(res.text.includes(PRE_FIXED));
});

// --- (i) body lượt sửa: temperature 0.55, không max_tokens, bản gốc + lệnh sửa đủ trường ----
await check('(i) body lượt sửa: temperature 0.55, KHÔNG max_tokens, messages có BẢN GỐC kèm két + lệnh sửa liệt kê ĐỦ trường sai dạng «field: engine = truth (câu trả lời ghi said)»', async () => {
  const bodies = [];
  globalThis.fetch = mkScripted([
    { text: PRE_WRONG + '\n\n' + box(WRONG_WX, WRONG_DIR, wrongDayViet, truthKyVi, truthDaiViet) },
    { text: PRE_FIXED + '\n\n' + box(truthDungVi, truthDir, truthDayViet, truthKyVi, truthDaiViet) },
  ], { bodies });
  const res = await askAI(Q, R, cfg, {});
  assert.equal(res.source, 'ai');
  assert.equal(bodies.length, 2);
  const b2 = bodies[1];
  assert.equal(b2.temperature, 0.55, 'temperature lượt sửa phải 0.55');
  assert.ok(!('max_tokens' in b2), 'cấm max_tokens trong body lượt sửa');
  assert.equal(b2.stream, true, 'lượt sửa vẫn stream');
  const msgs = b2.messages || [];
  const lastUser = [...msgs].reverse().find((m) => m.role === 'user');
  const origAssistant = [...msgs].reverse().find((m) => m.role === 'assistant' && m.content && m.content.includes('chart-facts'));
  assert.ok(origAssistant, 'messages phải còn BẢN GỐC kèm két');
  assert.ok(origAssistant.content.includes(WRONG_WX), 'bản gốc trong messages phải kèm giá trị sai để model viết lại');
  assert.ok(lastUser, 'phải có lệnh sửa (user message)');
  assert.ok(lastUser.content.includes('dung: engine = ' + truthDungVi + ' (câu trả lời ghi ' + WRONG_WX + ')'), 'lệnh sửa liệt kê dung: ' + JSON.stringify(lastUser.content).slice(0, 300));
  assert.ok(lastUser.content.includes('vuongNhieu: engine = ' + truthDir + ' (câu trả lời ghi ' + WRONG_DIR + ')'), 'lệnh sửa liệt kê vuongNhieu');
  assert.ok(lastUser.content.includes('truNgay: engine = ' + truthDayViet + ' (câu trả lời ghi ' + wrongDayViet + ')'), 'lệnh sửa liệt kê truNgay');
  assert.ok(lastUser.content.includes('```chart-facts'), 'lệnh sửa đòi khối két đúng 5 trường');
  assert.match(lastUser.content, /viết lại/i, 'lệnh sửa yêu cầu viết lại toàn bộ');
  assert.ok(!('max_tokens' in JSON.parse(JSON.stringify(b2))));
});

// --- (j) ≥300 lá, két sai ngẫu nhiên 1 trường → đúng 1 lượt sửa mỗi lá --------
await check('(j) 300 lá analyze(): két sai ngẫu nhiên 1 trường → LUÔN đúng 1 lượt sửa, repair.mismatches liệt kê ĐÚNG trường, sửa xong factCheck.ok=true', async () => {
  const fields = ['dung', 'vuongNhieu', 'truNgay', 'ky', 'daiVanHienTai'];
  let n = 0, withDv = 0, allOk = 0;
  for (let i = 0; i < 300; i++) {
    const year = 1950 + (i % 76);
    const month = 1 + (i % 12);
    const day = 1 + ((i * 7) % 28);
    const hour = (i * 3) % 24;
    const gender = i % 2 ? 'nam' : 'nữ';
    let R2; try { R2 = analyze(year, month, day, hour, 0, gender, 2026); } catch (_) { continue; }
    // [1/1/2027] KHÔNG truyền refYear — buildChartFacts mặc định năm hiện hành Y NHƯNG validateDeclaredFacts
    //   trong engine (cùng new Date().getFullYear()); trước đây ghim {refYear:2026} → lật năm làm đỏ giả
    //   (lá có cửa sổ đại vận 2026→2027 lệch can-chi). Không phải nới: vẫn sai 1 trường, vẫn sửa 1 lượt.
    const F2 = buildChartFacts(R2);
    const dayTru = Array.isArray(F2.tru) ? F2.tru[2] : null;
    if (!F2.dung.primaryVi || !dayTru || !dayTru.viet) continue;
    // chọn trường sai có truth engine KHÔNG null (daiVan/ky thiếu → chọn trường khác)
    let fld = fields[i % fields.length];
    const truthOf = (f) => f === 'dung' ? F2.dung.primaryVi
      : f === 'vuongNhieu' ? dirOf(F2.vuongNhieu && F2.vuongNhieu.level)
      : f === 'truNgay' ? dayTru.viet
      : f === 'ky' ? (F2.ky && F2.ky.viet)
      : (F2.daiVanHienTai && F2.daiVanHienTai.viet);
    let guard = 0;
    while (!truthOf(fld) && guard++ < 5) fld = fields[(fields.indexOf(fld) + 1) % fields.length];
    if (!truthOf(fld)) continue;
    const wrongOf = (f, t) => f === 'dung' || f === 'ky' ? ['Mộc', 'Hỏa', 'Thổ', 'Kim', 'Thủy'].find((x) => x !== t)
      : f === 'vuongNhieu' ? ['vượng', 'nhược', 'cân bằng'].find((x) => x !== t)
      : f === 'truNgay' ? ((GAN[dayTru.han[0]] ? GAN[dayTru.han[0]].vi : dayTru.han[0]) + ' ' + _otherZhiVi(dayTru.han))
      : ((GAN[F2.daiVanHienTai.han[0]] ? GAN[F2.daiVanHienTai.han[0]].vi : F2.daiVanHienTai.han[0]) + ' ' + _otherZhiVi(F2.daiVanHienTai.han)); // truNgay/daiVanHienTai dựng từ chuỗi HÁN (tránh nhầm chữ Việt)
    const t = truthOf(fld), w = wrongOf(fld, t);
    const ket = (val) => box(
      fld === 'dung' ? val : F2.dung.primaryVi,
      fld === 'vuongNhieu' ? val : dirOf(F2.vuongNhieu && F2.vuongNhieu.level),
      fld === 'truNgay' ? val : dayTru.viet,
      fld === 'ky' ? val : (F2.ky && F2.ky.viet),
      fld === 'daiVanHienTai' ? val : (F2.daiVanHienTai && F2.daiVanHienTai.viet));
    if (fld === 'daiVanHienTai') withDv++;
    let calls = 0;
    globalThis.fetch = async () => {
      calls++;
      if (calls === 1) return contentStream('Luận cho lá ' + i + '.\n\n' + ket(w));
      if (calls === 2) return contentStream('Luận cho lá ' + i + ' (đã đối chiếu engine).\n\n' + ket(t));
      throw new Error('lá ' + i + ' gọi lượt ' + calls + ' — không được có lượt sửa thứ 2');
    };
    const res = await askAI('Vận năm 2026 của tôi thế nào?', R2, cfg, {});
    globalThis.fetch = realFetch;
    n++;
    assert.equal(calls, 2, 'lá ' + i + ' (' + fld + ' sai): phải đúng 1 lượt sửa (calls=' + calls + ')');
    assert.equal(res.meta.repair.attempt, 1, 'lá ' + i + ' repair.attempt phải 1');
    assert.equal(res.meta.repair.ok, true, 'lá ' + i + ' repair.ok phải true');
    assert.equal(res.meta.factCheck.ok, true, 'lá ' + i + ' factCheck lần 2 phải ok');
    assert.ok(res.meta.repair.mismatches.length >= 1 && res.meta.repair.mismatches.some((m) => m.field === fld), 'lá ' + i + ' repair.mismatches phải liệt kê đúng trường ' + fld);
    assert.equal(res.meta.repair.mismatches[0].truth, t, 'lá ' + i + ' mismatch truth phải là giá trị engine');
    allOk++;
  }
  assert.ok(n >= 300, 'phải so ≥300 lá (got ' + n + ')');
  assert.ok(withDv >= 30, 'corpus phải có đủ lá sai trường daiVanHienTai (got ' + withDv + ')');
  console.log(`    … (j) so ${n} lá × 1 trường sai ngẫu nhiên: ${allOk} lá đúng 1 lượt sửa`);
});

// --- (k) hồi quy: khai ĐÚNG ngay từ đầu → KHÔNG sửa ---------------------------
await check('(k) hồi quy: khai ĐÚNG engine ngay từ đầu → 1 lần gọi, KHÔNG lệnh sửa, repair attempt 0', async () => {
  const bodies = [];
  globalThis.fetch = mkScripted([{ text: PRE_FIXED + '\n\n' + box(truthDungVi, truthDir, truthDayViet, truthKyVi, truthDaiViet) }], { bodies });
  const res = await askAI(Q, R, cfg, {});
  assert.equal(bodies.length, 1);
  assert.deepEqual(res.meta.repair, { attempt: 0, ok: null, mismatches: [] });
  assert.equal(res.meta.factCheck.ok, true);
});

// --- (l) hợp đồng main.js: re-stream + log repair (soi nguồn) -----------------
await check('(l) hợp đồng main.js: onStatus «Đang hiệu chỉnh theo engine…» phải XOÁ bong bóng + _gotContent=false (re-stream); log ai_chat thêm repair {attempt,mismatches,ok}', async () => {
  const src = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  const iSt = src.indexOf("'Đang hiệu chỉnh theo engine…'");
  assert.ok(iSt >= 0, 'main.js phải xử lý chuỗi trạng thái sửa «Đang hiệu chỉnh theo engine…»');
  const seg = src.slice(Math.max(0, iSt - 400), iSt + 400);
  assert.match(seg, /_gotContent = false/, 'trước khi token bản sửa tới phải reset _gotContent để re-stream vào bong bóng trống');
  assert.match(seg, /body\.innerHTML\s*=\s*renderThinkingHtml/, 'bong bóng phải được xoá về trạng thái chờ (không giữ chữ cũ)');
  const iLog = src.indexOf("_logEvent('ai_chat'");
  assert.ok(iLog >= 0);
  const segLog = src.slice(iLog, iLog + 1600);
  assert.match(segLog, /repair:\s*_repLog/, 'log ai_chat phải thêm repair');
  const iRep = src.indexOf('const _repLog');
  assert.ok(iRep >= 0, 'phải có _repLog dựng từ meta.repair');
  const segRep = src.slice(iRep, iRep + 400);
  assert.match(segRep, /meta\.repair/, '_repLog phải đọc meta.repair');
  assert.match(segRep, /attempt/, 'repair log phải có attempt');
  assert.match(segRep, /mismatches/, 'repair log phải có mismatches');
});

// --- (m) bất biến nguồn: trần giữ nguyên, không max_tokens mới, không hẹn giờ tổng ----
await check('(m) bất biến nguồn: step<6 && totalAttempts<9 giữ nguyên; max_tokens chỉ ở ping; temperature 0.55; không hẹn giờ tổng; onStatus sửa đúng chuỗi', async () => {
  const src = readFileSync(new URL('../src/engine/ai.js', import.meta.url), 'utf8');
  assert.match(src, /step < 6 && totalAttempts < 9/, 'trần vòng ≤6/≤9 phải giữ nguyên');
  const mtLines = src.split('\n').filter((l) => l.includes('max_tokens'));
  assert.equal(mtLines.length, 1, 'max_tokens chỉ được tồn tại duy nhất ở ping (thấy ' + mtLines.length + ')');
  assert.ok(mtLines[0].includes("'ping'"));
  assert.match(src, /temperature: 0\.55/);
  assert.ok(!/Date\.now\(\)\s*-\s*_tStart\s*>\s*\d+/.test(src), 'cấm bail thời gian TỔNG');
  assert.ok(src.includes("onStatus('Đang hiệu chỉnh theo engine…')") || src.includes('onStatus("Đang hiệu chỉnh theo engine…")'), 'askAI phải bắn onStatus «Đang hiệu chỉnh theo engine…» khi gửi lệnh sửa');
});

// ============================================================================
//  G3f (VÒNG SỬA CUỐI 3/3) — LOW-1 lượt sửa rỗng mất bản gốc · LOW-4 chỉ có khối két →
//  bong bóng trống · LOW-5 dòng status sửa bị đè. Thước đo đỏ→xanh: ~/.zcode/tmp-aierr/g3f/.
//  Kính tái hiện: g3-lens/a2-repair.mjs S5 + a2b-boxonly.mjs + a3-dom-stub.mjs.
// ============================================================================
// --- (n) [G3f/LOW-1] lượt sửa stream ra WHITESPACE → trả BẢN GỐC, repair.reason 'empty' ----
await check('(n) [LOW-1] lượt sửa stream ra WHITESPACE → trả BẢN GỐC nguyên vẹn, meta.repair={attempt:1, ok:false, reason:"empty", mismatches bản gốc}, đúng 2 lần gọi', async () => {
  const bodies = [];
  globalThis.fetch = mkScripted([
    { text: PRE_WRONG + '\n\n' + box(WRONG_WX, truthDir, truthDayViet, truthKyVi, truthDaiViet) },
    { text: '   \n\n  ' },
  ], { bodies });
  const res = await askAI(Q, R, cfg, {});
  assert.equal(res.source, 'ai');
  assert.equal(bodies.length, 2, 'bản sửa rỗng → trả bản gốc, KHÔNG gọi thêm (gọi ' + bodies.length + ')');
  assert.ok(String(res.text || '').includes(PRE_WRONG), 'phải trả BẢN GỐC (nhận: ' + JSON.stringify(String(res.text || '').slice(0, 80)) + ')');
  assert.ok(!String(res.text || '').trim().includes(PRE_FIXED), 'không dính chữ lượt sửa');
  assert.ok(String(res.text || '').trim().length > 0, 'text KHÔNG được rỗng (bong bóng trắng)');
  assert.ok(res.meta.repair, 'meta.repair phải có');
  assert.equal(res.meta.repair.attempt, 1);
  assert.equal(res.meta.repair.ok, false);
  assert.equal(res.meta.repair.reason, 'empty');
  assert.ok(res.meta.repair.mismatches.length >= 1 && res.meta.repair.mismatches[0].field === 'dung', 'repair.mismatches = mismatch của BẢN GỐC');
  assert.equal(res.meta.factCheck && res.meta.factCheck.ok, false, 'factCheck bản gốc (ok=false) — UI vẫn vẽ dòng hiệu chỉnh');
  assert.equal(res.meta.declaredFacts && res.meta.declaredFacts.dung, WRONG_WX, 'declaredFacts = két của bản gốc');
});

// --- (o) [G3f/LOW-1] lượt sửa trả CHỈ khối két (không chữ) → trả BẢN GỐC ---------------------
await check('(o) [LOW-1] lượt sửa chỉ có khối két (không prose) → trả BẢN GỐC + reason "empty" (trước đây text rỗng → bong bóng trắng)', async () => {
  globalThis.fetch = mkScripted([
    { text: PRE_WRONG + '\n\n' + box(WRONG_WX, truthDir, truthDayViet, truthKyVi, truthDaiViet) },
    { text: box(truthDungVi, truthDir, truthDayViet, truthKyVi, truthDaiViet) },
  ]);
  const res = await askAI(Q, R, cfg, {});
  assert.equal(res.source, 'ai');
  assert.ok(String(res.text || '').includes(PRE_WRONG), 'phải trả BẢN GỐC (nhận: ' + JSON.stringify(String(res.text || '').slice(0, 80)) + ')');
  assert.ok(String(res.text || '').trim().length > 0, 'text KHÔNG được rỗng');
  assert.equal(res.meta.repair.attempt, 1);
  assert.equal(res.meta.repair.ok, false);
  assert.equal(res.meta.repair.reason, 'empty');
});

// --- (p) [G3f/LOW-4] câu trả lời CHỈ có khối két → đường «stream rỗng» ĐÃ CÓ của Phase 1 -----
await check('(p) [LOW-4] câu trả lời CHỈ có khối két (không chữ) → KHÔNG trả bong bóng rỗng source=ai: đi đường stream rỗng Phase 1 (retry không tool → không thinking → localFallback), đúng 3 lần gọi', async () => {
  const bodies = [];
  const boxOnly = () => ({ text: box(truthDungVi, truthDir, truthDayViet, truthKyVi, truthDaiViet) });
  globalThis.fetch = mkScripted([boxOnly(), boxOnly(), boxOnly()], { bodies });
  const res = await askAI(Q, R, cfg, {});
  assert.equal(bodies.length, 3, 'phải retry đúng 2 lần theo đường stream rỗng (gọi ' + bodies.length + ')');
  assert.ok(!(res.source === 'ai' && !String(res.text || '').trim()), 'KHÔNG được trả source=ai với text rỗng (bong bóng trắng)');
  assert.equal(res.source, 'local', 'hết retry → đường Phase 1 throw «Phản hồi rỗng» → localFallback (nhận: ' + res.source + ')');
  assert.ok(String(res.text || '').trim().length > 0, 'fallback phải có chữ cho bong bóng');
  assert.ok(!String(res.text || '').includes('chart-facts'), 'khối két không lọt fallback');
});

// --- (q) [G3f/LOW-4] câu trả lời chỉ WHITESPACE (không két) → cũng đường stream rỗng ----------
await check('(q) [LOW-4] câu trả lời chỉ WHITESPACE (không khối két) → không trả bong bóng trắng: retry ×2 → localFallback', async () => {
  globalThis.fetch = mkScripted([{ text: '  ' }, { text: '\n\n' }, { text: ' \n ' }]);
  const res = await askAI(Q, R, cfg, {});
  assert.ok(!(res.source === 'ai' && !String(res.text || '').trim()), 'KHÔNG được trả source=ai với text rỗng');
  assert.equal(res.source, 'local', 'nhận: ' + res.source);
  assert.ok(String(res.text || '').trim().length > 0);
});

// --- (r) [G3f/LOW-5] hợp đồng main.js: dòng hiệu chỉnh giữ chỗ tới token đầu bản sửa ----------
await check('(r) [LOW-5] hợp đồng main.js: onStatus sửa HIỆN ĐÚNG MỘT LẦN (không chồng dấu «……»), GIỮ dòng hiệu chỉnh cho tới token đầu bản sửa (_repairWait chặn status 💭/🔧), onToken nhường chỗ', async () => {
  const src = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  const iSt = src.indexOf("'Đang hiệu chỉnh theo engine…'");
  assert.ok(iSt >= 0, 'main.js phải xử lý chuỗi trạng thái sửa «Đang hiệu chỉnh theo engine…»');
  const iRet = src.indexOf('return;', iSt);
  assert.ok(iRet > iSt);
  const seg = src.slice(Math.max(0, iSt - 300), iRet + 7);
  assert.match(seg, /_repairWait = true/, 'phải bật cờ giữ dòng hiệu chỉnh (_repairWait)');
  assert.match(seg, /renderThinkingHtml\(s\)/, 'render ĐÚNG MỘT dấu … (s đã kết «…» — không cộng thêm)');
  assert.ok(!/renderThinkingHtml\(s \+ '…'\)/.test(seg), 'KHÔNG được cộng «…» thứ hai (chồng dấu «……»)');
  const iGuard = src.indexOf('if (_repairWait) return;');
  assert.ok(iGuard > iSt, 'status khác (💭/🔧) giữa lượt sửa KHÔNG được đè dòng hiệu chỉnh trước token bản sửa');
  const iTok = src.indexOf('_gotContent = true;');
  assert.ok(iTok >= 0);
  const segTok = src.slice(iTok, iTok + 300);
  assert.match(segTok, /_repairWait = false/, 'token đầu của bản sửa tới phải tắt cờ → status nhường chỗ cho chữ');
});

// ============================================================================
//  [MISSING-BOX 1/1/2027 — quyết định user] NHÁNH THỨ HAI của vòng tự sửa: câu trả lời KHÔNG có
//  khối két chart-facts (declared===null) → cũng TỰ SỬA đúng 1 lần. Thước đo đỏ→xanh:
//  ~/.zcode/tmp-aierr/missing-box/ (red.log → green.log).
// ============================================================================
// --- (s) không két ở lượt 1 VÀ lượt 2 → trả BẢN SỬA, ok=false, reason 'missing_box' ----------
await check('(s) [missing_box] KHÔNG két lượt 1 và bản sửa VẪN không két → trả BẢN SỬA, repair.ok=false, reason="missing_box", đúng 2 lần gọi (KHÔNG sửa lần 2)', async () => {
  const bodies = [];
  globalThis.fetch = mkScripted([
    { text: PRE_WRONG },
    { text: PRE_FIXED },
  ], { bodies });
  const res = await askAI(Q, R, cfg, {});
  assert.equal(res.source, 'ai');
  assert.equal(bodies.length, 2, 'vẫn thiếu két → KHÔNG được gọi lần 3 (gọi ' + bodies.length + ')');
  assert.ok(res.text.includes(PRE_FIXED), 'phải trả BẢN SỬA (đã có 5 giá trị engine trong lệnh nên vẫn tốt hơn bản gốc không két; nhận: ' + JSON.stringify(res.text.slice(0, 80)) + ')');
  assert.ok(!res.text.includes(PRE_WRONG), 'bản gốc không-két không được còn trong text');
  assert.equal(res.meta.repair.attempt, 1);
  assert.equal(res.meta.repair.kind, 'missing_box');
  assert.equal(res.meta.repair.ok, false);
  assert.equal(res.meta.repair.reason, 'missing_box');
  assert.equal(res.meta.declaredFacts, null);
  assert.equal(res.meta.factCheck, null);
});

// --- (t) lệnh bổ sung két: NGUYÊN VĂN + đủ 5 dòng giá trị engine ----------------------------
await check('(t) [missing_box] lệnh gửi model NGUYÊN VĂN mở đầu «[THIẾU KÉT CHART-FACTS]», đòi Viết lại TOÀN BỘ + KHÔNG thêm nhận định mới + ĐÚNG MỘT khối ```chart-facts, chứa đủ 5 dòng giá trị engine đúng lá test', async () => {
  const bodies = [];
  globalThis.fetch = mkScripted([
    { text: PRE_WRONG },
    { text: PRE_FIXED + '\n\n' + box(truthDungVi, truthDir, truthDayViet, truthKyVi, truthDaiViet) },
  ], { bodies });
  const res = await askAI(Q, R, cfg, {});
  assert.equal(bodies.length, 2);
  const msgs = bodies[1].messages || [];
  const lastUser = [...msgs].reverse().find((m) => m.role === 'user');
  assert.ok(lastUser, 'phải có lệnh bổ sung két (user message)');
  assert.ok(lastUser.content.startsWith('[THIẾU KÉT CHART-FACTS]'), 'lệnh phải mở đầu nguyên văn (nhận: ' + JSON.stringify(lastUser.content.slice(0, 80)) + ')');
  assert.match(lastUser.content, /Viết lại TOÀN BỘ câu trả lời/);
  assert.match(lastUser.content, /KHÔNG thêm nhận định mới/);
  assert.ok(lastUser.content.includes('```chart-facts'), 'lệnh phải đòi khối ```chart-facts');
  assert.match(lastUser.content, /ĐÚNG MỘT khối/);
  const lines = new Set(lastUser.content.split('\n'));
  assert.ok(lines.has(lineDung), 'thiếu dòng ' + JSON.stringify(lineDung) + ' (có: ' + JSON.stringify([...lines].filter((l) => /^dung:/.test(l))) + ')');
  assert.ok(lines.has(lineVuong), 'thiếu dòng ' + JSON.stringify(lineVuong));
  assert.ok(lines.has(lineTruNgay), 'thiếu dòng ' + JSON.stringify(lineTruNgay));
  assert.ok(lines.has(lineKy), 'thiếu dòng ' + JSON.stringify(lineKy));
  assert.ok(lines.has(lineDai), 'thiếu dòng ' + JSON.stringify(lineDai));
});

// --- (u) body lượt bổ sung két: temperature 0.55, không max_tokens, bản gốc + lệnh -----------
await check('(u) [missing_box] body lượt bổ sung két: temperature 0.55, KHÔNG max_tokens, stream=true, messages còn BẢN GỐC (không két) + lệnh sửa là user message cuối', async () => {
  const bodies = [];
  globalThis.fetch = mkScripted([
    { text: PRE_WRONG },
    { text: PRE_FIXED + '\n\n' + box(truthDungVi, truthDir, truthDayViet, truthKyVi, truthDaiViet) },
  ], { bodies });
  const res = await askAI(Q, R, cfg, {});
  assert.equal(res.source, 'ai');
  assert.equal(bodies.length, 2);
  const b2 = bodies[1];
  assert.equal(b2.temperature, 0.55, 'temperature lượt bổ sung phải 0.55');
  assert.ok(!('max_tokens' in b2), 'cấm max_tokens trong body lượt bổ sung');
  assert.equal(b2.stream, true, 'lượt bổ sung vẫn stream');
  const msgs = b2.messages || [];
  const lastUser = [...msgs].reverse().find((m) => m.role === 'user');
  const origAssistant = [...msgs].reverse().find((m) => m.role === 'assistant' && m.content && m.content.includes(PRE_WRONG));
  assert.ok(origAssistant, 'messages phải còn BẢN GỐC (không két)');
  assert.ok(!origAssistant.content.includes('chart-facts'), 'bản gốc vốn không có két');
  assert.ok(lastUser && lastUser.content.startsWith('[THIẾU KÉT CHART-FACTS]'), 'lệnh bổ sung phải là user message cuối');
});

// --- (w) Dừng GIỮA lượt bổ sung két → throw, không lượt 3 -----------------------------------
await check('(w) [missing_box] user Dừng GIỮA lượt bổ sung két (stream bản sửa) → rethrow AbortError, đúng 2 lần gọi, không lượt 3, không resolve fallback', async () => {
  let calls = 0, ctrl = null;
  globalThis.fetch = (url, init = {}) => {
    calls++;
    if (calls === 1) return Promise.resolve(contentStream(PRE_WRONG));
    if (init.signal?.aborted) return Promise.reject(new DOMException('This operation was aborted', 'AbortError'));
    return new Promise((resolve) => {
      const stream = new ReadableStream({
        start(c) { ctrl = c; c.enqueue(enc.encode(sseLine({ content: PRE_FIXED }))); },
      });
      init.signal?.addEventListener('abort', () => { try { ctrl.error(new DOMException('This operation was aborted', 'AbortError')); } catch (_) {} });
      resolve(new Response(stream, { status: 200, headers: { 'Content-Type': 'text/event-stream' } }));
    });
  };
  const ac = new AbortController();
  const p = askAI(Q, R, cfg, { signal: ac.signal });
  let settled = null;
  p.then(() => { settled = { resolved: true }; }, (e) => { settled = { resolved: false, name: e && e.name }; });
  await sleep(120); // đang giữa stream bản sửa
  ac.abort();
  await sleep(80);
  globalThis.fetch = realFetch;
  assert.ok(settled, 'phải kết thúc sau abort');
  assert.equal(settled.resolved, false, 'Dừng giữa lượt bổ sung két phải THROW (nhận: ' + JSON.stringify(settled) + ')');
  assert.equal(settled.name, 'AbortError');
  assert.equal(calls, 2, 'abort rồi → KHÔNG được có lượt 3 (calls=' + calls + ')');
});

// --- (x) đổi lá GIỮA lượt bổ sung két → huỷ, không resolve ----------------------------------
await check('(x) [missing_box] đổi lá số GIỮA lượt bổ sung két (abort ngay sau bản gốc không két) → huỷ (throw AbortError, KHÔNG resolve trả bản gốc/bản sửa dở)', async () => {
  let calls = 0;
  const ac = new AbortController();
  globalThis.fetch = async (url, init = {}) => {
    calls++;
    if (calls === 1) {
      await contentStream(PRE_WRONG).text();  // bản gốc không két về trọn (server xong)
      ac.abort();                              // user đổi lá ĐÚNG sau đó, trước lượt bổ sung
      return contentStream(PRE_WRONG);
    }
    if (init.signal?.aborted) return Promise.reject(new DOMException('This operation was aborted', 'AbortError'));
    return contentStream(PRE_FIXED + '\n\n' + box(truthDungVi, truthDir, truthDayViet, truthKyVi, truthDaiViet));
  };
  const p = askAI(Q, R, cfg, { signal: ac.signal });
  let thrown = null;
  try { await p; } catch (e) { thrown = e; }
  globalThis.fetch = realFetch;
  assert.ok(thrown, 'đổi lá giữa lượt bổ sung két phải huỷ (throw) — resolve là nhiễm card lá mới');
  assert.equal(thrown.name, 'AbortError');
  assert.equal(calls, 2);
});

// --- (y) 5 vòng tool rồi KHÔNG két → lượt bổ sung vẫn chạy trong trần; hết attempt → bail ----
await check('(y) [missing_box] 5 vòng tool rồi KHÔNG két → lượt bổ sung VẪN chạy trong trần (totalAttempts<9); lượt bổ sung lại toàn tool → hết attempt → bail trả BẢN GỐC (không két)', async () => {
  let calls = 0;
  globalThis.fetch = async () => {
    calls++;
    if (calls <= 5) return toolRound(calls);
    if (calls === 6) return contentStream(PRE_WRONG); // không két → gửi lệnh bổ sung
    return toolRound(calls);                           // lượt bổ sung lại toàn tool → hết attempt
  };
  const res = await askAI(Q, R, cfg, {});
  globalThis.fetch = realFetch;
  assert.equal(calls, 9, 'trần 9 attempt giữ nguyên (calls=' + calls + ')');
  assert.equal(res.source, 'ai');
  assert.ok(String(res.meta.bailed || '').includes('vượt quá số vòng tối đa'), 'phải bail vì hết attempt (nhận: ' + res.meta.bailed + ')');
  assert.ok(res.text.includes(PRE_WRONG), 'bail giữa lượt bổ sung phải trả BẢN GỐC (nhận: ' + JSON.stringify(res.text.slice(0, 80)) + ')');
  assert.equal(res.meta.repair.attempt, 0, 'không gắn repair thành công khi trả bản gốc');
  assert.ok(!res.meta.declaredFacts, 'bản gốc không két → không có declaredFacts (đường bail chỉ gắn khi có két — hợp đồng có sẵn)');
});

// --- (z) bản gốc rỗng/toàn whitespace → KHÔNG kích hoạt nhánh bổ sung két -------------------
await check('(z) [missing_box] câu trả lời gốc rỗng/toàn whitespace → KHÔNG kích hoạt nhánh bổ sung két (đi đường stream rỗng Phase 1 có sẵn), đúng 3 lần gọi → localFallback, không lượt sửa', async () => {
  const bodies = [];
  globalThis.fetch = mkScripted([{ text: '   \n  ' }, { text: '\n\n' }, { text: ' \n ' }], { bodies });
  const res = await askAI(Q, R, cfg, {});
  assert.equal(bodies.length, 3, 'whitespace → đường stream rỗng Phase 1 retry đúng 2 lần (gọi ' + bodies.length + ')');
  assert.equal(res.source, 'local', 'nhận: ' + res.source);
  assert.ok(!(res.meta && res.meta.repair && res.meta.repair.attempt), 'không được có lượt bổ sung két');
  assert.ok(String(res.text || '').trim().length > 0);
});

// --- (aa) ≥300 lá: KHÔNG két → đúng 1 lượt bổ sung, 5 giá trị trong lệnh ≡ buildChartFacts ---
//     [nâng 220→300 — 2/1/2027] đề bài đợt final3-fix: phủ ≥300 lá cho nhánh missing_box.
await check('(aa) [missing_box] 300 lá analyze(): KHÔNG két → LUÔN đúng 1 lượt bổ sung; lệnh chứa 5 dòng giá trị ≡ buildChartFacts(R) TỪNG TRƯỜNG; bản sửa có két khớp engine → kind="missing_box", ok=true', async () => {
  let n = 0;
  for (let i = 0; i < 300; i++) {
    const year = 1950 + (i % 76);
    const month = 1 + (i % 12);
    const day = 1 + ((i * 5) % 28);
    const hour = (i * 7) % 24;
    const gender = i % 2 ? 'nam' : 'nữ';
    let R2; try { R2 = analyze(year, month, day, hour, 0, gender, 2026); } catch (_) { continue; }
    const F2 = buildChartFacts(R2); // KHÔNG refYear — cùng mặc định năm hiện hành với validateDeclaredFacts
    const dayTru = Array.isArray(F2.tru) ? F2.tru[2] : null;
    if (!F2.dung.primaryVi || !dayTru || !(dayTru.viet || dayTru.han)) continue;
    const valOf = (f) => f === 'dung' ? (F2.dung.primaryVi || F2.dung.primary)
      : f === 'vuongNhieu' ? (F2.vuongNhieu && F2.vuongNhieu.level)
      : f === 'truNgay' ? (dayTru.viet || dayTru.han)
      : f === 'ky' ? (F2.ky ? (F2.ky.viet || F2.ky.han) : null)
      : (F2.daiVanHienTai ? (F2.daiVanHienTai.viet || F2.daiVanHienTai.han) : null);
    const fixBox = () => box(valOf('dung'), (F2.vuongNhieu && F2.vuongNhieu.level) || null, valOf('truNgay'), valOf('ky'), valOf('daiVanHienTai'));
    let calls = 0, cmd = null;
    globalThis.fetch = async (url, init = {}) => {
      calls++;
      if (calls === 1) return contentStream('Luận lá ' + i + ' — câu trả lời không kèm khối két.');
      if (init && init.body) { try { const j = JSON.parse(init.body); const u = [...(j.messages || [])].reverse().find((m) => m.role === 'user'); cmd = u && u.content; } catch (_) {} }
      return contentStream('Luận lá ' + i + ' (đã bổ sung két).\n\n' + fixBox());
    };
    const res = await askAI('Vận năm 2026 của tôi thế nào?', R2, cfg, {});
    globalThis.fetch = realFetch;
    n++;
    assert.equal(calls, 2, 'lá ' + i + ': phải đúng 1 lượt bổ sung (calls=' + calls + ')');
    assert.equal(res.meta.repair.kind, 'missing_box', 'lá ' + i + ' repair.kind phải missing_box');
    assert.equal(res.meta.repair.ok, true, 'lá ' + i + ' repair.ok phải true (bản sửa có két khớp engine)');
    assert.ok(res.text.includes('đã bổ sung két'), 'lá ' + i + ' text phải là BẢN SỬA');
    assert.ok(!res.text.includes('chart-facts'), 'lá ' + i + ' khối két không lọt text');
    const lines = new Set(String(cmd || '').split('\n'));
    for (const f of ['dung', 'vuongNhieu', 'truNgay', 'ky', 'daiVanHienTai']) {
      const v = valOf(f);
      assert.ok(lines.has(f + ': ' + vOf(v)), 'lá ' + i + ' dòng ' + f + ' lệch (kỳ vọng ' + JSON.stringify(f + ': ' + v) + ', thực tế ' + JSON.stringify([...lines].filter((l) => l.startsWith(f + ':'))) + ')');
    }
  }
  assert.ok(n >= 300, 'phải so ≥300 lá (got ' + n + ')');
  console.log('    … (aa) so ' + n + ' lá không két: đúng 1 lượt bổ sung, lệnh đủ 5 giá trị engine');
});

console.log(fails.length ? '\n' + fails.length + ' test TRƯỢT:' : '');
for (const f of fails) console.log('  - ' + f);
console.log(fails.length ? '\n' + pass + ' test đạt, ' + fails.length + ' trượt' : '\n' + pass + ' test đạt');
process.exit(fails.length ? 1 : 0);
