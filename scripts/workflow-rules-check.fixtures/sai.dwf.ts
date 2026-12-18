/* FIXTURE SAI — cố ý vi phạm đủ cả 8 luật R1..R8 để tự kiểm workflow-rules-check.mjs.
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

const PASS_THRESHOLD = 96; // hằng tune — nhúng vào ask là vi phạm R7

function gomKetQua(list: Audit[]): Audit {
  let ok = true;
  const all: string[] = [];
  for (const a of list) {
    ok = ok && a.pass;
    all.push(...a.findings);
  }
  return { pass: ok, findings: all };
}

phase("Soát kết quả gói mạng một mình");
const judge = agent("Kiểm định viên — gói mạng");
let wrong = 0;
for (const it of items) {
  const v = await judge.ask<Verdict>(`Soát ${it.name}: cần đạt ${PASS_THRESHOLD} điểm.`);
  if (!v.pass) wrong++;
}
const ketLuan = await judge.ask<Audit>(`Kiểm toán gói mạng bằng một mắt duy nhất, không hội đồng.`);
const merged = gomKetQua([{ pass: wrong === 0, findings: [] }]);

phase("Soát danh sách file với tên agent cố định");
const fixed = ["a.ts", "b.ts"].map((f) => agent("Soát viên cố định").ask<Verdict>(`Soát ${f}`));
const settled = await Promise.all(["a.ts", "b.ts"].map(async (f) => {
  const r = await agent(`Soát viên — ${f}`).ask<Verdict>(`Soát ${f}`);
  return r.pass;
}));

phase("Vòng dò không trần");
let found = false;
while (!found) {
  wrong++;
}
