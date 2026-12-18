/* FIXTURE ĐÚNG — đạt cả 8 luật R1..R8 của workflow-rules-check.mjs, viết đúng facade
   dynamic-workflows: agent(), ask<T>(), Promise.allSettled, report(), world.run, phase().
   Gồm cả: fan-out kiểu auditPanel, vòng THEO VÒNG có await ask (R3 không báo), hàm
   mergeAudits/auditAsk (tên khớp 'audit' nhưng chỉ gộp kết quả/dựng chuỗi → không là stage).
   KHÔNG chạy file này như một workflow thật. */
interface Verdict {
  /** Mắt kiểm đạt hay không. */
  pass: boolean;
  /** Ghi chú một dòng. */
  note: string;
}
interface Audit {
  /** Hội đồng đạt hay không. */
  pass: boolean;
  /** Danh sách finding. */
  findings: string[];
}

function mergeAudits(list: Audit[]): Audit {
  // Tên khớp 'audit' NHƯNG chỉ gộp kết quả (không agent/ask) → không phải stage kiểm định.
  let ok = true;
  const all: string[] = [];
  for (const a of list) {
    ok = ok && a.pass;
    all.push(...a.findings);
  }
  return { pass: ok, findings: all };
}

function auditAsk(hangMuc: string): string {
  // Tên khớp 'audit' NHƯNG chỉ dựng chữ ask → không phải stage kiểm định.
  return `Hạng mục ${hangMuc}: hãy soát và chỉ báo việc sẽ gãy gì, không khen.`;
}

phase("Kiểm toán độc lập hội đồng ba kính");
const kinh = [{ name: "quy-tac" }, { name: "tien" }, { name: "dong-thoi" }];
const audits = await Promise.allSettled(
  kinh.map((l) => agent(`Kiểm toán viên ${l.name} — độc lập`).ask<Audit>(auditAsk(l.name))),
);
const list: Audit[] = audits.flatMap((r) =>
  r.status === "fulfilled" ? [r.value] : [{ pass: false, findings: ["mắt kiểm rejected"] }],
);
const merged = mergeAudits(list);
report({ dat: merged.pass, so_finding: merged.findings.length });
const xacNhan = await world.run("node", ["-e", "process.stdout.write('ok')"]);
log(`Cổng máy quyết: mã thoát ${xacNhan.exitCode}`);
const hangMuc = ["net", "save", "ui"];
const beCham = agent("Chấm viên nhất quán — toàn bộ hạng mục");
for (const hm of hangMuc) {
  // calibrated: chung một ngữ cảnh để chấm nhất quán giữa các hạng mục (SKILL §2)
  const diem = await beCham.ask<Verdict>(`Chấm ${hm} theo thang chung của hội đồng.`);
  if (!diem.pass) merged.findings.push(hm);
}
const damOng = await beCham.ask<Audit>(`Gộp verdict của hội đồng thành một kết luận cuối cùng.`); // một người: giữ cache

async function soatPlanTheoVong(): Promise<boolean> {
  // Tên khớp 'soat' → stage kiểm định. Vòng THEO VÒNG (biến đếm round) có await ask
  // là vòng có phản hồi hợp lệ theo SKILL §2 — R3 không báo.
  const planner = agent("Người lập kế hoạch — vòng sửa");
  const reviewer = agent("Người soát kế hoạch — độc lập");
  let feedback = "none";
  for (let round = 1; round <= 3; round++) {
    const plan = await planner.ask<string>(`Lập kế hoạch cho lần ${round}. Phản hồi trước: ${feedback}`);
    const review = await reviewer.ask<Verdict>(`Soát kế hoạch: ${plan}. Trả pass chỉ khi đạt.`);
    if (review.pass) {
      report({ vong: round, dat: true });
      return true;
    }
    feedback = review.note;
  }
  report({ dat: false });
  return false;
}

phase("Soát kế hoạch theo vòng có phản hồi");
const duyet = await soatPlanTheoVong();
log(`Kế hoạch ${duyet ? "đạt" : "chưa đạt"}.`);
return { dat: merged.pass, duyet };
