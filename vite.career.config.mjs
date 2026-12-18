import { mergeConfig } from 'vite';
import base from './vite.config.js';
// QA local ổn định: không tự tải lại giữa checkpoint khi file đang được cập nhật.
export default async (env) => mergeConfig(typeof base === 'function' ? await base(env) : base, { server: { hmr: false, watch: null } });
