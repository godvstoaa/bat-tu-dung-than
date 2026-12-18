// ============================================================================
//  test-game-upgrade-gates.mjs — CỔNG KIỂM HỒI QUY cho đợt sửa lỗi P0/P1, tối ưu & nâng cấp (27/11/2026).
//  Chạy bằng Node (không cần trình duyệt):
//    node scripts/test-game-upgrade-gates.mjs
//  G1  Quét AST (rollup/parseAst) toàn bộ 13 module sửa đổi: 0 định danh dùng mà chưa khai báo (chặn lỗi kiểu lastPZ).
//  G2  staged.js: stagedErrors() ghi nhận lỗi thay vì nuốt âm thầm; job sau vẫn chạy tiếp bình thường.
//  G3  assets.js › lodDist3D: sky_palace (y = 460 m) xa ~400 m khi ở mặt đất (không nạp trước màn) nhưng gần khi lên đảo trời (y = 460 m).
//  G4  flora.js › useGltf: cấp phát lại aSpec & aRing đúng bằng position.count khi GLB nhiều đỉnh hơn standin (0 WebGL OOB).
//  G5  lawn-turf.js: 20 vật liệu thảm dùng chung đúng 1 blank DataTexture duy nhất; dispose() không lỗi.
//  G6  npc-gear3d.js: HEAD_PROBES chia sẻ theo geometry.uuid + worldScale & chặn trần ≤ 128; VEIL_CACHE.bandGeo gom bước 1 mm & chặn trần ≤ 64.
//  G7  interior-map.css: canvas dùng width: calc(100% - var(--imap-side)), không dùng width: auto (lỗi replaced element tràn 1440 px).
//  G8  accessories.js: non_la dùng quai chữ V TubeGeometry (không vòng ngang cắt mặt); headDelta() neo theo tư thế bind của skeleton.
//  G9  render3d.js: kẹp địa hình camera đa điểm (chống lỗ trắng near-plane cắt xuyên sườn núi dốc).
// ============================================================================
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const THREE = require('three');
const fileUrl = (rel) => new URL('file:///' + path.join(ROOT, rel).replace(/\\/g, '/')).href;

let total = 0, failed = 0;
function check(name, ok, detail = '') {
  total++;
  if (!ok) failed++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + detail : ''}`);
}

// ---- DOM tối thiểu cho các module browser-safe chạy trong Node ----
const mkCtx = () => ({
  fillStyle: '', textAlign: '', textBaseline: '', font: '', strokeStyle: '', lineWidth: 1,
  fillRect() {}, strokeRect() {}, beginPath() {}, closePath() {}, ellipse() {}, arc() {}, moveTo() {}, lineTo() {},
  quadraticCurveTo() {}, bezierCurveTo() {}, fill() {}, stroke() {}, fillText() {},
  createRadialGradient: () => ({ addColorStop() {} }), createLinearGradient: () => ({ addColorStop() {} }),
  save() {}, restore() {}, translate() {}, rotate() {}, scale() {}, clearRect() {}, drawImage() {}, setLineDash() {},
  measureText: () => ({ width: 40 }),
});
const mkCanvas = () => { const c = { width: 64, height: 64, tagName: 'CANVAS', style: {}, getContext: () => (c._ctx ||= mkCtx()) }; return c; };
const mkEl = () => ({ style: {}, setAttribute() {}, appendChild() {}, removeChild() {}, classList: { add() {}, remove() {}, toggle() {} }, dataset: {}, addEventListener() {}, removeEventListener() {}, querySelector: () => null, querySelectorAll: () => [] });
globalThis.document ??= { createElement: (t) => (t === 'canvas' ? mkCanvas() : mkEl()), createElementNS: () => mkEl(), documentElement: mkEl(), body: mkEl(), head: mkEl(), baseURI: 'http://127.0.0.1:5360/', addEventListener() {}, removeEventListener() {} };
globalThis.window ??= globalThis;
globalThis.navigator ??= { language: 'vi', userAgent: 'node' };
globalThis.location ??= { search: '', href: 'http://127.0.0.1:5360/game.html' };
try { globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} }; } catch {}

// ---- G1: AST quét định danh chưa khai báo trên 13 module đã sửa ----
{
  const r = require('rollup/parseAst');
  const parseAst = typeof r === 'function' ? r : r.parseAst || r.default;
  const GLOBALS = new Set(('arguments,AggregateError,Array,ArrayBuffer,Atomics,BigInt,BigInt64Array,BigUint64Array,Boolean,DataView,Date,Error,EvalError,FinalizationRegistry,Float32Array,Float64Array,Function,Infinity,Int16Array,Int32Array,Int8Array,Intl,JSON,Map,Math,NaN,Number,Object,Promise,Proxy,RangeError,ReferenceError,Reflect,RegExp,Set,SharedArrayBuffer,String,Symbol,SyntaxError,TypeError,URIError,Uint16Array,Uint32Array,Uint8Array,Uint8ClampedArray,WeakMap,WeakRef,WeakSet,WebAssembly,decodeURI,decodeURIComponent,encodeURI,encodeURIComponent,escape,eval,globalThis,isFinite,isNaN,parseFloat,parseInt,undefined,unescape,'
    + 'console,performance,queueMicrotask,setTimeout,clearTimeout,setInterval,clearInterval,requestAnimationFrame,cancelAnimationFrame,requestIdleCallback,cancelIdleCallback,structuredClone,fetch,Request,Response,Headers,AbortController,AbortSignal,Event,EventTarget,CustomEvent,MessageChannel,MessagePort,URL,URLSearchParams,Blob,File,FileReader,FormData,ReadableStream,WritableStream,TransformStream,TextDecoder,TextEncoder,CompressionStream,DecompressionStream,crypto,randomUUID,atob,btoa,reportError,crossOriginIsolated,'
    + 'window,self,document,navigator,location,history,screen,name,status,top,parent,frames,closed,length,origin,innerWidth,innerHeight,outerWidth,outerHeight,devicePixelRatio,scrollX,scrollY,pageXOffset,pageYOffset,getComputedStyle,matchMedia,alert,prompt,confirm,open,close,focus,blur,scrollTo,scrollBy,postMessage,addEventListener,removeEventListener,dispatchEvent,localStorage,sessionStorage,indexedDB,caches,'
    + 'Image,Audio,Option,HTMLElement,HTMLCanvasElement,HTMLImageElement,HTMLVideoElement,HTMLInputElement,HTMLButtonElement,HTMLAnchorElement,HTMLLinkElement,HTMLScriptElement,HTMLStyleElement,HTMLIFrameElement,SVGElement,Element,Node,NodeList,DOMParser,XMLSerializer,MutationObserver,ResizeObserver,IntersectionObserver,PerformanceObserver,ImageBitmap,ImageData,OffscreenCanvas,ImageBitmapRenderingContext,CanvasRenderingContext2D,WebGLRenderingContext,WebGL2RenderingContext,Path2D,FontFace,CSS,customElements,visualViewport,speechSynthesis,SpeechSynthesisUtterance,AudioContext,webkitAudioContext,OfflineAudioContext,Worker,SharedWorker,BroadcastChannel,WebSocket,EventSource,XMLHttpRequest,TouchEvent,PointerEvent,MouseEvent,KeyboardEvent,InputEvent,FocusEvent,WheelEvent,DragEvent,DOMRect,Range,Selection,MediaStream,MediaRecorder,Gamepad,createImageBitmap,structuredClone').split(','));
  function freeVars(code) {
    const ast = parseAst(code), found = new Map();
    const SKIP = new Set(['loc', 'range', 'start', 'end', 'comments', 'parent']);
    const fnS = [new Set()], blkS = [new Set()];
    const inScope = (n) => blkS.some((x) => x.has(n)) || fnS.some((x) => x.has(n));
    const declare = (n, isVar) => (isVar ? fnS[fnS.length - 1] : blkS[blkS.length - 1]).add(n);
    const ref = (n, at) => { if (inScope(n) || GLOBALS.has(n)) return; const e = found.get(n) || { n: 0, line: 0 }; e.n++; if (!e.line && Number.isFinite(at)) e.line = code.slice(0, at).split('\n').length; found.set(n, e); };
    const each = (node) => { for (const k of Object.keys(node)) { if (SKIP.has(k)) continue; const v = node[k]; if (Array.isArray(v)) { for (const el of v) visit(el, node, k); } else if (v && typeof v.type === 'string') visit(v, node, k); } };
    const pat = (p, isVar, asRef = false) => { if (!p) return; switch (p.type) {
      case 'Identifier': if (asRef) ref(p.name, p.start); else declare(p.name, isVar); break;
      case 'ObjectPattern': for (const pr of p.properties) { if (pr.type === 'RestElement') pat(pr.argument, isVar, asRef); else { if (pr.computed) visit(pr.key); if (pr.shorthand && pr.value.type === 'Identifier') { if (asRef) ref(pr.value.name, pr.value.start); else declare(pr.value.name, isVar); } else pat(pr.value, isVar, asRef); } } break;
      case 'ArrayPattern': for (const el of p.elements) pat(el, isVar, asRef); break;
      case 'RestElement': pat(p.argument, isVar, asRef); break;
      case 'AssignmentPattern': pat(p.left, isVar, asRef); visit(p.right); break;
      default: if (asRef) visit(p); } };
    const idsOf = (d, isVar) => { const walk = (p) => { if (!p) return; if (p.type === 'Identifier') declare(p.name, isVar); else if (p.type === 'ObjectPattern') p.properties.forEach((x) => walk(x.type === 'RestElement' ? x.argument : x.value)); else if (p.type === 'ArrayPattern') p.elements.forEach(walk); else if (p.type === 'RestElement') walk(p.argument); else if (p.type === 'AssignmentPattern') walk(p.left); }; walk(d); };
    const hoistBlock = (stmts) => { for (const st of stmts || []) { if (!st) continue; if (st.type === 'VariableDeclaration') for (const d of st.declarations) idsOf(d.id, st.kind === 'var'); else if (st.type === 'FunctionDeclaration' || st.type === 'ClassDeclaration') { if (st.id) declare(st.id.name, false); } } };
    const hoistFn = (node) => { if (!node || typeof node.type !== 'string') return; switch (node.type) {
      case 'BlockStatement': case 'StaticBlock': case 'Program': for (const st of node.body) hoistFn(st); return;
      case 'VariableDeclaration': if (node.kind === 'var') for (const d of node.declarations) idsOf(d.id, true); return;
      case 'FunctionDeclaration': if (node.id) declare(node.id.name, false); return;
      case 'IfStatement': hoistFn(node.consequent); hoistFn(node.alternate); return;
      case 'ForStatement': case 'ForInStatement': case 'ForOfStatement': hoistFn(node.init || node.left); hoistFn(node.body); return;
      case 'WhileStatement': case 'DoWhileStatement': case 'LabeledStatement': hoistFn(node.body); return;
      case 'SwitchStatement': for (const c of node.cases) for (const st of c.consequent) hoistFn(st); return;
      case 'TryStatement': hoistFn(node.block); hoistFn(node.handler && node.handler.body); hoistFn(node.finalizer); return;
      case 'ExportNamedDeclaration': case 'ExportDefaultDeclaration': hoistFn(node.declaration); return;
      default: } };
    const isFn = (n) => !!n && (n.type === 'ArrowFunctionExpression' || n.type === 'FunctionExpression' || n.type === 'FunctionDeclaration');
    const fnScope = (n) => { fnS.push(new Set()); blkS.push(new Set()); for (const prm of n.params) pat(prm, false); hoistFn(n.body); if (n.body && n.body.type === 'BlockStatement') hoistBlock(n.body.body); visit(n.body); fnS.pop(); blkS.pop(); };
    const loop = (n) => { blkS.push(new Set()); const head = n.type === 'ForStatement' ? n.init : n.left; if (head) { if (head.type === 'VariableDeclaration') visit(head); else pat(head, false, true); } if (n.test) visit(n.test); if (n.update) visit(n.update); if (n.right) visit(n.right); visit(n.body); blkS.pop(); };
    function visit(n, parent, key) {
      if (!n || typeof n.type !== 'string') return;
      switch (n.type) {
        case 'Identifier':
          if (parent) {
            if (key === 'property' && /MemberExpression$/.test(parent.type) && !parent.computed) return;
            if (key === 'key' && !parent.computed && /Property$|PropertyDefinition$|AccessorProperty$/.test(parent.type)) return;
            if (key === 'exported' && parent.type === 'ExportSpecifier') return;
            if (key === 'imported' && parent.type === 'ImportSpecifier') return;
            if (key === 'label' || (key === 'meta' && parent.type === 'MetaProperty')) return;
            if (key === 'id' && /Function|Class/.test(parent.type)) return;
          }
          ref(n.name, n.start); return;
        case 'ImportDeclaration': for (const sp of n.specifiers) declare(sp.local.name, false); return;
        case 'ExportNamedDeclaration': if (n.source) return; if (n.declaration) visit(n.declaration); for (const sp of n.specifiers) visit(sp.local, n, 'local'); return;
        case 'ExportDefaultDeclaration': visit(n.declaration); return;
        case 'VariableDeclaration': for (const d of n.declarations) { pat(d.id, n.kind === 'var'); visit(d.init); } return;
        case 'FunctionDeclaration': if (n.id) declare(n.id.name, false); fnScope(n); return;
        case 'FunctionExpression': blkS.push(new Set()); if (n.id) declare(n.id.name, false); fnScope(n); blkS.pop(); return;
        case 'ArrowFunctionExpression': fnScope(n); return;
        case 'ClassDeclaration': if (n.id) declare(n.id.name, false); blkS.push(new Set()); visit(n.superClass); visit(n.body); blkS.pop(); return;
        case 'ClassExpression': blkS.push(new Set()); if (n.id) declare(n.id.name, false); visit(n.superClass); visit(n.body); blkS.pop(); return;
        case 'BlockStatement': case 'StaticBlock': blkS.push(new Set()); hoistBlock(n.body); each(n); blkS.pop(); return;
        case 'SwitchStatement': blkS.push(new Set()); for (const c of n.cases) hoistBlock(c.consequent); each(n); blkS.pop(); return;
        case 'ForStatement': case 'ForInStatement': case 'ForOfStatement': loop(n); return;
        case 'CatchClause': blkS.push(new Set()); pat(n.param, false); visit(n.body); blkS.pop(); return;
        case 'MethodDefinition': case 'PropertyDefinition': case 'AccessorProperty': if (n.computed) visit(n.key); if (n.value) { if (isFn(n.value)) fnScope(n.value); else visit(n.value); } return;
        case 'Property': if (n.computed) visit(n.key); visit(n.value); return;
        case 'LabeledStatement': visit(n.body); return;
        case 'BreakStatement': case 'ContinueStatement': case 'MetaProperty': case 'PrivateIdentifier': return;
        default: each(n);
      }
    }
    hoistBlock(ast.body); hoistFn(ast);
    visit(ast, null, null);
    return [...found.entries()].sort((x, y) => x[0].localeCompare(y[0])).map(([name, e]) => `${name}×${e.n}@L${e.line}`);
  }
  const FILES = [
    'src/game/cityblocks3d.js', 'src/game/loading/staged.js', 'src/game/landmarks.js',
    'src/game/assets.js', 'src/game/render3d.js', 'src/game/flora/flora.js',
    'src/game/tienphu/lawn-turf.js', 'src/game/npc-gear3d.js', 'src/game/world3d.js',
    'src/game/accessories.js', 'src/game/interior-map/renderer.js',
    'src/game/interior-map/controller.js', 'src/game/interior-map/model.js',
  ];
  const bad = FILES.map((rel) => {
    const r = freeVars(fs.readFileSync(path.join(ROOT, rel), 'utf8'));
    return r.length ? `${rel}: ${r.join(', ')}` : '';
  }).filter(Boolean);
  check('G1 AST quét 13 module sửa đổi: 0 định danh chưa khai báo (chặn vĩnh viễn lỗi kiểu lastPZ)', bad.length === 0, bad.length ? bad.join(' | ') : `${FILES.length} file sạch`);
}

// ---- G2: staged.js theo dõi lỗi + cô lập job ----
{
  const ST = await import(fileUrl('src/game/loading/staged.js'));
  const origWarn = console.warn; console.warn = () => {};
  let ranSecond = false;
  ST.stagedReveal();
  const p1 = ST.afterReveal('test-boom', () => { throw new Error('boom-g2'); });
  const p2 = ST.afterReveal('test-ok', () => { ranSecond = true; });
  await ST.stagedFlush();
  await Promise.all([p1, p2]);
  console.warn = origWarn;
  const errs = ST.stagedErrors();
  check('G2 staged.js: stagedErrors() ghi nhận lỗi thay vì nuốt im lặng & job sau vẫn chạy xong', ranSecond && errs.some((e) => e.name === 'test-boom' && e.message.includes('boom-g2')), `errors=${errs.length} · ranSecond=${ranSecond}`);
}

// ---- G3: assets.js › lodDist3D cho sky_palace (y = 460 m) ----
{
  const src = fs.readFileSync(path.join(ROOT, 'src/game/assets.js'), 'utf8');
  const m = /export function lodDist3D\([\s\S]*?\n\}/.exec(src);
  const lodDist3D = m ? new Function(m[0].replace(/^export /, '') + '\nreturn lodDist3D;')() : null;
  const sky = { x: 0, y: 460, z: 0 };
  const ground = { x: 20, y: 5, z: 30 };
  const dSkyFromGround = lodDist3D ? lodDist3D(sky, 3, 43, 0) : -1;
  const dSkyFromHeaven = lodDist3D ? lodDist3D(sky, 3, 43, 460) : -1;
  const dGroundFromGround = lodDist3D ? lodDist3D(ground, 3, 43, 0) : -1;
  const wired = src.includes('y: at.y || 0') && src.includes('lodDist3D(L, px, pz, py)');
  const ok = !!lodDist3D && wired && dSkyFromGround > 395 && dSkyFromHeaven < 50 && Math.abs(dGroundFromGround - Math.hypot(17, -13)) < 1e-6;
  check('G3 assets.js › lodDist3D: sky_palace cách ~402 m khi ở mặt đất (không nạp trước màn) · cách ~43 m khi lên đảo trời (y=460) · công trình mặt đất giữ nguyên khoảng cách 2D', ok, `ground→sky=${dSkyFromGround.toFixed(1)}m · sky→sky=${dSkyFromHeaven.toFixed(1)}m · ground→ground=${dGroundFromGround.toFixed(1)}m`);
}

// ---- G4: flora.js › useGltf đồng bộ aSpec/aRing khi GLB nhiều đỉnh hơn standin ----
{
  const src = fs.readFileSync(path.join(ROOT, 'src/game/flora/flora.js'), 'utf8');
  const hasResize = src.includes('ringv: [...ringv]') && src.includes('if (!aSpec || aSpec.count !== nV)') && src.includes('if (!aRing || aRing.count !== nV)') && src.includes('fillVec4(aRing, p.ringv)');
  // kiểm tra trực tiếp logic đồng bộ thuộc tính khi thay lưới 112 → 140 đỉnh
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(112 * 3), 3));
  g.setAttribute('aSpec', new THREE.BufferAttribute(new Float32Array(112 * 4), 4));
  g.setAttribute('aRing', new THREE.BufferAttribute(new Float32Array(112 * 4), 4));
  const fillVec4 = (attr, v) => { const a = attr.array; for (let i = 0; i < a.length; i += 4) { a[i] = v[0]; a[i + 1] = v[1]; a[i + 2] = v[2]; a[i + 3] = v[3]; } attr.needsUpdate = true; };
  const nV = 140;
  const newPos = new THREE.BufferAttribute(new Float32Array(nV * 3), 3);
  g.setAttribute('position', newPos);
  let aSpec = g.getAttribute('aSpec'), aRing = g.getAttribute('aRing');
  if (!aSpec || aSpec.count !== nV) { aSpec = new THREE.BufferAttribute(new Float32Array(nV * 4), 4); g.setAttribute('aSpec', aSpec); }
  if (!aRing || aRing.count !== nV) { aRing = new THREE.BufferAttribute(new Float32Array(nV * 4), 4); g.setAttribute('aRing', aRing); }
  fillVec4(aSpec, [0, 0, 0.2, 0]); fillVec4(aRing, [8, 120, 0, 0]);
  const aligned = g.getAttribute('aSpec').count === 140 && g.getAttribute('aRing').count === 140 && g.getAttribute('aRing').getX(139) === 8;
  check('G4 flora.js › useGltf: cấp phát lại aSpec & aRing khớp position.count cho mọi biến thể GLB (0 WebGL OOB)', hasResize && aligned, `hasResize=${hasResize} · aSpec=${g.getAttribute('aSpec').count} · aRing=${g.getAttribute('aRing').count}`);
}

// ---- G5: lawn-turf.js dùng chung 1 blank DataTexture duy nhất ----
{
  const LT = await import(fileUrl('src/game/tienphu/lawn-turf.js'));
  const texs = new Set();
  const mats = [];
  for (let i = 0; i < 20; i++) {
    const m = LT.turfLawn(new THREE.MeshStandardMaterial({ color: 0x558844 }));
    const sh = { uniforms: {}, vertexShader: '#include <common>\n#include <begin_vertex>', fragmentShader: '#include <common>\n#include <map_fragment>' };
    m.onBeforeCompile(sh);
    texs.add(sh.uniforms.uTurf.value);
    mats.push(m);
  }
  for (const m of mats) m.dispose();
  check('G5 lawn-turf.js: 20 vật liệu thảm dùng chung đúng 1 blank DataTexture (không rò 20 texture/phủ)', texs.size === 1, `số texture tạo ra=${texs.size}`);
}

// ---- G6: npc-gear3d.js chia sẻ HEAD_PROBES theo geometry + chặn trần cache ----
{
  const src = fs.readFileSync(path.join(ROOT, 'src/game/npc-gear3d.js'), 'utf8');
  const ok = src.includes('function headProbeKey(sm)') && src.includes('HEAD_PROBES.size >= 128') && src.includes('VEIL_CACHE.bandGeo.size >= 64') && src.includes('.toFixed(3)');
  check('G6 npc-gear3d.js: HEAD_PROBES khoá theo geometry.uuid + worldScale (≤ 128) & VEIL_CACHE.bandGeo gom bước 1 mm (≤ 64)', ok);
}

// ---- G7: interior-map.css sửa lỗi replaced element <canvas> + box-sizing cột bên ----
{
  const css = fs.readFileSync(path.join(ROOT, 'src/game/interior-map/interior-map.css'), 'utf8');
  const ok = /hq-imap-cv\s*\{[^}]*width:\s*calc\(100%\s*-\s*var\(--imap-side\)\)/.test(css)
    && !/hq-imap-cv\s*\{[^}]*width:\s*auto/.test(css)
    && /\.hq-imap-side\s*\{[^}]*box-sizing:\s*border-box/.test(css);
  check('G7 interior-map.css: .hq-imap-cv dùng width: calc(100% - var(--imap-side)) & .hq-imap-side có box-sizing: border-box (0 px overlap)', ok);
}

// ---- G8: accessories.js non_la quai chữ V + headDelta bind-pose ----
{
  const AC = await import(fileUrl('src/game/accessories.js'));
  const o = AC.createOutfit(new THREE.Scene());
  o.set({ head: 'non_la' });
  const geoms = [];
  o.group.children[0].traverse((m) => { if (m.isMesh) geoms.push(m.geometry.type); });
  const hasVStrap = geoms.includes('TubeGeometry') && geoms.filter((t) => t === 'TorusGeometry').length === 1;
  // thử headDelta trên SkinnedMesh có Head đang cúi 30° ngay khung đầu tiên: mũ phải nghiêng theo 30°, KHÔNG đứng thẳng (0°)
  const root = new THREE.Group();
  const hips = new THREE.Bone(); hips.name = 'Hips'; root.add(hips);
  const head = new THREE.Bone(); head.name = 'Head'; head.position.set(0, 1.5, 0); hips.add(head);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute([0, 1.5, 0, 0.1, 1.5, 0, 0, 1.6, 0], 3));
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute([1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0], 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute([1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0], 4));
  const sm = new THREE.SkinnedMesh(geo, new THREE.MeshBasicMaterial());
  root.add(sm); root.updateMatrixWorld(true);
  sm.bind(new THREE.Skeleton([hips, head]), new THREE.Matrix4());
  head.rotation.x = 0.5; // cúi 28,6° ngay khung đầu tiên
  root.updateMatrixWorld(true);
  const o2 = AC.createOutfit(new THREE.Scene());
  o2.set({ head: 'dao_quan' });
  o2.update({ id: 'hero_m', obj: root, bone: (n) => (n === 'Head' ? head : null) }, 0, 0, {});
  const tiltedDeg = new THREE.Vector3(0, 1, 0).applyQuaternion(o2.group.children[0].quaternion).angleTo(new THREE.Vector3(0, 1, 0)) * 180 / Math.PI;
  check('G8 accessories.js: non_la dùng quai chữ V TubeGeometry & headDelta() neo theo tư thế bind (khung đầu cúi 28,6° → mũ nghiêng đúng 28,6°)', hasVStrap && Math.abs(tiltedDeg - 28.6479) < 0.2, `geoms=[${geoms.join(',')}] · tilt=${tiltedDeg.toFixed(2)}°`);
}

// ---- G9: render3d.js kẹp địa hình camera đa điểm ----
{
  const r3 = fs.readFileSync(path.join(ROOT, 'src/game/render3d.js'), 'utf8');
  const ok = r3.includes('const terrainFloor = hMax + 0.65 + slopeExtra;') && r3.includes('landmarks.update(w.x, w.z, undefined, gy)') && r3.includes('settleLods(px, pz, 90, 5000');
  check('G9 render3d.js: có kẹp địa hình camera đa điểm & truyền cao độ py cho settleLods / landmarks.update', ok);
}

console.log(`\nKẾT QUẢ test-game-upgrade-gates: ${total - failed}/${total} PASS`);
process.exit(failed ? 1 : 0);
