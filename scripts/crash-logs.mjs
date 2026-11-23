// ĐỌC NHẬT KÝ SẬP từ máy người chơi (ADMIN_KV, khoá crash:*) — docs/IOS-DICH-CHUYEN-MANIFEST.md §15
//   node scripts/crash-logs.mjs [số bản mới nhất, mặc định 3]
import { execSync } from 'child_process';
const N = Number(process.argv[2] || 3);
const run = (c) => execSync(c, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
const keys = JSON.parse(run('npx wrangler kv key list --binding ADMIN_KV --prefix crash: --remote')).map((k) => k.name).sort().slice(-N);
if (!keys.length) console.log('(chưa có nhật ký sập nào)');
for (const k of keys) {
  const r = JSON.parse(run(`npx wrangler kv key get --binding ADMIN_KV "${k}" --remote`));
  console.log(`\n=== ${r.at} · ${r.country} · bản ${r.cur.bundle} · ghi nhật ký ${r.cur.saveOk ? 'được' : 'KHÔNG'}`);
  console.log(`máy: ${r.prev.ua}\nmở lúc: ${new Date(r.prev.t0).toISOString()}`);
  for (const c of r.prev.crumbs) console.log('  ' + c);
}
