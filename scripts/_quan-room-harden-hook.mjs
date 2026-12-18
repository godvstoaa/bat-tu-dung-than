// Hook nạp module cho scripts/test-quan-room-harden.mjs: thay 'cloudflare:workers'
// bằng lớp DurableObject giả (data-URL) để TownShard import được trong Node thuần
// (không wrangler). data: scheme do loader mặc định của Node hỗ trợ nên không cần load hook.
const STUB = 'export class DurableObject { constructor(ctx, env) { this.ctx = ctx; this.env = env; } }';
export function resolve(specifier, context, next) {
  if (specifier === 'cloudflare:workers') return { url: 'data:text/javascript,' + encodeURIComponent(STUB), shortCircuit: true };
  return next(specifier, context);
}
