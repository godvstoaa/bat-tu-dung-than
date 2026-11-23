// ĐỌC NHẬT KÝ SẬP từ máy người chơi (ADMIN_KV, khoá crash:*) — docs/IOS-DICH-CHUYEN-MANIFEST.md §15
//   node scripts/crash-logs.mjs [số bản mới nhất, mặc định 3]
//   node scripts/crash-logs.mjs --new   → chỉ bản CHƯA đọc (ghi nhớ ở scripts/tmp/crash-seen.json; vòng kiểm tự động 15 phút dùng)
import { execSync } from 'child_process';
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'fs';
const NEW = process.argv.includes('--new'), SEEN = 'scripts/tmp/crash-seen.json';
const N = Number(process.argv.find((a) => /^\d+$/.test(a)) || 3);
const run = (c) => execSync(c, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
const all = JSON.parse(run('npx wrangler kv key list --binding ADMIN_KV --prefix crash: --remote')).map((k) => k.name).sort();
const seen = NEW && existsSync(SEEN) ? new Set(JSON.parse(readFileSync(SEEN, 'utf8'))) : new Set();
const keys = NEW ? all.filter((k) => !seen.has(k)) : all.slice(-N);
if (NEW) { mkdirSync('scripts/tmp', { recursive: true }); writeFileSync(SEEN, JSON.stringify(all)); }
if (!keys.length) console.log(NEW ? 'KHÔNG CÓ NHẬT KÝ SẬP MỚI' : '(chưa có nhật ký sập nào)');
for (const k of keys) {
  const r = JSON.parse(run(`npx wrangler kv key get --binding ADMIN_KV "${k}" --remote`));
  console.log(`\n=== ${r.at} · ${r.country} · bản ${r.cur.bundle} · ghi nhật ký ${r.cur.saveOk ? 'được' : 'KHÔNG'}`);
  console.log(`máy: ${r.prev.ua}\nmở lúc: ${new Date(r.prev.t0).toISOString()}`);
  for (const c of r.prev.crumbs) console.log('  ' + c);
}
