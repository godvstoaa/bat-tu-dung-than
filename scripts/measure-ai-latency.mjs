// ============================================================================
//  ĐO THỜI GIAN CHỜ AI TRONG GAME (QA, chỉ đọc) — việc «AI trong game: trả lời chậm»
//  (WORK_RULES.md §1 dòng 51 · output/ai-chat-2026-11-25/DESIGN.md)
//
//    node scripts/measure-ai-latency.mjs before                          # nhãn: before | after
//    node scripts/measure-ai-latency.mjs after --origin https://battu.god8.shop
//
//  Ra: ĐÚNG MỘT dòng JSON ở stdout, đúng kiểu Latency:
//        { label, npc:[{q,firstMs,totalMs,chars,ok}], master:[…], method: string, caveats: string }
//      + ghi cùng dữ liệu vào output/ai-chat-2026-11-25/measure-<nhãn>.json
//      + diễn biến từng request ở stderr.
//
//  Hai luồng, chạy TUẦN TỰ trên bản live; không đăng nhập; không gửi, không in khoá/token/cookie:
//   · NPC  (4 câu)  POST /api/npc/chat — body y hệt src/game/npc-chat-ui.js › chatBody (không stream).
//   · Thầy (3 câu)  gọi CHÍNH askAI() của game (src/engine/ai.js) từ Node, với lá số, câu hỏi, cấu hình
//     như src/game/master-ui.js › masterChatBody → SSE qua /zai, thinking bật, có vòng lặp tool:
//     body gửi đi y hệt game. Không đặt max_tokens, không đổi model/nhiệt độ (lấy từ engine).
//
//  Trần: ≤ --max-llm (8) yêu cầu LLM, tổng < --budget-min (8) phút. Chạm trần giữa chừng → dừng câu đó
//  qua signal (đúng đường nút ⏹ của người chơi), trả ok:false kèm lý do — không cắt ngầm.
//  Mỗi câu hỏi 1 lần; câu thầy hỏng vì lỗi HTTP/mạng trước khi có chữ nào được đo lại TỐI ĐA 1 lần nếu còn ngân sách.
//
//  Tuỳ chọn khác: --note "<văn bản>" (ghi chú của người đo, in nguyên văn ở cuối caveats);
//  --out-dir <thư mục> (nơi ghi file; cấp tường minh thì --mock cũng ghi file — để tự thử).
//  Tự thử ngoại tuyến (không gọi mạng):
//    node scripts/measure-ai-latency.mjs mock --mock [--mock-503] [--out-dir <thư mục tạm>] [--max-llm N]
// ============================================================================
import { mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { inspect } from 'node:util';
import { buildChartFacts } from '../src/engine/chart-facts.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..');
const OUT_DIR = join(ROOT, 'output', 'ai-chat-2026-11-25');
const DEFAULT_ORIGIN = 'https://battu.god8.shop';
const MASTER_PATH = '/zai/api/paas/v4/chat/completions'; // ai.js:2822-2823 với endpoint của ai-model.js:28
const NPC_PATH = '/api/npc/chat'; // npc-chat-ui.js:51
const PROBE_PATH = '/favicon.ico'; // chỉ để đo nền mạng của máy đo (tài sản tĩnh, không gọi AI)
const UA = 'hq-measure-ai-latency/1.0 (node; QA by site owner)'; // ASCII thuần: giá trị header chỉ nhận Latin-1
// Lá số mẫu theo đề bài 15/06/1995 12:00 (đề bài không ghi giới tính → lấy nam, ghi trong method).
const SAMPLE = { year: 1995, month: 6, day: 15, hour: 12, minute: 0, gender: 'nam' };
// [MISSING-BOX 2/1/2027] câu trả lời mock của chầy đo (vòng role==='tool') phải kết thúc bằng khối
// két chart-facts ĐÚNG engine — thiếu két nay kích hoạt vòng tự sửa 1 lần (ai.js missing_box) →
// totalMs/rounds đo nhầm 2 lượt thay vì 1 lượt sinh. Box từ buildChartFacts của lá mẫu R.
// Khai báo Ở ĐẦY (trước `await main()` dòng 106) — mẫu của lỗi TDZ cũ ghi ở dòng 102.
const factsText = (R) => {
  try {
    const F = buildChartFacts(R);
    return '\n\n```chart-facts\n{ "dung": "' + ((F.dung && (F.dung.primaryVi || F.dung.primary)) || 'null') + '", "vuongNhieu": "' + ((F.vuongNhieu && F.vuongNhieu.level) || 'null') + '", "truNgay": "' + ((Array.isArray(F.tru) && F.tru[2] && (F.tru[2].han || F.tru[2].viet)) || 'null') + '", "ky": null, "daiVanHienTai": ' + (F.daiVanHienTai ? '"' + (F.daiVanHienTai.han || F.daiVanHienTai.viet) + '"' : 'null') + ' }\n```';
  } catch (_) { return ''; }
};
const SHOP_TYPE = 'duoc'; // Dược Phòng — tiệm có hàng và tuyển người (jobs.js JOB_OF_SHOP)
const PLAYER = 'Văn An';
// Nhãn ngôn ngữ game dán vào câu hỏi khi lang = vi — y hệt master-ui.js:78 (chuỗi nội tuyến, không export).
const LANG_VI = '\n[Ngôn ngữ: Trả lời hoàn toàn bằng tiếng Việt thuần, không chèn chữ Hán hay tiếng Anh.]';
const NPC_QS = [
  'Hôm nay phố có chuyện gì mới không?', // hỏi thường
  'Chủ tiệm ở đây lâu chưa, thấy Huyền Thành ngày nào cũng đông.', // hỏi thường
  'Tiệm mở cửa tới mấy giờ?', // xã giao — loại câu máy chủ cache được
  'Tôi mới đến Huyền Thành, nghe nói phố này có nhiều tiên sinh cao nhân ngồi xem lá số cho khách, mà tôi thì chưa hiểu lắm sự khác nhau giữa bát tự và tử vi. Chị kể cho tôi nghe chuyện quen mặc ở đây người ta hay tin phương nào, và khi nào thì nên tới bàn thầy chứ ngồi nhà thì khó biết.', // dài hơn (285 ký tự)
];
const MASTER_QS = ['Mệnh của tôi như thế nào?', 'Tôi hợp làm nghề gì?', 'Tình duyên của tôi thế nào?'];

// ---- tham số -------------------------------------------------------------------
const argv = process.argv.slice(2);
const VALUE_FLAGS = new Set(['--label', '--origin', '--max-llm', '--budget-min', '--note', '--out-dir']);
const val = (k, d) => { const i = argv.indexOf(k); return i >= 0 && argv[i + 1] != null ? argv[i + 1] : d; };
const positional = argv.filter((a, i) => !a.startsWith('--') && !VALUE_FLAGS.has(argv[i - 1]));
const label = val('--label', positional[0] || '');
const intIn = (k, d, lo, hi) => { const n = Number(val(k, d)); return Number.isInteger(n) && n >= lo && n <= hi ? n : d; };
const MAX_LLM = intIn('--max-llm', 8, 1, 8);
const BUDGET_MIN = intIn('--budget-min', 8, 1, 8);
const MOCK = argv.includes('--mock');
const outDirArg = val('--out-dir', '');
const outDir = outDirArg ? join(outDirArg) : OUT_DIR;
const WRITE = !MOCK || !!outDirArg; // mock chỉ ghi file khi --out-dir được cấp tường minh (để tự thử)
const USAGE = 'Dùng: node scripts/measure-ai-latency.mjs <before|after> [--origin <url>] [--max-llm 1..8] [--budget-min 1..8] [--note "<văn bản>"] [--out-dir <thư mục>] [--mock [--mock-503]]';
let origin = '';
try { if (/^https?:/.test(String(val('--origin', DEFAULT_ORIGIN)))) origin = new URL(String(val('--origin', DEFAULT_ORIGIN))).origin; } catch (_) {}
if (!/^[a-z0-9][a-z0-9_-]{0,31}$/.test(label) || !origin) { process.stderr.write(USAGE + '\n'); process.exit(2); }

// Hợp đồng «đúng MỘT dòng JSON ở stdout»: mọi console.* và mọi lần ghi stdout của module game → stderr.
const stdout = process.stdout.write.bind(process.stdout);
const say = (s = '') => process.stderr.write(s + '\n');
const fmt = (x) => (typeof x === 'string' ? x : inspect(x, { depth: 3, breakLength: 160, compact: true }));
for (const k of ['log', 'info', 'debug', 'warn', 'error', 'dir', 'table']) console[k] = (...a) => say(a.map(fmt).join(' '));
process.stdout.write = (chunk, enc, cb) => process.stderr.write(chunk, enc, cb);

const T_RUN = performance.now();
const T_DEADLINE = T_RUN + BUDGET_MIN * 60_000 - 5_000; // dừng cứng câu đang chạy
const RESERVE_MASTER_MS = 120_000, RESERVE_NPC_MS = 15_000; // không mở câu mới nếu không còn đủ cỡ thời gian
const now = () => performance.now();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const cp = (s) => [...String(s ?? '')].length; // số ký tự (code point)
// master-ui.js:27 — bỏ khối <think> (nếu lừa nằm trong content) để tính «chữ người chơi nhìn thấy»
const vis = (s) => String(s ?? '').replace(/<think>[\s\S]*?(<\/think>|$)/g, '');
const kb = (b) => (b ? (b / 1024).toFixed(1) + ' KB' : '0 B');
const n = (v) => (v >= 0 ? v : '—');
const pad = (s) => (s.length > 44 ? s.slice(0, 43) + '…' : s).padEnd(44);
const vnClock = (ms = Date.now()) => new Date(ms + 7 * 3600_000).toISOString().replace('T', ' ').slice(0, 19) + ' giờ VN';
const listQ = (rows) => rows.map((r) => `«${r.q}»`).join(' · ');
const short = (s, k = 80) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, k);
const NOTE_RAW = short(val('--note', ''), 1600); // quá dài thì cắt tại ranh giới từ, có báo — không cắt dở âm tiết
const NOTE = NOTE_RAW.length > 1500 ? NOTE_RAW.slice(0, 1500).replace(/\s+\S*$/, '') + ' …(ghi chú quá dài nên bị cắt)' : NOTE_RAW;

const fatal = [];
process.on('unhandledRejection', (e) => say('⚠ unhandledRejection: ' + short(e?.message || e, 160)));
process.on('uncaughtException', (e) => { fatal.push(short(e?.message || e, 160)); say('⚠ uncaughtException: ' + fatal.at(-1)); });

// KHAI BÁO TRƯỚC main(): main() đọc file cũ ở chính đường dẫn này (bản trước lỗi TDZ ở chỗ này).
const outFile = join(outDir, `measure-${label}.json`);
const result = { label, npc: [], master: [], method: '', caveats: '' };
let exitCode = 0;
try { await main(); } catch (e) {
  exitCode = 1;
  const msg = `SCRIPT DỪNG GIỮA CHỪNG — ${short(e?.stack || e?.message || e, 300)}`;
  say('✗ ' + msg);
  result.caveats = [result.caveats, 'LỖI: ' + msg].filter(Boolean).join('\n');
}
if (fatal.length) result.caveats = [result.caveats, 'Lỗi ngoài luồng: ' + fatal.join(' | ')].filter(Boolean).join('\n');
if (!result.method) result.method = 'script lỗi trước khi ghép phần method — đọc caveats.';

// ---- in kết quả: file trước, rồi ĐÚNG MỘT dòng JSON ra stdout ------------------
if (WRITE) { mkdirSync(outDir, { recursive: true }); writeFileSync(outFile, JSON.stringify(result, null, 2) + '\n'); }
say(`→ ${WRITE ? 'đã ghi ' + (relative(ROOT, outFile).replace(/\\/g, '/') || outFile) : 'mô phỏng, không ghi file'}`);
stdout(JSON.stringify(result) + '\n');
setTimeout(() => process.exit(exitCode), 3000).unref(); // phòng module game để lại timer/treo tiến trình
process.exitCode = exitCode;

// ===================================================================================
async function main() {
  const tImp = now();
  const [ai, AM, ST, FN, FE, NC, IT, JB, MR, I18N] = await Promise.all([
    import('../src/engine/ai.js'), import('../src/game/ai-model.js'), import('../src/game/stations.js'),
    import('../src/game/fortune-npc.js'), import('../src/game/features.js'), import('../src/game/npc-chat-core.js'),
    import('../src/game/items.js'), import('../src/game/jobs.js'), import('../src/game/map-rating.js'), import('../src/game/i18n.js'),
  ]);
  const importMs = Math.round(now() - tImp);
  const need = (m, k, file) => { if (typeof m?.[k] !== 'function') throw new Error(`thiếu ${k} trong ${file}`); };
  need(ai, 'askAI', 'src/engine/ai.js'); need(ai, 'buildChartBrief', 'src/engine/ai.js'); need(ST, 'chartOf', 'src/game/stations.js');
  need(FN, 'framedQuestion', 'src/game/fortune-npc.js'); need(NC, 'cleanInput', 'src/game/npc-chat-core.js'); need(AM, 'gameAiConfig', 'src/game/ai-model.js');
  say(`nạp engine game: ${importMs} ms`);

  // ---- dữ liệu mẫu đúng như game gửi ------------------------------------------
  const R = ST.chartOf({ ...SAMPLE }); // stations.js:60 — lá số người chơi (analyze + cache theo năm)
  const FULL_BRIEF = cp(ai.buildChartBrief(R));
  const CFG = AM.gameAiConfig(ai.getConfig()); // master-ui.js:82
  const M = FN.MASTERS.tubinh; // thầy miếu — thẻ tân thủ «Hỏi Thầy Tử Bình một câu» (tutorial.js:9)
  const personaForce = !!FE.FEATURES.gamePersona; // fortune-ui.js:53
  const cleanVi = typeof I18N.cleanVi === 'function' ? I18N.cleanVi : (s) => s;
  const fmtOut = (s) => cleanVi(MR.softenRatings(s)); // master-ui.js:80, lang = vi
  const clean = (s) => vis(s).trim(); // master-ui.js:27
  const T = IT.SHOP_TYPES?.[SHOP_TYPE] || {};
  const JOB = JB.JOB_OF_SHOP?.[SHOP_TYPE];
  const NPC = { // shop-ui.js:105
    id: `shop:${SHOP_TYPE}:1`, name: T.owner || 'Chủ tiệm', role: `chủ ${T.name || 'tiệm'}`,
    shop: { items: (IT.itemsOfShop?.(SHOP_TYPE) || []).filter((it) => it.price?.xu).slice(0, 12).map((it) => ({ id: it.id, name: it.name, price: Math.round(it.price.xu / 100) })) },
    hiring: JOB && JB.WORK?.[JOB] ? { job: JB.WORK[JOB].name } : null,
  };
  let dayGZ = ''; try { dayGZ = String(ST.todayInfo(new Date()).dayGZ || ''); } catch (_) {} // main.js:789 dayGZ
  const y = R.yong || {};
  const YONG = y.primary ? { primary: y.primary, accent: y.secondary || y.xi || '', ji: y.ji || (y.avoid || [])[0] || '' } : null; // main.js:1784-1785
  const ctx = { lang: 'vi', name: PLAYER, place: T.name || '', hour: new Date().getHours(), ganzhi: dayGZ, job: '', level: 1, wealth: 0, yong: YONG, quest: null, rep: 50 }; // npc-chat-ui.js:49 (người mới: chưa có nghề, cấp 1)
  say(`lá số mẫu ${SAMPLE.day}/${SAMPLE.month}/${SAMPLE.year} ${SAMPLE.hour}:${String(SAMPLE.minute).padStart(2, '0')} ${SAMPLE.gender} · brief đầy đủ ${FULL_BRIEF} ký tự · model ${CFG.model} · ${Array.isArray(ai.AI_TOOLS) ? ai.AI_TOOLS.length : '?'} tool · persona ${M.persona} (personaForce=${personaForce})`);

  // ---- fetch đo: url tương đối → origin, đếm ngân sách, ghi thời điểm có headers ----
  const realFetch = MOCK ? makeMock(NC, argv.includes('--mock-503'), R) : globalThis.fetch;
  const reqLog = [], swallowed = [];
  let llmUsed = 0, npcUsed = 0, probeUsed = 0, cur = null, stopAfter = null;
  globalThis.fetch = async function measureFetch(input, init = {}) {
    const raw = typeof input === 'string' ? input : input instanceof URL ? input.href : String(input?.url ?? '');
    const url = new URL(raw, origin), p = url.pathname, method = String(init.method || 'GET').toUpperCase();
    if (p === '/api/log-error') { swallowed.push('POST ' + p); return new Response('{}', { status: 200 }); } // telemetry của tool log_error (ai.js:1953): nuốt, không ghi log lỗi giả lên prod
    if (url.origin !== origin) throw new Error(`measure: chặn gọi ngoài origin (${url.host})`);
    const isLlm = p === MASTER_PATH, isNpc = p === NPC_PATH, isProbe = p === PROBE_PATH && method === 'GET';
    if (!isLlm && !isNpc && !isProbe) throw new Error(`measure: request ngoài phạm vi ${method} ${p}`);
    if (isLlm) {
      const overTotal = llmUsed >= MAX_LLM, overQ = !!cur && cur.reqs >= cur.allow, overTime = now() >= T_DEADLINE;
      if (overTotal || overQ || overTime) {
        if (cur) { cur.stop = overTime && !overTotal && !overQ ? 'time' : 'budget'; cur.ac.abort(); }
        throw new DOMException('This operation was aborted', 'AbortError'); // đúng đường askAI ném khi người chơi bấm ⏹
      }
      llmUsed++; if (cur) cur.reqs++;
    } else if (isNpc) npcUsed++; else probeUsed++;
    const headers = new Headers(init.headers); // cùng gốc với game.html như trình duyệt cùng nguồn
    headers.set('Origin', origin); headers.set('Referer', origin + '/game.html'); headers.set('User-Agent', UA);
    const rec = { kind: isLlm ? 'llm' : isNpc ? 'npc' : 'probe', at: now(), ms: -1, status: 0, bytes: typeof init.body === 'string' ? Buffer.byteLength(init.body) : 0 };
    reqLog.push(rec);
    const tag = isLlm ? `vòng ${cur ? cur.reqs : '?'}` : isNpc ? 'NPC' : 'nền mạng';
    try {
      const res = await realFetch(url.href, { ...init, headers });
      rec.ms = Math.round(now() - rec.at); rec.status = res.status;
      if (isLlm && !res.ok) { try { rec.errBody = (await res.clone().text()).slice(0, 240); } catch (_) {} }
      say(`   → ${tag}: HTTP ${res.status} · headers sau ${rec.ms} ms${isProbe ? '' : ` · gửi ${kb(rec.bytes)}`}${rec.errBody ? ` · thân lỗi: ${short(rec.errBody, 200)}` : ''}`);
      return res;
    } catch (e) {
      rec.ms = Math.round(now() - rec.at); rec.err = e.name;
      say(`   → ${tag}: LỖI ${e.name} sau ${rec.ms} ms — ${short(e.message || e, 120)}`);
      throw e;
    }
  };

  async function probe() {
    const t = now();
    try { const res = await fetch(PROBE_PATH, { method: 'GET' }); await res.arrayBuffer(); return { ms: Math.round(now() - t), status: res.status }; }
    catch (e) { return { ms: Math.round(now() - t), status: 0, err: e.name }; }
  }

  // ---- NPC: đúng lệnh gửi của npc-chat-ui.js:46-51 ----
  const npcInfo = [];
  async function npcAsk(q) {
    const c = NC.cleanInput(q), text = c.ok ? c.text : q;
    const route = NC.route(text);
    const info = { intent: route.intent, status: 0, fallback: null, cached: false, err: null, text: '' };
    const row = { q: text.length > 60 ? text.slice(0, 60) + '…' : text, firstMs: -1, totalMs: -1, chars: 0, ok: false };
    if (T_DEADLINE - now() < RESERVE_NPC_MS) { info.err = 'bỏ qua — hết thời gian'; return { row, info }; }
    const ac = new AbortController(), tm = setTimeout(() => ac.abort(), Math.max(0, T_DEADLINE - now())), t0 = now();
    try {
      const res = await fetch(NPC_PATH, { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ npc: NPC, text, ctx }), signal: ac.signal });
      row.firstMs = Math.round(now() - t0); info.status = res.status;
      const raw = await res.text();
      row.totalMs = Math.round(now() - t0);
      let r = null; try { r = JSON.parse(raw); } catch (_) {}
      if (res.ok && r && r.ok === true && typeof r.text === 'string') {
        row.chars = cp(r.text); row.ok = !r.fallback; info.fallback = r.fallback ?? null; info.cached = !!r.cached; info.text = r.text;
      } else info.err = r?.err ? `HTTP ${res.status} ${r.err}` : `HTTP ${res.status} ${short(raw, 80)}`;
    } catch (e) {
      row.totalMs = Math.round(now() - t0); info.err = `lỗi ${e.name}: ${short(e.message || e, 80)}`;
    } finally { clearTimeout(tm); }
    return { row, info };
  }

  // ---- Thầy: gọi CHÍNH askAI() như master-ui.js:82-90 ----
  const masterInfo = [];
  async function masterAsk(q, allow, history) {
    const question = FN.framedQuestion('tubinh', q) + LANG_VI; // master-ui.js:79
    const ac = new AbortController();
    cur = { ac, reqs: 0, allow, stop: null };
    const ev = { first: null, think: null, tokens: 0, allChars: 0, lastFull: '' };
    const t0 = now(), ms = () => Math.round(now() - t0), reqLogStart = reqLog.length;
    const hard = setTimeout(() => { if (cur && cur.ac === ac) { cur.stop = 'time'; ac.abort(); } }, Math.max(0, T_DEADLINE - t0));
    let out = null, err = null;
    try {
      out = await ai.askAI(question, R, CFG, {
        history, signal: ac.signal, persona: M.persona, personaForce, // master-ui.js:83
        onStatus: (s) => {
          if (s.startsWith('💭')) { if (ev.think == null) { ev.think = ms(); say(`   💭 mô hình bắt đầu nghĩ: ${ev.think} ms`); } }
          else if (s.startsWith('🔧')) say(`   ${short(s, 80)} · ${ms()} ms`);
        },
        onToken: (d, full) => {
          const t = ms(); ev.tokens++; ev.allChars += cp(d); ev.lastFull = full;
          if (ev.first == null && /\S/.test(vis(full))) { ev.first = t; say(`   ✍ chữ nội dung đầu người chơi thấy: ${t} ms`); }
        },
      });
    } catch (e) { err = e; }
    clearTimeout(hard);
    const totalMs = ms(), stop = cur.stop, reqs = cur.reqs;
    cur = null;
    const mine = reqLog.slice(reqLogStart).filter((r) => r.kind === 'llm'), lastRec = mine.at(-1);
    const byteFirst = mine.map((r) => (r.ms >= 0 ? Math.round(r.at - t0 + r.ms) : -1)); // lúc có headers từng vòng (≈ byte đầu), tính từ lúc gọi askAI
    const prep = mine[0] ? Math.round(mine[0].at - t0) : null; // engine chuẩn bị prompt cục bộ trước vòng 1 (ai.js:2783-2802: persona, brief, RAG, não)
    const text = out ? String(out?.text ?? '') : '', meta = out?.meta || {};
    const ok = !!out && out.source === 'ai' && !meta.bailed;
    const http = lastRec && (lastRec.status !== 200 || lastRec.err)
      ? `HTTP ${lastRec.status || 0}${lastRec.err ? ' (' + lastRec.err + ')' : ''}${lastRec.errBody ? ' — ' + short(lastRec.errBody, 160) : ''}` : null;
    const reason = ok ? null
      : stop === 'budget' ? `chạm trần ${MAX_LLM} yêu cầu LLM ở vòng ${reqs + 1}, dừng qua signal`
      : stop === 'time' ? 'chạm trần thời gian của script, dừng qua signal'
      : err ? `askAI ném ${err.name}: ${short(err.message || err, 80)}`
      : meta.bailed ? `askAI dừng: ${meta.bailed}`
      : out?.source === 'crisis' ? 'cổng khủng hoảng chặn, không gọi mạng'
      : out?.source === 'local' ? `rơi về luận cục bộ (why=${meta.why || '-'}${meta.error ? ', lỗi: ' + short(meta.error, 80) : ''}${http ? '; vòng cuối ' + http : ''})`
      : 'không có kết quả';
    const info = { ok, reason, httpFail: !ok && ev.first == null && !stop && !!http, returned: !!out, sent: mine.length > 0, retry: false,
      rounds: Array.isArray(meta.detail) ? meta.detail.join(' > ') : `${reqs} request`, think: ev.think, prep, byteFirst, text };
    const row = { q: q.slice(0, 60), firstMs: ev.first ?? -1, totalMs, chars: out ? cp(text) : cp(vis(ev.lastFull)), ok };
    if (prep != null) say(`   ⏱ engine chuẩn bị prompt cục bộ trước vòng 1: ${prep} ms`);
    say(`   ${ok ? '✓ stream xong trọn vẹn' : '✗ ' + reason} · ${totalMs} ms · ${row.chars} ký tự${ev.tokens ? ` · ${ev.tokens} token nội dung (mọi vòng: ${ev.allChars} ký tự)` : ''} · ${info.rounds}${meta.totalMs != null ? ` · askAI tự ghi totalMs=${meta.totalMs}` : ''}`);
    say(`   trích lời thầy: ${short(out ? text : vis(ev.lastFull), 110) || '(trống)'}`);
    return { row, info };
  }

  const history = []; // master-ui.js:49 — cộng dồn như một phiên hỏi liên tiếp
  const historyAt = (i) => history.slice(0, 2 * i); // lịch sử đúng lúc câu thứ i được hỏi lần đầu
  async function askMaster(i, allow, note) {
    const q = MASTER_QS[i];
    say(`[thầy ${i + 1}/${MASTER_QS.length}] «${q}»${note ? ' — ' + note : ''}`);
    if (stopAfter || allow < 1 || T_DEADLINE - now() < RESERVE_MASTER_MS) {
      const why = stopAfter || (allow < 1 ? `hết ngân sách ${MAX_LLM} yêu cầu LLM` : 'hết thời gian');
      result.master[i] = { q, firstMs: -1, totalMs: -1, chars: 0, ok: false };
      masterInfo[i] = { ok: false, reason: `không gửi — ${why}`, httpFail: false, returned: false, sent: false, retry: false, rounds: 'không gửi', prep: null, byteFirst: [], think: null, text: '' };
      say(`   ✗ không gửi — ${why}`);
      return;
    }
    const { row, info } = await masterAsk(q, allow, historyAt(i));
    info.retry = !!note;
    result.master[i] = row; masterInfo[i] = info;
    const lastRec = reqLog.filter((r) => r.kind === 'llm').at(-1);
    if (lastRec && (lastRec.status === 429 || /ai_disabled/.test(lastRec.errBody || ''))) stopAfter = `dừng sớm các câu còn lại: vòng cuối của câu vừa rồi nhận HTTP ${lastRec.status}${lastRec.errBody ? ' (' + short(lastRec.errBody, 70) + ')' : ''}`;
  }

  // ---- chạy tuần tự ------------------------------------------------------------
  const p1 = await probe(), p2 = await probe();
  say(`nền mạng máy đo: GET ${PROBE_PATH} lần đầu ${p1.ms} ms (HTTP ${p1.status}), lần sau ${p2.ms} ms (HTTP ${p2.status})`);
  for (const q of NPC_QS) {
    const { row, info } = await npcAsk(q);
    result.npc.push(row); npcInfo.push(info);
    say(`[npc] «${short(row.q, 50)}» ý định ${info.intent} · HTTP ${info.status} · headers ${row.firstMs} ms · JSON xong ${row.totalMs} ms · ${row.chars} ký tự · ok=${row.ok}${info.fallback ? ` (fallback: ${info.fallback})` : ''}${info.cached ? ' · TRÚNG CACHE' : ''}${info.err ? ' · ' + info.err : ''}`);
  }
  for (let i = 0; i < MASTER_QS.length; i++) {
    await askMaster(i, MAX_LLM - llmUsed - (MASTER_QS.length - i - 1)); // mỗi câu sau còn được tối thiểu 1 vòng
    const info = masterInfo[i];
    if (info.returned) history.push({ role: 'user', content: MASTER_QS[i] }, { role: 'assistant', content: clean(fmtOut(info.text)) }); // master-ui.js:95 — game đẩy vào history bất kể nguồn trả lời
  }
  const retried = [];
  for (let i = 0; i < MASTER_QS.length; i++) {
    const f = masterInfo[i];
    if (!f.httpFail || stopAfter || MAX_LLM - llmUsed < 1 || T_DEADLINE - now() < RESERVE_MASTER_MS) continue;
    const first = f.reason;
    await askMaster(i, MAX_LLM - llmUsed, 'đo lại vì lần 1 hỏng ở tầng HTTP/mạng, chưa có chữ nào');
    retried.push(`«${MASTER_QS[i]}» lần 1: ${first}; lần 2: ${masterInfo[i].ok ? 'đo được' : masterInfo[i].reason}`);
  }

  // ---- bảng tóm tắt (stderr) + chữ method / caveats ----------------------------
  say('─'.repeat(110));
  for (const [i, r] of result.npc.entries()) { const f = npcInfo[i]; say(`NPC   ${pad(r.q)} headers ${String(n(r.firstMs)).padStart(6)} ms · xong ${String(n(r.totalMs)).padStart(6)} ms · ${String(r.chars).padStart(4)} ký tự · ok=${r.ok}${f.fallback ? ` (fallback ${f.fallback})` : ''}${f.cached ? ' · CACHE' : ''} · HTTP ${f.status}`); }
  for (const [i, r] of result.master.entries()) { const f = masterInfo[i]; say(`THẦY  ${pad(r.q)} chữ đầu ${String(n(r.firstMs)).padStart(6)} ms · xong ${String(n(r.totalMs)).padStart(6)} ms · ${String(r.chars).padStart(4)} ký tự · ok=${r.ok} · ${f.rounds}${f.retry ? ' (đo lại)' : ''}${f.think != null ? ` · 💭 ${f.think} ms` : ''}${f.reason ? ' · ' + f.reason : ''}`); }

  const L = [];
  const nn = result.npc.length, fb = npcInfo.filter((i) => i.fallback), cached = npcInfo.filter((i) => i.cached);
  if (nn && fb.length === nn && fb.every((i) => i.fallback === 'login')) {
    L.push(`NPC — KHÔNG đo được độ trễ LLM: script không đăng nhập (theo đề bài) nên ${nn}/${nn} câu bị worker/npc-chat.js:43 trả fallback:'login' TRƯỚC hạn mức, cache xã giao (npc-chat.js:57-62) và llmChat (npc-chat.js:77). firstMs/totalMs của NPC vì thế chỉ là mạng + nhánh trước LLM của một khách, ok=false; cache xã giao không quan sát được vì nằm sau bước đăng nhập. Muốn có số NPC thật (phần server NPC sẽ sửa) phải đo bằng tài khoản đã đăng nhập — ngoài phạm vi lần đo này.`);
  } else if (fb.length) {
    L.push(`NPC — ${fb.length}/${nn} câu nhận fallback (${[...new Set(fb.map((i) => i.fallback))].join(', ')}): không phải số đo LLM, ok=false.${nn > fb.length ? ` ${nn - fb.length} câu còn lại máy chủ trả lời thật.` : ''}`);
  } else if (nn) L.push(`NPC — ${nn}/${nn} câu được máy chủ trả lời thật${cached.length ? ` (${cached.length} câu trúng cache xã giao — không gọi LLM)` : ''}.`);
  const first0 = masterInfo.find((f) => f.sent);
  if (result.master.length) {
    L.push(`Thầy — đo ở tầng fetch từ Node nên KHÔNG gồm: (1) thời gian tải + chạy chunk engine lười ở câu đầu của người chơi (master-ui.js:52-55; ở Node lần nạp các module engine mất ${importMs} ms — chỉ để tham khảo, máy người chơi khác xa); (2) trễ vẽ rAF ≤ 16 ms; (3) tốc độ mạng máy người chơi. Ngược lại, số của câu hỏi đầu ĐÃ gồm ${first0?.prep != null ? first0.prep : '?'} ms engine chuẩn bị prompt cục bộ trước khi gửi request (ai.js:2783-2802). Lá số mẫu là lá ${SAMPLE.gender}. Mỗi câu chạy đúng 1 lần nên sai số lớn: mô hình không tất định, số vòng tool do mô hình quyết định (lần này: ${masterInfo.map((i) => i.rounds).join(' | ')}).`);
  }
  const tl = masterInfo.map((f, i) => f.sent ? `«${result.master[i].q}» [${f.rounds}] gọi askAI → gửi vòng 1 sau ${f.prep} ms → byte đầu ${f.byteFirst.join('/')} ms → ${f.think != null ? 'bắt đầu nghĩ ' + f.think + ' ms → ' : ''}chữ nội dung đầu ${n(result.master[i].firstMs)} ms → xong ${n(result.master[i].totalMs)} ms` : null).filter(Boolean);
  if (tl.length) L.push(`Diễn tiến lúc chờ của thầy (tính từ lúc gọi askAI — để tìm chỗ chậm): ${tl.join(' || ')}.`);
  for (const [i, r] of result.master.entries()) if (!r.ok) L.push(`Thầy «${r.q}» ok:false — ${masterInfo[i].reason}.`);
  for (const t of retried) L.push('Thầy ' + t + '.');
  for (const [i, r] of result.npc.entries()) if (!r.ok && !npcInfo[i].fallback) L.push(`NPC «${r.q}» ok:false — ${npcInfo[i].err || 'HTTP ' + npcInfo[i].status}.`);
  if (stopAfter) L.push(stopAfter + '.');
  if (swallowed.length) L.push(`Đã nuốt ${swallowed.length} call ngoài phạm vi đo (${[...new Set(swallowed)].join(', ')}): không gửi lên mạng.`);
  if (!MOCK) L.push(`Nền mạng của máy đo (để tách phần mạng khỏi số trên, chỉ tham khảo): GET ${PROBE_PATH} lần đầu ${p1.ms} ms, nối lại ${p2.ms} ms.`);
  const prev = WRITE ? previousRun(outFile) : null;
  if (prev) L.push(`File kết quả này ĐÈ lên lần đo trước ở cùng file (ghi lúc ${prev.at}): npc totalMs [${prev.nTotal}] ms; master firstMs [${prev.mFirst}] / totalMs [${prev.mTotal}] ms; method lúc đó: «${prev.method}» — khác method lần này thì không so từng số được.`);
  if (NOTE) L.push('Ghi chú người đo: ' + NOTE);
  result.caveats = L.join('\n');

  const llmRecs = reqLog.filter((r) => r.kind === 'llm'), sizes = llmRecs.filter((r) => r.bytes > 0).map((r) => r.bytes);
  result.method = [
    `Đo tuần tự bằng Node ${process.version} từ máy chạy script tới ${MOCK ? 'MÔ PHỎNG (không gọi mạng)' : `bản live ${origin}`} lúc ${vnClock()}; không đăng nhập; mỗi câu hỏi 1 lần (câu thầy hỏng ở tầng HTTP/mạng trước khi có chữ nào được đo lại tối đa 1 lần nếu còn ngân sách); ${WRITE ? `kết quả ghi ở ${relative(ROOT, outFile).replace(/\\/g, '/') || outFile}` : 'không ghi file'}.`,
    `NPC — ${result.npc.length} câu (${listQ(result.npc)}): POST ${NPC_PATH}, body y hệt src/game/npc-chat-ui.js:46-51 (npc chủ tiệm ${NPC.role} như shop-ui.js:105, ctx người mới chưa có nghề cấp 1, text qua cleanInput), không stream. firstMs = thời điểm có headers; totalMs = JSON về + parse xong; chars = số ký tự trường text; ok = HTTP 2xx VÀ máy chủ trả lời thật (không fallback).`,
    `Thầy — ${result.master.length} câu (${listQ(result.master)}): gọi CHÍNH askAI() (src/engine/ai.js:2754) từ Node với lá số R = chartOf(${SAMPLE.day}/${SAMPLE.month}/${SAMPLE.year} ${SAMPLE.hour}:${String(SAMPLE.minute).padStart(2, '0')}, ${SAMPLE.gender}) (src/game/stations.js:60), cfg = gameAiConfig(getConfig()) → model ${CFG.model}, endpoint ${CFG.endpoint} (src/game/ai-model.js:27); câu gửi = framedQuestion('tubinh', q) + dòng nhãn ngôn ngữ vi như master-ui.js:73-82; persona ${M.persona}, personaForce=${personaForce} (fortune-ui.js:53); history cộng dồn 3 câu như một phiên hỏi liên tiếp (master-ui.js:95). Mỗi vòng = POST ${MASTER_PATH} với body do engine dựng (ai.js:2831-2835): {model, messages, temperature 0.55, stream:true, thinking:{type:'enabled'}, tools ×${Array.isArray(ai.AI_TOOLS) ? ai.AI_TOOLS.length : '?'} + tool_choice:'auto'} — prompt y hệt game (SYSTEM_PROMPT ${cp(ai.SYSTEM_PROMPT)} ký tự, brief đầy đủ ${FULL_BRIEF} ký tự do engine tự chọn phần gửi theo câu hỏi, cộng não/persona/style). firstMs = token NỘI DUNG ĐẦU người chơi thấy (bỏ reasoning); totalMs = lúc askAI trả về (= stream xong trọn vẹn); chars = số ký tự câu trả lời cuối. Các vòng: ${masterInfo.map((i) => i.rounds).join(' | ')}.`,
    `Tổng: ${llmUsed}/${MAX_LLM} yêu cầu LLM${sizes.length ? ` (body gửi ${kb(Math.min(...sizes))}–${kb(Math.max(...sizes))}/vòng)` : ''}, ${npcUsed} request NPC, ${probeUsed} request đo nền mạng; chạy hết ${Math.round((now() - T_RUN) / 1000)} s (trần ${BUDGET_MIN} phút).`,
  ].join('\n');
}

// Lần đo trước ở cùng file (nếu có) — ghi lại số chính để đè file không làm mất dấu vết.
function previousRun(file) {
  try {
    const prev = JSON.parse(readFileSync(file, 'utf8'));
    const num = (rows, k) => (Array.isArray(rows) ? rows.map((r) => (r && Number.isFinite(r[k]) ? r[k] : -1)).join('/') : '-');
    return { at: vnClock(statSync(file).mtimeMs), mFirst: num(prev.master, 'firstMs'), mTotal: num(prev.master, 'totalMs'), nTotal: num(prev.npc, 'totalMs'), method: short(prev.method, 240) };
  } catch (_) { return null; }
}

// Mô phỏng máy chủ để tự thử đoạn đo (không gọi mạng): luồng thầy 2 vòng (tool → trả lời; failFirst: request LLM
// đầu tiên trả 503 như khi proxy hết backend), NPC trả đúng hình dạng thật của máy chủ.
// [MISSING-BOX 2/1/2027] factsText khai báo ở ĐẦU file (trước `await main()`) — xem dòng 42.
function makeMock(NC, failFirst, R) {
  const enc = new TextEncoder();
  const frame = (delta) => enc.encode('data: ' + JSON.stringify({ id: 'mock', choices: [{ index: 0, delta }] }) + '\n\n');
  const DONE = () => enc.encode('data: [DONE]\n\n');
  let llmSeen = 0;
  return async (href, init = {}) => {
    const p = new URL(href).pathname;
    if (p === PROBE_PATH) { await sleep(3); return new Response('x', { status: 200 }); }
    const body = JSON.parse(init.body);
    if (p === NPC_PATH) {
      await sleep(40);
      const intent = NC.route(body.text).intent, text = NC.fallback(body.npc, intent, 1, 'vi');
      return new Response(JSON.stringify(NC.cacheable(intent) ? { ok: true, text, actions: [], cached: true } : { ok: true, text, actions: [], fallback: 'login' }), { status: 200, headers: { 'Content-Type': 'application/json' } });
    }
    if (failFirst && llmSeen++ === 0) return new Response(JSON.stringify({ error: { message: 'mock: mọi backend đều thất bại', type: 'free_disabled' } }), { status: 503, headers: { 'Content-Type': 'application/json' } });
    const last = body.messages[body.messages.length - 1];
    const steps = last.role === 'tool'
      ? [[15, frame({ role: 'assistant', reasoning_content: '…' })], [25, frame({ reasoning_content: '…' })], [10, frame({ content: '\n' })], [15, frame({ content: 'Thầy xem lá số này.' })], [5, frame({ content: factsText(R) })], [5, DONE()]]
      : [[10, frame({ role: 'assistant', reasoning_content: '…' })], [20, frame({ tool_calls: [{ index: 0, id: 'call_mock_1', type: 'function', function: { name: 'analyze_year', arguments: '{"year":' } }] })], [5, frame({ tool_calls: [{ index: 0, function: { arguments: '2026}' } }] })], [5, DONE()]];
    const stream = new ReadableStream({ async start(c) { for (const [ms, f] of steps) { await sleep(ms); c.enqueue(f); } c.close(); } });
    return new Response(stream, { status: 200, headers: { 'Content-Type': 'text/event-stream' } });
  };
}
