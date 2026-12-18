// ============================================================================
//  GỌI LLM PHÍA MÁY CHỦ (không stream) — dùng cho NPC chat (§8) và trọng tài thầy mệnh lý (§14.4).
//  Cùng cấu hình «AI Config» của admin (ADMIN_KV ai:config): khoá z.ai trả phí trước, pool miễn phí làm dự phòng.
//  Tôn trọng công tắc tắt AI / tắt model free của admin. Không bao giờ trả khoá về client.
// ============================================================================
import { isAiEnabled, isFreeAiEnabled } from './admin.js';
import { GAME_AI_MODEL } from '../src/game/ai-model.js';
import { logErr, logInfo } from './log.js'; // [harden-worker-structured-log] log 1 dòng JSON tại các catch

// Đếm lượt gọi mô hình theo ngày và theo đường gọi (npc / judge) — để đo chi phí (VC-021).
// Ghi vào cùng bản ghi dayagg:<ngày> mà bảng quản trị đang đọc; lỗi ghi thì bỏ qua, không chặn lượt.
async function countLlm(env, tag, ok) {
  try {
    const day = new Date().toISOString().slice(0, 10), k = 'dayagg:' + day;
    let agg = {}; try { agg = JSON.parse((await env.ADMIN_KV.get(k)) || '{}'); } catch (e) { agg = {}; logInfo('llm', 'kv_degraded', { at: 'countLlm.get', tag }); } // [harden-worker-structured-log] KV đọc hỏng → nuốt + phát dấu vết
    agg[`llm_${tag}_calls`] = (agg[`llm_${tag}_calls`] || 0) + 1;
    if (!ok) agg[`llm_${tag}_err`] = (agg[`llm_${tag}_err`] || 0) + 1;
    await env.ADMIN_KV.put(k, JSON.stringify(agg), { expirationTtl: 60 * 60 * 24 * 90 });
  } catch (e) { logErr('llm', e, { at: 'countLlm', tag }); /* đo lường không được làm hỏng lượt chơi */ } // [harden-worker-structured-log]
}

export async function llmChat(env, messages, opts = {}) {
  const r = await llmChatRaw(env, messages, opts);
  let counted = null;
  if (env.ADMIN_KV && r.err !== 'ai_off' && r.err !== 'no_kv') counted = countLlm(env, opts.tag || 'npc', r.ok);
  // [AI-CHAT-LICH-SU-VA-DO-TRE] deferCount: trả promise bộ đếm để caller gom chung đợt ghi của nó (npc-chat `await r.counted`).
  //   KHÔNG truyền deferCount (trọng tài worker/economy.js:17) ⇒ vẫn chờ bộ đếm xong mới trả, như cũ.
  if (opts.deferCount) return { ...r, counted: counted || Promise.resolve() };
  if (counted) await counted;
  return r;
}

/** [AI-CHAT-LICH-SU-VA-DO-TRE] Đọc TRƯỚC ba khoá công tắc AI SONG SONG: ai:enabled ∥ ai:config ∥ ai:free_enabled (cùng nghĩa
 *  isAiEnabled / isFreeAiEnabled ở admin.js). Caller gom vào một đợt I/O rồi truyền `opts.prep` cho llmChat ⇒ không đọc lại khoá ai:*.
 *  KHÔNG ném: KV lỗi / JSON hỏng ⇒ như key-missing (AI bật, không có backend). Caller chỉ gọi SAU cổng hạn mức / cache của nó. */
export async function llmPrepare(env) {
  if (!env.ADMIN_KV) return { enabled: true, cfg: {}, freeOn: true };
  const [enabled, cfg, freeOn] = await Promise.all([isAiEnabled(env), aiConfig(env.ADMIN_KV), isFreeAiEnabled(env)]);
  return { enabled, cfg, freeOn };
}
async function aiConfig(kv) { // 'null' / giá trị không phải object ⇒ {} (llmBackends đọc cfg.apiKey) — như chỗ đọc cũ của llmChatRaw
  try { const c = JSON.parse((await kv.get('ai:config')) || '{}'); return c && typeof c === 'object' && !Array.isArray(c) ? c : {}; } catch (e) { return {}; }
}

async function llmChatRaw(env, messages, { maxTokens = 220, json = false, timeoutMs = 20000, budgetMs = null, prep = null } = {}) {
  if (!env.ADMIN_KV) return { ok: false, err: 'no_kv' };
  const p = prep || await llmPrepare(env); // [AI-CHAT-LICH-SU-VA-DO-TRE] caller đã đọc trước (prep) ⇒ không đọc lại khoá ai:*
  if (!p.enabled) return { ok: false, err: 'ai_off' };
  return tryBackends(llmBackends(p.cfg, p.freeOn), messages, { maxTokens, json, timeoutMs, budgetMs });
}

/** Các đường gọi theo thứ tự thử. Game chỉ dùng GAME_AI_MODEL (glm-5.3-flash, quyết định 16/11): khoá z.ai của
 *  admin trước, khoá gói Coding sau; pool miễn phí chỉ dùng mục nào chạy đúng mô hình đó (không rơi sang mô hình khác). */
export function llmBackends(cfg = {}, freeOn = false) {
  const backends = [];
  if (cfg.apiKey) backends.push({ endpoint: 'https://api.z.ai/api/paas/v4', model: GAME_AI_MODEL, apiKey: cfg.apiKey });
  if (cfg.zaiKey) backends.push({ endpoint: 'https://api.z.ai/api/coding/paas/v4', model: GAME_AI_MODEL, apiKey: cfg.zaiKey });
  if (freeOn) for (const p of Array.isArray(cfg.freePool) ? cfg.freePool : []) if (p?.apiKey && p.endpoint && String(p.model).replace(/^.*\//, '') === GAME_AI_MODEL) backends.push({ endpoint: String(p.endpoint).replace(/\/$/, ''), model: String(p.model), apiKey: String(p.apiKey) });
  return backends;
}

/** fetch có hạn chờ: đặt timer → ac.abort(), gắn signal vào fetch, hủy timer ĐỦ cả nhánh thành lẫn lỗi
 *  (cùng pattern tryBackends › :47-57). Vượt hạn → fetch bị hủy và ném lỗi (AbortError) — caller tự xử lý.
 *  Lưu ý: hạn chờ chỉ tính tới khi fetch trả (có headers) — đọc body sau đó không bị timer này cắt. */
export async function fetchWithTimeout(url, init = {}, ms = 20000) {
  const ac = new AbortController(), timer = setTimeout(() => ac.abort(), ms);
  try {
    return await fetch(url, { ...init, signal: ac.signal });
  } finally {
    clearTimeout(timer);
  }
}

/** [AI-CHAT-LICH-SU-VA-DO-TRE] budgetMs = tổng ngân sách (ms) cho CẢ vòng thử, tính từ đầu vòng tới khi `await res.json()` đọc xong
 *  thân của lần thử (backend treo, header về mà thân treo, backend trả lỗi rồi mới sang backend kế — đều tính vào ngân sách).
 *  Mặc định VÔ HẠN (null): mỗi backend vẫn đủ timeoutMs như cũ (trọng tài worker/economy.js:17 giữ hành vi cũ).
 *  Hạn chờ mỗi lần thử = min(timeoutMs, phần ngân sách còn lại); hết ngân sách ⇒ không thử nữa ⇒ llm_failed. Chỉ NPC chat truyền 25000. */
async function tryBackends(backends, messages, { maxTokens, json, timeoutMs, budgetMs }) {
  const t0 = Date.now();
  for (const b of backends) {
    const left = budgetMs == null ? Infinity : budgetMs - (Date.now() - t0);
    if (left <= 0) break;
    const ac = new AbortController(), timer = setTimeout(() => ac.abort(), Math.min(timeoutMs, left));
    try {
      const body = { model: b.model, messages, max_tokens: maxTokens, temperature: json ? 0.2 : 0.8, stream: false };
      if (/z\.ai/.test(b.endpoint)) body.thinking = { type: 'disabled' };
      const res = await fetch(`${b.endpoint}/chat/completions`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${b.apiKey}` }, body: JSON.stringify(body), signal: ac.signal });
      clearTimeout(timer);
      if (!res.ok) continue;
      const j = await res.json();
      const text = j?.choices?.[0]?.message?.content;
      if (typeof text === 'string' && text.trim()) return { ok: true, text: text.trim(), usage: j.usage || null };
    } catch (e) { clearTimeout(timer); logErr('llm', e, { endpoint: b.endpoint }); } // [harden-worker-structured-log] chỉ endpoint — KHÔNG kèm apiKey/body
  }
  return { ok: false, err: 'llm_failed' };
}
