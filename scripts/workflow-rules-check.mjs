#!/usr/bin/env node
/**
 * workflow-rules-check.mjs — CÔNG CỤ KIỂM TĨNH script workflow động (.dwf.ts)
 * Cưỡng chế luật: MỌI stage kiểm định / kiểm toán / soát trong workflow động phải ĐA AGENT SONG SONG.
 * Phân tích ở mức regex/text (bỏ comment, đếm ngoặc bỏ qua chuỗi) — không cần parser đầy đủ.
 *
 * CÁCH DÙNG:
 *   node scripts/workflow-rules-check.mjs <file.dwf.ts> [--json] [--strict]
 *     — thoát 0 = ĐẠT, 1 = có vi phạm, 2 = lỗi nhập (thiếu file / không đọc được file)
 *     — không --strict: CHỈ lỗi (LỖI) làm KHÔNG ĐẠT; cảnh báo và NGOẠI LỆ chỉ ghi nhận (vẫn thoát 0)
 *     — --strict: mọi CẢNH BÁO và NGOẠI LỆ tính như lỗi → KHÔNG ĐẠT và thoát 1
 *   node scripts/workflow-rules-check.mjs --self-test
 *     — tự kiểm trên 2 fixture: sai.dwf.ts (phải dính đủ R1–R9) và dung.dwf.ts
 *       (0 lỗi + 0 cảnh báo + đúng 1 NGOẠI LỆ; --strict thì NGOẠI LỆ tính như lỗi)
 *
 * TÁM LUẬT (mã — mức — quy tắc):
 *   R1 LỖI       — stage kiểm định phải tạo ≥2 subagent: đếm `agent(` trong stage (đã gộp thân helper,
 *                  tối đa 2 tầng); nếu tổng < 2 và không có `.map(`/`.flatMap(` chứa `agent(` → lỗi
 *                  «stage kiểm định chỉ dùng một agent».
 *   R2 LỖI       — trong thân `.map(`/`.flatMap(`, tên của `agent(…)` phải là template literal có `${`
 *                  (hoặc có comment `// cố ý:` cùng dòng) — `agent("tên cố định")` trong map là lỗi
 *                  (trùng tên → gãy run, §2 SKILL dynamic-workflows).
 *   R3 LỖI       — cấm lặp THEO MỤC có await tuần tự trong stage kiểm định: `for…of`, `for…in`,
 *                  `for (let i = 0; i < xs.length; …)` hoặc `.forEach(async …)` có `await` + `.ask(`
 *                  bên trong, không phải `for await`, không có comment `// calibrated` → lỗi.
 *                  Vòng THEO VÒNG (biến đếm kiểu `for (let round = 1; round <= N; round++)`) là vòng
 *                  có phản hồi hợp lệ theo SKILL §2 (planner/reviewer dùng lại ngữ cảnh qua các vòng)
 *                  — KHÔNG báo.
 *   R4 LỖI       — vòng lặp phải có trần: `while (true)`, `while (1)`, `for (;;)` → lỗi; `while (…)`
 *                  không chứa bộ đếm (++, --, round, count, limit, attempt, tries, budget, depth, <)
 *                  và trong thân không có `break` → lỗi.
 *   R5 CẢNH BÁO  — fan-out `.map(async` có `.ask(` trong thân nhưng không có `try`, và câu lệnh join
 *                  không dùng `allSettled` → một rejection làm sập cả Promise.all.
 *   R6 LỖI       — stage kiểm định phải có cơ chế quyết: `world.run(` HOẶC ≥2 lần gọi `agent(` HOẶC
 *                  có `agent(` nằm trong thân `.map(`/`.flatMap(` (fan-out động, tên dựng từ item)
 *                  — chỉ một mắt kiểm duy nhất tự kết luận là lỗi.
 *   R7 CẢNH BÁO  — template của `.ask(…)` chứa `${TÊN_IN_HOA_TOÀN_BỘ}` (vd `${PASS_THRESHOLD}`):
 *                  hằng tune trong chữ ask — amend đổi hằng sẽ ghi đè prompt và mất cache (§13 SKILL);
 *                  đây là CHI PHÍ, không phải lỗi cấu trúc. Riêng `${run.id` trong ask là LỖI
 *                  (run.id không bao giờ được vào ask — giữ cache key sạch).
 *   R8 CẢNH BÁO  — stage kiểm định có `ask<` mà trong stage (đã gộp helper) không có `report(` →
 *                  finding phải report ngay, không gom rồi trả cuối (run gãy là mất hết).
 *   R9 LỖI       — LUẬT CỐT LÕI: mọi lượt hỏi KIỂM TOÁN phải là fan-out nhiều agent — trong stage
 *                  kiểm định, mỗi `.ask<Audit…>(` (kiểu T bắt đầu bằng «Audit») phải nằm (a) trong
 *                  thân callback `.map(`/`.flatMap(`, hoặc (b) trong helper mà stage gọi (≤2 tầng)
 *                  và helper đó có `agent(` nằm trong thân `.map(`. Không thỏa → lỗi «lượt kiểm toán
 *                  chỉ hỏi một agent». NGOẠI LỆ có chủ ý: cùng dòng hoặc dòng liền trước có comment
 *                  `// một người: <lý do>` → không lỗi, in một dòng mức «NGOẠI LỆ» kèm lý do (tổng có
 *                  số ngoại lệ); --strict thì NGOẠI LỆ tính như lỗi.
 *
 * Stage kiểm định là gì:
 *   - Phase: tên khớp /kiểm toán|kiểm định|soát|audit|review|verify|soạn tiêu chuẩn|lập kế hoạch/i.
 *   - Hàm: tên khớp /audit|review|verify|kiem|soat|confirm/i VÀ thân hàm (kể cả qua helper, tối đa
 *     2 tầng) có `agent(` hoặc `.ask` — hàm chỉ dựng chuỗi / gộp kết quả (vd auditAsk, mergeAudits)
 *     KHÔNG phải stage kiểm định → không bị kiểm R1/R3/R6/R8.
 *
 * Ghi chú: comment thường bị bỏ trước khi quét, NHƯNG comment đánh dấu ngoại lệ `// calibrated`
 * và `// cố ý:` được giữ lại — thấy chúng thì R3/R2 tương ứng không báo.
 * Kiến trúc quét 2 lớp: `text` = bản đã bỏ comment (giữ nguyên nội dung chuỗi — dùng để soi nội dung
 * template); `decls` = bản làm trắng nội dung chuỗi/template (chỉ còn bộ khung code — dùng để định vị
 * khai báo hàm, phase, vòng lặp, keyword, không bắt nhầm pseudo-code trong chuỗi).
 */

import { readFileSync, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const FIXTURE_DIR = path.join(SCRIPT_DIR, "workflow-rules-check.fixtures");

const AUDIT_STAGE_RE = /kiểm toán|kiểm định|soát|audit|review|verify|soạn tiêu chuẩn|lập kế hoạch/i;
const AUDIT_STAGE_RE_ASCII = /kiem toan|kiem dinh|soat|audit|review|verify|soan tieu chuan|lap ke hoach/i;
const FN_STAGE_RE = /audit|review|verify|kiem|soat|confirm/i;

const AGENT_CALL_RE = /\bagent\s*\(/g;
const ASK_CALL_RE = /\.ask\s*(?:<[^()<>]*>)?\s*\(/;
const ASK_TEMPL_RE = /\.ask\s*(?:<[^()<>]*>)?\s*\(/g;
const AUDIT_ASK_RE = /\.ask\s*<\s*(Audit\b[^()<>]*?)\s*>\s*\(/g;
const MAP_CALL_RE = /\.\s*(?:map|flatMap)\s*\(/g;

/* ---------- quét thấp cấp: comment, chuỗi, ngoặc ---------- */

/** Thay comment thường bằng khoảng trắng (giữ '\n' để số dòng không đổi); GIỮ nguyên
 *  comment marker `// calibrated` và `// cố ý:`. Chuỗi giữ nguyên. Chiều dài không đổi. */
function stripCommentsKeepMarkers(src) {
  const n = src.length;
  const out = new Array(n);
  let i = 0;
  let mode = "code"; // code | ' | " | `
  const tplExprBraces = []; // độ sâu `{` của từng biểu thức ${…} đang mở
  while (i < n) {
    const c = src[i];
    const two = i + 1 < n ? src[i] + src[i + 1] : c;
    if (mode === "code") {
      if (two === "//") {
        let j = src.indexOf("\n", i);
        if (j === -1) j = n;
        const comment = src.slice(i, j);
        const keep = comment.includes("calibrated") || comment.includes("cố ý:");
        for (let k = i; k < j; k++) out[k] = keep ? src[k] : " ";
        i = j;
        continue;
      }
      if (two === "/*") {
        let j = src.indexOf("*/", i + 2);
        j = j === -1 ? n : j + 2;
        for (let k = i; k < j; k++) out[k] = src[k] === "\n" ? "\n" : " ";
        i = j;
        continue;
      }
      if (c === "'" || c === '"' || c === "`") { out[i] = c; mode = c; i++; continue; }
      if (tplExprBraces.length > 0) {
        if (c === "{") tplExprBraces[tplExprBraces.length - 1]++;
        else if (c === "}") {
          const top = tplExprBraces[tplExprBraces.length - 1];
          if (top === 0) { tplExprBraces.pop(); mode = "`"; }
          else tplExprBraces[tplExprBraces.length - 1] = top - 1;
        }
      }
      out[i] = c;
      i++;
      continue;
    }
    if (mode === "'" || mode === '"') {
      if (c === "\\") { out[i] = c; if (i + 1 < n) out[i + 1] = src[i + 1]; i += 2; continue; }
      if (c === mode || c === "\n") mode = "code";
      out[i] = c;
      i++;
      continue;
    }
    // mode === '`' (template): nội dung giữ nguyên, ${…} nhảy về code rồi trở lại
    if (c === "\\") { out[i] = c; if (i + 1 < n) out[i + 1] = src[i + 1]; i += 2; continue; }
    if (c === "`") { out[i] = c; mode = "code"; i++; continue; }
    if (two === "${") { out[i] = src[i]; out[i + 1] = src[i + 1]; tplExprBraces.push(0); mode = "code"; i += 2; continue; }
    out[i] = c;
    i++;
  }
  return out.join("");
}

/** Làm trắng NỘI DUNG chuỗi/template (giữ dấu mở/đóng, `${…}` và '\n') — bản "chỉ còn bộ khung
 *  code" để định vị khai báo/vòng lặp/keyword mà không bắt nhầm chữ trong chuỗi. Theo dõi đầy đủ
 *  lồng nhau: template trong biểu thức `${…}` của template khác vẫn đúng phạm vi. */
function blankStringContents(text) {
  const n = text.length;
  const out = new Array(n);
  let i = 0;
  let mode = "code"; // code | ' | " | `
  const tplExprBraces = [];
  while (i < n) {
    const c = text[i];
    const two = i + 1 < n ? text[i] + text[i + 1] : c;
    if (mode === "code") {
      if (c === "'" || c === '"' || c === "`") { out[i] = c; mode = c; i++; continue; }
      if (tplExprBraces.length > 0) {
        if (c === "{") tplExprBraces[tplExprBraces.length - 1]++;
        else if (c === "}") {
          const top = tplExprBraces[tplExprBraces.length - 1];
          if (top === 0) { tplExprBraces.pop(); mode = "`"; }
          else tplExprBraces[tplExprBraces.length - 1] = top - 1;
        }
      }
      out[i] = c;
      i++;
      continue;
    }
    if (c === "\\") { out[i] = " "; if (i + 1 < n) out[i + 1] = text[i + 1] === "\n" ? "\n" : " "; i += 2; continue; }
    if (mode === "'" || mode === '"') {
      if (c === mode || c === "\n") { out[i] = c === "\n" ? "\n" : c; mode = "code"; i++; continue; }
      out[i] = " ";
      i++;
      continue;
    }
    // mode === '`': nội dung raw của template bị làm trắng, riêng biểu thức ${…} giữ nguyên (là code)
    if (c === "`") { out[i] = c; mode = "code"; i++; continue; }
    if (two === "${") { out[i] = text[i]; out[i + 1] = text[i + 1]; tplExprBraces.push(0); mode = "code"; i += 2; continue; }
    out[i] = c === "\n" ? "\n" : " ";
    i++;
  }
  return out.join("");
}

/** text[i] là ` ' hoặc " — trả về index SAU ký tự đóng tương ứng (bỏ qua escape,
 *  template nhảy qua `${…}` có thể chứa chuỗi lồng nhau). */
function skipStringAt(text, i) {
  const q = text[i];
  if (q !== "'" && q !== '"' && q !== "`") return i + 1;
  i++;
  while (i < text.length) {
    const c = text[i];
    if (c === "\\") { i += 2; continue; }
    if (q === "`") {
      if (c === "`") return i + 1;
      if (c === "$" && text[i + 1] === "{") { i = skipBracketed(text, i + 1); continue; }
      i++;
      continue;
    }
    if (c === q) return i + 1;
    i++;
  }
  return text.length;
}

/** text[openIdx] là ( [ hoặc { — trả về index SAU dấu đóng khớp (bỏ qua chuỗi/template). */
function skipBracketed(text, openIdx) {
  const closers = { "(": ")", "[": "]", "{": "}" };
  const opener = text[openIdx];
  if (!closers[opener]) return openIdx + 1;
  const stack = [closers[opener]];
  let i = openIdx + 1;
  while (i < text.length && stack.length > 0) {
    const c = text[i];
    if (c === "'" || c === '"' || c === "`") { i = skipStringAt(text, i); continue; }
    if (closers[c]) { stack.push(closers[c]); i++; continue; }
    if (c === ")" || c === "]" || c === "}") {
      i++;
      const want = stack[stack.length - 1];
      if (c === want) stack.pop();
      else {
        const at = stack.lastIndexOf(c);
        if (at !== -1) stack.length = at;
      }
      continue;
    }
    i++;
  }
  return i;
}

function lineOf(src, idx) {
  let line = 1;
  for (let i = 0; i < idx && i < src.length; i++) if (src[i] === "\n") line++;
  return line;
}

function lineTextAt(src, idx) {
  const start = src.lastIndexOf("\n", Math.max(0, idx - 1)) + 1;
  let end = src.indexOf("\n", idx);
  if (end === -1) end = src.length;
  return src.slice(start, end).replace(/\r/g, "");
}

/** Dòng đứng NGAY TRƯỚC dòng chứa idx (chuỗi gốc, chưa strip) — dùng cho ngoại lệ R9. */
function prevLineText(src, idx) {
  const lineStart = src.lastIndexOf("\n", Math.max(0, idx - 1)) + 1;
  if (lineStart === 0) return "";
  const prevEnd = lineStart - 1; // ký tự '\n' của dòng trước
  const prevStart = src.lastIndexOf("\n", Math.max(0, prevEnd - 1)) + 1;
  return src.slice(prevStart, prevEnd).replace(/\r/g, "");
}

function quoteAt(src, idx, max = 80) {
  const raw = src.slice(idx, idx + max * 2).replace(/\s+/g, " ").trim();
  return raw.length > max ? raw.slice(0, max) : raw;
}

function stripDiacritics(s) {
  return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D");
}

/* ---------- tách stage + khai báo helper (quét trên bản decls) ---------- */

function parseSource(src) {
  const text = stripCommentsKeepMarkers(src);
  const decls = blankStringContents(text);

  // helper = mọi khai báo hàm có thân {}: function f(…) {…} hoặc const f = (…) => {…}
  const helpers = [];

  const fnRe = /(?:^|[^\w$.])function\s+([A-Za-z_$][\w$]*)\s*(?:<[^()<>]*>)?\s*\(/g;
  let m;
  while ((m = fnRe.exec(decls))) {
    const name = m[1];
    const declIdx = decls.indexOf("function", m.index);
    const openParen = decls.indexOf("(", declIdx + 8);
    if (openParen === -1) continue;
    const afterParams = skipBracketed(decls, openParen);
    let b = afterParams;
    // bỏ qua kiểu trả về TypeScript (`: void {`, `: Promise<Foo[]> {`) — tìm `{` mở thân
    let guard = 0;
    while (b < decls.length && guard < 300) {
      const ch = decls[b];
      if (ch === "{") break;
      if (ch === ";" || ch === "=") { b = -1; break; } // khai báo overload / không có thân
      if (ch === "'" || ch === '"' || ch === "`") { b = skipStringAt(decls, b); guard++; continue; }
      b++;
      guard++;
    }
    if (b >= 0 && decls[b] === "{") {
      const bodyEnd = skipBracketed(decls, b);
      helpers.push({ name, declIdx, bodyStart: b, bodyEnd });
      fnRe.lastIndex = Math.max(fnRe.lastIndex, bodyEnd);
    }
  }

  const constRe = /(?:^|[^\w$.])(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*(?::[^=\n]+)?=(?![=>])/g;
  while ((m = constRe.exec(decls))) {
    const name = m[1];
    const declIdx = m.index + m[0].indexOf(name);
    let j = m.index + m[0].length;
    const limit = Math.min(decls.length, j + 400);
    let depth = 0;
    let arrowIdx = -1;
    while (j < limit) {
      const c = decls[j];
      if (c === "'" || c === '"' || c === "`") { j = skipStringAt(decls, j); continue; }
      if (c === "(" || c === "[" || c === "{") { depth++; j++; continue; }
      if (c === ")" || c === "]" || c === "}") { depth--; j++; continue; }
      if (depth === 0 && c === "=" && decls[j + 1] === ">") { arrowIdx = j; break; }
      if (depth === 0 && c === ";") break;
      j++;
    }
    if (arrowIdx === -1) continue;
    let b = arrowIdx + 2;
    while (b < decls.length && /\s/.test(decls[b])) b++;
    if (decls[b] === "{") {
      const bodyEnd = skipBracketed(decls, b);
      helpers.push({ name, declIdx, bodyStart: b, bodyEnd });
      constRe.lastIndex = Math.max(constRe.lastIndex, bodyEnd);
    }
  }

  // marker: phase("…") + khai báo hàm tên khớp FN_STAGE_RE (có thân {})
  const markers = [];
  const phaseRe = /(?:^|[^\w$.])phase\s*\(/g;
  while ((m = phaseRe.exec(decls))) {
    const start = decls.indexOf("phase", m.index);
    const openParen = decls.indexOf("(", start);
    const endParen = skipBracketed(decls, openParen);
    let k = openParen + 1;
    while (k < endParen && /\s/.test(text[k])) k++;
    if (text[k] === '"' || text[k] === "'" || text[k] === "`") {
      const e = skipStringAt(text, k);
      const name = text.slice(k + 1, e - 1);
      markers.push({ idx: start, name, kind: "phase", bodyStart: start, bodyEnd: endParen });
    }
    phaseRe.lastIndex = Math.max(phaseRe.lastIndex, endParen);
  }
  for (const h of helpers) {
    if (FN_STAGE_RE.test(h.name)) {
      markers.push({ idx: h.declIdx, name: h.name, kind: "fn", bodyStart: h.bodyStart, bodyEnd: h.bodyEnd });
    }
  }
  markers.sort((a, b) => a.idx - b.idx);

  // span stage: phủ tới marker kế tiếp (hoặc cuối file); thân hàm dùng đúng thân {}
  const stages = [];
  for (let s = 0; s < markers.length; s++) {
    const mk = markers[s];
    const next = s + 1 < markers.length ? markers[s + 1].idx : text.length;
    const textStart = mk.kind === "fn" ? mk.bodyStart : mk.idx;
    const textEnd = mk.kind === "fn" ? mk.bodyEnd : next;
    const isAudit = AUDIT_STAGE_RE.test(mk.name) || AUDIT_STAGE_RE_ASCII.test(stripDiacritics(mk.name));
    stages.push({
      name: mk.name,
      kind: mk.kind,
      isAudit,
      textStart,
      textEnd,
      startLine: lineOf(src, mk.idx),
    });
  }
  return { text, decls, helpers, stages };
}

/* ---------- gộp helper (một tầng) + đoạn quét có offset tuyệt đối ---------- */

const HELPER_CALL = (name) => new RegExp(`(?:^|[^\\w$.])${name}\\s*\\(`, "g");

/** Đoạn quét của stage: chính text stage + thân các helper được gọi (mỗi cái một lần), QUÉT
 *  TIỀN TIẾP tối đa `depth` tầng (mặc định 2: stage → helper → helper của helper — vd
 *  phase → lane → auditStage). Mỗi đoạn có `text` (nội dung thật) và `decl` (bản làm trắng
 *  chuỗi) cùng offset tuyệt đối. */
function segmentsForStage(stage, text, decls, helpers, depth = 2) {
  const segs = [
    { text: text.slice(stage.textStart, stage.textEnd), decl: decls.slice(stage.textStart, stage.textEnd), offset: stage.textStart },
  ];
  const seen = new Set();
  for (let pass = 0; pass < depth; pass++) {
    const upto = segs.length; // mỗi pass chỉ quét đoạn tồn tại từ đầu pass → đúng giới hạn tầng
    for (let si = 0; si < upto; si++) {
      const seg = segs[si];
      for (const h of helpers) {
        if (seen.has(h.name) || h.bodyStart < 0) continue;
        if (h.bodyStart === stage.textStart && h.bodyEnd === stage.textEnd) continue; // thân chính nó
        const re = HELPER_CALL(h.name);
        re.lastIndex = 0;
        if (re.test(seg.decl)) {
          seen.add(h.name);
          segs.push({
            text: text.slice(h.bodyStart, h.bodyEnd),
            decl: decls.slice(h.bodyStart, h.bodyEnd),
            offset: h.bodyStart,
          });
        }
      }
    }
  }
  return segs;
}

function stageOfPosition(stages, pos) {
  for (const st of stages) if (pos >= st.textStart && pos < st.textEnd) return st;
  return null;
}

/** Tất cả lời gọi .map(/.flatMap( trong các đoạn: định vị trên decl (không nhầm chuỗi),
 *  nhưng giữ cả argsDecl (khung code) lẫn argsReal (nội dung thật cùng offset). */
function findMapCalls(segs) {
  const maps = [];
  for (const seg of segs) {
    MAP_CALL_RE.lastIndex = 0;
    let m;
    while ((m = MAP_CALL_RE.exec(seg.decl))) {
      const localOpen = m.index + m[0].indexOf("(");
      const localClose = skipBracketed(seg.decl, localOpen);
      maps.push({
        absPos: seg.offset + m.index,
        argsDecl: seg.decl.slice(localOpen + 1, localClose - 1),
        argsReal: seg.text.slice(localOpen + 1, localClose - 1),
        argsAbsStart: seg.offset + localOpen + 1,
        seg,
      });
      MAP_CALL_RE.lastIndex = Math.max(MAP_CALL_RE.lastIndex, localClose);
    }
  }
  return maps;
}

/** Đọc tên (đối số đầu) của agent(…): trả { kind, content } — nội dung lấy từ bản text thật. */
function agentFirstArg(seg, localParenIdx) {
  let k = localParenIdx + 1;
  while (k < seg.text.length && /\s/.test(seg.text[k])) k++;
  const first = seg.text[k];
  if (first !== "`" && first !== '"' && first !== "'") return { kind: "expr", content: "" };
  const e = skipStringAt(seg.text, k);
  return { kind: first === "`" ? "tpl" : "str", content: seg.text.slice(k + 1, e - 1) };
}

/* ---------- tám luật ---------- */

function checkR1(src, stage, segs, findings) {
  let count = 0;
  for (const seg of segs) {
    AGENT_CALL_RE.lastIndex = 0;
    while (AGENT_CALL_RE.exec(seg.decl)) count++;
  }
  const fanout = findMapCalls(segs).some((mp) => /\bagent\s*\(/.test(mp.argsDecl));
  if (count < 2 && !fanout) {
    findings.push({
      code: "R1", level: "LỖI", line: stage.startLine, stage: stage.name,
      message: `stage kiểm định chỉ dùng một agent (đếm được ${count} lời gọi agent(, không có fan-out .map/.flatMap chứa agent() — cần ≥2 mắt kiểm song song`,
      quote: quoteAt(src, segs[0].offset),
    });
  }
}

function checkR2(src, stages, text, decls, findings) {
  const seenAgentPos = new Set();
  const maps = findMapCalls([{ text, decl: decls, offset: 0 }]);
  for (const mp of maps) {
    if (!/\bagent\s*\(/.test(mp.argsDecl)) continue;
    AGENT_CALL_RE.lastIndex = 0;
    let am;
    while ((am = AGENT_CALL_RE.exec(mp.argsDecl))) {
      const agentPos = mp.argsAbsStart + am.index;
      if (seenAgentPos.has(agentPos)) continue;
      seenAgentPos.add(agentPos);
      const parenIdx = am.index + am[0].length - 1;
      const line = lineOf(src, agentPos);
      if (lineTextAt(src, agentPos).includes("cố ý:")) continue; // ngoại lệ ghi rõ cùng dòng
      const arg = agentFirstArg({ text: mp.argsReal, decl: mp.argsDecl, offset: mp.argsAbsStart }, parenIdx);
      let bad = false;
      let kind = "";
      if (arg.kind === "tpl") {
        if (!arg.content.includes("${")) { bad = true; kind = "template thiếu ${...}"; }
      } else if (arg.kind === "str") {
        bad = true; kind = "chuỗi cố định";
      } else {
        bad = true; kind = "tên qua biến/biểu thức";
      }
      if (!bad) continue;
      const st = stageOfPosition(stages, agentPos);
      findings.push({
        code: "R2", level: "LỖI", line, stage: st ? st.name : "(ngoài stage)",
        message: `agent trong .map()/.flatMap() dùng tên ${kind} — phải là template literal có \${...} để mỗi item một tên riêng (trùng tên làm gãy run)`,
        quote: quoteAt(src, agentPos),
      });
    }
  }
}

function checkR3(src, stage, segs, findings) {
  for (const seg of segs) {
    // vòng for cổ điển / for-of / for-in — chỉ báo khi lặp THEO MỤC (có `of`/`in`/điều kiện `.length`);
    // vòng THEO VÒNG (for (let round = 1; round <= N; round++)) là có phản hồi hợp lệ — không báo
    const forRe = /\bfor\s*\(/g;
    let m;
    while ((m = forRe.exec(seg.decl))) {
      const openIdx = m.index + m[0].length - 1;
      const closeIdx = skipBracketed(seg.decl, openIdx);
      const header = seg.decl.slice(openIdx + 1, closeIdx - 1);
      if (/^\s*await\b/.test(header)) continue; // for await — hợp lệ
      const perItem = /\s(?:of|in)\s/.test(header) || /\.length\b/.test(header);
      if (!perItem) { forRe.lastIndex = closeIdx; continue; } // vòng theo vòng — hợp lệ (SKILL §2)
      let b = closeIdx;
      while (b < seg.decl.length && /\s/.test(seg.decl[b])) b++;
      let body = "";
      let bodyEnd = b;
      if (seg.decl[b] === "{") {
        bodyEnd = skipBracketed(seg.decl, b);
        body = seg.decl.slice(b + 1, bodyEnd - 1);
      } else {
        const semi = seg.decl.indexOf(";", b);
        bodyEnd = semi === -1 ? seg.decl.length : semi + 1;
        body = seg.decl.slice(b, bodyEnd);
      }
      forRe.lastIndex = Math.max(forRe.lastIndex, bodyEnd);
      const hasAwaitAsk = /\bawait\b/.test(body) && ASK_CALL_RE.test(body);
      if (hasAwaitAsk && !body.includes("calibrated") && !header.includes("calibrated")) {
        const abs = seg.offset + m.index;
        findings.push({
          code: "R3", level: "LỖI", line: lineOf(src, abs), stage: stage.name,
          message: "await tuần tự per-item trong vòng lặp theo mục của stage kiểm định — các mục phải chạy song song (Promise.all + .map) hoặc ghi // calibrated nếu cố ý chung một ngữ cảnh",
          quote: quoteAt(src, abs),
        });
      }
    }
    // .forEach(async …) có await + .ask( trong callback — cũng là lặp theo mục tuần tự
    const feRe = /\.\s*forEach\s*\(/g;
    while ((m = feRe.exec(seg.decl))) {
      const openIdx = m.index + m[0].length - 1;
      const closeIdx = skipBracketed(seg.decl, openIdx);
      const args = seg.decl.slice(openIdx + 1, closeIdx - 1);
      feRe.lastIndex = Math.max(feRe.lastIndex, closeIdx);
      if (!/^\s*async\b/.test(args)) continue;
      const hasAwaitAsk = /\bawait\b/.test(args) && ASK_CALL_RE.test(args);
      if (hasAwaitAsk && !args.includes("calibrated")) {
        const abs = seg.offset + m.index;
        findings.push({
          code: "R3", level: "LỖI", line: lineOf(src, abs), stage: stage.name,
          message: ".forEach(async) có await + .ask( — lặp theo mục tuần tự trong stage kiểm định; dùng Promise.all + .map (hoặc // calibrated nếu cố ý chung một ngữ cảnh)",
          quote: quoteAt(src, abs),
        });
      }
    }
  }
}

function checkR4(src, decls, stages, findings) {
  const whileRe = /\bwhile\s*\(/g;
  let m;
  while ((m = whileRe.exec(decls))) {
    const openIdx = m.index + m[0].length - 1;
    const closeIdx = skipBracketed(decls, openIdx);
    const cond = decls.slice(openIdx + 1, closeIdx - 1).trim();
    const abs = m.index;
    let msg = null;
    if (/^(true|1|!0)$/.test(cond)) {
      msg = `while (${cond}) không có trần — vòng lặp phải có giới hạn vòng (round cap)`;
    } else {
      const hasCap = /(\+\+|--|\bround\b|\bcount\b|\blimit\b|\battempt|\btries\b|\bbudget\b|\bdepth\b|<)/.test(cond);
      if (!hasCap) {
        let b = closeIdx;
        while (b < decls.length && /\s/.test(decls[b])) b++;
        let body = "";
        if (decls[b] === "{") {
          const e = skipBracketed(decls, b);
          body = decls.slice(b, e);
        } else {
          const semi = decls.indexOf(";", b);
          body = decls.slice(b, semi === -1 ? decls.length : semi + 1);
        }
        if (!/\bbreak\b/.test(body)) {
          msg = "while không có bộ đếm (++/--/round/count/limit/…) và thân không có break — vòng có thể chạy vô hạn";
        }
      }
    }
    if (msg) {
      const st = stageOfPosition(stages, abs);
      findings.push({
        code: "R4", level: "LỖI", line: lineOf(src, abs), stage: st ? st.name : "(ngoài stage)",
        message: msg, quote: quoteAt(src, abs),
      });
    }
    whileRe.lastIndex = Math.max(whileRe.lastIndex, closeIdx);
  }
  const forEverRe = /\bfor\s*\(\s*;\s*;\s*\)/g;
  while ((m = forEverRe.exec(decls))) {
    const st = stageOfPosition(stages, m.index);
    findings.push({
      code: "R4", level: "LỖI", line: lineOf(src, m.index), stage: st ? st.name : "(ngoài stage)",
      message: "for(;;) không có trần — vòng lặp phải có giới hạn vòng (round cap)",
      quote: quoteAt(src, m.index),
    });
  }
}

function checkR5(src, decls, stages, findings) {
  const mapAsyncRe = /\.\s*(?:map|flatMap)\s*\(\s*async\b/g;
  let m;
  while ((m = mapAsyncRe.exec(decls))) {
    const openIdx = m.index + m[0].indexOf("(");
    const closeIdx = skipBracketed(decls, openIdx);
    const args = decls.slice(openIdx + 1, closeIdx - 1);
    mapAsyncRe.lastIndex = Math.max(mapAsyncRe.lastIndex, closeIdx);
    if (!ASK_CALL_RE.test(args)) continue;
    if (/\btry\b/.test(args)) continue; // có catch trong callback → một item hỏng không kéo sập
    // câu lệnh join: lùi về gần nhất sau ; { }, tiến tới ; ở độ sâu 0
    let stmtStart = 0;
    for (let k = m.index - 1; k >= 0 && m.index - k < 4000; k--) {
      const c = decls[k];
      if (c === ";" || c === "{" || c === "}") { stmtStart = k + 1; break; }
      if (c === "\n" && stmtStart === 0) stmtStart = k + 1; // dự phòng: đầu dòng
    }
    let depth = 0;
    let stmtEnd = decls.length;
    for (let k = closeIdx; k < decls.length; k++) {
      const c = decls[k];
      if (c === "'" || c === '"' || c === "`") { k = skipStringAt(decls, k) - 1; continue; }
      if (c === "(" || c === "[" || c === "{") depth++;
      else if (c === ")" || c === "]" || c === "}") depth--;
      else if (c === ";" && depth <= 0) { stmtEnd = k; break; }
    }
    const win = decls.slice(stmtStart, stmtEnd);
    if (win.includes("allSettled")) continue;
    if (!/Promise\s*\.\s*all\b/.test(win)) continue; // không nhận ra lệnh join → không phán
    const st = stageOfPosition(stages, m.index);
    findings.push({
      code: "R5", level: "CẢNH BÁO", line: lineOf(src, m.index), stage: st ? st.name : "(ngoài stage)",
      message: "fan-out .map(async) có .ask( nhưng callback không có try và lệnh join không dùng allSettled — một rejection làm sập cả Promise.all",
      quote: quoteAt(src, m.index),
    });
  }
}

function checkR6(src, stage, segs, findings) {
  const joinedDecl = segs.map((s) => s.decl).join("\n");
  if (/\bworld\s*\.\s*run\s*\(/.test(joinedDecl)) return; // có cổng máy quyết — đạt
  let count = 0;
  for (const seg of segs) {
    AGENT_CALL_RE.lastIndex = 0;
    while (AGENT_CALL_RE.exec(seg.decl)) count++;
  }
  const fanout = findMapCalls(segs).some((mp) => /\bagent\s*\(/.test(mp.argsDecl));
  if (count >= 2 || fanout) return; // ≥2 mắt kiểm, hoặc fan-out động — đạt
  findings.push({
    code: "R6", level: "LỖI", line: stage.startLine, stage: stage.name,
    message: `stage kiểm định không có cơ chế quyết: không có world.run(, chỉ ${count} lời gọi agent( và không có fan-out .map/.flatMap — một mắt kiểm duy nhất tự kết luận`,
    quote: quoteAt(src, segs[0].offset),
  });
}

function checkR7(src, text, decls, stages, findings) {
  ASK_TEMPL_RE.lastIndex = 0;
  let m;
  while ((m = ASK_TEMPL_RE.exec(decls))) {
    let k = m.index + m[0].length;
    while (k < decls.length && /\s/.test(decls[k])) k++;
    ASK_TEMPL_RE.lastIndex = Math.max(ASK_TEMPL_RE.lastIndex, k);
    if (text[k] !== "`") continue; // chữ ask phải là template literal mới soi được nội dung
    const e = skipStringAt(text, k);
    const content = text.slice(k + 1, e - 1);
    const runId = content.match(/\$\{\s*run\s*\.\s*id/);
    const caps = content.match(/\$\{\s*([A-Z][A-Z0-9_]*)\s*\}/);
    const st = stageOfPosition(stages, m.index);
    if (runId) {
      findings.push({
        code: "R7", level: "LỖI", line: lineOf(src, m.index), stage: st ? st.name : "(ngoài stage)",
        message: "chữ ask nhúng ${run.id} — run.id là cache key, không bao giờ được vào ask; xoá ngay",
        quote: quoteAt(src, m.index),
      });
    } else if (caps) {
      findings.push({
        code: "R7", level: "CẢNH BÁO", line: lineOf(src, m.index), stage: st ? st.name : "(ngoài stage)",
        message: `chữ ask nhúng hằng \${${caps[1]}} — hằng tune trong ask: amend đổi hằng sẽ ghi đè prompt và mất cache (chi phí, không phải lỗi cấu trúc); đưa verdict/feedback vào ask, hằng số để ở control flow`,
        quote: quoteAt(src, m.index),
      });
    }
  }
}

function checkR8(src, stage, segs, findings) {
  const joinedDecl = segs.map((s) => s.decl).join("\n");
  if (/\.ask\s*</.test(joinedDecl) && !/\breport\s*\(/.test(joinedDecl)) {
    findings.push({
      code: "R8", level: "CẢNH BÁO", line: stage.startLine, stage: stage.name,
      message: "stage kiểm định có ask< nhưng không có report( — finding phải report ngay khi xác nhận, không gom mảng rồi trả cuối (run gãy là mất hết)",
      quote: quoteAt(src, segs[0].offset),
    });
  }
}

/** R9 — LUẬT CỐT LÕI: lượt hỏi KIỂM TOÁN (`.ask<Audit…>`) phải là fan-out nhiều agent.
 *  Đạt khi: (a) lời gọi nằm trong thân callback `.map(`/`.flatMap(`; hoặc (b) nằm trong helper
 *  mà stage gọi (các đoạn seg[1..]) và helper đó có `agent(` trong thân `.map(`.
 *  Ngoại lệ có chủ ý: cùng dòng hoặc dòng liền trước có `// một người: <lý do>` → mức NGOẠI LỆ.
 *  `seenSites`: cùng một call-site chỉ báo MỘT lần (stage sở hữu thân chứa nó được duyệt trước). */
function checkR9(src, stage, segs, findings, seenSites) {
  const maps = findMapCalls(segs);
  for (let si = 0; si < segs.length; si++) {
    const seg = segs[si];
    AUDIT_ASK_RE.lastIndex = 0;
    let m;
    while ((m = AUDIT_ASK_RE.exec(seg.decl))) {
      const abs = seg.offset + m.index;
      if (seenSites.has(abs)) continue;
      const line = lineOf(src, abs);
      const inMap = maps.some((mp) => mp.seg === seg && abs > mp.argsAbsStart && abs < mp.argsAbsStart + mp.argsDecl.length);
      const helperFanout = si > 0 && findMapCalls([seg]).some((mp) => /\bagent\s*\(/.test(mp.argsDecl));
      if (inMap || helperFanout) {
        seenSites.add(abs); // call-site đạt — vẫn chặn các stage khác quét lại
        continue;
      }
      seenSites.add(abs);
      const curTxt = lineTextAt(src, abs);
      const prevTxt = prevLineText(src, abs);
      const mark = curTxt.includes("một người:") ? curTxt : prevTxt.includes("một người:") ? prevTxt : null;
      if (mark) {
        const reason = (mark.split("một người:")[1] || "").trim();
        findings.push({
          code: "R9", level: "NGOẠI LỆ", line, stage: stage.name,
          message: `ngoại lệ có chủ ý: lượt kiểm toán hỏi một người${reason ? " — " + reason : ""} (--strict tính như lỗi)`,
          quote: quoteAt(src, abs),
        });
        continue;
      }
      findings.push({
        code: "R9", level: "LỖI", line, stage: stage.name,
        message: "lượt kiểm toán chỉ hỏi một agent — .ask<Audit…> phải nằm trong fan-out .map/.flatMap (hoặc helper fan-out); cố ý một người thì ghi // một người: <lý do>",
        quote: quoteAt(src, abs),
      });
    }
  }
}

/* ---------- chạy phân tích + in ---------- */

function analyzeFile(src, strict = false) {
  const { text, decls, helpers, stages } = parseSource(src);
  const findings = [];
  // Luật (1): HÀM chỉ là stage kiểm định khi thân hàm — kể cả qua helper (≤2 tầng) — có `agent(`
  // hoặc `.ask`; hàm chỉ dựng chuỗi / gộp kết quả (auditAsk, mergeAudits…) không bị kiểm R1/R3/R6/R8.
  for (const stage of stages) {
    stage.segs = segmentsForStage(stage, text, decls, helpers);
    if (stage.kind === "fn") {
      const joined = stage.segs.map((s) => s.decl).join("\n");
      stage.isAudit = /\bagent\s*\(/.test(joined) || ASK_CALL_RE.test(joined);
    }
  }
  const r9SeenSites = new Set(); // call-site `.ask<Audit…>` chỉ chấm một lần (stage sở hữu duyệt trước)
  for (const stage of stages) {
    if (!stage.isAudit) continue;
    const segs = stage.segs;
    checkR1(src, stage, segs, findings);
    checkR3(src, stage, segs, findings);
    checkR6(src, stage, segs, findings);
    checkR8(src, stage, segs, findings);
    checkR9(src, stage, segs, findings, r9SeenSites);
  }
  checkR2(src, stages, text, decls, findings);
  checkR4(src, decls, stages, findings);
  checkR5(src, decls, stages, findings);
  checkR7(src, text, decls, stages, findings);
  // khử trùng lặp: cùng mã + dòng + stage (helper khai báo lồng trong span bị quét 2 lần)
  const seenKey = new Set();
  const unique = [];
  for (const f of findings) {
    const key = `${f.code}|${f.line}|${f.stage}|${f.message}`;
    if (seenKey.has(key)) continue;
    seenKey.add(key);
    unique.push(f);
  }
  findings.length = 0;
  findings.push(...unique);
  findings.sort((a, b) => a.line - b.line || a.code.localeCompare(b.code));
  const errors = findings.filter((f) => f.level === "LỖI").length;
  const warnings = findings.filter((f) => f.level === "CẢNH BÁO").length;
  const exceptions = findings.filter((f) => f.level === "NGOẠI LỆ").length;
  const failCount = strict ? errors + warnings + exceptions : errors;
  return {
    text, decls, helpers, stages, findings, errors, warnings, exceptions, strict,
    verdict: failCount === 0 ? "ĐẠT" : "KHÔNG ĐẠT",
    failCount,
  };
}

function printHuman(fileName, res) {
  console.log(`== workflow-rules-check: ${fileName}${res.strict ? " (strict)" : ""}`);
  console.log(`   stage: ${res.stages.length} (kiểm định: ${res.stages.filter((s) => s.isAudit).length})`);
  if (res.findings.length === 0) {
    console.log("   (không có kết quả nào)");
  }
  for (const f of res.findings) {
    const pad = f.level.padEnd(9, " ");
    console.log(`${f.code} | ${pad} | dòng ${f.line} | stage «${f.stage}» | ${f.message}`);
    console.log(`          trích: ${f.quote}`);
  }
  const exTxt = res.exceptions > 0 ? `, ${res.exceptions} ngoại lệ` : "";
  const strictNote = res.strict && res.warnings + res.exceptions > 0 ? " — strict: cảnh báo/ngoại lệ tính như lỗi" : "";
  if (res.verdict === "ĐẠT") {
    console.log(res.warnings + res.exceptions > 0 ? `KẾT QUẢ: ĐẠT (0 lỗi, ${res.warnings} cảnh báo${exTxt})` : "KẾT QUẢ: ĐẠT");
  } else {
    console.log(`KẾT QUẢ: KHÔNG ĐẠT (${res.errors} lỗi, ${res.warnings} cảnh báo${exTxt})${strictNote}`);
  }
}

function analyzePath(filePath, strict = false) {
  if (!filePath || typeof filePath !== "string") {
    console.error("LỖI NHẬP: thiếu đường dẫn file (.dwf.ts). Cách chạy: node scripts/workflow-rules-check.mjs <file.dwf.ts> [--json] [--strict]");
    process.exit(2);
  }
  if (!existsSync(filePath)) {
    console.error(`LỖI NHẬP: không tìm thấy file: ${filePath}`);
    process.exit(2);
  }
  let src;
  try {
    src = readFileSync(filePath, "utf8");
  } catch (e) {
    console.error(`LỖI NHẬP: không đọc được file: ${filePath} — ${e.message}`);
    process.exit(2);
  }
  if (src.trim().length === 0) {
    console.error(`LỖI NHẬP: file rỗng: ${filePath}`);
    process.exit(2);
  }
  return { src, res: analyzeFile(src, strict) };
}

function runSelfTest() {
  const saiPath = path.join(FIXTURE_DIR, "sai.dwf.ts");
  const dungPath = path.join(FIXTURE_DIR, "dung.dwf.ts");
  for (const p of [saiPath, dungPath]) {
    if (!existsSync(p)) {
      console.error(`LỖI NHẬP: thiếu fixture: ${p}`);
      process.exit(2);
    }
  }
  const sai = analyzeFile(readFileSync(saiPath, "utf8"));
  const dung = analyzeFile(readFileSync(dungPath, "utf8"));
  const dungStrict = analyzeFile(readFileSync(dungPath, "utf8"), true);
  const saiCodes = new Set(sai.findings.map((f) => f.code));
  const missing = [];
  for (let r = 1; r <= 9; r++) if (!saiCodes.has(`R${r}`)) missing.push(`R${r}`);
  const dungBad = dung.findings.filter((f) => f.level !== "NGOẠI LỆ");
  const dungEx = dung.findings.filter((f) => f.level === "NGOẠI LỆ");

  console.log("== TỰ KIỂM workflow-rules-check ==");
  console.log(`fixture sai.dwf.ts: ${sai.findings.length} kết quả (${sai.errors} lỗi, ${sai.warnings} cảnh báo); mã bắt được: ${[...saiCodes].sort().join(", ") || "(không có)"}`);
  console.log(`fixture dung.dwf.ts: ${dungBad.length} lỗi/cảnh báo, ${dungEx.length} ngoại lệ${dungEx.length ? " → " + dungEx.map((f) => `${f.code} dòng ${f.line} (${f.stage})`).join("; ") : ""} | strict: ${dungStrict.verdict} (fail ${dungStrict.failCount})`);
  let ok = true;
  if (missing.length > 0) {
    console.log(`TỰ KIỂM: SAI — fixture «sai» còn thiếu mã: ${missing.join(", ")}`);
    ok = false;
  }
  if (dungBad.length > 0) {
    console.log(`TỰ KIỂM: SAI — fixture «dung» không được có lỗi/cảnh báo: ${dungBad.map((f) => f.code + " dòng " + f.line).join("; ")}`);
    ok = false;
  }
  if (dungEx.length !== 1) {
    console.log(`TỰ KIỂM: SAI — fixture «dung» phải có ĐÚNG 1 ngoại lệ (thấy ${dungEx.length})`);
    ok = false;
  }
  if (dungStrict.failCount !== 1) {
    console.log(`TỰ KIỂM: SAI — dung ở chế độ --strict phải fail đúng 1 (ngoại lệ tính như lỗi), thấy ${dungStrict.failCount}`);
    ok = false;
  }
  if (ok) console.log("TỰ KIỂM: ĐẠT — sai dính đủ R1–R9; dung 0 lỗi/cảnh báo + đúng 1 ngoại lệ; strict tính ngoại lệ như lỗi");
  process.exit(ok ? 0 : 1);
}

/* ---------- main ---------- */

const argv = process.argv.slice(2);
if (argv.includes("--self-test")) {
  runSelfTest();
}

const fileArgs = argv.filter((a) => !a.startsWith("--"));
const asJson = argv.includes("--json");
const asStrict = argv.includes("--strict");
if (fileArgs.length !== 1) {
  console.error("LỖI NHẬP: cần đúng 1 file .dwf.ts. Cách chạy: node scripts/workflow-rules-check.mjs <file.dwf.ts> [--json] [--strict] | --self-test");
  process.exit(2);
}
const filePath = fileArgs[0];
const { src, res } = analyzePath(filePath, asStrict);

if (asJson) {
  console.log(JSON.stringify({
    file: filePath,
    strict: res.strict,
    stageCount: res.stages.length,
    auditStageCount: res.stages.filter((s) => s.isAudit).length,
    stages: res.stages.map((s) => ({ name: s.name, kind: s.kind, audit: s.isAudit, line: s.startLine })),
    findings: res.findings,
    errorCount: res.errors,
    warningCount: res.warnings,
    exceptionCount: res.exceptions,
    verdict: res.verdict,
  }, null, 2));
} else {
  printHuman(filePath, res);
}
process.exit(res.failCount === 0 ? 0 : 1);
