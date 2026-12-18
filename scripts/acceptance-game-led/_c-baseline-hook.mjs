// Phụ trợ của bộ kiểm gói C (KHÔNG phải là một kiểm tra). Hook `load`: khi Node nạp đúng URL của một file test
// của cây đang kiểm, thay nội dung của nó bằng BẢN GỐC ở commit nền (file tạm ghi bởi _c-lib.mjs › runTest).
// Đường dẫn, import tương đối, helper kề nó, node_modules vẫn là của cây đang kiểm → test GỐC chạy trên mã ĐÃ SỬA.
// Danh sách thay thế truyền qua biến môi trường HQ_BASELINE_MAP = đường dẫn file JSON { <url file>: <file nguồn gốc> }.
import fs from 'node:fs';

let map = null;
function swapped(url) {
  if (map === null) {
    map = new Map();
    try { for (const [u, f] of Object.entries(JSON.parse(fs.readFileSync(process.env.HQ_BASELINE_MAP, 'utf8')))) map.set(u, f); } catch (e) { /* rỗng */ }
  }
  return map.get(url) || null;
}

export async function load(url, context, nextLoad) {
  const f = swapped(url);
  if (f) return { format: 'module', source: fs.readFileSync(f, 'utf8'), shortCircuit: true };
  return nextLoad(url, context);
}
