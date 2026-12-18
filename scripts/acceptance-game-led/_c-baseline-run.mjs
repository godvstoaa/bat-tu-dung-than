// Phụ trợ của bộ kiểm gói C (KHÔNG phải là một kiểm tra). Điểm vào để chạy một file test của cây đang kiểm như thể
// gõ `node <file> <tham số…>` (process.argv[1] = file, argv[2…] = tham số, cwd = cây đang kiểm), trong khi nội dung
// file được hook `load` (_c-baseline-hook.mjs) thay bằng bản gốc ở commit nền.
import { fileURLToPath } from 'node:url';

const target = process.argv[2];
process.argv = [process.argv[0], fileURLToPath(target), ...process.argv.slice(3)];
await import(target);
