// ============================================================================
//  worker/kv-safe.js — lớp bảo vệ runtime cho ADMIN_KV (best-effort guard).
//  Mục tiêu: lỗi HẠ TẦNG KV (throw) phải hành xử Y NHƯ KV miss (key không có),
//  không được ném ra fetch. Binding check `if (env.ADMIN_KV)` đã có ở caller —
//  lớp này chỉ xử lý trường hợp binding tồn tại nhưng get/put/delete NÉM
//  (limit, lỗi mạng nội bộ KV, 429...).
//  Ngữ nghĩa fail-open theo từng nơi gọi:
//   - guard/rate-limit/telemetry → coi như miss (không block, mất mẫu đo).
//   - config toggle (ai:enabled...) → null → rơi default (enabled).
//  KHÔNG đụng money-code (economy.js/accounts.js) — file này không được import ở đó.
// ============================================================================

/** kv.get(k) an toàn: KV ném lỗi ⇒ trả null (đúng bằng key-missing). */
export async function kvGetSafe(kv, k) {
  if (!kv) return null;
  try { return await kv.get(k); } catch (e) { return null; }
}

/** kv.put(k, v, opts) an toàn: KV ném lỗi ⇒ bỏ qua (telemetry lỗi = mất mẫu, không chặn caller). */
export async function kvPutSafe(kv, k, v, o) {
  if (!kv) return false;
  try { await kv.put(k, v, o); return true; } catch (e) { return false; }
}

/** JSON.parse an toàn: raw null/rỗng/JSON hỏng ⇒ trả def (caller tự đặt default an toàn). */
export function safeJSON(raw, def) {
  if (raw == null || raw === '') return def;
  try { return JSON.parse(raw); } catch (e) { return def; }
}
