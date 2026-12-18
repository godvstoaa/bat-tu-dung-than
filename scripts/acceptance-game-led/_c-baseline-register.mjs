// Phụ trợ của bộ kiểm gói C (KHÔNG phải là một kiểm tra). Đăng ký hook `load` của Node để chạy BẢN GỐC
// của một file test ở commit nền (xem _c-baseline-hook.mjs). Dùng qua runTest(..., { original: true }) trong _c-lib.mjs.
import { register } from 'node:module';

register('./_c-baseline-hook.mjs', import.meta.url);
