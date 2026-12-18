// ============================================================================
//  /api/npc/chat — NPC hội thoại bằng LLM (P6). Đặc tả §8.
//  Cần đăng nhập; hạn mức 30 câu thường + 10 câu nghiệp vụ / ngày / tài khoản; câu xã giao cache theo (NPC, ý định, bậc thiện cảm).
//  LLM chỉ đề xuất hành động — src/game/npc-chat-core.js › validateActions kẹp theo luật kinh tế; trí nhớ NPC ở Economy DO.
//  Không gửi ngày sinh / email / tên thật lên mô hình (client chỉ gửi tên nhân vật + hành Dụng / Hỷ / Kỵ). AI tắt → câu dự phòng.
// ============================================================================
import * as NC from '../src/game/npc-chat-core.js';
import { getPersona, personaSystemPrompt, personaAiAllowed } from '../src/game/npc-personas.js';
import { crisisCheck, crisisText, CRISIS_B_NOTE } from '../src/engine/crisis.js';
import { llmChat, llmPrepare } from './llm.js';
import { sessionOf } from './auth.js';
import { kvGetSafe, kvPutSafe, safeJSON } from './kv-safe.js';
import { stableId, accountPid } from '../src/game/auth-core.js';
import { logErr } from './log.js'; // [harden-worker-structured-log] log 1 dòng JSON tại các catch

// [npc-chat-unguarded-kv-do] trí nhớ NPC (Economy DO, §8.3 — thuần thiện cảm/sự kiện, KHÔNG đụng sổ tiền)
// là best-effort: DO ném lỗi (chưa sẵn sàng, restart, lỗi storage) ⇒ dùng mặc định / bỏ qua, không chết lượt chat.
// [harden-worker-structured-log] fail-open vẫn phát MỘT dòng JSON (scope 'npc-chat' + mã NPC, KHÔNG kèm text).
async function econMemGet(econ, u, npc) { if (!econ) return { aff: 0, ev: [] }; try { return await econ.memGet(u, npc); } catch (e) { logErr('npc-chat', e, { npc: String(npc || '') }); return { aff: 0, ev: [] }; } }
async function econMemPut(econ, u, npc, mem) { if (!econ) return; try { await econ.memPut(u, npc, mem); } catch (e) { logErr('npc-chat', e, { npc: String(npc || ''), at: 'memPut' }); /* bỏ qua — thiện cảm rơi về mặc định ở lượt sau */ } }

const json = (o, status = 200, headers) => new Response(JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...headers } });
const vnDay = () => new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10);
const NPC_ID = /^[a-z0-9_:-]{2,40}$/;
// [AI-CHAT-LICH-SU-VA-DO-TRE] Server-Timing chỉ gắn ở đường CÓ gọi LLM (DESIGN §4, T20) — số đo sau deploy, đơn vị ms, không kèm nội dung chat:
//   npc-pre = đầu yêu cầu → trước khi gọi; npc-llm = thời gian gọi; npc-post = sau gọi → lúc trả (gộp ghi + bộ đếm lượt gọi).
const serverTiming = (t0, t1, t2, t3) => ({ 'Server-Timing': `npc-pre;dur=${Math.round(t1 - t0)}, npc-llm;dur=${Math.round(t2 - t1)}, npc-post;dur=${Math.round(t3 - t2)}` });

export async function handleNpcChat(request, env) {
  const tStart = performance.now(); // [AI-CHAT-LICH-SU-VA-DO-TRE] mốc đầu của npc-pre (chỉ dùng ở đường gọi LLM)
  if (request.method !== 'POST') return json({ ok: false, err: 'method' }, 405);
  const s = await sessionOf(request, env);
  let b = {};
  try { b = await request.json(); } catch (e) { return json({ ok: false, err: 'bad' }, 400); }
  const npc = b.npc && typeof b.npc === 'object' ? b.npc : {};
  if (!NPC_ID.test(String(npc.id || ''))) return json({ ok: false, err: 'bad' }, 400);
  const inp = NC.cleanInput(b.text);
  const name = String(npc.name || 'Chủ tiệm').slice(0, 30);
  const ctx = b.ctx && typeof b.ctx === 'object' ? b.ctx : {};
  const lang = ['vi', 'en', 'zh'].includes(ctx.lang) ? ctx.lang : 'vi';
  const { intent, biz } = inp.ok ? NC.route(inp.text) : { intent: 'chat', biz: false };
  const fb = (why, headers) => json({ ok: true, text: NC.fallback({ name }, intent, Date.now() / 1000, lang), actions: [], fallback: why }, 200, headers);
  // lớp chặn thứ hai của cổng khủng hoảng (client đã chặn trước): không gọi mô hình, không trừ lượt
  const cr = crisisCheck(String(b.text ?? ''));
  if (cr === 'A' || cr === 'C') return json({ ok: true, text: crisisText(cr), actions: [], fallback: 'crisis', crisis: cr });
  if (!inp.ok) return json({ ok: true, text: inp.err === 'rude' ? (lang === 'en' ? `${name} frowns: "Mind your manners."` : lang === 'zh' ? `${name}皱眉：「说话请自重。」` : `${name} nhíu mày: «Ăn nói cho phải phép.»`) : '…', actions: [], fallback: inp.err });
  if (!s) return fb('login');                                // khách: câu mẫu G2 (không gọi mô hình)
  const uid = s.uid, day = vnDay(), kind = biz ? 'biz' : 'chat';
  // hạn mức theo ngày
  // [npc-chat-unguarded-kv-do] KV ném lỗi / giá trị hỏng (null, JSON bẹp, JSON.parse('null')) ⇒ mặc định
  // {chat:0,biz:0} (open — vẫn phục vụ; rò hạn mức tối đa trong lúc KV outage bị chặn bởi rate-limit
  // 30/phút/IP tại worker/index.js route /api/npc/chat).
  const qk = `npcq:${uid}:${day}`;
  // trí nhớ (Economy DO)
  const econ = env.ECONOMY ? env.ECONOMY.get(env.ECONOMY.idFromName('economy')) : null;
  // [AI-CHAT-LICH-SU-VA-DO-TRE · T17] sau phiên: mã hồ sơ ∥ đọc hạn mức trong MỘT đợt I/O (trước đây hai lượt chờ cộng dồn).
  const [u, pqRaw] = await Promise.all([stableId(accountPid(uid)), kvGetSafe(env.ADMIN_KV, qk)]); // u = a.u của TownShard → cùng hồ sơ với Guild / Economy
  const pq = safeJSON(pqRaw, null);
  const q = pq && typeof pq === 'object' ? { chat: pq.chat | 0, biz: pq.biz | 0 } : { chat: 0, biz: 0 };
  if (q[kind] >= NC.QUOTA[kind]) return fb('quota');
  // [AI-CHAT-LICH-SU-VA-DO-TRE · T17] công tắc AI (llmPrepare — 3 khoá ai:*) chỉ đọc SAU cổng hạn mức: câu không cache được ⇒ cổng hạn mức
  //   là cổng cuối ⇒ đọc song song với trí nhớ; câu xã giao phải chờ cổng cache (hết hạn mức / trúng cache ⇒ 0 lần đọc ai:*).
  const cacheable = NC.cacheable(intent);
  const memP = econMemGet(econ, u, npc.id); // [npc-chat-unguarded-kv-do] DO lỗi ⇒ mặc định, không chết lượt
  const prepP = cacheable ? null : llmPrepare(env);
  const mem = await memP;
  // cache câu xã giao
  const ck = NC.cacheKey(npc.id, intent, mem.aff, lang);
  if (cacheable && env.ADMIN_KV) {
    const hit = await kvGetSafe(env.ADMIN_KV, ck);
    if (hit) { await econMemPut(econ, u, npc.id, { ...mem, aff: NC.affAfter(mem.aff, intent) }); return json({ ok: true, text: hit, actions: [], cached: true }); }
  }
  const prep = await (prepP || llmPrepare(env)); // câu xã giao trượt cache: đọc công tắc AI bây giờ
  // mã persona do client gửi → chỉ nạp khi mức aiEnabled cho phép (VC-034); không thì NPC nói giọng chung
  const pp = npc.persona ? getPersona(String(npc.persona)) : null;
  const persona = personaAiAllowed(pp) ? personaSystemPrompt(pp, { soChu: 60 }) : '';
  const shop = npc.shop && Array.isArray(npc.shop.items) ? { items: npc.shop.items.slice(0, 16).map((i) => ({ id: String(i.id).slice(0, 24), name: String(i.name).slice(0, 30), price: Math.max(0, Number(i.price) || 0) })) } : null;
  const hiring = npc.hiring && typeof npc.hiring.job === 'string' ? { job: npc.hiring.job.slice(0, 30) } : null;
  const quest = ctx.quest && typeof ctx.quest.id === 'string' ? { id: ctx.quest.id.slice(0, 24), hint: String(ctx.quest.hint || '').slice(0, 160) } : null;
  const safeCtx = {
    lang, name: String(ctx.name || '').slice(0, 24), place: String(ctx.place || '').slice(0, 40), hour: Number.isInteger(ctx.hour) ? ctx.hour : null,
    ganzhi: String(ctx.ganzhi || '').slice(0, 12), weather: String(ctx.weather || '').slice(0, 16), job: String(ctx.job || '').slice(0, 24),
    level: Math.max(1, Math.min(99, ctx.level | 0)), wealth: Math.max(0, Math.min(4, ctx.wealth | 0)), quest,
    yong: ctx.yong && typeof ctx.yong === 'object' ? { primary: String(ctx.yong.primary || '').slice(0, 1), accent: String(ctx.yong.accent || '').slice(0, 1), ji: String(ctx.yong.ji || '').slice(0, 1) } : null,
  };
  const msgs = NC.buildMessages({ id: npc.id, name, role: String(npc.role || '').slice(0, 60), persona, shop, hiring }, mem, safeCtx, inp.text, { biz, lang });
  if (cr === 'B') msgs.splice(1, 0, { role: 'system', content: CRISIS_B_NOTE }); // mức B: lắng nghe, không bán hàng
  // [AI-CHAT-LICH-SU-VA-DO-TRE · T17/T20] gọi LLM với công tắc đã đọc (prep), ngân sách 25 s cho cả vòng thử backend (budgetMs), bộ đếm lượt
  //   gọi trả về dạng promise (deferCount) để gom chung đợt ghi bên dưới. t1/t2 = hai vạch của npc-llm.
  const t1 = performance.now();
  const r = await llmChat(env, msgs, { maxTokens: biz ? 260 : 160, json: biz, prep, deferCount: true, budgetMs: 25000 });
  const t2 = performance.now();
  if (!r.ok) { await r.counted; return fb(r.err, serverTiming(tStart, t1, t2, performance.now())); } // mô hình hỏng: vẫn chờ bộ đếm (không fire-and-forget) rồi trả câu mẫu
  const rep = NC.parseReply(r.text, biz), out = NC.filterOutput(rep.say, lang);
  const actions = out.blocked ? [] : NC.validateActions(rep.actions, { items: shop?.items || [], hiring, rep: Math.max(0, Math.min(100, ctx.rep ?? 50)), aff: mem.aff, questId: quest?.id || null });
  // [npc-chat-unguarded-kv-do] hạn mức / cache / trí nhớ là best-effort: put lỗi vẫn trả câu đã sinh (hợp đồng phản hồi giữ nguyên — không 500 vì lỗi ghi phụ).
  q[kind] += 1;
  // [AI-CHAT-LICH-SU-VA-DO-TRE · T17] ghi sau LLM gộp MỘT đợt: hạn mức ∥ cache ∥ trí nhớ ∥ bộ đếm lượt gọi (dayagg: get → put) — chuỗi dài nhất 2 I/O.
  const ev = actions.length ? [...mem.ev, `${day}: ${actions.map((a) => a.tool === 'quote_price' ? `báo giá ${a.name} ${a.price} đồng` : a.tool === 'offer_job' ? 'mời làm công' : a.tool === 'extend_credit' ? `cho chịu ${a.amount} đồng` : 'gợi ý việc mệnh').join(', ')}`] : mem.ev;
  await Promise.all([
    env.ADMIN_KV ? kvPutSafe(env.ADMIN_KV, qk, JSON.stringify(q), { expirationTtl: 2 * 86400 }) : null,
    cacheable && !out.blocked && env.ADMIN_KV ? kvPutSafe(env.ADMIN_KV, ck, out.text, { expirationTtl: 86400 }) : null,
    econ ? econMemPut(econ, u, npc.id, { aff: NC.affAfter(mem.aff, intent), ev }) : null,
    r.counted,
  ]);
  return json({ ok: true, text: NC.reconcile(out.text, actions, lang), actions: actions.map(({ asked, ...a }) => a), left: { chat: NC.QUOTA.chat - q.chat, biz: NC.QUOTA.biz - q.biz } }, 200, serverTiming(tStart, t1, t2, performance.now()));
}
