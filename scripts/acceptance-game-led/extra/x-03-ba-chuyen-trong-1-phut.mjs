// ============================================================================
//  x-03 — PHÉP ĐO BỔ SUNG (không thuộc phán quyết của bộ 16 phép) — 3 CHUYẾN TRONG 1 PHÚT:
//         3 lần dịch chuyển LIÊN TIẾP (không ghé Sơn Môn — đúng kiểu chuỗi nhảy của a-14/_a-lib.mjs
//         memoryChain, nhưng đích là phố/sảnh nghề để 3 chuyến vừa trong ~60 s), đo khung hình lúc
//         VÀO CẢNH sau mỗi chuyến và thời gian từ LỆNH ĐI tới khi thế giới đứng yên — bản sửa mà
//         làm cảnh vào chậm hơn / giật hơn bản chưa sửa thì bị bắt.
//
//  Vì sao không gọi thẳng memoryChain (helper của a-14): memoryChain đo BỘ NHỚ (byte GPU/CPU/heap) với
//  cửa sổ đọc 16–30 s sau mỗi lệnh đi — 3 chặng sẽ vượt xa 60 s và không có số đo khung hình. Phép này
//  DÙNG LẠI đúng các khối của helper đó (_a-lib.mjs: travel + waitDrawStable + playerWorld, cùng cách
//  chờ tới nơi) và thay phần đo bộ nhớ bằng TÁP __perf (extra/_x-lib.mjs, xem x-02).
//  Phần trùng của bộ hiện có (ghi rõ theo yêu cầu): a-09 đo «lúc vào cảnh» là lúc MỞ TRANG (nạp đầu,
//  từ mở trang tới màn chờ ẩn) + dung lượng lần chơi đầu — KHÔNG phải cảnh vào sau mỗi cú dịch chuyển;
//  a-14/a-15 đo bộ nhớ chuỗi nhảy, không đo khung hình. ⇒ cả hai phần dưới đều chưa có phép nào phủ.
//
//  Kịch bản (giả lập iPhone 13 Pro, bản dev của chính cây đang kiểm, cwd = cây đang kiểm):
//    vào game ở Sơn Môn → chuyến 1: Anh Hoa Lý → chuyến 2: Sảnh Trạch Nhật (đi thẳng từ Anh Hoa Lý,
//    cách ~3,0 km) → chuyến 3: Thư Lâu (đi thẳng, cách ~1,9 km). Mỗi chuyến: perfTapReset → LỆNH ĐI
//    (api.travel, đúng đường «Đi lại») → chờ tới nơi (bán kính 60 m) → chờ LƯỢNG VẼ ĐỨNG YÊN
//    (waitDrawStable, tối thiểu 3 s, trần 45 s) → đọc táp __perf của cả cửa sổ [lệnh đi → đứng yên].
//  Số đo mỗi chuyến: khung dài nhất («loop»), tổng span, số khung > 200/>500 ms, thời gian đứng yên
//  (từ lệnh đi tới lượng vẽ đứng yên). Tổng thời gian 3 chuyến in ra (kịch bản nhắm ~60 s; không làm ngưỡng).
//
//  Ngưỡng ĐÃ ĐỊNH TRƯỚC (chế độ SO — so với nền ghi trên mã chưa sửa; «nền» của maxLoop và tổng span
//  lấy mức CAO NHẤT trong 3 chuyến của nền, «nền» thời gian đứng yên lấy TRUNG BÌNH 3 chuyến):
//    · KHÔNG ĐẠT nếu khung dài nhất (max 3 chuyến) > nền × 1,10 + 20 ms;
//    · KHÔNG ĐẠT nếu tổng span (max 3 chuyến) > nền × 1,10;
//    · KHÔNG ĐẠT nếu thời gian đứng yên trung bình > nền × 1,10;
//    · trạng thái: mỗi chuyến phải tới được nơi và lượng vẽ đứng yên trong trần 45 s — không tới được /
//      không đứng yên là phép đo vô hiệu (máy bận), không phải kết luận về mã.
//  Chế độ --capture (alias --ghi-nen, CHỈ trên mã chưa sửa đã commit): ghi extra/x-03-nen/_chuyen.json.
//  Chạy: cwd = cây đang kiểm;
//    node "<bộ kiểm>/scripts/acceptance-game-led/extra/x-03-ba-chuyen-trong-1-phut.mjs" --capture
//  Exit code: 0 = đạt · 1 = có dòng không đạt về mã · 2 = mọi dòng không đạt đều vô hiệu.
// ============================================================================
import fs from 'node:fs';
import path from 'node:path';
import {
  runCheck, newIphonePage, enterWorld, sleep, travel, playerWorld, waitDrawStable, QUALITY_MID,
  nenDir, checkCaptureTree, checkCompareTree, PERF_TAP_SRC, perfTapReset, perfTapRead, perfSum,
  resolveDest, waitArrive, DESTS,
} from './_x-lib.mjs';

const RECORD = process.argv.includes('--capture') || process.argv.includes('--ghi-nen');
const NEN_DIR = nenDir('x-03'), NEN_JSON = path.join(NEN_DIR, '_chuyen.json');
const ROUTE = [0, 1, 2];      // Anh Hoa Lý → Sảnh Trạch Nhật → Thư Lâu (đi thẳng, không về Sơn Môn)
const ARRIVE_R = 60;          // bán kính «đã tới nơi» (như memoryChain cho đích toạ độ)
const SETTLE_MIN = 3000, SETTLE_MAX = 45000; // trần chờ lượng vẽ đứng yên mỗi chuyến (như memoryChain)
const BASE_REL = 1.10, BASE_ADD = 20;        // công thức so nền (đã định trước, giống yêu cầu)
const LIMIT_MS = 600000;      // trần 10 phút

await runCheck('x-03 — 3 chuyến đi thẳng liên tiếp trong ~60 s: khung hình lúc vào cảnh và thời gian đứng yên mỗi chuyến không tệ hơn nền', async ({ rep, R }) => {
  const tree = RECORD ? checkCaptureTree(rep) : checkCompareTree(rep, NEN_JSON);
  if (!tree) return;

  const srv = await R.devServer();
  const { page, net } = await newIphonePage(R, { initScripts: [PERF_TAP_SRC], storage: QUALITY_MID, fixedClock: true });
  const bootMs = await enterWorld(page, srv.base);
  rep.note(`vào game sau ${bootMs} ms · server dev ${srv.base}${RECORD ? ` · CHẾ ĐỘ GHI NỀN cho commit ${tree.head}` : ''}`);
  if (!rep.check(await page.evaluate(() => !!window.__perf && typeof window.__hqAccPerfTap?.reset === 'function' && typeof window.__hq?.api?.travel === 'function'), 'window.__perf + táp __perf + móc đo của game (api.travel) có mặt', 'thiếu window.__perf / táp / __hq — không đo được')) return;

  const start = await playerWorld(page);
  const rows = [];
  const tSeq0 = Date.now();
  for (let k = 0; k < ROUTE.length; k++) {
    const dest = await resolveDest(page, DESTS[ROUTE[k]]);
    const from = rows.length ? [rows[rows.length - 1].dest.x, rows[rows.length - 1].dest.z] : start;
    await perfTapReset(page);
    const tHop = Date.now();
    const ok = await travel(page, dest.x, dest.z, `x-03 chuyến ${k + 1} tới ${dest.name}`);
    const arrived = ok ? await waitArrive(page, dest.x, dest.z, ARRIVE_R, 45000) : false;
    const ds = arrived ? await waitDrawStable(page, { minMs: SETTLE_MIN, maxMs: SETTLE_MAX }) : { ms: 0, stable: false, tris: 0, calls: 0 };
    const list = arrived ? await perfTapRead(page) : [];
    const s = perfSum(list);
    const row = { k: k + 1, dest, from, hopFar: Math.round(Math.hypot(dest.x - from[0], dest.z - from[1])), ok, arrived, settleMs: ds.ms, stable: ds.stable, tris: ds.tris, calls: ds.calls, ...s };
    rows.push(row);
    rep.note(`chuyến ${k + 1} → ${dest.name}: đi ${row.hopFar} m · tới nơi=${arrived} · đứng yên sau ${Math.round(ds.ms / 1000)} s (${ds.stable ? 'yên' : 'CHƯA YÊN'}) · khung dài nhất ${s.maxLoop} ms · tổng span ${s.total} ms · >200 ms: ${s.n200} · >500 ms: ${s.n500}`);
    if (!ok || !arrived || !ds.stable) { rep.fail(`chuyến ${k + 1}: game không nhận lệnh đi / không tới nơi / hết ${SETTLE_MAX / 1000} s vẫn chưa đứng yên — phép đo vô hiệu (máy đang bận), chạy lại lúc máy rảnh`); return; }
  }
  const totalSeqMs = Date.now() - tSeq0;
  rep.note(`tổng thời gian 3 chuyến (từ lệnh đi chuyến 1 tới đứng yên chuyến 3): ${Math.round(totalSeqMs / 1000)} s (kịch bản nhắm ~60 s — chỉ tham khảo, không làm ngưỡng)`);

  // ── điều kiện ──
  rep.check(rows.length === ROUTE.length, `chạy đủ ${ROUTE.length} chuyến đi thẳng liên tiếp, mỗi chuyến ≥ 1,3 km`, `chỉ chạy được ${rows.length}/${ROUTE.length} chuyến — không đo được`);
  const shortHop = rows.filter((r) => r.hopFar < 1300);
  rep.check(shortHop.length === 0, 'mỗi chuyến đều là «đi xa» (≥ 1,3 km tính bằng toạ độ)', `chuyến đi quá gần: ${shortHop.map((r) => `${r.k}: ${r.hopFar} m`).join(' ')} — kịch bản hỏng, không đo được`);
  const maxLoop = Math.max(...rows.map((r) => r.maxLoop)), totalSpan = Math.max(...rows.map((r) => r.total)), meanSettle = rows.reduce((a, r) => a + r.settleMs, 0) / rows.length;
  if (RECORD) {
    fs.mkdirSync(NEN_DIR, { recursive: true });
    fs.writeFileSync(NEN_JSON, JSON.stringify({ ghiLuc: new Date().toISOString(), commit: tree.head, script: 'x-03', phuongPhap: '3 chuyến đi thẳng liên tiếp (Anh Hoa Lý → Trạch Nhật → Thư Lâu), mỗi chuyến đo từ lệnh đi tới lượng vẽ đứng yên; __perf qua táp (extra/_x-lib.mjs)', rows, totalSeqMs, nguong: { baseRel: BASE_REL, baseAddMs: BASE_ADD } }, null, 1));
    rep.note(`nền chuyến 1–3: khung dài nhất ${maxLoop} ms · tổng span ${totalSpan} ms · đứng yên trung bình ${Math.round(meanSettle)} ms — đã ghi → ${NEN_JSON.replace(/\\/g, '/')}`);
  } else {
    const nenRows = tree.nen.rows, nenMaxLoop = Math.max(...nenRows.map((r) => r.maxLoop)), nenTotal = Math.max(...nenRows.map((r) => r.total));
    const nenMean = nenRows.reduce((a, r) => a + r.settleMs, 0) / nenRows.length;
    const oL = maxLoop > nenMaxLoop * BASE_REL + BASE_ADD ? `khung dài nhất ${maxLoop} ms > nền ${nenMaxLoop} ms × ${BASE_REL} + ${BASE_ADD} ms` : null;
    const oT = totalSpan > nenTotal * BASE_REL ? `tổng span ${totalSpan} ms > nền ${nenTotal} ms × ${BASE_REL}` : null;
    const oS = meanSettle > nenMean * BASE_REL ? `đứng yên trung bình ${Math.round(meanSettle)} ms > nền ${Math.round(nenMean)} ms × ${BASE_REL}` : null;
    rep.check(!oL && !oT && !oS, `vào cảnh sau 3 chuyến không tệ hơn nền: khung dài nhất ${maxLoop} ms (nền ${nenMaxLoop}), tổng span ${totalSpan} ms (nền ${nenTotal}), đứng yên trung bình ${Math.round(meanSettle)} ms (nền ${Math.round(nenMean)} ms) — ngưỡng × ${BASE_REL}${oL ? ' (+20 ms với khung)' : ''}`, ['vào cảnh sau chuỗi nhảy tệ hơn bản chưa sửa:', oL, oT, oS].filter(Boolean).join(' · '));
    rep.note('so từng chuyến (nền → chạy): ' + rows.map((r) => `c${r.k}: khung ${nenRows[r.k - 1].maxLoop}→${r.maxLoop} ms, span ${nenRows[r.k - 1].total}→${r.total} ms, đứng yên ${Math.round(nenRows[r.k - 1].settleMs / 1000)}→${Math.round(r.settleMs / 1000)} s`).join(' · '));
  }
  rep.check(net.pageErrors.length === 0, 'không có lỗi JavaScript chưa bắt trong chuỗi nhảy', net.pageErrors.slice(0, 3).join(' | '));
}, { limitMs: LIMIT_MS });
