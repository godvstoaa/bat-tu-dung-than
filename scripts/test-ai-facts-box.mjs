// ============================================================================
//  language: Node ESM (mjs) | file: scripts/test-ai-facts-box.mjs
//  target: src/engine/chart-facts.js (parseFactsBox/validateDeclaredFacts)
//        + src/engine/ai.js (askAI/streamRound/execTool/AI_TOOLS/SYSTEM_PROMPT)
//  [GÓI 4 — PHASE 2] HỢP ĐỒNG KÉT chart-facts — BẬT MẶC ĐỊNH, client đối chiếu engine.
//  T1  câu trả lời CÓ khối đúng → text sạch (không «chart-facts»), factCheck.ok=true, declaredFacts.dung đúng
//  T2  khối ghi dung SAI → mismatches[0]={field:'dung',said,truth}, ok=false, text vẫn sạch
//  T3  không có khối → declared=null, text nguyên vẹn, không ném
//  T4  JSON hỏng nặng → declared=null, không ném, khối vẫn bị cắt khỏi text
//  T5  streaming: mọi chuỗi onToken phát ra không chứa khối két; phần văn bản trước khối đủ
//  T6  body qua hàm dựng thật CÓ rule mới + ví dụ; AI_TOOLS có get_chart_facts; executor thật === buildChartFacts(R)
//  T7  ma trận validateDeclaredFacts: 'Mộc'='木', hướng vượng/nhược, thiếu/lạ bỏ qua, «không vượng» coi như không khai báo
//      + parseFactsBox tha thứ: phẩy thừa, nháy đơn
//  T8  bất biến nguồn: không max_tokens mới, temperature 0.55, không hẹn giờ tổng, trần vòng ≤6/≤9 giữ nguyên
//  [VÒNG SỬA G4 31/12] T9 (M4) HAI khối két (example sai giữa + đúng cuối) → text sạch cả hai, declared =
//      khối CUỐI cùng parse được, factCheck KHÔNG vu oan từ khối đầu
//      T10 (M10) fence MỘT DÒNG «```chart-facts { json }\n```» → parser vẫn bắt (regex mở khối chung),
//      gate giữ không xả nhãn; T11 (M17) marker xẻ từng ký tự → 0 backtick lọt onToken, văn bản đủ từng chữ;
//      T12 (G) declared trường phi-string (mảng/số) → bỏ qua, không khai báo, không mismatch oan;
//      T13 (A) corpus 320 lá tuổi 1–80: đại vận «hiện tại» trong brief (TIMING 🥇 + TÓM TẮT MỆNH) ===
//      buildChartFacts(R).daiVanHienTai === currentDayun(R) theo cửa sổ startYear.
//  Mọi case chạy qua askAI THẬT + fetch GIẢ (mock SSE — pattern scripts/test-ai-stream-guard.mjs).
//  Không mạng, không gọi AI thật. Chạy: node scripts/test-ai-facts-box.mjs
// ============================================================================
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { askAI, execTool, AI_TOOLS, SYSTEM_PROMPT, buildChartBrief } from '../src/engine/ai.js';
import { analyze } from '../src/engine/chart.js';
import { GAN, ZHI } from '../src/engine/constants.js';
import * as CF from '../src/engine/chart-facts.js';
const { buildChartFacts, parseFactsBox, validateDeclaredFacts } = CF;
const currentDayun = CF.currentDayun; // [G4-A] có thể undefined khi chưa sửa chart-facts.js → T13 đỏ đúng chỗ, không giết cả file

const R = analyze(1990, 6, 15, 10, 0, 'nam', 2026);
const F = buildChartFacts(R);
const cfg = { enabled: true, endpoint: 'https://mock.test/v4', model: 'glm-4.6', apiKey: 'k-test', preset: 'custom' };
const Q = 'Vận năm 2026 của tôi thế nào?'; // không trivial, không synthesis, không crisis
const enc = new TextEncoder();
const realFetch = globalThis.fetch;

// ---- giá trị engine thật của lá mẫu (test tự tính, không hardcode) ----------
const truthDungVi = F.dung.primaryVi;
const wrongDungVi = ['Mộc', 'Hỏa', 'Thổ', 'Kim', 'Thủy'].find((x) => x !== truthDungVi);
const dirOf = (lv) => (!lv ? null : /vượng/.test(lv) ? 'vượng' : /nhược/.test(lv) ? 'nhược' : 'cân bằng');
const truthDir = dirOf(F.vuongNhieu && F.vuongNhieu.level);
const truthDayHan = F.tru && F.tru[2] ? F.tru[2].han : null;
if (!truthDungVi || !truthDir || !truthDayHan) throw new Error('lá mẫu thiếu dữ liệu engine để dựng khối két');

// khối két đúng 5 trường (giá trị đúng) / sai (dung lệch)
const box = (dungVi) => '```chart-facts\n{ "dung": "' + dungVi + '",\n  "vuongNhieu": "' + truthDir + '",\n  "truNgay": "' + truthDayHan + '",\n  "ky": null,\n  "daiVanHienTai": null }\n```';
const PRE = 'Con nhìn lá số rồi. Vận hôm nay như sau.';
const sseLine = (delta) => 'data: ' + JSON.stringify({ choices: [{ delta }] }) + '\n\n';
const sseResponse = (chunks) => new Response(new ReadableStream({
  async start(c) { for (const ch of chunks) c.enqueue(enc.encode(ch)); c.close(); },
}), { status: 200, headers: { 'Content-Type': 'text/event-stream' } });
const contentStream = (text) => async () => sseResponse([sseLine({ content: text }), 'data: [DONE]\n\n']);

let pass = 0;
const fails = [];
const check = async (name, fn) => {
  try { await fn(); pass++; console.log('  ✓ ' + name); }
  catch (e) { fails.push(name + ' → ' + e.message); console.log('  ✗ ' + name + ' → ' + String(e.stack || e).split('\n').slice(0, 3).join(' | ')); }
  finally { globalThis.fetch = realFetch; }
};

// --- T1: khối đúng → text sạch + factCheck ok + declaredFacts đúng -----------
await check('T1 khối ĐÚNG → text sạch (không «chart-facts»/JSON), meta.factCheck.ok===true, meta.declaredFacts.dung đúng', async () => {
  globalThis.fetch = contentStream(PRE + '\n\n' + box(truthDungVi));
  const res = await askAI(Q, R, cfg, {});
  assert.equal(res.source, 'ai');
  assert.ok(!res.text.includes('chart-facts'), 'text trả về KHÔNG được chứa nhãn khối (nhận: ' + res.text.slice(-160) + ')');
  assert.ok(!res.text.includes('"dung"'), 'text trả về KHÔNG được chứa JSON két');
  assert.ok(res.text.includes(PRE), 'phần văn bản luận phải nguyên vẹn');
  assert.ok(res.meta.declaredFacts, 'meta.declaredFacts phải có');
  assert.equal(res.meta.declaredFacts.dung, truthDungVi, 'declaredFacts.dung phải là giá trị model khai (' + truthDungVi + ')');
  assert.ok(res.meta.factCheck, 'meta.factCheck phải có');
  assert.equal(res.meta.factCheck.ok, true, 'factCheck.ok phải true khi khai đúng engine');
  assert.ok(res.meta.factCheck.checked >= 2, 'phải kiểm tối thiểu dung+vuongNhieu (checked=' + (res.meta.factCheck && res.meta.factCheck.checked) + ')');
  assert.deepEqual(res.meta.factCheck.mismatches, []);
});

// --- T2: khối ghi dung SAI → mismatch đúng field/said/truth ------------------
await check('T2 khối dung SAI → mismatches[0]={field:"dung",said:<sai>,truth:<engine>}, ok===false, text vẫn sạch', async () => {
  globalThis.fetch = contentStream(PRE + '\n\n' + box(wrongDungVi));
  const res = await askAI(Q, R, cfg, {});
  assert.ok(!res.text.includes('chart-facts'), 'text trả về phải sạch dù khai sai');
  assert.equal(res.meta.factCheck.ok, false);
  const m = res.meta.factCheck.mismatches[0];
  assert.ok(m, 'phải có ít nhất 1 mismatch');
  assert.equal(m.field, 'dung');
  assert.equal(m.said, wrongDungVi);
  assert.equal(m.truth, truthDungVi);
  assert.ok(!res.meta.factCheck.mismatches.some((x) => x.field === 'truNgay'), 'truNgay khai đúng → không mismatch');
});

// --- T3: không có khối → declared null, text nguyên vẹn, không ném ----------
await check('T3 không có khối → meta.declaredFacts===null, text nguyên vẹn (không trim mất chữ), không ném', async () => {
  globalThis.fetch = contentStream(PRE);
  const res = await askAI(Q, R, cfg, {});
  assert.equal(res.source, 'ai');
  assert.equal(res.meta.declaredFacts, null);
  assert.equal(res.meta.factCheck, null);
  assert.equal(res.text, PRE, 'text không có khối phải nguyên vẹn y hệt model trả');
});

// --- T4: JSON hỏng nặng → declared null, không ném, khối vẫn bị cắt ---------
await check('T4 JSON hỏng nặng → declaredFacts===null, KHÔNG ném, khối hỏng vẫn bị cắt khỏi text', async () => {
  const badBox = '```chart-facts\n{ "dung": >>>??? <<< }\n```\n';
  globalThis.fetch = contentStream(PRE + '\n\n' + badBox);
  const res = await askAI(Q, R, cfg, {});
  assert.equal(res.source, 'ai');
  assert.equal(res.meta.declaredFacts, null, 'JSON không đọc được → declared null');
  assert.equal(res.meta.factCheck, null);
  assert.ok(!res.text.includes('chart-facts'), 'khối hỏng cũng không được lọt vào text');
  assert.ok(!res.text.includes('>>>???'), 'nội dung JSON hỏng không được lọt vào text');
  assert.ok(res.text.includes(PRE));
});

// --- T5: streaming gate — onToken không thấy khối két ------------------------
await check('T5 streaming: mọi chuỗi onToken không chứa «chart-facts»/JSON két; văn bản trước khối phát đủ', async () => {
  const pieces = [PRE.slice(0, 6), PRE.slice(6, 14), PRE.slice(14), '``', '`chart', '-facts\n{ "dung": "', truthDungVi + '" }\n', '```'];
  globalThis.fetch = async () => sseResponse(pieces.map((p) => sseLine({ content: p })).concat(['data: [DONE]\n\n']));
  let deltas = '', lastFull = '';
  const res = await askAI(Q, R, cfg, { onToken: (d, full) => { deltas += d; lastFull = full; } });
  assert.ok(!deltas.includes('chart-facts'), 'delta gom lại KHÔNG được chứa nhãn khối');
  assert.ok(!deltas.includes('"dung"'), 'delta gom lại KHÔNG được chứa JSON két');
  assert.ok(!lastFull.includes('chart-facts'), 'phần hiển thị (arg2) cũng KHÔNG được chứa khối két (nhấp nháy)');
  assert.ok(!lastFull.includes('"dung"'), 'phần hiển thị (arg2) không chứa JSON két');
  assert.ok(deltas.includes(PRE), 'văn bản trước khối phải được phát ĐỦ (' + JSON.stringify(deltas).slice(0, 120) + ')');
  assert.equal(res.text, PRE, 'text cuối = phần luận sạch');
  assert.equal(res.meta.factCheck.ok, true);
});

// --- T5b: khối giữ nhưng JSON HỎNG → xả lại đúng chỗ qua onToken -------------
await check('T5b streaming: khối mở nhưng JSON hỏng nặng → cuối stream xả lại đúng chỗ (đủ chữ trước + sau)', async () => {
  const pieces = ['Phần đầu rõ. ', '```chart-facts\n', '{ rác }', '\n```'];
  globalThis.fetch = async () => sseResponse(pieces.map((p) => sseLine({ content: p })).concat(['data: [DONE]\n\n']));
  let deltas = '';
  const res = await askAI(Q, R, cfg, { onToken: (d) => { deltas += d; } });
  assert.ok(deltas.includes('Phần đầu rõ.'), 'phần trước khối phải phát đủ');
  assert.ok(deltas.includes('{ rác }'), 'nội dung không phải két hợp lệ phải được XẢ LẠI qua onToken');
  assert.equal(res.meta.declaredFacts, null);
  assert.ok(!res.text.includes('chart-facts'), 'khối hỏng vẫn bị cắt khỏi text cuối');
});

// --- T6: prompt có rule mới + ví dụ; tool get_chart_facts hoạt động thật -----
await check('T6 body dựng thật CÓ rule chart-facts + ví dụ; AI_TOOLS có get_chart_facts; execTool thật === buildChartFacts(R)', async () => {
  let body = null;
  globalThis.fetch = async (url, init = {}) => { body = JSON.parse(init.body); return contentStream(PRE)(); };
  const res = await askAI(Q, R, cfg, {});
  assert.equal(res.source, 'ai');
  const sys = (body.messages || []).filter((m) => m.role === 'system').map((m) => m.content).join('\n');
  assert.ok(sys.includes('chart-facts'), 'SYSTEM_PROMPT phải có rule khối két chart-facts');
  assert.ok(sys.includes('```chart-facts'), 'rule phải kèm VÍ DỤ khối fence đúng nhãn');
  assert.ok(sys.includes('{ "dung":'), 'ví dụ phải có trường dung');
  assert.ok(sys.includes('get_chart_facts'), 'rule phải nhắc tool get_chart_facts để tra khi không chắc');
  const t = AI_TOOLS.find((x) => x && x.function && x.function.name === 'get_chart_facts');
  assert.ok(t, 'AI_TOOLS phải có get_chart_facts');
  assert.ok(t.function.parameters && t.function.parameters.type === 'object', 'get_chart_facts không tham số');
  const out = await execTool('get_chart_facts', {}, R);
  assert.deepEqual(out, buildChartFacts(R), 'execTool(get_chart_facts) phải trả đúng buildChartFacts(R)');
});

// --- T7: ma trận validateDeclaredFacts + parseFactsBox tha thứ ----------------
await check('T7 ma trận validateDeclaredFacts (Mộc=木, hướng vượng, thiếu/lạ bỏ qua, «không vượng» coi như không khai báo)', () => {
  const Rs = {
    chart: { pillars: { year: { gan: '庚', zhi: '午' }, month: { gan: '壬', zhi: '午' }, day: { gan: '甲', zhi: '子' }, time: { gan: '甲', zhi: '子' } } },
    strength: { level: 'Thân quá vượng', strong: true, ratio: 0.7 },
    yong: { primary: '木', ji: '土' },
    dayun: [{ ganZhi: '庚午', gan: '庚', zhi: '午', startAge: 31, startYear: new Date().getFullYear() - 7, rating: 'Cát' }], // [độc lập năm — sửa 01/01/2027] startYear ghim 2020 sẽ hết hạn 01/01/2030 → truth daiVan null, mất kiểm assert daiVan (phát hiện qua chạy Date giả 2030-07-01)
  };
  // 'Mộc' = '木' — cùng một hành → cùng kết quả ok
  const v1 = validateDeclaredFacts({ dung: 'Mộc' }, Rs);
  const v2 = validateDeclaredFacts({ dung: '木' }, Rs);
  assert.equal(v1.ok, true, 'dung «Mộc» khớp engine 木');
  assert.equal(v1.checked, 1);
  assert.equal(v2.ok, true, 'dung «木» khớp engine 木');
  // vượng/nhược đồng hướng, chấp nhận biến thể
  for (const s of ['vượng', 'Vượng', 'quá vượng', 'hơi vượng']) {
    const v = validateDeclaredFacts({ vuongNhieu: s }, Rs);
    assert.equal(v.ok, true, 'vuongNhieu «' + s + '» phải đồng hướng vượng');
    assert.equal(v.checked, 1);
  }
  const vn = validateDeclaredFacts({ vuongNhieu: 'nhược' }, Rs);
  assert.equal(vn.ok, false);
  assert.deepEqual({ field: vn.mismatches[0].field, said: vn.mismatches[0].said, truth: vn.mismatches[0].truth }, { field: 'vuongNhieu', said: 'nhược', truth: 'vượng' });
  // «không vượng» → coi như KHÔNG khai báo (không kiểm)
  const vno = validateDeclaredFacts({ vuongNhieu: 'không vượng' }, Rs);
  assert.equal(vno.checked, 0, '«không vượng» không phải lời khai → checked 0');
  assert.equal(vno.ok, true);
  // trường thiếu / trường lạ → bỏ qua
  assert.equal(validateDeclaredFacts({}, Rs).checked, 0);
  const vStrange = validateDeclaredFacts({ truyenLa: 'abc' }, Rs);
  assert.equal(vStrange.checked, 0);
  assert.equal(vStrange.ok, true);
  // truNgay Việt/Hán tương đương; lệch → mismatch truth dạng Việt
  assert.equal(validateDeclaredFacts({ truNgay: 'Giáp Tý' }, Rs).ok, true);
  assert.equal(validateDeclaredFacts({ truNgay: '甲子' }, Rs).ok, true);
  const vt = validateDeclaredFacts({ truNgay: 'Bính Ngọ' }, Rs);
  assert.equal(vt.ok, false);
  assert.equal(vt.mismatches[0].truth, 'Giáp Tý');
  // daiVanHienTai so cùng nguồn buildChartFacts
  assert.equal(validateDeclaredFacts({ daiVanHienTai: 'Canh Ngọ' }, Rs).ok, true);
  assert.equal(validateDeclaredFacts({ daiVanHienTai: '庚午' }, Rs).ok, true);
  const vd = validateDeclaredFacts({ daiVanHienTai: 'Nhâm Thân' }, Rs);
  assert.equal(vd.ok, false);
  assert.equal(vd.mismatches[0].field, 'daiVanHienTai');
  // engine không xác định được đại vận (refYear ngoài khung) → không kiểm
  const vSkip = validateDeclaredFacts({ daiVanHienTai: 'Nhâm Thân' }, Rs, { refYear: 1900 });
  assert.equal(vSkip.checked, 0, 'truth engine null → bỏ qua, không mismatch oan');
  // declared phi object → không ném, ok
  assert.equal(validateDeclaredFacts(null, Rs).ok, true);
  assert.equal(validateDeclaredFacts('x', Rs).checked, 0);
  assert.equal(validateDeclaredFacts([], Rs).checked, 0);
});
await check('T7b parseFactsBox tha thứ JSON hỏng nhẹ (phẩy thừa, nháy đơn) + trả cleanText/raw đúng', () => {
  const t1 = parseFactsBox(PRE + '\n\n```chart-facts\n{ "dung": "Kim", }\n```');
  assert.equal(t1.declared && t1.declared.dung, 'Kim', 'phẩy thừa trước } phải được sửa rồi parse');
  assert.equal(t1.cleanText.trim(), PRE, 'cleanText phải cắt khối');
  assert.ok(t1.raw && t1.raw.includes('Kim'), 'raw phải giữ JSON thô');
  const t2 = parseFactsBox("```\n```chart-facts\n{ 'dung': 'Kim', 'vuongNhieu': 'nhược' }\n```");
  assert.equal(t2.declared && t2.declared.dung, 'Kim', 'nháy đơn phải được sửa rồi parse');
  assert.equal(t2.declared && t2.declared.vuongNhieu, 'nhược');
  const t3 = parseFactsBox('không có khối gì hết');
  assert.equal(t3.declared, null);
  assert.equal(t3.cleanText, 'không có khối gì hết');
  assert.equal(t3.raw, null);
  const t4 = parseFactsBox(null);
  assert.equal(t4.declared, null);
  assert.equal(t4.cleanText, '');
  const t5 = parseFactsBox('mở mà không đóng ```chart-facts\n{ "dung": "Kim" }');
  assert.equal(t5.declared && t5.declared.dung, 'Kim', 'fence không đóng vẫn phải tách được (tránh JSON lọt)');
  assert.ok(!t5.cleanText.includes('"dung"'));
});

// --- T8: bất biến nguồn -------------------------------------------------------
await check('T8 bất biến nguồn: không max_tokens mới; temperature 0.55; không hẹn giờ tổng; trần ≤6 vòng/≤9 attempt giữ nguyên', () => {
  const src = readFileSync(new URL('../src/engine/ai.js', import.meta.url), 'utf8');
  const mtLines = src.split('\n').filter((l) => l.includes('max_tokens'));
  assert.equal(mtLines.length, 1, 'max_tokens chỉ được tồn tại duy nhất ở ping testAIConnection (thấy ' + mtLines.length + ')');
  assert.ok(mtLines[0].includes("'ping'"), 'max_tokens ngoài ping là vi phạm');
  assert.match(src, /temperature: 0\.55/, 'temperature phải giữ 0.55');
  assert.ok(!/Date\.now\(\)\s*-\s*_tStart\s*>\s*\d+/.test(src), 'cấm bail thời gian TỔNG theo _tStart');
  assert.ok(!/totalMs\s*>\s*\d+/.test(src), 'cấm bail thời gian TỔNG theo totalMs');
  assert.match(src, /step < 6 && totalAttempts < 9/, 'trần vòng ≤6/≤9 phải giữ nguyên');
  assert.match(src, /parseFactsBox\(content\)/, 'văn bản cuối phải đi qua parseFactsBox');
});

// ============================================================================
//  [VÒNG SỬA G4 31/12] T9–T13 — hai khối két (M4) · fence một dòng (M10) · marker xẻ mảnh (M17) ·
//  trường phi-string bỏ qua (G) · nhất quán đại vận hiện tại brief↔facts (A)
// ============================================================================
const P1 = 'Câu thứ nhất nói về vận hạn.';
const P2 = 'Câu thứ hai giải thích thêm chi tiết.';

// --- T9 [G4-B] HAI khối két (M4): example SAI giữa câu + khối ĐÚNG cuối -------
await check('T9 [M4/G4-B] HAI khối (sai giữa + đúng cuối): text sạch CẢ HAI khối, declared = khối CUỐI parse được, factCheck KHÔNG soi khối đầu vu oan', async () => {
  const streamText = P1 + '\n' + box(wrongDungVi) + '\n' + P2 + '\n\n' + box(truthDungVi);
  globalThis.fetch = contentStream(streamText);
  let deltas = '';
  const res = await askAI(Q, R, cfg, { onToken: (d) => { deltas += d; } });
  assert.ok(res.text.includes(P1) && res.text.includes(P2), 'prose trước-giữa các khối phải nguyên vẹn (nhận: ' + JSON.stringify(res.text.slice(0, 120)) + ')');
  assert.ok(!res.text.includes('chart-facts'), 'khối THỨ HAI không được lọt vào text (nhận: ' + JSON.stringify(res.text.slice(-160)) + ')');
  assert.ok(!res.text.includes('"dung"'), 'JSON két không được lọt vào text');
  assert.equal(res.meta.declaredFacts && res.meta.declaredFacts.dung, truthDungVi, 'declared phải lấy khối CUỐI CÙNG parse được (giá trị đúng), không phải khối đầu (example sai)');
  assert.ok(res.meta.factCheck, 'factCheck phải có');
  assert.equal(res.meta.factCheck.ok, true, 'factCheck phải soi khối CUỐI (đúng engine) — soi khối đầu là vu oan «Đã hiệu chỉnh»');
  assert.deepEqual(res.meta.factCheck.mismatches, []);
  assert.ok(!deltas.includes('chart-facts') && !deltas.includes('"dung"'), 'gate stream phải gom MỌI khối — không xả khối nào qua onToken');
});

// --- T10 [G4-C] fence MỘT DÒNG (M10): «```chart-facts { json }\n```» ----------
await check('T10 [M10/G4-C] fence một dòng: parser bắt được (regex mở khối CHUNG với gate), declared parse đúng, text sạch, gate không xả nhãn', async () => {
  const oneLine = box(truthDungVi).replace('\n', ' '); // chỉ \n đầu thành khoảng trắng → nhãn + JSON cùng dòng
  globalThis.fetch = contentStream(P1 + '\n\n' + oneLine);
  let deltas = '';
  const res = await askAI(Q, R, cfg, { onToken: (d) => { deltas += d; } });
  assert.ok(res.meta.declaredFacts, 'parser phải parse được khối một dòng (regex mở khối không đòi newline)');
  assert.equal(res.meta.declaredFacts.dung, truthDungVi);
  assert.ok(res.meta.factCheck && res.meta.factCheck.ok === true, 'factCheck ok cho khối một dòng khai đúng');
  assert.ok(!res.text.includes('chart-facts') && !res.text.includes('"dung"'), 'nhãn + JSON một dòng phải bị cắt khỏi text (nhận: ' + JSON.stringify(res.text.slice(-160)) + ')');
  assert.ok(res.text.includes(P1), 'prose trước khối nguyên vẹn');
  assert.ok(!deltas.includes('chart-facts') && !deltas.includes('"dung"'), 'gate phải GIỮ khối một dòng (không giữ rồi xả nhãn)');
});

// --- T11 [G4-E] marker xẻ từng KÝ TỰ (M17): không backtick lọt onToken --------
await check('T11 [M17/G4-E] marker xẻ từng ký tự: 0 backtick lọt onToken (đuôi chưa trọn marker được giữ), văn bản trước đủ từng chữ, khối vẫn parse', async () => {
  const pieces = [P1 + ' ', '`', '`', '`', 'c', 'h', 'a', 'r', 't', '-', 'f', 'a', 'c', 't', 's', '\n', '{ "dung": "', truthDungVi, '" }', '\n', '`', '`', '`'];
  globalThis.fetch = async () => sseResponse(pieces.map((p) => sseLine({ content: p })).concat(['data: [DONE]\n\n']));
  let deltas = '', lastFull = '';
  const res = await askAI(Q, R, cfg, { onToken: (d, f) => { deltas += d; lastFull = f; } });
  assert.ok(!deltas.includes('`'), 'onToken KHÔNG được thấy backtick nào (đuôi chưa trọn marker phải giữ chờ — nhận: ' + JSON.stringify(deltas.slice(-80)) + ')');
  assert.ok(!lastFull.includes('chart-facts') && !lastFull.includes('"dung"'), 'phần hiển thị (arg2) không nháy JSON két');
  assert.ok(deltas.includes(P1), 'văn bản trước khối phải phát ĐỦ từng ký tự (nhận: ' + JSON.stringify(deltas) + ')');
  assert.ok(res.text.includes('Câu thứ nhất nói về vận hạn.'), 'text cuối đủ phần luận (không cắt câm)');
  assert.equal(res.meta.declaredFacts && res.meta.declaredFacts.dung, truthDungVi, 'khối xẻ mảnh vẫn parse đúng');
  assert.ok(res.meta.factCheck && res.meta.factCheck.ok === true);
});

// --- T12 [G] declared trường PHI-STRING → bỏ qua, không khai báo --------------
await check('T12 [G] validateDeclaredFacts: dung/truNgay dạng MẢNG hoặc SỐ → bỏ qua (checked 0, ok true, không String() ép rồi kiểm)', () => {
  const Rs = {
    chart: { pillars: { year: { gan: '庚', zhi: '午' }, month: { gan: '壬', zhi: '午' }, day: { gan: '甲', zhi: '子' }, time: { gan: '甲', zhi: '子' } } },
    strength: { level: 'Thân quá vượng', strong: true, ratio: 0.7 },
    yong: { primary: '木', ji: '土' },
    dayun: [{ ganZhi: '庚午', gan: '庚', zhi: '午', startAge: 31, startYear: 2020, rating: 'Cát' }],
  };
  for (const bad of [{ dung: ['Mộc'] }, { dung: ['木'] }, { dung: 5 }, { truNgay: ['Giáp Tý'] }, { truNgay: 7 }, { ky: ['Thổ'] }, { daiVanHienTai: ['Canh Ngọ'] }, { vuongNhieu: ['vượng'] }]) {
    const v = validateDeclaredFacts(bad, Rs);
    assert.equal(v.checked, 0, 'trường phi-string ' + JSON.stringify(bad) + ' phải bị bỏ qua (checked=' + v.checked + ')');
    assert.equal(v.ok, true, 'trường phi-string ' + JSON.stringify(bad) + ' không được tạo mismatch oan');
    assert.deepEqual(v.mismatches, []);
  }
  // hồi quy: string thật vẫn được kiểm bình thường
  assert.equal(validateDeclaredFacts({ dung: 'Kim' }, Rs).mismatches[0] && validateDeclaredFacts({ dung: 'Kim' }, Rs).mismatches[0].field, 'dung', 'string sai vẫn phải bắt mismatch');
  assert.equal(validateDeclaredFacts({ dung: 'Mộc' }, Rs).ok, true, 'string đúng vẫn ok');
});

// --- T13 [A] corpus 320 lá tuổi 1–80: brief ↔ facts ↔ currentDayun -------------
await check('T13 [A] corpus 320 lá (tuổi 1–80): đại vận «hiện tại» trong brief (TIMING 🥇 + TÓM TẮT MỆNH) === buildChartFacts(R).daiVanHienTai === currentDayun(R) (một phương pháp: cửa sổ startYear)', () => {
  const REF = new Date().getFullYear(); // [đỏ giả ghim năm — sửa 01/01/2027] brief dựng theo NĂM HIỆN HÀNH (buildChartBrief/currentDayun mặc định new Date()) → test lấy CÙNG nguồn, hết ghim 2026
  let n = 0, withDy = 0;
  for (let i = 0; i < 320; i++) {
    const year = REF - 80 + (i % 80); // tuổi 1..80 so với REF (theo năm hiện hành — trước đây ghim 1946+i thì lệch mỗi năm)
    const month = 1 + (i % 12);
    const day = 1 + ((i * 5) % 28);
    const hour = (i * 7) % 24;
    const gender = i % 2 ? 'nam' : 'nữ';
    let R2; try { R2 = analyze(year, month, day, hour, 0, gender, REF); } catch (_) { continue; }
    n++;
    const brief = buildChartBrief(R2);
    const f2 = buildChartFacts(R2, { refYear: REF });
    const dy = currentDayun(R2, { refYear: REF });
    const timingGz = (brief.match(/🥇 ĐẠI VẬN (\S+) \(/) || [])[1] || null;
    const tomLine = brief.split('\n').find((l) => l.startsWith('⭐ TÓM TẮT MỆNH')) || '';
    const tomGz = (tomLine.match(/đại vận (\S+)\[/) || [])[1] || null;
    if (dy) {
      withDy++;
      assert.ok(f2.daiVanHienTai, 'currentDayun có mà facts null @ ' + year + '-' + month + '-' + day);
      assert.equal(f2.daiVanHienTai.han, dy.ganZhi, 'facts.daiVanHienTai !== currentDayun @ ' + year + '-' + month + '-' + day);
      assert.equal(timingGz, dy.ganZhi, 'brief TIMING 🥇 chọn đại vận KHÁC facts: ' + timingGz + ' vs ' + dy.ganZhi + ' @ ' + year + '-' + month + '-' + day + ' h' + hour + ' ' + gender + ' (find(startAge<=age) luôn trúng vận ĐẦU)');
      assert.equal(tomGz, dy.ganZhi, 'brief TÓM TẮT MỆNH chọn đại vận KHÁC facts @ ' + year + '-' + month + '-' + day);
      // cửa sổ startYear: dy thỏa startYear <= REF < startYear+10 và là match cuối cùng trong R.dayun
      const hits = (R2.dayun || []).filter((d) => d && Number.isFinite(Number(d.startYear)) && Number(d.startYear) <= REF && REF < Number(d.startYear) + 10);
      assert.ok(hits.length >= 1 && hits[hits.length - 1] === dy, 'currentDayun phải là match cửa sổ startYear cuối cùng @ ' + year + '-' + month + '-' + day);
    } else {
      assert.equal(f2.daiVanHienTai, null, 'facts phải null khi không có vận thỏa @ ' + year + '-' + month + '-' + day);
      assert.equal(tomGz, null, 'TÓM TẮT không được trống đại vận «hiện tại» khi facts null @ ' + year + '-' + month + '-' + day + ' (nhận: ' + tomGz + ')');
      assert.ok(timingGz === null || timingGz === '?', 'TIMING không được bịa đại vận khi facts null @ ' + year + '-' + month + '-' + day + ' (nhận: ' + timingGz + ')');
    }
  }
  assert.ok(n >= 300, 'corpus phải ≥ 300 lá hợp lệ (got ' + n + ')');
  assert.ok(withDy >= 250, 'corpus phải có đa số lá CÓ đại vận hiện tại để test có ý nghĩa (got ' + withDy + '/' + n + ')');
  console.log(`    … T13 so ${n} lá (có vận: ${withDy})`);
});

// ============================================================================
//  [GÓI 3Y 31/12] MỤC 1 — va chạm alias Tý/Tỵ trong chuẩn hoá can-chi của két.
//  Kính soi (g4b-lens/p2b-alias.mjs): _ascii xoá cả U+0301 (Tý) lẫn U+0323 (Tỵ) → 子 «Tý» và
//  巳 «Tỵ» cùng rơi về «ty»; _gzKey lấy match ĐẦU trong ZHI (= 子) → hai lỗi ngược chiều:
//    G1a khai ĐÚNG «Tân Tỵ» cho trụ ngày 辛巳 → bị chấm SAI (mismatch oan «said Tân Tỵ truth Tân Tỵ»)
//    G1b trụ ngày 甲子 khai SAI «Giáp Tỵ» → được chấm ĐÚNG (false-accept, sai được qua cổng)
//    G1c «Giáp Tí» (i-acute, biến thể chính tả của 子) → mất kiểm (checked=0)
//  G1d quét ≥2000 lá thật qua analyze(): khai ĐÚNG truNgay + daiVanHienTai theo ĐÚNG chuỗi engine
//      → mismatch = 0; khai SAI đổi chi sang chi CÙNG tiền tố ascii (子↔巳) → bắt được 100%.
// ============================================================================
const _Rs3Y = (dayGan, dayZhi, dvGz) => ({
  chart: { pillars: { year: { gan: '戊', zhi: '午' }, month: { gan: '壬', zhi: '午' }, day: { gan: dayGan, zhi: dayZhi }, time: { gan: '戊', zhi: '午' } } },
  strength: { level: 'Thân vượng', strong: true, ratio: 0.6 },
  yong: { primary: '火', ji: '水' },
  dayun: [dvGz ? { ganZhi: dvGz, gan: dvGz[0], zhi: dvGz[1], startAge: 31, startYear: 2020, rating: 'Cát' } : null].filter(Boolean),
});
await check('G1a [3Y] khai ĐÚNG «Tân Tỵ» cho trụ ngày 辛巳 → ok=true, 0 mismatch (hết mismatch oan «Tân Tỵ vs Tân Tỵ»)', () => {
  const Rs = _Rs3Y('辛', '巳', '辛巳');
  const v = validateDeclaredFacts({ truNgay: 'Tân Tỵ', daiVanHienTai: 'Tân Tỵ' }, Rs, { refYear: 2026 });
  assert.equal(v.checked, 2, 'cả truNgay lẫn daiVanHienTai phải được kiểm (checked=' + v.checked + ')');
  assert.deepEqual(v.mismatches, [], 'khai ĐÚNG theo engine không được còn mismatch nào (nhận: ' + JSON.stringify(v.mismatches) + ')');
  assert.equal(v.ok, true);
  // hồi quy chiều ngược: chi thường không va chạm vẫn lệch được bắt
  const vb = validateDeclaredFacts({ truNgay: 'Tân Mão' }, Rs, { refYear: 2026 });
  assert.equal(vb.ok, false, 'khai sai chi thường vẫn phải bắt');
});
await check('G1b [3Y] trụ ngày 甲子 khai SAI «Giáp Tỵ» (chi khác, cùng ascii «ty») → ok=false, bắt được (không còn false-accept)', () => {
  const Rs = _Rs3Y('甲', '子', '甲子');
  const v = validateDeclaredFacts({ truNgay: 'Giáp Tỵ' }, Rs, { refYear: 2026 });
  assert.equal(v.ok, false, '«Giáp Tỵ» cho 甲子 phải bị CHẮT (Tỵ=巳 ≠ 子)');
  assert.equal(v.checked, 1, 'phải được kiểm (không phải bỏ qua)');
  assert.equal(v.mismatches[0] && v.mismatches[0].field, 'truNgay');
  assert.equal(v.mismatches[0] && v.mismatches[0].said, 'Giáp Tỵ');
  assert.equal(v.mismatches[0] && v.mismatches[0].truth, 'Giáp Tý');
});
await check('G1c [3Y] «Giáp Tí» (i-acute) cho 甲子 → chuẩn hoá về 子, được kiểm (checked=1, đúng → ok)', () => {
  const Rs = _Rs3Y('甲', '子', '甲子');
  const v = validateDeclaredFacts({ truNgay: 'Giáp Tí' }, Rs, { refYear: 2026 });
  assert.equal(v.checked, 1, '«Tí» phải được nhận là 子 — không được rớt ra ngoài bảng (checked=' + v.checked + ')');
  assert.equal(v.ok, true);
  const vw = validateDeclaredFacts({ truNgay: 'Kỷ Tí' }, Rs, { refYear: 2026 });
  assert.equal(vw.ok, false, '«Tí» được kiểm thì khai sai can cũng phải bắt');
});
await check('G1d [3Y] quét ≥2000 lá analyze(): khai ĐÚNG truNgay+daiVan (đúng chuỗi engine) → mismatch 0/2000; khai SAI 子↔巳 (cùng tiền tố ascii) → bắt 100%', () => {
  const REF = 2026;
  let n = 0, correctMis = 0, correctChecked = 0, wrongTried = 0, wrongCaught = 0;
  const wrongList = [];
  for (let i = 0; i < 2048; i++) {
    const year = 1946 + (i % 80);
    const month = 1 + (i % 12);
    const day = 1 + ((i * 5) % 28);
    const hour = (i * 7) % 24;
    const gender = i % 2 ? 'nam' : 'nữ';
    let R2; try { R2 = analyze(year, month, day, hour, 0, gender, REF); } catch (_) { continue; }
    const F2 = buildChartFacts(R2, { refYear: REF });
    n++;
    // (1) khai ĐÚNG theo đúng chuỗi engine in
    const dayTru = Array.isArray(F2.tru) ? F2.tru[2] : null;
    if (dayTru && dayTru.han) {
      const v = validateDeclaredFacts({ truNgay: dayTru.viet || dayTru.han }, R2, { refYear: REF });
      correctChecked += v.checked;
      if (v.mismatches.length) correctMis += v.mismatches.length;
    }
    if (F2.daiVanHienTai && F2.daiVanHienTai.viet) {
      const v = validateDeclaredFacts({ daiVanHienTai: F2.daiVanHienTai.viet }, R2, { refYear: REF });
      correctChecked += v.checked;
      if (v.mismatches.length) correctMis += v.mismatches.length;
    }
    // (2) khai SAI: đổi chi sang chi CÙNG tiền tố ascii nếu có (子↔巳 — cặp va chạm duy nhất)
    if (dayTru && dayTru.han && dayTru.viet) {
      const han = dayTru.han, zhiHan = han[1];
      const pair = { 子: '巳', 巳: '子' }[zhiHan];
      if (pair) {
        const wrongHan = han[0] + pair;
        const wrongViet = (GAN[han[0]] ? GAN[han[0]].vi : han[0]) + ' ' + ZHI[pair].vi;
        wrongTried++;
        const vw = validateDeclaredFacts({ truNgay: wrongViet }, R2, { refYear: REF });
        if (vw.ok === false && vw.checked >= 1) wrongCaught++; else wrongList.push(wrongViet + ' @ ' + year + '-' + month + '-' + day);
      }
    }
    if (F2.daiVanHienTai && F2.daiVanHienTai.viet && F2.daiVanHienTai.han) {
      const han = F2.daiVanHienTai.han, zhiHan = han[1];
      const pair = { 子: '巳', 巳: '子' }[zhiHan];
      if (pair) {
        const wrongViet = (GAN[han[0]] ? GAN[han[0]].vi : han[0]) + ' ' + ZHI[pair].vi;
        wrongTried++;
        const vw = validateDeclaredFacts({ daiVanHienTai: wrongViet }, R2, { refYear: REF });
        if (vw.ok === false && vw.checked >= 1) wrongCaught++; else wrongList.push(wrongViet + ' (dv) @ ' + year + '-' + month + '-' + day);
      }
    }
  }
  assert.ok(n >= 2000, 'corpus phải ≥ 2000 lá (got ' + n + ')');
  assert.ok(correctChecked >= n, 'khai đúng phải được kiểm ít nhất 1 trường/lá (checked=' + correctChecked + '/' + n + ')');
  assert.equal(correctMis, 0, 'khai ĐÚNG theo engine: mismatch phải = 0 trên ' + n + ' lá (thấy ' + correctMis + ')');
  assert.ok(wrongTried >= 100, 'cặp 子/巳 phải xuất hiện đủ nhiều trong corpus (tried=' + wrongTried + ')');
  assert.equal(wrongCaught, wrongTried, 'khai SAI cùng tiền tố ascii phải bắt 100% (caught=' + wrongCaught + '/' + wrongTried + ' — sót: ' + wrongList.slice(0, 5).join(' | ') + ')');
  console.log(`    … G1d so ${n} lá: khai đúng → ${correctMis} mismatch; khai sai 子↔巳 → ${wrongCaught}/${wrongTried} bắt được`);
});

// --- T14 [3Y-LOW] marker «chart-facts» nằm trong fence ```json → bỏ dòng mở fence dư ----
await check('T14 [3Y-LOW] marker ket nằm trong fence ```json còn mở → parse được, cleanText bỏ dòng mở fence dư (không để fence lơ lửng)', () => {
  const t = parseFactsBox('Trước đoạn này.\n```json\n{"example": "x"}\n```chart-facts\n{ "dung": "Kim" }\n```');
  assert.equal(t.declared && t.declared.dung, 'Kim', 'khối ket trong fence json vẫn phải parse được');
  assert.ok(!t.cleanText.includes('```json'), 'dòng mở fence dư phải bị bỏ (nhận: ' + JSON.stringify(t.cleanText) + ')');
  assert.ok(t.cleanText.includes('"example"'), 'nội dung json thân fence giữ nguyên (chỉ bỏ đúng dòng mở fence)');
  assert.ok(t.cleanText.includes('Trước đoạn này.'), 'prose trước fence nguyên vẹn');
  // hồi quy: fence code CÓ ĐÓNG hợp lệ đứng trước khối ket → giữ nguyên, không bị xoá oan
  const t2 = parseFactsBox('Đoạn có code.\n```python\nprint(1)\n```\n\n```chart-facts\n{ "dung": "Kim" }\n```');
  assert.equal(t2.declared && t2.declared.dung, 'Kim');
  assert.ok(t2.cleanText.includes('```python'), 'fence hợp lệ KHÔNG được xoá oan');
});

console.log(fails.length ? '\n' + fails.length + ' test TRƯỢT:' : '');
for (const f of fails) console.log('  - ' + f);
console.log(fails.length ? '\n' + pass + ' test đạt, ' + fails.length + ' trượt' : '\n' + pass + ' test đạt');
process.exit(fails.length ? 1 : 0);
