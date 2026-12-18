// ============================================================================
//  TEST — dựng tiếp sau khi mở màn (src/game/loading/staged.js; đợt 2 tốc độ vào game, 26/11).
//  Chạy: node scripts/test-game-load-stage.mjs   (thuần Node, không DOM / THREE)
// ============================================================================
import assert from 'node:assert/strict';

const busy = (ms) => { const t = performance.now(); while (performance.now() - t < ms); };
const drain = () => new Promise((r) => setTimeout(r, 5));
let pass = 0;
const ok = (name) => { pass++; console.log(`ok ${pass} — ${name}`); };

// 1. TRƯỚC khi mở màn: việc đăng ký KHÔNG chạy, tick không làm gì
{
  const S = await import('../src/game/loading/staged.js');
  let ran = 0;
  S.afterReveal('a', async () => { ran++; });
  S.stagedTick(5); await drain();
  assert.equal(ran, 0, 'trước màn chưa chạy');
  assert.equal(S.stagedPending(), 1, 'việc nằm trong hàng');
  assert.equal(S.stagedRevealed(), false);
  // yieldSlice trước màn đi tiếp ngay (chạy liền như cũ)
  let n = 0; const t0 = performance.now();
  for (let i = 0; i < 50; i++) { await S.yieldSlice(); n++; }
  assert.equal(n, 50); assert.ok(performance.now() - t0 < 200, 'không chờ khung');
  await S.stagedFlush(); // dọn việc «a» của mục này cho các mục sau
  ok('trước khi mở màn: việc chờ, yieldSlice đi tiếp ngay');
}

// 2. SAU khi mở màn: mỗi tick một khối ≤ ngân sách; không tick thì đứng chờ
{
  const S = await import('../src/game/loading/staged.js');
  S.stagedReveal();
  assert.equal(S.stagedRevealed(), true);
  let done = 0, marks = [];
  const job = S.afterReveal('nhà xa', async () => { for (let i = 0; i < 24; i++) { busy(3); await S.yieldSlice(); done++; } return 'xong'; });
  // việc «a» của mục 1 vẫn nằm trước trong hàng — chạy trước, xong ngay (không có vòng lặp)
  S.stagedTick(4); await drain();
  assert.ok(done <= 3, `một tick chỉ làm một khối (đã ${done})`);
  const d1 = done; await drain(); await drain();
  assert.equal(done, d1, 'không có tick thì không tiến');
  for (let k = 0; k < 200 && done < 24; k++) { S.stagedTick(4); await drain(); }
  assert.equal(done, 24, 'tick đều thì dựng hết');
  assert.equal(await job, 'xong');
  assert.equal(S.stagedPending(), 0);
  assert.equal(S.stagedCurrent(), null);
  ok('sau khi mở màn: mỗi tick một khối, không tick không tiến, dựng hết');
}

// 3. FLUSH: việc đang chờ chạy nốt ngay, không cần tick
{
  const S = await import('../src/game/loading/staged.js');
  let a = 0, b = 0;
  const pa = S.afterReveal('a', async () => { for (let i = 0; i < 30; i++) { await S.yieldSlice(); a++; } });
  const pb = S.afterReveal('b', async () => { for (let i = 0; i < 30; i++) { await S.yieldSlice(); b++; } });
  await S.stagedFlush();
  assert.equal(a, 30); assert.equal(b, 30); assert.equal(S.stagedPending(), 0);
  await Promise.all([pa, pb]);
  // sau flush quay lại nhịp từng khối
  let c = 0; S.afterReveal('c', async () => { for (let i = 0; i < 12; i++) { busy(3); await S.yieldSlice(); c++; } });
  S.stagedTick(4); await drain();
  assert.ok(c < 12, `sau flush vẫn nhường theo khối (đã ${c})`);
  await S.stagedFlush();
  assert.equal(c, 12);
  ok('flush: dựng nốt ngay cả hàng, xong quay lại nhịp từng khối');
}

// 4. việc lỗi không làm kẹt hàng
{
  const S = await import('../src/game/loading/staged.js');
  let after = 0;
  S.afterReveal('hỏng', async () => { throw new Error('mẫu thiếu'); });
  S.afterReveal('sau', async () => { after++; });
  S.stagedTick(4); await drain(); S.stagedTick(4); await drain();
  assert.equal(after, 1); assert.equal(S.stagedPending(), 0);
  ok('việc lỗi chỉ bỏ phần đó, hàng vẫn chạy tiếp');
}

// 5. loadstage=off: việc «sau màn» chạy liền, không xếp hàng
{
  globalThis.location = { search: '?loadstage=off' };
  const S = await import('../src/game/loading/staged.js?off');
  assert.equal(S.STAGED.on, false);
  let ran = 0;
  await S.afterReveal('a', async () => { ran++; });
  assert.equal(ran, 1); assert.equal(S.stagedPending(), 0);
  delete globalThis.location;
  ok('?loadstage=off: mọi phần dựng trước màn (như bản 25/11)');
}
console.log(`\nthành công ${pass}/5`);
