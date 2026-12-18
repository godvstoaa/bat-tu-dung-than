// Đăng ký loader giả lập 'cloudflare:workers' cho test chạy trong Node thuần.
// Chỉ phục vụ scripts/test-npc-chat-kv-guard.mjs mục ⑧/⑧b (import worker/index.js):
//   node --import ./scripts/cf-mock-register.mjs scripts/test-npc-chat-kv-guard.mjs
import { register } from 'node:module';
register('./cf-mock-loader.mjs', import.meta.url);
