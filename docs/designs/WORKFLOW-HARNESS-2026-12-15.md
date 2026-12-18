# HARNESS — WORKFLOW ĐA AGENT SONG SONG CHO KHÂU KIỂM ĐỊNH (2026-12-15)

Tài liệu kèm luật «LUẬT WORKFLOW ĐA AGENT (bắt buộc từ 15/12/2026)» (`AGENTS.md` cấp user:
`C:/Users/User/.zcode/AGENTS.md`, và `AGENTS.md` của project này). Viết workflow động (CreateWorkflow)
thì theo đúng tài liệu này. Nguồn kỹ thuật: skill `dynamic-workflows` tại
`C:/Program Files/ZCode/resources/glm/packages/bundled-skills/skills/dynamic-workflows/`
(SKILL.md, patterns.md, examples.md) và run thật `ios-game-led` ngày 13–16/12/2026.

## i. CÁC MẪU ĐA AGENT MÀ HARNESS HỖ TRỢ

| # | Mẫu | Khi nào dùng | Nguồn (file §mục) |
|---|---|---|---|
| 1 | Fan-out `Promise.all` per-item | N việc độc lập cùng loại; chờ đủ rồi mới hợp nhất | SKILL §2, §7; patterns #1 |
| 2 | Nối per-item trong một callback (reviewer → confirmer ngay khi xong) | Item xong đến đâu xử đến đó; không chờ cả lô | SKILL §7; patterns #2, #10; examples #5 |
| 3 | Channel / future pipeline | Nhiều chặng; chặng sau tiêu kết quả chặng trước lúc nó đổ về | SKILL §7; patterns #11 |
| 4 | Subagent dùng chung có kiểm định (FIFO) | Một người phải đánh giá nhất quán nhiều item (triage, chấm severity) | SKILL §2; patterns #4 |
| 5 | Review sweep theo changed-file | Rà mã đang dở: mỗi file một reviewer | patterns #2; examples #5 |
| 6 | Hội đồng độc lập, mỗi người một kính | Kiểm toán nghiệm thu: mỗi lens một agent chạy song song | patterns #4; SKILL §3 |
| 7 | Confirmer từng finding (người tìm không tự confirm) | Finding phải được tái hiện từ bằng chứng mới được tin | SKILL §10 |
| 8 | Vòng phản hồi có đếm open + depth | Vòng sửa phải có trần và đếm được | patterns #12 |
| 9 | Vòng kiểm có cổng `world.run` | Đạt/hỏng quyết bằng lệnh thật, không bằng lời subagent | SKILL §5; patterns #9 |

## ii. TOPOLOGY CHUẨN — KHÂU KIỂM TOÁN NGHIỆM THU VÀ CỔNG KIỂM

Khâu kiểm toán nghiệm thu (mẫu #6 + #7):

1. **Hội đồng 4–6 kiểm toán viên song song theo surface** (FLEET.md «Playbook dispatch quy mô lớn»),
   mỗi người một kính: tiêu chuẩn; học vẹt kiểm định và test; ràng buộc repo và tương thích;
   tiền và đồng thời; (tuỳ yêu cầu thêm: bảo mật, hiệu năng). Tìm lỗi kiểu «what would break this».
2. **Hợp nhất:** `mergeAudits` gộp findings + tiêu chí read (dedup bằng `uniqueText`);
   chỉ đạt khi không ai có finding high/medium VÀ mọi tiêu chí read đều đạt.
3. **Đạt/hỏng không do lời kiểm toán viên tự chốt:** finding chỉ tin được khi confirmer riêng tái hiện
   được từ bằng chứng, hoặc một check `world.run` quyết. Finding không xác nhận được thì **GIỮ** và
   dán nhãn `unconfirmed` — không được lặng lẽ drop.
4. **Vòng sửa có trần** (≤3 vòng mặc định), feedback đưa nguyên finding + bằng chứng cho lập trình viên.
   **Vòng cuối** đưa bản cuối cho một kiểm toán viên **chưa từng xem vòng nào** (fresh eyes).
5. **Cổng hai tầng:** tầng một — script kiểm nhanh, song song được; tầng hai — cổng mạnh nhất mà yêu cầu
   ngụ ý (chạy thật, đo thật, nghi thức thật) phải chạy THẬT ít nhất một lần trước `return`.
   Check tồn tại mà chưa chạy là «unverified» — không được liệt vào `notCovered`.

## iii. LUẬT CACHE KHI AMEND

- Run khớp cache theo **tên subagent + thứ tự ask + chữ ask byte-identical** (SKILL §16.4).
- Đặt tên theo item (`auditor-${p}`, `reviewer-${p}`) — các item không đổi thì giữ nguyên kết quả khi amend.
- **Pool dùng chung là mất cache cả pool**: một chữ ask đổi thì mọi item qua pool đó chạy lại (SKILL §7).
  Không muốn trả phí lại → không dùng pool cho khâu kiểm định; hội đồng mỗi kính một agent tên riêng.
- Chỉ interpolate **KẾT QUẢ upstream** vào chữ ask (SKILL §13): nội dung đã chốt từ stage trước thì ổn;
  hằng số tinh chỉnh (trần vòng, ngưỡng, số kính) phải đứng ngoài ask — đổi nó không được làm rơi cache.
- Cache **đóng** khi một subagent live ghi vào workspace lần đầu hoặc một `world.run` live chạy (§16.4).
- Không đưa `run.id` hay dữ liệu chỉ-cho-run-này vào chữ ask (SKILL §10).

## iv. TRẦN VÀ BẪY

- `max_concurrency` chỉ đặt khi user đòi nhiều/ít song song hơn — không đặt theo phản xạ.
- **Mọi vòng lặp phải có trần** (vòng sửa, vòng kiểm, vòng discovery) — không có trần là run không dừng được.
- Một rejection làm sập cả `Promise.all` → catch ngay trong callback, hoặc dùng `allSettled` khi fan-out rộng.
- Kết quả typed phải nhỏ (trường đếm được, dòng ngắn) — lỗi runtime trả về dạng `DriverError` gọn, không dump.
- `report()` khi chốt (report-as-you-go): chết giữa đường vẫn còn kết quả đã chốt trong journal.
- Channel phải `close()` trong `finally`; không gọi `phase()` bên trong callback fan-out.

## v. CHECKLIST 9 KIỂM TRA TĨNH — khớp công cụ `scripts/workflow-rules-check.mjs`

Cách chạy: `node scripts/workflow-rules-check.mjs <file.dwf.ts> [--json] [--strict] [--self-test]` —
thoát **0** = đạt, **1** = vi phạm, **2** = lỗi nhập. Không `--strict`: chỉ lỗi (LỖI) làm không đạt,
cảnh báo chỉ ghi nhận; **`--strict`: mọi cảnh báo tính như lỗi — gọi script là đạt phải chạy đợt `--strict`**.
`--self-test`: công cụ tự chạy bộ fixture (`scripts/workflow-rules-check.fixtures/`) để chứng minh bắt đúng lỗi.
Hạn chế: phân tích bằng regex/text, KHÔNG phải AST — luật theo mẫu cú pháp, không hiểu ý nghĩa; kết quả
khả nghi thì đọc dòng bị flag và tự xét. Repo chưa có công cụ thì tự kiểm theo bảng dưới trước khi nộp script.

«Stage kiểm định» = khối mã có lượt hỏi kiểm toán (`.ask<Audit…>(`) hoặc khối fan-out kiểm định;
hàm chỉ dựng chuỗi/gộp kết quả (ví dụ `auditAsk`, `mergeAudits`) không tính là stage (gộp helper 2 tầng).

| Mã | Kiểm tra | Mức |
|---|---|---|
| R1 | Stage kiểm định phải có ≥2 `agent(` hoặc `agent(` trong `.map(`; helper chỉ dựng chuỗi/gộp kết quả không tính | lỗi |
| R2 | Tên agent trong thân `.map(` phải là template có `${` (ngoại lệ `// cố ý:` cùng dòng) | lỗi |
| R3 | Chỉ báo lặp THEO MỤC (for…of, for…in, for có `.length`, `.forEach(async)`) mà thân có `await` + `.ask(` là lỗi; vòng lặp THEO VÒNG có phản hồi (planner–reviewer dùng lại ngữ cảnh) hợp lệ; ngoại lệ `// calibrated` | lỗi |
| R4 | Vòng lặp phải có trần | lỗi |
| R5 | Fan-out ≥5 item có ask mà callback không `try` và join không `allSettled` | cảnh báo |
| R6 | Stage kiểm định phải có `world.run(` hoặc ≥2 `agent(` hoặc `agent(` trong `.map(` | lỗi |
| R7 | Hằng trong chữ ask (làm mất cache khi amend — chi phí thật, không phải lỗi cấu trúc); riêng `${run.id` là LỖI | cảnh báo |
| R8 | Stage có ask mà không `report(` | cảnh báo |
| R9 | Mọi lượt hỏi kiểm toán (`.ask<Audit…>(`) phải là fan-out — trong thân `.map(` hoặc qua helper có `agent(` trong `.map(`. Ngoại lệ có chủ ý ghi `// một người: <lý do>` tại dòng đó hoặc dòng liền trước → mức NGOẠI LỆ (không tính lỗi; `--strict` coi là lỗi); báo cáo cuối phải liệt kê từng ngoại lệ | lỗi |

## vi. BA ĐOẠN MÃ MẪU

### 1) Hội đồng kiểm toán — ĐÃ CHẠY THẬT trong run ios-game-led

Copy **NGUYÊN VĂN** từ `.zcode/workflow-drafts/ios-game-led.dwf.ts` (hằng `AUDIT_LENSES`, `uniqueText`,
hàm `mergeAudits`, `auditPanel`; kiểu `Audit`/`AuditFinding` và `PERSONA_AUDITOR` nằm cùng file đó).

```ts
const AUDIT_LENSES: { key: string; name: string; focus: string }[] = [
  { key: "tieu-chuan", name: "kính tiêu chuẩn", focus: "Từng tiêu chí của bộ tiêu chuẩn đã đóng băng (kể cả tiêu chí kiểu read): đọc diff và xác nhận từng cái bằng file:dòng; kết quả bắt buộc là thật hay chỉ có vẻ có." },
  { key: "hoc-vet", name: "kính học vẹt và test", focus: "Mã «học vẹt kiểm định» (nhánh riêng, tên biến, điều kiện chỉ để script kiểm qua); test hiện có bị xoá, bị nới, bị thêm cờ chọn/bỏ; script kiểm của repo bị làm yếu; số test và số khẳng định so với commit gốc." },
  { key: "rang-buoc", name: "kính ràng buộc và tương thích", focus: "Ràng buộc của repo (điểm móc ở file lõi hoặc file đang giữ, giới hạn dòng, quy ước commit); tương thích bản lưu người chơi và gói cũ; bản web không đổi hành vi; bảo mật cơ bản (đăng nhập native, endpoint AI, URL, không lộ bí quyết)." },
  { key: "tien-dong-thoi", name: "kính tiền và đồng thời", focus: "Sổ cái như người rà tiền: không ai được trả hai lần, không mất tiền, hoàn đủ khi hủy, công thức payout/thuế không đổi, idempotency còn nguyên, biên nhận không bị prune; chạy chồng: hàng đợi, khoá, lượt ghi, giao dịch, deadlock, treo." },
];
const uniqueText = (xs: string[]): string[] => xs.filter((x, i) => xs.indexOf(x) === i);
function mergeAudits(list: Audit[]): Audit {
  const findings: AuditFinding[] = [];
  const readChecksPassed: string[] = [];
  const readChecksFailed: string[] = [];
  let allPassed = true;
  for (const a of list) {
    allPassed = allPassed && a.passed;
    findings.push(...a.findings);
    readChecksPassed.push(...a.readChecksPassed);
    readChecksFailed.push(...a.readChecksFailed);
  }
  const failed = uniqueText(readChecksFailed);
  const serious = findings.some((f) => f.severity === "high" || f.severity === "medium");
  return { passed: allPassed && !serious && failed.length === 0, findings, readChecksPassed: uniqueText(readChecksPassed).filter((c) => !failed.includes(c)), readChecksFailed: failed };
}
async function auditPanel(askText: string, label: string): Promise<Audit> {
  // Cần đủ mọi kính rồi mới hợp nhất kết quả nên mới join ở đây; mỗi kiểm toán viên là một ngữ cảnh riêng.
  const list = await Promise.all(AUDIT_LENSES.map((l) => agent(`Kiểm toán viên độc lập ${label} — ${l.name}`, { system: PERSONA_AUDITOR }).ask<Audit>(`${askText}\n\nBẠN LÀ MỘT TRONG ${AUDIT_LENSES.length} KIỂM TOÁN VIÊN chạy song song, mỗi người một kính. Đào sâu KÍNH CỦA BẠN: ${l.focus}\nVẫn báo mọi vi phạm khác bạn tình cờ thấy. Trả về đúng kiểu Audit: passed = true chỉ khi không có finding mức high hay medium và mọi tiêu chí read đều đạt.`)));
  const merged = mergeAudits(list);
  report({ viec: `Hội đồng kiểm toán ${label}: ${AUDIT_LENSES.length} kiểm toán viên chạy song song, mỗi người một kính`, dat: merged.passed, so_phat_hien: merged.findings.length, tieu_chi_read_chua_dat: merged.readChecksFailed });
  return merged;
}
```

### 2) Vòng «hội đồng → sửa → cổng → hội đồng lần hai» — MỚI VIẾT, CHƯA CHẠY

Viết theo logic `auditStage` của cùng file `.dwf.ts`, **bỏ phần một kiểm toán viên**: lượt đầu đã là hội đồng
(luật 15/12/2026 — không còn giữ một người để hái cache của run cũ).

```ts
async function auditStagePanel(p: Pkg, wt: string, spec: Spec, baseline: Record<string, number>, coder: Agent, snapshotSha: string, gateIn: GateOutcome): Promise<StageAudit> {
  let audit = await auditPanel(auditAsk(p, wt, spec, snapshotSha), `lượt đầu — gói ${p.key}`);
  let gate = gateIn;
  let passed = audit.passed && !audit.findings.some((f) => f.severity === "high" || f.severity === "medium");
  if (!passed) {
    const serious = audit.findings.filter((f) => f.severity === "high" || f.severity === "medium");
    await coder.ask<CodeResult>(`${FIX_PRELUDE[p.key] ?? ""}Hội đồng kiểm toán tìm ra vi phạm trong mã bạn viết (cây «${wt}»):\n\n${serious.map((f) => `- [${f.severity}] ${f.where}: ${f.what}\n  Bằng chứng: ${f.evidence}`).join("\n")}\n${audit.readChecksFailed.length > 0 ? `\nTiêu chí kiểu read chưa đạt: ${audit.readChecksFailed.join(", ")}\n` : ""}\nHãy sửa cho đúng bản chất, không được vòng qua. Commit lại (đường dẫn tường minh) rồi trả về CodeResult.`);
    gate = await gatesOnce(p, wt, spec, baseline); // cổng tầng một bằng lệnh thật
    if (gate.ok) {
      audit = await auditPanel(auditAsk(p, wt, spec, snapshotSha), `lần hai — gói ${p.key}`);
      passed = audit.passed && !audit.findings.some((f) => f.severity === "high" || f.severity === "medium");
    }
  }
  return { audit, passed, gate };
}
```

### 3) Review sweep per-file + confirmer từng finding — MỚI VIẾT, CHƯA CHẠY

Theo patterns #2 (đoạn «confirm before you report») và examples #5 (changed-file review with confirmation
as reviews land): reviewer mỗi file, confirmer riêng mỗi finding, nối per-item trong callback.

```ts
interface Review { findings: Finding[] }
interface Confirmation { reproduced: boolean; note: string }

phase("Rà từng file đổi; xác nhận từng finding ngay khi nó đổ về");
let paths: string[];
try {
  paths = await git.changedFiles("origin/main");
} catch {
  paths = await files.glob("src/**/*.ts");
}
log(`rà ${paths.length} file`);

const confirmed = (
  await Promise.all(
    paths.map(async (p) => {
      // Mỗi file một reviewer riêng, tên theo item → amend sau còn dính cache.
      const review = await agent(`reviewer-${p}`).ask<Review>(`Rà ${p} tìm lỗi đúng/sai của mã.`);
      // Confirmer RIÊNG từng finding, mù với reviewer: người tìm lỗi không tự xác nhận.
      return Promise.all(
        review.findings.map(async (finding, index) => {
          const check = await agent(`confirmer-${p}-${index}`).ask<Confirmation>(
            `Tái hiện finding này chỉ từ bằng chứng. Đọc mã; có check thì chạy check thật. Không sửa file nào.\n${JSON.stringify(finding)}`,
          );
          const reported = { ...finding, status: check.reproduced ? "verified" : "unconfirmed" };
          report(reported); // publish ngay khi chốt — run chết giữa đường vẫn còn kết quả
          return reported;
        }),
      );
    }),
  )
).flat();
// Finding không xác nhận được thì GIỮ và dán nhãn unconfirmed — không drop, không sửa hộ.
```

## vii. BÀI HỌC TỪ RUN ios-game-led (13–16/12/2026)

1. **Khâu kiểm toán một người làm chậm và sót.** 22/22 kiểm định script xanh, nhưng một kiểm toán viên
   độc lập vẫn tìm ra 3 vi phạm mức medium ở mã «đã đạt» — rồi phải sửa nối tiếp nhiều vòng vì mỗi vòng
   chờ một người đọc lại toàn bộ. Hội đồng 4 kính song song vừa nhanh hơn (4 ngữ cảnh chạy cùng lúc),
   vừa bắt được thứ một người bỏ sót.
2. **Rà nhiều người song song (xung đột, tiền, bảo mật) chỉ được làm Ở NGOÀI run thì vẫn bắt được lỗi thật**
   — đợt rà ngoài run đã phát hiện lỗi thật ở gói mạng. Nhưng rà ngoài run là tuỳ hứng: ai nhớ thì rà,
   không có trong cổng nghiệm thu → phải cài thành hội đồng trong run, mọi run.
3. **Cache không phải lý do để giữ khâu một người.** Trong run hiện tại, lượt kiểm toán đầu của gói đang
   chạy vẫn là MỘT người — chỉ để giữ cache của các run trước (`PANEL_SECOND` chỉ bật hội đồng ở lượt hai).
   Run mới phải dùng hội đồng ngay từ lượt đầu; muốn rẻ khi amend thì giữ nguyên tên theo item và chữ ask,
   không hạ số kiểm toán viên.
4. **Số đo thật cuối cùng của công cụ trên `ios-game-led.dwf.ts`** (bản đã có dấu ngoại lệ
   `// một người: <lý do>` ở hai dòng của hàm `auditStage`; đo 16/12). `--self-test`: ĐẠT — fixture sai
   dính đủ R1–R9 (10 kết quả: 6 lỗi, 4 cảnh báo); fixture đúng 0 lỗi/cảnh báo + đúng 1 ngoại lệ;
   strict tính ngoại lệ như lỗi. Chạy thường: **ĐẠT (0 lỗi, 16 cảnh báo, 2 ngoại lệ) — thoát 0**;
   `--strict`: **KHÔNG ĐẠT (cùng số liệu) — thoát 1**. 16 cảnh báo đều là **R7** (hằng ngữ cảnh/đường
   dẫn nhúng trong chữ ask: `${CTX}`, `${GOAL}`, `${WT_*}`, `${SHADOW}`, `${BASE_A}` — chi phí cache
   thật khi amend, không phải lỗi cấu trúc). R9: **2 NGOẠI LỆ có ghi lý do**, cả hai ở hàm `auditStage`:
   (1) lượt kiểm toán đầu giữ đúng một kiểm toán viên; (2) nhánh lượt hai của gói không nằm trong
   `PANEL_SECOND` cũng giữ một người — lý do ghi trong chú thích: chỉ để không phá cache của các run
   trước (đổi là chạy lại hàng giờ); mọi lượt kiểm toán sau của run đi qua `auditPanel` (4 kiểm toán
   viên song song, mỗi người một kính) và không bị báo. Run ios-game-led KHÔNG qua được lượt
   `--strict` vì 2 ngoại lệ một người này — báo cáo cuối của run phải liệt kê chúng ở mục
   «Chưa đạt»; một run mới viết đúng rule thì cả `--strict` phải đạt.
