// ============================================================================
//  worker/log.js — log có cấu trúc MỘT DÒNG JSON cho worker (harden-worker-structured-log).
//  Mục tiêu: khi có lỗi, tra `wrangler tail --format json` / bảng Logs truy được NGAY theo
//  scope/route thay vì static-scan. KHÔNG đổi luồng nghiệp vụ — chỉ phát xạ tại các catch.
//  Dạng dòng: {"lvl":"error","scope":"...","msg":"...","stack":"≤500 ký tự",...extra}
//             {"lvl":"info","scope":"...","msg":"...","...extra"}  — sự kiện đáng chú ý
//             (DO RPC fail-open, KV degraded — caller nuốt lỗi nhưng vẫn cần dấu vết).
//  Privacy (khớp chính sách repo [AUDIT FIX PRIVACY] worker/admin.js — KV giữ tối đa 90 ngày):
//   - KHÔNG log token / sid / cookie / dob / email / nội dung chat user — chỉ route, scope, loại lỗi.
//   - scrub() tự che giá trị của khoá nhạy cảm nếu caller lỡ truyền vào extra (phòng thủ, không
//     thay thế trách nhiệm của caller). Đây là log console của worker — không ghi vào KV nào ở đây.
//  logErr/logInfo TỰ NUỐT lỗi bên trong: log hỏng không bao giờ được làm chết lượt chơi.
// ============================================================================

const STACK_MAX = 500; // ràng buộc kế hoạch: stack cắt còn ≤ 500 ký tự
const MSG_MAX = 300;   // msg (e.message) đủ chẩn đoán loại lỗi, chặn dòng log phình to
const EXTRA_VAL_MAX = 200; // mỗi giá trị string trong extra cắt gọn (route, op, tag... đều ngắn)
// Khoá nhạy cảm theo chính sách privacy: giá trị bị thay bằng '[redacted]', không bao giờ ra log.
const SENSITIVE_KEY_RE = /(token|sid|cookie|dob|email|auth|key|secret|pass|text|chat|body|question|prompt|content)/i;

function scrubVal(v) {
  if (typeof v === 'string') return v.length > EXTRA_VAL_MAX ? v.slice(0, EXTRA_VAL_MAX) + '…' : v;
  if (v == null || typeof v === 'number' || typeof v === 'boolean') return v;
  try { return JSON.stringify(v).slice(0, EXTRA_VAL_MAX); } catch (e) { return '[unserializable]'; }
}

// Trả bản sao extra an toàn: khoá nhạy cảm → '[redacted]'; khoá khác → giá trị gọn, cắt ngắn.
function scrub(extra) {
  if (extra == null) return undefined;
  if (typeof extra !== 'object') return { v: scrubVal(extra) };
  const out = {};
  for (const k of Object.keys(extra)) {
    if (SENSITIVE_KEY_RE.test(k)) { out[k] = '[redacted]'; continue; }
    out[k] = scrubVal(extra[k]);
  }
  return out;
}

function emit(lvl, scope, msg, stack, extra) {
  const rec = { lvl, scope: String(scope == null ? '?' : scope), msg: String(msg == null ? '' : msg).slice(0, MSG_MAX) };
  if (stack) rec.stack = stack;
  const s = scrub(extra);
  if (s) for (const k of Object.keys(s)) rec[k] = s[k];
  const line = JSON.stringify(rec); // JSON.stringify escape \n trong stack → dòng vật lý luôn MỘT dòng
  if (lvl === 'error') console.error(line);
  else console.log(line);
}

/** Lỗi tại catch: logErr('town-3', e, { t: 'mv' }). `e` có thể là Error hoặc bất kỳ giá trị ném ra. */
export function logErr(scope, e, extra) {
  try {
    const msg = e && typeof e.message === 'string' && e.message ? e.message : String(e);
    const stack = e && typeof e.stack === 'string' && e.stack ? e.stack.slice(0, STACK_MAX) : '';
    emit('error', scope, msg, stack, extra);
  } catch (err) { try { console.error('{"lvl":"error","scope":"log","msg":"logErr internal"}'); } catch (_) { /* im */ } }
}

/** Sự kiện đáng chú ý nhưng không phải lỗi (DO RPC fail-open, KV degraded): logInfo('llm', 'kv_degraded', {at:'countLlm.get'}). */
export function logInfo(scope, msg, extra) {
  try { emit('info', scope, msg, '', extra); } catch (err) { try { console.log('{"lvl":"info","scope":"log","msg":"logInfo internal"}'); } catch (_) { /* im */ } }
}
