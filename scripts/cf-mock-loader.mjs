// Loader hook: ánh xạ specifier 'cloudflare:workers' (builtin của runtime Cloudflare Workers)
// sang một lớp DurableObject rỗi để Node thuần import được worker/index.js trong test.
// Không đổi hành vi runtime thật — chỉ dùng cho test.
export async function resolve(specifier, context, nextResolve) {
  if (specifier === 'cloudflare:workers') {
    return { url: 'data:text/javascript,export class DurableObject {}', shortCircuit: true };
  }
  return nextResolve(specifier, context);
}
