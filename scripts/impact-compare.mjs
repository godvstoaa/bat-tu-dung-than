// ============================================================================
//  SO SÁNH SỐ ĐO TRƯỚC | SAU của hai lượt impact-shots.mjs (stats.json): thời gian khung 2,6 s sau va chạm so với đứng yên,
//  đỉnh pool, lệnh vẽ / tam giác, bộ nhớ GPU ước tính của Đạo Diễn, cấp phát 100 cú. In bảng + ghi JSON.
//    node scripts/impact-compare.mjs <stats-trước.json> <stats-sau.json> [ra.json]
//  Lưu ý: trình duyệt không đầu khoá nhịp 30 fps (33,3 ms) nên p50 của hai vế thường bằng nhau — chỉ p95 / max / số khung
//  > 33,4 ms là có ý nghĩa; máy đang chạy việc nặng thì số nhiễu.
// ============================================================================
import fs from 'node:fs';
const [fa, fb, out] = process.argv.slice(2);
if (!fa || !fb) { console.error('dùng: node scripts/impact-compare.mjs <trước.json> <sau.json> [ra.json]'); process.exit(2); }
const A = JSON.parse(fs.readFileSync(fa, 'utf8')), B = JSON.parse(fs.readFileSync(fb, 'utf8'));
const f = (x) => (x == null ? '—' : Number(x).toFixed(1));
const rows = [];
const idle = (S) => S.idle ? { calls: S.idle.frameStats?.calls, tris: S.idle.frameStats?.tris, progs: S.idle.frameStats?.progs, geo: S.idle.frameStats?.geo, tex: S.idle.frameStats?.tex, gpuMB: +(S.idle.stats?.gpuBytes / 1048576).toFixed(2), assets: S.idle.stats?.assets, impactCalls: S.idle.stats?.calls } : {};
const ia = idle(A), ib = idle(B);
rows.push(['ĐỊNH KỲ — lệnh vẽ toàn cảnh', ia.calls, ib.calls], ['ĐỊNH KỲ — tam giác toàn cảnh', ia.tris, ib.tris], ['ĐỊNH KỲ — chương trình shader', ia.progs, ib.progs], ['ĐỊNH KỲ — geometry', ia.geo, ib.geo], ['ĐỊNH KỲ — texture', ia.tex, ib.tex],
  ['ĐỊNH KỲ — bộ nhớ GPU của Đạo Diễn (MB, ước tính)', ia.gpuMB, ib.gpuMB], ['ĐỊNH KỲ — lệnh vẽ của Đạo Diễn', ia.impactCalls, ib.impactCalls]);
for (const id of Object.keys(B.realtime || {})) {
  const a = A.realtime?.[id], b = B.realtime[id];
  if (!a || !b) continue;
  rows.push([`${id} — khung 2,6 s sau va chạm: p50 / p95 / max (ms)`, `${f(a.frame.p50)} / ${f(a.frame.p95)} / ${f(a.frame.max)}`, `${f(b.frame.p50)} / ${f(b.frame.p95)} / ${f(b.frame.max)}`],
    [`${id} — đứng yên 2 s: p50 / p95 / max (ms)`, `${f(a.frameIdle.p50)} / ${f(a.frameIdle.p95)} / ${f(a.frameIdle.max)}`, `${f(b.frameIdle.p50)} / ${f(b.frameIdle.p95)} / ${f(b.frameIdle.max)}`],
    [`${id} — đỉnh hạt / mảnh / decal / lệnh / tam giác`, `${a.peak.particles} / ${a.peak.debris} / ${a.peak.decals} / ${a.peak.calls} / ${a.peak.tris}`, `${b.peak.particles} / ${b.peak.debris} / ${b.peak.decals} / ${b.peak.calls} / ${b.peak.tris}`],
    [`${id} — lệnh vẽ / tam giác toàn cảnh lúc đỉnh`, `${a.frameStatsPeak?.calls} / ${a.frameStatsPeak?.tris}`, `${b.frameStatsPeak?.calls} / ${b.frameStatsPeak?.tris}`]);
}
rows.push(['cấp phát 100 cú sau khi ấm pool (byte / cú)', A.alloc100?.perEvent, B.alloc100?.perEvent], ['lỗi trang ghi nhận', (A.errs || []).length, (B.errs || []).length], ['asset đang dùng', JSON.stringify(ia.assets), JSON.stringify(ib.assets)]);
const w0 = Math.max(...rows.map((r) => r[0].length)), w1 = Math.max(...rows.map((r) => String(r[1]).length));
for (const [k, a, b] of rows) console.log(`${k.padEnd(w0)} | ${String(a).padStart(w1)} | ${b}`);
if (out) fs.writeFileSync(out, JSON.stringify(Object.fromEntries(rows.map((r) => [r[0], { before: r[1], after: r[2] }])), null, 1));
